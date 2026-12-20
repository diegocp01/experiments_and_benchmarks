import * as T from 'three';
import { Parts, fabricTexture } from './meshes.js';
import { printed } from './trim.js';

const tau=Math.PI*2;
const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.73,side:T.DoubleSide});
const matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.535,metalness:.1,side:T.DoubleSide});
const glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.085,metalness:.31,transparent:true,opacity:.108,depthWrite:false,side:T.DoubleSide});
glass.userData.cast=false;
const lens=glass.clone();
lens.userData.optic='spectacles';
lens.metalness=.011;
lens.roughness=.088;
const V=(x,y,z)=>new T.Vector3(x,y,z);
function wire(parts,mat,tint,points,radius,sides=6,segments=24){
  const curve=new T.CatmullRomCurve3(points);
  parts.face(mat,new T.TubeGeometry(curve,segments,radius,sides,false),tint);
}

// A sun-faded cotton cap for the reader behind the window seat. The
// panel seams, crown button and hem follow the same profile as the cloth.
function ballCap(parent) {
  const weave=fabricTexture('fabric'),p=new Parts();
  const cotton=new T.MeshStandardMaterial({vertexColors:true,map:weave,bumpMap:weave,bumpScale:.0005,side:T.DoubleSide,roughness:.88});
  const sand=0x807861,edge=0x66614e;
  const profile=[[.084,.101,.072],[.087,.104,.073],[.089,.109,.077],[.092,.111,.099],
    [.088,.106,.119],[.081,.095,.137],[.067,.079,.153],[.049,.058,.16],[.022,.027,.164],[.001,.001,.166]];
  const point=(a,j,raise=0)=>{
    const [rx,rz,y]=profile[j],theta=Math.cos(a);
    const crease=.002*Math.sin(6*a)**2+.00126*Math.sin(15*a+j*.96);
    const side=.00081*Math.sin(3*a+1.6*j);
    const height=y+.011*theta*(1.-j/9)+raise*j/9;
    const dr=(crease+raise)*(1.-j/9);
    return [(rx+dr)*Math.sin(a)+side,height,-(rz+dr)*theta+.003*j/9,
      .89-.145*Math.cos(6*a)-.23*(j<2)+.068*Math.sin(14*a+j*1.61),a*.85,j*.128];
  };
  p.grid(cotton,sand,profile.map((_,j)=>Array.from({length:73},(_,k)=>point(k*tau/72,j))));
  for(let i=0;i<6;i++) {
    const a=i*tau/6;
    wire(p,cotton,edge,profile.slice(1).map((_,j)=>V(...point(a,j+1,.0011).slice(0,3))),.0008,5,15);
    // Sewn ventilation eyelet, aligned with the panel at this latitude.
    const b=a+Math.PI/6;
    const sample=(da,j,r=0)=>V(...point(b+da,j,r).slice(0,3));
    const centre=sample(0,5,.00117);
    const across=sample(.04,5).sub(sample(-.04,5)).normalize();
    const normal=sample(0,6).sub(sample(0,4)).cross(across).normalize();
    const up=across.clone().cross(normal);
    const ring=(r,h,tone)=>Array.from({length:13},(_,j)=>{
      const angle=j*tau/12;
      const pos=centre.clone().addScaledVector(normal,h)
        .addScaledVector(across,r*Math.cos(angle)).addScaledVector(up,r*Math.sin(angle));
      return [...pos.toArray(),tone];
    });
    p.grid(cotton,edge,[ring(.0031,-.00084,1),ring(.00286,.00021,1.2),ring(.002,.00024,.83),
      ring(.0017,-.00019,.31),ring(.00001,-.00024,.15)]);
  }
  p.face(cotton,new T.CylinderGeometry(.0067,.0072,.0037,16),sand,0,.167,.003);
  const bill=(v,down=0)=>Array.from({length:31},(_,k)=>{
    const x=k/15-1,z=-.096+.039*x*x-v*(.069-.022*x*x-.017*x**8);
    return [(.076+.006*v-.003*v*v)*x,.089-.018*x*x+.005*v+down,z,
      .79+.186*v-.164*x*x,x*.86,v];
  });
  p.grid(cotton,sand,[bill(0),bill(.5),bill(.94),bill(1)]);
  p.grid(cotton,edge,[bill(1),bill(1,-.003),bill(.5,-.003),bill(0,-.003)]);
  for(let i=0;i<3;i++)wire(p,cotton,edge,bill(.944-i*.057,.00032).map(q=>V(...q.slice(0,3))),.00043,4,24);
  // A small two-tone mountain motif embroidered across the front panel.
  const patch=(a,t)=>V(...point(a,3,.00246).slice(0,3)).lerp(V(...point(a,4,.00274).slice(0,3)),t);
  for(let i=0;i<4;i++) {
    const t=i*.032;
    wire(p,cotton,0xb8ad8a,[patch(-.203,.06+t),patch(-.057,.76+t),patch(.059,.27+t),patch(.18,.09+t)],.00061,4,18);
    wire(p,cotton,0x424839,[patch(-.032,.085+t),patch(.082,.557+t),patch(.22,.154+t)],.00059,4,12);
  }
  p.add(parent,null,true,'Cotton visor');
}

