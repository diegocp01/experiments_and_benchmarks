import * as T from 'three';
import {Bench,group} from './parts.js';
import {canvasMap,rng} from '../util.js';
import {turned} from './machining.js';
import {roller} from './quadrant-form.js';

const tau=2*Math.PI;
const rubber=0x17191c,steel=0x85847e,iron=0x434344;
const centres=Array.from({length:6},(_,k)=>[.082*Math.cos(k*tau/6),.082*Math.sin(k*tau/6)]);

// One continuous rim with a shallow scallop for each finger position.
// Unlike separate raised blocks, the witness bands follow the actual tread.
function wheelRim(){
  const profile=[
    [-.012,.15],[-.014,.152],[-.0146,.158],[-.0146,.164],[-.014,.167],
    [-.0125,.169],[-.0095,.17045],[0,.171],[.0095,.17045],[.0125,.169],
    [.014,.167],[.0146,.164],[.0146,.158],[.014,.152],[.012,.15]
  ];
  const rim=roller(profile,210,(x,a)=>[a/tau,.5+x/.033]);
  const {position:p}=rim.attributes;
  for(let k=0;k<p.count;k++){
    const a=(k%211)*tau/210,x=p.getX(k),y=p.getY(k),z=p.getZ(k),r=Math.hypot(y,z);
    const scallop=Math.pow(.5-.5*Math.cos(42*a),2.3);
    const depth=.00133*scallop*T.MathUtils.smoothstep(r,.163,.17);
    const neck=.00058*scallop*T.MathUtils.smoothstep(r,.158,.166);
    p.setXYZ(k,x*(1-neck/.0146),y*(1-depth/r),z*(1-depth/r));
  }
  rim.computeVertexNormals();
  const {normal:n}=rim.attributes,v=new T.Vector3(),w=new T.Vector3();
  for(let k=0;k<p.count;k+=211){
    v.fromBufferAttribute(n,k).add(w.fromBufferAttribute(n,k+210)).normalize();
    n.setXYZ(k,v.x,v.y,v.z);n.setXYZ(k+210,v.x,v.y,v.z);
  }
  return rim;
}

function wheelRubber(mats){
  const random=rng(71665);
  const texture=canvasMap(1536,96,c=>{
    c.fillStyle='#24252a';c.fillRect(0,0,1536,96);
    for(const center of [54,822]){
      c.fillStyle='#bebaa9';c.fillRect(center-21,0,42,96);
      c.fillStyle='#cec5b0';c.fillRect(center-20,0,39,96);
      c.fillStyle='#aaa598';c.fillRect(center+27,0,7,96);
      for(let i=0;i<115;i++){
        const u=center+(random()<.5?21:-21);
        c.fillStyle='#191a1d8e';c.fillRect(u-1+random()*1.7,random()*96,1+random()**3*3,random()*4.6);
      }
    }
    const wear=c.createLinearGradient(0,0,0,96);
    for(const [v,color] of [[0,'#0e1215af'],[.15,'#62443434'],[.37,'#79726a30'],[.6,'#88898219'],[.83,'#28201b23'],[1,'#0c0c0eb3']])wear.addColorStop(v,color);
    c.fillStyle=wear;c.fillRect(0,0,1536,96);
    for(let j=0;j<2026;j++){
      const x=1536*random(),y=96*random();
      c.fillStyle=j%3?'#0405084b':'#97918a37';
      c.fillRect(x,y,1+17*random()**4,.28+random()**3*1.63);
    }
  });
  return new T.MeshStandardMaterial({map:texture,bumpMap:mats.rubber.bumpMap,bumpScale:.000067,
    roughness:.97,roughnessMap:mats.rubber.roughnessMap,metalness:.054});
}

function casting(){
  const blank=new T.Shape();
  blank.absarc(0,0,.119,0,tau,false);
  for(const [x,y] of centres){
    const punch=new T.Path();
    punch.absarc(x,y,.021,0,tau,true);
    blank.holes.push(punch);
  }
  const g=new T.ShapeGeometry(blank,15);
  return g;
}

