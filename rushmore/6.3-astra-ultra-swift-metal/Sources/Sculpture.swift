import Foundation
import simd

// Profiles run up the head in one metre sections from the underside of the
// chin. Each section describes half-width, projection, and the depth of the side.
private let sections: [V3] = [
    V3(1.20,-4.30,2),V3(3.15,0.14,5.1),V3(4.3,0.58,5.7),
    V3(5.01,0.25,6.1),V3(5.30,0.60,6.2),V3(5.48,0.73,6.3),
    V3(5.68,0.63,6.65),V3(5.89,0.51,6.75),V3(6.16,0.38,6.8),
    V3(6.21,0.24,6.6),V3(6.17,0.16,6.35),V3(6.20,0.43,6.6),
    V3(6.22,0.48,6.7),V3(6.10,0.31,6.55),V3(5.96,-0.03,6.3),
    V3(5.71,-0.51,5.9),V3(5.41,-1.22,5.6),V3(4.77,-2.42,5.1),
    V3(3.55,-4.19,3.5),V3(1,-7,1)
]
private func profile(_ y: Float) -> V3 {
    let s = clamp(y+9,0,18.999)
    let i = Int(s), t = s-Float(i)
    let a = sections[max(0,i-1)], b = sections[i]
    let c = sections[i+1], d = sections[min(19,i+2)]
    let p = (c-a)*0.5, q = (d-b)*0.5
    return b + t*(p + t*(3*(c-b)-2*p-q + t*(2*(b-c)+p+q)))
}
@inline(__always) private func bell(_ x: Float) -> Float { exp(-x*x) }
@inline(__always) private func oval(_ x: Float,_ y:Float) -> Float {exp(-x*x-y*y)}
@inline(__always) private func union(_ a: Float,_ b:Float,_ width: Float) -> Float {
    max(a,b) + 0.25/width * sq(max(0,width-abs(a-b)))
}
private func choose(_ i: Int,_ a: Float,_ b: Float,_ c: Float,_ d: Float) -> Float {
    i==0 ? a : i==1 ? b : i==2 ? c : d
}

