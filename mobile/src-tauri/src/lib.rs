// The app is only a web view. It opens ../app/index.html, which links to the live games.
// There are no commands or plugins, so the websites cannot reach anything on the phone.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|_app| {
            #[cfg(target_os = "ios")]
            fill_screen(_app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the app");
}

/// iOS makes the page shorter by the height of the notch and home bar, which leaves an empty band at
/// the bottom. The pages already leave room for both, so let them use the whole screen.
/// This also turns off the rubber-band effect when you drag a page that does not scroll.
#[cfg(target_os = "ios")]
fn fill_screen(app: &tauri::App) -> tauri::Result<()> {
    use objc2::{msg_send, runtime::{AnyObject, Bool}};
    use tauri::Manager;

    const NEVER: isize = 2; // UIScrollViewContentInsetAdjustmentNever
    let window = app.get_webview_window("main").expect("tauri.conf.json defines the main window");
    window.with_webview(|webview| unsafe {
        let webview = webview.inner() as *mut AnyObject;
        let scroll: *mut AnyObject = msg_send![webview, scrollView];
        let _: () = msg_send![scroll, setContentInsetAdjustmentBehavior: NEVER];
        let _: () = msg_send![scroll, setBounces: Bool::NO];
    })
}
