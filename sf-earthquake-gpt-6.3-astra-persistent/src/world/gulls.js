import * as T from 'three';
import {Batch,merged,painted,rng} from './material.js';
import {air,output} from './air.js';

// The close pass has a 1.47m span. The hand-wing lags behind the arm-wing
// and the long primaries flex on the downstroke.
function westernGull(shared){
  const b=new Batch(),body=0xf6f4e9,slate=0x636d76,tip=0x17191c;
  const ball=new T.SphereGeometry(1,16,12);
  b.add(ball,0,0,0,.245,.098,.091,body);
  b.add(ball,-.029,.037,0,.219,.074,.096,slate);
  b.add(ball,.135,.04,0,.132,.089,.084,body);
  b.add(ball,.212,.087,0,.079,.075,.073,0xfaf8f0);
  b.add(ball,.305,.081,0,.073,.021,.022,0xffb331);
  b.add(ball,.36,.074,0,.018,.024,.019,0xf9aa29);
  b.add(ball,.354,.063,0,.014,.011,.021,0xb52b13);
  for(const s of [-1,1]){
    b.add(ball,.232,.097,s*.067,.012,.012,.008,0xbb722f);
    b.add(ball,.234,.098,s*.071,.0085,.0085,.007,tip);
    b.add(ball,.236,.101,s*.077,.002,.002,.002,0xf9f4e7);
    b.beam(-.103,-.048,.039*s,-.233,-.052,s*.051,.012,.012,0xd99d8a,6);
    b.add(ball,-.24,-.051,s*.051,.048,.006,.019,0xca9486);
  }
  for(let j=-4;j<=4;j++)b.add(ball,-.237,.019,j*.019,.133,.013,.025,0xe6e6df,
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),j*.063));

  // Use a shallow airfoil with rounded leading edge at the elbow. The
  // secondary and primary flight feathers form an overlapping trailing edge.
  const wingPoints=[],colors=[];
  function triangle(a,b,c,col){
    wingPoints.push(...a,...b,...c);
    const color=new T.Color(col);
    for(let j=0;j<3;j++)colors.push(color.r,color.g,color.b);
  }
  function strip(a,b,c,d,color){triangle(a,b,d,color);triangle(b,c,d,color);}
  const wing=[[.045,.125,-.138,.044],[.167,.101,-.176,.084],[.252,.082,-.186,.098],
      [.364,.137,-.111,.127],[.491,.092,-.127,.083],[.641,-.036,-.197,.009],[.736,-.171,-.203,-.026]];
  function plan(z,side){
    let i=0;while(i<wing.length-2&&wing[i+1][0]<z)i++;
    const a=wing[i],b=wing[i+1],t=(z-a[0])/(b[0]-a[0]);
    return a[side]+(b[side]-a[side])*t;
  }
  for(const s of [-1,1]){
    for(let k=0;k<26;k++){
      const z0=.047+k*.0264,z1=z0+.0264;
      const feather=Math.max(0,(z0-.43)*.316);
      const sample=(z,edge,h=0)=>[plan(z,edge),plan(z,3)+h,z*s];
      const roots=(z,h)=>[plan(z,1)*.43+plan(z,2)*.57,plan(z,3)+h*(1.-z*z*1.63),z*s];
      const A=sample(z0,1),B=sample(z1,1),C=roots(z1,.026),D=roots(z0,.026);
      const E=roots(z1,-.016),F=roots(z0,-.016);
      const G=sample(z1,2),H=sample(z0,2);
      H[0]-=feather*.98;G[0]-=feather*.88;
      H[2]+=feather*.27*s;G[2]+=feather*.39*s;
      const upper=k>=18?tip:slate,lower=k>=19?0x282a2b:0xe8e8dd;
      strip(A,B,C,D,upper);
      strip(D,C,G,H,upper);
      strip(B,A,F,E,lower);
      strip(E,F,H,G,lower);
      if(k<20||k>=23){
        const band=(v,u,h)=>v.map((c,i)=>c*.84+.16*u[i]+(i===1?h:0));
        const edge=k>=23?body:0xf8f6eb;
        strip(band(H,D,.001),band(G,C,.001),G,H,edge);
        if(k>=23)strip(band(G,E,-.001),band(H,F,-.001),H,G,edge);
      }
    }
  }
  const geom=b.geo();
  const plumage=new T.BufferGeometry();
  plumage.setAttribute('position',new T.Float32BufferAttribute(wingPoints,3));
  plumage.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  plumage.computeVertexNormals();
  const mat=painted(shared);
  const chord=plumage.attributes.position.array.slice();
  const normal=plumage.attributes.normal;
  const baseNormals=normal.array.slice();
  normal.setUsage(T.DynamicDrawUsage);
  plumage.attributes.position.setUsage(T.DynamicDrawUsage);
  const gull=new T.Group();
  const main=new T.Mesh(geom,mat),wings=new T.Mesh(plumage,mat);
  main.castShadow=true;wings.castShadow=true;
  gull.add(main,wings);
  gull.name='Western gull • close pass';
  const update=(t,camera)=>{
    const u=t-6.75;
    const bank=.12*Math.sin(.97*u)-.23*Math.cos(1.43*u)+.14;
    const flap=17.4*u+1.37;
    // The course threads the gaps between the paired hangers and the
    // lamp posts on both sides. Bank through the crossing then glide.
    gull.position.set(4.73+u*11.73,75.38+.052*Math.sin(flap-1.4)+.23*Math.sin(1.5*u)+Math.max(0,u-1)*.86,
      80.62-u*3.16);
    gull.rotation.set(bank,.2631,.025+.019*Math.cos(flap),'YXZ');
    gull.visible=!camera||camera.position.distanceToSquared(gull.position)<420*420;
    if(!gull.visible)return;
    const cadence=.192+.31*Math.max(0.,Math.cos(1.37*u));
    const extension=Math.sin(flap)*cadence;
    const tipFlex=Math.sin(flap-1.1)*cadence*.74;
    const dst=plumage.attributes.position;
    const ca=Math.cos(extension),sa=Math.sin(extension);
    const ch=Math.cos(extension*.6+tipFlex),sh=Math.sin(extension*.6+tipFlex);
    for(let k=0;k<chord.length;k+=3){
      const z=chord[k+2],arm=Math.min(.37,Math.abs(z)),hand=Math.max(0,Math.abs(z)-arm);
      dst.array[k+1]=chord[k+1]+sa*arm+sh*hand;
      dst.array[k+2]=Math.sign(z)*(ca*arm+ch*hand);
      const c=hand>0?ch:ca,s=Math.sign(z)*(hand>0?sh:sa);
      normal.array[k+1]=c*baseNormals[k+1]+s*baseNormals[k+2];
      normal.array[k+2]=c*baseNormals[k+2]-s*baseNormals[k+1];
    }
    normal.needsUpdate=true;
    dst.needsUpdate=true;
  };
  return {gull,update};
}

