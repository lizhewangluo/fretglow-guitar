import UIKit
import AVFoundation
import WebKit
import Capacitor

private let kYinNoteNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

final class FretGlowMicBridge: NSObject, WKScriptMessageHandler {
    private weak var webView: WKWebView?
    private var audioEngine: AVAudioEngine?
    private var recorder: AVAudioRecorder?
    private var recordUrl: URL?
    private var isListening = false
    private var a4Hz: Double = 440.0
    private var lastEmitTs: CFAbsoluteTime = 0
    private var sampleRing: [Float] = []
    private let ringLock = NSLock()
    private let yinWindowSize = 4096

    init(webView: WKWebView?) {
        self.webView = webView
        super.init()
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let action = body["action"] as? String else { return }
        switch action {
        case "requestPermission":
            requestMicPermission { [weak self] granted in
                self?.emit(["type": "permission", "granted": granted])
            }
        case "openSettings":
            DispatchQueue.main.async {
                if let url = URL(string: UIApplication.openSettingsURLString), UIApplication.shared.canOpenURL(url) {
                    UIApplication.shared.open(url, options: [:], completionHandler: nil)
                }
            }
        case "setA4":
            if let hz = body["a4"] as? Double, hz >= 400, hz <= 480 {
                a4Hz = hz
            }
        case "start":
            if let hz = body["a4"] as? Double, hz >= 400, hz <= 480 {
                a4Hz = hz
            }
            startPitchListening()
        case "stop":
            stopPitchListening()
        case "startRecord":
            startWavRecording()
        case "stopRecord":
            stopWavRecording()
        default:
            break
        }
    }

    private func requestMicPermission(_ completion: @escaping (Bool) -> Void) {
        let session = AVAudioSession.sharedInstance()
        switch session.recordPermission {
        case .granted:
            DispatchQueue.main.async { completion(true) }
        case .denied:
            DispatchQueue.main.async { completion(false) }
        case .undetermined:
            session.requestRecordPermission { granted in
                DispatchQueue.main.async { completion(granted) }
            }
        @unknown default:
            session.requestRecordPermission { granted in
                DispatchQueue.main.async { completion(granted) }
            }
        }
    }

    private func configureSession(forCapture: Bool) {
        do {
            let session = AVAudioSession.sharedInstance()
            let mode: AVAudioSession.Mode = forCapture ? .measurement : .default
            try session.setCategory(.playAndRecord, mode: mode, options: [.defaultToSpeaker, .allowBluetooth, .mixWithOthers])
            try session.setActive(true)
        } catch {
            NSLog("FretGlowMicBridge session error: %@", error.localizedDescription)
        }
    }

    private func startPitchListening() {
        stopPitchListening()
        requestMicPermission { [weak self] granted in
            guard let self = self else { return }
            guard granted else {
                self.emit(["type": "denied"])
                return
            }
            self.configureSession(forCapture: true)
            let engine = AVAudioEngine()
            let input = engine.inputNode
            let fmt = input.outputFormat(forBus: 0)
            let sampleRate = fmt.sampleRate > 0 ? fmt.sampleRate : 44100.0

            self.ringLock.lock()
            self.sampleRing.removeAll(keepingCapacity: true)
            self.ringLock.unlock()

            input.installTap(onBus: 0, bufferSize: 2048, format: fmt) { [weak self] buffer, _ in
                guard let self = self, self.isListening else { return }
                guard let chData = buffer.floatChannelData?[0] else { return }
                let count = Int(buffer.frameLength)
                guard count > 0 else { return }

                var windowCopy: [Float]? = nil
                self.ringLock.lock()
                self.sampleRing.append(contentsOf: UnsafeBufferPointer(start: chData, count: count))
                if self.sampleRing.count > self.yinWindowSize * 2 {
                    self.sampleRing.removeFirst(self.sampleRing.count - self.yinWindowSize)
                }
                let now = CFAbsoluteTimeGetCurrent()
                if self.sampleRing.count >= self.yinWindowSize && (now - self.lastEmitTs) >= 0.034 {
                    self.lastEmitTs = now
                    windowCopy = Array(self.sampleRing.suffix(self.yinWindowSize))
                }
                self.ringLock.unlock()

                if let samples = windowCopy {
                    self.analyzeAndEmit(samples: samples, sampleRate: sampleRate)
                }
            }

            do {
                try engine.start()
                self.audioEngine = engine
                self.isListening = true
                self.emit(["type": "started"])
            } catch {
                input.removeTap(onBus: 0)
                self.emit(["type": "error", "message": error.localizedDescription])
            }
        }
    }

