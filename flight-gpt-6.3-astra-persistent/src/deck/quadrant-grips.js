import * as T from 'three';
import {turned} from './machining.js';
import {Bench,group} from './parts.js';
import {canvasMap,rng} from '../util.js';
import {casting,skin} from './quadrant-form.js';

const tau=2*Math.PI,ivory=0xb5ae9d,dark=0x23262b,tyre=0x14171b;
const steel=0x95928c,alloy=0xa7a396;

// Top two thirds hold full wraps of the thrust grips. Below them are
// the two paddle patterns and separate speed-brake and flap inscriptions.
export function gripEnamel(){
  const random=rng(8104);
  const map=canvasMap(1024,1024,c=>{
    c.fillStyle='#c5bdaf';c.fillRect(0,0,1024,1024);
    function shade(x,y,w,h,tint){
      c.save();c.translate(x,y);c.scale(w,h);
      const t=c.createRadialGradient(0,0,0,0,0,1);
      t.addColorStop(0,tint);t.addColorStop(1,'#44382000');
      c.fillStyle=t;c.fillRect(-1,-1,2,2);c.restore();
    }
    function type(x,y,str,font){
      c.textAlign='center';c.textBaseline='middle';
      c.font=font;c.fillStyle='#252321';c.fillText(str,x,y);
    }
    for(const side of [-1,1]){
      c.save();c.translate(side<0?0:512,0);
      c.beginPath();c.rect(0,0,512,690);c.clip();
      const lathe=c.createLinearGradient(0,0,512,0);
      for(const [p,tint] of [[0,'#533f32'],[.027,'#796449'],[.053,'#ad9b83'],[.083,'#d4cdbf'],
        [.16,'#beb29e'],[.44,'#c7bfaf'],[.86,'#b7ab97'],[.929,'#cfc6b5'],[.963,'#ab9579'],[1,'#7f694e']])
        lathe.addColorStop(p,tint);
      c.fillStyle=lathe;c.fillRect(0,0,512,674);
      shade(266,58,241,100,'#1f1a12d5');shade(260,607,202,134,'#35291ea6');
      for(let i=0;i<50;i++)shade(random()*512,random()*684,5+68*random(),6+59*random(),i%3?'#4e3a2116':'#ede9de27');
      // The mould split runs around the two outside roll-overs, below
      // the ink. Fine grooves and nicks are biased toward the exposed ends.
      for(const y of [114,444]){
        c.fillStyle='#5e493944';c.fillRect(0,y,512,1.5);
        c.fillStyle='#eadacc5d';c.fillRect(0,y+1.4,512,1.6);
      }
      for(const x of [43,469]){
        c.fillStyle='#77624b70';c.fillRect(x-.97,0,1.64,672);
        c.fillStyle='#f3ecda7e';c.fillRect(x+1.08,0,1.13,672);
      }
      c.save();c.translate(256+side*5,0);c.scale(.872,1);
      type(0,291,side===1?'2':'1','500 72px Arial');
      type(0,350,'A/T','bold 33px Arial');
      type(0,388,'DISENGAGE','bold 34px Arial');
      c.fillStyle='#252321';c.beginPath();
      c.moveTo(side*109,349);c.lineTo(side*75,336);c.lineTo(side*75,362);c.fill();
      c.fillRect(side*77,343,-side*29,12);
      c.restore();c.restore();
    }
    for(const x of [0,256]){
      c.fillStyle='#b6af9f';c.fillRect(x,684,256,340);
      shade(x+114,702,109,115,'#352c217e');
      shade(x+127,1022,98,107,'#2d271e8b');
      for(const dx of [32,221]) {
        c.fillStyle='#7d6953b5';c.fillRect(x+dx,690,1.4,331);
      }
    }
    c.fillStyle='#bcb5a6';c.fillRect(512,690,512,334);
    type(643,806,'SPEED','bold 39px Arial');
    type(643,876,'BRAKE','bold 39px Arial');
    type(899,844,'FLAP','bold 59px Arial');
    for(let n=0;n<1359;n++){
      const x=random()*1024,y=random()*1024;
      const len=2+random()**5*57,a=-.8+random()*3;
      c.strokeStyle=n%3?'#442b182e':'#f5ecd759';
      c.lineWidth=.33+random()**3*1.06;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len);c.stroke();
    }
    for(let n=0;n<296;n++)shade(random()*1024,random()*1024,1+random()**4*18,1+random()**3*17,'#68472a29');
  });
  const scuff=canvasMap(512,512,c=>{
    const pixels=c.createImageData(512,512);
    for(let j=0;j<512;j++)for(let i=0;i<512;i++){
      const n=(j*512+i)*4;
      const stain=Math.sin(i*.064+Math.sin(j*.143))*.34+Math.cos(.077*j-.016*i);
      const r=184+(random()+random()-1)*59+21*stain;
      pixels.data[n]=pixels.data[n+1]=pixels.data[n+2]=r;pixels.data[n+3]=255;
    }
    c.putImageData(pixels,0,0);
    for(let n=0;n<554;n++) {
      c.fillStyle=n%3?'#f4f3eb4a':'#3f32245c';c.fillRect(random()*512,random()*512,random()*.71,.4+random()**4*37);
    }
  });
  scuff.colorSpace=T.NoColorSpace;
  return new T.MeshStandardMaterial({map,roughnessMap:scuff,roughness:.504,bumpMap:scuff,bumpScale:.000022,metalness:.047});
}

