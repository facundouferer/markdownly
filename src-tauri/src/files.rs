use serde::Serialize;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

const MARKDOWN_EXTENSIONS: &[&str] = &["md", "markdown", "mdx", "mdown", "mkd"];
const IGNORED_DIRS: &[&str] = &["node_modules", "target", "dist", "build", "vendor"];

#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct TreeNode {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub children: Vec<TreeNode>,
}

pub fn read(path: &str) -> io::Result<String> {
    fs::read_to_string(path)
}

/// Writes through a temporary sibling file and a rename, so a crash mid-write
/// never leaves a truncated document behind. A symlink is written through to
/// its target (the link stays a link), and the file keeps its permissions.
pub fn write(path: &str, content: &str) -> io::Result<u64> {
    let given = Path::new(path);
    let is_link = fs::symlink_metadata(given)
        .map(|m| m.file_type().is_symlink())
        .unwrap_or(false);
    let target = if is_link {
        fs::canonicalize(given)?
    } else {
        given.to_path_buf()
    };
    let permissions = fs::metadata(&target).ok().map(|m| m.permissions());
    let tmp = target.with_extension(format!(
        "{}.markdownly-tmp",
        target.extension().and_then(|e| e.to_str()).unwrap_or("")
    ));
    let result = (|| {
        let mut file = fs::File::create(&tmp)?;
        io::Write::write_all(&mut file, content.as_bytes())?;
        file.sync_all()?;
        if let Some(permissions) = permissions {
            fs::set_permissions(&tmp, permissions)?;
        }
        fs::rename(&tmp, &target)
    })();
    if let Err(err) = result {
        let _ = fs::remove_file(&tmp);
        return Err(err);
    }
    mtime_ms(&target)
}

fn mtime_ms(path: &Path) -> io::Result<u64> {
    let modified = fs::metadata(path)?.modified()?;
    Ok(modified
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0))
}

/// Modified time in ms since the UNIX epoch, or `None` when the file is gone.
pub fn file_mtime(path: &str) -> io::Result<Option<u64>> {
    match mtime_ms(Path::new(path)) {
        Ok(ms) => Ok(Some(ms)),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

pub fn create_file(path: &str) -> Result<(), String> {
    let target = Path::new(path);
    fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(target)
        .map(|_| ())
        .map_err(|e| io_message(e, target))
}

pub fn create_dir(path: &str) -> Result<(), String> {
    let target = Path::new(path);
    fs::create_dir(target).map_err(|e| io_message(e, target))
}

/// Renames or moves a file or directory. Never overwrites, and refuses to move
/// a directory into itself or one of its descendants.
pub fn rename_path(from: &str, to: &str) -> Result<(), String> {
    let (from, to) = (Path::new(from), Path::new(to));
    let name = display_name(to);
    // symlink_metadata: a dangling symlink also counts as "exists". A target
    // that is the same file is a case-only rename on case-insensitive disks.
    let same_file = same_file::is_same_file(from, to).unwrap_or(false);
    if fs::symlink_metadata(to).is_ok() && !same_file {
        return Err(format!("Ya existe: {name}"));
    }
    if !from.exists() {
        return Err(format!("No existe: {}", display_name(from)));
    }
    if from.is_dir() {
        let source = from.canonicalize().map_err(|e| io_message(e, from))?;
        let parent = to
            .parent()
            .filter(|p| !p.as_os_str().is_empty())
            .unwrap_or_else(|| Path::new("."));
        let parent = parent.canonicalize().map_err(|e| io_message(e, parent))?;
        if parent.starts_with(&source) {
            return Err("No se puede mover una carpeta dentro de sí misma".into());
        }
    }
    fs::rename(from, to).map_err(|e| io_message(e, to))
}

/// Moves a file or folder to the OS trash.
pub fn trash_path(path: &str) -> Result<(), String> {
    let target = Path::new(path);
    if fs::symlink_metadata(target).is_err() {
        return Err(format!("No existe: {}", display_name(target)));
    }
    trash::delete(target).map_err(|e| format!("No se pudo enviar a la papelera: {e}"))
}

fn display_name(path: &Path) -> String {
    path.file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| path.to_string_lossy().into_owned())
}

fn io_message(e: io::Error, path: &Path) -> String {
    let name = display_name(path);
    match e.kind() {
        io::ErrorKind::AlreadyExists => format!("Ya existe: {name}"),
        io::ErrorKind::NotFound => format!("No existe: {name}"),
        io::ErrorKind::PermissionDenied => format!("Sin permiso: {name}"),
        _ => format!("{name}: {e}"),
    }
}

#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct SearchHit {
    pub path: String,
    pub line: usize,
    pub text: String,
}

