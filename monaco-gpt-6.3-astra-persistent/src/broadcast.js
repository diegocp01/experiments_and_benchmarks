import {classification} from './classify.js'
import {sample,wrap,track,L} from './track.js'
import {elapsedAfterFlag} from './finish.js'
import {HANDOFF} from './sim.js'
import {PODIUM_AT,VERDICT_AT} from './story.js'
import {ease} from './director.js'
const {round,floor,min,max,abs}=Math
const $=key=>document.getElementById(key)
const timed=t=>{
 if(!t||!Number.isFinite(t))return '—'
 let ms=round(t*1000)
 return (ms>=60000?floor(ms/60000)+':':'')+String(floor(ms%60000/1000)).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
const two=v=>String(v).padStart(2,'0')
const signed=t=>(t>=0?'+':'−')+Math.abs(t).toFixed(3)
const norm=s=>s.split(' ').at(-1).toUpperCase()

// Project the surveyed road once, then move only the live transponders.
function tracker(canvas){
 const c=canvas.getContext('2d'),base=document.createElement('canvas')
 base.width=canvas.width=456;base.height=canvas.height=268
 const b=base.getContext('2d')
 const road=[]
 for(let s=0;s<L;s+=4)road.push(sample(s))
 const angle=.369,cs=Math.cos(angle),sn=Math.sin(angle)
 const coord=p=>[p.x*cs-p.z*sn,p.x*sn+p.z*cs]
 let x=road.map(p=>coord(p)[0]),y=road.map(p=>coord(p)[1])
 const x0=min(...x),x1=max(...x),y0=min(...y),y1=max(...y)
 const scale=min(418/(x1-x0),230/(y1-y0)),xc=(x0+x1)*.5,yc=(y0+y1)*.5
 const plot=p=>{let [x,y]=coord(p);return [228+(x-xc)*scale,134+(y-yc)*scale]}
 b.lineJoin=b.lineCap='round'
 b.beginPath()
 for(const p of road)b.lineTo(...plot(p))
 b.closePath()
 b.shadowColor='#0408118a';b.shadowBlur=9
 b.lineWidth=11;b.strokeStyle='#1119239e';b.stroke()
 b.lineWidth=4.2;b.strokeStyle='#fff';b.stroke()
 b.shadowBlur=0
 for(let s of [0,1083,2485]){
   b.beginPath();b.arc(...plot(sample(s)),5.1,0,2*Math.PI);b.fillStyle='#efdbc0';b.fill()
 }
 let then=-2
 return sim=>{
   if(abs(sim.time-then)<.059)return
   then=sim.time
   c.clearRect(0,0,456,268);c.drawImage(base,0,0)
   const dot=(car,r,color)=>{
     const p=plot(sample(car.s))
     c.beginPath();c.arc(...p,r,0,2*Math.PI);c.fillStyle=color;c.fill()
     c.lineWidth=car.id===3?3.45:2.4;c.strokeStyle=car.id===3?'white':'#0b1424';c.stroke()
   }
   for(const car of sim.cars)if(car.id!==3)dot(car,car.pos<4?6.93:4.93,car.pos<4?'#f6d384':'#e6e7ec')
   dot(sim.player,10.29,'#eb2525')
 }
}
export function raceBroadcast(root,{restart,review,skip}){
 root.insertAdjacentHTML('beforeend',`
 <aside id="intervals" hidden><span></span><span></span></aside>
 <aside id="energy" hidden><label>ERS <span></span></label><div><i></i></div><strong></strong></aside>
 <aside id="track" hidden><canvas id="route"></canvas><div><b></b><span></span></div></aside>
 <div id="incident" hidden></div><div id="closing" hidden><div class="laurel"></div><span></span><b></b></div>
 <div id="advance" hidden><button id="finishNow">Results &nbsp; ›</button></div>
 <section id="classified" hidden aria-label="Race results">
  <div class="results-panel">
    <div class="mast"><i></i>MONACO GRAND PRIX <span> / </span> FINAL CLASSIFICATION</div>
    <h1 id="end-title"></h1>
    <div id="result-gap"></div>
    <div id="board"></div>
    <div id="order" hidden tabindex="0" aria-label="All finishers"></div>
    <div class="end-buttons"><button class="primary" id="race-again">Race again</button><button id="highlights">Highlights</button><button id="full">Replay</button><button id="gridResults" aria-expanded="false">Standings</button><button id="return">Balcony</button></div>
  </div>
 </section>`)
 $('race-again').onclick=()=>restart(true)
 $('return').onclick=()=>restart(false)
 $('highlights').onclick=()=>review('highlights')
 $('full').onclick=()=>review()
 $('finishNow').onclick=skip
 const map=tracker($('route'))
 const text=(node,v)=>{if(node.textContent!==v)node.textContent=v}
 let signature='',resolving=null,stamps=''
 function toggleTable(on){
   $('order').hidden=!on;$('board').hidden=on
   $('gridResults').setAttribute('aria-expanded',String(on))
   $('gridResults').textContent=on?'My race':'Standings'
   if(on)$('order').scrollTop=0
 }
 $('gridResults').onclick=()=>toggleTable($('order').hidden)
 function standings(sim){
   resolving??=classification(sim)
   const complete=resolving.tick(),rows=resolving.table
   const snapshot=rows.map(a=>a.finish).join()+complete
   if(snapshot===stamps)return
   stamps=snapshot
   $('order').innerHTML=rows.map(c=>'<div class="rank'+(c.player?' personal':'')+'"><b>'+c.position+'</b><span>'+c.name+'</span><small>'+c.team+'</small><strong>'+(c.finish===null?(complete?'DNF':'On track'):c.position===1?timed(c.finish):signed(c.delta))+'</strong></div>').join('')
 }
 function reset(){
   resolving=null;signature=stamps='';toggleTable(false)
 }
 function results(sim){
    const p=sim.player,a=sim.stats,first=p.pos===1
    const runner=sim.order[1],gap=first?runner?.finish-p.finish:a.gap
    const key=[p.finish,p.pos,gap,a.maxSpeed,a.closest].join()
    if(signature===key)return
    signature=key
    $('end-title').textContent=first?'YOU WON MONACO.':p.pos===2?'SECOND PLACE.':p.pos===3?'ON THE PODIUM.':'FINISHED P'+p.pos+'.'
    $('result-gap').textContent=first?(gap>0?'P1   /   '+(gap<=.05?'Photo finish  ·  ':'')+gap.toFixed(3)+' s clear of '+runner.name:'P1   /   Race winner'):'P'+p.pos+'   /   '+signed(gap)+' s to '+sim.order[0].name
    const best=a.fastest
    const cells=[
      ['Race time',timed(a.total)],['Fastest lap',timed(best)],['Top speed',(a.maxSpeed*3.6).toFixed(1)+' km/h'],
      ['Overtakes',String(a.overtakes)],['Closest gap',a.closest?a.closest.toFixed(3)+' s':'—'],['Peak lateral',a.maxG.toFixed(2)+' g'],
      ['Damage',a.damage<.001?'None':round(100*a.damage)+'%'],['Winner gap',first?'Winner':signed(gap)+' s'],['Start → finish','P4 → P'+p.pos]
    ]
    const times=a.sectors.map((lap,j)=>'<div class="sector"><b>Lap '+(j+1)+'</b>'+[...lap,a.laps[j]].map((x,k)=>'<span class="'+(x&&(k===3?x===best:x<a.sectors[1-j][k])?'pb':'')+'">'+timed(x)+'</span>').join('')+'</div>')
    $('board').innerHTML='<div class="totals">'+cells.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>'+
       '<div class="sector caption"><b></b><span>S1</span><span>S2</span><span>S3</span><span>Lap</span></div>'+times.join('')
 }
 function update(sim,state){
   const player=sim.player,n=player.pos,t=sim.time,after=elapsedAfterFlag(sim),podium=n<=3
   const finished=after>=0
   const live=!finished&&sim.running&&!state.settings
   $('intervals').hidden=$('energy').hidden=$('track').hidden=!live
   $('classified').hidden=!(finished&&!state.settings&&(state.skipFinish||after>=(podium?VERDICT_AT:2.61)))
   $('closing').hidden=!finished||state.settings||state.skipFinish||!podium||after<9.616||after>=PODIUM_AT
   $('advance').hidden=!finished||state.settings||state.skipFinish||after<1.56||!$('classified').hidden
   if(!$('closing').hidden){
     const el=$('closing')
     text(el.children[1],'MONACO   /   P'+n)
     text(el.children[2],n===1?'YOU WON MONACO.':n===2?'SECOND IN MONACO.':'ON THE PODIUM.')
     el.style.opacity=ease(9.616,10.39,after)*(1-ease(12.1,12.6,after))
   }
   if(!$('classified').hidden){results(sim);if(!$('order').hidden)standings(sim)}
   const alert=$('incident')
   alert.hidden=true
   if(!live)return
   const table=$('intervals'),zone=$('track').lastElementChild
   for(const [i,d] of [[0,-1],[1,1]]){
     let el=table.children[i],rival=sim.order[n-1+d],gap=d<0?player.gapAhead:player.gapBehind
     el.hidden=!rival
     if(rival)text(el,(d<0?'▲  ':'▼  ')+norm(rival.name).slice(0,8)+'　'+(d<0?'+':'−')+abs(gap).toFixed(3))
   }
   const k=$('energy'),v=round(100*player.battery)
   text(k.querySelector('label span'),v+'%')
   k.querySelector('i').style.transform='scaleX('+clampEnergy(player.battery)+')'
   text(k.lastElementChild,player.deploying?'DEPLOY':player.brake>.1?'CHARGING':sim.assists.auto?'AUTO  /  '+player.gear:'MANUAL  /  '+player.gear)
   k.classList.toggle('active',player.deploying);map(sim)
   const s=wrap(player.s),start=sim.stats.laps[0],next=track.corners.find(k=>k.s>s-33)||track.corners[0]
   text(zone.firstElementChild,'T'+two(next.number));text(zone.lastElementChild,next.name)
   const last=t-HANDOFF-(start||0)
   const notice=player.flag==='yellow'?'YELLOW FLAG':player.flag==='blue'?'BLUE FLAG':player.wheels.some(w=>w.puncture)?'PUNCTURE':player.suspension>.3?'SUSPENSION DAMAGE':player.wing>.39?'FRONT WING DAMAGE':start&&last<3.4?'FINAL LAP':player.overlap>.85&&player.alongside>=0?(sim.cars[player.alongside]?.d<player.d?'‹  CAR LEFT':'CAR RIGHT  ›'):''
   if(notice){text(alert,notice);alert.hidden=false;alert.className=player.flag==='yellow'?'caution':player.flag==='blue'?'blue':''}
 }
 return {update,reset}
}
function clampEnergy(x){return min(1,max(0,x))}
