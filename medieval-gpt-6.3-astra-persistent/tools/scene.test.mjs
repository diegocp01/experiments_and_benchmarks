import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWorld} from '../src/scene.js';
import {prepareLights,movingLightGrid} from '../src/world.js';
import {resolveSurfaces} from '../src/surfaces-hit.js';
import {init,motion,humanPose,horsePose,poseWriter} from '../src/cast.js';
import {humanModel,horseModel} from '../src/models.js';
import {loop,random,distance,mod} from '../src/math.js';
import {takes,tour} from '../src/direction.js';
import {arc,shots,targets,relative,warning,storms,flashAt,intensity,bells} from '../src/score.js';
import {fractures,sample} from '../src/gravity.js';
import {M} from '../src/mesh.js';
import {residue} from '../src/aftermath.js';
import {attention} from '../src/attention.js';
import {nearSound} from '../src/acoustics.js';
import {hills,obstacles,footing,pedestrian} from '../src/walk.js';
import {country} from '../src/valley.js';
import {reach,roomAt} from '../src/section.js';
import {views,frameOverview} from '../src/camera.js';
import {bellPose} from '../src/belfry.js';
import {gesture} from '../src/field-motion.js';
import {birdFlight,roost} from '../src/roost.js';
import {moves,counsel,playCounter} from '../src/council.js';
import {pendulum,shocks,hangingLights} from '../src/tremor.js';
import {coverPoint} from '../src/dressing.js';
import {Matrix4,Vector3} from '../vendor/three.module.min.js';
import {hoofBeats,riderGap,cavalryAngles,hoofOffset} from '../src/tracks.js';

