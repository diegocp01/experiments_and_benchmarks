import {reinGrip} from './reins.js';
import {jewel} from './regalia.js';
import {M,C} from './mesh.js';
import {TAU,PI,abs,sin,cos,min,max,mix,clamp,smooth,unit,cross,add,sub,mul,tint,blend,lerp3} from './math.js';

// Cross-sections share a transverse axis, which keeps the fingernail
// facing out as the joints flex. Section radii, blush and the dorsal shape
// are interpolated independently of the path around the tool.
function surface(g,keys,axis,colour,mat,n=11,steps=2,palm=false) {
 const top=keys.length-1,L=top*steps;
 if(g.reducedHand){
  // Select a coarser grid on the same knuckles. Keep the finger arcs,
  // thumbs and spaces between them even when the nails are subpixel.
  const across=palm?9:6,along=palm?7:8;
  const sample=(u,v)=>g.count+Math.round(v*L/along)*(n+1)+Math.round(u*n/across);
  for(let i=0;i<along;i++)for(let j=0;j<across;j++){
   const a=sample(j,i),b=sample(j+1,i),c=sample(j+1,i+1),d=sample(j,i+1);
   g.reducedHand.push(a,b,c,a,c,d);
  }
 }
 function sample(u){
  const v=clamp(u/steps,0,top),i=min(top-1,Math.floor(v)),t=v-i;
  const p=keys[max(i-1,0)],a=keys[i],b=keys[i+1],q=keys[min(i+2,top)];
  return a.map((x,j)=>{
   const y=b[j],m=(y-p[j])*.45,w=(q[j]-x)*.45;
   return mix(x,y,t*t*(3-2*t))+t*(1-t)*((1-t)*m-t*w);
  });
 }
 const tube=[];
 let run=0;
 for(let i=0;i<=L;i++){
  const row=sample(i),c=row.slice(0,3),r=max(.00017,row[3]),w=max(.00017,row[4]);
  const dir=unit(sub(sample(i+.19),sample(i-.19)));
  const norm=unit(cross(axis,dir)),lat=unit(cross(dir,norm));
  if(i)run+=Math.hypot(...sub(c,tube[i-1].c));
  const profile=[];
  for(let j=0;j<n;j++){
   let a=TAU*j/n,s=sin(a),k=cos(a),len=r;
   if(palm){
    // Shallow dorsal tendons from the wrist to the knuckles.
    const t=i/L;
    const flex=smooth(.09,.84,t)*(1-smooth(.89,.994,t));
    let tendon=0;
    for(let f of [-.692,-.233,.219,.692]){
     const x=abs(s-f*(.51+.49*t));
     tendon+=1.-smooth(.012,.182,x);
    }
    len+=k>=0?(.0027*tendon-.00067)*flex:-.002*sin(PI*t);
    k=Math.sign(k)*Math.pow(abs(k),.741);
   }
   profile.push(add(c,add(mul(norm,k*len),mul(lat,w*s))));
  }
  tube.push({c,r,w,profile,len:run,blush:row[5],norm,dir,lat});
 }
 const at=(i,j)=>tube[clamp(i,0,L)].profile[(j+n)%n];
 for(let i=0;i<=L;i++){
  const {c,r,w,len,blush,norm}=tube[i];
  for(let j=0;j<=n;j++){
   const p=at(i,j);
   let N=unit(cross(sub(at(i,j+1),at(i,j-1)),sub(at(i+1,j),at(i-1,j))));
   let tone=blend(colour,0xb37160,blush);
   if(mat===M.skin){
    const side=cos(TAU*j/n);
    const flexJoint=smooth(.134,.294,blush),d=i/L;
    const valley=palm?0:Math.pow(Math.abs(sin(TAU*j/n)),6);
    const pad=palm?0:Math.pow(.5+.5*sin(len*662+side*1.728),5)*flexJoint;
    tone=tint(tone,.967+.063*side+.023*sin(7.4*d)-.174*valley-.12*pad);
   }
   const k=g.vertex(p,N,[TAU*.5*(r+w)*j/n,len],tone,mat);
   if(i&&j)g.indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
  }
 }
 return tube;
}

