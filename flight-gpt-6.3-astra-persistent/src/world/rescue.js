import * as T from 'three'
import {canvasMap,shaderEnd,smooth,sunDir} from '../util.js'
import {ShapeBatch,origin,PI} from './airport/geometry.js'
import {responseObstacles,responseRoute} from './airport/response-route.js'

// Each vehicle batches the painted body, interior and emergency lights.
// Windows, rolling tires, flares and contact/light footprints update separately.
const METAL=1,GLASS=2,SHUTTER=3,REFLECT=4,GRILLE=5,RUBBER=6,MARK=7,CHEVRON=8
const HEAD=9,STOP=10,RED=11,FLASH=12,AMBER=13
const LIME=0xd2eb35,PALE=0xe2eb51,WHITE=0xe4e7e4,ALLOY=0x8b9396,RAIL=0xcbd0ce
const GREY=0x3c4244,DARK=0x151b1d,GLAZE=0x203341,FLAME=0xc5231b
const SILVER_GREY=0xc1c6c5,CHARCOAL_METAL=0x333b3d
const WARM=0xffefc6,SCARLET=0xff150b,HONEY=0xff9826,ICE=0xceddff
const rows=8
function decalAtlas(){
  if(typeof document==='undefined')return null
  return canvasMap(1536,1024,c=>{
    c.textAlign='center';c.textBaseline='middle'
    const labels=[
      'SAN FRANCISCO INTERNATIONAL AIRPORT','AIRPORT   RESCUE','2','3',
      'PARAMEDIC','AIRPORT   OPERATIONS','AMBULANCE','FIRE    RESCUE'
    ]
    for(const [i,label] of labels.entries()){
      c.save()
      c.translate(768,(i+.5)*128)
      c.font='900 110px Arial'
      c.scale(1400/c.measureText(label).width,1.18)
      c.fillStyle=i===4||i===6?'#a61922':i===5?'#fffafa':'#1c2528'
      c.fillText(label,0,4)
      c.restore()
    }
  })
}

function coating(uniforms){
  const m=new T.MeshStandardMaterial({color:0xffffff,metalness:.12,roughness:.34,side:T.DoubleSide})
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    const varying='varying vec4 vCoating; varying vec2 vMeasure;\n'
    shader.vertexShader='attribute vec4 coating;\n'+varying+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vCoating=coating; vMeasure=uv;')
    shader.fragmentShader=varying+`
      uniform sampler2D vehicleMark;
      uniform vec3 warning;
      uniform float coverage;
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(coverage<.9999){
        float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(coverage<threshold)discard;
      }
      int coat=int(vCoating.a+.5);
      diffuseColor.rgb*=vCoating.rgb;
      if(coat==3||coat==5){
        float y=vMeasure.y*(coat==3?17.:14.);
        float d=abs(fract(y)-.5);
        float amount=(1.-smoothstep(.093,.16,d))*(1.-smoothstep(.35,.86,fwidth(y)));
        diffuseColor.rgb*=1.-.73*amount;
      }
      if(coat==7){
        vec4 decal=texture2D(vehicleMark,vMeasure);
        diffuseColor.rgb=mix(diffuseColor.rgb,decal.rgb,decal.a);
      }
      if(coat==8){
        float x=abs(vMeasure.x-.5),z=fract((vMeasure.y+x*1.18)*4.);
        diffuseColor.rgb=mix(vec3(.51,.012,.008),vec3(.76,.89,.051),smoothstep(.46,.54,z));
      }
      if(coat<8){
        vec2 d=min(fwidth(vMeasure),vec2(.1));
        float weather=sin(vMeasure.x*62.+sin(vMeasure.y*4.36))*sin(vMeasure.x*11.85+vMeasure.y);
        float rivulet=smoothstep(.742,.985,weather);
        diffuseColor.rgb*=1.-(.17*rivulet+.015*weather)*(1.-smoothstep(.008,.066,d.x));
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      if(coat==1)roughnessFactor=.22;
      if(coat==2)roughnessFactor=.112;
      if(coat==6)roughnessFactor=.81;
      if(coat==5||coat==3)roughnessFactor=.48;
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      if(coat==1||coat==3||coat==5)metalnessFactor=.77;
      if(coat==2)metalnessFactor=.31;
      if(coat==6)metalnessFactor=.01;
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if(coat==2)totalEmissiveRadiance+=vec3(.009,.014,.018)*clamp(vMeasure.y,0.,1.);
      if(coat==4||coat==8)totalEmissiveRadiance+=diffuseColor.rgb*.148;
      if(coat>=9){
        float energy=coat==9?8.1:coat==10?1.09:coat==11?warning.x*27.:coat==12?warning.y*19.:warning.z*10.;
        totalEmissiveRadiance+=vCoating.rgb*(.093+energy);
      }
    `)
  }
  m.customProgramCacheKey=()=> 'response-paint-v3'
  return m
}

