// Watch delivery across several consecutive vsync intervals. A single long
// shader compilation should never penalize an entire stint. Resolution moves
// one step at a time, then waits before trying a higher scale again.
const scales=[1,.92,.84,.75,.67,.58]
export function governor(state,resize,lens){
 let level=0,hold=1.25,good=0,missed=0,frames=0,duration=0,backoff=0
 function set(i){
   level=i
   state.quality=scales[i]
   lens.samples=i<4?4:0
   lens.jitter=i<4?.415:.72
   hold=1.9;good=missed=duration=frames=0
   lens.reset?.();resize()
 }
 function select(preset='auto'){
   state.preset=preset
   set(({auto:0,cinema:0,balanced:2,performance:4})[preset]??0)
 }
 function frame(dt,time){
   if(state.preset!=='auto'||state.paused||state.freeze||dt>.115||dt<=0)return
   if(hold>0){hold-=dt;return}
   frames++;duration+=dt
   if(dt>.0235)missed+=Math.min(3,Math.round(dt*60)-1)
   if(duration<.92)return
   const rate=frames/duration
   const slow=missed>4||rate<53
   const critical=rate<36
   if(!slow&&rate>=58.45&&missed<=1)good+=duration
   else good=0
   duration=frames=missed=0
   if(slow&&level<scales.length-1){
     if(!critical&&time>17.54&&time<23.39)return
     backoff=Math.min(34,backoff+4.5)
     set(Math.min(scales.length-1,level+(critical&&level<3?2:1)))
   }else if(level>0&&good>3.5+backoff&&(time<17.3||time>23.8)){
     set(level-1)
   }
 }
 state.preset='auto'
 return {frame,select,get level(){return level}}
}