function trimWheel(mount,materials,side,ring,web){
  const wheel=group(mount,.166*side,.193,-.437);
  wheel.name=side<0?'Port trim wheel':'Starboard trim wheel';
  const b=new Bench(wheel,materials);
  b.place(ring,'wheel',0xffffff,0,0,0);
  b.pin('rubber',0x111215,0,0,0,.153,.021,2,62);
  const outer=b.frame(0,0,0,0,side*Math.PI/2);
  outer.place(turned('px rim shoulder',[[.009,.154],[.013,.153],[.015,.1495],
    [.015,.146],[.013,.143],[.012,.132]],54),'rubber',0x1b1b1e,0,0,0);
  outer.place(turned('px machined rim',[[.011,.144],[.0128,.1426],[.0137,.1412],
    [.0137,.138],[.0127,.1359],[.0128,.13],[.0137,.1274],[.0137,.12],[.0121,.1161]],58),'alloy',steel,0,0,0);
  outer.place(turned('px rolled band',[[.0122,.1366],[.0132,.1348],[.0133,.1315],
    [.0131,.13],[.0128,.129]],54),'coat',0x4d4f51,0,0,0);
  outer.place(web,'resin',0x323538,0,0,.0125);
  for(const [x,y] of centres){
    outer.place(turned('px lightening hole',[[.0123,.023],[.01295,.0227],
      [.01314,.0218],[.01212,.0209],[.01038,.0204]],24),'coat',iron,x,y,0);
    outer.rivet(x*1.354,y*1.354,.01226,.0034);
  }
  outer.place(turned('px trim retaining ring',[[.0124,.052],[.0139,.049],[.0144,.044],
    [.0143,.034],[.0152,.033],[.017,.031],[.02,.027],[.02,.019]],42),'resin',0x242829,0,0,0);
  outer.place(turned('px trim hub',[[.018,.026],[.02,.025],[.022,.022],
    [.028,.021],[.03,.018],[.0305,.008]],32),'alloy',steel,0,0,0);
  outer.pin('rubber',rubber,0,0,.0307,.014,.0023,0,22);
  outer.pin('alloy',0x9e978c,0,0,.033,.012,.004,0,6,.91,.17);
  outer.pin('coat',iron,0,0,.0353,.0064,.0014,0,18);
  for(let j=0;j<6;j++)outer.rivet(.041*Math.sin(j*tau/6),.041*Math.cos(j*tau/6),.01431,.0033);
  // Folding crank, spring detent and recessed pivot. This is part of the
  // moving wheel, not a decoration on its stationary outer cover.
  const crank=outer.frame(0,-.119,.012,0,0,.37);
  crank.pin('rubber',rubber,0,0,.003,.014,.006,0,24);
  crank.pin('alloy',steel,0,0,.008,.0107,.012,0,20,.93);
  crank.block('coat',0x57585a,.013,.018,.008,.027,.037,.01,.14,0,0,-.57);
  crank.rivet(0,0,.01431,.0049);
  crank.pin('alloy',steel,.041,.033,.011,.0051,.052,2,16);
  crank.pin('rubber',rubber,.053,.033,.011,.0084,.048,2,24,.96);
  crank.pin('alloy',0xadaba6,.029,.033,.011,.0087,.0021,2,22);
  crank.pin('coat',iron,.077,.033,.011,.0077,.003,2,18,.9);
  b.flush();wheel.traverse(o=>o.userData.skipBake=true);
  return wheel;
}

export function trimWheels(root,mats){
  const material={...mats,wheel:wheelRubber(mats)};
  const tread=wheelRim(),web=casting();
  const wheels=[-1,1].map(s=>trimWheel(root,material,s,tread,web));
  return angle=>{for(const wheel of wheels)wheel.rotation.x=angle};
}
