import Foundation
import simd

// Black Hills. A common height function drives both the terrain and the camera.
private let fUp = V3(0, 1, 0)
private let fCircle = 2 * Float.pi
private func fFlat(_ a: Float) -> V3 { V3(cos(a), 0, sin(a)) }
private func fEase(_ x: Float) -> Float { let t = min(max(x, 0), 1); return t*t*(3-2*t) }
private func fInter(_ a: Float, _ b: Float, _ s: Float) -> Float { a + s*(b-a) }
private func fHash(_ k: UInt32) -> Float {
    var h = k
    h ^= h >> 16
    h &*= 0x7feb352d
    h ^= h >> 15
    h &*= 0x846ca68b
    h ^= h >> 16
    return Float(h >> 8) * (1/16777216.0)
}
private struct FRandom {
    var key: UInt32 = 1931
    mutating func draw(_ a: Float = 0, _ b: Float = 1) -> Float {
        key &+= 1
        return fInter(a, b, fHash(key))
    }
}
private func fNoise(_ x: Float, _ z: Float, _ wavelength: Float) -> Float {
    let u = x/wavelength + 45.71, v = z/wavelength + 76.27
    let i = floor(u), j = floor(v)
    let a = fEase(u-i), b = fEase(v-j)
    let n = UInt32(truncatingIfNeeded: Int(i) + 12919 * Int(j))
    let h0 = fInter(fHash(n), fHash(n &+ 1), a)
    let h1 = fInter(fHash(n &+ 12919), fHash(n &+ 12920), a)
    return 2 * fInter(h0, h1, b) - 1
}
private func fOutcrop(_ x: Float, _ z: Float) -> Float {
    let u = x+3.7*fNoise(z,x,14), v = z+3.8*fNoise(x,z,25)
    func ridge(_ x0: Float, _ z0: Float, _ width: Float, _ depth: Float,
               _ tilt: Float, _ amplitude: Float) -> Float {
        let dx = u-x0, dz = v-z0
        let a = abs(dx-tilt*dz)/width, b = abs(dz+tilt*dx)/depth
        let rho = max(a,b) + 0.32*min(a,b)
        return amplitude*fEase(1.36-1.24*rho*rho)
    }
    var h = ridge(-113,-49,29,69,-0.22,33)
    h = max(h,ridge(96,-84,58,29,-0.62,33))
    h = max(h,ridge(-139,97,38,78,0.39,30))
    h = max(h,ridge(34,-178,83,42,0.38,49))
    h = max(h,ridge(207,54,32,102,0.5,46))
    guard h > 0 else {return 0}
    let wall = 1-abs(fNoise(u-0.39*v,v,12.4))
    let cap = fNoise(v,u,29)
    let broken = 0.76 + 0.29*cap + 0.24*fEase(1.47*wall-0.33)
        + 0.058*fNoise(x,z,5) + 0.033*fNoise(u,v,2.7)
    return h*broken
}

private func fElevation(_ x: Float, _ z: Float) -> Float {
    let r = sqrt(x*x + z*z)
    let u = 0.8*x + 0.6*z, v = 0.6*x - 0.8*z
    let t = fEase((r-74)/330), s = fEase((r-145)/790), d = fEase((r-560)/1940)
    // A series of wooded ridges. The tilted, folded bands leave patches of
    // steep bare granite above the canopy, especially near the central massif.
    let w = 0.07*r * fNoise(u, v, 365)
    let band = fNoise(x+w, z-w, 480)
    let ridges = 1.17 - sqrt(0.042 + band*band)
    let crags = 1 - abs(fNoise(u, v+11*fNoise(x,z,53), 91))
    var h: Float = -53 - 56*t
    h += s * (90*ridges + 44*fNoise(u,v,310))
    h += d * (168*pow(ridges,3) + 128*fNoise(x,z,1130) + 42)
    h += fEase((r-78)/146) * (36*fNoise(x,z,172) + 23*pow(crags,4))
    h += fEase((r-58)/101) * 10 * fNoise(u,v,46)
    h += 2*fNoise(x,z,28) + fNoise(u,v,11) + 0.55*fNoise(x,z,5)
    if r > 64 && r < 345 {h += fOutcrop(x,z)*fEase((r-64)/32)}
    return h
}

