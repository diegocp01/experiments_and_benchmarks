import * as T from 'three';
import {shiftGlow} from './lamps.js';
import {circuitProbeGLSL} from './atlas.js';
import {Build,at,signedPow,TAU,cos,sin,abs,mix,clamp,black,carbon,steel,satin,matte,gold,mark,paint,trim,white} from './geometry.js';

const dial=[.041,0,-.041];
const graphite=['#14151a',.32,.55];
const red=['#c81914',.289,.187];
const blue=['#2957ae',.28,.175];
const amber=['#e5a720',.273,.169];
const green=['#157438',.291,.184];
export const STEERING_Y=.609;

// Driver controls are separate from the rotating display texture. Fasteners,
// carbon backing, thumb wheels and rotary encoders stay tactile at 2× zoom.
export function steeringGeometry(){
  const b=new Build();
  b.loft([[-.036,0,.007,.086,.053],[-.025,0,.004,.114,.067],[-.004,0,.001,.12,.073],[.013,0,0,.115,.076],[.021,0,0,.111,.076],[.026,0,.002,.106,.074],[.027,0,.002,.104,.071]],carbon,40,2,.33);
  b.loft([[.024,0,.018,.082,.048],[.0275,0,.019,.081,.047],[.0285,0,.019,.079,.046],[.029,0,.019,.076,.045]],graphite,32,1,.21);
  b.loft([[-.062,0,0,.038,.038],[-.03,0,0,.044,.044],[0,0,0,.04,.04]],satin,16,1,1);
  b.box([0,.071,.017],[.127,.009,.018],black);
  b.face([-.047,.0766,.024],[.047,.0766,.024],[.047,.0758,-.002],[-.047,.0758,-.002],mark(49,'#bcc4cd'));
  for(const s of [-1,1]){
    b.pipe([[s*.078,.054,0,.018],[s*.116,.064,-.004,.015],[s*.137,.054,0,.015],[s*.135,.016,.007,.014],[s*.132,-.026,.006,.016],[s*.122,-.053,.002,.014],[s*.095,-.061,.001,.014],[s*.064,-.059,0,.016]],.015,matte,12,3,1.22);
    b.ellipsoid([s*.113,.05,.001],[.025,.021,.019],carbon,10,6,.54);
    // Magnets, paddle tips and their pins sit behind the rim.
    b.pipe([[s*.049,.015,-.047],[s*.079,.024,-.046],[s*.121,.017,-.045]],.008,carbon,6,2,1.78,[0,0,1]);
    b.rod([s*.076,.008,-.046],[s*.076,.032,-.046],.004,gold,8);
    b.ellipsoid([s*.105,-.04,-.035],[.019,.014,.005],satin,8,4,.51);
    for(let j=0;j<4;j++){
      const r=.0081,x=s*(j===3?.081:.091),y=.057-j*.025;
      const f=(s<0?[white,red,blue,green]:[amber,green,red,white])[j];
      const slot=(s<0?[30,42,36,32]:[43,39,37,38])[j];
      b.lathe([x,y,.025],'z',[[-.005,.011],[.002,.011],[.004,.01],[.005,.0097],[.005,.0076]],graphite,20);
      b.lathe([x,y,.025],'z',[[.0045,.0098],[.0049,.0096],[.00505,.0091]],satin,20);
      b.lathe([x,y,.027],'z',[[0,r],[.0037,r],[.005,.0075],[.0054,.0068],[.00555,.0059],[.0056,0]],f,22);
      const w=j===0&&s<0?.004:.006,h=.0034;
      b.face([x-w,y-h,.03275],[x+w,y-h,.03275],[x+w,y+h,.03275],[x-w,y+h,.03275],mark(slot,f===blue||f===red||f===green?'#fff':'#15151a'));
    }
    for(let j=0;j<2;j++){
      const x=s*.093,y=-.037-j*.0165;
      b.lathe([x,y,.024],'y',[[-.006,.007],[.005,.007],[.006,.005],[.006,0]],j?blue:gold,14);
      for(let k=0;k<5;k++){
        const a=TAU*(.08+k*.085);
        b.rod([x+.007*cos(a),y-.005,.024+.007*sin(a)],[x+.007*cos(a),y+.005,.024+.007*sin(a)],.00064,black,4);
      }
    }
    for(const [x,y] of [[.08,.064],[.078,-.052],[.059,-.031],[.097,-.021]]){
      b.lathe([x*s,y,.027],'z',[[0,.0033],[.001,.003],[.0012,.002],[.0012,0]],steel,12);
      b.lathe([x*s,y,.0283],'z',[[0,.0015],[.0003,0]],black,6);
    }
    for(let j=0;j<4;j++){
      const x=s*.0788,y=.041-j*.0156;
      b.lathe([x,y,.0266],'z',[[0,.0019],[.0018,.0019],[.0023,.00145],[.0023,0]],graphite,10);
      b.lathe([x,y,.0289],'z',[[0,.00113],[.00031,.00087],[.0005,0]],j===0?green:j===3?red:satin,10);
    }
  }
  dial.forEach((x,i)=>{
    const y=-.05, z=.028;
    b.lathe([x,y,z],'z',[[-.008,.019],[.001,.019],[.0015,.018],[.00155,0]],black,20);
    b.face([x-.019,y-.019,z+.002],[x+.019,y-.019,z+.002],[x+.019,y+.019,z+.002],[x-.019,y+.019,z+.002],mark(46));
    const f=[blue,amber,red][i];
    b.lathe([x,y,z],'z',[[.001,.012],[.002,.0124],[.003,.0124],[.003,.011]],f,24);
    b.lathe([x,y,z],'z',[[.002,.011],[.006,.011],[.0076,.0097],[.008,.0091],[.008,0]],graphite,28);
    for(let k=0;k<12;k++){
      const a=k*TAU/12;
      b.rod([x+.01*cos(a),y+.01*sin(a),z+.002],[x+.01*cos(a),y+.01*sin(a),z+.007],.0012,graphite,4);
    }
    const a=[1.1,.6,-.57][i],u=.003*cos(a),v=.003*sin(a);
    const h=(k,r,d)=>[x+k*u-v*r,y+k*v+u*r,z+d];
    b.face(h(-1,3.3,.012),h(1,3.3,.012),h(1,-3.3,.012),h(-1,-3.3,.012),f);
    for(const s of [-1,1])b.face(h(s,3.3,.012),h(s,-3.3,.012),h(s*1.38,-3.52,.008),h(s*1.38,3.52,.008),f);
    b.face(h(-.56,2.1,.0121),h(.56,2.1,.0121),h(.56,3.16,.0121),h(-.56,3.16,.0121),white);
    b.lathe([x,y,z+.01215],'z',[[0,.0017],[.0005,0]],steel,10);
  });
  return b.geometry();
}

