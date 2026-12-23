// Build a small edit decision list entirely from the recorded classification,
// contacts and timing loops. The clips always point back into the original tape.
import {HANDOFF,PLAYER} from '../sim.js'
import {wrap,balconyS,L} from '../track.js'
const {min,max,abs}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const EPS=1e-7

// Bracket the car's actual pass below the apartment, then interpolate between
// samples. Time alone is not a good predictor after a slow lap or an off.
export function balconyPasses(tape){
 const passes=[]
 if(!tape.frames)return passes
 const lo=tape.station(0),hi=tape.station(tape.frames-1)
 for(let s=balconyS+Math.ceil((lo-balconyS)/L)*L;s<=hi;s+=L){
   let a=0,b=tape.frames-1
   while(b>a+1){
     const m=(a+b)>>1
     if(tape.station(m)<s)a=m
     else b=m
   }
   const from=tape.station(a),to=tape.station(b)
   const u=from===to?0:clamp((s-from)/(to-from),0,1)
   const time=tape.start+(a+u)/tape.fps
   passes.push({time,s,mode:9,start:max(tape.start,time-1.69),end:min(tape.end,time+2.2),
     type:'balcony',title:'From the terrace',lap:Math.round((s-balconyS)/L)})
 }
 return passes
}

export function highlights(tape){
 const list=[],events=tape.events.filter(e=>e.id===PLAYER)
 const finish=events.find(e=>e.type==='finish')
 const front=finish?HANDOFF+finish.finish:Infinity
 const opening=max(tape.start,HANDOFF)
 const otherFinishes=tape.events.filter(e=>e.id!==PLAYER&&e.type==='finish')
 const move=events.filter(e=>e.type==='overtake'||e.type==='lost')
 const contacts=events.filter(e=>e.type==='contact')
 const near=events.filter(e=>e.type==='close')
 const add=(e,type,title,mode,score,before,after,rate,lead,tail,extra={})=>{
   const time=clamp(e.time,tape.start,tape.end)
   const start=max(type==='recap'?tape.start:opening,time-before),end=min(tape.end,time+after)
   if(start>end||end<=start+EPS)return
   list.push({type,time,title,mode,score,start,end,slowStart:max(start,time-lead),
    slowEnd:min(end,time+tail),rate,other:e.other,pos:e.pos,station:e.s,...extra})
 }
 if(finish){
   const closest=otherFinishes.sort((a,b)=>abs(a.finish-finish.finish)-abs(b.finish-finish.finish))[0]
   const margin=closest?abs(closest.finish-finish.finish):null
   const photo=margin!=null&&margin<.2
   const title=photo?'Photo finish':finish.pos===1?'Victory in Monaco':'Finish · P'+finish.pos
   // Begin the last approach on the same balcony as the opening shot and
   // cut to a long lens at the finish. Only use a crossing present on tape.
   const terrace=balconyPasses(tape).find(p=>front-p.time>1.8&&front-p.time<3.08)
   add({...finish,time:front},'finish',title,6,1000,3.35,2.58,photo?.14:.32,.44,.42,
     {other:closest?.id,margin,terraceUntil:terrace?terrace.time+.94:null})
 }
 for(const e of move){
   if(e.time>front+EPS)continue
   const gained=e.type==='overtake',place=e.pos
   const exchange=move.find(q=>q.time>e.time&&q.time-e.time<2.5&&q.other===e.other&&q.type!==e.type)
   // An overtaking attempt immediately answered is one duel in the edit.
   if(!gained&&move.some(q=>e.time>q.time&&e.time-q.time<2.5&&q.other===e.other))continue
   const title=exchange?'Battle for P'+(gained?place:place-1)
    :gained?place===1?'Into the lead':'Up to P'+place:'Back to P'+place
   const s=wrap(e.s)
   const mode=s>2000&&s<2200?(e.s>=L?2:7):s>2280&&s<2470?8:s>1500&&s<1950?1:2
   add(e,gained?'pass':'lost',title,mode,(gained?84:34)+(place<=3?9:0)+(exchange?3:11),2.61,2.28,.40,.52,.54,
     {exchange:!!exchange})
 }
 for(const e of contacts){
   if(e.time>front+EPS||e.time<HANDOFF)continue
   const rail=e.other===-1
   add({...e,time:e.time+1/120},'contact',rail?'Barrier contact':'Car contact',rail?2:8,
     72+min(27,e.impact*2),2.09,2.33,.26,.25,.64,{impact:e.impact})
 }
 for(const e of near){
   if(e.time>front+EPS||contacts.some(q=>abs(q.time-e.time)<1.24))continue
   // Close means that the actual cars were side by side. A slow formation
   // caught against a wall should not overwhelm a later close pass at speed.
   const speed=tape.speed(tape.index(e.time))
   if(speed<5)continue
   // A decisive move and the ensuing wheel-to-wheel moment belong in one
   // shot. Let the announcer cue follow the recorded change of position.
   const pass=list.find(c=>c.type==='pass'&&!c.exchange&&c.other===e.other&&abs(c.time-e.time)<1.2)
   add(e,'close','Wheel to wheel',8,49+min(20,speed*.28),2.24,1.91,.39,.47,.53,
     pass?{passTime:pass.time,passTitle:pass.title}:{})
 }
 const speed=events.filter(e=>e.type==='speed-trap'&&e.time<front).sort((a,b)=>b.speed-a.speed)[0]
 if(speed?.speed>25)add(speed,'speed','Tunnel run',0,23,3.15,1.51,1,0,0,{speed:speed.speed})
 const lap=events.find(e=>e.type==='lap')
 if(lap)add(lap,'lap','One lap to go',6,17,2.76,1.87,1,0,0)
 if(!list.length&&tape.duration>0){
   const lo=opening<tape.end-.1?opening:tape.start
   add({time:tape.end},'recap','On track',tape.end<HANDOFF?9:6,1,min(8,tape.end-lo),0,1,0,0)
 }
 const chosen=[]
 const candidates=list.sort((a,b)=>b.score-a.score||a.time-b.time)
 function choose(clip){
   if(!clip||chosen.length>=8)return
   if(chosen.some(c=>abs(clip.time-c.time)<3.31))return
   chosen.push(clip)
 }
 // Guarantee representation of distinct action before filling a reel with
 // repeated contacts or swaps. Prefer the strongest contact in a scrape.
 for(const type of ['finish','pass','contact','close'])choose(candidates.find(c=>c.type===type))
 for(const c of candidates)choose(c)
 chosen.sort((a,b)=>a.time-b.time)
 for(let i=0;i<chosen.length;i++){
   const clip=chosen[i],prev=chosen[i-1]
   if(!prev)continue
   if(prev.end>clip.start){
    const boundary=(prev.end+clip.start)*.5
    prev.end=boundary;clip.start=boundary
   }
   if(prev.mode===clip.mode&&clip.type!=='finish')clip.mode=clip.mode===8?6:8
 }
 return chosen
}

