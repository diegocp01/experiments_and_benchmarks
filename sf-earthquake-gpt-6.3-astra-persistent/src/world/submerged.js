import * as T from 'three';
import {air,binary,output} from './air.js';
import {rng} from './material.js';
import {disturbances} from './impact.js';
import channel from '../../public/world/channel.bin';

// The surface and the submerged bottom use the same depths. Square-root
// coding resolves the shallow shelf to centimetres with one channel.
export const soundings=`
uniform sampler2D sounding;
float bathymetryAt(vec2 p){
  vec2 uv=(p+vec2(1536.,2304.))/vec2(2560.,3072.);
  float d=texture2D(sounding,uv).r;
  vec2 edge=abs(uv-.5);
  return mix(d*d*128.,96.,smoothstep(.472,.502,max(edge.x,edge.y)));
}
`;

function seabed(scene,u){
  const g=new T.PlaneGeometry(72,72,96,96).rotateX(-Math.PI/2);
  const m=new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,
    vertexShader:soundings+`
      uniform sampler2D front;
      varying vec3 world;
      void main(){
        vec2 p=position.xz+floor(cameraPosition.xz/.75)*.75;
        float depth=bathymetryAt(p);
        vec3 beds=texture2D(front,p*.00713).rgb;
        world=vec3(p.x,-depth-.492*(beds.g-.5),p.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:air+`
      uniform sampler2D fetchMap;
      varying vec3 world;
      void main(){
        vec2 uv=world.xz+world.y*.32;
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        vec3 flakes=texture2D(front,uv*.1165).rgb;
        vec3 grit=texture2D(front,uv*1.217).rgb;
        n=normalize(n+vec3(flakes.r-.5,0.,grit.r-.5)*.74);
        float light=sat(dot(n,normalize(vec3(.31,.86,-.43))));
        vec3 incoming=texture2D(fetchMap,uv*.057+vec2(hour*.036,0.)).rgb;
        vec3 crossing=texture2D(fetchMap,uv.yx*.093+vec2(hour*-.051,.0)).rgb;
        float lens=dot(incoming+crossing-1.,vec3(1.43,.62,.33));
        float caustic=exp(-abs(lens)*13.)*exp(world.y*.11);
        vec3 silt=mix(vec3(.105,.092,.067),vec3(.421,.343,.229),sat(flakes.g+grit.b-.47));
        silt*=.66+grit.r*.74;
        vec3 color=silt*(vec3(.15,.324,.344)+vec3(1.148,1.741,1.34)*light*(.6+caustic));
        gl_FragColor=vec4(color,1.);
        ${output}
      }`
  });
  const bed=new T.Mesh(g,m);
  bed.name='Golden Gate sill • NOAA CUDEM seafloor';
  bed.frustumCulled=false;
  bed.renderOrder=901;
  scene.add(bed);
  return bed;
}

function particles(scene,u){
  const ambient=1740,perSource=462;
  const count=ambient+perSource*disturbances,rnd=rng(2741);
  const g=new T.BufferGeometry(),a=new Float32Array(count*3);
  for(let j=0;j<a.length;j++)a[j]=rnd();
  g.setAttribute('position',new T.BufferAttribute(a,3));
  const m=new T.ShaderMaterial({
    uniforms:{...u,viewport:{value:540}},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform vec4 impacts[${disturbances}];
      uniform vec2 momentum[${disturbances}];
      uniform float hour;
      uniform float viewport;
      varying vec3 v;
      void main(){
        vec3 samplePos=position;
        float scale=samplePos.z;
        float r=fract(dot(samplePos,vec3(19.677,13.481,3.221)));
        float diameter=.001+pow(r,4.)*.017;
        vec3 drift=vec3(-.118,.053,.047)+vec3(.02,.025,.011)*sin(hour*1.27+r*43.);
        vec3 p=cameraPosition+mod(13.*samplePos+drift*hour-cameraPosition+6.5,13.)-6.5;
        float alpha=.29*(1.-smoothstep(3.8,6.5,length(p-cameraPosition)));
        float bubble=0.;
        if(gl_VertexID>=${ambient}){
          int slot=(gl_VertexID-${ambient})/${perSource};
          vec4 pulse=impacts[slot];
          float t=pulse.z-.34*r;
          float d=1.65+5.24*pulse.w;
          float a=samplePos.x*6.283185;
          vec2 dir=vec2(sin(a),cos(a));
          vec2 xz=pulse.xy+dir*(d+t*1.76)*sqrt(samplePos.y)+momentum[slot]*d;
          float depth=d*(1.-exp(-2.86*max(0.,t)))*(.37+scale*2.11);
          depth-=t*(.63+r*2.41);
          p=vec3(xz.x,-depth,xz.y);
          p.xz+=vec2(cos(t*1.4+r*81.),sin(t*3.1+a))*t*.19;
          alpha=smoothstep(.0,.15,t)*(1.-smoothstep(4.1,7.2,t))*.81;
          diameter=.016+.231*pow(r,4.);
          bubble=1.;
        }
        vec4 eye=viewMatrix*vec4(p,1.);
        float pixels=viewport*projectionMatrix[1][1]*diameter/max(.051,-eye.z);
        alpha*=smoothstep(.143,1.12,pixels)*(1.-smoothstep(-1.23,-.45,p.y));
        v=vec3(bubble,alpha,r);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(pixels,1.1,47.);
      }`,
    fragmentShader:`
      varying vec3 v;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float d=length(q);
        float rim=smoothstep(.48,.89,d);
        float glint=exp(-dot(q+vec2(.26,.48),q+vec2(.26,.48))*27.);
        vec3 lamp=vec3(.71,1.28,1.58)*(.446+v.b*.49);
        lamp*=mix(.38+d*.6,.121+rim+glint*2.6,v.r);
        gl_FragColor=vec4(lamp,(1.-smoothstep(.76,1.,d))*v.g);
        ${output}
      }`
  });
  const cloud=new T.Points(g,m);
  cloud.name='Entrained air and suspended sediment';
  cloud.renderOrder=880;
  cloud.frustumCulled=false;
  const resolution=new T.Vector2();
  cloud.onBeforeRender=renderer=>{
    m.uniforms.viewport.value=renderer.getDrawingBufferSize(resolution).y*.5;
    g.setDrawRange(0,ambient+u.impactCount.value*perSource);
  };
  scene.add(cloud);
  return cloud;
}

export function submerged(scene,u,waiting){
  const map=new T.DataTexture(null,640,768,T.RedFormat);
  map.minFilter=map.magFilter=T.LinearFilter;
  u.sounding={value:map};
  waiting.push(binary(channel).then(data=>{
    map.image.data=new Uint8Array(data);
    map.needsUpdate=true;
  }));
  const bed=seabed(scene,u),silt=particles(scene,u);
  return state=>{
    const y=state.camera?.position.y??100;
    bed.visible=silt.visible=y<.8;
  };
}