private let fSpokes = 928
private let fRings = 372
private let fRate: Float = 0.024
private func fRadius(_ i: Int) -> Float {
    if i < 24 {return 2.5*Float(i)+0.1}
    if i < 204 {return 60.1+Float(i-24)}
    return 240.1 + 126 * (exp(Float(i-204)*fRate)-1)
}
private func fRing(_ r: Float) -> Float {
    if r < 60.1 {return (r-0.1)/2.5}
    if r < 240.1 {return 24 + (r-60.1)}
    return 204 + log(1+(r-240.1)/126)/fRate
}
private func fPolar(_ i: Int, _ j: Int) -> V3 {
    let p = fRadius(i)*fFlat(fCircle*Float(j%fSpokes)/Float(fSpokes))
    return V3(p.x,fElevation(p.x,p.z),p.z)
}
// Resolve against the same triangles that are rendered. The analytic rock
// ridges are sharper than the tessellation when viewed from very close.
func forestHeight(_ x: Float, _ z: Float) -> Float {
    let r = sqrt(x*x+z*z)
    guard r > 1 && r < fRadius(fRings) else {return fElevation(x,z)}
    var u = atan2(z,x)/fCircle
    if u < 0 { u += 1 }
    let sector = u*Float(fSpokes), j = Int(sector)
    let half = Float.pi / Float(fSpokes)
    let i = Int(fRing(r*cos((sector-Float(j)-0.5)*2*half)/cos(half)))
    let b = fPolar(i,j+1), c = fPolar(i+1,j)
    let t = V3(x,0,z)-b
    let a = cross(t,c-b).y < 0 ? fPolar(i,j) : fPolar(i+1,j+1)
    let n = cross(a-b,c-b)
    return b.y - (n.x*t.x+n.z*t.z)/n.y
}

// Beyond the detailed shadow map, project overlapping crowns into sun space
// once at load. Interpolating that visibility on the ground mesh keeps the
// light pooled in clearings without shadow-map aliases in the distance.
private struct FCanopy {
    let sun: V3
    let across: V3
    let high: V3
    var depth = [Float](repeating: -1e5, count: 1024*1024)
    init(_ direction: V3) {
        sun = length_squared(direction)>1e-8 ? normalize(direction) : fUp
        across = abs(sun.y)<0.9999 ? normalize(cross(fUp,sun)) : V3(1,0,0)
        high = cross(sun,across)
    }
    mutating func add(_ p: V3, _ h: Float, _ w: Float) {
        let a = dot(p,across)+512
        let b = dot(p,high)+512
        let z = dot(p,sun)
        for i in 0..<6 {
            let t = Float(i)*0.2
            let y = h*(0.34+t*0.595)
            let c = b+y*high.y
            let r = max(1.05,w*(1.12-0.78*t*t))
            let d = z+y*sun.y
            guard c+r>=0 && c-r<1024 else { continue }
            for j in max(0,Int(c-r))...min(1023,Int(c+r)) {
                let dy = Float(j)+0.5-c
                let width = sqrt(max(0,r*r-dy*dy))
                let lo = max(0,Int(a-width)), hi = min(1023,Int(a+width))
                if lo > hi {continue}
                for k in lo...hi {
                    let index = j*1024+k
                    depth[index] = max(depth[index],d)
                }
            }
        }
    }
    func visibility(_ p: V3) -> Float {
        let a = Int(dot(p,across)+512), b = Int(dot(p,high)+512)
        guard a>0 && a<1023 && b>0 && b<1023 else {return 1}
        let i = b*1024+a, d = dot(p,sun)+1.15
        var occ: Float = 0
        for j in [i-1024,i,i+1024] {
            for k in j-1...j+1 where depth[k] > d {occ += 1}
        }
        return 1-occ/9
    }
}

