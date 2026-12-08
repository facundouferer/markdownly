//! Native printing and PDF export with configurable page margins.
//!
//! Each platform uses its webview engine, so the PDF has real (selectable) text,
//! pagination and the page's `@media print` styles:
//! - macOS: WebKit's `NSPrintOperation`, saved straight to a file.
//! - Windows: WebView2's `PrintToPdf`.
//! - Linux: not available; the frontend falls back to the print dialog.
//!
//! The frontend also sets a CSS `@page` rule with the same margins. WebKit gives
//! that rule precedence over `NSPrintInfo` (checked: a PDF exported with 10 mm in
//! `NSPrintInfo` and 30 mm in `@page` has 30 mm margins), so both must agree.

use serde::Deserialize;

/// Page margins in millimetres.
#[derive(Debug, Clone, Copy, Deserialize)]
pub struct Margins {
    pub top: f64,
    pub right: f64,
    pub bottom: f64,
    pub left: f64,
}

/// A4 paper size in millimetres.
pub const A4_MM: (f64, f64) = (210.0, 297.0);

#[cfg(any(target_os = "macos", test))]
pub fn mm_to_points(mm: f64) -> f64 {
    mm * 72.0 / 25.4
}

#[cfg(any(windows, test))]
pub fn mm_to_inches(mm: f64) -> f64 {
    mm / 25.4
}

/// Error returned where the platform has no native PDF export.
#[cfg(not(target_os = "macos"))]
pub const UNSUPPORTED: &str = "unsupported";

/// Waits for the platform's "finished" callback.
#[cfg(any(target_os = "macos", windows))]
fn wait(rx: std::sync::mpsc::Receiver<Result<(), String>>) -> Result<(), String> {
    rx.recv_timeout(std::time::Duration::from_secs(120))
        .map_err(|_| "La exportación a PDF no terminó a tiempo.".to_string())?
}

/// Writes the current page to `path` as an A4 PDF.
#[tauri::command(async)]
pub fn export_pdf(webview: tauri::Webview, path: String, margins: Margins) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let (tx, rx) = std::sync::mpsc::channel();
        webview
            .with_webview(move |pw| {
                let result = mac::run(pw.inner(), Some(&path), margins, tx.clone());
                if let Err(err) = result {
                    let _ = tx.send(Err(err));
                }
            })
            .map_err(|e| e.to_string())?;
        wait(rx)
    }
    #[cfg(windows)]
    {
        let (tx, rx) = std::sync::mpsc::channel();
        webview
            .with_webview(move |pw| {
                if let Err(err) = win::print_to_pdf(&pw, &path, margins, tx.clone()) {
                    let _ = tx.send(Err(err));
                }
            })
            .map_err(|e| e.to_string())?;
        wait(rx)
    }
    #[cfg(not(any(target_os = "macos", windows)))]
    {
        let _ = (webview, path, margins);
        Err(UNSUPPORTED.into())
    }
}

/// Opens the system print dialog with the given margins (macOS). Elsewhere the
/// frontend prints with `window.print()` and a CSS `@page` rule.
#[tauri::command(async)]
pub fn print_page(webview: tauri::Webview, margins: Margins) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let (tx, rx) = std::sync::mpsc::channel();
        webview
            .with_webview(move |pw| {
                if let Err(err) = mac::run(pw.inner(), None, margins, tx.clone()) {
                    let _ = tx.send(Err(err));
                }
            })
            .map_err(|e| e.to_string())?;
        // The dialog stays open as long as the user wants: don't time out.
        rx.recv().map_err(|e| e.to_string())?
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (webview, margins);
        Err(UNSUPPORTED.into())
    }
}

#[cfg(target_os = "macos")]
mod mac {
    use super::{mm_to_points, Margins, A4_MM};
    use std::cell::Cell;
    use std::ffi::c_void;
    use std::sync::mpsc::Sender;

    use objc2::rc::Retained;
    use objc2::runtime::{AnyObject, Bool, NSObject};
    use objc2::{define_class, msg_send, sel, AllocAnyThread, DefinedClass};
    use objc2_app_kit::{
        NSPrintInfo, NSPrintJobSavingURL, NSPrintOperation, NSPrintSaveJob, NSPrintingPaginationMode,
    };
    use objc2_foundation::{NSCopying, NSSize, NSString, NSURL};
    use objc2_web_kit::WKWebView;

    pub struct Ivars {
        done: Cell<Option<Sender<Result<(), String>>>>,
    }

    define_class!(
        #[unsafe(super(NSObject))]
        #[name = "MarkdownlyPrintDelegate"]
        #[ivars = Ivars]
        pub struct PrintDelegate;

        impl PrintDelegate {
            #[unsafe(method(printOperationDidRun:success:contextInfo:))]
            fn did_run(&self, _op: &NSPrintOperation, success: Bool, _ctx: *mut c_void) {
                if let Some(tx) = self.ivars().done.take() {
                    // A cancelled print dialog is not an error.
                    let _ = tx.send(if success.as_bool() { Ok(()) } else { Err("cancelled".into()) });
                }
            }
        }
    );

    impl PrintDelegate {
        fn new(done: Sender<Result<(), String>>) -> Retained<Self> {
            let this = Self::alloc().set_ivars(Ivars { done: Cell::new(Some(done)) });
            unsafe { msg_send![super(this), init] }
        }
    }

