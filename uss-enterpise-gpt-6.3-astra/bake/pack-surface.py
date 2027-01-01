from pathlib import Path
from PIL import Image

# Encode single-channel GPU data for the browser's native JPEG decoder.
for key in ['weathering','rollers','bubbles']:
    data=Path('.qa/flowGPU/out',key+'.r8').read_bytes()
    assert len(data)==2048**2 and min(data)<32 and max(data)>223
    Image.frombytes('L',(2048,2048),data).save('assets/light/'+key+'.jpg',quality=87,optimize=True)
