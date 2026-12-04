import numpy as np,json,sys
from pathlib import Path
p=Path(sys.argv[1] if len(sys.argv)>1 else 'review-work/numerics/inputs')
nx,ny=512,256
b=np.fromfile(p/'bed-512.bin',np.float32).reshape(ny,nx,4)[:,:,0]
h=np.maximum(np.float32(3.35)-b,0);eta=h+b
ex=(np.pad(eta,((0,0),(1,1)),mode='edge')[:,2:]-np.pad(eta,((0,0),(1,1)),mode='edge')[:,:-2])/(2*24/nx)
ey=(np.pad(eta,((1,1),(0,0)),mode='edge')[2:]-np.pad(eta,((1,1),(0,0)),mode='edge')[:-2])/(2*12.13/ny)
def ss(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
steep=np.hypot(ex,ey);crest=ss(.13,.42,steep)*ss(0,.4,.35)
wet=ss(.015,.05,h);x=(np.arange(nx)+.5)*24/nx;maker=ss(1.5,3.6,x)
src=.72*crest*wet*maker
r={'method':'CPU evaluation of initial stationary FOAM source at solver cell centers (not original 717x358 foam pixel locations)','wet_cells':int((h>.015).sum()),'nonzero_source_cells':int((src>1e-8).sum()),'source_gt_0_1_cells':int((src>.1).sum()),'max_stationary_source_per_s':float(src.max()),'sum_source_area_per_s':float(src.sum()*24/nx*12.13/ny)}
print(json.dumps(r,indent=2))
