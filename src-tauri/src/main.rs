#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager};

/// Same folder the Electron versions used (%APPDATA%\pinvas), so existing boards keep loading.
fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let base = app.path().data_dir().map_err(|e| e.to_string())?;
    let dir = base.join("pinvas");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

fn file_of(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    let file = match name {
        "boards" => "boards.json",
        "settings" => "settings.json",
        _ => return Err("unknown file".into()),
    };
    Ok(data_dir(app)?.join(file))
}

/// Returns the raw JSON text, or null when the file does not exist yet.
#[tauri::command]
async fn load(app: AppHandle, name: String) -> Result<Option<String>, String> {
    let path = file_of(&app, &name)?;
    Ok(fs::read_to_string(path).ok())
}

/// Atomic write: write a temp file, then rename over the real one.
#[tauri::command]
async fn save(app: AppHandle, name: String, data: String) -> Result<bool, String> {
    let path = file_of(&app, &name)?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, data).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
fn data_path(app: AppHandle) -> Result<String, String> {
    Ok(data_dir(&app)?.to_string_lossy().into_owned())
}

#[tauri::command]
fn app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
fn open_data_folder(app: AppHandle) -> Result<(), String> {
    let dir = data_dir(&app)?;
    #[cfg(target_os = "windows")]
    let program = "explorer";
    #[cfg(target_os = "macos")]
    let program = "open";
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    let program = "xdg-open";
    std::process::Command::new(program)
        .arg(dir)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// Returns true when the file was written, false when the dialog was cancelled.
#[tauri::command]
async fn export_file(name: String, text: String) -> Result<bool, String> {
    let picked = rfd::AsyncFileDialog::new()
        .set_file_name(name)
        .add_filter("JSON", &["json"])
        .save_file()
        .await;
    match picked {
        Some(handle) => {
            fs::write(handle.path(), text).map_err(|e| e.to_string())?;
            Ok(true)
        }
        None => Ok(false),
    }
}

/// Returns the file's text, or null when the dialog was cancelled.
#[tauri::command]
async fn import_file() -> Result<Option<String>, String> {
    let picked = rfd::AsyncFileDialog::new()
        .add_filter("JSON", &["json"])
        .pick_file()
        .await;
    match picked {
        Some(handle) => fs::read_to_string(handle.path())
            .map(Some)
            .map_err(|e| e.to_string()),
        None => Ok(None),
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            load,
            save,
            data_path,
            app_version,
            open_data_folder,
            export_file,
            import_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running the app");
}