// Relief in the portrait's own frame. The lids, orbital rims and pupils
// are all cut into the same surface as the brow and cheekbones.
private func orbitals(_ id: Int,_ x: Float,_ y: Float,_ ao: inout Float) -> Float {
    let w = choose(id,1.51,1.46,1.42,1.44)
    let q = (x - choose(id,2.64,2.53,2.66,2.48))/w
    let v = y-0.50 + q*choose(id,0.045,-0.078,0.085,0.143)
    let f = min(1.5,q*q)
    let hood = choose(id,0.34,0.38,0.31,0.36)
    let brow = 1.08 - 0.24*f + q*choose(id,0.29,0.14,0.08,0.22)
    var z = -1.39*oval(q/1.34,v/1.07)
    z += choose(id,1.02,0.72,0.87,1.05)*oval(q/1.20,(v-brow)/0.59)
    z += 0.46*oval(q/1.23,(v+1.27)/0.70)
    let top = hood - 0.45*f + 0.045*q
    let low = -0.285 + 0.25*f
    let side = smooth(1.16,0.72,abs(q))
    let socket = smooth(-0.065,0.05,min(top-v,v-low)) * side
    z += 0.54*oval(q/0.98,v/0.66)
    z += 0.23*bell((v-top-0.16)/0.215)*side
    z -= 0.12*bell((v-top-0.39)/0.15)*side
    z += 0.17*bell((v-low+0.14)/0.18)*side
    z -= 0.16*bell((v-low+0.51)/0.14)*smooth(1.09,0.55,abs(q))
    z -= 0.18*socket
    let edge = bell((v-top)/0.09)*side
    z -= 0.18*edge
    let iris = sqrt(sq((q+0.04)*w)+sq(v-0.068))
    let pupil = smooth(0.43,0.28,iris)*socket
    let catchLight = smooth(0.211,0.094, length(V2(q*w+0.142,v-0.151)))
    z -= pupil*(0.63-0.92*catchLight)
    ao *= (1-0.31*oval(q/1.44,v/0.99))*(1-0.57*edge)
    ao *= 1-pupil*(0.78-0.78*catchLight)
    return z
}
private func nose(_ id: Int,_ x: Float,_ y: Float,_ ao: inout Float) -> Float {
    let t = -y
    let w = choose(id,1.065,0.96,1.14,0.939)
    let a = x/w
    let side = choose(id,1.0,0.95,1.03,0.89)
    let l = t + choose(id,-0.26,-0.06,0.05,-0.26)
    let height = 0.70 + (min(1.70,l)+0.75)*choose(id,0.516,0.446,0.487,0.528)
    let width = 1.24-0.17*smooth(-1.5,0,l)+0.26*smooth(0.2,2.4,l)
    let cut = smooth(3.28,2.06,l+0.095*a)
    var z = (height * bell(a/width) + 0.28*oval(a/0.83,(l-2.06)/0.75))*cut*smooth(-2.63,-1.23,l)
    z += 0.36*oval(a/0.89,(l+1.44)/0.73)
    let wing = oval((a-1.22*side)/0.55,(l-2.28)/0.66)
    let nostril = oval((a-0.88)/0.299,(l-2.64+0.29*(a-0.8))/0.136)
    z += 0.91*wing - 0.53*nostril
    z += 0.24*oval(a/0.32,(l-2.80)/0.46)
    z -= 0.23*oval((a-1.66)/0.21,(l-2.33)/0.56)
    ao *= 1-0.75*nostril
    ao *= 1-0.32*oval((a-0.95)/1.0,(l-2.75)/0.39)
    return z
}
private func lips(_ id:Int,_ x:Float,_ y:Float,_ ao:inout Float) -> Float {
    let l = x/choose(id,2.61,2.34,2.44,2.44)
    let t = y + choose(id,4.57,4.51,4.63,4.66)
    let b = t + l*l*choose(id,0.29,0.087,0.21,0.16) + 0.061*bell(x/0.33) - 0.055*bell((x-0.68)/0.44)
    let cut = smooth(1.13,0.73,l)
    let crease = bell(b/0.079)*smooth(1.125,0.91,l)
    var z = 0.251*bell((b-0.20)/0.30)*cut
    z += choose(id,0.28,0.384,0.31,0.36)*bell((b+0.27)/0.32)*cut
    z -= 0.25*crease
    z -= 0.30*oval(l/0.72,(b+0.79)/0.29)
    z -= 0.23*oval((l-1)/0.13,b/0.255)
    z += 0.14*oval((x-0.42)/0.28,(t-0.94)/0.56)
    z -= 0.083*oval(x/0.28,(t-0.82)/0.58)
    ao *= 1-0.76*crease
    return z
}

