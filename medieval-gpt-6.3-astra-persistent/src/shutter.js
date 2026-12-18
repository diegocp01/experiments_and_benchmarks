import {exposure} from './optics.js';

// Match the framing of the viewport, without stretching a live screenshot.
// A phone uses a smaller negative to limit the number of simultaneous
// full-resolution colour, depth, reflection and bloom buffers.
export function plateSize(w,h,mobile,limit=4096){
 const longest=Math.min(mobile?1920:3840,limit);
 const area=mobile?1920*1080:3840*2160;
 const aspect=Math.min(w,h)/Math.max(w,h);
 let side=Math.min(longest,Math.floor(Math.sqrt(area/aspect)));
 const short=()=>Math.max(1,Math.round(side*aspect));
 while(side*short()>area)side--;
 return w>=h?[side,short()]:[short(),side];
}
const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const get=id=>document.getElementById(id);

export function shutter({canvas,pipe,orbit,draw,sound,clock,restore}){
 const dialog=get('photograph'),open=get('shutter'),image=get('print');
 const resume=get('resume'),link=get('save'),status=get('develop');
 let active=null;
 const gl=pipe.renderer.getContext();
 const limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
 function copy(){
  // Read the default framebuffer in the very same task as the last
  // presentation. Live playback never needs preserveDrawingBuffer.
  image.width=canvas.width;image.height=canvas.height;
  const ctx=image.getContext('2d',{alpha:false});
  ctx.drawImage(canvas,0,0);
 }
 function release(){
  if(!active)return;
  const photo=active;
  active=null;
  if(dialog.open)dialog.close();
  if(photo.url)URL.revokeObjectURL(photo.url);
  link.hidden=true;link.removeAttribute('href');
  image.width=image.height=1;
  pipe.film=false;
  if(!gl.isContextLost()){
   restore();
   sound.hold(false);
  }
 }
 function publish(photo){
  image.toBlob(blob=>{
   if(active!==photo)return;
   if(!blob){status.textContent='Save failed';return}
   photo.url=URL.createObjectURL(blob);
   const prefix=orbit.selected||'free';
   link.download='Vesper-Keep-'+prefix+'-'+Math.round(photo.time*1000)+'.png';
   link.href=photo.url;
   link.title='Save '+image.width+' × '+image.height+' PNG';
   link.hidden=false;status.hidden=true;
  },'image/png');
 }
 async function take(){
  if(active||document.hidden||gl.isContextLost())return;
  // Snapshot the framing now. Rotating a phone while the modal
  // opens must not stretch a portrait negative into landscape.
  const [width,height]=plateSize(innerWidth,innerHeight,pipe.mobile,limit);
  const photo=active={time:clock()};
  sound.hold(true);
  link.hidden=true;status.hidden=false;status.textContent='Exposing…';
  const {time}=photo;
  try{
   draw(time,0,true);
   copy();
   dialog.showModal();
   await next();
   if(active!==photo)return;
   const count=pipe.hdr?(pipe.mobile?17:41):1;
   const sequence=exposure(time,count,1/320,orbit.selected==='flight'?'flight':orbit.director);
   pipe.film=!pipe.mobile;
   pipe.resize(width,height,1,pipe.mobile?1:2,true);
   // Pace work in short batches. The dialog stays responsive and
   // cancellation never needs to finish an outstanding exposure.
   for(const entry of sequence){
    if(active!==photo||gl.isContextLost())return;
    draw(entry.time,0,true,entry);
    if(entry.final){
     // WebGL signals e.g. an incomplete high-resolution framebuffer
     // through the error queue. Keep the initial image in that case.
     if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR||
        gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==height)
      throw Error('Could not expose a full-size photograph');
     copy();
     status.textContent='Preparing PNG…';
     publish(photo);
     break;
    }
    if((entry.index+1)%(pipe.mobile?2:3))continue;
    status.textContent='Exposing '+Math.round(100*(entry.index+1)/count)+'%';
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(!fence)throw Error('Could not start still exposure');
    try{
     const start=performance.now();
     gl.flush();
     do {
      await next();
      if(active!==photo||gl.isContextLost())return;
      const state=gl.clientWaitSync(fence,0,0);
      if(state===gl.WAIT_FAILED||performance.now()-start>16000)throw Error('Still exposure interrupted');
      if(state!==gl.TIMEOUT_EXPIRED)break;
     }while(true);
    }finally{gl.deleteSync(fence)}
   }
  }catch(error){
   if(active!==photo)return;
   if(gl.isContextLost()||!dialog.open){release();return}
   // The initial full view is still useful if a device cannot allocate
   // the high-resolution buffers.
   console.warn('Using the live frame for this photo',error);
   publish(photo);
  }
 }
 open.addEventListener('click',take);
 resume.addEventListener('click',release);
 dialog.addEventListener('cancel',e=>{e.preventDefault();release()});
 canvas.addEventListener('webglcontextlost',release);
 window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
  if(e.code==='KeyI'){
   e.stopImmediatePropagation();e.preventDefault();
   if(!e.repeat){if(active)release();else take()}
  }else if(active){
   // Allow native tab, link, button and Escape behaviour in the modal.
   e.stopImmediatePropagation();
  }
 },true);
 return {get active(){return !!active}};
}
