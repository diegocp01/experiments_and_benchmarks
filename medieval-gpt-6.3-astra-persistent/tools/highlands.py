"""Reform two cirques from a public USGS elevation grid around the fictional valley.
Run with --fetch on first use. Uses numpy, Pillow and scipy.
"""
from pathlib import Path
import argparse, gzip, hashlib, math, subprocess
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image

base = Path(__file__).resolve().parents[1]
raw = base/'review/work/raw/USGS_1_n49w114.tif'
origin = 'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1/TIFF/current/n49w114/USGS_1_n49w114.tif'
N, span = 1536, 3456.
sun = np.array([-.833, .398, -.446])
pixel = span/N

def smooth(a,b,x):
    q = np.clip((x-a)/(b-a),0.,1.)
    return q*q*(3.-2.*q)

def ranges(h, rotation, x, z):
    a = math.radians(rotation)
    d = np.hypot(x,z)
    def sample(x0,y0,angle,scale):
        c,s = math.cos(angle), math.sin(angle)
        E = (x*c-z*s)*scale
        north = -(z*c+x*s)*scale
        coords = [y0*h.shape[0]/1030-north/30.9,x0*h.shape[1]/686+E/20.46]
        return map_coordinates(h,coords,order=1,mode='reflect')
    # Valley floor roughly 1000 m, two deep saddles, distant back range.
    primary = (sample(107,363,a,12.7)-1014.)*.107+13.
    secondary = (sample(276,469,1.546+a,12.13)-1379.)*.164+16.
    # Merge folded ridges where the lower cirque opens into flat country.
    secondary *= .722+.431*smooth(480,1120,d)
    field = np.maximum(primary,secondary)
    # Broken scree and gully relief below the survey resolution.
    rng = np.random.default_rng(26417)
    grit = rng.normal(size=field.shape).astype('f4')
    rock = np.zeros_like(field)
    for freq,amp in [(1.,.29),(2.,.62),(5.,1.12),(10.,1.62)]:
        f = gaussian_filter(grit,freq)
        rock += (1.-np.abs(f)/(f.std()+.0001))*amp
    field += rock*smooth(46.,139.,field)
    # Lower the base to meet the generated foothills without an abrupt cliff.
    field = 17.+smooth(301,553,d)*(field-17.)
    return (np.clip(field,2.,333.)*(1.-smooth(1556.,1693.,d))).astype(np.float32)

def horizon(field, x, z, distances):
    # Maximum apparent elevation in a chosen direction, in slope units.
    norm = math.hypot(x,z)
    sky = np.zeros_like(field)
    for d in distances:
        u,v = int(round(x*d/norm)),int(round(z*d/norm))
        y = np.roll(field,(-v,-u),axis=(0,1))
        sky = np.maximum(sky,(y-field-.36)/(pixel*math.hypot(u,v)))
    return sky

def prepare(angle):
    tiff = np.asarray(Image.open(raw))
    if tiff.shape != (3612,3612): raise ValueError('Unexpected elevation tile')
    axis = (np.arange(N,dtype=np.float32)-N/2+.5)*pixel
    field = ranges(tiff,angle,axis[None,:],axis[:,None])
    occlusion = np.zeros_like(field)
    for angle in np.arange(10)*math.pi/5:
        tangent = horizon(field,math.cos(angle),math.sin(angle),[2,5,10,23,44,74,145,239])
        occlusion += tangent/np.sqrt(1+tangent*tangent)
    shadow = horizon(field,sun[0],sun[2],np.unique(np.round(np.geomspace(1,530,70))))
    elevation = sun[1]/np.hypot(sun[0],sun[2])
    light = gaussian_filter(1.-smooth(elevation-.042,elevation+.042,shadow),.65)
    # Four planar channels, 16-bit height followed by light and sky access.
    geo = (field*192).astype(np.uint16)
    layers = [(geo>>8).astype('u1'),(geo&255).astype('u1'),(light*255).astype('u1'),
              np.round((1.-occlusion*.1)*255.).astype('u1')]
    payload = gzip.compress(b''.join(layer.tobytes() for layer in layers),compresslevel=6,mtime=0)
    dst = base/'assets/alpine.bin.gz'
    dst.write_bytes(payload)
    print('Source', hashlib.sha256(raw.read_bytes()).hexdigest())
    print('Output',len(payload),hashlib.sha256(payload).hexdigest())

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--angle',type=float,default=36.)
    parser.add_argument('--fetch',action='store_true')
    opts = parser.parse_args()
    if opts.fetch and not raw.exists():
        raw.parent.mkdir(parents=True,exist_ok=True)
        subprocess.run(['curl','-fsSL',origin,'-o',raw],check=True)
    prepare(opts.angle)

