// Encode the completed plates without holding the GPU or the WebGL scene.
// Each camera cut gets a keyframe and a matching native MP4 chapter.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {join} from 'node:path';
import {rename,writeFile} from 'node:fs/promises';
import {chapters,metadata} from './chapters.mjs';

export async function encode({out,cache,cutList,frames,fps,fw,fh}){
 const ffmpeg=process.env.FFMPEG_BIN||'ffmpeg',mix=join(cache,'mix.wav');
 const marks=chapters(cutList,frames,fps);
 const metadataPath=join(cache,'chapters.ffmeta');
 await writeFile(metadataPath,metadata(marks,fps));
 const tmp=out.slice(0,-4)+'.render-'+process.pid+'.mp4';
 const metal=process.env.VIDEO_TOOLBOX==='1';
 const quality=metal?{encoder:'h264_videotoolbox',quality:process.env.VIDEO_QUALITY||'88',audio:'320k'}:
  {encoder:'libx264',preset:process.env.PRESET||'slow',crf:process.env.CRF||'13',tune:'film',audio:'320k'};
 const settings=metal?['-coder','cabac','-level:v','5.1','-q:v',quality.quality]:
  ['-preset',quality.preset,'-tune',quality.tune,'-x264-params','colorprim=bt709:transfer=bt709:colormatrix=bt709',
   '-crf',quality.crf,'-aq-mode','3','-refs','4'];
 const params=['-v','warning','-hide_banner','-y','-nostdin','-stats','-stats_period','8',
  '-threads','3','-filter_threads','3','-framerate',String(fps),'-start_number','0','-i',join(cache,'%05d.png'),
  '-i',mix,'-f','ffmetadata','-i',metadataPath,
  '-map','0:v:0','-map','1:a:0','-map_chapters','2','-vf',
  'scale='+fw+':'+fh+':flags=lanczos+accurate_rnd+full_chroma_int:in_range=full:out_range=tv:out_color_matrix=bt709,format='+(metal?'nv12':'yuv420p')+',setsar=1,'+
  'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
  '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',
  '-c:v',quality.encoder,'-profile:v','high',...settings,'-g',String(fps*5),
  '-force_key_frames',cutList.map(([i])=>(i/fps).toFixed(7)).join(','),
  '-c:a','aac','-b:a',quality.audio,'-movflags','+faststart','-metadata','title=Vesper Keep | Nightfall',tmp];
 console.log('Encoding',frames,'frames',fw,fh,fps);
 const encoder=spawn(ffmpeg,params,{stdio:'inherit'});
 const [code]=await once(encoder,'close');
 if(code!==0)throw Error('Encoder exited with code '+code);
 await rename(tmp,out);
 return {marks,quality};
}
