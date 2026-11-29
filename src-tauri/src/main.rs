// Piekour desktop shell. Loads only the bundled game (dist/) and refuses to
// navigate anywhere else. No commands, plugins or capabilities are exposed to
// the page, and the CSP in tauri.conf.json blocks all network access.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{Url, WebviewUrl, WebviewWindowBuilder};

/// The bundled app's own origin: tauri://localhost (macOS, Linux) or
/// http(s)://tauri.localhost (Windows).
fn is_bundled(url: &Url) -> bool {
    match url.scheme() {
        "tauri" => url.host_str() == Some("localhost"),
        "http" | "https" => url.host_str() == Some("tauri.localhost"),
        _ => false,
    }
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Piekour")
                .inner_size(1280.0, 720.0)
                .min_inner_size(640.0, 360.0)
                .on_navigation(|url| is_bundled(url))
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Piekour");
}
