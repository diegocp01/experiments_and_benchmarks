import {shadePull,linerFinish} from './reveal.js';
import { Parts } from './meshes.js';
import { overhead } from './overhead.js';
import { bulkheads, kickPanel } from './bulkheads.js';
import {windowPitch as PITCH,windowOrigin as Z,foreStation,aftStation,frontDivider} from '../stations.js';

const Y=.65;
const ivory=0xd8d8d4;
export const starboardShades=[0,.52,.97,.17,.31,.075,0,0,.65,0,.14];

function shades(root,m) {
  const blind=new Parts();
  for(let i=foreStation;i<=aftStation;i++) {
    const amount=starboardShades[(i+11)%11],z=Z+i*PITCH;
    const bottom=.868-.434*amount;
    // The shade slides behind the inner lip. The housing clips the top
    // corners and casts a shallow shadow onto the roll as it descends.
    const profile=[[bottom,1.19],[bottom+.012,1.06],[bottom+.022,.95],[.899,.5]];
    blind.grid(m.mould,0xcfcac0,profile.map(([y,ao])=>[-.193,-.163,0,.163,.193].map(d=>
      [1.833+.005*(d/.193)**2,y,z+d,ao*(1-4.1*d*d),d*6,y*5])));
    blind.box(m.mould,0x898983,1.831,bottom+.001,z,.012,.005,.357);
    blind.box(m.mould,0xd9d6cb,1.826,bottom+.008,z,.014,.011,.361);
    blind.box(m.mould,0x868580,1.819,bottom+.01,z,.011,.018,.102);
    blind.box(m.mould,0xe6e4db,1.815,bottom+.006,z,.014,.01,.105);
  }
  blind.add(root,null,false,'Sliding window shades');
}
// A real hole through the sidewall. The tunnel is profiled in the cross section,
// then swept around a rounded oval. The last ring is the pressure pane gasket.
function aperture(side,m,n=40,compact=false) {
  const p=new Parts();
  const ring=([x,w,h,ao,square=false,k=2.8])=>{
    const row=[];
    for(let i=0;i<=n;i++) {
      const a=i/n*Math.PI*2;
      let v=Math.sin(a),u=Math.cos(a);
      const r=square?1/Math.max(Math.abs(u),Math.abs(v)):
        Math.pow(Math.abs(u)**k+Math.abs(v)**k,-1/k);
      u*=r;v*=r;
      const unroll=.72*(x-1.787);
      row.push([x*side,Y+h*v,w*u,ao,u*(w-unroll)*5.3+.5,v*(h-unroll)*5.3+.5]);
    }
    return row;
  };
  const layer=(mat,tint,profile)=>{
    const rings=profile.map(ring);
    if(n>96){
      // Unwrap the gasket by physical arc length. A steep wall of a
      // thin groove used to sample a single stretched column of rubber.
      const start=rings[0];
      for(let j=0;j<rings.length;j++){
        const row=rings[j],prev=rings[Math.max(j-1,0)];
        for(let i=0;i<=n;i++){
          const a=row[i],b=prev[i],c=row[Math.max(i-1,0)];
          a[4]=i>0?c[4]+5.32*Math.hypot(c[1]-a[1],c[2]-a[2]):0;
          a[5]=j>0?b[5]+5.32*Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]):start[0][0]*10;
        }
      }
    }
    p.grid(mat,tint,rings,side<0);
  };
  const edge=[1.789,.225,.283,.79];
  if(compact) {
    layer(m.mould,ivory,[[1.787,PITCH/2,.36,.77,true],[1.787,.243,.31,.98],edge,[1.79,.222,.28,.23],[1.783,.215,.272,1],[1.821,.19,.24,.84],[1.831,.188,.238,.19],[1.847,.183,.231,.85],[1.863,.18,.225,.3],[1.885,.183,.228,.11]]);
  } else {
    layer(m.mould,ivory,[[1.787,PITCH/2,.36,.77,true],[1.787,.295,.339,1,false,4],[1.787,.247,.308,1],edge,[1.791,.223,.281,.26],[1.791,.222,.28,.24]]);
    layer(m.mould,0xe5e2d9,[[1.791,.222,.28,.24],[1.787,.219,.277,.7],[1.784,.216,.274,.95],[1.783,.213,.271,.99],[1.784,.21,.268,.98],[1.79,.205,.262,.94],[1.821,.19,.24,.82],[1.827,.188,.238,.49]]);
    layer(m.mould,0x645f5c,[[1.827,.188,.238,.49],[1.832,.189,.24,.35],[1.838,.189,.24,.2]]);
    layer(m.mould,0xd7d6d1,[[1.838,.189,.24,.69],[1.839,.186,.236,.9],[1.847,.183,.231,.8],[1.86,.181,.227,.48],[1.863,.181,.226,.32]]);
    if(n>96){
      // Two gasket lips separated by a rounded channel. Keep the recess
      // dark, and give the polished face its own narrow sky reflection.
      layer(m.mould,0x9c978f,[[1.863,.181,.226,.29],[1.8634,.18,.225,.57],[1.8637,.18,.225,.72],[1.864,.18,.225,.31]]);
      layer(m.leather,0x2f2d2c,[[1.864,.18,.225,.21],[1.8648,.179,.224,.53],
        [1.8653,.17875,.22375,.85],[1.86594,.1786,.2236,.874],[1.8663,.17865,.22365,.44],
        [1.8665,.17895,.22395,.36],[1.8669,.17925,.22425,.29],[1.8679,.17919,.22419,.27],
        [1.8685,.1788,.2238,.65],[1.86935,.1784,.2234,1.02],[1.8708,.1784,.2234,.96],
        [1.8714,.17855,.22355,.72],[1.87225,.179,.224,.39],[1.873,.179,.224,.37]]);
      layer(m.mould,0x3c3b38,[[1.873,.179,.224,.28],[1.8736,.1794,.2244,.52],
        [1.877,.18,.225,.61],[1.8779,.1798,.2248,.94],[1.8786,.18,.225,.27],[1.885,.183,.228,.19]]);
    }else layer(m.leather,0x403e3c,[[1.863,.181,.226,.48],[1.864,.18,.224,.9],[1.867,.179,.223,.92],[1.871,.179,.223,.65],[1.885,.183,.228,.65]]);
  }
  const band=(profile)=>p.grid(m.mould,ivory,profile.map(([x,y,ao])=>[[x*side,y,-PITCH/2,ao],[x*side,y,PITCH/2,ao]]),side>0);
  band([...kickPanel,[1.758,-.24,.45],[1.794,.02,.72],[1.787,Y-.36,.77]]);
  band([[1.787,Y+.36,.77],[1.737,1.142,.5],[1.622,1.275,.36]]);
  // Rounded retaining lip and recessed pull.
  if(compact) {
    if(side<0)p.box(m.mould,0xd5d3cc,1.826*side,.877,0,.015,.022,.15);
    return p;
  }
  if(side<0&&n>96){
    shadePull(p,m);
  }else if(side<0) {
    p.box(m.mould,0xd5d3cc,1.83*side,.880,0,.014,.029,.161,.006);
    p.box(m.mould,0xb9b8b1,1.823*side,.873,0,.01,.013,.082,.005);
    p.box(m.mould,0xe6e4dc,1.816*side,.87,0,.013,.009,.082,.004);
  }
  const edgePath=[...kickPanel,[1.758,-.24],[1.794,.02],[1.787,Y-.36],[1.787,Y+.36],[1.737,1.142],[1.622,1.275]];
  p.grid(m.mould,0x868582,edgePath.map(([x,y])=>[[(x-.001)*side,y,-PITCH/2],[(x-.001)*side,y,-PITCH/2+.0015]]));
  p.box(m.mould,0xa7a6a3,1.786*side,.194,0,.008,.007,PITCH,.002);
  p.box(m.mould,0xd4d2cd,1.782*side,.189,0,.008,.005,PITCH,.002);
  return p;
}

