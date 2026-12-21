import * as T from 'three';
import {clamp,ease,rand} from './shapes.js';

// Local wetting can come from the vehicle crossing sea level, or from a slab
// striking nearby while the camera is already on a low section of road.
export function seaSpray(){
  const state=new T.Vector3();
  let last=-1,start=-1,power=0,locked=false;
  function update({time:t,player:p,events}){
    if(t<last||last<0||locked&&!p.wet){start=-1;power=0;locked=false;}
    last=t;
    if((p.y||0)<21)for(const e of events||[]){
      if(e.type!=='splash')continue;
      const dist=Math.hypot(e.x-p.x,e.z-p.z),energy=clamp(e.power||.2);
      const startTime=e.time+Math.max(0,dist-2.2)/17;
      if(t<startTime||t-startTime>2.85)continue;
      const amount=ease(6+23*energy,2,dist)*ease(1.9+15*energy,.6,(p.y||0)+.97-(e.y||0));
      const hit=amount*clamp(.31+energy);
      if(hit>.076&&hit>power*.91&&startTime>start+.112){
        start=startTime;power=hit;
      }
    }
    if(p.wet&&!locked){
      if(start<0||t-start>.37)start=t;
      power=1;locked=true;
    }
    const age=start<0?0:Math.max(0,t-start);
    state.set(power*(locked?1:Math.exp(-age*.28)),age,locked?1:0);
    return state;
  }
  return {state,update};
}

export const wetShader=`
uniform vec3 uSpray;
varying float paneHeight;
vec3 dropletHash(vec2 id){
  vec3 p=fract(vec3(id.xyx)*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.xxy+p.yzz)*p.zyx);
}
float filmNoise(vec2 pt){
  vec2 id=floor(pt),f=fract(pt);
  f=f*f*(3.-2.*f);
  float a=mix(dropletHash(id).x,dropletHash(id+vec2(1.,0.)).x,f.x);
  float b=mix(dropletHash(id+vec2(0.,1.)).x,dropletHash(id+1.).x,f.x);
  return mix(a,b,f.y);
}
vec3 beads(vec2 uv,vec2 scale,float t,float motion,float size){
  vec2 q=uv*scale;
  q.x+=.17*sin(.42*q.y+q.x*.61)+.054*cos(q.y*1.484+t);
  float col=floor(q.x);
  float drift=.28+.72*dropletHash(vec2(col,7.)).g;
  q.y+=t*motion*drift;
  vec2 id=floor(q);
  vec3 noise=dropletHash(id);
  vec2 loc=fract(q)-.5;
  float radius=size*(.055+.23*noise.z*noise.z);
  loc-=.53*(noise.xy-.5);
  loc.x+=.018*sin(t*4.1+21.*noise.y+q.y*.25);
  loc.x+=(noise.z-.5)*loc.y*.35;
  loc.x+=.021*sin(21.*loc.y+6.*noise.x);
  loc/=radius;
  float tail=max(.0,loc.y);
  loc.y/=1.+.53*motion*drift+.21*tail;
  float dist=length(loc);
  float mask=(1.-smoothstep(.87,1.08,dist))*smoothstep(.31,.54,noise.x);
  return vec3(loc*mask,mask);
}
void wetLayer(vec2 uv,vec3 ray,inout vec3 sum,inout float alpha){
  float amount=uSpray.x,age=uSpray.y;
  if(amount<.019)return;
  float waterline=.091*sin(uHour*5.+onPane.x*3.4)+.037*sin(uHour*7.+onPane.z*16.);
  float level=paneHeight-waterline;
  float under=(1.-smoothstep(-.06,.04,level))*uSpray.z;
  float sill=(1.-smoothstep(.025,.136,abs(level)))*uSpray.z;
  vec2 units=uv*vec2(uType<.5?1.86:uType<1.5?3.62:1.8,1.);
  float film=filmNoise(units*vec2(6.3,4.8)+vec2(.0,age*2.6));
  float fine=filmNoise((units+film*.063)*vec2(38.,15.)+vec2(.0,age*3.9));
  float surge=smoothstep(-.08,.22,age*4.-uv.y*.65+film*.23);
  float foam=surge*(1.-smoothstep(.049,.49,age-.127*uv.y-.231*film));
  foam*=.16+.63*film+.47*fine;
  float wet=amount*surge*(1.-under);
  vec3 large=beads(units,vec2(31.73),age,1.43,.782);
  vec3 small=beads(units,vec2(96.),age,.043,.94);
  vec3 drops=large+.78*small*(1.-large.z);
  float glint=pow(max(.0,dot(drops.xy,vec2(.49,.872))),4.);
  float lip=smoothstep(.55,.99,length(drops.xy));
  float shine=.16+.84*pow(max(.0,dot(ray,localSun)),8.);
  vec3 glimmer=mix(vec3(.45,.67,.83),vec3(1.28,.88,.51),shine);
  float edge=wet*(.47*drops.z+.47*lip);
  float air=wet*(.031+.51*foam);
  sum+=glimmer*wet*(1.86*glint+.15*lip)+edge*vec3(.011,.023,.035);
  sum+=air*mix(vec3(.067,.153,.191),vec3(.61,.72,.75),foam);
  alpha+=edge+air;
  if(under+sill>.0){
    vec3 bubbles=beads(units,vec2(46.),age,-.76,.77);
    float froth=smoothstep(.48,.92,length(bubbles.xy))*.38+sill*.6;
    float veil=under*(.84+.13*clamp(-level*2.,0.,1.))+.23*sill;
    sum=mix(sum,vec3(.008,.047,.059)*veil*(.36+film+.34*fine),under*.98);
    sum+=vec3(.118,.228,.235)*froth;
    alpha=mix(alpha,veil+.41*froth,under);
  }
}
`;

