import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {events,flight,atX,Hz,seconds} from '../src/flight.js';
import {placements,v3} from '../src/math.js';
import {bassTrace,bindVibration,texturePressure,listeners,sonic,soundAt,gustAt,propagation} from '../src/response.js';
import {windTexture} from '../src/field.js';
import {makeSpectators} from '../src/spectators.js';
import {grit} from '../src/debris.js';
import {pose,compose} from '../src/camera.js';
import {shot} from '../src/edit.js';

import {soundBeds} from '../src/mixer.js';
const step=1/Hz;
const beds=soundBeds(),pcm=new Int16Array(beds.buffer,beds.byteOffset,beds.byteLength/2);
bindVibration(pcm,32000);
test('low-frequency drive tracks both stereo sources at the motion sampling rate',()=>{
 const size=2*seconds*32000;
 for(let n=0;n<2;n++){
    const track=bassTrace(pcm.subarray(n*size,(n+1)*size),32000);
    const site=listeners[n].p;
    let ab=0,xx=0,yy=0,amp=0;
    for(let k=0;k<track.length-1;k++){
       const age=k/Hz-site.sound;
       if(Math.abs(age)>1.1)continue;
       const a=track[k],b=texturePressure(age,site);
       ab+=a*b;xx+=a*a;yy+=b*b; amp=Math.max(amp,Math.abs(b));
    }
    const r=ab/Math.sqrt(xx*yy);
    console.log({station:n,bassCorrelation:round(r),peak:round(amp)});
    assert(r>.85&&amp<1.31);
 }
});
const world=(s,x,y,z)=>v3(x,y,z).applyQuaternion(s.orientation).add(s.pos);
const center=f=>world(f,.88,2.34,0);
const ray=f=>world(f,-6.78,2.32,0);
const round=v=>Number(v.toFixed(6));
test('all forces and positions form a single continuous trajectory',()=>{
 let old=flight(-step),maxError=0,peak=0;
 for(let i=0;i<=seconds*Hz;i++){
  const t=i/Hz,f=flight(t);
  const p=center(old).addScaledVector(v3(old.vx,old.vy,old.vz),step).addScaledVector(v3(old.ax,old.ay,old.az),step*step*.5);
  const next=center(f);
  maxError=Math.max(maxError,p.distanceTo(next));
  assert(Math.abs(p.x-next.x)<1e-8&&Math.abs(p.z-next.z)<1e-8);
  assert(f.x>old.x&&f.speed<sonic);
  assert(Math.abs(atX(f.x)-t)<1e-8);
  assert(Math.abs(f.vy-old.vy-step*old.ay)<1e-9);
  assert(Math.abs(f.vx-old.vx-step*old.ax)<1e-9);
  assert(Math.abs(f.vz-old.vz-step*old.az)<1e-9);
  assert(Math.abs(f.orientation.length()-1)<1e-8);
  assert(Math.abs(f.pitch-f.alpha-f.gamma)<1e-8);
  const up=f.thrust*Math.sin(f.pitch)+f.lift*Math.cos(f.gamma)*Math.cos(f.bank)-f.drag*Math.sin(f.gamma)+f.ground-1;
  assert(Math.abs(up*9.80665-f.ay)<1e-7);
  peak=Math.max(peak,f.ay);
  old=f;
 }
 console.log({peakUp:round(peak),maxStepDeviationM:round(maxError)});
 assert(maxError<.001&&peak<10);
});
test('both axles roll on the runway and leave it in order, tail clears the ground',()=>{
 assert(events.frontOff>3&&events.frontOff<events.mainsOff&&events.mainsOff<atX(0));
 let clearance=10,maxSlip=0,minY=10;
 for(let i=0;i<=seconds*Hz*2;i++){
   const t=i/(2*Hz),f=flight(t);
   assert(f.ground>=0&&f.mainLoad>=0&&f.noseLoad>=0);
   for(const [x,r,z,comp,spin,off] of [[0,.375,-1.82,f.main,f.spin,events.mainsOff],[0,.375,1.82,f.main,f.spin,events.mainsOff],[6.04,.249,0,f.nose,f.spinNose,events.frontOff]]){
     const h=world(f,x,r+comp,z).y-r;
     minY=Math.min(minY,h);
     if(t<off-step){
       assert(Math.abs(h)<.0002);
       maxSlip=Math.max(maxSlip,Math.abs(spin*r-f.vx));
     }else if(t>off+.02)assert(h>0&&comp===0);
   }
   for(const side of [-1,1]){
     clearance=Math.min(clearance,world(f,-6.85,1.702,side*1.08).y,world(f,-7.45,2.28,side*4.67).y);
   }
   assert(f.gear>=0&&f.gear<=1);
   if(t<events.mainsOff+1.45)assert(f.gear===1);
   if(t>events.mainsOff+4.6)assert(f.gear===0);
 }
 console.log({noseOff:round(events.frontOff),mainOff:round(events.mainsOff),minTailM:round(clearance),minTyreM:round(minY),maxSlip:round(maxSlip)});
 assert(minY>-.00003&&maxSlip<.001&&clearance>.7);
});
test('travel time, pitch change and later turbulent flow agree with the path',()=>{
 let worst=0;
 const points=[...listeners.map(v=>v.p),...placements.map(([x,y,z])=>propagation(x,y+1.5,z))];
 for(const p of points){
   const pos=v3(p.x,p.y,p.z);
   for(let i=0;i<90;i++){
     const now=i/6;
     const s=soundAt(now,p.x,p.y,p.z);
     const residual=Math.abs(now-s.emission-ray(flight(s.emission)).distanceTo(pos)/sonic);
     worst=Math.max(worst,residual);
     assert(s.emission<now&&s.range>1);
   }
   assert(soundAt(p.sound-1,p.x,p.y,p.z).pitch>1.1);
   assert(soundAt(p.sound+1,p.x,p.y,p.z).pitch<.95);
   assert(p.sound>p.crossing&&p.wash>p.sound+.35);
   assert(gustAt(p.wash-.01,p)===0&&gustAt(p.wash+.37,p)>.45);
   assert(Math.abs(soundAt(p.sound,p.x,p.y,p.z).emission-p.emitted)<.0003);
 }
 console.log({recorders:listeners.map(v=>[v.p.sound,v.p.wash].map(round)),maxResidualS:round(worst)});
 assert(worst<.00001);
 assert(windTexture().image.data.length===296*84*4);
});
test('independent reflexes, planted ankles, wrists and repeatable poses',()=>{
 const crowd=makeSpectators(placements);
 let ankle=0,wrist=0,steps=0;
 const direction=(p,b)=>p.clone().applyQuaternion(b.quaternion).add(b.position);
 const snapshot=t=>{crowd.update(t);return crowd.people.map(a=>a.bones.map(({quaternion,position})=>[...quaternion.toArray(),...position.toArray()]))};
 const warm=snapshot(8.51);
 const bends=[];
 for(let j=0;j<crowd.motions.length;j++){
   const {
     point:p,measure,footwork
   }=crowd.motions[j];
   if(footwork){
     steps++;
     assert(footwork.start>p.wash);
     assert(footwork.offset.length()<.33);
   }
   let reflex=0,when=0,crouch=0;
   for(let i=0;i<Hz*2;i++){
     const a=i/Hz,r=measure(p.sound+a);
     if(r.reflex>reflex){reflex=r.reflex;when=a}
     crouch=Math.max(crouch,r.crouch);
   }
   assert(reflex>.09&&when>.09&&when<.44);
   assert(measure(p.wash-.02).gust===0);
   bends.push(round(crouch));
 }
 assert(new Set(bends).size>14&&Math.max(...bends)>.23);
 for(let i=0;i<=seconds*120;i++){
    crowd.update(i/120);
    for(const [j,r] of crowd.motions.entries()){
      const sk=crowd.people[j].bones;
      for(const ch of r.legs){
        const foot=direction(ch.c,sk[ch.footIndex]);
        const fw=r.footwork;
        ankle=Math.max(ankle,direction(ch.c,sk[ch.i+1]).distanceTo(foot));
        if(fw?.stepLeg!==ch||i/120<=fw.start)assert(foot.distanceTo(ch.c)<.00001);
        else if(i/120>fw.start+fw.duration)assert(foot.distanceTo(ch.c.clone().add(fw.offset))<.00001);
        else assert(foot.y>=ch.c.y-.00001);
      }
      for(const [k,ch] of r.arms.entries())wrist=Math.max(wrist,direction(ch.c,sk[ch.i+1]).distanceTo(direction(ch.c,sk[13+k])));
    }
 }
 assert.deepEqual(snapshot(8.51),warm);
 console.log({people:crowd.people.length,steps,ankleM:round(ankle),wristM:round(wrist),mostCrouchM:Math.max(...bends)});
 assert(steps===4&&ankle<.002&&wrist<.006);
});
test('loose material rises after the local wake and never falls below the soil',()=>{
 const {n,pieces,paths}=grit();
 let maxY=0,count=0;
 assert.equal(n,pieces.length);
 for(const {idx,start,count:frames} of pieces){
   assert(start>propagation(paths[idx],0,paths[idx+2]).wash);
   assert(frames>1);
   for(let k=idx;k<idx+frames*3;k+=3){
     const y=paths[k+1];
     assert(y>=0&&Number.isFinite(paths[k]+y+paths[k+2]));
     maxY=Math.max(maxY,y);count++;
   }
 }
 console.log({particles:n,samples:count,highestM:round(maxY)});
 assert(maxY>1.2&&maxY<9);
});
test('four camera paths and orbit obey framing, ground and cut constraints',()=>{
 for(const aspect of [16/9,9/19.5,2.39]){
   const c=new PerspectiveCamera(36,aspect,.13,6600),target=v3();
   const o={manual:false,az:0,el:.15,radius:29,intro:false,zoom:1,rate:1};
   for(let mode=0;mode<4;mode++){
      for(let i=0;i<=seconds*48;i++){
        const t=i/48,f=flight(t);
        const p=compose(c,target,f,t,{...o,mode});
        assert(c.position.y>.25&&Number.isFinite(c.fov)&&p.focus>0);
        if(mode===3&&shot(t)!==shot(t-.021))assert.equal(p.shutter,0);
        if(mode===1&&t>7.08||mode===3&&shot(t)===4&&t>7.08)continue;
        const aim=world(f,1.1,2.4,0).project(c);
        assert(aim.z<1&&Math.abs(aim.x)<1&&Math.abs(aim.y)<1,JSON.stringify([aspect,mode,t,aim]));
      }
   }
   for(const t of [0,5.46,6.75,9.,14.25]){
      for(const az of [0,1.4,3.1,4.56]){
        pose(c,target,flight(t),t,{...o,mode:2,manual:true,az,el:-1.49,radius:18});
        assert(c.position.y>.4&&target.distanceTo(c.position)>17.9);
      }
   }
   for(let i=0;i<360;i++){
      pose(c,target,flight(5.75),5.75,{...o,mode:2,manual:true,az:i*Math.PI/180,el:.15});
      assert(c.position.y>0&&target.clone().project(c).length()<1);
   }
 }
});