private func relief(_ id: Int, _ u: Float, _ v: Float, _ ao: inout Float, _ cut: inout Float) -> Float {
    let x = abs(u)
    let jowls = choose(id,0.10,-0.24,0.60,-0.34)*smooth(0,-4,v)
    let section = profile(v)
    let r = x/(section.x+jowls)
    var z: Float = -9
    if r<1.04 && v > -9.15 && v<10.2 {
        let fall = 1-sqrt(max(0.001,1.0-pow(r,2.36)))
        z = section.y - section.z * fall
        z += 0.53*oval((x-3.42)/1.67,(v+0.82)/1.30)
        z -= choose(id,0.18,0.34,0.12,0.82)*oval((x-3.83)/1.42,(v+3.35)/1.47)
        z -= 0.17*oval((x-5.31)/0.88,(v-1.0)/1.61)
        z += 0.36*oval(x/2.48,(v+7.04)/0.92)
        z += 0.15*oval((x-1.04)/0.84,(v-2.1)/1.15)
        z -= 0.091*oval((x-0.48)/0.157,(v-2.33)/0.61)
        // Sharper infraorbital planes, laugh lines and temporal hollows on the older faces.
        if id==3 {
            z -= 0.31*oval((x-3.32)/1.12,(v+2.90)/1.67)
            z += 0.20*oval((x-3.38)/1.4,(v+1.0)/0.74)
            z -= 0.15*oval((x-4.76)/0.83,(v-1.31)/1.61)
            z += 0.14*oval((u+1.7)/1.61,(v+4.31)/1.42)
        } else if id==0 {
            z += 0.34*oval((x-3.53)/1.6,(v+3.26)/2.64)
            z += 0.20*oval(x/2.31,(v+6.76)/0.99)
        } else if id==1 {
            z += 0.31*oval(x/3.72,(v-3.75)/2.86)
            z -= 0.20*oval((x-3.32)/0.94,(v+3.38)/1.51)
        } else {
            z += 0.46*oval((x-3.86)/1.66,(v+2.66)/2.22)
            z += 0.21*oval(x/2.46,(v+6.89)/1.38)
        }
        z += 0.093*oval((x-3.28)/1.1,(v+0.46+0.12*x)/0.29)
        z -= 0.052*oval((x-3.3)/1.38,(v+0.69+0.12*x)/0.168)
        z -= 0.043*oval((x-1.5)/2.9,(v-3.01+0.041*x*x+0.067*sin(u*2))/0.14)
        z -= 0.034*oval((x-1.4)/2.2,(v-3.69+0.029*x*x+0.045*sin(u*2.3))/0.12)
        if v < 4 && v > -4 {z += orbitals(id,x,v,&ao)}
        if x < 4.8 && v > -5 && v < 3 {z += nose(id,x,v,&ao)}
        if v < -2 && v > -7 && x < 3.7 {z += lips(id,x,v,&ao)}
        let fold = x - 1.67 + (v+2.5)*0.68 + 0.093*sq(v+2.5)
        z -= choose(id,0.17,0.13,0.27,0.28) * oval(fold/0.19,(v+3.97)/1.48)
        z += 0.21*oval((fold-0.55)/0.42,(v+3.96)/1.65)
        z = mix(z,-9,smooth(0.985,1.04,r))
    }
    if v > -4 && v < 5 && x>5.3 && id != 3 {
        // Rim of the ear and the carved hollow of the concha.
        let q = (x-6.10-0.094*v)/0.80
        let t = (v+0.87)/1.93
        let d = sqrt(q*q+t*t)
        let ear: Float = -4.88 + 0.39*bell((d-0.78)/0.23) - 0.17*bell((d-0.43)/0.29)
        z = union(z,ear-4.6*smooth(0.87,1.55,d),0.51)
    }
    if id==2 { z = roosevelt(x,v,z,&ao) }
    if id==3 { z = lincoln(u,v,z,&ao,&cut) }
    if v>0 || x>4 {
        z = locks(id,u,v,z,&ao,&cut)
    }
    return z
}

