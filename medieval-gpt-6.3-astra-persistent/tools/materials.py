"""Compile the CC0 surface scans into channels for the WebGL texture array.
Rebuild only. The browser and the film capture use the shipped files directly.
Usage: python tools/materials.py [--fetch]
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json
import subprocess
import sys
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'review/work/raw'
OUT = ROOT / 'assets'
# Slot, source, source resolution, repeat in metres, preserve chroma,
# intensity of relief, parallax depth in metres, rotation of the scan.
SURFACES = [
 ('masonry','castle_wall_varriation',2,5.46,0.54,1.27,.093,0),
 ('slates','roof_slates_02',1,4.58,0.54,1.12,.051,0),
 ('timber','rough_wood',2,1.15,0.84,1.01,.016,0),
 ('outcrop','rock_face_03',1,3.22,0.46,1.31,.086,0),
 ('soil','brown_mud_03',2,2.13,0.66,1.33,.049,0),
 ('earth','forest_ground_04',1,2.18,0.74,1.21,.025,0),
 ('flags','monastery_stone_floor',2,2.59,0.72,1.21,.044,0),
 ('boarding','dark_wooden_planks',2,2.44,0.68,1.46,.032,1),
 ('dress','medieval_blocks_03',2,2.25,0.65,1.08,.019,0),
 ('lichen','mossy_rock',1,2.22,0.82,1.12,.015,0),
 ('rubble','castle_wall_slates',1,3.16,0.61,1.09,.089,0),
 ('linen','rough_linen',1,.45,0.04,1.22,.001,0),
 ('setts','cobblestone_floor_05',1,2.51,0.76,1.15,.058,0),
 ('vellum','brown_leather',1,.413,.32,1.18,.001,0),
 ('oxide','metal_plate_02',1,.742,.48,.79,.002,0)
]

def acquire(params):
    slot,name,k,*_ = params
    for channel in ('diff','arm','nor_gl','disp'):
        file=f'{name}_{channel}_{k}k.jpg'
        dst=RAW/file
        if dst.exists(): continue
        url=f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/{k}k/{name}/{file}'
        if name=='brown_leather' and channel=='diff':
            url=url.replace('_diff_','_albedo_')
        temp=dst.with_suffix('.partial')
        subprocess.run(['curl','-A','VesperKeep/3.0 (scene texturing)','-fLsS','--retry','3','--remove-on-error',url,'-o',str(temp)],check=True)
        temp.replace(dst)

def pack(params):
    slot,name,k,period,saturation,relief,depth,rotation=params
    def channel(tag):
        im=Image.open(RAW/f'{name}_{tag}_{k}k.jpg').convert('RGB')
        if rotation: im=im.transpose(Image.Transpose.ROTATE_90)
        im=im.resize((1024,1024),Image.Resampling.LANCZOS)
        return np.array(im.transpose(Image.Transpose.FLIP_TOP_BOTTOM),np.float32)/255.
    diffuse=channel('diff')
    normal=channel('nor_gl')
    arm=channel('arm')
    height=channel('disp')[:,:,0]
    roughness=arm[:,:,1]
    if rotation:
        normal=normal[:,:,[1,0,2]]
        normal[:,:,0]=1.-normal[:,:,0]
    luminance=(diffuse[:,:,0]*.26+diffuse[:,:,1]*.63+diffuse[:,:,2]*.11)
    # Keep spectral differences from the scan. The environment's vertex
    # colours supply the historical pigment and the average reflectance.
    dyed=luminance[:,:,None]*(1.-saturation)+diffuse*saturation
    dyed*=.532/float(luminance.mean())
    if slot=='boarding':dyed=.53+1.36*(dyed-.53)
    low,high=np.percentile(height,(.25,99.75))
    if high-low<.03:
        grey=luminance/(luminance.mean()+.00001)
        height=np.minimum(grey*.71,arm[:,:,0])
    else:
        height=.095+.83*(height-low)/(high-low)
    def save(suffix,a,quality):
        rgb=np.rint(np.clip(a*255,0,255)).astype('uint8')
        Image.fromarray(rgb).save(OUT/(slot+'-'+suffix+'.jpg'),quality=quality,subsampling=0,optimize=False)
    save('c',dyed,93)
    save('n',np.dstack([normal[:,:,:2],height]),91)
    save('r',np.stack([roughness,arm[:,:,0],normal[:,:,2]],axis=2),85)
    print(slot,name,flush=True)
    return dict(id=slot,source=name,repeat=period,strength=relief,depth=depth,
                url='https://polyhaven.com/a/'+name)

if __name__=='__main__':
    OUT.mkdir(exist_ok=True)
    RAW.mkdir(exist_ok=True,parents=True)
    with ThreadPoolExecutor(3) as pool:
        if '--fetch' in sys.argv:list(pool.map(acquire,SURFACES))
        scans=list(pool.map(pack,SURFACES))
    (OUT/'surfaces.json').write_text(json.dumps(scans,indent=2)+'\n')
