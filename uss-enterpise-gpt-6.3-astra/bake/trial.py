"""GPU free-surface response and microrelief data. Units are metres."""
import json, pathlib, sys
import numpy as np
import cupy as cp
from cupyx.scipy.ndimage import gaussian_filter as blur, map_coordinates
out = pathlib.Path("out")
out.mkdir(exist_ok=True)
print(cp.cuda.runtime.getDeviceProperties(0)["name"])

def sea_trials():
    # Linear deep-water response to a moving smooth pressure footprint.
    # In ship space fluid travels towards +z. The positive imaginary part
    # imposes downstream radiation. Remove the static pressure depression.
    # Pad the basin well beyond the stored half-domain to attenuate wrap.
    dz=.25
    nz,nx=8192,4096
    stations=np.array(json.load(open('stations.json')))
    zs=np.arange(nz)*dz-nz*dz/2
    beam=np.interp(zs,*stations.T,left=0,right=0)
    x=cp.arange(nx,dtype=cp.float32)[None,:]*dz-nx*dz/2
    w=cp.asarray(beam,dtype=cp.float32)[:,None]
    patch=cp.tanh((w-cp.abs(x))*.53)-cp.tanh((-w-cp.abs(x))*.53)
    # Avoid a sharp fictitious pressure cliff at the edge of the transom.
    patch*=cp.asarray(np.clip((161-zs)/17,0,1),dtype=cp.float32)[:,None]
    kx=cp.fft.rfftfreq(nx,dz)[None,:].astype(cp.float32)*2*cp.pi
    kz=cp.fft.fftfreq(nz,dz)[:,None].astype(cp.float32)*2*cp.pi
    k=cp.hypot(kx,kz)
    f=cp.fft.rfft2(patch)*cp.exp(-k*2.2-1.6*k*k)*.94
    f[0,0]=0
    data=[]
    for knots in range(0,31,2):
        omega=kz*(knots*1852/3600)
        inertia=omega*omega-0.108j*omega
        response=cp.fft.irfft2(-f*inertia/(9.81*k-inertia+1e-9))
        # y rows span -178 to +254, x >= 0. Store sample centres at .25.
        z0=nz//2-712
        h=response[z0+1:z0+1728:2,nx//2+1:nx//2+320:2]
        assert cp.isfinite(h).all()
        if not knots: assert float(cp.max(cp.abs(h)))==0
        print(knots, 'm', float(h.min()),float(h.max()),float(h.std()))
        data.append(cp.asnumpy(h))
    np.save(out/'head.npy',np.stack(data))
    cp.get_default_memory_pool().free_all_blocks()

def materials():
    cp.random.seed(6501)
    n=4096
    def norm(x): return (x-x.mean())/(x.std()+1e-8)
    def rng(): return cp.random.standard_normal((n,n),dtype=cp.float32)
    kx=cp.fft.rfftfreq(n)[None,:].astype(cp.float32)
    ky=cp.fft.fftfreq(n)[:,None].astype(cp.float32)
    def band(x,y):
        return norm(cp.fft.irfft2(cp.fft.rfft2(rng())*cp.exp(-19.739*((x*kx)**2+(y*ky)**2))))
    def gauss(x,s): return blur(x,s,mode='wrap')
    def sat(x): return cp.clip(x,0,1)
    def save(name,channels):
        field=cp.stack([sat(x) for x in channels],axis=-1)
        half=field.reshape(n//2,2,n//2,2,3).mean(axis=(1,3))
        print(name,half.mean(axis=(0,1)),half.std(axis=(0,1)))
        cp.asnumpy(cp.rint(255*half).astype('uint8')).tofile(out/(name+'.rgb'))
    # 80 mm patch. Overlapping follicles, rim, ridges, and sub-surface
    # pigment are separate. Blue stores the fine shaved hair mask.
    pore=cp.where(rng()>2.83,cp.clip(.7+.31*rng(),.1,1),0)
    bowl=gauss(pore,1.95)*33
    rim=gauss(pore,3.05)*26
    grain=band(1.5,1.3)
    fissures=cp.exp(-16*(band(9,8)+grain*.13)**2)
    face=.54-.79*bowl+.41*rim+.065*grain+.053*band(6,5)-.17*fissures
    pigment=.51+.094*band(61,67)+.079*band(19,20)+.052*grain+.029*band(242,243)-.19*bowl
    hair=cp.where(rng()>3.26,cp.clip(.82+.22*rng(),0,1),0)
    bristles=gauss(sum(cp.roll(hair,(i,i//3),(0,1)) for i in range(7)),1.89)*6
    if '--paint' not in sys.argv: save('dermis',[face,pigment,bristles])
    # Rolled, sprayed steel. Salt droplets spread along drying paths.
    # Advect soluble deposits down the sheet with a variable absorption rate.
    grain=band(1.6,1.6)
    oxide=band(22,31)*.24+band(6,7)*.25+band(90,101)*.35+.16*grain
    deposits=gauss(sat((oxide-.96)*6),2)
    y,x=cp.indices((n,n),dtype=cp.float32)
    drift=band(17,57)*.56+band(4,12)*.18
    flow=deposits
    coords=cp.stack([y-5,x+drift])
    for i in range(56):
        flow=cp.maximum(deposits,.973*map_coordinates(flow,coords,order=1,mode='grid-wrap'))
    scab=sat((flow*.74+oxide*.46+.14*grain-.79)*2.8)
    brush=band(1.55,23)
    granular=.5+.094*grain+.084*brush+.105*oxide-.29*scab
    save('topcoat',[granular,.45+.116*oxide+.068*brush+.45*flow,scab])
if '--paint' not in sys.argv: sea_trials()
materials()
