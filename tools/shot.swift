// Opens the game with no window, freezes it at one moment and saves what the camera sees at one or more LEVELs.
// Uses the browser engine built into macOS, so there is nothing to install. Run it through tools/shot.
import AppKit
import WebKit

let help = """
usage: tools/shot [options]
  --level 0        LEVEL to draw, or several of the same moment: 0,1,2
  --at 12          seconds after stepping inside
  --view start     where the camera is: start (the player's own view), kerb, hall, apron, field, town, air, sky,
                   or six numbers: camera x,y,z and the point it looks at x,y,z
  --hour 13.5      time of day, 0 to 24
  --size 1280x720  size of the window the game thinks it has
  --out shot.png   file to write; with several LEVELs the number is added to the name
"""
func fail(_ text: String) -> Never { FileHandle.standardError.write((text + "\n").data(using: .utf8)!); exit(1) }

var opt = ["level": "0", "at": "12", "view": "start", "size": "1280x720", "out": "shot.png", "game": "."]
var rest = Array(CommandLine.arguments.dropFirst())
while let name = rest.first {
  let key = String(name.dropFirst(2)); rest.removeFirst()
  guard name.hasPrefix("--"), key == "hour" || opt[key] != nil, let value = rest.first else { fail(help) }
  opt[key] = value; rest.removeFirst()
}
let levels = opt["level"]!.split(separator: ",").compactMap { Int($0) }, size = opt["size"]!.split(separator: "x").compactMap { Double($0) }
guard !levels.isEmpty, size.count == 2, Double(opt["at"]!) != nil else { fail(help) }

let folder = URL(fileURLWithPath: opt["game"]!, isDirectory: true)
var page = URLComponents(url: folder.appendingPathComponent("index.html"), resolvingAgainstBaseURL: false)!
page.queryItems = [URLQueryItem(name: "freeze", value: opt["at"]), URLQueryItem(name: "view", value: opt["view"]), URLQueryItem(name: "level", value: String(levels[0]))]
if let hour = opt["hour"] { page.queryItems!.append(URLQueryItem(name: "hour", value: hour)) }

final class Log: NSObject, WKScriptMessageHandler {
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { FileHandle.standardError.write("page: \(m.body)\n".data(using: .utf8)!) }
}
NSApplication.shared.setActivationPolicy(.prohibited)
let setup = WKWebViewConfiguration()
setup.userContentController.add(Log(), name: "log")
setup.userContentController.addUserScript(WKUserScript(source: """
  const tell = t => webkit.messageHandlers.log.postMessage(t);
  for (const k of ['warn', 'error']) { const own = console[k]; console[k] = (...a) => { own(...a); tell(a.map(v => v && v.stack || String(v)).join(' ').slice(0, 2000)); }; }
  addEventListener('error', e => tell(`${e.message} (${e.filename}:${e.lineno})`));
  """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
let web = WKWebView(frame: CGRect(x: 0, y: 0, width: size[0], height: size[1]), configuration: setup)
web.loadFileURL(page.url!, allowingReadAccessTo: folder)

Task { @MainActor in
  let began = Date()
  while (try? await web.evaluateJavaScript("!!(window.tern && tern.ready)") as? Bool) != true {
    if Date().timeIntervalSince(began) > 120 { fail("The game did not start within two minutes.") }
    try? await Task.sleep(nanoseconds: 200_000_000)
  }
  for level in levels {
    guard let shot = try? await web.callAsyncJavaScript("return tern.photo(level)", arguments: ["level": level], in: nil, contentWorld: .page) as? String,
          let comma = shot.firstIndex(of: ","), let png = Data(base64Encoded: String(shot[shot.index(after: comma)...])) else { fail("No picture came back.") }
    var file = URL(fileURLWithPath: opt["out"]!)
    if levels.count > 1 { file = file.deletingLastPathComponent().appendingPathComponent("\(file.deletingPathExtension().lastPathComponent)-\(level).png") }
    do { try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true); try png.write(to: file) } catch { fail("Could not write \(file.path)") }
    print(file.path)
  }
  exit(0)
}
NSApplication.shared.run()