import {bottleMotion,tripodMotion,bagSpot,drinkSpot} from '../src/turnout.js';
test('tripod resonates before wash and the loose bottle rebounds, slows and settles',()=>{
 const b=bottleMotion(),m=tripodMotion();
 let response=0,excursion=0,clearance=10;
 for(let k=0;k<=Hz*seconds;k++){
    const t=k/Hz,p=b.sampleState(t),q=m.pose(t);
    if(t<b.wind.wash)assert.equal(p.angle,0);
    assert(p.angle>=0 && p.angle<1.570797);
    assert(Number.isFinite(p.roll+q.leanX+q.yaw));
    if(t>m.p.sound&&t<m.p.wash)response=Math.max(response,Math.abs(q.pitch));
    if(t>m.p.wash)excursion=Math.max(excursion,Math.abs(q.throwX));
    for(const a of [0,.07,.14,.21,.265]){
      const x=p.x+a*Math.sin(p.angle)*b.dx,z=p.z+a*Math.sin(p.angle)*b.dz;
      const dx=Math.max(0,Math.abs(x-bagSpot[0])-.195),dz=Math.max(0,Math.abs(z-bagSpot[1])-.21);
      clearance=Math.min(clearance,Math.hypot(dx,dz)-b.r);
    }
 }
 const end=b.sampleState(15);
 console.log({hits:b.hits.map(h=>round(h.t)),travelM:round(drinkSpot[0]-end.x),clearanceM:round(clearance),maxVibration:round(response)});
 assert(clearance>.002);
 assert(b.hits.length===2 && b.hits[0].speed>b.hits[1].speed);
 assert(b.hits[0].t>b.wind.wash && response>.005 && excursion>.7);
 assert(end.v===0&&end.vr===0&&end.angle>1.57&&end.along>.42);
});

