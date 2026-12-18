import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWorld} from '../src/scene.js';
import {prepareLights,movingLightGrid} from '../src/world.js';
import {resolveSurfaces} from '../src/surfaces-hit.js';
import {init,motion,humanPose,horsePose,poseWriter} from '../src/cast.js';
import {humanModel,horseModel} from '../src/models.js';
import {loop,random,distance,mod} from '../src/math.js';
import {pastry} from '../src/bakery.js';
import {bailWrist,ironScale} from '../src/palm.js';
import {takes,tour,glass} from '../src/direction.js';
import {arc,shots,targets,relative,warning,storms,flashAt,intensity,bells} from '../src/score.js';
import {fractures,sample} from '../src/gravity.js';
import {splitStone} from '../src/rupture.js';
import {work,strike} from '../src/foundry.js';
import {M,MeshWriter} from '../src/mesh.js';
import {residue} from '../src/aftermath.js';
import {attention} from '../src/attention.js';
import {nearSound} from '../src/acoustics.js';
import {hills,obstacles,footing,pedestrian} from '../src/walk.js';
import {country} from '../src/valley.js';
import {meadow} from '../src/meadow.js';
import {reach,roomAt,observerChamber,chamber,canSeeArea,shareRoom} from '../src/section.js';
import {portrait,ascent} from '../src/tracking.js';
import {views,frameOverview} from '../src/camera.js';
import {bellPose} from '../src/belfry.js';
import {gesture,gunPose,armPose,fieldMotion} from '../src/field-motion.js';
import {loadPoint,hinge} from '../src/engines.js';
import {reinGrip,reinBit,reinLength,reinSteps} from '../src/reins.js';
import {gallery,alongside,shelves,highlight} from '../src/vistas.js';
import {birdFlight,roost} from '../src/roost.js';
import {moves,counsel,playCounter} from '../src/council.js';
import {pendulum,shocks,hangingLights} from '../src/tremor.js';
import {coverPoint,restingBreath} from '../src/linen.js';
import {Matrix4,Vector3,Mesh,Ray,Line3} from '../vendor/three.module.min.js';
import {hoofBeats,riderGap,cavalryAngles,hoofOffset,leadHorse} from '../src/tracks.js';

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
  const prev=arc(e,e.source,e.flight-.0001);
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
 for(const v of w.carts){
  valid(v.shape,'scenic prop');
  if(v.counter)valid(v.counter,'hinged counterweight');
 }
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
  valid(a.role==='horse'?horseModel(a,true,true):humanModel(a,true,true),k+' film',true);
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
  const from=e.source;
  if(!w.carts[e.from].mortar)assert.deepEqual(from,w.flyers[e.from]);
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
  // The left cuff hangs at the edge, 19 mm below the map. Test the
  // wood there and the raised writing surface if it crosses the lip.
  for(const p of verts[0]){
   const rail=place(base+5*12+8,p)<14.916;
   handHeight=Math.min(handHeight,place(base+5*12+4,p)-(rail?13.689:top));
  }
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
test('the supporting wrist stays connected and its fingers stay on the oak edge',()=>{
 const king=w.cast.find(a=>a.role==='king');
 const bones=new Float32Array(count*192),P=poseWriter(bones),base=192*king.id;
 const {position,joint}=humanModel(king,true,true).attributes;
 const pads=[];
 let lowest=1;
 for(let i=0;i<joint.count;i++)if(joint.getX(i)===13){
  const y=position.getY(i);lowest=Math.min(lowest,y);
  if(y<-.0668)pads.push([position.getX(i),y,position.getZ(i)]);
 }
 assert.ok(pads.length>=15&&lowest>=-.067);
 const transform=(j,[x,y,z])=>[0,4,8].map(d=>{
  const k=base+12*j+d;
  return x*bones[k]+y*bones[k+1]+z*bones[k+2]+bones[k+3];
 });
 let gap=0,wrist=0;
 for(let i=0;i<4800;i++){
  const t=i/60,m=motion(king,t);
  P.begin(king,m.point,m.angle);humanPose(P,king,t,m,warning(t,m.point),[]);
  const end=transform(5,[0,-.291,0]),origin=transform(13,[0,0,0]);
  wrist=Math.max(wrist,distance(end,origin));
  for(let p of pads){
   const [x,y,z]=transform(13,p);
   assert.ok(z>14.708&&z<14.901&&x>-4.78&&x< -4.45);
   gap=Math.max(gap,Math.abs(y-13.689));
  }
 }
 console.log(pads.length,'contact vertices, max vertical gap',gap,'wrist error',wrist);
 assert.ok(wrist<.00001&&gap<.0004);
});
test('the quilt clears the animated sleepers even at the bottom of a breath',()=>{
 const bones=new Float32Array(count*16*12),P=poseWriter(bones);
 const tags={[M.quilt]:0,[M.quiltEdge]:0};
 for(const {attributes:{pigment}} of w.static){
  for(let i=0;i<pigment.count;i++){
   const k=pigment.array[i*4+3];
   if(k in tags)tags[k]++;
  }
 }
 assert.ok(tags[M.quilt]>12000&&tags[M.quiltEdge]>1400);
 for(const page of [false,true]){
  let lo=1,hi=-1;
  for(let frame=0;frame<loop*60;frame++){
   const b=restingBreath(page,frame/60);
   lo=Math.min(lo,b);hi=Math.max(hi,b);
   assert.ok(Math.abs(b)<=1&&Math.abs(b-restingBreath(page,frame/60+loop))<1e-12);
  }
  assert.ok(lo<-.72&&hi>.72);
 }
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
  assert.ok(Math.abs(Math.hypot(...lights[0].axis)-1)<1e-6);
  assert.ok(distance(point(a,15,...bailWrist),point(a,5,0,-.291,0))<1e-5);
  const wick=point(a,15,0,-.408,0);wick[1]+=7.41;
  assert.ok(distance(wick,lights[0].p)<1e-5);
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
  // A chip can bounce off several ledges in succession. Every dry
  // fragment has to stop on a surface before the simulation cap.
  assert.ok(track.duration>0&&track.duration<12);
  assert.ok(track.poses.every(Number.isFinite));
  const last=sample(track,track.duration,[0,0,0,0]);
  assert.ok(last[1]>=-.0001);
  if(track.wet)assert.ok(last[1]<.001);
  else assert.ok(difference(last,sample(track,track.duration-.025,[]))<1e-5);
  for(const c of track.contacts)assert.ok(c.t>0&&c.t<=track.duration+.0001&&c.y>=0&&c.power>0);
 }
 assert.equal(d.shape.attributes.position.count,d.shape.attributes.piece.count);
 valid(d.shape,'fractured stone');
 assert.ok(d.pieces.length>d.shells.length*5);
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

test('hammer, anvil and pincers share a contact datum on all 64 strikes',()=>{
 const smith=w.cast.find(a=>a.role==='smith');
 const b=new Float32Array(count*192),P=poseWriter(b);
 const at=(j,x,y,z)=>[0,4,8].map(row=>{
   const u=smith.id*192+12*j+row;
   return b[u]*x+b[u+1]*y+b[u+2]*z+b[u+3];
 });
 let error=0,high=0;
 const grip=w.anvil.map((x,i)=>x+[work.stock,-work.thickness*.5,0][i]);
 assert.ok(Math.abs(w.anvil[1]-smith.p[1]-strike)<.00001);
 for(let i=0;i<loop*120;i++){
  const t=i/120,m=motion(smith,t);
  P.begin(smith,m.point,m.angle);
  humanPose(P,smith,t,m,warning(t,m.point),[]);
  const hammer=at(14,0,-work.hammer,work.shaft);
  error=Math.max(error,distance(at(15,0,0,work.jaws),grip));
  if(i%150===0)error=Math.max(error,distance(hammer,w.anvil));
  assert.ok(hammer[1]>=w.anvil[1]-.00001);
  assert.ok(Number.isFinite(smith.eyeX+smith.eyeY)&&smith.fixation>.9);
  high=Math.max(high,hammer[1]-w.anvil[1]);
 }
 assert.ok(high>.85&&error<.00002,'contact deviation '+error);
});

test('worn block edges share vertices geometrically and keep outward normals',()=>{
 const g=new MeshWriter();
 for(const size of [.005,.045,.36]){
  g.clear();
  g.bevel(0,0,0,.826,.147,.269,0xa7a39a,M.stone,size,.689);
  const edges=new Map();
  const key=i=>g.coords.slice(i*3,i*3+3).join();
  for(let i=0;i<g.indices.length;i+=3)for(let j=0;j<3;j++){
   const a=g.indices[i+j],b=g.indices[i+(j+1)%3],pair=[key(a),key(b)].sort().join('/');
   edges.set(pair,(edges.get(pair)||0)+1);
   let dot=0;
   for(let k=0;k<3;k++)dot+=g.coords[a*3+k]*g.normals[a*3+k];
   assert.ok(dot>0);
  }
  assert.equal(g.count,96);
  assert.ok([...edges.values()].every(q=>q===2));
 }
});


test('every view has a finite framing, a unique link and a continuing scene clock',()=>{
 assert.ok(gallery.length>=40);
 const names=new Set();
 for(const [id,title,group,frame,mark] of gallery){
  assert.ok(title&&/^[a-z]+$/.test(id)&&!names.has(id),id);
  names.add(id);
  assert.ok(shelves[group]&&group>0);
  assert.ok(frame>=0&&frame<loop);
  const pose=views[id];
  if(mark)assert.deepEqual(pose,mark,id+' shortcut overrides the gallery');
  assert.ok(pose?.length>=6&&pose.every(Number.isFinite));
  assert.ok(pose[5]>0);
  if(pose.length>6)assert.ok(pose[6]>0&&pose[7]>0);
  const room=pose[5]<19&&roomAt(pose);
  if(room)assert.ok(reach(pose,room)>.39,id+' too close to wall');
 }
 for(const name of ['knight','table','mortars','lane','hall','aerial','engine','cavalry','rider','rose','nave','sleep','hearth','sentry','watchman','spires','flight','parapet','moon','tower','toast','chant'])assert.ok(names.has(name));
});
test('the stair cameras retain the rooms below the open landing in both directions',()=>{
 const courier=w.cast.find(a=>a.lamp&&a.treads);
 let onRoof=0;
 function check([x,y,z,a,b,d]){
  const eye={x:x+d*Math.cos(b)*Math.sin(a),y:y+d*Math.sin(b),z:z+d*Math.cos(b)*Math.cos(a)};
  const observer=observerChamber(eye.x,eye.y,eye.z);
  assert.equal(observer,6);
  assert.ok(canSeeArea(observer,'hall furnishings'));
  assert.ok(shareRoom(observer,eye,0,[-4,13,15],false));
  if(eye.y>19.784){
   onRoof++;
   assert.equal(chamber(eye.x,eye.y,eye.z),-1);
  }
 }
 for(let i=0;i<2400;i++)check(ascent(courier,i/120));
 for(let i=0;i<300;i++)check(tour(20+i/120));
 assert.ok(onRoof>1000);
 assert.equal(observerChamber(-3,21,17),-1);
});
test('both mounted cameras stay on their subject above the ground through two laps',()=>{
 const field=hills(w);
 const lead=w.cast.find(a=>a.style==='ride'&&a.band.a===leadHorse);
 for(const name of ['rider','cavalry'])for(let j=0;j<3200;j++){
  const t=j/40,p=alongside(t,name),q=alongside(t+loop,name);
  assert.ok(p.every(Number.isFinite));
  const [x,y,z,a,b,r]=p;
  assert.ok(Math.abs(Math.sin(q[3]-a))<1e-6);
  assert.ok(distance(q,p)<1e-5);
  const u=x+r*Math.cos(b)*Math.sin(a),v=z+r*Math.cos(b)*Math.cos(a);
  const pos=motion(lead,t).point;
  assert.ok(y+r*Math.sin(b)>field(u,v)+.3,name+' camera below ground');
  assert.ok(Math.hypot(x-pos[0],z-pos[2])<.36,name+' lost the rider');
  assert.ok(Math.hypot(u-pos[0],v-pos[2])>(name==='rider'?2.31:4.69),'too close to rider');
  assert.ok(Math.abs(q[4]-b)+Math.abs(q[5]-r)<1e-6);
 }
});
test('all 45 releases leave their own animated cradles or muzzles, including across the loop',()=>{
 // Exercise the same matrices and callbacks as WebGL without creating a
 // canvas. Use cloned light records so other tests retain the resting pose.
 const carts=w.carts.map((c,i)=>({...c,shape:c.shape.clone(),fire:{...c.fire,p:c.fire.p.slice()},cues:shots.filter(e=>e.from===i)}));
 const samples=new Map(),models=new Map();
 const animate=fieldMotion({carts},{addSolid(shape){
  const m=new Mesh(shape);models.set(shape,m);return m;
 }});
 const pose=t=>{
  samples.clear();animate(t,[],{load(e,p){samples.set(e,p.slice())}});
 };
 const point=new Vector3();
 const coords=(p,m)=>point.fromArray(p).applyMatrix4(m.matrix).toArray();
 for(let e of shots){
  const set=carts[e.from],m=models.get(set.shape),age=e.launch;
  const pivot=set.mortar?[0,1.413,0]:loadPoint;
  pose(age);
  assert.ok(distance(coords(pivot,m),e.source)<1e-7);
  assert.ok(distance(set.fire.p,e.source)<1e-7);
  const velocity=e.to.map((n,k)=>(n-e.source[k])/e.flight);
  velocity[1]+=4.905*e.flight;
  if(set.mortar){
   const a=new Vector3().fromArray(e.source).sub(new Vector3().fromArray(set.origin));
   assert.ok(a.normalize().dot(point.fromArray(velocity).normalize())>.9999999);
   assert.equal(gunPose(set,age).kick,0);
   assert.ok(gunPose(set,age+.057).kick>.08);
  }else{
   assert.ok(Math.abs(armPose(set,age).velocity*set.scale*Math.hypot(...loadPoint)-Math.hypot(...velocity))<.000001);
   pose(age-.00001);
   assert.ok(distance(samples.get(e),e.source)<.00049);
   pose(age+.001);
   assert.ok(!samples.has(e));
   assert.ok(distance(models.get(set.counter).position.toArray(),coords(hinge,m))<1e-7);
  }
  pose(age+loop);
  assert.ok(distance(coords(pivot,m),e.source)<1e-7);
  pose(age-loop);
  assert.ok(distance(coords(pivot,m),e.source)<1e-7);
 }
 for(const set of carts)for(let j=0;j<1000;j++){
  const t=loop*j/1000;
  const rig=set.mortar?gunPose:armPose;
  const a=rig(set,t),b=rig(set,t+loop);
  for(let key of set.mortar?['pitch','yaw','kick']:['angle','fire','swing']){
   assert.ok(Math.abs(a[key]-b[key])<.00001,key+' jumped across seam');
  }
 }
});
test('both hands stay on the prison bars and the kitchen tools stay on their work',()=>{
 const bones=new Float32Array(count*192),P=poseWriter(bones);
 for(const a of w.cast.filter(a=>['plead','roll','grind','stir'].includes(a.style))){
  const local=(joint,z=0)=>[0,4,8].map(k=>{
   const m=a.id*192+joint*12+k;
   return bones[m+3]+z*bones[m+2];
  });
  for(let j=0;j<loop*60;j++){
   const t=j/60,m=motion(a,t);
   P.begin(a,m.point,m.angle);humanPose(P,a,t,m,warning(t,m.point),[]);
   if(a.style==='plead'){
    for(const k of [-1,1]){
     const [x,y,z]=local(k===1?14:15);
     assert.ok(Math.abs(x-a.p[0]-k*a.bar)<1e-5&&Math.abs(z-a.gate)<1e-5);
     assert.ok(y>a.p[1]+1.2&&y<a.p[1]+1.76);
     const m=a.id*192+(k<0?5:6)*12;
     const wrist=[3,7,11].map(n=>bones[m+n]-.291*bones[m+n-2]);
     assert.ok(distance(wrist,[x+k*.039*ironScale,y,z-.081*ironScale])<.00001);
    }
   }else if(a.style==='stir'){
    const [x,y,z]=local(14,.894);
    assert.ok(Math.hypot(x+6.348,z-11.301)<.117&&y>8.31&&y<8.378);
   }else if(a.style==='grind'){
    const [x,y,z]=local(14,.214);
    assert.ok(Math.hypot(x+3.378,z-15.93)<.118&&y>8.425&&y<8.58);
   }else{
    const {radius,thickness,board,centre,travel,grip}=pastry;
    const [x,y,z]=local(14),delta=z-a.p[2]-centre;
    const height=a.p[1]+board+radius+thickness+.00137*(delta/travel)**2;
    assert.ok(Math.abs(y-height)<1e-5&&Math.abs(x-a.p[0])<1e-5&&Math.abs(delta)<travel+.00001);
    assert.ok(distance(local(15),local(14))<1e-5);
    const start=a.id*192+15*12;
    const theta=Math.atan2(bones[start+9],bones[start+5]);
    assert.ok(Math.abs(theta+delta/radius)<.00003);
    for(let side of [-1,1]){
     const j=a.id*192+(side<0?5:6)*12;
     const wrist=[3,7,11].map(n=>bones[j+n]-.291*bones[j+n-2]);
     assert.ok(distance(wrist,[x+grip*side,y+.039,z-.081])<.00001);
    }
   }
  }
 }
});


test('the convex fracture cells conserve the volume of the original bevels',()=>{
 let checked=0;
 for(const course of w.breaks){
  assert.ok(course.blocks.length);
  for(const block of course.blocks){
   const {solid,cells}=splitStone(w.static[course.group],block,4+checked%6,17011+265*checked);
   assert.ok(solid>0&&cells.length===4+checked%6);
   assert.ok(cells.every(c=>c.origin.every(Number.isFinite)&&c.volume>0));
   const volume=cells.reduce((v,c)=>v+c.volume,0);
   assert.ok(Math.abs(solid-volume)<solid*1e-7);
   checked++;
  }
 }
 assert.ok(checked>800);
});


test('the lookout tracks the incoming stone before the breach and breaks eye contact to duck',()=>{
 const shot=shots.reduce((a,b)=>a.power>b.power?a:b);
 const pose=views.watchman;
 const man=w.cast.find(a=>a.role==='guard'&&a.style==='watch'&&Math.hypot(a.p[0]-pose[0],a.p[2]-pose[2])<.57&&Math.abs(a.p[1]+1.6-pose[1])<.28);
 assert.ok(man);
 const bones=new Float32Array(count*192),P=poseWriter(bones),i=192*man.id+24;
 for(let j=0;66+j/60<shot.land-.782;j++){
  const t=66+j/60,m=motion(man,t),g=attention(man,m,t);
  assert.ok(g.follow>.97&&g.eyes>.99,t+'s');
  const target=arc(shot,shot.source,t-shot.launch);
  assert.ok(distance(g.stone,target)<1.e-6);
  P.begin(man,m.point,m.angle);
  humanPose(P,man,t,m,warning(t,m.point),[]);
  const q=P.relativePoint(2,...target);
  // The remaining angle is taken up by the pupils within the eye sockets.
  assert.ok(Math.atan2(Math.hypot(q.x,q.y-.139),q.z-.084)<.482,t+'s');
 }
 const end=attention(man,motion(man,shot.land+.242),shot.land+.242);
 assert.ok(!end.stone&&end.flinch>.68);
});

for(const platter of [true,false])test((platter?'servers support the platter':'porters support crates')+' at both wrists while standing, walking and turning',()=>{
 const bones=new Float32Array(count*192),P=poseWriter(bones);
 const actors=w.cast.filter(a=>(a.role==='maid')===platter&&(a.style==='carry'||a.carry));
 assert.ok(actors.some(a=>a.style==='route')&&(!platter||actors.some(a=>a.style==='carry')));
 let error=0;
 for(const a of actors)for(let j=0;j<loop*24;j++){
  const t=j/24,m=motion(a,t);
  P.begin(a,m.point,m.angle);humanPose(P,a,t,m,warning(t,m.point),[]);
  for(let i=0;i<2;i++){
   const load=a.id*192+14*12,wrist=a.id*192+(5+i)*12;
   const delta=[0,4,8].map(q=>{
    const k=q+load,arm=q+wrist;
    const target=bones[k+3]+(i?1:-1)*(platter?.276:.287)*bones[k]-(platter?.053:.051)*bones[k+1]-(platter?.111:.095)*bones[k+2];
    return bones[arm+3]-.291*bones[arm+1]-target;
   });
   error=Math.max(error,Math.hypot(...delta));
  }
 }
 assert.ok(error<.0001,'maximum wrist separation '+error+' metres');
});

test('the highlight control cues the actual launch, contact or hand movement',()=>{
 const check=(name,t)=>{
  const [label,start]=highlight(name);
  assert.ok(label&&start>=0&&start<loop&&t-start>1&&t-start<2,name+' lead time');
 };
 check('mortars',shots[31].launch);
 check('engine',shots[39].launch);
 check('breach',shots[39].land);
 check('moat',shots[43].land);
 check('table',moves[1][0]);check('chart',moves[1][0]);
 check('belfry',bells[7]);check('toast',30.65);
 assert.equal(w.carts[shots[31].from].mortar,true);
 assert.ok(!w.carts[shots[39].from].mortar);
 assert.ok(shots[43].water);
 assert.ok(highlight('watchman')[1]>shots[39].launch&&highlight('watchman')[1]<shots[39].land);
 assert.equal(highlight('tour')[1],0);
 assert.equal(highlight('knight'),null);
});
test('reins keep their length from a moving glove to the bit in each gallop',()=>{
 const data=new Float32Array(w.cast.length*192),pose=poseWriter(data);
 const at=(a,part,s,[x,y,z])=>[0,4,8].map(i=>{
  const j=a.id*192+12*part+i;
  return data[j+3]+s*x*data[j]+y*data[j+1]+z*data[j+2];
 });
 const mounts=w.cast.filter(a=>a.style==='gallop');
 const offsets=Array.from({length:reinSteps},(_,i)=>Math.sin((i+1)*Math.PI/reinSteps)-Math.sin(i*Math.PI/reinSteps));
 let count=0,worst=0;
 for(const a of mounts){
  const b=w.cast[a.id+1];
  assert.equal(b.style,'ride');
  assert.equal(a.band.a,b.band.a);
  for(let i=0;i<loop*24;i++){
   const t=i/24,m=motion(a,t),v=motion(b,t);
   pose.begin(a,m.point,m.angle);horsePose(pose,a,t,m);
   pose.begin(b,v.point,v.angle);humanPose(pose,b,t,v,warning(t,v.point),[]);
   for(let s of [-1,1]){
    const A=at(a,2,s,reinBit),B=at(b,s===1?6:5,s,reinGrip);
    const chord=distance(A,B),e=reinLength/chord-1;
    assert.ok(e>0&&e<.32,'invalid amount of slack');
    const h=2/Math.PI*chord*Math.sqrt(e*(1+e*(.75-.125*e)));
    const length=offsets.reduce((sum,y)=>sum+Math.hypot(chord/reinSteps,h*y),0);
    worst=Math.max(worst,Math.abs(length-reinLength));
    count++;
   }
  }
 }
 assert.ok(count>=75000&&worst<.001);
 console.log(count,'rein poses, max length error',(worst*1000).toFixed(3),'mm');
});


test('the mounted camera sees over the marching standards at every crossing',()=>{
 const data=new Float32Array(192*count),pose=poseWriter(data);
 const banners=w.cast.filter(a=>a.standard&&a.style==='march');
 const rider=w.cast.find(a=>a.style==='ride'&&a.band.a===leadHorse);
 const point=(actor,part,x,y,z)=>[0,4,8].map(i=>{
  const k=i+192*actor.id+12*part;
  return data[k+3]+x*data[k]+y*data[k+1]+z*data[k+2];
 });
 function stand(a,t){
  const m=motion(a,t);
  pose.begin(a,m.point,m.angle);humanPose(pose,a,t,m,warning(t,m.point),[]);
 }
 let clearance=Infinity,crossings=0,previous=false;
 for(let i=0;i<80*60;i++){
  const t=i/60,[x,y,z,a,b,d]=alongside(t);
  stand(rider,t);
  const [X,Y,Z]=point(rider,1,0,.29,0);
  const q=x+d*Math.cos(b)*Math.sin(a)-X,r=z+d*Math.cos(b)*Math.cos(a)-Z;
  const h=y+d*Math.sin(b)-Y,length=Math.hypot(q,r);
  let crossing=false;
  for(const flag of banners){
   const p=motion(flag,t).point;
   if(Math.hypot(p[0]-x,p[2]-z)>9)continue;
   stand(flag,t);
   for(let j=-1;j<=5;j++){
    const u=Math.max(0,j/5);
    const wind=.112*Math.sin(9*u-t*2*Math.PI*.8+flag.id)+.067*Math.sin(15*u-t*2*Math.PI*1.2+2);
    const top=j<0?2.317:2.052-.23*u+.084*u*Math.sin(6*u-t*2*Math.PI*31/80+flag.id);
    const [A,B,C]=point(flag,14,.184*u+.113*Math.sin(7*u)+wind*u,top,-1.392*u);
    const along=((A-X)*q+(C-Z)*r)/length,lat=((A-X)*r-(C-Z)*q)/length;
    if(along<=0||along>length||Math.abs(lat)>.32)continue;
    crossing=true;clearance=Math.min(clearance,Y+h*along/length-B);
   }
  }
  if(crossing&&!previous)crossings++;
  previous=crossing;
 }
 console.log(crossings,'passes by a banner, minimum sightline clearance',clearance.toFixed(3),'m');
 assert.ok(crossings>=20&&clearance>.04);
});


import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
test('the three portrait lenses hold the nearer cornea through dips and turns',()=>{
 const data=new Float32Array(count*192),writer=poseWriter(data);
 const raw=gunzipSync(readFileSync(new URL('../assets/head.bin.gz',import.meta.url)));
 const face=new Float32Array(raw.buffer,raw.byteOffset+16,raw.readUInt32LE()*9);
 const eyes=[];
 for(let i=0;i<face.length;i+=9){
  if(face[i+8]!==43||face[i+5]!==1)continue;
  if(!eyes.some(v=>v[0]===face[i]))eyes.push(face.slice(i,i+3));
 }
 assert.equal(eyes.length,2);
 for(const key of ['knight','watchman','king']){
  const mark=views[key],shoot=portrait(w,mark),pose=[];
  const actor=w.cast.find(a=>(a.role==='king'||a.style==='watch'&&a.role==='guard')&&
   Math.hypot(a.p[0]-mark[0],a.p[1]+1.6-mark[1],a.p[2]-mark[2])<.42);
  const k=actor.id*192+24;
  let eye;
  for(let j=0;j<loop*40;j++){
   const t=j/40,m=motion(actor,t),film=glass(t)[3]===key;
   if(film)pose.splice(0,6,...tour(t));
   const shift=shoot(t,pose,film);
   writer.begin(actor,m.point,m.angle);humanPose(writer,actor,t,m,warning(t,m.point),[]);
   const [x,y,z,a,b,d]=pose;
   const axis=new Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));
   const up=new Vector3(-Math.sin(a)*Math.sin(b),Math.cos(b),-Math.cos(a)*Math.sin(b));
   const right=new Vector3(Math.cos(a),0,-Math.sin(a));
   const position=new Vector3(x,y,z).addScaledVector(axis,d);
   if(!film){
    eye??=position;
    assert.ok(position.distanceTo(eye)<1e-6,'tripod shifted');
   }
   let nearest=Infinity;
   for(const [x,y,z] of eyes){
    const u=x*1.163*.906*(1+.051*Math.sin(actor.id*16.341));
    const v=y*1.16*.906+.013;
    const w=(z*1.19+.037)*.906*(1+.038*Math.cos(actor.id*6.477));
    const p=new Vector3(...[k,k+4,k+8].map(i=>data[i+3]+u*data[i]+v*data[i+1]+w*data[i+2]));
    p.sub(position);
    const distance=-p.dot(axis),height=20.25*distance/(film?glass(t)[0]:mark[6]);
    nearest=Math.min(nearest,distance);
    assert.ok(Math.abs(p.dot(up))<height*.25&&Math.abs(p.dot(right))<height*.289,[key,t,p.dot(up)/height,p.dot(right)/height].join(' '));
   }
   assert.ok(Math.abs(nearest-d-shift)<.00001,'focus missed');
  }
 }
});

