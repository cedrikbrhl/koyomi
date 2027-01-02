import AppKit
import Carbon.HIToolbox
import ServiceManagement
import WebKit

// Koyomi für den Mac: ein großes Fenster und ein kleines in der Menüleiste. Beide zeigen dieselbe App aus site/, die im Programm liegt.
// Alles bleibt auf dem Mac. Jeden Tag schreibt die App eine Sicherung nach ~/Library/Application Support/Tagein/Sicherungen.

/// Liefert die Dateien der App unter tagein://app/ aus. Damit ist die Seite auch ohne Netz ein sicherer Ort mit eigenem Speicher.
final class Ablage: NSObject, WKURLSchemeHandler {
    private let ordner = Bundle.main.resourceURL!.appendingPathComponent("site").standardizedFileURL
    private let arten = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8", "svg": "image/svg+xml",
                         "png": "image/png", "woff2": "font/woff2", "webmanifest": "application/manifest+json"]

    func webView(_ webView: WKWebView, start aufgabe: WKURLSchemeTask) {
        guard let url = aufgabe.request.url else { return }
        let pfad = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let datei = ordner.appendingPathComponent(pfad).standardizedFileURL
        guard datei.path.hasPrefix(ordner.path + "/"), let daten = try? Data(contentsOf: datei) else {
            aufgabe.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!)
            aufgabe.didFinish(); return
        }
        let kopf = ["Content-Type": arten[datei.pathExtension] ?? "application/octet-stream", "Content-Length": "\(daten.count)", "Cache-Control": "no-cache"]
        aufgabe.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: kopf)!)
        aufgabe.didReceive(daten); aufgabe.didFinish()
    }
    func webView(_ webView: WKWebView, stop aufgabe: WKURLSchemeTask) {}
}

/// Das kleine Fenster nimmt Tasten an, ohne das Programm davor zu wecken: Man tippt etwas ein und ist sofort zurück.
final class Leistenfenster: NSPanel {
    override var canBecomeKey: Bool { true }
    override func noResponder(for was: Selector) { if !Stille.schluckt(was) { super.noResponder(for: was) } }
}

/// WebKit reicht jede Taste weiter, die die Seite nicht ausdrücklich abfängt, und macOS piept dann. Die Seite hat sie aber schon bekommen, also bleibt es still.
enum Stille { static var zaehlt = false, toene = 0
    static func schluckt(_ was: Selector) -> Bool { if was == #selector(NSResponder.keyDown(with:)) { return true }; if zaehlt { toene += 1 }; return zaehlt } }
/// Der freie Streifen über dem Datum. macOS lässt das Fenster von sich aus nur an den obersten 32 Punkten greifen.
final class Griffleiste: NSView {
    override var mouseDownCanMoveWindow: Bool { true }
    override func acceptsFirstMouse(for e: NSEvent?) -> Bool { true }
    /// Eine WKWebView sagt ihren Unteransichten nicht Bescheid, wenn sie größer wird. Darum hört der Streifen selbst zu.
    private var horcht: NSObjectProtocol?
    override func viewDidMoveToSuperview() {
        if let h = horcht { NotificationCenter.default.removeObserver(h); horcht = nil }
        guard let s = superview else { return }; s.postsFrameChangedNotifications = true; lege()
        horcht = NotificationCenter.default.addObserver(forName: NSView.frameDidChangeNotification, object: s, queue: nil) { [weak self] _ in MainActor.assumeIsolated { self?.lege() } }
    }
    /// Schmal rückt der Inhalt höher, siehe „max-width:699px“ in app.css.
    private func lege() { guard let s = superview else { return }; let h: CGFloat = s.bounds.width < 700 ? 34 : 46; frame = NSRect(x: 0, y: s.isFlipped ? 0 : s.bounds.height - h, width: s.bounds.width, height: h) }
    override func hitTest(_ p: NSPoint) -> NSView? { window?.styleMask.contains(.fullScreen) == true ? nil : super.hitTest(p) }
    override func mouseDown(with e: NSEvent) {
        guard e.clickCount == 2 else { window?.performDrag(with: e); return }
        switch UserDefaults.standard.string(forKey: "AppleActionOnDoubleClick") { case "Minimize": window?.performMiniaturize(nil); case "None": break; default: window?.performZoom(nil) }
    }
}
/// Sagt der Seite, wann die Finger auf dem Trackpad neu aufsetzen. Im Browser ist das nicht zu erkennen, und ein ungleichmäßiger Wisch zählte dort doppelt.
final class Schwungsicht: WKWebView {
    private var zuletzt = 0.0
    override func scrollWheel(with e: NSEvent) {
        let maus = e.phase.isEmpty && e.momentumPhase.isEmpty // ein Mausrad kennt keine Finger: Dort trennt eine kurze Pause
        if e.phase.contains(.began) || (maus && e.timestamp - zuletzt > 0.3) { evaluateJavaScript("window.tagein?.schwung(),0", completionHandler: nil) }
        zuletzt = e.timestamp; super.scrollWheel(with: e)
    }
}
/// Das große Fenster. In der Selbstprüfung zählt es Griffe an den Rand, statt sich zu bewegen.
final class Hauptfenster: NSWindow {
    static var griffe = 0
    override func noResponder(for was: Selector) { if !Stille.schluckt(was) { super.noResponder(for: was) } }
    override func performDrag(with e: NSEvent) { if Stille.zaehlt { Self.griffe += 1 } else { super.performDrag(with: e) } }
}

@main
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, NSMenuItemValidation, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    private let merker = UserDefaults.standard, ablage = Ablage(), probe = ProcessInfo.processInfo.environment["TAGEIN_PROBE"]
    private lazy var speicher: WKWebsiteDataStore = probe == nil ? .default() : .nonPersistent()
    private var leiste: NSStatusItem!, klein: Leistenfenster!, kleinSicht: WKWebView!
    private var gross: NSWindow?, grossSicht: WKWebView?
    private var wachen: [Any] = [], beobachter: [NSKeyValueObservation] = [], taste: EventHotKeyRef?
    private var offen = 0, anteil = -1.0, spieltEin = false
    private let start = URL(string: "tagein://app/")!, masse = NSSize(width: 340, height: 480)

    static func main() {
        let app = NSApplication.shared, delegate = AppDelegate()
        app.delegate = delegate; app.setActivationPolicy(.accessory); app.run()
    }

    func applicationDidFinishLaunching(_ n: Notification) {
        merker.register(defaults: ["zeigeZahl": true]); if probe == nil { loeseAb() }
        baueMenue(); baueLeiste(); baueKlein(); kurzbefehl()
        for name in [NSNotification.Name.NSCalendarDayChanged, .NSSystemTimeZoneDidChange] {
            NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in self?.pruefeTag() }
        }
        NotificationCenter.default.addObserver(forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main) { [weak self] _ in self?.messePapier() }
        let system = NSWorkspace.shared.notificationCenter
        system.addObserver(forName: NSWorkspace.didWakeNotification, object: nil, queue: .main) { [weak self] _ in self?.pruefeTag() }
        system.addObserver(forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main) { [weak self] n in
            let app = n.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication
            if app?.processIdentifier != ProcessInfo.processInfo.processIdentifier { self?.schliesseKlein() }
        }
        // Beim Anmelden startet nur das Symbol in der Menüleiste, sonst öffnet sich das große Fenster.
        let ereignis = NSAppleEventManager.shared().currentAppleEvent
        if ereignis?.paramDescriptor(forKeyword: keyAEPropData)?.enumCodeValue != keyAELaunchedAsLogInItem { zeigeGross() }
        if let probe { Probe.starte(self, ordner: probe) }
    }
    func applicationShouldHandleReopen(_ app: NSApplication, hasVisibleWindows: Bool) -> Bool { zeigeGross(); return false }
    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { false }
    func applicationSupportsSecureRestorableState(_ app: NSApplication) -> Bool { true }

