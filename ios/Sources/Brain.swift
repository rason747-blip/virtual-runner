import AVFoundation
import CoreLocation
import CoreMotion
import JavaScriptCore
import UIKit

/// 친구의 판단(웹판 JS)을 돌리고 위치, 움직임, 소리, 화면을 이어 준다. 화면이 꺼져도 위치와 소리가 앱을 깨워 둔다
final class Brain: NSObject, CLLocationManagerDelegate {
    private let js = JSContext()!, gps = CLLocationManager(), motion = CMMotionManager(), sound = Sound(), wire = Wire()
    private weak var screen: Screen?
    private var app: JSValue!, timer: Timer?, wantGps = false, booted = false, shown = true
    private let test = Log.test; private var beats = 0

    init(screen: Screen) {
        self.screen = screen; super.init()
        gps.delegate = self; gps.desiredAccuracy = kCLLocationAccuracyBest; gps.activityType = .fitness; gps.pausesLocationUpdatesAutomatically = false
        gps.allowsBackgroundLocationUpdates = true; gps.showsBackgroundLocationIndicator = true
        js.exceptionHandler = { [weak self] _, e in self?.log("오류 \(e?.toString() ?? "") \(e?.objectForKeyedSubscript("line")?.toString() ?? "")") }
    }
    func tree(_ text: String) {
        if !booted {
            booted = true; bridge()
            for f in ["shim.js", "tracker.js", "game.js", "buddy.js", "sound.js", "sound-app.js"] { run(f) }
            app = js.objectForKeyedSubscript("APP"); call("tree", [text]); run("app.js")
            let t = Timer(timeInterval: 0.05, repeats: true) { [weak self] _ in self?.beat() }; RunLoop.main.add(t, forMode: .common); timer = t
        }
        call("all", [])
    }
    func event(_ e: [Any]) { if booted { call("event", e) } }
    func visible(_ v: Bool) {
        guard booted else { return }; shown = v; call("seen", [v])
        if wantGps { if v { gps.startUpdatingLocation() } else if !alive { gps.stopUpdatingLocation() } } // 달리지 않을 때는 배터리를 쓰지 않는다
    }
    private var alive: Bool { call("alive", [])?.toBool() ?? false }
    @discardableResult private func call(_ f: String, _ a: [Any]) -> JSValue? { app?.invokeMethod(f, withArguments: a) }
    private func text(_ name: String) -> String { Files.url(name).flatMap { try? String(contentsOf: $0, encoding: .utf8) } ?? "" }
    private func run(_ f: String) { js.evaluateScript(text(f), withSourceURL: URL(string: f)) }
    private func beat() {
        if motion.isAccelerometerAvailable, !motion.isAccelerometerActive, call("wantsMotion", [])?.toBool() == true {
            motion.accelerometerUpdateInterval = 0.02
            motion.startAccelerometerUpdates(to: .main) { [weak self] d, _ in if let a = d?.acceleration { self?.call("motion", [a.x * 9.81, a.y * 9.81, a.z * 9.81]) } }
        }
        call("beat", []); beats += 1; if !shown, wantGps, beats % 200 == 0, !alive { gps.stopUpdatingLocation() } // 화면이 꺼진 채 끝났으면 배터리를 쓰지 않는다. 다시 열면 켠다
        if test { selfTest() }
    }
    private func bridge() {
        let n = JSValue(newObjectIn: js)!, save = UserDefaults.standard, key = "friend.box"
        func put(_ name: String, _ f: AnyObject) { n.setObject(f, forKeyedSubscript: name as NSString) }
        let post: @convention(block) (String) -> Void = { [weak self] s in self?.screen?.draw(s) }
        let stored: @convention(block) () -> String = { (try? JSONSerialization.data(withJSONObject: save.dictionary(forKey: key) ?? [:])).flatMap { String(data: $0, encoding: .utf8) } ?? "{}" }
        let store: @convention(block) (String, JSValue) -> Void = { k, v in var d = save.dictionary(forKey: key) ?? [:]; d[k] = v.isString ? v.toString() : nil; save.set(d, forKey: key) }
        let read: @convention(block) (String) -> String = { [weak self] f in self?.text(f) ?? "" }
        let gpsOn: @convention(block) (Bool) -> Void = { [weak self] on in self?.location(on) }
        let share: @convention(block) (String, String) -> Void = { [weak self] t, u in self?.screen?.share(t, u) { ok in self?.call("shared", [ok]) } }
        let audio: @convention(block) () -> Bool = { [weak self] in self?.sound.start() ?? false }
        let voice: @convention(block) (String) -> Bool = { [weak self] v in self?.sound.voice(v) ?? false }
        let ears: @convention(block) (Int32) -> Bool = { [weak self] k in self?.sound.ears(k) ?? false }
        let spot: @convention(block) (Int32, Int32, Double, Double) -> Void = { k, i, a, l in fa_sound(k, i, Float(a), Float(l)) }
        let say: @convention(block) (Int32, Double, Double, Double) -> Bool = { s, a, l, d in fa_say(s, Float(a), Float(l), Float(d)) != 0 }
        let hush: @convention(block) () -> Void = { fa_hush() }
        let talking: @convention(block) () -> Bool = { fa_talking() != 0 }
        // 값이 여러 개라 배열로 받는다: gap cad effort on quiet firm one male alive heard warm calm pass hunt win level far other
        let set: @convention(block) () -> Void = { [weak self] in
            let a = (JSContext.currentArguments() as? [JSValue]) ?? []; guard a.count == 18 else { return }; let b = { (i: Int) -> Int32 in a[i].toBool() ? 1 : 0 }
            fa_set(Float(a[0].toDouble()), Float(a[1].toDouble()), Float(a[2].toDouble()), b(3), b(4), b(5), b(6), b(7), Float(a[9].toDouble()), Float(a[10].toDouble()), Float(a[11].toDouble()), Float(a[12].toDouble()), Float(a[13].toDouble()), Float(a[14].toDouble())); fa_next(Float(a[15].toDouble()), Float(a[16].toDouble()), b(17)); self?.sound.keep(a[8].toBool())
        }
        let remote: @convention(block) (Int32) -> Void = { [weak self] k in self?.sound.remote(Int(k)) }; sound.pressed = { [weak self] in self?.call("press", []) }; put("remote", unsafeBitCast(remote, to: AnyObject.self))
        let stream: @convention(block) (String) -> Void = { [weak self] u in self?.wire.open(u) }; wire.got = { [weak self] s in self?.call("stream", [s as Any? ?? NSNull()]) }; put("stream", unsafeBitCast(stream, to: AnyObject.self))
        let log: @convention(block) (String) -> Void = { [weak self] s in self?.log(s) }
        put("post", unsafeBitCast(post, to: AnyObject.self)); put("stored", unsafeBitCast(stored, to: AnyObject.self)); put("store", unsafeBitCast(store, to: AnyObject.self)); put("read", unsafeBitCast(read, to: AnyObject.self)); put("gps", unsafeBitCast(gpsOn, to: AnyObject.self)); put("share", unsafeBitCast(share, to: AnyObject.self)); put("audio", unsafeBitCast(audio, to: AnyObject.self)); put("voice", unsafeBitCast(voice, to: AnyObject.self))
        put("ears", unsafeBitCast(ears, to: AnyObject.self)); put("spot", unsafeBitCast(spot, to: AnyObject.self)); put("say", unsafeBitCast(say, to: AnyObject.self)); put("hush", unsafeBitCast(hush, to: AnyObject.self)); put("talking", unsafeBitCast(talking, to: AnyObject.self)); put("sound", unsafeBitCast(set, to: AnyObject.self)); put("log", unsafeBitCast(log, to: AnyObject.self)); js.setObject(n, forKeyedSubscript: "N" as NSString)
    }