    func stopPitchListening() {
        isListening = false
        if let engine = audioEngine {
            engine.inputNode.removeTap(onBus: 0)
            engine.stop()
            audioEngine = nil
        }
        configureSession(forCapture: false)
    }

    private func startWavRecording() {
        stopWavRecording(emitResult: false)
        requestMicPermission { [weak self] granted in
            guard let self = self else { return }
            guard granted else {
                self.emit(["type": "denied"])
                return
            }
            self.configureSession(forCapture: true)
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("fretglow_rec_\(Int(Date().timeIntervalSince1970)).wav")
            let settings: [String: Any] = [
                AVFormatIDKey: Int(kAudioFormatLinearPCM),
                AVSampleRateKey: 22050.0,
                AVNumberOfChannelsKey: 1,
                AVLinearPCMBitDepthKey: 16,
                AVLinearPCMIsFloatKey: false,
                AVLinearPCMIsBigEndianKey: false
            ]
            do {
                let rec = try AVAudioRecorder(url: url, settings: settings)
                rec.prepareToRecord()
                rec.record()
                self.recorder = rec
                self.recordUrl = url
                self.emit(["type": "recordStarted"])
            } catch {
                self.emit(["type": "recordError", "message": error.localizedDescription])
            }
        }
    }

    private func stopWavRecording(emitResult: Bool = true) {
        guard let rec = recorder else {
            if emitResult { emit(["type": "recordError", "message": "未在录音"]) }
            return
        }
        rec.stop()
        recorder = nil
        let url = recordUrl
        recordUrl = nil
        configureSession(forCapture: false)
        guard emitResult, let fileUrl = url else { return }
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            defer { try? FileManager.default.removeItem(at: fileUrl) }
            guard let data = try? Data(contentsOf: fileUrl), data.count > 44 else {
                self?.emit(["type": "recordError", "message": "录音数据为空"])
                return
            }
            let b64 = data.base64EncodedString()
            self?.emit(["type": "recorded", "base64Wav": b64])
        }
    }

    private func analyzeAndEmit(samples: [Float], sampleRate: Double) {
        let size = samples.count
        var sumSq: Double = 0
        for s in samples { sumSq += Double(s) * Double(s) }
        let rms = sqrt(sumSq / Double(size))
        if rms < 0.008 {
            emit(["type": "pitch", "rms": rms, "silent": true])
            return
        }

        let half = size / 2
        let minTau = max(2, Int(floor(sampleRate / 1100.0)))
        let maxTau = min(half - 1, Int(floor(sampleRate / 65.0)))
        if maxTau <= minTau {
            emit(["type": "pitch", "rms": rms, "silent": true])
            return
        }

        var diff = [Double](repeating: 0, count: maxTau + 1)
        var cmndf = [Double](repeating: 1, count: maxTau + 1)

        for tau in minTau...maxTau {
            var acc: Double = 0
            for i in 0..<half {
                let d = Double(samples[i]) - Double(samples[i + tau])
                acc += d * d
            }
            diff[tau] = acc
        }

        var runningSum: Double = 0
        for tau in minTau...maxTau {
            runningSum += diff[tau]
            let cnt = Double(tau - minTau + 1)
            cmndf[tau] = runningSum > 0 ? (diff[tau] * cnt) / runningSum : 1.0
        }

        var bestTau = -1
        for tau in minTau...maxTau {
            if cmndf[tau] < 0.16 {
                var t = tau
                while t + 1 <= maxTau && cmndf[t + 1] < cmndf[t] {
                    t += 1
                }
                bestTau = t
                break
            }
        }
        if bestTau == -1 {
            var minVal = 1.0
            for tau in minTau...maxTau {
                if cmndf[tau] < minVal {
                    minVal = cmndf[tau]
                    bestTau = tau
                }
            }
            if minVal > 0.32 || bestTau == -1 {
                emit(["type": "pitch", "rms": rms, "silent": true])
                return
            }
        }

        var refinedTau = Double(bestTau)
        if bestTau > minTau && bestTau < maxTau {
            let s0 = cmndf[bestTau - 1]
            let s1 = cmndf[bestTau]
            let s2 = cmndf[bestTau + 1]
            let denom = 2.0 * (2.0 * s1 - s2 - s0)
            if abs(denom) > 1e-6 {
                refinedTau = Double(bestTau) + (s2 - s0) / denom
            }
        }

        let freq = sampleRate / refinedTau
        guard freq.isFinite, freq >= 65.0, freq <= 1100.0 else {
            emit(["type": "pitch", "rms": rms, "silent": true])
            return
        }

        let exactMidi = 69.0 + 12.0 * log2(freq / a4Hz)
        let roundedMidi = Int(round(exactMidi))
        let targetFreq = a4Hz * pow(2.0, Double(roundedMidi - 69) / 12.0)
        let cents = Int(round(1200.0 * log2(freq / targetFreq)))
        let noteName = kYinNoteNames[((roundedMidi % 12) + 12) % 12]
        let octave = Int(floor(Double(roundedMidi) / 12.0)) - 1
        let clarity = max(0.0, min(1.0, 1.0 - cmndf[bestTau]))

        emit([
            "type": "pitch",
            "silent": false,
            "frequency": freq,
            "midi": roundedMidi,
            "noteName": noteName,
            "octave": octave,
            "cents": cents,
            "clarity": clarity,
            "rms": rms
        ])
    }

    private func emit(_ payload: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: payload, options: []),
              let jsonStr = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript("window.__fretglowNativeMicEvent && window.__fretglowNativeMicEvent(\(jsonStr));", completionHandler: nil)
        }
    }
}