import {CylinderGeometry} from 'three';
import {squash,loadedProfile} from '../src/tyres.js';
import {waterFilm} from '../src/rain.js';
test('rubber flattens towards the ground, regains its unloaded form and crosses wet and dry intervals',()=>{
 for(const front of [false,true]){
   const r=front?.249:.375;
   const tire=new CylinderGeometry(r,r,front?.117:.242,56).rotateX(Math.PI*.5);
   const deform=loadedProfile(tire,r,false),pos=tire.attributes.position;
   const original=pos.array.slice();
   let minH=100,maxH=0,stroke=0,dry=1,wet=0;
   for(let k=0;k<Hz*5;k+=2){
      const s=flight(k/Hz);
      const strokeTotal=front?s.nose:s.main;
      const delta=squash(strokeTotal,front?s.noseLoad:s.mainLoad,front);
      const angle=s.pitch-(front?s.noseWheel:s.wheel);
      assert(delta<=strokeTotal);
      deform(angle,delta);
      let bottom=10;
      for(let i=0;i<pos.count;i++){
         const z=r-delta+Math.sin(angle)*pos.getX(i)+Math.cos(angle)*pos.getY(i);
         bottom=Math.min(z,bottom);
      }
      minH=Math.min(bottom,minH);maxH=Math.max(bottom,maxH);
      stroke=Math.max(delta,stroke);
      const film=waterFilm(s.x+(front?6.04:0),front?0:1.82);
      dry=Math.min(dry,film);wet=Math.max(wet,film);
   }
   assert(dry<.1&&wet>.95);
   assert(stroke>.007&&stroke<.033&&minH>-.000001&&maxH<.0017);
   assert.deepEqual(pos.array,original);
 }
});
test('the hat follows the head until the gust, tumbles freely, then comes to rest',()=>{
 const {people,motions}=makeSpectators(placements);
 const idx=people.findIndex(r=>r.hatFlight),rig=people[idx],motion=motions[idx];
 const {release,landed,path}=rig.hatFlight;
 const world=(bone)=>v3(0,1.71,-.039).applyQuaternion(bone.quaternion).add(bone.position)
 .multiplyScalar(rig.frame.scale.x).applyQuaternion(rig.frame.quaternion).add(rig.frame.position);
 const center=()=>world(rig.bones[18]);
 assert.ok(release>motion.point.wash&&landed>release+.46);
 const apex=Math.max(...path.map(f=>f.p.y));
 assert.ok(apex>2.12&&apex<4.4);
 motion.update(release-.04,release-.04);
 assert.ok(center().distanceTo(world(rig.bones[2]))<1e-7);
 let fastest=0;
 for(let i=0;i<path.length;i++){
    const {p,r,clear}=path[i],t=release+i/Hz;
    assert.ok(p.y>=clear-1e-6);
    assert.ok(Math.abs(r.lengthSq()-1)<1e-6);
    motion.update(t,t);
    if(i>0)fastest=Math.max(fastest,path[i-1].p.distanceTo(p)*Hz);
    else assert.ok(p.distanceTo(world(rig.bones[2]))<1e-6);
    assert.ok(center().distanceTo(p)<1e-6);
    if(t>release+.114&&t<release+.52)assert.ok(center().distanceTo(world(rig.bones[2]))>.21);
 }
 assert.ok(path.at(-1).p.distanceTo(path.at(-240).p)<.00001);
 assert.ok(fastest<21);
 console.log({release:round(release),landed:round(landed),apexM:round(apex),speed:round(fastest)});
});

