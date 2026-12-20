import * as T from 'three';
import { bird } from '../aircraft/finish.js';
import { Parts } from './meshes.js';
import { runStitch } from './needlework.js';

// The same print run supplies every seat. Only the bend, placement, wear
// and number of items in each pocket change from one passenger to another.
export function drawAtlas(c,w) {
  c.scale(w/1024,w/1024);
  function type(x,y,font,tint,txt,spacing='0px') {
    c.fillStyle=tint;c.font=font;c.letterSpacing=spacing;c.fillText(txt,x,y);
  }
  function line(x0,y0,x1,y1,color,lw=2){
    c.strokeStyle=color;c.lineWidth=lw;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();
  }
  function circle(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  const navy='#1f3045',bone='#eeeae1',amber='#c05a27';
  c.fillStyle='#1d2532';c.fillRect(0,0,1024,1024);
  c.fillStyle=bone;c.fillRect(0,0,1024,153);
  for(const y of [43,106])circle(48,y,26,navy);
  for(const dx of [-1,1])line(48+dx*19,43,48+dx*6,43,bone,6);
  c.strokeStyle=bone;c.lineWidth=2;c.strokeRect(38,36,14,14);c.strokeRect(56,37,3,12);
  c.fillStyle=bone;c.beginPath();c.moveTo(43,89);c.lineTo(31,103);c.lineTo(36,120);
  c.lineTo(60,120);c.lineTo(65,103);c.lineTo(53,89);c.lineTo(49,113);c.lineTo(46,113);c.fill();
  line(35,114,61,114,navy);
  type(92,54,'bold 29px Arial',navy,'FASTEN SEAT BELT WHILE SEATED');
  type(92,115,'bold 28px Arial',navy,'LIFE VEST UNDER YOUR SEAT');
  line(696,23,696,130,'#aeaaa6');
  type(739,56,'bold 28px Arial',navy,'USB  /  AUDIO');
  type(739,114,'24px Arial','#455467','5 V       2.1 A');
  line(796,92,823,92,navy,2.7);
  for(let k=0;k<3;k++)line(796+10*k,99,802+10*k,99,navy);
  for(let i=0;i<45;i++)for(let j=0;j<6;j++) {
    const x=19+i*22.2+j%2*11,y=188+j*20.1;
    circle(x,y+1.3,6.6,'#46505c');circle(x,y,6.4,'#070a10');
  }
  // Laminated safety card. Extend the print into the bleed at each edge.
  c.fillStyle='#f4f0e7';c.fillRect(0,318,1024,251);
  c.fillStyle=amber;c.fillRect(0,318,1024,23);
  type(27,412,'bold 48px Arial',navy,'SAFETY INFORMATION');
  type(26,456,'23px Arial','#394b60','PLEASE LEAVE THIS CARD ON BOARD');
  line(790,359,790,466,'#c7c4b6',3);
  type(825,423,'bold 63px Arial',navy,'PX-8');
  for(let i=0;i<8;i++)line(820+i*21,447,832+i*21,461,amber,7);
  line(26,479,996,479,navy,2);
  bird(c,86,518,113);
  type(161,528,'bold 29px Georgia',navy,'PACIFIC','6px');
  type(829,531,'21px Arial',navy,'REV.   08');
  // Painted bay, bridge and headlands across the cover of the travel journal.
  const sky=c.createLinearGradient(0,575,0,1024);
  for(const [stop,color] of [[0,'#355667'],[.26,'#7e8795'],[.51,'#cc8771'],[.618,'#ffb268'],[.875,'#d59167'],[1,'#867470']])
    sky.addColorStop(stop,color);
  c.fillStyle=sky;c.fillRect(0,575,1024,449);
  circle(794,825,72,'#ffe1a1');
  for(let j=0;j<83;j++) {
    const a=Math.pow(Math.sin(j*37.3),5);
    line(280+a*612,680+1.98*j,286+a*573+86*Math.cos(j),679+1.96*j,'#ffcb9233',.77+2.1*a);
  }
  for(let layer=0;layer<2;layer++) {
    c.fillStyle=['#a86f65','#5c5560'][layer];
    c.beginPath();c.moveTo(0,911);
    for(let i=0;i<=1040;i+=6)c.lineTo(i,849+layer*31+Math.cos(i*.014+layer)*9+
      73*Math.sin(.0034*i-.84)+Math.sin(i*.084)*3+Math.cos(i*.189)*2);
    c.lineTo(1032,892);c.fill();
  }
  for(let j=0;j<84;j++){
    const x=769+Math.sin(j*49.75)*98;
    line(x,892+j*1.3,x+32*Math.sin(j*19.63),892+j*1.3,'#f9c6827c',2);
  }
  // A simple suspension span in silhouette, following the two towers.
  const iron='#2e394b';
  line(40,882,1010,874,iron,8);
  for(const x of [362,815]){
    const y=x===362?773:759;
    for(let k=0;k<2;k++)line(x+k*17,y,x+k*17,928,iron,8);
    for(let j=0;j<6;j++)line(x,y+11+22*j,x+17,y+11+22*j,iron,5);
    line(x-5,925,x+24,925,iron,9);
  }
  for(const [a,b,y,h] of [[40,369,838,773],[369,823,773,759],[823,1120,759,823]]){
    let x=a,t=y;
    for(let j=1;j<=28;j++){
      const u=j/28,p=a+(b-a)*u,q=y+(h-y)*u+Math.min(323,(b-a)*.65)*u*(1-u);
      line(x,t,p,q,iron,2.3);line(p,q,p,883-.009*p,iron,1);
      x=p;t=q;
    }
  }
  c.fillStyle='#1c3041';c.beginPath();c.moveTo(0,1030);
  for(let i=0;i<=1040;i+=6)c.lineTo(i,874+Math.sin(i*.0035-.83)*98+Math.cos(i*.043)*9+Math.cos(i*.16)*4);
  c.lineTo(1032,1030);c.fill();
  type(43,746,'167px Georgia','#fff7ed','Pacific');
  type(665,632,'bold 21px Arial','#fff7ed','THE WEST COAST ISSUE','1px');
  type(670,675,'22px Arial','#f9dcac','VOL. 18  /  NO. 07','2px');
  type(49,972,'bold 32px Arial','#fff6e7','SAN FRANCISCO','3px');
  const crease=c.createLinearGradient(0,0,63,0);
  for(const [t,a] of [[0,.45],[.17,.1],[.32,0],[.48,.25],[.67,.06],[1,0]])
    crease.addColorStop(t,'rgba(24,14,8,'+a+')');
  c.fillStyle=crease;c.fillRect(0,578,63,446);
}

// Coordinates on the tilted ABS seat-back. Depth is normal to the surface.
// All folds, trimmed paper edges and panel labels use this coordinate frame.
const tilt=.136,C=Math.cos(tilt),S=Math.sin(tilt);
export function onShell(x,y,d,shade=1,...uv){
  return [x,y-S*d,.171+.0235/C+(y-.347)*S/C+d*C,shade,...uv];
}
function xyz(x,y,d){return onShell(x,y,d).slice(0,3)}
function panel(parts,mat,tint,x,y,d,width,height,thick,radius=0,angle=0) {
  parts.box(mat,tint,...xyz(x,y,d),width,height,thick,radius,tilt,0,angle);
}

// Fold and camber are evaluated once per vertex, using the same mapping for
// ink, spine and cut edges. The print cannot come loose under oblique viewing.
function issue(parts,m,ink,kind,x,y,angle,variant) {
  const magazine=kind==='magazine';
  const width=magazine?.176:.213, height=magazine?.076:.0518;
  const front=magazine?.031:.021,back=front-(magazine?.0052:.0017);
  const top=magazine?581:321,base=magazine?1018:555;
  function paper(u,v,d,shade){
    const a=u*2-1,edge=Math.pow(a,8),bend=v*v*v;
    const raised=(variant?-1:1)*bend*.0027*a;
    let lift=.0013*Math.cos(3*u+variant)+.0008*edge+.001*bend;
    const curl=Math.pow(Math.max(0,1-Math.hypot((u-.99)*7.5,(v-1)*4.2)),2);
    lift+=curl*(magazine?.0041:.0016);
    lift+=magazine?.0019*Math.sin(u*5.1+variant*2)*bend+raised:.00085*Math.sin(u*5+variant)*bend;
    const tx=a*.5*width,ty=(v-1)*height;
    const r=magazine?.003:.002;
    const round=(r-Math.sqrt(Math.max(0,r*r-Math.max(0,r-(1-v)*height)**2)));
    const dx=tx-ty*angle-Math.sign(a)*round*edge;
    const dy=ty+tx*angle+raised*.39-.0017*curl;
    return onShell(x+dx,y+dy,d+lift,shade*(1-.13*edge),.003+.994*u,1-(base+(top-base)*v)/1024);
  }
  const us=[.0,.012,.035,.063,.15,.27,.4,.55,.71,.82,.9,.949,.982,1];
  const vs=[0,.22,.55,.81,.925,.971,.99,1];
  const opacity=v=>.54+.46*T.MathUtils.smoothstep(y+(v-1)*height,.568,.597);
  const row=(v,d,shade=1)=>us.map(u=>paper(u,v,d,shade*opacity(v)));
  const side=(u,d,shade)=>vs.map(v=>paper(u,v,d,shade*opacity(v)));
  const face=vs.map(v=>row(v,front));
  // The bottom of each leaflet disappears inside the lined pocket.
  const lower=magazine?.039:.057;
  const tucked=us.map(u=>paper(u,-lower/height,front-.003,.16));
  parts.grid(ink,0xffffff,face);
  parts.grid(m.mould,magazine?0x1d3444:0xe7e0d1,[tucked,face[0]]);
  const pages=magazine?0xd9d4c8:0xe5daca;
  const layers=magazine?[[0,.63],[.15,.91],[.47,.69],[.52,.96],[.87,.77],[.96,.95],[1,.53]]:[[0,.55],[.7,1],[1,.82]];
  parts.grid(m.mould,pages,layers.map(([v,ao])=>row(1,front+(back-front)*v,ao)));
  for(const u of [0,1]){
    const rails=[side(u,front,1),side(u,back,.76)];
    parts.grid(m.mould,u===0&&magazine?0x334a5a:pages,rails,u===1);
  }
}

function paperStack(root,m,atlas,seats,kind){
  if(!seats.length)return;
  const p=new Parts();
  const [x,y,slope,offset,front,lean]=[
    [.031,.677,-.027,-.048,.642,.045],[-.034,.662,.045,.044,.608,-.018],
    [.011,.664,-.051,-.034,.627,-.093]
  ][kind];
  issue(p,m,atlas,'safety',x,y,slope,kind);
  issue(p,m,atlas,'magazine',offset,front,lean,kind);
  p.add(root,seats,false,'In-flight journals and safety cards');
}

function shellPocket(p,m,atlas){
  const navy=0x212934;
  panel(p,m.mould,navy,0,.567,.008,.338,.162,.015,.007);
  panel(p,m.mould,0x141a20,0,.552,.014,.303,.121,.006,.002);
  const width=.166;
  const path=Array.from({length:21},(_,i)=>width*(i/10-1));
  const bend=(x,y)=>.0035+.0068*T.MathUtils.smoothstep(y,.527,.584)*(1-(x/width)**2);
  function arc(y,d,ao=1) {
    return path.map(x=>onShell(x,y-.005*(1-(x/width)**2),d+bend(x,y),
      ao*(1-.27*Math.pow(x/width,14))));
  }
  const rim=[
    [.487,.002,.22],[.487,.036,.53],[.489,.041,.84],[.493,.043,.98],
    [.497,.0433,1],[.565,.0433,1],[.577,.0435,1],[.578,.0428,.54],
    [.579,.043,.64],[.581,.044,1.19],[.584,.0439,1.16],[.586,.0414,1],
    [.586,.039,.76],[.584,.036,.53],[.543,.032,.24],[.534,.011,.13]
  ];
  const rails=rim.map(v=>arc(...v));
  p.grid(m.leather,0x354155,rails);
  runStitch(p,m.leather,0x938878,arc(.574,.0438),arc(.57456,.0438),.0042);
  for(const dir of [-1,1]){
    const side=dir*width;
    const edge=rails.slice(1,12).map(row=>row[dir===1?20:0]);
    const returnLine=edge.map(([x,y,z])=>[x+dir*.0026,y+.0009,z-.003,.87]);
    const rear=edge.map(([x,y])=>onShell(x+dir*.003,y+.0017,.0038,.43));
    p.grid(m.leather,0x232f40,[edge,returnLine,rear],dir===1);
    const border=rails[11][dir===1?20:0];
    p.grid(m.leather,0x3d4b5c,[[border,onShell(side,.586,.005,.61)],
      [onShell(side-dir*.007,.586,.042,.82),onShell(side-dir*.007,.586,.005,.52)]],dir===-1);
    panel(p,m.mould,navy,side-dir*.004,.553,.020,.012,.066,.031,.004);
  }
  // Socket fascia, printed warning and ventilation holes sit flush in the
  // lower, reinforced part of the pocket.
  function sign(x,y,w,h,y0,y1,d){
    p.grid(atlas,0xffffff,[0,1].map(v=>[0,1].map(u=>
      onShell(x+(u-.5)*w,y+(v-.5)*h,d,1,.003+.994*u,1-(y1-(y1-y0)*v)/1024))));
  }
  panel(p,m.mould,0x141b21,0,.530,.048,.320,.042,.0065,.0032);
  panel(p,m.mould,0xdad3c8,-.05,.530,.051,.210,.0324,.0014,.0006);
  sign(-.05,.530,.209,.0314,4,149,.05182);
  sign(.129,.530,.052,.009,170,307,.05145);
  panel(p,m.mould,0x303842,.079,.53,.051,.042,.031,.004,.002);
  panel(p,m.mould,0x121922,.079,.53,.0525,.038,.027,.002,.001);
  panel(p,m.metal,0xbfc2c6,.073,.53,.0538,.0156,.0084,.001,.00047);
  panel(p,m.mould,0x090e17,.073,.53,.0544,.0135,.00655,.0005);
  panel(p,m.mould,0x697c93,.073,.5284,.05473,.012,.002,.00065);
  for(let j=0;j<4;j++)panel(p,m.metal,0xc9a367,.069+j*.00266,.529,.0551,.0007,.0007,.00016);
  for(const [material,color,r,d] of [[m.metal,0x82888e,.0051,.0536],[m.metal,0xbfc0bc,.0044,.054],[m.mould,0x0c1016,.00262,.0548]])
    p.face(material,new T.CylinderGeometry(r,r,.001,20),color,...xyz(.0905,.530,d),Math.PI/2+tilt);
  panel(p,m.led,0x85e3b5,.073,.539,.0537,.003,.00092,.00072);
}

export function addPockets(root,m,atlas,near,far,open){
  // Only the forward seatbacks can be seen at arm's length from the
  // window. Save the metalwork and layered paper edges for those rows.
  const close=near.filter(([,,z])=>z<=open[2]+.01);
  close.push(open);
  const p=new Parts();
  shellPocket(p,m,atlas);
  p.add(root,close,false,'Literature pockets & charging outlets');
  const stacks=[[],[],[]];
  for(const seat of close) {
    const [x,,z]=seat;
    const preset=x<-1.4?0:x<-.95?1:x<0?2:Math.round(x*2)%3;
    stacks[(preset+(z<open[2]-.01?2:0))%3].push(seat);
  }
  stacks.forEach((seats,k)=>paperStack(root,m,atlas,seats,k));
  const distant=far.concat(near.filter(seat=>!close.includes(seat)));
  const core=new Parts(true);
  panel(core,m.leather,0x293748,0,.532,.031,.333,.097,.032);
  panel(core,m.mould,0xe0daca,.035,.616,.019,.216,.108,.004);
  core.grid(atlas,0xffffff,[0,1].map(v=>[0,1].map(u=>
    onShell(-.132+u*.182,.564+.076*v,.026,.63+.37*v,.003+.994*u,1-(1018-437*v)/1024))));
  core.add(root,distant,false,'Distant literature pockets');
}