    // MARK: Ansichten

    private func baueSicht(_ zusatz: String) -> WKWebView {
        let k = WKWebViewConfiguration()
        k.setURLSchemeHandler(ablage, forURLScheme: "tagein"); k.websiteDataStore = speicher
        k.userContentController.add(self, name: "tagein")
        k.preferences.inactiveSchedulingPolicy = .none // das kleine Fenster hält sich auch geschlossen auf dem neuesten Stand
        if let probe, let daten = try? String(contentsOfFile: probe + "/daten.js", encoding: .utf8) {
            k.userContentController.addUserScript(WKUserScript(source: daten, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        let s = Schwungsicht(frame: .zero, configuration: k)
        s.navigationDelegate = self; s.uiDelegate = self; s.allowsBackForwardNavigationGestures = false; s.allowsMagnification = false
        s.setValue(false, forKey: "drawsBackground")
        s.load(URLRequest(url: zusatz.isEmpty ? start : URL(string: zusatz, relativeTo: start)?.absoluteURL ?? start))
        return s
    }
    /// Die Farbe des Tages auch hinter der Seite, damit beim Öffnen und Vergrößern nichts weiß aufblitzt.
    private func faerbe(_ fenster: NSWindow, nach sicht: WKWebView) {
        beobachter.append(sicht.observe(\.themeColor, options: [.initial, .new]) { [weak fenster] s, _ in
            DispatchQueue.main.async { if let f = s.themeColor { if fenster is Leistenfenster { fenster?.contentView?.layer?.backgroundColor = f.cgColor } else { fenster?.backgroundColor = f } } }
        })
    }
    /// Die Punkte auf dem Papier liegen 5 mm auseinander. Wie viel das auf diesem Bildschirm ist, weiß nur die App: Breite in Millimetern gegen Breite in Punkten, gerundet auf ganze Bildpunkte.
    private func messePapier() {
        guard let schirm = gross?.screen ?? NSScreen.main, let nr = schirm.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? CGDirectDisplayID else { return }
        let mm = CGDisplayScreenSize(nr).width, fein = schirm.backingScaleFactor; guard mm > 0 else { return }
        let weit = (schirm.frame.width / mm * 5 * fein).rounded() / fein; guard (10...80).contains(weit) else { return }
        grossSicht?.evaluateJavaScript("document.documentElement?.style.setProperty('--mm5','\(weit)px'),0")
    }
    func windowDidChangeScreen(_ n: Notification) { if n.object as? NSWindow === gross { messePapier() } }
    func webView(_ s: WKWebView, didCommit n: WKNavigation!) { if s === grossSicht { messePapier() } }
    private func js(_ sicht: WKWebView?, _ was: String) { sicht?.evaluateJavaScript("window.tagein?.\(was)") }
    private func pruefeTag() { for s in [kleinSicht, grossSicht] { js(s, "pruefe()") } }

    private func zeigeGross(_ ort: String? = nil) {
        schliesseKlein()
        if gross == nil {
            let f = Hauptfenster(contentRect: NSRect(x: 0, y: 0, width: 1100, height: 720), styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
            f.title = "Koyomi"; f.titleVisibility = .hidden; f.titlebarAppearsTransparent = true; f.isReleasedWhenClosed = false; f.delegate = self
            f.minSize = NSSize(width: 420, height: 480); f.tabbingMode = .disallowed; f.collectionBehavior = [.fullScreenPrimary]
            let s = baueSicht(ort.map { "#\($0)" } ?? ""); f.contentView = s; s.addSubview(Griffleiste()); f.center()
            if probe == nil { f.setFrameAutosaveName("Tagein") }
            faerbe(f, nach: s); gross = f; grossSicht = s
        } else if let ort { js(grossSicht, "zeige(\(zitat(ort)))") } else { js(grossSicht, "auf()") }
        NSApp.setActivationPolicy(.regular); gross?.makeKeyAndOrderFront(nil); NSApp.activate()
        gross?.makeFirstResponder(grossSicht)
    }
    func windowWillClose(_ n: Notification) {
        guard n.object as? NSWindow === gross else { return }
        js(grossSicht, "zu()"); NSApp.setActivationPolicy(.accessory) // ohne Fenster lebt Koyomi nur noch in der Menüleiste
    }

    // MARK: Kleines Fenster

    private func baueKlein() {
        let f = Leistenfenster(contentRect: NSRect(origin: .zero, size: masse), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        f.isOpaque = false; f.backgroundColor = .clear; f.hasShadow = true; f.level = .popUpMenu; f.isReleasedWhenClosed = false; f.hidesOnDeactivate = false
        f.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .transient, .ignoresCycle]; f.animationBehavior = .none; f.title = "Koyomi"
        let rahmen = NSView(frame: NSRect(origin: .zero, size: masse)); rahmen.wantsLayer = true
        rahmen.layer?.cornerRadius = 16; rahmen.layer?.cornerCurve = .continuous; rahmen.layer?.masksToBounds = true
        rahmen.layer?.borderWidth = 0.5; rahmen.layer?.borderColor = NSColor.gray.withAlphaComponent(0.45).cgColor
        let s = baueSicht("?klein"); s.frame = rahmen.bounds; s.autoresizingMask = [.width, .height]; rahmen.addSubview(s)
        f.contentView = rahmen; f.delegate = self; klein = f; kleinSicht = s; faerbe(f, nach: s)
    }
    @objc private func geklickt() {
        guard let e = NSApp.currentEvent else { return }
        if e.type == .rightMouseDown || e.modifierFlags.contains(.control) { schliesseKlein(); zeigeLeistenmenue() } else { schalteKlein() }
    }
    private func schalteKlein() { if klein.isVisible { schliesseKlein() } else if ProcessInfo.processInfo.systemUptime - ebenZu > 0.3 { oeffneKlein() } }
    private func oeffneKlein() {
        guard let knopf = leiste.button, let halter = knopf.window, let r = symbolrahmen else { return }
        let schirm = (halter.screen ?? NSScreen.main)?.visibleFrame ?? .zero
        let x = min(max(r.midX - masse.width / 2, schirm.minX + 8), schirm.maxX - masse.width - 8), h = min(masse.height, schirm.height - 20)
        klein.setFrame(NSRect(x: x, y: min(r.minY, schirm.maxY) - 6 - h, width: masse.width, height: h), display: true)
        klein.makeKeyAndOrderFront(nil); klein.makeFirstResponder(kleinSicht); klein.invalidateShadow(); knopf.highlight(true); js(kleinSicht, "auf()")
        let daneben: (NSEvent) -> Void = { [weak self] _ in self?.klickDraussen(NSEvent.mouseLocation) }
        wachen = [NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown, .otherMouseDown], handler: daneben) as Any,
                  NSEvent.addLocalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown]) { [weak self] e in
                      if let self, e.window !== self.klein, e.window !== self.leiste.button?.window { self.schliesseKlein() }; return e } as Any]
    }
    /// Das Symbol gehört neuerdings dem System: Ein Klick darauf kommt erst als fremder Klick an und dann noch einmal als eigener. Ohne diese Sperre ginge das Fenster zu und sofort wieder auf.
    private var ebenZu = 0.0
    private func klickDraussen(_ ort: NSPoint) {
        if let r = symbolrahmen, r.insetBy(dx: -1, dy: -6).contains(ort) { return } // um den kümmert sich geklickt()
        if klein.isVisible { ebenZu = ProcessInfo.processInfo.systemUptime }; schliesseKlein() // auf einem zweiten Bildschirm ist der Ort unbekannt, dort hilft nur die Zeit
    }
    private var symbolrahmen: NSRect? { guard let k = leiste.button, let h = k.window else { return nil }; return h.convertToScreen(k.convert(k.bounds, to: nil)) }
    private func schliesseKlein() {
        guard klein?.isVisible == true else { return }
        wachen.forEach(NSEvent.removeMonitor); wachen = []
        klein.orderOut(nil); leiste.button?.highlight(false); js(kleinSicht, "zu()")
    }