import {wheelPrint,filmResponse} from '../src/puddles.js';
test('the pavement remembers tyre contacts only where they carried weight',()=>{
 const film=filmResponse().image;
 assert.equal(film.width*film.height*4,film.data.length);
 let total=0,worst=0;
 for(let t=0;t<7.25;t+=1/120)for(const nose of [true,false]){
    const f=flight(t);
    const x=world(f,nose?6.04:0,nose?.249+f.nose:.375+f.main,0).x;
    const patch=wheelPrint(x);
    const load=nose?patch.small:patch.load;
    const lifted=nose?events.frontOff:events.mainsOff;
    const moment=nose?patch.front:patch.main;
    worst=Math.max(worst,Math.abs(moment-t));
    if(t<lifted-.14)assert(load>0);
    if(t>lifted+.012)assert.equal(load,0);
    if(t<lifted-.01)assert(patch.front<patch.main);
    total++;
 }
 assert(worst<.001);
 console.log({imprints:total,worstTimeError:worst});
});

test('handheld exposure, focus, sensor sweep and distant depth remain bounded across edits',()=>{
 const c=new PerspectiveCamera(35,16/9,.13,6600),target=v3();
 let peak=0,recovery=0;
 for(const mode of [0,1,2,3]){
   const options={mode,manual:false,zoom:1,rate:1,intro:false,reduced:false};
   for(let i=0;i<seconds*120;i++){
      const t=i/120,f=flight(t);
      const p=compose(c,target,f,t,options);
      assert.ok(p.focus>1&&p.focus<1300);
      assert.ok(Number.isFinite(p.gain)&&p.gain>=0&&p.gain<2);
      assert.ok(c.near>.1&&c.near<target.distanceTo(c.position)*.1);
      if(mode===1&&t>=12.7){
        const img=target.clone().project(c);
        assert.ok(Math.abs(img.x)<.45&&Math.abs(img.y)<.45);
      }
      if(t>14.55&&mode<2)assert.ok(c.near>32);
      if(mode===2)assert.equal(p.readout,0);
      const shear=Math.max(...p.top.elements.map((v,k)=>Math.abs(v-(k%4===0?1:0))));
      assert.ok(shear<.057);
      if(mode===1&&Math.abs(t-7)<.175)peak=Math.max(peak,shear);
      if(mode===1&&t>9.3&&t<10.1)recovery=Math.max(recovery,shear);
      if(i%41===0){
         const stopped=compose(c,target,f,t,{...options,freeze:true});
         assert.equal(stopped.readout,0);assert.equal(stopped.shutter,0);
         const calm=compose(c,target,f,t,{...options,reduced:true});
         assert.equal(calm.readout,0);
      }
   }
 }
 assert.ok(peak>.015&&recovery<peak);
 console.log({peakSweep:peak,settled:recovery});
});

