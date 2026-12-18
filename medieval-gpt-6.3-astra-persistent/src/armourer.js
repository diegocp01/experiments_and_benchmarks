// Form one ring at a time around the stake. The last ring has a proper
// normal at the pole. A downward and inward turn closes the hollow edge.
import {welt} from './binding.js';
import {M,C} from './mesh.js';
import {unit,sub,cross,cos,sin,tint,PI,TAU,smooth} from './math.js';
const nickel=0xdbe0df,latten=0xb08658;

function raise(g,form,rows,n,circumference,kind=M.iron){
 const p=(i,j)=>form(TAU*i/n,rows[j]);
 // A closed dome is unwrapped by the distance along each meridian.
 // At the pole every azimuth reaches the very same piece of steel.
 const dome=rows.at(-1)[1]<.0001,arc=new Float32Array(rows.length);
 if(dome)for(let j=rows.length-2;j>=0;j--){
  const a=rows[j],b=rows[j+1];
  arc[j]=arc[j+1]+Math.hypot(a[1]-b[1],a[0]-b[0]);
 }
 for(let j=0;j<rows.length;j++){
  const [y,w,,tone=1]=rows[j],last=j===rows.length-1;
  for(let i=0;i<=n;i++){
   const dp=sub(p(i+1,j),p(i-1,j));
   const dh=sub(p(i,last?j:j+1),p(i,j?j-1:j));
   const N=w<.0001?[0,1,0]:unit(cross(dp,dh));
   const uv=dome?[arc[j]*sin(TAU*i/n),arc[j]*cos(TAU*i/n)]:[circumference*i/n,y];
   const k=g.vertex(p(i,j),N,uv,tint(0xffffff,tone),kind);
   if(j&&i){const a=k-n-2;g.indices.push(a,a+1,k);if(w>.0001)g.indices.push(a,k,k-1)}
  }
 }
}

// A lapped shoulder defence. The skirt is relieved at the armpit. The
// central lame overlaps the upper edge of the one beneath it and the
// outside is drawn down over the upper arm. Each pin has a dark washer.
export function spaulder(g,actor,i,near){
 const side=i?1:-1,brass=actor.outfit===1,knight=actor.role==='guard';
 const trim=brass?latten:0x989890;
 for(let j=2;j>=0;j--){
  const low=-.067-.051*j,r=.132-.0084*j;
  const ring=(a,row)=>{
   const [y,w,d=w]=row;
   const outside=sin(a)*side,k=1-smooth(.003,.132,y);
   const skirt=-.019*outside+.0063*cos(2*a)+.0035*cos(a);
   const scallop=.0025*cos(4*a+.42)*k;
   const top=1.-smooth(.012,.085,w);
   // A shallow fluted ridge beaten out of the metal. It dies out below
   // the crown. Its crest is slightly offset from the axis of the arm.
   const flute=1-smooth(.009,.239,Math.abs(cos(a)+.16));
   const hammer=.00047*sin(7*a+39*y+.3*j+1.03*cos(4*a-.51))+.00036*sin(13*a-27*y+.76*side+sin(5*a+27*y));
   const extra=(1-top)*(outside>.3?.0034*flute+hammer:hammer);
   return [(w+extra)*sin(a)-.014*side*top,
     low+y+(skirt+scallop)*k,(d+extra)*cos(a)+.0034*top];
  };
  const lip=[[-.0017,r-.008,r-.009,.39],[-.0015,r-.002,r-.003,.71],
    [0,r,r-.0007,.96],[.003,r+.001,r],[.0059,r,r-.001],
    [.0081,r-.002,r-.003,.81],[.011,r-.0027,r-.003,.91]];
  const shell=j?
   [[.028,r-.005,r-.0035,.899],[.043,r-.007,r-.004,.817],[.057,r-.009,r-.006,.527],[.084,r-.013,r-.009,.41]]:
   [[.023,.127,.127],[.045,.123,.124],[.068,.118,.121],[.087,.114,.115],[.106,.107,.109],
    [.124,.097,.1],[.138,.086,.089],[.151,.071,.073],[.16,.054,.056],[.167,.034,.036],[.171,.014,.015],[.172,0,0]];
  const region=near?lip.concat(shell):[lip[1],lip[4],...shell.filter((_,k)=>j||k%2===1)];
  g.mark(3+i,6);
  raise(g,ring,region,near?44:20,.809);
  g.mark(3+i);
  // Hollow return below the rolled edge, with an inset second wire
  // sitting just inside the first catchlight.
  const wire=(y,r0,col,m,radius,n=44)=>welt(g,
   t=>ring(t*TAU,[y,r0,r0-.001]),[0,1,0],n,radius,col,m,6,true);
  if(near){
   wire(.0026,r+.0006,trim,brass?M.gold:M.iron,.00176);
   wire(.0146,r-.00338,0x54402e,M.wrought,.00131);
   if(!j)wire(.018,r-.00391,brass?0xc09151:0xaaa39b,brass?M.gold:M.iron,.00116);
  }
  for(let a of (near?[.601,1.509,2.439]:[.601,2.439])){
   a*=side;
   const y=(j?.027:.032)+.00131*sin(a*3.173);
   const p=ring(a,[y,r-.005,r-.003]);
   g.at(...p,a,()=>{
    if(near)g.ball(0,0,0,.0091,.009,.0027,0x4e4337,M.wrought,12,4);
    g.ball(0,0,.002,.00591,.00595,.00417,knight?latten:nickel,knight?M.gold:M.iron,near?10:6,4);
    if(near)g.ball(-.00051,.00017,.006,.00171,.0019,.00071,0x816c50,M.wrought,7,3);
   });
  }
  if(!j&&near)for(let a of [.896,1.256,1.844,2.193]){
   const p=ring(a*side,[.067,.118,.121]);
   g.at(...p,a*side,()=>{
    g.ball(0,0,.001,.0041,.00387,.00247,0x997043,M.gold,8,4);
   });
  }
 }
}

