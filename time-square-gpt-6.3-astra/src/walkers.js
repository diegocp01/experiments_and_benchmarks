import * as T from 'three';
import {STILL} from './game.js';
import {pedestrians,pedestrianAt} from './foot-traffic.js';

const tau=Math.PI*2;
const {sin,cos,acos,atan2,hypot}=Math;
const {lerp,smoothstep,clamp}=T.MathUtils;

// Each section is [height, half-width, half-depth, forward offset, shade,
// lateral offset, slope]. Offsetting the rows gives cloth folds some weight.
// The same sewn panels, folds and hems are shared by all the instances.
function tailor(){
  const points=[],rgb=[],tri=[];
  const point=(x,y,z,v)=>{
    points.push(x,y,z);rgb.push(v,v,v);
  };
  function rows(data,n=10){
    n=Math.max(n,12);
    const start=points.length/3;
    for(const [y,w,d,z=0,shade=1,x=0,slope=0] of data){
      for(let j=0;j<n;j++){
        const a=j*tau/n;
        point(x+w*sin(a),y+slope*sin(a),z+d*cos(a),shade);
      }
    }
    for(let i=1;i<data.length;i++)for(let j=0;j<n;j++){
      const a=start+(i-1)*n+j,b=start+(i-1)*n+(j+1)%n;
      tri.push(a,b,a+n,b,b+n,a+n);
    }
    const top=start+(data.length-1)*n;
    for(let j=1;j<n-1;j++)tri.push(start,start+j+1,start+j,top,top+j,top+j+1);
  }
  // Ribbon follows the coat surface, including over the shoulder to the
  // rear of a pack. Add recessed stitching without a separate draw call.
  function ribbon(path,width,shade){
    const base=points.length/3;
    for(const [x,y,z] of path){
      const k=points.length/3;
      point(x-width*.5,y,z,shade*.7);point(x+width*.5,y,z,shade);
      if(k>base)tri.push(k-2,k-1,k,k-1,k+1,k);
    }
  }
  function tab(x,y,z,w,h,shade){
    ribbon([[x,y-h*.5,z],[x,y+h*.5,z]],w,shade);
  }
  function geometry(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setIndex(tri.splice(0));
    geo.computeVertexNormals();
    points.length=rgb.length=0;
    return geo;
  }
  function coat(long){
    const hem=long?-.26:-.092;
    rows([[hem,.216,.169,.005,.53],[hem+.018,.222,.173,.005],
      [-.032,.211,.152,0,.83,0,.009],[.034,.187,.135,-.003,1,0,-.01],
      [.083,.17,.123],[.103,.165,.12,0,.68,0,.013],
      [.125,.169,.123],[.173,.175,.129,.003,.84,0,-.007],
      [.207,.182,.143,.002,1,0,.009],[.274,.197,.152,.001],[.368,.206,.139],
      [.429,.21,.121],[.477,.153,.108],[.493,.099,.084]],12);
    const closure=[[0,hem+.01,.18],[0,-.031,.156],[0,.083,.128],
      [0,.135,.131],[0,.21,.15],[0,.276,.157],[0,.365,.145],[0,.441,.128]];
    ribbon(closure,long?.034:.011,long?.73:.24);
    for(const s of [-1,1]){
      ribbon([[s*.09,-.046,.146],[s*.132,.04,.104],[s*.146,.073,.081]],.024,.31);
      ribbon([[s*.081,-.046,.145],[s*.125,.04,.104],[s*.139,.073,.081]],.011,1.2);
      if(long)ribbon([[s*.015,.246,.158],[s*.085,.389,.143],
        [s*.074,.406,.139],[s*.12,.43,.121],[s*.09,.476,.104]],.052,1.45);
    }
    if(long){
      rows([[.062,.181,.137,0,.47],[.098,.176,.134,0,.63]],12);
      tab(0,.08,.141,.069,.041,1.8);tab(0,.08,.143,.054,.026,.25);
      for(const [y,z] of [[-.111,.173],[.017,.148],[.166,.141],[.235,.157]])tab(.006,y,z,.014,.015,.18);
    }else{
      // Curved horizontal quilt channels with a pinched seam at each fold.
      for(const [level,w,d] of [[-.05,.216,.161],[.037,.191,.136],[.122,.172,.124],[.2,.185,.146],[.285,.2,.153],[.36,.209,.141]]){
        rows([[level-.02,w,d,0,.89,0,.008],[level-.006,w+.004,d+.003,0,1.1,0,.008],
          [level,w+.004,d+.003,0,.38,0,.008],[level+.004,w+.004,d+.003,0,.42,0,.008],
          [level+.01,w+.003,d+.001,0,.97,0,.008]]);
      }
      tab(0,.384,.147,.017,.032,2.35);
      ribbon([[.092,.249,.141],[.093,.353,.138]],.01,.21);
      tab(.093,.34,.141,.014,.022,1.8);
    }
    rows([[.417,.138,.117,.004,.55],[.458,.149,.134,.006,1,0,-.009],
      [.47,.141,.13,.006,.63,0,-.012],[.49,.148,.134,.009,1,0,.012],
      [.519,.131,.118,.012],[.528,.121,.109,.01,.62]]);
    return geometry();
  }
  const trench=coat(true),jacket=coat(false);
  // Canvas daypack, webbing, and an inset outer pocket.
  rows([[.032,.088,.058,-.169,.48],[.061,.132,.079,-.17,.8],
    [.125,.145,.086,-.172],[.32,.141,.081,-.171],[.392,.126,.074,-.152],
    [.422,.093,.049,-.14]],12);
  rows([[.075,.081,.024,-.241,.54],[.101,.114,.041,-.238],
    [.174,.109,.04,-.238],[.19,.105,.038,-.24,.35],[.206,.108,.036,-.239,1.24]],10);
  ribbon([[0,.366,-.249],[0,.317,-.258]],.052,2.9);
  ribbon([[0,.359,-.251],[0,.323,-.26]],.037,.37);
  for(const s of [-1,1]){
    ribbon([[s*.137,.112,.09],[s*.125,.225,.122],[s*.129,.362,.126],
      [s*.136,.456,.099],[s*.138,.482,.034],[s*.138,.47,-.06],
      [s*.121,.395,-.172],[s*.093,.342,-.212]],.038,.46);
    tab(s*.127,.31,.13,.044,.039,1.89);
    tab(s*.127,.31,.132,.03,.024,.18);
  }
  const pack=geometry();
  // A folded wool scarf is carried with the torso so it never trails
  // through the swinging forearm.
  rows([[.397,.136,.139,.01,.42,0,-.014],[.432,.157,.156,.012,1,0,.024],
    [.452,.15,.154,.008,.76,0,.012],[.476,.158,.149,.012,1.1,0,-.02],
    [.512,.134,.132,.014,1,0,-.008]],12);
  const ends=[[.077,.128,.138],[.067,.231,.158],[.024,.357,.162],[-.048,.457,.164]];
  ribbon(ends,.075,.97);
  tab(.077,.148,.145,.075,.01,1.86);
  tab(.073,.166,.148,.075,.005,1.72);
  const scarf=geometry();
  // Open hood, with the face fitted separately under the lip.
  rows([[.43,.109,.112,-.032,.55],[.503,.135,.143,-.025,1,0,.014],
    [.529,.116,.114,-.034,.57,0,-.008],[.556,.116,.109,-.037],
    [.609,.11,.105,-.034],[.654,.114,.111,-.014],[.699,.115,.138,-.01],
    [.738,.11,.145,.003],[.777,.088,.105],[.798,.053,.071],[.806,.028,.039]],18);
  ribbon([[0,.785,-.082],[0,.752,-.124],[0,.709,-.149],[0,.61,-.139],[0,.54,-.147]],.007,.36);
  for(const s of [-1,1]){
    ribbon([[s*.087,.513,.073],[s*.083,.58,.042],[s*.092,.673,.082],
      [s*.065,.719,.122],[s*.021,.749,.142]],.012,1.63);
  }
  const hood=geometry();
  // Cheek, jaw, brow and nasal bridge in the same coordinate frame as the
  // hood. Both cheekbones are visible when the pedestrians turn to run.
  rows([[.466,.053,.058,.022,.55],[.512,.059,.058,.038,.72],
    [.55,.05,.066,.056,.51],[.557,.047,.071,.079,.76],
    [.575,.065,.08,.072,.94],[.596,.073,.084,.068],
    [.615,.079,.092,.061],[.629,.082,.092,.058],
    [.642,.083,.088,.058,.91],[.655,.084,.093,.057],
    [.672,.083,.092,.053],[.699,.078,.086,.045,.86],[.731,.064,.074,.036,.7]],22);
  rows([[.599,.008,.009,.151,.57],[.606,.016,.017,.156,.95],
    [.613,.014,.017,.158],[.622,.012,.013,.154],[.653,.006,.009,.145]]);
  const face=geometry();
  rows([[.536,.065,.06,-.018,.54],[.609,.085,.081,-.016],
    [.666,.095,.098,-.016],[.694,.083,.082,-.012]]);
  rows([[.655,.096,.131,.01,.48],[.661,.103,.14,.01,.91],
    [.679,.104,.14,.01],[.695,.104,.137,.01,.89],
    [.702,.096,.131,.01,.62],[.73,.096,.121,.01],
    [.761,.091,.104,.001],[.79,.062,.071,-.02,.92],[.808,.021,.029,-.044]],22);
  for(let i=0;i<36;i++){
    const a=tau*i/36;
    ribbon([[.103*sin(a),.66,.011+.14*cos(a)],[.105*sin(a),.695,.011+.139*cos(a)]],.004,.69);
  }
  const hat=geometry();
  // Loose hair under a knit cap, with individual locks following its curve.
  for(let i=-10;i<=10;i++){
    const a=.155*i,h=.383+.057*sin(i*3.2)+.069*cos(a*3.5);
    const x=sin(a),z=-cos(a),c=.52+.39*cos(i*13.271);
    rows([[h,.006,.006,.119*z-.02,c, x*.125],
      [h+.082,.017,.018,.121*z-.014,c*1.19,x*.112],
      [.588,.018,.019,.098*z,c,x*.092],[.679,.013,.018,.095*z,c,x*.081]],8);
  }
  const hair=geometry();
  rows([[-.336,.049,.052,0,.68],[-.278,.061,.063],
    [-.26,.063,.07,0,.7,0,.008],[-.234,.069,.072,.003,1,0,-.007],
    [-.198,.065,.072,.001,.86,0,.008],[-.174,.072,.077],
    [-.054,.078,.084],[.015,.076,.073],[.052,.052,.049]],9);
  const sleeve=geometry();
  rows([[-.348,.031,.044,0,.2],[-.285,.039,.047,0,.24],
    [-.254,.037,.036,0,.17],[-.25,.052,.052,0,.67],[-.229,.052,.052,0,.68],
    [-.215,.059,.059],[-.184,.05,.054,0,.78,0,-.009],
    [-.146,.059,.06,0,.93,0,.012],[-.1,.063,.064],[0,.062,.064],[.046,.047,.05]],9);
  rows([[-.319,.009,.012,.035,.2],[-.303,.015,.019,.041,.29],[-.27,.013,.01,.029,.21]],6);
  const cuff=geometry();
  rows([[-.46,.062,.063,0,.6],[-.423,.079,.087],[-.332,.082,.091],
    [-.18,.084,.099],[0,.085,.098],[.045,.075,.084]],8);
  const thigh=geometry();
  rows([[-.428,.066,.074,0,.55],[-.388,.069,.072],[-.363,.061,.066,0,.6],
    [-.337,.069,.073,.001,1,0,.015],[-.283,.06,.068,-.003,.84,0,-.008],
    [-.213,.07,.076,-.013],[-.159,.075,.08,-.006],[.002,.073,.078],
    [.039,.052,.054]],8);
  const shin=geometry();
  rows([[-.078,.058,.14,.06,.47],[-.068,.062,.143,.06,2.87],
    [-.055,.062,.143,.06,2.76],[-.049,.061,.14,.06,.7],[-.019,.06,.131,.06],
    [.014,.055,.089,.012],[.065,.051,.063,-.003]],9);
  for(let k=0;k<3;k++)tab(0,-.013+.012*k,.18-.033*k,.058,.006,3.1);
  const boot=geometry();

  // Ten fabric gores with a raised middle and scalloped edge, plus
  // metal ferrule and shaft. The grip is the pivot, held at chest height.
  const n=40;
  for(const [r,h] of [[.61,.649],[.559,.719],[.431,.799],[.248,.876],[.008,.921]]){
    for(let i=0;i<n;i++){
      const a=tau*i/n,arc=sin(Math.PI*(i%4)/4);
      const radius=r*(1-.037*arc);
      point(radius*sin(a),h+.04*arc*r,radius*cos(a),.73+.27*arc);
    }
  }
  for(let k=0;k<4;k++)for(let i=0;i<n;i++){
    const a=k*n+i,b=k*n+(i+1)%n;
    tri.push(a,b,a+n,b,b+n,a+n);
  }
  rows([[-.093,.016,.016,0,.19],[.047,.016,.016,0,.22],
    [.053,.009,.009,0,.7],[.912,.009,.009,0,.71],[.924,.019,.019,0,.24],
    [.969,.008,.008,0,.26]],6);
  const umbrella=geometry();
  return {trench,jacket,pack,scarf,hood,face,hat,hair,sleeve,cuff,thigh,shin,boot,umbrella};
}

