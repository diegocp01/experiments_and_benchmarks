import * as T from 'three';
import { firstRow } from '../stations.js';
import { bird } from '../aircraft/finish.js';
import { Parts } from './meshes.js';
import { onShell } from './literature.js';
import { printed } from './trim.js';

const pivot=.218, trayTop=.2335, depth=.342;
const cx=.096,cz=.389, bottom=trayTop-.0015;
const ivory=0xc4c3bf, hinge=0x737779, shadow=0x292e36, brushed=0xafafb0;

// Structural frame and broad underside. The hinge axis is shared by the
// horizontal and stowed tables. Their moving catches are mounted to the shell.
export function trayTable(p,m,open,detail){
  if(!detail) {
    p.box(m.mould,ivory,0,.341,.219,.352,.242,.022,0,.136);
    return;
  }
  p.box(m.mould,0x353e47,0,.34,.2,.349,.23,.017,.008,.136);
  if(open) {
    p.box(m.mould,hinge,0,.215,.341,.355,.023,.272,.011);
    p.box(m.mould,shadow,0,.2247,.341,.351,.002,.268,.0009);
    p.box(m.mould,0xbcbab8,0,.2265,depth,.35,.005,.266,.0024);
  } else {
    p.box(m.mould,0x808384,0,.341,.212,.353,.243,.019,.009,.136);
    p.box(m.mould,shadow,0,.341,.214,.353,.242,.0015,0,.136);
    p.box(m.mould,ivory,0,.341,.2225,.351,.241,.016,.0079,.136);
  }
  p.box(m.leather,0x222c39,0,.16,.21,.328,.116,.023,.011,.088);
  p.box(m.mould,0x9ea2a1,0,.215,.212,.307,.037,.012,.004,.12);
  // A folded paper edge peeks above the lower pocket.
  p.box(m.mould,0xb87c56,.041,.209,.221,.189,.017,.009,.003,.074);
  p.box(m.mould,0xe2d3c2,.041,.216,.221,.187,.0022,.007,0,.074);
  // Molded rotating cam. The flat tongue rests on a reinforced keeper
  // plate, with a little space behind it when the table is lowered.
  const tilt=.136;
  const at=(x,y,d)=>onShell(x,y,d).slice(0,3);
  p.box(m.mould,0x737675,...at(0,.4695,.005),.072,.026,.012,.005,tilt);
  p.box(m.mould,0xb3b2af,...at(0,.47,.025),.024,.024,.032,.008,tilt);
  p.box(m.mould,0xeee6d8,...at(open?-.006:0,open?.47:.464,.041),.056,.018,.011,.0054,tilt,0,open?-.058:Math.PI/2);
  p.face(m.mould,new T.CylinderGeometry(.007,.008,.005,18),0xa8a8a5,...at(0,.47,.045),Math.PI/2+tilt);
  if(!open)p.box(m.mould,0xababa8,...at(0,.445,.0376),.038,.026,.004,.0019,tilt);
}

export function tableHardware(root,m,near,open){
  const p=new Parts();
  for(const side of [-1,1]){
    const x=.183*side;
    // Cast support and bearing, outer hinge and countersunk pivot pin.
    p.box(m.mould,0x393f46,x,.148,.171,.022,.134,.024,.010,.145);
    p.box(m.mould,0xb5b5b6,x,.161,.199,.017,.139,.025,.008,.34);
    p.box(m.mould,hinge,x,.161,.211,.0115,.081,.002,.0009,.34);
    for(const [y,z] of [[.106,.18],[.217,pivot]]){
      for(const [r,len,d,tint] of [[.014,.02,0,0xa1a2a2],[.009,.003,.011,0x393c41],[.0057,.004,.012,0xb0b3b5]])
        p.face(m.metal,new T.CylinderGeometry(r,r,len,16),tint,x+side*d,y,z,0,0,Math.PI/2);
      for(const angle of [.41,1.98])
        p.box(m.mould,shadow,x+side*.0141,y,z,.0007,.0012,.007,0,angle);
    }
    p.face(m.metal,new T.CylinderGeometry(.007,.007,.05,16),brushed,x-side*.023,.217,pivot,0,0,Math.PI/2);
    // Two small pads prevent the raised table from ringing against the shell.
    p.box(m.mould,0x87898b,...onShell(side*.146,.472,.007).slice(0,3),.016,.016,.014,.007,.136);
  }
  p.face(m.metal,new T.CylinderGeometry(.004,.004,.002,16),brushed,...onShell(0,.47,.0473).slice(0,3),Math.PI/2+.136);
  const close=near.filter(([,,z])=>z<open[2]+.01);
  p.add(root,close.concat([open]),false,'Tray hinge carriers');
}

