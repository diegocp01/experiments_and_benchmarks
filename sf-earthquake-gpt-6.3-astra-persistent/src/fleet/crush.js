import * as T from 'three';
import {clamp} from './form.js';
import {VEHICLE_SPECS} from './specs.js';

// One row per damaged car. Packing local contacts rather than a mutable
// "damaged model" means a paused/replayed frame reproduces every dent.
const CONTACTS=5, GLASS=5, STRIDE=CONTACTS+GLASS+2, LIMIT=768;
export function plasticity(){
  const data=new Float32Array(4*STRIDE*LIMIT);
  const map=new T.DataTexture(data,STRIDE,LIMIT,T.RGBAFormat,T.FloatType);
  map.needsUpdate=true;
  let cursor=1;
  const strongest=Array(CONTACTS);
  function row(a){
    if(!a.damage&&!a.dents?.length&&!a.glass&&!a.crushF&&!a.crushB)return 0;
    if(cursor>=LIMIT)return 0;
    const n=cursor++;
    const off=n*STRIDE*4;
    data.fill(0,off,off+4*STRIDE);
    strongest.fill(null);
    for(const d of a.dents||[]){
      let j=CONTACTS-1;
      if(d.power<=(strongest[j]?.power||0))continue;
      while(j>0&&d.power>(strongest[j-1]?.power||0)){strongest[j]=strongest[j-1];j--}
      strongest[j]=d;
    }
    if(!strongest[0]&&a.damage)strongest[0]={x:a.hitX||0,y:a.hitY??.689,z:a.hitZ||-(a.spec?.l||4.92)*.471,power:a.damage};
    for(let i=0;i<CONTACTS&&strongest[i];i++){
      const d=strongest[i],j=off+4*i;
      data[j]=d.x||0;data[j+1]=d.y??.689;data[j+2]=d.z||0;data[j+3]=clamp(d.power||0);
    }
    if(!a.id&&a.shards){
      for(let i=0;i<GLASS&&i<a.shards.length;i++){
        const d=a.shards[a.shards.length-1-i],j=off+4*(CONTACTS+i);
        data[j]=d.x||0;data[j+1]=d.y??1.39;data[j+2]=d.z??-1;data[j+3]=clamp(d.power||0);
      }
    }
    const profile=a.spec||VEHICLE_SPECS[a.kind];
    const hull=off+4*(STRIDE-2);
    data[hull]=a.crushF||0;data[hull+1]=a.crushB||0;
    data[hull+2]=profile.l*.5;data[hull+3]=profile.w*.5;
    if(a.wheels)for(let i=0;i<4;i++)data[off+4*(STRIDE-1)+i]=a.wheels[i]?.damage||0;
    return n;
  }
  function start(){cursor=1}
  function commit(){if(cursor>1)map.needsUpdate=true}
  return {row,start,commit,uniform:{value:map},dispose(){map.dispose()}};
}

// LED flare sprites and their geometric emitters fail together.
export function lampHealth(a,x,y,z){
  if(!(a.damage>0))return 1;
  let peak=0;
  if(a.dents?.length){
    for(const d of a.dents){
      const distance=Math.hypot(d.x-x,(d.y??.689)-y,(d.z||0)-z);
      peak=Math.max(peak,(1-clamp((distance-.07)/(.657+.673*d.power)))*d.power);
    }
  }else{
    const distance=Math.hypot((a.hitX||0)-x,(a.hitY??.689)-y,(a.hitZ||-(a.spec?.l||4.92)*.471)-z);
    peak=(1-clamp((distance-.07)/(.657+.673*a.damage)))*a.damage;
  }
  return a.id===0&&z< -1.89?1-clamp((peak-.211)/.388):1-clamp((peak-.118)/.296);
}

