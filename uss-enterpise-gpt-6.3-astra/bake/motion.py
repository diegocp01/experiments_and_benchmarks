"""CUDA-only periodic fields. z is phase, y and x are local surface coordinates."""
from pathlib import Path
import cupy as cp
from cupyx.scipy.ndimage import map_coordinates, gaussian_filter
cp.random.seed(65083)
out = Path("out")
out.mkdir(exist_ok=True)
print(cp.cuda.runtime.getDeviceProperties(0)['name'])

def normal(a):
    return (a-a.mean())/(a.std()+1e-8)

def noise(*dims):
    return cp.random.standard_normal(dims,dtype=cp.float32)

def write(name, field, n):
    f = field.shape[1]//n
    a = field.reshape(48,3,n,f,n,f).mean(axis=(1,3,5))
    b = cp.clip(127.5 + normal(a)*43.,0,255).astype('uint8')
    print(name,b.shape,float(b.mean()),float(b.std()))
    assert 20 < float(b.std()) < 60
    b.get().tofile(out/(name+'.r8'))

def spectral():
    # Frozen flow plus temporal decorrelation. All frequencies are integer
    # cycles per volume. A slower second velocity shears large eddies.
    n=768
    d=144
    w=cp.fft.fftfreq(d).astype('f')[:,None,None]*d
    y=cp.fft.fftfreq(n).astype('f')[None,:,None]*n
    x=cp.fft.rfftfreq(n).astype('f')[None,None,:]*n
    def sample(power):
        return normal(cp.fft.irfftn(cp.fft.rfftn(noise(d,n,n))*cp.sqrt(power)))
    k2=x*x*2.5+y*y
    kt=cp.sqrt(k2+10.)
    heat=sample((k2+42.)**(-11./6.)*cp.exp(-((w+1.8*x)/(.37*kt))**2-(kt/57.)**2)/kt)
    z,j,i=cp.indices(heat.shape,dtype='f')
    for off,drift in [(j,.81),(i,.46)]:
        swirl=sample(cp.exp(-k2/115.-((w+x*drift)/3.8)**2))
        off+=swirl*13.
    # Periodic backtrace, then projected gradient of the refractive field.
    a=map_coordinates(heat,cp.stack([z,j,i]),order=1,mode='grid-wrap')
    for dim,key in [(2,'jetX'),(1,'jetY')]:
        write(key,cp.roll(a,2,dim)-cp.roll(a,-2,dim),192)
    del a,z,i,j,heat,swirl,off
    # Damped membrane response under a traveling pressure field. The
    # anisotropic stiffness keeps folds longer along the stitch direction.
    omega2=.36*x*x+2.9*y*y+.002*(x*x+y*y)**2
    wind=cp.exp(-((w+1.64*x+.6*y)/(3.+.4*kt))**2-(kt/37.)**2)
    transfer=(x*x+y*y)/((omega2-w*w)**2+14.*w*w+100.)
    write('flutter',sample(transfer*wind),128)

def streaks():
    # Many paths draining down wet paint. Each row gathers mass from
    # its two neighbours. A correlated permeability field steers the flow.
    n=1536
    a=cp.zeros((n,n),dtype='f')
    drift=cp.tanh(normal(gaussian_filter(noise(n,n),(17.,4.),mode='wrap'))*.92)*.38
    speed=.56+.29*cp.tanh(normal(gaussian_filter(noise(n,n),(23.,1.6),mode='wrap')))
    emit=cp.maximum(0.,normal(gaussian_filter(noise(n,n),(2.,2.),mode='wrap'))-2.19)
    frames=[]
    for step in range(1440):
        # gravity flux and lateral flux with explicit mass accounting
        m=a*speed
        b=m*(.49+drift)
        c=m*(.49-drift)
        a=.996*(a-m+cp.roll(.51*m+.5*(cp.roll(b,1,1)+cp.roll(c,-1,1)),-1,0))
        a+=emit*.004
        if step%9==0:
            a+=cp.maximum(0.,normal(gaussian_filter(noise(n,n),(4.,2.),mode='wrap'))-2.65)*.21
        if step>=720 and step%4==0:
            frames.append(cp.log1p(a*10))
    seq=cp.stack(frames)
    w=cp.linspace(0.,1.,36,dtype='f')[:,None,None]
    w=w*w*(3.-2.*w)
    seq[:36]=seq[144:]*(1-w)+seq[:36]*w
    write("runoff",seq[:144],256)

spectral()
cp.get_default_memory_pool().free_all_blocks()
streaks()
