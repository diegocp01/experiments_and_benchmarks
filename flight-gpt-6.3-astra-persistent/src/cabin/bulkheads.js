import * as T from 'three';
import { Parts } from './meshes.js';
import { printed } from './trim.js';
import { bird } from '../aircraft/finish.js';

// A single printed laminate carries the airline inlay, placards, engraved
// service markings and the insert for the two illuminated exit boxes.
const art={
  laminate:[2,2,1020,504], exit:[4,528,471,114],deck:[494,528,522,114],
  lavatory:[4,670,359,93],medical:[387,666,112,108],lift:[517,676,213,79],
  cupboard:[745,670,273,89],controls:[4,789,278,229],speaker:[305,789,228,228],
  call:[548,790,217,224],waste:[783,788,232,229],
};
function placards(c,w,h){
  const rect=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b)};
  const text=(x,y,value,size,color='#2e3336')=>{
    c.fillStyle=color;c.font='bold '+size+'px Arial';c.textAlign='center';c.fillText(value,x,y);
  };
  const disk=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
  rect(0,0,w,h,'#aba8a1');
  let seed=1837;
  const sample=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  // Fine broken grain in the light ash veneer. Vary the grain direction
  // slightly, leaving the face of the panel matte under the cove light.
  rect(0,0,w,512,'#d7d2c6');
  for(let i=0;i<2600;i++){
    const x=sample()*w,y=sample()*600-204;
    c.strokeStyle=sample()<.49?'#6648270b':'#fff8df10';
    c.lineWidth=.38+1.9*sample();
    c.beginPath();c.moveTo(x,y);
    c.quadraticCurveTo(x+3*Math.sin(.035*x),y+130,x+2*Math.sin(.052*x),y+58+480*sample());
    c.stroke();
  }
  c.save();
  c.shadowColor='rgba(37,29,18,.51)';c.shadowBlur=4;c.shadowOffsetX=1;c.shadowOffsetY=4;
  const letters=c.createLinearGradient(0,95,0,202);
  letters.addColorStop(0,'#748597');letters.addColorStop(.23,'#354e62');
  letters.addColorStop(.65,'#193147');letters.addColorStop(1,'#102335');
  c.fillStyle=letters;c.font='bold 89px Georgia';c.textAlign='center';
  for(const [i,letter] of [...'PACIFIC'].entries())c.fillText(letter,353+78*i,166);
  bird(c,204,142,151);
  c.restore();
  const glow=c.createRadialGradient(238,582,10,238,582,279);
  glow.addColorStop(0,'#fff9e8');glow.addColorStop(1,'#d5c6ab');
  rect(0,520,483,130,glow);
  text(239,619,'EXIT',94,'#ae1c14');
  for(const s of [-1,1]){
    c.save();c.translate(238+s*177,585);c.scale(s,1);
    c.fillStyle='#aa2219';c.beginPath();c.moveTo(41,0);
    for(const [x,y] of [[-2,35],[-2,12],[-42,12],[-42,-12],[-2,-12],[-2,-35]])c.lineTo(x,y);
    c.fill();c.restore();
  }
  const brushed=c.createLinearGradient(0,524,0,647);
  brushed.addColorStop(0,'#eeece4');brushed.addColorStop(.4,'#c4c0b4');brushed.addColorStop(1,'#b6b3a9');
  rect(488,521,536,128,brushed);
  rect(497,532,516,106,'#222c34');
  text(756,583,'FLIGHT DECK',47,'#ede7d7');
  text(756,620,'AUTHORIZED CREW ONLY',22,'#d3cdc3');
  rect(0,663,370,104,'#2b3c49');
  text(184,732,'LAVATORY',48,'#f7f4ec');
  rect(380,659,124,121,'#a33723');
  rect(408,709,71,20,'#faf6e8');rect(433,682,20,74,'#faf6e8');
  rect(511,667,226,94,'#ece9e1');text(625,732,'↑   LIFT',48);
  rect(740,662,284,106,'#d0cec6');text(882,706,'EMERGENCY',32);
  text(882,742,'EQUIPMENT',32);
  rect(0,782,289,242,'#393938');text(141,828,'CABIN',26,'#e9e3d8');
  for(let i=0;i<3;i++)for(let j=0;j<4;j++){
    const x=25+61*j,y=846+54*i;
    rect(x,y,49,42,'#15171a');rect(x+2,y+1,45,37,'#565959');
    rect(x+7,y+5,35,5,i===0&&j===1?'#f0d998':'#87837b');
    text(x+25,y+29,['FWD','AFT','ALL','PA','1','2','3','4','CAB','CALL','ON','OFF'][4*i+j],13,'#e7e2cf');
  }
  rect(298,783,243,241,'#a3a29c');
  for(let j=-10;j<=10;j++)for(let i=-10;i<=10;i++){
    const x=10.36*i+5*(j&1),y=9.1*j;
    if(x*x+y*y>10140)continue;
    disk(419+x,905+y,3.5,'#d9d7d0');
    disk(419+x,903+y,3.3,'#373939');
  }
  rect(542,782,227,242,'#4c4e4d');text(655,823,'FLIGHT DECK',24,'#ecebe3');
  for(let j=0;j<4;j++)for(let i=0;i<3;i++){
    const x=574+i*57,y=839+j*43;
    rect(x,y,47,37,'#242429');rect(x+1,y,43,34,'#777772');
    text(x+22,y+27,'123456789*0#'[3*j+i],26,'#f3f2ed');
  }
  rect(776,783,248,241,'#d5d1c7');
  text(899,867,'WASTE',40);text(899,913,'ONLY',40);
  text(899,974,'PUSH',30,'#893225');
}

