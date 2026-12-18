import {indexContact} from './council.js';
import {C,M} from './mesh.js';
import {PI,TAU,sin,cos,tint,unit,cross,sub,random,smooth} from './math.js';

// All counters share the contact planes at 0 and 170 mm. Narrow ledges
// on the turned profile can catch a candle flame even in a wide shot.
const brass=0xb18849, gilt=0xe5b768, aged=0x896236, shadow=0x4b301e;
export function token(g,x,z,red,finial=true,hero=false){
 const lacquer=red?0x8e1d18:0x1e4150;
 const rows=[
  [0,.00001,shadow],[0,.051,shadow],[.001,.057,aged],[.004,.062,gilt],
  [.007,.063,brass],[.009,.063,gilt],[.011,.059,aged],[.012,.058,brass],
  [.018,.057,brass],[.019,.059,gilt],[.022,.059,brass],[.024,.054,shadow],
  [.025,.051,lacquer],[.032,.049,lacquer],[.035,.045,lacquer],
  [.036,.045,brass],[.038,.046,gilt],[.041,.044,aged],[.043,.041,gilt],
  [.045,.039,aged],[.046,.037,lacquer],[.051,.033,lacquer],[.059,.028,lacquer],
  [.069,.024,lacquer],[.078,.023,lacquer],[.086,.024,lacquer],
  [.089,.024,brass],[.091,.026,gilt],[.093,.026,brass],[.094,.025,aged],
  [.098,.025,brass],[.101,.031,gilt],[.102,.034,gilt],[.105,.035,brass],
  [.108,.034,aged],[.109,.032,gilt],[.111,.029,shadow],[.111,.00001,aged]
 ];
 const n=hero?64:24;
 g.room((n+1)*rows.length);
 for(let i=0;i<=n;i++){
  const a=TAU*i/n;
  for(let j=0;j<rows.length;j++){
   let [y,r,c]=rows[j],before=rows[Math.max(j-1,0)],after=rows[Math.min(rows.length-1,j+1)];
   const rise=after[0]-before[0],flare=after[1]-before[1];
   const normal=unit([sin(a)*rise,-flare,cos(a)*rise]);
   const fluted=.00068*sin(a*12+.39)*smooth(.042,.054,y)*(1.-smooth(.082,.098,y));
   r+=fluted;
   const k=g.vertex([x+r*sin(a),y,z+r*cos(a)],normal,[i/n,y],c,c===lacquer?M.enamel:M.gold);
   if(i&&j){const h=k-rows.length;g.indices.push(h-1,k-1,k,h-1,k,h)}
  }
 }
 if(hero){
  for(let i=0;i<56;i++){
   const a=i*TAU/56;
   g.ball(x+sin(a)*.0576,.0149,z+cos(a)*.0576,.0019,.00253,.0019,i%2?brass:gilt,M.gold,7,4);
  }
  for(let i=0;i<12;i++){
   const a=i*TAU/12;
   g.at(x,.0,z,a,()=>{
    g.ball(0,.064,.0263,.0036,.0115,.0024,brass,M.gold,9,5);
    g.ball(0,.067,.0276,.00159,.0036,.0014,gilt,M.gold,8,5);
   });
  }
 }
 if(!finial){g.cyl(x,.127,z,.022,.018,.038,brass,M.gold,n);return}
 g.ball(x,.136,z,.029,.031,.029,red?0xb1261c:0x1f5063,M.enamel,hero?42:18,hero?23:10);
 for(let i=0;i<(hero?8:4);i++){
  const a=i*TAU/(hero?8:4);
  g.at(x,.136,z,a,()=>{
   const f=t=>[0,.031*sin(t),.0293*cos(t)];
   const width=i%2?.00053:.00109;
   for(let k=0;k<(hero?12:5);k++){
    const d=2.23/(hero?12:5);
    g.rod(f(-1.17+k*d),f(-1.17+(k+1)*d),width,gilt,M.gold,hero?6:4,width,false);
   }
   if(i%2===0)g.ball(0,.0005,.0291,.00289,.0039,.00183,gilt,M.gold,8,5);
  });
 }
 g.cyl(x,.162,z,.017,.016,.004,brass,M.gold,n);
 g.cyl(x,.1665,z,.016,.011,.005,gilt,M.gold,n);
 g.cyl(x,.169,z,.011,.01,.002,brass,M.gold,n);
 if(hero)g.ball(x,.168,z,.005,.002,.005,gilt,M.gold,13,6);
}

