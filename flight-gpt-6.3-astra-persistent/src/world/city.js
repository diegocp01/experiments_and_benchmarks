import * as T from 'three';
import {sunDir,shaderEnd} from '../util.js';
import {scattering} from '../render/atmosphere.js';
import {aerial} from './terrain.js';
import {officeRoofs} from './waterfront.js';
import {roofLight} from './roofLight.js';
import {urbanLight} from './urbanLight.js';

export async function inflate(url){
  const response=await fetch(url);
  if(!response.ok)throw new Error('Missing '+url);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
const vertex=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 tone;
attribute float level;
varying vec4 wall;
varying vec3 vWorld;
varying float relative;
void main(){
  vec3 p=position*vec3(.5,.05,.5);
  wall=tone;
  relative=level*.05;
  // Let the very smallest roofs settle into the ortho gradually before
  // culling their entire patch. These vertices never change plan position.
  #ifdef SMALL
    float d=length(cameraPosition.xz-p.xz)/max(1.,projectionMatrix[1][1]*.4);
    p.y-=smoothstep(4570.,6690.,d)*34.;
  #endif
  vWorld=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  #include <logdepthbuf_vertex>
}`;
const fragment=`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec4 wall;
varying vec3 vWorld;
varying float relative;
${urbanLight}
${scattering}
${aerial}
float hash(vec2 p) {
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);
  vec3 N=normalize(cross(dx,dy));
  float scale=max(length(dx),length(dy));
  vec3 V=normalize(cameraPosition-vWorld);
  vec3 prox=proximity(vWorld+vec3(0.,.42,0.)+N*1.47);
  float sun=sunCoverage(vWorld)*mix(.13,1.,prox.x);
  float light=clamp(dot(N,lightDir),0.,1.);
  float roof=smoothstep(.56,.843,N.y);
  vec3 tile=wall.rgb*wall.rgb;
  float t=fract(wall.w*14.3);
  vec3 concrete=mix(vec3(.124,.113,.109),vec3(.526,.509,.472),t);
  vec3 paint=mix(concrete,tile,.17);
  vec3 base=mix(paint,tile,roof);
  #ifdef SMALL
    vec3 slate=vec3(.132,.137,.154);
    vec3 terracotta=vec3(.308,.109,.051);
    float warmTile=smoothstep(.82,.95,fract(wall.a*17.22));
    vec3 pigment=mix(slate,terracotta,warmTile);
    pigment=mix(pigment,vec3(.648,.612,.564),smoothstep(.81,.995,t)*.71);
    base=mix(base,mix(tile,pigment,.29+.211*warmTile),roof);
  #endif
  vec3 amb=vec3(.205,.269,.376)*(.73+.57*roof);
  vec3 radiance=base*(amb+vec3(2.89,1.283,.461)*sun*(light+.074));
  // Fenestration is aligned to each wall. Its distant, unresolved pattern
  // converges to the same glass coverage as the anti-aliased near windows.
  float lane=dot(vWorld.xz,vec2(-N.z,N.x));
  vec2 uv=vec2(lane/(2.1+wall.w*1.6),relative/3.33);
  vec2 f=abs(fract(uv)-.5);
  vec2 bar=1.-smoothstep(vec2(.255,.174),vec2(.34,.295),f);
  float far=smoothstep(1.,5.,scale);
  float area=mix(bar.x*bar.y,.31,far);
  float id=hash(floor(uv)+wall.w);
  float reflection=pow(max(0.,dot(reflect(-V,N),lightDir)),60.);
  vec3 glass=vec3(.028,.046,.061)*(.57+wall.a)+vec3(.384,.197,.083)*reflection*sun;
  float lightUp=smoothstep(.901,.992,id)*(.16+.822*t);
  vec3 room=vec3(.98,.48,.132)*mix(lightUp,.032,far);
  glass+=room*.72;
  radiance=mix(radiance,glass,(1.-roof)*area*.87);
  radiance*=mix(.94,1.087,id*(1.-far));
  float crease=smoothstep(.18,1.,relative);
  radiance*=mix(1.,.71,crease);
  #ifdef SMALL
    // Dark fascia, individual cool and warm roofs, scattered solar panels.
    radiance*=1.-(1.-roof)*.47*(1.-smoothstep(.08,1.22,relative));
    if(roof>.81){
      vec2 ruv=vWorld.xz*.374;
      float slab=hash(floor(ruv)+vec2(.24,.17));
      float appliance=smoothstep(.918,.943,slab);
      vec3 h=normalize(lightDir+V);
      float glare=pow(max(.0,dot(h,N)),74.);
      float pattern=fract(wall.a*231.7);
      vec3 ash=vec3(.994,.969,.948)+vec3(.181,.27,.364)*t;
      float shingle=sin(dot(vWorld.xz,N.xz)*14.);
      float grain=(1.-smoothstep(.4,2.,scale));
      radiance*=mix(.731,1.269,slab)*(1.-appliance*.47)*mix(ash,vec3(.728,.748,.773),pattern);
      radiance*=1.+.147*shingle*grain;
      radiance+=vec3(.931,.412,.156)*glare*(.175+appliance*1.83)*sun;
    }
  #else
    if(roof<.3&&vWorld.y+relative>7.){
      // Distinct bands of grey solar-control glazing, warm masonry and
      // recesses below the lintels on larger commercial buildings.
      bool towers=abs(vWorld.x+375.)<90.&&abs(vWorld.z-9240.)<80.;
      float story=towers?(vWorld.x+vWorld.z>8878.?3.81:4.):3.28+t*.84;
      float normalized=relative/story;
      float drop=abs(fract(normalized)-.523);
      float mullion=abs(fract(lane/1.65)-.5);
      float narrow=smoothstep(.415,.501,mullion);
      float support=smoothstep(.401,.48,abs(fract(lane/9.92)-.5));
      float cut=smoothstep(.52,1.12,relative);
      float strip=1.-smoothstep(.235,.342,drop);
      float glassCover=strip*cut*(1.-.39*narrow)*(1.-.89*support);
      float opacity=mix(glassCover,.43*cut,smoothstep(1.35,5.,scale));
      vec3 surround=towers?vec3(.682,.665,.619):mix(concrete,vec3(.439,.44,.433),.27);
      vec3 solid=surround*(amb+vec3(1.078,.649,.315)*sun*(light+.071));
      solid*=1.-.17*(1.-smoothstep(.037,.164,abs(drop-.328)));
      float mirror=pow(1.-max(0.,dot(N,V)),3.);
      vec3 pane=glass*.482+vec3(.039,.051,.077)*(.36+mirror*2.64);
      pane+=vec3(.454,.197,.062)*reflection*sun;
      radiance=mix(solid,pane,opacity)*mix(.56,1.,smoothstep(-1.91,1.18,vWorld.y));
    }
    // Parapet shadow at the top of the façade.
    radiance*=1.-(1.-roof)*.28*(1.-smoothstep(.04,.42,relative));
    if(roof>.9){
      float c=hash(floor(vWorld.xz*.148));
      radiance*=mix(.84,1.08,c);
      radiance+=vec3(.57,.285,.12)*smoothstep(.947,1.,c)*sun*pow(max(0.,dot(reflect(-V,N),lightDir)),32.);
    }
  #endif
  radiance*=mix(.2+.8*prox.y,1.,roof*.91);
  gl_FragColor=vec4(aerial(radiance,vWorld),1.);
  ${shaderEnd}
}`;
function buildings(data,root,uniforms){
  const header=new Uint32Array(data,0,2),u=new Uint16Array(data),h=new Int16Array(data);
  let o=4;
  const groups=[],materials=[false,true].map(small=>new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,uniforms,defines:small?{SMALL:1}:{}
  }));
  let total=0,pitched=0;
  const waterfront=[],facets=roofLight();
  for(let k=0;k<header[0];k++){
    const count=u[o++],vertices=u[o++],small=u[o++];o++;
    total+=count;
    const geometry=new T.BufferGeometry();
    const capacity=vertices*2+(small?count*2:0);
    const points=new Int16Array(capacity*4);
    const shades=new Uint32Array(capacity);
    const indices=new Uint16Array(vertices*9-count*6+(small?count*12:0));
    let n=0,p=0;
    for(let l=0;l<count;l++){
      const edges=h[o++],top=h[o++],bottom=h[o++],height=h[o++],color=u[o++]|u[o++]<<16;
      if(!small&&height>=223&&h[o]>-4500&&h[o]<1000&&h[o+1]>13800&&h[o+1]<21900){
        const outline=[];
        for(let j=0;j<edges;j++)outline.push([h[o+2*j]*.5,h[o+2*j+1]*.5]);
        waterfront.push({outline,top:top*.05});
      }
      const path=edges===4?null:[];
      for(let i=0;i<edges;i++){
        const x=h[o++],z=h[o++];
        const a=n+2*i,b=n+2*((i+1)%edges);
        const base=a*4;
        points[base]=points[base+4]=x;points[base+1]=bottom;points[base+5]=top;
        points[base+2]=points[base+6]=z;points[base+3]=top-bottom;
        shades[a]=shades[a+1]=color;
        indices[p++]=a;indices[p++]=b;indices[p++]=a+1;
        indices[p++]=b;indices[p++]=b+1;indices[p++]=a+1;
        if(path)path.push(new T.Vector2(x,z));
      }
      if(!path&&small&&height>65){
        // County elevations give a highest point per outline. Keep that point
        // at the ridge, bringing the eaves down. The roof plane is aligned to
        // the measured long axis of the house, including curved streets.
        const start=n*4;
        const span0=Math.hypot(points[start]-points[start+8],points[start+2]-points[start+10]);
        const span1=Math.hypot(points[start]-points[start+24],points[start+2]-points[start+26]);
        const rise=Math.round(Math.min(Math.min(span0,span1)*(.986+.022*(color&63)),height*.337,55));
        let a=n+1,b=n+3,c=n+5,d=n+7;
        if(span0<span1){a=n+3;b=n+5;c=n+7;d=n+1}
        const hip=(color>>>24)%5<2?0:Math.min(.36,Math.min(span0,span1)*.422/Math.max(1,span0,span1));
        const e=n+8,f=n+9;
        for(let j=0;j<4;j++)points[(n+2*j+1)*4+1]-=rise;
        for(let j=0;j<=2;j+=2){
          const lo=(points[4*a+j]+points[4*d+j])*.5;
          const hi=(points[4*b+j]+points[4*c+j])*.5;
          points[4*e+j]=Math.round(lo+hip*(hi-lo));
          points[4*f+j]=Math.round(hi+hip*(lo-hi));
        }
        points[4*e+1]=points[4*f+1]=top;shades[e]=shades[f]=color;
        indices.set([a,b,f,f,e,a,b,c,f,c,d,e,e,f,c,d,a,e],p);p+=18;
        facets.ridge(points,e,f,top);
        n+=2;pitched++;
      }else if(!path){
        indices[p++]=n+1;indices[p++]=n+3;indices[p++]=n+5;
        indices[p++]=n+5;indices[p++]=n+7;indices[p++]=n+1;
      }else{
        const tris=T.ShapeUtils.triangulateShape(path,[]);
        for(const [a,b,c] of tris){
          indices[p++]=n+a*2+1;indices[p++]=n+c*2+1;indices[p++]=n+b*2+1;
        }
      }
      n+=edges*2;
    }
    const packed=new T.InterleavedBuffer(points.subarray(0,n*4),4);
    geometry.setAttribute('position',new T.InterleavedBufferAttribute(packed,3,0));
    geometry.setAttribute('level',new T.InterleavedBufferAttribute(packed,1,3));
    geometry.setAttribute('tone',new T.BufferAttribute(new Uint8Array(shades.buffer,0,n*4),4,true));
    geometry.setIndex(new T.BufferAttribute(indices.subarray(0,p),1));geometry.setDrawRange(0,p);
    geometry.computeBoundingBox();
    const box=geometry.boundingBox;
    for(const v of [box.min,box.max])v.multiply({x:.5,y:.05,z:.5});
    geometry.boundingSphere=box.getBoundingSphere(new T.Sphere());
    const tile=new T.Mesh(geometry,materials[small]);tile.name='San Mateo County · '+count+' roofs';
    tile.userData.small=small;root.add(tile);groups.push(tile);
  }
  const trees=new Int16Array(data,o*2,header[1]*4);
  officeRoofs(root,waterfront);
  facets.finish(root,uniforms);
  return {trees,groups,count:total,pitched};
}
function canopy(root,trees,uniforms){
  // One closed, softly shaded crown per vegetation sample. All stems are
  // fixed to their elevation. No camera-facing impostors.
  const material=new T.ShaderMaterial({uniforms,vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec4 centre;
    #ifdef PLANTED
      attribute float lobe;
      varying float stem;
    #endif
    varying vec3 vN;
    varying vec3 vWorld;
    varying vec3 tint;
    void main(){
      vec3 p=centre.xyz*vec3(.5,.05,.5);
      vec3 seed=fract(p.xzz*vec3(.03181,.07824,.01359)+p.zxx*vec3(.08274,.03153,.013));
      float id=seed.x;
      float r=centre.w*.05;
      float d=length(cameraPosition.xz-p.xz)/max(1.,projectionMatrix[1][1]*.41);
      p.y-=smoothstep(4200.,6350.,d)*18.;
      float spread=.408+.248*seed.y;
      vec3 v=position;
      vec2 cs=normalize(seed.yz*2.-1.+vec2(.006,-.001));
      v.xz=mat2(cs.x,cs.y,-cs.y,cs.x)*v.xz;
      float rr=fract(dot(vec3(83.19,98.62,19.81),v+seed));
      v*=.824+rr*.382;
      v.xz*=mix(.61,1.065,smoothstep(-.79,.08,v.y));
      vN=v;
      // Vary crown radius, shoot inclination, height of the skirt and
      // outer bud lengths. Keep the lower limbs buried in the surface.
      vec3 size=vec3(spread,.597+(seed.z-.5)*.14,spread*(.79+.33*seed.z));
      v.xz+=(seed.xy-.5)*max(0.,v.y+.24)*.396;
      #ifdef PLANTED
        stem=step(3.,lobe);
        if(stem>.5){
          vWorld=p+vec3(position.x*r*.029,position.y*r,position.z*r*.029);
        }else{
          vec2 bias=lobe<.5?vec2(.0):cs*(lobe<1.5?-.27:.27);
          float wide=lobe<.5?.853:.612;
          size.y*=.705;
          float peak=lobe<.5?.636:.52+seed.x*.093;
          vWorld=p+(vec3(bias.x,peak,bias.y)+v*size*wide)*r;
        }
      #else
        vWorld=p+vec3(0.,r*.386,0.)+size*v*r;
      #endif
      tint=vec3(id,smoothstep(-.83,.37,v.y),seed.y);
      gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      #include <logdepthbuf_vertex>
    }`,fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec3 vN;
    varying vec3 vWorld;
    varying vec3 tint;
    uniform sampler2D leaves;
    #ifdef PLANTED
      varying float stem;
    #endif
    ${urbanLight}
    ${scattering}
    ${aerial}
    void main(){
      #include <logdepthbuf_fragment>
      vec3 n=normalize(vN);
      vec2 uv=(vWorld.xz+vWorld.y*vec2(.72,1.034))*.0146;
      float clusters=texture2D(leaves,uv).r;
      float flecks=texture2D(leaves,uv*1.61+vec2(.47,.023)).r;
      float shade=1.171*(clusters-.5)+.84*(flecks-.5);
      vec3 c=mix(vec3(.013,.033,.019),vec3(.151,.187,.067),tint.x);
      c=mix(c,c*vec3(1.45,.706,.642),smoothstep(.83,.999,tint.z));
      #ifdef PLANTED
        if(stem>.5)c=vec3(.068,.045,.026);
        else{
          float branches=texture2D(leaves,uv*3.63).r;
          // Along a grazing ray, the canopy is less dense than its core.
          float cosine=abs(dot(normalize(cameraPosition-vWorld),n));
          if(cosine<.32-.359*shade-.217*branches)discard;
          c*=.47+1.09*branches;
        }
      #endif
      vec3 prox=proximity(vWorld+n*1.36);
      float lit=sunCoverage(vWorld)*(.062+.938*prox.x);
      float broadband=max(.0,.143+.59*max(dot(n,lightDir),0.)+.35*shade);
      float velvet=pow(1.-clamp(dot(normalize(cameraPosition-vWorld),n),0.,1.),4.);
      c*=vec3(.185,.243,.308)*prox.y+vec3(1.61,.863,.36)*lit*(broadband+.316*velvet);
      // Warm transmission along the sunward canopy, stronger on
      // the irregular edges of individual clumps.
      float back=max(0.,dot(normalize(vWorld-cameraPosition),lightDir));
      c+=vec3(.196,.111,.034)*lit*(.06+.94*back*back*back)*velvet;
      c*=(.27+.931*tint.y)*clamp(1.016+1.161*shade,.222,1.93);
      gl_FragColor=vec4(aerial(c,vWorld),1.);
      ${shaderEnd}
    }`});
  const silhouettes=[false,true].map(detail=>{
    const pts=[],idx=[],lobes=[];
    function shape(level,lobe){
      const base=new T.IcosahedronGeometry(1,level),map=new Map();
      const p=base.getAttribute('position');
      for(let i=0;i<p.count;i++){
        const v=[p.getX(i),p.getY(i),p.getZ(i)],k=v.join(',');
        if(!map.has(k)){map.set(k,pts.length/3);pts.push(...v);lobes.push(lobe)}
        idx.push(map.get(k));
      }
      base.dispose();
    }
    shape(+detail,0);
    if(detail){
      shape(0,1);shape(0,2);
      const o=pts.length/3;
      for(let i=0;i<4;i++){
        const alpha=i*1.570796;
        for(const y of [-.238,.676]){pts.push(Math.cos(alpha),y,Math.sin(alpha));lobes.push(3)}
        const a=o+i*2,b=o+(i+1)%4*2;
        idx.push(a,a+1,b,b,a+1,b+1);
      }
    }
    const shading=detail?material.clone():material;
    if(detail){
      shading.defines={PLANTED:1};
      shading.uniforms=uniforms;
    }
    return {coords:new T.Float32BufferAttribute(pts,3),faces:new T.Uint16BufferAttribute(idx,1),
      lobes:new T.Uint8BufferAttribute(lobes,1),shading};
  });
  const clusters=new Map();
  for(let i=0;i<trees.length;i+=4){
    const x=trees[i]*.5,z=trees[i+2]*.5;
    const pathZ=Math.min(9840,Math.max(-800,z)),pathX=Math.max(0,.184*(pathZ-238));
    const detailed=+(Math.hypot(x-pathX,z-pathZ)<2470);
    const k=(Math.floor(x/2200)+Math.floor(z/2200)*28)*2+detailed;
    if(!clusters.has(k))clusters.set(k,[]);
    clusters.get(k).push(trees[i],trees[i+1],trees[i+2],trees[i+3]);
  }
  const groups=[];
  for(const [k,cluster] of clusters){
    const geo=new T.InstancedBufferGeometry();
    const {coords,faces,lobes,shading}=silhouettes[k&1];
    geo.setAttribute('position',coords);geo.setIndex(faces);
    if(k&1)geo.setAttribute('lobe',lobes);
    const a=new T.InstancedBufferAttribute(new Int16Array(cluster),4);
    geo.setAttribute('centre',a);
    const bounds=new T.Box3(),v=new T.Vector3();
    for(let i=0;i<cluster.length;i+=4)bounds.expandByPoint(v.set(cluster[i]*.5,cluster[i+1]*.05,cluster[i+2]*.5));
    geo.boundingSphere=bounds.expandByScalar(15).getBoundingSphere(new T.Sphere());
    geo.instanceCount=cluster.length/4;
    const tile=new T.Mesh(geo,shading);tile.userData.small=true;tile.name='Coastal tree canopy';
    groups.push(tile);root.add(tile);
  }
  return groups;
}

export function city(scene,sky){
  const root=new T.Group();root.name='Peninsula · SMC GIS building survey';scene.add(root);
  const all=[];
  const city={root,update(s,dt,view,camera){
    const scale=Math.max(1,camera.projectionMatrix.elements[5]*.41);
    for(const patch of all){
      const {center,radius}=patch.geometry.boundingSphere;
      patch.visible=camera.position.distanceTo(center)-radius<6760*scale;
    }
  }};
  city.ready=Promise.all([inflate('./bay/city.bin.gz'),sky.ready]).then(([bytes])=>{
    const uniforms={time:sky.u.time,lightDir:{value:sunDir},shadowTex:sky.u.shadowTex,shelter:sky.u.shelter,leaves:sky.u.highCloud};
    const {groups,trees,count,pitched}=buildings(bytes,root,uniforms);
    city.buildings=count;city.houses=pitched;city.trees=trees.length/4;
    all.push(...groups.filter(t=>t.userData.small),...canopy(root,trees,uniforms));
  });
  return city;
}