// Draw out the crown over a stake in six panels. The rim has a rolled
// underside so that looking up from the ground shows its actual thickness.
export function skull(g,actor,rim,near){
 const helmet=[
  [.16,.135,.152,.573],[.171,.136,.154,.68],[.187,.134,.152,.761],
  [.198,.132,.15,.91],[.211,.129,.147],[.224,.125,.143],[.237,.119,.137],
  [.251,.111,.129],[.263,.102,.119],[.274,.092,.108],[.284,.08,.096],[.294,.067,.081],
  [.302,.053,.067],[.308,.04,.052],[.313,.023,.033],[.316,.010,.016],[.318,0,0]];
 const shape=(a,[y,w,d])=>{
  const t=smooth(.163,.197,y)*(1-smooth(.261,.315,y));
  const flute=(.00148*cos(6*a)+.00069*cos(12*a))*(1-smooth(.272,.314,y));
  const ripple=.00072*sin(a*9+y*13.742)+.00039*cos(a*17-y*61.281);
  const dent=.00194*smooth(.806,1,cos(a*3.+.971))*smooth(.69,1,cos(141.*y+.386));
  const r=t*(ripple+flute-dent);
  return [(w+r)*sin(a),y,(d+r)*cos(a)-.0022*t];
 };
 g.mark(2,6);
 raise(g,shape,near?helmet:helmet.filter((_,i)=>!(i%2)),near?60:30,.908);
 const wide=rim>.18;
 const brim=[
  [.169,.112,.122,.321],[.163,.131,.145,.42],[.152,rim-.011,rim+.002,.6],
  [.147,rim-.002,rim+.013,.735],[.148,rim+.002,rim+.017,.794],
  [.15,rim+.004,rim+.019,.977],[.153,rim+.004,rim+.019],
  [.156,rim+.002,rim+.017],[.157,rim-.001,rim+.014,.84],
  [.159,rim-.005,rim+.01,.812],[.166,wide?.175:.142,wide?.184:.159],
  [.171,wide?.157:.144,wide?.17:.162],[.176,.143,.16],
  [.184,.14,.159,.752],[.19,.132,.149,.42]];
 const edge=(a,[y,w,d])=>{
  const k=smooth(.14,rim+.002,w);
  return [w*sin(a),y+k*(.00153*cos(a*4+.849)+.00051*sin(11*a)+.00127*cos(a)),d*cos(a)];
 };
 raise(g,edge,near?brim:brim.filter((_,i)=>i%2===1||i===6),near?94:32,TAU*(rim+.011));
 if(near){
  g.mark(2);
  for(let j=0;j<6;j++){
   let q=null;
   for(let h=3;h<helmet.length-1;h++){
    const a=j*PI/3,[y,w,d]=helmet[h];
    const p=shape(a,[y,w+.00052,d+.00052]);
    if(q)g.rod(q,p,.00213,0x8c8983,M.iron,6,.00213,false);
    q=p;
   }
  }
  welt(g,t=>edge(TAU*t,[.152,rim+.004,rim+.019]),[0,1,0],94,.00131,0xbd8c50,M.gold,8,true);
 }
}

