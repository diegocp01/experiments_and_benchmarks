"""Review a locally rendered movie. Requires Python, NumPy, Pillow and FFmpeg."""
from pathlib import Path
import sys, os, subprocess, wave, json, tempfile
import numpy as np
from PIL import Image, ImageDraw

root = Path('review/work')
filename = Path(sys.argv[1]) if len(sys.argv)>1 else Path('review/Vesper-Keep-Nightfall.mp4')
ffmpeg = os.getenv('FFMPEG_BIN','ffmpeg')
manifest = Path(sys.argv[2]) if len(sys.argv)>2 else root/'capture.json'
record = json.loads(manifest.read_text()) if manifest.exists() else {}
if record.get('out') and Path(record['out']).resolve()!=filename.resolve():
    raise ValueError('capture.json is from another recording')
fps = int(os.getenv('FPS',record.get('fps',24)))
outbase = root / filename.stem
outbase.mkdir(exist_ok=True,parents=True)
def decode(params):
    return [ffmpeg,'-hide_banner','-loglevel','error','-i',str(filename)]+params+['pipe:1']

def conform():
    """Inspect the muxed movie independently of the render log."""
    if not record.get('marks'):
        return {}
    from fractions import Fraction
    from re import search
    w,h=record['fw'],record['fh']
    # Raw video packet checks are cheap enough to run on the entire film.
    raw=subprocess.check_output(decode(['-map','0:v:0','-c','copy','-f','framecrc']),text=True)
    assert f'#dimensions 0: {w}x{h}' in raw and '#codec_id 0: h264' in raw
    assert '#sar 0: 1/1' in raw
    tick=Fraction(search(r'#tb 0: (\d+/\d+)',raw)[1])
    pts=set();keys=set()
    for line in raw.splitlines():
        if line.startswith('#') or not line: continue
        fields=line.split(',')
        index=int(fields[2])*tick*fps
        assert index.denominator==1 and int(fields[3])*tick*fps==1
        assert index not in pts
        pts.add(int(index))
        flags=search(r'F=0x([\da-fA-F]+)',line)
        if not flags or int(flags[1],16)&1:
            keys.add(int(index))
    assert pts==set(range(record['frames'])), 'Missing or repeated presentation time'
    meta=subprocess.check_output(decode(['-map_chapters','0','-f','ffmetadata']),text=True)
    parts=meta.split('[CHAPTER]\n')[1:]
    assert len(parts)==len(record['marks'])
    for item,expected in zip(parts,record['marks']):
        values=dict(line.split('=',1) for line in item.splitlines() if '=' in line)
        assert values['title']==expected['title']
        for name in ['start','end']:
            actual=int(values[name.upper()])*Fraction(values['TIMEBASE'])
            assert abs(actual-expected[name]/fps)<.0006, (name,actual,expected)
        assert expected['start'] in keys, ('Chapter without a seek point',expected)
    # Fast-start MP4. Colour description 1/1/1 is Rec. 709 throughout,
    # with the full-range flag clear. A nominal encoder flag alone may
    # not get carried across RGB conversion to both video and container.
    with filename.open('rb') as stream:
        head=stream.read(2**20)
    assert 0<head.find(b'moov')<head.find(b'mdat')
    assert b'colrnclx\0\1\0\1\0\1\0' in head, 'Missing MP4 video range or colour tags'
    probe=subprocess.run([ffmpeg,'-hide_banner','-nostdin','-i',str(filename),
        '-map','0:v:0','-frames:v','1','-f','null','-'],capture_output=True,text=True,check=True)
    desc=probe.stderr.split('Stream mapping:')[0]
    video=next(row.strip() for row in desc.splitlines() if 'Video: ' in row)
    sound=next(row.strip() for row in desc.splitlines() if 'Audio: ' in row)
    assert 'yuv420p(tv, bt709,' in video and 'h264 (High)' in video,video
    assert 'aac (LC)' in sound and '48000 Hz, stereo' in sound,sound
    print(video)
    print(sound)
    print('MP4 frames',len(pts),'native chapters',len(parts),'keyframes',len(keys))
    return dict(video=video,audio=sound,chapters=len(parts),keyframes=sorted(keys),
                bytes=filename.stat().st_size)

def db(value):
    return 20*np.log10(np.maximum(1.e-8,value))

