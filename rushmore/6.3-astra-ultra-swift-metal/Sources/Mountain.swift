import Foundation
import simd

@inline(__always) func sq(_ x: Float) -> Float {x*x}
@inline(__always) func rockRand(_ k: Int) -> Float {
    var h = UInt32(truncatingIfNeeded:k)
    h ^= h >> 16; h &*= 0x7feb352d; h ^= h >> 15; h &*= 0x846ca68b; h ^= h >> 16
    return Float(h & 0x00ffffff) * (1 / 8388608) - 1
}
// Triangular facets give the bedrock directional changes in plane.
func facet(_ x: Float, _ y: Float) -> Float {
    let u = floor(x), v = floor(y)
    let i = Int(u) &+ Int(v) &* 23847
    let a = x-u, b = y-v
    if a+b<1 {
        return rockRand(i)*(1-a-b) + rockRand(i+1)*a + rockRand(i+23847)*b
    }
    return rockRand(i+23848)*(a+b-1) + rockRand(i+1)*(1-b) + rockRand(i+23847)*(1-a)
}

func crag(_ a: Float, _ b: Float) -> Float {
    let u = a + 0.27*b, v = b-0.14*a
    let f = facet(u*0.085,v*0.057)*4 + facet(b*0.14,a*0.23)*1.41
    let r = facet(10+u*0.159,0.059*b-18)
    let j = facet(5+a*0.44,b*0.18)
    let w = facet(u*1.1,v*0.81) * 0.29 + facet(v*2.2,u*3.2) * 0.087
    return f + 1.36*abs(r) + 0.87*j + w - 1.72*smooth(0.11,0.01,abs(r+w*0.085)) - 0.54*smooth(0.14,0.01,abs(j))
}
struct Head {
    let id: Int
    let x,y,z: Float
    init(_ id:Int, _ x:Float, _ y:Float, _ z:Float) {self.id=id; self.x=x; self.y=y; self.z=z}
}
let presidents = [Head(0,-19.8,2.25,27.2),Head(1,-5.89,3.15,21.8),Head(2,6.10,-1.48,17.48),Head(3,18.87,0.46,22.1)]
func summit(_ x: Float) -> Float {
    let left = smooth(-28,-53,x), right = smooth(29,53,x)
    let slab = 3.90*facet(x*0.072,0.35)+1.9*facet(x*0.21,23.56)+0.65*facet(-9,x*0.85)
    return 16.3 + slab - 24*left - 21*right + smooth(19,32,x)*4.6
}

extension Mesh {
    mutating func sheet(_ nx: Int, _ ny: Int, flip: Bool = false, _ point: (Int,Int)->Vertex) {
        let first = vertices.count
        let stride = nx+1
        vertices.reserveCapacity(first+stride*(ny+1))
        indices.reserveCapacity(indices.count+nx*ny*6)
        for j in 0...ny {for i in 0...nx {vertices.append(point(i,j))}}
        for j in 0...ny {
            for i in 0...nx {
                let k = first+j*stride+i
                let dx = vertices[i==nx ? k:k+1].p - vertices[i==0 ? k:k-1].p
                let dy = vertices[j==ny ? k:k+stride].p - vertices[j==0 ? k:k-stride].p
                let n = cross(dx,dy) * (flip ? -1:1 as Float)
                vertices[k].n = length_squared(n)>1e-16 ? normalize(n) : up
                if i<nx && j<ny {
                    let a = UInt32(k), b = a+1,c = a+UInt32(stride),d = c+1
                    indices.append(a); indices.append(flip ? c:b); indices.append(flip ? b:c)
                    indices.append(c); indices.append(flip ? d:b); indices.append(flip ? b:d)
                }
            }
        }
    }
}

