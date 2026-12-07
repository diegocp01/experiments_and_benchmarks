import * as T from './vendor/three.module.min.js';
import {standard,mesh,box,rod,batch,canvasTexture,rng,vec} from './modeling.js';

const R=2.65, half=10.9, turn=Math.PI*R, straight=2*half, length=turn*2+straight;
const clamp=T.MathUtils.clamp, smooth=t=>t*t*(3-2*t);
export const roadLength=length;
export function roadPoint(s) {
  const q=clamp(s,0,length);
  let x,z,a;
  if(q<=turn){
    a=q/R; x=half+R*Math.sin(a);z=R*(1-Math.cos(a));
  } else if(q<=turn+straight){
    a=Math.PI;x=half-(q-turn);z=2*R;
  } else {
    a=Math.PI+(q-turn-straight)/R;x=-half+R*Math.sin(a);z=R*(1-Math.cos(a));
  }
  const easeSlope=v=>smooth(clamp(v/(turn+1.45),0,1));
  const h=3.2-3.025*Math.min(easeSlope(q),easeSlope(length-q));
  return {x,y:h,z,a};
}
function offset(s,t,h=0){
  const p=roadPoint(s);
  return [p.x-Math.sin(p.a)*t,p.y+h,p.z+Math.cos(p.a)*t];
}
function roadStrip(root,mat,s0,s1,l0,h0,l1,h1){
  const num=Math.max(1,Math.ceil((s1-s0)*4.4)),verts=[],uv=[],ind=[];
  for(let i=0;i<=num;i++){
    const s=s0+(s1-s0)*i/num;
    verts.push(...offset(s,l0,h0),...offset(s,l1,h1));uv.push(s*.54,l0*.54,s*.54,l1*.54);
    const a=2*i;if(i<num)ind.push(a,a+1,a+2,a+1,a+3,a+2);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();return mesh(root,g,mat);
}
function asphalt(){
  const random=rng(103404);
  const tex=canvasTexture(512,512,(c,w,h)=>{
    const data=c.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      const n=Math.round(86+(random()-.5)*40+(random()-.5)*24+(random()<.018?random()*40:0));
      data.data.set([n,n+2,n+2,255],i*4);
    }
    c.putImageData(data,0,0);
    for(let j=0;j<80;j++){
      const x=random()*w, y=random()*h, r=14+random()*65;
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'rgba(13,18,20,.15)');g.addColorStop(1,'rgba(13,18,20,0)');
      c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    }
    for(let j=0;j<650;j++){
      c.fillStyle='rgba(9,12,13,.13)';c.fillRect(random()*w,random()*h,random()*14+.4,random()*2+.3);
    }
  });
  tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex;
}
const nCars=7;
export function buildTrack(scene){
  const solid=new T.Group(), details=new T.Group();scene.add(solid,details);
  const tarMap=asphalt(), pavement=standard(0x666b6d,.14,.53,{map:tarMap,bumpMap:tarMap,bumpScale:.012,side:T.DoubleSide});
  const cement=standard(0x505457,.24,.61,{side:T.DoubleSide}),edging=standard(0x8d968d,.62,.39,{side:T.DoubleSide});
  const rail=standard(0x374449,.7,.44,{side:T.DoubleSide}),night=standard(0x192124,.55,.45);
  const dark=standard(0x141e23,.38,.58,{side:T.DoubleSide}), paint=standard(0xc9bfa4,.15,.71,{side:T.DoubleSide});
  const ochre=standard(0xb08945,.17,.59,{side:T.DoubleSide}), coal=standard(0x32393b,.12,.62,{side:T.DoubleSide});
  const reflector=new T.MeshStandardMaterial({color:0xe9a248,emissive:0xff8624,emissiveIntensity:.6});
  const lamp=new T.MeshBasicMaterial({color:new T.Color(2.4,2.24,1.8)});
  const headPositions=Array.from({length:nCars},()=>new T.Vector4(0,0,0,0)),lampPositions=[];
  // Headlight lobes are projected in road coordinates so they follow the bank and grade.
  pavement.onBeforeCompile=shader=>{
    shader.uniforms.cars={value:headPositions};shader.uniforms.roadLamps={value:lampPositions};
    shader.vertexShader='varying vec3 vRoadPoint;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n vRoadPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 vRoadPoint; uniform vec4 cars[7]; uniform vec3 roadLamps[7];\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 wp=vRoadPoint.xz;
      vec3 lit=vec3(0.);
      for(int i=0;i<7;i++){
        vec2 axis=cars[i].zw; vec2 pos=wp-cars[i].xy;
        float along=dot(pos,axis)-1.29;
        float across=dot(pos,vec2(-axis.y,axis.x));
        float widen=.135+max(along,0.)*.167;
        float beam=(exp(-pow((across-.405)/widen,2.))+exp(-pow((across+.405)/widen,2.)))*smoothstep(0.,.63,along)*exp(-.58*max(along,0.));
        lit+=vec3(.48,.68,.82)*beam*step(.5,length(axis));
        float tail=exp(-pow((along+2.92)/.68,2.)-pow((abs(across)-.47)/.19,2.));
        lit+=vec3(.22,.007,.001)*tail*step(.5,length(axis));
      }
      for (int i=0;i<7;i++){
        vec2 d=(wp-roadLamps[i].xy)*vec2(.49,.82);float pool=exp(-dot(d,d));
        lit+=mix(vec3(.215,.16,.098),vec3(.105,.162,.192),roadLamps[i].z)*pool;
      }
      outgoingLight+=lit*(.18+texture2D(map,vMapUv).r*2.7);
      #include <opaque_fragment>`);
  };
  roadStrip(solid,pavement,0,length,-1.12,0,1.12,0);
  for(const s of [-1,1]){
    roadStrip(solid,cement,0,length,1.13*s,-.212,1.13*s,-.006);
    roadStrip(solid,dark,0,length,1.134*s,-.157,1.134*s,-.128);
    roadStrip(solid,edging,0,length,1.10*s,.012,1.145*s,.012);
    roadStrip(solid,paint,0,length,.959*s,.005,.982*s,.005);
    for(let p=.34;p<length-.3;p+=1.13){
      const H=s===1?.153:.23;
      const a=offset(p,s*1.092,.00),b=offset(p,s*1.092,H);
      rod(details,rail,a,b,.054,.045);
      if(p<turn+1 || p>turn+straight-1){
        const q=offset(p,s*1.1,H-.02);
        box(details,reflector,...q,.051,.033,.055);
      }
    }
    // Ribbed galvanized crash rail follows the inclined switchbacks.
    for(const [u,v] of [[0,turn+.36],[turn+straight-.36,length]]){
      const h=s===1?.145:.218;
      roadStrip(solid,edging,u,v,s*1.074,h-.034,s*1.074,h+.029);
      roadStrip(solid,rail,u,v,s*1.073,h-.063,s*1.073,h-.039);
    }
  }
  // A continuous rolled guardrail links the marker posts on the front straight.
  roadStrip(solid,rail,turn+.36,turn+straight-.36,-1.084,.134,-1.084,.224);
  roadStrip(solid,edging,turn+.36,turn+straight-.36,-1.089,.215,-1.097,.230);
  for(let s=turn+.73;s<turn+straight-.40;s+=2.0){
    const p=offset(s,-1.103,.177);
    box(details,reflector,p[0],p[1],p[2],.08,.023,.014);
  }
  roadStrip(solid,coal,0,length,-1.12,-.20,1.12,-.20);
  for(let p=.28;p<length-.5;p+=1.55)roadStrip(solid,ochre,p,Math.min(p+.63,length),-.016,.006,.016,.006);
  for(const s of [-1,1]){
    const mat=standard(0x1c2325,.14,.57,{map:tarMap,transparent:true,opacity:.29,side:T.DoubleSide,depthWrite:false});
    roadStrip(solid,mat,turn*.28,turn+3.6,.50*s,.018,.67*s,.018);
  }
  const finish=turn+4.4;
  for(let i=0;i<2;i++)for(let j=0;j<12;j++)if((i+j)%2===0)
    roadStrip(solid,paint,finish+i*.142,finish+(i+1)*.142,-.888+j*.148,.009,-.888+(j+1)*.148,.009);
  // Test lane timing gates, embedded sensors, and safety reflectors.
  for(const s of [-1,1]){
    const [x,y,z]=offset(finish-.26,1.12*s,.05);
    box(details,night,x,y+.19,z,.083,.38,.08);box(details,rail,x,y+.41,z,.14,.12,.13);
    box(details,lamp,x,y+.425,z-s*.066,.073,.024,.01);
  }
  for(const t of [1.6,4.2,6.5,length-1.6,length-4.2,length-6.5]){
    const a=offset(t,-.72,-.19),b=offset(t,.72,-.19);
    if(a[1]<.36)continue;
    for(const p of [a,b]){
      box(details,cement,p[0],p[1]/2,p[2],.24,p[1],.28);
      box(details,night,p[0],.10,p[2],.38,.12,.39);
    }
    rod(details,dark,a,b,.205,.19);
  }
  for(const [i,t] of [3.3,turn+.8,turn+6.8,turn+12.9,turn+19.5,length-4.8,length-1.2].entries()){
    const p=roadPoint(t), foot=offset(t,-1.26,.035), over=offset(t,-.64,1.75);
    lampPositions.push(new T.Vector3(p.x,p.z,i%3===0?0:1));
    box(details,night,foot[0],foot[1]+.058,foot[2],.161,.117,.161);
    rod(details,rail,foot,[foot[0],foot[1]+1.64,foot[2]],.030);
    rod(details,rail,[foot[0],foot[1]+1.64,foot[2]],over,.025);
    if(i>=1 && i<=4){
      const spill=new T.SpotLight(i===3?0xffd4a1:0xc9e6f2,4.9,3.75,.91,.84,2);
      spill.position.set(over[0],over[1]-.06,over[2]);spill.target.position.set(p.x,p.y+.15,p.z);
      scene.add(spill,spill.target);
    }
    const head=box(details,night,over[0],over[1],over[2],.244,.062,.119);head.rotation.y=-p.a;
    const lens=box(details,lamp,over[0],over[1]-.033,over[2],.207,.026,.107);lens.rotation.y=-p.a;
    const cap=box(details,edging,over[0],over[1]+.026,over[2],.252,.023,.124);cap.rotation.y=-p.a;
  }
  // Enclosed transfer station conceals the handoff from the road loop to the bare chassis.
  const lo=length-4.53,hi=length;
  for(const u of [-1,1]){
    roadStrip(solid,dark,lo,hi,1.033*u,.015,1.033*u,1.49);
    roadStrip(solid,rail,lo,hi,1.033*u,1.49,.81*u,1.66);
    roadStrip(solid,rail,lo,hi,.81*u,1.66,0,1.73);
  }
  for(let i=lo;i<=hi+.002;i+=.37){
    for(const s of [-1,1]){
      rod(details,edging,offset(i,1.045*s,.025),offset(i,1.045*s,1.51),.025,.034);
      rod(details,edging,offset(i,1.045*s,1.51),offset(i,.81*s,1.68),.026,.034);
      rod(details,edging,offset(i,.81*s,1.68),offset(i,0,1.75),.024,.03);
    }
  }
  // Stenciling is painted directly on the concrete shoulders of the proving lane.
  const stencil=canvasTexture(1024,128,(c,w,h)=>{
    c.fillStyle='rgba(209,205,177,.84)';c.font='bold 77px Arial';c.textBaseline='middle';
    c.fillText('TEST CIRCUIT',18,h*.52);
    c.fillStyle='rgba(198,161,89,.9)';c.fillRect(643,24,4,82);
    c.font='bold 68px monospace';c.fillText('01',686,h*.52);
    c.beginPath();c.moveTo(870,62);c.lineTo(936,26);c.lineTo(936,49);c.lineTo(993,49);
    c.lineTo(993,75);c.lineTo(936,75);c.lineTo(936,98);c.closePath();c.fill();
    const rand=rng(821);c.globalCompositeOperation='destination-out';
    for(let k=0;k<6500;k++)c.fillRect(rand()*w,rand()*h,rand()*5+.3,rand()*2+.3);
  });
  const ink=new T.MeshStandardMaterial({map:stencil,transparent:true,depthWrite:false,metalness:.05,roughness:.85,polygonOffset:true,polygonOffsetFactor:-3});
  const marking=mesh(solid,new T.PlaneGeometry(3.52,.44),ink,-7.92,.012,6.697);marking.rotation.x=-Math.PI/2;
  batch(solid);batch(details);
  for(const m of solid.children){m.castShadow=!m.material.transparent;}
  function rollerGate(x,y,z,angle,width,height,finish){
    const count=Math.ceil(height/.079), pitch=height/count;
    const profile=new T.Shape();
    profile.moveTo(-.021,-pitch*.48);profile.lineTo(.015,-pitch*.48);profile.lineTo(.027,-pitch*.31);
    profile.lineTo(.018,pitch*.30);profile.lineTo(.021,pitch*.47);profile.lineTo(-.021,pitch*.47);profile.closePath();
    const slat=new T.ExtrudeGeometry(profile,{depth:width,bevelEnabled:false}).translate(0,0,-width/2);
    const gate=new T.Group();gate.position.set(x,y,z);gate.rotation.y=-angle;scene.add(gate);
    const curtain=new T.InstancedMesh(slat,finish,count);
    curtain.instanceMatrix.setUsage(T.DynamicDrawUsage);curtain.frustumCulled=false;
    curtain.receiveShadow=true;gate.add(curtain);
    const lip=box(gate,night,0,.035,0,.064,.070,width);
    const seal=box(gate,ochre,0,.071,0,.069,.021,width*.97);
    const m=new T.Matrix4();let previous=-1;
    return open=>{
      if(open===previous)return;previous=open;
      const raise=open*(height-.064);
      for(let i=0;i<count;i++){
        const middle=(i+.5)*pitch+raise;
        const exposed=clamp((height-(middle-pitch/2))/pitch,0,1);
        m.makeScale(1,Math.max(.0001,exposed),1);
        m.setPosition(0,Math.min(middle,height-exposed*pitch/2),0);curtain.setMatrixAt(i,m);
      }
      curtain.instanceMatrix.needsUpdate=true;lip.position.y=raise+.032;seal.position.y=raise+.071;
    };
  }
  const p0=roadPoint(lo),p1=roadPoint(hi);
  const gates=[
    {set:rollerGate(p0.x,p0.y,p0.z,p0.a,2.04,1.46,rail),offset:lo-length,key:'returnDistance',limits:[-2.9,-1.79,1.71,2.25]},
    {set:rollerGate(p1.x,p1.y,p1.z,p1.a,2.04,1.46,rail),offset:0,key:'returnDistance',limits:[-2.03,-1.56,1.64,2.3]},
    {set:rollerGate(10.74,3.20,.01,0,1.912,1.76,cement),offset:0,key:'exitDistance',limits:[-3.44,-1.77,1.87,3.02]}
  ];
  return cars=>{
    for(const gate of gates){
      let lift=0;
      for(const car of cars){
        const d=car[gate.key]-gate.offset,[a,b,c,e]=gate.limits;
        if(d>a && d<e)lift=Math.max(lift,smooth(clamp((d-a)/(b-a),0,1))*(1-smooth(clamp((d-c)/(e-c),0,1))));
      }
      gate.set(lift);
    }
    for(let i=0;i<nCars;i++){
      const car=cars[i],u=headPositions[i];u.set(car.x,car.z,0,0);
      if(car.finished && (!car.line || car.x>9.85)){u.z=Math.cos(car.yaw);u.w=-Math.sin(car.yaw);}
    }
  };
}
