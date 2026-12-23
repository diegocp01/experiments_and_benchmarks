// A seek never needs to rerun the whole race. Save just the active fragments,
// emitter state and new mark geometry every three seconds. Forward playback
// advances the same fixed-step particle code used by the race.
export function createEffectTrack(fx,tape){
 const stride=tape.fps*3,checkpoints=[]
 let last=0,live=null
 function reset(){last=0;live=null;checkpoints.length=0}
 function capture(){
   const index=tape.frames-1
   if(!index||index%stride||!fx.checkpoint)return
   checkpoints[index/stride]=fx.checkpoint(checkpoints.at(-1))
 }
 function park(){
   live=fx.checkpoint?.(checkpoints.at(-1))
   // The ceremony can continue advancing live effects after tape capture
   // stops. Never substitute those particles for the last recorded frame.
   last=live&&Math.abs(live.time-tape.end)>1e-6?Infinity:tape.frames-1
 }
 function seek(time){
   const index=tape.index(time)
   if(last===index)return
   const k=Math.floor(index/stride),snapshot=checkpoints[k]
   if(snapshot&&(last>index||last<k*stride)){
     fx.restore(snapshot);last=k*stride
   }else if(last>index){
     last=0;fx.reset()
   }
   if(last<index)tape.each(tape.start+last/tape.fps,time,fx.sample)
   last=index
 }
 function unpark(){
   if(live)fx.restore(live)
   else seek(tape.end)
   live=null
 }
 return {reset,seek,park,capture,unpark}
}
