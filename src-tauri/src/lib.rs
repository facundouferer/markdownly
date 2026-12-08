mod assets;
mod files;
mod open_paths;
mod pdf;
mod render;

use files::{SearchHit, TreeNode};
use open_paths::PendingPaths;
use tauri::{Emitter, Manager};

// Runs off the main thread: may touch many or large files.
#[tauri::command(async)]
fn read_file(path: String) -> Result<String, String> {
    files::read(&path).map_err(|e| e.to_string())
}

// Runs off the main thread: may touch many or large files.
#[tauri::command(async)]
fn write_file(path: String, content: String) -> Result<u64, String> {
    files::write(&path, &content).map_err(|e| e.to_string())
}

#[tauri::command]
fn file_mtime(path: String) -> Result<Option<u64>, String> {
    files::file_mtime(&path).map_err(|e| e.to_string())
}

// Runs off the main thread: may touch many or large files.
#[tauri::command(async)]
fn list_markdown_tree(root: String) -> Result<Vec<TreeNode>, String> {
    files::markdown_tree(&root).map_err(|e| e.to_string())
}

#[tauri::command]
fn create_file(path: String) -> Result<(), String> {
    files::create_file(&path)
}

#[tauri::command]
fn create_dir(path: String) -> Result<(), String> {
    files::create_dir(&path)
}

#[tauri::command]
fn rename_path(from: String, to: String) -> Result<(), String> {
    files::rename_path(&from, &to)
}

#[tauri::command]
fn trash_path(path: String) -> Result<(), String> {
    files::trash_path(&path)
}

// Runs off the main thread: may touch many or large files.
#[tauri::command(async)]
fn search_folder(
    root: String,
    query: String,
    max_results: usize,
) -> Result<Vec<SearchHit>, String> {
    files::search_folder(&root, &query, max_results)
}

// Runs off the main thread: may touch many or large files.
#[tauri::command(async)]
fn read_image_data_url(path: String) -> Result<String, String> {
    assets::read_image_data_url(&path)
}

// Runs off the main thread: may touch many or large files.
#[tauri::command(async)]
fn save_asset(doc_path: String, file_name: String, bytes: Vec<u8>) -> Result<String, String> {
    assets::save_asset(&doc_path, &file_name, &bytes)
}

// Runs off the main thread: may touch many or large files.
#[tauri::command(async)]
fn copy_asset(doc_path: String, source_path: String) -> Result<String, String> {
    assets::copy_asset(&doc_path, &source_path)
}

// Runs off the main thread: may touch many or large files.
#[tauri::command(async)]
fn render_html(source: String) -> String {
    render::render_html(&source)
}

#[tauri::command]
fn take_pending_paths(state: tauri::State<'_, PendingPaths>) -> Vec<String> {
    state.take()
}

/// Remembers the paths for the frontend's startup call and also announces them
/// on `open-paths` for a frontend that is already listening.
fn deliver_paths(app: &tauri::AppHandle, paths: Vec<String>) {
    if paths.is_empty() {
        return;
    }
    app.state::<PendingPaths>().push(&paths);
    let _ = app.emit("open-paths", paths);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
        deliver_paths(app, open_paths::paths_from_args(argv));
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }));

    let app = builder
        .plugin(tauri_plugin_dialog::init())
        .manage(PendingPaths::default())
        .setup(|app| {
            app.state::<PendingPaths>()
                .push(&open_paths::paths_from_args(std::env::args()));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_file,
            write_file,
            file_mtime,
            list_markdown_tree,
            create_file,
            create_dir,
            rename_path,
            trash_path,
            search_folder,
            read_image_data_url,
            save_asset,
            copy_asset,
            render_html,
            take_pending_paths,
            pdf::export_pdf,
            pdf::print_page
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|_app, _event| {
        #[cfg(any(target_os = "macos", target_os = "ios"))]
        if let tauri::RunEvent::Opened { urls } = _event {
            deliver_paths(_app, open_paths::paths_from_urls(urls));
        }
    });
}