function nail(g,tube,weight=1,flush=false){
 // A gently domed nail plate with a darker bed and an uneven ivory edge.
 const tip=tube.length-1;
 const end=tube[tip-8],base=tube[tip-12];
 const front=unit(sub(end.c,base.c));
 const side=unit(cross(front,end.norm));
 const top=unit(cross(side,front));
 const mid=add(end.c,mul(top,end.r*(flush?.882:.938)));
 for(let i=0;i<=6;i++)for(let j=0;j<=8;j++){
  const q=i/6,t=j/4-1,u=weight*q;
  const width=.00623*weight*(.839+.161*sin(q*PI));
  const z=weight*((q-.622)*(flush?.0103:.0132)+(.00197-.00365*q)*t*t);
  const p=add(mid,add(mul(front,z),add(mul(side,width*t),mul(top,.00132-.00187*t*t-.0007*(q-.5)**2))));
  const normal=unit(add(top,add(mul(side,t*.412),mul(front,(q-.5)*.39))));
  const c=i===6?0xedd6bc:i===0?0xba826d:tint(0xe6bfa8,1-t*t*.127);
  const k=g.vertex(p,normal,[t,q],c,M.nail);
  if(i&&j)g.indices.push(k-10,k-9,k,k-10,k,k-1);
 }
}

// A garnet seal sits over the proximal joint of the ring finger. Its
// frame comes from the finger spline so it turns with the hand.
export function signet(g,slot,a){
 const R=a.r*.993;
 g.mark(slot);
 g.frame(a.c,a.lat,a.dir,a.norm,()=>{
  for(let h of [-.0053,-.0038,.0038,.0053]){
   const r=h<-.005||h>.005?.00071:.00121;
   g.tilt(0,h,0,PI/2,0,()=>g.torus(0,0,0,R+.00029,r,h<0?0xeaad53:0xdca050,M.gold,26,6));
  }
  g.cyl(0,0,0,R+.00019,R+.00018,.0098,0xbc7c37,M.gold,32,false);
  g.ball(0,0,R,.0097,.0102,.0031,0xa87839,M.gold,19,7);
  g.torus(0,0,R+.0014,.0079,.00119,0xefbf6a,M.gold,24,6);
  jewel(g,0,0,R+.0017,.0069,.0035,0x53101d,12);
  for(let i=0;i<12;i++){
   const a=TAU*i/12;
   g.ball(.00798*sin(a),.00814*cos(a),R+.00248,.00081,.00081,.00071,C.gold,M.gold,8,4);
  }
 });
 g.mark(slot,1);
}

