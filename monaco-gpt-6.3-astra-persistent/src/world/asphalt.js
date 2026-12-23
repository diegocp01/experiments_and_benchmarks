import {streetRepairs,rubberFilm} from './patina.js'
import * as T from 'three'
import {std,drawTex,rng,tint,at} from './mesh.js'

// Rubber is deposited along the same minimum-curvature path used by the grid.
// Coordinates are metric. Fine stone aggregate maintains scale across road widths.
export function asphalt(maps){
 const tex=maps.asphalt,fine=maps.normal,wearMap=streetRepairs(),rubberMap=rubberFilm()
 const m=std({map:tex,normalMap:fine,normalScale:new T.Vector2(.69,.69),roughness:.88})
 const rear=Array.from({length:6},()=>new T.Vector3(0,-999,0))
 m.lightCars=sim=>{
   let i=0
   for(const car of sim.cars){
     if(!car.brakeLights&&!(car.brake>.18))continue
     const s=(car.s%3337+3337)%3337
     if(s<1517||s>1961)continue
     rear[i++].set(car.d,s-2.406,1)
     if(i===rear.length)break
   }
   for(;i<rear.length;i++)rear[i].z=0
 }
 m.onBeforeCompile=shader=>{
   shader.uniforms.reflectedLED={value:rear}
   shader.uniforms.wearMap={value:wearMap};shader.uniforms.rubberMap={value:rubberMap}
   shader.uniforms.gritNoise={value:maps.noise}
   shader.vertexShader='attribute vec4 roadData; varying vec4 lineCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    lineCoord=roadData;
   `)
   shader.fragmentShader='uniform vec3 reflectedLED[6];uniform sampler2D gritNoise,wearMap,rubberMap; varying vec4 lineCoord;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
     // Physical aggregate scales, rubber, tar joins and resurfaced patches.
     vec2 p=lineCoord.xy;
     vec3 aggregate=texture2D(map,vMapUv).rgb;
     float chip=dot(aggregate,vec3(.3,.54,.16));
     vec4 fleck=texture2D(gritNoise,p*vec2(.020,.003));
     vec4 spot=texture2D(gritNoise,p*vec2(.0031,.00047));
     float bitumen=texture2D(gritNoise,p*vec2(.0022,.0014)).r;
     float wear=texture2D(gritNoise,p*vec2(.19,.065)).r;
     float joint=abs(p.x-1.85+.009*spot.r+.035*bitumen);
     float seam=1.-smoothstep(.004,.017+fwidth(joint),joint);
     float join=1.-smoothstep(.002,.017+fwidth(p.y),abs(mod(p.y+13.4+p.x*.024,63.)-31.5));
     float edge=1.-smoothstep(.02,.94,lineCoord.w-abs(p.x));
     float along=p.x-lineCoord.z+.08*spot.a+.17*cos(p.y*.073);
     float striae=texture2D(gritNoise,vec2(along*.123,p.y*.00083)).a;
     float rubber=texture2D(gritNoise,vec2(along*.036,p.y*.00047)).r;
     vec3 resurfaced=texture2D(wearMap,vec2(.5+p.x*.058+.124*sin(p.y*.017)+.012*cos(p.y*.065),p.y/125.7)).rgb;
     float rubberScrub=texture2D(rubberMap,vec2(.5+along/10.22,.29+p.y/92.)).r;
     float tire=(abs(along)-.91+.10*fleck.r);
     float tracks=exp2(-tire*tire*2.08)*(.65+.47*rubber);
     float racing=exp2(-along*along*.29);
     float polished=clamp(racing*.46+tracks*.73,0.,1.);
     float brightness=clamp(.91+.14*bitumen+.28*(spot.a-.5)+.14*(spot.r-.5)+.22*(fleck.r-.5)+.12*(wear-.5)+.14*(striae-.5),.61,1.34);
     brightness*=1.-.34*seam-.19*join;
     brightness*=mix(.35,1.65,resurfaced.r)*(.76+.5*spot.r);
     brightness*=1.-(1.-rubberScrub)*1.114;
     brightness*=1.-(.20*racing+tracks*(.121+.26*(1.-striae)))*(.77+.29*spot.a);
     brightness*=1.-.25*edge;
     vec3 tar=vec3(.022,.0225,.0242)+chip*vec3(2.66,2.59,2.54);
     vec3 aggregateColor=tar*brightness;
     diffuseColor.rgb=aggregateColor*vec3(1.015,1.,.985);
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(.894-.162*polished+fleck.r*.047-chip*.85+.12*(resurfaced.r-.5)-.15*(1.-rubberScrub),.51,.98);
   `).replace('#include <opaque_fragment>',`
    outgoingLight*=1.-edge*.28;
    // Resolve the lamp reflection in the road's Frenet frame. Reconstruct
    // its two axes from screen-space derivatives so banking, grade, camera
    // yaw and lateral displacement all survive the bend. Rough bitumen
    // broadens the lobe, especially at the driver's grazing angle.
    vec2 du=dFdx(p),dv=dFdy(p);
    vec3 eu=-dFdx(vViewPosition),ev=-dFdy(vViewPosition);
    if(p.y>1518.&&p.y<1957.){
      float enclosed=smoothstep(1518.,1529.,p.y)*(1.-smoothstep(1944.,1957.,p.y));
      float orient=sign(du.x*dv.y-du.y*dv.x);
      vec3 acrossTrack=normalize(eu*dv.y-ev*du.y)*orient;
      vec3 alongTrack=normalize(ev*du.x-eu*dv.x)*orient;
      vec3 sight=-normalize(vViewPosition);
      vec3 face=normalize(cross(acrossTrack,alongTrack));
      float cosine=clamp(abs(dot(sight,face)),.038,1.);
      vec2 plane=vec2(dot(sight,acrossTrack),dot(sight,alongTrack));
      float grazing=pow(1.-cosine,2.1);
      float smoothLane=.43+.47*polished+.13*striae;
      float coarse=.51+.68*spot.r+.41*(wear-.5)+.27*(fleck.r-.47);
      vec2 hit=p+plane*(5.26/cosine);
      float rho=abs(abs(hit.x)-3.12)/(.89+.23/cosine);
      float shape=exp(-rho*rho*1.67);
      float pool=.57-.43*cos((p.y+.5)*1.5707963);
      float flare=.75-.25*cos((hit.y+.5)*1.5707963);
      vec3 sodium=vec3(1.,.499,.188);
      float dSide=abs(abs(p.x)-3.12);
      float white=exp(-dSide*dSide*.37);
      vec3 bounced=sodium*(.013+.016*pool+.018*white*pool);
      bounced+=vec3(.158,.095,.043)*shape*flare*grazing*smoothLane;
      float openBay=smoothstep(1637.,1647.,p.y)*(1.-smoothstep(1867.,1874.,p.y));
      float skyLight=.52-.34*cos((p.y-1.)*.7854);
      bounced+=vec3(.127,.133,.16)*openBay*skyLight*smoothstep(-1.6,4.8,-p.x)*grazing;
      for(int i=0;i<6;i++){
        if(reflectedLED[i].z<.01)break;
        vec2 mirrorPoint=p+plane*(.322/cosine);
        vec2 diff=(mirrorPoint-reflectedLED[i].xy)/vec2(.302,1.21+.112/cosine);
        bounced+=vec3(.433,.0023,.0001)*exp(-dot(diff,diff)*1.55)*grazing;
      }
      outgoingLight+=bounced*enclosed*coarse*(1.-.47*edge-.52*seam-.19*join);
    }
    #include <opaque_fragment>
   `)
 }
 return m
}
export function pavementQuad(pavement,data,a,b,sim,i,shade){
 const l=a.half+.06,h=b.half+.06
 // Vary grade within a section (bank and elevation are sampled every metre).
 const ua=sim.line(i),ub=sim.line(i+1)
 const k=1/2.23
 pavement.quad(at(a,-l),at(a,l),at(b,h),at(b,-h),tint(0xffffff,shade),-l*k,i*k,l*k,(i+1)*k)
 const idx=pavement.uv.length
 pavement.uv[idx-4]=h*k;pavement.uv[idx-2]=-h*k
 data.push(-l,i,ua,l,l,i,ua,l,h,i+1,ub,h,-h,i+1,ub,h)
}