// This small atlas covers the molded table, a pressed absorbent napkin and
// the ticket. Baked contact and surface wear live in the same coordinates
// as the paper corners, including their angle on the tray.
const ticket={x:-.052,z:.359,w:.202,h:.080,r:.132};
const napkin={x:cx,z:cz,w:.111,h:.109,r:-.117};
const halfW=.173,halfD=.131;
function servicePrint(c) {
  c.fillStyle='#cac8c4';c.fillRect(0,0,1536,1536);
  c.save();
  c.beginPath();c.rect(0,0,1024,782);c.clip();
  let seed=493;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let i=0;i<284;i++){
    const x=rnd()*1024,y=rnd()*782,angle=rnd()*Math.PI,len=1+rnd()**4*137;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(angle)*len,y+Math.sin(angle)*len);
    c.lineWidth=.6+rnd()*1.13;c.strokeStyle=rnd()<.61?'#48403a1a':'#fffef831';c.stroke();
  }
  c.translate(512,391);
  c.scale(503/halfW,381/halfD);
  // A faint dry cup ring and a few tiny marks in the laminate.
  c.lineWidth=.00074;c.strokeStyle='#8c695918';c.beginPath();c.arc(-.081,-.051,.029,.2,5.2);c.stroke();
  for(let i=0;i<27;i++) {
    c.fillStyle=i%2?'#6d48352b':'#7161511d';c.beginPath();
    c.arc(-.108+.107*rnd(),-.092+.08*rnd(),.00009+rnd()*.00077,0,Math.PI*2);c.fill();
  }
  for(const s of [ticket,napkin]){
    c.save();c.translate(s.x,s.z-depth);c.rotate(s.r);
    for(const [w,tint] of [[.0046,'#3827190b'],[.0023,'#38271919'],[.00087,'#281b152e']]){
      c.fillStyle=tint;c.fillRect(-.5*s.w-.64*w,-.5*s.h-w,s.w+2*w,s.h+2*w);
    }
    c.restore();
  }
  c.restore();

  c.save();c.translate(1040,12);c.scale(1.875,1.875);
  c.fillStyle='#eee7dd';c.fillRect(-2,-2,262,262);
  const foot=c.createRadialGradient(132,129,17,132,129,88);
  for(const [p,color] of [[0,'#53453d'],[.53,'#847162'],[.76,'#d6cabb'],[1,'#f0e9e0']])
    foot.addColorStop(p,color);
  c.fillStyle=foot;c.fillRect(-1,-1,259,259);
  c.lineWidth=.39;c.strokeStyle='#ac9a83';
  for(let j=0;j<3;j++){
    c.setLineDash([1.4,2.3]);
    c.strokeRect(7+j*3,7+j*3,242-j*6,242-j*6);
  }
  for(let j=0;j<1462;j++){
    c.fillStyle=j%2?'#967b6117':'#fffcf322';
    c.fillRect(rnd()*256,rnd()*256,.31+1.15*rnd(),.51);
  }
  c.fillStyle='#384c66';c.font='bold 10px Georgia';c.letterSpacing='1px';
  c.fillText('PACIFIC',107,232);
  bird(c,91,229,26);
  c.setLineDash([]);c.strokeStyle='#ae705d54';c.lineWidth=1.1;
  for(const [x,y,r] of [[42,138,3.4],[45,146,.94],[37,142,.63]]){
    c.fillStyle='#9a644c35';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.stroke();
  }
  c.restore();

  // Original diegetic boarding pass, printed on folded thermal stock.
  const navy='#263850',amber='#9e542f',black='#333332';
  c.save();c.translate(20,862);
  c.fillStyle='#f4f1e8';c.fillRect(-8,-8,1512,608);
  c.fillStyle=navy;c.fillRect(-8,-8,1512,118);
  bird(c,108,49,173);
  function type(x,y,font,tint,line,spacing=0) {
    c.fillStyle=tint;c.font=font;c.letterSpacing=spacing+'px';c.fillText(line,x,y);
  }
  type(218,77,'bold 61px Georgia','#fff4db','PACIFIC',6);
  type(716,70,'bold 32px Arial','#f6e5c5','BOARDING PASS',2);
  type(1146,70,'bold 33px Georgia','#fff4db','PACIFIC',6);
  const place=(x,y,code,name)=>{
    type(x,y,'bold 87px Arial',navy,code);type(x,y+44,'27px Arial',black,name,1);
  };
  place(57,241,'LAX','LOS ANGELES');place(457,241,'SFO','SAN FRANCISCO');
  c.strokeStyle=amber;c.lineWidth=5;c.beginPath();c.moveTo(276,211);c.lineTo(404,211);c.stroke();
  c.beginPath();c.moveTo(381,191);c.lineTo(405,211);c.lineTo(381,231);c.stroke();
  const seat=String(1-firstRow)+'A';
  function value(x,y,title,content,pitch=55) {
    type(x,y,'bold 25px Arial',amber,title,1);
    type(x,y+pitch+2,'bold '+pitch+'px Courier New',black,content);
  }
  value(58,369,'FLIGHT','728');value(291,369,'GATE','52');value(466,369,'GROUP','3');
  value(668,369,'SEAT',seat);
  type(58,527,'26px Courier New','#454646','PACIFIC    /    ECONOMY    /    WINDOW SEAT');
  c.save();c.translate(1034,151);c.rotate(Math.PI/2);
  for(let y=0;y<164;y+=6)for(let i=0;i<387;){
    const a=2+Math.floor(rnd()*5);
    if(rnd()<.53){c.fillStyle=black;c.fillRect(i,y,a,6)}
    i+=a;
  }
  c.restore();
  c.lineWidth=2;c.strokeStyle='#837e75';c.setLineDash([8,7]);c.beginPath();c.moveTo(1094,-4);c.lineTo(1094,596);c.stroke();
  type(1147,190,'bold 42px Arial',navy,'LAX  –  SFO');
  value(1147,269,'FLIGHT','728',47);value(1147,404,'SEAT',seat,53);
  type(1147,538,'25px Courier New',black,'ECONOMY');
  const fold=c.createLinearGradient(694,0,788,0);
  for(const [p,color] of [[0,'#78644f00'],[.41,'#80684e11'],[.49,'#53403248'],[.52,'#ffffffbb'],[.81,'#fffff800']])
    fold.addColorStop(p,color);
  c.fillStyle=fold;c.fillRect(690,-4,105,601);c.restore();
}