let cliffWidth = 1633, cliffHeight = 794
func makeMountain() -> Mesh {
    var m = Mesh()
    let nx = cliffWidth-1, ny = cliffHeight-1
    m.vertices.reserveCapacity(2*cliffWidth*cliffHeight+800000)
    m.indices.reserveCapacity(12*nx*ny+2350000)
    // The front and back share their entire rim. Concentrate resolution near the cut.
    for back in [false,true] {
        m.sheet(nx,ny,flip:back) {i,j in
            let r = Float(i)/Float(nx)*2-1
            let edge = clamp((abs(r)-0.875)*8)
            let s = r + copysign(0.125*edge*edge*(1-edge),r)
            let x = s*41 + 12*pow(s,9)
            let h = summit(x)
            let t = Float(j)/Float(ny)
            let mid = min(-16,h-12)
            let y: Float
            if t<0.28 { y = mix(-66,mid,t/0.28) }
            else {
                let a = (t-0.28)/0.72
                let q = max(0,h-15)
                y = mix(mid,h-q,a) + q*a*a*a*a*a*a
            }
            let cap = sqrt(smooth(0,8.6,h-y))
            let rim = sqrt(max(0,1-pow(s,12))) * cap
            let f = crag(x,y)
            let b = crag(-x+82,y+0.08*x)
            let broad = 9*smooth(-1,-22,x) + 5*smooth(7,18,x)
            let low = smooth(-4,-18,y)
            let slope = 0.36*max(0,-y-9) + 0.82*max(0,-y-25)
            let k = -4 + 1.7*facet(x*0.085,y*0.045)
            let flank = smooth(25,37,abs(x))
            let gully = -3.2*exp(-sq((x-0.18*y+1)/2.2))
            let ledges = max(0,crag(x+87,y*0.84)) * (0.27+flank+0.41*low)
            let ledge = 15 + broad + slope + f*(0.89+0.54*flank) + ledges + gully
            let extent = (back ? 28+b*1.79+slope*0.92 : ledge) * rim
            let z = k + (back ? -extent:extent)
            let side = 1-sqrt(max(0,1-pow(s,12)))
            let X = x + side*crag(z*0.84,y)*1.61 + 0.21*facet(x*0.22+y*0.16,z*0.15)
            let Y = y + (1-cap)*crag(x*0.84,z*1.36)*0.74 + 0.24*facet(z*0.17,y*0.21-x*0.13)
            var v = Vertex(V3(X,Y,z),.zero,V3(0,1,0))
            if !back && abs(x) < 36 && y > -33 {
                if y < -6 {
                    // The unfinished stone beneath the lapels falls away in
                    // sloping planes with less weathering than the older walls.
                    let shoulder = abs(x+21+0.17*(y+14))
                    let coarse = facet(0.24*x-0.06*y,y*0.12) + 0.29*facet(x*0.84,y*0.51)
                    let shelf = 27.1-0.29*(y+19) - 0.58*shoulder + 1.42*coarse
                    let panel = 20.1 - 0.21*(y+15) - 0.58*abs(x+6.4) + 0.97*coarse
                    let s = max(shelf, panel)
                    let area = smooth(-6,-16,y+1.42*coarse)*smooth(-32,-25,y)
                    let amount = area*smooth(-0.4,0.53,s-z)
                    v.p.z = mix(z,s,amount)
                    v.data.x = amount*0.32
                    v.data.z = amount
                }
                let sculpt = carve(x,y,v)
                let f = smooth(0,2.45,h-y)
                v.p += (sculpt.p-v.p)*f
                v.data += (sculpt.data-v.data)*f
            }
            return v
        }
    }
    let block = cliffWidth*cliffHeight
    func weld(_ i: Int) {
        let n = m.vertices[i].n + m.vertices[i+block].n
        let average = length_squared(n)>1e-6 ? normalize(n) : up
        m.vertices[i].n = average; m.vertices[i+block].n = average
        m.vertices[i+block].p = m.vertices[i].p
    }
    for j in 0...ny {weld(j*cliffWidth); weld(j*cliffWidth+nx)}
    for i in 1..<nx {weld(ny*cliffWidth+i)}
    easeJoins(&m)
    return m
}