const MAX_HIT_CHARS: usize = 200;

/// Case-insensitive substring search over the markdown files of `root`, using
/// the same skip rules and ordering as the tree.
pub fn search_folder(
    root: &str,
    query: &str,
    max_results: usize,
) -> Result<Vec<SearchHit>, String> {
    let needle = query.trim().to_lowercase();
    let mut hits = Vec::new();
    if needle.is_empty() || max_results == 0 {
        return Ok(hits);
    }
    let root = Path::new(root);
    if !root.is_dir() {
        return Err(format!("No existe: {}", display_name(root)));
    }
    search_dir(root, &needle, max_results, &mut hits);
    Ok(hits)
}

fn search_dir(dir: &Path, needle: &str, max: usize, hits: &mut Vec<SearchHit>) {
    let Ok(entries) = read_sorted(dir) else {
        return;
    };
    for entry in entries {
        if hits.len() >= max {
            return;
        }
        if entry.is_dir {
            search_dir(&entry.path, needle, max, hits);
        } else if let Ok(content) = fs::read_to_string(&entry.path) {
            let path = entry.path.to_string_lossy().into_owned();
            for (i, line) in content.lines().enumerate() {
                if line.to_lowercase().contains(needle) {
                    hits.push(SearchHit {
                        path: path.clone(),
                        line: i + 1,
                        text: line.trim().chars().take(MAX_HIT_CHARS).collect(),
                    });
                    if hits.len() >= max {
                        return;
                    }
                }
            }
        }
    }
}

/// Lists markdown files under `root`, keeping only directories that contain
/// markdown somewhere below. Hidden entries and build folders are skipped.
pub fn markdown_tree(root: &str) -> io::Result<Vec<TreeNode>> {
    walk(Path::new(root))
}

struct Entry {
    name: String,
    path: PathBuf,
    is_dir: bool,
}

/// Visible entries of `dir` that the tree and the search both care about:
/// directories first, then markdown files, each sorted by lowercase name.
fn read_sorted(dir: &Path) -> io::Result<Vec<Entry>> {
    let mut dirs = Vec::new();
    let mut files = Vec::new();

    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let name = entry.file_name().to_string_lossy().into_owned();
        if name.starts_with('.') {
            continue;
        }
        let path = entry.path();
        if entry.file_type()?.is_dir() {
            if !IGNORED_DIRS.contains(&name.as_str()) {
                dirs.push(Entry {
                    name,
                    path,
                    is_dir: true,
                });
            }
        } else if is_markdown(&path) {
            files.push(Entry {
                name,
                path,
                is_dir: false,
            });
        }
    }

    let by_name = |a: &Entry, b: &Entry| a.name.to_lowercase().cmp(&b.name.to_lowercase());
    dirs.sort_by(by_name);
    files.sort_by(by_name);
    dirs.extend(files);
    Ok(dirs)
}

fn walk(dir: &Path) -> io::Result<Vec<TreeNode>> {
    let mut nodes = Vec::new();
    for entry in read_sorted(dir)? {
        if entry.is_dir {
            let children = walk(&entry.path).unwrap_or_default();
            if !children.is_empty() {
                nodes.push(node(entry.name, &entry.path, true, children));
            }
        } else {
            nodes.push(node(entry.name, &entry.path, false, Vec::new()));
        }
    }
    Ok(nodes)
}

fn node(name: String, path: &Path, is_dir: bool, children: Vec<TreeNode>) -> TreeNode {
    TreeNode {
        name,
        path: path.to_string_lossy().into_owned(),
        is_dir,
        children,
    }
}

