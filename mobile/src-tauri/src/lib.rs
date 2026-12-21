use tauri::{
    plugin::{Builder, TauriPlugin},
    utils::config::WebviewUrl,
    Wry,
};

// The app is only a web view. It opens ../app/index.html, which links to the live games, or one game
// directly when it is built from a file in ../games.
// There are no commands, so the websites cannot reach anything on the phone.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let context = tauri::generate_context!();
    let game = match &context.config().app.windows[0].url {
        WebviewUrl::External(url) => url.host_str().map(String::from),
        _ => None,
    };
    let mut app = tauri::Builder::default();
    if let Some(host) = game {
        app = app.plugin(one_game(host));
    }
    app.setup(|_app| {
        #[cfg(target_os = "ios")]
        fill_screen(_app)?;
        Ok(())
    })
    .run(context)
    .expect("error while running the app");
}

/// Keeps an app with one game on that game. The page's links to the other games are hidden, and links to
/// any other site open in Safari, because the app has no back button to return with.
fn one_game(host: String) -> TauriPlugin<Wry> {
    const HIDE_OTHER_GAMES: &str = r#"{
        const style = document.createElement("style");
        style.textContent = ".games a:not([aria-current]) { display: none }";
        document.documentElement.append(style);
    }"#;
    Builder::new("one-game")
        .js_init_script(HIDE_OTHER_GAMES)
        .on_navigation(move |_, url| {
            let stay = !matches!(url.scheme(), "http" | "https") || url.host_str() == Some(&host);
            if !stay {
                open_in_browser(url.as_str());
            }
            stay
        })
        .build()
}

#[cfg(target_os = "ios")]
fn open_in_browser(url: &str) {
    use objc2::{class, msg_send, runtime::{AnyObject, Bool}};

    let Ok(url) = std::ffi::CString::new(url) else { return };
    // Web views ask about navigation on the main thread, which is where UIApplication must be used.
    unsafe {
        let text: *mut AnyObject = msg_send![class!(NSString), stringWithUTF8String: url.as_ptr()];
        let url: *mut AnyObject = msg_send![class!(NSURL), URLWithString: text];
        if url.is_null() {
            return;
        }
        let app: *mut AnyObject = msg_send![class!(UIApplication), sharedApplication];
        let options: *mut AnyObject = msg_send![class!(NSDictionary), dictionary];
        let done: Option<&block2::Block<dyn Fn(Bool)>> = None;
        let _: () = msg_send![app, openURL: url, options: options, completionHandler: done];
    }
}

#[cfg(not(target_os = "ios"))]
fn open_in_browser(url: &str) {
    println!("This link opens in Safari on a phone: {url}");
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
