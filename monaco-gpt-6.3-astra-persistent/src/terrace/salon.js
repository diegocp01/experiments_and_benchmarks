import * as T from 'three';
import {batch,contact,rectangle,tone,tau,V,seeded,canvasTexture} from './kit.js';
import {aperitif,bottle,bucket,flute,glass,olives} from './champagne.js';
import {olive,palm,spray} from './botany.js';

const {sin,cos,PI,abs,sign}=Math;
const brass=0xc69752, bronze=0x614832, cream=0xf3ebde, ecru=0xd9cdb5, navy=0x23394d;
const wood=0xe2caaa;
const cached=new Map();
function cushionGeo(w,h,d,r) {
  const key=[w,h,d,r].join('_');if(cached.has(key))return cached.get(key);
  // Rounded, gently inflated faces with narrow seams and four slight pinches.
  const g=new T.BoxGeometry(w,h,d,8,5,8),a=g.attributes.position;
  const size=[w/2,h/2,d/2];
  for(let i=0;i<a.count;i++){
    const p=[a.getX(i),a.getY(i),a.getZ(i)];
    const inn=p.map((x,j)=>sign(x)*Math.min(abs(x),size[j]-r));
    const diff=V(...p).sub(V(...inn)).normalize();
    const f=1-.027*(sin(7*p[0]+4*p[1]))**8;
    let bump=0;
    for(let j=0;j<3;j++){
      const normal=abs(p[j])/size[j];
      if(normal<.999)continue;
      const u=p[(j+1)%3]/size[(j+1)%3],v=p[(j+2)%3]/size[(j+2)%3];
      bump+=(1-u*u)*(1-v*v)*.022;
    }
    const pt=V(...inn).addScaledVector(diff,r*f+bump);
    a.setXYZ(i,pt.x,pt.y,pt.z);
  }
  g.computeVertexNormals();
  cached.set(key,g);return g;
}
function cushion(b,c,x,y,z,w,h,d,r,turn){
  b.add(cushionGeo(w,h,d,r),'fabric',c,x,y,z,1,1,1,turn,'cloth');
}
function trim(b,x,y,z,w,d,c) {
  const p=[];
  for(const [xx,zz,phase] of [[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]])for(let i=0;i<=2;i++){
    const a=.5*PI*(phase+i/2);
    p.push([x+xx*(w*.5-.064)+.064*cos(a),y,z+zz*(d*.5-.064)+.064*sin(a)]);
  }
  b.tube('fabric',c,p,.0031,26,4,true);
}

function sofa(b,x,z,angle,{seats=3,colour=cream,accent=navy,inside=false}={}) {
  const size=.803,w=seats*size,d=.892;
  b.at(x,0,z,angle,()=>{
    contact(b,0,.005,0,w*1.71,d*1.94);
    for(let i=-1;i<=1;i+=2){
      for(const f of [-1,1]){
        const xx=i*(w/2-.061),zz=f*.34;
        b.cyl('metal',bronze,xx,.112,zz,.022,.208,.028,0,8);
        b.cyl('gold',brass,xx,.013,zz,.024,.017,.024,0,8);
        contact(b,xx,.006,zz,.291,.22);
      }
    }
    b.round('wood',wood,0,.199,0,w+.125,.084,d+.023,.016,0,'timber');
    b.box('metal',bronze,0,.236,0,w+.104,.021,d+.017);
    b.round('wood',wood,0,.466,.397,w+.087,.513,.078,.017,[.163,0,0],'timber');
    for(let i=0;i<seats;i++){
      const xx=(i-(seats-1)/2)*size;
      cushion(b,colour,xx,.338,-.026,size-.009,.188,d-.061,.057,0);
      trim(b,xx,.329,-.026,size-.008,d-.057,tone(colour,.68));
      cushion(b,tone(colour,.94),xx,.601,.259,size-.016,.517,.233,.079,[.154,.007*sin(24*i),.012*cos(i)]);
    }
    for(const side of [-1,1]){
      const xx=side*(w*.5+.045);
      if(!inside){
        for(const zz of [-.301,.188])b.box('wood',wood,xx,.39,zz,.057,.347,.048);
        b.round('wood',wood,xx,.567,.027,.094,.07,.774,.023,0,'timber');
        for(let j=0;j<20;j++){
          const f=j*.03-.307;
          b.rod('stucco',0xb69b79,[xx-.007,.245,f],[xx+.007,.534,f+.022],.004,.004,4);
        }
      } else {
        cushion(b,colour,xx,.441,0,.198,.42,d,.048);
      }
      cushion(b,side<0?accent:tone(ecru,.85),side*(w*.5-.235),.627,.005,.393,.392,.145,.061,[.211,-side*.67,side*.21]);
      if(seats===3)cushion(b,side<0?0xd3a46e:accent,side*(w*.5-.481),.549,.044,.382,.253,.158,.059,[.22,-side*.48,-side*.113]);
    }
  })
}

