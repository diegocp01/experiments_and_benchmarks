import AppKit
import MetalKit
import simd

private struct Params {
    var vp, light, inv: Mat
    var eye, sun, info: V4
}
private struct Part {
    var v, i: MTLBuffer
    var count: Int
    init(_ mesh: Mesh, _ gpu: MTLDevice) {
        v = mesh.vertices.withUnsafeBytes { gpu.makeBuffer(bytes:$0.baseAddress!,length:$0.count)! }
        i = mesh.indices.withUnsafeBytes { gpu.makeBuffer(bytes:$0.baseAddress!,length:$0.count)! }
        count = mesh.indices.count
    }
}
let noiseSize = 64
final class Renderer {
    let gpu: MTLDevice
    private let queue: MTLCommandQueue
    private let ground, shadows, finish: MTLRenderPipelineState
    private let horizon: MTLComputePipelineState
    private let depth: MTLDepthStencilState
    private var parts = [Part]()
    private var shadow, noise: MTLTexture
    private var color, range: MTLTexture!
    private var size = SIMD2<Int>.zero
    private var light = matrix_identity_float4x4
    private var sun = V3.zero
    private var started = false
    let camera = Camera()
    static func texture(_ gpu: MTLDevice, _ width: Int, _ height: Int, _ fmt: MTLPixelFormat) -> MTLTexture {
        let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat:fmt,width:width,height:height,mipmapped:false)
        d.usage = [.renderTarget,.shaderRead]; d.storageMode = .private
        return gpu.makeTexture(descriptor:d)!
    }
    init(_ gpu: MTLDevice) throws {
        self.gpu = gpu
        queue = gpu.makeCommandQueue()!
        let dir = (Bundle.main.resourceURL ?? URL(fileURLWithPath:"")).appendingPathComponent("Shaders")
        let shader = try ["Common","Stone","Forest","Scene","Film"].map {
            try String(contentsOf:dir.appendingPathComponent($0+".metal"),encoding:.utf8)
        }.joined(separator:"\n")
        let lib = try gpu.makeLibrary(source:shader, options:nil)
        func pipe(_ v: String, _ f: String, _ fmt: MTLPixelFormat, _ depth: Bool) throws -> MTLRenderPipelineState {
            let d = MTLRenderPipelineDescriptor()
            d.vertexFunction = lib.makeFunction(name:v)!
            d.fragmentFunction = lib.makeFunction(name:f)!
            d.colorAttachments[0].pixelFormat = fmt
            if depth { d.depthAttachmentPixelFormat = .depth32Float }
            return try gpu.makeRenderPipelineState(descriptor:d)
        }
        horizon = try gpu.makeComputePipelineState(function: lib.makeFunction(name:"horizon")!)
        ground = try pipe("landVS","landFS",.rgba16Float,true)
        shadows = try pipe("sunVS","sunFS",.invalid,true)
        finish = try pipe("filmVS","filmFS",.bgra8Unorm,false)
        let dd = MTLDepthStencilDescriptor()
        dd.isDepthWriteEnabled = true; dd.depthCompareFunction = .greater
        depth = gpu.makeDepthStencilState(descriptor:dd)!
        shadow = Self.texture(gpu,6144,6144,.depth32Float)
        let nd = MTLTextureDescriptor()
        let s = noiseSize
        nd.width = s; nd.height = s; nd.depth = s; nd.pixelFormat = .rgba8Unorm
        nd.textureType = .type3D; nd.usage = .shaderRead; nd.storageMode = .shared
        noise = gpu.makeTexture(descriptor:nd)!
        var seed: UInt32 = 19812
        var ns = [UInt32](repeating:0,count:s*s*s)
        for i in ns.indices {
            seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5
            ns[i] = seed
        }
        ns.withUnsafeBytes {noise.replace(region:MTLRegionMake3D(0,0,0,s,s,s),mipmapLevel:0,slice:0,withBytes:$0.baseAddress!,bytesPerRow:s*4,bytesPerImage:s*s*4)}
        sun = normalize(V3(-0.70,0.46,0.76))
        let look = viewMatrix(V3(0,-12,9),-sun)
        var ortho = Mat(diagonal:V4(1/113,1/113,1/360,1))
        ortho.columns.3.z = 0.5
        light = ortho*look
    }
    func populate() {
        let t = CACurrentMediaTime()
        var cliff = makeMountain()
        addFlanks(&cliff)
        print("Cliff",cliff.indices.count/3, CACurrentMediaTime()-t)
        parts.append(Part(cliff,gpu))
        let bake = queue.makeCommandBuffer()!
        let pass = bake.makeComputeCommandEncoder()!
        pass.setComputePipelineState(horizon)
        pass.setBuffer(parts[0].v,offset:0,index:0)
        var dim = SIMD2<UInt32>(UInt32(cliffWidth),UInt32(cliffHeight))
        pass.setBytes(&dim,length:8,index:1)
        pass.dispatchThreads(MTLSize(width:cliffWidth,height:cliffHeight,depth:2),threadsPerThreadgroup:MTLSize(width:32,height:4,depth:1))
        pass.endEncoding()
        bake.commit()
        camera.query = RockQuery(cliff)
        cliff = Mesh()
        print("Queries",CACurrentMediaTime()-t)
        var forest = buildForest(sun:sun)
        addLedgePines(&forest,camera.query!)
        if !forest.indices.isEmpty { parts.append(Part(forest,gpu)) }
        camera.resolve()
        print("Environment",forest.indices.count/3, CACurrentMediaTime()-t)
    }
    @discardableResult func render(_ dst: MTLTexture, scale: Float, drawable: CAMetalDrawable? = nil, signal: DispatchSemaphore? = nil) -> MTLCommandBuffer {
        let w = Int(Float(dst.width)*scale), h = Int(Float(dst.height)*scale)
        if w != size.x || h != size.y {
            size = SIMD2(w,h)
            color = Self.texture(gpu,w,h,.rgba16Float)
            range = Self.texture(gpu,w,h,.depth32Float)
        }
        camera.aspect = Float(w)/Float(h)
        let cb = queue.makeCommandBuffer()!
        var params = Params(vp:camera.vp,light:light,inv:camera.vp.inverse,eye:V4(camera.eye,1),sun:V4(sun,0),
                            info:V4(Float(w),Float(h),camera.tanY,scale))
        func bind(_ enc: MTLRenderCommandEncoder) {
            enc.setVertexBytes(&params,length:MemoryLayout<Params>.stride,index:1)
            enc.setFragmentBytes(&params,length:MemoryLayout<Params>.stride,index:1)
        }
        func draw(_ sunPass: Bool) {
            let pass = MTLRenderPassDescriptor()
            pass.depthAttachment.texture = sunPass ? shadow : range
            pass.depthAttachment.loadAction = .clear; pass.depthAttachment.clearDepth = 0
            pass.depthAttachment.storeAction = .store
            if !sunPass {
                pass.colorAttachments[0].texture = color
                pass.colorAttachments[0].loadAction = .clear; pass.colorAttachments[0].storeAction = .store
            }
            let enc = cb.makeRenderCommandEncoder(descriptor:pass)!
            enc.setRenderPipelineState(sunPass ? shadows : ground)
            enc.setDepthStencilState(depth)
            bind(enc)
            if !sunPass {enc.setFragmentTexture(shadow,index:0); enc.setFragmentTexture(noise,index:1)}
            for p in parts {
                enc.setVertexBuffer(p.v,offset:0,index:0)
                enc.drawIndexedPrimitives(type:.triangle,indexCount:p.count,indexType:.uint32,indexBuffer:p.i,indexBufferOffset:0)
            }
            enc.endEncoding()
        }
        if !started {draw(true); started = true}
        draw(false)
        let pass = MTLRenderPassDescriptor()
        pass.colorAttachments[0].texture = dst; pass.colorAttachments[0].loadAction = .dontCare; pass.colorAttachments[0].storeAction = .store
        let enc = cb.makeRenderCommandEncoder(descriptor:pass)!
        enc.setRenderPipelineState(finish)
        bind(enc)
        enc.setFragmentTexture(color,index:0); enc.setFragmentTexture(range,index:1); enc.setFragmentTexture(noise,index:2)
        enc.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
        enc.endEncoding()
        if let drawable { cb.present(drawable) }
        if let signal {cb.addCompletedHandler { _ in signal.signal() }}
        cb.commit()
        return cb
    }
}
