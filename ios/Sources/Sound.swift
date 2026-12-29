import AVFoundation
import MediaPlayer

/// 소리 엔진(engine.c)을 아이폰 스피커와 이어폰으로 내보낸다. 음악 앱과 함께 들을 수 있고, 음악이 없으면 이어폰 버튼을 받는다
final class Sound {
    private var engine = AVAudioEngine(), node: AVAudioSourceNode?, files: [NSData] = [], loaded = false, wanted = false, idle = Date(), tried = Date.distantPast
    private let top = UnsafeMutablePointer<Float>.allocate(capacity: 1)
    private var knob = 0, taught = false // knob 이어폰 버튼: 0 안 씀, 1 달리는 중, 2 멈춤
    var pressed: () -> Void = {}
    var state: String { engine.isRunning ? "켜짐" : "꺼짐" }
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
        if engine.isRunning { return true }
        do {
            try session()
            if node == nil {
                let f = AVAudioFormat(standardFormatWithSampleRate: Double(FA_RATE), channels: 2)!, top = self.top
                let n = AVAudioSourceNode(format: f) { _, _, frames, list in
                    let b = UnsafeMutableAudioBufferListPointer(list); guard b.count == 2, let l = b[0].mData?.assumingMemoryBound(to: Float.self), let r = b[1].mData?.assumingMemoryBound(to: Float.self) else { return noErr }
                    fa_render(l, r, Int32(frames)); var m = top.pointee; for i in 0..<Int(frames) { m = max(m, abs(r[i])) }; top.pointee = m; return noErr
                }
                engine.attach(n); engine.connect(n, to: engine.mainMixerNode, format: f); node = n
            }
            engine.prepare(); try engine.start(); return true
        } catch { Log.put("소리 오류 \(error.localizedDescription)"); return false }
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
        if wanted, !engine.isRunning, alive, Date().timeIntervalSince(tried) > 2 { revive() }
        if wanted, Date().timeIntervalSince(idle) > 5 { wanted = false; engine.stop(); try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    }
}