const thumb=['#a5181a',.712,.014,5],redFabric=['#971015',.692,.016,5],glove=['#10131b',.739,.018,5];
const suede=['#691519',.819,.017,5],stitch=['#eddec5',.698,.036,5];
const binding=['#58090f',.521,.068,5],thread=['#f1ac80',.616,.049,5];
const gloveRows=44,cuffRows=9,cuffWidth=32,cuffEnd=.239,cuffCount=(cuffRows+1)*(cuffWidth+1);

// Four bent fingers behind the grip, a reinforced dorsum and an opposable
// thumb in front. The wrist origin is the actual end point of the forearm.
export function gloveGeometry(side,pose){
  const s=side,b=new Build();
  const closed=pose==='fist';
  const P=(x,y,z)=>[s*x,y,z];
  const pipe=(a,r,f=glove,n=10,d=2,w=1)=>b.pipe(a.map(p=>[s*p[0],...p.slice(1)]),r,f,n,d,w,null,true);
  const profile=[
    [-.032,.154,.007,.012,.035],[-.019,.154,.009,.018,.043],[.008,.153,.008,.021,.047],
    [.028,.15,.004,.026,.049],[.049,.149,-.006,.031,.047],[.066,.148,-.018,.032,.043],
    [.079,.148,-.026,.032,.039],[.084,.148,-.03,.033,.039],[.096,.146,-.038,.035,.041],
    [.103,.146,-.042,.036,.042],[.112,.146,-.045,.038,.044],[.119,.146,-.049,.037,.043]
  ];
  if(closed){
    profile[0]=[-.022,.151,.006,.014,.036];
    profile[1]=[-.014,.15,.007,.019,.043];
    profile[2]=[.008,.148,.006,.024,.047];
  }
  // Use the same swept section for the glove and all of its raised seams.
  // The knuckles taper down into a tight, angled race-suit cuff.
  const panel=(a,t,offset=0)=>{
    const [z,x,y,w,h]=at(profile,t/(profile.length-1));
    const t0=clamp((t-1)*.27)*clamp((6.3-t)*.29);
    const fold=sin(t*7.391+2.3*cos(3*a)-1.47*sin(6*a+.55*t));
    const r=offset+t0*.00183*fold+.00043*cos(a*5+.67*t);
    return [s*(x+(w+r)*signedPow(cos(a),.83)),y+(h+r)*signedPow(sin(a),.83),z];
  };
  b.patch(cuffWidth,gloveRows,(u,v)=>panel(u*TAU,v*11),redFabric,true);
  const gripStart=b.p.length/3;
  b.ellipsoid(P(.143,.005,.014),closed?[.027,.042,.031]:[.003,.008,.006],suede,16,8,.74);
  for(let j=0;j<4;j++){
    const y=(closed?.036:.041)-j*.022;
    const w=(j===3?.0098:.011)+(closed?.00124:0);
    const fingers=closed?
      [[.156,y,.026,w],[.161,y,-.002,w],[.152,y,-.021,w],[.132,y-.002,-.027,w],
        [.119,y-.004,-.009,w],[.124,y-.006,.009,w*.84]]:
      [[.158,y+.002,.03,w],[.163,y+.002,.001,w],[.154,y,-.018,w],[.136-j*.001,y-.001,-.025,w],
        [.12,y-.002,-.018,w*.95],[.115,y-.004,-.009,w*.71]];
    pipe(fingers,w,j===0?thumb:glove,10,3);
    b.ellipsoid(P(...fingers[5]),[.008,w,.009],suede,8,5);
    pipe(closed?[[.165,y+.002,.008],[.168,y-.001,.026],[.169,y-.005,.042]]:
      [[.173,y+.002,.004],[.169,y-.001,.026],[.168,y-.005,.045]],.0012,redFabric,5,2);
    b.ellipsoid(P(.165,y+.002,.028),[.008,.008,.012],suede,8,5);
  }
  const gripEnd=b.p.length/3;
  // Thumb wraps across the inside of the handle.
  const thumbPath=closed?
    [[.145,-.014,.065,.026],[.134,.009,.045,.022],[.12,.026,.026,.021],[.11,.029,.003,.017],[.108,.008,-.014,.015]]:
    [[.145,-.014,.065,.026],[.134,.007,.048,.022],[.126,.024,.033,.018],[.119,.031,.017,.015],[.112,.033,.01,.0118]];
  pipe(thumbPath,.015,thumb,16,4);
  b.ellipsoid(P(...thumbPath[4]),[.01,.011,.012],suede,12,6);
  pipe(closed?[[.097,.021,.003],[.106,.04,.023],[.124,.034,.042],[.14,.014,.065]]:
    [[.112,.043,.018],[.119,.043,.028],[.128,.036,.045],[.14,.014,.065]],.00129,binding,6,3);
  const band=(start,end,f,pad=.00072)=>{
    b.patch(24,Math.max(2,Math.round((end-start)*3)),(u,v)=>panel(u*TAU,mix(start,end,v),pad),f,true);
  };
  const stripe=(angle,width,start,end,f,pad=.0012)=>{
    b.patch(3,13,(u,v)=>panel(angle+width*(u-.5),mix(start,end,v),pad),f);
  };
  // Reinforced outer panel, piping and stitches on either side of the palm.
  // The outer edge of the hand faces the driver on tight lock. A curved
  // reinforcement wraps the little finger and narrows at the wrist crease.
  const edge=(u,v)=>mix(-1.26+.19*v,.64-.37*v+.12*sin(v*Math.PI),u);
  const guard=(u,v,depth)=>panel(edge(u,v),mix(1.96,5.86,v)+.24*cos(u*Math.PI),depth);
  b.patch(18,20,(u,v)=>guard(u,v,.00092),suede);
  b.patch(16,18,(u,v)=>guard(.027+u*.89,.025+v*.912,.00132),['#301b20',.79,.019,5]);
  for(const offset of [.04,.89]){
    b.patch(2,20,(u,v)=>guard(offset+u*.017,.04+v*.883,.00173),binding);
    for(let j=0;j<17;j++){
      const t=.057+j*.05;
      b.rod(guard(offset+.01,t,.00192),guard(offset+.01,t+.027,.00192),.00034,thread,4);
    }
  }
  for(let i=0;i<3;i++){
    b.patch(16,3,(u,v)=>guard(.1+.72*u,.101+.084*i+.039*v+.025*cos(u*TAU),.00188+.00043*sin(v*Math.PI)),glove);
  }
  b.patch(14,10,(u,v)=>[
    ...panel(-.36-.82*(u-.5)*s,5.33-v*1.09,.00209),u,v
  ],mark(6,'#fff0d4',.689));
  for(const a of [.708,2.351]){
    stripe(a,.074,1.6,7,binding,.00132);
    // A raised rolled seam and individual light stitches sit on the
    // curved shell, including through the folds above each thumb.
    const line=t=>a+.061*sin(t*.914);
    const path=Array.from({length:26},(_,i)=>{
      const t=1.64+i*.226;
      return panel(line(t),t,.00129);
    });
    b.pipe(path,.00085,binding,6,2);
    for(let j=0;j<32;j++){
      const t=1.69+j*.17;
      const y=t+.109;
      const delta=a>1?-.064:.064;
      b.rod(panel(line(t)+delta,t,.00164),panel(line(y)+delta,y,.00164),.000451,thread,4);
    }
  }
  const print=(w,t0,t1,id,color)=>b.patch(20,10,(u,v)=>[
    ...panel(1.594+w*(u-.5)*-s,mix(t1,t0,v)+.163*(u-.5),.00169),u,v
  ],mark(id,color,.761));
  print(.928,3.14,4.41,6,'#ebc690');
  print(1.422,4.49,5.22,1,'#fff6e8');
  print(.865,5.28,6.388,4,'#ffefdc');
  band(6.02,7.08,redFabric);
  band(6.77,9.49,suede,.00143);
  band(6.87,9.36,redFabric,.00197);
  band(6.68,6.82,binding,.00228);
  band(9.33,9.51,binding,.00221);
  band(9.66,10.54,suede,.00136);
  for(let i=0;i<2;i++)b.patch(28,5,(u,v)=>{
    const a=u*TAU;
    return panel(a,7.436+.38*cos(a-.25)+i*.954+v*(i?.264:.613),.00279);
  },stitch,true);
  b.patch(cuffWidth,4,(u,v)=>panel(u*TAU,10.44+.556*v,.00045+.00096*sin(Math.PI*v)),binding,true);
  const g=b.geometry();
  g.userData.fixedGrip=[gripStart,gripEnd];
  g.userData.cuffRing=Array.from({length:cuffWidth+1},(_,i)=>{
    const offset=side===1?i:(cuffWidth*1.5-i)%cuffWidth;
    return gloveRows*(cuffWidth+1)+offset;
  });
  return g;
}

