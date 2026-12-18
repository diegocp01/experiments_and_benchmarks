"""Compress the cloth motion in particle-major order. No runtime solver."""
import gzip, subprocess
from pathlib import Path
import numpy as np

base=Path(__file__).resolve().parents[1]
work=base/'review/work/cloth'
work.mkdir(exist_ok=True,parents=True)
subprocess.run(['c++','-std=c++17','-O3','-pthread',base/'tools/cloth.cpp','-o',work/'cloth'],check=True)
subprocess.run([work/'cloth'],cwd=work,check=True)
a=np.fromfile(work/'cloth.bin',dtype='<f4').reshape(3,720,17,27,3)
assert np.isfinite(a).all() and np.abs(a).max()<1.7
for i in a:
 t=i[:,:,26]
 print('fly edge x/y/z, min mean max',t.min((0,1)),t.mean((0,1)),t.max((0,1)))
 print('x extension',np.percentile(t[:,:,0],[1,50,99]))
print('max movement',np.max(np.linalg.norm(a-np.roll(a,1,axis=1),axis=-1)))
# First difference in time, then planar bytes. 1/16384 of a flag width.
q=np.rint(a*16384).astype('<i2')
diff=np.diff(q,axis=1,prepend=np.zeros_like(q[:,:1]))
blob=diff.view('u1').reshape(3,720,-1,3,2).transpose(4,3,0,2,1).tobytes()
out=base/'assets/silk.bin.gz'
out.write_bytes(gzip.compress(blob,compresslevel=7,mtime=0))
print('Compressed bytes',out.stat().st_size)

