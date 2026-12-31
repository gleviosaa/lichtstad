// Opens a page in the system's WebKit and reports what an iPhone would charge to it:
// the footprint of its WebContent process, which includes the graphics memory it owns.
//   host <url> [width height]     stdin: one line of async JavaScript each; stdout: JSON lines
import AppKit
import WebKit
setvbuf(stdout, nil, _IOLBF, 0)
let a = CommandLine.arguments, W = a.count > 2 ? Double(a[2])! : 428, H = a.count > 3 ? Double(a[3])! : 746
func say(_ o: [String: Any]) { if let d = try? JSONSerialization.data(withJSONObject: o, options: [.fragmentsAllowed]) { print(String(decoding: d, as: UTF8.self)) } }
func foot(_ pid: Int32) -> (Double, Double) {
  var r = rusage_info_v4()
  let ok = withUnsafeMutablePointer(to: &r) { $0.withMemoryRebound(to: rusage_info_t?.self, capacity: 1) { proc_pid_rusage(pid, RUSAGE_INFO_V4, $0) } }
  return ok == 0 ? (Double(r.ri_phys_footprint) / 1048576, Double(r.ri_lifetime_max_phys_footprint) / 1048576) : (-1, -1)
}
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
let act = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .idleSystemSleepDisabled, .latencyCritical], reason: "measuring")
let c = WKWebViewConfiguration(); c.websiteDataStore = .nonPersistent(); c.mediaTypesRequiringUserActionForPlayback = []
let v = WKWebView(frame: NSRect(x: 0, y: 0, width: W, height: H), configuration: c)
v.customUserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1"
let w = NSWindow(contentRect: v.frame, styleMask: [.titled], backing: .buffered, defer: false); w.contentView = v; w.level = .floating
w.setFrameOrigin(NSPoint(x: 20, y: 20)); w.orderFrontRegardless()
final class D: NSObject, WKNavigationDelegate { func webViewWebContentProcessDidTerminate(_ w: WKWebView) { say(["gone": true]) } }
let d = D(); v.navigationDelegate = d
v.load(URLRequest(url: URL(string: a[1])!))
let t0 = Date()
Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { _ in
  let p = Int32(v.value(forKey: "_webProcessIdentifier") as? Int ?? -1); if p > 0 { let f = foot(p); say(["t": (Date().timeIntervalSince(t0) * 10).rounded() / 10, "pid": Int(p), "mb": f.0.rounded(), "max": f.1.rounded()]) }
}
Thread.detachNewThread {
  while let l = readLine() { DispatchQueue.main.async {
    if l.hasPrefix("SHOT ") { let p = Process(); p.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture"); p.arguments = ["-x", "-o", "-l", String(w.windowNumber), String(l.dropFirst(5))]; try? p.run(); p.waitUntilExit(); say(["shot": true]); return }
    v.callAsyncJavaScript(l, arguments: [:], in: nil, in: .page) { r in switch r { case .success(let x): say(["value": (x as Any?) ?? NSNull()]); case .failure(let e): say(["error": (e as NSError).userInfo["WKJavaScriptExceptionMessage"] as? String ?? e.localizedDescription]) } } } }
  DispatchQueue.main.async { exit(0) }
}
app.run()