const w=buildWorld(),count=w.cast.length;
const r=random(7133),dyes=new Uint8Array(28*count);
w.cast.forEach((a,i)=>init(a,i,dyes,r));
test('the director clears the actual hillside throughout each exterior shot',()=>{
 const field=hills(w);
 let lowest=Infinity,checked=0;
 for(let i=0;i<loop*60;i++){
  const t=i/60,[x,y,z,a,b,d]=tour(t);
  const X=x+d*Math.cos(b)*Math.sin(a),Y=y+d*Math.sin(b),Z=z+d*Math.cos(b)*Math.cos(a);
  if(Y<0||Math.hypot(.78*X,Z)<32)continue;
  const gap=Y-field(X,Z);
  lowest=Math.min(lowest,gap);
  assert.ok(gap>.91,`eye clearance ${gap} m at ${t} s`);
  checked++;
 }
 console.log(checked,'exterior poses, minimum clearance',lowest.toFixed(3),'m');
 assert.ok(checked>1200);
});
test('all strikes have outward normals, cool off and leave the water free of fire',()=>{
 const materials=new Set();
 for(const e of shots){
  materials.add(e.surface);
  assert.ok(Math.abs(Math.hypot(...e.normal)-1)<1e-6);
  const prev=arc(e,w.flyers[e.from],e.flight-.0001);
  const side=e.normal.reduce((s,n,i)=>s+n*(prev[i]-e.to[i]),0);
  assert.ok(side>=0,'surface normal on contact '+e.id);
  for(const age of [-.1,0,.14,.45,1,3]){
   const r=residue(e,age);
   assert.ok(Object.values(r).every(Number.isFinite));
   if(age<0||age>=3||e.water||(e.normal[1]<.05&&age>.4))assert.equal(r.heat,0);
   else if(age===0)assert.ok(r.heat>0);
  }
 }
 for(const m of [M.slate,M.pave,M.iron,M.stone,M.water])assert.ok(materials.has(m));
});
test('the burning camps share their emitters with the light, spatial mix and watch',()=>{
 const fires=w.flames.filter(f=>f.kind===3&&f.size>=3.03);
 const track={sound:'canvas',fires,range:13.7,gain:.192};
 assert.equal(nearSound(track,views.home,0)[0],0);
 assert.ok(nearSound(track,views.fire,5)[0]>.1);
 assert.equal(w.flames.filter(f=>f.kind===4).length,9);
 for(const f of w.flames)if(f.lamp!==undefined)assert.equal(w.lamps[f.lamp].seed,f.seed);
 const guards=w.cast.filter(a=>a.blaze);
 assert.ok(guards.length>=8);
 for(const a of guards){
  assert.ok(fires.includes(a.blaze));
  const response=Array.from({length:160},(_,i)=>attention(a,motion(a,i/2),i/2).recoil);
  assert.ok(Math.max(...response)>.43&&Math.min(...response)<.04);
 }
});
test('all 72 automatic headings keep the eye above the extended valley',()=>{
 const v=views.home.slice();
 for(let k=0;k<72;k++)for(let ratio of [16/9,390/844]){
  v[3]=k*Math.PI/36;frameOverview(v,ratio);
  const r=v[5]*Math.cos(v[4]);
  const y=v[1]+v[5]*Math.sin(v[4]);
  const h=country(Math.sin(v[3])*r,Math.cos(v[3])*r);
  assert.ok(y>h+1,'ground clearance at '+k+' and '+ratio);
 }
 assert.ok(w.plots.length>=20&&w.trees.length>5000);
 for(const geo of w.districts)valid(geo,'country');
});
test('head-height collision, coast and continuous access through the gate',()=>{
 const walk=pedestrian(w);
 walk.enter();walk.keys.add('KeyW');walk.keys.add('ShiftLeft');
 const goal=[0,0,0,Math.PI*.25,-.16,7.5],state=goal.slice();
 let prior=walk.p[1];walk.step(0,state,goal);
 for(let i=0;i<300;i++){
  walk.step(1/60,state,goal);
  assert.ok(Math.abs(prior-walk.p[1])<.47);
  prior=walk.p[1];
 }
 assert.ok(walk.p[0]<21&&Math.abs(walk.p[1]-7.4)<.1);
 assert.equal(footing(32,0),-Infinity);
 assert.equal(footing(220,0),-Infinity);
 const block=obstacles(w);
 assert.ok(block(20.65,7.4+0,-1.05+2.67)||block(20.65+2.72,7.4,-1.05));
});
test('walking height follows the rendered terrain in the villages and distant hills',()=>{
 const surface=hills(w);
 let count=0,maxGap=0;
 for(const geo of w.districts.slice(0,w.basinChunks)){
  const p=geo.attributes.position.array,ix=geo.index.array;
  for(let j=0;j<ix.length;j+=51){
   const a=ix[j]*3,b=ix[j+1]*3,c=ix[j+2]*3;
   const mid=k=>(p[a+k]+p[b+k]+p[c+k])/3;
   const x=mid(0),z=mid(2);
   if(Math.hypot(x,z)>202)continue;
   maxGap=Math.max(maxGap,Math.abs(mid(1)-surface(x,z)));
   count++;
  }
 }
 assert.ok(count>2500&&maxGap<.001,'terrain gap '+maxGap);
});
function valid(g,label,actor=false) {
 const attr=g.attributes,n=attr.position.count;
 assert.ok(n>=3&&g.index.count%3===0,label);
 assert.ok(g.index.array.every(k=>k<n),label+' index');
 for(const [name,v] of Object.entries(attr)) {
  assert.equal(v.count,n,label+' '+name);
  if(v.array instanceof Float32Array)assert.ok(v.array.every(Number.isFinite),label+' '+name);
 }
 if(actor){
  assert.ok(attr.joint.array.every((v,i)=>v<(i%2?7:16)),label+' palette / joint');
  if(g.userData.middle){
   const k=g.userData.middle;
   assert.ok(k.length>0&&k.length<g.index.count&&k.length%3===0&&k.every(i=>i<n),label+' medium detail');
  }
 }
}
test('all batches contain indexed, finite geometry',()=>{
 for(const [i,g] of w.static.entries())valid(g,g.userData.area+' '+i);
 for(const v of w.carts)valid(v.shape,'scenic prop');
 assert.ok(w.static.length>15);
 assert.ok(Object.keys(w.areas).length>=14);
});
test('the gallop sound scheduler and actual animated hooves use the same times',()=>{
 let count=0;
 for(const base of cavalryAngles)for(let rank=0;rank<5;rank++){
  const a=base-riderGap*rank;
  const horse=w.cast.find(v=>v.style==='gallop'&&v.band.a===a);
  assert.ok(horse);
  const strikes=hoofBeats(a);
  assert.equal(strikes.length,300);
  for(const {t,leg} of strikes){
   const cycles=motion(horse,t).cycle/(2*Math.PI)-hoofOffset[leg];
   assert.ok(Math.abs(cycles-Math.round(cycles))*48000/1.875<.01);
   count++;
  }
 }
 assert.equal(count,6000);
});
test('the jackdaws settle before the wrap and never teleport',()=>{
 for(const i of roost.keys()){
  const first=birdFlight(i,0),last=birdFlight(i,loop-.00001);
  assert.ok(difference(first.pos,last.pos)<.001&&first.air===0&&last.air===0);
  assert.ok(Math.abs(first.yaw-last.yaw)<.0001);
  let prev=first.pos;
  for(let frame=1;frame<=loop*30;frame++){
   const flight=birdFlight(i,frame/30);
   assert.ok(flight.pos.every(Number.isFinite)&&distance(flight.pos,prev)<.66);
   prev=flight.pos;
  }
 }
});
test('near and distant figures use valid joint and palette indices',()=>{
 const done=new Set();
 for(const a of w.cast){
  const k=[a.role,a.style,a.outfit,!!a.food,!!a.carry,!!a.lamp,!!a.standard].join('.');
  if(done.has(k))continue;
  done.add(k);
  for(const high of [false,true])valid(a.role==='horse'?horseModel(a,high):humanModel(a,high),k,true);
 }
 assert.ok(done.size>=30);
 assert.equal(w.cast.filter(a=>a.style==='gallop').length,w.cast.filter(a=>a.style==='ride').length);
 assert.ok(w.cast.filter(a=>a.role!=='horse').length>=400);
 assert.equal(w.cast.filter(a=>a.landing).length,4);
});
test('point lights and moving torches address only active slots',()=>{
 const u={};prepareLights(w.lamps,u);
 assert.ok(w.lamps.length>300);
 let values=u.lightIndex.value.image.data;
 assert.ok(values.every(i=>i<=w.lamps.length));
 assert.ok(u.lightTable.value.image.data.every(Number.isFinite));
 for(let i=0;i<values.length;i+=8){
  let n=0;
  while(n<8&&values[i+n])n++;
  while(n<8)assert.equal(values[i+n++],0);
 }
 let torches=movingLightGrid(u);
 let flames=w.cast.filter(a=>a.lamp).map(a=>({p:motion(a,20).point,seed:a.seed}));
 torches(flames,20);
 let ids=u.movingIndex.value.image.data;
 assert.ok(ids.some(i=>i>0)&&ids.every(i=>i<=flames.length));
 torches([],20);
 assert.ok(!ids.some(Boolean));
});
test('water and masonry contacts survive a second scene build',()=>{
 const before=shots.map(e=>[...e.to,e.launch,e.flight]);
 resolveSurfaces(w);
 assert.deepEqual(shots.map(e=>[...e.to,e.launch,e.flight]),before);
 assert.equal(shots.length,45);
 assert.equal(shots.filter(e=>e.water).length,4);
 assert.equal(w.carts.length,w.flyers.length);
 for(const e of shots) {
  const from=w.flyers[e.from];
  assert.ok(e.flight<=e.plannedFlight+.00001&&e.flight>0);
  assert.ok(Math.abs(relative(e.launch+e.flight,e.land))<1e-8);
  assert.ok(distance(arc(e,from,0),from)<1e-9);
  assert.ok(distance(arc(e,from,e.flight),e.to)<1e-9);
  assert.ok(arc(e,from,e.flight*.5)[1]>Math.max(from[1],e.to[1]));
  if(!e.water)assert.notEqual(e.to,targets[e.tgt]);
  else assert.ok(e.to[1]<.05);
 }
 assert.ok(Math.abs(gesture(0)[0])<1e-6);
});

