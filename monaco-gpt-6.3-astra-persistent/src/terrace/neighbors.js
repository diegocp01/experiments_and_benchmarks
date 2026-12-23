import * as T from 'three';
import {batch,V,clamp,smooth,seeded} from './kit.js';
import {footprints} from './ambient.js';
import {duplicate,axis,trunk,legs,restArm,reach,hand,handBasis,fingerAim} from './people.js';
import {cap,shades} from './details.js';
import {serveGlass} from './guests.js';

const {sin,cos}=Math;
const outfits=[
  ['marc',0x17446f,.55],
  ['sara',0xe56c3b,.54],
  ['luc',0xd9bb83,.41],
  ['ana',0xfae9c7,.97],
  ['leon',0x367295,.52],
  ['ava',0x297477,.81]
];

function spectator(source,mats,style,index) {
  const [,col,weight]=outfits[style],g=duplicate(source,col,weight);
  const phase=index*1.39+style*.397;
  if(style===0)cap(g,mats);
  if([2,3,4].includes(style))shades(g,mats);
  const raiseGlass=style===1?serveGlass(g,mats):null;
  let model;
  if(style===2){
    const b=batch('Photography',mats);
    b.round('metal',0x645c56,0,0,0,.074,.158,.011,.004);
    b.round('lens',0x181920,0,0,-.0052,.071,.154,.0016,.00071);
    b.round('paint',0x221f24,.018,.057,.006,.029,.037,.006,.0029);
    for(const [x,y] of [[.012,.066],[.024,.058],[.012,.049]])
      b.cyl('mirror',0x1d1c29,x,y,.009,.0058,.002,.0058,[Math.PI/2,0,0],8);
    model=b.finish(g.root);
  }
  function pose(t,x,finish) {
    const u=t+phase,breath=sin(u*1.65);
    const follow=1-smooth(16,78,Math.abs(x+phase));
    const turn=(1-follow)*.19*sin(.82*u)-follow*clamp(Math.atan((x+phase)/17),-.83,.89);
    trunk(g,{yaw:turn*.32,turn:turn*.68,tilt:.24+.16*follow+.046*breath,lean:.093+.052*follow,
      sway:.015*sin(u),roll:.04*cos(u*.61),breath:.005*breath,gaze:.067*turn,look:.12,lift:-.0005});
    legs(g,.037);
    if(style===2){
      model.position.set(-.072+.14*turn,1.502+.039*follow+.013*breath,.403);
      const q=model.quaternion.copy(axis(.394,turn*.67-.084,.014*breath));
      const at=(x,y,z)=>V(x,y,z).applyQuaternion(q).add(model.position);
      const basis=handBasis(g,'Right',V(.29,.77,.92).applyQuaternion(q),V(0,1,-.1).applyQuaternion(q));
      const wrist=at(-.063,-.017,.014).sub(g.rest.RightHandMiddle1.clone().sub(g.rest.RightHand).applyQuaternion(basis));
      reach(g,'Right',wrist,V(-.54,-1,-.42));
      g.setQ('RightHand',basis,true);
      for(const [f,y,x] of [['Index',.012,-.011],['Middle',-.005,-.001],['Ring',-.024,-.009],['Pinky',-.041,-.024]]){
        fingerAim(g,'Right',f,[at(-.048,y,.027),at(x-.009,y,.019),at(x+.017,y+.001,.017)]);
      }
      fingerAim(g,'Right','Thumb',[at(-.038,-.006,-.048),at(-.017,-.009,-.032),at(-.003,-.004,-.0188)]);
    }else if(style===1){
      raiseGlass(-.114,1.147+.056*sin(u*.92),.305,.1*turn);
    }else if(style===0||style===5||finish){
      const raise=finish?1:.34+.65*smooth(-.36,.4,sin(.93*u)+.74*follow);
      reach(g,'Right',V(-.315-.154*sin(5.98*u)*raise,1.15+.666*raise,.35-.17*raise),V(-.86,-.44,.05));
      hand(g,'Right',V(.31*sin(5.98*u),1,.34),V(1,.04,.15),.124);
    }else if(style===4){
      reach(g,'Right',V(-.215+.22*turn,1.31+.08*breath,.514),V(-.64,-1,-.41));
      hand(g,'Right',V(.51*turn,-.35,1),V(0,1,0),.82);
      for(let n=1;n<=3;n++)g.setQ('RightHandIndex'+n,axis());
    }else restArm(g,'Right',.1,.72);
    if(style===3||style===5||style===0){
      reach(g,'Left',V(.238,1.113+.013*breath,.335),V(.54,-1,-.41));
      hand(g,'Left',V(-.18,-.24,1),V(-1,.06,0),.25);
    }else restArm(g,'Left',.131*sin(u),.54);
    const blink=Math.max(0,Math.cos(1.89*u))**156;
    g.expressions(t,blink,.037+.09*Math.max(0,sin(u*16.15)),.42+.11*breath);
  }
  g.level(1);pose(0,81,false);
  return {g,pose};
}

