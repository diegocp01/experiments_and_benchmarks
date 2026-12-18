import {wineLevel} from './chalice.js';
import {nightLinen} from './linen.js';
import {embers} from './firebrand.js';
import {braid} from './halter.js';
import {ironScale,graspX,graspY} from './palm.js';
import {flatten,pantrySurface} from './bakery.js';
import {bendRein} from './reins.js';
import {reflectionMap,addReflections} from './reflectance.js';
import {smoulderVertex,smoulderSurface} from './scorch.js';
import {scorchedWood} from './scorch.js';
import {emberSurface} from './hearth.js';
import {linkSurface} from './ringmail.js';
import {workedIron,scoring} from './armourer.js';
import {dropNormals} from './weather.js';
import {contactSurface} from './treasury.js';
import {fibres,directionalGlint,hairMask} from './fibres.js';
import {wave,distressed} from './silk.js';
import {horseVertex,horseVaryings,coatShader} from './equine.js';
import {expressionVertex,expressionVaryings,skinShader} from './expression.js';
import {probeGLSL,shellGLSL} from './radiance.js';
import {stoneUniforms,stoneSurface,weathering} from './minerals.js';

// Decoded in view space so the blend width has a consistent size in metres
// across all zoom levels. The reflection pass uses its own depth test.
export const softDepth=`
uniform sampler2D opaqueDepth;
uniform float softDepth;
uniform vec2 depthRatio;
float depthInMetres(){
 vec3 value=texelFetch(opaqueDepth,ivec2(gl_FragCoord.xy*depthRatio),0).gba;
 return dot(value,vec3(65536.,256.,1.))*(255./32768.);
}
`;
// Shared deformation for the colour, reflection and directional depth passes.
const shapes=`
uniform vec4 pin;
uniform float time;
in vec4 pigment;
#ifdef BOMBARD
 uniform vec2 ringAngle;
#endif
#ifdef GROVE
in vec4 forest;
#ifdef MEADOW
 in vec4 spread;
 uniform vec3 eye;
#else
 in vec2 spread;
#endif
#endif
#ifdef JACKDAW
in vec2 joint;
in vec4 birdPos,birdTurn,birdWing;
mat2 rotateBird(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void roost(inout vec3 p,inout vec3 n){
 float open=min(1.,birdWing.x),beat=birdWing.y,glide=max(0.,birdWing.x-1.);
 float flight=birdWing.z;
 if(joint.x==1.){
  mat2 head=rotateBird(birdTurn.w);
  p.z-=.067;p.xz=head*p.xz;p.z+=.067;n.xz=head*n.xz;
 }else if(joint.x==2.){
  mat2 fold=rotateBird(1.281*flight);
  p.y+=.035;p.yz=fold*p.yz;p.y-=.035;n.yz=fold*n.yz;
 }else if(joint.x==3.){
  float side=sign(p.x),span=abs(p.x);
  float inner=mix(.17+.864*cos(beat),.152,glide);
  float outer=mix(.829*cos(beat-.941)-.037,-.063,glide);
  vec3 wing=p;
  mat2 lift=rotateBird(side*inner);
  mat2 tip=rotateBird(side*outer);
  float elbow=max(0.,span-.271);
  wing.xy=lift*vec2(side*(span-elbow-.043),p.y-.041)
      +tip*vec2(side*elbow,0.)+vec2(side*.043,.041);
  float flex=smoothstep(.194,.401,span);
  wing.z+=.124*elbow*sin(beat-.647)*(1.-glide);
  vec3 folded=vec3(side*(.071+(p.y-.012)*.311-.044*span),.065+.345*(p.z-.076),.118-.719*span+.183*p.z);
  p=mix(folded,wing,open);
  vec2 normalXY=mix(lift*n.xy,tip*n.xy,flex);
  n=normalize(mix(vec3(side*n.y,-n.z,n.x*side),vec3(normalXY,n.z),open));
 }else if(joint.x==4.){
  mat2 fan=rotateBird(.171*(1.-flight)+.107*flight*sin(beat-.73));
  p.x*=.53+.47*open;
  p.yz=fan*p.yz;n.yz=fan*n.yz;
 }
 mat2 bank=rotateBird(birdTurn.z),pitch=rotateBird(birdTurn.y),yaw=rotateBird(-birdTurn.x);
 p.xy=bank*p.xy;n.xy=bank*n.xy;
 p.yz=pitch*p.yz;n.yz=pitch*n.yz;
 p.xz=yaw*p.xz;n.xz=yaw*n.xz;
 p=p*birdPos.w+birdPos.xyz;
}
#endif
#ifdef PEOPLE
in vec2 joint;
in vec4 personData;
uniform highp sampler2D bones;
uniform highp sampler2D dyes;
${expressionVertex}
mat3x4 pose(int id,int part) {
 int i=part*3;
 return mat3x4(texelFetch(bones,ivec2(i,id),0),texelFetch(bones,ivec2(i+1,id),0),texelFetch(bones,ivec2(i+2,id),0));
}
${horseVertex}
#endif
${wave}
#ifdef COLLAPSE
in vec4 piece;
uniform highp sampler2D fracturePose;
#endif
#ifdef CHIP
in vec4 offset,spin;
#endif
#if defined(COLLAPSE) || defined(CHIP)
vec3 rotateStone(vec3 v,vec3 axis,float theta){
 float c=cos(theta),s=sin(theta);
 return v*c+cross(axis,v)*s+axis*dot(axis,v)*(1.-c);
}
#endif
void shape(out vec3 p, out vec3 N, out vec3 color){
 p=position;N=normal;color=pigment.rgb;
 #ifdef BOMBARD
 if(abs(pigment.a*255.-98.)<.1){
   float a=p.z>0.?ringAngle.x:ringAngle.y;
   mat2 bend=mat2(cos(a),sin(a),-sin(a),cos(a));
   vec2 centre=vec2(.701,.602*sign(p.z));
   p.yz=centre+bend*(p.yz-centre);N.yz=bend*N.yz;
 }
 #endif
 #ifdef GROVE
  mat2 m=mat2(cos(spread.x),sin(spread.x),-sin(spread.x),cos(spread.x));
  p.xz=m*p.xz*spread.y;N.xz=m*N.xz;
  #ifdef MEADOW
    float fd=distance(eye,forest.xyz)/float(MEADOW_RADIUS);
    float f=smoothstep(.536,.996,fd);
    p.y=p.y*(1.-f)-.115*f+dot(p.xz,spread.zw);
    color*=.837+.264*fract(forest.x*14.33);
  #endif
  p=forest.xyz+p*forest.w;
  #ifndef MEADOW
  p.x+=.104*position.y*sin(time*1.4137167+forest.z*.4+forest.x*.21);
  #endif
 #endif
 #ifdef JACKDAW
  roost(p,N);
 #endif
 #ifndef PEOPLE
  ${smoulderVertex}
  ${flatten}
  if(pigment.a*255.>87.5&&pigment.a*255.<89.5){
   // The gallery is sheltered. Outside, a gust travels from the pins
   // to the free hem. The folds change their normals with the gust.
   float gust=time*.07853981634;
   float depth=1.-uv.y;
   float phase=uv.x*5.91-depth*7.26+.16*p.x+.273*p.z;
   float shelter=abs(p.x)<14.&&p.z>10.&&p.z<19.9&&p.y<20.?.129:1.;
   float billow=sin(31.*gust+phase)+.56*cos(68.*gust+1.791*phase);
   float pressure=(.83+.31*sin(13.*gust+phase*.11))*shelter;
   vec3 axis=normalize(vec3(N.x,.0001,N.z)),across=vec3(axis.z,0.,-axis.x);
   float pull=pressure*depth*depth;
   p+=pull*(axis*(.089+.088*billow)+across*.064*cos(19.*gust+phase*.19));
   p.y+=pull*.037*(1.+billow);
   N=normalize(N-across*pull*.136*(cos(31.*gust+phase)-sin(68.*gust+1.791*phase)));
  }
  if(abs(pigment.a*255.-53.)<.1){
   float k=uv.y*uv.y;
   float t=time*.07853981634;
   float gust=sin(17.*t+p.x*.307+p.z*.693)+.41*sin(48.*t+p.z*1.91+p.y);
   p.x+=.046*k*gust;p.y+=.051*k*gust;
  }
  if(abs(pigment.a*255.-29.)<.1||abs(pigment.a*255.-54.)<.1){
   float phase=p.z*.789+p.x*.493;
   float t=time*.07853981634;
   float gust=.31+.57*sin(19.*t+phase)+.34*cos(49.*t+phase*2.);
   p.x+=.078*uv.y*uv.y*gust;p.z+=.036*sin(24.*t+phase)*uv.y;
  }
 ${nightLinen}
 #endif
 #ifdef PEOPLE
  int id=int(personData.x+.5);
  #ifdef EQUINE
  articulate(p,N,color,id);
  #else
  mat3x4 b=pose(id,int(joint.x+.5));
  #ifdef PORTRAIT
  sculptHead(p,N,id);
  p=vec4(p,1.)*b;
  localSight.xyz=mat3(b[0].xyz,b[1].xyz,b[2].xyz)*(eye-p);
  #else
  int fabric=int(pigment.w*255.+.5);
  if((fabric==51||joint.x==13.&&fabric==8)&&personData.y<.5){
   float angle=time*.07853981634;
   float height=max(0.,(joint.x==1.?.451:0.)-p.y),gain=height*(height+.26);
   float wave=sin(56.*angle+float(id)*.43+5.617*p.y+3.71*p.x);
   float billow=cos(77.*angle+float(id)*.31+p.x*13.+p.y*9.);
   p.z+=gain*(.079*wave+.037*billow);
   p.y+=gain*(.073*billow-.071*wave);
   p.x+=height*.084*sin(21.*angle+float(id)*.43+3.76*p.y);
   N=normalize(N+gain*vec3(.157*billow,.143*wave,0.));
  }
  if(fabric==101&&joint.x==14.){
   // The hand is modelled about the grip, the bare arm about the elbow.
   // Both bases evaluate to the same wrist centre on the handle stroke.
   float scale=length(b[0].xyz),side=sign(p.x);
   float weight=smoothstep(.058,.119,-p.z*scale);
   mat3x4 elbow=pose(id,side<0.?5:6);
   vec3 move=vec3(-side*.251/scale,-.291-.081/scale,-.039/scale);
   for(int i=0;i<3;i++){
    vec4 a=elbow[i];
    b[i]=mix(b[i],vec4(a.x,a.z,-a.y,a.w+dot(move,a.xyz)),weight);
   }
  }
  if(fabric==109){
   // Continuous linen from the cuff to the shoulder. Both bones pivot
   // about the same elbow. Reinflate the cloth on the inside of the bend.
   mat3x4 upper=pose(id,int(joint.x)-2);
   float flex=smoothstep(-.078,.084,p.y);
   float radius=length(p.xz)*length(b[0].xyz);
   vec3 compressed;
   for(int i=0;i<3;i++){
    upper[i].w-=.306*upper[i].y;
    b[i]=mix(b[i],upper[i],flex);
    compressed[i]=dot(b[i].xz,p.xz);
   }
   p.xz*=mix(1.,clamp(radius/max(.000001,length(compressed)),1.,1.55),.849);
  }
  ${wineLevel}
  if(fabric==106||fabric==110){
   // A vertical grip. Each hand has its own elevation on the iron bar.
   float scale=fabric==106?${ironScale}/length(b[0].xyz):${ironScale};
   float side=joint.x==14.?1.:-1.;
   mat3x4 forearm=pose(id,side<0.?5:6);
   vec3 wrist=vec3(-side*.039*scale,-.291-.081*scale,.0);
   float weight=smoothstep(.052,.121,-p.z/scale);
   for(int i=0;i<3;i++){
    vec4 a=forearm[i];
    b[i]=mix(b[i],vec4(a.x,a.z,-a.y,a.w+dot(wrist,a.xyz)),weight);
   }
  }
  if(fabric==107){
   // Bring the base of the palm into the sleeve beside the bail.
   vec2 bias=vec2(${graspX},${graspY});
   vec2 down=vec2(bias.y,-bias.x);
   float weight=smoothstep(.051,.121,dot(p.xy,down));
   mat3x4 forearm=pose(id,5);
   for(int i=0;i<3;i++){
    vec4 a=forearm[i];
    b[i]=mix(b[i],vec4(bias*a.x+down*a.y,-a.z,a.w-.039*a.x-.372*a.y),weight);
   }
  }
  if(fabric==86||fabric==99){
    // Blend the linen and the base of the hand across the same wrist
    // pivot. The sleeve is sewn to the forearm 30 mm behind the hinge.
    float w=smoothstep(-.041,.031,p.y);
    if(w>0.){
     mat3x4 forearm=pose(id,6);
     for(int i=0;i<3;i++){
      forearm[i].w-=.291*forearm[i].y;
      b[i]=mix(b[i],forearm[i],w);
     }
    }
  }
  if(fabric==86||fabric==87){
    // Flex distal, intermediate and proximal joints in finger space.
    float curl=max(0.,-personData.z),rest=p.y;
    // Opposition of the thumb accompanies the index curl on release.
    float thumb=smoothstep(.03,.046,p.z)*smoothstep(.011,.023,-p.x)*smoothstep(.038,.075,-p.y);
    float turnThumb=thumb*curl*.189;
    mat2 oppose=mat2(cos(turnThumb),sin(turnThumb),-sin(turnThumb),cos(turnThumb));
    p.yz=vec2(-.044,.047)+oppose*(p.yz-vec2(-.044,.047));
    N.yz=oppose*N.yz;
    curl*=.952*smoothstep(.021,.03,p.z)*(1.-smoothstep(.049,.054,p.z))*(1.-thumb);
    for(int j=0;j<3;j++){
     vec2 pivot=j==0?vec2(.0017,-.142):j==1?vec2(.0034,-.119):vec2(.004,-.083);
     float bend=curl*(j==0?.646:j==1?1.134:.383)*(1.-smoothstep(-.011,.011,rest-pivot.y));
     mat2 turn=mat2(cos(bend),-sin(bend),sin(bend),cos(bend));
     p.xy=pivot+turn*(p.xy-pivot);
     N.xy=turn*N.xy;
    }
  }
  if(personData.y>.5&&fabric==50){
    float a=time*.07853981634;
    float k=smoothstep(.54,1.,uv.y);
    float wind=sin(73.*a-uv.x*11.71+float(id)*.749)+.524*sin(143.*a-uv.x*21.362);
    p.x+=sign(p.x)*(.035+.022*wind)*k*k;
    p.z-=.043*k*k;p.y+=k*(.018*wind+.019*sin(88.*a+uv.x*7.));
  }
  if(personData.y>.5&&(fabric==25||fabric==45)){
    float a=time*.07853981634;
    if(joint.x==15.)p.xz+=p.y*p.y*vec2(.082*sin(67.*a+p.y*7.3+float(id)),.057*cos(39.*a-p.y*6.2));
    if(joint.x==1.&&joint.y==2.&&fabric==45&&uv.y>1.5){
     float weight=(floor(.5*uv.y)-128.)/124.;
     bool shoulder=weight>0.;
     mat3x4 other=pose(id,shoulder?0:2);
     vec3 root=shoulder?vec3(0.,.124,.532):vec3(0.,-.664,-.26);
     for(int i=0;i<3;i++){
      other[i].w+=dot(other[i].xyz,root);
      b[i]=mix(b[i],other[i],abs(weight));
     }
     float along=mod(uv.y,2.);
     float gust=sin(67.*a+p.y*16.3+float(id)-3.61*along);
     p.x+=along*(.021*gust+.011*sin(53.*a-6.2*along+p.y*13.15));
     p.y+=.015*along*gust;
     p.z+=.021*along*sin(81.*a+p.y*8.43-4.31*along+float(id));
    }
    if(joint.x==2.&&p.y>.212)p.x+=.041*smoothstep(.215,.385,p.y)*sin(18.*a+float(id)+sign(p.x));
  }
  if(fabric==92||fabric==94||(fabric==45&&joint.x==2.&&personData.y>.5&&uv.y>1.5)){
   float beat=time*.07853981634;
   float blink=smoothstep(.991,.99993,sin(beat*float(11+id%9)+float(id)*4.84+.192*cos(beat*7.)));
   float width=sqrt(max(.0,1.-uv.x*uv.x));
   if(fabric==45){
    float lid=(floor(.5*uv.y)-2.)*.01;
    p.y-=blink*(.0228*lid+.007*mod(uv.y,2.));
    p.z+=.00436*blink*lid;
   }else if(fabric==92)p.y-=blink*(uv.y*(.0159+.0023*uv.y)+.0046)*width;
   else {
    p.y-=blink*width*(uv.y>0.?.0228:-.009)*(1.-smoothstep(.031,1.035,abs(uv.y)));
    p.z+=.00437*blink*width*(1.-smoothstep(.05,.816,abs(uv.y)));
   }
  }
  if(fabric==93){
   float beat=time*.07853981634;
   float flare=(.0017*sin(beat*float(23+id%6)+float(id)*.782))*(1.-smoothstep(.011,.07,abs(uv.y)));
   p.x+=sign(p.x)*flare*smoothstep(.009,.054,abs(p.x));
  }
  if(fabric==27||fabric==34){
   float blink=sin(time*.07853981634*float(14+id%7)+float(id)*14.324);
   float close=max(personData.z,smoothstep(.987,.9998,blink));
   if(fabric==27){
    p.y=mix(p.y,.14,close);
    p.z-=.015*close;
   }else p.yz+=uv*.906*close;
  }
  if(fabric==26&&joint.x==2.&&p.y<.027){
   // Let only the top of the mail turn under the chin. The weight at
   // the rolled edge holds its lower courses against the breastplate.
   float anchor=1.-smoothstep(-.061,.027,p.y);
   mat3x4 root=pose(id,1);
   for(int i=0;i<3;i++){
    root[i].w+=dot(vec3(0.,.489,.017),root[i].xyz);
    b[i]=mix(b[i],root[i],anchor);
   }
  }
  if(joint.x==2.&&personData.y<.5&&fabric!=26){
   if(fabric==45||fabric==48){
    float a=time*.07853981634,w=smoothstep(.412,1.,fabric==45?mod(uv.y,2.):uv.y);
    float bend=(.0042+.002*sin(float(id)))*w*w;
    if(fabric==48){
     // A disturbance propagates away from the socket. The finer,
     // freer tips can respond to a second, weaker gust.
     float strand=mod(floor(uv.x),64.)*.119;
     float trail=uv.y*uv.y;
     float pulse=sin(39.*a-3.47*uv.y+float(id));
     float lift=sin(66.*a-6.17*uv.y+strand);
     p.x+=.0081*trail*pulse;
     p.y+=trail*(.0051*pulse+.0028*lift);
     p.z+=.0017*trail*lift;
     bend*=3.57;
    }
    p.x+=bend*(sin(39.*a+p.y*18.+float(id))+.39*sin(68.*a-p.z*15.));
    p.z-=bend*.56*cos(26.*a+p.x*17.+float(id));
   }
   if(fabric==45&&uv.y>1.5){
    float code=floor(uv.y*.5)-1.;
    vec3 travel=vec3(mod(code,8.)-3.,mod(floor(code/8.),32.)-21.,floor(code/256.)-12.);
    p+=travel*(.000906*personData.w);
    p.x*=1.+.051*sin(float(id)*16.341);
    p.z*=1.+.038*cos(float(id)*6.477);
   }else if(fabric==32||fabric==31||fabric==19||fabric==25||fabric==45||fabric==35||fabric==34||fabric==27){
   float jaw=personData.w*.013*smoothstep(.044,.092,p.z);
   float lower=1.-smoothstep(.073,.077,p.y);
   if(fabric==45)lower=1.-smoothstep(.046,.079,p.y);
   if(fabric==32)lower=1.-uv.y;
   if(fabric==31)lower=1.;
   p.y-=jaw*lower;
   p.z-=jaw*lower*.237;
   // Variation in cheek width and skull depth follows all facial details.
   p.x*=1.+.051*sin(float(id)*16.341);
   p.z*=1.+.038*cos(float(id)*6.477);
   // Shared by the skull, lips, lashes and hair so the features continue
   // to register as the proportions vary from one person to another.
   float beat=time*.0785398163,seed=float(id)*.70491;
   float lift=sin(beat*19.+seed)+.4*cos(beat*37.+seed);
   float brow=(1.-smoothstep(.006,.023,abs(p.y-.164)))*smoothstep(.063,.103,p.z);
   p.y+=brow*(.0026*lift+.0047*personData.w);
   p.x+=p.x*.062*lift*brow;
   float lips=(1.-smoothstep(.004,.016,abs(p.y-.073)))*(1.-smoothstep(.023,.042,abs(p.x)));
   p.z+=lips*.0038*personData.w*smoothstep(.055,.094,p.z);
   float cheek=1.-smoothstep(.039,.111,p.y);
   p.x*=1.+.076*cheek*cos(1.732*float(id));
   p.y+=.0067*cheek*sin(1.651*float(id));
   p.y+=.035*p.x*(1.-smoothstep(.14,.192,p.y))*sin(float(id)*12.057);
   }
  }
  if(joint.x==14.&&fabric==15){
   float wind=time*.07853981634;
   p.x+=uv.x*(.112*sin(uv.x*9.-wind*64.+float(id))+.067*sin(uv.x*15.-wind*96.+2.*uv.y));
   p.y+=uv.x*.084*sin(uv.x*6.-wind*31.+float(id));
  }
  ${bendRein}else if(joint.x==1.&&p.y<-.065&&(fabric==8||fabric==10||fabric==33||fabric==55||fabric==9)){
   // The loose hem follows the two knees and ankles independently. Keep the
   // front folds over the forward leg even on a steep climb.
   mat3x4 pelvis=pose(id,0);
   vec3 hip=vec4(0.,0.,0.,1.)*pelvis;
   vec3 forward=vec4(0.,0.,1.,0.)*pelvis;
   float k=smoothstep(.36,.819,-p.y);
   vec3 left=mix(vec4(0.,0.,0.,1.)*pose(id,9),vec4(0.,.012,0.,1.)*pose(id,11),k);
   vec3 right=mix(vec4(0.,0.,0.,1.)*pose(id,10),vec4(0.,.012,0.,1.)*pose(id,12),k);
   float a=dot(left-hip,forward)/dot(forward,forward);
   float r=dot(right-hip,forward)/dot(forward,forward);
   float stride=smoothstep(0.,.39,-p.y);
   float limb=mix(a,r,smoothstep(-.15,.15,p.x));
   float extent=mix(min(a,r),max(a,r),smoothstep(-.111,.111,p.z));
   extent=mix(limb,extent,.43)*stride;
   float front=sign(p.z);
   vec3 cloth=p+vec3(p.x*.148,.042+abs(a-r)*.049,extent*.985+front*.049);
   cloth.z+=.012*sin(46.*p.y+23.*p.x+time*2.984513);
   cloth.y+=.011*sin(31.*p.x+time*3.691371)*k;
   p=mix(vec4(p,1.)*b,vec4(cloth,1.)*pelvis,smoothstep(.069,.274,-p.y));
  }else p=vec4(p,1.)*b;
  #endif
  N=normalize(vec4(N,0.)*b);
  if(joint.y>.5)color*=texelFetch(dyes,ivec2(int(joint.y+.5),id),0).rgb;
  #endif
 #endif
 #ifdef SILK
  flutter(p,N);
 #endif
 #ifdef COLLAPSE
  if(piece.w>.1){
   int id=int(piece.w-.5);
   vec4 shift=texelFetch(fracturePose,ivec2(0,id),0);
   vec4 size=texelFetch(fracturePose,ivec2(1,id),0);
   float a=size.y*6.2831853;
   float u=2.*fract(size.y*137.491)-1.;
   float radial=sqrt(max(.0,1.-u*u));
   vec3 axis=vec3(cos(a)*radial,u,sin(a)*radial);
   #ifdef SPALL
    color=mix(color,vec3(.793,.681,.559),.274);
    color*=1.+size.z*vec3(.196,.067,.016);
   #endif
   p=piece.xyz+shift.xyz+size.x*rotateStone(p-piece.xyz,axis,shift.w);
   N=rotateStone(N,axis,shift.w);
  }
 #endif
 #ifdef CHIP
  vec3 axis=normalize(vec3(spin.y,spin.z,spin.w));
  vec3 scale=vec3(.921,abs(spin.z),.983+spin.w*.37);
  if(spin.z<0.){scale.y*=.192;color*=vec3(.41,.544,.763);}
  p=offset.xyz+rotateStone(p*scale,axis,spin.x)*offset.w;
  N=rotateStone(normalize(N/scale),axis,spin.x);
  color*=.857+.264*spin.y;
 #endif
 p=(modelMatrix*vec4(p,1.)).xyz;
 N=normalize(mat3(modelMatrix)*N);
}
`;
export const solidVert=shapes+`
#ifdef PEOPLE
invariant gl_Position;
#endif
out vec3 worldP;
out vec3 worldN;
out vec2 tex;
out vec3 baseTint;
#if defined(BOMBARD) || defined(BELL)
 out vec3 castPoint;
#endif
flat out int mat;
#ifdef PEOPLE
flat out float complexion;
#endif
void main(){
 shape(worldP,worldN,baseTint);
 #if defined(BOMBARD) || defined(BELL)
 castPoint=position;
 #endif
 mat=int(pigment.a*255.+.5);tex=uv;
 if(mat==88||mat==89)mat-=74;
 if(mat==30)mat=85;
 if(mat==112)mat=8;
 if(mat==113)mat=84;
 if(mat==45)tex.y=mod(tex.y,2.);
 #ifdef PEOPLE
 complexion=fract(sin(personData.x*71.73+.072)*213.79);
 #ifdef PORTRAIT
 if(mat==43){
   float angle=time*.07853981634,seed=personData.x*143.7;
   float drift=1.-.867*eyeAim.z;
   tex.x+=eyeAim.x+drift*(.228*(smoothstep(-.086,.086,sin(angle*26.+seed))-.5)+.071*sin(angle*9.+seed));
   tex.x+=sign(position.x)*(.018+.044*eyeAim.z);
   tex.y+=eyeAim.y+drift*(.214*(smoothstep(-.12,.12,sin(angle*17.-seed*.491))-.5)+.039);
 }
 #endif
 if(mat==86)mat=19;
 if(mat==87)mat=64;
 if(mat==99)mat=8;
 if(mat==101){mat=19;tex.y+=4.;}
 if(mat==105||mat==109){mat=8;tex.y+=2.;}
 if(mat==106){mat=19;tex.y-=2.;}
 if(mat==107||mat==110)mat=19;
 if(mat==27){
  float angle=time*.07853981634,seed=personData.x*143.7;
  // Rapid changes in gaze interspersed with longer fixations.
  tex.x+=.263*(smoothstep(-.14,.14,sin(angle*21.+seed))-.5)+.089*sin(9.*angle+seed);
  tex.y+=.172*(smoothstep(-.1,.1,sin(angle*17.-seed*.491))-.5);
 }
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(worldP,1.);
}
`;
export const zVert=shapes+`
#ifdef SILK
out vec2 warp;
#endif
#ifdef GROWTH
out vec2 twig;
flat out int kind;
#endif
void main(){
 #ifdef GROWTH
 twig=uv;kind=int(pigment.a*255.+.5);
 #endif
 #ifdef SILK
 warp=uv;
 #endif
 vec3 p,n,c;
 shape(p,n,c);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`;