function bar(side,small){
  const basis=small?
    [[-24.5,15.1],[-24.1,16.5],[-22.6,17.2],[-20.6,17.1],[-16.3,15.5],[-8,13.4],
      [0,12.8],[8,13.4],[16.3,15.5],[20.6,17.1],[22.6,17.2],[24.1,16.5],[24.5,15.1]]:
    [[-35.5,22.1],[-35.22,23.35],[-34.31,24.16],[-32.9,24.6],[-31.7,24.56],[-30.6,24.24],
      [-29.7,23.78],[-27.5,23.22],[-24.4,22.17],[-16.2,20.52],[-8.7,19.7],[0,19.48],
      [8.7,19.7],[16.2,20.52],[24.4,22.17],[27.5,23.22],[29.7,23.78],[30.6,24.24],
      [31.7,24.56],[32.9,24.6],[34.31,24.16],[35.22,23.35],[35.5,22.1]];
  const n=small?36:52;
  return skin(basis.map(([x,r])=>Array.from({length:n+1},(_,k)=>{
    const a=(k/n-.5)*tau+(small?.76:.516),s=Math.sin(a),q=Math.cos(a);
    const pressure=1-(small?.018:.034)*Math.cos(4*a);
    const y=q*r*pressure,z=s*r*pressure;
    const u=small?(side<0?128:384)+x*4.66:(side<0?256:768)+x*6.8;
    const v=small?696+312*k/n:11+650*k/n;
    return [x*.001,y*.001,(z-.62*q)*.001,u/1024,1-v/1024];
  })),true);
}

// A black, rounded push cap lives below the retaining lip. Distinct
// backplates on the two inside ends clear one another at equal power.
function cap(h,sign,outside){
  const b=h.frame(.03534*sign,0,0,0,sign*Math.PI/2);
  b.place(turned('px grip return',[[0,.0225],[.00048,.0221],[.00084,.0205],[.00079,.0168],[.00012,.0162]],42),'resin',ivory,0,0,0);
  b.place(turned('px grip bushing',[[.00002,.0165],[.00086,.0161],[.00113,.0154],[.0012,.0137],[.00073,.0126]],40),'alloy',0xa59c8a,0,0,0);
  b.pin('rubber',tyre,0,0,.00075,.01299,.0011,0,36);
  if(outside){
    b.place(turned('px grip switch',[[.001,.0115],[.0039,.01135],[.005,.01092],[.0057,.00981],[.0061,.008],[.00627,.004],[.0063,.0001]],38),'coat',0x2d2b2a,0,0,0);
    b.place(turned('px switch land',[[.0059,.0087],[.00619,.0085],[.00628,.0082],[.0062,.00794]],36),'rubber',0x1a1c1d,0,0,0);
  }else{
    b.pin('alloy',0x79756e,0,0,.0013,.0097,.0013,0,22,.929);
    b.pin('rubber',tyre,0,0,.00195,.0053,.00051,0,18);
    b.pin('alloy',0xb6ad99,0,0,.00223,.0044,.00052,0,12,.94);
    b.block('rubber',tyre,0,0,.00256,.0054,.0011,.0003,0,0,0,.75);
  }
}

// Folded leather dust shield clamped onto each live carriage. The stack
// gets narrower as it leaves the slot, with the last fold below the collar.
function gaiter(b,small=false) {
  const width=small?14:19,d=small?26:42;
  const boot=casting([
    [153,0,0,width-1,d-1,3],[157.9,0,0,width,d,3],
    [159.1,0,0,width,d,3],[160.2,0,0,width-2,d-4,3],
    [161.5,0,0,width+1,d-1,3],[163,0,0,width,d-1,3],
    [164.8,0,0,width-2,d-5,2.5],[166.8,0,0,width,d-3,3],
    [168.2,0,0,width-1,d-3,3],[170.1,0,0,width-3,d-7,2.4]
  ]);
  b.place(boot,'rubber',0x29292a,0,0,0);
  b.place(casting([[168,0,0,width-2,d-5,3],[169,0,0,width-1,d-4,2],
    [171,0,0,width-1,d-4,2],[171.9,0,0,width-2.8,d-6,2]]),'alloy',0x7c786c,0,0,0);
}