function graphics(){
  const ink=printed(1024,1024,placards,{roughness:.53});
  const lit=new T.MeshBasicMaterial({map:ink.map,vertexColors:true,side:T.DoubleSide});
  lit.userData.cast=lit.userData.receive=false;
  return {ink,lit};
}

const ivory=0xd4d2ca,ash=0xbebbb4,dark=0x393b3e,seal=0x25272c,alloy=0xafa89b;
const tau=Math.PI*2;

// The bottom 68 mm of the kick panel returns into a shallow toe recess.
// Carry its section through the window modules and the corner moulding.
export const kickPanel=[[1.71,-.54,.28],[1.719,-.457,.32],[1.716,-.448,.42]];

// Local +Z points into the cabin at either end. Follow the curved hull
// and return the first bin into the partition without a square end cap.
function endLining(p,m,span,aft){
  const profile=[
    [1.721,-.54],[1.775,-.24],[1.789,.02],[1.792,.29],[1.782,.718],[1.648,1.025],
    [1.603,1.094],[1.35,1.121],[.74,1.179],[.63,1.28],[.58,1.52],[.58,1.648],
    [.546,1.701],[.25,1.723]
  ];
  // The last station sits where the hull tapers toward the tail cone.
  const width=(x,y)=>aft?Math.min(x,1.726*Math.sqrt(1-((y-.33)/1.612)**2)):x;
  p.grid(m.mould,ivory,profile.map(([w,y],j)=>{
    const x=width(w,y);
    return [-1,-.87,0,.87,1].map(k=>
      [x*k,y,0,(j<2?.66:1)*(1-.33*Math.pow(Math.abs(k),8)),x*k*3.6,y*3.6]);
  }));
  for(const side of [-1,1]){
    // Blend the outboard end of the trim into the pressure-pane moulding.
    const contour=[
      ...kickPanel.map(([x,y,k])=>[x-.01,y,x,y,k]),
      [1.742,-.24,1.758,-.24,.53],[1.765,.02,1.794,.02,.81],
      [1.77,.29,1.787,.29,.96],[1.756,.708,1.787,.708,.92],[1.612,1.025,1.787,1.01,.71],
      [1.571,1.079,1.737,1.142,.48],[1.539,1.094,1.729,1.123,.45],
      [1.51,1.077,1.603,1.079,.72],[1.353,1.063,1.353,1.063,.97],
      [1,1.06,1,1.06,.95],[.68,1.036,.68,1.036,.71],[.625,1.035,.625,1.035,.7],
      [.593,1.043,.593,1.043,.71],[.581,1.056,.581,1.056,.67],
      [.582,1.078,.582,1.078,.85],[.557,1.105,.557,1.105,.86],
      [.513,1.188,.513,1.188,.89],[.472,1.351,.472,1.351,.84],[.463,1.423,.463,1.423,.87],
      [.468,1.49,.468,1.49,.87],[.494,1.534,.494,1.534,.83],[.55,1.599,.55,1.599,.68],
      [.556,1.639,.55,1.626,.55],[.505,1.683,.505,1.683,.88],[.4,1.695,.4,1.695,.97],
      [.255,1.709,.255,1.709,.87],[0,1.712,0,1.712,.75]
    ];
    p.grid(m.mould,ivory,contour.map(([x,y,u,v,k])=>{
      const start=width(x,y);
      return [[-.004,0,.57],[span*.085,.037,.85],[span-.005,.965,.95],[span+.002,1,.83]].map(([z,a,b])=>
        [side*(start+a*(u-start)),y+a*(v-y),z,k*b,z*4,(x-y)*3.6]);
    }),side<0);
    p.grid(m.mould,0x96928a,contour.map(([, ,u,v])=>[
      [side*(u-.0015),v-.0015,span-.004],[side*(u-.0015),v-.0015,span+.0002]]),side<0);
    // Close the open extrusion of the narrow indirect light channel.
    p.box(m.mould,0xb7ae9e,.65*side,1.649,span-.001,.218,.082,.011);
    if(span>.1){
      p.box(m.mould,ash,side*.65,1.04,span/2,.06,.022,span,.009);
      p.box(m.led,0xffd5a1,side*.652,1.027,span/2,.012,.005,span-.008);
    }
  }
}

