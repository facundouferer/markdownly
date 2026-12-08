use base64::{engine::general_purpose::STANDARD, Engine};
use std::fs;
use std::path::{Path, PathBuf};

pub const MAX_IMAGE_BYTES: u64 = 20 * 1024 * 1024;

pub fn image_mime(path: &Path) -> Option<&'static str> {
    let ext = path.extension()?.to_str()?.to_lowercase();
    Some(match ext.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "bmp" => "image/bmp",
        "ico" => "image/x-icon",
        "avif" => "image/avif",
        _ => return None,
    })
}

pub fn read_image_data_url(path: &str) -> Result<String, String> {
    read_image_data_url_limited(path, MAX_IMAGE_BYTES)
}

fn read_image_data_url_limited(path: &str, limit: u64) -> Result<String, String> {
    let p = Path::new(path);
    let mime = image_mime(p).ok_or("Formato de imagen no admitido")?;
    let meta = fs::metadata(p).map_err(|e| format!("No se pudo leer la imagen: {e}"))?;
    if meta.len() > limit {
        return Err("La imagen supera el tamaño máximo (20 MiB)".into());
    }
    let bytes = fs::read(p).map_err(|e| format!("No se pudo leer la imagen: {e}"))?;
    Ok(format!("data:{mime};base64,{}", STANDARD.encode(bytes)))
}

/// Keeps only the base name and replaces anything but letters, digits, `-`, `_`
/// and `.` with `-`. Empty (or dots-only) names become `image.png`.
pub fn sanitize_file_name(name: &str) -> String {
    let base = name.rsplit(['/', '\\']).next().unwrap_or("");
    let clean: String = base
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || matches!(c, '-' | '_' | '.') {
                c
            } else {
                '-'
            }
        })
        .collect();
    if clean.trim_matches('.').is_empty() {
        "image.png".into()
    } else {
        clean
    }
}

/// First free `name`, `name-1`, `name-2`, ... (suffix goes before the extension).
pub fn unique_name(dir: &Path, name: &str) -> String {
    if !dir.join(name).exists() {
        return name.to_string();
    }
    let (stem, ext) = match name.rfind('.') {
        Some(i) if i > 0 => (&name[..i], &name[i..]),
        _ => (name, ""),
    };
    (1..)
        .map(|n| format!("{stem}-{n}{ext}"))
        .find(|candidate| !dir.join(candidate).exists())
        .expect("infinite range")
}

fn assets_dir(doc_path: &str) -> Result<PathBuf, String> {
    let dir = Path::new(doc_path)
        .parent()
        .ok_or("Ruta de documento inválida")?
        .join("assets");
    fs::create_dir_all(&dir).map_err(|e| format!("No se pudo crear assets: {e}"))?;
    Ok(dir)
}

pub fn save_asset(doc_path: &str, file_name: &str, bytes: &[u8]) -> Result<String, String> {
    let dir = assets_dir(doc_path)?;
    let name = unique_name(&dir, &sanitize_file_name(file_name));
    fs::write(dir.join(&name), bytes).map_err(|e| format!("No se pudo guardar la imagen: {e}"))?;
    Ok(format!("assets/{name}"))
}