export function neighbors(mats,cast){
  const actors=[];
  function neighbor(x,y,z,yaw=0,style=0){
    const k=((style|0)%outfits.length+outfits.length)%outfits.length;
    const source=cast.find(g=>g.key===outfits[k][0]);
    const entry=spectator(source,mats,k,actors.length);
    const {root}=entry.g;
    root.name='Guest on adjoining balcony · '+k;
    root.position.set(x,y+.0025,z);root.rotation.y=yaw+Math.PI;
    actors.push(entry);
    return root;
  }
  const proj=new T.Matrix4(),frustum=new T.Frustum(),bounds=new T.Sphere(V(),1.31);
  function update(camera,t,x,win){
    if(!actors.length)return;
    if(camera){
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    for(const {g,pose} of actors){
      bounds.center.copy(g.root.position);bounds.center.y+=.96;
      const range=camera?camera.position.distanceTo(bounds.center):0;
      g.root.visible=range<121&&(!camera||frustum.intersectsSphere(bounds));
      if(!g.root.visible)continue;
      const lod=range*(camera?Math.tan(camera.fov*Math.PI/360)/.602:1);
      g.level(lod<4.8?0:lod<22?1:2);
      pose(t,x,win);
    }
  }
  return {neighbor,update};
}

// Adjacent tables on the same floor get independent skeletons. The other
// apartments share posed meshes with separate transforms, colours and sway.
export function wings(mats,cast,root) {
  const positions=[[-8.14,.53,.33,3],[-6.79,.441,-.27,0],[5.368,.457,-.44,1],[6.56,.574,.39,5],[8.76,.391,-.29,3]];
  const guests=positions.map(([x,z,turn,style],i)=>{
    const e=spectator(cast.find(g=>g.key===outfits[style][0]),mats,style,7+i);
    e.g.root.position.set(x,.0036,z);e.g.root.rotation.y=Math.PI+turn;
    e.g.root.name='Side lounge · '+i;root.add(e.g.root);
    return e;
  });
  const shadow=footprints(root,guests.map(e=>e.g));
  return (t,x,win,distance,view)=>{
    for(const [i,{g,pose}] of guests.entries()){
      g.root.visible=distance<43&&(!view||view.sees(g,i+cast.length));
      if(!g.root.visible)continue;
      const d=view?view.eye.distanceTo(g.root.position)*view.factor:distance;
      g.level(d<4.1?0:d<10?1:2);
      pose(t,x,win);
    }
    shadow();
  };
}

function frozen(g) {
  const {mesh}=g,src=mesh.geometry.attributes;
  mesh.updateMatrixWorld(true);mesh.skeleton.update();
  const bone=mesh.skeleton.boneMatrices,normal=new T.Matrix3(),blend=new T.Matrix4();
  const pos=[],norm=[],color=[],types=[],uv=[],ix=[],remap=new Map(),p=V();
  for(const i of g.data.levels[2].array){
    if(!remap.has(i)){
      remap.set(i,remap.size);
      blend.elements.fill(0);
      for(let j=0;j<4;j++){
        const k=src.skinIndex.getComponent(i,j),w=src.skinWeight.getComponent(i,j);
        if(!w)continue;
        for(let a=0;a<16;a++)blend.elements[a]+=bone[16*k+a]*w;
      }
      p.fromBufferAttribute(src.position,i).applyMatrix4(blend);
      pos.push(p.x,p.y,p.z);
      p.fromBufferAttribute(src.normal,i).applyMatrix3(normal.setFromMatrix4(blend)).normalize();
      norm.push(p.x,p.y,p.z);
      const f=.34+.71*src.cavity.getX(i);
      color.push(f,f,f);types.push(src.fabricID.getX(i));
      uv.push(src.uv.getX(i),src.uv.getY(i));
    }
    ix.push(remap.get(i));
  }
  const geo=new T.BufferGeometry();
  for(const [k,v,n] of [['position',pos,3],['normal',norm,3],['color',color,3],['uv',uv,2],['fabricID',types,1]])
    geo.setAttribute(k,new T.Float32BufferAttribute(v,n));
  geo.setIndex(ix);
  return geo;
}

function upstairsFabric(g,breeze) {
  const m=new T.MeshLambertMaterial({map:g.data.map,vertexColors:true,alphaTest:.33,side:T.DoubleSide});
  m.customProgramCacheKey=()=>'upstairs-clothes-1';
  m.onBeforeCompile=shader=>{
    shader.uniforms.guestTime=breeze;
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`
       #include <common>
       attribute float fabricID;
       uniform float guestTime;
    `).replace('#include <color_vertex>',`
       vColor=color;
       if(fabricID==1.)vColor*=instanceColor;
    `).replace('#include <begin_vertex>',`
       #include <begin_vertex>
       vec2 phase=instanceMatrix[3].xy;
       float t=guestTime*(1.28+.42*sin(phase.x))+phase.y+phase.x;
       float upper=smoothstep(.73,1.78,position.y);
       transformed+=upper*vec3(.047*sin(t),.019*sin(1.56*t),.021*cos(t));
       if(position.y>1.6)transformed.x+=.081*sin(t*4.77+phase.y)*(position.y-1.6);
    `);
  };
  return m;
}