function contact(){
  const geo=new T.CircleGeometry(1,16).rotateX(-Math.PI/2),rgba=[];
  for(let i=0;i<geo.attributes.position.count;i++)rgba.push(.003,.004,.009,i===0?.73:0);
  geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  return geo;
}

// Side profiles are sampled from the same photographic material as the
// stationary spectators. Object-local UVs keep every portrait anchored to
// the head through turns, with each cheek meeting across the nose.
function portraits(image,n){
  if(!image)return null;
  const map=new T.Texture(image);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.needsUpdate=true;
  const material=new T.MeshPhongMaterial({vertexColors:true,specular:0x120f10,shininess:18});
  const profiles=[[1525,1551,109,158],[1737,1779,106,149],[1918,1954,141,190],
    [2060,2093,161,203],[1634,1671,153,205]];
  const ids=[0,1,2,3,4,0,1,2,3,4,2];
  const rect=[];
  for(let i=0;i<n;i++){
    const [a,b,y,Y]=profiles[ids[(i*7)%ids.length]];
    rect.push(a/2172,1-Y/724,(b-a)/2172,(Y-y)/724);
  }
  material.onBeforeCompile=s=>{
    s.uniforms.portrait={value:map};
    s.vertexShader='attribute vec4 crop; varying vec2 faceUv; varying float cheek;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float x=clamp((position.z-.044)*7.08+.16*(1.-abs(position.x)*12.),.02,.981);
      float y=clamp((position.y-.546)*7.64,.01,.99);
      cheek=smoothstep(.013,.09,position.z)*smoothstep(.519,.55,position.y);
      faceUv=crop.xy+crop.zw*vec2(x,y);
    `);
    s.fragmentShader='uniform sampler2D portrait; varying vec2 faceUv; varying float cheek;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec4 detail=texture2D(portrait,faceUv);
      diffuseColor.rgb=mix(diffuseColor.rgb,detail.rgb*1.56,cheek*detail.a);
    `);
  };
  return {material,map,attributes:new T.InstancedBufferAttribute(new Float32Array(rect),4)};
}