function board(p,mat){
  const rings=80;
  // Radial grid from the recess to the raised rectangular outer lip.
  // Include the four corners exactly and keep normal continuity in between.
  const angles=Array.from({length:rings},(_,j)=>j*2*Math.PI/rings);
  for(const a of [-1,1])for(const b of [-1,1])
    angles.push(T.MathUtils.euclideanModulo(Math.atan2(depth+b*halfD-cz,a*halfW-cx),2*Math.PI));
  angles.sort((a,b)=>a-b);angles.push(angles[0]+2*Math.PI);
  const profile=[
    [0,bottom,.82],[.035,bottom,.89],[.04,bottom,.95],[.041,bottom+.00015,.72],
    [.0428,bottom+.00125,.93],[.044,trayTop,1.02],[.052,trayTop,1],
    [-.012,trayTop,1],[-.006,trayTop,.97],[-.005,trayTop+.00016,.85],
    [-.003,trayTop+.0017,1.12],[-.001,trayTop+.0018,1.16],[0,trayTop+.0012,.97],
    [.0009,trayTop,.81],[.0015,.2284,.71]
  ];
  p.grid(mat,0xffffff,profile.map(([r,h,ao],j)=>angles.map(a=>{
    const dx=Math.cos(a),dz=Math.sin(a);
    const end=Math.min((halfW-Math.sign(dx)*cx)/Math.max(1e-8,Math.abs(dx)),
      (halfD-Math.sign(dz)*(cz-depth))/Math.max(1e-8,Math.abs(dz)));
    const k=j<7?r:end+r;
    const x=cx+dx*k,z=cz+dz*k;
    return [x,h,z,ao,(512+503*x/halfW)/1536,1-(391+381*(z-depth)/halfD)/1536];
  })));
}

