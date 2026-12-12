import simd
import Foundation

@main
struct CameraChecks {
    static func main() {
        var geometry = makeMountain()
        addFlanks(&geometry)
        let rock = RockQuery(geometry)
        geometry = Mesh()
        let c = Camera()
        c.query = rock
        c.reset()
        let home = c.vp
        var n = 0, failures = 0
        var worst: Float = 1000, radius: Float = 0
        func check() {
            n += 1
            let p = c.eye
            let terrain = forestHeight(p.x,p.z)
            let altitude = p.y-terrain
            worst = min(altitude,worst)
            let d = normalize(p-c.focus)
            let exterior = rock.hit(from:c.focus+267*d,direction:-d,limit:267)
            let r = length(c.focus-p)
            let blocked = exterior != nil && r < 267-exterior!+0.25
            if !r.isFinite || r<0.75 || altitude<1 || blocked || rock.nearest(to:p,within:0.35) != nil {
                if failures<6 {print("Collision",c.focus,p,altitude,c.distance,c.pitch,exterior ?? -1)}
                failures += 1
            }
        }
        let spots = [Camera.initialFocus,V3(-19.8,2.3,28),V3(-5.6,1,23),V3(6.3,-1,19),V3(19,0.2,23),V3(0,11,-20),V3(28,-28,25),V3(-50,-19,-36)]
        for p in spots {
            for d: Float in [1.35,7,24,54,95.5,160,248,420] {
                c.focus = p
                c.distance = d
                for pitch: Float in [-1.42,-0.28,-0.147,0.04,0.32,1.06,1.48] {
                    c.pitch = pitch
                    for i in 0..<180 {
                        c.yaw = Float(i)*Float.pi/90
                        c.resolve()
                        check()
                    }
                }
            }
        }
        for anchor in [V2(-0.52,0.2),V2(-0.15,0.19),V2(0.12,0.16),V2(0.44,0.16)] {
            c.reset()
            for i in 0..<18 {
                c.zoom(i<8 ? 0.62:-0.62,anchor)
                for _ in 0..<15 {c.advance(1/60);check()}
            }
        }
        c.reset()
        var prev = c.eye
        for _ in 0..<720 {
            c.orbit(-Float.pi/360,0)
            if length(c.eye-prev)>2.0 {print(c.yaw,prev,c.eye)}
            radius = max(radius,length(c.eye-prev))
            prev = c.eye
            check()
        }
        c.reset()
        precondition(home==c.vp)
        print(n,"camera positions,",failures,"failed. Minimum height",worst,"m. Largest half-degree step in home orbit",radius,"m. Exact reset passed.")
        precondition(failures==0)
    }
}