function difference(a,b) {
 assert.equal(a.length,b.length);
 let peak=0;
 for(let i=0;i<a.length;i++)peak=Math.max(peak,Math.abs(a[i]-b[i]));
 return peak;
}
function captureCast(t) {
 const bones=new Float32Array(count*16*12),P=poseWriter(bones),lights=[];
 for(const a of w.cast){
  const m=motion(a,t);
  P.begin(a,m.point,m.angle);
  if(a.role==='horse')horsePose(P,a,t,m);
  else humanPose(P,a,t,m,warning(t,m.point),lights);
 }
 assert.ok(bones.every(Number.isFinite));
 assert.equal(lights.length,w.cast.filter(a=>a.lamp).length);
 return bones;
}
test('every joint and carried light survives a full lap and a reversed seek',()=>{
 for(const t of [0,.013,12.417,24.984,45,69.114,79.93]){
  const a=captureCast(t),b=captureCast(t+loop);
  let peak=difference(a,b);
  if(peak>.0003){
   for(const unit of w.cast){
    let start=unit.id*192;
    let d=difference(a.subarray(start,start+192),b.subarray(start,start+192));
    if(d>.0003)assert.fail(unit.id+' '+unit.style+' at '+t+' changes '+d+' over a loop');
   }
  }
  assert.ok(peak<.0003);
  assert.ok(difference(a,captureCast(t))<.00001);
 }
});