function flareCloud(lamps,uniforms){
  const p=[],c=[],k=[]
  for(const [x,y,z,hex,mode,size] of lamps){
    p.push(x,y,z);c.push(...new T.Color(hex).toArray());k.push(mode,size)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('tint',new T.Float32BufferAttribute(c,3))
  geo.setAttribute('pulse',new T.Float32BufferAttribute(k,2))
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec2 pulse;
      attribute vec3 tint;
      uniform vec3 warning;
      uniform float coverage;
      varying vec3 vPower;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        int kind=int(pulse.x+.5);
        float power=kind==9?.46:kind==10?.16:kind==11?warning.x:kind==12?warning.y:warning.z*.71;
        vPower=tint*power*coverage;
        gl_PointSize=clamp(pulse.y*projectionMatrix[1][1]*558./max(2.,-p.z),3.4,58.);
        gl_Position=projectionMatrix*p;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vPower;
      void main(){
        #include <logdepthbuf_fragment>
        vec2 p=(gl_PointCoord-.5)*2.;
        float rr=dot(p,p);
        float glow=7.*exp(-rr*107.)+.478*exp(-rr*12.)+.116*exp(-rr*3.5);
        gl_FragColor=vec4(vPower*glow,1.);
        ${shaderEnd}
      }`
  })
  const points=new T.Points(geo,material)
  points.renderOrder=6
  return points
}

// World-oriented hard shadow, tire occlusion and additive headlamp pools.
// A single composite quad also catches each independent light-bar pulse.
function footprint(uniforms,width,length,height,stations,track){
  const axles=stations.length===4?stations:[...stations,...stations]
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3,
    uniforms:{...uniforms,size:{value:[width*.5,length*.5,height]},axles:{value:axles},track:{value:track}},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 local;
      void main(){
        local=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 local;
      uniform vec2 sunlight;
      uniform vec3 size,warning;
      uniform vec4 axles;
      uniform float track;
      uniform float coverage;
      float pool(vec2 p){return exp(-dot(p,p));}
      void main(){
        #include <logdepthbuf_fragment>
        vec2 p=local;
        vec2 exterior=max(abs(p)-size.xy*vec2(.75,.84),0.);
        float ao=.69*pool(exterior/vec2(.84,1.21));
        vec4 axle=abs(axles-p.y);
        float nearTire=min(min(axle.x,axle.y),min(axle.z,axle.w));
        float contact=pool(vec2((abs(p.x)-track)/.543,nearTire/.618));
        // Analytic slab intersection from the pavement toward the sun.
        vec2 light=sunlight+vec2(.0001);
        vec2 a0=(-size.xy*.964-p)/light,a1=(size.xy*.964-p)/light;
        vec2 lo=min(a0,a1),hi=max(a0,a1);
        float overlap=min(size.z,min(hi.x,hi.y))-max(.392,max(lo.x,lo.y));
        float shadow=.298*smoothstep(-.038,.082,overlap);
        float occ=max(max(ao,shadow),contact*.98);
        float ray=-p.y-size.y;
        float head=pool(vec2((abs(p.x)-size.x*.68)/(.77+max(0.,ray)*.104),(ray-4.21)*.176))*smoothstep(-.14,1.,ray);
        float front=pool(vec2((abs(p.x)-size.x*.91)*.39,(ray+1.48)*.324));
        float tail=pool(vec2((abs(p.x)-size.x*.92)*.62,(p.y-size.y)*.53));
        float red=warning.x*(front*.64+tail*.52);
        float cool=warning.y*front*.39;
        float amber=warning.z*tail*.29;
        vec3 energy=head*vec3(.421,.274,.126)+red*vec3(.82,.018,.001)+cool*vec3(.27,.325,.39)+amber*vec3(.71,.18,.01);
        energy*=.268*(1.-min(1.,ao*1.24))*(1.-contact);
        float a=clamp(occ+head*.128+red*.19+cool*.13+amber*.124,0.,.964);
        if(a<.0004)discard;
        gl_FragColor=vec4((energy+vec3(.009,.011,.015)*occ*(1.-contact*.71))/a,a*coverage);
        ${shaderEnd}
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(64,64).rotateX(-PI/2),material)
  mesh.renderOrder=1
  return mesh
}

function tire(r,w){
  const b=new ShapeBatch(),f=origin
  const profile=[[-.43,.59],[-.5,.74],[-.48,.87],[-.38,.966],[-.23,.995],[.23,.995],[.41,.965],[.49,.85],[.50,.738],[.49,.57]]
  b.pod(f,profile.map(([x,y])=>[x*w,y*r]),0x252628,RUBBER,24)
  b.pod(f,[[-w*.469,.01],[-w*.47,r*.58],[w*.49,r*.57],[w*.553,r*.56],[w*.553,r*.473],[w*.426,r*.401],[w*.423,r*.209],[w*.56,.15*r],[w*.56,.001]],0xa2a5a4,METAL,18)
  for(let j=0;j<32;j++){
    const a=j*PI/16
    const p=(t,v,z)=>[r*v*Math.sin(t),r*v*Math.cos(t),z*w]
    b.face(f,p(a,.989,.33),p(a+.054,.989,.33),p(a+.118,.951,.413),p(a+.064,.951,.413),0x151616,RUBBER)
  }
  for(let j=0;j<10;j++){
    const a=j*PI*.2
    b.box(f,r*.31*Math.sin(a),r*.31*Math.cos(a),w*.47,r*.094,r*.094,.057,DARK)
  }
  return b.geometry()
}

// Build markings into the actual faces using one shared, local text atlas.
function apparatus(b,lights){
  const f=origin
  function label(x,y,z,width,height,number,background){
    const s=Math.sign(x)||1,t=s*width/2,h=height/2
    b.face(f,[x,y-h,z+t],[x,y-h,z-t],[x,y+h,z-t],[x,y+h,z+t],background,MARK,[0,1-(number+1)/rows,1,1/rows])
  }
  function lamp(x,y,z,w,h,d,color,kind,scale=1.37){
    b.box(f,x,y,z,w,h,d,color,kind)
    const dz=Math.sign(z)*(d*.5+.027),dx=Math.sign(x)*(w*.5+.028)
    lights.push([x+dx,y+h*.42,z+dz,color,kind,scale])
  }
  function fascia(z,half,y,h){
    b.face(f,[-half,y-h*.5,z],[half,y-h*.5,z],[half,y+h*.5,z],[-half,y+h*.5,z],WHITE,CHEVRON,[0,0,1,1])
  }
  return {lamp,label,fascia}
}

// The windshield is real, so the operator and seat backs read from either
// side of a vehicle as well as through the two offset windscreen panels.
function occupant(b,x,z,eye,scale,fire,driver){
  const f=origin.sub(x,eye,z,driver?.091:-.214)
  const jacket=fire?0x645334:0x233242,skin=driver?0x915a42:0x794635
  const shell=fire?(driver?0xe1cf69:0xb6442e):0x243443
  const stripe=fire?0xd5e47b:0xc8d2c6
  const p=(x,y,z)=>[x*scale,y*scale,z*scale]
  const seat=(x,y,z,w,h,d,color)=>b.box(f,...p(x,y,z),...p(w,h,d),color)
  const ring=(y1,y2,r1,r2,c,z,ratio=1,cap=false)=>
    b.ring(f,y1*scale,y2*scale,r1*scale,r2*scale,c,0,10,0,0,z*scale,z*scale,ratio,cap)
  const edge=(a,e,d,c,m)=>b.beam(f,p(...a),p(...e),d*scale,d*scale,c,m)
  seat(0,-.396,.207,.468,.592,.163,0x272e33)
  seat(0,-.036,.211,.293,.214,.148,0x1c2327)
  ring(-.59,-.23,.218,.251,jacket,0,.61)
  ring(-.23,-.157,.251,.135,jacket,0,.61,true)
  ring(-.18,-.101,.117,.081,DARK,-.026,.89,true)
  ring(-.116,-.063,.059,.088,skin,-.043,1.11)
  ring(-.063,.074,.088,.095,skin,-.05,1.074)
  ring(-.019,.031,.099,.103,0x182327,-.052,1.138)
  ring(.032,.05,.15,.154,shell,-.055,1.04,true)
  ring(.046,.136,.116,.088,shell,-.034,1.077)
  ring(.127,.16,.097,.041,shell,-.034,1.085,true)
  if(fire)ring(.077,.109,.112,.106,0xe0dfbf,-.035,1.066)
  for(const s of [-1,1]){
    edge([.122*s,-.183,-.085],[.127*s,-.55,-.123],.043,stripe,REFLECT)
    edge([.201*s,-.23,-.011],[.239*s,-.32,-.219],.101,jacket)
    edge([.22*s,-.271,-.124],[.227*s,-.302,-.164],.112,stripe,REFLECT)
    edge([.235*s,-.32,-.215],[.155*s,driver?-.273:-.37,-.44],.082,jacket)
    seat(.15*s,driver?-.277:-.37,-.45,.08,.086,.106,DARK)
  }
  edge([.172,-.19,-.107],[-.153,-.565,-.163],.042,CHARCOAL_METAL)
  if(!driver)return
  const wheel=a=>[.172*Math.cos(a),-.289+.143*Math.sin(a),-.488-.067*Math.sin(a)]
  for(let j=0;j<14;j++)edge(wheel(j*PI/7),wheel((j+1)*PI/7),.028,DARK)
  seat(0,-.289,-.49,.273,.072,.05,DARK)
  edge([0,-.298,-.49],[0,-.395,-.738],.074,CHARCOAL_METAL)
}

function pumpBay(b,side){
  const f=origin.sub(side*1.567,0,.65,side*PI*.5)
  b.box(f,0,1.188,0,1.897,1.314,.103,0x828683,METAL)
  b.box(f,0,1.181,.062,1.617,1.008,.052,0x222c31)
  b.box(f,0,1.601,.094,1.474,.038,.05,RAIL,METAL)
  b.box(f,0,.494,.036,2.1,.133,.225,RAIL,METAL)
  for(const s of [-1,1]){
    b.box(f,s*.87,1.116,.102,.035,1.081,.036,RAIL,METAL)
    b.box(f,s*.87,.788,.087,.159,.063,.053,DARK)
    b.box(f,s*.87,1.577,.087,.159,.063,.053,DARK)
  }
  for(let j=0;j<5;j++){
    const x=(j-2)*.279
    const gauge=f.sub(x,1.424,.086)
    b.pod(gauge,[[0,.087],[.042,.093],[.047,.079]],SILVER_GREY,METAL,10)
    b.pod(gauge,[[.045,.079],[.048,.001]],0xd4d1bc,0,10)
    b.beam(gauge,[0,0,.054],[.059*Math.sin(j*11),.046,.054],.01,.01,DARK)
    const cap=[0xbe3527,0x355aaf,0xe4b838,0xb8322a,0xa2b648][j]
    b.box(f,x,1.242,.114,.136,.054,.047,cap)
    const port=f.sub(x,.927,.088)
    b.pod(port,[[.007,.117],[.066,.124],[.13,.084],[.19,.087]],ALLOY,METAL,10)
    b.pod(port,[[.171,.099],[.213,.084],[.215,.001]],cap,0,9)
    b.box(port,0,0,.218,.177,.029,.062,0xadb4b5,METAL)
  }
}

function fireTender(b,glass,lamps,variant,arm,nozzle){
  const f=origin,{lamp,label,fascia}=apparatus(b,lamps)
  const side=1.516
  // A high-clearance four-axle chassis and the sloping, wraparound cab.
  b.box(f,0,.891,.16,2.36,.61,11.51,DARK)
  b.box(f,0,1.52,.05,2.88,.33,11.74,GREY)
  b.box(f,0,1.729,-4.12,3.03,.681,3.86,LIME)
  b.box(f,0,2.34,1.91,3.04,1.81,8.17,LIME)
  b.box(f,0,3.27,1.88,2.94,.21,8.14,ALLOY,METAL)
  b.box(f,0,2.608,-2.228,2.99,1.165,.106,DARK)
  b.box(f,0,2.073,-4.131,2.927,.057,3.81,0x282d31)
  b.box(f,0,2.127,-5.678,2.911,.126,.532,0x1a2128)
  b.box(f,-.78,2.216,-5.654,.647,.116,.336,DARK)
  b.box(f,0,2.384,-5.242,.393,.353,.226,CHARCOAL_METAL)
  b.box(f,0,2.394,-5.121,.344,.296,.027,0x274f64,GLASS)
  b.box(f,0,3.28,-3.83,2.95,.22,3.28,LIME)
  b.box(f,0,3.414,-3.78,2.58,.115,3.08,ALLOY,METAL)
  b.box(f,0,1.12,-5.45,2.97,.91,1.42,LIME)
  b.box(f,0,.816,-6.013,3.05,.38,.83,0x303536,METAL)
  b.box(f,0,.96,-6.44,2.02,.231,.077,SILVER_GREY,METAL)
  b.box(f,0,1.37,-6.19,1.86,.412,.14,DARK,GRILLE)
  b.box(f,0,1.692,-6.131,2.96,.166,.106,WHITE,REFLECT)
  b.box(f,0,2.005,-6.076,3.019,.123,.127,DARK)
  b.box(f,0,3.175,-5.479,2.944,.104,.112,DARK)
  b.beam(f,[0,1.997,-6.113],[0,3.22,-5.452],.089,.085,DARK)
  b.box(f,0,3.121,-4.814,2.481,.137,.301,CHARCOAL_METAL)
  for(const s of [-1,1]){
    const x=s*side
    // Cab glazing has an angled windscreen, a separate side pane and pillars.
    glass.face(f,[s*.033,2.007,-6.103],[s*1.461,2.007,-6.103],[s*1.403,3.164,-5.49],[s*.033,3.164,-5.49],GLAZE)
    glass.face(f,[x,2.068,-6.038],[x,2.068,-2.238],[x,3.173,-2.238],[x,3.173,-5.46],GLAZE)
    b.beam(f,[s*1.432,1.992,-6.094],[s*1.386,3.222,-5.464],.124,.165,DARK)
    b.beam(f,[x,1.946,-6.118],[s*1.491,3.274,-5.42],.11,.134,LIME)
    b.box(f,x,2.611,-4.106,.108,1.174,.105,DARK)
    b.box(f,x,2.614,-2.257,.104,1.179,.131,DARK)
    b.box(f,x,2.056,-4.117,.098,.125,3.876,DARK)
    b.box(f,x,3.174,-3.847,.11,.112,3.264,DARK)
    b.box(f,x*1.036,1.784,-4.101,.081,.404,.018,GREY)
    b.box(f,x*1.036,1.772,-4.371,.087,.085,.284,CHARCOAL_METAL)
    b.box(f,x*1.044,1.801,-4.371,.054,.037,.231,RAIL,METAL)
    b.box(f,x*1.021,2.721,-3.942,.057,.664,.059,RAIL,METAL)
    occupant(b,s*.747,-4.703,2.738,1.13,true,s<0)
    b.box(f,s*.722,2.428,-2.538,.607,.693,.354,0x2d363b)
    b.box(f,s*.722,2.853,-2.561,.348,.258,.223,0x1e272b)
    b.cylinder(f,s*1.204,2.49,-2.768,.124,.804,FLAME,0,9)
    b.cylinder(f,s*1.204,2.74,-2.768,.13,.081,WHITE,REFLECT,9)
    b.box(f,s*1.204,2.921,-2.768,.172,.106,.134,DARK)
    b.beam(f,[s*.393,1.977,-6.149],[s*.974,2.377,-5.948],.045,.034,DARK)
    b.beam(f,[s*.575,2.167,-6.067],[s*1.166,2.527,-5.875],.026,.024,DARK)
    b.beam(f,[x,3.117,-5.372],[s*1.823,2.902,-5.743],.087,.067,CHARCOAL_METAL)
    b.box(f,s*1.82,2.628,-5.752,.17,.61,.234,DARK)
    b.box(f,s*1.82,2.625,-5.626,.126,.49,.057,RAIL,METAL)
    b.box(f,s*1.527,1.882,-4.228,.062,.14,3.62,WHITE,REFLECT)
    b.box(f,s*1.527,1.751,-4.228,.062,.103,3.62,FLAME,REFLECT)
    b.box(f,s*1.535,1.369,-5.27,.118,.098,.68,RAIL,METAL)
    b.box(f,s*1.528,.952,-5.27,.116,.093,.68,ALLOY,METAL)
    b.box(f,s*1.498,1.172,-5.297,.084,.231,.649,0x343e3f,GRILLE)
    b.box(f,s*1.513,.824,-5.401,.083,.067,.771,DARK)
    b.beam(f,[s*1.372,.95,-6.421],[s*1.521,.951,-5.797],.112,.111,ALLOY,METAL)
    b.box(f,s*1.041,.788,-6.463,.133,.094,.119,FLAME)
    b.box(f,s*1.522,1.814,-2.187,.046,.76,.164,ALLOY,METAL)
    b.box(f,s*1.209,1.256,-6.193,.51,.291,.12,DARK)
    for(const x of [1.1,1.314]){
      const lens=f.sub(s*x,1.256,-6.252)
      b.pod(lens,[[-.077,.01],[-.063,.08],[-.01,.097]],WARM,HEAD,10)
      b.pod(lens,[[-.018,.099],[.014,.115]],RAIL,METAL,10)
    }
    lamps.push([s*1.209,1.256,-6.36,WARM,HEAD,2.32])
    lamp(s*1.328,1.486,-6.198,.23,.111,.131,s<0?SCARLET:ICE,s<0?RED:FLASH,2.91)
    lamp(s*1.09,3.579,-5.084,.64,.213,.261,s>0?SCARLET:ICE,s>0?RED:FLASH,3.53)
    lamp(s*1.464,3.483,5.704,.293,.24,.412,SCARLET,RED,2.57)
    lamp(s*1.56,2.18,-2.31,.074,.164,.34,HONEY,AMBER,1.41)
    lamp(s*1.376,1.1,6.23,.261,.24,.147,SCARLET,STOP,1.31)
    lamp(s*1.413,2.871,6.103,.188,.236,.199,HONEY,AMBER,2.13)
    // Generous reflective rails, individually framed roller shutters, louvres,
    // pump locker pulls and fold-down steps break up the large yellow tank.
    b.box(f,s*1.52,2.31,1.75,.091,.161,7.78,WHITE,REFLECT)
    b.box(f,s*1.52,2.17,1.75,.091,.102,7.78,FLAME,REFLECT)
    for(const [z,w,h,y] of [[-.863,1.09,.846,1.771],[.684,1.833,1.49,1.44],[2.509,1.63,.81,1.764],[4.23,1.59,.81,1.764]]){
      b.box(f,s*1.533,y,z,.08,h+.054,w+.058,DARK)
      b.box(f,s*1.584,y,z,.04,h,w,0xa9aeaf,SHUTTER)
      b.box(f,s*1.614,y-h*.37,z,.058,.074,w*.68,0x3c4347)
    }
    b.box(f,s*1.56,1.97,5.564,.104,1.37,.84,0x414a4d,GRILLE)
    b.box(f,s*1.529,2.876,-1.754,.042,.79,.69,PALE)
    label(s*1.558,2.855,-1.754,.67,.76,variant?3:2,PALE)
    label(s*1.529,2.816,2.176,6.081,.385,0,LIME)
    pumpBay(b,s)
    for(const z of [-5.256,-4.15,-3.419,-2.66]){
      b.box(f,s*1.533,1.514,z,.04,.11,.15,CHARCOAL_METAL)
    }
    b.box(f,s*1.567,1.959,-3.82,.08,.083,.31,CHARCOAL_METAL)
    b.box(f,s*1.572,2.071,-2.697,.082,.095,.328,ALLOY,METAL)
    b.box(f,s*1.614,2.459,5.546,.064,.171,.731,RAIL,METAL)
    b.box(f,s*1.574,2.71,5.546,.064,.166,.731,DARK)
    // Thick rubber mud flaps behind the two tandem wheel trucks.
    for(const z of [-1.41,4.932]){
      b.box(f,s*1.267,.836,z,.586,1.17,.081,0x262826,RUBBER)
      b.box(f,s*1.267,.433,z+.053,.487,.109,.046,0xd7b49f,REFLECT)
    }
    for(const z of [-3.95,-2.2,2.36,4.15]){
      b.box(f,s*1.35,1.38,z,.56,.13,1.66,0x24282b)
      b.box(f,s*1.564,1.48,z,.082,.059,1.67,0xe1d48a,REFLECT)
      for(const i of [-1,1]){
        b.beam(f,[s*1.545,1.372,z+i*.452],[s*1.538,1.052,z+i*.753],.104,.138,0x262a2d)
        b.beam(f,[s*1.545,1.071,z+i*.739],[s*1.538,.563,z+i*.781],.107,.113,0x272b2e)
      }
    }
    b.box(f,s*1.47,3.522,2.247,.052,.058,6.95,RAIL,METAL)
    for(let j=0;j<4;j++)b.box(f,s*1.47,3.436,-1.12+j*2.31,.053,.21,.057,RAIL,METAL)
    for(const z of [-5.91,1.73,5.74])
      lamp(s*1.56,1.635,z,.066,.109,.227,HONEY,STOP,.74)
    b.box(f,s*1.204,3.442,-5.068,.756,.117,.367,DARK)
    for(let i=0;i<3;i++)b.box(f,s*(.872+.221*i),3.573,-5.222,.033,.211,.041,RAIL,METAL)
  }
  b.box(f,0,1.641,6.043,2.87,1.34,.24,ALLOY,SHUTTER)
  b.box(f,0,2.681,6.071,2.41,.75,.222,DARK,GRILLE)
  b.box(f,0,.751,5.956,2.97,.311,.561,CHARCOAL_METAL)
  fascia(6.179,1.34,1.598,1.29)
  label(-1.581,2.497,1.991,3.48,.19,1,LIME)
  label(1.581,2.497,1.991,3.48,.19,1,LIME)
  b.box(f,0,2.427,6.195,2.11,.36,.064,LIME)
  b.face(f,[-1.04,2.273,6.236],[1.04,2.273,6.236],[1.04,2.595,6.236],[-1.04,2.595,6.236],LIME,MARK,[0,0,1,1/rows])
  // Stowed roof boom with a hinged knuckle, hydraulic cylinder, monitor head
  // and a smaller bumper turret. The boom stays clear of the wing on arrival.
  b.cylinder(f,0,3.581,2.83,.804,.494,0x616769,METAL,14)
  arm.box(f,0,3.845,2.837,1.16,.481,1.349,FLAME)
  arm.beam(f,[0,3.794,3.08],[0,3.734,-4.65],.54,.403,0xd8d9cb,METAL)
  arm.beam(f,[0,4.019,3.57],[0,3.991,-4.91],.347,.225,PALE)
  arm.beam(f,[.351,3.921,3.14],[.353,3.955,-2.48],.119,.121,CHARCOAL_METAL)
  arm.beam(f,[-.355,3.902,2.46],[-.354,3.856,-4.24],.134,.134,ALLOY,METAL)
  arm.cylinder(f,0,3.92,-4.793,.319,.594,0x414343,METAL,12)
  for(const x of [-.32,.32]){
    for(const z of [1.95,.27,-1.67,-2.911,-4.05])
      arm.box(f,x,3.897,z,.25,.17,.076,RAIL,METAL)
    const pin=f.sub(x,3.904,-4.793,Math.sign(x)*PI*.5)
    arm.pod(pin,[[0,.124],[.047,.115],[.066,.002]],RAIL,METAL,12)
  }
  const muzzle=f.sub(0,3.931,-5.034)
  nozzle.pod(muzzle,[[-1.039,.127],[-.99,.169],[-.71,.156],[-.56,.202],[-.31,.202],[.289,.169]],0x4e5858,METAL,12)
  nozzle.pod(muzzle,[[-1.053,.001],[-1.05,.131]],DARK,RUBBER,14)
  nozzle.pod(muzzle,[[-1.063,.136],[-1.036,.154],[-.956,.174]],ALLOY,METAL,14)
  nozzle.pod(muzzle,[[-.524,.211],[-.378,.213]],FLAME,0,14)
  b.cylinder(f,0,1.18,-6.322,.213,.448,ALLOY,METAL,10)
  b.box(f,0,1.418,-6.445,.201,.182,.598,DARK)
  for(let j=0;j<6;j++)b.box(f,0,3.441,4.07+.287*j,2.6,.117,.19,0x4a5355,METAL)
  b.box(f,-1,3.613,.05,.492,.61,1.64,RAIL,SHUTTER)
  // Rear access ladder, marker lamps and roof service hatches.
  for(const x of [-1.144,-.602])b.box(f,x,2.04,6.327,.052,3.18,.063,ALLOY,METAL)
  for(let i=0;i<8;i++)b.box(f,-.874,.85+i*.337,6.321,.555,.052,.07,RAIL,METAL)
  for(const x of [-.563,-.281,0,.281,.563])b.box(f,x,3.271,-5.476,.118,.053,.055,HONEY,STOP)
  for(const z of [-1.06,.468,2.014])b.cylinder(f,.937,3.447,z,.364,.137,RAIL,METAL,12)
  b.box(f,0,1.85,-6.101,1.41,.11,.094,DARK)
}

function support(b,glass,lamps,medic){
  const f=origin,{lamp,label,fascia}=apparatus(b,lamps)
  const paint=medic?WHITE:0x982c26,front=medic?-3.37:-2.48,back=medic?3.39:2.51
  const h=medic?2.19:1.84
  b.box(f,0,.667,.021,1.82,.387,back-front-.16,DARK)
  b.box(f,0,.921,(front+back)/2,2.01,.731,back-front-.28,paint)
  b.box(f,0,1.179,front+.841,2.061,.401,1.419,paint)
  b.box(f,0,.661,front+.046,2.089,.264,.31,ALLOY,METAL)
  b.box(f,0,1.01,front+.04,1.324,.42,.266,DARK,GRILLE)
  for(let j=0;j<3;j++)b.box(f,0,.93+.11*j,front-.102,1.208,.041,.047,RAIL,METAL)
  const topFront=front+1.703,topRear=medic?-.402:2.055
  glass.face(f,[-1,1.376,front+1.019],[1,1.376,front+1.019],[.921,h,topFront],[-.921,h,topFront],GLAZE)
  b.box(f,0,1.386,front+1.392,1.923,.057,.688,0x283039)
  b.box(f,0,h+.021,(topRear+topFront)/2,1.895,.122,topRear-topFront+.171,paint)
  b.box(f,0,h+.146,topFront+.331,1.649,.114,.421,GREY)
  if(medic)b.box(f,0,(h+1.263)*.5,topRear,1.913,h-1.229,.121,DARK)
  for(const s of [-1,1]){
    glass.face(f,[s,1.266,front+1.027],[s,1.266,topRear+.073],[s*.926,h,topRear],[s*.926,h,topFront],GLAZE)
    b.beam(f,[s,1.354,front+1.034],[s*.924,h,topFront],.094,.097,paint)
    if(s<0||medic)occupant(b,s*.526,topFront+.45,h-.257,medic?.98:.888,false,s<0)
    else b.box(f,s*.526,1.379,topFront+.687,.453,.467,.201,0x242a32)
    b.box(f,s,1.279,topFront+.397,.04,.072,2.1,DARK)
    b.beam(f,[s,1.242,topRear],[s*.924,h,topRear],.082,.102,paint)
    b.box(f,s*1.108,1.409,front+1.629,.248,.184,.311,DARK)
    b.box(f,s*1.108,1.406,front+1.791,.209,.14,.026,ALLOY,METAL)
    b.box(f,s*1.022,.79,front+2.641,.085,.112,2.22,WHITE,REFLECT)
    b.box(f,s*1.024,1.231,front+2.308,.058,.077,.221,ALLOY,METAL)
    b.box(f,s*1.043,.461,front+2.637,.124,.128,1.61,DARK)
    lamp(s*.846,1.092,front-.061,.31,.157,.122,WARM,HEAD,1.677)
    lamp(s*.478,h+.251,topFront+.319,.69,.174,.319,s>0?SCARLET:ICE,s>0?RED:FLASH,2.761)
    lamp(s*.479,1.021,front-.181,.189,.124,.067,s<0?SCARLET:ICE,s<0?RED:FLASH,1.74)
    lamp(s*.873,.911,back-.025,.21,.277,.199,SCARLET,STOP,1.37)
    b.box(f,s*.697,.635,front-.121,.337,.133,.041,DARK)
    b.box(f,s*.697,.638,front-.148,.189,.083,.046,WARM,STOP)
    b.box(f,s*.161,.649,front-.136,.046,.133,.042,ALLOY,METAL)
    b.box(f,s*1.027,1.15,front+2.792,.024,.391,.026,GREY)
    b.box(f,s*1.028,1.075,front+1.315,.025,.29,.027,GREY)
    b.beam(f,[s*.11,1.312,front+.991],[s*.73,1.359,front+1.04],.028,.038,DARK)
    b.box(f,s*.71,1.378,front+.621,.102,.051,.959,paint)
    b.box(f,s*1.032,.703,front+.238,.122,.141,.276,CHARCOAL_METAL)
    b.box(f,s*.849,h+.143,topFront+.315,.078,.215,.328,ALLOY,METAL)
    if(!medic){
      for(const z of [.116,1.375])b.beam(f,[s,1.192,z],[s*.922,h,z],.11,.12,paint)
      b.face(f,[s,1.266,topRear],[s,1.266,2.345],[s*.938,h,2.06],[s*.925,h,topRear-.03],paint)
      b.box(f,s*.761,h+.126,.695,.062,.097,2.42,ALLOY,METAL)
      b.box(f,s*1.018,.621,.03,.13,.196,4.37,GREY)
      b.box(f,s*1.031,1.243,1.087,.039,.054,.191,ALLOY,METAL)
      label(s*1.014,1.047,.718,2.56,.251,5,paint)
    }
  }
  b.box(f,0,.497,back-.092,2.14,.201,.396,GREY)
  b.box(f,0,.68,front-.111,.394,.186,.062,RAIL,METAL)
  if(medic){
    b.box(f,0,1.973,1.584,2.403,2.043,3.671,WHITE)
    b.box(f,0,.724,.504,2.389,.483,1.508,WHITE)
    b.box(f,0,.724,2.903,2.389,.483,1.051,WHITE)
    b.box(f,0,.767,1.862,1.798,.508,1.492,DARK)
    b.box(f,0,2.96,1.556,2.47,.174,3.75,RAIL,METAL)
    b.box(f,0,3.147,1.846,1.41,.294,1.32,SILVER_GREY)
    b.box(f,0,1.53,3.434,1.963,1.962,.081,ALLOY)
    for(const s of [-1,1]){
      b.box(f,s*.464,1.55,3.493,.896,1.821,.071,WHITE)
      b.box(f,s*.464,2.031,3.534,.636,.512,.062,GLAZE,GLASS)
      b.box(f,s*1.206,1.335,1.583,.042,.261,3.653,FLAME,REFLECT)
      b.box(f,s*1.207,1.538,1.583,.047,.06,3.653,FLAME,REFLECT)
      label(s*1.247,2.456,1.576,2.567,.369,4,WHITE)
      for(let i=0;i<3;i++){
        const a=i*PI/3,co=Math.cos(a),si=Math.sin(a)
        const corner=(u,v)=>[s*(1.224+i*.002),1.925+.276*u*co+.068*v*si,1.58+.276*u*si-.068*v*co]
        b.face(f,corner(-1,-1),corner(-1,1),corner(1,1),corner(1,-1),0x235c8f)
      }
      b.box(f,s*1.233,1.926,1.576,.013,.344,.027,WHITE)
      b.box(f,s*1.214,1.02,1.873,.074,.128,1.21,ALLOY,METAL)
      for(const z of [-.158,.898,2.542,3.336]){
        b.box(f,s*1.217,1.778,z,.043,2.19,.027,ALLOY,METAL)
        b.box(f,s*1.239,1.68,z+.05,.056,.106,.155,GREY)
      }
      for(const z of [.383,2.884]){
        b.box(f,s*1.213,.537,z,.044,.097,.937,RAIL,METAL)
        b.box(f,s*1.213,.786,z,.044,.094,.161,DARK)
      }
      lamp(s*1.09,2.796,3.478,.204,.18,.121,s>0?SCARLET:ICE,s>0?RED:FLASH,1.9)
      lamp(s*1.203,2.764,.011,.081,.207,.344,HONEY,AMBER,1.53)
      lamp(s*1.203,2.764,3.13,.081,.213,.359,SCARLET,RED,2.23)
    }
    b.face(f,[-.924,2.577,3.431],[.924,2.577,3.431],[.924,2.88,3.431],[-.924,2.88,3.431],WHITE,MARK,[0,1/rows,1,1/rows])
    fascia(3.546,1.099,1.077,.876)
  }else{
    b.face(f,[-.94,h,2.06],[.94,h,2.06],[1,1.26,2.38],[-1,1.26,2.38],GLAZE,GLASS)
    fascia(2.388,.682,.904,.547)
  }
}

// Local -Z points through the front bumper. Vehicles arrive from different
// directions and stay outside the swept wing and nose clearance envelopes.
const units=[
  {name:'Port rescue 2',kind:'fire',target:[-25.1,-2.03],approach:[-.74,.673],arrive:5.16,v:12.71,decel:4.2,offset:.17},
  {name:'Starboard rescue 3',kind:'fire',target:[25.13,-1.27],approach:[.591,.807],arrive:6.52,v:12.12,decel:4.4,offset:.81},
  {name:'Airport ambulance',kind:'medic',target:[26.9,17.83],approach:[.311,.95],arrive:9.04,v:11.87,decel:3.37,offset:1.53},
  {name:'Response command',kind:'suv',target:[11.7,-21.67],approach:[.987,-.161],arrive:7.63,v:10.65,decel:3.28,offset:2.81}
]

function makeUnit(root,u,id,atlas,obstacles){
  const fire=u.kind==='fire',medic=u.kind==='medic'
  const body=new ShapeBatch(),glass=new ShapeBatch(),lights=[]
  const lifting=id===0,arm=lifting?new ShapeBatch():body,nozzle=lifting?new ShapeBatch():body
  if(fire)fireTender(body,glass,lights,id,arm,nozzle)
  else support(body,glass,lights,medic)
  const uniform={
    vehicleMark:{value:atlas},warning:{value:new T.Vector3()},
    coverage:{value:0},sunlight:{value:new T.Vector2()}
  }
  const group=new T.Group()
  group.name=u.name
  root.add(group)
  const m=coating(uniform)
  const mesh=body.build(group,m,'Body and emergency lights')
  mesh.castShadow=true;mesh.receiveShadow=true
  let boom,monitor
  if(lifting){
    boom=arm.build(group,m,'Articulated roof boom')
    boom.position.set(0,3.79,2.83)
    boom.geometry.translate(0,-3.79,-2.83)
    monitor=nozzle.build(boom,m,'Water monitor')
    monitor.position.set(0,.141,-7.864)
    monitor.geometry.translate(0,-3.931,5.034)
    for(const item of [boom,monitor])item.castShadow=item.receiveShadow=true
  }
  const glazing=glass.build(group,new T.MeshStandardMaterial({
    color:0x425664,metalness:.38,roughness:.137,transparent:true,opacity:.45,
    depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  }),'Cab glazing')
  glazing.renderOrder=2
  const stations=fire?[-3.95,-2.2,2.36,4.15]:medic?[-2.32,1.87]:[-1.61,1.58]
  const r=fire?.681:medic?.465:.399,width=fire?.51:.324,track=fire?1.272:.924
  const tires=new T.InstancedMesh(tire(r,width),m,stations.length*2)
  tires.castShadow=true;tires.receiveShadow=true;tires.frustumCulled=false
  tires.name='Rolling wheels';group.add(tires)
  const contact=footprint(uniform,fire?3.1:medic?2.43:2.03,fire?12.5:medic?6.86:5,fire?3.32:medic?2.84:1.86,stations,track)
  group.add(contact,flareCloud(lights,uniform))
  const matrix=new T.Matrix4(),rotation=new T.Matrix4()
  const yaw=Math.atan2(u.approach[0],u.approach[1])
  const path=responseRoute(u,obstacles)
  const localBeacon=new T.Vector3(1.14,3.68,-5.07)
  let spin=NaN,lastBend=0
  return {group,update(s,age,fade,beacon){
    const left=Math.max(0,u.arrive-age)
    // Constant approach speed transitions into a finite braking distance.
    // Analytic positions also work when a replay jumps straight to the stop.
    const d=u.v*(left<u.decel?left*left/(2*u.decel):left-u.decel*.5)
    const {x:wx,z:wz,yaw:angle,shift,side,curvature,arcDistance,steer}=path(s,d)
    const shoulder=smooth(29.5,34.2,Math.abs(wx-(s.runway==='28L'?-228.6:0)))
    group.position.set(wx,-.068*shoulder,wz)
    group.rotation.y=angle
    contact.position.y=.044+.045*shoulder
    if(lifting){
      // The arm first clears the roof rack, then slews inboard to point
      // at the damaged fan cowl. Its tip stays outside the wing envelope.
      const t=age-u.arrive
      const raise=.194*smooth(.23,4.27,t)
      const dx=-5.9-u.target[0]-side-2.83*Math.sin(yaw)
      const dz=3.39+u.target[1]+2.83*Math.cos(yaw)+shift
      const aim=Math.atan2(dx,dz)
      boom.rotation.set(raise,(-aim-yaw)*smooth(1.61,5.99,t),0,'YXZ')
      monitor.rotation.x=-raise-Math.atan2(2.76,Math.hypot(dx,dz)-7.72)*smooth(2.142,6.353,t)
    }
    if(spin!==d||lastBend!==curvature){
      spin=d;lastBend=curvature
      let i=0
      for(const side of [-1,1])for(const z of stations){
        // A long truck's front and rear wheels track the turn at different
        // angles and the outside tires cover more distance than the inside.
        const x=side*track
        const angle=Math.atan2(steer*z,1-steer*x)
        const travel=d+arcDistance*(Math.hypot(1-curvature*x,curvature*z)-1)
        matrix.makeRotationY(side*PI*.5)
          .premultiply(rotation.makeRotationX(travel/r))
          .premultiply(rotation.makeRotationY(angle)).setPosition(x,r,z)
        tires.setMatrixAt(i++,matrix)
      }
      tires.instanceMatrix.needsUpdate=true
    }
    const p=(s.t*(1.21+.039*id)+u.offset)%1
    const blink=x=>smooth(0,.017,x)*(1-smooth(.101,.137,x))
    const a=blink(p)+blink(p-.184),b=blink(p-.47)+blink(p-.657)
    const amber=.16+.84*Math.max(0,Math.cos(s.t*10.4+4*id))**6
    uniform.warning.value.set(a,b,amber)
    uniform.coverage.value=fade
    glazing.material.opacity=.52*fade
    const co=Math.cos(angle),sn=Math.sin(angle)
    uniform.sunlight.value.set((co*sunDir.x-sn*sunDir.z)/sunDir.y,(sn*sunDir.x+co*sunDir.z)/sunDir.y)
    if(id===0){
      beacon.position.copy(localBeacon).applyQuaternion(group.quaternion).add(group.position)
      beacon.color.setRGB(1,.024+.41*b,.005+.448*b)
      beacon.intensity=fade*(8+a*218+b*54)
    }
  }}
}

export function rescue(scene,items){
  const root=new T.Group()
  root.name='Airport rescue response'
  root.visible=false;scene.add(root)
  const atlas=decalAtlas()
  const obstacles=responseObstacles(items)
  const convoy=units.map((u,i)=>makeUnit(root,u,i,atlas,obstacles))
  const beacon={position:new T.Vector3(),color:new T.Color(0xff230d),intensity:0}
  return {root,beacon,update(s,dt,view,camera){
    const stopped=s.phase==='success'
    const age=stopped?s.t-s.endTime:-Math.max(0,s.groundSpeed-.55)/3.25
    const fade=stopped?1:s.phase==='rollout'?smooth(-8.84,-7.3,age):0
    root.visible=fade>0
    beacon.intensity=0
    if(!root.visible)return
    for(const unit of convoy)unit.update(s,age,fade,beacon)
  }}
}
