import * as T from 'three';
import sculpt from '../../public/cabin/grip.bin';
import {Parts,pose,V,TAU,clamp,mix,grid,group,corners,ease} from './shapes.js';
import {F} from './finish.js';
import {key} from './legends.js';
import {WHEEL,ANGLE} from './shell.js';
import {radius,roll,grip,rimU,rimV,rimPoint as profile} from './grip.js';

const anchor=(s)=>V(s*radius*Math.cos(grip(s)),radius*Math.sin(grip(s)),0);
function buildWheel(p,{rim}){
  const count=(rimU+1)*(rimV+1);
  for(let j=0;j<4;j++){
    const angle=j*TAU/4-TAU/8;
    const tape=grid(rimU,rimV,(u,v)=>profile(angle+v*TAU*.25,u*TAU),true,true);
    tape.setAttribute('ao',new T.BufferAttribute(rim.subarray(j*count,(j+1)*count),1,true));
    p.add(tape,j%2===0?F.perforated:F.rim);
    p.pipe(F.void,Array.from({length:18},(_,k)=>profile(angle,.01+TAU*k/18,.0005)),.00083,24,5,true);
    p.pipe(F.thread,Array.from({length:18},(_,k)=>profile(angle+.017,.01+TAU*k/18,.0002)),.00037,24,5,true);
  }
  p.pipe(F.void,Array.from({length:124},(_,i)=>profile(i/124*TAU,2.68,.0006)),.00108,128,5,true);
  p.pipe(F.thread,Array.from({length:124},(_,i)=>profile(i/124*TAU,2.52,.0006)),.00056,128,5,true);
  for(let i=0;i<181;i++){
    p.add(grid(1,1,(u,v)=>profile((i+.7*u)/181*TAU,2.68+(u-.5)*.28+(v-.5)*.055,.00111)),F.thread);
  }
  // Back shell, silver horseshoe, switch pods, centre and horn.
  p.drum(F.rubber,0,-.006,-.040,.059,.057,.059,Math.PI/2,0,0,52);
  p.box(F.black,0,-.021,-.016,.338,.057,.043,.024,.012);
  p.box(F.black,0,-.108,-.018,.058,.139,.043,.024,.011);
  for(const s of [-1,1]){
    p.box(F.gun,.105*s,-.023,-.001,.128,.061,.028,.022,.009,0,.06*s,.077*s,5);
    p.box(F.gloss,.111*s,-.022,.006,.102,.052,.021,.018,.006,0,.06*s,.075*s,5);
    p.pipe(F.satin,[[.154*s,.008,.010],[.096*s,.004,.014],[.049*s,-.007,.017],[.038*s,-.092,.005],[.022*s,-.15,-.001],[.016*s,-.16,.001]],.0052,25,9);
    p.pipe(F.nickel,[[.147*s,-.058,.003],[.071*s,-.066,.002],[.035*s,-.094,.003]],.003,12);
    p.local(pose(.109*s,-.014,.019,0,.06*s,.072*s),a=>{
      const icons=s<0?['speed','lane','distance']:['voice','answer','music'];
      const ends=s<0?['SET','RES']:['back','forward'];
      for(let j=-1;j<=1;j++)a.box(key(icons[j+1]),.020*j,0,0,.0194,.014,.006,.0022,.0011);
      a.box(F.gun,0,-.017,.000,.021,.015,.009,.003);
      for(let k=-3;k<=3;k++)a.box(F.nickel,.00285*k,-.017,.0048,.0012,.012,.002,.00047);
      for(const k of [-1,1])a.box(key(ends[k<0?0:1]),.021*k,-.017,.000,.018,.014,.005,.0022,.0011);
    });
    p.box(F.nickel,.141*s,.012,-.068,.031,.125,.012,.011,.004,.24,0,-.16*s,5);
    p.box(F.void,.138*s,.059,-.049,.013,.002,.002);
    if(s>0)p.box(F.void,.138*s,.059,-.049,.0018,.013,.002);
  }
  p.box(F.gun,0,-.008,.012,.161,.146,.041,.058,.015,0,0,0,9);
  p.box(F.black,0,-.008,.021,.155,.141,.043,.056,.018,0,0,0,9);
  // Two rows of fine saddle stitching follow the crown of the airbag cover.
  const contour=corners(.128,.115,.043,12);
  const seam=new T.CatmullRomCurve3(contour.map(([x,y])=>V(x,y-.008,.0421)),true);
  p.pipe(F.rubber,seam,.00105,106,5,true);
  for(let i=0;i<104;i++){
    const a=seam.getPointAt(i/104),b=seam.getPointAt((i+.69)/104);
    a.z+=.00099;b.z+=.00099;
    p.rod([0x806950,.76],a.toArray(),b.toArray(),.00039,.00039,4);
  }
  p.box(key('AIR BAG',F.black),0,-.051,.0426,.034,.009,.001,.0012,.0004);
  for(const s of [-1,1])p.box(key('horn',F.black),.053*s,-.002,.04255,.012,.012,.001,.001,.00035);
  // A faceted compass needle set in a small enamel recess.
  p.box(F.gun,0,.002,.043,.037,.076,.005,.017,.002,0,0,0,10);
  p.box(F.satin,0,.002,.045,.034,.073,.005,.016,.002,0,0,0,10);
  p.box([0x10171e,.181,.36],0,.002,.047,.030,.069,.005,.014,.002,0,0,0,10);
  for(const i of [-1,1])for(const j of [-1,1]){
    const h=.029*i;
    p.add(grid(1,1,(u,v)=>[.009*j*u*(1-v),.002+v*h,.050+.003*(1-v)*(1-u)],i*j<0),i===j?F.chrome:F.nickel);
    p.add(grid(1,1,(u,v)=>[.013*j*u,.002+.004*i*v*(1-u),.050+.003*(1-u)*(1-v)],i*j<0),i===j?F.gun:F.satin);
  }
}

