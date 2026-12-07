import * as T from './vendor/three.module.min.js';
import {standard,box,mesh,rod,stroke,patch,batch,vec,canvasTexture} from './modeling.js';

const body = new T.MeshPhysicalMaterial({color:0x096966,metalness:.61,roughness:.25,clearcoat:.95,clearcoatRoughness:.16,side:T.DoubleSide});
const alloy=standard(0xa9b5b3,.73,.36,{side:T.DoubleSide}), steel=standard(0x68777b,.84,.30);
const graphite=standard(0x171f22,.5,.31,{side:T.DoubleSide}), rubber=standard(0x17191a,.01,.82);
const bright=standard(0xc5cec8,.9,.23), seat=standard(0x756d5b,.035,.69), black=standard(0x090d10,.13,.41);
const glass=new T.MeshPhysicalMaterial({color:0x394e55,metalness:.07,roughness:.13,clearcoat:.75,clearcoatRoughness:.13,envMapIntensity:.51,transparent:true,opacity:.73,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
const white=new T.MeshStandardMaterial({color:0xf4fffc,emissive:0xd6f7ff,emissiveIntensity:5.3});
const red=new T.MeshStandardMaterial({color:0xa82a16,emissive:0xff1f0e,emissiveIntensity:4.3});
const darkred=standard(0x6d201b,.35,.34), caliper=standard(0xb97338,.4,.36);
const axles=[-.91,.91], clamp=T.MathUtils.clamp, mix=T.MathUtils.lerp;
const widths=[[-1.49,.394],[-1.38,.565],[-1.19,.662],[-.91,.694],[-.52,.651],[0,.641],[.52,.646],[.91,.691],[1.18,.632],[1.40,.542],[1.49,.394]];
const heights=[[-1.49,.552],[-1.33,.636],[-.92,.726],[-.48,.684],[.35,.667],[.70,.681],[.92,.688],[1.23,.590],[1.49,.502]];
function interpolate(x,curve) {
  let i=1;while(i<curve.length-1 && x>curve[i][0]) i++;
  const a=curve[i-1],b=curve[i],p=curve[Math.max(i-2,0)],q=curve[Math.min(curve.length-1,i+1)];
  const f=clamp((x-a[0])/(b[0]-a[0]),0,1), d=b[0]-a[0];
  const m=(b[1]-p[1])/(b[0]-p[0])*d, n=(q[1]-a[1])/(q[0]-a[0])*d;
  return (2*f**3-3*f*f+1)*a[1]+(f**3-2*f*f+f)*m+(-2*f**3+3*f*f)*b[1]+(f**3-f*f)*n;
}
const width=x=>interpolate(x,widths), shoulder=x=>interpolate(x,heights);
function sill(x){
  let h=.241+.04*(Math.abs(x)/1.49)**3;
  for(const ax of axles){const d=Math.abs(x-ax);if(d<.344)h=Math.max(h,.292+.341*Math.sqrt(Math.max(0,1-(d/.344)**2)));}
  return h;
}
function crown(x,z){
  const t=Math.abs(z/topWidth(x)),arch=Math.exp(-((Math.abs(x)-.96)**2)/.14);
  const shoulderHaunch=.034*arch*(Math.exp(-((t-.80)**2)/.023)-Math.exp(-.04/.023));
  const pressing=.008*arch*(Math.exp(-((t-.55)**2)/.043)-Math.exp(-.2025/.043));
  return shoulder(x)+.039*(1-t*t)+shoulderHaunch-pressing;
}
function topWidth(x){return width(x)-.034;}
function sideSurface(x,v,s){
  const h=mix(sill(x),shoulder(x),v);
  const waist=Math.exp(-((x/.66)**4)),scallop=.022*waist*Math.exp(-((v-.40)**2)/.068);
  const z=width(x)-.051*(1-v)**3+.010*Math.sin(v*Math.PI)-.034*v**8-scallop;
  return [x,h,z*s];
}
function component(templates) {const g=new T.Group();templates.push(g);return g;}
const parts=[];
const frame=component(parts), panels=component(parts), doors=component(parts), glaze=component(parts), wheel=component(parts), trim=component(parts);
for(const s of [-1,1]){
  box(frame,graphite,-.025,.304,s*.42,2.53,.108,.08);
  box(frame,alloy,-.014,.416,s*.591,2.18,.082,.083);
  rod(frame,steel,[-1.34,.44,s*.47],[-.54,.60,s*.57],.036);
  rod(frame,steel,[.48,.58,s*.55],[1.38,.408,s*.45],.036);
  for(const [a,b] of [[[-.91,.703,.591],[-.49,1.106,.478]],[[-.49,1.106,.478],[.085,1.12,.484]],[[.085,1.12,.484],[.59,.711,.583]]]){
    rod(frame,alloy,[a[0],a[1],a[2]*s],[b[0],b[1],b[2]*s],.040,.041);
  }
  for(const x of axles){
    const pts=[];
    for(let j=0;j<=16;j++){const angle=Math.PI*j/16;pts.push([x+.336*Math.cos(angle),.295+.34*Math.sin(angle),s*.595]);}
    stroke(frame,steel,pts,.023);
    rod(frame,graphite,[x-.23,.27,s*.36],[x,.302,s*.566],.025);
    rod(frame,graphite,[x+.23,.27,s*.36],[x,.302,s*.566],.025);
  }
  // The stamped quarters, nose, rockers and roof form a shell before the door tool release.
  for(const [xa,xb] of [[-1.49,-.536],[.479,1.49]])
    patch(panels,body,Math.ceil((xb-xa)*43),10,(u,v)=>sideSurface(mix(xa,xb,u),v,s));
  patch(panels,body,35,3,(u,v)=>sideSurface(mix(-.536,.479,u),.212*v,s));
  patch(doors,body,36,10,(u,v)=>sideSurface(mix(-.536,.479,u),.212+.788*v,s));
  stroke(panels,graphite,[[-.565,.251,s*.622],[-.28,.245,s*.632],[.21,.251,s*.626],[.565,.265,s*.620]],.013);
  for(const [x0,delta] of [[-.536,.004],[.480,-.015]]){
    const pts=[];
    for(let j=0;j<=7;j++){const t=j/7,x=x0+t*delta;const p=sideSurface(x,.215+t*.777,s);p[2]+=.003*s;pts.push(p);}
    stroke(doors,black,pts,.0048);
  }
  box(doors,graphite,-.354,.601,s*.646,.134,.018,.018);
  box(doors,bright,-.354,.606,s*.654,.092,.007,.011);
  for(const ax of axles){
    const lip=[],well=[];
    for(let j=0;j<=22;j++){
      const a=Math.PI*j/22,x=ax+.344*Math.cos(a), y=.292+.341*Math.sin(a);
      lip.push([x,y+.002,s*(width(x)-.046)]);
      well.push([x,y-.009,s*(width(x)-.058)]);
    }
    stroke(panels,body,lip,.010);
    stroke(panels,rubber,well,.013);
    patch(trim,graphite,21,3,(u,v)=>{
      const a=u*Math.PI,x=ax+.345*Math.cos(a);
      return [x,.291+.345*Math.sin(a),s*mix(.44,width(x)-.056,v)];
    });
  }
  const sideX=[-.941,-.498,.091,.615], sideY=[.723,1.112,1.124,.706], sideZ=[.588,.474,.477,.582];
  for(let k=0;k<3;k++){
    patch(glaze,glass,11,5,(u,v)=>{
      const x=mix(sideX[k],sideX[k+1],u),y=mix(sideY[k],sideY[k+1],u),z=mix(sideZ[k],sideZ[k+1],u);
      return [x,mix(shoulder(x)+.040,y,v),s*(mix(.592,z,v)+.005*Math.sin(Math.PI*u)*Math.sin(Math.PI*v))];
    });
  }
  // B pillar, painted structural C pillar and slim black seals around flush glass.
  rod(glaze,black,[-.223,.727,s*.594],[-.283,1.129,s*.479],.047,.028);
  stroke(glaze,black,[[-.942,.726,s*.595],[-.51,.731,s*.602],[.18,.713,s*.600],[.615,.708,s*.587]],.014);
  stroke(glaze,bright,[[-.906,.730,s*.603],[-.48,.728,s*.607],[.17,.712,s*.604],[.576,.703,s*.592]],.0036);
  patch(panels,body,12,5,(u,v)=>{
    const x=mix(-.973,-.49,u),y=mix(.730,1.132,u)+.016*Math.sin(u*Math.PI);
    const width=mix(.118,.067,u);
    return [x+width*(1-v),y-.014*(1-v),s*(mix(.552,.468,u)+v*(.027-.008*u)+.006*Math.sin(v*Math.PI))];
  });
  patch(panels,body,12,4,(u,v)=>{
    const x=mix(.612,.097,u),y=mix(.709,1.14,u)+.015*Math.sin(u*Math.PI);
    return [x+.032*v,y-.007*v,s*(mix(.58,.477,u)-v*.026)];
  });
  for(const [a,b] of [[[-.91,.721,.582],[-.488,1.122,.475]],[[.091,1.13,.479],[.615,.709,.594]]])
    rod(glaze,black,[a[0],a[1],s*a[2]],[b[0],b[1],s*b[2]],.010);
  rod(trim,graphite,[.393,.713,s*.611],[.356,.756,s*.735],.026);
  const mirror=mesh(trim,new T.SphereGeometry(1,12,9),body,.36,.76,s*.748);mirror.scale.set(.086,.042,.054);
}
box(frame,steel,-.03,.306,0,2.46,.056,.95);
for(const x of [-1.32,-.91,-.58,-.23,.23,.59,.91,1.33]){
  box(frame,alloy,x,.363,0,.058,.073,x===1.33?1.01:1.12);
  if(Math.abs(x)<.60)box(frame,graphite,x,.389,0,.12,.016,.86);
}
for(const x of [-.455,.094])rod(frame,alloy,[x,1.113,-.477],[x,1.113,.477],.038,.03);
for(const x of [-1.28,-1.05,.72,1.13]){
  rod(frame,alloy,[x,.414,-.47],[x+.15,.463,.47],.022);
}
// Carpets, sport-seat bolsters and a rear parcel shelf keep the glazing optically grounded.
box(trim,graphite,-.11,.371,0,1.51,.052,1.092);
box(trim,graphite,-.01,.274,0,2.72,.042,1.024);
box(trim,graphite,-.79,.637,0,.426,.062,1.013);
for(const s of [-1,1]){
  const y=.438,z=s*.278;
  for(const side of [-1,1]){
    const bol=box(trim,seat,-.122,.505,z+.147*side,.362,.083,.062);bol.rotation.z=-.108;
    const bolster=box(trim,seat,-.286,.655,z+.142*side,.072,.251,.065);bolster.rotation.z=.22;
  }
  const base=box(trim,seat,-.137,y,z,.43,.089,.335);base.rotation.z=-.05;
  const back=box(trim,seat,-.309,.601,z,.08,.373,.32);back.rotation.z=.215;
  const head=mesh(trim,new T.SphereGeometry(1,10,7),seat,-.349,.843,z);head.scale.set(.057,.092,.113);
  for(let j=0;j<5;j++)box(trim,graphite,-.241,.540+j*.037,z,.009,.006,.190);
  const rear=box(trim,seat,-.606,.626,z,.063,.189,.301);rear.rotation.z=.26;
  box(trim,seat,-.652,.73,z,.073,.083,.14);
}
box(trim,graphite,.384,.682,0,.223,.087,1.02);
const steering=mesh(trim,new T.TorusGeometry(.098,.014,7,22),black,.235,.762,.281);
steering.rotation.y=Math.PI*.43;
box(trim,black,.308,.716,.281,.079,.057,.192);
box(trim,graphite,-.09,.477,0,.479,.099,.099);
box(trim,graphite,.373,.700,-.17,.122,.066,.25);
for(const [xa,xb] of [[-1.49,-.875],[.565,1.49]])
  patch(panels,body,24,18,(u,v)=>{const x=mix(xa,xb,u),z=(v*2-1)*topWidth(x);return [x,crown(x,z),z];});
for(const s of [-1,1]){
  patch(panels,body,26,4,(u,v)=>{const x=mix(-.875,.565,u),z=s*mix(.562,topWidth(x),v);return [x,crown(x,z),z];});
  const hood=[];for(let i=0;i<=10;i++){const k=i/10,x=mix(.633,1.392,k),z=s*topWidth(x)*(.78-.18*k);hood.push([x,crown(x,z)+.003,z]);}
  stroke(panels,black,hood,.004);
}
function cabinAx(u,which){
  if(which==='windscreen')return [mix(.64,.10,u),mix(.711,1.139,u)+.021*Math.sin(u*Math.PI),mix(.558,.464,u)];
  return [mix(-.99,-.49,u),mix(.731,1.127,u)+.016*Math.sin(u*Math.PI),mix(.548,.465,u)];
}
for(const side of ['windscreen','hatch'])patch(glaze,glass,10,14,(u,v)=>{
  const [x,h,w]=cabinAx(u,side),k=2*v-1;return [x+.023*(1-k*k)*(side==='hatch'?-1:1),h+.016*(1-k*k),w*k];
});
patch(panels,body,12,18,(u,v)=>{
  const k=2*v-1;return [mix(-.493-.017*(1-k*k),.112+.015*(1-k*k),u),mix(1.127,1.14,u)+.027*Math.sin(u*Math.PI)+.023*(1-k*k),(.473+.006*Math.sin(u*Math.PI))*k];
});
for(const x of [-1.486,1.486]){
  const sign=Math.sign(x);
  patch(panels,body,16,6,(u,v)=>{const k=2*u-1;return [x+sign*.009*Math.sin(v*Math.PI)*(1-k*k),mix(.285+.016*k*k,crown(x,k*topWidth(x)),v),k*topWidth(x)];});
  const pts=[];for(let j=0;j<=12;j++){const z=(j/6-1)*.42;pts.push([x+sign*.006,.30+.019*(z/.42)**2,z]);}
  stroke(trim,graphite,pts,.037);
}
// A recessed grille, narrow split apertures and a wrapping blade give the nose a readable face.
function fascia(side,material,z0,z1,y0,y1,depth){
  patch(trim,material,12,4,(u,v)=>{
    const z=mix(z0,z1,side>0?1-u:u),y=mix(y0,y1,v),inset=Math.max(0,Math.abs(z)-.30);
    return [side*(depth-.80*inset*inset/.22),y,z];
  });
}
fascia(1,black,-.321,.321,.314,.423,1.506);
for(let j=0;j<3;j++)fascia(1,graphite,-.302,.302,.330+j*.029,.339+j*.029,1.513);
for(const s of [-1,1]){
  const intake=box(trim,black,1.479,.387,s*.371,.036,.119,.119);intake.rotation.y=s*.32;
  for(let j=0;j<3;j++)box(trim,graphite,1.5,.348+j*.032,s*.361,.013,.008,.074);
}
fascia(-1,graphite,-.445,.445,.288,.375,1.514);
for(const z of [-.34,-.17,0,.17,.34]){
  const fin=box(trim,black,-1.466,.286,z,.155,.061,.016);fin.rotation.z=-.11;
}
for(const s of [-1,1]){
  const front=[[1.516,.469,s*.175],[1.513,.477,s*.349],[1.496,.491,s*.422],[1.454,.517,s*.483],[1.375,.551,s*.562]];
  stroke(trim,black,front,.030);
  // The optical strip sits on the outside face of the smoked lens and then wraps over the fender.
  stroke(trim,white,front.map(([x,y,z],i)=>[x+.031*(1-i*.10),y+.013+i*.0015,z+s*(.003+i*.006)]),.011);
  const projectors=[[1.535,.459,s*.342],[1.533,.461,s*.378],[1.523,.472,s*.412]];
  for(const [x,y,z] of projectors){const led=mesh(trim,new T.SphereGeometry(1,8,6),white,x,y,z);led.scale.set(.013,.013,.018);}
  const tail=[[-1.513,.506,s*.01],[-1.514,.511,s*.295],[-1.493,.524,s*.417],[-1.445,.546,s*.483],[-1.36,.567,s*.569]];
  stroke(trim,black,tail,.025);
  stroke(trim,red,tail.map(([x,y,z],i)=>[x-.028*(1-i*.085),y+.008+i*.002,z+s*(.002+i*.006)]),.0120);
  const lower=[[-1.528,.485,s*.279],[-1.526,.49,s*.377],[-1.49,.512,s*.442]];
  stroke(trim,darkred,lower,.010);stroke(trim,red,lower.map(([x,y,z])=>[x-.010,y+.0005,z+s*.002]),.005);
  stroke(trim,darkred,[[-1.475,.335,s*.396],[-1.448,.341,s*.451]],.011);
  // Hood swage follows the wave of the front fender into the sill.
  const belt=[];for(let i=0;i<=12;i++){const x=mix(-.55,.54,i/12),v=.815-.09*Math.sin(Math.PI*i/12);const pos=sideSurface(x,v,s);pos[2]+=.001*s;belt.push(pos);}
  stroke(doors,body,belt,.005);
}
const plateTex=canvasTexture(160,52,(ctx,w,h)=>{
  ctx.fillStyle='#c4cdc2';ctx.fillRect(0,0,w,h);ctx.fillStyle='#27312f';
  ctx.font='bold 31px Menlo, monospace';ctx.textAlign='center';ctx.fillText('NS 014',w/2,37);
  ctx.fillRect(4,6,4,4);ctx.fillRect(w-8,6,4,4);
});
const plateMat=new T.MeshStandardMaterial({map:plateTex,metalness:.22,roughness:.43});
box(trim,black,-1.513,.410,0,.035,.108,.309);
const plate=mesh(trim,new T.PlaneGeometry(.275,.082),plateMat,-1.533,.410,0);plate.rotation.y=-Math.PI/2;
const profile=[[.203,-.079],[.25,-.089],[.276,-.081],[.295,-.058],[.302,-.035],[.302,.034],[.295,.062],[.278,.079],[.249,.09],[.202,.079]];
const tire=mesh(wheel,new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),48),rubber);
tire.rotation.x=Math.PI/2;
function axleDisk(mat,r,depth,z){
  const m=mesh(wheel,new T.CylinderGeometry(r,r,depth,36),mat,0,0,z);m.rotation.x=Math.PI/2;
}
axleDisk(black,.216,.125,0);axleDisk(steel,.177,.013,.062);
const rim=mesh(wheel,new T.TorusGeometry(.207,.012,8,42),bright,0,0,.078);
box(wheel,caliper,.108,.045,.065,.045,.116,.024);
const spokeOutline=new T.Shape();
spokeOutline.moveTo(.04,-.031);spokeOutline.lineTo(.09,-.023);spokeOutline.lineTo(.196,.037);
spokeOutline.lineTo(.200,.060);spokeOutline.lineTo(.162,.060);spokeOutline.lineTo(.083,.015);
spokeOutline.lineTo(.04,.020);spokeOutline.closePath();
const spokeGeo=new T.ExtrudeGeometry(spokeOutline,{depth:.014,bevelEnabled:true,bevelSegments:1,bevelSize:.003,bevelThickness:.002});
for(let j=0;j<5;j++){
  const a=2*Math.PI*j/5, spoke=mesh(wheel,spokeGeo,bright,0,0,.071);spoke.rotation.z=a;
  rod(wheel,graphite,[.069*Math.cos(a-.11),.069*Math.sin(a-.11),.085],[.187*Math.cos(a+.09),.187*Math.sin(a+.09),.085],.006);
  const b=a+Math.PI*.4;
  rod(wheel,steel,[.064*Math.cos(b),.064*Math.sin(b),.079],[.199*Math.cos(b-.30),.199*Math.sin(b-.30),.075],.011,.019);
}
axleDisk(graphite,.055,.019,.087);axleDisk(bright,.024,.012,.100);
for(let j=0;j<5;j++){
  const a=2*Math.PI*j/5+.2;
  const lug=mesh(wheel,new T.CylinderGeometry(.008,.008,.013,6),bright,.04*Math.cos(a),.04*Math.sin(a),.098);
  lug.rotation.x=Math.PI/2;
}
for(const g of parts)batch(g);