// Sleeve modeled in a normalized axial coordinate. Both ends are constrained
// to the hand and elbow each frame, including countersteer and cross-over.
export function sleeveGeometry(){
  const b=new Build();
  b.part=6;
  // Fold axes spiral slightly around the forearm. Their shape broadens at
  // the elbow and is deliberately asymmetric across the sleeve.
  const surface=(a,v,pad=0)=>{
    const phase=v*36+1.27*sin(2*a+11*v)+.45*sin(4*a-17*v);
    const inner=Math.pow(.5+.5*cos(phase),4);
    const ridge=Math.pow(.5+.5*cos(phase+1.82),2);
    const rad=.035+.017*v+.0021*sin(v*Math.PI)-.0034*inner+.0024*ridge+.0011*sin(7*a-11*v)+pad;
    return [cos(a)*rad,sin(a)*rad,v,a/TAU,v,.99-.27*inner];
  };
  b.patch(cuffWidth,cuffRows,(u,v)=>surface(u*TAU,v*cuffEnd),redFabric,true);
  b.patch(cuffWidth,1,(u,v)=>surface(u*TAU,cuffEnd+.002+.008*v,.00079),stitch,true);
  b.patch(cuffWidth,42,(u,v)=>surface(u*TAU,mix(cuffEnd,1,v)),redFabric,true);
  for(const [a,w,f] of [[1.5,.54,glove],[1.23,.04,stitch],[1.8,.04,stitch],[4.6,.05,suede]]){
    b.patch(w>.5?5:1,42,(u,v)=>surface(a+(u-.5)*w,mix(cuffEnd,1,v),.00128),f);
  }
  b.ellipsoid([0,0,1],[.052,.052,.15],redFabric,14,8);
  return b.geometry();
}