export const crushPars=/* glsl */`
#ifdef FLEET_RIG
uniform highp sampler2D fleetDents;
varying vec4 vInjury;
varying vec3 vAnchor;
#endif
`;
export const crushVertex=/* glsl */`
  if(flags.y>.5&&rig<19.5&&!(rig>5.5&&rig<16.)){
    float severity=0.,loadSum=0.,ridgeLift=0.;
    float abrasion=0.,rupture=0.;
    bool tempered=(panels.x==47.||panels.x==48.)&&abs(pivot.x)>.2;
    vec3 push=vec3(0.),ripple=vec3(0.);
    vec3 local=position;
    if((rig>.5&&rig<4.5)||rig==16.)local=pivot;
    if(panels.x==40.)local.y+=.027;
    for(int cell=0;cell<${CONTACTS};cell++){
      vec4 h=texelFetch(fleetDents,ivec2(cell,int(flags.y+.5)),0);
      if(h.w<=0.)break;
      vec3 d=local-h.xyz;
      float stride=dot(d,d);
      if(stride>6.76)continue;
      float energy=pow(h.w,.758);
      if(tempered){
        float radius=.632+.542*energy;
        float wave=1.-smoothstep(.061,radius,length((pivot-h.xyz)*vec3(1.074,1.183,1.)));
        rupture=max(rupture,wave*h.w);
      }
      float roof=smoothstep(1.22,1.736,h.y);
      float nose=smoothstep(1.28,2.367,abs(h.z));
      vec3 axis=normalize(vec3(h.x*(1.081-.673*nose),.042+2.968*roof,h.z*(.059+.446*nose)));
      float depth=dot(d,axis);
      vec3 across=d-axis*depth;
      float armour=1.-smoothstep(1.19,1.994,abs(h.z));
      float limit=.371+energy*.953;
      float radius=length(across)/limit;
      float depthT=abs(depth)/(.319+energy*.944);
      float envelope=(1.-smoothstep(.022,1.361,radius))*(1.-smoothstep(.174,1.23,depthT));
      float impulse=energy*envelope;
      loadSum+=impulse;
      float scuff=h.w*(1.-smoothstep(.081,.787+energy*.851,sqrt(stride)));
      if(impulse>severity){vAnchor=h.xyz;severity=impulse;}
      abrasion=max(abrasion,scuff);
      float accordion=dot(across,vec3(23.73,7.15,12.14))+depth*8.5+seed;
      float fold=sin(accordion)*.61+.39*cos(16.13*d.y-6.91*d.z+15.31*d.x);
      float crown=.052*sin(12.12*depth+4.16*radius)+.025*fold;
      float cabin=armour*(1.-roof);
      float crush=(.201+.339*energy)*impulse*(1.-.524*cabin);
      if(rig>.5&&rig<4.5)crush*=.456;
      if(panels.x==39.)crush*=.878;
      bool bonnet=panels.x==37.||panels.x==40.||panels.x==44.;
      if(bonnet&&seed<.5){
        // The player's hood is visible from both the cockpit and chase
        // cameras. Use the same pressure rings as cabin/bodywork.js here.
        if(h.z<-.87){
          float limit=.56+.59*h.w;
          float radial=length(d.xz*vec2(1.15,.9));
          float cover=(1.-smoothstep(0.,limit,radial))*(1.-smoothstep(-1.35,-1.04,local.z));
          float phase=radial+(sin(23.*local.x+4.*local.z)-.55*cos(13.*local.z-8.*local.x))*.022;
          float a=phase/(.129+h.w*.043);
          float b=(phase-.302)/.118;
          float y=-.175*exp(-a*a)+.192*exp(-b*b)+cos(phase*41.)*.034+sin(15.*d.z+44.*d.x)*.007;
          push+=h.w*cover*vec3(-clamp(h.x,-1.,1.)*.094,y,.235-.069*cos(phase*14.));
          push=clamp(push,vec3(-.141,-.224,-.133),vec3(.141,.211,.275));
          ripple+=cover*h.w*vec3(fold,.1,cos(phase*27.));
        }
        continue;
      }
      if(bonnet&&h.z< -1.57){
        // Longitudinal compression has nowhere to go between the latch and
        // the hinges. Form a pair of asymmetric ridges and release the lip.
        float acrossCar=abs(position.x-h.x);
        float area=(1.-smoothstep(.04,.516+1.438*energy,acrossCar))*smoothstep(.124,.856,h.w);
        float hinge=1.-smoothstep(.656,.994,panels.w);
        float release=smoothstep(.381,.866,h.w);
        float ridge=.377+.233*abs(position.x-h.x)+.053*sin(seed*2.386);
        float slope=max(0.,1.-abs(panels.w-ridge)*2.973);
        float valley=max(0.,1.-abs(panels.w-ridge+.141)*7.397);
        float lift=(.271*slope-.054*valley+.091*release+.017*fold)*hinge*area;
        ridgeLift=max(ridgeLift,lift);
        push.x+=sign(h.x)*area*hinge*(.091*release+.029*fold);
        push.z+=area*hinge*.062;
        crush*=.804*hinge;
        ripple+=area*hinge*vec3(fold,.168,sign(panels.w-ridge)*1.346);
      }
      push-=axis*crush;
      push+=normalize(across+vec3(.0002))*impulse*(.031+.013*fold);
      if(rig<.5||rig>4.5){
        float stiffness=panels.x==39.?.132:bonnet?.41:1.;
        vec3 flap=vec3(.029*fold,crown,.028*fold)*impulse*(1.-.585*cabin)*stiffness;
        flap.y+=impulse*.071*smoothstep(.48,.958,position.y)*(1.-roof)*(1.-cabin)*stiffness;
        push+=flap;
        ripple+=stiffness*impulse*vec3(sin(accordion*.627),cos(accordion),sin(11.4*d.x-19.1*d.y));
      }
    }
    // Several overlapping contacts share the same crush allowance. Folding
    // two corners cannot lift the same lid twice or erase the engine bay.
    bool playerLid=seed<.5&&(panels.x==37.||panels.x==40.||panels.x==44.);
    if(!playerLid&&loadSum>severity){
      float share=mix(.161,1.,severity/max(loadSum,.0001));
      push*=share;
      ripple*=share;
    }
    push.y+=ridgeLift;
    // Keep the lip of each damaged end inside the shortened collision
    // envelope. The local dent remains deeper at the actual contact patch.
    vec4 hull=texelFetch(fleetDents,ivec2(${STRIDE-2},int(flags.y+.5)),0);
    if(hull.z<1.12)push*=.318;
    float shortened=local.z<0.?hull.x:hull.y;
    if(shortened>.0){
      float depth=hull.z-abs(local.z);
      float setback=shortened*(1.-smoothstep(.039,.971,depth));
      push.z=-sign(local.z)*max(-sign(local.z)*push.z,setback);
    }
    float reach=length(push);
    push*=min(reach,.821)/max(.0001,reach);
    if(rig>.5&&rig<4.5){
      push.y=0.;
      hub+=push;
    }
    p+=push;
    if(abs(position.x)>.655&&abs(position.z)<1.445&&abs(vAnchor.z)<1.846&&rig<.5){
      p.x=sign(position.x)*max(.764*abs(position.x),abs(p.x));
    }
    n=normalize(n+ripple*.237);
    if(tempered){
      vec3 rnd=fract(pivot*vec3(96.503,83.517,122.029)+seed*.749);
      float chip=fract((rnd.x+rnd.y+.192)*(rnd.z+.422)*73.113);
      float separation=smoothstep(.311,.758,rupture);
      if(chip<smoothstep(.502,.824,rupture)*.891){
        p=pivot+vec3(.0,-.038,.0);return;
      }
      if(separation>.0){
        // Leave splinters at the channel and tilt the surviving flakes. The
        // glass particles leaving the door are part of the debris solver.
        vec3 arm=position-pivot;
        mat2 tip=spin((rnd.x-.5)*separation*1.713);
        mat2 shear=spin((chip-.5)*separation*1.867);
        arm.xy=tip*arm.xy;arm.zx=shear*arm.zx;
        n.xy=tip*n.xy;n.zx=shear*n.zx;
        p+=arm*(1.-.149*separation)-(position-pivot);
        p.x+=sign(pivot.x)*(rnd.y-.56)*separation*.107;
        p.y-=.047*chip*separation;
      }
      vInjury.zw=vec2(rupture,chip);
    }
    if(rig>.5&&rig<4.5&&severity>.146){
      float folded=smoothstep(.214,.527,severity);
      mat2 bend=spin(sign(pivot.x)*(.651*severity+.241*folded));
      p.xy=bend*(p.xy-hub.xy)+hub.xy;
      n.xy=bend*n.xy;
      mat2 toe=spin(sign(pivot.x)*smoothstep(.152,.673,severity)*.722);
      p.zx=toe*(p.zx-hub.zx)+hub.zx;n.zx=toe*n.zx;
    }
    if(rig>.5&&rig<4.5){
      float repair=texelFetch(fleetDents,ivec2(${STRIDE-1},int(flags.y+.5)),0)[int(rig-.5)];
      float jam=smoothstep(.126,.888,repair);
      p.x+=sign(pivot.x)*jam*.014*sin(travel.y+rig);
      if(panels.x==27.){
        // Contact solver lowers the axle by 42 mm for a deflated tyre.
        // The bead stays on the wheel while the casing folds at the road.
        float road=rise+.042*repair;
        float bead=1.-smoothstep(.008,.129,p.y-road);
        float tread=smoothstep(.702*pivot.y,pivot.y,length(position.yz-pivot.yz));
        p.yz-=normalize(p.yz-hub.yz+vec2(.00001))*jam*tread*(.016+.013*sin(39.*position.z));
        p.x+=sign(position.x-pivot.x)*jam*bead*(.043+.017*sin(position.z*45.));
        p.y=max(p.y,road);
      }
    }
    if(panels.x==30.||panels.x==31.){
      float freeEnd=smoothstep(.143,.794,severity);
      if(panels.x==30.)freeEnd*=1.-smoothstep(.113,.375,panels.w);
      float loosened=seed<.5?.64:1.;
      p.z+=sign(position.z)*freeEnd*.146*loosened;
      p.x+=freeEnd*sign(position.x)*.094*loosened;
      p.y-=freeEnd*(.142+.052*sin(6.089*position.x+13.98*fleetTime)*springs.w)*loosened;
    }
    if(rig<.5&&abs(vAnchor.z)>1.813&&abs(local.z)>1.801&&local.y<.71&&
        panels.x!=39.&&panels.x!=37.&&panels.x!=40.){
      // Once a corner tears, the apron turns about the last surviving
      // attachment below the lamp and sweeps out over the wheel arch.
      float joint=1.-smoothstep(.197,.669,local.y);
      float edge=smoothstep(.421,.878,abs(local.x));
      float hinge=smoothstep(.281,.832,abs(vAnchor.x))*smoothstep(.287,.719,severity);
      float peel=hinge*joint*edge*(seed<.5?.644:1.);
      p.x+=sign(local.x)*peel*.191;
      p.z+=sign(local.z)*peel*.204;
      p.y-=peel*(.117+.043*springs.w*sin(12.83*fleetTime+.67*local.z));
    }
    if(rig==18.){
      p.y-=.172*smoothstep(.126,.547,severity);
      p.z+=.131*smoothstep(.154,.673,severity);
    }
    if(rig==16.){
      float slip=smoothstep(.114,.739,severity);
      mat2 bent=spin(sign(vAnchor.x+.01)*slip*.46);
      vec3 rest=position-pivot;
      vec2 delta=bent*rest.xy-rest.xy;
      p.xy+=delta;
      n.xy=bent*n.xy;
      p.z+=sign(position.z)*slip*.074;
      p.y-=slip*.058;
    }
    vInjury.xy=vec2(severity,abrasion);
  }
`;
export const crushFragmentPars=/* glsl */`
#ifdef FLEET_RIG
varying vec4 vInjury;
varying vec3 vAnchor;
uniform highp sampler2D fleetDents;
float scratchNoise(vec2 uv){
  vec2 p=floor(uv),t=fract(uv);t=t*t*(3.-2.*t);
  return mix(mix(surfaceNoise(p),surfaceNoise(p+vec2(1.,0.)),t.x),
             mix(surfaceNoise(p+vec2(0.,1.)),surfaceNoise(p+vec2(1.)),t.x),t.y);
}
vec2 glassGranules(vec2 uv){
  vec2 c=floor(uv),p=fract(uv);
  vec2 nearEdge=vec2(9.);
  float shard=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 tile=vec2(float(i),float(j));
    float seed=surfaceNoise(c+tile);
    vec2 site=vec2(seed,fract(seed*17.567))*.873+.062;
    vec2 q=tile+site-p;
    float d=dot(q,q);
    if(d<nearEdge.x){nearEdge=vec2(d,nearEdge.x);shard=seed;}
    else nearEdge.y=min(d,nearEdge.y);
  }
  float edge=1.-smoothstep(.001,.092,sqrt(nearEdge.y)-sqrt(nearEdge.x));
  return vec2(edge,shard);
}
float fissure(vec2 q,float spread){
  float r=length(q);
  float a=atan(q.y,q.x);
  float ripple=(scratchNoise(q*66.)-.5)*.019;
  float radial=(a*1.90986)+ripple/max(.045,r)+.21*sin(a*3.-r*2.);
  float line=abs(fract(radial)-.5)*r;
  float aa=clamp(fwidth(line),.00072,.0078);
  float beam=1.-smoothstep(.001,.001+aa,line);
  float offset=surfaceNoise(vec2(floor(radial),1.12));
  float rings=abs(fract((r+ripple)*29.-offset)-.5);
  float crossCrack=1.-smoothstep(.011,.085+min(.32,fwidth(rings)),rings);
  float radius=(.027+.532*spread)*(.517+.579*offset);
  float fan=1.-smoothstep(.021,radius+.026,r);
  float scatter=1.-smoothstep(.015,radius*.512+.017,r);
  return max(max(beam*fan,crossCrack*scatter*.711),
             (1.-smoothstep(.004,.025,r))*scratchNoise(q*414.));
}
#endif
`;
export const crushPigment=/* glsl */`
#ifdef FLEET_RIG
  float dent=vInjury.x,scrape=vInjury.y;
  float glassBreak=0.,flake=0.;
  if(dent>.019||scrape>.008){
    vec3 d=vLocal-vAnchor;
    bool endcap=abs(vAnchor.z)>1.785;
    vec2 plane=vec2(endcap?d.x:d.z,d.y);
    if(vAnchor.y>1.458)plane=d.xz;
    float noise=surfaceNoise(floor(plane*396.));
    bool emitter=key==7.||key==8.||key==9.||key==10.||key==17.||key==20.||key==22.||key==29.||key==33.;
    #ifdef FLEET_DETAIL
    bool frontCorner=vAnchor.z< -1.941&&vLocal.z< -1.923;
    bool backCorner=vAnchor.z>1.961&&vLocal.z>1.944&&abs(vLocal.x)>.38;
    if((frontCorner||backCorner)&&scrape>.273&&vLocal.y<1.235&&
       (emitter||key==38.||key==49.||key==4.||key==26.||key==3.||
          key==2.||key==1.||key==30.||key==31.)){
      float x=clamp(abs(vAnchor.x),.29,.779);
      float y=frontCorner?clamp(vAnchor.y,.656,.876):clamp(vAnchor.y+.119,.853,1.013);
      float fracture=smoothstep(frontCorner?.287:.424,.837,scrape);
      float split=smoothstep(.469,.789,scrape)*smoothstep(.354,.774,x);
      vec2 delta=vec2(abs(vLocal.x)-x,vLocal.y-y+.027*split);
      delta.y+=delta.x*(frontCorner?.214:-.115);
      vec2 span=frontCorner?vec2(.218+.086*split,.104+.087*split):vec2(.131,.041+.024*split);
      vec2 rel=abs(delta)/span;
      float notch=length(rel);
      float rough=scratchNoise(vLocal.xy*vec2(21.91,37.14))-.5;
      float rip=notch+.337*rough+.138*(scratchNoise(vLocal.xy*78.)-.5);
      float cut=fracture;
      if(key==38.&&uvCar.y>.963||backCorner&&vLocal.y>1.104)cut=0.;
      if(cut>.001&&rip<cut)discard;
      if(rip<cut+.048)albedo=mix(albedo,vec3(.131,.136,.142),fracture);
    }
    #endif
    if(emitter){
      float breakage=smoothstep(.087,.406,scrape+.082*noise);
      if(seed<.5&&vLocal.z< -1.89&&(key==7.||key==17.))breakage=smoothstep(.215,.622,scrape+.032*noise);
      float cuts=fissure(plane*.83,clamp(.26+dent,0.,1.));
      albedo=mix(albedo,vec3(.017,.015,.018)+vec3(.071)*noise,breakage*.932);
      lightInk*=1.-breakage;
      albedo+=vec3(cuts)*.211;
      gloss=mix(gloss,.717,breakage);
    }else if(key==1.||key==30.||key==31.||key==4.||key==3.||key==11.||key==32.||key==37.||key==38.||key==26.){
      float scrapeDir=endcap?-.149:.193;
      vec2 st=vec2(plane.x,plane.y+scrapeDir*plane.x+.029*sin(plane.x*7.46));
      float band=1.-smoothstep(.041,.279,abs(st.y+.063*sin(st.x*3.127)));
      float scratch=scratchNoise(st*vec2(7.3,154.));
      float drip=scratchNoise(st*vec2(21.,82.));
      float powder=smoothstep(.042,.226,scrape)*(.014+.054*noise);
      float clear=smoothstep(.547,.896,scratch+.221*drip+.112*scrape)*smoothstep(.089,.661,scrape)*(.11+.814*band);
      float bare=smoothstep(.826,.974,scratch+.082*noise+.064*scrape)*smoothstep(.073,.371,scrape)*(.037+.722*band);
      float tear=smoothstep(.381,.776,dent)*smoothstep(.811,.981,drip+.073*noise);
      albedo=mix(albedo,vec3(.369,.289,.207),powder);
      albedo=mix(albedo,vec3(.057,.053,.052),clear);
      albedo=mix(albedo,vec3(.366,.327,.286),bare);
      albedo=mix(albedo,vec3(.011,.012,.014),tear);
      metal=mix(metal,.633,bare);
      gloss=mix(gloss,.736,clamp(.43*dent+clear,0.,1.));
    }
  }
  if(key==5.||key==24.||key==45.||key==47.||key==48.){
    bool sideLite=key==47.||key==48.;
    float front=vLocal.z<-.394&&abs(vLocal.x)<.803?1.:0.;
    if(key==5.&&seed<.5)front=1.;
    if(sideLite)front=0.;
    float intensity=clamp(max(damage*.146+scrape*.821+dent*.713,vInjury.z*front),0.,1.);
    #ifdef FLEET_DETAIL
    if(sideLite)intensity=clamp(.112*damage+vInjury.z*1.327,0.,1.);
    #endif
    if(intensity>.127){
      float paneSeed=seed+step(.0,vLocal.x)*.179+key*.037;
      float anchorX=clamp(vAnchor.x,-.61,.61);
      float anchorY=clamp(vAnchor.y,1.236,1.489);
      vec2 center=vec2(.27+.475*fract(seed*.714+.68),.19+.541*fract(seed*.532+.357));
      vec2 q=(uvCar-center)*vec2(1.479,1.);
      if(dent>.001||scrape>.001){
        q=vec2(sideLite?vLocal.z-vAnchor.z:vLocal.x-anchorX,vLocal.y-anchorY);
        q.y+=.048*cos(paneSeed*29.761);
      }
      float line=fissure(q,intensity);
      if(intensity>.392)line=max(line,fissure(q+vec2(-.27*sign(vAnchor.x+.016),-.106),intensity-.169));
      if(seed<.5&&front>.5&&vFlags.y>.5){
        #if defined(FLEET_DETAIL) && defined(FLEET_WINDOW)
        if(fleetHasLaminate>.5&&key==5.){
          vec3 cuts=texture2D(fleetChips,frontPane(uvCar)).rgb;
          float dark=min(.89,cuts.b+.17*cuts.g);
          albedo=mix(albedo,vec3(.018,.022,.026),dark);
          line=clamp(1.29*cuts.r+.685*cuts.g,0.,1.);
          fouling=min(1.,fouling+dark*.541);
        }else
        #endif
        {
        float exact=0.,first=0.;
        for(int k=0;k<${GLASS};k++){
          vec4 hit=texelFetch(fleetDents,ivec2(k+${CONTACTS},int(vFlags.y+.5)),0);
          if(hit.w<=0.)break;
          first=1.;
          vec2 rel=(vLocal.xy-hit.xy)*vec2(1.,1.172);
          exact=max(exact,fissure(rel,clamp(.208+hit.w+intensity*.26,0.,1.)));
        }
        line=mix(line,exact,first);
        }
      }
      float hole=(.139*intensity+.021*scratchNoise(q*75.))*smoothstep(.539,.851,intensity);
      if(hole>.001&&length(q)<hole&&front<.5&&!sideLite)discard;
      if(sideLite&&intensity>.178){
        vec2 grain=glassGranules(vLocal.zy*38.4+vec2(11.713,4.391)*paneSeed);
        float fracture=smoothstep(.178,.793,intensity);
        float frost=fracture*(.14+.263*grain.y);
        line=max(line,grain.x*fracture*(.321+.512*grain.y));
        albedo+=vec3(.308,.395,.449)*frost;
        glassBreak=fracture;
        flake=.723*vInjury.w+.277*grain.y;
      }else{
        glassBreak=clamp((.579*line+.163*intensity)*intensity,0.,1.);
        flake=scratchNoise(q*127.);
      }
      float cloud=smoothstep(.164,.79,intensity)*(.21+.161*scratchNoise(q*12.));
      albedo=mix(albedo,vec3(.308,.298,.285),cloud);
      gloss+=.181*cloud;
      lightInk+=vec3(.736,.794,.849)*line;
    }
  }
#endif
`;