test('the king keeps fingertip contact while the counter slides across the parchment',()=>{
 const actor=w.cast.find(a=>a.role==='king');
 const bones=new Float32Array(count*16*12),P=poseWriter(bones);
 const {position,joint}=humanModel(actor,true).attributes;
 const verts=[5,14,15].map(id=>{
  const subset=[];
  for(let i=0;i<joint.count;i++)if(joint.getX(i)===id)subset.push([position.getX(i),position.getY(i),position.getZ(i)]);
  assert.ok(subset.length>0);
  return subset;
 });
 const base=actor.id*192;
 const low=verts[2].reduce((v,p)=>Math.min(p[1],v),Infinity);
 const cap=verts[2].reduce((v,p)=>Math.max(p[1],v),-Infinity);
 const top=actor.p[1]+.946;
 let maxMiss=0,handHeight=1,clearance=1,samples=0;
 const place=(offset,p)=>bones[offset]*p[0]+bones[offset+1]*p[1]+bones[offset+2]*p[2]+bones[offset+3];
 for(let i=0;i<80*60;i++){
  const t=i/60,m=motion(actor,t);
  P.begin(actor,m.point,m.angle);humanPose(P,actor,t,m,warning(t,m.point),[]);
  const wrist=base+14*12,token=wrist+12;
  const counter=playCounter(t);
  const x=bones[token+3],y=bones[token+7],z=bones[token+11];
  assert.ok(Math.abs(x-actor.p[0]-counter.x)<1e-5 && Math.abs(z-actor.p[2]-counter.z)<1e-5);
  assert.ok(Math.abs(y+low*actor.size-top)<1e-5);
  let miss=1;
  for(const p of verts[0])handHeight=Math.min(handHeight,place(base+5*12+4,p)-top);
  for(const p of verts[1]){
   const h=place(wrist+4,p);
   clearance=Math.min(clearance,h-top);
   if(Math.abs(h-y-cap*actor.size)>.067)continue;
   const d=(place(wrist,p)-x)**2+(place(wrist+8,p)-z)**2;
   if(d<.011**2)miss=Math.min(miss,h-y-cap*actor.size);
  }
  if(moves.some(([start,span])=>t>=start&&t<=start+span)){
   maxMiss=Math.max(maxMiss,Math.abs(miss));samples++;
  }
  assert.equal(counsel(actor,t).look.toFixed(5),counsel(actor,t+loop).look.toFixed(5));
 }
 console.log('marker contacts',samples,'max gap',maxMiss,'left and right hand clearance',handHeight,clearance);
 assert.ok(maxMiss<.001&&handHeight>=-.001&&clearance>=0);
});
test('the quilt clears the animated sleepers even at the bottom of a breath',()=>{
 const bones=new Float32Array(count*16*12),P=poseWriter(bones);
 const sheet=Array.from({length:37},(_,i)=>Array.from({length:45},(_,j)=>coverPoint(i,j)));
 const at=(offset,x,y,z)=>bones[offset]*x+bones[offset+1]*y+bones[offset+2]*z+bones[offset+3];
 let clearance=Infinity,checks=0;
 for(const actor of w.cast.filter(a=>a.style==='sleep')){
  const {position,joint}=humanModel(actor,true).attributes;
  const page=actor.role==='page',sign=page?-1:1;
  const [x0,z0]=page?[-6.326,-.298]:[-3.496,-4.651];
  const vertices=[];
  for(let i=0;i<position.count;i++){
   const part=joint.getX(i);
   if(part===2)continue;
   vertices.push([actor.id*192+part*12,position.getX(i),position.getY(i),position.getZ(i)]);
  }
  for(let frame=0;frame<loop*2;frame++){
   const t=frame*.5,m=motion(actor,t);
   P.begin(actor,m.point,m.angle);humanPose(P,actor,t,m,0,[]);
   for(const [b,x,y,z] of vertices){
    const u=((at(b,x,y,z)-x0)*sign/1.54+.5)*36;
    const i=Math.floor(u),du=u-i;
    const d=(at(b+8,x,y,z)-z0)*sign;
    assert.ok(i>=0&&i<36&&d<1.12);
    let j=Math.max(0,Math.min(43,Math.floor((d+.523)/1.615*44)));
    const zAt=k=>sheet[i][k][2]*(1-du)+sheet[i+1][k][2]*du;
    while(j&&zAt(j)>d)j--;
    while(j<43&&zAt(j+1)<d)j++;
    if(j===0&&zAt(0)>d)continue;
    if(d>zAt(j+1))assert.fail('Uncovered toe at '+d);
    const a=sheet[i][j+1],c=sheet[i+1][j],p=d>a[2]*(1-du)+c[2]*du?sheet[i+1][j+1]:sheet[i][j];
    const f=(d-a[2]*(1-du)-c[2]*du)/(p[2]-(p===sheet[i][j]?a:c)[2]);
    const h=a[1]*(1-du)+c[1]*du+f*(p[1]-(p===sheet[i][j]?a:c)[1]);
    clearance=Math.min(clearance,20.454+h-.017-at(b+4,x,y,z));checks++;
   }
  }
 }
 console.log('quilt checks',checks,'minimum clearance',clearance);
 assert.ok(checks>100000&&clearance>0);
});
test('swinging chandelier transforms carry every wick and preserve the suspension point',()=>{
 const u={};prepareLights(w.lamps,u);
 const pipe={u,solids:w.static.map(()=>({matrix:new Matrix4()}))};
 const animate=hangingLights(w,pipe);
 const particle={put(){}};
 const anchors=w.hanging.map(l=>new Vector3(...l.pivot));
 const rest=w.hanging.map(l=>l.candles.map(c=>new Vector3(...c.p)));
 const sources=w.hanging.map(l=>w.lamps[l.light].p.slice());
 assert.equal(w.hanging.length,5);
 try{
  for(let i=0;i<w.hanging.length;i++){
   const {pivot,d}=w.hanging[i],hits=shocks(pivot);
   const pose=t=>pendulum(t,d,hits,w.lamps[w.hanging[i].light].seed);
   assert.ok(difference(pose(0),pose(loop))<1e-6);
   let swing=0;
   for(let j=0;j<800;j++){
    const [x,y,z]=pose(j*.1);assert.ok(Math.hypot(x,z)<.2&&Number.isFinite(y));
    swing=Math.max(swing,Math.hypot(x,z));
   }
   assert.ok(swing>.06);
  }
  for(const t of [0,33,28.68,70,54,79.99,0]){
   animate(t,particle,particle);
   for(const [i,l] of w.hanging.entries()){
    const m=pipe.solids[l.index].matrix;
    assert.ok(anchors[i].clone().applyMatrix4(m).distanceTo(anchors[i])<1e-6);
    for(const [j,c] of l.candles.entries()){
     assert.ok(distance(c.p,rest[i][j].clone().applyMatrix4(m).toArray())<1e-6);
    }
    const p=new Vector3(...sources[i]).applyMatrix4(m).toArray(),k=(l.light+1)*8;
    assert.ok(difference(p,u.lightTable.value.image.data.slice(k,k+3))<1e-5);
   }
  }
 }finally{
  w.hanging.forEach((l,i)=>{
   w.lamps[l.light].p.splice(0,3,...sources[i]);
   l.candles.forEach((c,j)=>rest[i][j].toArray(c.p));
  });
 }
});
test('muzzles reach the hay, and the moving lantern clears the rail',()=>{
 const bones=new Float32Array(count*16*12),P=poseWriter(bones);
 const point=(a,part,x,y,z)=>{
  const start=192*a.id+12*part;
  const p=[0,1,2].map(i=>{
   const j=start+4*i;
   return bones[j]*x+bones[j+1]*y+bones[j+2]*z+bones[j+3];
  });
  p[1]-=7.41;
  return p;
 };
 const herd=w.cast.filter(a=>a.style==='stable');
 assert.equal(herd.length,3);
 for(const a of herd){
  let reaches=0;
  for(let n=0;n<loop*30;n++){
   const t=n/30,m=motion(a,t);
   P.begin(a,m.point,m.angle);horsePose(P,a,t,m);
   const [x,y,z]=point(a,2,0,-.324,.398);
   // The solid timber rim is 1.016 m high. The hay reaches 1.164 m.
   assert.ok(y-.119>1.016);
   if(y-.119<1.114&&Math.abs(x-a.p[0])<.49&&Math.abs(z-16.682)<.194)reaches++;
  }
  assert.ok(reaches>20);
 }
 const a=w.cast.find(a=>a.style==='tend');
 const {joint,position}=humanModel(a,true).attributes;
 const rim=[];
 for(let i=0;i<joint.count;i++)if(joint.getX(i)===15&&position.getY(i)<-.4)
  rim.push([position.getX(i),position.getY(i),position.getZ(i)]);
 assert.ok(rim.length);
 let height=Infinity;
 for(let n=0;n<loop*30;n++){
  const lights=[],t=n/30,m=motion(a,t);
  P.begin(a,m.point,m.angle);humanPose(P,a,t,m,warning(t,m.point),lights);
  assert.ok(lights.length===1&&lights[0].enclosed);
  for(const local of rim){
   const [x,y,z]=point(a,15,...local);
   if(z<=17.404)assert.ok(y>1.073);
   assert.ok(x>10.04&&x<11.78);
   height=Math.min(height,y);
  }
 }
 assert.ok(height>1.);
});
test('falling masonry hits the set, comes to rest or splashes, then resets',()=>{
 const d=fractures(w);
 const batch=d.pieces.concat(d.chips.flatMap(c=>c.batch));
 const events=new Set(d.pieces.map(p=>p.e));
 assert.ok(d.pieces.length>=46&&batch.length>1000&&events.size>=6);
 assert.equal(d.chips.length,shots.filter(e=>!e.water).length);
 for(const {track} of batch){
  assert.ok(track.duration>0&&track.duration<=5);
  assert.ok(track.poses.every(Number.isFinite));
  const last=sample(track,track.duration,[0,0,0,0]);
  assert.ok(last[1]>=-.0001);
  if(track.wet)assert.ok(last[1]<.001);
  for(const c of track.contacts)assert.ok(c.t>0&&c.t<=track.duration+.0001&&c.y>=0&&c.power>0);
 }
 const data=d.tex.image.data;
 d.update(0,()=>{});const initial=data.slice();
 let moving=0;
 for(let i=0;i<=loop*10;i++){
  d.update(i*.1,()=>{});
  for(let j=0;j<data.length;j+=8){
   assert.ok(data[j+4]>=0&&data[j+4]<=1);
   moving+=Math.abs(data[j+3])>.03;
  }
  assert.ok(data.every(Number.isFinite));
 }
 assert.ok(moving>100&&difference(initial,data)<1e-6);
 console.log(batch.length,'debris tracks,',d.pieces.length,'displaced stones,',events.size,'fracture cues,',batch.filter(b=>b.track.wet).length,'water entries');
});

