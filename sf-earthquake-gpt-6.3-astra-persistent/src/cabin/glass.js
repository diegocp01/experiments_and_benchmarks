import * as T from 'three';
import {grid,mesh,V,mix,rand,clamp,TAU} from './shapes.js';
import {windshield,sideX,rearGlass} from './shell.js';
import {grimeTexture,impactField,refractionTile} from './laminate.js';
import {deformedGlass} from './bodywork.js';
import {seaSpray,wetShader,chipSpray} from './weather.js';

const vertex=`
#include <common>
#include <shadowmap_pars_vertex>
varying vec2 windowUV;
varying vec3 windowNormal;
varying vec3 onPane;
varying float paneHeight;
void main(){
  windowUV=uv;
  windowNormal=normal;
  onPane=position;
  vec3 transformedNormal=normalMatrix*normal;
  vec4 worldPosition=modelMatrix*vec4(position,1.);
  paneHeight=worldPosition.y;
  gl_Position=projectionMatrix*viewMatrix*worldPosition;
  #include <shadowmap_vertex>
}`;

const frag=`
#include <common>
#include <packing>
uniform bool receiveShadow;
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec2 windowUV;
varying vec3 windowNormal;
varying vec3 onPane;
uniform float uType;
uniform float uHour;
uniform float uDamage;
uniform vec2 uDeposit;
uniform vec3 localEye;
uniform vec3 localSun;
uniform sampler2D weathering;
uniform sampler2D chips;
uniform sampler2D splinter;
uniform sampler2D behind;
uniform vec4 chip;
uniform vec4 tile;
uniform vec3 leftCrack;
uniform vec3 rightCrack;
${wetShader}

float band(float dist,float radius,float soft){
  return 1.-smoothstep(radius-soft,radius+soft,abs(dist));
}
// Intersect the reflected viewing ray with the dark stitched dash top. The
// cowl, air outlets, speaker frame and instrument brow are registered to
// their physical x,z positions, so the glass carries a little moving parallax.
vec4 ghost(vec3 ray){
  float k=(1.091-onPane.y)/min(-.001,ray.y);
  vec3 q=onPane+ray*k;
  vec2 uv=q.xz;
  float brow=1.-smoothstep(.133,.30,abs(uv.x+.409));
  float front=-1.219+.186*uv.x*uv.x;
  float back=-.764+.047*uv.x*uv.x+.044*brow;
  float mask=smoothstep(front-.018,front+.084,uv.y)*(1.-smoothstep(back-.033,back+.029,uv.y));
  mask*=1.-smoothstep(.82,.925,abs(uv.x));
  float defrost=band(uv.y+1.125-.102*abs(uv.x),.022,.009)*band(abs(uv.x)-.350,.251,.011);
  float speaker=band(uv.x-.095,.185,.009)*band(uv.y+.942,.066,.011);
  float seam=band(uv.y-back+.029,.003,.009);
  float weight=clamp(.023+.063*speaker+.089*defrost+.081*seam+.035*brow,0.,1.);
  vec3 panel=mix(vec3(.047,.046,.049),vec3(.010,.010,.014),max(speaker,defrost));
  panel+=seam*vec3(.28,.19,.12);
  return vec4(panel,mask*weight);
}
void main(){
  vec3 N=normalize(windowNormal),ray=normalize(onPane-localEye);
  float grazing=pow(1.-abs(dot(ray,N)),4.);
  float forward=max(0.,dot(ray,localSun));
  float sunny=getShadowMask();
  float against=pow(forward,13.);
  float light=against*sunny;
  vec3 gold=vec3(1.0,.587,.278);
  vec3 warm=vec3(1.42,.72,.323);
  vec2 uv=windowUV;
  vec3 grime=texture2D(weathering,uv).rgb;
  float grit=grime.r;
  float smoke=grime.g;
  vec3 sum=vec3(0.);
  float alpha=.0,fracture=0.;
  vec2 bend=vec2(0.);
  if(uType<.5) {
    vec4 dash=ghost(reflect(ray,N));
    sum+=dash.rgb*dash.a;
    alpha+=dash.a;
    float edgeDist=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
    float frit=1.-smoothstep(.004,.018,edgeDist);
    float sensor=max(abs(uv.x-.515)*2.-.098,abs(uv.y-.946)-.112);
    float width=min(edgeDist,sensor);
    vec2 cells=uv*vec2(356.,183.);
    // A dot smaller than a screen pixel should fade into its mean area.
    // Derive the footprint before offsetting alternate rows of ceramic ink.
    float footprint=length(fwidth(cells));
    if(width<.044){
      cells.x+=.5*mod(floor(cells.y),2.);
      float dots=length(fract(cells)-.5);
      float radius=.325*(1.-smoothstep(.01,.044,width));
      float feather=clamp(.57*footprint,.047,.42);
      float ink=1.-smoothstep(radius-feather,radius+feather,dots);
      float resolved=smoothstep(.31,1.02,radius/max(footprint,.001))*(1.-smoothstep(.23,.68,footprint));
      ink=mix(radius*radius*3.14159,ink,resolved);
      frit=max(frit,max(ink*.78,1.-smoothstep(-.001,.006,sensor)));
    }
    float gradient=smoothstep(.65,1.,uv.y);
    float shade=.014+grazing*.21+gradient*.116+frit*.89;
    sum+=vec3(.018,.030,.031)*shade*(1.-frit);
    alpha+=shade;
    // Aggregate adheres preferentially in the corners and against the
    // lower seal. Preserve the area swept by the driver's wiper.
    float edge=smoothstep(.57,1.22,length((uv-vec2(.317,.375))/vec2(.344,.359)));
    float load=mix(uDeposit.x,uDeposit.y,smoothstep(.176,.84,uv.x));
    float dustLoad=grime.b*(.025+uDamage*(.54+.30*edge));
    float muck=(.036+uDamage*.31)*smoke+dustLoad;
    if(load>.001){
      // Grains travel up and out in the boundary layer. The stretched
      // atlas sample leaves streaks just above the wiper rest positions.
      vec2 flowUV=vec2(.92*uv.x-.058*(uv.x-.47)*(uv.y-.5)+.039,.27*uv.y+.391);
      vec3 slip=texture2D(weathering,flowUV).rgb;
      float seal=1.-smoothstep(.047,.256,edgeDist);
      float deposit=load*(.007+.993*edge)*(.87+.56*seal);
      float cake=.032+.74*smoke+.83*grime.b+.42*grit;
      cake+=.49*slip.g+.52*slip.b+.21*slip.r;
      muck+=min(.71,deposit*cake);
    }
    sum+=mix(vec3(.15,.113,.081),vec3(.72,.416,.184),light)*muck;
    alpha+=muck;
    float weather=grit*(.045+uDamage*.18+light*1.55)+light*(smoke*.51+.035);
    sum+=weather*mix(vec3(.72,.804,.90),warm,forward);
    alpha+=weather;
    float flash=pow(forward,87.)*sunny;
    sum+=warm*.088*flash;
    alpha+=.059*flash;
    if(chip.w>0.) {
      vec3 cuts=texture2D(chips,uv).rgb;
      vec2 d=(uv-chip.xy)*vec2(2.,1.);
      float dist=length(d);
      float kick=clamp(1.-(uHour-chip.z)*4.,0.,1.)*exp(-dist*25.);
      float edge=cuts.r,dark=cuts.b;
      float shatter=cuts.g;
      float phase=onPane.x*50.+onPane.y*79.+ray.x*3.;
      float sparkle=pow(max(0.,cos(phase+sin(phase*3.31))),5.);
      float glint=clamp(.74+sunny*.48*sparkle+.33*light+kick,0.,1.58);
      float fractureShade=min(.89,.98*dark+.17*shatter);
      sum+=vec3(.018,.022,.026)*fractureShade;
      alpha+=fractureShade;
      float bright=edge*(.75+glint*.52)+.56*shatter+kick*.11;
      sum+=mix(vec3(.45,.625,.771),vec3(1.61,1.12,.57),.14+.75*light)*bright*glint;
      alpha+=bright*.76;
      fracture=clamp(.65*shatter+.33*edge,0.,.75);
      vec2 radial=normalize(d+vec2(.0001));
      float cutAngle=floor(atan(d.y,d.x)*3.)+.1;
      vec2 facet=vec2(sin(cutAngle*72.2),cos(cutAngle*3.4));
      bend=radial*(1.8+4.*shatter)+facet*shatter*6.+vec2(1.5,-1.5)*(edge-dark);
    }
  } else {
    float roof=step(2.5,uType);
    float hatch=step(1.5,uType)*(1.-roof);
    float banding=band(fract(uv.y*13.)-.5,.006,.014)*hatch;
    float shade=mix(.028,.16,roof)+.088*hatch+grazing*.21+.37*banding;
    alpha+=shade;
    sum+=mix(vec3(.011,.034,.041),vec3(.226,.104,.051),banding)*shade;
    float residue=onPane.x<0.?uDeposit.x:uDeposit.y;
    float dust=grit*(.12+light*1.8)+smoke*.047+grime.b*uDamage*.52;
    dust+=residue*(.013+.71*grime.b+.355*smoke+.25*grit);
    sum+=dust*mix(vec3(.15,.16,.158),warm,against);
    alpha+=dust;
    if(uType<1.5){
      vec3 dent=onPane.x<0.?leftCrack:rightCrack;
      vec2 distanceOnPane=(onPane.zy-dent.xy)/(.30+.77*dent.z);
      if(dent.z>.0&&max(abs(distanceOnPane.x),abs(distanceOnPane.y))<.5){
        vec3 q=texture2D(splinter,distanceOnPane+.5).rgb;
        float weight=smoothstep(.13,.94,dent.z)*(1.-smoothstep(.32,.5,length(distanceOnPane)));
        float glint=weight*(q.r+.6*q.g);
        float lip=weight*q.b;
        sum+=mix(vec3(.52,.769,.921),warm,.18+light*.79)*glint+.022*lip;
        alpha+=min(.93,glint+.72*lip);
      }
    }
  }
  wetLayer(uv,ray,sum,alpha);
  vec3 col=sum/max(alpha,.00001);
  gl_FragColor=vec4(col,min(.96,alpha));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  if(fracture>.025&&tile.z>0.) {
    vec2 pos=(gl_FragCoord.xy-tile.xy)*tile.zw;
    float g=smoothstep(.0,.07,min(min(pos.x,1.-pos.x),min(pos.y,1.-pos.y)));
    if(g>0.) {
      vec3 transmitted=texture2D(behind,pos+bend*tile.zw).rgb;
      gl_FragColor.rgb=mix(gl_FragColor.rgb,transmitted,fracture*g);
    }
  }
}`;