import {flights,inFlight} from '../src/flight.js';
import {exposure} from '../src/optics.js';
test('the chase lens holds the burning core through each complete arc without blending across cuts',()=>{
 const find=t=>(flights.findLast(f=>mod(t,loop)>=f[0])||flights.at(-1))[1];
 for(const [start,id] of flights){
  const s=shots[id];
  for(const t of [start-.004,start,start+.004]){
   for(const ray of exposure(t,17,1/48,'flight'))assert.equal(find(ray.time),find(t));
  }
  let prev;
  for(let i=0;i<=600;i++){
   const age=s.flight*i/600,t=mod(s.launch+age,loop);
   assert.equal(find(t),id);
   const [x,y,z,a,b,d]=inFlight(t);
   const pos=new Vector3(x,y,z),axis=new Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));
   const right=new Vector3(Math.cos(a),0,-Math.sin(a)),up=axis.clone().cross(right);
   const offset=new Vector3(...arc(s,s.source,age)).sub(pos);
   const height=20.25*(d-offset.dot(axis))/views.flight[6];
   const r=Math.sqrt(s.power)*.253;
   assert.ok(Math.abs(offset.dot(up))+r<.38*height&&Math.abs(offset.dot(right))+r<.3*height);
   if(prev){
    const now=pos.clone().addScaledVector(axis,d);
    assert.ok(now.distanceTo(prev)<30*s.flight/600,'lens jumped on trajectory '+id);
   }
   prev=pos.addScaledVector(axis,d);
  }
 }
});

