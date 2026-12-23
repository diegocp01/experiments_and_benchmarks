// Fairmont gallery, built on the same banked cross sections as the track.
// The materials work in metres. The diffuser, reflector, projected pool,
// bodywork reflection and concrete bounce all use the same 4 m spacing.
import * as T from 'three'
import {at,pos,vec,yaw,Batch,tint,basic,drawTex} from './mesh.js'
import {sample} from '../track.js'

function lining(maps,ceiling){
 const m=basic({side:T.DoubleSide})
 m.onBeforeCompile=s=>{
  s.uniforms.concreteNoise={value:maps.noise}
  s.vertexShader='varying vec2 station;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstation=uv;')
  s.fragmentShader='uniform sampler2D concreteNoise;varying vec2 station;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 st=station;
   vec2 g=texture2D(concreteNoise,st*vec2(.0134,.092)).ra;
   vec2 pores=texture2D(concreteNoise,st*vec2(.086,.069)).ra;
   vec2 micro=texture2D(concreteNoise,st*.86).ra;
   vec2 streak=texture2D(concreteNoise,st*vec2(.12,.0027)).ra;
   float patina=clamp(.74+g.r*.27+pores.r*.184+micro.y*.139-.194*streak.y,.6,1.14);
   float stripe=fract((st.x+.5)*.25);
   float light=pow(.5-.5*cos(stripe*6.2831853),1.44);
   float aperture=smoothstep(1638.,1647.,st.x)*(1.-smoothstep(1864.,1874.,st.x));
   float pool=aperture*(.76-.24*cos(.78539816*(st.x-1.1)));
   float portal=max(1.-smoothstep(1524.,1544.,st.x),smoothstep(1922.,1951.,st.x));
   vec2 pitch=${ceiling?'vec2(4.,.723)':'vec2(1.997,.565)'};
   vec2 d=(fract(st/pitch+.5)-.5)*pitch;
   vec2 line=1.-smoothstep(vec2(.0035),vec2(.016)+fwidth(st)*.75,abs(d));
   line*=1.-smoothstep(vec2(.08),vec2(.29),fwidth(st));
   vec2 lip=1.-smoothstep(vec2(.0023),vec2(.017)+fwidth(st)*.83,abs(d-.016));
   float seam=1.-line.x*.32-line.y*.26+lip.y*.137+lip.x*.056;
   float grime=smoothstep(.645,.84,streak.x+.091*pores.y-.08*g.x);
   ${ceiling?`
    float x=abs(st.y);
    float flare=exp(-abs(x-3.12)*1.58);
    vec3 col=vec3(.067,.044,.034)+vec3(.298,.158,.065)*(.29+.71*light)*flare;
    col+=vec3(.039,.026,.019)*light;
    col*=.79+.39*pores.y-.18*grime;
    col+=(.06+smoothstep(1.,5.4,-st.y)*.34)*pool*vec3(.94,1.,1.16);
    col+=vec3(.38,.37,.39)*portal;
    col*=1.-smoothstep(4.44,5.79,x)*.7;
   `:`
    float high=smoothstep(.4,4.3,st.y);
    float rolloff=.43+.57*smoothstep(.93,2.14,st.y)-.68*smoothstep(4.1,5.47,st.y);
    float glow=exp(-.32*pow(abs(st.y-3.73),2.));
    vec3 col=vec3(.149,.079,.046)*(.62+.42*pores.x);
    col+=vec3(.44,.219,.069)*(.13+.87*light)*glow;
    col+=vec3(.165,.193,.23)*pool*(.43+.52*high);
    col+=vec3(.79,.825,.91)*portal;
    col*=rolloff*(1.-.196*grime*high);
    col*=1.-.21*(1.-smoothstep(.01,.092,abs(st.y-1.58)));
    col*=1.-.11*(1.-smoothstep(.04,.83,abs(st.y-1.27+.11*pores.y)));
   `}
   outgoingLight=col*diffuseColor.rgb*seam*patina;
   #include <opaque_fragment>
  `)
 }
 m.customProgramCacheKey=()=>ceiling?'Gallery soffit':'Gallery panels'
 return m
}
function serviceLabel(){
 const t=drawTex(512,256,(c,w,h)=>{
  c.fillStyle='#192329';c.fillRect(0,0,w,h)
  c.fillStyle='#eae7d7';c.fillRect(11,12,490,232)
  c.fillStyle='#b81209';c.fillRect(21,21,221,214)
  c.fillStyle='#168457';c.fillRect(252,21,238,214)
  c.fillStyle='#fff';c.textAlign='center'
  c.font='900 83px Arial';c.fillText('SOS',130,154)
  c.font='bold 48px Arial';c.fillText('SORTIE',371,105)
  c.beginPath();c.moveTo(287,166);c.lineTo(363,123);c.lineTo(363,148);c.lineTo(453,148);c.lineTo(453,184);c.lineTo(363,184);c.lineTo(363,209);c.fill()
 },false)
 return basic({map:t,side:T.DoubleSide})
}
export function tunnelMaterials(maps){
 return {roof:lining(maps,true),lining:lining(maps,false),safety:serviceLabel()}
}
export function gallery(g,materials,casework,lamps){
 const wall=new Batch(),roof=new Batch(),labels=new Batch()
 function add(i,a,b,p){
  const l=a.half+.495,r=b.half+.495,Y=5.35
  const level=.76+.17*Math.cos(Math.floor(i/4)*6.84)+.07*Math.sin(i*.17)
  roof.quad(at(a,-l,Y),at(b,-r,Y),at(b,r,Y),at(a,l,Y),tint(0xffffff,.965+.035*level),i,-l,i+1,l)
  const open=i>=1640&&i<1872,span=i%8<2
  for(const side of [-1,1]){
    const j=side*l,k=side*r,sea=open&&side<0
    const panel=(batch,d,y,y1,color,u0=0,u1=1,v0=0,v1=1)=>{
      batch.quad(at(a,j+side*d,y),at(b,k+side*d,y),at(b,k+side*d,y1),at(a,j+side*d,y1),color,u0,v0,u1,v1)
    }
    if(!sea||span){
     panel(wall,0,0,5.44,tint(sea?0xfff9eb:0xfffcf2,sea?1.89:.722+level*.198),i,i+1,0,5.44)
     panel(casework,-.026,1.209,1.267,0x513522)
     panel(casework,-.025,1.272,1.357,0xbb8e5c)
     if(i%8===0){
        casework.box(at(a,j-side*.029,3.125,.038),.07,4.167,.067,0x503c31,yaw(a))
        casework.box(at(a,j-side*.069,3.125,.069),.013,4.12,.018,0xc79d68,yaw(a))
     }
    }
    if(sea&&span){
      const xb=i%8===0?a:b,d=side*(xb.half+.495)
      const hue=i%8===0?0xf3e4d0:0xbaa792
      casework.quad(at(xb,d,.418),at(xb,d+side*1.74,.418),at(xb,d+side*1.74,5.59),at(xb,d,5.59),tint(hue,2.18))
      panel(casework,1.74,.418,5.59,0xc0b9a8)
    }
    if(sea)panel(casework,.09,-1,.95,0x554539)
    panel(casework,-.01,4.65,5.448,sea?0xa59882:0x483529)
    for(const [d,y,v,col] of [[-.14,4.47,.067,0x39291e],[-.15,4.52,.015,0x976844],[-.15,4.62,.11,0x251e1a],[-.16,4.69,.027,0x976e4f],[-.16,4.85,.08,0x231917],[-.16,4.938,.031,0x9c6b49]]){
      if(!sea||y>4.64)panel(casework,d,y,y+v,col)
    }
    if(i%4===0){
     casework.box(at(a,j-side*.14,4.825),.26,sea?.426:.93,.079,0x34322e,yaw(a))
     casework.box(at(a,j-side*.28,4.885),.023,.638,.045,0x9b7653,yaw(a))
    }
    const strip=(x,y,z,w,col,batch=casework)=>batch.quad(at(a,side*x,y),at(b,side*x,y),at(b,side*z,w),at(a,side*z,w),col)
    // Sloped silver return and the two luminous tubes inside each recess.
    strip(2.82,5.353,2.932,5.236,0x735642)
    strip(2.932,5.236,3.3,5.236,0x231e1c)
    strip(3.3,5.236,3.464,5.353,0xb99361)
    strip(3.514,5.141,3.581,5.222,0x86583a)
    strip(3.581,5.222,3.611,5.344,0x34231f)
    if(i%4<3){
      const lit=tint(0xffbd69,7.6+2.6*level)
      strip(2.937,5.233,2.996,5.209,tint(0xffcc81,.97))
      strip(2.996,5.209,3.091,5.209,lit,lamps)
      strip(3.091,5.209,3.128,5.209,0xd3aa6f)
      strip(3.128,5.209,3.244,5.209,lit,lamps)
      strip(3.244,5.209,3.295,5.233,tint(0xffcb83,1.38))
    }else{
      casework.box(at(a,side*3.12,5.225,.115),.47,.187,.119,0x473626,yaw(a))
      casework.box(at(a,side*3.38,5.261,.125),.29,.111,.056,0xc3936a,yaw(a))
    }
    if((!sea||span)&&i%4===1){
      casework.box(at(a,j-side*.105,1.12,.34),.186,.103,.065,0x4a453b,yaw(a))
      lamps.box(at(a,j-side*.168,1.122,.305),.059,.076,.031,tint(side>0?0xff5932:0xfff8d4,2.67),yaw(a))
    }
    if(side>0&&i%54===38){
      const mid=sample(i+.5),d=mid.half+.24
      casework.box(at(mid,d,1.702),.382,1.517,.919,0x482420,yaw(mid))
      casework.box(at(mid,d-.204,1.702),.042,1.439,.856,0xbc2113,yaw(mid))
      casework.box(at(mid,d-.231,1.884),.023,.688,.612,0x342820,yaw(mid))
      casework.box(at(mid,d-.251,1.884),.019,.606,.157,0xbe2c18,yaw(mid))
      labels.quad(at(mid,d-.068,2.65,-.611),at(mid,d-.068,2.65,.611),at(mid,d-.068,3.256,.611),at(mid,d-.068,3.256,-.611),tint(0xffffff,1.28))
    }
  }
 }
 function seal(){
  wall.mesh(g,materials.lining,true,false,'Fairmont · panel lining')
  roof.mesh(g,materials.roof,true,false,'Fairmont · concrete soffit')
  labels.mesh(g,materials.safety,false,false,'Fairmont · emergency exits')
 }
 return {add,seal}
}