// The glove ends on the tilted steering wheel. The sleeve ends at the
// elbow. Skin only the first six centimetres of fabric between them, leaving
// the sculpted forearm untouched. The same ring of 32 vertices closes both
// meshes exactly, even at the hairpin or with a hand raised over the halo.
function makeCuff(source,hand){
  const geometry=source.clone(),rest=source.attributes.position;
  const {position:p,normal:n}=geometry.attributes;
  p.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage);
  const stride=cuffWidth+1;
  const seam=hand.userData.cuffRing;
  // Let the suit untwist along the forearm. At full lock the wrist rolls
  // with the wheel, while the heavy seam at the elbow stays nearly still.
  const fixed=source.attributes.normal;
  const rings=[];
  for(let i=cuffCount;i<rest.count;){
    let last=i+1;
    while(last<rest.count&&rest.getZ(last)===rest.getZ(i))last++;
    rings.push({first:i,last,weight:ease(cuffEnd,.96,rest.getZ(i))});
    i=last;
  }
  let lastRoll=0;
  const q=new T.Quaternion(),twist=new T.Quaternion();
  const start=new T.Vector3(),around=new T.Vector3(),along=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
  function bend(sleeve,holder,gloveMesh,wrist,orientation){
    q.copy(sleeve.quaternion).invert().multiply(holder.quaternion).multiply(gloveMesh.quaternion);
    // Factor out twist about the arm instead of shearing the wrist when
    // the driver crosses their hands on a tight lock.
    twist.copy(q).multiply(orientation);
    twist.set(0,0,twist.z,twist.w).normalize();
    sleeve.quaternion.multiply(twist);
    q.premultiply(twist.invert());
    for(let i=0;i<stride;i++){
      start.fromBufferAttribute(gloveMesh.geometry.attributes.position,seam[i]).sub(wrist).applyQuaternion(q);
      start.z/=sleeve.scale.z;
      for(let j=0;j<cuffRows;j++){
        const k=j*stride+i,t=j/cuffRows,f=t*(2-t);
        p.setXYZ(k,mix(start.x,rest.getX(k),f),mix(start.y,rest.getY(k),f),mix(start.z,cuffEnd,t));
      }
    }
    for(let j=0;j<cuffRows;j++)for(let i=0;i<stride;i++){
      const k=j*stride+i;
      around.subVectors(a.fromBufferAttribute(p,j*stride+(i+1)%cuffWidth),b.fromBufferAttribute(p,j*stride+(i+cuffWidth-1)%cuffWidth));
      along.subVectors(a.fromBufferAttribute(p,k+stride),b.fromBufferAttribute(p,j?k-stride:k));
      around.cross(along).normalize();
      n.setXYZ(k,around.x,around.y,around.z);
    }
    const roll=-holder.rotation.z*.72;
    const change=roll!==lastRoll;
    if(change){
      for(const {first,last,weight} of rings){
        const c=cos(roll*weight),s=sin(roll*weight);
        for(let k=first;k<last;k++){
          const x=rest.getX(k),y=rest.getY(k),u=fixed.getX(k),v=fixed.getY(k);
          p.setXY(k,c*x-s*y,s*x+c*y);
          n.setXY(k,c*u-s*v,s*u+c*v);
        }
      }
      lastRoll=roll;
    }
    for(const attr of [p,n]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,(change?attr.count:cuffCount)*3);attr.needsUpdate=true;
    }
  }
  return {geometry,bend};
}