test('the councillor keeps both hands on the parchment from the reading to the alarm',()=>{
 const a=w.cast.find(p=>p.dispatch);
 assert.equal(a.role,'noble');
 const bones=new Float32Array(count*192),P=poseWriter(bones);
 const point=(joint,x=0,y=0,z=0)=>[0,4,8].map(offset=>{
  const k=a.id*192+joint*12+offset;
  return bones[k]*x+bones[k+1]*y+bones[k+2]*z+bones[k+3];
 });
 let lift=0,low=Infinity,slip=0;
 for(let i=0;i<loop*60;i++){
  const t=i/60,m=motion(a,t);
  P.begin(a,m.point,m.angle);
  humanPose(P,a,t,m,warning(t,m.point),[]);
  const seal=point(14,0,-.106,.011)[1];
  low=Math.min(seal,low);lift=Math.max(seal,lift);
  for(let j=0;j<2;j++){
   const wrist=point(5+j,0,-.291,0);
   const grip=point(14,(j?1:-1)*.126,-.024,-.032);
   slip=Math.max(slip,distance(wrist,grip));
  }
 }
 assert.ok(slip<.00001&&low>13.73&&lift-low>.08,JSON.stringify({slip,low,lift}));
});

test('wild grasses inherit the ground plane and leave the draw list beyond the fade',()=>{
 const g=new MeshWriter();
 const h=(x,z)=>3.3125+.25*x-.125*z;
 const pt=(x,z)=>[x,h(x,z),z];
 g.quad(pt(-8,-4),pt(-8,12),pt(8,12),pt(8,-4),0x462f19,M.grass);
 const geo=g.geometry();
 geo.userData.area='earth and shoreline';
 for(let mobile of [false,true]){
  let plants=0;
  const batches=[];
  const show=meadow({static:[geo],districts:[],basinChunks:0},(geometry,defs)=>{
   const item={geometry,defs};batches.push(item);return item;
  },mobile);
  show(new Vector3(0,4,0));
  for(let {visible,geometry,defs} of batches){
   assert.ok(visible);
   assert.equal(defs.MEADOW_RADIUS,mobile?31:49);
   const {spread,forest}=geometry.attributes;
   plants+=geometry.instanceCount;
   assert.equal(spread.itemSize,4);
   for(let i=0;i<forest.count;i++){
    assert.equal(spread.getZ(i),.25);
    assert.equal(spread.getW(i),-.125);
    const y=h(forest.getX(i),forest.getZ(i));
    assert.ok(Math.abs(y-forest.getY(i))<.00001);
   }
  }
  assert.ok(plants>64);
  show(new Vector3(-90,0,80));
  assert.ok(batches.every(b=>!b.visible));
 }
});