    // 위치
    private func location(_ on: Bool) {
        wantGps = on; if !on { gps.stopUpdatingLocation(); return }
        if gps.authorizationStatus == .notDetermined { gps.requestWhenInUseAuthorization() } else { locationManagerDidChangeAuthorization(gps) }
    }
    func locationManagerDidChangeAuthorization(_ m: CLLocationManager) {
        guard wantGps else { return }
        switch m.authorizationStatus {
        case .authorizedAlways, .authorizedWhenInUse: if m.accuracyAuthorization == .fullAccuracy { m.startUpdatingLocation() } else { refuse() }
        case .denied, .restricted: refuse()
        default: break
        }
    }
    private func refuse() { DispatchQueue.main.async { self.call("noFix", [1]) } }
    func locationManager(_ m: CLLocationManager, didUpdateLocations list: [CLLocation]) {
        for l in list where l.horizontalAccuracy >= 0 && l.timestamp.timeIntervalSinceNow > -10 {
            call("fix", [l.coordinate.latitude, l.coordinate.longitude, l.horizontalAccuracy, l.speed >= 0 ? l.speed as Any : NSNull(), l.verticalAccuracy > 0 ? l.altitude as Any : NSNull(), l.timestamp.timeIntervalSince1970 * 1000])
        }
    }
    func locationManager(_ m: CLLocationManager, didFailWithError e: Error) { log("위치 \(e.localizedDescription)") }

    private func log(_ s: String) { Log.put(s) }
    private func selfTest() {
        let click = "nodesClick(document.getElementById('start'))"
        if beats == 1 { log("판단 시작") }
        if beats == 20 { log("달리기 누름"); js.evaluateScript("var nodesClick=e=>APP.event(e.i,'click',null,null)"); js.evaluateScript(click) }
        if beats > 60, beats % 40 == 0, !alive, beats < 1200 { js.evaluateScript(click) }
        if beats % 100 == 0 {
            let v = js.evaluateScript("['where','say','msg'].map(i=>document.getElementById(i).textContent).join(' | ')+' | '+document.getElementById('nums').innerHTML.replace(/<[^>]*>/g,' ')")?.toString() ?? ""
            log("\(shown ? "화면켜짐" : "화면꺼짐") 소리 \(sound.state) 높이 \(String(format: "%.3f", sound.peak())) | \(v)")
        }
    }
}

/// 시계가 보내는 신호를 계속 받는다. 끊기면 nil 을 알리고, 다시 잇는 것은 shim.js 가 정한다
final class Wire: NSObject, URLSessionDataDelegate {
    private var session: URLSession?
    var got: ((String?) -> Void)?
    func open(_ address: String) {
        session?.invalidateAndCancel(); session = nil
        guard let u = URL(string: address), u.scheme == "https" else { return }
        var r = URLRequest(url: u); r.setValue("text/event-stream", forHTTPHeaderField: "Accept"); r.timeoutInterval = 60 // 신호가 없어도 30초마다 확인 글이 온다
        let s = URLSession(configuration: .ephemeral, delegate: self, delegateQueue: .main); session = s; s.dataTask(with: r).resume()
    }
    func urlSession(_ s: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) { if s === session { got?(String(decoding: data, as: UTF8.self)) } }
    func urlSession(_ s: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) { if s === session { s.finishTasksAndInvalidate(); session = nil; got?(nil) } }
}
