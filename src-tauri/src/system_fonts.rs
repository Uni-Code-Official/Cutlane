#[tauri::command]
pub fn system_font_families() -> Result<Vec<String>, String> {
    #[cfg(windows)]
    {
        use std::collections::BTreeSet;
        use windows::Win32::Foundation::LPARAM;
        use windows::Win32::Graphics::Gdi::{EnumFontFamiliesExW, GetDC, ReleaseDC, LOGFONTW, TEXTMETRICW, DEFAULT_CHARSET};

        unsafe extern "system" fn collect(font: *const LOGFONTW, _: *const TEXTMETRICW, _: u32, data: LPARAM) -> i32 {
            let families = unsafe { &mut *(data.0 as *mut BTreeSet<String>) };
            let name = unsafe { &(*font).lfFaceName };
            let end = name.iter().position(|&code| code == 0).unwrap_or(name.len());
            let name = String::from_utf16_lossy(&name[..end]);
            if !name.is_empty() && !name.starts_with('@') && name.chars().all(|ch| !ch.is_control()) {
                families.insert(name);
            }
            1
        }

        let mut families = BTreeSet::new();
        let query = LOGFONTW { lfCharSet: DEFAULT_CHARSET, ..Default::default() };
        unsafe {
            let dc = GetDC(None);
            if dc.0.is_null() { return Err("Windows font enumeration is unavailable.".into()); }
            EnumFontFamiliesExW(dc, &query, Some(collect), LPARAM(&mut families as *mut _ as isize), 0);
            ReleaseDC(None, dc);
        }
        let mut names = families.into_iter().collect::<Vec<String>>();
        names.sort_by_cached_key(|name| name.to_lowercase());
        Ok(names)
    }
    #[cfg(not(windows))]
    Ok(Vec::new())
}

#[cfg(all(test, windows))]
mod tests {
    #[test]
    fn lists_unique_windows_font_families() {
        let names = super::system_font_families().expect("Windows font family list");
        assert!(names.iter().any(|name| name.eq_ignore_ascii_case("Arial")));
        assert!(names.windows(2).all(|pair| pair[0] != pair[1]));
    }
}