// Relax steep joins in parameter space while preserving carved edges.
private func easeJoins(_ mesh: inout Mesh) {
    let w = cliffWidth, h = cliffHeight
    var points = mesh.vertices.prefix(w*h).map(\.p)
    for _ in 0..<12 {
        for j in (h/5)..<(h-1) {
            for i in (w/10)..<(9*w/10) {
                let k = j*w+i
                let p = mesh.vertices[k].p
                let a = mesh.vertices[k-1].p, b = mesh.vertices[k+1].p
                let c = mesh.vertices[k-w].p, d = mesh.vertices[k+w].p
                let delta = (a+b+c+d)*0.25-p
                let slope = max(length_squared(a-b),length_squared(c-d))
                let amount = smooth(0.041,0.286,slope)
                let keep = smooth(0.8,1,mesh.vertices[k].data.x)
                points[k] = p + (0.066+0.71*amount)*(1-keep*0.61)*delta
            }
        }
        for k in (w*(h/5))..<(w*h) {mesh.vertices[k].p = points[k]}
    }
    // A vertical grid stretches when the surface turns a corner. Space
    // samples by distance along the stone across the crown of the ridge.
    let row = h*81/100
    var original = [Vertex](repeating:Vertex(.zero,up,.zero),count:h-row)
    var lengths = [Float](repeating:0,count:h-row)
    for i in (w/10)..<(9*w/10) {
        let weight = smooth(31,26,abs(points[row*w+i].x))
        if weight == 0 {continue}
        for j in row..<h {
            let k = j*w+i
            original[j-row] = mesh.vertices[k]
            if j>row {
                let p = points[k]-points[k-w]
                lengths[j-row] = lengths[j-row-1]+length(p)+0.04
            }
        }
        var s = 1
        for j in (row+1)..<(h-1) {
            let k = j*w+i
            let d = Float(j-row)/Float(h-row-1)*lengths[h-row-1]
            while s<h-row-1 && lengths[s]<d {s+=1}
            let f = (d-lengths[s-1])/(lengths[s]-lengths[s-1])
            let a = original[s-1], b = original[s]
            let pos = a.p+(b.p-a.p)*f
            let data = a.data+(b.data-a.data)*f
            points[k] += weight*(pos-points[k])
            mesh.vertices[k].p = points[k]
            mesh.vertices[k].data += (data-mesh.vertices[k].data)*weight
        }
    }
    // Cut back into broken rock immediately behind the hairlines. Sample
    // across the summit in XZ so veins do not stretch down the cliff face.
    for k in (w*h/2)..<(w*h-w) {
        let p = points[k]
        if p.y<3 || p.z<0 || abs(p.x)>32 {continue}
        let border = 11.4 + 10.6*smooth(3,-22,p.x) + 5.55*smooth(7,19,p.x)
        let height = 3.3 + 4.2*smooth(6,-7,p.x)
        let mask = smooth(height,height+3.82,p.y)*smooth(1.5,6,p.z)*smooth(32,27,abs(p.x))
        let plane = facet(p.z*0.31,0.27*p.x)
        let exposure = mask*smooth(border+2.8,border-2.4,p.z+plane)
        let ax = p.x+0.23*p.z+3.15
        let f = 2.69*facet(ax*0.136,p.z*0.16)+0.73*facet(ax*0.47,p.z*0.51)
        let edge = abs(facet(0.123*p.x-0.32*p.z,0.201*p.z+0.19*p.x))
        let joint = smooth(0.15,0.009,edge)
        points[k].y += exposure*(0.57*f + 0.53*plane - 0.47*joint)
        mesh.vertices[k].p = points[k]
        mesh.vertices[k].data.x *= 1-exposure
        mesh.vertices[k].data.y *= 1-0.35*exposure*joint
    }
    for j in (h/5)..<(h-1) {
        for i in (w/10)..<(9*w/10) {
            let k = j*w+i
            let n = cross(points[k+1]-points[k-1],points[k+w]-points[k-w])
            if length_squared(n)>1e-12 {mesh.vertices[k].n = normalize(n)}
        }
    }
}
