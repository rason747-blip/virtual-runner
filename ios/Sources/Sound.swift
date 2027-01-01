import AVFoundation
import MediaPlayer

/// 소리 엔진(engine.c)을 아이폰 스피커와 이어폰으로 내보낸다. 음악 앱과 함께 들을 수 있고, 음악이 없으면 이어폰 버튼을 받는다
final class Sound {
    private var engine = AVAudioEngine(), node: AVAudioSourceNode?, files: [NSData] = [], loaded = false, wanted = false, idle = Date(), tried = Date.distantPast
    private let top = UnsafeMutablePointer<Float>.allocate(capacity: 1)
    private var knob = 0, taught = false // knob 이어폰 버튼: 0 안 씀, 1 달리는 중, 2 멈춤
    var pressed: () -> Void = {}
    private var dummy: DispatchSourceTimer? // 시험하는 맥에 스피커가 없을 때만 쓰는 가짜 스피커
    var state: String { engine.isRunning ? "켜짐" : dummy != nil ? "가짜" : "꺼짐" }
    func peak() -> Float { let v = top.pointee; top.pointee = 0; return v }

    init() {
        top.pointee = 0; let n = NotificationCenter.default
        n.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] m in // 전화가 끝나면 되살린다
            if m.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt == AVAudioSession.InterruptionType.ended.rawValue { self?.revive() }
        }
        n.addObserver(forName: .AVAudioEngineConfigurationChange, object: nil, queue: .main) { [weak self] _ in self?.revive() } // 이어폰을 바꿨을 때
        n.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in guard let s = self else { return }; s.engine = AVAudioEngine(); s.node = nil; s.revive() }
    }
    private func data(_ name: String) -> NSData? { Files.url(name).flatMap { NSData(contentsOf: $0) } }
    func start() -> Bool {
        if !loaded {
            guard let s = data("sfx.mp3"), fa_load(Int32(FA_SFX), s.bytes, s.length) != 0 else { return false }
            files = [s]; loaded = true
        }
        Log.put("소리 준비"); wanted = true; idle = Date(); let ok = run(); Log.put("소리 시작 \(ok)"); return ok
    }
    private func run() -> Bool {
        if engine.isRunning || dummy != nil { return true }
        #if targetEnvironment(simulator)
        if Log.test { Log.put("가짜 스피커로 시험"); return pretend() } // 스피커 없는 맥의 가상 아이폰에서는 애플의 소리 기능이 응답을 기다리다 앱을 꺼 버린다
        #endif
        var fault: Error?
        let broke = fa_try { do { try self.open() } catch { fault = error } }
        if broke == nil, fault == nil { return true }
        Log.put("소리 오류 \(broke ?? fault?.localizedDescription ?? "")")
        if broke != nil { engine = AVAudioEngine(); node = nil } // 망가진 것은 버리고 다음에 새로 연다
        return Log.test && pretend()
    }
    private func open() throws {
        try session(); Log.put("소리 길 열림 \(AVAudioSession.sharedInstance().sampleRate)")
        if node == nil {
            let f = AVAudioFormat(standardFormatWithSampleRate: Double(FA_RATE), channels: 2)!, top = self.top
            let n = AVAudioSourceNode(format: f) { _, _, frames, list in
                let b = UnsafeMutableAudioBufferListPointer(list); guard b.count == 2, let l = b[0].mData?.assumingMemoryBound(to: Float.self), let r = b[1].mData?.assumingMemoryBound(to: Float.self) else { return noErr }
                fa_render(l, r, Int32(frames)); var m = top.pointee; for i in 0..<Int(frames) { m = max(m, abs(r[i])) }; top.pointee = m; return noErr
            }
            engine.attach(n); engine.connect(n, to: engine.mainMixerNode, format: f); node = n; Log.put("소리 이음")
        }
        engine.prepare(); try engine.start()
    }
    private func pretend() -> Bool {
        let n = 2205, l = UnsafeMutablePointer<Float>.allocate(capacity: n), r = UnsafeMutablePointer<Float>.allocate(capacity: n), top = self.top
        let t = DispatchSource.makeTimerSource(queue: DispatchQueue(label: "dummy")); t.schedule(deadline: .now(), repeating: 0.05)
        t.setEventHandler { fa_render(l, r, Int32(n)); var m = top.pointee; for i in 0..<n { m = max(m, abs(r[i])) }; top.pointee = m }; t.resume(); dummy = t; return true
    }
    /// 이어폰 버튼은 소리를 혼자 쓰는 앱에만 온다. 다른 음악이 나오고 있으면 함께 듣는 쪽을 고른다
    private func session() throws {
        let s = AVAudioSession.sharedInstance()
        if knob > 0, !s.isOtherAudioPlaying {
            do { try s.setCategory(.playback, mode: .default, options: []); try s.setActive(true); return } catch { Log.put("버튼 없이 이어감 \(error.localizedDescription)") }
        }
        try s.setCategory(.playback, mode: .default, options: [.mixWithOthers]); try s.setActive(true)
    }
    func remote(_ k: Int) {
        let was = knob; knob = k; let c = MPRemoteCommandCenter.shared(), all: [MPRemoteCommand] = [c.togglePlayPauseCommand, c.playCommand, c.pauseCommand]
        if !taught { taught = true; for x in all { x.addTarget { [weak self] _ in DispatchQueue.main.async { self?.pressed() }; return .success } } }
        for x in all { x.isEnabled = k > 0 }
        if (was > 0) != (k > 0), engine.isRunning { do { try session() } catch { Log.put("소리 오류 \(error.localizedDescription)") } }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = k == 0 ? nil : [MPMediaItemPropertyTitle: "같이 뛰는 친구", MPNowPlayingInfoPropertyIsLiveStream: true, MPNowPlayingInfoPropertyPlaybackRate: k == 1 ? 1.0 : 0.0]
    }
    private func revive() { if wanted { tried = Date(); _ = run() } }
    /// 귀 울림 표를 고른다(1~5)
    func ears(_ k: Int32) -> Bool { guard let h = data("ears-\(k).bin") else { return false }; return fa_init(h.bytes, h.length) != 0 }
    func voice(_ v: String) -> Bool {
        guard let a = data(v + ".mp3"), let b = data("lead-\(v).mp3"), let c = data("shout-\(v).mp3"), let d = data(v == "f" ? "next-m.mp3" : "next-f.mp3"), fa_load(Int32(FA_ONE), a.bytes, a.length) != 0, fa_load(Int32(FA_TWO), b.bytes, b.length) != 0, fa_load(Int32(FA_FAR), c.bytes, c.length) != 0, fa_load(Int32(FA_NEXT), d.bytes, d.length) != 0 else { return false }
        files = [files[0], a, b, c, d]; return true
    }
    /// 달리는 동안은 켜 두고, 끝나면 마지막 말까지 들려준 뒤 끈다
    func keep(_ alive: Bool) {
        if alive || fa_talking() != 0 { idle = Date() }
        if wanted, !engine.isRunning, dummy == nil, alive, Date().timeIntervalSince(tried) > 2 { revive() }
        if wanted, Date().timeIntervalSince(idle) > 5 { wanted = false; if dummy != nil { dummy?.cancel(); dummy = nil; return }; engine.stop(); try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    }
}
