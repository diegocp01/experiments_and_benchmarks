import * as T from 'three';
import {shaderEnd,rng} from '../../../util.js';

// Both the terrain and the close blades read this projection in metres. Red
// marks cut grass, green restores pavement under aircraft in the source ortho.
export const coverUV='(pos+vec2(1792.,4224.))/vec2(3072.,4608.)';
const resolution=2,width=1536,height=2304;
const tile=12;
const step=tile/resolution;
const pavement=[
  [-340,-2057,54],[-115,-1977,48],[-335,-22,44],[-424,-2679,39],[-398,-1762,33],
  [-509,-1246,34],[-444,-3374,42],[231,-2624,37],[225,-2585,35],[236,-2456,47],
  [301,-2916,49],[296,-2864,44],[311,-2264,37],[-1679,-2441,64],[-1605,-2415,48],
  [-539,-3222,51],[267,-1976,42],[241,-1977,31],
  // Remove obsolete markings between the new taxiway and blast pad edges.
  [0,-3870,49],[121,-3698,53],[119,-3649,47],[70,-3629,44]
];
export function groundCover(runways,paths){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  c.setTransform(.5,0,0,.5,896,2112);
  c.fillStyle='#000';c.fillRect(-1792,-4224,3072,4608);
  function polygon(points){
    c.beginPath();
    for(const [x,z] of points)c.lineTo(x,z);
    c.closePath();c.fill();
  }
  c.fillStyle='#f00';
  polygon([[-474,85],[209,90],[216,-845],[292,-947],[294,-1063],[237,-1162],
    [233,-1250],[309,-1301],[953,-1316],[1063,-1404],[1057,-1568],[851,-1581],
    [832,-1828],[752,-1889],[129,-1888],[121,-2786],[126,-3464],
    [109,-3568],[-69,-3604],[-99,-3599],[-115,-3542],[-117,-3466],[-283,-3453],
    [-331,-3486],[-345,-3331],[-333,-3122],[-357,-3016],[-356,-1945],[-409,-1869],[-1561,-1851],
    [-1636,-1626],[-1714,-1411],[-1642,-1372],[-439,-1371],[-447,-1199],[-472,-1010]]);
  // The pavement meshes use half-widths. Also remove the shoulders of
  // runways and the widened corners of each high-speed exit from the turf.
  const obstacles=[];
  function exclude(points,radius,square=false){
    c.strokeStyle='#000';c.lineJoin='round';c.lineCap=square?'butt':'round';
    c.lineWidth=radius*2+1.76;c.beginPath();
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i];c.lineTo(x,z);
      if(!i)continue;
      const [a,b]=points[i-1],dx=x-a,dz=z-b;
      obstacles.push({a,b,dx,dz,radius,inv:1/Math.max(.01,dx*dx+dz*dz)});
    }
    c.stroke();
  }
  for(const {frame,len,overrun} of runways){
    const ends=[92,-len-overrun].map(s=>{const [x,,z]=frame.p(0,0,s);return [x,z]});
    exclude(ends,37.85,true);
  }
  for(const {points,w} of paths)exclude(points,w);
  exclude([[-467,-243],[-467,-1047]],5.3);
  exclude([[195,-166],[195,-806],[214,-904],[217,-1194]],4.2);
  exclude([[-131,76],[-131,12]],3.9);
  exclude([[63,-1128],[64,-114],[84,-70],[138,-58]],2.01);
  exclude([[-121,-92],[-121,-684]],1.69);
  c.globalCompositeOperation='lighter';
  // Count overlapping taxi pavements in the unused canvas channel. A
  // junction must not carry its internal shoulder paint or raised lights.
  c.strokeStyle='#000080';c.lineCap='butt';
  for(const {points,w} of paths){
    c.lineWidth=2*w+2.48;c.beginPath();
    for(const [x,z] of points)c.lineTo(x,z);
    c.stroke();
  }
  for(const [x,z,r] of pavement){
    const gradient=c.createRadialGradient(x,z,r*.6,x,z,r);
    gradient.addColorStop(0,'#0f0');gradient.addColorStop(1,'#000');
    c.fillStyle=gradient;c.fillRect(x-r,z-r,r*2,r*2);
  }
  const px=c.getImageData(0,0,width,height).data;
  const bytes=new Uint8Array(width*height*2),cells=new Uint8Array(width*height/step**2);
  const overlap=new Uint8Array(width*height);
  for(let y=0,p=0;y<height;y++){
    for(let x=0;x<width;x++,p++){
      const cover=bytes[2*p]=px[4*p];
      bytes[2*p+1]=px[4*p+1];
      overlap[p]=px[4*p+2];
      if(cover>179)cells[(y/step|0)*(width/step)+(x/step|0)]=1;
    }
  }
  canvas.width=canvas.height=1;
  const map=new T.DataTexture(bytes,width,height,T.RGFormat);
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  const junctions=new T.DataTexture(overlap,width,height,T.RedFormat);
  junctions.name='Taxiway intersections';
  junctions.minFilter=T.LinearFilter;junctions.magFilter=T.LinearFilter;
  junctions.needsUpdate=true;
  const isIntersection=(x,z)=>overlap[Math.floor((z+4224)*.5)*width+Math.floor((x+1792)*.5)]>176;
  function valid(x,z,margin=2){
    for(const {a,b,dx,dz,radius,inv} of obstacles){
      const u=x-a,v=z-b;
      const k=Math.min(1,Math.max(0,(u*dx+v*dz)*inv));
      if((u-k*dx)**2+(v-k*dz)**2<(radius+margin)**2)return false;
    }
    return true;
  }
  // Remove the blades directly underneath concrete bases. Reuse the same
  // texture that drives the ground shader and the vertex displacement.
  function trim(x,z,w,d,heading=0){
    const co=Math.cos(heading),si=Math.sin(heading);
    const radius=.5*Math.hypot(w,d)+1.58;
    for(let j=Math.floor((z+4224-radius)*.5);j<(z+4224+radius)*.5;j++){
      for(let i=Math.floor((x+1792-radius)*.5);i<(x+1792+radius)*.5;i++){
        if(i<0||i>=width||j<0||j>=height)continue;
        const dx=i*2-1791-x,dz=j*2-4223-z;
        const sx=Math.abs(dx*co-dz*si)-w*.5,sz=Math.abs(dx*si+dz*co)-d*.5;
        const f=Math.min(1,Math.max(0,Math.max(sx,sz)*.76));
        bytes[2*(i+j*width)]*=f;
      }
    }
  }
  return {map,cells,valid,trim,junctions,isIntersection};
}

