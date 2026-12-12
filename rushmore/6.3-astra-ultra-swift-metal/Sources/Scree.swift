import simd
import Foundation

private struct Scatter {
    var key = 563648
    mutating func pick(_ a: Float,_ b: Float) -> Float {
        key &+= 1
        return mix(a,b,rockRand(key)*0.5+0.5)
    }
}

// The big joints on the shoulders run in families. Each block is shaped by
// its own wedge planes, with a common tilt inherited from its parent bed.
private func spur(_ mesh: inout Mesh,_ root: V3,_ r: V2,_ h:Float,_ tilt: V2,_ seed: Int) {
    let rx = r.x, rz = r.y
    let a = 0.39+rockRand(seed)*0.45, c = cos(a), s = sin(a)
    let mat = V3(0,0.89,0)
    let offset = Float(seed%425)
    let cols = 55, rows = 52
    let start = mesh.vertices.count
    mesh.sheet(cols,rows) {i,j in
        let u = Float(i%cols)/Float(cols)*2*Float.pi
        let t = Float(j)/Float(rows)
        let q = V2(sin(u),cos(u))
        let inv = 1/max(0.54,abs(q.x),abs(q.y),0.68*abs(q.x-q.y),0.83*abs(q.x+q.y))
        let cap = pow(max(0,1-pow(t,14)),0.34)
        let p = q*inv*cap
        let l = p.x*rx, w = p.y*rz
        let x = c*l-s*w, z = c*w+s*l
        let y = t*h
        let b = facet(offset+0.41*x+0.07*y,0.21*z+0.13*y)
        let f = facet(offset+0.117*z-0.082*y,0.17*x+0.04*y)
        let crack = abs(facet(offset+0.19*x+0.04*y,0.37*z-0.052*y))
        let arch = 0.073*facet(z*1.2+0.11*y,x*0.79+0.30*y)
        let k = 1.31 - t*0.56 + 0.32*f + 0.095*b - 0.20*smooth(0.108,0.019,crack) + arch
        var v = V3(k*x+tilt.x*(1-t), y+0.23*x-0.18*z, k*z+tilt.y*(1-t))
        v.y += (b*0.91+f*3.2+arch*5)*t
        return Vertex(root+v,.zero,mat)
    }
    for j in 0...rows {
        let k = start+j*(cols+1)
        let a = mesh.vertices[k].n+mesh.vertices[k+cols].n
        if length_squared(a)>0.0001 {
            mesh.vertices[k].n = normalize(a); mesh.vertices[k+cols].n = normalize(a)
        }
    }
}

func addFlanks(_ m: inout Mesh) {
    var rng = Scatter()
    m.vertices.reserveCapacity(m.vertices.count+90*56*53+500000)
    m.indices.reserveCapacity(m.indices.count+90*55*52*6+750000)
    for side in [-1,1] as [Float] {
        for i in 0..<24 {
            let t = Float(i)/24
            let x = side*mix(39,91,t)
            let z = rng.pick(-22,12) - 10*t
            let h = mix(side>0 ? 65:55,18,t) + rng.pick(-7,8)
            let axis = V2(side*rng.pick(3,15),rng.pick(-9,2))
            spur(&m,V3(x,-59,z),V2(rng.pick(4,12),rng.pick(5,13)),h,axis,rng.key)
        }
        for _ in 0..<8 {
            let x = side*rng.pick(27.8,53)
            let z = rng.pick(12,26)
            let axis = V2(side*rng.pick(2,10),rng.pick(0,9))
            let height = rng.pick(22,41)
            spur(&m,V3(x,-56,z),V2(rng.pick(2,6),rng.pick(4,9)),height,axis,rng.key)
        }
    }
    for _ in 0..<20 {
        let x = rng.pick(-56,56), z = rng.pick(-56,-27)
        let axis = V2(rng.pick(-7,11),rng.pick(-18,-5))
        let h = 67 - abs(x)*0.33 + 0.81*(z+27) + rng.pick(-9,3)
        spur(&m,V3(x,-60,z),V2(rng.pick(4,12),rng.pick(6,16)),h,axis,rng.key)
    }
    // Angular fragments on the apron below the work. Sample actual surface
    // positions, varying the debris density across the different fans.
    let w = cliffWidth, h = cliffHeight
    let rings = [V3(-0.84,0.37,-0.67),V3(-0.79,0.65,0.51),V3(0.46,0.69,0.82),V3(0.92,0.47,-0.44),
                 V3(-0.66,-0.61,-0.18),V3(-0.48,-0.38,0.74),V3(0.68,-0.43,0.58),V3(0.69,-0.63,-0.87)]
    let faces = [[0,1,2,3],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0],[7,6,5,4]]
    m.vertices.reserveCapacity(m.vertices.count+430000)
    m.indices.reserveCapacity(m.indices.count+640000)
    for _ in 0..<25400 {
        let i = Int(rng.pick(Float(w)*0.092,Float(w)*0.908))
        let j = Int(rng.pick(Float(h)*0.058,Float(h)*0.324))
        let vert = m.vertices[j*w+i]
        let p = vert.p
        guard p.y < -22 - 5*facet(p.x*0.11,7.53)-abs(p.x)*0.15, vert.n.y>0.16, p.y > -54 else {continue}
        let phi = rng.pick(-3.14,3.14)
        let axis = normalize(cross(vert.n,V3(sin(phi),0,cos(phi))))
        let f = cross(axis,vert.n)
        let r = 0.105 + 0.80*pow(rng.pick(0,1),4)
        let scale = r * rng.pick(0.4,1.18), tall = r*rng.pick(0.48,1.38)
        var pts = [V3]()
        for v in rings {
            pts.append(p + axis*r*(v.x+rng.pick(-0.21,0.21)) + vert.n*tall*(v.y+rng.pick(-0.24,0.22)) + f*scale*(v.z+rng.pick(-0.21,0.21)))
        }
        for face in faces {
            let k = UInt32(m.vertices.count)
            let n = normalize(cross(pts[face[2]]-pts[face[0]],pts[face[3]]-pts[face[1]]))
            for v in face {
                let ao: Float = v<4 ? 0.88:0.20
                m.vertices.append(Vertex(pts[v],normalize(n+normalize(pts[v]-p)*0.43),V3(2,ao,0)))
            }
            m.indices += [k,k+1,k+2,k,k+2,k+3]
        }
    }
}

func addLedgePines(_ m: inout Mesh,_ query:RockQuery) {
    var rng = Scatter()
    for i in 0..<1140 {
        let x = rng.pick(-90,90), z = rng.pick(-71,38)
        if z > -13 && abs(x)<32 {continue}
        let from = V3(x,50,z)
        guard let d = query.hit(from:from,direction:-up,limit:100) else {continue}
        let p = from-d*up
        guard p.y<7 && (abs(x)>45 || z < -20 || p.y < -9) else {continue}
        let h = rng.pick(2.7,9.8)
        guard let neighbor = query.hit(from:from+V3(0.53,0,0.59),direction:-up,limit:105),
              abs(d-neighbor)<0.96 else {continue}
        addPine(&m,at:p-up*0.28,height:h,seed:UInt32(i*997))
    }
}