export function chartSheet(g,x,y,z){
 // Hold the central table level. The feathered edges and both hollow
 // spiral rolls rise continuously from that plane.
 const w=1.694,h=1.003;
 function height(u,v){
  const curl=smooth(.896,1.,Math.abs(v));
  const rip=smooth(.88,1.,Math.abs(u));
  return .002+curl*(.007+.0024*cos(48*u+v)+.0017*sin(115*u+8*v))+rip*(.004+.0015*sin(v*25));
 }
 const nx=120,nz=52;
 g.room((nx+1)*(nz+1));
 function edge(u){return .0042*sin(u*77.1)+.0023*sin(u*93.6)+.0028*cos(143.32*u)}
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const u=i/nx*2-1,v=j/nz*2-1;
  const slope=(height(u-.001,v)-height(u+.001,v))/(2*w*.001);
  const run=(height(u,v-.001)-height(u,v+.001))/(2*h*.001);
  const pos=[x+w*u,y+height(u,v),z+v*h+edge(u)*smooth(.82,1.,Math.abs(v))];
  const k=g.vertex(pos,unit([slope,1.,run]),[i/nx,1.-j/nz],0xffffff,M.map);
  if(i&&j){const k0=k-nx-2;g.indices.push(k0,k-1,k,k0,k,k0+1)}
 }
 for(let s of [-1,1]){
  const n=94;
  g.room((n+1)*(nz+1));
  function coil(a,v){
   const r=.068-a*.00159+.00097*cos(14*v+1.3*a);
   return [x+s*(w+r*sin(a)),y+height(s,v)+.068-r*cos(a),
            z+v*(h+.0017+.0037*sin(a*1.18))+.006*cos(a*.451)+edge(s)*smooth(.82,1.,Math.abs(v))];
  }
  for(let j=0;j<=nz;j++)for(let i=0;i<=n;i++){
   const v=j/nz*2-1,a=i/n*TAU*3.352;
   const tangent=sub(coil(a+.004,v),coil(a-.004,v));
   const along=sub(coil(a,v+.003),coil(a,v-.003));
   const normal=unit(cross(s>0?along:tangent,s>0?tangent:along));
   const col=tint(0xd9b67f,i===n?.58:1.-.529*i/n);
   const k=g.vertex(coil(a,v),normal,[a*.067,v*h],col,M.vellum);
   if(i&&j){const k0=k-n-2;
    if(s>0)g.indices.push(k0,k-1,k,k0,k,k0+1);
    else g.indices.push(k0,k+1-n-2,k,k0,k,k-1);
   }
  }
 }
}

// Small moving occluders close to the chart need finer penumbras than
// a chandelier depth map covering the entire room can resolve.
export function councilContacts(world,points){
 const king=world.cast.find(a=>a.role==='king');
 const local=[[15,0,0,0],[14,...indexContact],[14,.003,-.087,.021],[14,0,-.032,0],[6,0,-.178,0]];
 return ()=>{
  if(!world.transforms)return;
  const b=world.transforms;
  for(let i=0;i<local.length;i++){
   const [id,x,y,z]=local[i];
   const k=king.id*192+id*12;
   points[i].set(b[k]*x+b[k+1]*y+b[k+2]*z+b[k+3],
                 b[k+4]*x+b[k+5]*y+b[k+6]*z+b[k+7],
                 b[k+8]*x+b[k+9]*y+b[k+10]*z+b[k+11]);
  }
 };
}
export const contactSurface=`
#ifndef PEOPLE
 if(abs(p.y-13.7)<.019&&abs(p.x+4.07)<.99&&abs(p.z-15.19)<.79){
  vec2 rel=p.xz-contactPoint[0].xz;
  float radius=length(rel);
  float occlusion=.582*(1.-smoothstep(.053,.084,radius))+
                  .148*(1.-smoothstep(.061,.156,radius));
  // Project the base, stem, cap, hand and wrist in the direction
  // opposite the tall candle stand. Penumbra grows with height.
  vec2 D=vec2(.493,-.328);
  vec2 v=rel-D*.039;
  float pen=1.-smoothstep(.037,.069,length(v));
  pen=max(pen,1.-smoothstep(.018,.064,length(rel-D*.132)));
  float arm=0.;
  vec2 last=vec2(0.);
  for(int i=1;i<5;i++){
   float h=contactPoint[i].y-p.y;
   float r=i==1?.011:i==2?.031:i==3?.039:.064;
   float fall=1.-smoothstep(.25,.76,h);
   vec2 q=p.xz-contactPoint[i].xz-D*h;
   vec2 span=last-q;
   float t=i==1?0.:sat(-dot(q,span)/max(.0001,dot(span,span)));
   float d=length(q+span*t);
   float blur=.007+h*.239;
   arm=max(arm,(1.-smoothstep(.18*r,r+1.731*blur,d))*fall);
   last=q;
  }
  color*=(1.-occlusion)*(1.-.404*pen)*(1.-.381*arm);
  // The braced wrist is fixed just behind the oak rail. Resolve the
  // contact shadows under the individual pads in the hand's own axes.
  vec2 fromWrist=p.xz-vec2(-4.606,14.673);
  if(abs(p.y-13.689)<.001&&dot(fromWrist,fromWrist)<.071){
   vec2 local=mat2(.99417,-.10779,.10779,.99417)*fromWrist/1.088;
   float shade=1.-smoothstep(.43,1.51,length((local-vec2(.0,.055))/vec2(.061,.078)));
   vec2 ends[5]=vec2[5](vec2(-.061,.123),vec2(-.021,.139),vec2(.0127,.145),vec2(.043,.136),vec2(.075,.086));
   float contact=0.;
   for(int i=0;i<5;i++){
    vec2 tip=ends[i],root=vec2(tip.x*.538,.051);
    vec2 arm=tip-root;
    float t=sat(dot(arm,local-root)/dot(arm,arm));
    float distance=length(local-mix(root,tip,t));
    contact=max(contact,(1.-smoothstep(.0017,.0171+.016*(1.-t),distance))*(.265+.622*t*t));
   }
   color*=(1.-.486*shade)*(1.-.813*contact);
  }
 }
#endif
`;


