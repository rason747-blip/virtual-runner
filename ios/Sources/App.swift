import UIKit
import WebKit

@main final class AppDelegate: UIResponder, UIApplicationDelegate {
    static let screen = Screen() // 화면이 꺼진 동안 iOS 가 창을 거둬 가도 달리기가 이어지게 앱이 들고 있는다
    func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool { Log.watch(); Log.put("앱 시작"); return true }
}

/// iOS 27 부터는 창을 이 방식으로 띄워야 앱이 켜진다
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let s = scene as? UIWindowScene else { return }
        let w = UIWindow(windowScene: s); w.rootViewController = AppDelegate.screen; w.makeKeyAndVisible(); window = w; Log.put("창 열림")
    }
}

/// 시험할 때만 기록을 남긴다
enum Log {
    static let test = ProcessInfo.processInfo.environment["FRIEND_TEST"] != nil, t0 = Date()
    private static let file = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("log.txt")
    static func watch() { if test { fa_watch(file.path) } }
    static func put(_ s: String) {
        guard test else { NSLog("%@", s); return }
        let u = file, d = Data("\(Int(Date().timeIntervalSince(t0)))초 \(s)\n".utf8)
        if let h = try? FileHandle(forWritingTo: u) { h.seekToEndOfFile(); h.write(d); try? h.close() } else { try? d.write(to: u) }
    }
}

/// 웹판 화면 파일을 앱 안에서 꺼내 준다
final class Files: NSObject, WKURLSchemeHandler {
    static func url(_ name: String) -> URL? {
        for d in ["friend", "js"] { if let u = Bundle.main.resourceURL?.appendingPathComponent(d).appendingPathComponent(name), FileManager.default.fileExists(atPath: u.path) { return u } }
        return nil
    }
    func webView(_ v: WKWebView, start task: WKURLSchemeTask) {
        guard let u = task.request.url, let f = Files.url(String(u.path.dropFirst())), var d = try? Data(contentsOf: f) else { task.didFailWithError(URLError(.fileDoesNotExist)); return }
        let type = ["html": "text/html", "css": "text/css", "js": "text/javascript", "woff2": "font/woff2"][f.pathExtension] ?? "application/octet-stream"
        if f.lastPathComponent == "index.html", var s = String(data: d, encoding: .utf8) { // 판단 코드는 화면이 아니라 Brain 에서 돌린다
            s = s.replacingOccurrences(of: "<script[^>]*></script>", with: "", options: .regularExpression).replacingOccurrences(of: "</body>", with: "<script src=\"mirror.js\"></script><script src=\"dial.js\"></script></body>"); d = Data(s.utf8)
        }
        task.didReceive(HTTPURLResponse(url: u, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type, "Content-Length": String(d.count), "Access-Control-Allow-Origin": "*"])!)
        task.didReceive(d); task.didFinish()
    }
    func webView(_ v: WKWebView, stop task: WKURLSchemeTask) {}
}

/// 메시지 처리기가 화면을 붙잡아 두지 않게 한다
final class Relay: NSObject, WKScriptMessageHandler {
    weak var to: Screen?
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { to?.got(m.body) }
}

final class Screen: UIViewController, WKNavigationDelegate {
    private var web: WKWebView!, ready = false
    private lazy var brain = Brain(screen: self)
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
    override func viewDidLoad() {
        super.viewDidLoad(); view.backgroundColor = UIColor(red: 0.08, green: 0.067, blue: 0.059, alpha: 1)
        let c = WKWebViewConfiguration(), r = Relay(); r.to = self; c.setURLSchemeHandler(Files(), forURLScheme: "friend"); c.userContentController.add(r, name: "n")
        web = WKWebView(frame: view.bounds, configuration: c); web.autoresizingMask = [.flexibleWidth, .flexibleHeight]; web.isOpaque = false; web.backgroundColor = view.backgroundColor
        web.scrollView.contentInsetAdjustmentBehavior = .never; web.scrollView.showsVerticalScrollIndicator = false; web.scrollView.bounces = false; web.navigationDelegate = self; view.addSubview(web); load()
        let n = NotificationCenter.default
        n.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in self?.brain.visible(false) }
        n.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { [weak self] _ in self?.brain.visible(true) }
    }
    private func load() { ready = false; web.load(URLRequest(url: URL(string: "friend://app/index.html")!)) }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { Log.put("화면 오류 \(e.localizedDescription)") }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { load() } // 화면만 다시 그리고 달리기는 이어진다
    func got(_ body: Any) {
        guard let a = body as? [Any], a.count == 2, let k = a[0] as? String else { return }
        if k == "tap", let n = a[1] as? Int { tap(n) } else if k == "tree", let t = a[1] as? String { ready = true; Log.put("화면 준비"); brain.tree(t) } else if k == "event", let e = a[1] as? [Any], e.count == 4 { brain.event(e) }
    }
    // 줄자 눈금의 손 느낌: 작은 눈금은 딸깍, 큰 눈금은 톡, 양 끝은 단단하게
    private let small = UISelectionFeedbackGenerator(), big = UIImpactFeedbackGenerator(style: .light), stop = UIImpactFeedbackGenerator(style: .rigid)
    private func tap(_ n: Int) {
        switch n { case 0: small.selectionChanged(); small.prepare(); case 1: big.impactOccurred(); big.prepare(); case 2: stop.impactOccurred(); default: small.prepare(); big.prepare(); stop.prepare() }
    }
    func draw(_ ops: String) { if ready { web.evaluateJavaScript("ops(\(ops))") } }
    func share(_ text: String, _ url: String, done: @escaping (Bool) -> Void) {
        let s = UIActivityViewController(activityItems: [text, URL(string: url) ?? url], applicationActivities: nil); s.popoverPresentationController?.sourceView = view
        s.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1); s.completionWithItemsHandler = { _, ok, _, _ in done(ok) }; present(s, animated: true)
    }
}
