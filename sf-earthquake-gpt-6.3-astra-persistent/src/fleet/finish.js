import * as T from 'three';
import {plasticity,crushPars,crushVertex,crushFragmentPars,crushPigment} from './crush.js';
import {coatInputs,clearcoatPars,clearcoatLighting} from './coat.js';
import {ankleMotion} from './gait.js';
import complexion from '../../public/fleet/skin.jpg';
// Embossing uses neutral height data. The tyre shader lights the raised
// edges, so the manufacturer's lettering stays the same rubber as the wall.
function mould(){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=128;
  const c=canvas.getContext('2d');
  c.fillStyle='#000';c.fillRect(0,0,2048,128);
  c.fillStyle='#ddd';c.textBaseline='middle';c.textAlign='center';
  for(const x of [0,1024]){
    c.font='italic 900 68px Helvetica';
    c.fillText(x?'TOURING':'B A Y L I N E',x+336,66,498);
    c.font='bold 24px Helvetica';c.fillText(x?'ALL SEASON    M+S':'R A D I A L',x+763,50);
    c.font='17px Helvetica';c.fillText(x?'TUBELESS   •   EXTRA LOAD':'STEEL BELTED    M+S',x+763,80);
    for(let j=0;j<8;j++)c.fillRect(x+904+j*12,40,3,54);
  }
  c.fillStyle='#949494';c.fillRect(0,13,2048,3);c.fillRect(0,117,2048,2);
  const tex=new T.CanvasTexture(canvas);
  tex.flipY=false;tex.wrapS=T.RepeatWrapping;tex.anisotropy=8;
  return tex;
}

