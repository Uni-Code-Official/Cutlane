use crate::media::{shared_media::hash_media, str_error};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::io::Write;
use std::path::{Path, PathBuf};
use windows::core::{w, HSTRING, PCWSTR, PWSTR};
use windows::Win32::{
    Devices::PortableDevices::*, Foundation::GENERIC_READ,
    System::Com::{CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, IStream,
        CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED, STGM_READ},
};

type Result<T> = std::result::Result<T, String>;

struct Apartment;
impl Apartment {
    fn enter() -> Result<Self> {
        unsafe { CoInitializeEx(None, COINIT_MULTITHREADED).ok().map_err(str_error)?; }
        Ok(Self)
    }
}
impl Drop for Apartment { fn drop(&mut self) { unsafe { CoUninitialize(); } } }

fn take_string(raw: PWSTR) -> Result<String> {
    if raw.is_null() { return Err("The phone returned an empty identifier.".into()); }
    unsafe {
        let value = raw.to_string().map_err(str_error);
        CoTaskMemFree(Some(raw.0.cast()));
        value
    }
}

#[derive(Serialize)]
pub struct Phone { pub id: String, pub name: String }

pub fn phones() -> Result<Vec<Phone>> {
    let _apartment = Apartment::enter()?;
    unsafe {
        let manager: IPortableDeviceManager = CoCreateInstance(&PortableDeviceManager, None, CLSCTX_INPROC_SERVER).map_err(str_error)?;
        manager.RefreshDeviceList().map_err(str_error)?;
        let mut count = 0;
        manager.GetDevices(std::ptr::null_mut(), &mut count).map_err(str_error)?;
        if count == 0 { return Ok(Vec::new()); }
        let mut raw = vec![PWSTR::null(); count as usize];
        let result = manager.GetDevices(raw.as_mut_ptr(), &mut count).map_err(str_error);
        let identifiers = raw.into_iter().filter(|id| !id.is_null()).map(take_string).collect::<Vec<_>>();
        result?;
        let mut phones = Vec::new();
        for id in identifiers.into_iter().flatten() {
            let device = HSTRING::from(&id);
            let mut size = 0;
            let name = if manager.GetDeviceFriendlyName(&device, PWSTR::null(), &mut size).is_ok() && (1..=4096).contains(&size) {
                let mut text = vec![0u16; size as usize];
                manager.GetDeviceFriendlyName(&device, PWSTR(text.as_mut_ptr()), &mut size).ok()
                    .and_then(|_| String::from_utf16(&text[..text.iter().position(|&unit| unit == 0).unwrap_or(text.len())]).ok())
            } else { None };
            phones.push(Phone { id, name: name.filter(|value| !value.is_empty()).unwrap_or_else(|| "Portable device".into()) });
        }
        Ok(phones)
    }
}

fn stream_digest(resources: &IPortableDeviceResources, id: PCWSTR, mut writer: impl Write) -> Result<String> {
    let mut stream: Option<IStream> = None;
    let mut optimal = 0;
    unsafe { resources.GetStream(id, &WPD_RESOURCE_DEFAULT, STGM_READ.0, &mut optimal, &mut stream).map_err(str_error)?; }
    let stream = stream.ok_or("The phone did not open its media stream.")?;
    let mut buffer = vec![0u8; optimal.clamp(8 * 1024, 4 * 1024 * 1024) as usize];
    let mut hash = Sha256::new();
    loop {
        let mut count = 0;
        unsafe { stream.Read(buffer.as_mut_ptr().cast(), buffer.len() as u32, Some(&mut count)).ok().map_err(str_error)?; }
        if count == 0 { break; }
        let bytes = buffer.get(..count as usize).ok_or("The phone reported an invalid amount of media data.")?;
        writer.write_all(bytes).map_err(str_error)?;
        hash.update(bytes);
    }
    Ok(hash.finalize().iter().map(|byte| format!("{byte:02x}")).collect())
}

fn copy_verified(resources: &IPortableDeviceResources, id: PCWSTR, extension: &str, root: &Path) -> Result<PathBuf> {
    let mut pending = tempfile::NamedTempFile::new_in(root).map_err(str_error)?;
    let copied = stream_digest(resources, id, pending.as_file_mut())?;
    pending.as_file_mut().sync_all().map_err(str_error)?;
    let verified = stream_digest(resources, id, std::io::sink())?;
    if copied != verified || hash_media(pending.path())? != verified {
        return Err("The phone source changed or its copy failed checksum verification.".into());
    }
    let folder = root.join(verified);
    std::fs::create_dir_all(&folder).map_err(str_error)?;
    let file = folder.join(format!("phone-media.{extension}"));
    if file.exists() && hash_media(&file)? == copied { return Ok(file); }
    let destination = if file.exists() { folder.join(format!("phone-{}.{}", uuid::Uuid::new_v4(), extension)) } else { file };
    pending.persist_noclobber(&destination).map_err(str_error)?;
    Ok(destination)
}