def cue_levels(track, sr, cues):
    """Compare equal windows on either side of each event in the decoded mix."""
    def band(t, duration, lo, hi):
        start=round(t*sr)
        n=round(duration*sr)
        data=track[np.arange(start,start+n)%len(track)]
        hann=np.hanning(n)
        freq=np.fft.rfftfreq(n,1/sr)
        power=np.abs(np.fft.rfft(data*hann[:,None],axis=0))**2
        return 10*np.log10(power[(freq>=lo)&(freq<=hi)].sum()/(n*(hann**2).sum()))

    result={}
    for name, times, duration, lo, hi in (
        ('stone',[s['land'] for s in cues['shots'] if not s['water']],.095,1600,11500),
        ('moat',[s['land'] for s in cues['shots'] if s['water']],.095,1600,11500),
        ('thunder',[s['time']+.794 for s in cues['storms']],.24,26,90)):
        delta=[band(t,duration,lo,hi)-band(t-duration,duration,lo,hi) for t in times]
        result[name]=dict(hz=[lo,hi],window_s=duration,events_s=times,change_db=np.round(delta,3).tolist())
        print(name, sum(d>0 for d in delta),'of',len(times),'events with higher band energy, median',
              round(float(np.median(delta)),2),'dB change')
    return result

def audio_check():
    a=np.frombuffer(subprocess.check_output(decode(['-vn','-f','f32le','-ac','2','-ar','48000'])),dtype='<f4').reshape(-1,2)
    with wave.open(str(Path(record.get('cache',root))/'mix.wav'),'rb') as f:
        source=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').reshape(-1,2).astype(float)/32768
    print('Audio',len(a)/48000,'seconds decoded, peak',round(float(db(abs(a).max())),2),'dBFS')
    assert len(a)>=len(source)-1
    a=a[:len(source)]
    assert len(a)==80*48000
    sr=48000
    spans=[];lags=[];corrs=[]
    for i in range(40):
        for side in (0,1):
            x=a[96000*i:96000*(i+1),side];y=source[96000*i:96000*(i+1),side]
            corr=np.fft.irfft(np.fft.rfft(x)*np.conj(np.fft.rfft(y)))
            peak=int(corr.argmax())
            lags.append(peak if peak<48000 else peak-96000)
            score=float(corr[peak]/np.sqrt(np.sum(x*x)*np.sum(y*y)))
            corrs.append(score)
            spans.append([i*2,side,lags[-1],round(score,6),round(float(db(np.mean(x*x)**.5)),2)])
    rms=db((a.reshape((-1,4800,2))**2).mean(axis=(1,2))**.5)
    print('100 ms RMS range',rms.min(),rms.max(), 'dBFS, weakest AAC correlation',min(corrs),'lag',min(lags),max(lags),'samples')
    print('Waveform seam',source[0]-source[-1], 'versus RMS intersample step',np.mean(np.diff(source,axis=0)**2,axis=0)**.5)
    print('Mean RMS by section', [(start,round(float(db(np.mean(a[start*sr:end*sr]**2)**.5)),2)) for start,end in [(0,10),(10,20),(20,30),(30,40),(40,50),(50,60),(60,68),(68,74),(74,80)]])
    mono=a.mean(axis=1)
    spec=np.abs(np.fft.rfft(mono.reshape(-1,4800)*np.hanning(4800),axis=-1))**2
    freq=np.fft.rfftfreq(4800,1/sr)
    freqs=[20,50,100,200,400,800,1600,3200,6400,12000,20000]
    power=np.array([spec[:,(freq>=lo)&(freq<hi)].sum(axis=1) for lo,hi in zip(freqs,freqs[1:])])
    bands=(10*np.log10(power.sum(axis=1)/spec.sum())).round(2)
    print('Relative spectral energy (dB over full track)',dict(zip(freqs,bands.tolist())))
    assert np.isfinite(a).all() and abs(a).max()<1 and rms.min()>-60 and min(corrs)>.9 and max(abs(x) for x in lags)<12
    changes=cue_levels(a,sr,record['cues']) if 'cues' in record else {}
    return dict(samples=len(a),peak_dbfs=float(db(np.abs(a).max())),floor_100ms=float(rms.min()),worst_lag_samples=max(abs(x) for x in lags),min_correlation=min(corrs),spans=spans,changes=changes)