test('both revolving mortar carriages carry their pins and the lifting rings clear the bands',()=>{
 const carts=w.carts.map(c=>({...c,shape:c.shape.clone(),saddle:c.saddle?.clone(),fire:{...c.fire,p:c.fire.p.slice()}}));
 const models=new Map(),swing=new Map();
 const pose=fieldMotion({carts},{addSolid(geo,defs,uniforms){
  const m=new Mesh(geo);models.set(geo,m);
  if(defs.BOMBARD)swing.set(geo,uniforms.ringAngle.value);
  return m;
 }});
 const tubes=carts.filter(c=>c.mortar);
 assert.equal(tubes.length,2);
 const probe=new Vector3(),socket=probe.clone(),upper=probe.clone();
 let worst=0,clear=Infinity,checks=0,feet=Infinity;
 for(let i=0;i<loop*60;i++){
  pose(i/60,[],{load(){}});
  for(let {shape,saddle,scale} of tubes){
   const barrel=models.get(shape),bed=models.get(saddle);
   for(let side of [-1,1]){
    probe.set(.724*side,0,0).applyMatrix4(barrel.matrix);
    socket.set(.724*side,0,0).applyMatrix4(bed.matrix);
    worst=Math.max(worst,probe.distanceTo(socket));
   }
   // Use a conservative envelope of the full width of the moulding.
   // The bottom of the ring can move inwards by up to one sine arc.
   const a=swing.get(shape);
   for(let angle of [a.x,-a.y]){
    clear=Math.min(clear,scale*(.602-.0245-.546-.294*Math.max(0,Math.sin(angle))));
    checks++;
   }
   upper.set(0,-.767,0).applyMatrix4(barrel.matrix);
   feet=Math.min(feet,upper.y-(bed.position.y-.966*scale));
  }
 }
 console.log('socket drift (m)',worst,'ring clearance (m)',clear,'poses',checks);
 assert.ok(worst<1e-7&&clear>.012&&feet>.168);
});

