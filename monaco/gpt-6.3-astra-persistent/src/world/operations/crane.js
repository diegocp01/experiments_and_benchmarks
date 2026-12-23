// Three-axle recovery crane. Deployed outriggers, a slewing upperworks
// assembly and nested telescoping sections share a single indexed draw.
import {Yard,PI,TAU,sin,cos,lerp,shift} from '../../fleet/yard.js';
import {frost,silver,pearl,black,iron,steel,rubber,trim,signal,ocean,glass,amber,decal} from './finish.js';
import {yellow,cone,beacon,mirrors,wheel} from './equipment.js';

const bolt=[0x999fa2,.31,.749];
function hoist(b,point,r,d,s){
  const [x,y,z]=point;
  b.rod([x-.5*d,y,z],[x+.5*d,y,z],r,s,10);
  for(const side of [-1,1])b.patch(10,1,(u,v)=>[x+side*d*.5,y+r*sin(u*TAU)*v,z+r*cos(u*TAU)*v],s);
}

function stripes(b,x,y,z,w,h){
  b.face([x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],frost);
  for(let i=0;i<3;i++){
    const a=x+w*i*.333;
    b.face([a,y,z+.009],[a+w*.178,y,z+.009],[a+w*.331,y+h,z+.009],[a+w*.162,y+h,z+.009],signal);
  }
}

function carrier(b,coat){
  // Lower carrier. Wheel centres and axle spacing describe a short urban
  // all-terrain machine. Frame rails extend into the jack crossmembers.
  const near=!!b.q;
  b.box([0,1.079,.212],[1.776,1.03,8.492],iron);
  b.box([0,1.632,.117],[2.496,.208,8.968],black);
  b.box([0,1.84,.404],[2.539,.231,8.527],coat);
  b.box([0,1.971,.51],[2.516,.061,8.276],steel);
  for(const s of [-1,1]){
    for(const z of [-2.517,1.266,2.953]){
      wheel(b,s,z,1.289,.731,.474,true);
      b.box([s*1.029,1.517,z],[.596,.135,1.419],trim);
      b.box([s*1.036,.661,z+.79],[.532,1.068,.062],rubber);
    }
    b.box([s*1.072,1.012,-.706],[.423,1.057,1.586],coat);
    b.box([s*1.093,1.041, .238],[.377,.889,.271],steel);
    b.box([s*1.291,1.092,-1.041],[.021,.598,.613],iron);
    if(near)for(let i=0;i<5;i++)b.box([s*1.31,.871+i*.111,-1.041],[.044,.035,.582],steel);
    b.box([s*1.284,1.519,.244],[.044,.078,7.619],frost);
    b.box([s*1.282,1.865,.271],[.033,.173,7.994],ocean);
    if(near)for(let i=0;i<6;i++)b.box([s*1.317,1.584,-3.411+i*1.38],[.036,.097,.18],amber);
    for(const z of [-3.616,4.003]){
      b.box([s*1.326,1.181,z],[2.511,.461,.52],iron);
      b.box([s*2.291,1.15,z],[1.203,.359,.424],steel);
      b.disc([s*2.871,.063,z],.412,.126,iron,8);
      b.disc([s*2.871,.515,z],.127,.841,silver,7);
      b.disc([s*2.871,1.085,z],.214,.921,coat,8);
      b.disc([s*2.871,1.556,z],.217,.117,iron,7);
      cone(b,s*2.887,z+(z>0?.878:-.827));
      stripes(b,s*2.871-.239,.87,z+.223,.478,.557);
      if(near)b.rod([s*2.887,1.416,z+.237],[s*2.071,1.519,z+.234],.027,trim);
    }
    b.box([s*.869,.968,4.505],[.568,.313,.143],trim);
    b.box([s*.883,.971,4.588],[.219,.191,.021],signal);
    b.box([s*1.056,.971,4.589],[.111,.191,.021],amber);
    stripes(b,s*.831-.327,1.351,4.687,.654,.491);
  }
  // Forward driving cab, lamps, mirrors and intake.
  b.layer([[.58,1.199,-5.192,-3.211,.193],[.83,1.24,-5.249,-3.173,.181],[1.833,1.253,-5.209,-3.167,.203]],coat,coat,2);
  b.layer([[1.779,1.26,-5.221,-3.171,.212],[2.928,1.181,-4.935,-3.227,.186]],glass,null,3);
  b.layer([[2.921,1.221,-5.019,-3.176,.156],[3.126,1.198,-4.95,-3.187,.151]],coat,coat,2);
  b.box([0,.716,-5.222],[2.17,.267,.227],iron);
  b.box([0,1.31,-5.249],[1.22,.747,.111],black);
  b.box([0,1.662,-5.291],[1.251,.087,.043],silver);
  if(near)for(let i=0;i<5;i++)b.box([0,1.012+i*.129,-5.311],[1.148,.032,.021],steel);
  b.rod([0,1.77,-5.232],[0,2.949,-4.968],.033,trim);
  for(const s of [-1,1]){
    b.box([s*.942,1.03,-5.232],[.437,.348,.091],trim);
    b.box([s*.954,1.033,-5.287],[.314,.213,.038],pearl);
    b.box([s*1.097,1.297,-5.188],[.137,.142,.116],amber);
    b.rod([s*1.197,1.766,-5.131],[s*1.131,3.06,-4.829],.071,coat,6);
    b.rod([s*1.19,1.766,-3.29],[s*1.133,3.036,-3.313],.076,coat,6);
    mirrors(b,s,1.255,2.182,-4.73,1.336);
    if(near){
      b.rod([s*.119,1.795,-5.223],[s*.843,1.997,-5.186],.018,black);
      for(let i=0;i<3;i++)b.box([s*1.221,.543+i*.294,-4.016],[.207,.064,.792],steel);
      b.box([s*1.258,1.633,-3.522],[.081,.07,.221],black);
    }
    beacon(b,s*.945,3.096,-3.681,1.14);
  }
}