private func roosevelt(_ a:Float,_ b:Float,_ surface: Float,_ ao:inout Float) -> Float {
    var z = surface
    // The pince-nez are suggested by carved ridges and the saddle over the nose.
    if b > -2 && b < 3.5 && a < 5.8 {
        let t = (a-2.73)/2.09, h = (b-0.32-0.10*t)/1.54
        let d = sqrt(t*t+h*h)
        let rim = bell((d-1)/0.068)
        let saddle = oval(a/0.88,(b-0.95+0.34*sq(a))/0.128)
        let arc: Float = 0.37 - 0.066*sq(a) + 0.25*h
        let mask = smooth(1.04,0.76,abs(d-1)*4)
        let strength = smooth(-1.04,0.30,h)*0.57+0.43
        z += 0.32*saddle
        z = mix(z,union(z,arc,0.29),mask*0.75)
        z += 0.30*rim*strength
        ao *= 1-0.34*bell((d-0.91)/0.054)
        z += 0.46*oval((a-5.12)/0.54,(b-0.76)/0.18)
    }
    if b < -2.05 && b > -6.5 && a<4 {
        // Two broad wings, with a splayed, scalloped lower edge.
        let s = a/3.27
        let t = b+3.84-0.16*bell(a/0.50)+0.84*s*s
        let q = max(abs(t/0.99)-0.12, s)
        let edge = smooth(1.21,0.77,q)
        let grain = a + t*(0.19+0.34*s)+0.041*sin(t*4+a)
        let ridges = 0.036*sin(grain*8.1+t) + 0.022*sin(grain*18.2+0.49+t)
        let stache = 1.85 - 1.27*s*s - 0.42*t*t - 0.16*bell(a/0.41) + ridges
        z = mix(z,union(z,stache,0.24),edge)
        ao *= 1-0.39*bell((t+0.96)/0.18)*smooth(1.06,0.85,s)
    }
    return z
}
private func lincoln(_ u:Float,_ v: Float,_ surface: Float,_ ao:inout Float,_ cut:inout Float) -> Float {
    let a = abs(u)
    if v>1 || v < -10.8 {return surface}
    let x = abs(a - 0.07*sin(v*2+u))
    let side = x + 0.49*(-v-4)
    let beard = max(smooth(2.98,4.03,side)*smooth(0.56,-1.88,v),smooth(-5.26,-6.31,v))
    let q = pow(pow(x/5.26,2.65)+pow(abs(v+3.22)/7.11,2.65),1/2.65 as Float)
    let line = u*(1.0+0.045*v) + 0.11*sin(v*1.77+u*1.9)
    let locks = 0.104*sin(line*5.3+v*0.41)+0.074*sin(line*10.2+v*1.24) + 0.082*facet(u*3,v)
    let f = beard*smooth(1.09,0.985,q)
    cut -= f*0.46
    let w = -0.83 - 0.079*sq(a) + 1.29*bell((v+7.46)/2.06) - 4.36*smooth(0.79,1.06,q)
    ao *= 1-0.18*f*bell((v+6.14+0.07*u)/0.47)
    let z = union(surface,w,0.68) + 0.62 + 1.19*locks + 0.15*facet(u*1.74,v*1.31)
    return mix(surface,z,f)
}