import {contour,lipPoint} from '../src/likeness.js';
import {rimHeight,rimWidth,sipAngle} from '../src/chalice.js';
test('facial hair follows the sculpted jaw through speech without lifting at the root',()=>{
 const king=w.cast.find(a=>a.role==='king');
 const head=gunzipSync(readFileSync(new URL('../assets/head.bin.gz',import.meta.url)));
 const n=head.readUInt32LE(),ct=head.readUInt32LE(4),rows=head.readUInt32LE(12);
 const body=new Float32Array(head.buffer,head.byteOffset+16,n*9),index=new Uint16Array(head.buffer,head.byteOffset+16+36*n,ct);
 const muscle=new Uint16Array(head.buffer,head.byteOffset+16+36*n+ct*2,1024*rows*22*4);
 const scan=contour(king,body,index,muscle,1024*rows),hits=[];let miss=0;
 const jaw=()=> (...q)=>{
  const hit=scan(...q);
  if(hit)hits.push(hit);else miss++;
  return hit;
 };
 const {attributes:{position,uv,joint}}=humanModel(king,true,{jaw});
 let travel=0,roots=0,maxGap=0;
 for(let i=0;i<uv.count;i++){
  const v=uv.getY(i);
  if(joint.getX(i)!==2||v<2||v%2!==0||uv.getX(i)%1>.5)continue;
  const code=v*.5-1;
  const {shift,point}=hits[roots++],delta=[code%8-3,(code>>3)%32-21,(code>>8)-12];
  const at=[0,1,2].map(k=>(position.array[i*3+k]+position.array[i*3+k+3])*.5-(k===1?.013:0.));
  maxGap=Math.max(maxGap,Math.hypot(...at.map((q,k)=>q/.906-point[k])));
  travel=Math.max(travel,Math.hypot(...shift.map((q,k)=>q*1000-delta[k])));
 }
 assert.equal(miss,0);assert.equal(roots,hits.length);
 assert.ok(roots>2000&&travel<.87&&maxGap<.00139);
 console.log(roots,'beard roots, maximum jaw motion error',travel.toFixed(3),'mm');
});

