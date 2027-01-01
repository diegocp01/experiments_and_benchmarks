"""Pack 48 periodic CUDA slices into single-channel 8 x 6 atlases."""
import numpy as np
from PIL import Image
from pathlib import Path
for key,n in [('jetX',192),('jetY',192),('runoff',256),('flutter',128),('caustic',256)]:
    source='raysGPU' if key=='caustic' else 'motionGPU'
    a=np.fromfile('.qa/'+source+'/out/'+key+'.r8',dtype=np.uint8).reshape(6,8,n,n)
    b=a.transpose(0,2,1,3).reshape(n*6,n*8)
    path=Path("assets/materials/"+key+".jpg")
    Image.fromarray(b).save(path,quality=92,optimize=True)
    print(key,path.stat().st_size,'RMSE',round(float(np.mean((np.asarray(Image.open(path)).astype(float)-b)**2)**.5),2))

veil=np.fromfile('.qa/glintsGPU/out/polish.rgb',dtype=np.uint8).reshape(2048,2048,3)
print("Clear coat",veil.mean(axis=(0,1)), veil.std(axis=(0,1)))
Image.fromarray(veil).save("assets/materials/polish.jpg",quality=91,optimize=True,subsampling=0)