const shadowTex=canvasTexture(128,64,(c,w,h)=>{
  c.scale(w/2,h/2);c.translate(1,1);
  const grad=c.createRadialGradient(0,0,.17,0,0,1);
  grad.addColorStop(0,'rgba(7,10,12,.81)');grad.addColorStop(.63,'rgba(7,9,10,.66)');grad.addColorStop(1,'rgba(6,8,8,0)');
  c.fillStyle=grad;c.fillRect(-1,-1,2,2);
});
const shadowMat=new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
const shadowGeo=new T.PlaneGeometry(3.7,1.85);
const bareColor=new T.Color(0xb7bcbb), finalColor=body.color.clone();

const transferX=-3, feedZ=-.92, rackY=4.91;
const ease=t=>(t=clamp(t,0,1),t*t*(3-2*t));
function transferPosition(progress,dollyX){
  const slide=ease(progress/.65),drop=ease((progress-.34)/.66);
  return [mix(transferX,dollyX,progress),mix(rackY,3.24,drop)+.095*Math.sin(slide*Math.PI),feedZ*(1-slide)];
}

// The fixed magazine and the passing chassis share one pickup pose while the gripper carries the pressing.
export function buildBodyTransfer(scene){
  const station=new T.Group(), cart=new T.Group(), head=new T.Group();
  const railFinish=standard(0x7a8587,.75,.39),powder=standard(0x495a60,.57,.40),strap=standard(0xb48c49,.54,.36);
  const stockFinish=body.clone();stockFinish.color.copy(bareColor);stockFinish.clearcoat=.08;stockFinish.roughness=.40;stockFinish.metalness=.77;
  const stock=panels.clone();stock.traverse(m=>{if(m.material===body)m.material=stockFinish;});
  stock.position.set(transferX,rackY,feedZ);
  // Twin rack arms hold a nested reserve pressing. The shallow gantry occupies the bay above the die.
  for(const dx of [-1.07,1.07]){
    box(station,powder,transferX+dx,4.15,-1.68,.082,1.89,.099);
    box(station,railFinish,transferX+dx,rackY+.29,feedZ,.105,.069,1.32);
    rod(station,powder,[transferX+dx,rackY-.19,-1.68],[transferX+dx,rackY+.25,-.80],.036,.034);
    for(const z of [feedZ-.52,feedZ+.52])box(station,black,transferX+dx,rackY+.343,z,.105,.066,.097);
  }
  rod(station,powder,[transferX,6.98,-3.96],[transferX,6.53,-1.64],.081,.12);
  rod(station,railFinish,[transferX,6.60,-3.97],[transferX,6.53,-1.64],.066,.072);
  box(station,powder,transferX,6.51,-.67,.135,.148,1.74);
  box(station,railFinish,transferX,6.431,-.67,.173,.031,1.74);
  box(cart,graphite,0,0,0,.262,.132,.335);
  for(const z of [-.119,.119])for(const x of [-.098,.098]){
    const roller=mesh(cart,new T.CylinderGeometry(.056,.056,.054,12),railFinish,x,.049,z);roller.rotation.z=Math.PI/2;
  }
  box(head,strap,0,1.31,0,2.33,.076,.076);
  for(const x of [-1.07,1.07]){
    rod(head,strap,[x,1.30,-.39],[x,1.30,.39],.053,.052);
    for(const z of [-.375,.375]){
      rod(head,railFinish,[x,1.28,z],[x,.728,z],.019);
      mesh(head,new T.CylinderGeometry(.036,.052,.039,12),black,x,.711,z);
    }
  }
  batch(station);batch(cart);batch(head);scene.add(station,cart,head,stock);
  const wires=[];
  for(const dx of [-.067,.067]){
    const line=mesh(scene,new T.CylinderGeometry(.008,.008,1,6),graphite);
    wires.push([line,dx]);
  }
  return time=>{
    const phase=((time%7)+7)%7;
    const p=ease((phase-5.95)/.98);
    const dollyX=-8+5*ease((phase-4.4)/2.6);
    let [x,y,z]=transferPosition(p,dollyX);
    // After releasing the body, the empty pickup head rises clear of the roof before sliding back.
    if(phase<5.95){
      const rise=ease(phase/1.04),ret=ease((phase-.64)/.96);
      x=transferX;y=mix(3.24,rackY,rise);z=feedZ*ret;
    }
    head.position.set(x,y,z);cart.position.set(transferX,6.375,z);
    const top=6.308, bottom=y+1.34;
    for(const [line,dx] of wires){
      line.position.set(x+dx,(top+bottom)*.5,z);line.scale.y=Math.max(.002,top-bottom);
    }
    const lift=phase<5.95?ease(phase/1.24):1-ease(p/.18);
    stock.position.y=rackY-.079*(1-lift);
  };
}