// The playhead is in edited time, not source time. Each speed ramp occupies
// a fixed interval in edited time. Integrate a smoothstep rate exactly so
// the endpoints line up at any frame rate, including a seek into a ramp.
function cut(clip,offset){
 const {start,end,rate:r}=clip,a=clamp(clip.slowStart,start,end),b=clamp(clip.slowEnd,a,end)
 const ramp=r<1?min(.235,2*(a-start)/(1+r),2*(end-b)/(1+r)):0
 const width=ramp*(1+r)*.5
 const x=a-start-width,y=x+ramp,z=y+(b-a)/r,w=z+ramp
 const duration=w+end-b-width
 function within(t){
   let rate=1,time
   if(t<x)time=start+t
   else if(t<y){
    const u=(t-x)/ramp
    rate=1+(r-1)*u*u*(3-2*u)
    time=a-width+ramp*u*(1+(r-1)*u*u*(1-.5*u))
   }else if(t<z){time=a+(t-y)*r;rate=r}
   else if(t<w){
    const u=(t-z)/ramp
    rate=r+(1-r)*u*u*(3-2*u)
    time=b+ramp*u*(r+(1-r)*u*u*(1-.5*u))
   }else time=b+width+t-w
   const mode=clip.terraceUntil!=null&&time<clip.terraceUntil?9:clip.mode
   return {time:clamp(time,start,end),mode,rate,segment:clip}
 }
 function elapsed(time){
   const t=clamp(time,start,end)
   if(t>=a&&t<=b)return offset+y+(t-a)/r
   if(t<=a-width)return offset+(t-start)
   if(t>=b+width)return offset+w+(t-b-width)
   let l=t<a?x:z,h=l+ramp
   for(let j=0;j<24;j++){
    const c=(l+h)*.5
    if(within(c).time<t)l=c
    else h=c
   }
   return offset+(l+h)*.5
 }
 return {clip,offset,duration,within,elapsed}
}
export function timeline(segments){
 let duration=0
 const cuts=segments.map(c=>{
   const q=cut(c,duration);duration+=q.duration;return q
 })
 function at(elapsed){
   if(!cuts.length)return null
   const t=clamp(elapsed,0,duration)
   let i=0
   while(i<cuts.length-1&&t>=cuts[i+1].offset)i++
   const c=cuts[i]
   return {...c.within(t-c.offset),index:i,done:elapsed>=duration-EPS}
 }
 return {duration,cuts,at}
}
