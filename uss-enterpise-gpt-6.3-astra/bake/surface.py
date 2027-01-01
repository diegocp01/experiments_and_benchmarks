"""Tileable surface fields. CUDA via Warp. Inputs and units are dimensionless."""
import sys, pathlib
import numpy as np
import warp as wp

@wp.func
def ease(a:float):
    return a*a*(3.0-2.0*a)

@wp.func
def frac(a:float):
    return a-wp.floor(a)

@wp.func
def rnd(i:int,j:int,period:int):
    x=(i+period*64)%period
    y=(j+period*64)%period
    k=wp.uint32(x)*wp.uint32(1597334677) ^ wp.uint32(y)*wp.uint32(3812015801)
    k=(k^(k>>wp.uint32(16)))*wp.uint32(2246822519)
    k=(k^(k>>wp.uint32(13)))*wp.uint32(3266489917)
    return float(k^(k>>wp.uint32(16)))*2.3283064e-10

@wp.func
def noise(p:wp.vec2,period:int):
    x=p[0]*float(period)
    y=p[1]*float(period)
    i=int(wp.floor(x))
    j=int(wp.floor(y))
    return wp.lerp(wp.lerp(rnd(i,j,period),rnd(i+1,j,period),ease(frac(x))),
                   wp.lerp(rnd(i,j+1,period),rnd(i+1,j+1,period),ease(frac(x))),ease(frac(y)))

@wp.func
def fb(p:wp.vec2,n:int):
    a=float(0.0)
    k=float(0.485)
    f=int(n)
    for j in range(6):
        a+=k*(noise(p,f)-0.5)
        k*=0.66
        f*=2
    return a

@wp.func
def curl(p:wp.vec2,f:int):
    x=p[0]*float(f)
    y=p[1]*float(f)
    i=int(wp.floor(x))
    j=int(wp.floor(y))
    a=rnd(i,j,f)
    b=rnd(i+1,j,f)
    c=rnd(i,j+1,f)
    d=rnd(i+1,j+1,f)
    s=frac(x)
    t=frac(y)
    return wp.vec2(6.0*t*(1.0-t)*wp.lerp(c-a,d-b,ease(s)),
                  -6.0*s*(1.0-s)*wp.lerp(b-a,d-c,ease(t)))

@wp.func
def field(p:wp.vec2,t:float):
    # Perpendicular gradient of a periodic evolving stream function.
    m=wp.vec2(0.061,-0.033)*t
    return (0.19*curl(p+m,5)+0.099*curl(p-m,11)+0.046*curl(p+m,21)
           +0.023*curl(p-m,47)+0.011*curl(p+m,86)+0.0038*curl(p-m,192))

@wp.func
def cells(p:wp.vec2,n:int):
    u=p[0]*float(n)
    v=p[1]*float(n)
    x=int(wp.floor(u))
    y=int(wp.floor(v))
    nearest=float(9.0)
    other=float(9.0)
    for oy in range(-1,2):
        for ox in range(-1,2):
            i=x+ox
            j=y+oy
            px=float(i)+0.12+0.76*rnd(i,j,n)-u
            py=float(j)+0.12+0.76*rnd(j+21,3-i,n)-v
            d=px*px+py*py
            other=wp.min(other,wp.max(d,nearest))
            nearest=wp.min(nearest,d)
    return wp.vec2(wp.sqrt(nearest),wp.sqrt(other)-wp.sqrt(nearest))

@wp.kernel
def turbulent(width:int,steps:int,result:wp.array(dtype=wp.vec3)):
    i=wp.tid()
    p=wp.vec2(float(i%width)+0.5,float(i//width)+0.5)/float(width)
    # Backtrace two concentrations for different ages. Integrate with
    # midpoint sampling so streaming bubbles wrap around the vortex edges.
    q=p
    young=p
    dt=0.73/float(steps)
    for j in range(steps):
        t=float(j)*dt
        u=field(q,t)
        q-=field(q-u*(0.5*dt),t+0.5*dt)*dt
        if j==steps//3:
            young=q
    a=cells(q,12)
    b=cells(young,41)
    lace=wp.exp(-10.5*a[1])+0.55*wp.exp(-16.0*b[1])
    patches=fb(q,6)*1.6+fb(young,23)*0.74
    density=0.22+0.56*lace+patches+0.26*fb(p,99)
    k=p+0.0016*wp.vec2(fb(p,95),fb(p,101))
    c=cells(k,116)
    d=cells(k,285)
    rim=wp.exp(-19.0*c[1])+0.57*wp.exp(-11.0*d[1])
    dip=wp.exp(-11.0*c[0]*c[0])
    foam=0.42+rim*0.5-0.27*dip+0.38*fb(young,38)+0.62*fb(p,97)
    # Additional scalar field for streaks, clumps of grime, thin scratches
    # and eroded edges in stretched airframe and garment coordinates.
    warp=wp.vec2(fb(p,5),fb(p,9))*0.017
    base=fb(p+warp,6)
    fleck=fb(p,167)
    coat=fb(p+warp,42)
    chips=wp.clamp((fleck+0.53*coat+0.43*base-0.278)*7.9,0.0,1.0)
    speckle=0.49+0.5*base+0.48*coat+0.55*fleck+chips*0.64
    result[i]=wp.vec3(density,foam,speckle)

if __name__=='__main__':
    wp.init()
    test='--test' in sys.argv
    n=64 if test else 4096
    device='cpu' if test else 'cuda:0'
    fieldout=wp.zeros(n*n,dtype=wp.vec3,device=device)
    wp.launch(turbulent,dim=n*n,inputs=[n,5 if test else 54,fieldout],device=device)
    fields=fieldout.numpy().reshape(n,n,3)
    assert np.isfinite(fields).all()
    folder=pathlib.Path('out')
    folder.mkdir(exist_ok=True)
    for i,name in enumerate(['rollers','bubbles','weathering']):
        tile=fields[:,:,i].reshape(n//2,2,n//2,2).mean(axis=(1,3))
        print(name,np.percentile(tile,[1,10,25,50,75,90,99]))
        result=np.rint(np.clip(tile,0,1)*255).astype('uint8')
        result.tofile(folder/(name+'.r8'))