// Two chased cheek plates follow the jaw. The rolled opening, leather
// lining and hinge are distinct so they can catch different light.
export function cheek(g,sign,near){
 const p=(u,v,d=0)=>{
  const a=.683+.994*u+.179*v+.062*sin(v*PI);
  const curve=.0023*sin(u*PI*2.13+.211)*sin(v*PI);
  const lower=.081+.059*sin(.18+u*PI*.91)+.006*cos(u*7.41);
  return [sign*(.128-.011*v+d+curve)*sin(a),.166-lower*v,(.146-.007*v+d+curve)*cos(a)];
 };
 const n=near?22:10,m=near?12:4;
 g.mark(2,6);
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const u=sign>0?i/n:1-i/n,v=j/m;
  const U=sub(p(u+.001*sign,v),p(u-.001*sign,v)),D=sub(p(u,v-.001),p(u,v+.001));
  const color=.624+.215*smooth(.016,.181,v)+.102*smooth(.527,.911,v);
  let k=g.vertex(p(u,v),unit(cross(U,D)),[u*.139,.166-v*.138],tint(0xffffff,color),M.iron);
  if(i&&j){const a=k-n-2;g.indices.push(a,k,a+1,a,k-1,k)}
 }
 g.mark(2);
 welt(g,u=>p(u,1),[0,1,0],n,.00278,latten,M.gold,near?8:5);
 welt(g,v=>p(0,v),[sign,0,0],m,.003,0x4f392a,M.leather,near?8:5);
 if(near){
  welt(g,u=>p(u,.957,.0011),[0,1,0],n,.00116,0x644c37,M.wrought);
  welt(g,v=>p(.024,v,.0016),[sign,0,0],m,.00116,latten,M.gold);
 }
 for(let u of [.137,.446,.74,.909]){
  const q=p(u,.273,.0011);
  g.ball(...q,.0042,.0043,.0042,latten,M.gold,near?9:6,4);
 }
 if(near){
  for(let u of [.142,.329,.541,.73,.909]){
   const q=p(u,.871,.0011);
   g.ball(...q,.00227,.00231,.00229,0x856440,M.gold,6,4);
  }
  // Indigo-black wool on the inner side cushions the edges against
  // the face. Bring the two layers together at a tight folded binding.
  const pad=(u,v)=>{
   const rib=.00147*cos(36.36*u+.87*sin(v*5.24));
   const d=.0037+.0097*smooth(-.012,.154,u)+rib;
   return p(u-.017,v,-d);
  };
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const u=sign<0?i/n:1-i/n,v=j/m;
   const U=sub(pad(u+.001*sign,v),pad(u-.001*sign,v)),D=sub(pad(u,v+.001),pad(u,v-.001));
   const k=g.vertex(pad(u,v),unit(cross(U,D)),[u*.136,v*.128],0x382922,M.cloth);
   if(i&&j){const h=k-n-2;g.indices.push(h,k,h+1,h,k-1,k)}
  }
  welt(g,v=>pad(.012,v),[sign,0,0],m,.00328,0x39261d,M.leather);
  // The pierced rosette and both rivets sit on the rolled steel.
  const u=.161,v=.659;
  const X=unit(sub(p(u+.003*sign,v),p(u-.003*sign,v)));
  const N=unit(cross(X,sub(p(u,v-.003),p(u,v+.003))));
  g.frame(p(u,v,.00052),X,cross(N,X),N,()=>{
   g.ball(0,0,0,.0098,.017,.00291,0x725235,M.wrought,14,7);
   for(let s of [-1,1]){
    g.ball(0,.0113*s,.00156,.00354,.00366,.00217,latten,M.gold,9,5);
    g.ball(.00037,.01158*s,.00316,.00139,.00158,.00092,0x624027,M.wrought,7,4);
   }
   g.torus(0,0,.0028,.0064,.00118,latten,M.gold,19,6);
   for(let i=0;i<7;i++){
    const a=TAU*i/7;
    g.ball(.00381*sin(a),.00381*cos(a),.00326,.00161,.00168,.00082,0xdeaf67,M.gold,6,4);
   }
   g.ball(0,0,.00316,.00281,.00281,.00211,0xd89d51,M.gold,10,5);
  });
 }
}

