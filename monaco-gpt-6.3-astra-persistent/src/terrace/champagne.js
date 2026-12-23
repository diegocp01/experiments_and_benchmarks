import * as T from 'three';
import {marbleTop,bank} from './bistro.js';
import {seeded,contact,tone,tau,clamp} from './kit.js';

const fluteOutline=[
  [0,.001],[.027,.001],[.0302,.0015],[.0308,.0024],[.0302,.0035],
  [.026,.0041],[.016,.0051],[.009,.0067],[.005,.0093],[.0037,.014],
  [.0032,.027],[.0026,.074],[.0032,.095],[.0047,.106],[.0081,.112],
  [.0119,.117],[.0161,.124],[.021,.135],[.0249,.149],[.0275,.167],
  [.0282,.188],[.0276,.206],[.0258,.227],[.0235,.240],[.0232,.2407],
  [.02275,.2404],[.02265,.2398]
];
const inside=[[.0033,.1113],[.0087,.116],[.0125,.1214],[.0164,.128],[.0204,.138],[.0241,.151],[.0264,.168],[.0271,.188],[.0266,.206],[.0248,.227]];
function radius(y){
  let i=1;while(i<inside.length-1&&inside[i][1]<y)i++;
  const a=inside[i-1],b=inside[i],f=clamp((y-a[1])/(b[1]-a[1]));
  return a[0]*(1-f)+b[0]*f;
}

export function flute(b,x,y,z,level=.190,{hero=false,bubbles=null}={}){
  const fine=hero?56:16,scale=hero?1.104:1;
  // Build each bead in vessel coordinates. The glass shader needs the
  // height and radius of the bead as well as its world-space normal.
  const bead=(height,radius,thickness,tint)=>{
    const profile=[];
    for(let i=0;i<=6;i++){
      const a=i*tau/6;
      profile.push([radius+Math.cos(a)*thickness,height+Math.sin(a)*thickness]);
    }
    b.lathe('glass',tint,0,0,0,profile,fine);
  };
  b.at(x,y,z,0,()=>{
    b.lathe('glass',0xf2f5f7,0,0,0,fluteOutline,fine);
    bead(.2402,.023,.00057,0xfffbef);
    bead(.0028,.029,.00084,0xe2e9e9);
    if(level>.114){
      const profile=[[0,.112],...inside.filter(p=>p[1]<level-.0004),[radius(level),level],[radius(level)-.0014,level-.0008],[0,level-.0009]];
      b.lathe('drink',0xd99d3e,0,0,0,profile,fine);
      bead(level,radius(level)-.00029,.00035,0xffee98);
      if(!hero)b.torus('shine',0xffdb93,0,level+.0002,0,radius(level)-.0011,.00032,undefined,fine);
      if(hero) {
        const r=seeded(Math.floor(level*10000)+926);
        for(let i=0;i<103;i++){
          const a=r()*tau,ht=.132+(level-.134)*r(),rr=radius(ht)+.0017;
          const size=(.23+r()**2*.58)*.001;
          b.ball('glass',0xf4ede3,rr*Math.cos(a),ht,rr*Math.sin(a),size,size*1.23,size,0,4);
        }
        if(bubbles){
          const center=new T.Vector3(0,0,0).applyMatrix4(b.transform);
          bubbles.push({x:center.x,y:center.y,z:center.z,level,scale});
        }
      }
    }
  },scale);
}