function weave(fabric,map){
  if(!map)return;
  fabric.onBeforeCompile=s=>{
    s.uniforms.swatch={value:map};
    s.vertexShader='varying vec3 cloth; varying vec3 world;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      cloth=position;
      world=(instanceMatrix*vec4(position,1.)).xyz;
    `);
    s.fragmentShader='uniform sampler2D swatch; varying vec3 cloth; varying vec3 world;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // Mipmapped section of rain-soaked fabric from the blue parka.
      vec2 weaveUV=vec2(cloth.x+cloth.z*.9,cloth.y)*vec2(2.8,1.86);
      vec2 field=abs(fract(weaveUV*.5)*2.-1.);
      vec3 texels=texture2D(swatch,(vec2(461.,405.)+field*vec2(58.,124.))/vec2(2172.,724.)).rgb;
      float thread=clamp(texels.g*19.,.0,2.);
      float glint=smoothstep(.065,.17,texels.g);
      float wrinkles=sin(239.*cloth.y+1.7*sin(26.*cloth.x)+2.*cos(25.*cloth.z));
      float fold=sin(dot(cloth,vec3(52.,89.,34.))+1.8*sin(56.*cloth.z));
      diffuseColor.rgb*=1.04+.156*wrinkles+.215*fold+.77*(thread-.5);
    `).replace('#include <opaque_fragment>',`
      float edge=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.2);
      float panel=.5+.5*cos(world.z*.77+world.x*.19);
      vec3 signLight=mix(vec3(.12,.045,.024),vec3(.033,.092,.18),panel);
      outgoingLight+=signLight*(.034+edge*.29+glint*.61)*smoothstep(.03,.9,world.y);
      outgoingLight+=vec3(.55,.51,.67)*glint*.101;
      #include <opaque_fragment>
    `);
  };
}