// The fingers and the heel of the thumb stay on the rim. Flex the back
// of the glove from the knuckles toward the elbow. Its palm direction and
// the cross section of its gauntlet are separate constraints: a rigid glove
// would point the cuff back at the driver's face as the grip goes over top.
function makeWrist(rest,side){
  const pivot=new T.Vector3(.15*side,.004,.028);
  const root=new T.Vector3(.146*side,-.043,.105);
  const axis=root.clone().sub(pivot),neutral=axis.clone().normalize();
  const aim=new T.Vector3(),wrist=root.clone(),delta=new T.Vector3(),point=new T.Vector3();
  const arc=new T.Quaternion(),orientation=new T.Quaternion(),rotation=new T.Quaternion();
  const skin=rest.clone(),src=rest.attributes,dst=skin.attributes;
  skin.boundingSphere.radius+=.1;
  const rows=[];
  const [gripStart,gripEnd]=rest.userData.fixedGrip;
  for(let i=0;i<src.position.count;i++){
    const z=src.position.getZ(i);
    if(z<=.018||i>=gripStart&&i<gripEnd)continue;
    const t=(z-pivot.z)/axis.z;
    rows.push({i,t,weight:ease(.018,.09,z),bend:ease(.018,.077,z)});
  }
  for(const a of [dst.position,dst.normal])a.setUsage(T.DynamicDrawUsage);
  function flex(hand,holder,elbow,release){
    const turn=holder.rotation.z*side;
    const amount=ease(.09,1.82,abs(turn))*(1-ease(0,.55,release));
    wrist.copy(root);orientation.identity();
    if(!amount){
      if(hand.geometry===skin)hand.geometry=rest;
      return;
    }
    const lower=turn<0;
    aim.subVectors(elbow,holder.position).applyQuaternion(undoSteer.copy(holder.quaternion).invert()).sub(pivot).normalize();
    arc.identity().slerp(rotation.setFromUnitVectors(neutral,aim),amount*(lower?.73:.69));
    orientation.slerp(rotation.setFromUnitVectors(forward,aim),amount*(lower?.84:.86));
    wrist.copy(axis).applyQuaternion(arc).add(pivot);
    delta.subVectors(wrist,root);
    hand.geometry=skin;
    for(let j=0;j<rows.length;j++){
      const {i,t,weight,bend}=rows[j];
      rotation.set(orientation.x*weight,orientation.y*weight,orientation.z*weight,1+(orientation.w-1)*weight).normalize();
      point.fromBufferAttribute(src.position,i).sub(pivot).addScaledVector(axis,-t).applyQuaternion(rotation);
      point.add(pivot).addScaledVector(axis,t).addScaledVector(delta,t*bend);
      dst.position.setXYZ(i,point.x,point.y,point.z);
      point.fromBufferAttribute(src.normal,i).applyQuaternion(rotation);
      dst.normal.setXYZ(i,point.x,point.y,point.z);
    }
    dst.position.needsUpdate=dst.normal.needsUpdate=true;
  }
  return {wrist,orientation,flex};
}

function monitorSurface(){
  const c=document.createElement('canvas');c.width=598;c.height=348;
  const g=c.getContext('2d'),texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  texture.minFilter=T.LinearFilter;texture.generateMipmaps=false;
  const font='Arial, sans-serif', num='Menlo, monospace';
  const glass=g.createLinearGradient(289,0,362,348);
  glass.addColorStop(0,'rgba(162,192,222,.065)');
  glass.addColorStop(.28,'rgba(162,192,222,.023)');
  glass.addColorStop(.31,'rgba(144,167,183,.005)');
  glass.addColorStop(1,'rgba(2,5,8,.048)');
  const ink='#f6fafc',lime='#6cffc8',amber='#ffcf66',muted='#92a5c5',red='#ff6662';
  function label(value,x,y,size,color=ink,face=font,weight='700'){
    g.fillStyle=color;g.font=weight+' '+size+'px '+face;g.fillText(value,x,y);
  }
  function box(x,y,w,h,col){
    g.fillStyle=col;g.fillRect(x,y,w,h);
  }
  function update(c){
    const batt=clamp(c.battery??1),deploy=clamp(c.deploy??0),rpm=c.rpm??0;
    const shift=rpm>11700,gain=(c.delta??0)<=0;
    box(0,0,598,348,'#04090f');
    box(181,4,236,340,'#0b121b');
    for(const y of [65,133,220,281]){
      box(0,y,179,2,'#3f536c');box(419,y,179,2,'#3f536c');
    }
    g.textBaseline='middle';g.textAlign='center';
    label('P'+(c.pos??4),90,36,59,lime);
    label('L'+(c.lap||1)+'/2',508,36,46,ink);
    label(c.pos===1?'LEAD':Number.isFinite(c.gapAhead)?'−'+c.gapAhead.toFixed(2):'—',90,102,42,lime,num);
    label(c.gapBehind?'+'+c.gapBehind.toFixed(2):'—',509,102,42,amber,num);
    label('TYRE °C',90,156,24,muted);
    label('LIFE %',509,156,24,muted);
    (c.wheels||[]).forEach((w,i)=>{
      const y=191+57*(i>>1), x=i%2?132:46;
      label(w.puncture?'×':Math.round(w.temp??90),x,y,37,w.puncture||w.temp>108?red:ink,num);
      label(Math.round((1-(w.wear??0))*100),x+418,y,37,w.wear>.5?red:ink,num);
    });
    label('BB '+((c.brakeBias??.55)*100).toFixed(1),90,313,31,amber);
    label((gain?'−':'+')+Math.abs(c.delta??0).toFixed(2),508,313,42,gain?lime:red,num);
    label(Math.round(rpm)+' RPM',299,24,30,shift?red:muted);
    label(c.gear||'N',299,130,180,shift?amber:ink,font,'600');
    label(Math.round((c.v||0)*3.6),299,241,68,ink);
    label('KM/H',380,243,18,muted);
    box(187,280,224,8,'#2f4250');box(187,280,224*batt,8,lime);
    box(187,335,224,8,'#2f4250');box(187,335,224*deploy,8,amber);
    const charge=batt<.145?red:lime;
    box(192,302,12,20,charge);box(195,299,6,3,charge);
    box(194,304,8,16,'#101c2c');box(194,320-16*batt,8,16*batt,charge);
    g.fillStyle=amber;g.beginPath();
    for(const [x,y] of [[314,298],[303,314],[312,314],[308,326],[323,307],[315,307]])g.lineTo(x,y);
    g.closePath();g.fill();
    label(Math.round(100*batt)+'%',250,313,33,charge);
    label(Math.round(deploy*100)+'%',366,313,32,amber);
    box(0,0,598,348,glass);
    texture.needsUpdate=true;
  }
  return {texture,update};
}