// Curled grasp in the handle's reference frame. The ends of the fingers
// disappear into the pads at the sides of the palm, away from the thumb.
export function grip(g,i,slot=i?14:15,riding=false) {
 const s=i?1:-1,axis=[0,0,-s],flesh=riding?0x4f3629:0xe7c8b1;
 const material=riding?M.leather:M.skin;
 const span=v=>v.map(([x,...rest])=>[s*x,...rest]);
 g.mark(slot,riding?0:1);
 surface(g,span([
  [.014,-.047,-.008,.011,.025,.26],[.024,-.038,-.007,.021,.036,.116],
  [.03,-.021,-.005,.023,.045,.079],[.034,-.002,0,.021,.049,.053],
  [.035,.014,.001,.018,.048,.112],[.029,.024,.003,.014,.044,.214],
  [.027,.031,.003,.006,.036,.182],[.027,.032,.003,.0005,.026,.396]
 ]),axis,flesh,material,28,3,true);
 for(let k=0;k<4;k++){
  const z=[-.0315,-.0113,.0106,.0326][k],r=[.0089,.0101,.0111,.0104][k],l=[.803,.929,1.,.959][k];
  const y=.0038*(2-k);
  const keys=[
    [.041,.009,z,.009,.011,.103],[.036,.024,z,.013,r*1.02,.23],
    [.028,.031,z,.0122,r*1.078,.19],[.02,.034,z,.0111,r,.107],
    [.006,.034,z,.0107,r,.088],[-.003,.035,z,.0106,r*.989,.167],
    [-.013,.034,z,.0113,r*1.036,.235],[-.022,.032,z,.0118,r*.995,.3],
    [-.027,.027,z,.0105,r,.186],[-.031,.017,z+.0004,.0094,r*.932,.189],
    [-.033,.009,z+.0009,.01,r*.916,.249],[-.033,-.001,z+.001,.0096,r*.884,.151],
    [-.033,-.009,z+.001,.0091,r*.863,.122],[-.03,-.015,z+.001,.0089,r*.886,.166],
    [-.026,-.02,z+.001,.0061,r*.686,.133],[-.022,-.023,z+.001,.0017,.0026,.217],
    [-.021,-.024,z+.001,.00021,.00028,.181]
  ];
  for(let j=0;j<keys.length;j++){
   const a=keys[j],u=j/(keys.length-1);
   a[0]*=l;a[1]+=(y-.002)*u*u-.008*(1.-l)*sin(PI*u);
   a[2]+=(k-1.48)*.0023*sin(PI*u*1.47)+.0008*sin(7*u+k);
   a[3]*=r/.0109*(1+.073*cos(u*TAU*2.48));
   a[4]*=1.+.079*cos(2.6*TAU*u-.5);
  }
  const tip=surface(g,span(keys),axis,flesh,material,11);
  if(!riding)nail(g,tip,l*.92);
  else{
   // The middle row overlaps its neighbour over each knuckle.
   g.mark(slot,6);
   for(let [first,last] of [[0,5],[5,9],[9,14],[14,20]]){
    const at=(u,v)=>{
     const row=tip[v],a=u*1.181;
     const pad=.00194+.00057*cos(PI*u)-(v===last||v===first?.00161:0);
     return add(row.c,add(mul(row.norm,(row.r+pad)*cos(a)),mul(row.lat,(row.w+pad)*sin(a))));
    };
    for(let v=first;v<=last;v++)for(let h=0;h<=9;h++){
     const u=2*h/9-1;
     const a=sub(at(u+.053,v),at(u-.053,v)),b=sub(at(u,min(v+1,last)),at(u,max(v-1,first)));
     const k=g.vertex(at(u,v),unit(cross(a,b)),[u*r,tip[v].len],v===last||v===first?0x675344:0xc8c5bf,M.iron);
     if(v!==first&&h)g.indices.push(k-11,k-10,k,k-11,k,k-1);
    }
    g.ball(...at(.14,first+2),.00161,.00173,.00172,C.brass,M.gold,7,4);
   }
   g.mark(slot);
  }
 }
 // Thenar muscle, thumb saddle, joint and pad. The thumb lies across
 // the first two fingers and is visible above the backs of their nails.
 const thumb=surface(g,span([
  [.033,-.013,.012,.014,.019,.135],[.027,-.023,.022,.02,.024,.074],
  [.014,-.032,.034,.018,.02,.078],[.001,-.036,.042,.016,.017,.139],
  [-.014,-.035,.044,.015,.0142,.189],[-.026,-.031,.041,.014,.0139,.177],
  [-.036,-.023,.036,.0135,.0136,.263],[-.04,-.016,.031,.0132,.013,.111],
  [-.043,-.009,.025,.0124,.012,.143],[-.045,.0003,.02,.011,.011,.122],
  [-.045,.004,.017,.0084,.008,.13],[-.044,.008,.014,.0042,.004,.14],
  [-.044,.009,.013,.0002,.0002,.181]
 ]),[0,0,s],flesh,material,14,2);
 if(!riding)nail(g,thumb,1.174);
}