// Ear cups, gimbal forks and a bent spring strap follow the skull in all poses.
function headphones(parent) {
  const p=new Parts();
  const shell=0x353638,leather=0x1f2124,rim=0x918477;
  for(const side of [-1,1]) {
    const centerX=.082,centerY=.0075;
    const revolve=(mat,color,profile)=>p.grid(mat,color,profile.map(([x,r,ao=1])=>Array.from({length:57},(_,i)=>{
      const a=i/56*tau;
      const h=.055*Math.cos(a)*r,v=.044*Math.sin(a)*r;
      return [side*(centerX+x-h*.083),centerY+h-v*.092,v+h*.092-.002,ao];
    })),side<0);
    revolve(matte,leather,[[-.012,.48,.35],[-.011,.73,.49],[-.008,.916,.86],[.001,.987],[.012,.976],[.018,.89,.72],[.018,.56,.5]]);
    revolve(metal,rim,[[.016,.909,.5],[.017,.931,.9],[.021,.929,1],[.022,.91,.71]]);
    revolve(matte,shell,[[.02,.921,.68],[.023,.933,.86],[.03,.9],[.035,.84],[.037,.698,.91],[.037,.684,.6]]);
    revolve(metal,0x585a5d,[[.0365,.696,.54],[.0378,.707],[.0384,.685],[.039,.645,.85],[.04,.33],[.0395,.29,.68],[.0395,.0]]);
    revolve(metal,0xb19b82,[[.0399,.31,.68],[.0402,.307],[.0403,.291],[.0401,.28,.77]]);
    revolve(matte,0x292d30,[[.0398,.282,.7],[.0403,.273],[.0405,.248],[.04056,.001]]);
    // Small stamped equaliser emblem on a recessed playback button.
    for(let j=-2;j<=2;j++) {
      const z=-.002+j*.00235,h=.0078+.0051*Math.sin(j*1.7+.89);
      p.box(metal,0xd8c7b1,.12275*side,.0075,z,.00072,h,.00118,.00035,.083,0,.083*side);
    }
    revolve(matte,leather,[[.003,.982,.85],[.00345,.989],[.0042,.989,.76],[.0046,.981,.96]]);
    for(const dir of [-1,1]) {
      wire(p,metal,0x707171,[V(.101*side,.081,.004),V(.113*side,.059,.023*dir),V(.114*side,.036,.038*dir),V(.111*side,.009,.04*dir)],.00285,8,12);
      p.face(metal,new T.CylinderGeometry(.0054,.0054,.008,16),rim,side*.112,.009,dir*.038,0,0,Math.PI/2);
      p.face(matte,new T.CylinderGeometry(.0031,.0031,.002,12),leather,side*.116,.009,dir*.038,0,0,Math.PI/2);
      p.box(metal,rim,side*.1171,.009,dir*.038,.0004,.0006,.004,0,.58);
    }
    for(let j=-2;j<=2;j++)
      p.box(matte,0x15171a,.12335*side,-.0158,-.002+j*.00162,.0007,.0038,.00081,.00029,.083,0,.083*side);
    p.box(metal,0xd4b896,.121*side,.081,-.002,.00155,.001,.0068);
    p.box(matte,0x1d1f20,.108*side,-.031,-.021,.012,.0035,.009,.001);
    p.box(matte,0x242529,.108*side,-.024,-.027,.012,.0035,.009,.001);
    p.box(metal,0x7a7b7c,.102*side,.082,.003,.006,.042,.023,.003,0,0,.168*side);
    p.box(matte,leather,.099*side,.092,.003,.012,.017,.032,.005,0,0,.192*side);
  }
  function arc(radius,rise,z,ao) {
    return Array.from({length:57},(_,i)=>{
      const a=(.124+.752*i/56)*Math.PI;
      return [radius*Math.cos(a),.042+rise*Math.sin(a),z+.005,ao];
    });
  }
  p.grid(matte,leather,[
    arc(.106,.108,-.01,.46),arc(.106,.108,.01,.6),
    arc(.109,.111,.017,.86),arc(.111,.118,.017,1),
    arc(.112,.121,.013,1),arc(.112,.121,-.013,.95),
    arc(.111,.118,-.017,.96),arc(.109,.111,-.017,.85),
    arc(.106,.108,-.01,.46),
  ]);
  p.add(parent,null,true,'Headphones');
}

