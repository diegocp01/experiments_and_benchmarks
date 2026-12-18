"""Check the original plates and compare a decoded picture from each shot."""
from pathlib import Path
import hashlib
import io
import json
import math
import os
import struct
import subprocess
import sys
import numpy as np
from PIL import Image


def luma(arr):
    return arr[...,0]*np.float32(.2126)+arr[...,1]*np.float32(.7152)+arr[...,2]*np.float32(.0722)


def compare(master,decoded):
    # Work in strips so the 4K comparison can run with a small memory footprint.
    w,h=master.size
    err=0.
    hist=np.zeros(256,dtype=np.int64)
    shift=np.zeros(3,dtype=float)
    for y in range(0,h,96):
        end=min(y+96,h)
        rgb=np.asarray(master.crop((0,y,w,end)).convert("RGB"),dtype=np.uint8)
        frame=decoded[y:end]
        dif=luma(frame)-luma(rgb)
        hist+=np.bincount(np.rint(np.abs(dif)).astype('u1').ravel(),minlength=256)
        err+=float(np.sum(dif*dif,dtype=np.float64))
        shift+=np.sum(frame,axis=(0,1),dtype=np.float64)-np.sum(rgb,axis=(0,1),dtype=np.float64)
    bias=shift/(w*h)
    psnr=10.*math.log10(255.**2*w*h/max(.00001,err))
    return dict(luma_psnr_db=round(psnr,3),luma_p99=int(np.searchsorted(np.cumsum(hist),.99*w*h)),
                bias_rgb=np.round(bias,3).tolist())


def verify_plates(info):
    """Detect a stale or damaged frame anywhere in a resumed sequence."""
    cache=Path(info['cache'])
    total=0
    if len(info['log'])!=info['frames']:
        raise ValueError('Incomplete render log')
    for i,row in enumerate(info['log']):
        path=cache/('%05d.png'%i)
        digest=hashlib.sha256()
        with path.open('rb') as source:
            header=source.read(24)
            if (header[:8]!=b'\x89PNG\r\n\x1a\n' or
                struct.unpack('>II',header[16:24])!=(info['width'],info['height'])):
                raise ValueError('Wrong format or dimensions in '+str(path))
            digest.update(header)
            while data:=source.read(1024*1024):
                digest.update(data)
            size=source.tell()
        if i!=row[0] or size!=row[3] or digest.hexdigest()!=row[7]:
            raise ValueError('Plate does not match the capture log at '+str(path))
        total+=size
    print(info['frames'],'native plates verified by SHA-256,',total,'bytes',flush=True)


def main():
    capture=Path(sys.argv[1] if len(sys.argv)>1 else 'review/work/capture.json')
    info=json.loads(capture.read_text())
    movie=Path(info['out'])
    w,h=info['fw'],info['fh']
    if (w,h)!=(info['width'],info['height']):
        raise ValueError("Native resolution comparison requires an unscaled encode")
    verify_plates(info)
    ffmpeg=os.getenv('FFMPEG_BIN','ffmpeg')
    choices=[(c["start"]+(c["end"]-c["start"])//2,c['title']) for c in info['marks']]
    select='+'.join('eq(n\\,%d)'%i for i,_ in choices)
    command=[ffmpeg,'-nostdin','-v','error','-i',str(movie),'-an','-vf',
        'select='+select+',scale=in_range=tv:out_range=full:in_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+bilinear',
        '-f','rawvideo','-pix_fmt','rgb24','-fps_mode','passthrough','pipe:1']
    measurements=[]
    with subprocess.Popen(command,stdout=subprocess.PIPE) as process:
        try:
            for i,shot in choices:
                blob=process.stdout.read(w*h*3)
                if len(blob)!=w*h*3:raise ValueError('Missing decoded picture '+str(i))
                frame=np.frombuffer(blob,'u1').reshape(h,w,3)
                plate=Path(info['cache'])/('%05d.png'%i)
                src=plate.read_bytes()
                assert hashlib.sha256(src).hexdigest()==info['log'][i][7]
                with Image.open(io.BytesIO(src)) as master:
                    assert master.size==(w,h)
                    result=compare(master,frame)
                measurements.append(dict(frame=i,shot=shot,**result))
                print('%4d  %-24s %5.2f dB    p99 %2d    RGB shift %s'%(i,shot,
                    result['luma_psnr_db'],result['luma_p99'],result['bias_rgb']))
            assert process.stdout.read(1)==b'' and process.wait()==0
        finally:
            if process.poll() is None:
                process.kill()
    folder=Path('review/work')/movie.stem
    folder.mkdir(parents=True,exist_ok=True)
    (folder/'fidelity.json').write_text(json.dumps(measurements,ensure_ascii=False,indent=2))
    psnr=[row['luma_psnr_db'] for row in measurements]
    bias=max(abs(value) for row in measurements for value in row['bias_rgb'])
    print(len(choices),'shots, worst / median luma PSNR dB',min(psnr),round(float(np.median(psnr)),2),'max mean channel shift',bias)
    assert min(psnr)>34. and bias<2.,'Review the level or compression differences in fidelity.json'


if __name__=='__main__':
    main()