@objc(FretGlowViewController)
class FretGlowViewController: CAPBridgeViewController {
    private var micBridge: FretGlowMicBridge?

    override func viewDidLoad() {
        super.viewDidLoad()
        if let wv = self.webView {
            let flagScript = WKUserScript(
                source: "window.__FRETGLOW_NATIVE_IOS_MIC__ = true;",
                injectionTime: .atDocumentStart,
                forMainFrameOnly: true
            )
            wv.configuration.userContentController.addUserScript(flagScript)
            let bridge = FretGlowMicBridge(webView: wv)
            self.micBridge = bridge
            wv.configuration.userContentController.add(bridge, name: "fretglowMic")
        }
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        micBridge?.stopPitchListening()
    }
}

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    private func configureAudioSession() {
        do {
            let session = AVAudioSession.sharedInstance()
            // .playAndRecord with .defaultToSpeaker bypasses the iPhone hardware Silent Switch AND keeps microphone input alive for Tuner/Checkup
            try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetooth, .mixWithOthers])
            try session.setActive(true)
        } catch {
            NSLog("FretGlow AVAudioSession setup error: %@", error.localizedDescription)
        }
    }

    @objc private func handleAudioInterruption(_ notification: Notification) {
        guard
            let info = notification.userInfo,
            let typeValue = info[AVAudioSessionInterruptionTypeKey] as? UInt,
            let type = AVAudioSession.InterruptionType(rawValue: typeValue)
        else { return }
        if type == .ended {
            configureAudioSession()
        }
    }

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        configureAudioSession()
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleAudioInterruption(_:)),
            name: AVAudioSession.interruptionNotification,
            object: AVAudioSession.sharedInstance()
        )
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        configureAudioSession()
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        configureAudioSession()
    }

    func applicationWillTerminate(_ application: UIApplication) {
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}