// Reuse the cabin materials so all of these surfaces sample the same
// directional light volume as the seats. The whole end fits in six draws.
function tools(p,m,g,aft){
  const block=(color,x,y,z,w,h,d,r=0,mat=m.mould,angle=0)=>
    p.box(mat,color,x,y,z,w,h,d,r>=.006?r:0,0,0,angle);
  const mark=(name,x,y,z,w,h,gain=1)=>{
    const [a,b,c,d]=art[name];
    p.grid(name==='exit'?g.lit:g.ink,0xffffff,[0,1].map(v=>[0,1].map(u=>
      [x+w*(u-.5),y+h*(v-.5),z,gain,(a+c*u)/1024,1-(b+d*(1-v))/1024])));
  };
  const pin=(x,y,z,r,color=alloy,mat=m.metal)=>{
    const face=r<.009||aft;
    p.face(mat,face?new T.CircleGeometry(r,8):new T.CylinderGeometry(r,r,.003,16),color,x,y,z+(face?.0015:0),Math.PI*.5);
  };
  const barrel=(x,y,z,r,h,mat=m.metal,color=alloy)=>
    p.face(mat,new T.CylinderGeometry(r,r,h,aft?5:8),color,x,y,z);
  const vent=(x,y,z,w,h,n)=>{
    block(0x8b8984,x,y,z,w,h,.01,.005);
    block(dark,x,y,z+.005,w-.014,h-.014,.006);
    for(let i=0;i<n;i++)p.box(m.mould,0x8d8c86,x,y+(i-(n-1)/2)*(h-.026)/n,z+.011,
      w-.029,(h-.025)/n*.53,.009,0,.43);
  };
  const hinges=(x,z,rows)=>{
    for(const y of rows){
      block(0x686760,x,y,z,.036,.073,.005);
      for(const k of [-1,1])block(alloy,x,y+k*.03,z+.003,.035,.027,.005,0,m.metal);
      barrel(x,y,z+.007,.008,.091);
      for(const k of [-1,1])barrel(x,y+k*.017,z+.007,.0084,.0019,m.mould,seal);
    }
  };
  const latch=(x,y,z,flag=false)=>{
    block(0x777670,x,y,z,.094,.055,.011,.005);
    block(0x312f2a,x,y,z+.005,.084,.046,.007,.003);
    block(0xb9bab2,x,y+.009,z+.012,.078,.023,.014,.006,m.metal);
    block(0x666661,x,y-.004,z+.019,.061,.003,.002);
    block(flag?0xbd3823:0x838178,x,y+.013,z+.02,.014,.006,.003);
  };
  return {p,m,block,mark,pin,barrel,vent,hinges,latch};
}