export function audience(mats,cast,root,{planters,pitch}) {
  const rand=seeded(58216);
  const levels=new T.Group();levels.name='Other hospitality floors';root.add(levels);
  const pool=[0,3,4,5].map((style,i)=>{
    const {g,pose}=spectator(cast.find(a=>a.key===outfits[style][0]),mats,style,11+i);
    pose(1.53+i,15,style===0);
    return {g,places:[]};
  });
  const palette=[0xfffcee,0xd59573,0x7695c4,0xe5645c,0xe9b675,0xd1edda,0x80959f];
  for(let floor=-2;floor<=6;floor++)if(floor){
    const y=floor*pitch;
    for(let x=-10.26;x<10.44;x+=.723+.468*rand()){
      if(rand()<.41||planters.some(p=>p.y===y&&Math.abs(p.x-x)<.856))continue;
      const q=Math.floor(rand()*pool.length);
      pool[q].places.push({x,y,z:.424+.29*rand(),yaw:Math.PI-.61+rand()*.99,s:.948+.109*rand(),c:palette[Math.floor(rand()*palette.length)]});
    }
  }
  const dummy=new T.Object3D(),c=new T.Color();
  for(const {g,places} of pool){
    const mesh=new T.InstancedMesh(frozen(g),upstairsFabric(g,mats.breeze),places.length);
    for(const [i,{x,y,z,yaw,s,c:tint}] of places.entries()){
      dummy.position.set(x,y+.002,z);dummy.rotation.y=yaw;dummy.scale.setScalar(s);dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,c.set(tint));
    }
    mesh.name='Balcony audience · '+g.key;mesh.receiveShadow=true;levels.add(mesh);
  }
  return (distance,view)=>{
    levels.visible=distance<171&&(!view||view.eye.z<-.075||Math.abs(view.eye.x)>11.18||view.eye.y<0||view.eye.y>3.08);
  };
}