// A leather-covered writing board supports the chart just above the
// oak. The raised lip is low enough to clear both rolling ends.
export function writingBoard(g,x,y,z){
 g.at(x,y,z,0,()=>{
  g.bevel(0,.00942,0,3.648,.01884,2.157,0x502d1f,M.leather,.0056,.137);
  for(const s of [-1,1]){
   for(const i of [0,1]){
    const a=1.019+.025*i,b=1.789+.012*i;
    g.box(0,.01928,s*a,b*2,.00127,.0027,0xa27843,M.gold,16);
    g.box(s*b,.01926,0,.0027,.00125,2*a,0xa27843,M.gold,16);
   }
   for(let j=-62;j<=62;j++){
    const X=j*.0286;
    g.box(X,.01913,s*1.032,.014,.00154,.0019,0xabb192,M.linen,16);
   }
   for(let a of [-1,1])g.at(a*1.79,.01911,s*1.031,0,()=>{
    g.cyl(0,.001,0,.023,.023,.0025,0xba9047,M.gold,16);
    g.cyl(0,.00247,0,.017,.017,.0012,0x47201d,M.enamel,13);
    g.ball(0,.003,0,.008,.004,.008,0xe0b565,M.gold,9,5);
   });
  }
 });
}

// Place bound dispatches with a continuous load path down to the table.
export function dispatches(g,x,y,z){
 let level=0;
 for(const [a,h,colour] of [[.042,.083,0x523327],[-.083,.069,0x433121],[.121,.072,0x711d21]]){
  g.at(x,y+level,z,a,()=>{
   for(let side of [-1,1])g.bevel(0,.5*h+side*(.5*h-.005),0,.364,.01,.484,colour,M.leather,.0029,.2);
   const r=h*.5;
   for(let i=0;i<8;i++){
    const step=(h-.02)/8;
    g.box(.01,.01+step*(i+.5),0,.308+.003*cos(i*41.),step,.455+.003*sin(i*37.),tint(0xc9ae7b,.914+.08*cos(i)),M.vellum,15);
   }
   g.rod([-.167,r,-.241],[-.167,r,.241],r-.001,colour,M.leather,19);
   for(let i=-2;i<=2;i++){
    const d=i*.098;
    g.rod([-.167,r,d-.006],[-.167,r,d+.006],r+.003,0x583b29,M.leather,16);
    for(let s of [-1,1])g.rod([-.167,r,d+s*.006-.0013],[-.167,r,d+s*.006+.0013],r+.002,gilt,M.gold,16);
   }
   for(let s of [-1,1]){
    g.box(.011,h+.0006,s*.207,.283,.0018,.0041,brass,M.gold,16);
    g.box(.011+s*.141,h+.0006,0,.0041,.0018,.417,brass,M.gold,16);
    g.box(.175,r,s*.104,.017,h,.026,aged,M.gold);
    g.box(.149,h,s*.104,.067,.004,.019,brass,M.gold);
    for(let t of [-1,1])g.ball(s*.155,h+.002,t*.215,.011,.006,.011,gilt,M.gold,9,4);
   }
   for(let j=0;j<8;j++)g.at(.009,h+.001,0,TAU*j/8,()=>{
    g.box(0,0,.04,.005,.002,.08,brass,M.gold,16);
    g.box(0,0,.071,.026,.002,.006,gilt,M.gold,16);
   });
  });
  level+=h+.0078;
 }
}