pub fn import(device_id: &str, destination: &Path, extensions: &[&str]) -> Result<(Vec<(PathBuf, String)>, Vec<String>)> {
    if device_id.is_empty() || device_id.len() > 8192 || device_id.contains('\0') { return Err("Choose a connected phone.".into()); }
    let _apartment = Apartment::enter()?;
    let root = destination.join("Cutlane verified media");
    std::fs::create_dir_all(&root).map_err(str_error)?;
    let mut copied = Vec::new();
    let mut warnings = Vec::new();
    let mut folders = vec![(HSTRING::from("DEVICE"), 0_u8)];
    let mut visited = HashSet::new();
    let mut files = HashSet::new();
    unsafe {
        let phone: IPortableDevice = CoCreateInstance(&PortableDeviceFTM, None, CLSCTX_INPROC_SERVER).map_err(str_error)?;
        let options: IPortableDeviceValues = CoCreateInstance(&PortableDeviceValues, None, CLSCTX_INPROC_SERVER).map_err(str_error)?;
        options.SetStringValue(&WPD_CLIENT_NAME, w!("Cutlane Media Import")).map_err(str_error)?;
        options.SetUnsignedIntegerValue(&WPD_CLIENT_DESIRED_ACCESS, GENERIC_READ.0).map_err(str_error)?;
        phone.Open(&HSTRING::from(device_id), &options).map_err(|error| format!("Unlock the phone and enable File transfer. {error}"))?;
        let content = phone.Content().map_err(str_error)?;
        let resources = content.Transfer().map_err(str_error)?;
        let properties = content.Properties().map_err(str_error)?;
        let keys: IPortableDeviceKeyCollection = CoCreateInstance(&PortableDeviceKeyCollection, None, CLSCTX_INPROC_SERVER).map_err(str_error)?;
        for key in [WPD_OBJECT_CONTENT_TYPE, WPD_OBJECT_ORIGINAL_FILE_NAME, WPD_OBJECT_NAME] { keys.Add(&key).map_err(str_error)?; }
        while let Some((parent, depth)) = folders.pop() {
            if depth > 32 { continue; }
            let Ok(children) = content.EnumObjects(0, &parent, None) else { continue; };
            loop {
                let mut raw = [PWSTR::null(); 16];
                let mut count = 0;
                let result = children.Next(&mut raw, &mut count);
                for child in raw.into_iter().filter(|id| !id.is_null()).filter_map(|id| take_string(id).ok()) {
                    if !visited.insert(child.clone()) { continue; }
                    let id = HSTRING::from(&child);
                    let Ok(values) = properties.GetValues(&id, &keys) else { continue; };
                    let kind = values.GetGuidValue(&WPD_OBJECT_CONTENT_TYPE).ok();
                    if matches!(kind, Some(WPD_CONTENT_TYPE_FOLDER | WPD_CONTENT_TYPE_FUNCTIONAL_OBJECT)) {
                        folders.push((id, depth + 1));
                        continue;
                    }
                    let Ok(name) = values.GetStringValue(&WPD_OBJECT_ORIGINAL_FILE_NAME).or_else(|_| values.GetStringValue(&WPD_OBJECT_NAME)) else { continue; };
                    let Ok(name) = take_string(name) else { continue; };
                    let Some(extension) = Path::new(&name).extension().and_then(|suffix| suffix.to_str()).map(str::to_ascii_lowercase) else { continue; };
                    if !extensions.contains(&extension.as_str()) { continue; }
                    match copy_verified(&resources, PCWSTR(id.as_ptr()), &extension, &root) {
                        Ok(path) if files.insert(path.clone()) => copied.push((path, name.chars().take(160).collect())),
                        Ok(_) => {}
                        Err(error) => warnings.push(format!("{}: {error}", name.chars().take(160).collect::<String>())),
                    }
                }
                if result.is_err() && depth == 0 { return Err("Could not read phone storage. Unlock the phone and enable File transfer.".into()); }
                if count < 16 || result.is_err() { break; }
            }
        }
    }
    Ok((copied, warnings))
}