export function paintMaterial(maps){
 const m=std({roughness:.73,side:T.DoubleSide})
 m.onBeforeCompile=s=>{
  s.uniforms.roadMetal={value:maps.asphalt};s.uniforms.paintGrain={value:maps.noise}
  s.vertexShader='varying vec3 stone;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstone=position;')
  s.fragmentShader='varying vec3 stone;uniform sampler2D roadMetal,paintGrain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float v=texture2D(roadMetal,stone.xz*.79).r;
   vec2 uv=stone.xz+stone.y*vec2(.16,1.13);
   vec2 scar=texture2D(paintGrain,uv*.165).ra;
   float grime=texture2D(paintGrain,uv*vec2(.0074,.019)).r;
   float scratches=smoothstep(.63,.84,scar.y)*smoothstep(.36,.91,grime+scar.x*.16);
   float wear=clamp(.73+(scar.x-.36)*.24+(grime-.47)*.46+min(.23,v*7.)-.58*scratches,.14,1.);
   diffuseColor.rgb*=wear;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06),smoothstep(.069,.118,v));
  `)
 }
 return m
}

export function residueMap(){
 const r=rng(89)
 const t=drawTex(512,1024,(c,w,h)=>{
    for(let i=0;i<4000;i++){
     let x=w*r()**2.3,y=h*r()
     let v=18+r()*49
     c.fillStyle='rgba('+v+','+v+','+(v+3)+','+(.4+.55*r())+')'
     c.beginPath();c.ellipse(x,y,.45+2.41*r(),.29+r()*4.6,r()*3,0,Math.PI*2);c.fill()
    }
 })
 return t
}
export function coverMap(){
 const r=rng(78554)
 const t=drawTex(512,512,(c,w,h)=>{
   c.translate(w/2,h/2)
   for(let [n,b] of [[249,'#2b2928'],[236,'#726c64'],[229,'#4a4440'],[207,'#2b2724'],[201,'#75726b']]){
    c.fillStyle=b;c.beginPath();c.arc(0,0,n,0,Math.PI*2);c.fill()
   }
   for(let i=0;i<44;i++){
     c.rotate(2*Math.PI/44)
     c.fillStyle='#292b29';c.fillRect(-5,210,10,17)
     c.fillStyle='#9f9e8c';c.fillRect(-5,208,10,4)
   }
   for(let j=-8;j<=8;j++)for(let i=-8;i<=8;i++){
    if(i*i+j*j>64||!j)continue
    c.save();c.translate(i*23,j*23);c.rotate((i+j)%2?.71:-.71)
    c.fillStyle='#3f3d3a';c.fillRect(-3,-9,6,16);c.fillStyle='#8c8882';c.fillRect(-3,-9,2,14)
    c.restore()
   }
   c.fillStyle='#272825';c.font='bold 26px sans-serif';c.textAlign='center';c.fillText('PRINCIPAUTÉ  DE  MONACO',0,8,294)
   for(let i=0;i<11000;i++){
    const b=r()*315;c.fillStyle='rgba('+b+','+b+','+b+',.14)'
    c.fillRect((r()-.5)*354,(r()-.5)*354,r()*5,r()*4)
   }
 },false)
 return t
}