export function birds(scene,shared){
  const {gull,update}=westernGull(shared);
  scene.add(gull);
  const b=new Batch();
  b.add(new T.SphereGeometry(1,6,4),.06,.008,0,.347,.092,.088,0xebe6de);
  b.add(new T.SphereGeometry(1,5,3),.266,.073,0,.122,.095,.091,0xf0eee7);
  for(const s of [-1,1]){
    b.beam(0,.033,0,.04,.107,.37*s,.154,.067,0xbdbfbe,3);
    b.beam(.04,.108,.37*s,-.10,.052,.629*s,.112,.051,0x7d8691,3);
    b.beam(-.10,.056,.629*s,-.184,.022,.739*s,.082,.045,0x21242c,3);
  }
  const base=b.geo(),g=new T.InstancedBufferGeometry(),count=46;
  g.index=base.index;g.attributes=base.attributes;
  const stream=[],circles=[],rand=rng(679599);
  for(let j=0;j<count;j++){
    const [x,y,z]=[[-114,32,-1635],[111,65,-86],[87,34,-691],[-91,105,-1201],[230,91,-1151],[-390,26,-477]][j%6];
    stream.push(x+rand()*23,y+rand()*24,z+rand()*69,rand()*6.28);
    circles.push(16+rand()*42,.147+rand()*.126,rand(),.88+rand()*.26);
  }
  g.setAttribute('aerial',new T.InstancedBufferAttribute(new Float32Array(stream),4));
  g.setAttribute('track',new T.InstancedBufferAttribute(new Float32Array(circles),4));
  g.instanceCount=count;
  const mat=new T.ShaderMaterial({uniforms:shared,vertexColors:true,side:T.DoubleSide,
    vertexShader:`
      uniform float hour;
      attribute vec4 aerial;
      attribute vec4 track;
      varying vec3 tint;
      varying vec3 world;
      void main(){
        float a=hour*track.y+aerial.w;
        vec2 dir=vec2(cos(a),sin(a));
        float flutter=sin(15.9*hour+track.z*7.);
        float fright=smoothstep(18.4,23.,hour);
        vec3 pos=position*track.w;
        pos.y+=abs(pos.z)*(.265+.194*fright)*flutter;
        vec2 planar=mat2(-dir.y,dir.x,-dir.x,-dir.y)*pos.xz+dir*track.x;
        world=aerial.xyz+vec3(planar.x,pos.y+5.5*sin(a*1.31)+fright*(16.+28.*track.z),planar.y);
        tint=color*(.72+.24*flutter);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:air+`
      varying vec3 tint;
      varying vec3 world;
      void main(){gl_FragColor=vec4(haze(tint,world),1.); ${output} }`
  });
  const flock=new T.Mesh(g,mat);
  flock.name='Gulls above the shipping lanes';
  flock.frustumCulled=false;
  scene.add(flock);
  return state=>update(state.time,state.camera);
}