export const zFrag=`
#ifdef SILK
in vec2 warp;
uniform highp sampler2DArray relief;
#endif
${distressed}
#ifdef GROWTH
in vec2 twig;flat in int kind;
uniform highp sampler2DArray art;
#endif
out vec4 fragColor;
void main(){
 #ifdef GROWTH
 if(kind==53||kind==54){
  float layer=floor((twig.x+.25)*.5);
  vec4 t=texture(art,vec3(twig.x-layer*2.,twig.y,layer+(kind==53?7.:10.)));
  if(t.a<.262)discard;
 }
 #endif
 #ifdef SILK
 if(unresolvedEdge(warp)<0.)discard;
 #endif
 fragColor=vec4(0.);
}
`;
export const shared=`
precision highp sampler2DArray;
uniform highp sampler2DArray relief;
uniform float time,flash;
uniform vec3 eye;
uniform vec4 bursts[12];
vec4 cloud(vec2 uv){return texture(relief,vec3(uv,9.));}
float hash21(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
}
float sq(float v){return v*v;}
float sat(float v){return clamp(v,0.,1.);}
vec3 skyTint=vec3(.061,.114,.191);
vec3 flashColor=vec3(.58,.77,1.);
vec3 haze(vec3 color,vec3 p){
 float d=length(eye-p);
 float h=smoothstep(-6.,2.,p.y);
 float low=exp(-max(0.,.52*(p.y+eye.y)-3.)*.051);
 float nearD=min(d,100.);
 float farD=max(0.,d-84.);
 float optical=nearD*(.000711+.001377*low)+farD*(.00236+.00431*low);
 float f=1.-exp(-optical);
 float facing=pow(sat(dot(normalize(p-eye),normalize(vec3(-.783,.396,-.519)))),8.);
 vec3 fog=mix(vec3(.036,.064,.087),vec3(.087,.124,.148),smoothstep(90.,511.,d));
 fog+=vec3(.071,.114,.133)*facing+flash*flashColor*.43;
 return mix(color,fog,f*h);
}
`;
// Same silhouette on the depth and lighting passes, including stochastic
// hair coverage and the ragged edge of the cloak.
const cloakMask='if(tex.y>.943+.052*nap.b&&grime.r>.676)discard;';
export const actorDepth=shared+`
uniform float clipWater,fibrePhase;
in vec3 worldP;
flat in int mat;
flat in float complexion;
in vec2 tex;
out vec4 fragColor;
void main(){
 if(clipWater>.5&&worldP.y<-.05)discard;
 if(mat==45||mat==48){
  vec2 tx=dFdx(tex),ty=dFdy(tex);
  ${hairMask}
 }else if(mat==51){
  vec4 grime=cloud(tex*1.842+vec2(complexion,.187));
  vec4 nap=cloud(tex*7.381);
  ${cloakMask}
 }
 fragColor=vec4(0.);
}
`;
export const solidFrag=shared+distressed+dropNormals+probeGLSL+shellGLSL+stoneUniforms+reflectionMap+`
in vec3 worldP,worldN,baseTint;
#if defined(BOMBARD) || defined(BELL)
 in vec3 castPoint;
#endif
in vec2 tex;
flat in int mat;
#ifndef PEOPLE
uniform highp sampler2D warChart;
uniform vec3 contactPoint[5];
#endif
#ifdef PEOPLE
flat in float complexion;
uniform float fibrePhase;
${expressionVaryings}
${horseVaryings}
#endif
uniform highp sampler2DArray art;
uniform vec4 scars[16];
uniform highp usampler3D lightIndex;
uniform highp usampler2D movingIndex;
uniform highp sampler2D movingLight;
uniform highp sampler2D lightTable;
uniform highp sampler2DShadow sunDepth;
uniform mat4 sunVP;
uniform mat4 lampVP[16];
uniform highp sampler2DShadow lampMap;
uniform float lampTexel;
float lampVisibility(int id,vec3 p,vec3 N){
 vec4 ndc=lampVP[id]*vec4(p+N*.014,1.);
 vec3 q=ndc.xyz/max(.001,ndc.w);
 float fade=1.-smoothstep(.797,.992,max(abs(q.x),abs(q.y)));
 if(fade<=0.||ndc.w<.22)return 1.;
 vec2 tile=vec2(id%4,id/4);
 vec3 s=vec3((tile+.5+.5*q.xy)/4.,.5+.5*q.z-.00032);
 float r=lampTexel*1.127;
 float a=texture(lampMap,s);
 a+=texture(lampMap,s+vec3(.2,.96,0.)*r);
 a+=texture(lampMap,s+vec3(-.96,.2,0.)*r);
 a+=texture(lampMap,s+vec3(-.2,-.96,0.)*r);
 a+=texture(lampMap,s+vec3(.96,-.2,0.)*r);
 return mix(1.,.114+.1772*a,fade);
}
uniform vec3 sun;
uniform float clipWater;
uniform vec4 passageCut;
uniform float sunTexel;
uniform float simple;
uniform vec4 pin,pyres[3];
out vec4 fragColor;
float visible(vec3 p,vec3 n) {
 vec3 s=(sunVP*vec4(p+n*.043,1.)).xyz*.5+.5;
 if(any(lessThan(s.xy,vec2(0.)))||any(greaterThan(s.xy,vec2(1.))))return 1.;
 s.z-=.000095;
 float r=sunTexel*1.27;
 float v=texture(sunDepth,s);
 if(simple>.5)return v;
 v+=texture(sunDepth,s+vec3(-.76,-.41,0.)*r);
 v+=texture(sunDepth,s+vec3(.33,-.84,0.)*r);
 v+=texture(sunDepth,s+vec3(.89,.29,0.)*r);
 v+=texture(sunDepth,s+vec3(-.23,.90,0.)*r);
 return v*.2;
}
vec3 perturb(vec3 n,vec2 deriv,vec3 dx,vec3 dy,vec2 ux,vec2 uy){
 vec3 s=cross(dy,n),t=cross(n,dx);
 vec3 u=s*ux.x+t*uy.x, v=s*ux.y+t*uy.y;
 float k=inversesqrt(max(1.e-14,max(dot(u,u),dot(v,v))));
 return normalize(n+(u*deriv.x+v*deriv.y)*k);
}
vec3 fireColor(float hue){return mix(vec3(1.,.323,.066),vec3(1.,.60,.23),hue);}
vec3 spec(vec3 n,vec3 v,vec3 l,float rough,vec3 F) {
 vec3 h=normalize(v+l);
 float nh=sat(dot(n,h)),nv=sat(dot(n,v)),lh=sat(dot(l,h));
 float a=rough*rough, a2=a*a;
 float D=a2/(3.14159*sq(nh*nh*(a2-1.)+1.));
 float k=.5*a;
 vec3 fr=F+(1.-F)*pow(1.-lh,5.);
 return fr*(D/(4.*mix(nv,1.,k)*mix(sat(dot(n,l)),1.,k)+.045));
}
void main(){
 vec3 p=worldP;
 vec3 N=normalize(worldN);
 if(!gl_FrontFacing)N=-N;
 vec3 V=normalize(eye-p);
 vec3 dx=dFdx(p),dy=dFdy(p);
 vec2 tx=dFdx(tex),ty=dFdy(tex);
 #ifndef COVERED
 if(clipWater>.5 && p.y<-.05)discard;
 if(passageCut.w!=0.){
  vec3 q=p-passageCut.xyz;
  // A rounded arch through the outer thickness of the wall. The
  // below-ground passage instead opens vertically through the soil.
  if(passageCut.w>0.){
   if(abs(q.z)<1.7 && q.y> -1.96 && abs(q.x)<passageCut.w &&
      length(vec2(q.x,max(q.y-.45,0.)))<1.72)discard;
  }else if(p.y>-2.56 && length(q.xz)<-passageCut.w)discard;
 }
 #endif
 #ifdef SILK
 float hemCondition=unresolvedEdge(tex);
 if(hemCondition<0.)discard;
 #endif
 vec3 rgb=baseTint;
 #if defined(GROWTH) || defined(GROVE)
 if(mat==53||mat==54){
  float layer=floor((tex.x+.25)*.5);
  vec3 st=vec3(tex.x-layer*2.,tex.y,layer+(mat==53?7.:10.));
  float width=max(length(tx),length(ty));
  float bias=mat==53?1.:1./(1.+width*8.);
  vec4 blade=textureGrad(art,st,tx*bias,ty*bias);
  float threshold=mat==53?mix(.423,.107,smoothstep(.007,.178,width)):mix(.412,.201,smoothstep(.003,.089,width));
  if(blade.a<threshold)discard;
  float tone=clamp(blade.r/max(.08,blade.a),.117,.984);
  if(mat==53)rgb*=mix(.611,1.094,tone)*(.584+.467*tex.y);
  else rgb*=mix(.574,1.221,tone)*(.788+.276*tex.y);
  vec3 Vn=normalize(vec3(N.x,abs(N.y)+(mat==53?.198:.574),N.z));
  N=Vn;
 }
 #endif
 #ifdef COUNTRY
 if(length(p.xz)>174.){
  vec3 albedo=rgb*rgb;
  vec3 source=albedo*(vec3(.058,.115,.186)+vec3(.324,.46,.72)*sat(dot(N,sun))+.69*flash);
  if(mat==11)source=albedo*2.5;
  fragColor=vec4(haze(source,p),1.);
  return;
 }
 #endif
 float rough=.78,metal=0.,bump=.34,damp=0.;
 vec3 emit=vec3(0.);
 int layer=7;
 vec2 scale=vec2(.76);
 if(mat==1){layer=0;scale=vec2(.128,.221);bump=1.23;}
 if(mat==2){layer=1;scale=vec2(.222,.23);rough=.44;bump=1.;}
 if(mat==3||mat==37){layer=2;scale=vec2(.59,.28);rough=.66;bump=.70;}
 if(mat==4||mat==28){layer=3;scale=vec2(.158,.22);bump=1.6;rough=.71;}
 if(mat==5||mat==6){layer=mat-1;scale=vec2(.129);bump=1.22;rough=mat==5?.62:.89;}
 if(mat==7){layer=6;scale=vec2(.194);rough=.57;bump=1.09;}
 if(mat==38||mat==8||mat==33||mat==14||mat==15||mat==20||mat==30){layer=10;scale=vec2(mat==8||mat==33?1.97:.716);rough=.83;bump=.53;}
 if(mat==9){metal=.71;rough=.34;scale=vec2(1.93);}
 if(mat==10){metal=.66;rough=.32;scale=vec2(2.1);}
 if(mat==18){layer=8;scale=vec2(.37,.234);bump=.87;}
 if(mat==26){layer=11;scale=vec2(12.109);rough=.504;bump=1.258;metal=.65;}
 if(mat==25){layer=12;scale=vec2(4.21,2.07);rough=.44;bump=.81;}
 if(mat==19||mat==27||mat==31||mat==32){rough=mat==19?.514:.32;scale=vec2(2.65);bump=mat==27?.0:.088;}
 vec2 detailUV=tex;
 #ifdef PEOPLE
 if(mat==35||mat==19||mat==31){
  layer=14;bump=.312;scale=vec2(3.91);rough=mat==31?.357:.553;
  detailUV=vec2(tex.x,fract(tex.y))+.433*vec2(complexion,sin(complexion*51.74));
 }
 if(mat==34){bump=0.;rough=.404;}
 #endif
 ${stoneSurface}
 ${skinShader}
 ${coatShader}
 #if !defined(PEOPLE) && !defined(GROVE)
 ${smoulderSurface}
 ${scorchedWood}
 #endif
 #ifdef PEOPLE
 if(mat==53||mat==54){
   n=normalize(N+vec3(.318*(field.g-.5),.274,.33*(field.r-.5)));
   microAO=.37+.612*smoothstep(.008,.874,tex.y);
   rough=.886;grain=.968;
 }else if(mat==52){
   float seam=min(tex.x,1.-tex.x);
   vec4 dust=cloud(vec2(.32*p.x+.439*p.z,p.y*.364));
   vec4 drops=cloud(vec2(p.z*1.086-p.x*1.791,p.y*.384)+.13*dust.rg);
   float low=tex.y>=0.?1.-smoothstep(.11,.72,tex.y+.711*(dust.r-.5)+.37*(drops.g-.5)):0.;
   float edge=1.-smoothstep(.01,.04,seam+fwidth(seam)*.32);
   float stitch=1.-smoothstep(.002,.012,abs(seam-.033)+fwidth(seam)*.62);
   grain*=.926+.232*(dust.b-.5)+.173*(drops.b-.5)-.163*edge+.128*stitch;
   rgb*=mix(vec3(1.),vec3(.58,.483,.378),low);
   if(tex.y<0.){
    float border=abs(tex.y+1.18);
    float crest=abs(tex.y+1.581+.173*cos(tex.x*25.133));
    float trim=1.-smoothstep(.027,.071,min(border,crest)+fwidth(tex.y)*.32);
    rgb=mix(rgb,vec3(.827,.672,.348),trim*.884);
   }
   rough=.711;
 }else if(mat==51){
   vec4 grime=cloud(tex*1.842+vec2(complexion,.187));
   vec4 nap=cloud(tex*7.381);
   float edge=min(min(tex.x,1.-tex.x),1.-tex.y);
   float line=1.-smoothstep(.002,.0057,min(abs(edge-.034),abs(edge-.047)));
   float dirt=smoothstep(.71,1.11,tex.y+.213*(grime.g-.5)+.147*nap.b);
   rgb=mix(rgb,vec3(.612,.389,.192),line*.703);
   rgb=mix(rgb,vec3(.173,.125,.082),dirt*.712);
   grain*=.812+.257*grime.b+.212*(nap.g-.5);
   #ifndef COVERED
   ${cloakMask}
   #endif
 }else if(mat==50){
   vec4 fibres=textureGrad(scanBase,vec3(tex*1.69,11.),tx*1.69,ty*1.69);
   vec4 weave=textureGrad(scanNormal,vec3(tex*1.69,11.),tx*1.69,ty*1.69);
   n=perturb(N,(weave.rg-.5)*.679,dx,dy,tx,ty);
   vec4 soil=cloud(tex*1.89);
   float hem=min(min(tex.x,1.-tex.x),1.-tex.y);
   float thread=1.-smoothstep(.006,.011,min(abs(hem-.031),abs(hem-.051)));
   vec2 crest=(tex-vec2(.279,.626))*vec2(2.54,2.77)+.5;
   vec3 flag=textureGrad(art,vec3(crest,2.),tx*2.61,ty*2.61).rgb;
   float moon=smoothstep(.36,.49,flag.r)*(1.-smoothstep(.368,.42,max(abs(.5-crest.x),abs(.5-crest.y))));
   rgb=mix(rgb,vec3(.543,.396,.201),.846*max(thread,moon));
   float dirty=smoothstep(.721,.98,tex.y+.17*soil.g);
   rgb=mix(rgb,vec3(.216,.151,.098),dirty*.34*(.47+soil.r));
   grain=1.613*fibres.g*(.717+.337*soil.b);
   rough=.726;
 }else if(mat==46){
   vec4 fur=cloud(tex*vec2(8.31,2.46));
   vec4 tip=cloud(tex*vec2(26.,3.21)+fur.rg*.02);
   vec4 nap=cloud(tex*vec2(81.,4.19)+tip.gr*.039);
   float loose=.098*(nap.g-.5)+.181*(tip.r-.5);
   rgb*=.927+.173*(fur.g-.5)+loose;
   n=perturb(N,vec2((tip.r+nap.g-1.)*.51,(tip.b-.5)*.311),dx,dy,tx,ty);
   grain=.942+.096*(tip.b-.5)+.151*(nap.b-.5);rough=.854;
 }else if(mat==47){
   grain=.886;rough=.146;n=N;metal=.425;
 }else if(mat==45||mat==48){
   ${fibres}
 }else if(mat==27){
   vec2 uv=tex;
   float beat=time*.0785398163;
   uv.x+=.102*tanh(4.8*sin(beat*17.+complexion*13.71))+.162*sin(beat*11.+complexion*41.);
   uv.y+=.069*tanh(3.4*cos(beat*21.+complexion*19.71));
   float r=length(uv),edge=clamp(length(tx)+length(ty),.035,1.);
   float cool=smoothstep(.531,.86,complexion);
   vec3 iris=mix(vec3(.204,.146,.096),vec3(.16,.302,.332),cool);
   float a=atan(uv.y,uv.x);
   float ring=.63+.24*sin(a*21.+sin(a*7.))+.21*cos(a*38.+r*1.15);
   iris+=mix(vec3(.331,.211,.107),vec3(.171,.258,.273),cool)*ring;
   iris=mix(iris,vec3(.111,.085,.063),smoothstep(.736,.937,r));
   iris=mix(vec3(.031,.023,.023),iris,smoothstep(.47-edge*.43,.47+edge*.43,r));
   rgb=mix(iris,rgb,smoothstep(.941-edge*.46,.941+edge*.46,r));
   grain=(.715+.17*smoothstep(.0,.49,-uv.y)-.29*smoothstep(.3,.899,uv.y))*(1.-.39*smoothstep(1.,2.51,r));
   emit+=vec3(.897,.737,.564)*(1.-smoothstep(.062,.234+edge*.2,length(uv-vec2(-.279,.317))))/(1.+3.*edge);
 }else if(mat==35){
   float age=floor(tex.y)*.01;
   vec2 q=vec2(abs(tex.x),fract(tex.y));
   float fine=1.-smoothstep(.0007,.0033,length(tx)+length(ty));
   float top=q.y+.0027*sin(101.*q.x+complexion)+.0024*mineral;
   float brow=(1.-smoothstep(.005,.027,abs(top-.193)))*(1.-smoothstep(.039,.085,q.x));
   float lines=pow(.5+.5*sin(601.16*top),6.)*brow;
   float hollow=length((q-vec2(.0434,.141))*vec2(.71,1.));
   float eyeBag=(1.-smoothstep(.0006,.0022,abs(hollow-.0162)))*(1.-smoothstep(.126,.139,q.y));
   float smile=(1.-smoothstep(.0004,.0024,abs(q.x-.025-.461*(.102-q.y)+mineral*.0018)))
     *(1.-smoothstep(.008,.024,abs(q.y-.078)));
   float browFurrow=(1.-smoothstep(.002,.005,abs(q.x-.005-.16*(q.y-.16))))*(1.-smoothstep(.004,.017,abs(q.y-.168)));
   float cc=1.-smoothstep(.01,.047,length(q-vec2(.062,.11)));
   float warm=.021+cc*.036+.022*(1.-smoothstep(.01,.026,length(q-vec2(.0,.106))));
   rgb+=vec3(.49,-.46,-.31)*warm+vec3(.02,.079,.094)*mineral;
   grain*=1.-fine*age*(.13*lines+.153*eyeBag+.117*smile+.132*browFurrow);
   vec4 skin=cloud(q*vec2(18.,14.)+complexion*2.);
   float dusk=smoothstep(.296,.518,age)*(1.-smoothstep(.044,.079,q.y-.256*q.x))*smoothstep(.011,.031,q.x+.06-q.y*.782);
   float pores=hash21(floor(tex*831.+complexion));
   float flecks=smoothstep(.63,.91,pores+.47*(skin.g-.5))*fine;
   grain*=.949+.19*(skin.b-.5)+.123*mineral-.103*flecks;
   grain*=1.-dusk*(.092+flecks*.442);
   rgb=mix(rgb,rgb*vec3(.771,.926,.99),dusk);
   rgb+=vec3(-.022,.028,.034)+vec3(.041,-.033,-.014)*(skin.r-.5);
   rgb*=1.-.084*smoothstep(.114,.179,q.y);
   rough+=.202*mineral-.097*(1.-smoothstep(.006,.024,q.x));
 }else if(mat==19){
   // Skin oil, mottling and mottled work grime, attached in body space.
   vec2 skew=mat2(.784,.621,-.621,.784)*detailUV;
   vec4 mark=cloud(skew*3.741),pores=cloud(detailUV*13.13+.171*mark.zy);
   float dust=smoothstep(.543,.931,mark.r*.751+.32*pores.g);
   float speck=hash21(floor(detailUV*767.));
   float close=1.-smoothstep(.0005,.0025,length(tx)+length(ty));
   // A pore should not read as a scaled-up freckle on a fingertip.
   vec2 palm=detailUV+vec2(.049,.079)*complexion;
   vec4 cuticle=cloud(mat2(.387,.922,-.922,.387)*palm*71.+.34*pores.br+.061*mark.bg);
   float crease=pow(.5+.5*cos(926.*palm.y+4.26*mark.b+247.*palm.x),7.);
   crease*=smoothstep(.427,.784,mark.r+.182*(pores.b-.5));
   // Keep the pores finer than the folds and break up the regular
   // spacing between each cell of noise with a broader rotated layer.
   grain=.996+.042*(mark.b-.5)+.031*(pores.b-.5)-.023*dust+.021*(speck-.5)*close;
   grain*=1.+(.057*(cuticle.g-.5)-.037*crease+.443*(field.b-.62))*close;
   rgb=mix(rgb,rgb*vec3(.961,.925,.899),dust);
   rgb=mix(rgb,vec3(dot(rgb,vec3(.25,.64,.11))),.136);
   n=normalize(mix(N,n,.19)+(pores.rgb-.5)*.075+(cuticle.rgb-.5)*.217*close);
   rough=clamp(.454+.134*(pores.g-.5)+.097*(mark.b-.5)-.07*mineral,.321,.687);
   if(tex.y< -1.5){
    // Soot around the knuckles and below the grip.
    float stain=smoothstep(.382,.839,.39*mark.a+.48*pores.g+.28*cuticle.r-.058);
    rgb=mix(rgb,rgb*vec3(.741,.675,.601),.751*stain);
    grain*=.977+.097*pores.b-.128*stain;
    rough+=.234*stain;
   }
   if(tex.y>3.5){
    float dusting=smoothstep(.426,.76,pores.a*.39+.357*cuticle.b+.454*mark.g-.076);
    float spot=smoothstep(.861,.973,speck+.26*pores.b);
    // Both chart islands put the widest wrist 44 mm from the cuff.
    float reach=tex.y>3.673&&tex.y<3.9?smoothstep(.15,.296,4.-tex.y)
                                       :1.-smoothstep(.032,.14,tex.y-4.);
    float flour=dusting*(.089+.178*cuticle.r+.247*spot)*(.16+.84*reach);
    rgb=mix(rgb*vec3(1.01,1.061,1.014),vec3(.839,.762,.628),flour);
    rough=mix(rough,.779,flour);
   }
   if(tex.x<-.84){
    // The UVs on the king's hand store transverse position and distance
    // from the carpus. Locate folds on the bent joints in this frame so
    // they continue to follow the skin during extension.
    vec2 mm=vec2(tex.x+1.,-tex.y)*1000.;
    float around=1.-smoothstep(40.,51.,abs(mm.x));
    float phase=mm.y+1.03*mark.g+.43*pores.b+.171*sin(mm.x*.763);
    float theta=mm.x*.29;
    float root=phase-86.6+.005*mm.x*mm.x+2.01*sin(theta-.127);
    float pip=phase-(123.-.25*max(0.,-mm.x)-.0054*mm.x*mm.x);
    float dip=phase-142.6;
    float thumb=phase-82.-.219*(mm.x-61.);
    float d=mix(min(abs(pip),abs(root+.721*cos(theta))),abs(thumb),smoothstep(44.,56.,mm.x));
    if(mm.x>24.&&mm.x<49.)d=min(d,abs(dip));
    float joint=1.-smoothstep(.74,5.39,d);
    float side=1.-smoothstep(.51,.966,cos(theta));
    float edge=mix(side,1.,smoothstep(45.,58.,abs(mm.x)));
    float bias=3.42*d+.373*sin(1.17*mm.x)+mark.b*4.311+sin(d*4.32)*.376;
    float dark=pow(.5+.5*cos(bias),4.);
    float fold=joint*dark*edge*close*(.239+.749*pores.b);
    float slope=joint*sin(bias)*edge;
    n=perturb(N,(field.rg-.5)*.941+(cuticle.rg-.5)*.171+vec2(.0,.151*slope*close),dx,dy,tx,ty);
    float vein=abs(mm.x+3.3*sin(phase*.13)+.239*phase-10.4+(mark.g-.5)*1.73);
    vein=min(vein,abs(mm.x+.18*phase+6.61-4.21*cos(phase*.074)+(pores.g-.5)*.83));
    vein=(1.-smoothstep(.21,2.1,vein))*smoothstep(1.,23.,mm.y)*(1.-smoothstep(66.,86.,mm.y))*around;
    vein*=.33+.63*smoothstep(.162,.917,pores.b);
    rgb*=1.-vein*vec3(.055,.018,.008)-vec3(.009,.077,.066)*joint;
    grain*=1.-.147*fold-.013*vein+.029*(speck-.5)*close;
    rough-=.076*joint;
   }
 }else if(mat==64){
   // The translucent nail bed, pale crescent and ridges in the keratin.
   float edge=smoothstep(.622,.987,abs(tex.x));
   float moon=1.-smoothstep(.071,.182,tex.y+.147*tex.x*tex.x);
   float pale=smoothstep(.756,.93,tex.y-.041*tex.x*tex.x);
   rgb=mix(baseTint*vec3(1.027,.982,1.03),vec3(.862,.768,.66),pale*.59+moon*.254);
   float fluting=cos(tex.x*47.+tex.y*.671);
   n=normalize(N+vec3(.012,.011,.009)*fluting);
   grain=.951-.253*edge+.024*fluting;
   rough=.242+.219*edge;
 }else if(mat==34)grain=1.;
 if(mat==9||mat==10||mat==26||mat==8||mat==18||mat==3||mat==33){
   vec4 patina=cloud(tex*vec2(.767,1.691)+vec2(complexion,1.241));
   float oxide=smoothstep(.51,.77,patina.b+.27*(patina.a-.5));
   vec4 streak=cloud(tex*vec2(2.17,13.46)+.168*patina.gr);
   if(mat==9||mat==10){
    float scratch=smoothstep(.71,.948,streak.g)*smoothstep(.44,.679,patina.g);
    float grime=.347*oxide+.145*patina.g;
    rgb=mix(rgb,rgb*vec3(.866,.712,.573),oxide*.371);
    rough=clamp(.246+grime*.589+.093*(streak.b-.5)-.16*scratch,.125,.74);
    grain*=.858+.241*(patina.b-.5)+.151*(streak.g-.5)+scratch*.241-.298*grime;
    metal=mat==9?.877:.72;
    ${workedIron}
   }else if(mat!=26){
    grain*=.862+.287*(patina.b-.5)+.178*(streak.r-.5);
    rgb=mix(rgb,rgb*.707+vec3(.086,.062,.046),.64*oxide);
   }
   ${linkSurface}
 }
 if(mat>=65&&mat<=68){
   bool board=mat>66;
   vec2 uv=tex;
   vec2 s=board?vec2(.98,.936):vec2(.971,1.063);
   vec2 anchor=board?vec2(.5,.583):vec2(.5,.536);
   uv=(uv-anchor)*s+.5;
   vec2 xy=clamp(uv,vec2(.07),vec2(.93));
   vec3 crest=textureGrad(art,vec3(xy,(mat&1)==0?2.:1.),tx*s,ty*s).rgb;
   vec2 density=board?vec2(1.279,1.736):vec2(.701,1.09);
   vec3 coords=vec3(tex*density,board?13.:11.);
   vec4 fibre=textureGrad(scanBase,coords,tx*density,ty*density);
   vec4 thread=textureGrad(scanNormal,coords,tx*density,ty*density);
   vec4 dirt=cloud(tex*vec2(.633,1.076)+vec2(complexion,1.16));
   vec4 cuts=cloud(vec2(dot(tex,vec2(6.37,10.13)),dot(tex,vec2(-1.47,1.33)))+.17*dirt.rg);
   float gild=smoothstep(.355,.678,crest.g);
   float loss=smoothstep(.676,.885,cuts.b+.113*(dirt.g-.5))+.26*smoothstep(.547,.764,dirt.b);
   float low=smoothstep(.61,1.,1.-tex.y+.422*(dirt.r-.5)+.186*cuts.r);
   rgb*=mix(crest,vec3(.425,.286,.178),sat(loss*(board?.891:.341)+.398*low));
   float value=dot(fibre.rgb,vec3(.251,.639,.11));
   n=perturb(N,(thread.xy-.5)*(board?1.752:1.266),dx,dy,tx*density,ty*density);
   grain=(.576+.71*value+.295*(dirt.g-.5)+.143*(cuts.g-.5))*(1.-.31*low);
   metal=(board?.09:.224)*gild;
   microAO*=.732+.268*thread.a;
   rough=clamp((board?.524:.734)+.216*(thread.b-.5)-.19*gild+.316*loss,.294,.94);
 }
 if(mat==94){
   vec4 lashes=cloud(vec2(tex.x*1.41,abs(tex.y)*.455));
   n=normalize(N+.187*(lashes.rgb-.5));
   rough=.638+.149*(lashes.a-.5);
   grain=.618+.273*abs(tex.y)+.163*(lashes.b-.5);
 }else if(mat==92){
   // The wide horizontal pupil follows the long axis of the equine eye.
   vec2 iris=vec2(tex.x,tex.y*.783);
   float eyeD=length(iris);
   float edge=smoothstep(.487,.968,eyeD);
   float lit=1.-smoothstep(-.617,.221,tex.y);
   float angle=atan(iris.y,iris.x);
   float spokes=sin(56.*angle+.626*cos(9.246*angle+29.*eyeD));
   float lobe=.056*cos(26.*iris.x)+.043*sin(53.134*iris.x);
   float pupil=1.-smoothstep(.934,1.065,length(iris*vec2(1.747,3.327))+lobe*smoothstep(.061,.146,iris.y));
   rgb=mix(vec3(.177,.084,.033),vec3(.417,.193,.061),lit);
   rgb*=.882+.093*spokes-.467*edge;
   rgb=mix(rgb,vec3(.038,.022,.019),pupil);
   n=N;rough=.149;
   vec3 r=reflect(-V,n);
   float strip=(1.-smoothstep(.013,.293,abs(r.y-.247+.25*r.x*r.x)))*smoothstep(-.11,.535,r.x);
   float wick=smoothstep(.91,.999,dot(r,normalize(vec3(-.923,.26,.341))));
   float cold=smoothstep(.856,.997,dot(r,normalize(vec3(.68,.48,.546))));
   float waterline=smoothstep(.852,.999,-tex.y)*(1.-smoothstep(.037,.218,abs(tex.x-.292)));
   float eyelight=1.-smoothstep(.016,.076,length(iris-vec2(-.277,.132)+.147*V.xy));
   float rib=sin(143.*angle+.438*spokes+sin(18.*eyeD));
   vec3 amber=vec3(.059,.026,.009)*(.872+.227*spokes+.133*rib);
   amber*=lit*(1.-pupil)*(1.-smoothstep(.643,.852,eyeD));
   emit=(vec3(.077,.109,.138)*(.216*strip+.331*cold+.427*waterline)+vec3(.43,.206,.097)*wick+
    vec3(.618,.642,.671)*eyelight+amber+.0019)*(1.-.716*edge);
  }else if(mat==93){
   vec4 lip=cloud(tex*vec2(6.724,7.141));
   vec4 fuzz=cloud(tex*vec2(21.,16.)+.028*lip.rg);
   vec4 pores=cloud(tex*38.+.021*fuzz.br);
   float tissue=1.-smoothstep(.025,.116,tex.y+.003*(fuzz.b-.5));
   rgb*=mix(vec3(.301,.224,.186),vec3(.286,.247,.241),tissue);
   grain=.968+.21*(lip.b-.5)+.269*(fuzz.r-.5)+.146*(pores.b-.5);
   n=perturb(N,(fuzz.rg-.5)*.361+(pores.rg-.5)*.231,dx,dy,tx,ty);
   rough=.594+.136*(lip.b-.5)+.087*(pores.r-.5)-.03*tissue;
   microAO=smoothstep(.004,.529,baseTint.r);
  }
 if(mat==8||mat==33){
   // Flax yarn over broad compression folds. Vary the distance between
   // slubs in the weft. The scan supplies the softened, irregular gaps
   // and the stretched fibres take on a sheen at grazing angles.
   vec2 k=mat==8?vec2(2.681,2.967):vec2(3.336,3.77);
   vec2 st=k*tex+vec2(.346*complexion,.632);
   vec3 weave=textureGrad(scanBase,vec3(st,11.),tx*k,ty*k).rgb;
   vec4 yarn=textureGrad(scanNormal,vec3(st,11.),tx*k,ty*k);
   float thread=dot(weave,vec3(.332,.569,.099));
   vec4 dust=cloud(tex*1.739+vec2(.79,complexion));
   float soil=smoothstep(.489,.841,.716*dust.g+.462*dust.r);
   float coarse=mat==8?1.:.523;
   float depth=.214*(yarn.b-.5)+.416*(thread-.531);
   grain*=1.+coarse*(depth+.075-.298*soil+.236*(dust.b-.5));
   n=perturb(N,(yarn.xy-.5)*coarse*1.314+(field.xy-.5)*.326,dx,dy,tx*k,ty*k);
   rough=clamp(.71+.146*(yarn.a-.413)+.081*(dust.g-.5),.574,.941);
   microAO*=.728+.272*yarn.b;
   rgb=mix(rgb,rgb*vec3(.871,.762,.63),soil*coarse);
   if(tex.y>1.59){grain=mix(1.,grain,.426);n=normalize(mix(N,n,.57));rough=.841;}
 }
 if(mat==33){
   vec2 st=tex*vec2(1./.158,1./.209);
   vec2 wx=tx*vec2(1./.158,1./.209),wy=ty*vec2(1./.158,1./.209);
   vec3 pattern=textureGrad(art,vec3(fract(st),6.),wx,wy).rgb;
   float embroider=pattern.r;
   float goldThread=smoothstep(.381,.771,pattern.g);
   rgb=mix(rgb*vec3(.804,.949,.99),rgb*vec3(1.072,1.094,1.06)+vec3(.039,.023,.011),embroider);
   rgb=mix(rgb,vec3(.76,.506,.203),.412*goldThread);
   metal=.018+goldThread*.139;
   rough=.745-.284*embroider;
   grain*=.9+.052*embroider+.197*(field.g-.5);
 }
 #endif
 if(mat==13||mat==14||mat==15||mat==20||mat==24||mat==60||mat==61) {
   float a=mat==20?3.:mat==24||mat==61?5.:mat==60?12.:float(mat-13);
   vec2 sampleAt=tex;
   if(mat==13||mat==60||mat==24||mat==61){
    vec4 ripple=cloud(tex*vec2(.593,1.377));
    sampleAt+=(ripple.rg-.5)*vec2(.0093,mat==13?.0082:.0037);
   }
   vec3 paint=textureGrad(art,vec3(sampleAt,a),tx,ty).rgb;
   rgb*=paint;
   if(mat==14||mat==15){
    vec4 fray=cloud(tex*vec2(.92,1.39)+baseTint.r*.74);
    vec4 wear=cloud(tex*vec2(2.706,4.27)+fray.rb*.107);
    float dye=dot(rgb,vec3(.191,.679,.13));
    float edge=min(min(tex.x,tex.y),min(1.-tex.x,1.-tex.y));
    float mark=1.-smoothstep(.001,.005,abs(edge-.025)+fwidth(edge)*.32);
    float stain=smoothstep(.422,.916,.639*fray.b+.61*wear.r+.17*tex.x);
    float sunBleach=.51*smoothstep(.643,.894,wear.b+.294*(fray.g-.5));
    rgb=mix(rgb,vec3(.589,.472,.314),sunBleach*.536);
    rgb=mix(rgb,vec3(.711,.53,.289),mark*.486);
    grain*=1.09-.354*stain+.167*(fray.g-.5);
    float thread=smoothstep(.471,.789,dye);
    float twist=sin(tex.x*1030.+tex.y*671.);
    n=normalize(n+.094*(wear.rgb-.5));
    metal+=.246*thread;
    rough=mix(.796,.394+.061*twist,thread);
    #ifdef SILK
    float frayed=1.-smoothstep(.0,.027,hemCondition);
    rgb=mix(rgb,vec3(.593,.428,.244),(.57+.53*(wear.b-.5))*frayed);
    grain*=.902+.163*smoothstep(.05,.43,tex.x);
    #endif
   }
   if(mat==13||mat==60||mat==24||mat==61){
    vec4 wave=cloud(tex*vec2(2.519,3.77));
    n=normalize(N+.098*(wave.rgb-.5));
    float lead=smoothstep(.151,.482,dot(paint,vec3(.25,.59,.16)));
    rough=mix(.614,.213,lead);
    metal=.487*(1.-lead);
    emit=rgb*rgb*(mat==13||mat==60?2.881:mat==61?.034:2.19);
   }
 }
 if(mat==1||mat==4||mat==7||mat==2){
   vec3 q=p*.037;
   vec2 uv=vec2(q.x+q.z*.62,q.y+.093*q.z);
   vec4 stain=textureGrad(relief,vec3(uv,9.),vec2(dx.x+dx.z*.62,dx.y+.093*dx.z)*.037,vec2(dy.x+dy.z*.62,dy.y+.093*dy.z)*.037);
   grain*=.76+stain.b*.41;
   rgb+=vec3(.091,.037,-.035)*mineral;
   rgb=mix(rgb,rgb*vec3(.60,.70,.51),smoothstep(.60,.84,stain.b)*.65);
   rough=clamp(rough+.16*mineral,.22,.96);
 }
 if(mat==28){
   // Sediment, folded veins and oxidised partings in the exposed perimeter.
   vec2 a=vec2(p.x*.127+p.z*.091,p.y*.257);
   vec2 b=vec2(dx.x*.127+dx.z*.091,dx.y*.257);
   vec2 c=vec2(dy.x*.127+dy.z*.091,dy.y*.257);
   vec4 warp=textureGrad(relief,vec3(a*.31,9.),b*.31,c*.31);
   float stripe=sin(p.y*6.38+warp.r*6.91+warp.b*4.28+field.a*1.87);
   float vein=smoothstep(.846,.994,stripe)*smoothstep(.21,.668,warp.g);
   float dark=smoothstep(.554,.916,-stripe)*smoothstep(.317,.865,warp.r);
   grain*=1.051+.163*warp.b+.083*stripe+.131*vein-.14*dark;
   rgb=mix(rgb,vec3(.691,.572,.368),vein*.373);
   rgb+=vec3(.144,.053,-.061)*mineral;
 }
 if(mat==4&&p.y<2.356){
   float wet=1.-smoothstep(.086,1.622,p.y-mineral*.628);
   rough=mix(rough,.213,wet);
   rgb*=1.-.214*wet;
 }
 if(mat==6||mat==5){
   vec4 turf=cloud(p.xz*.153);
   vec4 fines=cloud(p.xz*.673);
   float moss=smoothstep(.35,.68,turf.b+.194*(fines.r-.5)+.426*mineral);
   grain*=.894+.53*(turf.g-.5)+.347*(fines.b-.5);
   rgb*=1.+vec3(-.15,.32,.15)*mineral;
   rgb=mix(rgb,rgb*vec3(.67,.869,.546),moss*.671);
   if(mat==6)rough=.84;
 }
 if(mat==1||mat==7){
   vec2 q=vec2(p.x+p.z,.159*p.y);
   vec4 drip=cloud(q*.157);
   vec4 pock=cloud(tex*.717);
   float dirty=smoothstep(.522,.846,drip.r+.219*(pock.g-.5)+.277*mineral);
   grain*=.973-.36*dirty+.236*(pock.b-.5);
   float slick=smoothstep(.392,.787,pock.b+drip.b*.26);
   if(mat==7&&p.y>7.2&&p.y<8.61){
    damp=slick*.479;
    rough=mix(.69,.212,slick);
   }else rough=mix(rough,.342,slick*.71);
 }
 if(mat==3||mat==18||mat==59){
   vec4 age=cloud(tex*.187);
   vec4 split=cloud(tex*vec2(1.133,.169)+age.gr*.23);
   grain*=.891+.391*(age.b-.5)-.27*smoothstep(.61,.827,split.g);
   rough=mix(.733,.316,smoothstep(.382,.663,split.b));
 }
 #ifndef PEOPLE
 if(mat==29){
   #ifdef MEADOW
    if(!gl_FrontFacing) n=-n;
    n=normalize(n+vec3(0.,.66,0.));
    grain*=.89+.16*tex.y;
   #else
    float vein=abs(tex.x-.5)*1.87;
    float edge=smoothstep(.38,.64,tex.y);
    if(edge>.153&&vein>.054&&sin(tex.y*84.+tex.x*27.)<-.936+.199*vein)discard;
   #endif
 }
 if((mat==5||mat==6)&&simple<.5){
  // Bend the impressions with the carts' road, including the turn at
  // the bridge. Use the gradient of the ellipse to rotate the slopes.
  vec2 g=p.xz*vec2(.78,1.);
  float theta=atan(g.x,g.y);
  float lane=length(g)-35.762+sin(7.*theta)*.364;
  lane-=4.356*(1.-smoothstep(.066,.215,abs(theta-.814)));
  float mask=1.-smoothstep(2.895,3.857,abs(lane));
  if(mask>.001){
   vec2 across=normalize(g*vec2(.78,1.)),along=vec2(across.y,-across.x);
   vec2 st=vec2(theta*4.1380285,lane*.125+.5);
   vec2 hx=vec2(dot(along,dx.xz)*.096,dot(across,dx.xz)*.125);
   vec2 hy=vec2(dot(along,dy.xz)*.096,dot(across,dy.xz)*.125);
   vec4 wear=textureGrad(relief,vec3(st,13.),hx,hy);
   vec2 drift=p.xz*.067;
   float wet=textureGrad(relief,vec3(drift,9.),dx.xz*.067,dy.xz*.067).b;
   float mud=mask*smoothstep(.071,.491,wear.a+.419*(wet-.49)-.096*mineral);
   damp=mask*smoothstep(.433,.677,wear.a+.562*(wet-.49)-.117*mineral);
   vec2 slope=mat2(along,across)*(wear.xy-.5)*1.426;
   n=normalize(mix(n,vec3(slope.x,1.,slope.y),.68*mask));
   n=normalize(mix(n,vec3(.0,1.,.0),.86*damp));
   rough=mix(rough,.395,mud);
   rough=mix(rough,.153,damp);
   vec4 grit=cloud(p.xz*1.337);
   float pool=damp*smoothstep(.61,.706,wear.a+.41*wet-.087*grit.r);
   n=normalize(n+vec3(grit.r-.5,0.,grit.g-.5)*(.192-.182*pool));
   grain*=.931+.237*(grit.g-.5);
   rgb=mix(rgb,vec3(.347,.232,.153),mask*.684);
   grain*=mix(1.,wear.b*1.629,mask)*(1.-.184*mud);
  }
 }
 #endif
 #ifndef PEOPLE
 if(p.y>11.&&scars[0].w>.01){
  float burn=0.;
  for(int i=0;i<16;i++){
   vec4 scar=scars[i];if(scar.w<.01)break;
   vec3 delta=scar.xyz-p;
   float dist2=dot(delta,delta);
   burn=max(burn,1.-dist2/(scar.w*scar.w));
  }
  if(burn>.01){
   vec2 st=vec2(p.x-p.z*.749,p.y+.472*p.z);
   float chips=cloud(.608*st).b+.26*cloud(3.21*st).a;
   float ash=smoothstep(.094,.81,burn+.36*(chips-.68)+.24*(field.a-.5));
   rgb=mix(rgb,rgb*vec3(.377,.321,.265),ash);
   rough=mix(rough,.99,ash);
  }
 }
 #endif
 ${weathering}
 #if defined(BOMBARD) || defined(BELL)
 if(mat==96||mat==97||mat==98){
  // Casting sand, runnels, flame staining and verdigris follow the
  // original metal as the barrel and its handles move independently.
  vec3 q=castPoint;
  // Work in turns. Explicit derivatives keep the seam sharp. On the
  // face of the lip continue the unwrap radially towards the throat.
  float radius=max(.001,length(q.xz));
  vec2 u=vec2(atan(q.x,q.z)*.1591549431,q.y+.729*radius);
  vec2 tangent=.1591549431*vec2(q.z,-q.x)/(radius*radius);
  vec2 sx=vec2(dot(dFdx(q.xz),tangent),dFdx(u.y));
  vec2 sy=vec2(dot(dFdy(q.xz),tangent),dFdy(u.y));
  // Sample different regions of the sheet for coarse as-cast grain
  // and fine polishing. Neither grain crosses a joint in the scan.
  vec2 fine=vec2(q.x+.61*q.z,q.y-.41*q.x);
  vec2 flatUV=vec2(.456,.436)+fine*.153;
  vec4 bronze=textureGrad(scanBase,vec3(flatUV,14.),dFdx(flatUV),dFdy(flatUV));
  vec4 dents=textureGrad(scanNormal,vec3(flatUV,14.),dFdx(flatUV),dFdy(flatUV));
  vec2 k=vec2(3.,.95);
  vec4 marks=textureGrad(relief,vec3(u*k,9.),sx*k,sy*k);
  k=vec2(7.,2.02);
  vec4 oxide=textureGrad(relief,vec3(u*k+marks.rg*.139,9.),sx*k,sy*k);
  k=vec2(33.,9.61);
  vec4 pitting=textureGrad(relief,vec3(u*k,9.),sx*k,sy*k);
  k=vec2(9.,.238);
  vec4 rain=textureGrad(relief,vec3(u*k+oxide.rb*.039,9.),sx*k,sy*k);
  float dotting=smoothstep(.616,.941,pitting.a+.084*(marks.b-.5));
  float wear=sat(.61*bronze.g+.411*dents.b+.5*(pitting.g-.5));
  float dirt=smoothstep(.473,.796,.398*marks.b+.36*oxide.r+.341*rain.r+.093*dotting);
  float patina=smoothstep(.547,.788,.311*marks.r+.43*oxide.g+.227*rain.b+.117*dotting);
  #ifdef BELL
  float trim=mat==97?1.:0.;
  float joint=min(min(abs(q.y+.403),abs(q.y+.61)),min(abs(q.y+.861),abs(q.y+1.031)));
  float shade=mat==96?.29*exp(-61.*joint):0.;
  // The inside is protected from the rain. The sound bow and raised
  // mouldings are polished from handling and impact.
  float smoke=smoothstep(.92,1.12,-q.y)*.033;
  patina*=.826-.463*smoothstep(.933,1.09,-q.y);
  #else
  float smoke=smoothstep(1.238,1.485,q.y+.063*(oxide.b-.5));
  smoke=max(smoke,1.-smoothstep(.417,.553,radius+.023*(oxide.b-.5)));
  float trim=mat==97?1.:0.;
  float joint=min(min(abs(q.y-.39),abs(q.y-.917)),min(abs(q.y-1.192),abs(q.y-.18)));
  float shade=mat==96?.46*exp(-37.*joint):0.;
  #endif
  float acid=.69*patina*(1.-.779*trim)*(1.-smoke);
  grain=clamp(.785+.475*wear+.437*(marks.r-.5)-.157*dirt-.153*dotting,.46,1.374);
  grain*=1.-shade;
  rgb=mix(baseTint,vec3(.202,.354,.305),acid*.89);
  rgb*=1.+.123*(rain.g-.5);
  rgb*=vec3(1.)-smoke*vec3(.517,.398,.312);
  rough=clamp(.276+.233*dirt+.219*acid+.32*smoke+.097*dotting+.24*(dents.b-.5)-.052*trim,.181,.889);
  metal=clamp(.907-.316*dirt-.44*acid-.461*smoke,.129,.94);
  microAO=.66+.34*dents.a-.132*dirt-.15*smoke;
  vec2 bruise=(dents.rg-.5)*.686+(pitting.rg-.5)*(.129+.151*patina)+.087*(oxide.rg-.5);
  {
    vec2 tx=sx*vec2(3.26,1.),ty=sy*vec2(3.26,1.);
    float steelClose=1.-smoothstep(.0029,.0142,length(tx)+length(ty));
    vec2 plate=u*vec2(3.26,1.);
    vec4 stain=marks;
    vec4 pits=textureGrad(relief,vec3(plate*18.769,9.),tx*18.769,ty*18.769);
    float pitting=hash21(floor(plate*1320.));
    float craters=smoothstep(.536,.822,oxide.r*.33+rain.b*.446+pits.g*.422);
    grain*=.992+.131*(pits.a-.5)*steelClose-.127*craters;
    bruise+=.121*steelClose*(pits.rg-.5)*(.61+craters);
    rough+=.066*craters;
    ${scoring}
    n=perturb(N,bruise,dx,dy,tx,ty);
  }
 }
 #endif
 float surfaceData=1.;
 #if !defined(PEOPLE) && !defined(GROVE) && !defined(SILK)
 if(simple<.5&&N.y>.78&&eyeD<39.&&(p.y>.16||(p.y< -5.76&&mat==7))&&(mat==5||mat==7||mat==18||mat==3||mat==59||mat==4||mat==39||mat==40||mat==1)){
  float rain=rainAmount*sat(exposed*1.27);
  float direct=smoothstep(.812,.978,N.y);
  vec4 water=cloud(p.xz*.319+field.gr*.063);
  float stone=mat==7?1.:mat==5?.831:mat==18?.739:.561;
  float puddle=smoothstep(.342,.667,water.b+.13*(water.r-.5)-.409*mineral);
  float film=direct*stone*sat(.426*wetFilm+.613*damp+.347*puddle+.817*rain*puddle);
  film*=sat(.079+1.094*exposed);
  if(p.y< -5.76){
    float hollow=.85*water.b+.19*water.g+.08*(water.r-.5)-.486*mineral;
    film=direct*(.076+.83*smoothstep(.447,.711,hollow));
  }
  if(film>.109){
    vec3 ring=rings(p.xz,1.86,14.88)+.431*rings(p.xz.yx,3.42,69.37).yxz;
    float l=1.-smoothstep(6.5,18.,eyeD);
    vec2 ripples=ring.xy*l*(p.y<0.?.047:.142+.055*rain);
    vec3 lake=normalize(vec3(.018*(water.g-.5)+ripples.x,1.,.019*(water.r-.5)+ripples.y));
    damp=max(damp,film*.761);
    n=normalize(mix(n,lake,film*.823));
    rough=mix(rough,.093+.126*(1.-water.b),film);
    grain*=1.-.163*film;
    vec2 q=clamp(mix(n.xz,lake.xz,.52+.386*film),-.195,.195);
    ivec2 wave=ivec2(clamp(round(q/.0297)+7.,vec2(0.),vec2(14.)));
    int f=int(round(film*7.));
    surfaceData=float((f<<8)|(wave.y<<4)|wave.x)/2048.;
  }
 }
 #endif
 if(mat==14||mat==15||mat==8||mat==33||mat==20){
  float satL=dot(rgb,vec3(.31,.58,.11));
  rgb=mix(vec3(satL),rgb,.796);
  if(mat==14||mat==15)grain*=.906;
 }
 if(mat==80){
  vec4 wax=cloud(tex*vec2(6.4,1.384)+.017*p.xy);
  float edge=1.-abs(dot(V,N));
  float warm=smoothstep(.115,.304,tex.y+.05*wax.b);
  grain=.943+.168*(wax.g-.5);
  rough=.333+.127*wax.r;
  n=perturb(N,(wax.rg-.5)*.134,dx,dy,tx,ty);
  emit+=vec3(1.08,.445,.061)*(.014+.256*warm+.055*edge);
 }
 if(mat==81){
  vec4 flour=cloud(tex*1.793);
  vec4 rise=cloud(tex*6.931+.146*flour.rb);
  vec4 crumb=cloud(tex*34.719+.136*rise.ba);
  vec4 crust=textureGrad(scanBase,vec3(tex*2.816,4.),tx*2.816,ty*2.816);
  vec4 crack=textureGrad(scanNormal,vec3(tex*2.816,4.),tx*2.816,ty*2.816);
  float toast=clamp(.447*flour.b+.337*rise.r+.206*crack.a,0.,1.);
  float meal=smoothstep(.567,.846,.613*rise.b+.436*flour.g+.232*crumb.g-.217*(1.-crack.a))*smoothstep(-.091,.74,N.y);
  float scored=smoothstep(.518,.772,baseTint.g);
  float bubble=smoothstep(.683,.911,crumb.a*.57+rise.r*.474+.121*(crust.r-.5));
  rgb*=mix(vec3(.698,.593,.49),vec3(1.124,1.139,1.116),toast);
  rgb=mix(rgb,vec3(.944,.864,.702),.483*meal+.127*scored);
  rgb*=1.-.283*bubble;
  n=perturb(N,(crack.rg-.5)*2.423+(rise.rg-.5)*.561+(crumb.rg-.5)*.427,dx,dy,tx,ty);
  grain=.819+.152*rise.b+.292*(crust.a-.5)+.316*(crack.a-.699)+.308*(crumb.b-.5);
  rough=.598+.213*meal;
  microAO*=.383+.617*crack.a;
 }
 if(mat==82||mat==83||mat==90){
  vec2 st=vec2(p.x-.376*p.z+.611*p.y,p.z+.784*p.y-.16*p.x);
  vec4 oil=cloud(st*.839);
  vec4 browned=cloud(st*3.731+.164*oil.gr);
  vec4 fine=cloud(7.136*mat2(.61,.79,-.79,.61)*st+.11*browned.ba);
  float lightness=.719*oil.b+.281*browned.b;
  float toasted=smoothstep(.581,.804,browned.g*.584+.369*oil.r+.2*fine.b);
  if(mat==90){
   vec2 cloth=tex*vec2(1.49,1.02);
   vec4 pores=textureGrad(scanNormal,vec3(cloth*3.619,13.),tx*5.39,ty*3.68);
   vec4 salt=cloud(47.6*mat2(.812,.583,-.583,.812)*st+.167*fine.ba);
   float dimple=smoothstep(.672,.934,.652*salt.g+.41*salt.a+.094*browned.b);
   float crack=smoothstep(.447,.801,.627*fine.b+.52*browned.g+.12*(pores.b-.5));
   float caramel=sat(.518*toasted+.27*crack+.074*salt.r+.101*(browned.b-.5));
   caramel+=.136*(1.-smoothstep(.13,.261,p.y-13.699));
   rgb*=mix(vec3(1.032,1.22,1.103),vec3(.788,.475,.318),caramel);
   grain=.941+.421*(oil.b-.5)+.313*(browned.b-.5)+.341*(fine.b-.5)-.097*dimple+.172*(salt.b-.5);
   rough=clamp(.183+.227*caramel+.164*(salt.b-.5)+.146*dimple,.141,.557);
   n=perturb(N,(pores.rg-.5)*.849+(salt.gr-.5)*.433+(fine.rg-.5)*.422,dx,dy,tx,ty);
   microAO*=.957-.143*crack-.172*dimple;
  }else if(mat==82){
    grain=.911+.223*(lightness-.5)+.252*(browned.b-.5)+.127*(fine.g-.5)-.27*toasted;
    rgb*=vec3(1.041,1.108,1.183);
    rough=.196+.186*lightness+.233*toasted;
    vec2 r=textureGrad(scanNormal,vec3(st*1.816,13.),dFdx(st)*1.816,dFdy(st)*1.816).xy;
    n=normalize(N+.092*(fine.rgb-.5)+.131*(browned.grb-.5)+vec3(r-.5,r.x-.5)*.362);
  }else{
    vec4 ripple=cloud(st*.567+.036*vec2(sin(time*.863938),cos(time*1.256637)));
    float slick=smoothstep(.387,.692,.63*browned.b+.46*ripple.g+.096*fine.g);
    grain=.829+.27*lightness+.209*(fine.b-.5);
    rgb*=mix(vec3(.716,.759,.838),vec3(1.177,1.423,1.421),slick);
    rough=.142+.169*browned.r;
    n=normalize(N+.21*(ripple.rgb-.5)+.124*(browned.rgb-.5)+.137*(fine.grb-.5));
  }
 }
 if(mat==84){
  float glint=1.-abs(dot(V,N));
  rgb=baseTint*(.581+glint);grain=1.;rough=.11;n=N;
 }
 if(mat==62){
  vec4 oxide=cloud(p.xz*24.56+p.yy*18.166);
  vec4 grit=cloud(p.xy*131.8+p.zz*151.2);
  grain=.834+.194*(oxide.g-.5)+.078*(grit.r-.5);
  rough=.233+.074*(oxide.b-.5);metal=.226;
  n=normalize(N+.078*(grit.rgb-.5));
 }
 #ifndef PEOPLE
 if(mat==85){
  vec2 key=tex*vec2(9.272,9.749);
  vec3 repeat=textureGrad(art,vec3(fract(key),6.),tx*9.5,ty*9.5).rgb;
  float brocade=smoothstep(.33,.78,repeat.g);
  float hem=min(tex.y,1.-tex.y);
  float binding=1.-smoothstep(.0024,.004,abs(hem-.069));
  float braid=1.-smoothstep(.0014,.0024,min(abs(hem-.047),abs(hem-.104)));
  float thread=1.-smoothstep(.00041,.00146,abs(hem-.082));
  float stripe=1.-smoothstep(.014,.015,abs(hem-.073));
  float seam=1.-smoothstep(.007,.042,min(abs(fract(11.*tex.x+9.*tex.y)-.5),abs(fract(11.*tex.x-9.*tex.y)-.5)));
  rgb*=.927+.135*repeat.r;
  rgb=mix(rgb,vec3(.763,.561,.342),.228*brocade+.411*stripe+.495*braid+.541*binding+.654*thread);
  grain*=.899-.117*seam;
  metal=.037*brocade+.117*stripe;
  rough=.83-.117*stripe;
 }
 if(mat>=69&&mat<=79){
  float layer=float(15+(mat-69)/4);
  vec4 coat=textureGrad(scanBase,vec3(tex,layer),tx,ty);
  vec4 relief=textureGrad(scanNormal,vec3(tex,layer),tx,ty);
  vec2 slope=(relief.rg-.5)*2.;
  float lengthZ=sqrt(max(.174,1.-dot(slope,slope)));
  n=perturb(N,slope/lengthZ,dx,dy,tx,ty);
  rgb=coat.rgb*baseTint;
  metal=clamp((coat.a-.019)*1.04,0.,.884);
  rough=clamp(relief.b,.235,.897);
  microAO*=.221+.779*relief.a;
  grain=.942+.058*relief.a;
  if(mat<=71){
    // Fruit skins take on a small wet highlight over a soft, waxy base.
    rough=.234+.344*rough;
    grain=1.038-.113*(1.-microAO);
    rgb=mix(rgb,vec3(dot(rgb,vec3(.241,.645,.114))),.103);
  }
  if(mat==72||mat==73){metal=.521+.27*metal;rough=.211+.374*rough;}
  if(mat==75||mat==76||mat==77||mat==79)grain=1.128;
 }
 if(mat==21||mat==63||mat==114||mat==115){
  vec2 q=tex*(mat>=114?vec2(.391,.555):vec2(1.,.592));
  vec4 stains=cloud(q*1.84+vec2(.13,.52));
  vec4 fleck=cloud(q*6.24);
  vec4 fibres=cloud(q*vec2(53.421,128.1));
  if(mat==21){
   vec2 plate=tex+(fleck.rg-.5)*.00077;
   rgb=textureGrad(warChart,plate,tx,ty).rgb;
   float edge=min(min(tex.x,1.-tex.x),min(tex.y,1.-tex.y)*.601);
   float dark=smoothstep(.0,.024,edge+.012*(fleck.g-.5));
   rgb*=.616+.363*dark;
  }
  float trough=smoothstep(.584,.826,stains.g*.796+fleck.r*.452);
  rgb*=mix(vec3(.987,.972,.94),vec3(.76,.612,.407),trough*.77);
  grain=.953+.181*(stains.b-.5)+.156*(fleck.b-.5)+.213*(fibres.g-.5);
  rough=.838;
  if(mat>=114){
    vec2 page=clamp(tex+(fleck.rg-.5)*.00065,.001,.999);
    vec3 pigment=textureGrad(art,vec3(page,float(mat-101)),tx,ty).rgb;
    float leaf=smoothstep(.381,.550,pigment.r-pigment.b)*smoothstep(.38,.56,pigment.g);
    float side=mat==114?1.-tex.x:tex.x;
    float crease=smoothstep(.0,.142,side+.006*(fleck.g-.5));
    float edge=smoothstep(.0,.028,min(min(side,1.-side),1.31*min(tex.y,1.-tex.y))+.016*(fleck.r-.5));
    rgb*=pigment*(.693+.307*edge)*(.536+.464*crease);
    metal=.723*leaf;
    rough=mix(.781,.269,leaf);
  }
  n=normalize(N+.086*(stains.rgb-.5)+.076*(fibres.rgb-.5));
 }
 #endif
 if(mat==91){
  float edge=1.-.417*smoothstep(.51,.998,abs(tex.x));
  float fibre=sin(tex.x*8.7+sin(tex.y*19.817))*clamp(1.-length(vec2(tx.x,ty.x)),0.,1.);
  float knot=1.-smoothstep(.006,.025,abs(fract(tex.y)-.489));
  grain=edge*(.93+.077*fibre-.139*knot);
  rough=.754;
  n=dot(N,V)<0.?-N:N;
 }
 ${pantrySurface}
 #ifndef PEOPLE
 ${braid}
 #endif
 ${emberSurface}
 vec3 base=pow(clamp(rgb*grain,vec3(.0),vec3(1.)),vec3(2.17));
 float cycle=time*.07853981634;
 if(mat==11||mat==12)emit=base*(mat==11?1.66:6.4)*(1.+.057*sin(107.*cycle+p.x*2.));
 #ifdef PEOPLE
 ${embers}
 #endif
 if(mat==58){
  vec2 q=vec2(p.x+p.z*.618,p.y-.443*p.z);
  vec4 a=cloud(q*4.13),b=cloud(q*13.91+a.rg*.077);
  float glow=sat((baseTint.r-.42)*1.86-.267*N.y+.543*(a.g-.5)+.416*(b.b-.5));
  float pulse=.928+.177*sin(71.*cycle+p.x*9.13+7.*b.r)+.089*cos(103.*cycle+p.z*6.13);
  float fault=1.-smoothstep(.009,.059,abs(a.b+.172*(b.b-.5)-.529));
  float crack=(.356+.644*sat(1.-N.y))*fault;
  glow=(.048+glow*.748+.46*crack)*pulse;
  glow*=1.-.371*smoothstep(.542,.752,b.r+.193*a.b);
  emit=vec3(3.74*glow,.648*glow*glow,.081*glow*glow*glow);
  base=vec3(.047,.036,.033)*(.491+.654*b.r)*(.693+N.y*.227);
  rough=.921;
  n=perturb(N,(b.rg-.5)*.808+(a.gr-.5)*.487,dx,dy,tx,ty);
  microAO=.286+.412*b.a;
 }
 if(mat==57){
  // Blue-black scale flakes off the billet in patches. The section that
  // has stayed in the coals longest radiates well past display white.
  vec4 scurf=cloud(vec2(p.x+p.z*.44,p.y-p.z*.367)*16.77+field.rg*.16);
  float heat=sat(1.-abs(p.x-4.177)*3.841+.264*(scurf.g-.5));
  float crust=smoothstep(.51,.74,.31*field.r+.45*scurf.b+.31*scurf.g);
  float core=(.445+.681*heat)*(1.-.95*crust);
  emit=mix(vec3(.181,.009,.003),vec3(3.986,.918,.084),heat*heat)*core;
  emit+=vec3(.752,.048,.008)*core*(.67+.23*scurf.a);
  base*=.381-.31*heat;
  metal=.592;
 }
 if(mat==22)base*=.061;
 float sky=smoothstep(-3.,2.,p.y);
 float hall=(1.-smoothstep(13.83,14.52,abs(p.x)))*(1.-smoothstep(4.025,5.12,abs(p.z-14.66)))*smoothstep(.77,1.4,p.y)*(1.-smoothstep(19.,19.55,p.y));
 float tower=(1.-smoothstep(7.1,8.6,abs(p.x)))*(1.-smoothstep(3.67,4.63,abs(p.z+2.732)))*smoothstep(20.,20.42,p.y)*(1.-smoothstep(28.,28.73,p.y));
 float indoor=hall+tower;
 sky*=1.-.90*indoor;
 float occ=visible(p,N);
 float viewDot=sat(dot(n,V));
 float rim=pow(1.-viewDot,4.);
 vec3 f0=mix(vec3(.033),base,metal);
 vec3 alb=base*(1.-metal*.85);
 float high=sat((p.y-4.)*.033);
 vec3 moon=vec3(.565,.836,1.098);
 float nl=sat(dot(n,sun));
 if(mat==29||mat==53||mat==54)nl*=.467;
 // R is hemispherical sky visibility, G a length-weighted openness and
 // B the square root of one-bounce irradiance from fires and glowing glass.
 float cover=sat(1.12*openSky);
 float ambientAO=.29+.71*smoothstep(.028,.66,room.g);
 vec3 dome=mix(vec3(.021,.038,.054),vec3(.168,.261,.341),sat(.5+.5*n.y));
 dome+=vec3(.049,.067,.081)*sat(dot(n,vec3(.549,.31,.79)));
 vec3 fill=dome*sky*(.078+.87*cover)*(.66+high*.25+.29*occ);
 vec3 reflected=vec3(.98,.462,.184)*(.006+sq(room.b)*1.092);
 vec3 light=alb*ambientAO*(fill*1.26+reflected+vec3(.015,.021,.025))*microAO;
 // Cold light through the lancets cuts across the candlelight, grazing
 // the upper cheek, the table, hanging metalwork and the stone reveals.
 if(hall>.001&&p.y>12.4){
  float u=p.x+.31*(p.z-10.);
  float falloff=exp(-.27*max(0.,p.z-10.));
  float beam=0.;
  for(int i=0;i<5;i++){
   float centre=i<2?-6.38+float(i)*4.23:3.3+3.34*float(i-2);
   float span=abs(u-centre);
   beam+=exp(-span*span*.34);
  }
  float moonlit=beam*falloff*hall*(.77+.88*flash);
  vec3 winDir=normalize(vec3(.36,.52,-1.));
  // Light returned by the illuminated parchment and a soft sidelight
  // from the standing candelabra. Keep the falloff local to the table.
  vec3 mapP=vec3(-4.28,13.955,14.633);
  vec3 dMap=(mapP-p)*vec3(.489,1.16,.787);
  vec3 key=normalize(vec3(-.932,.641,.629));
  float bounce=smoothstep(13.883,14.351,p.y)/(1.+dot(dMap,dMap));
  float parchment=.271+.573*sat(dot(n,normalize(vec3(.064,-.79,.628))));
  float side=sat(dot(n,key));
  light+=bounce*(vec3(.459,.27,.149)*alb*parchment+
      vec3(.913,.581,.367)*side*(alb+spec(n,V,key,max(.364,rough),f0)));
  light+=vec3(.153,.204,.237)*alb*sat(dot(n,normalize(vec3(.857,.31,-.18))))*bounce;
  light+=vec3(.195,.329,.513)*moonlit*(alb*(.25+sat(dot(n,winDir)))+spec(n,V,winDir,max(.33,rough),f0));
 }
 if(hall>.01&&p.y>7.14&&p.y<11.9){
  vec3 airDir=normalize(vec3(.785,.412,.321));
  float side=.045+.143*smoothstep(-.36,1.,dot(n,airDir));
  light+=vec3(.266,.399,.535)*side*hall*(alb+spec(n,V,airDir,max(.34,rough),f0));
 }
 vec3 R=reflect(-V,n);
 float geo=smoothstep(-.06,.167,dot(N,sun));
 light+=moon*occ*nl*geo*sky*(alb*.893+min(vec3(2.87),spec(n,V,sun,max(.209,rough),f0))*((mat==5||mat==6)?.28:.799))*(.54+.46*microAO);
 vec3 env=mix(vec3(.012,.018,.023),vec3(.113,.187,.248),smoothstep(-.27,.46,R.y));
 env+=vec3(.116,.161,.194)*smoothstep(.38,.72,dot(R,sun));
 env*=sky*(.137+.863*cover);
 env+=reflected*.682;
 vec3 fres=f0+(1.-f0)*pow(1.-viewDot,5.);
 if(mat==29||mat==53||mat==54)fres*=.051;
 #ifdef PEOPLE
 if(mat==49||mat==45||mat==51||mat==50)fres*=.137+.41*smoothstep(-.66,.31,N.y);
 #endif
 ${addReflections}
 light+=fres*env*ambientAO*microAO*(1.-.82*rough);
 if(mat==14||mat==15)light+=alb*vec3(.191,.197,.23)*(.416+.69*cover)*(.403+.759*sat(dot(-N,sun)));

 if(damp+wetFilm>.003){
  float glossy=sat(.787*damp+.293*wetFilm);
  float f=glossy*(.032+.853*pow(1.-viewDot,4.));
  light=mix(light,env*(.51+.54*occ),f);
 }
 if(metal>.1){
  vec3 r=R;
  // Broad sky, long furnace reflections and narrow window shapes. Broken
  // by the roughness of the oxide layer and interrupted by the room.
  float band=smoothstep(-.14,.66,r.y)*(.68+.32*r.x);
  float stripe=pow(sat(dot(r,normalize(vec3(-.31,.51,.79)))),38.);
  vec3 night=vec3(.162,.271,.357)*band+vec3(.96,1.26,1.57)*stripe;
  vec3 fire=vec3(.671,.246,.061)*pow(sat(1.-abs(r.y+.12)),16.)*(.47+.33*r.x);
  #ifdef PEOPLE
   float reflectedCloud=cloud(r.xy*.585+r.zy*.254).b;
   float mask=smoothstep(.39,.77,reflectedCloud);
   night*=.37+1.53*mask;
   fire*=.17+1.31*mask;
  #endif
  light+=metal*(1.-.594*finish)*(f0+rim*.21)*microAO*(night*(.146+.82*cover)+fire*(.187+1.69*room.b));
 }
 light+=flash*sky*(flashColor*(.24+sat(dot(n,normalize(vec3(.65,.83,-.24)))))*(alb+f0*.45)*1.69)*(.26+.74*cover);
 vec3 warm=vec3(0.);
 ivec3 cell=clamp(ivec3(floor((p+vec3(77.,16.5,66.))/2.75)),ivec3(0),ivec3(55,25,47));
 cell.x*=2;
 uvec4 A=texelFetch(lightIndex,cell,0);
 uvec4 B=texelFetch(lightIndex,cell+ivec3(1,0,0),0);
 for(int i=0;i<8;i++){
   int index=int((i<4?A:B)[i%4]);
   if(index==0)break;
   vec4 l=texelFetch(lightTable,ivec2(0,index),0);
   vec4 param=texelFetch(lightTable,ivec2(1,index),0);
   vec3 dir=l.xyz-p;
   float rr=dot(dir,dir);
   float atten=sq(sat(1.-rr/sq(param.x)))/(rr+.31);
   if(atten<.0001)continue;
   vec3 L=dir*inversesqrt(rr+.0001);
   float nd=sat(dot(n,L));
   float flicker=1.+param.z*(.57*sin(93.*cycle+param.w)+.31*sin(171.*cycle+param.w+1.57079633)+.37*sin(46.*cycle+param.w));
   int slot=int(param.y*.5);
   // Fade the small diffuse wrap on the far side of the terminator.
   // A binary test here leaves a moving hard line under the eyes.
   float horizon=(mat>=52&&mat<=54)?1.:smoothstep(-.51,-.15,dot(N,L));
   if(nd<.0001&&horizon<=0.)continue;
   float visibility=shellShadow(index-1,-dir,sqrt(rr),1./param.x,N,nd,simple);
   if(slot>0&&simple<.5){
    float dynamicV=lampVisibility(slot-1,p,N);
    visibility=param.z<.11?dynamicV:min(visibility,dynamicV);
   }
   float intensity=l.w*atten*flicker*visibility*max(horizon,smoothstep(.0,.18,nd));
   float lampR=sqrt(rough*rough+.015+.027/(.19+rr));
   vec3 glint=min(vec3(5.96),spec(n,V,L,lampR,f0))*1.079;
   if(damp>.003){
    vec3 r=reflect(-V,n);
    float horizon=sat(dot(normalize(L.xz),normalize(r.xz)));
    glint+=damp*vec3(2.23,1.63,.956)*pow(horizon,80.)*pow(sat(dot(r,L)),6.);
   }
   vec3 local=(alb*(nd*.766+.026)+glint*nd)*mix(.43,1.,microAO);
   if(mat==52||mat==38)local+=vec3(.659,.367,.217)*pow(max(vec3(.008),alb),vec3(.65))*sat(-dot(N,L));
   if(mat==53||mat==54)local+=alb*vec3(.391,.59,.31)*sat(-dot(N,L));
   #ifdef PEOPLE
   ${directionalGlint}
   if(mat==35||mat==34||mat==19||mat==31||mat==41){
    // The red component diffuses further around a cheek or ear than
    // green and blue. This softens the boundary between light and shade.
    float wrap=sat((dot(n,L)+.49)/1.49);
    local+=alb*(wrap-nd)*vec3(.419,.146,.066);
   }
   #endif
   warm+=intensity*fireColor(param.y-float(slot*2))*local;
 }
 ivec2 square=clamp(ivec2(floor(p.xz*.5+vec2(40.,32.))),ivec2(0),ivec2(79,63));
 uvec4 ids=texelFetch(movingIndex,square,0);
 if(ids.x>0u){
   for(int j=0;j<4;j++){
    int idx=int(ids[j]);if(idx==0)break;
    vec4 lantern=texelFetch(movingLight,ivec2(idx,0),0);
    vec3 d=lantern.xyz-p;
    float dd=dot(d,d);
    float bright=abs(lantern.w)*sq(sat(1.-dd*.069))/(dd+.193);
    vec3 l=d*inversesqrt(dd+.001);
    if(lantern.w<0.){
     // Soft penumbra from the stamped shade and the foot of the lamp.
     vec3 pole=texelFetch(movingLight,ivec2(idx,1),0).xyz;
     float cosine=dot(-l,pole);
     float lid=1.-smoothstep(.478,.708,cosine);
     float foot=1.-smoothstep(.549,.79,-cosine);
     bright*=.022+.978*lid*foot;
    }
    float nl=sat(dot(l,n));
    vec3 glint=f0*pow(sat(dot(n,normalize(l+V))),33.)*(1.23-rough)*4.27;
    if(damp>.003)glint+=damp*2.17*pow(sat(dot(l,reflect(-V,n))),22.);
    warm+=vec3(1.,.371,.084)*bright*(alb*(.192+.81*nl)+glint*nl);
   }
 }
 for(int i=0;i<12;i++){
   vec4 e=bursts[i];if(e.w==0.)break;
   vec3 d=e.xyz-p;
   float s=dot(d,d);
   warm+=vec3(1.,.272,.043)*e.w/(s+1.7)*sq(sat(1.-s*.0013))*(.21+.79*sat(dot(n,normalize(d))))*(alb+f0*.62);
 }
 if(mat==24||mat==11||mat==13||mat==60||mat==61){
   vec2 house=vec2(p.x+p.z*.73,p.y);
   vec4 smoke=cloud(house*vec2(.23,.12));
   vec4 glaze=cloud(house*vec2(1.21,.614));
   float temp=.943+.883*(smoke.g-.5)+.351*(glaze.b-.5);
   if(mat==61){
    float skyGlass=.371+.617*smoothstep(-.469,.719,R.y);
    emit*=vec3(.41,.851,1.41)*(skyGlass+flash*5.2)*(.3+sky);
   }else if(mat==24&&hall>.11&&p.z<10.4){
    // The hall windows look out onto the night. Alternate cool panes and
    // intermittent orange reflections from the fires below.
    float pane=dot(emit,vec3(.4,.5,.1));
    vec2 behind=vec2(p.x,p.y)-V.xy*5.86/max(.51,V.z);
    behind+=(glaze.rg-.5)*.684;
    float ridge=15.32+1.85*(cloud(behind*vec2(.046,.017)).r-.48);
    float outside=smoothstep(ridge-1.78,ridge+1.271,behind.y);
    float horizon=smoothstep(-.05,.464,-V.y);
    float wall=smoothstep(.0,.16,min(min(tex.x,1.-tex.x),tex.y));
    vec3 night=mix(vec3(.002,.006,.013),vec3(.017,.046,.083),outside);
    night+=vec3(.037,.079,.139)*horizon;
    vec3 burning=vec3(.114,.033,.007)*smoothstep(.651,.913,smoke.g+.087*glaze.r);
    night+=burning*(1.-outside)*(.754+.123*sin(cycle*63.+p.x*51.));
    // Hot wax and dust collect on the lower borders of the old glass.
    float soot=smoothstep(.193,.711,glaze.a+.26*smoke.r-.19*tex.y);
    night*=.689+.42*(1.-soot)+flash*(6.42+3.26*outside);
    vec3 gleam=vec3(0.);
    if(useGlints>.5&&simple<.5){
      vec3 ray=normalize(R+.105*(glaze.rgb-.5));
      gleam=polished(p,ray,.192)*(.042+.341*rim);
      // A standing flame is within a metre of each window. Project
      // its image through the rippled pane before applying the lead.
      if(p.x<0.&&ray.z>.12){
        vec2 torch=p.xy+ray.xy*(10.815-p.z)/ray.z;
        float h=(torch.y-14.968)*3.94;
        float phase=cycle*93.+(p.x< -4.27?0.:2.11);
        float dx=abs(torch.x-(p.x< -4.27?-6.382:-2.146));
        dx*=6.+1.64*h+.615*sin(phase);
        gleam+=vec3(1.051,.309,.093)*max(0.,.784+.434*glaze.r+.155*sin(phase))*
          exp(-max(.0,dx*dx)-.74*h*h);
      }
    }
    emit=pane*(.499+.501*wall)*night+gleam*smoothstep(.083,.29,pane);
    light*=.199;warm*=.163;
   }else if(mat==13||mat==60){
    float alpha=sat(dot(emit,vec3(.41,.47,.12))*4.14);
    float soot=1.-smoothstep(.174,.512,tex.y+smoke.r*.074);
    vec3 spill=textureLod(art,vec3(tex,mat==13?0.:12.),4.904).rgb;
    float bubble=.833+.311*glaze.g-.219*smoke.b;
    float border=mat==13?smoothstep(.334,.533,length(tex-.5)):smoothstep(.36,.493,max(abs(tex.x-.5),abs(tex.y-.5)));
    emit=mix(emit,spill*spill,.224);
    emit+=spill*vec3(.198,.283,.339)*alpha;
    emit*=mix(vec3(.58,.646,.71),vec3(.274,.446,.753),tower)*(.81+1.69*flash);
    emit*=bubble*(1.-.661*border)*(1.-.361*soot);
    emit+=vec3(.138,.075,.021)*(.58+.62*glaze.b)*pow(1.-sat(dot(V,n)),4.);
   }else if(mat==24){
    // View-dependent falloff to a source a little behind the glass.
    // Lead stays fixed. Only the light and the occasional silhouette move.
    float h=fract(dot(baseTint,vec3(9.439,5.737,7.123)));
    vec3 T=normalize(vec3(N.z,0.,-N.x)+vec3(1.e-5));
    vec2 parallax=vec2(dot(V,T),V.y*.399)/max(.391,dot(N,V));
    vec2 pane=tex-parallax*.135;
    vec2 focus=pane-vec2(.233+.511*h,.327+.189*h);
    float glow=exp(-dot(focus*vec2(1.,2.15),focus*vec2(1.,2.15))*2.8);
    float occlude=1.;
    if(h>.38&&h<.707){
     vec2 man=vec2(.593+.91*sin(cycle*(3.+floor(5.*h))+49.*h),.517+.031*sin(cycle*43.+h));
     vec2 q=(tex-parallax*.067-man);
     float body=length((q+vec2(.0,.265))*vec2(1.59,1.));
     float head=length(q*vec2(.6,1.));
     occlude=1.-.596*(1.-smoothstep(-.052,.073,min(body-.258,head-.071)));
    }
    float flame=.911+.087*sin(137.*cycle+h*52.71)+.121*sin(53.*cycle-h*72.945);
    if(p.y>37.6){
     // A shutter partway across the inner reveal of the upper gallery.
     float pull=smoothstep(.24,.9,h);
     float u=mix(pane.x,1.-pane.x,step(.47,h));
     float fabric=1.-smoothstep(.06+.203*pull,.18+.298*pull,u+.027*glaze.g);
     emit*=mix(vec3(.831,.593,.391),vec3(1.12,1.038,1.065),h);
     emit*=1.-.76*fabric;
    }
    float jamb=smoothstep(.0,.093,min(min(tex.x,1.-tex.x),tex.y));
    emit*=vec3(1.,.729,.481)*(.726+.463*smoke.r)*(.456+.97*glow)*flame*occlude*(.471+.529*jamb);
   }else if(mat==11){
    emit*=vec3(.89,.681,.443)*(.65+.57*smoke.r);
   }
   emit*=max(.11,temp);
 }
 vec3 color=light+warm+emit;
 #ifdef PORTRAIT
 if(mat==43){
  // The cornea sits inside a socket. The extended source at a close
  // brazier is masked by the brow and lids, even under a raised gaze.
  vec3 cornea=light*.691+warm*.351;
  color=cornea/(1.+dot(cornea,vec3(1.615,2.983,.391)))+emit;
 }
 #endif
 ${contactSurface}
 if(mat==13||mat==24||mat==11||mat==60||mat==61)color=emit+.18*light+.14*warm;
 if(tower>.0&&p.x>-.85&&mat!=13&&mat!=24&&mat!=60){
  // Project the actual panes of the rose and the two lancets into the nave.
  // Widen their penumbra with distance from the glass.
  float d=p.z+6.286;
  vec2 proj=p.xy-vec2(3.123,26.087)+d*vec2(-.124,.989);
  vec2 local=proj/3.282;
  float inside=1.-smoothstep(.437,.517,length(local));
  bool aisle=abs(proj.x)>1.808;
  if(aisle){
   local=vec2((abs(proj.x)-2.796)/1.556,(proj.y+1.413)/4.346);
   inside=1.-smoothstep(.418,.518,max(abs(local.x),abs(local.y)));
   inside*=smoothstep(.014,.059,abs(local.x));
  }
  if(inside>.0){
   vec3 glass=textureLod(art,vec3(.5+local,aisle?12.:0.),clamp(1.7+.487*d,1.83,5.19)).rgb;
   float transmit=inside*tower*smoothstep(.06,.743,d)*(1.-smoothstep(5.76,7.419,d));
   float intensity=sat(dot(n,normalize(vec3(-.124,.989,-1.))));
   vec3 wash=glass*glass*vec3(.984,1.17,1.52);
   color+=mix(wash,glass*vec3(.139,.216,.45),.215)*transmit*alb*(intensity+.131)*(1.584+flash*5.33);
  }
 }
 #ifdef MEADOW
 // A waxy translucent blade receives broad sky light on both faces.
 float leafEdge=smoothstep(.12,.862,tex.y);
 float silver=sat(dot(-V,sun));
 color*=vec3(.375,.369,.434)+.182*leafEdge;
 color+=vec3(.056,.071,.125)*sky*occ*alb*(.31+.69*leafEdge)*(.421+silver*silver*1.69);
 #endif
 if(mat==29)color+=alb*(sky*.012+rim*.073);
 if(mat==8||mat==14||mat==15)color+=rim*alb*.223*sky;
 if(mat==19||mat==35||mat==34||mat==41)color+=alb*vec3(.013,.008,.006)*(1.-sky+.4);
 #ifdef PEOPLE
 if(mat==47){
  float sparkle=pow(sat(dot(R,normalize(vec3(-.51,.67,.42)))),81.);
  sparkle+=.67*pow(sat(dot(R,normalize(vec3(.438,.121,.637)))),68.);
  if(tex.x>2.){
   // Refract through the actual crown facets. Trace two bounces off
   // the back of the cut stone in the tangent plane. Both the pattern
   // seen through the flat table and the returned light move with V.
   float group=floor(.25*tex.x+.5);
   vec2 q=tex-vec2(group*4.,0.);
   float ior=base.r>base.g?1.76:1.58;
   vec3 tangent=dx*ty.y-dy*tx.y;
   tangent*=sign(tx.x*ty.y-ty.x*tx.y)*inversesqrt(max(1.e-23,dot(tangent,tangent)));
   mat3 basis=mat3(tangent,cross(n,tangent),n);
   vec3 inside=transpose(basis)*refract(-V,n,1./ior);
   float sector=6.2831853/(9.+group);
   float fill=.0,depth=.94;
   for(int j=0;j<2;j++){
    vec2 spot=q+inside.xy*(.28+.37*(1.-length(q)));
    float phi=atan(spot.x+.000001,spot.y+.000001);
    float k=floor(phi/sector+float(j)*.5);
    float a=(k+.5-float(j)*.5)*sector;
    float variation=sin(12.37*k+3.38*group+float(j)*.91);
    float pitch=.728+.044*variation-.061*smoothstep(.18,.46,length(spot));
    vec3 back=vec3(sin(a)*sin(pitch),cos(a)*sin(pitch),-cos(pitch));
    float d=max(0.,dot(inside,back));
    float t=clamp((.607-dot(vec3(q,depth-.94),back))/max(d,.025),.0,1.58);
    q+=t*inside.xy;
    depth+=t*inside.z;
    inside=reflect(inside,back);
    fill+=.166*variation+.233*(1.-d);
   }
   vec3 returning=basis*normalize(vec3(inside.xy,max(.17,abs(inside.z))));
   vec3 lightIn=useGlints>.5?polished(p,returning,.127):vec3(.13);
   // Absorption in the longer, double-reflected path leaves white
   // glints on the crown but saturated flashes down in the pavilion.
   vec3 tone=base/max(.018,max(base.r,base.g));
   float cut=1.-smoothstep(.125,.59,max(length(tx),length(ty)));
   float returnKey=pow(sat(dot(returning,normalize(vec3(-.93,.64,.629)))),11.);
   vec3 transmission=(.31*tone+.69*tone*tone)*(.052+clamp(fill,-.14,.34)*.176);
   transmission*=.223+returnKey*1.956+min(vec3(3.481),lightIn*3.28);
   transmission*=mix(1.,.588,smoothstep(.582,.963,length(tex-vec2(group*4.,0.))));
   color=color*.768+mix(tone*.026,transmission,cut)+vec3(1.04,.926,.754)*sparkle+.121*rim;
  }else{
   color+=vec3(.681,.598,.476)*sparkle+.108*rim+alb*(.138+.151*sat(-N.y));
  }
 }
 #endif
 if(mat==94)color*=.347+.137*sat(abs(tex.y));
 if(mat==92){color*=.317*(1.-.748*smoothstep(.41,.964,abs(tex.y)));color+=.579*emit;}
 if(mat==93){
  color*=microAO*.619;
  color+=microAO*vec3(.011,.012,.014)*(.647+.846*sat(dot(N,sun)));
 }
 if(mat==49){
  float shine=pow(sat(dot(reflect(-V,n),sun)),3.)*(.28+sky*occ);
  color+=vec3(.021,.034,.055)*rim*(.439+sky)+vec3(.033,.054,.069)*shine;
  #ifdef EQUINE
  vec3 combAxis=lay-N*dot(lay,N);
  float axisFade=smoothstep(.024,.284,dot(combAxis,combAxis));
  vec3 T=combAxis*inversesqrt(max(1e-5,dot(combAxis,combAxis)));
  vec3 fillDir=normalize(vec3(.782,.48,-.41));
  float rimBand=sat(dot(fillDir,N))*(1.-sat(dot(n,V)));
  float comb=pow(sat(1.-sq(dot(T,normalize(V+fillDir)))),6.);
  color+=alb*vec3(.186,.217,.291)*(.216+.541*sat(n.y)+.416*rimBand);
  // Broad cool light over the withers. Fine hairs catch the skylight
  // where the coat turns away from the distant fire.
  float velvet=smoothstep(.173,.789,1.-viewDot)*(.42+.58*sat(N.y+.324));
  color+=vec3(.025,.036,.062)*velvet*sky*(.38+.62*grain)*axisFade;
  color+=vec3(.093,.116,.143)*rimBand*comb*axisFade*(.261+.878*sky);
  #endif
 }
 if(mat==25)color+=rim*vec3(.054,.036,.019)*(1.+.3*warm);
 #ifdef PEOPLE
 if(mat==45||mat==48){
  vec3 T=normalize(dx*ty.x-dy*tx.x);
  float ndh=dot(T,normalize(V+sun));
  float sheen=pow(sat(1.-ndh*ndh),13.);
  color+=vec3(.086,.113,.136)*sheen*(.41+rim*2.34)*(.151+.85*sky*occ);
  color+=vec3(.027,.015,.008)*rim*(.73+.85*room.b);
 }
 #endif
 #ifdef PEOPLE
 if(mat==35||mat==19||mat==31||mat==34||mat==41){
  color=vec3(dot(color,vec3(.259,.529,.212)))*.093+.867*color;
  color+=vec3(.083,.058,.042)*rim*(.46+.54*sky);
 }
 #ifdef PORTRAIT
 // The mouth cavity and inner corners of the eyes are open in the
 // scan. Light reaching the underside of the skin is absorbed in tissue.
 if(mat==41){
  vec2 lip=vec2(abs(restFace.x),abs(restFace.y-.0554));
  float mouth=(1.-smoothstep(.023,.032,lip.x))*(1.-smoothstep(.003,.0085,lip.y))*smoothstep(.049,.061,restFace.z);
  float hollow=1.-smoothstep(.074,.0817,restFace.z+22.3*sq(lip.x));
  color*=1.-mouth*vec3(.792,.914,.939)*(.237+.763*hollow);
  if(!gl_FrontFacing)color=vec3(.0037,.0011,.00083);
 }
 if(mat==42){
  float deep=smoothstep(.054,.072,restFace.z)*(1.-smoothstep(.01,.025,abs(restFace.x)));
  color*=.51+.731*deep;
 }
 #endif
 #endif
 #ifdef SILK
 float scatter=smoothstep(6.,32.,p.y)*(.21+.91*sat(dot(-n,sun)));
 color+=scatter*(vec3(.529,.517,.614)*alb+vec3(.005,.009,.016))*(.69+.45*cover);
 #endif
 if(mat==17||mat==29)color+=alb*moon*sat(dot(-n,sun))*.169;
 if(mat==91)color+=alb*vec3(.024,.013,.009);
 if(mat==28)color+=alb*vec3(.044,.064,.092)*sat(.7+.3*n.y);
 color*=mix(mat==28?.423:.58,1.,smoothstep(-13.,-4.,p.y));
 #ifdef PEOPLE
 // Values above one belong to tissue. Carry the square root of its
 // red albedo so the later scattering integral can separate the surface
 // pigment from the incident light. The LDR path ignores this channel.
 if((mat==41||mat==19)&&simple<.5&&gl_FrontFacing)
   surfaceData=1.5+sqrt(max(.0001,base.r));
 #endif
 fragColor=vec4(haze(color,p),surfaceData);
}
`;