pub fn is_markdown(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| MARKDOWN_EXTENSIONS.contains(&e.to_lowercase().as_str()))
        .unwrap_or(false)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn names(nodes: &[TreeNode]) -> Vec<&str> {
        nodes.iter().map(|n| n.name.as_str()).collect()
    }

    #[test]
    fn write_then_read_round_trips_and_leaves_no_temp_file() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("note.md");
        let path = file.to_str().unwrap();

        write(path, "# one").unwrap();
        write(path, "# two").unwrap();

        assert_eq!(read(path).unwrap(), "# two");
        let entries: Vec<_> = fs::read_dir(dir.path()).unwrap().collect();
        assert_eq!(entries.len(), 1);
    }

    #[test]
    fn tree_lists_only_markdown_dirs_first_and_skips_hidden_and_ignored() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        fs::write(root.join("b.md"), "").unwrap();
        fs::write(root.join("A.markdown"), "").unwrap();
        fs::write(root.join("image.png"), "").unwrap();
        fs::create_dir(root.join("docs")).unwrap();
        fs::write(root.join("docs/guide.md"), "").unwrap();
        fs::create_dir(root.join("empty")).unwrap();
        fs::write(root.join("empty/data.json"), "").unwrap();
        fs::create_dir(root.join(".git")).unwrap();
        fs::write(root.join(".git/x.md"), "").unwrap();
        fs::create_dir(root.join("node_modules")).unwrap();
        fs::write(root.join("node_modules/readme.md"), "").unwrap();

        let tree = markdown_tree(root.to_str().unwrap()).unwrap();

        assert_eq!(names(&tree), vec!["docs", "A.markdown", "b.md"]);
        assert!(tree[0].is_dir);
        assert_eq!(names(&tree[0].children), vec!["guide.md"]);
    }

    #[test]
    fn tree_fails_for_missing_root() {
        assert!(markdown_tree("/definitely/not/here").is_err());
    }

    #[test]
    fn write_returns_the_mtime_that_file_mtime_reports() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("a.md");
        let path = path.to_str().unwrap();
        let ms = write(path, "x").unwrap();
        assert!(ms > 0);
        assert_eq!(file_mtime(path).unwrap(), Some(ms));
    }

    #[test]
    fn file_mtime_is_none_for_missing_file() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("nope.md");
        assert_eq!(file_mtime(path.to_str().unwrap()).unwrap(), None);
    }

    #[test]
    fn create_file_makes_empty_file_and_refuses_existing() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("new.md");
        let p = path.to_str().unwrap();
        create_file(p).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "");
        assert_eq!(create_file(p).unwrap_err(), "Ya existe: new.md");
    }

    #[test]
    fn create_file_fails_without_parent_dir() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("missing/new.md");
        assert!(create_file(path.to_str().unwrap()).is_err());
    }

    #[test]
    fn create_dir_makes_dir_and_refuses_existing() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("sub");
        let p = path.to_str().unwrap();
        create_dir(p).unwrap();
        assert!(path.is_dir());
        assert_eq!(create_dir(p).unwrap_err(), "Ya existe: sub");
    }

    #[test]
    fn rename_moves_files_and_refuses_existing_target() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        fs::write(root.join("a.md"), "a").unwrap();
        fs::write(root.join("b.md"), "b").unwrap();
        fs::create_dir(root.join("sub")).unwrap();
        let s = |n: &str| root.join(n).to_str().unwrap().to_string();

        assert_eq!(
            rename_path(&s("a.md"), &s("b.md")).unwrap_err(),
            "Ya existe: b.md"
        );
        rename_path(&s("a.md"), &s("sub/c.md")).unwrap();
        assert_eq!(fs::read_to_string(root.join("sub/c.md")).unwrap(), "a");
        assert!(!root.join("a.md").exists());
        assert!(rename_path(&s("ghost.md"), &s("d.md")).is_err());
    }

    #[test]
    fn rename_refuses_moving_dir_into_itself_or_descendant() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        fs::create_dir_all(root.join("a/b")).unwrap();
        let s = |n: &str| root.join(n).to_str().unwrap().to_string();

        assert!(rename_path(&s("a"), &s("a/x")).is_err());
        assert!(rename_path(&s("a"), &s("a/b/x")).is_err());
        rename_path(&s("a"), &s("renamed")).unwrap();
        assert!(root.join("renamed/b").is_dir());
    }

    #[test]
    fn trash_path_reports_missing_path_without_touching_trash() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("ghost.md");
        assert_eq!(
            trash_path(path.to_str().unwrap()).unwrap_err(),
            "No existe: ghost.md"
        );
    }

    fn search_fixture() -> tempfile::TempDir {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        fs::write(root.join("b.md"), "Hello World\nnothing\n  hello again  \n").unwrap();
        fs::write(root.join("data.txt"), "hello").unwrap();
        fs::create_dir(root.join("docs")).unwrap();
        fs::write(root.join("docs/g.md"), "HELLO from docs").unwrap();
        fs::create_dir(root.join("node_modules")).unwrap();
        fs::write(root.join("node_modules/x.md"), "hello").unwrap();
        fs::create_dir(root.join(".hidden")).unwrap();
        fs::write(root.join(".hidden/x.md"), "hello").unwrap();
        fs::write(root.join(".dot.md"), "hello").unwrap();
        dir
    }

    #[test]
    fn search_is_case_insensitive_ordered_and_skips_ignored() {
        let dir = search_fixture();
        let hits = search_folder(dir.path().to_str().unwrap(), "HeLLo", 50).unwrap();
        let summary: Vec<_> = hits
            .iter()
            .map(|h| {
                (
                    Path::new(&h.path)
                        .file_name()
                        .unwrap()
                        .to_str()
                        .unwrap()
                        .to_string(),
                    h.line,
                    h.text.clone(),
                )
            })
            .collect();
        assert_eq!(
            summary,
            vec![
                ("g.md".into(), 1, "HELLO from docs".into()),
                ("b.md".into(), 1, "Hello World".into()),
                ("b.md".into(), 3, "hello again".into()),
            ]
        );
    }

    #[test]
    fn search_respects_max_results_and_empty_query() {
        let dir = search_fixture();
        let root = dir.path().to_str().unwrap();
        assert_eq!(search_folder(root, "hello", 2).unwrap().len(), 2);
        assert!(search_folder(root, "   ", 10).unwrap().is_empty());
        assert!(search_folder(root, "", 10).unwrap().is_empty());
    }

    #[test]
    fn search_unicode_lowercase_and_truncates_long_lines() {
        let dir = tempfile::tempdir().unwrap();
        let long = format!("ÁRBOL {}", "é".repeat(300));
        fs::write(dir.path().join("u.md"), &long).unwrap();
        let hits = search_folder(dir.path().to_str().unwrap(), "árbol", 5).unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].text.chars().count(), 200);
    }

    #[test]
    fn search_fails_for_missing_root() {
        assert!(search_folder("/definitely/not/here", "x", 5).is_err());
    }

    #[test]
    fn rename_changing_only_letter_case_succeeds() {
        let dir = tempfile::tempdir().unwrap();
        let from = dir.path().join("Note.md");
        fs::write(&from, "x").unwrap();
        let to = dir.path().join("note.md");
        rename_path(from.to_str().unwrap(), to.to_str().unwrap()).unwrap();
        let names: Vec<String> = fs::read_dir(dir.path())
            .unwrap()
            .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        assert_eq!(names, vec!["note.md".to_string()]);
    }

    #[cfg(unix)]
    #[test]
    fn rename_refuses_to_replace_a_dangling_symlink() {
        let dir = tempfile::tempdir().unwrap();
        let from = dir.path().join("a.md");
        fs::write(&from, "x").unwrap();
        let to = dir.path().join("b.md");
        std::os::unix::fs::symlink(dir.path().join("missing.md"), &to).unwrap();
        assert!(rename_path(from.to_str().unwrap(), to.to_str().unwrap()).is_err());
        assert!(from.exists());
    }

    #[cfg(unix)]
    #[test]
    fn write_through_a_symlink_updates_the_target_and_keeps_permissions() {
        use std::os::unix::fs::PermissionsExt;
        let dir = tempfile::tempdir().unwrap();
        let real = dir.path().join("real.md");
        fs::write(&real, "old").unwrap();
        fs::set_permissions(&real, fs::Permissions::from_mode(0o600)).unwrap();
        let link = dir.path().join("link.md");
        std::os::unix::fs::symlink(&real, &link).unwrap();

        write(link.to_str().unwrap(), "new").unwrap();

        assert!(fs::symlink_metadata(&link).unwrap().file_type().is_symlink());
        assert_eq!(fs::read_to_string(&real).unwrap(), "new");
        assert_eq!(fs::metadata(&real).unwrap().permissions().mode() & 0o777, 0o600);
    }
}
