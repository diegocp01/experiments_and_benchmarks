export function controls(canvas,dir,actions){
 const down=new Set(),touch=new Map()
 let shift=0,previous=[],pinch=0
 const held=k=>down.has(k)?1:0
 function action(k){
  if(k==='ShiftLeft'||k==='ShiftRight')shift=1
  if(k==='ControlLeft'||k==='ControlRight')shift=-1
  actions(k)
 }
 const keys='KeyW KeyA KeyS KeyD ArrowUp ArrowDown ArrowLeft ArrowRight KeyT KeyB KeyC KeyP KeyR KeyM KeyH KeyV KeyL KeyF Space ControlLeft ControlRight ShiftLeft ShiftRight KeyE KeyQ Period Comma Backquote Escape Enter KeyZ'.split(' ')
 window.addEventListener('keydown',e=>{
   if(e.metaKey||e.altKey||!keys.includes(e.code))return
   if(e.target.matches('input,select')&&e.code!=='Escape')return
   e.preventDefault();down.add(e.code);if(!e.repeat)action(e.code)
 })
 window.addEventListener('keyup',e=>down.delete(e.code))
 window.addEventListener('blur',()=>{down.clear();touch.clear()})
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 canvas.addEventListener('pointerdown',e=>{
   canvas.setPointerCapture(e.pointerId)
   touch.set(e.pointerId,[e.clientX,e.clientY]);pinch=0
 })
 canvas.addEventListener('pointermove',e=>{
   const p=touch.get(e.pointerId);if(!p)return
   touch.set(e.pointerId,[e.clientX,e.clientY])
   if(touch.size>=2){
    const [a,b]=touch.values(),delta=Math.hypot(a[0]-b[0],a[1]-b[1])
    if(pinch>0&&delta>0)dir.dolly(Math.log(pinch/delta)*663)
    pinch=delta
   }else dir.look(e.clientX-p[0],e.clientY-p[1])
 })
 for(const k of ['pointercancel','pointerup','lostpointercapture'])canvas.addEventListener(k,e=>touch.delete(e.pointerId))
 canvas.addEventListener('wheel',e=>{e.preventDefault();dir.dolly(e.deltaY)},{passive:false})
 canvas.addEventListener('dblclick',()=>{dir.lookX=dir.lookY=dir.lean=0;dir.zoom=1;dir.manual=true;dir.glance=null})
 document.addEventListener('pointerdown',e=>{
   const b=e.target.closest('[data-key]');if(!b)return
   const k=b.dataset.key;e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('held')
   down.add(k);action(k)
   b.onlostpointercapture=()=>{down.delete(k);b.classList.remove('held')}
 })
 return {down,read(){
   const pad=navigator.getGamepads?.()?.find(p=>p?.connected)
   const value=i=>pad?.buttons[i]?.value||0
   if(pad){
    for(let [i,key] of [[0,'Space'],[1,'KeyB'],[2,'KeyC'],[3,'KeyT'],[4,'ControlLeft'],[5,'ShiftLeft'],[9,'KeyP'],[8,'KeyR']]){
     const now=value(i)>.5
     if(now&&!previous[i])action(key)
     previous[i]=now
    }
   }
   const a=pad?.axes[0]||0,axis=Math.abs(a)<.08?0:Math.sign(a)*(Math.abs(a)-.08)/.92
   const input={steer:(Math.max(held('KeyD'),held('ArrowRight'))-Math.max(held('KeyA'),held('ArrowLeft')))||axis,
   throttle:Math.max(held('KeyW'),held('ArrowUp'),value(7)),brake:Math.max(held('KeyS'),held('ArrowDown'),value(6)),
   boost:!!held('Space')||value(0)>.4,shift,vertical:held('KeyE')-held('KeyQ'),fast:!!held('ShiftLeft'),rear:!!held('KeyB')||value(1)>.36}
   return input
 },consume(){shift=0},clear(){down.clear();shift=0}}
}