test('the hair parts and loose curls stay rooted in the individual scalp',()=>{
 const head=gunzipSync(readFileSync(new URL('../assets/head.bin.gz',import.meta.url)));
 const n=head.readUInt32LE(),ct=head.readUInt32LE(4),rows=head.readUInt32LE(12);
 const body=new Float32Array(head.buffer,head.byteOffset+16,n*9),index=new Uint16Array(head.buffer,head.byteOffset+16+36*n,ct);
 const muscle=new Uint16Array(head.buffer,head.byteOffset+16+36*n+ct*2,1024*rows*22*4);
 for(const a of w.cast.filter(a=>a.style==='plead'||a.role==='page'&&a.style==='sleep'||a.treads&&a.lamp)){
  const scalp=contour(a,body,index,muscle,1024*rows,true);
  const misses=[],jaw=(_,hair)=>hair?(...p)=>{
   const hit=scalp(...p);
   if(!hit)misses.push(p);
   return hit;
  }:contour(a,body,index,muscle,1024*rows);
  const {attributes:{position,uv,joint}}=humanModel(a,true,{jaw});
  let roots=0,gap=0;
  const scale=a.role==='page'?.953:.906;
  for(let i=0;i<uv.count;i++){
   const v=uv.getY(i);
   if(joint.getX(i)!==2||v<2||v%2!==0||uv.getX(i)%1>.5)continue;
   const [x,y,z]=[0,1,2].map(k=>((position.array[i*3+k]+position.array[i*3+k+3])*.5-(k===1?.013:0.))/scale);
   if(y<.137)continue;
   const hit=scalp(x,y,z);
   assert.ok(hit);
   gap=Math.max(gap,distance(hit.point,[x,y,z]));roots++;
  }
  console.log(a.role,roots,'anchored scalp strands, max root depth',gap.toFixed(6));
  assert.equal(misses.length,0);assert.ok(roots>2000&&gap<.00139);
 }
});


