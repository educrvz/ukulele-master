import Cocoa
import WebKit
import UniformTypeIdentifiers

final class AppDelegate: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate {
    private let homeURL = URL(string: "https://ukulele-master-two.vercel.app/")!
    private var window: NSWindow!
    private var webView: WKWebView!
    private var activeDownloads: [WKDownload: URL] = [:]

    private var pendingImport: String?

    func applicationDidFinishLaunching(_ notification: Notification) {
        buildMenu()
        buildWindow()
        if !loadClipboardImport() {
            webView.load(URLRequest(url: importURL(pendingImport) ?? startURL()))
        }
        pendingImport = nil
        NSApp.activate(ignoringOtherApps: true)
    }

    // MARK: - Progress hand-off through the clipboard (v5.5, 2026-12-09)
    // Brave silently drops a ukulelemaster:// link that carries a large payload, so the Brave copy now copies
    // "UKE-IMPORT-ALL:<json>" to the clipboard. On launch, on the link and on reopen, the app takes it,
    // clears it from the clipboard, and hands it to js/migrate.js as window.__ukeImportAll before any page script.
    private let clipMark = "UKE-IMPORT-ALL:"

    // The deployment is behind Vercel Authentication. With the local access key (Info.plist UKVercelBypass, added by
    // build-macos-app.sh from a file outside Git), Vercel sets its access cookie and redirects to "/", so no sign-in.
    private func startURL() -> URL {
        guard let key = Bundle.main.object(forInfoDictionaryKey: "UKVercelBypass") as? String, !key.isEmpty,
              var c = URLComponents(url: homeURL, resolvingAgainstBaseURL: false) else { return homeURL }
        c.queryItems = [URLQueryItem(name: "x-vercel-protection-bypass", value: key),
                        URLQueryItem(name: "x-vercel-set-bypass-cookie", value: "true")]
        return c.url ?? homeURL
    }
    @discardableResult
    private func loadClipboardImport() -> Bool {
        let pb = NSPasteboard.general
        guard let text = pb.string(forType: .string), text.hasPrefix(clipMark) else { return false }
        let payload = String(text.dropFirst(clipMark.count))
        guard let data = try? JSONSerialization.data(withJSONObject: [payload]),
              let arrayLiteral = String(data: data, encoding: .utf8) else { return false }
        let ucc = webView.configuration.userContentController
        ucc.removeAllUserScripts()
        // Only the app's own page may take it. A Vercel sign-in page can come first (the deployment is protected);
        // the script stays installed through sign-in and is removed once the app page itself has loaded.
        ucc.addUserScript(WKUserScript(source: "if (location.hostname === '\(homeURL.host!)') window.__ukeImportAll = \(arrayLiteral)[0];",
                                       injectionTime: .atDocumentStart, forMainFrameOnly: true))
        importInFlight = true
        webView.load(URLRequest(url: startURL()))  // always a full page load, so js/migrate.js runs
        window.makeKeyAndOrderFront(nil)
        return true
    }

