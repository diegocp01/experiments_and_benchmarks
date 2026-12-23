import * as T from 'three'
import {batch,tau} from '../terrace/kit.js'
import {std,drawTex,tint} from '../world/mesh.js'
const {cos,sin}=Math
// Follow the neck joint with a quilted stand collar. The arc descends at
// the larynx and rolls in under the jaw, clear of the driver's chin.
function collar(g,team){
 const map=drawTex(512,112,(c,w,h)=>{
   c.fillStyle='#101823';c.fillRect(0,0,w,h)
   c.fillStyle=team.trim;c.fillRect(0,0,w,10);c.fillRect(0,101,w,11)
   c.fillStyle='#f8f6ea';c.font='italic 900 74px Arial';c.textBaseline='middle';c.textAlign='center'
   c.fillText(team.team,w*.5,h*.52,w-39)
 },false)
 const b=batch('Col · '+team.team,{weave:std({roughness:.78,side:T.DoubleSide}),badge:std({map,roughness:.773})})
 const edge=0x161c24
 function at(a,h,dr=0){
   const u=.078+.012*h+dr,z=.077+.006*h+dr
   return [u*sin(a),.018-.016*cos(a)-h*.061,.017+z*cos(a)]
 }
 function band(lo,hi,dr,col,badge=false){
   const p=[],uv=[],idx=[],start=badge?-.695:-Math.PI,arc=badge?1.39:tau
   const n=badge?22:44
   for(let j=0;j<=n;j++){
     const f=j/n,a=start+arc*f,t=2*j
     p.push(...at(a,lo,dr),...at(a,hi,dr))
     uv.push(f,1,f,0)
     if(j<n)idx.push(t,t+1,t+2,t+2,t+1,t+3)
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals()
   b.add(geo,badge?'badge':'weave',col)
 }
 band(.02,.96,0,team.color)
 band(.026,.143,.0008,edge)
 band(.147,.214,.0009,team.trim)
 band(.202,.634,.0012,0xffffff,true)
 const rim=(u,d,c,r)=>b.tube('weave',c,Array.from({length:41},(_,j)=>at(j*tau/41,u,d)),r,55,6,true)
 rim(.031,-.007,edge,.0083)
 rim(.032,-.0008,tint(team.color,.879),.0037)
 rim(.95,0,tint(team.color,.6),.0026)
 b.round('weave',edge,0,-.048,.102,.009,.026,.003,.001,[.112,0,0])
 b.round('weave',team.trim,0,-.045,.104,.006,.017,.003,.0009,[.112,0,0])
 const mesh=b.finish(g.bones.Neck)
 mesh.scale.setScalar(g.info.height/1.791)
}
// Leave millimetre relief attached to the suit's rest mesh. Compress the
// ribs at the elbow, bunch the cuffs and ease the cloth across the chest.
const relief=`
 float height=0.;
 if(id==1.){
   vec3 R=vec3(abs(vLocal.x),vLocal.yz)*(1.791/heightM);
   vec3 q=R-vec3(.363,1.255,.0185);
   float sleeve=smoothstep(.166,.209,R.x)*smoothstep(1.01,1.127,R.y);
   float upper=dot(q,vec3(.658,-.753,0.));
   float outer=dot(q,vec3(.505,-.489,.711));
   float axis=mix(upper,outer,smoothstep(-.084,.071,.6*upper+.4*outer));
   float elbow=1.-smoothstep(.042,.167,abs(axis));
   float cuff=smoothstep(.116,.221,axis);
   float armhole=1.-smoothstep(.04,.103,abs(axis+.226));
   float seam=sin(75.*q.x+51.*q.y+21.*q.z);
   float fold=axis*144.+sin(q.x*42.+R.z*32.)*1.91+seam*.47;
   float rib=sin(fold)-.24*cos(fold*2.1)+.19*sin(fold*2.9+seam);
   float arm=(.00216*elbow+.00157*cuff+.00181*armhole+.00041)*rib;
   float button=piping(R.x,.0026)*smoothstep(1.121,1.162,R.y)*(1.-smoothstep(1.482,1.519,R.y));
   float waist=1.-smoothstep(.022,.139,abs(R.y-1.135));
   float gather=smoothstep(.054,.158,R.x)*smoothstep(1.191,1.442,R.y);
   float side=R.x-.128+.019*sin(R.y*18.);
   float chest=sin(R.y*91.+1.37*sin(R.x*35.)+13.*R.z-.4*cos(R.y*57.+R.x*33.));
   float crease=sin(R.y*118.+R.x*56.+27.*R.z+1.82*sin(R.x*23.+.47*R.y));
   float front=.0021*waist*chest+.00189*gather*crease+.00036*sin(side*92.-13.*R.z)+.00096*button;
   float y=R.y+R.z*.156;
   float needle=piping(fract(y*21.23)-.5,.009)+piping(fract(vLocal.x*17.+R.z*.31)-.5,.011);
   height=mix(front,arm,sleeve)-.00036*needle;
   diffuseColor.rgb*=1.+clamp(46.*height,-.19,.14);
 }else if(id==0.){
   vec3 at=(vec3(abs(vLocal.x),vLocal.yz)-vec3(0.,eyeAt.yz))*(1.791/heightM);
   float hair=poreNoise(vLocal*926.);
   float grain=poreNoise(vLocal*612.);
   float jaw=1.-smoothstep(-.092,-.073,at.y-.065*smoothstep(.023,.079,at.x));
   float shadow=smoothstep(-.147,-.117,at.y)*smoothstep(-.089,-.061,at.z)*jaw;
   float lip=(1.-smoothstep(.0016,.008,abs(at.y+.059+.15*at.x)))*(1.-smoothstep(.019,.029,at.x))*smoothstep(.002,.022,at.z);
   float stubble=max(shadow,.56*lip);
   float detail=1.-smoothstep(.0013,.004,length(fwidth(vLocal)));
   float whiskers=stubble*(.236+detail*(.193*grain+.243*step(.862,hair)-.123));
   diffuseColor.rgb*=vec3(1.)-vec3(1.,.866,.68)*whiskers;
   float visor=smoothstep(-.037,.026,at.y)*smoothstep(-.078,-.026,at.z);
   diffuseColor.rgb*=1.-.224*visor;
   float blush=1.-smoothstep(.004,.034,length((at.xy-vec2(.043,-.027))*vec2(1.,1.383)));
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.026,.807,.754),blush*smoothstep(-.033,0.,at.z));
   float ear=smoothstep(.059,.079,at.x)*(1.-smoothstep(.024,.055,abs(at.y+.02)));
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.079,.686,.633),ear);
   float sheen=1.-smoothstep(.014,.042,length(at.xy-vec2(0.,-.019)));
   roughnessFactor=.592-.143*sheen+.148*stubble;
   height=detail*(hair-.5)*(.000056+.000112*stubble);
 }else if(id==3.){
   vec3 p=(vec3(abs(vLocal.x),vLocal.yz)-vec3(shoeAt.x,0.,shoeAt.z))*(1.791/heightM);
   float tongue=smoothstep(.049,.077,p.z)*(1.-smoothstep(.138,.169,p.z));
   float vamp=1.-smoothstep(.016,.027,abs(p.x));
   float toe=p.z+.427*abs(p.x);
   float tip=smoothstep(.176,.182,toe);
   float cuff=smoothstep(.11,.132,p.y);
   diffuseColor.rgb=mix(diffuseColor.rgb,palette[1],.874*(.78*tip*step(.032,p.y)+.87*cuff));
   float strap=piping(p.y+.246*p.z-.097,.008)*smoothstep(.031,.044,abs(p.x));
   diffuseColor.rgb=mix(diffuseColor.rgb,palette[2],max(strap,piping(toe-.176,.002)));
   diffuseColor.rgb*=1.-.64*vamp*tongue;
   float lace=0.;
   for(int n=0;n<2;n++){
     float p1=fract(59.*(p.z+(n==1?.253:-.253)*p.x));
     lace=max(lace,piping(p1-.5,.086));
   }
   lace*=vamp*tongue*smoothstep(.044,.065,p.y);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.761,.759,.683),lace);
   height=.00146*lace+.0013*strap;
 }
 vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
 vec3 gx=cross(dy,normal),gy=cross(normal,dx);
 float det=dot(dx,gx);
 vec3 reliefGradient=(gx*dFdx(height)+gy*dFdy(height))*sign(det)/max(1.e-12,abs(det));
 normal=normalize(normal-reliefGradient*min(1.,.429*inversesqrt(1.e-11+dot(reliefGradient,reliefGradient))));
`
// Sun and sky are already present in the world. Add only the broad press
// bank below the brim, with the brief pulses from the pool photographers.
export function fit(g,team,flash){
 collar(g,team)
 const m=g.mesh.material,init=m.onBeforeCompile,key=m.customProgramCacheKey()
 m.onBeforeCompile=function(s,r){
   init.call(this,s,r)
   s.uniforms.presentation={value:0}
   s.uniforms.shoeAt={value:g.rest.LeftFoot}
   flash.add(s.uniforms.presentation)
   s.fragmentShader='uniform float presentation; uniform vec3 shoeAt;\n'+s.fragmentShader
     .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+relief)
     .replace('#include <opaque_fragment>',`
       vec3 key=normalize(mat3(viewMatrix)*vec3(-.902,.452,-.149));
       float Fresnel=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.);
       float wrap=.314+.686*max(dot(normal,key),0.);
       float fill=id==4.?.064:id==0.?.309:.354;
       outgoingLight+=diffuseColor.rgb*vec3(1.,.917,.84)*(fill*wrap+.073*Fresnel);
       outgoingLight+=(diffuseColor.rgb*wrap+vec3(.078,.094,.107)*Fresnel)*presentation;
       #include <opaque_fragment>
     `)
 }
 m.customProgramCacheKey=()=>key+'-rostrum'
}