// Relaxed hands in forearm space. The king's extended hand has its
// own mobile wrist and continuous knuckle surface in palm.js.
export function glove(g,bone,metal){
 const s=bone===5?-1:1,axis=[0,0,s];
 const c=metal?0x827064:0xe8c9b8,m=metal?M.leather:M.skin;
 const span=v=>v.map(([x,...rest])=>[s*x,...rest]);
 g.mark(bone,metal?0:1);
 surface(g,span([
  [0,-.218,0,.028,.032,.141],[0,-.238,0,.03,.034,.126],[0,-.249,0,.032,.038,.156],
  [0,-.268,0,.027,.037,.126],[0,-.286,.001,.0232,.041,.106],
  [.004,-.301,.001,.0224,.044,.059],[.006,-.316,0,.0196,.045,.082],
  [.006,-.334,.001,.0153,.045,.139],[.005,-.341,0,.012,.04,.196],
  [.004,-.348,.001,.003,.031,.258],[.004,-.35,.001,.00021,.023,.31]
 ]),axis,c,m,24,2,true);
 for(let f=0;f<4;f++){
  const z=[-.0315,-.011,.011,.0336][f],l=[.062,.076,.082,.078][f],r=[.0094,.0103,.011,.0106][f];
  const flex=.59+.088*f;
  const keys=[[.007,-.318,z,r*1.26,r*.993,.127],[.007,-.328,z,r*1.387,r*1.061,.158]];
  let xyz=[.006,-.338+.004*abs(f-2),z];
  const sizes=[.484,.291,.225];
  for(let j=0;j<3;j++){
   const a=flex*(.17+j*.826)+.024;
   const D=[-.896*sin(a),-cos(a),(f-1.5)*.057],len=l*sizes[j];
   for(let [t,w,b] of [[0,1.116,.161],[.21,.983,.126],[.631,.956,.08],[.832,1,.106]]){
    const p=add(xyz,mul(D,len*t)),W=r*w*(1.-j*.076);
    keys.push([...p,W*1.039,W,b]);
   }
   xyz=add(xyz,mul(D,len));
  }
  keys.push([...xyz,r*.82,r*.829,.131]);
  const v=unit(sub(xyz,keys.at(-4)));
  for(const [t,w] of [[.41,.766],[.671,.612],[.792,.357],[.856,.028]]){
   keys.push([...add(xyz,mul(v,r*t)),r*w,r*w,.15]);
  }
  const tube=surface(g,span(keys),axis,c,m,metal?9:11,metal?1:2);
  if(!metal)nail(g,tube,r/.0107);
  else{
   g.mark(bone,6);
   for(let j of [2,6,10]){
    const {c:p,norm}=tube[j];
    const k=add(p,mul(norm,r*.839));
    g.ball(...k,.006,.008,.009,0xb4a89a,M.iron,8,5);
   }
   g.mark(bone);
  }
 }
 const thumb=surface(g,span([
  [.007,-.267,.017,.012,.014,.107],[-.005,-.279,.023,.021,.019,.11],
  [-.01,-.292,.031,.021,.018,.129],[-.015,-.303,.042,.018,.017,.133],
  [-.018,-.31,.049,.0153,.014,.186],[-.022,-.317,.053,.014,.013,.137],
  [-.029,-.328,.054,.012,.012,.1],[-.034,-.335,.051,.012,.012,.128],
  [-.036,-.341,.046,.012,.011,.168],[-.036,-.346,.043,.009,.0091,.129],
  [-.036,-.35,.041,.0058,.0064,.174],[-.036,-.352,.04,.0003,.0003,.186]
 ]),[s,0,0],c,m,12,2);
 if(!metal)nail(g,thumb,1.14);
 if(metal){
  g.mark(bone,6);
  for(let i=0;i<4;i++)g.ball(s*(.024+.001*i),-.287-.012*i,0,.009,.012,.045,0xbdb6ab,M.iron,14,6);
 }
}

// The two forearm bones produce a flattened wrist and off-axis muscle
// bellies. Let the glint of the tendons fade into the compression cuff.
export function forearm(g,i) {
 const s=i?1:-1;
 g.mark(5+i,1);
 const axes=[0,0,s];
 surface(g,[
  [0,.035,0,.031,.034,.32],[0,.016,0,.061,.059,.21],
  [-.004*s,-.014,0,.068,.062,.25],[.001*s,-.038,.004,.071,.065,.172],
  [.005*s,-.065,.006,.073,.066,.096],[.007*s,-.093,.008,.07,.064,.072],
  [.005*s,-.121,.006,.065,.059,.092],[.003*s,-.144,.003,.058,.055,.079],
  [.002*s,-.169,.002,.051,.052,.113],[.002*s,-.197,.002,.046,.046,.166],
  [.001*s,-.222,0,.041,.043,.121],[0,-.24,.002,.036,.04,.142],
  [0,-.254,.001,.035,.04,.089],[.003*s,-.264,0,.034,.039,.089],
  [.003*s,-.275,0,.033,.039,.237],[.005*s,-.283,.002,.029,.035,.245],
  [.007*s,-.294,.002,.021,.029,.216],[.009*s,-.3,.003,.006,.021,.28]
 ],axes,0xe5c5b1,M.skin,29,3);
}

