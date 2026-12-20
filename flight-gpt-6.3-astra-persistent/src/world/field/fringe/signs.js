// A common atlas keeps the luminous sign faces legible as the camera passes
// a junction at speed. All holding positions and arrows are built in the
// corresponding runway frame. The text is painted locally, without images.
import * as T from 'three';
import {Frame,ShapeBatch,surfaceMaterial,METAL} from '../../airport/geometry.js';
import {sunDir,shaderEnd} from '../../../util.js';
import {aerial} from '../../terrain.js';
import {papiStation} from '../layout.js';

const TAU=Math.PI*2;
const names=[['28R','10L'],['28L','10R'],['1R','19L'],['1L','19R']];
const centerlines=[
  // Taxiway letter, runway station in metres, exit direction.
  [['C2',209,1],['N',756,0],['P',996,0],['L',1346,0],['E',1900,0],
   ['X',1940,-1,true],['T',2183,-1,true],['D',2484,0],['K',2712,0],['Q',2820,-1,true],['R',3200,0]],
  [['F2',209,-1],['N',756,0],['P',996,0],['L',1346,0],['E',1900,0],
   ['X',2010,-1,true],['D',2484,0],['K',2712,0],['Q',3055,0],['R',3200,0]]
];
const atlasWidth=2048,atlasHeight=2048;
function atlas(){
  const canvas=document.createElement('canvas');
  canvas.width=atlasWidth;canvas.height=atlasHeight;
  const c=canvas.getContext('2d'),labels=new Map();
  let u=4,v=4;
  const gold='#ffbc15',black='#0b1011',white='#f6f2d8';
  const glyph=(word,x,y,w,h,color)=>{
    c.save();
    c.font='bold 128px Helvetica,Arial,sans-serif';
    c.textAlign='center';c.textBaseline='alphabetic';c.fillStyle=color;
    const measured=c.measureText(word);
    const ch=measured.actualBoundingBoxAscent||94;
    const cw=measured.width;
    c.translate(x,y);c.scale(w/cw,h/ch);c.fillText(word,0,ch*.5);
    c.restore();
  };
  function arrow(x,y,side,acute){
    c.save();c.translate(x,y);c.scale(side,1);
    if(acute)c.rotate(-Math.PI*.25);
    c.fillStyle=black;c.beginPath();
    for(const [a,b] of [[-40,-7],[14,-7],[-3,-25],[8,-34],[42,0],[8,34],[-3,25],[14,7],[-40,7]])c.lineTo(a,b);
    c.closePath();c.fill();c.restore();
  }
  function label({kind,text,side=1,acute=false,hold},w,h){
    const key=[kind,text,side,acute,hold].join('-');
    if(labels.has(key))return labels.get(key);
    const H=126,W=Math.round(.79*H*w/h);
    if(u+W+6>=atlasWidth){u=4;v+=H+10}
    if(v+H>atlasHeight)throw new Error('Airfield sign atlas overflow');
    c.save();c.translate(u,v);
    c.fillStyle=kind==='exit'?gold:black;
    c.fillRect(-3,-3,W+6,H+6);
    if(kind==='distance'){
      glyph(text,W/2,H/2,text.length===2?W*.837:W*.699,H*.826,white);
    }else if(kind==='exit'){
      const edge=side>0?W-64:64;
      arrow(edge,H/2,side,acute);
      glyph(text,side>0?(W-104)/2:W-(W-104)/2,H*.493,text.length>1?109:63,79,black);
    }else{
      const A=text.length>1?177:131;
      c.strokeStyle=gold;c.lineWidth=5;c.strokeRect(6,6,A-12,H-12);
      glyph(text,A*.5,H*.491,text.length>1?113:69,73,gold);
      c.fillStyle='#d91a18';c.fillRect(A,0,W-A,H);
      glyph(hold,(A+W)*.5,H*.49,W-A-41,79,white);
    }
    c.restore();
    const uv=[(u+.5)/atlasWidth,(v+.5)/atlasHeight,(u+W-.5)/atlasWidth,(v+H-.5)/atlasHeight];
    u+=W+10;labels.set(key,uv);return uv;
  }
  const map=new T.CanvasTexture(canvas);
  map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return {label,map};
}
const signsV=`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 world;
varying vec2 atlasUV;
varying float light;
uniform vec3 lightDir;
void main(){
  world=position;atlasUV=uv;
  vec3 eye=normalize(cameraPosition-world);
  float hot=pow(max(0.,dot(normal,normalize(eye+lightDir))),115.);
  light=.847+.58*max(0.,dot(normal,lightDir))+.16*hot;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  #include <logdepthbuf_vertex>
}`;
const signsF=`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D letters;
uniform vec3 lightDir;
varying vec3 world;
varying vec2 atlasUV;
varying float light;
${aerial}
void main(){
  #include <logdepthbuf_fragment>
  vec3 paint=texture2D(letters,atlasUV).rgb;
  float white=max(0.,paint.b-.023);
  vec3 color=paint*vec3(1.26,1.118,.914)*light+white*.083;
  gl_FragColor=vec4(aerial(color,world),1.);
  ${shaderEnd}
}`;
function panelFaces(root){
  const letters=atlas(),p=[],n=[],uv=[],index=[];
  function add(frame,w,h,y,display){
    const [u0,v0,u1,v1]=letters.label(display,w,h);
    const i=p.length/3;
    for(const [x,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      p.push(...frame.p(x*w/2,y+dy*h/2,.138));
      n.push(frame.s,0,frame.c);
      uv.push(x<0?u0:u1,dy<0?v1:v0);
    }
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  function build(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(index);
    const mat=new T.ShaderMaterial({vertexShader:signsV,fragmentShader:signsF,
      uniforms:{letters:{value:letters.map},lightDir:{value:sunDir}}});
    const mesh=new T.Mesh(g,mat);mesh.name='Runway and taxiway sign faces';
    root.add(mesh);return mesh;
  }
  return {add,build};
}
export function groundShadows(root){
  const p=[],idx=[];
  function quad(a,b,c,d){
    const i=p.length/3;
    for(const v of [a,b,c,d]){
      const k=(v[1]+.07)/sunDir.y;
      p.push(v[0]-k*sunDir.x,-.061,v[2]-k*sunDir.z);
    }
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  function build(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);
    const mat=new T.MeshBasicMaterial({color:0x17191a,transparent:true,opacity:.49,
      depthWrite:false,side:T.DoubleSide});
    mat.forceSinglePass=true;
    const m=new T.Mesh(g,mat);m.name='Ground shadows · signs and equipment';root.add(m);return m;
  }
  return {quad,build};
}

export function signage(parent,runways,cover,shade){
  const root=new T.Group();root.name='SFO · signs and runway markers';parent.add(root);
  const b=new ShapeBatch(),faces=panelFaces(root);
  const all=[],holds=[];
  function install(f,front,back=null){
    const distance=front.kind==='distance',exit=front.kind==='exit';
    const h=distance?1.218:.786;
    const digits=Math.max(front.text.length,back?.text.length||0);
    const w=distance?(digits>1?1.82:1.219):exit?(digits>1?1.89:1.52):(digits>1?4.39:4.04);
    const bottom=distance?.184:.205,mid=bottom+h*.5;
    const hardware=0x55504a,trim=0x252724;
    b.box(f,0,-.058,0,w+.66,.047,.791,0x9c9587);
    b.box(f,0,mid,0,w+.067,h+.064,.246,hardware,METAL);
    for(const d of [-1,1]){
      b.box(f,0,mid+d*(h+.037)/2,0,w+.088,.038,.281,trim,METAL);
      const x=(w*.5-.195)*d;
      b.box(f,x,.09,0,.077,.289,.116,0xe4a32b,METAL);
      b.box(f,x,-.019,0,.16,.056,.207,0x918e89,METAL);
      shade.quad(f.p(x-.051,0,0),f.p(x+.051,0,0),f.p(x+.051,bottom,0),f.p(x-.051,bottom,0));
    }
    if(!distance)b.box(f,0,mid,-.127,w-.082,h-.052,.025,0x333334,METAL);
    if(w>2.4)b.box(f,0,.09,0,.065,.283,.114,0xd9a13a,METAL);
    faces.add(f,w,h,mid,front);
    if(back)faces.add(f.sub(0,0,0,Math.PI),w,h,mid,back);
    shade.quad(f.p(-w/2,bottom,0),f.p(w/2,bottom,0),f.p(w/2,bottom+h,0),f.p(-w/2,bottom+h,0));
    cover.trim(f.x,f.z,w+.47,.91,f.yaw);
    all.push({kind:front.kind,text:front.text,x:f.x,z:f.z,heading:f.yaw,w,h,d:.28});
  }
  const available=(f,margin)=>{
    if(!cover.valid(f.x,f.z,margin))return false;
    if(all.some(p=>Math.hypot(p.x-f.x,p.z-f.z)<9.2))return false;
    // Keep the visual path indicators and their service space unobstructed.
    if(Math.abs(f.z+papiStation[0])<8&&f.x> -84&&f.x< -44)return false;
    if(Math.abs(f.z+papiStation[1])<8&&f.x> -313&&f.x< -272)return false;
    return true;
  };
  const place=(frame,side,at,offsets,shifts,yaw=0,margin=2.6)=>{
    for(const shift of shifts)for(const width of offsets){
      const f=frame.sub(side*width,0,-at+shift,yaw);
      if(available(f,margin))return f;
    }
  };
  for(const {id,frame,len} of runways){
    if(id>1)continue;
    for(const [text,d,side,acute] of centerlines[id]){
      for(const sign of side?[side]:[-1,1]){
        const exit=place(frame,sign,d,[49.08,52.31,46.2],[61,73,84,49,95],-sign*.041);
        if(exit)install(exit,{kind:'exit',text,side:sign,acute});
        if(acute)continue;
        const station=place(frame,sign,d,[78.4,84.3,70.7],[31.2,34.4,38.2,43.1],sign*TAU/4,3.4);
        const [a,b]=names[id];
        if(station){
          install(station,{kind:'hold',text,hold:sign===1?a+'–'+b:b+'–'+a});
          holds.push({id,sign,at:d,offset:Math.abs(station.x-frame.x)});
        }
      }
    }
  }
  for(const {id,frame,len} of runways){
    const count=Math.floor(len/304.8);
    const start=.5*(len-(count-1)*304.8);
    for(let k=0;k<count;k++){
      const d=start+k*304.8;
      // One thousand feet between markers, split the partial interval
      // equally between ends, omit any marker inside a crossing or exit.
      for(const side of [-1,1]){
        const f=place(frame,side,d,[49.76,52.1,46.96],[0,5,-5,10,-10,14.8,-14.8]);
        if(!f)continue;
        install(f,{kind:'distance',text:String(count-k)},{kind:'distance',text:String(k+1)});
      }
    }
  }
  b.build(root,surfaceMaterial(),'Frangible sign supports, plinths and housings');
  faces.build();
  const counts={};
  for(const p of all)counts[p.kind]=(counts[p.kind]||0)+1;
  return {all,holds,counts,update(s,camera,frustum,zoom){
    const near=camera.position.z<1460*zoom;
    root.visible=near;
  }};
}
