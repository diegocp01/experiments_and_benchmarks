import * as THREE from 'three';

const deckY = 10.2;
const bend = x => -.0028 * x * x;
const tau = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// A tapered oval cross section. The front and back of each ring can have
// different depths, useful for sculpting a jaw, a brow or the nape of a neck.
function loft(rings, columns = 14) {
  const vertices = [], indices = [];
  for (const [y, w, front, back = front, offset = 0] of rings) {
    for (let i = 0; i < columns; i++) {
      const a = tau * i / columns, z = Math.cos(a);
      vertices.push(w * Math.sin(a), y, offset + z * (z > 0 ? front : back));
    }
  }
  for (let j = 1; j < rings.length; j++) for (let i = 0; i < columns; i++) {
    const a = (j - 1) * columns + i, b = (j - 1) * columns + (i + 1) % columns;
    indices.push(a, b, a + columns, b, b + columns, a + columns);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices); geo.computeVertexNormals();
  return geo;
}

export function buildRooftop(scene) {
  const group = new THREE.Group();
  group.name = 'SkyPark terrace and guests';
  scene.add(group);
  let seed = 54823;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const between = (a, b) => a + (b - a) * random();
  const pick = values => values[Math.floor(random() * values.length)];
  const sphere = new THREE.SphereGeometry(1, 10, 7);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 14);
  const limb = loft([[-.5,.84,.84],[-.36,1,1],[.04,.94,.94],[.4,.72,.72],[.5,.6,.6]], 10);
  const cone = new THREE.ConeGeometry(1,1,14);
  const materials = {
    matte: new THREE.MeshStandardMaterial({color:0xffffff,roughness:.79}),
    wood: new THREE.MeshStandardMaterial({color:0xffffff,roughness:.58}),
    metal: new THREE.MeshStandardMaterial({color:0xffffff,roughness:.31,metalness:.62}),
    skin: new THREE.MeshStandardMaterial({color:0xffffff,roughness:.62}),
    satin: new THREE.MeshStandardMaterial({color:0xffffff,roughness:.46}),
    warm: new THREE.MeshBasicMaterial({color:0xffffff}),
    glow: new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,1.8,1.3)}),
  };
  const wetClock={value:0};
  for(const key of ['matte','skin','satin']) {
    materials[key].onBeforeCompile=shader=>{
      shader.uniforms.wetClock=wetClock;
      shader.vertexShader='varying vec3 vWetWorld;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        #ifdef USE_INSTANCING
          vWetWorld=(modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;
        #else
          vWetWorld=(modelMatrix * vec4(transformed,1.)).xyz;
        #endif
      `);
      shader.fragmentShader='varying vec3 vWetWorld; uniform float wetClock;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float submergence=clamp(10.124-vWetWorld.y,0.,1.5);
        float wet=1.-exp(-submergence*7.5);
        vec2 uvWet=vWetWorld.xz*18.+vec2(vWetWorld.y*7.,vWetWorld.y*3.);
        float lightWeb=pow(max(0.,1.-abs(sin(uvWet.x + .7*cos(uvWet.y*1.1 + wetClock))+
          .86*sin(uvWet.y-.62*cos(uvWet.x + wetClock)))),9.);
        outgoingLight*=mix(vec3(1.),vec3(.20,.58,.69),wet);
        outgoingLight=mix(outgoingLight,vec3(.035,.205,.230),wet*.30);
        outgoingLight+=wet*vec3(.018,.058,.062)*lightWeb;
        float waterline=10.124 + .012*sin(vWetWorld.x*17.+wetClock+vWetWorld.z*3.);
        outgoingLight+=vec3(.015,.085,.078)*exp(-abs(vWetWorld.y-waterline)*122.);
        #include <opaque_fragment>
      `);
    };
  }
  materials.wood.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 woodLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      woodLocal=position;
    `);
    shader.fragmentShader='varying vec3 woodLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float fibre=.53+.25*sin(woodLocal.x*151.+2.7*sin(woodLocal.z*7.0)+4.*woodLocal.y)
                       +.17*sin(woodLocal.x*296.+6.*sin(woodLocal.z*3.0)+8.*woodLocal.y);
      diffuseColor.rgb*=.83+.23*fibre;
    `);
  };
  const batches = new Map(), animated = [], updates = [], swimmerPositions = [];
  const scratch = new THREE.Object3D(), mtx = new THREE.Matrix4();
  const noRotation = new THREE.Quaternion();
  const root = (x,y,z, angle=0, parent=group, moving=false) => {
    const node = new THREE.Object3D();
    node.position.set(x,y,z); node.rotation.y=angle;
    node.userData.moving = moving || parent.userData.moving;
    parent.add(node);
    return node;
  };
  function stamp(geometry, mat, color, parent, x,y,z,sx,sy,sz,rotation) {
    const key = geometry.uuid + mat;
    let batch = batches.get(key);
    if (!batch) batches.set(key, batch = {geometry, mat, items:[]});
    scratch.position.set(x,y,z); scratch.scale.set(sx,sy,sz);
    scratch.quaternion.copy(noRotation);
    if (rotation?.isQuaternion) scratch.quaternion.copy(rotation);
    else if (rotation) scratch.rotation.set(...rotation);
    scratch.updateMatrix();
    batch.items.push({color, parent, local:scratch.matrix.clone()});
  }
  const cub = (p,c,x,y,z,w,h,d,rot,mat='matte') => stamp(box,mat,c,p,x,y,z,w,h,d,rot);
  const orb = (p,c,x,y,z,w,h,d,rot,mat='matte') => stamp(sphere,mat,c,p,x,y,z,w,h,d,rot);
  const disk = (p,c,x,y,z,r,h,rot,mat='matte') => stamp(cylinder,mat,c,p,x,y,z,r,h,r,rot);
  function link(p,c,a,b,r,mat='matte',shape=cylinder,depth=1) {
    const v=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]), len=v.length();
    const q=new THREE.Quaternion().setFromUnitVectors(UP,v.normalize());
    stamp(shape,mat,c,p,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,len,r*depth,q);
  }
  const standing = (x,z,angle=0,moving=false) => root(x,deckY,z+bend(x),angle,group,moving);
  const wood='#a4663e', metal='#9b7952', charcoal='#3e4442', linen='#eadbc0', ivory='#f3e8cd';
  const underSun='#d5ac73', edge='#cab691', green='#174a35';

  // A two-lobed falloff avoids the flat white dot that a circular sprite gives.
  const haloCanvas=document.createElement('canvas');
  haloCanvas.width=haloCanvas.height=64;
  const ctx=haloCanvas.getContext('2d'), gradient=ctx.createRadialGradient(32,32,0,32,32,32);
  for(const [at,alpha] of [[0,1],[.08,.78],[.23,.28],[.52,.075],[1,0]])
    gradient.addColorStop(at,`rgba(255,255,255,${alpha})`);
  ctx.fillStyle=gradient; ctx.fillRect(0,0,64,64);
  const haloTex=new THREE.CanvasTexture(haloCanvas);
  const lampPositions = [];
  function lantern(p,x,y,z,scale=1) {
    disk(p,metal,x,y+.012*scale,z,.073*scale,.024*scale,null,'metal');
    disk(p,metal,x,y+.085*scale,z,.013*scale,.15*scale,null,'metal');
    stamp(cone,'glow','#ffcb82',p,x,y+.205*scale,z,.095*scale,.13*scale,.095*scale);
    disk(p,'#ffe4b6',x,y+.146*scale,z,.092*scale,.012*scale,null,'glow');
    lampPositions.push([p,x,y+.17*scale,z,scale*.62]);
  }

  // Splayed teak frames, separate head/foot cushions and rolled cotton towels.
  function chaise(x,z,angle,variant) {
    const p=standing(x,z,angle);
    for (const side of [-1,1]) {
      const a=side*.21;
      link(p,wood,[a,.20,-.52],[a,.20,.61],.027,'wood');
      link(p,wood,[a,.22,-.35],[a,.035,-.53],.026,'wood');
      link(p,wood,[a,.22,.39],[a,.035,.55],.026,'wood');
      link(p,wood,[a,.19,-.08],[a,.51,-.56],.024,'wood');
      link(p,metal,[a,.23,-.38],[a,.44,-.46],.012,'metal');
    }
    cub(p,ivory,0,.235,.236,.465,.085,.70);
    cub(p,linen,0,.385,-.303,.465,.085,.59,[.55,0,0]);
    if(variant%3!==1) {
      cub(p,pick(['#af8871','#618c87','#b59b7b']),0,.282,.40,.435,.012,.17);
      for (const side of [-1,1]) cub(p,ivory,0,.291,.40+side*.055,.434,.006,.012);
    }
    if(variant%2===0) disk(p,'#e6d9ba',0,.53,-.48,.056,.33,[0,0,Math.PI/2]);
    return p;
  }

  // Tensioned umbrella gores have dipped hems, ridge seams and a vented cap.
  const canopyGeometry=[];
  const panels=10, rings=6, subdivisions=5;
  for(let alternate=0;alternate<2;alternate++){
    const verts=[], ids=[];
    for(let panel=alternate;panel<panels;panel+=2){
      const start=verts.length/3;
      for(let r=0;r<=rings;r++) for(let j=0;j<=subdivisions;j++) {
        const u=j/subdivisions, t=r/rings, a=(panel+u)*tau/panels;
        const sag=Math.sin(Math.PI*u);
        const rad=t*(1-.04*sag);
        verts.push(rad*Math.sin(a),.37*(1-Math.pow(t,1.24))-.065*sag*t*t,rad*Math.cos(a));
      }
      for(let r=0;r<rings;r++)for(let j=0;j<subdivisions;j++){
        const a=start+r*(subdivisions+1)+j,b=a+subdivisions+1;
        ids.push(a,b,a+1,b,b+1,a+1);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setIndex(ids);geo.computeVertexNormals();
    canopyGeometry.push(geo);
  }
  materials.canvas=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.92,side:THREE.DoubleSide});
  function umbrella(x,z,size,scheme){
    const p=standing(x,z,between(-.4,.4)), h=1.47+size*.08;
    disk(p,'#897c66',0,.042,0,.145,.08);
    disk(p,'#a5693b',0,h*.5,0,.027,h,null,'wood');
    const cheeks=scheme?['#d2a77b','#f1d4a7']:['#dfd2b7','#f1e5cf'];
    canopyGeometry.forEach((g,i)=>stamp(g,'canvas',cheeks[i],p,0,h,0,size,size,size));
    for(let j=0;j<panels;j++){
      const a=j*tau/panels,s=Math.sin(a)*size,c=Math.cos(a)*size;
      link(p,underSun,[0,h+.35*size,0],[s,h,c],.009);
      link(p,'#bc9766',[0,h-.21,0],[s*.52,h+.20*size,c*.52],.009,'wood');
    }
    stamp(cone,'matte',cheeks[1],p,0,h+.339*size,0,.22*size,.135*size,.22*size);
    orb(p,metal,0,h+.42*size,0,.033,.038,.033);
  }

  const deckChairs=[];
  let chaiseIndex=0;
  for(const [center,z,angle] of [[-14.55,-2.15,-.12],[-10.65,-2.08,.04],[-6.75,-2.02,-.06],[-2.73,-2.22,.12],[.96,-2.13,-.08]]){
    for(const side of [-1,1]) deckChairs.push(chaise(center+side*.53,z,angle+side*.045,chaiseIndex++));
    umbrella(center+.05,z-.98,between(.90,1.12),center>0||center===-10.65);
    const p=standing(center,z+.15);
    disk(p,wood,0,.19,0,.145,.033,null,'wood');disk(p,charcoal,0,.10,0,.031,.19,null,'metal');
    disk(p,'#cf8750',.04,.235,0,.023,.066,null,'satin');
    link(p,ivory,[.04,.26,0],[.067,.31,0],.004);
  }

  // Each palm blade folds around its midrib. Paired leaflets are grown along a
  // curved rachis with their tips swept forwards and down by gravity.
  const leafPositions=[],leafColors=[],leafWeights=[],leafIndices=[];
  function leafVertex(pos,color,weight) {
    leafPositions.push(pos.x,pos.y,pos.z); leafColors.push(color.r,color.g,color.b);leafWeights.push(weight);
    return leafPositions.length/3-1;
  }
  function plantBlade(a,b,c,width,color,weight=1,lateral) {
    const n=lateral || V(c.z-a.z,0,a.x-c.x).normalize();
    const lift=V(0,width*.24,0);
    const col=new THREE.Color(color), light=col.clone().multiplyScalar(1.2), dark=col.clone().multiplyScalar(.76);
    const i=leafVertex(a,col,weight*.55);
    leafVertex(b.clone().addScaledVector(n,width),col,weight*.8);
    leafVertex(b.clone().add(lift),light,weight*.8);
    leafVertex(b.clone().addScaledVector(n,-width),dark,weight*.8);
    leafVertex(c,col,weight);
    leafIndices.push(i,i+2,i+1,i,i+3,i+2,i+1,i+2,i+4,i+2,i+3,i+4);
  }
  function palm(x,z,height,length,phase) {
    const y=deckY+.29;
    const lean=V(between(-.43,.43),0,between(-.32,.32));
    const base=V(x,y,z+bend(x));
    const trunkPoint = t=>base.clone().add(V(lean.x*t*t,height*t,lean.z*t*t));
    const bark=['#93816b','#93816b','#a08c70','#a29078','#91816a'];
    let previous=trunkPoint(0);
    const pieces=Math.round(height*5.5);
    for(let i=1;i<=pieces;i++){
      const a=(i-1)/pieces, b=i/pieces, point=trunkPoint(b);
      const r=(.103+.042*(1-a)**3)*(.95+.05*Math.sin(i*.5));
      link(group,pick(bark),previous.toArray(),point.toArray(),r,'matte',cylinder);
      const rim=point.clone();rim.y-=.018;
      link(group,'#867660',rim.toArray(),point.toArray(),r+.0025,'matte');
      previous=point;
    }
    const crown=trunkPoint(1);
    orb(group,'#727b4d',crown.x,crown.y-.09,crown.z,.136,.27,.136);
    for(let j=0;j<8;j++){
      const a=phase+j*2.39996;
      const bottom=crown.clone().add(V(Math.sin(a)*.065,-.26,Math.cos(a)*.065));
      const top=crown.clone().add(V(Math.sin(a)*.172,.085,Math.cos(a)*.172));
      link(group,j%2?'#85885c':'#6c7951',bottom.toArray(),top.toArray(),.044,'matte',limb);
    }
    const greens=['#557a43','#466f40','#648451','#3f6943','#719150','#366646','#66864b'];
    for(let fr=0;fr<16;fr++){
      const a=phase+fr*2.39996+between(-.15,.15), young=fr>11;
      const s=Math.sin(a),c=Math.cos(a),side=V(c,0,-s);
      const lengthF=length*between(.82,1.12)*(young?.72:1), bendY=young?between(.9,1.24):between(.07,.59);
      const color=pick(greens);
      const route=t=>crown.clone().add(V(s*lengthF*t,1.30*Math.sin(Math.PI*t*.86)*(young?.82:.64)+bendY*t-.66*t*t,c*lengthF*t));
      const steps=21;
      let last=route(0);
      for(let j=1;j<=steps;j++){
        const t=j/steps,mid=route(t),width=(.016*(1-t)+.004);
        plantBlade(last,route((j-.5)/steps),mid,width,'#8a9859',t*.6,side);
        last=mid;
        if(j===steps)continue;
        const ext=(.13+.207*Math.sin(Math.PI*t))*(1-t*.55)*lengthF*between(.92,1.045);
        for (const dir of [-1,1]){
          const tip=mid.clone().addScaledVector(side,ext*dir).add(V(s*ext*.55,-ext*(.54+t*.69+random()*.21),c*ext*.55));
          const ctr=mid.clone().lerp(tip,.55);ctr.y+=ext*.09;
          plantBlade(mid,ctr,tip,.047*(1-.53*t),color,t*.85+.15);
        }
      }
    }
    for (let i=0;i<5;i++){
      const a=tau*i/5+phase;
      orb(group,'#706541',crown.x+.119*Math.sin(a),crown.y-.12+random()*.1,crown.z+.119*Math.cos(a),.065,.092,.065);
    }
  }
  function planter(x,z,w,d,palmHeight=0,frond=1.56) {
    const p=standing(x,z);
    cub(p,'#9f947e',0,.15,0,w,.30,d);
    cub(p,'#e1d0ab',0,.30,0,w+.045,.045,d+.045);
    cub(p,'#493f32',0,.326,0,w-.08,.018,d-.085);
    const count=Math.round(w*d*10);
    for (let i=0;i<count;i++){
      const px=between(-w*.45,w*.45)+x,pz=between(-d*.40,d*.40)+z+bend(x);
      const base=V(px,deckY+.327,pz),span=between(.14,.32);
      const leafColor=pick(['#779451','#59733c','#486745','#53794a','#819053']);
      for(let k=0;k<7;k++){
        const a=tau*k/7+random()*.52;
        const tip=base.clone().add(V(Math.sin(a)*span,between(.10,.26),Math.cos(a)*span));
        const ctr=base.clone().lerp(tip,.54);ctr.y+=.09;
        plantBlade(base,ctr,tip,between(.032,.069),leafColor,.09);
      }
    }
    if(palmHeight)palm(x,z,palmHeight,frond,random()*tau);
  }
  for(const [x,z,w,h,span] of [[-16,-4.12,1.75,2.42,1.33],[-12.0,-4.42,2.2,3.15,1.60],[-8.2,-4.40,1.65,2.60,1.42],[-4.38,-4.56,2.4,2.92,1.62],[-.31,-4.43,2.0,3.03,1.54],[4.1,-4.57,1.62,2.55,1.47],[16.03,-3.75,1.28,2.94,1.56]]) {
    planter(x,z,w,.75,h,span);
  }

  const bar=standing(11.78,-3.45);
  const bronze='#79624b', forest='#25433b';
  // An open-sided timber pavilion: the fine louvres leave a view down onto
  // both the bartender and the backlit wall of bottles from the overhead view.
  for(const side of [-1,1]) for(const rear of [-1,1]) {
    cub(bar,bronze,side*3.12,.91,rear*.9,.075,1.82,.075,null,'metal');
    cub(bar,'#c29356',side*3.12,.09,rear*.9,.104,.18,.104,null,'metal');
  }
  for(const z of [-.97,.97]) {
    cub(bar,'#3e423b',0,1.85,z,6.55,.125,.082,null,'metal');
    cub(bar,'#ffd597',0,1.784,z,6.35,.017,.034,null,'glow');
  }
  for(let i=0;i<37;i++){
    const x=-3.19+i*6.38/36;
    cub(bar,i%3===0?'#ad7953':'#956643',x,1.90,0,.089,.105,2.05,[0,0,-.16],'wood');
  }
  cub(bar,forest,0,.755,-.90,5.99,1.46,.11);
  for(let k=0;k<6;k++){
    const x=-2.375+k*.95;
    cub(bar,k%2?'#7e6c46':'#756742',x,.879,-.838,.91,.814,.028,null,'metal');
    for(let j=0;j<11;j++)cub(bar,'#9e8959',x-.417+j*.083,.882,-.820,.012,.813,.019,null,'metal');
  }
  for(let k=0;k<7;k++) cub(bar,'#b1986b',-2.85+k*.95,.83,-.835,.019,1.16,.032,null,'metal');
  for(const y of [.49,.87,1.25]){
    cub(bar,wood,0,y,-.745,5.82,.047,.27,null,'wood');
    cub(bar,'#ffbd6d',0,y-.029,-.622,5.72,.019,.018,null,'glow');
    for(let i=0;i<30;i++){
      if(random()<.24)continue;
      const x=-2.74+i*.19+between(-.027,.027), h=between(.083,.18), r=between(.018,.039);
      const c=pick(['#8a5632','#cbaa64','#82968b','#b96e33','#aab49c','#596d47','#7e927d']);
      disk(bar,c,x,y+h*.5+.025,-.72,r,h,null,'satin');
      orb(bar,c,x,y+h+.02,-.72,r,.028,r,null,'satin');
      disk(bar,c,x,y+h+.05,-.72,r*.45,.049,null,'satin');
      disk(bar,'#bfa67d',x,y+h+.074,-.72,r*.5,.014,null,'metal');
      if(i%3)disk(bar,'#d8cbb1',x,y+h*.53+.025,-.72,r+.0009,h*.28);
    }
  }
  cub(bar,forest,0,.26,.5,5.96,.48,.64);
  for(let i=0;i<78;i++) cub(bar,i%4?'#996634':'#b48851',-2.91+i*.0756,.28,.839,.034,.43,.024,null,'wood');
  cub(bar,'#bab7a3',0,.52,.53,6.08,.07,.75,null,'satin');
  cub(bar,'#ffc47b',0,.47,.852,5.99,.022,.018,null,'glow');
  cub(bar,'#775432',0,.037,.84,6,.065,.055,null,'metal');
  link(bar,metal,[-2.9,.142,1.031],[2.9,.142,1.031],.021,'metal');
  for(let i=0;i<7;i++){
    const x=-2.62+.87*i;
    link(bar,bronze,[x,1.82,.08],[x,1.47,.08],.008,'metal');
    stamp(cone,'metal',bronze,bar,x,1.42,.08,.125,.123,.125);
    disk(bar,'#ffdc9a',x,1.362,.08,.115,.013,null,'glow');
    lampPositions.push([bar,x,1.36,.085,.7]);
    disk(bar,bronze,x,.04,1.17,.116,.045,null,'metal');
    disk(bar,metal,x,.18,1.17,.024,.30,null,'metal');
    disk(bar,'#a46d49',x,.31,1.17,.125,.065,null,'wood');
    disk(bar,'#f4e0b7',x+.12,.565,.69,.036,.022,null,'satin');
  }
  function glass(p,x,y,z,tall=false) {
    disk(p,'#d1c9b4',x,y+.005,z,.030,.009,null,'satin');
    if(tall) {
      disk(p,'#c2b99a',x,y+.030,z,.006,.048,null,'satin');
      orb(p,'#d99c67',x,y+.082,z,.026,.037,.026,null,'satin');
    } else disk(p,'#bb9062',x,y+.040,z,.024,.071,null,'satin');
  }
  for(let i=0;i<15;i++)glass(bar,between(-2.83,2.83),.556,between(.45,.78),i%2);
  // Citrus bowls, mixing tins, a chilling well and a brass tap interrupt the
  // countertop with small highlights at the scale of a real working bar.
  for(const x of [-1.94,1.16]){
    disk(bar,'#928d72',x,.570,.39,.107,.027,null,'metal');
    for(let j=0;j<8;j++){
      const a=j*2.4,r=.06*Math.sqrt(j/8);
      orb(bar,j%3?'#c3883d':'#77964f',x+r*Math.cos(a),.592+.014*(j%2),.39+r*Math.sin(a),.030,.029,.030,null,'satin');
    }
    for(let j=0;j<2;j++){
      const k=x+.25+j*.075;
      disk(bar,'#aaa69a',k,.613,.40,.03,.11,null,'metal');
      orb(bar,'#aca799',k,.672,.40,.031,.024,.03,null,'metal');
      disk(bar,bronze,k,.695,.40,.014,.018,null,'metal');
    }
  }
  cub(bar,bronze,.0,.563,.42,.41,.017,.24,null,'metal');
  cub(bar,'#596661',.0,.574,.42,.367,.012,.204,null,'metal');
  for(let i=0;i<6;i++)cub(bar,'#d7ddcc',between(-.14,.14),.584,between(.35,.49),.032,.024,.036,[random(),random(),random()],'satin');
  link(bar,metal,[.27,.56,.39],[.27,.80,.39],.018,'metal');
  link(bar,metal,[.27,.80,.39],[.15,.80,.39],.018,'metal');
  link(bar,metal,[.15,.80,.39],[.15,.756,.39],.018,'metal');

  function cafeTable(x,z,seats) {
    const p=standing(x,z,between(-.12,.12));
    disk(p,'#755f45',0,.025,0,.20,.03,null,'metal');
    disk(p,metal,0,.243,0,.039,.42,null,'metal');
    disk(p,bronze,0,.448,0,.365,.044,null,'metal');
    disk(p,ivory,0,.477,0,.359,.022,null,'satin');
    lantern(p,0,.490,0,.77);
    const chairs=[];
    for(const a of seats){
      const cp=root(Math.sin(a)*.515,0,Math.cos(a)*.515,a+Math.PI,p);
      for(const side of [-1,1])for(const front of [-1,1])
        link(cp,metal,[side*.126,.014,front*.119],[side*.103,.281,front*.088],.012,'metal');
      cub(cp,'#b18b60',0,.274,0,.250,.034,.232,null,'wood');
      cub(cp,'#d5be97',0,.296,0,.235,.024,.22);
      for (const s of [-1,1]) {
        link(cp,wood,[s*.108,.27,-.098],[s*.106,.523,-.141],.015,'wood');
        link(cp,wood,[s*.114,.39,-.107],[s*.121,.37,.085],.012,'wood');
      }
      cub(cp,'#af8b5b',0,.467,-.134,.218,.075,.025,[-.13,0,0],'wood');
      chairs.push(cp);
      disk(p,'#e8ddc4',Math.sin(a)*.227,.495,Math.cos(a)*.227,.076,.012,null,'satin');
      glass(p,Math.sin(a+.50)*.245,.49,Math.cos(a+.50)*.245,true);
    }
    return chairs;
  }
  const cafeChairs=[
    ...cafeTable(3.70,-2.10,[.65,3.25,4.85]),
    ...cafeTable(6.47,-1.84,[.75,2.94,4.55]),
    ...cafeTable(5.80,-3.92,[.42,2.78,4.72]),
    ...cafeTable(7.78,-3.78,[.20,3.44]),
    ...cafeTable(15.80,-1.58,[.55,3.15,4.65]),
  ];

  const torsoMale=loft([[0,.08,.07],[.052,.101,.069],[.12,.098,.066],[.208,.130,.079,.074],[.264,.141,.08,.069],[.294,.128,.068],[.318,.055,.049],[.324,.035,.036]]);
  const torsoFemale=loft([[0,.091,.073],[.05,.105,.069],[.118,.073,.057],[.19,.091,.077,.063],[.23,.111,.084,.061],[.267,.12,.065],[.287,.118,.058],[.310,.043,.038],[.314,.034,.035]]);
  const hip=loft([[-.015,.077,.063],[-.005,.104,.065],[.04,.108,.073],[.08,.096,.059],[.099,.092,.060]]);
  const head=loft([[-.085,.015,.03,.031,.015],[-.074,.037,.046,.042,.010],[-.054,.051,.055,.047],[-.026,.062,.061,.056],[.012,.066,.059,.062],[.049,.061,.054,.063],[.068,.052,.050,.055],[.083,.030,.032,.035],[.09,.001,.001]]);
  const skirt=loft([[-.164,.118,.082],[-.12,.115,.078],[.01,.105,.077],[.057,.092,.062],[.105,.077,.059]]);
  const hairCap=(()=>{
    const points=[],tri=[];
    const columns=18,rows=7;
    for(let j=0;j<=rows;j++)for(let i=0;i<columns;i++){
      const a=tau*i/columns, u=j/rows, ca=Math.cos(a);
      const ridge=.008+.033*Math.max(ca,0)-.069*Math.max(-ca,0);
      const sideburn=.018*Math.pow(Math.abs(Math.sin(a)),10);
      const edgeY=ridge-sideburn+.004*Math.sin(3*a+.45);
      const y=THREE.MathUtils.lerp(edgeY,.094,u);
      const f=Math.sqrt(Math.max(.0001,1-Math.pow((y-.006)/.088,2)));
      points.push(.071*Math.sin(a)*f+.005*u*(1-u),y,(ca>0?.069:.077)*ca*f-.003);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
      const a=j*columns+i,b=j*columns+(i+1)%columns;
      tri.push(a,b,a+columns,b,b+columns,a+columns);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setIndex(tri);g.computeVertexNormals();
    return g;
  })();
  const skins=['#9c644b','#be8969','#c89470','#9a664b','#d9a983','#b47754','#d3a17d','#82553f','#ad785c','#deb394'];
  const hairColors=['#282323','#392d27','#513c31','#76553c','#a08359','#302927','#493324','#736a62'];
  const clothes=['#c38563','#718f89','#e5d4aa','#64797e','#9e6758','#d7b18c','#54776f','#eadfc9','#ae975d','#c79b96'];
  const suits=['#314756','#2c6869','#784c4c','#486575','#525246','#69755f','#9a674e'];
  let peopleCount=0;
  // Bodies are assembled around a pelvis in metres of model space. Elbows,
  // ankles, eyes and the direction of each person's gaze remain visible on zoom.
  function person(p,pose,options={}) {
    const number=peopleCount++, sex=options.sex ?? (random()<.50), swim=pose==='rim'||pose==='stroke'||pose==='wade';
    const skin=pick(skins), hair=pick(hairColors), shirt=options.shirt??pick(clothes), pants=pick(suits);
    const scale=options.scale||between(.88,1.06);
    const body=root(0,0,0,0,p);body.scale.setScalar(scale);
    const seated=pose==='chair'||pose==='barstool', recline=pose==='recline', waiter=pose==='waiter', walking=waiter;
    const hipY=recline?.309:seated?(pose==='barstool'?.383:.351):.486;
    const upper=root(0,hipY,0,0,body);
    if(recline)upper.rotation.x=-.84;
    else if(pose==='rim')upper.rotation.x=.24+.18*(number%4)/3;
    else if(seated)upper.rotation.x=between(-.13,.09);
    const isTorsoBare=swim||recline;
    const inSuit=isTorsoBare&&sex;
    const torso=sex?torsoFemale:torsoMale;
    stamp(torso,'skin',isTorsoBare?skin:shirt,upper,0,0,0,1,1,1);
    stamp(hip,'satin',pants,upper,0,-.019,0,1,1,1);
    if(inSuit) {
      if(number%3===0)stamp(torso,'satin',pants,upper,0,.001,-.001,1.018,.756,1.023);
      else for(const s of [-1,1]){
        orb(upper,pants,s*.047,.207,.056,.047,.047,.031,null,'satin');
        link(upper,pants,[s*.059,.230,.061],[s*.074,.293,.013],.006,'satin');
      }
    }
    if(!isTorsoBare && sex && !waiter && number%3===1)stamp(skirt,'matte',shirt,upper,0,-.007,0,1,1,1);
    if(waiter) {
      cub(upper,'#393b38',0,.025,.068,.177,.225,.009,[.04,0,0]);
      cub(upper,'#4b503f',0,.111,0,.178,.024,.125);
      cub(upper,'#55493d',0,.265,.067,.024,.051,.009,null,'satin');
    }
    if(!isTorsoBare && !sex) {
      // Folded open collars and a short placket provide a shirt silhouette at
      // close range; rolled sleeves and the apron distinguish the servers.
      const piping=new THREE.Color(shirt).multiplyScalar(.77);
      link(upper,piping,[-.049,.303,.032],[-.025,.254,.069],.010,'matte');
      link(upper,piping,[.048,.303,.032],[.015,.252,.071],.010,'matte');
      if(waiter||number%3===0) {
        link(upper,piping,[0,.259,.071],[0,.199,.078],.004,'matte');
        for(const h of [.242,.216])orb(upper,'#bdb19a',0,h,.075,.004,.004,.003);
      }
    }
    disk(upper,skin,0,.322,.001,.040,.083,null,'skin');
    const face=root(0,.414,.008,between(-.19,.19),upper,!!options.turn);
    if(pose==='rim')face.rotation.x=-upper.rotation.x*.87;
    face.rotation.z=between(-.055,.055);
    stamp(head,'skin',skin,face,0,0,0,1,1,1);
    stamp(hairCap,'matte',hair,face,0,.002,0,1.02,1.02,1.02,[-.08,0,.062*Math.sin(number)]);
    if(sex) {
      orb(face,hair,0,-.015,-.043,.061,.073,.035);
      if(number%2===0)orb(face,hair,0,-.017,-.084,.044,.046,.038);
      else for(const s of [-1,1])orb(face,hair,s*.046,-.043,-.039,.024,.082,.037);
    } else if(number%4===1) orb(face,hair,.012,.055,.037,.052,.026,.021,[.06,.09,-.13]);
    else if(number%3===0)orb(face,hair,-.020,.056,.025,.043,.027,.032,[-.12,0,.16]);
    const brow=new THREE.Color(hair).lerp(new THREE.Color(skin),.32);
    for(const s of [-1,1]){
      orb(face,skin,s*.061,-.013,-.002,.014,.021,.014,null,'skin');
      orb(face,'#433b32',s*.025,.001,.058,.008,.0035,.004);
      orb(face,brow,s*.025,.013,.056,.013,.003,.004,[0,0,s*.08]);
      if(number%6===1&&!swim)orb(face,'#353c37',s*.027,.002,.061,.024,.012,.007,null,'satin');
    }
    orb(face,skin,0,-.018,.062,.012,.018,.016,null,'skin');
    const lipTone=new THREE.Color(skin).lerp(new THREE.Color('#925b51'),.40);
    orb(face,lipTone,0,-.048,.055,.017,.004,.005,null,'skin');
    if(!sex&&number%4===0)orb(face,hair,0,-.060,.032,.042,.019,.022);
    if((recline&&number%3===0)||(pose==='chair'&&number%7===0)) {
      const hat=root(0,.046,0,0,face);
      hat.rotation.x=-.097;hat.rotation.z=.054;
      disk(hat,'#d3b887',0,.016,0,sex?.120:.096,.016,null,'matte');
      orb(hat,'#d9c18d',0,.040,0,.072,.042,.066);
      disk(hat,'#7a694c',0,.028,0,.067,.017);
    }
    if(pose==='stroke'){
      const phase=number*.47;
      updates.push(t=>{
        const breath=Math.max(0,Math.cos(t*tau/6+phase));
        face.rotation.y=.11+1.08*breath*breath;
      });
    }
    if(options.turn) {
      const phase=between(0,tau), rest=face.rotation.y, restPitch=face.rotation.x;
      updates.push((t)=>{face.rotation.y=rest+.29*Math.sin(t*tau/24+phase);face.rotation.x=restPitch+.065*Math.sin(t*tau/16+phase);});
    }
    for(const s of [-1,1]) {
      const leg=root(s*.059,.005,0,0,upper,walking||pose==='stroke'||pose==='wade'||pose==='rim');
      if(recline)leg.rotation.x=.84;
      const legClothes=!isTorsoBare;
      const floated=pose==='rim'||pose==='wade';
      const kick=number%2===0?.07:-.045;
      const a=[0,0,0], knee=seated?[s*.015,-.057,.188]:recline?[s*.018,-.02,.197]:floated?[s*.025,-.180,-.042+s*kick]:[s*.014,-.223,.012];
      const ankle=seated?[s*.024,-.302,.160]:recline?[s*.026,-.043,.393]:floated?[s*.029,-.298,-.183+s*kick*1.8]:[s*.02,-.472,-.016];
      const mid=knee.map((val,j)=>a[j]*.43+val*.57);
      link(leg,legClothes?pants:skin,a,knee,.052,legClothes?'matte':'skin',limb);
      if(!sex||(!isTorsoBare&&number%3!==1))link(leg,pants,a,legClothes?knee:mid,.055,'matte',limb);
      const calf=root(...knee,0,leg,walking);
      const shin=ankle.map((val,j)=>val-knee[j]);
      link(calf,legClothes&&(!sex||waiter)?pants:skin,[0,0,0],shin,.039,legClothes?'matte':'skin',limb);
      orb(calf,legClothes?charcoal:skin,shin[0],shin[1]+.005,shin[2]+.031,.032,.027,.060,null,legClothes?'matte':'skin');
      if(walking){
        updates.push(t=>{
          const phase=t*tau*30/48+(s>0?Math.PI:0);
          leg.rotation.x=-Math.sin(phase)*.43;
          calf.rotation.x=Math.max(0,-Math.cos(phase))*.70;
        });
      } else if(pose==='stroke'){
        updates.push(t=>{leg.rotation.x=.12*Math.sin(t*tau*60/48+s*1.3);});
      } else if(pose==='rim'||pose==='wade'){
        const range=pose==='rim'?.095:.22;
        updates.push(t=>{
          const phase=t*tau/(pose==='rim'?8:4)+number+s*1.3;
          leg.rotation.x=range*Math.sin(phase);
          leg.rotation.z=s*(.035+range*.48*Math.cos(phase));
        });
      }
      const shoulder=[s*(sex?.108:.129),sex?.269:.280,.002];
      let elbow=[s*.155,.126,.017],wrist=[s*.152,.003,.029];
      if(pose==='rim'){
        const tilt=upper.rotation.x, ct=Math.cos(tilt),st=Math.sin(tilt);
        const lip=(x,y,z)=>[x,y*ct+z*st,z*ct-y*st];
        elbow=lip(s*.200,.274,.250);
        if(number%3===0 && s<0) {
          wrist=lip(-.150,.401,.150);
        } else {
          const handX=number%4===1&&s>0?.28:(s<0?.064:.035);
          wrist=lip(s*handX,.281,.309);
        }
      }else if(pose==='wade'){
        elbow=[s*.178,.126,.016];wrist=[s*.21,.157,.124];
      }else if(pose==='stroke'){
        elbow=[s*.20,.343,.050];wrist=[s*.110,.55,.034];
      }else if(recline){
        elbow=[s*.157,.092,.100];wrist=[s*.091,.067,.178];
      }else if(seated){
        elbow=[s*.167,.113,.027];wrist=[s*.135,.125,.151];
        if((number+(s>0?1:0))%3===0){wrist=[s*.093,.227,.112];}
      }else if(pose==='tend'){
        elbow=[s*.158,.115,.015];wrist=[s*.084,.127+(s<0?.042:0),.155];
      }else if(waiter&&s>0){
        elbow=[s*.17,.161,.008];wrist=[s*.185,.264,.13];
      }else if(!walking&&s<0&&number%3===0){
        elbow=[s*.162,.125,.042];wrist=[s*.10,.200,.14];
      }
      const conversational=(((seated&&number%3!==1)||pose==='wade'||pose==='tend') && s===(number%2?1:-1));
      const swing=pose==='stroke'||(walking&&s<0)||conversational;
      const arm=root(...shoulder,0,upper,swing);
      const el=elbow.map((v,j)=>v-shoulder[j]), wr=wrist.map((v,j)=>v-shoulder[j]);
      orb(arm,isTorsoBare?skin:shirt,0,0,0,.039,.043,.042,null,isTorsoBare?'skin':'matte');
      link(arm,skin,[0,0,0],el,.036,'skin',limb);
      if(!isTorsoBare)link(arm,shirt,[0,0,0],el.map(v=>v*(waiter?.78:.54)),.041,'matte',limb);
      orb(arm,skin,...el,.025,.026,.025,null,'skin');
      link(arm,skin,el,wr,.027,'skin',limb);
      orb(arm,skin,...wr,.022,.019,.032,null,'skin');
      orb(arm,skin,wr[0]-s*.015,wr[1]+.007,wr[2]+.003,.010,.010,.016,null,'skin');
      if(pose==='rim'){
        const along=V(wr[0]-el[0],0,wr[2]-el[2]).normalize(), across=V(along.z,0,-along.x);
        for(let f=0;f<4;f++){
          const start=V(...wr).addScaledVector(across,(f-1.5)*.008).addScaledVector(along,.014);
          const tip=start.clone().addScaledVector(along,.025-.004*Math.abs(f-1.0));
          tip.y-=.004;
          link(arm,skin,start.toArray(),tip.toArray(),.0048,'skin',limb);
        }
      }
      if(swing)updates.push(t=>{
        const phase=t*tau*(pose==='stroke'?32:30)/48+(s>0?Math.PI:0);
        if(pose==='stroke') {
          arm.rotation.x=-phase;
          arm.rotation.z=s*(.07+.19*Math.sin(phase));
        } else if(conversational){
          const gesture=t*tau/(number%2?8:12)+number*.84;
          arm.rotation.x=(pose==='tend'?.23:.15)*Math.sin(gesture);
          arm.rotation.z=s*.095*(.5+.5*Math.sin(gesture*2.));
        } else arm.rotation.x=-.33*Math.sin(phase);
      });
      if(waiter&&s>0) {
        disk(arm,'#a58c65',wr[0],wr[1]+.028,wr[2]+.018,.157,.017,null,'metal');
        glass(arm,wr[0]-.047,wr[1]+.037,wr[2],true);
        glass(arm,wr[0]+.057,wr[1]+.037,wr[2]+.017,true);
      }
      if(seated&&wrist[1]>.20)glass(arm,wr[0],wr[1]-.008,wr[2]+.015,true);
      if(pose==='tend'&&s<0) {
        disk(arm,'#c0bb9f',wr[0],wr[1]+.025,wr[2]+.012,.027,.08,[.42,0,.18],'metal');
        orb(arm,'#b6b199',wr[0]-.006,wr[1]+.063,wr[2]+.03,.026,.019,.026,null,'metal');
      }
    }
    return body;
  }

  for(let i=0;i<deckChairs.length;i++) {
    if([1,5,8].includes(i))continue;
    const sitter=root(0,0,.055,between(-.055,.055),deckChairs[i]);
    person(sitter,'recline',{turn:i%3===0});
  }
  cafeChairs.forEach((chair,i)=>{
    if([3,9,13].includes(i))return;
    person(chair,'chair',{turn:i%3===0});
  });
  for (const i of [0,1,3,4,6]){
    const patron=root(-2.62+i*.87,0,1.17,Math.PI+between(-.23,.23),bar);
    person(patron,'barstool',{turn:i%2===0});
  }
  for(const [x,a] of [[-.92,-.35],[1.63,.28]])
    person(root(x,0,-.13,a,bar),'tend',{shirt:'#f0dfc6',sex:false,turn:true});
  for(const [x,z,a] of [[14.95,-3.10,1.19],[15.5,-2.94,-1.55],[-15.96,-1.22,.35],[-1.26,-1.06,-.45],[-.67,-.99,-1.55]]) {
    person(standing(x,z,a),'stand',{turn:true});
  }
  for(const [i,x] of [-11.7,-10.7,-4.8,1.7,2.65,9].entries()){
    const p=root(x,9.36,3.19+bend(x),between(-.075,.075),group,true);
    person(p,'rim',{turn:true,scale:1});
    swimmerPositions.push(p);
    const phase=i*.96;
    updates.push(t=>{p.position.y=9.354+.010*Math.sin(t*tau/8+phase);});
  }
  for(const [x,z,a] of [[-13.45,1.57,.98],[-12.81,1.80,-1.7],[6.1,.62,-.87],[5.60,1.03,2.08]]){
    const p=root(x,9.36,z+bend(x),a,group,true);
    person(p,'wade',{turn:true});
    swimmerPositions.push(p);
    const phase=between(0,tau);
    updates.push(t=>{p.position.y=9.36+.024*Math.sin(t*tau/12+phase);});
  }
  // These swimmers reverse direction around the rounded end of a lane.
  // Their stroke, flutter kick and path all meet at the same 48 second seam.
  for(const [i,xc] of [-5.2,9.7].entries()) {
    const p=root(0,10.02,0,0,group,true), horizontal=root(0,-.014,0,0,p);
    horizontal.rotation.x=Math.PI*.48;
    person(horizontal,'stroke',{scale:.94});
    swimmerPositions.push(root(0,.69,0,0,horizontal));
    updates.push(t=>{
      const q=t*tau/48+i*2.0, rx=i?2.28:3.87, rz=i?.52:.60;
      const x=xc+rx*Math.cos(q), z=1.35+rz*Math.sin(q)+bend(x);
      p.position.set(x,10.047+.011*Math.sin(q*32),z);
      horizontal.rotation.y=.19*Math.sin(q*32+i);
      p.rotation.y=Math.atan2(-rx*Math.sin(q),rz*Math.cos(q)+.0056*x*rx*Math.sin(q));
    });
  }
  // The service route passes between the dining tables and follows the pool.
  const serveRoute=new THREE.CatmullRomCurve3([
    V(9.2,0,-.91),V(7.6,0,-.93),V(5.15,0,-.87),V(3.43,0,-.87),
    V(2.68,0,-1.43),V(2.70,0,-2.75),V(3.91,0,-3.16),V(5.03,0,-3.10),
    V(6.78,0,-3.08),V(8.46,0,-2.88),V(8.55,0,-1.85),V(9.32,0,-1.30)
  ],true,'catmullrom',.36);
  const waiter=root(0,deckY,0,0,group,true);
  person(waiter,'waiter',{sex:false,shirt:'#f7eedf',scale:1.03});
  const servicePos=V(0,0,0),serviceDirection=V(0,0,0);
  updates.push(t=>{
    const q=(t/48+.12)%1;
    serveRoute.getPointAt(q,servicePos);serveRoute.getTangentAt(q,serviceDirection);
    waiter.position.set(servicePos.x,deckY+.013*Math.cos(t*tau*60/48),servicePos.z+bend(servicePos.x));
    waiter.rotation.y=Math.atan2(serviceDirection.x,serviceDirection.z-.0056*servicePos.x*serviceDirection.x);
  });

  const leafGeometry=new THREE.BufferGeometry();
  leafGeometry.setAttribute('position',new THREE.Float32BufferAttribute(leafPositions,3));
  leafGeometry.setAttribute('color',new THREE.Float32BufferAttribute(leafColors,3));
  leafGeometry.setAttribute('flex',new THREE.Float32BufferAttribute(leafWeights,1));
  leafGeometry.setIndex(leafIndices);leafGeometry.computeVertexNormals();
  const breeze={value:0};
  const leafMaterial=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.8});
  leafMaterial.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float canopyRim=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.);
      outgoingLight+=diffuseColor.rgb*(.16+.25*canopyRim);
      #include <opaque_fragment>
    `);
    shader.uniforms.breeze=breeze;
    shader.vertexShader='attribute float flex; uniform float breeze;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.x += flex * .046 * sin(breeze + position.x * .66 + position.z*.28);
      transformed.z += flex * .029 * sin(breeze*2.0 - position.x*.42 + position.y*.64);
      transformed.y += flex * .019 * sin(breeze - position.z*1.1);
    `);
  };
  const vegetation=new THREE.Mesh(leafGeometry,leafMaterial);
  vegetation.name='Individually folded palm leaflets and planter foliage';
  vegetation.castShadow=true;vegetation.receiveShadow=true;group.add(vegetation);
  group.updateMatrixWorld(true);
  for(const [,batch] of batches){
    const mesh=new THREE.InstancedMesh(batch.geometry,materials[batch.mat],batch.items.length);
    mesh.name='Terrace '+batch.mat;
    mesh.castShadow=!['glow','warm'].includes(batch.mat);mesh.receiveShadow=mesh.castShadow;
    const moving=[];
    batch.items.forEach((item,i)=>{
      mesh.setMatrixAt(i,mtx.multiplyMatrices(item.parent.matrixWorld,item.local));
      mesh.setColorAt(i,new THREE.Color(item.color));
      if(item.parent.userData.moving)moving.push({...item,i});
    });
    if(moving.length){
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled=false;animated.push({mesh,moving});
    }
    group.add(mesh);
  }
  // Lamp halos share a single instanced billboard, preserving occlusion by
  // the canopy and guests while keeping cost independent of the table count.
  const glowCenters=[],glowSizes=[];
  for(const [p,x,y,z,size] of lampPositions){
    const v=p.localToWorld(V(x,y,z));glowCenters.push(v.x,v.y,v.z);glowSizes.push(size);
  }
  const glowGeo=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1));
  glowGeo.setAttribute('center',new THREE.InstancedBufferAttribute(new Float32Array(glowCenters),3));
  glowGeo.setAttribute('size',new THREE.InstancedBufferAttribute(new Float32Array(glowSizes),1));glowGeo.instanceCount=glowSizes.length;
  const halo = new THREE.Mesh(glowGeo,new THREE.ShaderMaterial({
    uniforms:{star:{value:haloTex},brightness:{value:.5}},
    vertexShader:`attribute vec3 center; attribute float size; varying vec2 vUv; void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(center,1.);p.xy+=position.xy*size;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform sampler2D star; uniform float brightness; varying vec2 vUv; void main(){gl_FragColor=vec4(1.,.49,.125,texture2D(star,vUv).a*brightness);
    #include <colorspace_fragment>
    }`,
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false
  }));
  halo.name='Amber lamp halation';halo.frustumCulled=false;group.add(halo);
  const lights=[];
  for(const [x,z,intensity] of [[9.95,-3.08,5.6],[13.38,-3.20,5.3]]){
    const l=new THREE.PointLight(0xffbb77,intensity,4.55,2);
    l.position.set(x,deckY+1.47,z+bend(x));group.add(l);lights.push(l);
  }
  function update(t,dusk=.5){
    for(const fn of updates)fn(t);
    group.updateMatrixWorld(true);
    for(const {mesh,moving} of animated){
      for(const item of moving)mesh.setMatrixAt(item.i,mtx.multiplyMatrices(item.parent.matrixWorld,item.local));
      mesh.instanceMatrix.needsUpdate=true;
    }
    breeze.value=t*tau/16;wetClock.value=t*tau/8;
    lights.forEach((l,i)=>{l.intensity=(5.3+i*.3)*(.78+.32*dusk);});
    halo.material.uniforms.brightness.value=.45+.23*dusk;
  }
  update(0,.5);
  return {update,swimmerPositions};
}