// The forearm reaches the heel of the hand. Build the rest in platter
// coordinates so its pads stay in contact even through a walking turn.
export function cradle(g,i,detail){
 const s=i?1:-1,colour=0xe8c7ae;
 const flip=keys=>keys.map(([x,...tail])=>[x*s,...tail]);
 g.mark(14,1);
 surface(g,flip([
  [.266,-.061,-.137,.018,.024,.16],[.276,-.053,-.111,.025,.032,.102],
  [.284,-.041,-.086,.024,.041,.078],[.279,-.035,-.062,.022,.044,.119],
  [.269,-.034,-.038,.021,.044,.058],[.26,-.031,-.022,.018,.043,.194],
  [.258,-.029,-.017,.013,.039,.245],[.256,-.028,-.012,.001,.033,.11]
 ]),[1,0,0],colour,M.skin,detail?23:9,detail?3:1,true);
 for(let finger=0;finger<4;finger++){
  const size=[.93,1,.965,.812][finger],x=.224+finger*.022,l=.082*size;
  const tips=surface(g,flip([
   [x+.016,-.035,-.046,.009,.008,.151],[x+.009,-.03,-.031,.012,.011,.276],
   [x+.003,-.026,-.018,.011,.0101,.158],[x-.005,-.025,-.012+l*.129,.0105,.0099,.126],
   [x-.013,-.026,-.014+l*.421,.0109,.0099,.239],[x-.019,-.025,-.014+l*.588,.01,.0096,.103],
   [x-.023,-.024,-.014+l*.753,.0097,.0094,.248],[x-.026,-.024,-.014+l*.831,.0095,.009,.145],
   [x-.027,-.023,-.014+l*.898,.0094,.0089,.129],[x-.028,-.022,-.014+l*.965,.0079,.0076,.191],
   [x-.028,-.022,-.014+l*.997,.0051,.0045,.142],[x-.028,-.022,-.014+l,.0003,.0004,.116]
  ]),[1,0,0],colour,M.skin,detail?12:6,detail?3:1);
  if(detail)nail(g,tips,size);
 }
 const thumb=surface(g,flip([
  [.282,-.043,-.093,.016,.021,.12],[.296,-.032,-.077,.021,.023,.14],
  [.312,-.021,-.066,.019,.021,.099],[.317,-.009,-.059,.0146,.017,.16],
  [.32,.009,-.055,.014,.0153,.22],[.318,.026,-.05,.0139,.0147,.136],
  [.311,.039,-.044,.0135,.0148,.134],[.303,.045,-.038,.0133,.0137,.186],
  [.293,.046,-.032,.0128,.0134,.193],[.286,.045,-.029,.0123,.0126,.136],
  [.28,.042,-.027,.0112,.012,.11],[.275,.041,-.025,.0093,.0092,.123],
  [.272,.041,-.024,.0063,.0061,.162],[.271,.041,-.024,.0003,.0004,.172]
 ]),[0,0,-s],colour,M.skin,detail?16:7,detail?3:1);
 if(detail)nail(g,thumb,1.253);
}