function spectacles(parent,eyes,dark=true) {
  const p=new Parts(),frame=new T.Group();
  parent.add(frame);
  const z=eyes.z-.031,y=eyes.y-.002;
  const color=dark?0x251e1c:0x71665c;
  for(const side of [-1,1]) {
    const pad=.035*side;
    const ring=(radius,depth)=>Array.from({length:57},(_,i)=>{
      const a=i/56*tau;
      const u=Math.cos(a),v=Math.sin(a),k=1/Math.pow(Math.abs(u)**3+Math.abs(v)**3,1/3);
      return [pad+.0295*radius*u*k,y+.0206*radius*v*k,z+depth+.004*radius*side*u*k];
    });
    p.grid(metal,color,[ring(.94,-.001),ring(.95,.001),ring(1.044,.0015),ring(1.075,.0002),ring(1.067,-.0015),ring(.956,-.0017),ring(.94,-.001)]);
    // The curved lenses reflect a moving sliver of the row of windows.
    p.grid(lens,0x9cb4ca,Array.from({length:9},(_,k)=>{
      const r=1-k*.125;
      return ring(r,-.0022*(1-r*r));
    }));
    wire(p,metal,color,[V(side*.006,y+.004,z-.001),V(side*.009,y+.003,z+.004),V(side*.009,y,z+.007)],.00066,6,9);
    p.box(matte,0xb39d92,side*.009,y-.002,z+.008,.002,.009,.006,.001,.26,0,side*.24);
    wire(p,metal,color,[V(side*.064,y+.012,z+.003),V(side*.071,y+.012,z+.006),V(side*.079,y+.009,z+.052),V(side*.081,y-.002,.003),V(side*.077,y-.017,.019)],.0016,8,17);
    p.box(metal,0xc2b9a1,side*.068,y+.013,z+.005,.004,.0023,.005,.001);
    p.box(metal,0xe7d7b5,side*.0636,y+.009,z+.001,.003,.0012,.0012,.0005);
  }
  wire(p,metal,color,[V(-.007,y+.004,z-.003),V(0,y+.008,z-.004),V(.007,y+.004,z-.003)],.0016,9,13);
  p.add(frame,null,false,'Reading glasses');
  return (t,adjust)=>{
    frame.position.set(0,.0035*adjust,.0021*adjust);
    frame.rotation.z=.013*adjust;
  };
}

function neckPillow(parent,joints) {
  const cloth=fabricTexture('fabric');
  const brushed=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,map:cloth,bumpMap:cloth,bumpScale:.00054,side:T.DoubleSide});
  const pillows=new Parts();
  const centre=V(...joints.neck).sub(V(...joints.back));
  // Vary both radius and compression around the U. The pillow rests on
  // the shoulders and remains there as her head snaps up during the jolt.
  const point=(phi,t)=>{
    const a=2.44*Math.sin(t*1.29);
    const x=.091*Math.sin(a),z=.079*Math.cos(a)-.019;
    const width=Math.sqrt(Math.max(0,1.-Math.pow(t,10)));
    const r=width*(.054+.007*Math.cos(2*a)+.0019*Math.cos(8*a+phi)+.001*Math.sin(13*a-2*phi));
    const yy=.011*Math.sin(a)+.015*Math.cos(.65*a)-.014*t*t;
    return [centre.x+x+r*Math.sin(a)*Math.cos(phi),centre.y+yy+r*.89*Math.sin(phi),
      centre.z+z+r*Math.cos(a)*Math.cos(phi),.7+.22*Math.sin(phi)+.055*Math.cos(a*8),t*4,phi*.83];
  };
  const range=Array.from({length:49},(_,i)=>(i-24)/24);
  pillows.grid(brushed,0x848d8b,range.map(t=>Array.from({length:21},(_,i)=>point(i*tau/20,t))));
  wire(pillows,brushed,0x585f62,range.map(t=>V(...point(.03,t))),.0011,5,48);
  wire(pillows,brushed,0x696f6e,range.map(t=>V(...point(3.1,t))),.0012,5,48);
  pillows.add(parent,null,false,'Quilted travel pillow');
}

