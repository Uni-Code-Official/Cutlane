use super::{str_error, Result};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

#[derive(Deserialize, Serialize)]
struct Item { version: u8, name: String, extension: String, digest: String }

pub struct SharedMedia { pub name: String, pub digest: String, pub path: PathBuf }

pub fn hash_media(path: &Path) -> Result<String> {
    let mut file = File::open(path).map_err(str_error)?;
    let mut digest = Sha256::new();
    let mut buffer = vec![0; 256 * 1024];
    loop {
        let count = file.read(&mut buffer).map_err(str_error)?;
        if count == 0 { break; }
        digest.update(&buffer[..count]);
    }
    Ok(digest.finalize().iter().map(|byte| format!("{byte:02x}")).collect())
}

fn catalog(root: &Path) -> Result<PathBuf> {
    let folder = root.join("Cutlane shared media");
    fs::create_dir_all(&folder).map_err(str_error)?;
    if fs::symlink_metadata(&folder).map_err(str_error)?.file_type().is_symlink() {
        return Err("Choose a shared library folder without a redirected catalog.".into());
    }
    Ok(folder)
}

fn read_item(path: &Path, digest: &str) -> Result<SharedMedia> {
    if !fs::symlink_metadata(path).map_err(str_error)?.is_dir() { return Err("An invalid item is in the shared catalog.".into()); }
    let manifest = path.join("media.json");
    let metadata = fs::symlink_metadata(&manifest).map_err(str_error)?;
    if !metadata.is_file() || metadata.len() > 4096 { return Err("An invalid shared-media manifest was found.".into()); }
    let item: Item = serde_json::from_slice(&fs::read(manifest).map_err(str_error)?).map_err(str_error)?;
    if item.version != 1 || item.digest != digest || item.name.is_empty() || item.name.len() > 500 ||
        !(1..=8).contains(&item.extension.len()) || !item.extension.bytes().all(|byte| byte.is_ascii_alphanumeric()) {
        return Err("An invalid shared-media manifest was found.".into());
    }
    let file = path.join(format!("media.{}", item.extension));
    if !fs::symlink_metadata(&file).map_err(str_error)?.is_file() || hash_media(&file)? != digest {
        return Err(format!("The shared copy of {} has not synced or its checksum differs.", item.name));
    }
    Ok(SharedMedia { name: item.name, digest: digest.into(), path: file })
}

pub fn publish(root: &Path, source: &Path, name: &str) -> Result<SharedMedia> {
    let library = catalog(root)?;
    let digest = hash_media(source)?;
    let target = library.join(&digest);
    if target.exists() { return read_item(&target, &digest); }
    let extension = source.extension().and_then(|part| part.to_str()).filter(|part|
        (1..=8).contains(&part.len()) && part.bytes().all(|byte| byte.is_ascii_alphanumeric())).ok_or("Choose a recognized media file.")?;
    let pending = tempfile::Builder::new().prefix("pending-").tempdir_in(&library).map_err(str_error)?;
    let copy = pending.path().join(format!("media.{extension}"));
    fs::copy(source, &copy).map_err(str_error)?;
    File::options().write(true).open(&copy).map_err(str_error)?.sync_all().map_err(str_error)?;
    if hash_media(&copy)? != digest { return Err("The media changed during copying. Publish it again after it is saved.".into()); }
    let item = Item { version: 1, name: name.chars().take(120).collect(), extension: extension.into(), digest: digest.clone() };
    let mut manifest = File::create(pending.path().join("media.json")).map_err(str_error)?;
    manifest.write_all(&serde_json::to_vec(&item).map_err(str_error)?).map_err(str_error)?;
    manifest.sync_all().map_err(str_error)?;
    drop(manifest);
    if let Err(error) = fs::rename(pending.path(), &target) {
        if !target.exists() { return Err(str_error(error)); }
    }
    read_item(&target, &digest)
}

pub fn read_library(root: &Path) -> Result<(Vec<SharedMedia>, Vec<String>)> {
    let mut assets = Vec::new();
    let mut warnings = Vec::new();
    for entry in fs::read_dir(catalog(root)?).map_err(str_error)? {
        let entry = entry.map_err(str_error)?;
        let digest = entry.file_name().to_string_lossy().into_owned();
        if digest.len() != 64 || !digest.bytes().all(|value| value.is_ascii_hexdigit()) { continue; }
        match read_item(&entry.path(), &digest) {
            Ok(item) => assets.push(item),
            Err(error) => warnings.push(error),
        }
    }
    assets.sort_by(|left, right| left.name.cmp(&right.name).then(left.digest.cmp(&right.digest)));
    Ok((assets, warnings))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn library_reuses_verified_media_and_detects_changed_copies() {
        let work = tempfile::tempdir().unwrap();
        let source = work.path().join("camera.mp4");
        fs::write(&source, b"same media").unwrap();
        let first = publish(work.path(), &source, "First clip").unwrap();
        let duplicate = publish(work.path(), &source, "Same clip").unwrap();
        assert_eq!(first.path, duplicate.path);
        let (assets, warnings) = read_library(work.path()).unwrap();
        assert_eq!(assets.len(), 1);
        assert!(warnings.is_empty());
        fs::write(first.path, b"changed").unwrap();
        let (assets, warnings) = read_library(work.path()).unwrap();
        assert!(assets.is_empty());
        assert_eq!(warnings.len(), 1);
    }
}