// Rein under the ring finger and back out over the index finger. The
// wrist rides inside a sliding row of plates under the cuff. Both the
// line and the finger pads use the forearm frame, even at full reach.
export function ridingGlove(g,i){
 const s=i?1:-1,joint=5+i;
 const centre=[-.022*s,-.335,.003];
 g.frame(centre,[-1,0,0],[0,-1,0],[0,0,1],()=>grip(g,1-i,joint,true));
 g.mark(joint);
 // One turn through the closed hand, under the thumb and into the
 // short free end folded back towards the wrist.
 const path=[reinGrip,[-.021,-.338,-.024],[-.024,-.333,.021],
  [-.024,-.333,.043],[-.019,-.326,.052],[-.016,-.312,.057],[-.015,-.295,.052],[-.027,-.28,.048]];
 for(let k=1;k<path.length;k++){
  const p=([x,y,z])=>[s*x,y,z];
  g.rod(p(path[k-1]),p(path[k]),.0068,0x422a20,M.leather,9,.0068,false);
 }
 g.mark(joint,6);
 // Four short sliding lames, rolled under on three sides. The four
 // peaks of the final plate echo the knuckles beneath the leather.
 const outline=[[0,-.005],[.056,.0003],[.133,.0011],[.419,0],[.827,-.0011],[.971,-.002],[1,-.0061]];
 for(let j=0;j<4;j++){
  const base=-.2795-j*.0169;
  const form=(u,v)=>{
   const [y,pad]=outline[v],t=u*1.374;
   const lift=.00147*cos(12.1*u+.11)*smooth(.0,3.69,j+y);
   const l=.014+.0027*y;
   return [s*((.0519-.00328*j-l*y*.089+lift)*Math.pow(cos(t),.488)+pad),base-y*.021-.00413*cos(t)-lift,(.0549-.00092*j)*sin(t)+.003];
  };
  for(let v=0;v<outline.length;v++)for(let h=0;h<=22;h++){
   const u=s*(h/11-1);
   const a=sub(form(u+.011*s,v),form(u-.011*s,v)),b=sub(form(u,min(6,v+1)),form(u,max(0,v-1)));
   const k=g.vertex(form(u,v),unit(cross(a,b)),[u*.06,base-.021*outline[v][0]],v===0||v===6?0x635f56:0xd7d3c9,M.iron);
   if(v&&h)g.indices.push(k-24,k-23,k,k-24,k,k-1);
  }
  for(let d of [-1,1]){
   const p=form(.539*d,3);
   g.ball(...p,.00361,.00333,.00338,0x594435,M.iron,9,4);
   g.ball(p[0]+s*.0019,p[1],p[2]+d*.002,.00262,.00267,.00264,C.brass,M.gold,9,4);
  }
 }
}

// The thumb pushes against the outside staves while the four fingers
// curl under the load. All coordinates are relative to the crate, with
// its underside at -13 mm and the exposed side at 245 mm.
export function heft(g,i,detail){
 const side=i?1:-1,colour=0xe1bca5;
 const flip=keys=>keys.map(([x,...v])=>[x*side,...v]);
 const axis=[0,0,side];
 g.mark(14,1);
 surface(g,flip([
  [.305,-.048,-.143,.016,.023,.17],[.299,-.053,-.124,.026,.029,.117],
  [.287,-.051,-.095,.026,.035,.118],[.274,-.044,-.074,.025,.04,.144],
  [.255,-.038,-.055,.023,.044,.092],[.234,-.033,-.043,.02,.046,.139],
  [.216,-.03,-.034,.017,.044,.195],[.207,-.029,-.029,.014,.041,.206],
  [.199,-.028,-.026,.002,.037,.172]
 ]),[.643*side,0,side],colour,M.skin,detail?21:9,detail?3:1,true);
 for(let finger=0;finger<4;finger++){
  const size=[.957,1,.934,.794][finger],z=.001-finger*.022,L=.086*size;
  const keys=[[0,-.032,-.012,.011,.011,.156],[.127,-.03,-.008,.012,.0116,.218],
   [.22,-.027,-.004,.011,.011,.173],[.357,-.024,-.002,.011,.0101,.114],
   [.48,-.024,.002,.0115,.0107,.21],[.61,-.024,.005,.011,.0099,.103],
   [.71,-.024,.007,.0106,.0098,.247],[.78,-.023,.008,.01,.0095,.139],
   [.874,-.022,.009,.0097,.0093,.187],[.932,-.022,.009,.0088,.0083,.173],
   [.976,-.022,.01,.005,.005,.123],[1,-.022,.01,.0003,.0004,.118]];
  const tube=surface(g,flip(keys.map(([p,y,w,...tail])=>[.227-p*L,y,z+w,...tail])),
   axis,colour,M.skin,detail?13:6,detail?3:1);
  if(detail)nail(g,tube,size);
 }
 const thumb=surface(g,flip([
  [.28,-.047,-.065,.018,.019,.11],[.275,-.033,-.049,.02,.022,.124],
  [.27,-.019,-.039,.018,.02,.098],[.266,-.004,-.03,.016,.018,.179],
  [.262,.011,-.024,.015,.016,.21],[.26,.025,-.019,.014,.015,.161],
  [.258,.038,-.013,.014,.015,.231],[.257,.05,-.008,.013,.014,.171],
  [.257,.058,-.003,.012,.013,.127],[.257,.064,.002,.011,.012,.126],
  [.257,.068,.005,.008,.009,.157],[.257,.071,.007,.0003,.0004,.105]
 ]),[0,0,-side],colour,M.skin,detail?16:7,detail?3:1);
 if(detail)nail(g,thumb,1.254);
}