private struct Forest {
    var m = Mesh()
    var rng = FRandom()
    let spokes = fSpokes
    let rings = fRings
    // Use one-metre rings near the outcrops and a logarithmic spacing beyond.
    mutating func ground() {
        m.vertices.reserveCapacity(2_500_000)
        m.indices.reserveCapacity(5_750_000)
        for i in 0...rings {
            let r = fRadius(i)
            for j in 0..<spokes {
                let dir = fFlat(fCircle*Float(j)/Float(spokes))
                let x = r*dir.x, z = r*dir.z
                let y = fElevation(x,z)
                var growth = 0.75 + 0.36*fNoise(x,z,39) + 0.23*fNoise(z,x,15)
                let bare = r > 64 && r < 345 ? fEase((fOutcrop(x,z)-10)/13) : 0
                if r < 345 {growth *= fEase((-y-27)/13)*(1-bare*0.95)}
                m.vertices.append(Vertex(V3(x,y,z), fUp, V3(3.25+0.5*bare, growth, 1)))
            }
        }
        for i in 0...rings {
            for j in 0..<spokes {
                let k = spokes*i+j
                let next = i*spokes + (j+1)%spokes
                let prev = i*spokes + (j+spokes-1)%spokes
                let across = m.vertices[next].p - m.vertices[prev].p
                let along = m.vertices[min(k+spokes, rings*spokes+j)].p - m.vertices[max(k-spokes,j)].p
                m.vertices[k].n = normalize(cross(across, along))
                if i < rings {
                    let a = UInt32(k), b = UInt32(next), s = UInt32(spokes)
                    m.indices.append(contentsOf: [a, b, a+s, b, b+s, a+s])
                }
            }
        }
    }
    // Anchor distant pines to the actual mesh, including where cells get large.
    func soil(_ x: Float, _ z: Float, _ r: Float) -> Vertex {
        var a = atan2(z, x)
        if a < 0 { a += fCircle }
        let u = a/fCircle * Float(spokes), v = fRing(r)
        let i = Int(v), j = Int(u)%spokes
        let k = i*spokes+j, l = i*spokes+(j+1)%spokes
        var s = u-floor(u), t = v-floor(v)
        let A: Vertex, B: Vertex, C: Vertex
        if s+t <= 1 {
            A = m.vertices[k]; B = m.vertices[l]; C = m.vertices[k+spokes]
        } else {
            A = m.vertices[l+spokes]; B = m.vertices[k+spokes]; C = m.vertices[l]
            s = 1-s; t = 1-t
        }
        return Vertex(A.p*(1-s-t) + B.p*s + C.p*t, A.n*(1-s-t) + B.n*s + C.n*t,
                      A.data*(1-s-t) + B.data*s + C.data*t)
    }
}

func buildForest(sun: V3 = V3(-0.70,0.46,0.76)) -> Mesh {
    var forest = Forest()
    forest.ground()
    forest.grow(sun)
    return forest.m
}

/// Append a ledge pine without copying the existing mesh on each call.
func addPine(_ mesh: inout Mesh, at root: V3, height: Float, seed: UInt32) {
    var forest = Forest()
    swap(&forest.m, &mesh)
    forest.rng.key = seed &* 0x5be0cd19
    let w = forest.rng.draw(0.14,0.235)*height
    forest.pine(root-fUp*(height*0.05),height*1.05,w,false,true)
    swap(&forest.m, &mesh)
}