function lightStrip(){
  const b=new Build();
  for(let j=0;j<15;j++){
    const x=(j-7)*.00795;
    b.lathe([x,.071,.026],'z',[[0,.00366],[.001,.00328],[.0019,.00271],[.00225,.0014],[.00223,0]],white,10);
  }
  const g=b.geometry();
  const cols=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
  cols.setUsage(T.DynamicDrawUsage);
  g.setAttribute('color',cols);
  return g;
}
function displayMaterial(texture,vars){
  const material=new T.MeshBasicMaterial({map:texture,toneMapped:false});
  if(!vars)return material;
  material.name='Telemetry • optical glass';
  material.customProgramCacheKey=()=>'mc-dash-glass';
  material.onBeforeCompile=shader=>{
    const {carBasis,carPlace,grainMap,circuitAtlas}=vars;
    Object.assign(shader.uniforms,{carBasis,carPlace,grainMap,circuitAtlas});
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 viewer,glassNormal;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        viewer=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        glassNormal=mat3(modelMatrix)*normal;
      `);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 viewer,glassNormal;
        uniform mat3 carBasis;
        uniform vec4 carPlace;
        uniform sampler2D grainMap;
        ${circuitProbeGLSL}
      `)
      .replace('#include <opaque_fragment>',`
        vec2 p=vMapUv*2.-1.;
        vec2 uv=abs(p);
        float edge=max(uv.x,uv.y);
        float rim=smoothstep(.958,.998,edge);
        vec3 ray=reflect(normalize(viewer),normalize(glassNormal));
        vec3 local=carBasis*ray;
        float helmet=smoothstep(.139,.422,length(local.xy-vec2(0.,.207)));
        vec3 reflected=circuitRadiance(ray,carPlace.x,.213);
        float dust=texture2D(grainMap,vMapUv*vec2(.747,.511)).b;
        float glare=.019+.071*helmet+.13*rim+.033*smoothstep(.812,.979,dust);
        float scan=.5+.5*cos(522.*p.y);
        float grain=1.-smoothstep(.001,.012,fwidth(p.y));
        outgoingLight*=1.-.036*(1.-scan)*grain;
        outgoingLight=mix(outgoingLight,vec3(.005,.006,.008),rim*.815);
        outgoingLight+=min(vec3(1.811),reflected)*glare;
        #include <opaque_fragment>
      `);
  };
  return material;
}

export function instruments(parent,vars){
  const {texture,update}=monitorSurface(),glow=shiftGlow(parent);
  const screen=new T.Mesh(new T.PlaneGeometry(.15,.086),displayMaterial(texture,vars));
  screen.name='Live telemetry';screen.position.set(0,.019,.02938);parent.add(screen);
  const leds=new T.Mesh(lightStrip(),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide}));
  leds.name='Shift lights';parent.add(leds);
  const attr=leds.geometry.attributes.color,count=attr.count/15;
  const lit=[new T.Color(0x29ff89),new T.Color(0xff3c22),new T.Color(0x5cbbff)];
  const dim=[new T.Color(0x103022),new T.Color(0x341915),new T.Color(0x17283b)];
  let lastFrame=-1000,gear=-1,level=-1;
  return (car,time)=>{
    const tick=Math.floor(time*30);
    if(tick!==lastFrame||gear!==car.gear){
      lastFrame=tick;gear=car.gear;update(car);
    }
    const limit=clamp(Math.floor(((car.rpm||0)-8200)/248),0,15);
    if(level===limit)return;
    level=limit;glow(level);
    for(let j=0;j<15;j++){
      const c=(j<level?lit:dim)[Math.floor(j/5)],v=j<level?1.45:1;
      for(let i=j*count;i<(j+1)*count;i++)attr.setXYZ(i,c.r*v,c.g*v,c.b*v);
    }
    attr.needsUpdate=true;
  };
}

