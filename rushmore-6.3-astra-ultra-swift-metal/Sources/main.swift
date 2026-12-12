import AppKit
import MetalKit
import simd

let args = CommandLine.arguments
func arg(_ flag: String, _ fallback: String) -> String {
    if let i = args.firstIndex(of:flag),i+1<args.count {return args[i+1]}
    return fallback
}
guard let gpu = MTLCreateSystemDefaultDevice() else {fatalError("Metal GPU unavailable. Start the app in a macOS desktop session.")}
let engine: Renderer
do {engine = try Renderer(gpu)}
catch {FileHandle.standardError.write(Data("\(error.localizedDescription)\n".utf8)); exit(1)}
engine.populate()
let camera = engine.camera

// Render a single still directly from Metal for development and regression testing.
if args.contains("--still") {
    if let i = args.firstIndex(of:"--view"), args.count >= i+7 {
        let a = args[(i+1)...(i+6)].map { Float($0)! }
        camera.focus = V3(a[0],a[1],a[2])
        camera.yaw = a[3] * .pi/180; camera.pitch = a[4] * .pi/180
        camera.distance = a[5]; camera.resolve()
    }
    let w = Int(arg("--width","1440"))!, h = Int(arg("--height","900"))!
    let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm,width:w,height:h,mipmapped:false)
    d.usage = [.renderTarget]; d.storageMode = .shared
    let dst = gpu.makeTexture(descriptor:d)!
    let scale = Float(arg("--scale","1"))!
    for _ in 0..<Int(arg("--count","1"))! {
        let cb = engine.render(dst,scale:scale)
        cb.waitUntilCompleted()
        if let err = cb.error {print(err); exit(1)}
        print(gpu.name,camera.eye, "GPU ms", (cb.gpuEndTime-cb.gpuStartTime)*1000)
    }
    let img = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:w,pixelsHigh:h,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bitmapFormat:[],bytesPerRow:w*4,bitsPerPixel:32)!
    dst.getBytes(img.bitmapData!,bytesPerRow:w*4,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)
    let pixels = img.bitmapData!
    for i in stride(from:0,to:w*h*4,by:4) {let b = pixels[i]; pixels[i] = pixels[i+2]; pixels[i+2] = b}
    try img.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:arg("--still",".build/still.png")))
    exit(0)
}

final class Vista: MTKView {
    override var acceptsFirstResponder: Bool {true}
    var last: CFTimeInterval = 0
    var moving: CFTimeInterval = 0
    var dragStart: NSPoint?
    let inflight = DispatchSemaphore(value: 2)
    override func draw(_ rect:NSRect) {
        let now = CACurrentMediaTime()
        let step = Float(min(1/25,max(0.001,now-last)))
        last = now
        if camera.zooming {camera.advance(step)}
        let active = camera.zooming || now<moving
        if !active {
            isPaused = true
            if window?.styleMask.contains(.fullScreen) == true && window?.isKeyWindow == true {
                NSCursor.setHiddenUntilMouseMoves(true)
            }
        }
        guard let drawable = currentDrawable else {return}
        let w = Float(drawable.texture.width)
        let scale = active ? min(1,1440/w) : min(1.55,3360/w)
        inflight.wait()
        engine.render(drawable.texture,scale:scale,drawable:drawable,signal:inflight)
    }
    func refresh(_ expedite: Bool = true) {
        moving = expedite ? CACurrentMediaTime()+0.1 : 0
        isPaused = false
    }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool {true}
    override func mouseDown(with e: NSEvent) {dragStart = e.locationInWindow}
    override func rightMouseDown(with e: NSEvent) {dragStart = e.locationInWindow}
    func track(_ e: NSEvent, pan: Bool) {
        let curr = e.locationInWindow
        guard let prev = dragStart else {dragStart = curr; return}
        dragStart = curr
        let w = Float(bounds.width), h = Float(bounds.height)
        let dx = Float(curr.x-prev.x), dy = Float(prev.y-curr.y)
        if pan {camera.pan(dx/h,dy/h)}
        else {
            let gain = mix(0.48,1,smooth(1,14,camera.distance))
            camera.orbit(dx*4.2/w*gain,dy*2.15/h*gain)
        }
        refresh()
    }
    override func mouseDragged(with e: NSEvent) {track(e,pan:e.modifierFlags.contains(.shift))}
    override func rightMouseDragged(with e: NSEvent) {track(e,pan:true)}
    override func mouseUp(with e: NSEvent) {mouseDragged(with:e); dragStart = nil; refresh(false)}
    override func rightMouseUp(with e: NSEvent) {rightMouseDragged(with:e); dragStart = nil; refresh(false)}
    func zoom(_ e: NSEvent,_ delta: Float) {
        let p = convert(e.locationInWindow,from:nil)
        let ndc = V2(Float(p.x/bounds.width*2-1),Float(p.y/bounds.height*2-1))
        camera.zoom(delta,ndc)
        refresh()
    }
    override func scrollWheel(with e: NSEvent) {
        if !e.momentumPhase.isEmpty {return}
        zoom(e,clamp(Float(e.scrollingDeltaY)*(e.hasPreciseScrollingDeltas ? 0.005 : 0.135),-0.65,0.65))
    }
    override func magnify(with e: NSEvent) {zoom(e,Float(e.magnification)*1.6)}
    override func performKeyEquivalent(with e:NSEvent) -> Bool {
        if e.modifierFlags.contains(.command), ["q","w"].contains(e.charactersIgnoringModifiers) {
            window?.performClose(nil)
            return true
        }
        return super.performKeyEquivalent(with:e)
    }
    override func keyDown(with e: NSEvent) {
        switch e.charactersIgnoringModifiers?.lowercased() {
        case "r","0": camera.reset(); refresh(false)
        case "f": window?.toggleFullScreen(nil)
        case "q": NSApp.terminate(nil)
        case "\u{1b}": if window?.styleMask.contains(.fullScreen)==true {window?.toggleFullScreen(nil)}
        default: super.keyDown(with:e)
        }
    }
    override func setFrameSize(_ newSize: NSSize) {super.setFrameSize(newSize); refresh()}
}
final class App: NSObject,NSApplicationDelegate,NSWindowDelegate {
    var window: NSWindow!
    func applicationDidFinishLaunching(_ n: Notification) {
        let frame = NSScreen.main!.visibleFrame
        let w = min(CGFloat(Double(arg("--window-width","1380")) ?? 1380),frame.width*0.92, (frame.height-48)*1.6)
        let rect = NSRect(x:0,y:0,width:w,height:w/1.6)
        window = NSWindow(contentRect:rect,styleMask:[.titled,.closable,.resizable,.miniaturizable],backing:.buffered,defer:false)
        window.title = "Mount Rushmore"
        window.collectionBehavior = [.fullScreenPrimary]
        let view = Vista(frame:rect,device:engine.gpu)
        view.colorPixelFormat = .bgra8Unorm
        view.preferredFramesPerSecond = 60
        window.contentView = view
        window.center()
        window.delegate = self
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(view)
        NSApp.activate(ignoringOtherApps:true)
        view.refresh(false)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {true}
    func windowDidEnterFullScreen(_ notification:Notification) {(window.contentView as? Vista)?.refresh()}
    func windowDidExitFullScreen(_ notification:Notification) {(window.contentView as? Vista)?.refresh()}
}
let app = NSApplication.shared
app.setActivationPolicy(.regular)
let delegate = App()
app.delegate = delegate
app.run()