function decodeGrip(){
  const raw=atob(sculpt.slice(sculpt.indexOf(',')+1));
  const bytes=Uint8Array.from(raw,u=>u.charCodeAt(0)),view=new DataView(bytes.buffer);
  const n=view.getUint32(0,true),count=view.getUint32(4,true);
  return {view,n,count,rim:bytes.subarray(8+n*11+count*2)};
}
function handMesh(s,{view,n,count}){
  const position=new Float32Array(n*3),normal=new Float32Array(n*3),ao=new Float32Array(n),rgb=new Float32Array(n*3);
  const index=new Uint16Array(count),uv=new Float32Array(n*2);
  for(let i=0;i<n;i++){
    const base=8+i*11;
    const warmth=view.getUint8(base+10)/255;
    for(let j=0;j<3;j++){
      const dir=j?1:s;
      position[i*3+j]=dir*view.getInt16(base+j*2,true)/130000;
      normal[i*3+j]=dir*view.getInt8(base+6+j)/127;
    }
    const x=position[i*3]*s*1000,y=position[i*3+1]*1000,z=position[i*3+2]*1000;
    uv[i*2]=(x+.09*z+60)/128;
    uv[i*2+1]=(y-.255*z+144)/208;
    const arc=(-.019*(x+1)-.017*(y+14)+.034*(z-57))/.0425;
    const shade=s<0?.45+.55*ease(9,23,Math.abs(arc-35.7)):.48+.52*ease(47,25,arc);
    ao[i]=view.getUint8(base+9)/255*mix(1,shade,ease(26,53,z));
    rgb[3*i]=1.+.124*warmth;rgb[3*i+1]=1.-.119*warmth;rgb[3*i+2]=1.-.082*warmth;
  }
  for(let i=0;i<count;i++)index[i]=view.getUint16(8+n*11+i*2,true);
  if(s<0)for(let i=0;i<count;i+=3){const b=index[i+1];index[i+1]=index[i+2];index[i+2]=b;}
  const g=new T.BufferGeometry();
  for(const [key,attr] of Object.entries({position,normal,ao,color:rgb})){
    g.setAttribute(key,new T.BufferAttribute(attr,key==='ao'?1:3));
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setIndex(new T.BufferAttribute(index,1));return g;
}
function hand(p,s,data) {
  const O=anchor(s),xf=pose(O.x,O.y,O.z,0,0,s*grip(s)).multiply(new T.Matrix4().makeRotationY(s*roll));
  const g=handMesh(s,data),offset=p.p.length/3;
  const start=V(-s*.003,-.016,.058),end=V(-s*.009,-.043,.091);
  const tangent=end.clone().sub(start).normalize(),pt=V(),axis=V();
  // Skinning is local to the carpal joint. The fingers stay planted on
  // the rim, while the end of the wrist follows the projected elbow.
  const weights=[],indexes=[],firstFlex=-.015,span=.059;
  for(let i=0;i<g.attributes.position.count;i++){
    pt.fromBufferAttribute(g.attributes.position,i);
    const weight=ease(.046,.063,pt.z)*clamp((axis.subVectors(pt,start).dot(tangent)-firstFlex)/span);
    if(weight>.0001){indexes.push(i+offset);weights.push(weight);}
  }
  p.local(xf,a=>a.add(g,F.skin));
  const hinge=start.applyMatrix4(xf),wrist=end.applyMatrix4(xf);
  tangent.transformDirection(xf);
  const rest=wrist.clone().sub(hinge);
  const first=indexes[0]*3,last=3*indexes.at(-1)+3;
  const basis=Float32Array.from(p.p.slice(first,last));
  const normals=Float32Array.from(p.n.slice(first,last));
  const turn=new T.Quaternion(),blend=new T.Quaternion(),prev=new T.Quaternion(0,1,0,0),result=V();
  const normal=V(),identity=new T.Quaternion(),turnAxis=V(),side=V();
  const radial=V(),underside=V(),toWrist=V();
  const curvature=Array.from({length:49},()=>V());
  function bend(elbow){
    axis.subVectors(elbow,hinge).normalize();
    turn.setFromUnitVectors(tangent,axis);
    turn.slerp(identity,.295);
    turnAxis.set(turn.x,turn.y,turn.z).normalize();
    side.crossVectors(turnAxis,tangent);
    return Math.max(.00001,2*Math.acos(clamp(turn.w,-1,1)));
  }
  // The two-link arm solver needs the new wrist before the elbow is
  // settled. Predict this one point without reskinning the entire hand.
  function predict(elbow){
    const a=bend(elbow),r=span/a,t=firstFlex+span;
    return result.copy(rest).applyQuaternion(turn).add(hinge)
      .addScaledVector(tangent,firstFlex+r*Math.sin(a)-Math.cos(a)*t)
      .addScaledVector(side,r*(1-Math.cos(a))-Math.sin(a)*t);
  }
  function deform(elbow,geo){
    const total=bend(elbow);
    // Keep some natural bend at the cuff. Quantizing very small angular
    // changes avoids uploading the hand geometry on every small vibration.
    if(1-Math.abs(prev.dot(turn))>1.65e-6){
      prev.copy(turn);
      // Integrate the turning tangent along a curved wrist rather than
      // collapsing the inside edge around one sharp hinge.
      const radius=span/total;
      for(let j=0;j<curvature.length;j++){
        const k=j/48,a=total*k,t=firstFlex+span*k;
        const x=firstFlex+radius*Math.sin(a)-Math.cos(a)*t;
        const y=radius*(1-Math.cos(a))-Math.sin(a)*t;
        curvature[j].copy(tangent).multiplyScalar(x).addScaledVector(side,y);
      }
      const {position:n,normal:b}=geo.attributes;
      result.copy(rest).applyQuaternion(prev).add(hinge).add(curvature[48]);
      underside.subVectors(result,elbow).normalize();
      for(let i=0;i<indexes.length;i++){
        const k=indexes[i],a=weights[i],j=k*3-first;
        blend.set(turn.x*a,turn.y*a,turn.z*a,1+(turn.w-1)*a).normalize();
        pt.fromArray(basis,j).sub(hinge).applyQuaternion(blend).add(hinge).add(curvature[Math.round(a*48)]);
        normal.fromArray(normals,j).applyQuaternion(blend);
        if(s<0){
          // A rigid bracelet lightly compresses the tissue under its edge.
          const axial=toWrist.subVectors(pt,result).dot(underside);
          const nearBand=Math.abs(axial-.011);
          if(a>.26&&nearBand<.041){
            radial.copy(toWrist).addScaledVector(underside,-axial);
            const r=radial.length();
            const free=Math.max(0,nearBand-.0083);
            const cap=.0291+.505*free+15.4*free*free;
            if(r>cap-.0041){
              const dist=(r-cap)/.0041;
              const tissue=ease(.26,.72,a)*ease(.057,.043,r);
              const tightness=ease(-1,1,dist)*tissue;
              radial.divideScalar(r);
              pt.addScaledVector(radial,-tissue*(Math.max(0,r-cap)+.001025*Math.max(0,1-Math.abs(dist))**2));
              if(free>0)radial.addScaledVector(underside,-Math.sign(axial-.011)*(.505+30.8*free)).normalize();
              normal.lerp(radial,.85*tightness).normalize();
            }
          }
        }
        // Taper the hidden end of the carpus into the cloth-covered
        // forearm. Measure along the live radius/ulna axis, even at lock.
        if(a>.35){
          const along=toWrist.subVectors(pt,result).dot(underside);
          if(along<.008){
            radial.copy(toWrist).addScaledVector(underside,-along);
            const r=radial.length(),cap=.0288+.003*ease(-.012,.008,along);
            if(r>cap){
              const blend=ease(.35,.79,a)*ease(.008,-.005,along);
              radial.divideScalar(r);
              pt.addScaledVector(radial,(cap-r)*blend);
              normal.lerp(radial,blend*ease(0,.006,r-cap)).normalize();
            }
          }
        }
        n.setXYZ(k,pt.x,pt.y,pt.z);b.setXYZ(k,normal.x,normal.y,normal.z);
      }
      n.addUpdateRange(first,last-first);b.addUpdateRange(first,last-first);
      n.needsUpdate=true;b.needsUpdate=true;
    }
    return result.copy(rest).applyQuaternion(prev).add(hinge).add(curvature[48]);
  }
  return {wrist,deform,predict};
}

function sleeve(p,s){
  const cuff=s<0?.926:.947;
  const cloth=(u,v,lip=0)=>{
    const angle=TAU*u,phase=angle*3+v*4;
    const fold=.0043*Math.sin(v*33+1.27*Math.sin(phase)+v*v*3.9)+.0021*Math.cos(6*angle+5.2*v)+.0018*Math.cos(12*angle+v*15);
    const wrinkle=.0022*Math.sin(v*29+Math.cos(angle*4.)+Math.sin(phase)*.42);
    // Gather the surplus fabric against the cuff. Each fold has a soft
    // crown and a compressed lip, with a separate line of tension.
    const gather=(at,tilt,width)=>{
      const t=(v-at-tilt*Math.cos(angle+s*.47)-.018*Math.cos(angle*3+s*.6))/width;
      return Math.exp(-t*t)-.63*Math.exp(-((t-.99)**2)*2.1);
    };
    const folds=.0051*gather(.849,.027,.038)+.0049*gather(.738,-.046,.051)+.0039*gather(.611,.047,.067);
    const r=mix(.062,.040,v)+(fold*(1.07-.4*v)+wrinkle+folds)*ease(.978,.859,v)+lip;
    return [r*Math.cos(angle),r*.92*Math.sin(angle),v*(cuff+.046)-.075];
  };
  p.add(grid(40,68,(u,v)=>cloth(u,v),true,true),F.canvas);
  for(const i of [-1,1]){
    const path=Array.from({length:54},(_,j)=>cloth(.217+.017*s+.021*Math.sin(j*.051)+i*.007,j/53,.00078));
    p.pipe(i===1?F.trim:[0x494442,.69],path,.00114,56,5);
  }
  const lip=(u,v)=>{
    const a=TAU*u;
    const bend=.00187*Math.sin(3*a+1.8*v)+.00148*Math.cos(6*a-2.3*v)+.00099*Math.cos(a*9.+v*1.87);
    const radius=.0387+.0071*(1.-v)+.00143*Math.sin(8*v+Math.sin(3*a))+bend;
    return [Math.cos(a)*radius,Math.sin(a)*radius,cuff-.057+v*.113+.0042*v*Math.cos(2*a+.6)];
  };
  p.add(grid(48,21,lip,true,true),F.canvas);
  const rib=(v,f,r)=>p.pipe(f,Array.from({length:36},(_,i)=>lip(i/36,v)),r,40,5,true);
  rib(0,F.canvas,.0026);rib(.082,[0x695748,.67],.00049);
  for(let i=0;i<3;i++)rib(.893+i*.042,F.canvas,.00074);
  p.drum(F.trim,0,0,cuff-.056,.046,.047,.011,Math.PI/2);
  p.drum(F.skin,0,0,.909,.030,.032,.138,Math.PI/2);
  p.add(grid(48,4,(u,v)=>{
    const [x,y,z]=lip(u,1);
    return [x*(1-.309*v),y*(1-.309*v),z-v*v*.034];
  },false,true),F.black);
}

function watch(parent,material){
  const p=new Parts('Brushed steel automatic watch');
  const steel=F.steel,dial=[0x122438,.164,.37,12];
  // A watch is rigid, so it has its own transform rather than stretching
  // the case as the sleeve telescopes during a large steering input.
  p.drum([0x39383b,.458,.38,48],0,0,0,.0324,.0324,.0195,Math.PI/2,0,0,42);
  const links=24;
  for(let i=2;i<links-1;i++){
    const a=i*TAU/links,b=(i-.44)*TAU/links;
    const start=p.p.length;
    p.local(pose(-.034*Math.sin(a),.034*Math.cos(a),0,0,0,a),q=>{
      for(const dir of [-1,1]){
        q.box(steel,0,.0008,.0082*dir,.00835,.0047,.0057,.0014,.0011,0,0,0,4);
        q.box([0x979899,.243,.928,48],0,.00125,.00516*dir,.00771,.0044,.00109,.0004,.00036);
      }
    });
    p.local(pose(-.034*Math.sin(b),.034*Math.cos(b),0,0,0,b),q=>{
      q.box([0x827e74,.17,.92,48],0,.0007,0,.00831,.00425,.00967,.00166,.0011,0,0,0,4);
      q.box([0xabb5c4,.154,.974,48],0,.0017,0,.00675,.00256,.00876,.00124,.00095);
    });
    // Each link has a shallow crown. Its normal continues to turn between
    // adjacent hinges so the glint can move smoothly across a broad face.
    for(let j=start;j<p.p.length;j+=3){
      const axis=Math.abs(p.p[j+2])>.0047?a:b;
      const x=p.p[j]*Math.cos(axis)+p.p[j+1]*Math.sin(axis);
      const turn=-x/.028,cs=Math.cos(turn),sn=Math.sin(turn);
      p.p[j]+=Math.sin(axis)*x*x/.056;
      p.p[j+1]-=Math.cos(axis)*x*x/.056;
      const nx=p.n[j],ny=p.n[j+1];
      p.n[j]=cs*nx-sn*ny;p.n[j+1]=sn*nx+cs*ny;
    }
  }
  for(let j=2;j<p.p.length;j+=3)p.p[j]*=.909;
  for(const side of [-1,1]){
    p.box(steel,.008*side,.029,0,.009,.010,.039,.003,.003);
    p.box(F.chrome,.012*side,.035,0,.001,.0016,.038);
  }
  p.drum(steel,0,.033,0,.0238,.0248,.010,0,0,0,56);
  p.ring(F.gun,0,.0376,0,.0234,.0017,Math.PI/2,0,0,64,7);
  p.ring(F.chrome,0,.0385,0,.0216,.0011,Math.PI/2,0,0,64,7);
  p.drum(dial,0,.037,0,.021,.021,.004,0,0,0,56);
  p.drum(F.gold,0,.0397,0,.00124,.00132,.0014,0,0,0,14);
  p.drum(F.trim,0,.0405,0,.00055,.00062,.00045,0,0,0,12);
  p.ring(F.gold,0,.039,0,.0197,.00049,Math.PI/2,0,0,64,5);
  p.ring(F.gun,0,.039,0,.0151,.00023,Math.PI/2,0,0,48,4);
  p.drum(F.nickel,.024,.034,0,.0038,.0038,.006,0,0,Math.PI/2,20);
  for(let i=0;i<60;i++){
    const a=i*TAU/60,major=i%5===0,r=major?.0176:.0186;
    p.box(major?F.ivory:F.satin,r*Math.sin(a),.0394,r*Math.cos(a),major?.00124:.00031,.00063,major?.0033:.00135,0,0,0,a);
    if(major)p.box(F.gold,.0179*Math.sin(a),.03986,.0179*Math.cos(a),.00049,.00035,.00264,0,0,0,a);
  }
  for(const s of [-1,1])p.box(F.ivory,s*.0017,.0395,.0176,.00069,.0007,.0036);
  return p.finish(parent,material);
}
function upperArm(parent,material,s){
  const p=new Parts(s<0?'Left upper arm':'Right upper arm');
  const cloth=(u,v)=>{
    const a=TAU*u,t=v*1.266-.153;
    const end=1.-clamp((Math.abs(t-.5)-.411)/.275)**2;
    const ridges=.0047*Math.sin(33*v+1.63*Math.cos(a*3+7*v))+.0031*Math.cos(a*6+v*11)+.0021*Math.sin(a*3+v*31);
    const r=(.067+.008*v+ridges)*Math.sqrt(Math.max(.0001,end));
    return [Math.cos(a)*r,Math.sin(a)*r,t];
  };
  p.add(grid(32,37,cloth,false,true),F.canvas);
  for(const k of [-1,1])p.pipe(k===1?F.trim:[0x544c41,.67],Array.from({length:26},(_,i)=>cloth(.473+.008*k+.014*s*Math.sin(i*.25),.061+i*.035)),.0011,29,4);
  p.ball(F.canvas,0,0,0,.065,.065,.192,0,0,0,20);
  p.ball(F.canvas,0,0,1,.073,.073,.211,0,0,0,20);
  return p.finish(parent,material);
}
function arm(parent,material,s,joint){
  const p=new Parts(s<0?'Left sleeve':'Right sleeve');sleeve(p,s);
  const m=p.finish(parent,material),upper=upperArm(parent,material,s);
  const shoulder=V(-.407+s*.198,1.094,.081),elbow=V(),force=V(),line=V(),radial=V();
  const upperLength=.342,forearm=.322;
  // Intersect two spheres centred on the shoulder and the wrist. The
  // pole vector picks the lower, outward-facing elbow from that circle.
  function reach(pt){
    line.subVectors(pt,shoulder);
    const d=clamp(line.length(),.035,upperLength+forearm);
    line.normalize();
    const along=(d*d+upperLength*upperLength-forearm*forearm)/(2*d);
    const spread=Math.sqrt(Math.max(0,upperLength*upperLength-along*along));
    radial.copy(force).projectOnPlane(line).normalize();
    elbow.copy(shoulder).addScaledVector(line,along).addScaledVector(radial,spread);
  }
  const clock=s<0?watch(parent,material):null;
  const x=V(),y=V(),z=V(),basis=new T.Matrix4(),toEye=V(.04,.72,.73);
  const rest=V(),local=V(),strap=new T.Quaternion().setFromAxisAngle(V(0,0,1),-.617);
  if(clock)clock.scale.setScalar(.914);
  return (pivot,inverse,geometry,state)=>{
    rest.copy(joint.wrist).applyMatrix4(pivot);
    // The grip stays planted. Lateral load, forearm inertia and breathing
    // move the elbow along the circle while retaining both bone lengths.
    const {player:driver,time:t}=state;
    const fatigue=(driver.quake||0)*.036+(driver.hit||0)*.063;
    force.set(s<0?-.626:.49,-1,-.116);
    force.x+=clamp(-(driver.ax||0)*.0093,-.10,.10)+fatigue*Math.sin(t*22.4+s*.66)+.014*Math.cos(t*2.14+s*.37);
    force.y+=clamp(-(driver.ay||0)*.0042,-.069,.069)+.024*Math.sin(t*2.24+s*.2);
    force.z+=clamp((driver.az||0)*.0081,-.11,.11)+fatigue*Math.cos(t*17.24+s*.56);
    reach(rest);
    for(let i=0;i<2;i++)reach(joint.predict(local.copy(elbow).applyMatrix4(inverse)).applyMatrix4(pivot));
    const pt=joint.deform(local.copy(elbow).applyMatrix4(inverse),geometry).applyMatrix4(pivot);
    z.subVectors(shoulder,elbow);
    upper.position.copy(elbow);upper.scale.z=z.length();
    z.normalize();x.set(1,0,0).projectOnPlane(z).normalize();y.crossVectors(z,x);
    basis.makeBasis(x,y,z);upper.quaternion.setFromRotationMatrix(basis);
    z.subVectors(pt,elbow);
    m.position.copy(elbow);m.scale.z=Math.max(.12,z.length());
    z.normalize();x.crossVectors(toEye,z).normalize();y.crossVectors(z,x);
    basis.makeBasis(x,y,z);m.quaternion.setFromRotationMatrix(basis);
    if(clock){
      clock.position.copy(pt).addScaledVector(z,.011);
      clock.quaternion.copy(m.quaternion).multiply(strap);
    }
  };
}

export function driver(parent,material){
  const pivot=group(parent,WHEEL.x,WHEEL.y,WHEEL.z,ANGLE);
  const wheel=new Parts('Steering wheel and hands'),data=decodeGrip();
  buildWheel(wheel,data);
  const arms=[-1,1].map(s=>arm(parent,material,s,hand(wheel,s,data)));
  const {geometry}=wheel.finish(pivot,material),inverse=new T.Matrix4();
  geometry.attributes.position.setUsage(T.DynamicDrawUsage);
  geometry.attributes.normal.setUsage(T.DynamicDrawUsage);
  return (state)=>{
    const {time:t,player:p}=state,q=p.quake||0;
    const jitter=q*(.009*Math.sin(t*61)+.006*Math.cos(t*44))+(p.hit||0)*.019*Math.sin(t*51);
    pivot.rotation.z=.915*Math.tanh((p.steer||0)*6.1)+.017*Math.sin(1.43*t)+.01*Math.sin(2.51*t)+jitter;
    pivot.position.y=WHEEL.y+jitter*.23;
    pivot.updateMatrix();inverse.copy(pivot.matrix).invert();
    geometry.attributes.position.clearUpdateRanges();
    geometry.attributes.normal.clearUpdateRanges();
    arms.forEach(a=>a(pivot.matrix,inverse,geometry,state));
  };
}