const wristPoint=new T.Vector3(), elbowPoint=new T.Vector3(),forward=new T.Vector3(0,0,1),sa=new T.Vector3();
const undoSteer=new T.Quaternion(),fist=new T.Quaternion(),liftEuler=new T.Euler();
const grip=new T.Vector3(-.146,-.043,.105),shoulder=new T.Vector3(-.139,.529,.067),pole=new T.Vector3();
function ease(a,b,t){
  const k=clamp((t-a)/(b-a));
  return k*k*(3-2*k);
}
const pulse=(a,b,c,t)=>ease(a,b,t)*(1-ease(b,c,t));
function pump(t){
  return pulse(.51,.851,1.162,t)+pulse(1.19,1.479,1.862,t)+pulse(2.245,2.588,2.969,t)+pulse(3.012,3.292,3.89,t);
}
function release(t){
  return ease(.229,.585,t)*(1-ease(4.27,4.847,t));
}
function raiseFist(hand,holder,t,alpha,win){
  const up=ease(.431,.886,t)*(1-ease(3.917,4.422,t));
  const drive=win?pump(t):.82*pulse(.59,1.08,1.56,t)+.39*pulse(2.313,2.91,3.48,t);
  const turn=ease(1.88,3.96,t);
  const stretch=up*drive;
  const yaw=win?-.617-1.127*turn:-1.04+.374*sin(5.36*t);
  // Start by peeling the fist back from the rim. The curved trajectory
  // clears the left arc of the halo, then the knuckles rise above it.
  const x=-.119-up*(.007+.008*sin(6.49*t))-.036*stretch;
  const y=.689+up*(win?.237:.204)+stretch*(win?.144:.076);
  const z=-.125-up*.032+.021*stretch+.011*up*sin(5.291*t);
  undoSteer.copy(holder.quaternion).invert();
  fist.setFromEuler(liftEuler.set(.381+1.034*up+.141*stretch,yaw*up,.102*up+.114*stretch,'YXZ'));
  fist.premultiply(undoSteer);
  hand.quaternion.slerp(fist,alpha);
  sa.set(x,y,z).sub(holder.position).applyQuaternion(undoSteer);
  hand.position.lerpVectors(grip,sa,alpha).sub(sa.copy(grip).applyQuaternion(hand.quaternion));
}

// Intersect the shoulder and wrist reach spheres to find a real elbow.
// Its pole points ahead of the driver to keep the arm away from the helmet.
function elbowForRaisedHand(alpha){
  sa.subVectors(wristPoint,shoulder);
  const distance=Math.max(.06,sa.length());
  sa.multiplyScalar(1/distance);
  const upper=.286,lower=.305;
  const arc=(upper*upper-lower*lower+distance*distance)/(2*distance);
  const height=Math.sqrt(Math.max(0,upper*upper-arc*arc));
  pole.set(-.064,-.37,-1);
  pole.addScaledVector(sa,-pole.dot(sa)).normalize();
  pole.multiplyScalar(height).addScaledVector(sa,arc).add(shoulder);
  elbowPoint.lerp(pole,alpha);
}
let upperArmGeometry;
let clenched;
function upperArm(){
  if(upperArmGeometry)return upperArmGeometry;
  const b=new Build();
  b.part=6;
  const profile=(u,v,pad=0)=>{
    const a=u*TAU,r=.055-.005*v+.0032*sin(27*v+cos(3*a))+pad;
    return [r*cos(a),r*sin(a),v,u,v,.85+.13*sin(27*v+cos(3*a))];
  };
  b.patch(16,26,(u,v)=>profile(u,v),redFabric,true);
  b.patch(16,2,(u,v)=>profile(u,.756+v*.046,.00146),binding,true);
  b.patch(16,1,(u,v)=>profile(u,.782+v*.012,.00183),stitch,true);
  b.ellipsoid([0,0,0],[.057,.057,.191],redFabric,12,6);
  return upperArmGeometry=b.geometry();
}