export function buildShell(root,m,port) {
  const start=Z+foreStation*PITCH-PITCH/2,end=Z+aftStation*PITCH+PITCH/2;
  const length=end-frontDivider,mid=(end+frontDivider)/2;
  const count=aftStation-foreStation+1;
  const base=new Parts();
  overhead(root,m);
  shades(root,m);
  base.box(m.fabric,0x2b2b34,0,-.536,mid,3.55,.04,length,0,0,0,0,28,20);
  for(const side of [-1,1]) {
    const units=Array.from({length:count},(_,i)=>[0,0,Z+(i+foreStation)*PITCH]);
    if(side===-1){
      const mould=linerFinish(m.mould);
      aperture(side,{...m,mould},176).add(port,[[0,0,Z]],true,'Port window');
    }
    const other=units.filter((_,i)=>side!==-1||i!==-foreStation);
    const nearby=u=>Math.abs(u[2]-Z)<2.6;
    aperture(side,m,96).add(root,other.filter(nearby),side<0,'Pressure windows');
    aperture(side,m,56,true).add(root,other.filter(u=>!nearby(u)),false,'Distant windows');
    base.box(m.mould,0xc6a77d,side*.255,-.514,mid,.011,.002,length);
    const bins = new Parts(),width=PITCH*2;
    const profile=(mat,color,points)=>bins.grid(mat,color,points.map(([x,y,ao])=>[
      [x*side,y,-width/2,ao,0,(x-y)*2.2],[x*side,y,width/2,ao,width*2.2,(x-y)*2.2]]),side<0);
    profile(m.mould,0xebe8de,[[1.737,1.142,.36],[1.729,1.123,.44],[1.603,1.079,.7],[1.353,1.063,.95],[1,1.06,.97],[.68,1.036,.76],[.625,1.035,.68],[.593,1.043,.6],[.581,1.056,.59],[.582,1.078,.8]]);
    profile(m.mould,0xd4d2cc,[[.582,1.078,.35],[.575,1.084,.65],[.557,1.105,.9],[.513,1.188,1],[.472,1.351,.99],[.463,1.423,.95],[.468,1.489,.87],[.494,1.534,.84],[.55,1.599,.7],[.75,1.672,.44]]);
    // Continuous backing behind the cove. Through the end of the light
    // slot even the highest standing sightline should only see the liner.
    profile(m.mould,0xd6d5d0,[[.75,1.672,.44],[.728,1.681,.56],[.55,1.626,.61],[.505,1.683,.87],[.4,1.695,1],[.255,1.709,.91],[0,1.712,.79]]);
    profile(m.led,0xffecd5,[[.505,1.634,1.6],[.478,1.655,2.6],[.462,1.682,1.23]]);
    profile(m.mould,0x6a6a64,[[.581,1.064,.8],[.58,1.084,.63]]);
    profile(m.led,0xffead0,[[1.604,1.095,1.94],[1.52,1.083,1.9],[1.5,1.06,1.2]]);
    profile(m.led,0xffcf92,[[.646,1.033,1.8],[.657,1.032,2.7],[.663,1.034,1.6]]);
    // Sloped, radiused catch recess. The pull sits just above a dark pocket
    // and its tiny red lock witness is inset in the centre.
    const trim=[[.002,.105,.043,.36],[.005,.101,.04,.78],[.006,.096,.038,.92],
      [.006,.09,.033,.62],[.001,.084,.03,.13],[.001,.08,.026,.041]];
    const outline=trim.map(([d,w,h,shade])=>Array.from({length:33},(_,i)=>{
      const a=2*Math.PI*i/32,u=Math.sin(a),v=Math.cos(a);
      const k=1/Math.pow(Math.abs(u)**5+Math.abs(v)**5,.2),dy=u*h*k;
      return [side*(.5447-.48*dy-d),1.128+dy-.37*d,w*v*k,shade];
    }));
    bins.grid(m.mould,0xd4d0c7,outline,side>0);
    bins.box(m.mould,0x554f4a,.545*side,1.128,0,.011,.061,.168,.006,0,0,.44*side);
    bins.box(m.mould,0xd8d4ca,.54*side,1.113,0,.019,.032,.155,.009,0,0,.44*side);
    bins.box(m.mould,0x888078,.532*side,1.105,0,.004,.005,.125,.002,0,0,.44*side);
    bins.box(m.mould,0x9a3a25,.531*side,1.121,0,.003,.005,.014,0,0,0,.44*side);
    bins.box(m.mould,0x746d64,.654*side,1.032,width*.5-.009,.023,.006,.018,.002);
    bins.box(m.mould,0x848684,.592*side,1.064,0,.018,.018,width,.006);
    bins.box(m.mould,0x77736d,.632*side,1.034,0,.022,.009,width);
    const seam=[[.579,1.082],[.554,1.105],[.51,1.188],[.469,1.351],[.46,1.423],[.465,1.489],[.49,1.534],[.549,1.6]];
    bins.grid(m.mould,0x8d8a85,seam.map(([x,y])=>[[x*side,y,-width/2],[x*side,y,-width/2+.0038]]),side<0);
    bins.box(m.mould,0xb8b8b2,.235*side,1.696,-width/2,.48,.009,.017,.004);
    bins.add(root,Array.from({length:count/2},(_,i)=>[0,0,start+width*(i+.5)]),side<0,'Overhead storage');
  }
  base.add(root,null,true,'Floor, rails');
  bulkheads(root,m,frontDivider,start,end);
}
