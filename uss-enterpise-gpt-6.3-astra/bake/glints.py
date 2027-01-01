"""Periodic ray splats from wind waves and directional fine wear on clear coatings."""
from pathlib import Path
import cupy as cp
from cupyx.scipy.ndimage import gaussian_filter
out=Path("out")
out.mkdir(exist_ok=True)
cp.random.seed(50365)
print(cp.cuda.runtime.getDeviceProperties(0)['name'])
def norm(a):
    return (a-a.mean())/(a.std()+1.e-8)
def rand(*size):
    return cp.random.random(size,dtype='f')
def swirls():
    n=8192
    img=cp.zeros((n,n),'f')
    # Arcuate marks from overlapping wiping strokes, fine trapped grit,
    # and incomplete mineral rings. R/G differentiate low and high glints.
    for total,r,length,w,shine in [(48000,1600,.22,2.,.71),(34000,330,.36,1.,1.),(5200,12.,6.,2.,.58)]:
        radius=(.21+.98*rand(total,1))*r
        phase=rand(total,1)*6.283
        t=cp.linspace(0.,1.,512,dtype='f')[None,:]
        a=phase+t*length*(.19+.84*rand(total,1))
        cx=rand(total,1)*n
        cy=rand(total,1)*n
        x=(cx+radius*cp.cos(a)).astype('i')%n
        y=(cy+radius*cp.sin(a)).astype('i')%n
        mask=cp.zeros_like(img)
        f=shine*rand(total,1)**3*cp.sin(t*3.14159)**.4
        cp.maximum.at(mask,(y,x),f)
        img+=gaussian_filter(mask,w,mode='wrap')
    haze=norm(gaussian_filter(rand(n,n),41,mode='wrap'))
    scuff=norm(gaussian_filter(img,5,mode='wrap'))
    raw=cp.stack((img*3.32,.5+.159*haze,.42+.19*scuff),2)
    a=(255*cp.clip(raw.reshape(2048,4,2048,4,3).mean(axis=(1,3)),0,1)).astype('B')
    print('polish',a.mean(axis=(0,1)),a.std(axis=(0,1)))
    a.get().tofile(out/'polish.rgb')

def caustics():
    # Spectral 12 m patch. Quantize time frequencies to close the animation.
    n=2048
    x=cp.arange(n,dtype='f')[:,None]*(12./n)+.001
    z=x.T
    kx=cp.fft.fftfreq(n).astype('f')[:,None]*(n*6.283/12.)
    kz=cp.fft.rfftfreq(n).astype('f')[None,:]*(n*6.283/12.)
    k=cp.sqrt(.01+kx*kx+kz*kz)
    a=cp.fft.rfft2(rand(n,n))*cp.exp(-.5*(k/61.)**2)/(k*k+4.)
    a[0,0]=0
    a=a*(.106/cp.fft.irfft2(a*1j*kx).std())
    print('slope',float(cp.fft.irfft2(a*1j*kx).std()))
    omega=cp.rint(cp.sqrt(9.81*k)*3.2/6.283)*cp.sign(.46*kx+kz)
    for it in range(48):
        density=cp.zeros((256,256),'f')
        for sample in range(5):
            phase=a*cp.exp(-1j*omega*((it+.13*sample)*6.283185307/48))
            h=cp.fft.irfft2(phase)
            nx=cp.fft.irfft2(-1j*kx*phase)
            nz=cp.fft.irfft2(-1j*kz*phase)
            # Camera-independent irradiance reflected towards the steel.
            # Account for roughness below the sampling scale and solar disk.
            nx+=.014*(rand(n,n)-.5)
            nz+=.014*(rand(n,n)-.5)
            s=2*(.611*nx+.756+.234*nz)/(1+nx*nx+nz*nz)
            travel=x/cp.maximum(.036,.611-nx*s)
            height=h+travel*(s-.756)
            along=z+travel*(s*nz-.234)
            good=(height>0)&(height<8)&(s>.8)&(travel<18.)
            ii=(height*32).astype('i').clip(0,255)
            jj=(along*(256/12)).astype('i')%256
            density+=cp.bincount((ii*256+jj).ravel(),weights=(good*cp.minimum(1.,s*.73)).ravel(),minlength=65536).reshape(256,256).astype('f')
        blur=gaussian_filter(density,.71,mode='wrap')
        f=cp.log1p(blur)
        f=cp.clip(.43+norm(f-f.mean(axis=1,keepdims=True))*.193,0,1)
        if it==0:
            print('reflected',float(density.sum()),float(f.std()))
            assert float(f.std())>.082
        with open(out/'caustic.r8','ab' if it else 'wb') as file:
            file.write((255*f).astype('B').get().tobytes())
if __name__=='__main__':
    import sys
    if '--water-only' not in sys.argv:
        swirls()
        cp.get_default_memory_pool().free_all_blocks()
    caustics()