// The marks live in the plate coordinates. Two families of glancing cuts
// keep their own direction as an arm bends or a helm turns. Filter a mark
// by its pixel footprint so the fine grooves survive a pull back.
// The etched groove and rolled edge occupy slightly different positions.
// Re-use the same footprint filter on steel plate and old cast bronze.
export const scoring=`
  if(steelClose>.002){
   float bright=0.,dark=0.;
   for(int l=0;l<3;l++){
    vec2 stride=l==0?vec2(19.,53.):l==1?vec2(27.,69.):vec2(45.,108.);
    vec2 uv=plate*stride+float(l)*31.719;
    vec2 cell=floor(uv),q=fract(uv)-.5;
    float cut=hash21(cell+13.163);
    float value=smoothstep(.474,.963,cut);
    float angle=(hash21(cell)-.5)*(l==1?3.47:1.21);
    vec2 normal=vec2(sin(angle),cos(angle));
    float d=dot(normal,q)+.073*(stain.r-.5)+.181*q.x*q.x;
    float width=(.00013+.00039*cut*cut)*stride.y;
    float f=.438*(length(tx*stride)+length(ty*stride));
    float k=value*(1.-smoothstep(.177,.474,length(q)))*width/(width+f);
    float hollow=1.-smoothstep(.0,width+f,abs(d));
    float lip=1.-smoothstep(.0,width*.72+f,abs(d-width));
    bruise+=normal*sign(d)*.613*k*hollow;
    bright+=k*lip;dark+=k*hollow;
   }
   float speck=smoothstep(.852,.998,pitting)*(1.-smoothstep(.072,.46,length(fract(plate*1320.)-.5)));
   grain*=1.+steelClose*(.74*bright-.552*dark-.32*speck);
   rough=mix(rough,.152,steelClose*sat(bright));
   // Beads linger on the cooled steel, particularly on surfaces facing
   // the storm. Their upper edge reflects the sky. The bottom catches fire.
   vec2 cell=plate*vec2(141.,119.);
   vec2 centre=vec2(hash21(floor(cell)),hash21(floor(cell)+32.18));
   vec2 q=fract(cell)-.2-.6*centre;
   float size=.051+.132*centre.y*centre.x;
   q.y*=mix(.703,1.,sat(N.y));
   float wet=smoothstep(.656,.994,centre.y+.417*rainAmount)*sat(exposed*1.19+.037);
   float bead=(1.-smoothstep(.56*size,1.23*size,length(q)))*wet;
   bruise+=q*bead*.781/size;
   rough=mix(rough,.118,bead*steelClose);
   wetFilm+=steelClose*bead;
  }
`;
export const workedIron=`
 if(mat==9){
  float steelClose=1.-smoothstep(.0019,.0086,length(tx)+length(ty));
  vec2 plate=tex+vec2(complexion*.298,-.357*complexion);
  vec4 scum=textureGrad(relief,vec3(plate*4.216,9.),tx*4.216,ty*4.216);
  vec4 stain=textureGrad(relief,vec3(plate*vec2(9.27,2.431),9.),tx*vec2(9.27,2.431),ty*vec2(9.27,2.431));
  float pitting=hash21(floor(plate*1320.));
  float rust=smoothstep(.481,.767,.41*scum.b+.53*stain.g+.112*pitting+.093*oxide);
  grain*=.988+.162*(scum.b-.5)+.145*(stain.b-.5)-.136*rust;
  rgb*=mix(vec3(1.),vec3(.929,.739,.596),.481*rust);
  rough=clamp(.077+rough*.761+.246*rust+.18*(scum.g-.5),.186,.697);
  vec4 hammers=cloud(plate*3.932+.036*scum.rg);
  vec4 pits=cloud(plate*26.71+.017*hammers.rg);
  float soot=smoothstep(.543,.877,.639*hammers.b+.31*rust+.22*pits.g);
  vec2 bruise=(scum.rg-.5)*.168+(stain.rg-.5)*.081;
  bruise+=.104*(hammers.rg-.5)+.07*steelClose*(pits.rg-.5);
  grain*=1.024+.128*steelClose*(pits.a-.5)-.324*soot;
  rough=clamp(rough+.167*soot+.071*(hammers.a-.5),.205,.694);
  ${scoring}
  n=perturb(n,bruise*(.43+.57*steelClose),dx,dy,tx,ty);
  microAO*=1.-.193*rust;
 }
`;