function linkBody(h,side){
  gaiter(h);
  // A contoured web carries thrust into the drum. The two fork cheeks
  // continue to the pivot pin on either side of the reverse linkage.
  const stalk=casting([
    [154,0,0,14,31,2],[175,0,.4,16,34,2.7],[178,0,.6,18,34.5,3],
    [193,0,1,19,35,3],[197,0,1.1,20.5,35.2,3.4],[214,0,2,20.5,36,3.7],
    [220,0,2.9,20.5,36.7,4],[234,0,4,21.6,37.6,4]
  ]);
  h.place(stalk,'alloy',0x948f83,0,0,0);
  h.block('rubber',0x252525,0,.1943,.0193,.014,.042,.003,.12,-.08);
  h.block('coat',0x484744,0,.1943,.021,.0117,.036,.0011,.05,-.08);
  for(let j=0;j<4;j++)h.block('rubber',tyre,0,.187+.003*j,.0215+.00024*j,.009,.00112,.001,0,-.08);
  for(const sign of [-1,1]) {
    const cheek=h.frame(sign*.0103,.206,.003,0,sign*Math.PI/2);
    cheek.block('coat',0x42413e,0,0,0,.029,.054,.0035,.094);
    cheek.block('alloy',0x9e978b,.0093,.0003,.0019,.0038,.048,.0016,.087);
    cheek.pin('rubber',0x16191b,0,0,.002,.0097,.0019,0,28);
    cheek.pin('alloy',alloy,0,0,.0036,.0082,.0032,0,23,.962);
    cheek.pin('rubber',0x1a1c1f,0,0,.0051,.0048,.00087,0,18);
    cheek.pin('alloy',0x84796c,0,0,.0058,.0042,.00108,0,6,.9,.31);
    cheek.rivet(.0041,-.018,.0015,.0031);
  }
  // The upper casting nests under the molded grip, leaving a polished
  // parting line and a continuous, slightly flared shoulder.
  h.place(casting([[214,0,2,21,37,4],[215,0,2,24,39,4],[219,0,2,24,39,4],
    [220,0,3,21,36,3]]),'rubber',0x242729,0,0,0);
  h.place(casting([[218.5,0,2.4,23.2,37.9,4],[219.7,0,2.5,24.5,39.6,4],
    [221.7,0,2.7,24.5,39.6,4],[222.4,0,3,23.5,38,4]]),'alloy',alloy,0,0,0);
  h.place(casting([
    [221.2,0,3,22.6,36.9,3.1],[222.3,0,3,23.6,38.3,3.5],
    [225.5,0,3.5,24.5,38.5,4.1],[239,0,4.4,26.8,38.5,5.1],
    [248,side*.5,4.8,29.4,38.4,5.5],[254,side,5.4,35.2,37.1,6.8],
    [259,side*1.4,6.1,42.3,35.3,8],[264,side*1.6,6.5,45,33.2,8]
  ],4),'resin',0xb7ad9b,0,0,0);
  h.rivet(0,.228,.023,.0037);
  h.rivet(0,.2088,.0225,.00345);
  for(let sign of [-1,1]){
    const sidewall=h.frame(sign*.01325,.24,.005,0,sign*Math.PI/2);
    sidewall.rivet(-.003,0,0,.00363);
  }
}