function local(s,u,v){
  const a=(u-.5)*s.w,b=(.5-v)*s.h;
  return [s.x+a*Math.cos(s.r)-b*Math.sin(s.r),s.z+a*Math.sin(s.r)+b*Math.cos(s.r)];
}

function coaster(p,mat){
  const lines=Array.from({length:27},(_,j)=>Array.from({length:27},(_,i)=>{
    const u=i/26,v=j/26,[x,z]=local(napkin,u,v);
    const r=Math.hypot(x-cx,z-cz);
    const base=T.MathUtils.lerp(bottom,trayTop,T.MathUtils.smoothstep(r,.036,.049));
    const edge=Math.max(Math.abs(u-.5),Math.abs(v-.5));
    const tip=Math.pow(Math.max(0,1-Math.hypot(u-.015,v-.984)*4),3);
    const crinkle=.00021*Math.sin(26*u+19*v)+.00018*Math.cos(32*u-18*v)+.00025*Math.cos(31*v);
    const height=base+.00127+.0027*tip+crinkle*T.MathUtils.smoothstep(edge,.29,.48);
    return [x,height,z,1-.13*tip,(1040+480*u)/1536,1-(12+480*(1-v))/1536];
  }));
  p.grid(mat,0xffffff,lines);
  // Folded, crimped paper edge. The lower layer curls over the ticket.
  for(const [rail,flip] of [[lines[0],false],[lines.at(-1),true],
    [lines.map(row=>row[0]),true],[lines.map(row=>row.at(-1)),false]]){
    const edge=rail.map(([x,y,z,a,u,v])=>[x,y-.00083,z,.68*a,u,v]);
    p.grid(mat,0xe4ded5,[rail,edge],!flip);
  }
}

function pass(p,mat) {
  const U=[0,.015,.08,.15,.24,.36,.46,.495,.505,.54,.64,.724,.731,.74,.82,.91,.98,1];
  const V=[0,.035,.12,.25,.37,.5,.64,.78,.86,.97,1];
  p.grid(mat,0xffffff,V.map(v=>U.map(u=>{
    const [x,z]=local(ticket,u,v);
    const bend=Math.pow(Math.max(0,1-2.58*u),3)*(.0036+.0041*Math.cos(v*4.1));
    const fold=.00158*Math.exp(-Math.abs(u-.49)*28)+.00079*Math.exp(-Math.abs(u-.731)*31);
    const corner=.0037*Math.pow(Math.max(0,1-Math.hypot(u-.012,v-.91)*5),2);
    const h=trayTop+.00028+Math.max(.00004,bend+corner)+fold;
    return [x,h,z,1-.17*T.MathUtils.smoothstep(u,.838,.966),(20+1496*u)/1536,1-(862+592*(1-v))/1536];
  })));
}

export function serviceTray(root,x,z){
  const mat=printed(1536,1536,servicePrint,{roughness:.683});
  const table=new Parts();
  board(table,mat);coaster(table,mat);
  const [surface]=table.add(root,null,false,'Service tray, molded cup recess and napkin');
  surface.position.set(x,0,z);
  const paper=new Parts();pass(paper,mat);
  const [stub]=paper.add(root,null,false,'Pacific 728 · 4A');
  stub.position.set(x,0,z);
  const pos=stub.geometry.attributes.position;
  const rest=pos.array.slice();
  pos.setUsage(T.DynamicDrawUsage);
  let lastTurn=0;
  function update(s,hit){
    const k=Math.sin(hit*26)*Math.exp(-hit*2.7);
    const turn=.0046*k+.0017*T.MathUtils.clamp((s.gLoad??1)-1,-.53,.68);
    if(Math.abs(turn-lastTurn)<1e-5)return;
    for(let i=0;i<pos.count;i++){
      const a=rest[i*3],b=rest[i*3+2],u=(a-ticket.x)/ticket.w+.5;
      const w=Math.pow(Math.max(0,.89-u),2.2);
      const displacement=w*turn*(.94+3.8*(b-ticket.z));
      pos.setY(i,Math.max(rest[i*3+1]+displacement,trayTop+.00016));
      pos.setZ(i,b+.78*displacement);
    }
    lastTurn=turn;pos.needsUpdate=true;
    stub.geometry.computeVertexNormals();
  }
  return {x:x+cx,y:bottom+.00129,z:z+cz,update};
}