private func locks(_ id:Int,_ u: Float,_ v:Float,_ surface:Float,_ ao:inout Float,_ cut:inout Float) -> Float {
    let a = abs(u)
    let part = choose(id,-0.65,1.38,2.57,-2.21)
    let curl = choose(id,0.45,0.93,0.23,0.63)
    let t = u-part
    let h = choose(id,6.08,5.18,5.41,5.12)
    var line = h + 0.36*sin(1.24*u+0.32) - 0.065*a*a
    line += 0.51*bell(t/0.88) + 0.18*sin(u*2.86+0.7*v)
    if id==0 {line = h+0.29*bell(u/2.4)-0.047*a*a+0.12*sin(1.24*u)}
    if id==1 {line = h+0.36*bell(t/1.1)-0.087*a*a + 0.26*sin(u*1.19)}
    if id==3 {line -= 0.64*bell((u-3.6)/1.4)}
    let temples = choose(id,5.16,5.19,5.23,4.93) + 0.14*sin(v*1.47+u)
    let margin = max(v-line,min(a-temples,v-choose(id,-1.24,-1.96,0.93,-0.79)))
    if margin < -0.65 {return surface}
    let width = choose(id,7.48,7.07,6.32,7.02)
    let top = choose(id,10.2,10.48,9.13,10.65)
    let radius = sqrt(sq(u/width)+sq((v-2.74)/(top-2.74)))
    let cap = max(radius, (a+0.05*v)/width)
    let cover = smooth(-0.64,0.59,margin)*smooth(1.18,0.95,cap)
    if cover<=0 {return surface}
    let wave = curl*(0.61*sin(u*1.57+0.75*v)+0.32*sin(v*2.78-u*1.41))
    let sweep = v+0.128*sq(t)-0.59*abs(t)+wave*0.51+0.37*sin(u*1.1+v)
    let block = 0.085*sin(sweep*3.39)+wave*0.36
    let tuft = 0.068*sin(sweep*6.1 + t)+0.033*sin(sweep*11.5+0.72*wave)
    let drop = max(0,v-h)
    var mass = -0.34 - 0.084*a*a + 0.42*bell((v-h-0.9)/1.5) - 0.21*sq(drop)
    mass += 0.43*bell((a-5.9)/0.84) - 3.9*smooth(0.82,1.16,cap)
    if id==3 {mass += 0.85*oval((u-2.8)/2.9,(v-6.9)/2.2)}
    if id==2 {mass -= 0.46}
    let rise = 0.41 - 0.31*bell(t/0.31)
    var hair = union(mass,surface+rise,0.55) + block + tuft
    if id==0 {
        let roll = a-5.94+0.102*v
        hair += 0.41*oval(roll/0.81,(v-1.83)/2.63)
        hair -= 0.31*oval((roll+0.69)/0.29,(v-1.84)/2.46)
        let rollLine = v-6.7+0.069*sq(u)
        hair += 0.11*bell(rollLine/0.66) - 0.24*bell((rollLine-0.57)/0.32)
        hair += 0.13*oval((roll+0.02)/0.91,(v-0.2)/2.1)*sin((v+0.47*roll)*4)
        hair = min(hair,surface+1.09+0.31*smooth(4,6,a)+0.69*smooth(7,10,v))
    } else if id==1 {
        hair += 0.16*sin(u*3.05+0.78*v+sin(v*2.96))*smooth(1,6,a)
        hair += 0.43*oval((u+2.96)/2.85,(v-7.03)/2.18)
        hair -= 0.113*bell((v-6.2+0.04*sq(u-0.62)+0.21*u)/0.31)
        hair += 0.19*bell((v-6.69+0.05*sq(u-0.62)+0.24*u)/0.37)
    } else if id==3 {
        hair += 0.66*oval((u-1.9)/3.49,(v-7.19)/1.8)
        let wave = v-6.1+0.084*sq(u-1.9)+0.27*sin(u*1.05+1.8)
        hair += 0.28*bell(wave/0.74) - 0.22*bell((wave+0.68)/0.41)
        hair += 0.14*facet(1.3*u,v*1.65)
        hair -= 0.33*bell((u+2.57+v*0.14)/0.34)
    }
    if id==1 || id==3 {
        hair = min(hair,surface+1.03+0.52*smooth(4,6,a)+1.13*smooth(6.6,9,v))
    }
    ao *= 1 - 0.19*bell((margin+0.23)/0.18)*cover
    cut -= choose(id,0.12,0.20,0.16,0.29)*cover
    return mix(surface,hair,cover*smooth(-6.5,-3.7,hair+wave))
}