export function fizz(entries,root) {
  if(!entries.length)return ()=>{};
  const p=[],a=[],r=seeded(412);
  for(const f of entries){
    const streams=Array.from({length:5},()=>[r()*tau,.001+.0077*r(),.54+.34*r()]);
    for(let i=0;i<142;i++){
      const jet=i<96?streams[i%5]:null;
      const angle=jet?jet[0]+.19*r():r()*tau,h=.117+r()**1.76*(jet?.0071:.035);
      const rd=jet?jet[1]*(.941+.113*r()):r()*(radius(h)-.001);
      p.push(f.x+Math.sin(angle)*rd*f.scale,f.y+h*f.scale,f.z+Math.cos(angle)*rd*f.scale);
      a.push(r(),jet?jet[2]+.021*r():.35+.45*r(),(f.level-h)*f.scale,.332+r()**2*.78);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('seed',new T.Float32BufferAttribute(a,4));
  geo.computeBoundingSphere();geo.boundingSphere.radius+=.2;
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{t:{value:0}},
    vertexShader:`attribute vec4 seed; uniform float t; varying float vA;
    void main(){
      float u=fract(seed.x+t*seed.y);
      u*=.728+.272*u;
      vec3 v=position+vec3(.0014*sin(6.*u+seed.x*41.)*u,u*seed.z,.00109*cos(8.*u+seed.y*9.)*u);
      vec4 mv=modelViewMatrix*vec4(v,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(.93*seed.w*projectionMatrix[1][1]/max(.011,-mv.z),1.,5.);
      vA=(.092+.264*sqrt(u))*smoothstep(.0,.068,u)*(1.-smoothstep(.94,1.,u));
    }`,
    fragmentShader:`varying float vA;
    void main(){
      float d=2.*distance(gl_PointCoord,vec2(.5));
      float glint=1.-smoothstep(.012,.61,distance(gl_PointCoord,vec2(.318,.267)));
      float edge=smoothstep(.137,.659,d);
      vec3 light=vec3(1.71,1.21,.55)*(.368+.42*edge+1.31*glint);
      gl_FragColor=vec4(light,vA*(1.-smoothstep(.65,1.,d)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const mesh=new T.Points(geo,mat);mesh.renderOrder=9;mesh.name='Fine columns of CO₂';root.add(mesh);
  return t=>{mat.uniforms.t.value=t};
}

export function bottle(b,x,y,z,angle=0,turned=0,open=false){
  b.at(x,y,z,[0,turned,angle,'YXZ'],()=>{
    b.lathe('ceramic',0x142720,0,0,0,[[0,.01],[.038,.001],[.041,.002],[.044,.012],[.0445,.152],[.043,.179],[.038,.194],[.024,.213],[.0186,.232],[.015,.28],[.0149,.315],[.016,.325],[.0128,.328],[.0107,.327],[.0102,.318]],20);
    b.lathe('gold',0xc09445,0,0,0,[[.034,.2],[.0244,.215],[.0191,.233],[.0157,.28],[.016,.309],[.0174,.321]],20);
    const label=new T.CylinderGeometry(.0449,.0449,.102,18,1,true,Math.PI-1.25,2.5);
    b.add(label,'label',0xffffff,0,.097,0);
    b.cyl('gold',0xb28a48,0,.022,0,.045,.006);
    b.cyl('paint',0x572621,0,.257,0,.018,.011);
    if(open){
      b.torus('gold',0xd3ad65,0,.326,0,.014,.0024,undefined,18);
      b.cyl('paint',0x261e0c,0,.319,0,.011,.002,.011,undefined,14);
    }else b.cyl('gold',0xd3ad65,0,.326,0,.0167,.006);
    if(!open)b.lathe('gold',0xccaa5d,0,0,0,[[.0164,.311],[.018,.32],[.018,.341],[.012,.344],[0,.344]],16);
  });
}

export function bucket(b,x,y,z,angle=0) {
  b.at(x,y,z,angle,()=>{
    b.lathe('inox',0xb8bdbd,0,0,0,[[0,.001],[.077,.001],[.080,.006],[.082,.035],[.104,.172],[.112,.194],[.115,.197],[.1155,.202],[.113,.207],[.1104,.204],[.107,.191],[.104,.176],[.08,.079],[.004,.043]],28);
    b.torus('gold',0xb79459,0,.18,0,.108,.00185);
    b.torus('inox',0xe0dada,0,.009,0,.08,.0034);
    for(let q of [-1,1]){
      b.torus('gold',0xcc9e55,q*.112,.138,0,.032,.003,[0,Math.PI/2,0],18);
      b.cyl('gold',0xb68d48,q*.109,.168,0,.012,.019,.012,[0,0,Math.PI/2]);
    }
    bottle(b,.016,.029,.01,.305,.14,true);
    const r=seeded(8);
    for(let i=0;i<31;i++){
      const a=tau*r(),d=.042+r()*.048;
      b.box('glass',0xaacbdf,d*Math.cos(a),.175+.032*r(),d*Math.sin(a),.032,.034,.026,[r(),r(),r()]);
    }
    b.cyl('ghost',0x9da7b1,0,.153,0,.095,.009);
  });
  contact(b,x,y,z,.34,.324);
}

function pad(b,x,y,z,r,col){
  b.at(x,y,z,0,()=>{
    b.lathe('ceramic',col,0,0,0,[[0,.001],[r*.62,.001],[r*.69,.002],[r*.98,r*.082],[r,r*.10],[r*.99,r*.123],[r*.91,r*.112],[r*.64,r*.057],[0,r*.052]],30);
    b.torus('gold',0xcba765,0,.117*r,0,.981*r,.00068,undefined,30);
  });contact(b,x,y,z,r*3,r*3);
}
export function olives(b,x,y,z,hero=false) {
  const rng=seeded(37281);
  b.at(x,y,z,0,()=>{
    b.lathe('stone',0xd8d3c3,0,0,0,[[0,.001],[.036,.001],[.043,.006],[.055,.019],[.063,.034],[.064,.043],[.0627,.046],[.059,.046],[.058,.041],[.056,.032],[.042,.014],[0,.009]],28);
    for(let i=0;i<29;i++){
      const ang=i*2.4,r=.044*Math.sqrt(i%18/18);
      const xp=r*Math.sin(ang),zp=r*Math.cos(ang),yp=.032+.017*(i>=18)+rng()*.006;
      const c=tone(i%6===0?0x503120:i%2===1?0x8d782a:0x89852b,.614+rng()*.57);
      b.at(xp,yp,zp,[rng()*1.5,rng()*4,rng()*1.2],()=>{
        if(hero)b.lathe('ceramic',c,0,0,0,[
          [.00011,-.0147],[.0036,-.0139],[.0068,-.0121],[.0092,-.0076],[.0104,-.0014],
          [.0101,.0054],[.0085,.0101],[.0056,.0131],[.0037,.01404],[.0021,.0134],[.0012,.0114]
        ],12,[Math.PI/2,0,0]);
        else b.ball('ceramic',c,0,0,0,.0103,.0106,.0149,0,8);
        b.ball('paint',0x362210,0,0,.0146,.0032,.0031,.0012,0,6);
      });
    }
    b.rod('gold',0xc5a166,[-.018,.031,.018],[-.056,.115,.038],.0012);
    b.torus('gold',0xfed985,-.058,.121,.038,.005,.001,[0,0,0],12);
  });
  contact(b,x,y,z,.17,.17);
}

export function aperitif(b,x,y,z,angle=0) {
  b.at(x,y,z,angle,()=>{
    pad(b,0,0,0,.144,0xfffbf3); const r=seeded(3243);
    for(let i=0;i<8;i++){
      const a=i*.895,d=i===7?0:.093;
      b.at(Math.sin(a)*d,.010,Math.cos(a)*d,a,()=>{
        b.cyl('stucco',0xd1a469,0,.007,0,.029,.014,.032,0,12);
        b.cyl('paint',0x995133,0,.015,0,.03,.007,.03,0,11);
        b.ball('leaf',0x52642b,0,.019,0,.036,.004,.031,[.106,.2,.211],7);
        b.ball('stucco',tone(0xd49645,.85+.17*r()),0,.025,0,.031,.013,.032,0,10);
        b.ball('ceramic',0xca3322,.001,.043,.002,.013,.013,.0129);
        b.rod('wood',0xe7d8ae,[.001,.042,.002],[.006,.069,.004],.0009);
      });
    }
  });
}
export function glass(b,x,y,z,liquid=0x8f512a) {
  b.lathe('glass',0xd6eef4,x,y,z,[[0,.001],[.031,.001],[.032,.005],[.037,.102],[.035,.103],[.033,.016],[0,.012]],16);
  b.cyl('drink',liquid,x,y+.038,z,.031,.048,.033,0,16);
  b.torus('glass',0xf5f4df,x,y+.102,z,.036,.001,undefined,20);
  for(let i=0;i<3;i++)b.box('glass',0xa0c4d0,x+.014*Math.sin(i*2.3),y+.069,z+.012*Math.cos(i*2.3),.016,.016,.016,[i*.4,i*.8,i*.17]);
  contact(b,x,y,z,.114,.118);
}

export function bistro(b,x,z,{hero=false,bubbles=null,k=0}={}) {
  const h=hero?marbleTop.h:1.034,r=hero?marbleTop.r:.431;
  b.at(x,0,z,0,()=>{
    b.lathe('metal',0x594c36,0,0,0,[[0,.004],[.211,.004],[.212,.016],[.204,.022],[.044,.033],[.036,.059],[.031,.086],[.031,h-.117],[.057,h-.082],[.154,h-.062],[.16,h-.051]],24);
    b.torus('gold',0xc19d5c,0,.019,0,.209,.004);
    if(hero)b.lathe('heroTop',0xfffaf5,0,h,0,[
      [0,-.053],[r-.009,-.053],[r-.004,-.051],[r-.001,-.047],[r,-.043],
      [r,-.008],[r-.001,-.005],[r-.0035,-.0025],[r-.007,-.001],[0,-.001]
    ],96);
    else b.cyl('stone',0xf9e8cd,0,h-.027,0,r,.052,r,0,32);
    b.torus('gold',0xc8a870,0,h-.046,0,r,.0034,undefined,hero?56:28);
    contact(b,0,.001,0,.776,.74);
    if(hero){
      for(const f of bank){
        const xx=f.x-x,zz=f.z-z;
        flute(b,xx,h,zz,f.wine,{hero:true,bubbles});
        contact(b,xx,h,zz,.089,.083);
      }
      olives(b,.392-x,h,-.069-z,true);
      glass(b,-.131,h,.168);
      b.round('fabric',0xeae4d3,-.038,h+.005,.148,.144,.009,.153,.004,-.22,'cloth');
      b.rod('gold',0xb89561,[-.055,h+.01,.24],[-.025,h+.013,.057],.0024);
      b.ball('gold',0x988045,-.031,h+.015,.085,.012,.003,.024,[.13,-.16,.03]);
    } else {
      aperitif(b,-.159,h,.100);
      if(k===0)bucket(b,.18,h,.049,.45);
      else bottle(b,.166,h,.048,0,.65,false);
      flute(b,-.236,h,-.202,.191);flute(b,-.039,h,-.251,.158);
      glass(b,.048,h,.232); olives(b,.142,h,-.19);
    }
  });
}