function publication(b,x,y,z,turn=0) {
  b.at(x,y,z,turn,()=>{
    b.round('paint',0xe3d5be,0,.004,0,.212,.007,.289,.003);
    b.box('paint',0x92191a,0,.0006,0,.216,.001,.293);
    rectangle(b,'guide',0xffffff,0,.0082,0,.216,.293,[-PI/2,0,PI]);
    for(let i=0;i<4;i++)b.box('paint',0x93765a,-.106,.002+i*.0013,0,.0004,.00029,.285);
    contact(b,0,0,0,.342,.467);
  });
}

function cocktail(b,x,z,angle=0,set=0){
  const h=.543,r=.354;
  b.at(x,0,z,angle,()=>{
    contact(b,0,.005,0,.934,.852);
    for(let j=-1;j<=1;j+=2){
      b.torus('gold',0xbb8d55,0,j<0?.038:h-.084,0,r-.029,.012,undefined,18,5);
      b.rod('metal',bronze,[j*.315,.04,0],[j*.312,h-.024,0],.013);
      b.rod('metal',bronze,[0,.04,j*.315],[0,h-.024,j*.312],.013);
    }
    b.cyl('stone',0xe9dcc8,0,h-.024,0,r,.046,r,0,28);
    b.cyl('gold',brass,0,h-.047,0,r+.001,.006,r+.001,0,28);
    if(set===0){
      publication(b,-.077,h,.051,.21);
      glass(b,.144,h,.072);glass(b,-.067,h,-.19);
      olives(b,.127,h,-.11);
    } else{
      aperitif(b,-.118,h,.066,.2);
      bottle(b,.093,h,-.148,0,1.44,true);
      flute(b,.102,h,.145);flute(b,.21,h,.002,.139);
    }
  })
}

function pendant(b,x,y,z,r) {
  b.rod('metal',0x564833,[x,y,z],[x,3.121,z],.0023);
  b.cyl('gold',0xe7c489,x,3.055,z,.037,.056,.037,0,12);
  b.cyl('gold',0xa78348,x,y+.109,z,.034,.081,.034,0,16);
  b.ball('glow',0xffebc2,x,y,z,r,r*.96,r,0,12);
  b.torus('gold',brass,x,y-.006,z,r+.001,.007,undefined,20);
}

function cabinet(b) {
  // Off-centre credenza and an inset sound system below the cinema display.
  const y=.61;
  b.at(0,0,8.941,0,()=>{
    b.round('wood',wood,0,.4,0,4.56,.413,.57,.017,0,'timber');
    b.box('metal',0x3b3025,0,.178,0,4.19,.042,.431);
    b.box('stone',0xd9d2c2,0,y,0,4.601,.038,.601);
    for(let i=-3;i<=3;i++){
      const x=i*.638;
      b.box('wood',tone(wood,.81+.08*cos(i*18)),x,.404,-.306,.622,.351,.044);
      b.box('gold',brass,x,.536,-.337,.174,.013,.022);
    }
    for(const xx of [-2.046,-.562,.562,2.046])b.cyl('gold',brass,xx,.095,0,.026,.175,.026,0,8);
    contact(b,0,.005,0,6.79,1.5);
    b.round('paint',0x16191b,0,.705,-.061,1.639,.139,.209,.046);
    for(let i=-5;i<=5;i++)b.cyl('fabric',0x302f2e,i*.136,.705,-.166,.057,.007,.057,[PI/2,0,0],12);
    for(let i=0;i<4;i++){
      const dark=i%2===0;
      b.box('paint',dark?0x422721:0xefe4d0,1.62,.646+.036*i,.051,.357,.036,.263,.05*i);
    }
    spray(b,-1.744,.632,.053,1.268);
  })
}
function stool(b,x,z){
  b.at(x,0,z,0,()=>{
    b.cyl('gold',brass,0,.025,0,.213,.041,.204,0,18);
    b.cyl('metal',bronze,0,.382,0,.034,.719,.025,0,12);
    b.torus('gold',brass,0,.296,0,.158,.008,undefined,16);
    b.box('metal',bronze,0,.296,0,.312,.012,.015);
    b.torus('gold',brass,0,.702,0,.215,.013,undefined,20);
    b.cyl('fabric',0x60847f,0,.76,0,.226,.107,.229,0,24);
    contact(b,0,.005,0,.657,.65);
  })
}
function bar(b){
  b.at(4.927,0,8.923,-.288,()=>{
    b.box('wood',0x906846,0,1.493,.576,3.924,2.99,.36,0,'timber');
    b.box('mirror',0x825331,0,1.922,.369,3.626,1.912,.083);
    for(let j=0;j<3;j++){
      const y=1.125+j*.568;
      b.box('gold',brass,0,y,.234,3.674,.043,.385);
      b.box('glow',0xf7b85f,0,y-.024,.117,3.373,.011,.008);
      for(let i=-7;i<=7;i++){
        if(Math.abs(i)<2&&j===0)continue;
        const x=i*.224;
        b.cyl('ceramic',[0x31442e,0x755326,0x5a2f18,0x183239][Math.abs(i+j)%4],x,y+.134,.174,.047,.224,.047,0,8);
        b.cyl('ceramic',0x3f301c,x,y+.284,.174,.016,.076,.016,0,8);
        b.cyl('gold',0x98742f,x,y+.324,.174,.017,.037,.017,0,8);
        b.cyl('paint',j%2?0xcebda7:0xe8d4a2,x,y+.156,.174,.048,.09,.048,0,8,true);
      }
    }
    for(const d of [-1,1]){
      b.box('gold',brass,d*1.813,1.479,.082,.044,2.953,.041);
      b.box('glow',0xf3a462,d*1.821,1.875,.084,.012,1.558,.056);
    }
  });
  b.at(4.373,0,7.03,-.288,()=>{
    b.box('metal',0x362a23,0,.521,0,3.793,1.041,.678);
    b.box('wood',0xbd9976,0,.531,-.0006,3.824,.87,.764,0,'timber');
    for(let i=-29;i<=29;i++)b.box('wood',tone(wood,.8+.063*sin(9*i)),.064*i,.54,-.393,.047,.863,.046,0,'timber');
    b.box('gold',brass,0,.104,0,3.858,.042,.799);
    b.box('glow',0xfcc07a,0,1.011,-.381,3.806,.017,.096);
    b.round('stone',0xeee5d1,0,1.082,0,3.961,.091,.953,.028);
    for(const x of [-1.169,-.117,.939]){stool(b,x,-.90);pendant(b,x,2.266,.062,.132)}
    bucket(b,-1.291,1.129,.054);
    flute(b,-1.017,1.129,-.111);flute(b,-.879,1.129,-.144,.159);
    aperitif(b,-.354,1.129,-.096);aperitif(b,.071,1.129,-.061,1.041);
    bottle(b,.518,1.129,.042);glass(b,.349,1.129,-.084);
    spray(b,1.236,1.129,.11,1.51);olives(b,.902,1.129,-.112);
  })
}