function atlas(){
  // Sixty-four individual registrations, fictitious badges and delivery marks.
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=2048;
  const ctx=canvas.getContext('2d');
  const letter=i=>'ABCDEFGHJKLMNPRSTUVWXYZ'[i%23];
  for(let i=0;i<64;i++){
    const x=i%8*256,y=(i>>3)*128,retro=i%9===4;
    ctx.save();ctx.translate(x,y);ctx.fillStyle=retro?'#1a1a19':'#e4e4de';ctx.fillRect(0,0,256,128);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.strokeStyle=retro?'#aa8d47':'#a1a3a7';ctx.lineWidth=2;ctx.strokeRect(5,4,246,120);
    ctx.fillStyle=retro?'#e5b948':'#b32420';ctx.font='italic bold 27px Times New Roman';ctx.fillText('California',128,23);
    ctx.fillStyle=retro?'#d4b446':'#212c58';
    const n=i*397;
    const code=(6+i%4)+letter(n%29)+letter(n*11%37)+letter(7*n+17)+String(137+n%857);
    ctx.font='bold 79px Arial';ctx.fillText(code,128,77,222);
    ctx.font='bold 9px Arial';ctx.fillText('B A Y   A R E A',128,115);
    ctx.font='bold 12px Arial';ctx.fillText(['MAY','DEC','JAN','AUG'][i%4],28,20);
    ctx.fillStyle=['#b69943','#ddc746','#68a9c2'][i%3];ctx.fillRect(206,10,34,21);
    ctx.fillStyle='#272729';ctx.fillText('26',223,20);
    for(let j=0;j<4;j++){ctx.beginPath();ctx.arc(j%2?180:76,j<2?10:117,4,0,Math.PI*2);ctx.fill();}
    ctx.restore();
  }
  ctx.fillStyle='#000';ctx.fillRect(0,1024,512,512);
  ctx.fillStyle='#ddd';ctx.textAlign='center';ctx.font='italic bold 68px Arial';
  ctx.fillText('V  E  R  A',256,1112);ctx.fillText('A W D   3 . 0',256,1227);
  const names=['Pacific','ORBIT','Marin','Baywest'];
  const colors=['#14477c','#9d3421','#215b41','#1c2030'];
  for(let i=0;i<4;i++){
    ctx.save();ctx.translate(1024*(i%2),1024+256*(i>>1));
    if(i===0)ctx.scale(.5,1),ctx.translate(1024,0);
    ctx.fillStyle=colors[i];ctx.fillRect(0,0,1024,256);
    ctx.fillStyle='#faf8f0';ctx.font='italic 900 162px Arial';
    ctx.fillText(names[i],512,162,963);
    ctx.font='bold 37px Arial';ctx.fillText(['C O U R I E R   S E R V I C E','E X P R E S S','F R E S H   P R O D U C E','M O V I N G  +  S T O R A G E'][i],512,224);
    ctx.restore();
  }
  ctx.fillStyle='#0d1417';ctx.fillRect(0,1536,2048,128);
  ctx.fillStyle='#ffac36';ctx.font='bold 91px Menlo';
  ctx.fillText('101   SAN FRANCISCO',512,1633,924);
  ctx.fillText('101   NOVATO',1536,1633,898);
  ctx.fillStyle='#e2e4df';ctx.fillRect(0,1664,2048,128);
  ctx.fillStyle='#235c44';ctx.font='bold 89px Helvetica';ctx.fillText('G O L D E N   G A T E   T R A N S I T',1024,1759,1946);
  ctx.fillStyle='#e8e7e3';ctx.fillRect(0,1792,2048,256);
  ctx.fillStyle='#1b3250';ctx.font='italic 900 133px Helvetica';ctx.fillText('MEDIC',589,1948,634);
  ctx.fillStyle='#aa1a15';ctx.font='bold 44px Helvetica';ctx.fillText('SAN FRANCISCO    •    RESCUE 07',592,2014,653);
  ctx.save();ctx.translate(147,1922);
  ctx.fillStyle='#255282';
  for(let i=0;i<3;i++){ctx.fillRect(-24,-96,48,192);ctx.rotate(Math.PI/3)}
  ctx.fillStyle='#eee';ctx.fillRect(-5,-64,10,128);ctx.restore();
  ctx.fillStyle='#142335';ctx.font='900 116px Helvetica';ctx.fillText('PATROL',1651,1953,645);
  ctx.font='bold 43px Helvetica';ctx.fillText('G O L D E N   G A T E   B R I D G E',1651,2014,637);
  ctx.save();ctx.translate(1175,1916);ctx.fillStyle='#9b793d';
  ctx.beginPath();
  for(let i=0;i<14;i++){const a=Math.PI*(i/7-.5),r=i%2?64:106;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r)}
  ctx.closePath();ctx.fill();
  ctx.fillStyle='#15263c';ctx.beginPath();ctx.arc(0,0,49,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#f1deb4';ctx.font='bold 39px Helvetica';ctx.fillText('101',0,14);ctx.restore();
  const tex=new T.CanvasTexture(canvas);
  tex.flipY=false;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

const deformation=/* glsl */`
attribute vec4 panels;
attribute vec4 ink;
attribute vec4 lamp;
attribute vec4 flags;
#ifdef FLEET_RIG
attribute vec3 pivot;
attribute vec4 travel;
attribute vec4 springs;
uniform float fleetTime;
uniform vec3 fleetDriver;
#endif
varying vec4 vPanel;
varying vec4 vLamp;
varying vec4 vFlags;
varying vec3 vLocal;
varying vec3 vBody;
mat2 spin(float t){float c=cos(t),s=sin(t);return mat2(c,s,-s,c);}
vec2 irisShift=vec2(0.);
#ifdef FLEET_RIG
void expression(inout vec3 p,float timer,float seed,float k,float shock,float hit){
  if(panels.x!=50.)return;
  float phase=mod(timer*1.17+1.72*k,4.13+fract(seed*.514)*1.37);
  float blink=smoothstep(0.,.047,phase)*(1.-smoothstep(.061,.142,phase));
  vec2 closed=mod(panels.zw,256.)-128.;
  vec2 alarm=floor(panels.zw/256.)-128.;
  p.yz+=closed*(max(blink,smoothstep(.36,.829,hit))*.0001)+alarm*(shock*.000124);
}
float notice(float k){
  float when=fleetTime-.719*(k-2.);
  float glance=smoothstep(.7,1.49,when)*(1.-smoothstep(6.31,7.38,when));
  return glance+smoothstep(9.48,10.35,when)*(1.-smoothstep(12.84,13.81,when));
}
#endif
${ankleMotion}
void pose(inout vec3 p, inout vec3 n) {
  float rig=panels.y;
  #ifdef FLEET_RIG
  float seed=ink.w;
  bool fixedHub=rig>33.5&&rig<41.5;
  bool linkage=rig>37.5&&rig<41.5;
  if(fixedHub)rig=mod(rig-34.,4.)+1.;
  float rise=rig<1.5?travel.z:rig<2.5?travel.w:rig<3.5?springs.x:springs.y;
  vec3 hub=pivot+vec3(0.,rise,0.);
  vInjury=vec4(0.,0.,springs.zw);vAnchor=vec3(0.);
  if(rig>0.5){
    if(rig<4.5){
      p-=pivot;
      if(!fixedHub){
        mat2 roll=spin(-travel.y);
        p.yz=roll*p.yz;n.yz=roll*n.yz;
      }
      if(rig<2.5&&!linkage){
        // Same inner/outer steering rack geometry used by the contact solver.
        float delta=tan(travel.x);
        mat2 steer=spin(atan(delta/(1.+delta*pivot.x/max(.1,-2.*pivot.z))));
        p.zx=steer*p.zx;n.zx=steer*n.zx;
      }
      p+=hub;
    }else if(rig<15.5){
      float k=mod(rig-6.,5.);
      if(flags.x<k+.5){p=vec3(0.,.9,0.);return;}
      if(panels.x==42.||panels.x==43.){
        if(seed==0.||lamp.z<.481||flags.y<.5){p=pivot;return;}
        // A second hit can load another side after the frontal bag fired.
        bool deployed=false;
        for(int i=0;i<3;i++){
          vec4 impact=texelFetch(fleetDents,ivec2(i,int(flags.y+.5)),0);
          if(impact.w<.497)break;
          float side=impact.x*sign(position.x);
          deployed=panels.x==43.?impact.z< -1.1:
            (abs(impact.z)<1.76&&side>.477)||(impact.z< -1.76&&side>.733&&impact.w>.787);
          if(deployed)break;
        }
        if(!deployed){p=pivot;return;}
        p.z+=.013*sin(fleetTime*18.18+18.2*p.x)*springs.w;
        return;
      }
      if(panels.x==28.&&mod(seed,5.)!=1.){p=pivot;return;}
      if(panels.x==29.&&mod(seed,5.)!=1.&&mod(seed,3.)!=2.){p=pivot;return;}
      float timer=fleetTime+seed*.77+k*2.;
      float shock=lamp.w;
      float attention=seed==1.&&k>1.5?notice(k)*(1.-shock):0.;
      bool rider=abs(pivot.x)<.001&&k<.5;
      float support=smoothstep(-.571,-.336,position.y-pivot.y);
      if(rig==6.&&abs(pivot.x)>.309){
        float wrist=smoothstep(.191,.383,pivot.z-p.z);
        support*=1.-wrist;
        mat2 rim=spin(wrist*clamp(9.73*travel.x,-1.23,1.23));
        vec2 origin=pivot.xy-vec2(0.,seed==0.?.245:.375);
        p.xy=rim*(p.xy-origin)+origin;
        n.xy=rim*n.xy;
      }
      if(rig>10.5){
        expression(p,timer,seed,k,shock,springs.w);
        float glance=smoothstep(.741,.989,sin(.894*timer));
        float look=.11*sin(timer*.72)+glance*.903-.22*shock-.41*shock*sin(timer*2.35);
        if(panels.x==51.)irisShift.x=.134*(smoothstep(.642,.832,sin(.894*timer))-glance);
        if(rider)look*=-.819*(1.-.826*abs(flags.z));
        if(!rider&&k<.5){
          // Check the side mirror for the intended merge. The eyes pick
          // up the indicator before the shoulder turns with the rack.
          float lane=(flags.z-floor(flags.z+.5))/.375;
          float scan=smoothstep(.17,.76,abs(lane));
          float turn=clamp(4.23*travel.x,-1.,1.);
          if(panels.x==51.)irisShift.x+=lane*(.146-.073*scan);
          look=mix(look,.865*sign(lane)+.116*turn,scan*(1.-.348*shock))+.139*turn;
          if(flags.z>.5)look=1.092+.194*sin(timer*2.871);
          if(seed==0.)look*=.512;
        }
        if(seed==1.&&k>1.5){
          vec3 delta=fleetDriver-(instanceMatrix*vec4(pivot,1.)).xyz;
          vec3 localView=transpose(mat3(instanceMatrix))*delta;
          float aim=clamp(atan(-localView.x,-localView.z),.431,1.663);
          float shift=.031*sin(timer*2.41)-.111*smoothstep(.903,.989,sin(timer*1.628));
          look=mix(look,aim+shift,attention);
          if(panels.x==51.){
            // Eye movement leads the turn. Once the head has caught up,
            // track the driver's eye between small independent glances.
            float vertical=atan(localView.y,length(localView.xz));
            vec2 glance=vec2(.062,-.047)*smoothstep(.856,.944,sin(3.41*timer));
            vec2 target=clamp(vec2(aim-look,-vertical),vec2(-.221,-.146),vec2(.221,.146));
            irisShift=mix(irisShift,target+glance,attention);
          }
        }
        if(seed==1.&&k==0.)look-=.242*smoothstep(5.,7.,fleetTime)*(1.-smoothstep(7.,8.,fleetTime));
        float brace=smoothstep(.188,.771,lamp.z)*(seed==0.?.46:1.);
        mat2 yaw=spin(look*(1.-.541*brace));
        mat2 nod=spin(.032*sin(timer*2.24)+.06*shock*sin(timer*7.)-.118*lamp.x
                      -brace*(.24+.037*sin(timer*3.84))-.271*springs.w);
        p-=pivot;p.zx=yaw*p.zx;p.yz=nod*p.yz;p+=pivot;
        n.zx=yaw*n.zx;n.yz=nod*n.yz;
        if(seed==1.&&k>1.5){
          mat2 tilt=spin(.088*sin(timer*1.84)+.043*cos(timer*3.61));
          p.xy=tilt*(p.xy-pivot.xy)+pivot.xy;n.xy=tilt*n.xy;
        }
      }
      float inertia=.048*lamp.x+.018*sin(timer*.835)+.061*springs.w;
      float bob=.004*sin(timer*1.85)+.006*shock*sin(timer*6.)-.028*springs.w;
      if(rider){
        float grip=smoothstep(.176,.384,-position.z)*smoothstep(.897,1.015,position.y)*smoothstep(.171,.261,abs(position.x));
        mat2 steering=spin(travel.x*grip);
        vec2 neck=vec2(-.507,0.);
        p.zx=steering*(p.zx-neck)+neck;n.zx=steering*n.zx;
        float support=(1.-grip)*smoothstep(.764,1.281,position.y);
        p.y+=bob*support;p.z-=inertia*support;
        if(abs(flags.z)>.001){
          // A low-side slide keeps the rider with the bike. The shoulder
          // and helmet tuck against the downhill side of the frame.
          mat2 tuck=spin(.243*flags.z*support);
          vec2 saddle=vec2(0.,.856);
          p.xy=tuck*(p.xy-saddle)+saddle;n.xy=tuck*n.xy;
          // Edge of the rolled hull. The shoulder and lower glove compress
          // where the bike rests on the deck. The upper arm stays round.
          float bottom=mix(.52,.378-.052*p.y,abs(flags.z));
          float reach=-p.x*sign(flags.z);
          p.x+=sign(flags.z)*max(.0,reach-bottom);
        }
      }else{
        p.y+=bob*support;p.z-=inertia*support;
        if(attention>0.)p.x-=attention*smoothstep(-.431,-.124,position.y-pivot.y)*(k>2.5?.053:.03);
      }
    }else if(rig==17.){
      if(abs(flags.w)<.1){p=vec3(0.,.91,0.);return;}
    }else if(rig==19.){
      if(flags.x<2.5){p=pivot;return;}
      float phase=fleetTime;
      float lift=smoothstep(1.7,2.35,phase)*(1.-smoothstep(4.86,5.39,phase));
      lift+=smoothstep(10.05,10.62,phase)*(1.-smoothstep(12.35,13.02,phase));
      float wave=lift*(1.-lamp.w);
      vec3 rel=p-pivot;
      vec3 hand=vec3(-.048,.153,-.049);
      float grip=smoothstep(.127,.166,rel.y);
      mat2 finger=spin((.056+.417*wave*sin(phase*8.296))*grip);
      rel.yz=finger*(rel.yz-hand.yz)+hand.yz;
      n.yz=finger*n.yz;
      mat2 raised=spin(-1.94+wave*1.849);
      rel.yz=raised*rel.yz;
      n.yz=raised*n.yz;
      p=pivot+rel;
      p.x-=.016*notice(2.)*(1.-lamp.w);
      p.y+=.004*sin((phase+seed*.77+4.)*1.85)-.028*springs.w;
      p.z-=.048*lamp.x+.018*sin((phase+seed*.77+4.)*.835)+.061*springs.w;
      return;
    }else if(rig==42.){
      mat2 steering=spin(travel.x);
      p.zx=steering*(p.zx-pivot.zx)+pivot.zx;
      n.zx=steering*n.zx;
      float edge=mix(.491,.378-.052*p.y,abs(flags.z));
      p.x=clamp(p.x,-edge,edge);
      return;
    }else if(rig==29.||rig==30.){
      // Motorcycle fork and swing arm move with the wheel hubs. Motion dies
      // away at each frame mounting point, leaving the tank rigid.
      bool front=rig==29.;
      float lower=front?1.-smoothstep(.596,.935,p.y):smoothstep(.064,.705,p.z);
      p.y+=(front?travel.z:springs.x)*lower;
      if(front){
        mat2 twist=spin(travel.x);
        p.zx=twist*(p.zx-pivot.zx)+pivot.zx;
        n.zx=twist*n.zx;
      }
    }else if(rig>19.5){
      const float cycle=6.28318530718;
      float move=flags.x;
      float running=flags.w,brace=flags.z;
      float phase=fract(flags.y);
      float stepTime=fract(phase*2.);
      float stride=fract(phase+.5*mod(rig-21.,2.));
      float flight=sin(3.14159*smoothstep(.686,1.,stepTime));
      float walkHip=.901-.031*cos(cycle*stepTime);
      float runHip=.857+.028*cos(cycle*(stepTime-.833))+.024*flight;
      float hipY=mix(.957,mix(walkHip,runHip,running),move)-.124*brace;
      float dy=hipY-.971;
      float spine=mix(.216,.033,running)-.27*brace+.019*move*cos(cycle*stepTime);
      mat2 back=spin(spine);
      vec2 waist=vec2(.971,0.);
      if(rig==33.){
        if(panels.x==28.&&mod(seed,5.)!=1.){p=pivot;return;}
        if(panels.x==29.&&mod(seed,5.)!=1.&&mod(seed,3.)!=2.){p=pivot;return;}
        expression(p,fleetTime+seed*.417,seed,0.,max(running,brace),brace*.455);
        float glance=.162*sin(phase*cycle)+.733*smoothstep(.776,.982,sin(fleetTime*1.284+seed));
        mat2 yaw=spin(glance);
        p.zx=yaw*(p.zx-pivot.zx)+pivot.zx;n.zx=yaw*n.zx;
        mat2 tuck=spin(-.331*brace-.754*spine);
        p.yz=tuck*(p.yz-pivot.yz)+pivot.yz;n.yz=tuck*n.yz;
        p.z-=brace*.057;
      }
      if(rig==20.||rig==33.){
        mat2 twist=spin(.15*move*cos(cycle*(phase-.182)));
        p.yz=back*(p.yz-waist)+waist;n.yz=back*n.yz;
        p.zx=twist*p.zx;n.zx=twist*n.zx;
        p.y+=dy;
      }else if(rig<24.5||rig>30.5){
        // In stance, ankle travel is exactly the displacement of the
        // runner. The swing phase then lifts the foot and resets its lead.
        vec3 path=footPath(stride,running,move);
        float swing=path.z;
        vec2 ankle=path.xy;
        vec2 d=ankle-vec2(hipY,0.);
        float bend=acos(clamp(length(d)/.88,.02,.99998));
        float bearing=atan(-d.y,-d.x);
        mat2 thigh=spin(bearing+bend);
        mat2 shin=spin(bearing-bend);
        vec2 knee=vec2(hipY,0.)+thigh*vec2(-.44,0.);
        if(rig<22.5){
          p.yz=thigh*(p.yz-pivot.yz)+vec2(hipY,0.);n.yz=thigh*n.yz;
        }else if(rig<24.5){
          p.yz=shin*(p.yz-pivot.yz)+knee;n.yz=shin*n.yz;
        }else{
          mat2 foot=spin(move*sin(3.14159*swing)*mix(-.214,-1.24+1.13*swing,running));
          p.yz=foot*(p.yz-pivot.yz)+ankle;n.yz=foot*n.yz;
        }
      }else{
        vec2 shoulder=vec2(1.389,-.147);
        float swing=move*(sin(cycle*(stride-.174))*mix(.382,.744,running)-.128);
        mat2 upper=spin(mix(swing,1.342,brace));
        if(rig>26.5){
          float bend=.139+move*(mix(.348,1.159,running)+.136*cos(cycle*stride));
          mat2 lower=spin(mix(bend,2.239,brace));
          if(panels.x==19.){
            p.xy=mix(p.xy,panels.zw,brace);
            n.xy=spin(pivot.x*brace)*n.xy;
          }
          p.x-=sign(p.x)*brace*.136*smoothstep(.024,.28,pivot.y-p.y);
          p.yz=lower*(p.yz-pivot.yz)+pivot.yz;n.yz=lower*n.yz;
        }
        p.yz=upper*(p.yz-shoulder)+shoulder;n.yz=upper*n.yz;
        mat2 twist=spin(.15*move*cos(cycle*(phase-.182)));
        p.yz=back*(p.yz-waist)+waist;n.yz=back*n.yz;
        p.zx=twist*p.zx;n.zx=twist*n.zx;
        p.y+=dy;
      }
      return;
    }
  }
${crushVertex}
  if(linkage){
    float upright=1.-smoothstep(.041,.417,position.y-pivot.y);
    float arm=smoothstep(.194,max(.51,abs(pivot.x)-.435),abs(position.x));
    p=mix(position,p,upright*arm);
  }
  #endif
}
`;
const attributes=/* glsl */`
varying vec4 vPanel;
varying vec4 vLamp;
varying vec4 vFlags;
varying vec3 vLocal;
varying vec3 vBody;
uniform sampler2D fleetAtlas;
#ifdef FLEET_DETAIL
uniform sampler2D fleetMould;
uniform sampler2D fleetPortrait;
uniform vec2 fleetSoil;
#ifdef FLEET_WINDOW
uniform sampler2D fleetWeather;
uniform sampler2D fleetChips;
uniform float fleetHasLaminate;
vec2 frontPane(vec2 uv){return vec2(.036,.047)+uv*vec2(.928,.87);}
#endif
#endif
float surfaceNoise(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
}
`;
const pigment=/* glsl */`
  float key=floor(vPanel.x+.5);
  float seed=vPanel.y;
  vec2 uvCar=vPanel.zw;
  // Stop lamps use the pedal switch. Occupants respond to pedal pressure.
  float brake=smoothstep(.018,.053,vLamp.x),damage=vLamp.z;
  float age=fract(seed*.73167);
  float gloss=.72,metal=.0,fouling=0.;
  vec3 albedo=diffuseColor.rgb;
  vec3 lightInk=vec3(0.);
  if(key==1.||key==30.||key==32.||key==37.||key==38.){
    albedo*=vBody;gloss=.217+.091*age;metal=.416;
    if(abs(vFlags.w)>.5){
      if(abs(vFlags.w)>1.5){
        albedo=vec3(.781,.779,.743);
        float y=vLocal.y;
        if(y>.668&&y<.923||y>.951&&y<.979)albedo=vec3(.549,.021,.012);
        if(vLocal.z>2.682&&y>.407&&y<1.032&&abs(vLocal.x)<.767){
          albedo=fract((y+.768*abs(vLocal.x))*3.46)<.5?vec3(.578,.025,.013):vec3(.913,.601,.069);
        }
      }else{
        albedo=vec3(.014,.018,.024);
        if((abs(vLocal.x)>.803&&vLocal.z>-.974&&vLocal.z<1.185&&vLocal.y>.31&&vLocal.y<1.14)||vLocal.y>1.694){
          albedo=vec3(.789,.786,.743);
        }
      }
    }
    float dust=(1.-smoothstep(.172,.829,vLocal.y))*(.077+.387*age+.287*damage);
    #ifdef FLEET_DETAIL
    vec2 sheet=vLocal.xz+vLocal.y*vec2(.41,1.);
    vec2 wall=vec2(abs(vLocal.x)>.766?vLocal.z:vLocal.x,vLocal.y);
    float k=1.-smoothstep(.002,.017,length(fwidth(sheet)));
    float grit=mix(.5,surfaceNoise(floor(sheet*463.)),k);
    float film=scratchNoise(wall*vec2(6.91,18.)+vec2(age*9.));
    float streak=scratchNoise((wall+vec2(.093*vLocal.y,0.))*vec2(116.,3.1)+age*.87);
    float splash=smoothstep(.624,.957,streak*.72+film*.28);
    dust*=.371+.963*film+grit*.33+splash*.712;
    dust+=.052*splash*age*(1.-smoothstep(.38,1.278,vLocal.y));
    albedo*=.956+grit*.088;
    if(seed<.5){
      // Use the two actual exposures to the bridge's dust plumes. A bent
      // hood catches grit along the folds, doors below the belt catch run-off.
      float load=mix(fleetSoil.x,fleetSoil.y,smoothstep(.137,.86,vLocal.x/2.034+.5));
      vec2 st=key==37.?vLocal.xz:wall;
      float stress=smoothstep(.08,.52,vInjury.x);
      float coarse=scratchNoise(st*vec2(12.9,7.3));
      float run=scratchNoise(st*vec2(86.,11.)+vec2(.48*coarse,0.));
      float speck=smoothstep(.625,.925,scratchNoise(st*187.1)+.256*grit);
      float wash=scratchNoise(st*vec2(4.18,2.94)+.294*coarse);
      float gritLoad=min(1.,load*(.068+.32*coarse+.48*run+.12*grit+.24*stress)*(.365+1.12*wash));
      fouling=gritLoad*(.41+.48*speck);
      albedo=mix(albedo,vec3(.202,.146,.089),gritLoad*(.143+.52*speck));
      gloss+=.192*gritLoad;
      metal*=1.-gritLoad*.44;
    }
    #endif
    albedo=mix(albedo,vec3(.145,.121,.098),dust);
    gloss+=dust*.439;metal-=dust*.24;
  }
  if(key==2.||key==27.||key==31.)gloss=.77;
  if(key==39.){gloss=.628;metal=.352;}
  if(key==42.||key==43.){
    #ifdef FLEET_DETAIL
    vec2 cloth=key==42.?vLocal.yz:vLocal.xy;
    float crinkle=scratchNoise(cloth*vec2(96.3,32.14));
    float flecks=surfaceNoise(floor(cloth*319.));
    float crease=abs(sin(23.76*cloth.x+37.14*cloth.y+4.*crinkle));
    albedo*=.773+.164*flecks+.193*crinkle-.128*exp(-crease*7.);
    if(key==42.){
      float edge=min(uvCar.y,1.-uvCar.y);
      float seam=1.-smoothstep(.003,.016,abs(edge-.063));
      albedo*=1.-seam*(.239+.279*step(.49,fract(cloth.y*117.)));
    }
    #endif
    gloss=.857;
  }
  if(key==23.){
    gloss=.398;metal=.779;
    float radius=clamp((uvCar.x-.5)*4.,0.,1.);
    float brush=surfaceNoise(vec2(floor(radius*164.),1.));
    float groove=1.-smoothstep(.007,.041,fwidth(radius));
    float drilling=uvCar.y*29.+floor(radius*3.)*.38;
    float hole=length(vec2(fract(drilling)-.5,fract(radius*3.)-.5));
    float bore=1.-smoothstep(.021,.123,hole);
    float surface=mix(.63,.993,smoothstep(.014,.081,radius)*(1.-smoothstep(.812,.965,radius)));
    albedo*=surface*(.947+groove*(.219*brush-.786*bore));
    gloss+=groove*.183*brush;
  }
  #ifdef FLEET_DETAIL
  if(key==27.){
    float a=uvCar.y*61.,x=abs(uvCar.x-.5),grain=surfaceNoise(floor(vec2(a*12.,x*307.)));
    float pitch=a+x*3.87+x*x*4.6+.28*step(.5,uvCar.x);
    float block=abs(fract(pitch)-.5);
    float groove=smoothstep(.051,.114,block);
    float tread=1.-smoothstep(.228,.271,x);
    float drain=1.-smoothstep(.006,.012,min(abs(x-.058),abs(x-.146)));
    float slot=1.-smoothstep(.018,.069,abs(fract(pitch*3.07)-.5));
    float mark=mix(1.,groove*(1.-.795*drain)*(1.-.246*slot),tread);
    float edge=1.-smoothstep(.004,.041,abs(block-.148));
    float sharp=1.-smoothstep(.21,.728,fwidth(pitch));
    albedo*=.691+grain*.214+tread*mix(.021,.438*mark-.301+.136*edge,sharp);
    gloss=.691+.18*grain-.186*mark*tread;
    if(x>.285){
      vec2 st=vec2(uvCar.x<.5?uvCar.y:1.-uvCar.y,(x-.291)*5.62);
      float relief=texture2D(fleetMould,st).r;
      float ridge=texture2D(fleetMould,st+vec2(.00089,.018)).r-relief;
      albedo*=1.+relief*.416+ridge*.968;
      gloss-=.135*relief;
    }
  }
  if(key==25.){
    vec2 st=vec2(vLocal.x+vLocal.z*.79,vLocal.y+vLocal.z*.28);
    float warp=sin((st.x-st.y*.761)*2219.)*sin((st.x*.678+st.y)*1761.);
    float aa=1.-smoothstep(.0007,.0021,length(fwidth(st)));
    float wear=scratchNoise(st*56.)*.21+scratchNoise(st*161.)*.18;
    albedo*=.78+wear+.274*aa*warp;
    gloss=.752+.106*aa*warp-.204*wear;
  }
  #endif
  if(key==3.||key==49.){gloss=.224;metal=.228;}
  if(key==26.){
    vec2 st=vLocal.xy*vec2(62.,81.);
    vec2 v=fract(st+vec2(.5*mod(floor(st.y),2.),0.))-.5;
    float cells=smoothstep(.346,.438,max(abs(v.y),abs(v.x)*.861+abs(v.y)*.52));
    float cutoff=smoothstep(.338,.982,max(fwidth(st.x),fwidth(st.y)));
    albedo*=mix(.374+2.391*cells,.896,cutoff);
    gloss=.478;metal=.542;
  }
  if(key==4.){gloss=.201;metal=.934;}
  if(key==5.||key==24.||key==45.||key==47.||key==48.){
    gloss=.141;metal=.571;
    if(key==45.){
      float heater=abs(fract(uvCar.y*12.)-.5);
      float aa=clamp(fwidth(uvCar.y)*12.,.026,.3);
      float wire=(1.-smoothstep(.003,.024+aa,heater))*.024/aa;
      albedo+=vec3(.084,.028,.006)*wire;
      #ifdef FLEET_DETAIL
       vec2 pane=uvCar-vec2(.471,.024);
       float sweep=length(pane*vec2(1.927,1.));
       float edge=smoothstep(.557,.617,sweep);
       float film=(.037+.091*age)*(.337+.846*edge);
       float grime=scratchNoise(uvCar*vec2(121.,17.));
       float trace=scratchNoise(vec2(sweep*274.,uvCar.y*1.73));
       albedo+=vec3(.176,.128,.083)*film*(.149+.62*grime+.174*trace);
       gloss+=film*.456;
      #endif
    }
    #ifdef FLEET_WINDOW
    #ifdef FLEET_DETAIL
    if(seed<.5&&fleetHasLaminate>.5){
      // The inner and outer surfaces sample the same wiper arcs and deposits.
      vec2 st=key==5.?frontPane(uvCar):uvCar;
      vec3 weather=texture2D(fleetWeather,st).rgb;
      float load=mix(fleetSoil.x,fleetSoil.y,smoothstep(.176,.84,vLocal.x/1.8+.5));
      if(key==5.){
        float edge=smoothstep(.57,1.22,length((st-vec2(.317,.375))/vec2(.344,.359)));
        float seal=1.-smoothstep(.047,.256,min(min(st.x,1.-st.x),min(st.y,1.-st.y)));
        float deposit=load*(.007+.993*edge)*(.87+.56*seal);
        vec2 flow=vec2(.92*st.x-.058*(st.x-.47)*(st.y-.5)+.039,.27*st.y+.391);
        vec3 slip=texture2D(fleetWeather,flow).rgb;
        float cake=.032+dot(weather,vec3(.42,.74,.83))+dot(slip,vec3(.21,.49,.52));
        fouling=weather.b*(.025+damage*(.54+.30*edge))+(.036+damage*.31)*weather.g+min(.71,deposit*cake);
      }else{
        fouling=.12*weather.r+.047*weather.g+.52*damage*weather.b;
        fouling+=load*(.013+dot(weather,vec3(.25,.355,.71)));
      }
      fouling=clamp(fouling*1.792,0.,.89);
      albedo=mix(albedo,vec3(.256,.173,.106),fouling);
      gloss+=.547*fouling;
      metal*=1.-fouling;
    }
    #endif
    float cosine=abs(dot(normalize(vViewPosition),normalize(vNormal)));
    diffuseColor.a=clamp((key==5.||key==47.?.294:.483)+.565*pow(1.-cosine,3.),.199,.92);
    #endif
  }
  if(key==6.)gloss=.912;
  if(key==7.||key==17.){
    gloss=.149;metal=.589;
    lightInk=seed<.5?vec3(1.418,.731,.283)*(key==7.?3.41:1.722):
      vec3(1.,.956,.877)*(key==7.?2.46:.982);
  }
  if(key==8.||key==10.||key==22.){
    gloss=.229;metal=.15;
    lightInk=vec3(1.,.007,.001)*(key==10.?.042:key==22.?0.:.332);
    if(key!=10.)lightInk+=vec3(1.712,.009,.001)*brake;
    #ifdef FLEET_DETAIL
    float box=abs(fract(vLocal.x*81.6)-.5);
    float fidelity=1.-smoothstep(.002,.014,fwidth(vLocal.x));
    float diode=smoothstep(.016,.134,box);
    albedo*=mix(1.,.63+.438*diode,fidelity);
    lightInk*=mix(1.,.834+.196*diode,fidelity);
    #endif
  }
  if(key==34.){
    vec2 p=vec2(vFlags.z<-.5?1024.:0.,1536.)+vec2(uvCar.x,1.-uvCar.y)*vec2(1023.,127.);
    albedo=texture2D(fleetAtlas,p/vec2(2048.)).rgb;
    lightInk=albedo*1.193;
  }
  if(key==35.){
    vec2 p=vec2(0.,1664.)+vec2(uvCar.x,1.-uvCar.y)*vec2(2047.,127.);
    albedo=texture2D(fleetAtlas,p/vec2(2048.)).rgb;
  }
  if(key==36.){gloss=.253;lightInk=vec3(.583,.148,.023);}
  if(key==33.){gloss=.171;metal=.287;lightInk=vec3(.157,.001,.001);}
  if(key==9.){
    gloss=.23;metal=.21;
    if(vLamp.y*vLocal.x>.0||abs(vLamp.y)>1.1)lightInk=vec3(6.114,.938,.001);
  }
  if(key==11.){
    float id=mod(seed,64.);
    vec2 uvP=vec2(mod(id,8.)*256.,floor(id*.125)*128.);
    albedo=texture2D(fleetAtlas,(uvP+vec2(uvCar.x,1.-uvCar.y)*vec2(255.,127.))/vec2(2048.)).rgb;
    float lip=min(uvCar.x,1.-uvCar.x);
    float margin=1.-smoothstep(.0,.039,min(lip,uvCar.y));
    float grime=.085+.133*age+.268*margin+.299*smoothstep(.694,.998,uvCar.y);
    albedo*=1.-grime;
    #ifdef FLEET_DETAIL
      float deposits=scratchNoise(uvCar*vec2(39.,27.));
      float stain=1.-smoothstep(.01,.21,uvCar.y);
      albedo*=1.-(.193+.526*stain)*age*deposits;
    #endif
    gloss=.412;metal=.12;
  }
  if(key==12.){
    vec3 stamp=texture2D(fleetAtlas,(vec2(0.,1024.)+vec2(uvCar.x,1.-uvCar.y)*vec2(511.,256.))/vec2(2048.)).rgb;
    if(stamp.r<.15)discard;
    gloss=.24;metal=.83;
  }
  if(key==13.||key==19.){
    float complexion=vFlags.x>3.5?.783:fract(floor(seed)*.299+.529);
    albedo*=mix(vec3(.472,.314,.223),vec3(1.161,1.125,1.054),complexion);
    #ifdef FLEET_DETAIL
    float textureNoise=surfaceNoise(floor((vLocal.xy+.27*vLocal.z)*1441.));
    albedo*=.953+.089*textureNoise;
    if(vFlags.x<3.5)albedo*=vec3(.726,.612,.579);
    #endif
    // Warm, low-frequency bounce enters through the sun-facing window.
    // The collar and chin receive less of it than the upper cheek.
    float bounce=smoothstep(1.111,1.546,vLocal.y)*(vFlags.x>3.5?.263:.082);
    lightInk+=vec3(1.126,.834,.678)*albedo*bounce;
    gloss=.716;
  }
  #ifdef FLEET_DETAIL
  if(key==50.){
    float ao=albedo.r;
    vec3 skin=texture2D(fleetPortrait,albedo.gb).rgb;
    bool boy=abs(seed-1.934)<.01;
    vec3 tint=boy?vec3(2.169,1.966,1.581):vec3(1.974,1.776,1.433);
    if(vFlags.x<3.5)tint*=mix(vec3(.464,.293,.214),vec3(1.085,1.061,1.016),fract(floor(seed)*.299+.529));
    albedo=skin*tint*ao;
    if(seed<.5)albedo*=.697;
    if(abs(seed-1.)<.01&&ao<.713){
      float beard=1.-smoothstep(.232,.714,ao);
      float textureNoise=surfaceNoise(floor(vLocal.xy*462.));
      albedo*=mix(1.,.841+.478*textureNoise,beard);
    }
    gloss=.642;
  }
  if(key==51.){
    vec2 q=uvCar;
    q.x+=.032*sin(5.*seed);
    q.y+=.061;
    float radius=length(q);
    float angle=atan(q.y,q.x);
    float fibres=sin(angle*29.64+radius*4.83)+cos(angle*54.74-radius*2.8);
    vec3 iris=vec3(.081,.041,.016)*(.801+.176*fibres);
    iris*=smoothstep(.132,.211,radius)*(1.-smoothstep(.297,.423,radius));
    float sclera=smoothstep(.364,.429,radius);
    vec3 white=vec3(.412,.361,.349)*(1.-.571*smoothstep(.453,.982,radius));
    albedo=mix(iris,white,sclera)*(1.-.576*smoothstep(.013,.443,uvCar.y));
    if(seed<.5)albedo*=.564;
    float twinkle=1.-smoothstep(.048,.103,length(q-vec2(-.107,.119)));
    float small=1.-smoothstep(.016,.056,length(q-vec2(.216,.046)));
    lightInk=vec3(1.,.929,.843)*(twinkle*.821+small*.46);
    gloss=.274;
  }
  if(key==52.){
    float part=.517+.462*sin(6.28*uvCar.y);
    float h=uvCar.x+.051*cos(17.13*uvCar.y+3.78*uvCar.x);
    float wave=surfaceNoise(vec2(floor(h*24.),seed));
    float filament=surfaceNoise(vec2(floor(h*82.),floor(uvCar.y*4.672)));
    float curve=1.-smoothstep(.128,.31,abs(uvCar.y-.663));
    albedo*=.521+wave*.53+filament*.482+.29*curve;
    gloss=.489+.161*part-.089*wave;
  }
  if(key==53.){gloss=.717;albedo*=.623;}
  if(key==54.||key==15.){
    vec2 st=vLocal.xy+vec2(.42,.25)*vLocal.z;
    float grain=surfaceNoise(floor(st*568.));
    float drape=scratchNoise(st*vec2(61.,19.5));
    float high=scratchNoise(st*vec2(20.24,81.3));
    float threads=cos((st.x-.57*st.y)*1736.)*cos((st.y+.29*st.x)*2177.);
    float fine=1.-smoothstep(.0008,.0027,length(fwidth(st)));
    albedo*=.692+grain*.216+.213*drape+.161*high+threads*fine*.176;
    gloss=.88;
  }
  if(key==55.){
    float flex=.68+.283*abs(uvCar.x-.5);
    float y=uvCar.y;
    float pores=surfaceNoise(floor(vLocal.xy*726.7));
    float wrinkle=sin(y*47.7+.81*sin(uvCar.x*11.32));
    float textureNoise=.871+.153*pores+.04*wrinkle;
    float jaw=1.-smoothstep(.251,.652,abs(uvCar.x-.5));
    albedo*=flex*textureNoise*mix(.958,.711-.38*jaw,smoothstep(.12,.851,y));
    if(vFlags.x<3.5)albedo*=mix(vec3(.464,.293,.214),vec3(1.085,1.061,1.016),fract(floor(seed)*.299+.529));
    gloss=.732;
  }
  #endif
  if(key==28.)gloss=.834;
  if(key==29.){gloss=.142;metal=.623;}
  if(key==14.){albedo*=.472+fract(seed*.263)*2.;gloss=.645;}
  if(key==15.){
    float f=fract(seed*.873);
    albedo*=seed<.01?vec3(.133,.106,.083):f>.8?vec3(1.44,1.09,.602):f>.6?vec3(2.3,.508,.4):f>.27?vec3(.36,.26,.215):vec3(.65,.81,.864);
  }
  if(key==16.){gloss=.277;metal=.82;albedo*=mix(.251,1.,fract(.624*seed));}
  if(key==18.){
    gloss=.194;
    float activeBank=step(0.,vLocal.x*vFlags.w)*fract(abs(vFlags.w))*4.;
    lightInk=(vLocal.x>0.?vec3(.005,.748,15.):vec3(14.,.034,.013))*activeBank;
  }
  if(key==20.&&vFlags.z>.5)lightInk=vec3(2.977,2.755,2.449);
  if(key==21.){
    float id=mod(seed,4.);
    vec2 p0=vec2(id==0.?512.:mod(id,2.)*1024.,1024.+floor(id*.5)*256.);
    vec2 size=vec2(id==0.?511.:1023.,255.);
    if(abs(vFlags.w)>.5){
      p0=vec2(abs(vFlags.w)>1.5?0.:1024.,1792.);
      size=vec2(1023.,255.);
    }
    albedo=texture2D(fleetAtlas,(p0+vec2(uvCar.x,1.-uvCar.y)*size)/vec2(2048.)).rgb;
  }
  if(key!=13.&&key!=14.&&key!=15.&&key!=19.)albedo*=.376+.624*smoothstep(.042,.678,vLocal.y);
${crushPigment}
  diffuseColor.rgb=albedo;
  totalEmissiveRadiance+=lightInk*(1.-.35*damage);
`;

export function surfaceLibrary(scene,car){
  const coat=coatInputs(scene),dents=plasticity();
  const viewer=new T.Vector3();
  const portrait={value:null};
  const ready=new T.TextureLoader().loadAsync(complexion).then(map=>{
    map.colorSpace=T.SRGBColorSpace;map.flipY=false;
    portrait.value=map;
  });
  const shared={...coat.uniforms,fleetDents:dents.uniform,fleetAtlas:{value:atlas()},fleetMould:{value:mould()},
    fleetSoil:{value:new T.Vector2()},fleetWeather:{value:null},fleetChips:{value:null},fleetHasLaminate:{value:0},
    fleetTime:{value:0},fleetPortrait:portrait,fleetDriver:{value:viewer}};
  const materials=new Map();
  function get(level,window=false,depth=false){
    const id=level+':'+window+':'+depth;
    if(materials.has(id))return materials.get(id);
    const mat=depth?new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}):new T.MeshStandardMaterial({
      vertexColors:true,roughness:.32,metalness:.32,side:T.DoubleSide,transparent:window,depthWrite:!window
    });
    mat.forceSinglePass=true;
    mat.customProgramCacheKey=()=> 'traffic2026.1.'+id;
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,shared);
      const defs=(level>0?'#define FLEET_RIG\n':'')+(level===2?'#define FLEET_DETAIL\n':'')+(window?'#define FLEET_WINDOW\n':'');
      let vs=defs+crushPars+deformation+shader.vertexShader;
      const begin='vec3 posed=position; vec3 posedN=normal; pose(posed,posedN);';
      vs=vs.replace('void main() {','void main() {\n'+begin);
      vs=vs.replace('#include <beginnormal_vertex>','vec3 objectNormal=posedN;')
        .replace('#include <begin_vertex>',`
          vec3 transformed=posed;
          vPanel=vec4(panels.x,ink.w,panels.zw);
          if(panels.x==51.)vPanel.zw+=irisShift;
          if(panels.y>=6.&&panels.y<16.)vPanel.y+=mod(panels.y-6.,5.)*.467;
          vLamp=lamp;vFlags=flags;vLocal=position;vBody=ink.xyz;
        `);
      shader.vertexShader=vs;
      if(!depth)shader.fragmentShader=defs+attributes+clearcoatPars+crushFragmentPars+shader.fragmentShader
        .replace('#include <color_fragment>','#include <color_fragment>\n'+pigment)
        .replace('#include <roughnessmap_fragment>','float roughnessFactor=gloss;')
        .replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          #ifdef FLEET_RIG
          // Normals of the bent stamping retain crisp crease highlights.
          if(key==1.||key==30.||key==31.||key==37.||key==38.||key==26.){
            vec3 pressed=cross(dFdx(vViewPosition),dFdy(vViewPosition));
            float fold=.533*smoothstep(.128,.674,vInjury.x);
            if(dot(pressed,pressed)>1e-16)normal=normalize(mix(normal,normalize(pressed)*sign(dot(normal,pressed)),fold));
          }
          #endif`)
        .replace('#include <opaque_fragment>',clearcoatLighting+'\n#include <opaque_fragment>');
    };
    materials.set(id,mat);
    return mat;
  }
  return {get,shared,dents,ready,update(s){
    const p=s.player;
    const maps=car?.userData?.laminate;
    shared.fleetSoil.value.set(p?.contents?.dustL||0,p?.contents?.dustR||0);
    if(maps){
      shared.fleetWeather.value=maps.weathering;
      shared.fleetChips.value=maps.chips;
      shared.fleetHasLaminate.value=1;
      if(s.view!=='driver'&&s.view!=='hood'&&p?.id===0)maps.refresh(p,s.time);
    }
    if(p?.id===0&&s.view!=='driver'){
      const c=Math.cos(p.yaw||0),d=Math.sin(p.yaw||0);
      viewer.set(p.x-.381*c-.08*d,p.y+1.335,p.z+.381*d-.08*c);
    }
    else viewer.copy(s.camera.position);
    coat.update(s);
  },dispose(){
    dents.dispose();
    for(const m of materials.values())m.dispose();
    shared.fleetAtlas.value.dispose();shared.fleetMould.value.dispose();portrait.value?.dispose();
  }};
}