test('the toast keeps the palm on the stem, the wine below the lip and the free hand on the table',()=>{
 const head=gunzipSync(readFileSync(new URL('../assets/head.bin.gz',import.meta.url)));
 const n=head.readUInt32LE(),ct=head.readUInt32LE(4),rows=head.readUInt32LE(12);
 const body=new Float32Array(head.buffer,head.byteOffset+16,n*9),index=new Uint16Array(head.buffer,head.byteOffset+16+36*n,ct);
 const muscle=new Uint16Array(head.buffer,head.byteOffset+16+36*n+ct*2,1024*rows*22*4);
 const bones=new Float32Array(count*192),pose=poseWriter(bones);
 let samples=0,steady=0,wrist=0,kiss=0,reached=0,overflow=0,lowest=1,palm=1;
 for(const who of w.cast.filter(a=>a.style==='eat'||a.style==='toast')){
  const a={...who,lip:lipPoint(who,contour(who,body,index,muscle,1024*rows))};
  const local=(joint,x,y,z)=>[0,4,8].map(row=>{
   const k=192*a.id+12*joint+row;
   return bones[k]*x+bones[k+1]*y+bones[k+2]*z+bones[k+3];
  });
  const eating=a.style==='eat';
  let lifted=0;
  for(let i=0;i<loop*60;i++){
   const t=i/60,m=motion(a,t);
   pose.begin(a,m.point,m.angle);
   humanPose(pose,a,t,m,warning(t,m.point),[]);
   wrist=Math.max(wrist,distance(local(6,0,-.291,0),local(14,.039*ironScale,0,-.081*ironScale)));
   const row=192*a.id+12*14+4;
   const tilt=Math.hypot(bones[row],bones[row+2])/a.size;
   if(tilt>Math.sin(a.food?.999:sipAngle)-.00001){
    const rim=local(14,0,a.food?.103:rimHeight,a.food?-.019:-rimWidth);
    kiss=Math.max(kiss,distance(rim,local(2,...a.lip)));
    reached++;lifted++;
   }
   if(!a.food){
    // Signed headroom at the lowest point of the tilted opening.
    overflow=Math.max(overflow,tilt*(rimWidth-.0028)-.022*(1+Math.sqrt(1-tilt*tilt)));
    if(eating)lowest=Math.min(lowest,local(14,0,-.08,0)[1]-.058*tilt*a.size-13.609);
   }
   if(eating){
    wrist=Math.max(wrist,distance(local(13,0,0,0),local(5,0,-.291,0)));
    const pad=local(13,-.024,-.067,.146);
    palm=Math.min(palm,pad[1]-13.609);
    if(pad[1]<13.60901&&Math.abs(pad[2]-15.803)<1.691/2)steady++;
   }
   samples++;
  }
  assert.ok(lifted>0,'missing contact for '+a.id);
 }
 console.log({samples,reached,steady,kiss,wrist,palm,lowest,overflow});
 assert.ok(samples>=115200&&steady>60000&&kiss<.00001&&wrist<.00001&&palm>-.00001&&overflow<1e-6&&lowest>.03);
});