export function fitArms(body,holder,geos,material){
  let folding;
  const upper=new T.Mesh(upperArm(),material);
  upper.name='Shoulder';upper.visible=false;upper.position.copy(shoulder);
  upper.receiveShadow=true;upper.castShadow=true;body.add(upper);
  const hands=[-1,1].map((side,j)=>{
    const gloveMesh=new T.Mesh(geos.gloves[j],material);
    const cuff=makeCuff(geos.sleeve,geos.gloves[j]);
    const sleeve=new T.Mesh(cuff.geometry,material);
    gloveMesh.name=side<0?'Left glove':'Right glove';
    gloveMesh.receiveShadow=true;sleeve.receiveShadow=true;
    holder.add(gloveMesh);body.add(sleeve);
    return {gloveMesh,sleeve,side,bend:cuff.bend,...makeWrist(geos.gloves[j],side)};
  });
  function update(c,celebrate,time){
    holder.updateMatrix();
    const elapsed=celebrate===true?time-23.3-(c.finish||0):Number(celebrate)||0;
    const rise=release(elapsed),win=(c.pos??1)===1;
    upper.visible=rise>0;
    for(const {side,gloveMesh,sleeve,bend,wrist,orientation,flex} of hands){
      const a=side<0?rise:0;
      gloveMesh.position.set(0,0,0);gloveMesh.quaternion.identity();
      gloveMesh.castShadow=sleeve.castShadow=a>0;
      if(side<0){
        // Close the thumb and fingers after releasing the grip. Share the
        // end poses, updating vertex buffers only while the fingers move.
        const curl=ease(.45,.691,elapsed)*(1-ease(4.17,4.47,elapsed));
        const rest=geos.gloves[0];
        if(curl>0)clenched??=gloveGeometry(-1,'fist');
        if(curl<=0)gloveMesh.geometry=rest;
        else if(curl>=1)gloveMesh.geometry=clenched;
        else{
          folding??=rest.clone();
          for(const channel of ['position','normal']){
            const start=rest.attributes[channel].array,end=clenched.attributes[channel].array;
            const dst=folding.attributes[channel];
            for(let i=0;i<start.length;i++)dst.array[i]=mix(start[i],end[i],curl);
            dst.needsUpdate=true;
          }
          gloveMesh.geometry=folding;
        }
      }
      if(a>0)raiseFist(gloveMesh,holder,elapsed,a,win);
      gloveMesh.updateMatrix();
      // The inside arm tucks down and forward at hairpin lock. The other
      // forearm crosses over it, keeping both wrists locked to their grips.
      const turn=clamp(holder.rotation.z*side/2.93,-1,1);
      const k=turn*turn,lift=sin(turn*1.88);
      elbowPoint.set(side*(.169-.109*k),.405+.086*lift+.102*k,.037-.035*lift+(turn>0?.044:-.12)*k);
      flex(gloveMesh,holder,elbowPoint,a);
      wristPoint.copy(wrist).applyMatrix4(gloveMesh.matrix).applyMatrix4(holder.matrix);
      // Treat the guides as elbow directions. Preserve the actual forearm
      // length as the far hand crosses the dash and the near hand drops.
      sa.subVectors(elbowPoint,wristPoint).setLength(.282);
      elbowPoint.copy(wristPoint).add(sa);
      if(a>0){
        elbowForRaisedHand(a);
        sa.subVectors(elbowPoint,shoulder);
        upper.scale.z=sa.length();upper.quaternion.setFromUnitVectors(forward,sa.normalize());
      }
      sleeve.position.copy(wristPoint);
      sa.copy(elbowPoint).sub(wristPoint);
      sleeve.scale.z=sa.length();
      sleeve.quaternion.setFromUnitVectors(forward,sa.normalize());
      bend(sleeve,holder,gloveMesh,wrist,orientation);
    }
  }
  return {hands,update,upper};
}

let mirrorHousing;
export function mirrors(body,material,texture){
  const mirrorMaterial=new T.MeshBasicMaterial({map:texture||null,color:texture?0xeef5fc:0x9aaec0,toneMapped:false,side:T.DoubleSide});
  if(!mirrorHousing){
    const b=new Build();
    b.loft([[-.062,0,0,.048,.018],[-.054,0,0,.094,.029],[-.039,0,0,.11,.039],[-.026,0,0,.116,.043],[.001,0,0,.117,.045],[.003,0,0,.116,.044],[.0041,0,0,.113,.042],[.0045,0,0,.105,.036]],carbon,28,2,.49);
    b.loft([[-.016,0,0,.116,.044],[-.015,0,0,.117,.045],[-.006,0,0,.1175,.045],[-.005,0,0,.116,.044]],paint,28,1,.49);
    b.loft([[.003,0,0,.115,.043],[.004,0,0,.114,.042],[.005,0,0,.105,.037],[.0055,0,0,.094,.03]],black,28,1,.47);
    b.ellipsoid([0,0,.0022],[.106,.037,.0018],black,24,8,.44);
    b.face([.069,-.017,-.063],[-.069,-.017,-.063],[-.069,.017,-.063],[.069,.017,-.063],mark(13));
    for(const s of [-1,1])b.lathe([.111*s,-.002,.0045],'z',[[0,.0027],[.001,.0023],[.0012,0]],steel,7);
    mirrorHousing=b.geometry();
  }
  const mirrorObjects=[-1,1].map(s=>{
    const arm=new T.Group();arm.name='Mirror '+(s<0?'L':'R');
    arm.position.set(s*.564,.656,-.543);body.add(arm);
    const shell=new T.Mesh(mirrorHousing,material);shell.receiveShadow=true;arm.add(shell);
    const b=new Build();
    b.patch(18,8,(u,v)=>{
      const x=(u-.5)*2,y=(v-.5)*2;
      return [.103*x*(1-.047*y**6),.033*y*(1-.167*x**8),.006+.0025*(1-x*x),(s<0?.97:.48)-u*.45,.25+v*.5];
    });
    const mirror=new T.Mesh(b.geometry(),mirrorMaterial);arm.add(mirror);
    return {arm,s};
  });
  return (c,t)=>{
    const amp=Math.min(.01,.0004+(c.v||0)*.000033+(c.impact||0)*.018);
    for(const {arm,s} of mirrorObjects){
      arm.rotation.set(-.062+amp*sin(t*129+s),-.263*s+amp*cos(t*168+s*7),.013*s+amp*sin(t*103-s*.7));
    }
  };
}