    // The injected payload is for one load of the app page only; a later reload must not import again.
    // The clipboard is cleared only then, so a sign-in detour or a quit before it loses nothing.
    private var importInFlight = false
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard importInFlight, webView.url?.host == homeURL.host else { return }
        importInFlight = false
        webView.configuration.userContentController.removeAllUserScripts()
        let pb = NSPasteboard.general
        if pb.string(forType: .string)?.hasPrefix(clipMark) == true { pb.clearContents() }
    }

    // MARK: - Progress hand-off from the Brave web-app: ukulelemaster://import#<url-encoded JSON>
    // The page (js/migrate.js) reads #uke-import-all=<same payload> before the app starts.
    func application(_ application: NSApplication, open urls: [URL]) {
        guard let url = urls.first(where: { $0.scheme?.lowercased() == "ukulelemaster" }) else { return }
        if webView != nil, loadClipboardImport() { return }  // cold launch: applicationDidFinishLaunching checks it
        let raw = url.absoluteString
        guard let hash = raw.firstIndex(of: "#") else { return }
        let payload = String(raw[raw.index(after: hash)...])
        if webView == nil {
            pendingImport = payload  // cold launch: applicationDidFinishLaunching loads it
        } else if let target = importURL(payload) {
            webView.load(URLRequest(url: target))
            window.makeKeyAndOrderFront(nil)
        }
    }

    private func importURL(_ payload: String?) -> URL? {
        guard let payload, !payload.isEmpty else { return nil }
        // A unique query forces a full page load. A hash-only change on the already open page would be a
        // same-document navigation, and js/migrate.js would never see the payload.
        let stamp = Int(Date().timeIntervalSince1970 * 1000)
        return URL(string: homeURL.absoluteString + "?import=\(stamp)#uke-import-all=" + payload)
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if loadClipboardImport() { return true }
        if !flag {
            window.makeKeyAndOrderFront(nil)
        }
        return true
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return false
    }

    private func buildWindow() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.isElementFullscreenEnabled = true

        webView = WKWebView(frame: .zero, configuration: config)
        webView.uiDelegate = self
        webView.navigationDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.customUserAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15 UkuleleMasterMac/5.6"

        let rect = NSRect(x: 0, y: 0, width: 1180, height: 820)
        window = NSWindow(
            contentRect: rect,
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "Ukulele Master"
        window.minSize = NSSize(width: 420, height: 640)
        window.backgroundColor = NSColor(calibratedRed: 1.0, green: 0.965, blue: 0.91, alpha: 1.0)
        // Stay strictly on the Space/Desktop where the window is opened (never follow across Spaces).
        window.collectionBehavior = [.managed, .fullScreenPrimary]
        window.isReleasedWhenClosed = false
        window.contentView = webView
        window.center()
        window.setFrameAutosaveName("UkuleleMasterMainWindow")
        window.makeKeyAndOrderFront(nil)
    }

    private func buildMenu() {
        let mainMenu = NSMenu()

        // App menu
        let appItem = NSMenuItem()
        mainMenu.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "About Ukulele Master", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Hide Ukulele Master", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let hideOthers = appMenu.addItem(withTitle: "Hide Others", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        hideOthers.keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(withTitle: "Show All", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Quit Ukulele Master", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu

        // Edit menu (enables Cmd+C/V/X/A in search inputs & Vercel sign-in)
        let editItem = NSMenuItem()
        mainMenu.addItem(editItem)
        let editMenu = NSMenu(title: "Edit")
        editMenu.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
        editMenu.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
        editMenu.addItem(.separator())
        editMenu.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = editMenu

        // View menu
        let viewItem = NSMenuItem()
        mainMenu.addItem(viewItem)
        let viewMenu = NSMenu(title: "View")
        viewMenu.addItem(withTitle: "Reload", action: #selector(reloadPage), keyEquivalent: "r")
        viewMenu.addItem(withTitle: "Back", action: #selector(goBack), keyEquivalent: "[")
        viewMenu.addItem(withTitle: "Forward", action: #selector(goForward), keyEquivalent: "]")
        viewMenu.addItem(.separator())
        viewMenu.addItem(withTitle: "Zoom In", action: #selector(zoomIn), keyEquivalent: "+")
        viewMenu.addItem(withTitle: "Zoom Out", action: #selector(zoomOut), keyEquivalent: "-")
        viewMenu.addItem(withTitle: "Actual Size", action: #selector(zoomReset), keyEquivalent: "0")
        viewMenu.addItem(.separator())
        viewMenu.addItem(withTitle: "Open in Browser", action: #selector(openInBrowser), keyEquivalent: "")
        viewItem.submenu = viewMenu

        // Window menu
        let winItem = NSMenuItem()
        mainMenu.addItem(winItem)
        let winMenu = NSMenu(title: "Window")
        winMenu.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        winMenu.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        winMenu.addItem(withTitle: "Close Window", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        winItem.submenu = winMenu

        NSApp.mainMenu = mainMenu
        NSApp.windowsMenu = winMenu
    }

    @objc private func reloadPage() { webView.reload() }
    @objc private func goBack() { if webView.canGoBack { webView.goBack() } }
    @objc private func goForward() { if webView.canGoForward { webView.goForward() } }
    @objc private func zoomIn() { webView.pageZoom = min(2.0, webView.pageZoom + 0.1) }
    @objc private func zoomOut() { webView.pageZoom = max(0.6, webView.pageZoom - 0.1) }
    @objc private func zoomReset() { webView.pageZoom = 1.0 }
    @objc private func openInBrowser() {
        NSWorkspace.shared.open(webView.url ?? homeURL)
    }

    // MARK: - Microphone permission for live tuner & listening checks
    func webView(
        _ webView: WKWebView,
        requestMediaCapturePermissionFor origin: WKSecurityOrigin,
        initiatedByFrame frame: WKFrameInfo,
        type: WKMediaCaptureType,
        decisionHandler: @escaping (WKPermissionDecision) -> Void
    ) {
        if origin.host == "ukulele-master-two.vercel.app" || origin.host == "127.0.0.1" || origin.host == "localhost" {
            decisionHandler(.grant)
        } else {
            decisionHandler(.prompt)
        }
    }

    // MARK: - Target=_blank links & Vercel SSO auth
    private func isInAppHost(_ host: String?) -> Bool {
        guard let h = host?.lowercased() else { return false }
        return h == "ukulele-master-two.vercel.app"
            || h.hasSuffix(".vercel.app")
            || h == "vercel.com" || h.hasSuffix(".vercel.com")
            || h == "github.com" || h.hasSuffix(".github.com")
            || h == "accounts.google.com" || h.hasSuffix(".google.com")
            || h == "appleid.apple.com"
            || h == "127.0.0.1" || h == "localhost"
    }

    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        if let url = navigationAction.request.url {
            if isInAppHost(url.host) {
                webView.load(navigationAction.request)
            } else {
                NSWorkspace.shared.open(url)
            }
        }
        return nil
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        preferences: WKWebpagePreferences,
        decisionHandler: @escaping (WKNavigationActionPolicy, WKWebpagePreferences) -> Void
    ) {
        if navigationAction.shouldPerformDownload {
            decisionHandler(.download, preferences)
            return
        }
        if navigationAction.navigationType == .linkActivated,
           let url = navigationAction.request.url,
           let scheme = url.scheme?.lowercased(),
           (scheme == "http" || scheme == "https"),
           !isInAppHost(url.host) {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel, preferences)
            return
        }
        decisionHandler(.allow, preferences)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if !navigationResponse.canShowMIMEType {
            decisionHandler(.download)
        } else {
            decisionHandler(.allow)
        }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    // MARK: - Backup Export (NSSavePanel) & Import (NSOpenPanel)
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = suggestedFilename.isEmpty ? "ukulele-master-backup.json" : suggestedFilename
        panel.beginSheetModal(for: window) { resp in
            if resp == .OK, let url = panel.url {
                self.activeDownloads[download] = url
                completionHandler(url)
            } else {
                completionHandler(nil)
            }
        }
    }

    func downloadDidFinish(_ download: WKDownload) {
        activeDownloads.removeValue(forKey: download)
    }

    func webView(
        _ webView: WKWebView,
        runOpenPanelWith parameters: WKOpenPanelParameters,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping ([URL]?) -> Void
    ) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = parameters.allowsDirectories
        panel.canChooseFiles = true
        panel.beginSheetModal(for: window) { resp in
            completionHandler(resp == .OK ? panel.urls : nil)
        }
    }

    // MARK: - Native JS alert & confirm dialogs
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = NSAlert()
        alert.messageText = "Ukulele Master"
        alert.informativeText = message
        alert.addButton(withTitle: "OK")
        alert.beginSheetModal(for: window) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = NSAlert()
        alert.messageText = "Ukulele Master"
        alert.informativeText = message
        alert.addButton(withTitle: "OK")
        alert.addButton(withTitle: "Cancel")
        alert.beginSheetModal(for: window) { resp in
            completionHandler(resp == .alertFirstButtonReturn)
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let delegate = AppDelegate()
app.delegate = delegate
app.run()