test('the chant book and toast lenses stay clear of rising arms, heads and goblets for a full loop',()=>{
 const bones=new Float32Array(192*count),pose=poseWriter(bones);
 const hit=new Vector3(),nearest=new Vector3();
 for(const name of ['chant','toast']){
  const [x,y,z,yaw,pitch,d]=views[name],target=new Vector3(x,y,z);
  const back=new Vector3(Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw));
  const eye=target.clone().addScaledVector(back,d),ray=new Ray(eye,back.negate());
  let lens=Infinity,sight=Infinity,checks=0;
  const actors=w.cast.filter(a=>(a.style==='bless'||a.style==='eat')&&
    Math.hypot(a.p[0]-x,a.p[1]+1.1-y,a.p[2]-z)<2.46);
  assert.ok(actors.length>0);
  for(const a of actors){
   const diner=a.style==='eat',subject=diner&&Math.hypot(a.p[0]-x,a.p[2]-z)<.42;
   // The primary diner is meant to enter the focus plane. Other diners
   // and the officiant must not pass between the subject and the lens.
   const stop=subject?.43*d:d-(diner?.17:.06);
   const local=(j,y=0)=>new Vector3(...[0,4,8].map(row=>{
    const k=a.id*192+j*12+row;
    return bones[k+1]*y+bones[k+3];
   }));
   const capsule=(p,q,r)=>{
    const delta=new Line3(p,q).closestPointToPoint(eye,true,nearest).distanceTo(eye);
    lens=Math.min(lens,delta-r*a.size);
    const gap=Math.sqrt(ray.distanceSqToSegment(p,q,hit))-r*a.size;
    if(eye.distanceTo(hit)<stop){sight=Math.min(sight,gap);checks++}
   };
   for(let i=0;i<loop*60;i++){
    const t=i/60,m=motion(a,t);
    pose.begin(a,m.point,m.angle);humanPose(pose,a,t,m,warning(t,m.point),[]);
    capsule(local(2,.031),local(2,.217),.157);
    capsule(local(1,.019),local(1,.361),.204);
    for(let j=0;j<2;j++){
     const elbow=local(5+j),wrist=local(5+j,-.295);
     capsule(local(3+j),elbow,.112);
     capsule(elbow,wrist,.081);
     capsule(wrist,local(5+j,-.406),.067);
    }
    if(diner)capsule(local(14,-.069),local(14,.146),.077);
   }
  }
  console.log(name,'minimum lens and view clearances',lens.toFixed(3),sight.toFixed(3),'m');
  assert.ok(checks>100&&lens>.24&&sight>.20,name);
 }
});