function doorway({m,block,mark,pin,vent,hinges},aft){
  // Pressure door clear width and upper lintel register with the deck.
  // The gasket, separate frame extrusions and sunk viewer cast shadows.
  block(0x5e5e58,0,.477,.016,.882,1.99,.043,.018);
  block(0xb4b2a9,0,.474,.032,.857,1.991,.064,.026);
  block(seal,0,.468,.057,.794,1.967,.024,.012);
  block(aft?0xb6b2a8:0x6e7681,0,.472,.065,.758,1.939,.023,.01);
  for(const i of [-1,1]){
    block(0xbcb9aa,i*.398,.472,.067,.009,1.928,.012,.004,m.metal);
    block(0x524f48,i*.383,.472,.068,.005,1.925,.004);
  }
  block(alloy,0,-.501,.052,.862,.023,.091,.006,m.metal);
  block(0x58585b,0,-.447,.078,.745,.093,.007);
  block(0x98958e,0,-.447,.082,.744,.088,.004,0,m.metal);
  vent(0,-.128,.081,.505,.348,13);
  hinges(-.382,.083,[1.107,.478,-.141]);
  block(0x454747,.285,.532,.082,.078,.223,.013,.006);
  block(alloy,.285,.532,.09,.069,.211,.012,.005,m.metal);
  pin(.285,.602,.101,.018,seal,m.mould);
  pin(.285,.602,.106,.012);
  block(0x39383a,.285,.602,.109,.002,.012,.001);
  pin(.283,.529,.111,.025);
  block(0xaba99e,.227,.529,.122,.163,.028,.028,.013,m.metal,.035);
  for(const x of [-.126,.126])pin(x,.983,.087,.0035);
  block(0x2f3437,0,.983,.081,.28,.079,.009,.004);
  mark(aft?'lavatory':'deck',0,.983,.086,.273,.069);
  if(!aft){
    pin(0,.876,.078,.033,0x353637,m.mould);
    pin(0,.876,.081,.028);
    pin(0,.876,.084,.022,0x22252b,m.mould);
    pin(0,.876,.087,.014,0x434b56);
    pin(-.004,.88,.09,.004,0xc2c4c1);
    block(0x77756d,.492,.681,.083,.109,.123,.016,.007);
    mark('call',.492,.681,.092,.094,.105);
  }else{
    block(dark,0,.841,.08,.13,.044,.011,.004);
    block(0x68b690,0,.841,.088,.096,.02,.006,.002,m.led);
  }
  block(0x8c8881,0,1.564,.04,.478,.155,.092,.037);
  block(0xe6dfd4,0,1.564,.085,.457,.14,.041,.02);
  block(0x716e65,0,1.564,.105,.412,.11,.011,.005);
  mark('exit',0,1.564,.112,.394,.096,1.84);
  for(const i of [-1,1])pin(.213*i,1.564,.105,.004);
}