const V=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 stem;
attribute vec4 patchData;
uniform sampler2D sod;
uniform float time;
uniform float reach;
varying vec3 tint;
varying vec2 fronds;
void main(){
  vec2 pos=patchData.xy+patchData.zw*stem.xy;
  float cut=texture2D(sod,${coverUV}).r;
  vec3 p=vec3(pos.x,-.08,pos.y);
  float d=distance(cameraPosition,p);
  float energy=smoothstep(.63,.88,cut)*(1.-smoothstep(.63,1.,d/reach));
  float phase=dot(pos,vec2(.24,.15));
  float ripple=sin(phase+time*1.73)+.43*cos(dot(pos,vec2(.51,-.37))+time*2.4);
  float health=.57+.16*sin(dot(pos,vec2(.067,.033)))+.146*cos(phase*.46)+.12*stem.w;
  float tip=smoothstep(0.,.23,position.y);
  float motion=.162*position.y*ripple;
  p.xz+=energy*(position.xz*patchData.zw+vec2(motion,-.39*motion));
  p.y+=energy*position.y;
  vec3 blade=mix(vec3(.087,.111,.047),vec3(.243,.179,.085),health);
  blade*=.72+stem.z*.42+.061*ripple;
  tint=mix(vec3(.052,.038,.024),blade,.07+.87*tip);
  fronds=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  if(energy<.03)gl_Position=vec4(0.,0.,2.,1.);
  #include <logdepthbuf_vertex>
}`;
const F=`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 tint;
varying vec2 fronds;
uniform sampler2D tufts;
void main(){
  #include <logdepthbuf_fragment>
  vec4 cut=texture2D(tufts,fronds);
  if(cut.a<.28)discard;
  gl_FragColor=vec4(tint*(.62+.72*cut.r),1.);
  ${shaderEnd}
}`;

function reedAtlas(){
  const canvas=document.createElement('canvas'),r=rng(198711);
  canvas.width=768;canvas.height=384;
  const c=canvas.getContext('2d');
  c.lineCap='round';
  for(let i=0;i<32;i++){
    const dry=r()<.32;
    c.save();c.translate(i%8*96,Math.floor(i/8)*96);
    c.beginPath();c.rect(2,2,92,94);c.clip();
    const spread=68+r()*22;
    const bias=(r()-.5)*9;
    for(let j=0;j<203;j++){
      const x=48+(r()-.5)*spread,depth=r()*.37;
      const height=14+r()**1.62*53;
      const lean=(x-48)*.068+19*(r()-.5)+bias;
      const root=97-r()**1.7*18;
      const top=Math.max(20,root-height*(1-depth));
      const width=.47+r()*1.91;
      const value=Math.floor((dry?91:53)+r()*140);
      c.fillStyle='rgb('+value+','+value+','+value+')';
      c.beginPath();c.moveTo(x-width,root);
      c.quadraticCurveTo(x+lean*.18-width*.43,top+height*.31,x+lean,top);
      c.quadraticCurveTo(x+lean*.27+width*.36,top+height*.32,x+width,root);
      c.fill();
      if(dry && r()<.15){
        c.fillStyle='#ead3a1';c.beginPath();
        c.ellipse(x+lean,top,.79,2.97,Math.sign(lean)*.44,0,Math.PI*2);c.fill();
      }
    }
    c.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.flipY=false;map.anisotropy=4;
  return map;
}

function blades(){
  const geometry=new T.InstancedBufferGeometry();
  const pos=[],stem=[],r=rng(941231),uv=[];
  for(let i=0;i<169;i++){
    const x=(r()-.5)*tile,z=(r()-.5)*tile;
    const h=.091+r()**1.84*.146,angle=r()*Math.PI,pale=r(),shade=r();
    for(let blade=0;blade<2;blade++){
      const theta=angle+blade*1.48;
      const u=Math.sin(theta),v=Math.cos(theta),spread=.261+r()*.417;
      const ix=Math.floor(r()*8),iy=Math.floor(r()*4);
      const lean=r()*.093;
      for(const [dx,dy] of [[-1,0],[1,0],[-1,1],[1,0],[1,1],[-1,1]]){
        pos.push(v*spread*dx+dy*u*lean,h*dy,-u*spread*dx+dy*v*lean);
        stem.push(x,z,pale,shade);
        uv.push((ix+.5+.49*dx)/8,(iy+.989-dy*.81)/4);
      }
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('stem',new T.Float32BufferAttribute(stem,4));
  const a=new T.InstancedBufferAttribute(new Float32Array(4*135),4);
  geometry.setAttribute('patchData',a.setUsage(T.DynamicDrawUsage));
  geometry.instanceCount=0;return geometry;
}

export function turf(root,cover){
  const uniforms={sod:{value:cover.map},tufts:{value:reedAtlas()},time:{value:0},reach:{value:110}};
  const mat=new T.ShaderMaterial({uniforms,vertexShader:V,fragmentShader:F,side:T.DoubleSide});
  const geo=blades(),tufts=new T.Mesh(geo,mat),attr=geo.attributes.patchData;
  root.add(tufts);
  tufts.name='Runway shoulders · clipped grass';tufts.frustumCulled=false;
  const sphere=new T.Sphere(new T.Vector3(),8.56);
  const nearest=[],pool=[];
  const columns=width/step,rows=height/step;
  function update(s,camera,frustum,zoom){
    const at=camera.position,radius=uniforms.reach.value=Math.min(188,113*zoom);
    tufts.visible=false;
    if(at.y>radius || at.z>radius+126 || at.x< -1760-radius || at.x>1100+radius)return;
    const dx=(at.x+1792)/tile,dz=(at.z+4224)/tile,dr=(radius+9)/tile;
    nearest.length=0;
    for(let j=Math.max(0,Math.floor(dz-dr));j<Math.min(rows,dz+dr);j++)
      for(let i=Math.max(0,Math.floor(dx-dr));i<Math.min(columns,dx+dr);i++){
        const k=j*columns+i;
        if(!cover.cells[k])continue;
        const x=(i+.5)*tile-1792,z=(j+.5)*tile-4224;
        const d2=(x-at.x)**2+(z-at.z)**2+at.y**2;
        if(d2>(radius+9)**2)continue;
        sphere.center.set(x,0,z);
        if(!frustum.intersectsSphere(sphere))continue;
        const item=pool[nearest.length]??(pool[nearest.length]={});
        item.x=x;item.z=z;item.d2=d2;item.k=k;
        nearest.push(item);
      }
    if(nearest.length>attr.count)nearest.sort((a,b)=>a.d2-b.d2);
    const count=geo.instanceCount=Math.min(nearest.length,attr.count);
    for(let n=0;n<count;n++){
      const {x,z,k}=nearest[n];
      const seed=Math.imul(k,114691987);
      attr.setXYZW(n,x,z,seed&1?1:-1,seed&16384?1:-1);
    }
    tufts.visible=count>0;
    if(count)attr.needsUpdate=true;
    uniforms.time.value=s.t;
  }
  return {update};
}