function boom(b,coat,angle,length){
  const near=b.q>0,se=sin(angle),ce=cos(angle);
  // Boom support centres and luffing ram use the same rotated basis as
  // the square-section tube corners and tip sheaves.
  const p=(x,y,t)=>[x,3.137+se*t+ce*y,.998-ce*t+se*y];
  const tube=(a,z,w,h,f)=>{
    for(const s of [-1,1]){
      b.face(p(-w,h*s,a),p(w,h*s,a),p(w,h*s,z),p(-w,h*s,z),f);
      b.face(p(w*s,-h,a),p(w*s,h,a),p(w*s,h,z),p(w*s,-h,z),f);
      b.face(p(-w,-h,s<0?a:z),p(w,-h,s<0?a:z),p(w,h,s<0?a:z),p(-w,h,s<0?a:z),f);
    }
  };
  const base=Math.min(9.486,length*.51);
  const r=(length-base)/3;
  for(let i=0;i<4;i++){
    const start=i?base+(i-1)*r:-.324;
    const end=i?base+i*r:base;
    const w=.389-i*.057,h=.494-i*.061;
    tube(start,end,w,h,i===0?coat:i===1?steel:iron);
    tube(end-.233,end+.016,w+.06,h+.076,i===0?iron:coat);
    if(i===0)for(const s of [-1,1]){
      b.face(p(s*(w+.022),-.317,base*.686-2.128*s),p(s*(w+.022),-.317,base*.686+2.128*s),p(s*(w+.022),.326,base*.686+2.128*s),p(s*(w+.022),.326,base*.686-2.128*s),decal(12));
    }
    if(near){
      b.rod(p(w*.822,h+.022,start),p(w*.822,h+.022,end),.021,silver);
      b.rod(p(-w*.822,h+.022,start),p(-w*.822,h+.022,end),.021,silver);
    }
  }
  const ram=[0,2.401,-1.441],head=p(0,-.455,base*.658);
  b.rod(ram,lerp(ram,head,.654),.209,coat,8);
  b.rod(lerp(ram,head,.623),head,.132,silver,8);
  hoist(b,head,.24,.938,steel);
  hoist(b,p(0,0,.085),.393,1.21,iron);
  const pulley=p(0,.087,length+.312);
  tube(length-.114,length+.429,.331,.353,coat);
  hoist(b,pulley,.379,.793,iron);
  hoist(b,pulley,.276,.828,coat);
  hoist(b,pulley,.124,.886,bolt);
  b.rod([0,3.624,2.17],p(0,.661,base),.031,iron);
  b.rod(p(0,.661,base),p(0,.481,length+.213),.029,iron);
  return shift(pulley,0,-.107,-.347);
}