function wristwatch(bones,joints) {
  const caseGroup=new T.Group();
  const along=new T.Vector3().fromArray(joints['hand.L']).sub(new T.Vector3().fromArray(joints['lowerarm.L']));
  const length=along.length();
  along.normalize();
  const across=new T.Vector3().crossVectors(along,V(-.68,.72,-.16)).normalize();
  const up=new T.Vector3().crossVectors(across,along);
  caseGroup.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(along,up,across));
  caseGroup.position.copy(along).multiplyScalar(length-.0188);
  bones['lowerarm.L'].add(caseGroup);
  const parts=new Parts(),bezel=0xc7c4bd;
  const ring=(x,dy,dz,ao)=>Array.from({length:49},(_,i)=>{
    const a=i*tau/48;
    return [x,-.0008+Math.sin(a)*dy,-.0021+Math.cos(a)*dz,ao];
  });
  parts.grid(matte,0x402a22,[
    ring(-.009,.0227,.0266,.33),ring(-.0105,.0246,.0283,.65),
    ring(-.009,.0256,.0298,.93),ring(.009,.0256,.0298,1),
    ring(.0105,.0246,.0283,.7),ring(.009,.0227,.0266,.48)
  ]);
  for(const side of [-1,1]) {
    for(let i=0;i<44;i+=2) {
      const a=i*tau/44;
      parts.box(matte,0x96826b,side*.0084,-.0008+Math.sin(a)*.02568,-.0021+Math.cos(a)*.02984,.00051,.0004,.0029,0,Math.PI/2-a);
    }
    parts.box(metal,bezel,0,.0218,side*.0173,.024,.005,.007,.002);
  }
  for(const [r,y,h,c] of [[.0187,.024,.006,0x93918e],[.019,.0276,.0015,bezel],[.0173,.0283,.0012,0x313136]]) {
    parts.face(metal,new T.CylinderGeometry(r,r,h,50),c,0,y,0);
  }
  parts.face(metal,new T.CylinderGeometry(.0021,.0021,.003,16),bezel,.0192,.025,0,0,0,Math.PI/2);
  const dial=printed(256,256,c=>{
    const g=c.createLinearGradient(0,30,192,220);
    g.addColorStop(0,'#283841');g.addColorStop(.72,'#0d161e');g.addColorStop(1,'#172833');
    c.fillStyle=g;c.fillRect(0,0,256,256);
    c.save();c.translate(128,128);
    for(let k=0;k<60;k++) {
      c.rotate(tau/60);c.fillStyle='#e3dec7';
      if(k%5===4)c.fillRect(-3,-118,6,18);else c.fillRect(-1,-118,2,7);
    }
    c.restore();
    c.fillStyle='#d2d2c7';c.font='12px Georgia';c.textAlign='center';c.fillText('AUTOMATIC',128,78);
    c.save();c.translate(128,128);
    c.rotate(tau*5.5667/12);c.fillStyle='#e1dace';c.fillRect(-5,-77,10,93);c.restore();
    c.save();c.translate(128,128);c.rotate(tau*34/60);c.fillRect(-3,-105,6,120);c.restore();
  },{roughness:.29,metalness:.14});
  parts.face(dial,new T.CircleGeometry(.0169,48),0xffffff,0,.029,0,-Math.PI/2);
  parts.face(glass,new T.CircleGeometry(.017,48),0xd6ebff,0,.0302,0,-Math.PI/2);
  parts.face(metal,new T.CylinderGeometry(.0013,.0013,.0008,14),bezel,0,.0297,0);
  parts.add(caseGroup,null,false,'Wristwatch');
  const second=new T.Group();
  const hand=new Parts();hand.box(matte,0xbc673b,0,.02942,-.0058,.00036,.00018,.0162);
  hand.add(second,null,false,'Seconds hand');caseGroup.add(second);
  return t=>{second.rotation.y=-tau*(21+t)/60};
}

export function accessories(bones,meta,index) {
  const eyes=new T.Vector3().fromArray(meta.joints.eyes).sub(new T.Vector3().fromArray(meta.joints.head));
  if(index===0) {
    headphones(bones.head);
    return wristwatch(bones,meta.joints);
  }
  if(index===1)neckPillow(bones.back,meta.joints);
  if(index===2)ballCap(bones.head);
  if(index===2||index===4||index===6||index===7)return spectacles(bones.head,eyes,index!==4&&index!==7);
}
