"""Convert the upper half of a Radiance environment to log luminance (8 EV)."""
from pathlib import Path
import argparse, hashlib, subprocess
import numpy as np
from PIL import Image

def radiance(file):
 with open(file,'rb') as f:
  while f.readline().strip():pass
  y,h,x,w=f.readline().split()
  assert x==b'+X' and y==b'-Y'
  h,w=int(h)//2,int(w)
  out=np.zeros((h,4,w),np.uint8)
  for row in out:
   assert f.read(2)==bytes((2,2)) and int.from_bytes(f.read(2),'big')==w
   for plane in row:
    i=0
    while i<w:
     code=f.read(1)[0]
     if code>128:
      rep=code-128
      plane[i:i+rep]=f.read(1)[0]
     else:
      rep=code
      plane[i:i+rep]=np.frombuffer(f.read(rep),np.uint8)
     i+=rep
 return (out[:,:3,:].astype('f')+.5)*np.exp2(out[:,3:4,:].astype('f')-136)

def field(path):
 rgb=radiance(path)
 Y=rgb[:,0]*.2126+rgb[:,1]*.7152+rgb[:,2]*.0722
 ev=np.log2(np.maximum(Y,1.e-7)/np.median(Y))
 h,w=Y.shape
 y,x=np.unravel_index(Y.argmax(),Y.shape)
 print(path.name,'brightest uv',x/w,y/h,'EV',np.percentile(ev,[1,10,90,99,100]).round(2))
 return ev
ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT/'review/work/raw'
OUT = ROOT/'assets'
SKIES = [('kloppenheim_07_puresky','highcloud','98a94dc8c290a89de0147642750beb9dae4c791ee33c1689bebbf58126e97f22'),
         ('farm_field_puresky','raincloud','7090661f06ed7f6b8a66b75879712164b42d819e2ce2088f69c5a643e4e503cc')]
MOON = 'https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_2k.jpg'
DIGEST = '55cd38f6944d9fd581b775c2453d8218225f1185601e28c0bac1024617fda569'

def source(path,url,sha,fetch):
 if not path.exists():
  if not fetch:
   raise SystemExit(f'{path.name} missing. Run tools/skylight.py --fetch to retrieve the sources.')
  tmp=path.with_suffix(path.suffix+'.part')
  subprocess.run(['curl','-fsSL','--retry','3','-o',str(tmp),url],check=True)
  if hashlib.sha256(tmp.read_bytes()).hexdigest()!=sha:
   raise ValueError('Updated source? Check '+url)
  tmp.replace(path)
 if hashlib.sha256(path.read_bytes()).hexdigest()!=sha:
  raise ValueError('Source checksum mismatch for '+str(path))
 return path

def cache(path,name='highcloud'):
 ev=field(path)
 im=Image.fromarray(np.clip((ev+4)*31.875,0,255).astype(np.uint8))
 im.save(OUT/(name+'.jpg'),quality=96,subsampling=0)

if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--fetch',action='store_true')
 parser.add_argument('--preview',action='store_true')
 parser.add_argument('path',type=Path,nargs='?',help='Custom HDR source to replace highcloud only')
 args=parser.parse_args()
 RAW.mkdir(exist_ok=True,parents=True)
 OUT.mkdir(exist_ok=True)
 if args.path:
  cache(args.path)
 else:
  for name,layer,digest in SKIES:
   url=f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/{name}_4k.hdr'
   path=source(RAW/f'{name}-4k.hdr',url,digest,args.fetch)
   if not args.preview:
    cache(path,layer)
    continue
   ev=field(path)
   Image.fromarray(np.clip(ev*48+116,0,255).astype(np.uint8)).save(path.with_suffix('.png'))
  if not args.preview:
   moon=source(RAW/'lroc_color_2k.jpg',MOON,DIGEST,args.fetch)
   (OUT/'moon.jpg').write_bytes(moon.read_bytes())