// A moving edge of deposited paint travels from the nose back across both doors.
function makeSprayFinish(){
  const finish=body.clone(),progress={value:0};
  finish.userData.sprayProgress=progress;
  finish.onBeforeCompile=shader=>{
    shader.uniforms.coatProgress=progress;shader.uniforms.alloyTint={value:bareColor};shader.uniforms.paintTint={value:finalColor};
    shader.vertexShader='varying vec3 coatPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n coatPoint=position;');
    shader.fragmentShader='varying vec3 coatPoint;uniform float coatProgress;uniform vec3 alloyTint;uniform vec3 paintTint;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float wisps=.037*sin(dot(coatPoint,vec3(17.3,15.2,7.8)))+.018*sin(dot(coatPoint,vec3(43.1,7.7,28.3)));
      float edge=mix(1.86,-1.86,coatProgress);
      float film=smoothstep(edge-.23,edge+.23,coatPoint.x+wisps+.042*abs(coatPoint.z));
      diffuseColor.rgb=mix(alloyTint,paintTint,film);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(.40,.25,film);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=mix(.77,.61,film);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat=mix(.08,.95,film);');
  };
  finish.customProgramCacheKey=()=>'nightshift-spray';
  return finish;
}

export function makeCar(variant='line'){
  const car=new T.Group(), chassis=frame.clone(), skin=panels.clone(), doorPair=doors.clone(), windows=glaze.clone(), finish=trim.clone(), wheels=new T.Group();
  const coat=variant==='shell'?alloy:makeSprayFinish();
  car.add(chassis,skin,doorPair);
  for(const unit of [skin,doorPair,finish])unit.traverse(m=>{if(m.material===body)m.material=coat;});
  if(variant==='shell')return car;
  car.add(windows,finish,wheels);
  for(const x of axles)for(const s of [-1,1]){
    const w=wheel.clone();w.position.set(x,.302,s*.588);if(s<0)w.rotation.y=Math.PI;
    wheels.add(w);
  }
  const shadow=mesh(car,shadowGeo,shadowMat,0,.008,0);shadow.rotation.x=-Math.PI/2;
  car.userData.setAssembly=(paneled,paint,finished,roll,formed=paneled)=>{
    skin.visible=formed>0;doorPair.visible=paneled;chassis.visible=!finished;finish.visible=finished;windows.visible=finished;wheels.visible=finished;
    if(formed>0&&formed<1){
      const [x,y,z]=transferPosition(formed,car.position.x);
      skin.position.set(x-car.position.x,y-car.position.y,z);
    }else skin.position.set(0,0,0);
    coat.userData.sprayProgress.value=paint;
    for(const w of wheels.children){w.rotation.order='YXZ';w.rotation.z=w.position.z>0?-roll:roll;}
  };
  return car;
}
