import {physicalMap} from '../render/textures.js';
import * as T from 'three';
import {mesh,mat,shaderEnd,worldVertex,sunDir} from '../util.js';
import {scattering} from '../render/atmosphere.js';
import {boundary} from './airfieldLayout.js';
import {shoreline} from './coast.js';
import {urbanLight} from './urbanLight.js';
import {coverUV} from './field/fringe/turf.js';

export function inField(x,z){
  if(x<-1956||x>1101||z>107||z<-4241)return false;
  if(x>-493&&x<227&&z>-3600&&z<100)return true;
  let hit=false;
  for(let i=0,j=boundary.length-1;i<boundary.length;j=i++){
    const [a,b]=boundary[i],[c,d]=boundary[j];
    if((b>z)!=(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;
  }
  return hit;
}

export const aerial=`
vec3 hazeColor(vec3 dir){
  float l=length(dir-lightDir);
  float warm=exp(-l*4.954);
  float rose=exp(-l*1.57);
  vec3 sky=vec3(.19,.217,.291)+vec3(.284,.086,.011)*rose;
  return sky+vec3(1.136,.35,-.113)*warm;
}
vec3 aerial(vec3 c,vec3 w){
  vec3 p=w-cameraPosition;
  vec3 h=hazeColor(normalize(p));
  float d=length(p);
  // A shallow inversion catches the light across the salt ponds. Integrate
  // two scale heights, allowing high ground to emerge above the mist.
  float marine=exp(-max(.0,.615*w.y+.385*cameraPosition.y)*.0049);
  float hill=exp(-max(.0,.74*w.y+.26*cameraPosition.y)*.0021);
  float haze=1.-exp(-d*(.0000105+.000012*hill+.000017*marine));
  float seaMist=(1.-smoothstep(2.,333.,w.y))*smoothstep(3620.,17600.,d);
  float warm=exp(-length(normalize(p)-lightDir)*5.91);
  #ifdef WEATHER_VOLUME
    if(warm>.034 && d>340.){
      float beam=airColumn(cameraPosition,p);
      h+=vec3(1.,.394,.103)*(1.583*warm+.212)*(beam-.67)*
         (1.-smoothstep(12288.,20480.,d))*smoothstep(.034,.159,warm);
    }
  #endif
  h+=vec3(.166,.086,.049)*seaMist*(.796+1.84*warm);
  h+=vec3(.281,.178,.111)*smoothstep(12700.,50700.,d);
  return mix(c,h,haze);
}
`;
const terrainFragment=`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D farT;
uniform sampler2D nearT;
uniform sampler2D fieldT;
uniform sampler2D leveesT;
uniform sampler2D coarseT;
uniform sampler2D grassT;
uniform sampler2D coverT;
uniform sampler2D relief;
${urbanLight}
${scattering}
varying vec3 vWorld;
varying vec3 vNorm;
${aerial}
float coverage(vec2 uv){
  vec2 b=abs(uv-.5);
  return 1.-smoothstep(.455,.5,max(b.x,b.y));
}
void main(){
  #include <logdepthbuf_fragment>
  vec2 pos=vWorld.xz;
  vec2 f=pos/40960.+.5,n=(pos+vec2(12288.,4096.))/16384.,a=(pos+vec2(2432.,4096.))/4608.;
  vec3 base=mix(vec3(.151,.131,.097),texture2D(farT,f).rgb,coverage(f));
  base=mix(base,texture2D(nearT,n).rgb,coverage(n));
  base=mix(base,texture2D(fieldT,a).rgb,coverage(a));
  vec2 coastUV=(pos+vec2(4124.,-4776.))/vec2(4320.,7142.4);
  float beach=coverage(coastUV);
  if(beach>.0){
    vec3 suburb=texture2D(leveesT,coastUV).rgb;
    base=mix(base,suburb,beach);
  }
  float range=length(vWorld-cameraPosition);
  if(vWorld.y>-.109 && vWorld.y<-.057 && range<3400. && pos.y<480.){
    float fade=1.-smoothstep(1050.,3400.,range);
    // Reintroduce ground-scale texture over the muted airfield ortho.
    vec3 grass=texture2D(grassT,pos/31.).rgb;
    vec3 gravel=texture2D(coarseT,pos/12.37).rgb;
    float mottles=texture2D(grassT,pos*.0073).b;
    vec2 cover=texture2D(coverT,${coverUV}).rg;
    float canopy=smoothstep(.19,.88,cover.r);
    vec3 patchDetail=texture2D(grassT,mat2(.82,-.572,.572,.82)*pos*.198).rgb;
    float green=smoothstep(.11,.52,mottles*.71+patchDetail.g*.48);
    vec3 scrub=mix(vec3(.215,.174,.091),vec3(.109,.151,.056),green);
    float mowed=sin((pos.x+.004*pos.y)*1.063+.71*mottles);
    float stripe=.065*mowed*(1.-smoothstep(.94,4.24,fwidth(pos.x)));
    scrub*=(.25+grass.g*1.23+grass.r*.31+stripe)*(.52+gravel.r*.83+patchDetail.g*.77);
    vec3 apron=vec3(.263,.247,.231)*(.55+1.21*gravel.r);
    vec3 flatSoil=mix(base*(.57+1.1*gravel.r),apron,cover.g);
    vec3 soilPatch=mix(flatSoil,scrub,canopy*.91);
    base=mix(base,soilPatch,max(.91*fade,cover.g));
  }
  vec3 N=normalize(vNorm);
  if(beach>.01&&vWorld.y<-1.06){
    float revetment=(1.-smoothstep(-2.84,-1.06,vWorld.y))*smoothstep(.001,.12,1.-N.y);
    float geology=texture2D(coarseT,pos/16.6).r;
    base=mix(base,vec3(.185,.162,.128)*(.467+2.81*geology),beach*revetment*.783);
  }
  float ndl=max(0.,dot(N,lightDir));
  float cloud=sunCoverage(vWorld);
  float hill=smoothstep(23.,210.,vWorld.y);
  vec3 indirect=vec3(.235,.311,.419)*(1.+.098*cloud);
  vec3 sun=vec3(2.667,1.284,.513)*(.13+.87*cloud)*min(1.,.098+ndl*1.67);
  vec3 prox=proximity(vWorld);
  vec3 c=base*(sun*mix(.12,1.,prox.x)+indirect*prox.y)*mix(.89,.71,hill);
  vec2 m=(pos+vec2(9216.,10240.))/vec2(16384.,23552.);
  float local=mix(1.,texture2D(relief,m).r,coverage(m));
  c*=mix(1.,local,(.47+.48*cloud)*(1.-.68*prox.z));
  c*=mix(.53,1.,smoothstep(-3.5,-1.95,vWorld.y));
  c=aerial(c,vWorld);
  gl_FragColor=vec4(c,1.);
  ${shaderEnd}
}`;
function buildSurface(data,scene,material,coast){
  const v=new Int16Array(data), w=v[0],h=v[1],xs=v.subarray(2,2+w),zs=v.subarray(w+2,w+2+h),ys=v.subarray(w+h+2);
  function index(axis,n){
    let a=0,b=axis.length-1;
    while(b>a+1){const m=(a+b)>>1;if(n>=axis[m])a=m;else b=m}
    return a;
  }
  function heightAt(x,z){
    if(inField(x,z))return 0;
    const shore=coast.height(x,z);
    if(shore!==null)return Math.max(-3.5,shore);
    const i=index(xs,x),j=index(zs,z),p=j*w+i;
    const a=Math.min(1,Math.max(0,(x-xs[i])/(xs[i+1]-xs[i]))),b=Math.min(1,Math.max(0,(z-zs[j])/(zs[j+1]-zs[j])));
    const y=a+b<=1?ys[p]+a*(ys[p+1]-ys[p])+b*(ys[p+w]-ys[p]):
      ys[p+w+1]+(1-a)*(ys[p+w]-ys[p+w+1])+(1-b)*(ys[p+1]-ys[p+w+1]);
    // The first few metres off the approach apron contain sloped rock
    // armour. Follow that profile when a pilot reaches the bay too low.
    const apron=x>-493&&x<202&&z>=106&&z<111.2?-Math.max(.09,.33+.66*(z-106)):-3.5;
    return Math.max(-3.5,y*.05,apron);
  }
  // Draw the elevation grid in bounded patches. All samples stay in one
  // coordinate frame. The same two triangles give physical surface height.
  const group=new T.Group();group.name='Bay Area · USGS 3DEP';scene.add(group);
  coast.attach(group,material);
  const chunk=96;
  const norm=new T.Vector3();
  for(let z=0;z<h-1;z+=chunk)for(let x=0;x<w-1;x+=chunk){
    const cols=Math.min(w-x,chunk+1),rows=Math.min(h-z,chunk+1);
    const pp=new Float32Array(cols*rows*3),nn=new Int16Array(cols*rows*3);
    const ii=[];
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const r=z+j,c=x+i,k=r*w+c,t=j*cols+i;
      pp[t*3]=xs[c];pp[t*3+1]=ys[k]*.05;pp[t*3+2]=zs[r];
      const l=Math.max(c-1,0),right=Math.min(w-1,c+1),near=Math.max(r-1,0),far=Math.min(h-1,r+1);
      norm.set((ys[r*w+l]-ys[r*w+right])*.05/(xs[right]-xs[l]),1,(ys[near*w+c]-ys[far*w+c])*.05/(zs[far]-zs[near]));
      norm.normalize().multiplyScalar(32766).toArray(nn,t*3);
      if(i===cols-1||j===rows-1)continue;
      if(coast.inside(xs[c],zs[r]))continue;
      if(ys[k]<=-70&&ys[k+w]<=-70&&ys[k+1]<=-70&&ys[k+w+1]<=-70)continue;
      ii.push(t,t+cols,t+1,t+1,t+cols,t+cols+1);
    }
    if(!ii.length)continue;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(pp,3));geo.setAttribute('normal',new T.BufferAttribute(nn,3,true));
    geo.setIndex(ii);geo.computeBoundingSphere();
    mesh(group,geo,material,0,0,0,false);
  }
  return heightAt;
}
function airfield(scene,material){
  const shape=new T.Shape(boundary.map(([x,z])=>new T.Vector2(x,-z)));
  const geo=new T.ShapeGeometry(shape);geo.rotateX(-Math.PI*.5);
  const apron=mesh(scene,geo,material,0,-.076,0,false);
  apron.name='San Francisco International airfield';
  const walls=new T.ExtrudeGeometry(shape,{depth:5.68,bevelEnabled:false,steps:1});
  walls.rotateX(-Math.PI*.5);
  mesh(scene,walls,mat(0x68645d,.97),0,-5.82,0,false);
}
export function terrain(scene,sky){
  const loader=new T.TextureLoader();
  const u={lightDir:{value:sunDir},time:{value:0}};
  const maps=['near','far','field','levees'].map(async name=>{
    const t=await physicalMap(loader,'bay/'+name+'.jpg');
    t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=8;
    u[name+'T']={value:t};
  });
  const material=new T.ShaderMaterial({uniforms:u,vertexShader:'varying vec3 vNorm;\n'+worldVertex.replace('vWorld =','vNorm=normal;vWorld ='),fragmentShader:terrainFragment});
  const surface={u,heightAt:null,update(s){u.time.value=s.t}};
  const shadows=fetch('./bay/relief.bin.gz').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).then(raw=>{
    const t=new T.DataTexture(new Uint8Array(raw),4096,5888,T.RedFormat,T.UnsignedByteType);
    t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;
    t.needsUpdate=true;u.relief={value:t};
  });
  const grid=Promise.all([fetch('./bay/heights.bin').then(r=>r.arrayBuffer()),shoreline()]);
  surface.ready=Promise.all([...maps,shadows,sky.ready.then(()=>{u.shadowTex=sky.u.shadowTex;u.shelter=sky.u.shelter}),grid.then(([data,coast])=>{
    surface.coast=coast;surface.heightAt=buildSurface(data,scene,material,coast);airfield(scene,material)
  })]);
  return surface;
}