// Stone left behind around the portraits. The broad vertical cuts continue
// into the cravat and unfinished jacket on Washington's chest.
private func pedestal(_ id:Int,_ u:Float,_ v:Float,_ rough:Float,_ cut:inout Float) -> Float {
    let x = abs(u)
    let neck = smooth(0,-7,v)
    let chest = smooth(-8,-18,v)
    let a = x/(1+0.41*chest)
    let mask = smooth(8.91,5.83,a)*smooth(10.9,5,v)*smooth(-29,-15,v)
    if mask<=0 {return -30}
    let height = max(0,-v-10)
    var z = -5.0 + 1.83*neck + 0.21*height - 0.066*sq(a)
    let field = smooth(4.2,7.91,a) + chest*0.64
    z += 0.25*rough*field
    cut = 0.78 - 0.51*field
    if id==0 {
        let seam = abs(u+1.49+0.28*height) - 3.23 + 0.06*height
        let wing = u + 5.27 + 0.43*height
        let coat = 0.93*smooth(-9,-12,v)
        let edge = abs(v+10.94+0.162*u)
        z += coat*(1.2*smooth(0.4,-0.7,seam) - 0.46*bell(seam/0.19) + 0.92*bell((seam-0.8)/0.74))
        z += 1.60*oval((u-0.32)/3.45,edge/1.2) + 0.48*bell(wing/0.42)
        z += 0.39*bell((u+0.34*height)/0.61)*coat
        let plane = v + 10 + u*0.38
        z += 0.85*bell((plane+0.33)/0.51)*smooth(5.1,2,x)
        z -= 0.64*bell((plane+1.2)/0.41)*smooth(4.8,2,x)
        z += 0.71*bell((u-3.2-0.23*height)/0.45)*neck
        z += 0.64*bell((u+4.23-0.10*height)/0.43)*neck
        z -= 1.84*smooth(-12,-21,v)
        z += 0.64*bell((u+2.8+height*0.17)/0.7)*coat
        z -= 0.41*bell((u+1.9+height*0.17)/0.33)*coat
        z += 0.61*rough*smooth(-12,-19,v)
        cut -= 0.42*smooth(-12,-18,v)
        cut += 0.19*neck
    } else {
        z += 0.23*rough - smooth(-8,-17,v)*3.8 - 0.57*neck
        // Leave a granite buttress beneath each jaw. Jefferson's is a long
        // sloping chiseled plane. Roosevelt sits lower in a recess.
        let below = smooth(-5.56,-9.06,v)
        if id==1 {
            z += 1.3*below + 0.76*bell((u+2.65+0.39*height)/1.44)*below
            z += 0.62*neck*smooth(2,5.6,u)
        } else if id==2 {
            z += (1.94+0.57*rough)*below + 1.28*smooth(2.66,5.73,-u)
            z += 0.71*bell((u+2.41)/0.78)*below
        } else {
            z += 0.84*below+1.22*smooth(3.39,6.12,-u)
        }
        cut -= 0.39
    }
    return z - (1-mask)*13
}
func carve(_ x: Float, _ y: Float, _ rock: Vertex) -> Vertex {
    var best = rock
    for h in presidents {
        let id = h.id
        let b = y-h.y
        let a = x-h.x
        if abs(a)>13.5 || b>13.3 || b < -27 {continue}
        let lean = choose(id,0.01,-0.195,-0.053,-0.116)
        let u = (a-b*lean)/choose(id,1.047,0.986,1.064,0.961)
        let v = (b+a*lean)/choose(id,1.07,1.006,0.946,1.072)
        var ao: Float = 1, cut: Float = 1, raw: Float = 0
        let rough = facet(x*0.59,y*0.33) + 0.56*facet(x*1.6,y*1.3)
        let foot = pedestal(id,u,v,rough,&raw)
        let face = relief(id,u,v,&ao,&cut)
        let portrait = smooth(-0.52,0.33,face-foot) * smooth(-8.7,-5.5,face)
        cut = mix(raw,cut,portrait)
        let depth = union(foot,face,0.38)
        let yaw = choose(id,0.232,0.378,0.122,-0.225)
        let lift = choose(id,0.029,0.084,-0.01,0.022)
        let z = h.z + depth - yaw*u - lift*v + 0.020*rough*portrait
        let s = smooth(-8.95,-5.06,depth)
        let topZ = mix(rock.p.z,z,s)
        if s<=0 || topZ < best.p.z-0.36 {continue}
        let f = s*smooth(-0.36,0.48,topZ-best.p.z)
        let shift = max(-3.8,depth+1.05)*smooth(-19,-5,v)*smooth(-8,-4,depth)
        let p = V3(x + shift*yaw,y + shift*lift,z)
        let area = mix(best.data.z,smooth(0.04,0.41,cut)*smooth(0.97,0.59,cut),f)
        let apex = union(best.p.z,topZ,0.36)
        best.p += (p-best.p)*f
        best.p.z = apex
        best.data = V3(mix(best.data.x,clamp(cut),f),mix(best.data.y,ao,f),area)
    }
    return best
}
