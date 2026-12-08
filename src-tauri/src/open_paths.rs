use std::path::Path;
use std::sync::Mutex;

/// Markdown paths received before the frontend asked for them.
#[derive(Default)]
pub struct PendingPaths(pub Mutex<Vec<String>>);

impl PendingPaths {
    pub fn push(&self, paths: &[String]) {
        if let Ok(mut guard) = self.0.lock() {
            guard.extend(paths.iter().cloned());
        }
    }

    pub fn take(&self) -> Vec<String> {
        self.0
            .lock()
            .map(|mut g| std::mem::take(&mut *g))
            .unwrap_or_default()
    }
}

/// Existing files among CLI args (argv[0] and `-flags` skipped).
pub fn paths_from_args<I: IntoIterator<Item = String>>(args: I) -> Vec<String> {
    args.into_iter()
        .skip(1)
        .filter(|a| !a.starts_with('-'))
        .filter(|a| Path::new(a).is_file() && crate::files::is_markdown(Path::new(a)))
        .collect()
}

/// `file://` URLs to local paths; anything else is ignored.
pub fn paths_from_urls<I: IntoIterator<Item = url::Url>>(urls: I) -> Vec<String> {
    urls.into_iter()
        .filter(|u| u.scheme() == "file")
        .filter_map(|u| u.to_file_path().ok())
        .filter(|p| crate::files::is_markdown(p))
        .map(|p| p.to_string_lossy().into_owned())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn args_skip_program_flags_and_missing_files() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("a.md");
        std::fs::write(&file, "").unwrap();
        let f = file.to_str().unwrap().to_string();
        let args = vec![
            f.clone(),
            "--flag".into(),
            f.clone(),
            "/no/such.md".into(),
            dir.path().to_str().unwrap().into(),
        ];
        // argv[0] is skipped, so only the second `f` survives.
        assert_eq!(paths_from_args(args), vec![f]);
    }

    #[test]
    fn urls_become_paths_and_non_file_urls_are_ignored() {
        let urls = vec![
            url::Url::parse("file:///tmp/my%20note.md").unwrap(),
            url::Url::parse("https://example.com/a.md").unwrap(),
        ];
        assert_eq!(paths_from_urls(urls), vec!["/tmp/my note.md".to_string()]);
    }

    #[test]
    fn pending_take_returns_and_clears() {
        let p = PendingPaths::default();
        p.push(&["a".into(), "b".into()]);
        assert_eq!(p.take(), vec!["a", "b"]);
        assert!(p.take().is_empty());
    }
}