function books(b) {
  b.box('wood',0x926f4c,-5.02,1.501,9.61,3.69,3.01,.187,0,'timber');
  const rand=seeded(3851);
  for(let j=0;j<5;j++){
    const y=.24+j*.548;
    b.box('wood',wood,-5.02,y,9.38,3.681,.064,.428);
    b.box('glow',0xf2ad62,-5.02,y-.032,9.263,3.504,.016,.064);
    for(let i=0;i<11;i++){
      const h=.21+.17*rand();
      b.box('paint',[0xc7a765,0x171e2b,0xccb9a9,0xa84334,0x46432f][Math.floor(rand()*5)],-4.28+i*.077,y+.035+h/2,9.37,.072,h,.258);
    }
    const x=-5.71+.36*cos(j*3.14);
    b.lathe('ceramic',j%2?0x254a4a:0xf6e2be,x,y+.031,9.336,[[0,0],[.072,0],[.107,.083],[.117,.203],[.051,.263],[.041,.35],[.035,.351]],14);
  }
  for(const x of [-6.788,-4.93,-3.218])b.box('wood',wood,x,1.511,9.39,.066,3.021,.408);
}

export function furnishings(mats,parent) {
  const terrace=batch('Terrasse · teak seating',mats);
  for(const side of [-1,1]){
    sofa(terrace,side*3.944,3.204,0,{seats:3,colour:0xf9f3e2,accent:side<0?0xa3432d:0x2f6d70});
    cocktail(terrace,side*2.228,3.06,.23*side,side===1?0:1);
    sofa(terrace,side*8.188,2.894,.209*side,{seats:3,accent:0x415968});
    cocktail(terrace,side*8.11,1.622,-.39*side);
    palm(terrace,side*10.2,1.054,.93);
    olive(terrace,side*1.579,.006,3.669,1.733);
    spray(terrace,side*5.724,.014,1.161,1.65);
  }
  const lounge=batch('Salon · reception',mats);
  lounge.box('fabric',0x9b7960,.122,.018,7.20,4.632,.026,2.66,0,'cloth');
  for(let i=0;i<3;i++){
    for(const side of [-1,1]){
      lounge.box('fabric',ecru,.122,.033,7.2+side*(1.24-i*.051),4.413-i*.066,.003,.016);
      lounge.box('fabric',ecru,.122+side*(2.209-i*.051),.033,7.2,.017,.003,2.487-i*.081);
    }
  }
  sofa(lounge,.739,6.293,PI,{seats:2,inside:true,colour:0xeae2d2,accent:0x6e3b2d});
  sofa(lounge,1.953,7.668,1.134,{seats:1,inside:true,colour:0xc6ae87,accent:0x28615f});
  cocktail(lounge,.564,7.515,-.42,1);
  sofa(lounge,-4.68,7.087,-.28,{seats:3,colour:0xd2ae77,accent:navy,inside:true});
  cabinet(lounge);bar(lounge);books(lounge);
  for(let i=0;i<4;i++)pendant(lounge,1.655+.305*sin(i*2.4),2.511+.211*cos(i*1.711),6.671+.33*cos(i*2.41),.105+.025*(i%2));
  palm(lounge,-2.656,8.452,1.06);
  olive(lounge,2.138,.014,5.23,1.081);
  const furniture=terrace.finish(parent),room=lounge.finish(parent);
  cached.clear();return {furniture,room};
}