import {occupant} from '../src/occupant.js';
test('the pilot settles with the airframe and tyre impulses stop after liftoff',()=>{
 const pose=occupant();let road=0,after=0,sink=0;
 for(let k=0;k<=Hz*seconds;k++){
   const t=k/Hz,r=pose(t);
   if(t<events.frontOff)road=Math.max(road,Math.abs(r.road));
   if(t>events.mainsOff+.47)after=Math.max(after,Math.abs(r.road));
   if(t>events.mainsOff)sink=Math.max(sink,-r.sink);
   assert.ok(Math.abs(r.sink-r.shoulder)<.029&&Math.abs(r.twist)<.41);
 }
 assert.ok(road>.21&&after<.0002);
 assert.ok(sink>.012&&sink<.034);
 console.log({peakDeflection:sink,road,air:after});
});

import {movingContacts} from '../src/obstacles.js';
import {leafTrajectories} from '../src/litter.js';
test('straw follows the wake and ground, with obstacles sampled from the animated shoe and shoulder positions',()=>{
 const actors=makeSpectators(placements),contacts=movingContacts(actors);
 let k=0;
 for(let i=13;i<18;i++){
   const rig=actors.people[i],foot=rig.footwork;
   if(!foot)continue;
   const p=contacts.steps[k++];
   assert(Math.abs(p.z-(foot.start+foot.duration))<1e-6);
   actors.update(p.z);
   const b=rig.bones[foot.stepLeg.footIndex],c=foot.stepLeg.c,frame=rig.frame;
   const actual=v3(c.x,.006,c.z-.068).applyQuaternion(b.quaternion).add(b.position)
     .multiplyScalar(frame.scale.x).applyQuaternion(frame.quaternion).add(frame.position);
   assert(Math.hypot(actual.x-p.x,actual.z-p.y)<.001);
 }
 assert.equal(k,4);
 for(let tick=0;tick<241;tick++){
    contacts.sample(7+tick/60);
    actors.update(7+tick/60);
    contacts.torsos.forEach((s,index)=>{
      const {bones,frame}=actors.people[13+index],head=bones[2];
      const crown=v3(0,1.674,-.041).applyQuaternion(head.quaternion).add(head.position)
        .multiplyScalar(frame.scale.x).applyQuaternion(frame.quaternion).add(frame.position);
      assert(Math.abs(s.z-crown.y-.12)<.0001);
      assert(s.z>.9&&s.z<2.05&&s.w>.26);
    });
 }
 const [x,z]=bagSpot,bounced={};
 assert(contacts.deflect(8.7,x+.14,.13,z,-3.,0.,0.,.012,bounced));
 assert(bounced.vx>0&&bounced.x>x+.151);
 const leaves=leafTrajectories(4272,contacts);
 let lifted=0,high=0,height=0;
 for(const {data,t0,first} of leaves){
   if(first!=null)assert(first>t0+.058);
   let top=0;
   for(let j=0;j<data.length;j+=6){
      assert(data[j+1]>=.001&&Number.isFinite(data[j]+data[j+2]+data[j+3]+data[j+4]+data[j+5]));
      top=Math.max(top,data[j+1]);
   }
   if(top>.035)lifted++;
   if(top>.65)high++;
   height=Math.max(height,top);
   assert(data.at(-5)<.016);
 }
 const leafResponses=contacts.hits-1;
 assert(lifted>55&&lifted<leaves.length&&high>5&&height<4&&leafResponses>5);
 const pieces=grit(91558,contacts);
 let peak=0;
 for(const {idx,count} of pieces.pieces){
   for(let k=idx;k<idx+count*3;k+=3){
      const y=pieces.paths[k+1];
      assert(y>=0&&Number.isFinite(pieces.paths[k]+y+pieces.paths[k+2]));
      peak=Math.max(peak,y);
   }
 }
 console.log({lifted,aboveKnees:high,height,leafResponses,gritResponses:contacts.hits-1-leafResponses});
 assert(peak<6&&contacts.hits-1>leafResponses);
});