// A load-bearing hand spreads at the knuckles. Coordinates use the
// wooden rail as the support plane and the wrist as the horizontal origin.
export function bracedPalm(g,ring=true){
 const first=g.count,c=0xe8c6ad,axis=[-1,0,0];
 g.mark(13,1);
 surface(g,[
  [0,.079,-.046,.004,.015,.19],[0,.073,-.034,.022,.028,.12],
  [0,.067,-.017,.029,.033,.11],[0,.059,.003,.028,.036,.18],
  [0,.046,.019,.026,.041,.13],[-.002,.034,.034,.023,.044,.18],
  [-.003,.031,.048,.022,.046,.15],[-.003,.029,.065,.018,.046,.22],
  [-.002,.029,.076,.014,.041,.22],[-.003,.029,.086,.008,.036,.16],
  [-.004,.027,.091,.0003,.028,.21]
 ],axis,c,M.skin,32,3,true);
 for(let finger=0;finger<4;finger++){
  const x=[-.036,-.013,.009,.031][finger],d=[-.026,-.009,.004,.013][finger];
  const length=[.061,.079,.086,.075][finger],w=[.0081,.0094,.0108,.01][finger];
  const arch=[.001,0,.002,.006][finger];
  const path=[[0,.023,1.24,.13],[.138,.027,1.29,.24],[.23,.0265,1.12,.11],[.411,.0231,1.01,.123],
   [.512,.0215,1.07,.23],[.583,.02,1.024,.158],[.698,.015,.94,.081],
   [.759,.012,.974,.144],[.825,w*.984,.951,.074],[.913,w*.784,.884,.105],
   [.974,w*.796,.737,.123],[1.014,w*.828,.493,.101],[1.048,w*.844,.016,.137]];
  const curve=path.map(([u,h,k,b])=>[x+d*u+.0012*sin(u*PI),h+arch*sin(PI*u),.066+u*length,k*w,k*w*1.08,b]);
  const tube=surface(g,curve,axis,c,M.skin,14,3);
  nail(g,tube,w/.0105,true);
  if(ring&&finger===1){
   const {c:centre,dir,norm,lat}=tube[6];
   g.mark(13);
   // The profile lies across the finger, normal to its long axis.
   g.frame(centre,norm,lat,dir,()=>{
    for(const z of [-.0022,0,.0022])g.torus(0,0,z,.0126,.00134,z===0?0xc18c46:0xe2b474,M.gold,20,6);
   });
   g.mark(13,1);
  }
 }
 const thumb=surface(g,[
  [.023,.049,.011,.014,.014,.126],[.03,.038,.022,.019,.019,.18],
  [.036,.026,.034,.02,.021,.09],[.041,.021,.048,.017,.017,.156],
  [.051,.017,.063,.015,.015,.123],[.059,.015,.071,.014,.014,.196],
  [.067,.0115,.081,.012,.013,.164],[.076,.0103,.086,.011,.011,.127],
  [.083,.0095,.09,.009,.01,.132],[.086,.009,.092,.0064,.0067,.102],[.09,.009,.093,.00011,.00011,.1]
 ],[-.55,0,.83],c,M.skin,14,4);
 nail(g,thumb,1.13,true);
 // Flatten only the soft pads beneath this height. An 80 micron offset
 // avoids sharing a depth value with the tabletop in the close shot.
 for(let i=3*first+1;i<g.coords.length;i+=3)g.coords[i]=max(g.coords[i],-.067+.00008);
}
