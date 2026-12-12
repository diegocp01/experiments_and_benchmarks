import simd

typealias V3 = SIMD3<Float>
typealias V2 = SIMD2<Float>
typealias V4 = SIMD4<Float>
typealias Mat = simd_float4x4

struct Vertex {
    var p: V3
    var n: V3
    var data: V3
    init(_ p: V3, _ n: V3, _ data: V3) { self.p = p; self.n = n; self.data = data }
}
struct Mesh {
    var vertices = [Vertex]()
    var indices = [UInt32]()
}