private extension Forest {
    // Tapered sections for the trunk, limbs and exposed branch stubs.
    mutating func shaft(_ root: V3, _ tip: V3, _ radius: Float, _ end: Float,
                        _ sides: Int, _ shade: Float, _ color: Float) {
        let k = UInt32(m.vertices.count), axis = normalize(tip-root)
        let first = normalize(cross(axis, abs(axis.z) < 0.9 ? V3(0,0,1) : fUp))
        let second = cross(axis, first)
        for i in 0..<sides {
            let t = Float(i)*fCircle/Float(sides)
            let n = first*cos(t) + second*sin(t)
            m.vertices.append(Vertex(root + radius*n, n, V3(4.25,shade,color)))
            m.vertices.append(Vertex(tip + end*n, n, V3(4.25,shade+0.125,color)))
            let a = k + UInt32(2*i), b = k + UInt32(2*((i+1)%sides))
            m.indices.append(contentsOf: [a,b,a+1, a+1,b,b+1])
        }
    }
    // A spray is a local frame on a limb. Its coverage is evaluated in
    // Forest.metal, including the tiny branchlets between needle clusters.
    mutating func spray(_ base: V3, _ tip: V3, _ across: V3, _ n: V3, _ mat: Float) {
        let k = UInt32(m.vertices.count)
        let end = across * 0.55
        let nt = n + V3(0,0.28,0)
        m.vertices.append(Vertex(base-across,n, V3(mat,0,-1)))
        m.vertices.append(Vertex(base+across,n, V3(mat,0, 1)))
        m.vertices.append(Vertex(tip-end,nt, V3(mat,1,-0.55)))
        m.vertices.append(Vertex(tip+end,nt, V3(mat,1, 0.55)))
        m.indices.append(contentsOf: [k,k+1,k+2, k+2,k+1,k+3])
    }
    // The closest trees get individual branches, lateral shoots and terminal
    // sprays. Older, shaded branch stubs persist below the living crown.
    mutating func limb(_ base: V3, _ radial: V3, _ span: Float,
                       _ rise: Float, _ shade: Float, _ dead: Bool) {
        let side = cross(radial,fUp)
        let mid = base + span * (radial * 0.48 + fUp*(rise*0.31-0.085))
        let end = base + span * (radial + fUp*rise + side*rng.draw(-0.18,0.18))
        let thick = rng.draw(0.011,0.019)*span
        shaft(base,mid,thick,0.61*thick,4,shade,0.78)
        shaft(mid,end,0.61*thick,0.003,3,shade,0.82)
        let count = dead ? 4 : 16
        var sign = rng.draw() < 0.5 ? Float(-1) : 1
        for i in 0..<count {
            let t = (Float(i)+rng.draw(0.2,0.8))/Float(count)
            let u = t * 0.77 + 0.17
            let start = u < 0.5 ? base+(mid-base)*(u*2) : mid+(end-mid)*(u*2-1)
            let along = span * rng.draw(0.19,0.36) * (1-t*0.39)
            let angle = sign * rng.draw(0.36,1.26)
            let dir = radial*cos(angle) + side*sin(angle)
            let bend = rng.draw(-0.22,0.68) + 0.24*t
            let v = dir + fUp*bend
            let target = start + v*along
            sign = -sign
            if dead {
                shaft(start,target,0.008*span,0.001,3,shade,0.94)
                continue
            }
            // The repeated fork at each tip gives the open, tufted ponderosa crown.
            let ortho = cross(dir,fUp)
            let normal = dir + fUp*rng.draw(-0.24,0.59)
            let w = along*rng.draw(0.232,0.425)
            let mat = min(7.98, 7+shade*rng.draw(0.75,1.35))
            spray(start,target,ortho*w,normal,mat)
            spray(start,target,(fUp + ortho*rng.draw(-0.4,0.4))*w*0.84,normal,mat)
            let fork = start + (target-start) * rng.draw(0.28,0.66)
            let aim = v*0.34 + fUp*rng.draw(0.15,0.49) + ortho*rng.draw(-0.44,0.44)
            spray(fork,fork+along*aim,ortho*w*0.65,normal+fUp*0.47,mat)
        }
    }
    mutating func pine(_ root: V3, _ h: Float, _ width: Float, _ hero: Bool,
                       _ nearby: Bool, _ bare: Bool = false) {
        let r = h*rng.draw(0.008,0.014)
        let lean = h*rng.draw(0.008,0.032) * fFlat(rng.draw(0,fCircle))
        let axis = fUp*h + lean
        let bend = h*rng.draw(0.005,0.017)*fFlat(rng.draw(0,fCircle))
        let split = root+axis*0.61+bend
        let bark = rng.draw(0.35,1.0)
        shaft(root,split,r*1.14,r*0.55,hero ? 12 : 5,0.46,bark)
        shaft(split,root+axis,r*0.55,min(0.012,0.18*r),hero ? 7 : 3,0.63,bark)
        let barePart = bare ? 0.19 : rng.draw(0.24,0.52)
        let crown = 1-barePart
        let shade = rng.draw(0.52,0.89)
        let spread = rng.draw(0.355,0.68)
        let count = hero ? 26 : (nearby ? 13 : 8)
        var az = rng.draw(0,fCircle)
        for j in (hero && !bare ? -6 : 0)..<count {
            let jt = (Float(j)+0.24)/Float(count)
            let arms = hero ? 7 : (nearby ? 5 : 4)
            az += 2.39996
            for k in 0..<arms {
                if rng.draw() < (j<0 ? 0.63 : 0.11) {continue}
                let t = jt + rng.draw(-0.38,0.38)/Float(count)
                let y = barePart + t*crown
                if y < 0.075 || y > 1 {continue}
                let a = az + (Float(k) + rng.draw(-0.28,0.28)) * fCircle / Float(arms)
                let dir = fFlat(a)
                let ortho = cross(dir,fUp)
                let base = root + axis*y + bend*min(y/0.61,(1-y)/0.39)
                let dead = bare || j < 0 || (t<0.37 && rng.draw()<0.11)
                let taper = pow(max(0.013,1-t),spread)
                let span = width * (0.069 + 1.48*taper*(0.65 + 0.63*t)) * rng.draw(0.61,1.2)
                let rise = rng.draw(-0.34,0.21) + t*t*0.56
                let light = shade * (0.51 + 0.49*y)
                if hero {
                    limb(base,dir,dead ? span*rng.draw(0.28,0.89) : span,rise,light,dead)
                } else if !dead {
                    let tip = base + (dir+fUp*rise)*span
                    let w = span * rng.draw(0.45,0.76)
                    let n = dir + fUp*rng.draw(-0.27,0.64)
                    let mat = min(6.98, 6 + light*rng.draw(0.75,1.26))
                    spray(base,tip,(ortho + fUp*rng.draw(-0.7,0.7))*w,n,mat)
                    if nearby || rng.draw()<0.24 {
                        spray(base,tip,(fUp+ortho*0.24)*w*0.68,n,mat)
                    }
                }
            }
        }
    }
    // Distant canopy. Crossed envelopes taper to the last whorl.
    mutating func crown(_ root: V3, _ h: Float, _ w: Float, _ r: Float) {
        let planes = r < 410 ? 3 : (r < 920 ? 2 : 1)
        let angle = planes > 1 ? rng.draw(0,fCircle) : atan2(-root.x,root.z) + rng.draw(-0.37,0.37)
        let tip = root + h*fUp + fFlat(angle)*(h*rng.draw(-0.06,0.06))
        let mat = rng.draw(8.11,8.94)
        // Break up the silhouette and fill the top view at middle distances.
        if r < 370 {
            let arms = Int(14 - (r-160)*0.047)
            for i in 0..<arms {
                let t = (Float(i)+rng.draw(0.16,0.91))/Float(arms)
                let y = t*0.66+0.31
                let p = root + (tip-root)*y
                let dir = fFlat(angle+2.39996*Float(i)+rng.draw(-0.4,0.4))
                let length = w*rng.draw(0.55,0.85)*sqrt(1-t)
                let end = p + (dir+fUp*rng.draw(-0.33,0.35))*length
                let normal = dir+fUp*rng.draw(-0.3,0.84)
                let across = cross(dir,fUp)+fUp*rng.draw(-0.93,0.93)
                spray(p,end,across*length*0.64,normal,6.22+0.42*y)
            }
        }
        for i in 0..<planes {
            let dir = fFlat(angle + Float(i)*Float.pi/Float(planes))
            let span = w*dir
            let k = UInt32(m.vertices.count)
            m.vertices.append(Vertex(root-span, fUp*0.15-dir, V3(mat,0,-1)))
            m.vertices.append(Vertex(root+span, fUp*0.15+dir, V3(mat,0, 1)))
            m.vertices.append(Vertex(tip-span*0.18, fUp-dir, V3(mat,1,-0.18)))
            m.vertices.append(Vertex(tip+span*0.18, fUp+dir, V3(mat,1, 0.18)))
            m.indices.append(contentsOf: [k,k+1,k+2, k+2,k+1,k+3])
        }
    }
    mutating func grow(_ sun: V3) {
        var canopy = FCanopy(sun)
        let eye = V3(29,-18,106), forward = normalize(V3(-29,0,-90)), right = cross(forward,fUp)
        let foreground: [(Float,Float,Float,Float)] = [
            // Forward distance, lateral offset, height of the leader and crown radius.
            (26,-11.8,-11.8,3.62), (31,13.05,-10.4,3.72),
            (34,-11.4,-16.2,3.24), (21,7.4,-18.7,2.72),
            (42,15.5,-14.5,3.64), (29,-7.0,-20.3,2.86),
            (28,5.7,-19.1,3.17), (36,1.7,-22.5,3.12),
            (17,-8.7,-16.8,2.46), (23,11.6,-13.5,3.45), (33,-3.4,-19.6,3.07), (25,1.1,-21.8,2.93)
        ]
        var roots: [V3] = []
        for (d,x,y,w) in foreground {
            var p = eye + d*forward + x*right
            p.y = forestHeight(p.x,p.z)-0.47
            roots.append(p)
            pine(p,y-p.y,w,true,true)
        }
        let saved = rng
        for (d,x,y,w) in [(Float(14.7),Float(-7.45),Float(-10.86),Float(3.68)),
                           (16.9,8.28,-10.9,3.72)] {
            var origin = eye + d*forward + x*right
            origin.y = forestHeight(origin.x,origin.z)-0.4
            pine(origin,y-origin.y,w,true,true)
        }
        rng = saved
        for (inner,outer,step) in [(Float(62),Float(178),Float(5.35)), (178,370,5.9),
                                   (370,739,6.8), (739,1210,8.7), (1210,1760,12.2)] {
            let edge = Int(outer/step)+1
            for i in -edge...edge {
                for j in -edge...edge {
                    let x = (Float(i) + rng.draw(-0.44,0.44))*step
                    let z = (Float(j) + rng.draw(-0.44,0.44))*step
                    let r = sqrt(x*x+z*z)
                    guard r >= inner && r < outer else {continue}
                    let ground = soil(x,z,r)
                    let density = min(1,ground.data.y*1.24)*fEase((ground.n.y-0.53)*3.7)
                    guard rng.draw() < density else {continue}
                    let p = ground.p - fUp*0.48
                    if r < 128 && roots.contains(where: { distance_squared($0,p) < 9.0 }) {continue}
                    let h = rng.draw(10,24) + fNoise(x,z,25)*5.1
                    let w = h*rng.draw(0.115,0.176)
                    if r < 470 { canopy.add(p,h,w) }
                    if r < rng.draw(171,254) {
                        let dead = rng.draw() < 0.013
                        pine(p,h,w,dead,r<119,dead)
                    } else {
                        crown(p,h,1.48*w,r)
                    }
                }
            }
        }
        for i in 0..<spokes*(rings+1) {
            let p = m.vertices[i].p
            let r = length(V2(p.x,p.z))
            if r > 80 && r < 440 {
                let blend = fEase((r-80)/62)*fEase((440-r)/85)
                m.vertices[i].data.z = fInter(1,canopy.visibility(p),blend)
            }
        }
    }
}