import {crossSections} from '../src/condensation.js';
import {wingStations} from '../src/planform.js';
import {DataUtils} from 'three';
test('volume cross-sections track the wing in spite of quantization',()=>{
 const texture=crossSections();
 const {width,data}=texture.image;
 for(const [i,v] of wingStations.entries())if(i>=2){
   const x=(width-1)*v[0]/7.1,j=Math.floor(x),f=x-j;
   for(let k=0;k<4;k++){
      const value=n=>DataUtils.fromHalfFloat(data[Math.min(width-1,n)*4+k]);
      const a=value(j)*(1-f)+value(j+1)*f;
      assert(Math.abs(a-v[k+1])<.013);
   }
 }
 texture.dispose();
});
test('facial reactions, bends and wind stay local and reversible through time',()=>{
 const actors=makeSpectators(placements);
 for(const [i,actor] of actors.people.entries()){
    const {point:p,update}=actors.motions[i],{folds,facePose,cloth}=actor.body.material.userData;
    const state=t=>{
       update(t,t);
       return [...folds.toArray(),...facePose.toArray(),...cloth.toArray()];
    };
    const onset=state(p.sound);
    assert(onset.every(Number.isFinite));
    let lid=0,wind=0;
    for(let j=0;j<240;j++){
      state(p.sound+j/240);
      if(j<89)lid=Math.max(lid,facePose.x);
      assert(facePose.x>=0&&facePose.x<=1&&facePose.y>=0&&facePose.y<=1);
      if(p.sound+j/240<p.wash-.005)assert(folds.w<.001);
    }
    for(let j=0;j<120;j++){
      state(p.wash+j/120);
      wind=Math.max(wind,folds.w);
    }
    assert(lid>.88&&wind>.41);
    assert.deepEqual(state(p.sound),onset);
 }
});