def view_check(previews):
    w,h=352,198
    pipe=subprocess.Popen(decode(['-an','-vf',f'scale={w}:{h}:flags=area','-f','rawvideo','-pix_fmt','rgb24','-fps_mode','passthrough']),stdout=subprocess.PIPE)
    i=0;prev=None;lum=[];diff=[];hi=[];samples=[];focus=[]
    while True:
        frame=pipe.stdout.read(w*h*3)
        if not frame:break
        # Retain the small image we actually measured. Inspecting selected
        # outliers then costs a seek, not a second decode of the 4K movie.
        previews.write(frame)
        pic=np.frombuffer(frame,np.uint8).reshape(h,w,3)
        gray=pic.astype(np.float32)
        lum.append(float(gray.mean(axis=(0,1))@np.array([.2126,.7152,.0722])))
        hi.append(float(np.mean(np.min(pic,axis=2)>242)))
        centre=gray[h//3:2*h//3,w//3:2*w//3]
        focus.append(float(np.mean(np.abs(np.diff(centre,axis=1)))+np.mean(np.abs(np.diff(centre,axis=0)))))
        if prev is None:first=gray
        else:diff.append(float(abs(gray-prev).mean()))
        if i%(fps//2)==fps//4:
            samples.append((i/fps,Image.fromarray(pic)))
        prev=gray;i+=1
    assert pipe.wait()==0
    assert i==fps*80, ('Missing frames',i)
    if 'cues' in record:
        assert len(record['log'])==i
        for j,(k,triangles,flash,size,second,cam,*meta) in enumerate(record['log']):
            assert j==k and triangles>1000 and size>1000 and abs(k/fps-second)<1e-6
            assert len(cam)==6 and np.isfinite(cam).all()
            if meta:
                lens,digest,duration=meta[:3]
                if record.get('budgeted'):
                    assert len(meta)==4 and 1<=meta[3]<=256
                assert len(lens)==3 and np.isfinite(lens).all() and min(lens)>0, ('Lens', k, lens)
                assert 0<=duration<=1 and len(digest)==64
                if record.get('shutter') is None:
                    assert .25/fps<=duration<=.5/fps
        if 'source' in record:
            assert len(set(row[7] for row in record['log']))==i, 'Repeated plate content'
            assert all(0<=k<i for k,_ in record['cutList'])
        print('Cues checked',len(record['cues']['shots']),'arcs,',len(record['cues']['bells']),'bells and',len(record['cues']['storms']),'storms')
        for cue in record['cues']['storms']:
            # The first sampled exposure can fall between peaks on slow
            # preview exports. Compare it with the actual lightning curve.
            k=int(np.ceil(cue['time']*fps))
            age=k/fps-cue['time']
            expected=.617*cue['power']*(1.17*np.exp(-age*18)+.6*np.exp(-abs(age-.155)*38)+.72*np.exp(-abs(age-.334)*13))
            assert abs(record['log'][k][2]-expected)<1.e-5
            assert max(v[2] for v in record['log'][k:k+round(.42*fps)])>.24
    group=20
    for start in range(0,len(samples),group):
        sheet=Image.new('RGB',(w*4,(h+19)*5))
        draw=ImageDraw.Draw(sheet)
        for j,(sec,image) in enumerate(samples[start:start+group]):
            x=(j%4)*w;y=(j//4)*(h+19)
            sheet.paste(image,(x,y))
            draw.text((x+6,y+h+2),'%05.2f'%sec,(240,217,173))
        sheet.save(outbase/f'look{start//group}.jpg',quality=93)
    seam=float(np.abs(first-prev).mean())
    print('Video',i,'frames, min/max luminance',min(lum),max(lum),'max fraction near white',max(hi))
    print('Min/median frame difference',min(diff),np.median(diff), 'wrap-around difference',seam)
    print('Lowest light frames',[(round(int(j)/fps,3),round(lum[j],1)) for j in np.argsort(lum)[:6]])
    print('Largest frame changes',[(round((int(j)+1)/fps,3),round(diff[j],2)) for j in np.argsort(diff)[-28:]])
    # Review the most abrupt changes outside planned edits and the weakest
    # centre detail. Keep samples from more than one point in each take.
    avoid={k for k,_ in record.get('cutList',[])}
    candidates=[]
    for order,count in ((np.argsort(diff)[::-1]+1,12),(np.argsort(focus),8)):
        target=len(candidates)+count
        for j in order:
            if j not in avoid and all(abs(j-k)>fps*.36 for k in candidates):
                candidates.append(int(j))
                if len(candidates)==target:break
    print('Minimum central contrast',round(min(focus),2),'at',round(focus.index(min(focus))/fps,3),'s')
    indices=sorted(candidates)
    if indices:
        sheet=Image.new('RGB',(w*4,(h+19)*5))
        draw=ImageDraw.Draw(sheet)
        for k,j in enumerate(indices):
            x=(k%4)*w;y=(k//4)*(h+19)
            previews.seek(int(j)*w*h*3)
            sheet.paste(Image.frombytes('RGB',(w,h),previews.read(w*h*3)),(x,y))
            draw.text((x+6,y+h+2),'%06.3fs    change %4.1f    detail %4.1f'%(j/fps,diff[j-1],focus[j]),(240,217,173))
        sheet.save(outbase/'outliers.jpg',quality=93)
    assert min(diff)>.01 and min(lum)>4
    return dict(frames=i,fps=fps,min_light=min(lum),max_light=max(lum),peak_white=max(hi),median_difference=np.median(diff).item(),min_difference=min(diff),loop_difference=seam,difference=diff,luma=lum,detail=focus,outliers=indices)
with tempfile.TemporaryFile(dir=outbase) as previews:
    report={'file':conform(),'audio':audio_check(),'video':view_check(previews)}
(outbase/'report.json').write_text(json.dumps(report))
