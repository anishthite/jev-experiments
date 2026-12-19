// The app is only a web view. It opens ../app/index.html, which links to the live games.
// There are no commands or plugins, so the websites cannot reach anything on the phone.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running the app");
}