pub fn copy_asset(doc_path: &str, source_path: &str) -> Result<String, String> {
    let source = Path::new(source_path);
    image_mime(source).ok_or("Formato de imagen no admitido")?;
    let file_name = source
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let dir = assets_dir(doc_path)?;
    let name = unique_name(&dir, &sanitize_file_name(&file_name));
    fs::copy(source, dir.join(&name)).map_err(|e| format!("No se pudo copiar la imagen: {e}"))?;
    Ok(format!("assets/{name}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn data_url_uses_mime_by_extension() {
        let dir = tempfile::tempdir().unwrap();
        let png = dir.path().join("a.PNG");
        fs::write(&png, b"hi").unwrap();
        assert_eq!(
            read_image_data_url(png.to_str().unwrap()).unwrap(),
            "data:image/png;base64,aGk="
        );
        for (ext, mime) in [
            ("jpg", "image/jpeg"),
            ("jpeg", "image/jpeg"),
            ("gif", "image/gif"),
            ("webp", "image/webp"),
            ("svg", "image/svg+xml"),
            ("bmp", "image/bmp"),
            ("ico", "image/x-icon"),
            ("avif", "image/avif"),
        ] {
            assert_eq!(image_mime(Path::new(&format!("x.{ext}"))), Some(mime));
        }
    }

    #[test]
    fn data_url_rejects_non_image_missing_and_oversized() {
        let dir = tempfile::tempdir().unwrap();
        let txt = dir.path().join("a.txt");
        fs::write(&txt, b"x").unwrap();
        assert!(read_image_data_url(txt.to_str().unwrap()).is_err());
        let missing = dir.path().join("m.png");
        assert!(read_image_data_url(missing.to_str().unwrap()).is_err());
        let big = dir.path().join("big.png");
        fs::write(&big, [0u8; 11]).unwrap();
        assert!(read_image_data_url_limited(big.to_str().unwrap(), 10).is_err());
        assert!(read_image_data_url_limited(big.to_str().unwrap(), 11).is_ok());
    }

    #[test]
    fn sanitize_cases() {
        assert_eq!(sanitize_file_name("foto.png"), "foto.png");
        assert_eq!(sanitize_file_name("mi foto (1).png"), "mi-foto--1-.png");
        assert_eq!(sanitize_file_name("../../etc/pass wd.png"), "pass-wd.png");
        assert_eq!(sanitize_file_name("C:\\x\\a b.jpg"), "a-b.jpg");
        assert_eq!(sanitize_file_name("año.png"), "año.png");
        assert_eq!(sanitize_file_name(""), "image.png");
        assert_eq!(sanitize_file_name("dir/"), "image.png");
        assert_eq!(sanitize_file_name(".."), "image.png");
    }

    #[test]
    fn save_asset_creates_dir_and_numbers_duplicates() {
        let dir = tempfile::tempdir().unwrap();
        let doc = dir.path().join("note.md");
        let doc = doc.to_str().unwrap();
        assert_eq!(
            save_asset(doc, "foto.png", b"1").unwrap(),
            "assets/foto.png"
        );
        assert_eq!(
            save_asset(doc, "foto.png", b"2").unwrap(),
            "assets/foto-1.png"
        );
        assert_eq!(
            save_asset(doc, "foto.png", b"3").unwrap(),
            "assets/foto-2.png"
        );
        assert_eq!(
            fs::read(dir.path().join("assets/foto-1.png")).unwrap(),
            b"2"
        );
        assert_eq!(save_asset(doc, "", b"4").unwrap(), "assets/image.png");
    }

    #[test]
    fn copy_asset_copies_and_rejects_non_images() {
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("pic one.jpg");
        fs::write(&src, b"jpg").unwrap();
        let txt = dir.path().join("a.txt");
        fs::write(&txt, b"t").unwrap();
        let doc = dir.path().join("sub");
        fs::create_dir(&doc).unwrap();
        let doc = doc.join("n.md");
        let doc = doc.to_str().unwrap();

        assert_eq!(
            copy_asset(doc, src.to_str().unwrap()).unwrap(),
            "assets/pic-one.jpg"
        );
        assert_eq!(
            copy_asset(doc, src.to_str().unwrap()).unwrap(),
            "assets/pic-one-1.jpg"
        );
        assert_eq!(
            fs::read(dir.path().join("sub/assets/pic-one.jpg")).unwrap(),
            b"jpg"
        );
        assert!(copy_asset(doc, txt.to_str().unwrap()).is_err());
        assert!(copy_asset(doc, dir.path().join("none.png").to_str().unwrap()).is_err());
    }
}