function reverse(h,side){
  // The PX-8 simulation has no reverse-thrust command. The secondary
  // handles stay latched in the stowed position on each live thrust arm.
  h.block('rubber',0x181b1c,0,.218,-.022,.012,.032,.016,.16,.39);
  h.place(casting([
    [201,0,-6,13,16,3],[205,0,-13,17,31,4],[210,0,-22,16,37,4.5],
    [218,-side*2,-34,14,34,4],[230,-side*5,-48,14,31,3.5],
    [242,-side*6,-59,16,26,4.5],[248,-side*6,-65,19,24,4.5],
    [256,-side*6,-68,22,21,5]
  ]),'resin',0xaca491,0,0,0);
  for(const sign of [-1,1]) {
    h.strut('alloy',steel,[sign*.0066,.212,-.029],[sign*.0066-side*.0058,.239,-.055],.0034,.008);
    h.pin('alloy',alloy,sign*.0085,.22,-.035,.005,.003,2,16);
  }
  const barMount=h.frame(-.006*side,.257,-.068);
  barMount.place(bar(side,true),'enamel',0xffffff,0,0,0);
  for(const sign of [-1,1]) {
    const end=barMount.frame(sign*.02445,0,0,0,sign*Math.PI/2);
    end.place(turned('px reverse end',[[0,.01542],[.0006,.015],[.0012,.0141],[.00128,.009],[.00112,.005],[.00088,.001]],32),'resin',0xa9a18f,0,0,0);
    end.pin('alloy',steel,0,0,.00127,.00455,.0009,0,18,.94);
    end.block('rubber',tyre,0,0,.00179,.0051,.0011,.00027,0,0,0,.82);
  }
}

function sideLever(mount,mats,dir){
  const flap=dir===1;
  const g=group(mount,dir*.108,.193,-.437),b=new Bench(g,mats);
  g.name=flap?'Flap lever':'Speed brake lever';
  gaiter(b,true);
  b.place(casting([
    [154,0,0,9,17,1.1],[173,0,0,10,18,1.5],[181,0,0,11,19,1.9],
    [191,dir*1.7,0,11,19.7,2],[199,dir*5,.2,10.8,19.3,1.6],
    [210,dir*7,.3,10,17.4,1.4],[flap?229:215,dir*7,1,10,18,1.7]
  ]),'alloy',0xb0aa9f,0,0,0);
  for(const sign of [-1,1]){
    b.pin('rubber',tyre,sign*.0058,.179,0,.0075,.002,2,20);
    b.pin('alloy',steel,sign*.007,.179,0,.005,.0026,2,16,.92);
  }
  b.block('rubber',0x181b1d,dir*.0068,.207,.0091,.006,.024,.001,.14);
  b.rivet(dir*.0068,.212,.0096,.0022);
  b.pin('alloy',0x706f6c,dir*.007,flap?.217:.198,0,.0088,.023,2,22);
  const cap=b.frame(0,flap?0:-.018,0);
  const u=dir*7,w=flap?44:32,d=flap?36:51,z=flap?1:2;
  cap.place(casting([
    [213,u,0,16,22,4],[215,u,0,19,24,5],[218,u,z,w-6,d-5,6],
    [220,u,z,w-2,d-2,6],[222,u,z,w,d,6],[239,u,z,w,d,6],
    [241,u,z,w-2,d-2,5.6],[242,u,z,w-4,d-4,5],
    [242.4,u,z,w-7,d-7,4],[242.4,u,z,.5,.5,.12]
  ],4),'resin',ivory,0,0,0);
  // Rounded thumb keeper on the flap lock and a narrow pointer on both.
  if(flap) {
    b.block('rubber',0x242524,.007,.214,.013,.029,.008,.009,.18);
    b.block('alloy',steel,.007,.211,.014,.028,.004,.012,.2);
  }
  b.block('resin',0xc0b9ab,dir*.010,.178,.001,.014,.005,.004,.18);
  const label=skin([1,0].map(v=>[0,1].map(q=>[
    .001*(u+(q-.5)*(w-10)),.24249,.001*(z+(v-.5)*(flap?24:34)),
    ((flap?776:522)+q*237)/1024,1-(706+v*284)/1024
  ])));
  cap.place(label,'enamel',0xffffff,0,0,0);
  b.flush();g.traverse(o=>o.userData.skipBake=true);return g;
}

export function handles(mount,mats){
  const thrust=[];
  for(const side of [-1,1]){
    const lever=group(mount,side*.038,.19,-.437);
    lever.name=side<0?'Port thrust lever':'Starboard thrust lever';
    const h=new Bench(lever,mats);
    linkBody(h,side);
    const grip=h.frame(side*.0025,.270,.0065);
    grip.place(bar(side,false),'enamel',0xffffff,0,0,0);
    for(const sign of [-1,1])cap(grip,sign,sign===side);
    reverse(h,side);
    h.flush();lever.traverse(o=>o.userData.skipBake=true);thrust.push(lever);
  }
  const flap=sideLever(mount,mats,1),speed=sideLever(mount,mats,-1);
  return s=>{
    thrust[0].rotation.x=.36-(s.failed?0:s.throttle)*.97;
    thrust[1].rotation.x=.36-s.throttle*.97;
    flap.rotation.x=-.32+.92*s.flaps;
    speed.rotation.x=-.392+s.spoilers*1.032;
  };
}