function motes(body,ctx) {
  const n=286,p=[],phase=[],r=rand(77);
  for(let i=0;i<n;i++) {
    p.push(mix(-.78,.78,r()),mix(.9,1.637,r()),mix(-.91,1.467,r()));
    phase.push(TAU*r(),.16+r()*.99,.14+r()*.65);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('seed',new T.Float32BufferAttribute(phase,3));
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.lights),...ctx};
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,lights:true,uniforms,blending:T.AdditiveBlending,
    vertexShader:`
      #include <common>
      #include <shadowmap_pars_vertex>
      uniform float uHour;
      uniform float uShake;
      uniform vec3 localEye;
      uniform vec3 localSun;
      uniform mat4 cabSunClip;
      uniform highp sampler2DShadow cabSunDepth;
      attribute vec3 seed;
      varying float value;
      void main(){
        vec3 p=position;
        float t=uHour*.59+seed.x;
        p.x+=.032*sin(t*1.7)+uShake*.038*sin(t*7.1);
        p.y+=.051*sin(t)+uShake*.036*cos(t*6.9);
        p.z+=.043*cos(t*1.4)+uShake*.023*cos(t*8.2);
        vec3 shadow=(cabSunClip*vec4(p,1.)).xyz*.5+.5;
        float lit=texture(cabSunDepth,shadow);
        vec3 v=p-localEye;
        float d=length(v);
        float a=max(0.,dot(v/max(.01,d),localSun));
        value=lit*(.055+.27*pow(a,4.)+.17*uShake)*seed.y*smoothstep(.08,.29,d);
        vec4 worldPosition=modelMatrix*vec4(p,1.);
        vec3 transformedNormal=vec3(0.,1.,0.);
        gl_Position=projectionMatrix*viewMatrix*worldPosition;
        gl_PointSize=clamp(seed.z*2./max(d,.12),1.9,7.2);
        #include <shadowmap_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <packing>
      uniform bool receiveShadow;
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      varying float value;
      void main(){
        float falloff=1.-smoothstep(.05,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,.805,.559,falloff*value*getShadowMask());
      }`});
  const dust=new T.Points(g,m);dust.frustumCulled=false;dust.renderOrder=1020;dust.receiveShadow=true;
  body.add(dust);return dust;
}