export function walkers(scene,images){
  const crowd=new T.Group();
  crowd.name='Sidewalk pedestrians';
  scene.add(crowd);

  let state=7481;
  const rnd=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const pick=palette=>palette[Math.floor(rnd()*palette.length)];
  const crimson=0xd32339,ink=0x242630,sand=0xd8bb96;
  const people=pedestrians(rnd);
  for(const p of people){
    Object.assign(p,{
        canopy:rnd()<.175?pick([ink,crimson,ink,sand,0x184451]):null,
        size:.919+.163*rnd(),build:.91+.21*rnd(),
        long:rnd()<.47,hooded:rnd()<.39,
        coat:pick([0x253143,0x161c28,0x343842,0x6a7150,0xa9886b,0xae2336,
          0x142938,0x292834,0x2c3640,0x8f785a,0x4d555e]),
        skin:pick([0x985b40,0xd09871,0xd9a486,0x764737,0xad7655]),
        hat:pick([0x211f27,0x635f5f,0x28313f,0x89514c]),
        pants:pick([0x11151f,0x182436,0x282733,0x344255,0x25252a])});
  }
  const fabric=new T.MeshPhongMaterial({vertexColors:true,specular:0x11131c,shininess:18});
  const rain=new T.MeshPhongMaterial({vertexColors:true,specular:0x272831,shininess:28,side:T.DoubleSide});
  const shade=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false});
  const faces=portraits(images?.[4],people.length);
  weave(fabric,faces?.map);weave(rain,faces?.map);
  const meshes={};
  const patterns=tailor();
  patterns.shadow=contact();
  if(faces)patterns.face.setAttribute('crop',faces.attributes);
  for(const [name,geo] of Object.entries(patterns)){
    const paired=['sleeve','cuff','thigh','shin','boot','shadow'].includes(name);
    const material=name==='face'&&faces?faces.material:name==='umbrella'?rain:name==='shadow'?shade:fabric;
    const m=new T.InstancedMesh(geo,material,people.length*(paired?2:1));
    m.name=name;m.count=0;m.frustumCulled=false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    crowd.add(m);meshes[name]=m;
  }
  // Assign each joint a permanent instance slot. No per-frame scene nodes
  // or material changes are needed when the direction or gait changes.
  const root=new T.Object3D(),part=new T.Object3D(),matrix=new T.Matrix4();
  const world=new T.Matrix4();
  function piece(name,tint){
    const m=meshes[name],id=m.count++;
    if(tint)m.setColorAt(id,new T.Color(tint));
    return (x,y,z,tilt=0,roll=0,w=1,h=1,d=1,yaw=0,parent=root.matrix)=>{
      part.position.set(x,y,z);
      part.rotation.set(tilt,yaw,roll,'YXZ');
      part.scale.set(w,h,d);part.updateMatrix();
      m.setMatrixAt(id,matrix.multiplyMatrices(parent,part.matrix));
    };
  }
  for(const p of people){
    p.body=piece(p.long?'trench':'jacket',p.coat);
    p.head=piece(p.hooded?'hood':'hat',p.hooded?p.coat:p.hat);
    p.face=piece('face',p.skin);
    if(!p.hooded&&p.stage<.62)p.hair=piece('hair',p.build>1?0x4f3021:0x322329);
    // Pick accessories only after setting up every path so the seeded
    // positions, sizes and reaction times remain independent of wardrobe.
    const wardrobe=rnd();
    if(wardrobe<.27)p.extra=piece('pack',pick([0x44342e,0x252733,0x40342c,0x303f4a]));
    else if(wardrobe>.6)p.extra=piece('scarf',pick([0x984132,0x5b6267,0xb39674,0x3e5862]));
    const shoeColor=pick([0x201f23,0x171b25,0x42302a,0x282934]);
    if(p.canopy){
      p.cover=piece('umbrella',p.canopy);
      if(p.stage<.71){
        p.release=p.alert+.135+.18*p.stage;
        p.drop=pedestrianAt(p,p.release);
      }
    }
    p.limbs=[-1,1].map(side=>({
      side,thigh:piece('thigh',p.pants),shin:piece('shin',p.pants),
      boot:piece('boot',shoeColor),shadow:piece('shadow'),
      sleeve:piece('sleeve',p.coat),cuff:piece('cuff',p.coat)
    }));
  }
  const arrivals=[];
  let cleared=false;
  return t=>{
    arrivals.length=0;
    if(cleared&&t>=STILL)return arrivals;
    cleared=true;
    crowd.visible=true;
    for(const p of people){
      const {x,z,yaw:heading,flinch,sprint,distance,run,hidden,idle=0}=pedestrianAt(p,t);
      if(!hidden){
        cleared=false;
        if(run>0&&!p.street&&p.limit-run<6.64)arrivals.push(p);
      }
      const phase=(p.stage+distance/(1.23*p.size)+run/(2.74*p.size))%1;
      const stride=1-idle,breath=sin(t*2.53+p.stage*tau);
      const sway=.024*sin(tau*phase)+idle*.024*breath;
      root.position.set(x+sway*cos(heading),hidden?-30:0,z-sway*sin(heading));
      root.rotation.y=heading;
      root.scale.setScalar(p.size);root.updateMatrix();
      const hip=.891+idle*.005*breath-(.031+.038*sprint)*cos(tau*2*phase)*stride-.048*sprint-.101*flinch;
      const lean=.038+.062*p.stage+.022*cos(tau*phase)+.29*sprint+.17*flinch;
      const twist=(.072+.114*sprint)*cos(tau*(phase-.045))-.17*p.side*p.direction*flinch;
      p.body(0,hip,0,lean,0,p.build,1,p.build,twist);
      if(p.extra)p.extra(0,hip,0,lean,0,p.build,1,p.build,twist);
      // Some walkers glance up at the signs. Rotate all head pieces about
      // the base of the neck so the chin, hat and hair travel together.
      const look=smoothstep(sin(t*(.48+.29*p.stage)+p.stage*tau),.67,.98)*(1-sprint);
      const yaw=p.side*p.direction*(.47*look+.32*idle*breath+.08*sin(.84*t+p.stage*tau)-flinch*1.02-.42*sprint*Math.exp(-run*.31));
      const nod=.049+.03*sin(tau*phase)+.087*sprint+.22*flinch-(p.cover ? .11 : .23)*look;
      const neckY=hip+.476*cos(lean),neckZ=.476*sin(lean);
      const dx=sin(nod)*sin(yaw),dy=cos(nod),dz=sin(nod)*cos(yaw);
      p.head(-.476*dx,neckY-.476*dy,neckZ-.476*dz,nod,0,1,1,1,yaw);
      if(p.hair)p.hair(-.476*dx,neckY-.476*dy,neckZ-.476*dz,nod,0,1,1,1,yaw);
      p.face(-.557*dx,neckY-.557*dy,neckZ-.557*dz+.001,nod,0,1.09,1.15,1.025,yaw);
      // Dropped umbrellas keep moving independently. Wind damps the
      // horizontal throw, then the rim hits first and the canopy rocks.
      const loose=p.drop&&t>=p.release;
      if(loose){
        const age=t-p.release,a=p.drop.yaw;
        const drift=.43*(1-Math.exp(-age/.43)),after=Math.max(0,age-.42);
        const tilt=-.41-1.96*(1-Math.exp(-age*1.96))+.39*sin(14*after)*Math.exp(-after*4.3);
        const floor=Math.max(.1,.55*Math.abs(sin(tilt))-.65*cos(tilt),-.97*cos(tilt));
        const h=Math.max(floor*p.size,1.06*p.size+age*(.23-4.905*age));
        const lateral=p.side*.208*p.build,forward=.43+drift*1.17;
        p.cover(p.drop.x+lateral*cos(a)+forward*sin(a),h+.09*Math.abs(sin(after*14))*Math.exp(-after*4.7),
          p.drop.z+forward*cos(a)-lateral*sin(a),tilt,p.side*.32*Math.exp(-age*4),
          p.size*.9,p.size,p.size*.9,a+p.side*drift*1.22,world);
      }
      for(const l of p.limbs){
        const f=(phase+(l.side===1?.5:0))%1;
        // Fixed world contact during stance. Recover the shoe along a cubic
        // arc and solve the equal-length thigh and shin to meet its ankle.
        const stance=lerp(.574,.283,sprint),step=lerp(1.23,2.74,sprint);
        const u=clamp((f-stance)/(1-stance),0,1);
        const footZ=step*(stance*.5-f+u*u*(3-2*u))*stride+idle*l.side*.078;
        const lift=(.101+.32*sprint)*stride*sin(Math.PI*u)**2;
        const footY=.078+lift;
        const length=hypot(footZ,hip-footY);
        const bend=acos(Math.min(.999,length/.87));
        const swing=atan2(footZ,hip-footY);
        const upper=swing+bend,lower=swing-bend;
        const kneeY=hip-.435*cos(upper),kneeZ=.435*sin(upper);
        const legX=l.side*.088*p.build;
        l.thigh(legX,hip,0,-upper);l.shin(legX,kneeY,kneeZ,-lower);
        l.boot(legX,footY,footZ,sin(u*tau)*stride*(.13+.32*sprint));
        l.shadow(legX,.013,footZ,0,0,.21,1,.39);

        const carry=l.side===p.side&&p.cover&&!loose;
        const arm=carry ? .09-.24*sprint : -.13-(.33+.54*sprint)*stride*cos(tau*(f-.045))+.73*flinch;
        const elbow=carry?1.86:arm+.31+sprint*1.04+.39*flinch;
        const shoulder=l.side*.205*p.build;
        const sy=hip+.407*cos(lean),sz=.407*sin(lean)-shoulder*sin(twist);
        const ey=sy-.30*cos(arm),ez=sz+.30*sin(arm);
        l.sleeve(shoulder,sy,sz,-arm);l.cuff(shoulder,ey,ez,-elbow);
        if(carry){
          p.cover(shoulder,ey-.30*cos(elbow),ez+.30*sin(elbow),
            -.232-.45*sprint,l.side*(.11+.023*sin(phase*tau)+.32*flinch),.9,1,.9);
        }
      }
    }
    for(const mesh of crowd.children){
      mesh.visible=!cleared||mesh===meshes.umbrella;
      mesh.instanceMatrix.needsUpdate=true;
    }
    return arrivals;
  };
}
