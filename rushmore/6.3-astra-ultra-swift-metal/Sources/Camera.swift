import Foundation
import simd

func mix(_ a: Float, _ b: Float, _ t: Float) -> Float { a + (b-a) * t }
func clamp(_ x: Float, _ low: Float = 0, _ high: Float = 1) -> Float { min(max(x,low),high) }
func smooth(_ a: Float, _ b: Float, _ x: Float) -> Float {
    let f = clamp((x-a)/(b-a))
    return f*f*(3-2*f)
}
let up = V3(0,1,0)
func viewMatrix(_ eye: V3, _ dir: V3) -> Mat {
    let r = normalize(cross(dir,up)), u = cross(r,dir)
    return Mat(rows: [V4(r,-dot(r,eye)),V4(u,-dot(u,eye)),V4(-dir,dot(dir,eye)), V4(0,0,0,1)])
}
func proj(_ tanY: Float, _ aspect: Float, _ near: Float) -> Mat {
    // Infinite far plane and reversed depth.
    Mat(diagonal: V4(1/(tanY*aspect), 1/tanY,0,0)) + Mat(columns: (.zero,.zero,V4(0,0,0,-1),V4(0,0,near,0)))
}

final class Camera {
    static let initialFocus = V3(0,-4,16)
    static let start = V3(29,-18,106) - initialFocus
    static let near: Float = 0.09
    var focus = initialFocus
    var yaw = atan2(start.x,start.z)
    var pitch = asin(start.y/length(start))
    var distance = length(start)
    var desired = length(start)
    var anchor = initialFocus
    var wanted = initialFocus
    var eye = start + initialFocus
    var query: RockQuery?
    var aspect: Float = 1.6
    var tanY: Float { tan(16 * Float.pi/180) * max(1,1.56/aspect) }
    private var minimum: Float {
        let h = mix(-38,-21,smooth(40,93,distance))
        return asin(clamp((h-focus.y)/max(distance,35),-0.81,-0.018))
    }
    var outward: V3 {
        let lift = 0.31*smooth(99,247,distance) * smooth(0.88,0.09,pitch)
        let angle = max(minimum,pitch+lift)
        return V3(sin(yaw)*cos(angle),sin(angle),cos(yaw)*cos(angle))
    }
    var direction: V3 { normalize(focus-eye) }
    var vp: Mat { proj(tanY,aspect,Self.near) * viewMatrix(eye,direction) }
    var zooming: Bool { abs(desired-distance)>0.00005*distance || length(focus-wanted)>0.0001 }
    func reset() {
        yaw = atan2(Self.start.x,Self.start.z)
        pitch = asin(Self.start.y/length(Self.start))
        distance = length(Self.start)
        desired = distance
        focus = Self.initialFocus
        wanted = focus
        anchor = focus
        resolve()
    }
    func orbit(_ dx: Float, _ dy: Float) {
        yaw -= dx
        let low = minimum-0.31*smooth(99,247,distance)
        if dy != 0 {pitch = clamp(max(pitch,low)+dy,low,1.48)}
        resolve()
    }
    func pan(_ dx: Float, _ dy: Float) {
        let r = normalize(cross(direction,up)), u = cross(r,direction)
        let diff = (r * (-dx) + u * dy) * (length(eye-focus)*2*tanY)
        focus = simd_clamp(focus + diff, V3(-40,-32,-30),V3(40,20,38))
        wanted = focus
        resolve()
    }
    func zoom(_ delta: Float, _ ndc: V2) {
        if delta > 0 && desired >= distance * 0.985 {
            let r = normalize(cross(direction,up)), u = cross(r,direction)
            let ray = normalize(direction + tanY * (r * (ndc.x*aspect) + u * ndc.y))
            if let t = query?.hit(from: eye,direction: ray,limit: 650) {
                anchor = simd_clamp(eye+ray*t,V3(-97,-35,-71),V3(97,30,52))
            } else { anchor = focus }
        }
        let old = desired
        desired = clamp(desired * exp(-delta),1.35,420)
        if delta > 0 {
            wanted += (anchor-wanted) * (1 - desired/old)
        } else {
            wanted += (Self.initialFocus-wanted) * smooth(20,105,desired) * (1 - pow(old/desired,3))
        }
    }
    func advance(_ dt: Float) {
        let t = 1-exp(-dt*16)
        distance = mix(distance,desired,t)
        focus += (wanted-focus)*t
        if !zooming { distance = desired; focus = wanted }
        resolve()
    }
    func resolve() {
        // Work from the exterior inward. Even if the user rotates a picked
        // point all the way around the peak, the lens stays on the near side.
        let rear = smooth(0.9,-1,cos(yaw))
        var radius = distance + 41*rear*smooth(28,96,distance)
        var ray = outward
        var p = focus + radius*ray
        for step in 0..<12 {
            var l = radius
            if let q = query, radius<250 {
                let outside: Float = 267
                if let t = q.hit(from:focus+ray*outside,direction:-ray,limit:outside) {
                    l = max(l,outside-t+1.02)
                }
                // A ray can graze a nearby wall. Move out on that same ray
                // until there is room for every corner of the near plane.
                for _ in 0..<160 {
                    guard let a = q.nearest(to:focus+l*ray,within:0.71) else {break}
                    let r = length(focus+l*ray-a)
                    l += max(0.38,0.85-r)
                }
            }
            p = focus+l*ray
            let radial = length(V2(p.x,p.z))
            let trees = smooth(100,210,radial)
            let terrain = forestHeight(p.x,p.z)
            let ridge = smooth(0.78,-0.45,cos(yaw))*smooth(63,109,radial)
            let floor = max(terrain + 4 + 6*trees,
                            -40 + 19*smooth(52,91,radial)+9*smooth(109,184,radial)+13*ridge)
            if p.y >= floor-0.001 {break}
            // Elevating the camera changes the sightline, so test it again.
            // Retain the current horizontal distance while gaining altitude.
            p.y = floor + 0.15
            radius = length(p-focus)
            ray = normalize(p-focus)
            if step==9 {ray = normalize(ray+up*1.4)}
        }
        eye = p
    }
}