export function crane({slew,elevation,length,coat=yellow,pad=0},q=1){
  const b=new Yard(q);
  carrier(b,coat);
  if(pad>0){
    b.box([0,-.5*pad-.014,0],[6.796,pad,11.126],0x847f73);
    for(const s of [-1,1])b.box([s*3.318,-.039,0],[.11,.084,11.111],frost);
  }
  b.disc([0,2.09,.847],1.191,.254,iron,12);
  const start=b.p.length;
  b.layer([[2.149,1.154,-2.214,2.692,.113,.429],[2.547,1.234,-2.238,2.812,.169,.429]],coat,iron,2);
  b.layer([[2.514,1.243,1.353,2.848,.197,.523],[3.438,1.218,1.373,2.805,.197,.522]],ocean,iron,3);
  b.box([0,2.889,2.817],[1.47,.197,.048],frost);
  b.box([-.821,2.882,.221],[.777,1.047,2.391],coat);
  b.box([-1.211,2.943,.611],[.038,.64,1.292],iron);
  if(q)for(let k=0;k<6;k++)b.box([-1.247,2.693+.092*k,.61],[.06,.037,1.257],steel);
  b.disc([-.859,3.63,.878],.141,.573,iron,8);
  b.disc([-.859,3.942,.878],.153,.083,black,8);
  b.layer([[2.443,.552,-2.274,-.243,.111],[2.938,.585,-2.31,-.243,.105]],coat,coat,2,.921);
  b.layer([[2.917,.571,-2.315,-.24,.11],[4.354,.568,-2.63,-.351,.133]],glass,null,3,.921);
  b.layer([[4.309,.619,-2.722,-.309,.138],[4.554,.591,-2.646,-.312,.143]],coat,glass,2,.921);
  for(const s of [-1,1]){
    const x=.921+.541*s;
    b.rod([x,2.89,-2.227],[x,4.429,-2.593],.056,trim,5);
    b.rod([x,2.891,-.302],[x,4.371,-.407],.083,coat,5);
    if(q)b.rod([x,2.896,-1.041],[x,4.437,-1.212],.046,steel,5);
  }
  beacon(b,1.232,4.512,-.632);
  b.box([0,2.764,.223],[.984,.646,2.118],iron);
  if(q){
    b.rod([-1.103,2.504,-2.053],[-1.103,3.453,-2.052],.041,silver);
    b.rod([-1.103,3.453,-2.053],[-1.103,3.452,-.721],.041,silver);
    b.rod([-1.103,2.504,-.721],[-1.103,3.452,-.721],.041,silver);
    for(const s of [-1,1])for(const y of [2.706,3.007,3.308])b.box([1.479*s,y,-1.37],[.061,.042,.649],steel);
  }
  const pivot=boom(b,coat,elevation,length);
  const rotate=(a,i)=>{
    const x=a[i],z=a[i+2];
    a[i]=cos(slew)*x+sin(slew)*z;a[i+2]=.847-sin(slew)*x+cos(slew)*z;
  };
  for(let i=start;i<b.p.length;i+=3)rotate(b.p,i);
  rotate(pivot,0);
  return {body:b,pivot};
}

export function hook(drop=2.3){
  const b=new Yard(),y=-drop;
  for(const s of [-1,1])b.rod([s*.174,.061,0],[s*.129,y,0],.029,trim,5);
  b.box([0,y-.171,0],[.548,.672,.334],signal);
  for(const s of [-1,1]){
    b.box([s*.243,y-.157,0],[.071,.665,.415],iron);
    stripes(b,-.201,y-.416,s*.186,.402,.477);
  }
  b.disc([0,y-.553,0],.109,.237,iron,6);
  const at=i=>[.152*cos(PI*(i/5+.5)),y-.793+.158*sin(PI*(i/5+.5)),0];
  for(let i=0;i<8;i++)b.rod(at(i),at(i+1),.046,iron,5,i===7?.017:.048);
  return b;
}