export function coinage(g,x,y,z){
 const r=random(18973),places=[];
 for(let trial=0;trial<260&&places.length<16;trial++){
  const dx=r(-.138,.151),dz=r(-.182,.214),R=r(.021,.029);
  if(places.some(([a,b,r])=>Math.hypot(a-dx,b-dz)<r+R+.006))continue;
  places.push([dx,dz,R]);
 }
 for(const [j,[dx,dz,R]] of places.entries()){
  const n=j===4?6:j===7?3:1;
  for(let i=0;i<n;i++)g.at(x+dx+r(-.002,.002),y+.00561*i,z+dz+r(-.002,.002),r(0,TAU),()=>{
   const col=j%3?brass:0xb0a69c;
   g.cyl(0,.0021,0,R,R*.996,.0042,col,j%3?M.gold:M.iron,23);
   g.tilt(0,.0046,0,PI*.5,0,()=>g.torus(0,0,0,R*.913,.001,col,M.gold,20,4));
   if(i===n-1){
    for(let s of [0,1])g.at(0,.0045,0,s*PI*.5,()=>g.box(0,0,0,R*1.38,.0015,.0049,col,M.gold));
    for(let k=0;k<4;k++)g.at(0,.0043,0,k*PI*.5,()=>g.ball(.332*R,0,.332*R,.0027,.0012,.0027,col,M.gold,6,3));
   }
  });
 }
}

// A single roll defines the local frame for both hands. Keep the tied
// ends and the impression of the seal visible between the knuckles.
export function warrant(g,rich){
 g.mark(14);
 if(!rich){g.rod([-.205,0,0],[.205,0,0],.021,0xdab87b,M.vellum,9);return}
 const width=.217;
 const edges=10;
 const coil=(t,u)=>{
  const a=TAU*3.36*t+.973;
  const end=u*2-1;
  const r=.0223-.00396*t-.00167*cos(PI*end)+.00049*cos(3*a+end*2.917);
  const ragged=.00096*cos(17.*a)+.00051*sin(9.19*a);
  return [end*(width+ragged+.003*sin(1.137*a))-.00187*a/TAU,r*sin(a),r*cos(a)];
 };
 for(let i=0;i<=84;i++)for(let j=0;j<edges;j++){
  const t=i/84,u=j/9;
  const N=unit(cross(sub(coil(t,u+.001),coil(t,u-.001)),sub(coil(t+.0005,u),coil(t-.0005,u))));
  const k=g.vertex(coil(t,u),N,[t*.419,u*.437],tint(0xffe6ae,1.-.48*t),M.vellum);
  if(i&&j)g.indices.push(k-11,k-10,k,k-11,k,k-1);
 }
 for(const x of [-.034,.035]){
  for(let i=-1;i<=1;i++)g.at(x+.003*i,0,0,PI*.5,()=>g.torus(0,0,0,.0226,.00178,i?0x762e20:gilt,i?M.cloth:M.gold,21,5));
 }
 for(let s of [-1,1]){
  const p=t=>[s*(.035*(1-t)+.004*sin(PI*t)),.002-.073*t,.022-.009*t*t];
  g.rod(p(0),p(.52),.0025,0x872828,M.cloth,6);
  g.rod(p(.52),p(1),.0025,0xc6813c,M.cloth,6);
 }
 g.ball(0,-.074,.011,.029,.031,.007,0x862120,M.enamel,17,9);
 g.torus(0,-.074,.016,.021,.0025,0xb42023,M.wax,18);
 for(let i=0;i<6;i++)g.tilt(0,-.074,.019,0,i*TAU/6,()=>g.box(0,.009,0,.0037,.017,.0014,0xbb4841,M.enamel));
}
