import gzip
from pathlib import Path
import numpy as np
from PIL import Image
source=Path('.qa/trialGPU/out')
assets=Path('assets/light')
field=np.load(source/'head.npy')
assert field.shape==(16,864,160) and np.isfinite(field).all()
assert np.count_nonzero(field[0])==0 and np.abs(field).max()<2
# Keep precision around zero. Layout 4 by 4 to fit smaller WebGL texture caps.
encoded=np.rint(128+np.sign(field)*np.sqrt(np.abs(field)*.5)*127).astype('uint8')
decoded=(encoded.astype(float)-128)/127
assert np.max(abs(2*decoded*abs(decoded)-field))<.016
data=encoded.reshape(4,4,864,160).transpose(0,2,1,3).copy()
(assets/'pressure.bin').write_bytes(gzip.compress(data.tobytes(),mtime=0))
for name in ['dermis','topcoat']:
    path=source/(name+'.rgb')
    if not path.exists(): continue
    tex=np.fromfile(path,dtype=np.uint8).reshape(2048,2048,3)
    assert tex.std()>12
    Image.fromarray(tex).save(assets/(name+'.jpg'),quality=91,subsampling=0,optimize=True)
    print(name,tex.mean(axis=(0,1)))