export function windows({scene,car,body,light,splinter,deposit}){
  const impact=impactField(),tile=refractionTile();
  const wet=seaSpray();
  const eye=V(),sun=V(),inverse=new T.Matrix4(),directional=scene.children.find(m=>m.isDirectionalLight);
  const ctx={localSun:{value:sun},localEye:{value:eye},uHour:{value:0},uShake:{value:0},uDamage:{value:0},
    weathering:{value:grimeTexture()},chips:{value:impact.texture},chip:{value:impact.last},uDeposit:deposit,
    behind:{value:tile.texture},tile:{value:tile.rect},splinter:{value:splinter},
    leftCrack:{value:V()},rightCrack:{value:V()},uSpray:{value:wet.state}};
  // Exterior views use the very same fracture and grime atlases. Each
  // camera refreshes the shared field only while it can see the glass.
  car.userData.laminate={weathering:ctx.weathering.value,chips:impact.texture,refresh:impact.update};
  const make=(geometry,type)=>{
    const uniforms={...T.UniformsUtils.clone(T.UniformsLib.lights),...ctx,uType:{value:type}};
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,lights:true,side:T.DoubleSide,uniforms,vertexShader:vertex,fragmentShader:frag});
    m.forceSinglePass=true;
    const pane=mesh(body,geometry,m);pane.name=['Laminated windscreen','Side glass','Heated rear window','Panoramic roof'][type];
    pane.receiveShadow=true;pane.renderOrder=1010;
    return pane;
  };
  const front=make(grid(36,14,windshield),0);
  for(const s of [-1,1])make(grid(14,4,(u,v)=>{
    const y=1.045+.673*v;
    const z=mix(mix(-1.009,-.489,v),mix(2.136,1.81,v),u);
    return [s*sideX(y),y,z];
  }),1);
  make(grid(16,8,rearGlass),2);
  make(grid(8,9,(u,v)=>[(u*2-1)*.63,1.763-.017*(u*2-1)**2,mix(-.388,1.344,v)]),3);
  const dust=motes(body,{...ctx,...light}),fresh=chipSpray(body,ctx,impact);
  let count=0,quality=2;
  front.onBeforeRender=(renderer,scene,camera)=>{
    if(!count){tile.rect.z=0;tile.info.mode='none';}
    else tile.copy(renderer,camera,front,impact.point,quality);
  };
  function update(state){
    const {time:t,player:p,camera,quality:q}=state;
    quality=q;
    inverse.copy(car.matrixWorld).invert();
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse);
    if(directional)sun.copy(directional.position).sub(directional.target.position).transformDirection(inverse);
    else sun.set(.78,.163,-.94).normalize();
    ctx.uHour.value=t;ctx.uShake.value=p.quake||0;
    ctx.uDamage.value=clamp((p.glass||0)*.83+.22*(p.damage||0));
    for(const side of [-1,1]){
      const d=deformedGlass(p,side),v=side<0?ctx.leftCrack.value:ctx.rightCrack.value;
      if(d)v.set(d.z,d.y,d.power);else v.set(0,0,0);
    }
    count=impact.update(p,t);dust.visible=q>0&&!p.wet;wet.update(state);fresh(t,q);
  }
  update.inspect=()=>({strikes:count,last:impact.last.toArray(),spray:wet.state.toArray(),dust:ctx.uDeposit.value.toArray(),refraction:{...tile.info}});
  return update;
}