// A short burst of grit, glass powder and tiny reflecting chips, with the
// centre taken directly from the most recent chassis-local windshield hit.
export function chipSpray(body,ctx,impact){
  const random=rand(64233),count=111;
  const seed=new Float32Array(count*3);
  for(let i=0;i<seed.length;i++)seed[i]=random();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(seed,3));
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{point:{value:impact.point},uHour:ctx.uHour,chip:ctx.chip,scale:{value:1}},
    vertexShader:`
      uniform vec4 chip;
      uniform float uHour;
      uniform vec3 point;
      uniform float scale;
      varying vec4 vDebris;
      void main(){
        vec3 r=position;
        float t=max(.0,uHour-chip.z-.049*r.z);
        float phase=r.x*6.2831853;
        float speed=(.5+1.43*r.y)*(.34+.82*chip.w);
        float angle=phase+7.1*t*speed;
        vec3 pos=point;
        float flight=t/(1.+1.27*t);
        pos.x+=sin(phase)*flight*speed;
        pos.y+=flight*(cos(phase)*.68+.69)*speed-4.905*t*t;
        float interior=step(.684,r.z);
        pos.z+=mix(-.67,1.4,interior)*flight*speed;
        float glass=-1.20+.224*pos.x*pos.x+.81*(pos.y-1.054);
        if(interior<.5)pos.z=min(glass-.009,pos.z);
        float fade=(1.-smoothstep(.14,.48,t))*(.3+.7*r.y)*smoothstep(.94,1.1,pos.y);
        vDebris=vec4(cos(angle),sin(angle),fade,r.z);
        vec4 mv=modelViewMatrix*vec4(pos,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((1.+3.47*r.y*r.y)*scale/max(.35,-mv.z),1.,12.);
      }`,
    fragmentShader:`
      varying vec4 vDebris;
      void main(){
        vec2 local=mat2(vDebris.x,vDebris.y,-vDebris.y,vDebris.x)*(gl_PointCoord-.5);
        float grain=smoothstep(.11,.46,length(local));
        float glass=1.-smoothstep(.41,.54,abs(local.x)*1.65+abs(local.y)*.87);
        float amp=mix(glass,1.-grain,step(.684,vDebris.w));
        float flash=smoothstep(.43,.95,vDebris.x)*step(.2,vDebris.w);
        vec3 col=mix(vec3(.05,.031,.015),vec3(2.62,2.18,1.47),flash);
        gl_FragColor=vec4(col,vDebris.z*amp);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const points=new T.Points(geo,material);
  points.name='Fresh laminate grit';points.renderOrder=1018;points.frustumCulled=false;
  body.add(points);
  return (t,q)=>{
    const age=t-impact.last.z;
    points.visible=impact.last.w>0&&age>=0&&age<.532;
    material.uniforms.scale.value=q===2?1:.71;
  };
}