    /// Prints the webview: to `pdf_path` without any dialog, or through the
    /// print dialog when `pdf_path` is `None`. Must run on the main thread.
    pub fn run(
        webview: *mut c_void,
        pdf_path: Option<&str>,
        margins: Margins,
        done: Sender<Result<(), String>>,
    ) -> Result<(), String> {
        let webview: &WKWebView = unsafe { &*(webview as *const WKWebView) };
        let window = webview.window().ok_or("La ventana no está disponible.")?;

        let info: Retained<NSPrintInfo> = NSPrintInfo::sharedPrintInfo().copy();
        info.setPaperSize(NSSize::new(mm_to_points(A4_MM.0), mm_to_points(A4_MM.1)));
        info.setTopMargin(mm_to_points(margins.top));
        info.setRightMargin(mm_to_points(margins.right));
        info.setBottomMargin(mm_to_points(margins.bottom));
        info.setLeftMargin(mm_to_points(margins.left));
        info.setHorizontalPagination(NSPrintingPaginationMode::Fit);
        info.setVerticalPagination(NSPrintingPaginationMode::Automatic);
        info.setHorizontallyCentered(false);
        info.setVerticallyCentered(false);

        if let Some(path) = pdf_path {
            let url = NSURL::fileURLWithPath(&NSString::from_str(path));
            unsafe {
                info.setJobDisposition(NSPrintSaveJob);
                let dict = info.dictionary();
                let key: &AnyObject = NSPrintJobSavingURL.as_ref();
                let () = msg_send![&*dict, setObject: &*url, forKey: key];
            }
        }

        let op = unsafe { webview.printOperationWithPrintInfo(&info) };
        op.setShowsPrintPanel(pdf_path.is_none());
        op.setShowsProgressPanel(pdf_path.is_none());
        // WKWebView prints blank pages unless its print view has a real frame.
        if let Some(view) = op.view() {
            view.setFrame(webview.frame());
        }

        let delegate = PrintDelegate::new(done);
        unsafe {
            op.runOperationModalForWindow_delegate_didRunSelector_contextInfo(
                &window,
                Some(&delegate),
                Some(sel!(printOperationDidRun:success:contextInfo:)),
                std::ptr::null_mut(),
            );
        }
        // AppKit does not retain the delegate; keep it alive until the callback.
        std::mem::forget(delegate);
        Ok(())
    }
}

#[cfg(windows)]
mod win {
    use super::{mm_to_inches, Margins, A4_MM};
    use std::sync::mpsc::Sender;
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2Environment6, ICoreWebView2_7, COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT,
    };
    use webview2_com::PrintToPdfCompletedHandler;
    use windows::core::{Interface, HSTRING};

    pub fn print_to_pdf(
        pw: &tauri::webview::PlatformWebview,
        path: &str,
        margins: Margins,
        done: Sender<Result<(), String>>,
    ) -> Result<(), String> {
        unsafe {
            let webview = pw
                .controller()
                .CoreWebView2()
                .and_then(|w| w.cast::<ICoreWebView2_7>())
                .map_err(|e| e.to_string())?;
            let env = pw.environment().cast::<ICoreWebView2Environment6>().map_err(|e| e.to_string())?;
            let settings = env.CreatePrintSettings().map_err(|e| e.to_string())?;
            settings.SetOrientation(COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT).map_err(|e| e.to_string())?;
            settings.SetPageWidth(mm_to_inches(A4_MM.0)).map_err(|e| e.to_string())?;
            settings.SetPageHeight(mm_to_inches(A4_MM.1)).map_err(|e| e.to_string())?;
            settings.SetMarginTop(mm_to_inches(margins.top)).map_err(|e| e.to_string())?;
            settings.SetMarginRight(mm_to_inches(margins.right)).map_err(|e| e.to_string())?;
            settings.SetMarginBottom(mm_to_inches(margins.bottom)).map_err(|e| e.to_string())?;
            settings.SetMarginLeft(mm_to_inches(margins.left)).map_err(|e| e.to_string())?;
            settings.SetShouldPrintBackgrounds(true).map_err(|e| e.to_string())?;
            settings.SetShouldPrintHeaderAndFooter(false).map_err(|e| e.to_string())?;

            let handler = PrintToPdfCompletedHandler::create(Box::new(move |result, success| {
                let outcome = match result {
                    Err(err) => Err(err.to_string()),
                    Ok(()) if !success => Err("No se pudo generar el PDF.".to_string()),
                    Ok(()) => Ok(()),
                };
                let _ = done.send(outcome);
                Ok(())
            }));
            webview
                .PrintToPdf(&HSTRING::from(path), &settings, &handler)
                .map_err(|e| e.to_string())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_millimetres_to_points_and_inches() {
        assert!((mm_to_points(25.4) - 72.0).abs() < 1e-9);
        assert!((mm_to_inches(254.0) - 10.0).abs() < 1e-9);
        // A4 is 595.28 × 841.89 points.
        assert!((mm_to_points(A4_MM.0) - 595.28).abs() < 0.01);
        assert!((mm_to_points(A4_MM.1) - 841.89).abs() < 0.01);
    }
}