    // MARK: Menüleiste

    private func baueLeiste() {
        leiste = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength); leiste.autosaveName = "Tagein"
        leiste.button?.target = self; leiste.button?.action = #selector(geklickt); leiste.button?.sendAction(on: [.leftMouseDown, .rightMouseDown]); zeigeStand()
    }
    /// Die Tagesscheibe zwischen gestern und morgen. Sie füllt sich mit dem, was erledigt ist.
    private func zeigeStand() {
        let fuellung = anteil
        let bild = NSImage(size: NSSize(width: 19, height: 16), flipped: false) { _ in
            NSColor.black.setFill(); NSColor.black.setStroke()
            for x in [0.0, 16.6] { NSBezierPath(roundedRect: NSRect(x: x, y: 3.5, width: 2.4, height: 9), xRadius: 1.2, yRadius: 1.2).fill() }
            let mitte = NSBezierPath(roundedRect: NSRect(x: 4.9, y: 1.4, width: 9.2, height: 13.2), xRadius: 2.7, yRadius: 2.7); mitte.lineWidth = 1.5; mitte.stroke()
            if fuellung > 0 {
                NSGraphicsContext.saveGraphicsState(); NSBezierPath(roundedRect: NSRect(x: 4.9, y: 1.4, width: 9.2, height: 13.2), xRadius: 2.7, yRadius: 2.7).addClip()
                NSRect(x: 4, y: 1.4, width: 11, height: 13.2 * fuellung).fill(); NSGraphicsContext.restoreGraphicsState()
            }
            return true
        }
        bild.isTemplate = true
        let zahl = merker.bool(forKey: "zeigeZahl") && offen > 0 ? " \(offen)" : ""
        leiste.button?.image = bild; leiste.button?.imagePosition = zahl.isEmpty ? .imageOnly : .imageLeft; leiste.button?.imageHugsTitle = true
        leiste.button?.attributedTitle = NSAttributedString(string: zahl, attributes: [.font: NSFont.monospacedDigitSystemFont(ofSize: NSFont.menuBarFont(ofSize: 0).pointSize, weight: .regular)])
        let text = offen > 0 ? "\(offen) \(offen == 1 ? "Aufgabe" : "Aufgaben") offen" : anteil >= 0 ? "Alles erledigt" : "Koyomi"
        leiste.button?.toolTip = text; leiste.button?.setAccessibilityLabel("Koyomi, \(text)")
    }
    private func zeigeLeistenmenue() {
        let m = NSMenu(); m.addItem(punkt("Koyomi öffnen", #selector(oeffne))); m.addItem(.separator())
        let zahl = punkt("Zahl der offenen Aufgaben zeigen", #selector(schalteZahl)); zahl.state = merker.bool(forKey: "zeigeZahl") ? .on : .off; m.addItem(zahl)
        let auto = punkt("Beim Anmelden starten", #selector(schalteAutostart)); auto.state = SMAppService.mainApp.status == .enabled ? .on : .off; m.addItem(auto)
        m.addItem(punkt("Sicherungen zeigen", #selector(zeigeSicherungen))); m.addItem(.separator())
        m.addItem(NSMenuItem(title: "Koyomi beenden", action: #selector(NSApplication.terminate(_:)), keyEquivalent: ""))
        guard let k = leiste.button else { return }; m.popUp(positioning: nil, at: NSPoint(x: 0, y: k.bounds.maxY + 6), in: k)
    }
    @objc private func oeffne() { zeigeGross() }
    @objc private func schalteZahl() { merker.set(!merker.bool(forKey: "zeigeZahl"), forKey: "zeigeZahl"); zeigeStand() }
    @objc private func schalteAutostart() {
        do { if SMAppService.mainApp.status == .enabled { try SMAppService.mainApp.unregister() } else { try SMAppService.mainApp.register() } }
        catch { let a = NSAlert(); a.messageText = "Das hat nicht geklappt"; a.informativeText = "macOS sagt: \(error.localizedDescription)"; NSApp.activate(); a.runModal() }
    }

    // MARK: Hauptmenü

    private func punkt(_ titel: String, _ tut: Selector, _ taste: String = "", _ dazu: NSEvent.ModifierFlags = .command, was: String? = nil) -> NSMenuItem {
        let p = NSMenuItem(title: titel, action: tut, keyEquivalent: taste); p.keyEquivalentModifierMask = dazu; p.representedObject = was
        if responds(to: tut) { p.target = self }; return p
    }
    private func baueMenue() {
        let haupt = NSMenu(), web = #selector(befehl(_:))
        func reihe(_ titel: String, _ punkte: [NSMenuItem]) { let p = NSMenuItem(), m = NSMenu(title: titel); punkte.forEach(m.addItem); p.submenu = m; haupt.addItem(p); if titel == "Fenster" { NSApp.windowsMenu = m } }
        reihe("Koyomi", [punkt("Über Koyomi", #selector(NSApplication.orderFrontStandardAboutPanel(_:))), .separator(), punkt("Einstellungen …", web, ",", was: "einstellungen()"), .separator(),
                         punkt("Koyomi ausblenden", #selector(NSApplication.hide(_:)), "h"), punkt("Andere ausblenden", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]), .separator(),
                         punkt("Koyomi beenden", #selector(NSApplication.terminate(_:)), "q")])
        reihe("Ablage", [punkt("Neue Seite", web, "n", was: "neueSeite()"), punkt("Suchen", web, "k", was: "suche()"), .separator(), punkt("Fenster schließen", #selector(NSWindow.performClose(_:)), "w")])
        reihe("Bearbeiten", [punkt("Widerrufen", web, "z", was: "zurueck()"), punkt("Wiederholen", web, "z", [.command, .shift], was: "vor()"), .separator(),
                             punkt("Ausschneiden", #selector(NSText.cut(_:)), "x"), punkt("Kopieren", #selector(NSText.copy(_:)), "c"), punkt("Einsetzen", #selector(NSText.paste(_:)), "v"), punkt("Alles auswählen", #selector(NSText.selectAll(_:)), "a")])
        reihe("Darstellung", [punkt("Heute", web, "j", was: "heute()"), .separator(), punkt("Vollbild", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])])
        reihe("Fenster", [punkt("Im Dock ablegen", #selector(NSWindow.performMiniaturize(_:)), "m"), punkt("Zoomen", #selector(NSWindow.performZoom(_:))), .separator(), punkt("Großes Fenster", #selector(oeffne), "0")])
        reihe("Hilfe", [punkt("Koyomi-Hilfe", web, "?", was: "hilfe()")])
        NSApp.mainMenu = haupt
    }
    @objc private func befehl(_ p: NSMenuItem) {
        guard let was = p.representedObject as? String else { return }
        if klein.isKeyWindow { js(kleinSicht, was) } else { if gross?.isVisible != true { zeigeGross() }; js(grossSicht, was) }
    }
    func validateMenuItem(_ p: NSMenuItem) -> Bool { true }

    // MARK: Was die Seite meldet

    func userContentController(_ c: WKUserContentController, didReceive n: WKScriptMessage) {
        guard n.frameInfo.isMainFrame, n.frameInfo.securityOrigin.protocol == "tagein", let d = n.body as? [String: Any], let was = d["was"] as? String else { return }
        switch was {
        case "stand": offen = d["offen"] as? Int ?? 0; anteil = (d["anteil"] as? NSNumber)?.doubleValue ?? -1; zeigeStand()
        case "gross": zeigeGross(d["ort"] as? String)
        case "zu": schliesseKlein()
        case "datei": if let name = d["name"] as? String, let inhalt = d["inhalt"] as? String { speichere(name, inhalt) }
        case "sicherung": if let tag = d["tag"] as? String, let inhalt = d["inhalt"] as? String { sichere(tag, inhalt) }
        default: break
        }
    }
    private func zitat(_ s: String) -> String { String(data: try! JSONSerialization.data(withJSONObject: [s]), encoding: .utf8)! + "[0]" }

    private func speichere(_ name: String, _ inhalt: String) {
        schliesseKlein(); NSApp.activate()
        let p = NSSavePanel(); p.nameFieldStringValue = name.replacingOccurrences(of: "/", with: "-"); p.canCreateDirectories = true
        guard p.runModal() == .OK, let ziel = p.url else { return }
        do { try inhalt.write(to: ziel, atomically: true, encoding: .utf8) } catch { let a = NSAlert(error: error); a.runModal() }
    }

    /// Der Ordner heißt noch wie die App am Anfang. So bleiben die alten Sicherungen, wo sie sind.
    private var ablageort: URL { probe.map { URL(fileURLWithPath: $0) } ?? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Tagein") }
    private var sicherungen: URL { ablageort.appendingPathComponent("Sicherungen") }
    /// Eine Datei je Tag, die letzten 60 bleiben.
    private func sichere(_ tag: String, _ inhalt: String) {
        guard tag.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil else { return }
        let fm = FileManager.default; try? fm.createDirectory(at: sicherungen, withIntermediateDirectories: true)
        try? inhalt.write(to: sicherungen.appendingPathComponent("Tagein \(tag).json"), atomically: true, encoding: .utf8)
        let alle = ((try? fm.contentsOfDirectory(atPath: sicherungen.path)) ?? []).filter { $0.range(of: #"^Tagein \d{4}-\d{2}-\d{2}\.json$"#, options: .regularExpression) != nil }.sorted()
        for alt in alle.dropLast(60) { try? fm.removeItem(at: sicherungen.appendingPathComponent(alt)) }
    }
    @objc private func zeigeSicherungen() { try? FileManager.default.createDirectory(at: sicherungen, withIntermediateDirectories: true); NSWorkspace.shared.open(sicherungen) }

    /// Liegt „einspielen.json“ im Ordner der App, kommt der Inhalt einmal dazu. Vorhandenes bleibt, die Datei heißt danach „eingespielt …“.
    func webView(_ s: WKWebView, didFinish n: WKNavigation!) {
        let datei = ablageort.appendingPathComponent("einspielen.json")
        guard s === kleinSicht, !spieltEin, let text = try? String(contentsOf: datei, encoding: .utf8) else { return }
        spieltEin = true
        let tut = "for (let i = 0; i < 200 && !window.tagein?.spieleEin; i++) await new Promise((r) => setTimeout(r, 50)); return await window.tagein.spieleEin(text);"
        s.callAsyncJavaScript(tut, arguments: ["text": text], in: nil, in: .page) { [weak self] r in
            guard let self else { return }; self.spieltEin = false
            guard case .success(let zahl) = r, zahl is NSNumber else { NSLog("Koyomi: Einspielen ging nicht: \(r)"); return }
            let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd HH.mm.ss"
            try? FileManager.default.moveItem(at: datei, to: self.ablageort.appendingPathComponent("eingespielt \(f.string(from: Date())).json"))
        }
    }
    /// Zwei Programme dürfen nicht zugleich am selben Speicher schreiben. Eine ältere Fassung (früher „Tagein“) macht beim Start Platz.
    private func loeseAb() {
        let alte = NSRunningApplication.runningApplications(withBundleIdentifier: Bundle.main.bundleIdentifier ?? "").filter { $0.processIdentifier != ProcessInfo.processInfo.processIdentifier }
        alte.forEach { $0.terminate() }
        let bis = Date().addingTimeInterval(5); while alte.contains(where: { !$0.isTerminated }), Date() < bis { RunLoop.current.run(until: Date().addingTimeInterval(0.05)) }
    }

    // MARK: Seitenansicht: Links gehen in den Browser, sonst bleibt alles in der App

    func webView(_ s: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        let schema = a.request.url?.scheme
        if schema == "tagein" || schema == "about" || schema == "blob" { decisionHandler(.allow); return }
        draussen(a.request.url); decisionHandler(.cancel)
    }
    func webView(_ s: WKWebView, createWebViewWith k: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? { draussen(a.request.url); return nil }
    private func draussen(_ url: URL?) { if let url, ["http", "https", "mailto", "tel", "otpauth"].contains(url.scheme ?? "") { schliesseKlein(); NSWorkspace.shared.open(url) } }
    func webView(_ s: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame: WKFrameInfo, completionHandler: @escaping @MainActor ([URL]?) -> Void) {
        schliesseKlein(); NSApp.activate(); let o = NSOpenPanel(); o.allowedContentTypes = p.allowsMultipleSelection ? [.image] : [.json]; o.allowsMultipleSelection = p.allowsMultipleSelection; completionHandler(o.runModal() == .OK ? o.urls : nil)
    }
    func webViewWebContentProcessDidTerminate(_ s: WKWebView) { s.reload() }

    // MARK: Kurzbefehl ⌃⌥N, von überall

    private func kurzbefehl() {
        var typ = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
        InstallEventHandler(GetApplicationEventTarget(), { _, _, daten in
            guard let daten else { return noErr }
            let d = Unmanaged<AppDelegate>.fromOpaque(daten).takeUnretainedValue()
            DispatchQueue.main.async { d.schalteKlein() }; return noErr
        }, 1, &typ, Unmanaged.passUnretained(self).toOpaque(), nil)
        RegisterEventHotKey(UInt32(kVK_ANSI_N), UInt32(controlKey | optionKey), EventHotKeyID(signature: OSType(0x54414745), id: 1), GetApplicationEventTarget(), 0, &taste) // „TAGE“
    }

    // MARK: Für die Selbstprüfung
    fileprivate func probeZeigeKlein() { oeffneKlein() }
    fileprivate func probeSchliesseKlein() { schliesseKlein() }
    /// So kommt ein Klick auf das Symbol an: erst als Klick in einem fremden Programm, dann als eigener.
    fileprivate func probeKlick(_ ort: NSPoint?) -> Bool { if klein.isVisible { klickDraussen(ort ?? symbolrahmen.map { NSPoint(x: $0.midX, y: $0.midY) } ?? .zero) }; schalteKlein(); return klein.isVisible }
    fileprivate var probeFenster: NSWindow? { gross }
    fileprivate var probeSichten: (WKWebView?, WKWebView?) { (grossSicht, kleinSicht) }
    fileprivate var probeStand: String { "offen \(offen), Anteil \(String(format: "%.2f", anteil)), Fenster \(gross?.isVisible == true), klein \(klein.isVisible), klein nimmt Tasten \(klein.isKeyWindow), Titel „\(leiste.button?.title ?? "")“" }
}

/// Selbstprüfung mit Beispieldaten und flüchtigem Speicher: TAGEIN_PROBE=<Ordner mit daten.js>. Rührt echte Notizen nie an.
@MainActor enum Probe {
    /// Echte Tasten- und Mausereignisse durch das Fenster: Welche Taste piept, und lässt es sich oben anfassen?
    static func tastenUndRand(_ d: AppDelegate, _ g: WKWebView?, _ sage: (String) -> Void, _ warte: (Double) async -> Void, _ js: (WKWebView?, String) async -> String) async {
        guard let f = d.probeFenster else { sage("FEHLER kein Fenster"); return }
        Stille.zaehlt = true; defer { Stille.zaehlt = false }
        let tasten: [(String, UInt16, String, NSEvent.ModifierFlags)] = [("links", 123, "\u{F702}", [.function, .numericPad]), ("rechts", 124, "\u{F703}", [.function, .numericPad]), ("hoch", 126, "\u{F700}", [.function, .numericPad]), ("runter", 125, "\u{F701}", [.function, .numericPad]),
            ("⌥links", 123, "\u{F702}", [.function, .numericPad, .option]), ("⌥rechts", 124, "\u{F703}", [.function, .numericPad, .option]), ("Bild hoch", 116, "\u{F72C}", .function), ("Bild runter", 121, "\u{F72D}", .function), ("Pos1", 115, "\u{F729}", .function), ("Ende", 119, "\u{F72B}", .function), ("Leertaste", 49, " ", []), ("Escape", 53, "\u{1B}", [])]
        for (wo, vorher) in [("Tag", "document.activeElement?.blur(),tagein.heute()"), ("Seite", "document.activeElement?.blur(),tagein.zeige('spaeter')"), ("Zeile", "tagein.heute(),document.querySelector('.zeilen textarea').focus()"), ("Band", "tagein.heute(),document.querySelector('canvas.band').focus()")] {
            var laut: [String] = []
            for (name, code, zeichen, dazu) in tasten {
                _ = await js(g, vorher); await warte(0.06); Stille.toene = 0
                for art in [NSEvent.EventType.keyDown, .keyUp] { if let e = NSEvent.keyEvent(with: art, location: .zero, modifierFlags: dazu, timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: f.windowNumber, context: nil, characters: zeichen, charactersIgnoringModifiers: zeichen, isARepeat: false, keyCode: code) { f.sendEvent(e) } }
                await warte(0.12); if Stille.toene > 0 { laut.append(name) }
            }
            sage("\(laut.isEmpty ? "ok" : "FEHLER") Fehlertöne auf \(wo): \(laut.isEmpty ? "keine" : laut.joined(separator: ", "))")
        }
        _ = await js(g, "document.activeElement?.blur(),tagein.heute()"); await warte(0.2)
        for (x, ab) in [(0.5, 4.0), (0.12, 16), (0.5, 16), (0.9, 16), (0.5, 32), (0.12, 40), (0.5, 40), (0.9, 40)] {
            Hauptfenster.griffe = 0
            for art in [NSEvent.EventType.leftMouseDown, .leftMouseUp] { if let e = NSEvent.mouseEvent(with: art, location: NSPoint(x: f.frame.width * x, y: f.frame.height - ab), modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: f.windowNumber, context: nil, eventNumber: 1, clickCount: 1, pressure: 1) { f.sendEvent(e) } }
            await warte(0.1); sage("\(Hauptfenster.griffe == 1 ? "ok" : "FEHLER") Fenster anfassen: \(Int(ab)) Punkte unter dem Rand, bei \(Int(x * 100)) % der Breite, trifft \(f.contentView?.superview?.hitTest(NSPoint(x: f.frame.width * x, y: f.frame.height - ab)).map { String(describing: type(of: $0)) } ?? "nichts")")
        }
    }
    /// Der Greifstreifen muss mitwachsen, wenn das Fenster breiter oder schmaler gezogen wird.
    static func breiterUndSchmaler(_ d: AppDelegate, _ sage: (String) -> Void, _ warte: (Double) async -> Void) async {
        guard let f = d.probeFenster else { return }; let vorher = f.frame
        for b in [vorher.width + 260, 520, vorher.width] {
            f.setFrame(NSRect(x: vorher.minX, y: vorher.minY, width: b, height: vorher.height), display: true); await warte(0.2)
            let trifft = [0.03, 0.5, 0.97].map { x in f.contentView?.superview?.hitTest(NSPoint(x: f.frame.width * x, y: f.frame.height - 33)) is Griffleiste }
            let hoch = f.contentView?.subviews.first { $0 is Griffleiste }?.frame.height ?? 0
            sage("\(trifft.allSatisfy { $0 } && hoch == (b < 700 ? 34 : 46) ? "ok" : "FEHLER") Greifstreifen bei Breite \(Int(f.frame.width)): links, Mitte, rechts \(trifft), \(Int(hoch)) Punkte hoch")
        }
    }
    /// Mehrmals hintereinander mit zwei Fingern wischen, mit dem Nachlauf, den das Trackpad schickt.
    static func schwuenge(_ d: AppDelegate, _ g: WKWebView?, _ sage: (String) -> Void, _ warte: (Double) async -> Void, _ js: (WKWebView?, String) async -> String) async {
        guard let g, let f = d.probeFenster else { return }
        func rolle(_ dx: Int, _ phase: Int64, _ nachlauf: Int64) {
            guard let c = CGEvent(scrollWheelEvent2Source: nil, units: .pixel, wheelCount: 2, wheel1: 0, wheel2: Int32(dx), wheel3: 0) else { return }
            c.setIntegerValueField(.scrollWheelEventIsContinuous, value: 1); c.setIntegerValueField(.scrollWheelEventScrollPhase, value: phase); c.setIntegerValueField(.scrollWheelEventMomentumPhase, value: nachlauf)
            let p = NSPoint(x: ort.x, y: ort.y); c.location = CGPoint(x: p.x, y: (NSScreen.screens.first?.frame.height ?? 0) - p.y)
            if let e = NSEvent(cgEvent: c) { g.scrollWheel(with: e) }
        }
        var ort = NSPoint.zero
        func schwung(_ finger: [Int], nachlauf: Double, bilder: Int) async {
            rolle(0, 1, 0); for x in finger { rolle(-x, 2, 0); await warte(0.012) }; rolle(0, 4, 0); await warte(0.02)
            var x = nachlauf; for i in 0..<bilder where x >= 1 { rolle(-Int(x), 0, i == 0 ? 1 : 2); x *= 0.94; await warte(0.016) }; rolle(0, 0, 3); await warte(0.05)
        }
        let glatt = [4, 9, 16, 24, 30, 26, 20], holprig = [4, 9, 16, 24, 30, 12, 5, 11, 24, 32, 18, 6, 2, 9, 28, 34, 12, 5]
        for (was, ziel, stand, vorher) in [("Monate", ".kalender .gitter", "document.querySelector('.kalender .monat')?.textContent", "tagein.heute(),document.querySelector('.kalender')||document.querySelector('.datum').click()"), ("Tage", ".blattseite", "document.querySelector('h1').textContent", "tagein.heute()")] {
            _ = await js(g, vorher); await warte(0.4)
            let m = (await js(g, "(()=>{const r=document.querySelector('\(ziel)').getBoundingClientRect();return Math.round(r.x+r.width/2)+','+Math.round(r.y+r.height/2)})()")).split(separator: ",").compactMap { Double($0) }
            guard m.count == 2 else { sage("FEHLER nichts zum Wischen: \(was)"); return }; ort = NSPoint(x: m[0], y: f.frame.height - m[1])
            var gesehen = [await js(g, stand)]
            for (finger, nachlauf, bilder) in [(glatt, 18.0, 14), (glatt, 18, 14), (holprig, 40, 14), (holprig, 40, 60), (glatt, 18, 60)] { await schwung(finger, nachlauf: nachlauf, bilder: bilder); gesehen.append(await js(g, stand)) }
            let soll = await js(g, was == "Monate" ? "(()=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()+5);return d.toLocaleDateString('de',{month:'long',year:'numeric'})})()" : "(()=>{const d=new Date();d.setDate(d.getDate()+5);return d.toLocaleDateString('de',{day:'numeric',month:'long'})})()")
            sage("\(Set(gesehen).count == 6 && gesehen.last == soll ? "ok" : "FEHLER") fünf Schwünge, \(was): \(gesehen.joined(separator: " → ")), soll \(soll)")
            _ = await js(g, "document.querySelector('.kalender')?.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))"); await warte(0.3)
        }
        _ = await js(g, "tagein.heute()"); await warte(0.2)
    }
    /// Das Symbol in der Leiste: auf, zu, auf. Auch wenn es auf einem zweiten Bildschirm liegt, wo die App seinen Ort nicht kennt.
    static func symbolklicks(_ d: AppDelegate, _ sage: (String) -> Void, _ warte: (Double) async -> Void) async {
        for (wo, ort) in [("am bekannten Ort", NSPoint?.none), ("anderswo", NSPoint(x: -9000, y: -9000))] {
            var war: [Bool] = []; for _ in 0..<4 { war.append(d.probeKlick(ort)); await warte(0.5) }
            sage("\(war == [true, false, true, false] ? "ok" : "FEHLER") Klicks auf das Symbol \(wo): \(war.map { $0 ? "auf" : "zu" }.joined(separator: ", "))"); d.probeSchliesseKlein(); await warte(0.5)
        }
    }
    static func starte(_ d: AppDelegate, ordner: String) {
        Task { @MainActor in
            func sage(_ s: String) { print(s); fflush(stdout) }
            func warte(_ s: Double) async { try? await Task.sleep(for: .seconds(s)) }
            func js(_ s: WKWebView?, _ was: String) async -> String { do { return "\(try await s?.evaluateJavaScript(was) ?? "nil")" } catch { return "Fehler: \(error)" } }
            func bild(_ s: WKWebView?, _ name: String) async { if let b = try? await s?.takeSnapshot(configuration: nil), let t = b.tiffRepresentation, let p = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) { try? p.write(to: URL(fileURLWithPath: "\(ordner)/\(name).png")) } }
            await warte(2.5); let (g, k) = d.probeSichten; sage(d.probeStand)
            sage("groß: " + (await js(g, "document.title + ' | ' + document.querySelectorAll('.zeilen .z').length + ' Zeilen | ' + document.documentElement.className + ' | ' + document.fonts.check('650 20px \"Tagein Display\"') + ' | sicher ' + isSecureContext")))
            for schirm in NSScreen.screens {
                let f = g!.window!, v = schirm.visibleFrame; f.setFrameOrigin(NSPoint(x: v.midX - f.frame.width / 2, y: v.midY - f.frame.height / 2)); await warte(0.6)
                let mm = CGDisplayScreenSize(schirm.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as! CGDirectDisplayID).width, weit = Double(await js(g, "parseFloat(getComputedStyle(document.querySelector('.roller')).backgroundSize)")) ?? 0, ist = weit / schirm.frame.width * mm
                sage("\(abs(ist - 5) < 0.1 ? "ok" : "FEHLER") Papier auf \(schirm.localizedName): \(weit) Punkte sind \(String(format: "%.2f", ist)) mm")
            }
            await bild(g, "mac-gross")
            await tastenUndRand(d, g, sage, warte, js); await breiterUndSchmaler(d, sage, warte); await schwuenge(d, g, sage, warte, js)
            await symbolklicks(d, sage, warte)
            d.probeZeigeKlein(); sage("sofort: " + d.probeStand + ", vorn: " + (NSWorkspace.shared.frontmostApplication?.localizedName ?? "?")); await warte(0.8); sage(d.probeStand + ", vorn: " + (NSWorkspace.shared.frontmostApplication?.localizedName ?? "?")); sage("klein: " + (await js(k, "'Cursor im Feld ' + document.activeElement.matches('textarea') + ' | ' + document.querySelectorAll('.zeilen .z').length + ' | Fokus ' + document.hasFocus()")))
            _ = await js(k, "(()=>{const t=document.querySelector('.eing textarea');t.value='Aus der Menüleiste';t.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.plus').click()})()"); await warte(0.6)
            sage("kommt im großen Fenster an: " + (await js(g, "[...document.querySelectorAll('.zeilen textarea')].some(t=>t.value==='Aus der Menüleiste')"))); sage(d.probeStand); await bild(k, "mac-klein")
            sage("Fensternummern: " + NSApp.windows.filter(\.isVisible).map { "\($0.windowNumber) \(type(of: $0)) \(Int($0.frame.width))×\(Int($0.frame.height))" }.joined(separator: ", ")); await warte(3)
            _ = await js(g, "[...document.querySelectorAll('.zeilen .z')].find(z=>z.querySelector('textarea').value==='Aus der Menüleiste').querySelector('.k').click()"); await warte(0.6); sage("nach Abhaken: " + d.probeStand)
            d.probeSchliesseKlein(); await warte(0.3); sage(d.probeStand); sage("eingespielt: " + (await js(g, "tagein.zeige('einspielprobe'),document.querySelector('.titel textarea')?.value")) + ", Datei weg: \(!FileManager.default.fileExists(atPath: ordner + "/einspielen.json"))"); sage("Fehler: " + (await js(g, "JSON.stringify(window.fehler||[])")) + (await js(k, "JSON.stringify(window.fehler||[])"))); NSApp.terminate(nil)
        }
    }
}