// A hemmed aisle curtain, gathered behind a pressed tie. The folds taper,
// slew sideways and change pitch from the rail to the floor. Keep fabric
// clear of the nearest shoes and of the pressure door's moving edge.
function curtain({p,m,block,pin},aft){
  const span=aft?.282:.141;
  const point=(u,y,d=0)=>{
    const top=Math.max(0,(y-.459)/.978),bot=Math.max(0,(.459-y)/.935);
    const bunch=Math.exp(-((y-.459)**2)/.031);
    // Follow the bin tumblehome above the seats, keeping the pleats
    // fully exposed under the short curved end of the track.
    const align=T.MathUtils.smoothstep(y,.93,1.344);
    const spread=.105+.061*bot+.151*top-.029*bunch-.107*align;
    const x=-.548+.051*top+.012*bot+.132*align+(u-.5)*spread;
    const fold=tau*(5.64*u+.12*Math.sin(4*y+u*3)+.045*y);
    const amp=(1-.52*bunch)*(.019+.008*top+.0027*Math.cos(7*u+2*y));
    const ripple=Math.sin(fold)*.83-.17*Math.cos(2*fold);
    const z=span+.012+.036*top+.033*Math.sin(2.47*y+.121)+amp*ripple;
    return [x,y-.012*bot*bot*(1+Math.cos(8*u))+.002*bot*Math.sin(fold),z+d,
      (.7+.3*ripple)*(1-.28*bunch-.3*bot**3),u*2.75,y*9.6];
  };
  const heights=[-.449,-.427,-.387,-.261,-.081,.115,.257,.362,.41,.433,.468,.504,.53,
    .592,.716,.84,.998,1.07,1.21,1.31,1.36,1.409,1.426];
  const slices=aft?24:42;
  const row=(y,d=0)=>Array.from({length:slices+1},(_,i)=>point(i/slices,y,d));
  p.grid(m.fabric,0x3b4a61,heights.filter((_,i)=>!aft||!(i%2)).map(y=>row(y)));
  if(!aft){
    for(const y of [1.365,-.425])p.grid(m.fabric,0x34445b,[row(y,.0005),row(y+.009,.0005)]);
    for(const u of [.01,.97])p.grid(m.fabric,0x626671,heights.map(y=>[point(u,y,.0008),point(u+.018,y,.0008)]));
  }
  block(0x283445,-.55,.459,span+.048,.127,.085,.059,.021,m.fabric);
  block(0x9c7855,-.55,.457,span+.079,.098,.012,.004,0,m.metal);
  pin(-.523,.459,span+.082,.009);
  block(0x878279,-.366,1.433,span+.049,.188,.025,.042,.01,m.metal);
  block(0x89857a,-.413,1.474,(span+.066)/2,.028,.024,span+.066,0,m.metal);
  block(0x89857a,-.413,1.455,span+.049,.028,.052,.032,0,m.metal);
  // The fabric extends just above the adjacent bin soffit. A narrow
  // end return hides the cut edge of the service locker.
  block(0xa39f95,-.633,.522,.044,.036,1.012,.064,.015);
}
function storage(t,aft){
  const {m,block,mark,vent,latch,pin}=t;
  const x=-1.131,d=aft?.283:.157;
  const kick=aft?.18:.051;
  block(0x595b59,x,-.151,kick/2,1.004,.721,kick);
  block(0xb8b6b0,x,-.105,kick-.01,.992,.618,.041,.016);
  block(ash,x,.575,d/2,1.008,.885,d,.028);
  for(const s of [-1,1]){
    block(0x989690,x+.487*s,.58,d-.002,.031,.86,.038,.012,m.metal);
    block(0xc0bdb4,x+.487*s,.58,d+.019,.012,.856,.006);
  }
  block(0x4f5050,x,.786,d+.003,.948,.45,.014,.006);
  block(0xc7c3b8,x,.786,d+.012,.938,.438,.023,.011);
  if(!aft)mark('laminate',x,.786,d+.024,.92,.421);
  else{
    mark('medical',x,.845,d+.024,.107,.103);
    mark('cupboard',x,.752,d+.024,.205,.062);
  }
  for(const s of [-1,1]){
    latch(x+.35*s,.614,d+.026,true);
    pin(x+.441*s,.97,d+.024,.004);
  }
  block(0x87837b,x,.543,d+.01,.974,.012,.028,0,m.metal);
  block(0x504f4a,x,.337,d+.001,.947,.371,.01);
  for(const s of [-1,1]){
    const k=x+s*.236;
    block(0xc3beb2,k,.338,d+.008,.466,.363,.024,.011);
    latch(k,.442,d+.022);
    if(s===-1){
      mark('medical',k,.316,d+.021,.074,.07);
      mark('cupboard',k,.248,d+.021,.172,.054);
    }else vent(k,.283,d+.023,.242,.079,5);
  }
  // Scuffed stainless heel trim is recessed relative to the locker fronts.
  block(0x858380,x,-.412,kick+.006,.964,.12,.009,0,m.metal);
  block(0x4d4a46,x,-.481,kick+.004,.951,.022,.008);
}
function service({p,m,block,mark,vent,latch,pin,barrel,hinges},aft){
  const d=aft?.291:.178;
  // Attendant call panel and PA handset at the edge of the service bank.
  block(0x827e77,.534,.574,.035,.21,.898,.072,.017);
  block(0xbdbab2,.532,.575,.069,.204,.883,.032,.013);
  block(0x454644,.533,.929,.089,.163,.141,.016,.006);
  mark('controls',.533,.928,.099,.15,.121);
  block(0x86cdaf,.515,.955,.1,.013,.003,.002,0,m.led);
  mark('speaker',.543,.324,.087,.127,.127);
  block(0x353537,.591,.644,.097,.061,.387,.035,.011);
  block(0x1e232a,.591,.644,.121,.038,.283,.049,.018);
  for(const k of [-1,1]){
    block(0x323437,.591,.644+.115*k,.14,.063,.092,.06,.026);
    block(0x171a1d,.591,.644+.115*k,.169,.049,.072,.012,.006);
  }
  // Coil follows the sag of the lead and plugs back into the cradle.
  const wire=[],count=aft?12:108;
  for(let i=0;i<=count;i++){
    const a=tau*i/6,f=i/count;
    wire.push(new T.Vector3(.592+.08*f+.006*Math.sin(a),.487-.208*Math.sin(Math.PI*f),.142+.006*Math.cos(a)));
  }
  p.face(m.mould,new T.TubeGeometry(new T.CatmullRomCurve3(wire),count,.00195,4,false),0x262729);
  // Rounded service worktop above the toe recess, small flush cupboards
  // and anodized extrusions. Their lock flags face down in flight.
  const x=1.133,kick=aft?.19:.059;
  block(0x656462,x,-.132,kick/2,1.002,.747,kick);
  block(0xaaa9a3,x,-.091,kick,.98,.593,.032,.012);
  block(0x313438,x,.608,d/2,.984,.789,d,.016);
  for(const s of [-1,1]){
    const a=x+.243*s;
    block(0xbab8b0,a,-.075,kick+.014,.471,.568,.022,.009);
    mark('lift',a,.114,kick+.026,.058,.021);
    latch(a,.065,kick+.03);
    block(0x827e77,a,-.387,kick+.025,.47,.052,.017,0,m.metal);
    if(s===1)mark('waste',a,-.102,kick+.026,.107,.106);
    else vent(a,-.169,kick+.027,.277,.121,7);
  }
  block(0x777572,x,.228,d*.54,1.005,.035,d*1.08,.014,m.metal);
  block(0xd7d4cc,x,.25,d*.55,1.004,.029,d*1.1,.014);
  for(let j=0;j<3;j++){
    const a=x+(j-1)*.322;
    block(0xb3b0a7,a,.816,d,.313,.357,.022,.01);
    block(0x918e88,a,.436,d,.313,.327,.018,.007,m.metal);
    block(0xcbc7bb,a,.435,d+.011,.292,.309,.01);
    latch(a,.5,d+.022,j===1);
    latch(a,.728,d+.014,true);
    mark('lift',a,.787,d+.012,.063,.023);
    for(const i of [-1,1]){
      pin(a+i*.132,.967,d+.011,.0036);
      if(j===0&&i===-1)hinges(a-.15,d+.016,[.909,.706]);
    }
    block(0x8b857b,a+.146,.927,d+.013,.051,.028,.015,0,m.metal);
    barrel(a+.131,.923,d+.024,.01,.028);
    block(0xaa3728,a+.119,.917,d+.033,.023,.097,.013,.006,m.mould,-.59);
    pin(a+.132,.937,d+.041,.006);
  }
  block(0x9f9c95,x,.62,d+.009,.973,.019,.035,.007,m.metal);
  block(0xe2ded1,x,1.007,d*.58,.995,.021,d*1.16,.009);
}

// Reduce only the outboard cabinet widths where the rear floor rises
// into the tail. The aisle, latches on the door and curtain stay put.
function taper(p){
  const scale=.825;
  for(const {p:points,n} of p.batches.values()){
    for(let i=0;i<points.length;i+=3){
      const x=Math.abs(points[i]);
      if(x<=.63)continue;
      points[i]=Math.sign(points[i])*(.63+scale*(x-.63));
      n[i]/=scale;
      const inv=1/Math.hypot(n[i],n[i+1],n[i+2]);
      n[i]*=inv;n[i+1]*=inv;n[i+2]*=inv;
    }
  }
}

export function bulkheads(root,m,front,start,end){
  const g=graphics();
  for(const aft of [false,true]){
    const p=new Parts(aft),t=tools(p,m,g,aft);
    storage(t,aft);service(t,aft);
    if(aft)taper(p);
    endLining(p,m,aft?.053:start-front,aft);
    doorway(t,aft);curtain(t,aft);
    for(const mesh of p.add(root,null,true,aft?'Aft service bulkheads':'Entry bulkheads')){
      mesh.position.z=aft?end:front;
      if(aft)mesh.rotation.y=Math.PI;
    }
  }
}