test('tour, storm, bells and chamber sections stay in bounds and loop',()=>{
 assert.equal(takes[0][0],0);
 assert.ok(takes.every(([t],i)=>t<loop&&(!i||t>takes[i-1][0])));
 assert.ok(difference(tour(loop-1e-5),tour(0))<.0001);
 assert.ok(difference(bellPose(loop-1e-5),bellPose(0))<.0001);
 assert.ok(Math.abs(intensity(0)-intensity(loop))<1e-5);
 for(const cue of storms)assert.ok(flashAt(cue.time)>1&&flashAt(cue.time+2)===0);
 for(const t of bells)assert.ok(Math.abs(bellPose(t)[0])>.5);
 for(let i=-1;i<=loop*30;i++){
  const t=i/30,pose=tour(t);
  assert.ok(pose.every(Number.isFinite)&&pose[5]>1.2);

  assert.ok(difference(pose,tour(t+loop))<.0001);
 }
 for(const v of Object.values(views))for(let i=0;i<36;i++){
  const pose=v.slice();pose[3]+=i*Math.PI/18;
  const room=v[5]<19&&roomAt(v);
  const r=reach(pose,room);
  assert.ok(r>.2&&r<=v[5]);
  if(room){
    const [x,y,z,a,b]=pose;
    const eye=[x+r*Math.sin(a)*Math.cos(b),y+r*Math.sin(b),z+r*Math.cos(a)*Math.cos(b)];
    assert.ok(eye.every((c,i)=>c>room[i]&&c<room[i+3]));
  }
 }
});
