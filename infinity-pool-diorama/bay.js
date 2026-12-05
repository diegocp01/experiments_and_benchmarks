import * as THREE from 'three';

// The district is deliberately compressed below the SkyPark like a scale model.
// The quay, city façades and lamps also provide the reflection proxies in the bay.
export function buildBay(scene) {
  const root = new THREE.Group();
  root.name = 'Marina Bay waterfront';
  scene.add(root);
  let seed = 39711;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const tau = Math.PI * 2;
  const V = (x,y,z) => new THREE.Vector3(x,y,z);
  const stencil = new THREE.Object3D();
  const cube = new THREE.BoxGeometry(), cylinder = new THREE.CylinderGeometry(1,1,1,12);
  const ball = new THREE.IcosahedronGeometry(1,1);
  const buffers = new Map();
  const stone = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.77, metalness:.11});
  const metal = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.38, metalness:.46});
  const silk = new THREE.MeshStandardMaterial({vertexColors:true, side:THREE.DoubleSide, roughness:.38, metalness:.17});
  const lit = new THREE.MeshBasicMaterial({vertexColors:true});
  const paving = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83,metalness:.045});
  const basalt = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.17});
  basalt.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 cutPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      cutPosition=(instanceMatrix*vec4(position,1.)).xyz;`);
    shader.fragmentShader='varying vec3 cutPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float stratum=cutPosition.y+sin(cutPosition.x*.37+cutPosition.z*.24)*.041+sin(cutPosition.x*1.74)*.011;
      float layers=.5+.5*cos(stratum*36.+sin(stratum*8.4)*2.7);
      float fleck=fract(sin(dot(floor(cutPosition*89.),vec3(19.8,31.4,91.7)))*17332.);
      diffuseColor.rgb*=.89+.20*layers+.12*(fleck-.5);
      diffuseColor.rgb+=vec3(.012,.010,.009)*pow(layers,15.);`);
  };
  const tide = {value:0}, phase = {value:.6};
  const defaultRot=[0,0,0];
  function part(geo, mat, color, pos, size, rot=defaultRot, target=root, quaternion) {
    stencil.position.set(...pos); stencil.scale.set(...size);
    if (quaternion) stencil.quaternion.copy(quaternion); else stencil.rotation.set(...rot);
    stencil.updateMatrix();
    let groups = buffers.get(target);
    if (!groups) buffers.set(target,groups=new Map());
    let group = groups.get(mat);
    if (!group) groups.set(mat,group=new Map());
    let items = group.get(geo);
    if (!items) group.set(geo,items=[]);
    items.push([stencil.matrix.clone(),new THREE.Color(color)]);
  }
  const box=(mat,c,x,y,z,w,h,d,r=0,target=root)=>part(cube,mat,c,[x,y,z],[w,h,d],[0,r,0],target);
  const disc=(mat,c,x,y,z,rx,h,rz,target=root)=>part(cylinder,mat,c,[x,y,z],[rx,h,rz],defaultRot,target);
  function bar(mat,col,a,b,r,target=root) {
    const d=b.clone().sub(a);
    const q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize());
    part(cylinder,mat,col,a.clone().lerp(b,.5).toArray(),[r,d.length(),r],defaultRot,target,q);
  }
  const crown = new THREE.CylinderGeometry(.74,1,1,8);
  function shapeMesh(shape, bottom, height, material, tint, bevel=0) {
    // Shape space is X,-Z, extrusion grows upward after rotation.
    const g = new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:12});
    g.rotateX(-Math.PI/2);
    part(g,material,tint,[0,bottom,0],[1,1,1]);
  }
  function rectangle(w,d,r) {
    let a=w/2,b=d/2,s=new THREE.Shape();
    s.moveTo(-a+r,-b); s.lineTo(a-r,-b); s.quadraticCurveTo(a,-b,a,-b+r);
    s.lineTo(a,b-r); s.quadraticCurveTo(a,b,a-r,b); s.lineTo(-a+r,b);
    s.quadraticCurveTo(-a,b,-a,b-r); s.lineTo(-a,-b+r); s.quadraticCurveTo(-a,-b,-a+r,-b);
    return s;
  }
  shapeMesh(rectangle(47.55,20.6,.72),-2.13,.23,metal,0x20252e,.09);
  shapeMesh(rectangle(47.9,20.94,.72),-1.88,.15,metal,0x57565a,.045);
  shapeMesh(rectangle(48,21,.72),-1.72,1.37,basalt,0x303b45,.045);
  shapeMesh(rectangle(48.03,21.03,.72),-1.60,.026,metal,0xb59868,.009);
  shapeMesh(rectangle(48.03,21.03,.72),-.38,.32,metal,0x24414b,.018);
  // Fine geological laminations and cut marks on the vertical section.
  for (let i=0;i<10;i++) {
    let y=-1.68+i*.124;
    box(stone,i%3===0?0x3c4449:0x2c3640,0,y,10.505,46.4,.008+random()*.016,.009);
    box(stone,0x384049,23.999,y,0,.009,.011,19.5);
  }

  const coast = x=>3.88+.25*Math.sin(.30*x)-.31*Math.cos(x*.19)
    +2.24*Math.exp(-((x-17)**2)/19)+1.10*Math.exp(-((x+20)**2)/15);
  const quay = new THREE.Shape();
  quay.moveTo(-23.84,9.58);quay.quadraticCurveTo(-23.84,10.34,-23.06,10.34);
  quay.lineTo(23.06,10.34);quay.quadraticCurveTo(23.84,10.34,23.84,9.58);
  for(let i=0;i<=160;i++){let x=23.84-i*47.68/160;quay.lineTo(x,-coast(x));}
  quay.closePath();
  shapeMesh(quay,-.045,.255,paving,0x92958d,.024);
  const embankment=0x747575;
  const lightPositions=[];
  function shoreSample(x){return V(x,.24,coast(x));}
  for(let x=-23.78;x<23.77;x+=.47) {
    const a=shoreSample(x), b=shoreSample(Math.min(x+.47,23.82)), p=a.clone().lerp(b,.5);
    const dx=b.x-a.x,dz=b.z-a.z,rot=-Math.atan2(dz,dx);
    box(stone,embankment,p.x,.135,p.z+.016,Math.hypot(dx,dz)+.007,.24,.105,rot);
    box(stone,0xcac2af,p.x,.255,p.z+.025,.48,.042,.17,rot);
    box(lit,0xc59054,p.x,.155,p.z+.078,.458,.012,.014,rot);
    // The promenade uses square, jointed ashlar slabs.
    box(stone,(Math.round(x*9)%3===0)?0xa09b8b:0x9c988c,p.x,.234,p.z-.34,.459,.032,.64,rot);
  }
  const haloPositions=[], haloColors=[];
  function glow(x,y,z,c){
    haloPositions.push(x,y,z);
    const col=new THREE.Color(c);haloColors.push(col.r,col.g,col.b);
  }
  for(let x=-22.9;x<23.6;x+=1.5) {
    let z=coast(x)-.13;
    disc(metal,0x41484a,x,.402,z,.025,.34,.025);
    disc(metal,0x9d8f78,x,.573,z,.04,.03,.04);
    disc(lit,0xffdaa2,x,.595,z,.032,.055,.032);
    glow(x,.59,z,0xffc57f);
    lightPositions.push(new THREE.Vector4(x,.59,z,.66));
    if(Math.floor((x+24)/1.5)%3===0){
      box(stone,0x685546,x+.40,.355,z-.38,.44,.045,.16);
      box(metal,0x4a4b47,x+.40,.37,z-.45,.44,.17,.026);
    }
  }
  // Roads and planted terraces follow the three tower footprints.
  for(const z of [-4.22,-8.25]) {
    box(stone,0x394047,0,.235,z,46.65,.028,.61);
    for(let x=-22.5;x<23;x+=1.04)box(stone,0xe1cf9b,x,.254,z,.43,.009,.027);
  }
  for(const x of [-17.7,-6,5.6,17.0]) {
    box(stone,0x42494d,x,.236,-.95,.41,.031,6.25);
  }
  function tree(x,z,k=1) {
    const y=.25, a=random()*tau;
    disc(stone,0x654f3d,x,y+.19*k,z,.034*k,.38*k,.034*k);
    for(let j=0;j<4;j++){
      const h=j===0?.59:.49, r=j===0?.22:.19, t=a+j*2.09;
      part(ball,stone,[0x324938,0x455f47,0x3a5342,0x4c6245][j],
        [x+(j?Math.cos(t)*.14*k:0),y+h*k,z+(j?Math.sin(t)*.14*k:0)],
        [r*k,r*.82*k,r*.98*k],[0,t,0]);
    }
  }
  for(let x=-22.7;x<23;x+=.94){
    if (x>13.4&&x<20.4) continue;
    const z=coast(x)-.88;
    disc(stone,0x5b6056,x,.265,z,.245,.04,.245);
    tree(x,z,.76+random()*.43);
  }
  for(let n=0;n<80;n++){
    const x=-22.8+random()*45.7,z=-9.7+random()*5;
    if (Math.abs(z+8.25)<.55||Math.abs(z+4.22)<.5)continue;
    tree(x,z,.57+random()*.5);
  }

  // Physical facades use a continuous, seeded interior room grid. Window bays are
  // shaded independently, but dusk activation is smooth within each room.
  const facade = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.28});
  facade.onBeforeCompile=shader=>{
    shader.uniforms.bayDusk=phase;
    shader.vertexShader='varying vec3 bayLocal; varying vec3 bayNorm;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`
      #include <worldpos_vertex>
      bayLocal=(instanceMatrix * vec4(position,1.)).xyz;
      bayNorm=normalize(mat3(instanceMatrix)*normal);`);
    shader.fragmentShader='uniform float bayDusk; varying vec3 bayLocal; varying vec3 bayNorm;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float front=step(abs(bayNorm.y),.45);
      float horiz=abs(bayNorm.x)>.60?bayLocal.z:bayLocal.x;
      vec2 room=vec2(horiz*7.9,bayLocal.y*6.9);
      vec2 footprint=max(fwidth(room),vec2(.015));
      vec2 pane=smoothstep(vec2(.075,.12)-footprint*.35,vec2(.075,.12)+footprint*.35,.5-abs(fract(room)-.5));
      float windowMask=pane.x*pane.y*front;
      vec2 cell=floor(room);
      float id=fract(sin(dot(cell,vec2(14.134,31.57)) + floor((bayLocal.x+bayLocal.z)*.24)*.025)*4164.73);
      float floorLit=fract(sin(floor(room.y)*12.33)*9142.82);
      float switchOn=smoothstep(id-.1,id+.1, .14+.47*bayDusk+.09*floorLit);
      float metallicSheen=.28+.72*smoothstep(-.2,4.8,bayLocal.y);
      diffuseColor.rgb*=mix(.75,metallicSheen*(.91+.20*id),windowMask);
      vec3 roomWarm=mix(vec3(.91,.55,.25),vec3(.69,.49,.34),floorLit);
      vec3 roomColor=mix(vec3(.39,.57,.66),roomWarm,smoothstep(.2,.48,floorLit));
      `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float windows=windowMask*switchOn*(.11+.28*id+.21*bayDusk);
      float distant=smoothstep(.35,1.4,max(footprint.x,footprint.y));
      float officeSuite=fract(sin(floor(room.y*.36)*21.53+floor(horiz*1.03)*10.56)*1951.);
      float sharedLights=smoothstep(.52-.24*bayDusk,.66-.24*bayDusk,officeSuite);
      totalEmissiveRadiance+=roomColor*mix(windows,.036+.092*sharedLights+.025*bayDusk,distant);
      totalEmissiveRadiance+=vec3(.041,.033,.022)*sharedLights*windowMask;
      totalEmissiveRadiance+=vec3(.014,.024,.029)*front*metallicSheen; `);
  };
  const reflectBuildings=[];
  function office(x,z,w,d,h,style,i){
    const base=.245, pal=[0x43545c,0x586a71,0x4a606b,0x52616a,0x566168,0x374d5d,0x687579];
    const c=pal[i%pal.length],rim=i%4===0?0xbdb9ab:0x788188;
    box(stone,0x71716c,x,.34,z,w+.22,.18,d+.23);
    box(facade,c,x,base+h*.50,z,w,h,d);
    reflectBuildings.push({x,z,w,d,h:base+h,seed:i});
    if(style===0){
      box(stone,rim,x,base+h+.024,z,w+.03,.055,d+.03);
      box(facade,c,x,base+h+.17,z,w*.73,.32,d*.72);
      box(stone,0x7a7f80,x,base+h+.35,z,w*.49,.09,d*.52);
    } else if(style===1){
      for(const sign of [-1,1]){
        box(metal,rim,x+sign*(w*.5-.035),base+h*.5,z,.055,h+.16,d+.05);
      }
      box(stone,rim,x,base+h+.13,z,w*.96,.09,d*.89);
      box(lit,0xe1b783,x,base+h+.09,z+d*.49,w*.91,.027,.025);
    } else if(style===2) {
      const cap=.38+h*.07;
      part(crown,facade,c,[x,base+h+cap*.5,z],[w*.45,cap,d*.46]);
      disc(metal,0xb7aba0,x,base+h+cap+.14,z,.017,.31,.017);
      glow(x,base+h+cap+.3,z,0xe99973);
    } else {
      for(let j=1;j<4;j++){
        box(metal,rim,x,base+j*h/4,z,w+.031,.069,d+.031);
      }
      for(let j=0;j<3;j++){
        box(stone,0x777c7d,x+(random()-.5)*w*.6,base+h+.085,z+(random()-.5)*d*.45,.16,.15,.2);
      }
    }
  }
  const cbd=[
    [-22.1,-6.0,1.25,1.26,2.83,3],[-20.6,-5.8,1.16,1.2,4.15,1],
    [-19,-6.4,1.32,1.35,4.7,0],[-17.2,-6.1,1.22,1.36,3.35,2],
    [-15.65,-6.6,1.10,1.20,3.15,1],[-13.9,-6.2,1.33,1.22,2.55,3],
    [-22.1,-8.98,1.1,1.2,3.72,2],[-20.5,-9.05,1.08,1.13,4.96,0],
    [-18.8,-9.21,1.46,1.13,3.88,3],[-16.9,-9.2,1.21,1.12,4.16,1],
    [-15,-9.1,1.35,1.16,3.22,0],[-12.9,-9.1,1.07,1.19,3.87,2],
    [-22,-3.2,1.48,1.48,2.51,1],[-20.2,-3.02,1.27,1.27,3.55,0],
    [-18.53,-2.92,1.18,1.15,2.68,3],[-22.3,-.78,1.41,1.31,2.01,0],
    [-20.56,-.8,1.16,1.19,2.36,1],[-18.92,-.69,1.38,1.31,1.78,0],
    [-22.1,1.38,1.56,1.37,1.12,3],[-20.2,1.53,1.35,1.22,1.37,1],
    [-9.5,-9.08,1.2,1.13,2.35,0],[-7.7,-9.1,.92,1.08,2.95,2],
    [-5.8,-9.12,1.46,1.08,1.82,3],[1.3,-8.98,1.25,1.22,1.69,1],
    [17.94,-9.1,1.07,1.12,2.85,3],[19.63,-9.12,1.23,1.02,3.15,1],
    [21.45,-9.2,1.23,1.08,2.45,0],[22.40,-7.04,1.19,1.30,1.54,3]
  ];
  cbd.forEach((b,i)=>office(...b,i));

  // A baked contact-shadow map provides the broad ambient occlusion under
  // tower footprints and trees. Tile joints, aggregate and wear stay in
  // model coordinates so they remain registered after moving the district.
  const groundMap=document.createElement('canvas');
  groundMap.width=768;groundMap.height=336;
  const ink=groundMap.getContext('2d');
  ink.fillStyle='#ffffff';ink.fillRect(0,0,768,336);
  function darkenFootprint(x,z,w,d,spread,strength) {
    const px=16*(x+24),py=16*(z+10.5);
    ink.filter='blur('+spread+'px)';ink.fillStyle='rgba(0,0,0,'+strength+')';
    ink.fillRect(px-8*w,py-8*d,w*16,d*16);
  }
  for(const b of reflectBuildings) darkenFootprint(b.x,b.z,b.w+.21,b.d+.19,4,.58);
  for(const x of [-11.9,-.65,10.48]){
    for(const z of [1.8,-2.4]) darkenFootprint(x,z-.0028*x*x,6.48,2.32,9,.59);
  }
  darkenFootprint(17.45,2.25,3.54,3.07,9,.31);
  for(let x=-22.7;x<23;x+=.94){
    if(x<13.4||x>20.4)darkenFootprint(x,coast(x)-.88,.34,.35,2,.46);
  }
  const bakedAO=new THREE.CanvasTexture(groundMap);bakedAO.colorSpace=THREE.NoColorSpace;
  paving.onBeforeCompile=shader=>{
    shader.uniforms.footprints={value:bakedAO};
    shader.vertexShader='varying vec3 pavementPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      pavementPos=(instanceMatrix*vec4(position,1.)).xyz;`);
    shader.fragmentShader='varying vec3 pavementPos; uniform sampler2D footprints;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=pavementPos.xz, grid=p*vec2(1.5,2.8);
      grid.x+=.5*mod(floor(grid.y),2.);
      vec2 edges=min(fract(grid),1.-fract(grid));
      vec2 fw=max(vec2(.001),fwidth(grid));
      vec2 seams=smoothstep(vec2(.014)-.45*fw,vec2(.014)+.45*fw,edges);
      float seam=1.-(seams.x*seams.y);
      float variation=fract(sin(dot(floor(grid),vec2(31.43,17.67)))*8161.2);
      float sand=fract(sin(dot(floor(p*42.),vec2(14.93,41.73)))*1951.28);
      float textureContrast=1.-smoothstep(.48,1.35,max(fw.x,fw.y));
      float ao=texture2D(footprints,vec2(p.x/48.+.5,.5-p.y/21.)).r;
      diffuseColor.rgb*=ao*(.88+variation*.16-.25*seam*textureContrast+.055*(sand-.5));
      diffuseColor.rgb+=vec3(.024,.014,.003)*variation;`);
  };

  // ArtScience Museum. Ten unequal hand-like volumes spring from the core,
  // each ending at a glazed skylight with a narrow cast-aluminium surround.
  const mx=17.45, mz=2.25;
  disc(stone,0xc0bfb3,mx,.278,mz,2.39,.07,2.28);
  disc(metal,0x435c5d,mx,.321,mz,2.14,.035,2.04);
  disc(stone,0x99a7a2,mx,.384,mz,.88,.12,.78);
  disc(metal,0x526772,mx,.62,mz,.57,.43,.51);
  const petalLens=[1.98,1.74,1.46,1.57,1.83,2.04,2.13,1.97,1.88,2.02];
  for(let k=0;k<10;k++){
    const angle=k/10*tau+.1, len=petalLens[k], top=.55+len*.81+.28*Math.sin(angle-1.4);
    const ca=Math.cos(angle),sa=Math.sin(angle);
    const p=(r,y,s)=>V(mx+ca*r-sa*s,y,mz+sa*r+ca*s);
    const pos=[],idx=[];
    const point=(u,v,back=false)=>{
      let r=.34+(len-.34)*(.85*u+.15*u*u);
      const y=.62+(top-.62)*(.19*u+.81*u*u);
      const width=.139+(.47+.065*Math.sin(k))*(.78*Math.sin(u*Math.PI*.65)+.22*u);
      return p(r-(back?.13*u:0),y+(.12+.04*u)*v*v-.024*Math.cos(v*Math.PI)- (back?.18:0),v*width);
    };
    let nx=9,ny=5;
    for(let side=0;side<2;side++){
      const off=pos.length/3;
      for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
        pos.push(...point(i/nx,2*j/ny-1,side===1).toArray());
      }
      for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
        const a=off+i*(ny+1)+j,b=a+ny+1;
        if(side===0)idx.push(a,a+1,b,a+1,b+1,b);else idx.push(a,b,a+1,a+1,b,b+1);
      }
    }
    for(const ix of [0,nx])for(let j=0;j<ny;j++){
      let a=ix*(ny+1)+j,b=a+(nx+1)*(ny+1);idx.push(a,b,a+1,a+1,b,b+1);
    }
    for(const j of [0,ny])for(let i=0;i<nx;i++){
      let a=i*(ny+1)+j,b=a+(nx+1)*(ny+1);idx.push(a,a+ny+1,b,b,a+ny+1,b+ny+1);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
    part(g,silk,[0xe3dfcb,0xf4efde,0xdcdace][k%3],[0,0,0],[1,1,1]);
    for(let j=-2;j<=2;j++){
      const a=point(.87,j/3),b=point(.992,j/3);
      a.y+=.013;b.y+=.013;
      bar(metal,0x89a0a3,a,b,.015);
    }
    let q=point(.63,0,true);
    glow(q.x,q.y-.06,q.z,0xc6a0ff);
  }
  // Paving joints, lotus-pond tiles and a timber landing follow the
  // museum's nearly circular reflecting pond.
  for(let i=0;i<72;i++){
    const a=tau*i/72,b=tau*(i+1)/72;
    for(const ring of [2.18,2.30]){
      const v=V(mx+ring*Math.cos(a),.321,mz+ring*.956*Math.sin(a));
      const w=V(mx+ring*Math.cos(b),.321,mz+ring*.956*Math.sin(b));
      bar(stone,0x9e9b90,v,w,.009);
    }
    if(i%2===0){
      const v=V(mx+2.13*Math.cos(a),.322,mz+2.04*Math.sin(a));
      const w=V(mx+2.34*Math.cos(a),.322,mz+2.24*Math.sin(a));
      bar(stone,0x97998d,v,w,.010);
    }
  }
  for(let j=0;j<30;j++){
    const a=random()*tau,rad=1.06+random()*.86;
    const x=mx+rad*Math.cos(a),z=mz+.95*rad*Math.sin(a);
    disc(stone,0x4f785b,x,.347,z,.037,.007,.030);
  }
  for(let i=0;i<17;i++){
    box(stone,i%3===0?0xb4a288:0xc9b399,mx,.362,mz+1.97-i*.059,.36,.035,.055);
  }
  for(const [x,z,l] of [[20.8,1.7,1.7],[21.85,.34,1.35],[15.8,-1.8,1.6],[19.1,-1.18,1.35],[-21.15,3.37,1.6]]){
    box(stone,0x938d7f,x,.292,z,l,.13,.40,-.1);
    box(stone,0x557055,x,.376,z,l-.05,.07,.342,-.1);
    for(let i=0;i<3;i++){
      part(ball,stone,0x627a54,[x+(i-1)*l*.29,.43,z+(i-1)*.055],[.23,.13,.17],[0,random()*tau,0]);
    }
  }
  for(let i=0;i<57;i++){
    let x=-22.3+random()*44.5,z=coast(x)-.34-random()*.24;
    if(i%3===0){
      const a=random()*tau;x=mx+2.38*Math.cos(a);z=mz+2.3*Math.sin(a);
    }
    let h=.15+.055*random(),skin=[0xc39976,0xab7d60,0xccaa89,0x865e46][i%4];
    const shirt=[0x788b94,0x9b7365,0xd2c6b2,0x385d76,0x646d66][i%5];
    part(ball,stone,shirt,[x,.255+h*.59,z],[h*.175,h*.26,h*.14]);
    part(ball,stone,skin,[x,.255+h*.92,z],[h*.12,h*.14,h*.12]);
    for(const sign of [-1,1]){
      box(stone,0x4a5053,x+sign*h*.068,.255+h*.18,z,h*.084,h*.36,h*.091);
    }
  }
  // Three high walkways give the floating museum real support.
  for(let i=0;i<3;i++){
    let a=.7+i*2.095;
    bar(stone,0xc2b9a9,V(mx+.59*Math.cos(a),.78,mz+.59*Math.sin(a)),V(mx+1.03*Math.cos(a),.34,mz+1.03*Math.sin(a)),.088);
  }

  // The pedestrian Helix Bridge curves out from the east promenade. Its
  // two oppositely wound stainless-steel lattices leave the deck visible.
  function bridgeSpine(u,y,z=0){
    const x=18.55+4.93*u;
    const approach=(1-Math.cos(u*tau))*.5;
    return V(x,y,coast(x)-.17+.96*approach+z);
  }
  for(let j=0;j<49;j++){
    const a=j/49,b=(j+1)/49,mid=(a+b)*.5;
    const p=bridgeSpine(a,.52),q=bridgeSpine(b,.52), d=q.clone().sub(p);
    const center=p.clone().lerp(q,.5), rot=-Math.atan2(d.z,d.x);
    box(stone,0x8b9292,center.x,center.y,center.z,d.length()+.005,.052,.34,rot);
    for(const side of [-1,1]){
      bar(metal,0x9aacab,bridgeSpine(a,.65,side*.162),bridgeSpine(b,.65,side*.162),.012);
      for(const [sense,offset] of [[1,0],[-1,.8]]){
        const ringPoint=(u)=>{
          const ang=sense*u*tau*2.14+offset+(side<0?Math.PI:0);
          return bridgeSpine(u,.726+.242*Math.sin(ang),.239*Math.cos(ang));
        };
        bar(sense>0?metal:stone,sense>0?0xc0cbd0:0x82989d,ringPoint(a),ringPoint(b),.016);
      }
    }
    if(j%12===0||j===48){
      disc(stone,0x727e7e,center.x,.24,center.z,.068,.56,.068);
      glow(center.x,.62,center.z+.17,0xafcdda);
      box(lit,0xafc7c6,center.x,.515,center.z+.182,.080,.011,.012,rot);
    }
  }

  // The Singapore Flyer appears beyond the museum. The twin rims, tension
  // spokes and individually suspended cabins preserve its open silhouette.
  const fx=20.75,fz=-3.25,fy=2.73,fr=1.91,turn=-.22;
  function wheelPoint(x,y,z){
    return V(fx+x*Math.cos(turn)+z*Math.sin(turn),fy+y,fz-x*Math.sin(turn)+z*Math.cos(turn));
  }
  box(stone,0x8d9999,fx,.34,fz,3.69,.19,1.30,turn);
  for(const s of [-1,1]){
    const hub=wheelPoint(0,0,s*.23);
    for(const dir of [-1,1])bar(metal,0xc5c6bd,hub,wheelPoint(dir*.88,-2.37,s*.48),.054);
    let prev=wheelPoint(fr,0,s*.12);
    for(let i=1;i<=72;i++){
      let a=i*tau/72, q=wheelPoint(fr*Math.cos(a),fr*Math.sin(a),s*.12);
      bar(metal,0xa4acae,prev,q,.022);prev=q;
    }
  }
  for(let i=0;i<28;i++){
    let a=i*tau/28, cab=wheelPoint(fr*Math.cos(a),fr*Math.sin(a),0);
    bar(metal,0x969e9b,wheelPoint(0,0,.13),cab,.008);
    box(metal,0x9daab1,cab.x,cab.y-.055,cab.z,.157,.102,.211,turn);
    box(lit,0xc4b59b,cab.x,cab.y-.045,cab.z+.102,.098,.035,.009,turn);
    if(i%2===0)glow(cab.x,cab.y,cab.z,0xfbaf9b);
  }
  // Gardens by the Bay on the inland side, with trellised Supertree crowns.
  for (const [gx,gz,scale] of [[5.5,-6.0,.85],[7.55,-7.35,1.1],[9.1,-5.9,.73],[11,-6.9,.98],[13.1,-8.8,.83],[14.4,-6.0,.70]]) {
    disc(stone,0x41624c,gx,.295,gz,.52*scale,.084,.52*scale);
    disc(stone,0x665547,gx,.25+.85*scale,gz,.115*scale,1.65*scale,.115*scale);
    const upper=.27+scale*2.15, radius=.66*scale;
    for(let s=0;s<14;s++){
      const a=s/14*tau,r=.075*scale;
      let lower=V(gx+r*Math.cos(a),.35,gz+r*Math.sin(a));
      let knot=V(gx+.17*scale*Math.cos(a+.30),upper-.64*scale,gz+.17*scale*Math.sin(a+.30));
      let tip=V(gx+radius*Math.cos(a+.58),upper,gz+radius*Math.sin(a+.58));
      bar(metal,0x73555d,lower,knot,.016*scale);bar(metal,0xa67271,knot,tip,.022*scale);
      let tip2=V(gx+radius*Math.cos(a+.58+tau/14),upper,gz+radius*Math.sin(a+.58+tau/14));
      bar(metal,0xa4677d,tip,tip2,.015*scale);
      if(s%3===0)glow(tip.x,tip.y,tip.z,0xda86b6);
    }
  }
  // Taxi roofs and brake lights give streets a different scale from the hotel.
  for(let n=0;n<39;n++){
    let x=-22.2+random()*44.4, z=(n%2===0?-4.22:-8.25)+(n%4>=2?.14:-.14);
    let carColor=[0x666e77,0xa6a8a6,0x885452,0x6984a1,0xc0a16a][n%5];
    box(metal,carColor,x,.297,z,.22,.079,.093);
    box(metal,0x5c6873,x,.344,z,.13,.044,.085);
    box(lit,n%4>=2?0xff765b:0xfce6b4,x+.111,.302,z,.01,.018,.058);
  }
  // Hulls use longitudinal stations, a tapered waterline and a curved bow.
  const boatGroups=[],boatUniforms=[];
  function boat(i,scale) {
    const group=new THREE.Group();
    group.name=i===1?'Harbour launch':'Singapore River bumboat';
    root.add(group);group.scale.setScalar(scale);
    const half=[[ -.91,.19],[-.81,.267],[-.48,.287],[.31,.283],[.66,.19],[.9,.058],[.965,.004]];
    const positions=[],indices=[];
    for(const [x,w] of half) {
      const lift=Math.pow(Math.max(0,x-.25),2)*.15;
      for(const [z,y] of [[-w,.162+lift],[-w*.85,.017],[-w*.49,-.057],[w*.49,-.057],[w*.85,.017],[w,.162+lift]]){
        positions.push(x,y,z);
      }
    }
    for(let k=0;k<half.length-1;k++)for(let c=0;c<6;c++){
      const a=k*6+c,b=k*6+(c+1)%6,d=a+6,e=b+6;
      indices.push(a,b,d,b,e,d);
    }
    for(let f=1;f<5;f++)indices.push(0,f+1,f,36,36+f,37+f);
    const h=new THREE.BufferGeometry();h.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));h.setIndex(indices);h.computeVertexNormals();
    part(h,silk,i===1?0xe2dfcc:0x763b2c,[0,0,0],[1,1,1],defaultRot,group);
    for(let k=1;k<half.length;k++){
      const a=half[k-1],b=half[k];
      for(const side of [-1,1]){
        bar(stone,0xf0c990,V(a[0],.162+Math.max(0,a[0]-.25)**2*.15,side*a[1]),V(b[0],.162+Math.max(0,b[0]-.25)**2*.15,side*b[1]),.018,group);
      }
    }
    box(stone,0xc6a877,-.111,.164,0,1.38,.045,.415,0,group);
    const bodyCol=i===1?0xdddace:0xac7841;
    box(stone,bodyCol,-.12,.303,0,1.04,.255,.403,0,group);
    for(let side of [-1,1])for(let k=0;k<5;k++){
      box(lit,[0xa57e57,0xe5bd83,0x9e8066,0xd1ad7e][(i+k)%4],-.54+k*.208,.325,side*.204,.164,.13,.012,0,group);
    }
    box(stone,i===1?0xe4e2d3:0xc07c45,-.12,.455,0,1.19,.047,.49,0,group);
    box(stone,i===1?0xc7c7b6:0x56716d,-.2,.489,0,.73,.025,.398,0,group);
    box(lit,0xff7453,.47,.253,.202,.035,.027,.017,0,group);
    box(lit,0x8ff7bd,.47,.253,-.202,.035,.027,.017,0,group);
    disc(stone,0xb1b8ac,.28,.61,0,.014,.252,.014,group);
    disc(lit,0xffedbc,.28,.742,0,.027,.027,.027,group);
    boatGroups.push(group);boatUniforms.push(new THREE.Vector4());
  }
  boat(0,1.06);boat(1,.80);boat(2,.70);

  const waterShape=rectangle(47.99,20.99,.72);
  const waterGeo=new THREE.ShapeGeometry(waterShape,16);waterGeo.rotateX(-Math.PI/2);
  // Project a reflected ray into slab volumes at the true tower and street
  // positions, following the sea reference's finite-facade water optics.
  const reflections=[
    ...[-11.9,-.65,10.48].map((x,i)=>({x,z:-.33-.0028*x*x,w:5.96,d:5.05,h:11.3,seed:60+i})),
    ...reflectBuildings.filter(b=>b.x< -12.5&&b.z> -8||b.x>18),
  ];
  const shapes=reflections.map(b=>new THREE.Vector4(b.x,b.z,b.w*.5,b.d*.5));
  const roofHeights=reflections.map(b=>b.h);
  const BL=shapes.length, LL=lightPositions.length;
  // Directional gravity and capillary bands use the sea project's
  // variance-normalised slope spectrum. Pixel-footprint filtering keeps the
  // short waves from sparkling into noise as the camera pulls back.
  const spectrum=[];
  for(let j=0;j<18;j++){
    const band=Math.floor(j/6), angle=-.30+(random()-.5)*[1.6,1.35,1.10][band];
    const length=[1.82,.66,.25][band]*(.70+.80*random());
    const k=tau/length, slope=[.047,.037,.025][band]*(.68+.65*random());
    const pitch=Math.round(Math.sqrt(5.6*k)*.62*144/tau)*tau/144;
    spectrum.push(new THREE.Vector4(k*Math.sin(angle),k*Math.cos(angle),slope,pitch));
  }
  // Radiance of floors and mullions is mipmapped before sampling with a
  // reflected ray. A rough patch sees many rooms at once, particularly far
  // from the camera. This prevents tiny rooms from turning into hard speckle.
  const roomAtlas=document.createElement('canvas');roomAtlas.width=256;roomAtlas.height=256;
  const painter=roomAtlas.getContext('2d');
  painter.fillStyle='#27333d';painter.fillRect(0,0,256,256);
  for(let row=0;row<22;row++)for(let col=0;col<13;col++){
    const warm=random(),power=random(),bank=.23*Math.cos(col*1.21)+.15*Math.sin(row*.62+Math.floor(col/3));
    const color=power+bank>.57
      ?(warm>.24?'#d1a16b':'#899ea3')
      :(warm>.45?'#2c3e4e':'#182d42');
    const x=col*256/13,y=row*256/22;
    painter.fillStyle=color;painter.fillRect(x+1,y+1.5,17.8,9.1);
    if(power>.52&&random()>.53){painter.fillStyle='#777571';painter.fillRect(x+1,y+1.5,5,9);}
  }
  for(const x of [3,64,129,194,250]){
    painter.fillStyle='#857762';painter.fillRect(x,0,4,256);
  }
  const facadeLight=new THREE.CanvasTexture(roomAtlas);
  facadeLight.wrapS=THREE.RepeatWrapping;facadeLight.colorSpace=THREE.NoColorSpace;
  const waterMat=new THREE.ShaderMaterial({
    uniforms:{
      time:tide,dusk:phase,facadeLight:{value:facadeLight},spectrum:{value:spectrum},blocks:{value:shapes},roof:{value:roofHeights},
      lamps:{value:lightPositions},boats:{value:boatUniforms}
    },
    vertexShader:`
      varying vec3 wp,localP;
      void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;localP=position+vec3(0.,.007,0.);gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`
      uniform float time,dusk;
      uniform sampler2D facadeLight;
      uniform vec4 spectrum[18];
      uniform vec4 blocks[${BL}],lamps[${LL}],boats[3];
      uniform float roof[${BL}];
      varying vec3 wp,localP;
      float hsh(vec2 p){return fract(sin(dot(p,vec2(43.91,17.736)))*3177.5);}
      float normWave(vec2 p, vec2 k,float speed,float offset) {
        return cos(dot(p,k)+speed*time+offset);
      }
      void main(){
        vec2 p=localP.xz;
        float loopTime=time*6.2831853/144.;
        float bend=sin(p.y*1.16+p.x*.63-loopTime*8.)+.55*sin(p.x*1.4+p.y*.19+loopTime*6.);
        p+=vec2(.48*sin(p.y*.74+p.x*.31+loopTime*4.)+.62*sin(p.y*.56-p.x*.24-loopTime*3.),.22*bend);
        float lightPatch=.91+.18*sin(p.x*.46+p.y*.26)+.13*sin(p.x*.69-p.y*.43);
        vec2 slope=vec2(0.),footprint=fwidth(p);
        for(int j=0;j<18;j++){
          vec4 g=spectrum[j];
          float resolved=1.-smoothstep(.85,3.14,dot(abs(g.xy),footprint));
          float offset=float(j)*7.838+bend*(.17+float(j)*.030);
          slope+=normalize(g.xy)*g.z*resolved*normWave(p,g.xy,-g.w,offset);
        }
        slope*=lightPatch; p=localP.xz;
        float foam=0.;
        for(int i=0;i<3;i++){
          vec2 delta=p-boats[i].xy, axis=boats[i].zw;
          vec2 local=vec2(dot(delta,axis),dot(delta,vec2(-axis.y,axis.x)));
          float stern=-local.x-.50;
          float envelope=smoothstep(-.1,.20,stern)*(1.-smoothstep(1.25,3.85,stern));
          float arms=exp(-pow((abs(local.y)-(.15+.26*stern))/(.063+.035*max(stern,0.)),2.));
          float phase=stern*20.-abs(local.y)*8.+bend*1.5;
          slope.y+=arms*envelope*.15*sin(phase);slope.x+=arms*envelope*.066*cos(phase);
          foam+=envelope*(arms*.18+exp(-local.y*local.y/(.023+max(0.,stern)*.045))*.13)
                              *(.66+.34*sin(phase));
        }
        vec3 N=normalize(vec3(-slope.x,1.,-slope.y)),V=normalize(cameraPosition-wp);
        vec3 R=reflect(-V,N);R.y=max(.016,R.y);
        vec3 sun=normalize(vec3(-.51,.19,-.84));
        float e=clamp(R.y,0.,1.);
        float towardSun=pow(max(0.,dot(normalize(R.xz),normalize(sun.xz))),2.);
        vec3 horizon=mix(vec3(.39,.33,.39),vec3(.95,.51,.29),towardSun);
        vec3 env=mix(horizon,vec3(.09,.17,.30),smoothstep(.0,.70,e));
        env*=mix(1.07,.70,dusk);
        vec2 inverseRay=1./(sign(R.xz)*max(abs(R.xz),vec2(.0001))+vec2(.000001));
        float hit=1.e4, bulk=0.; int closest=-1;
        for(int i=0;i<${BL};i++){
          vec2 dist=blocks[i].xy-p;
          vec2 ta=(dist-blocks[i].zw)*inverseRay,tb=(dist+blocks[i].zw)*inverseRay;
          vec2 entry=min(ta,tb),leave=max(ta,tb);
          float at=max(entry.x,entry.y);
          if(at>0. && at<min(min(leave.x,leave.y),hit) && at*R.y<roof[i]){
            hit=at;closest=i;bulk=min(min(leave.x,leave.y),roof[i]/R.y)-at;
          }
        }
        if(closest>=0){
          vec3 pos=localP+R*hit;vec4 block=blocks[closest];
          vec2 side=abs((pos.xz-block.xy)/block.zw);
          float horizontal=side.x>side.y?(pos.z-block.y)/(block.w*2.):(pos.x-block.x)/(block.z*2.);
          vec2 page=vec2(horizontal+.5+float(closest)*.13,pos.y/roof[closest]);
          // A finite cone is projected on the facade. The explicitly bounded
          // mip avoids unstable derivatives where rays miss adjacent blocks.
          float cone=clamp(2.45+.065*hit,2.45,4.05);
          vec3 radiance=mix(textureLod(facadeLight,page,cone).rgb,
                            textureLod(facadeLight,page,cone+1.8).rgb,.59);
          float skyExposure=.60+.24*smoothstep(0.,roof[closest],pos.y);
          radiance=pow(radiance,vec3(1.25))*skyExposure*(.81+.25*dusk);
          float edge=smoothstep(.03,.20+hit*.12,bulk);
          env=mix(env,radiance,.77*edge);
        }
        float NV=clamp(dot(N,V),0.,1.);
        float fres=.052+.948*pow(1.-NV,5.);
        vec3 outc=mix(vec3(.013,.050,.069)*(.86+.14*N.z),env,clamp(.115+fres,0.,1.));
        vec3 glint=vec3(1.0,.54,.27)*pow(max(dot(R,sun),0.),215.)*.56;
        outc+=glint;
        // Perspective-correct, wave-broken streaks under each quay lantern.
        for(int i=0;i<${LL};i++){
          vec3 delta=lamps[i].xyz-localP;float distanceToLamp=length(delta);
          vec3 L=delta/distanceToLamp;
          float g=max(dot(R,L),0.);
          outc+=vec3(.95,.57,.28)*pow(g,142.)*(.20+.36*dusk)/(1.+distanceToLamp*distanceToLamp*.17);
        }
        outc+=foam*vec3(.31,.43,.43);
        gl_FragColor=vec4(outc,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const water=new THREE.Mesh(waterGeo,waterMat);water.name='Bay surface with rippled city reflections';water.position.y=.007;root.add(water);

  // Small optical blooms are drawn in a single batch without extra lights.
  const pointGeo=new THREE.BufferGeometry();
  pointGeo.setAttribute('position',new THREE.Float32BufferAttribute(haloPositions,3));
  pointGeo.setAttribute('color',new THREE.Float32BufferAttribute(haloColors,3));
  const dotsMat=new THREE.ShaderMaterial({
    vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{dusk:phase},
    vertexShader:`varying vec3 c;void main(){c=color;vec4 mv=modelViewMatrix*vec4(position,1.);
      gl_PointSize=clamp(365./max(1.,-mv.z),3.,20.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform float dusk;varying vec3 c;void main(){
      float r=length(gl_PointCoord-.5)*2.;if(r>=1.)discard;
      float bloom=exp(-r*r*9.)*.13+exp(-r*r*60.)*.48;gl_FragColor=vec4(c,bloom*(.46+.54*dusk));
      #include <colorspace_fragment>
    }`
  });
  const halos=new THREE.Points(pointGeo,dotsMat);halos.name='Waterfront lantern halos';root.add(halos);

  // Draw repeated details as instances. Custom pieces such as museum petals
  // use the same path, keeping all static transforms off the animation loop.
  for(const [target,groups] of buffers)for(const [mat,geometries] of groups)for(const [geo,items] of geometries){
    const mesh=new THREE.InstancedMesh(geo,mat,items.length);
    items.forEach(([matrix,color],j)=>{mesh.setMatrixAt(j,matrix);mesh.setColorAt(j,color);});
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
    // MeshStandardMaterial takes vertex colors from geometry as well as instance
    // tint; providing neutral white keeps all primitives visible on every GPU.
    if(!geo.hasAttribute('color')){
      const c=new Float32Array(geo.getAttribute('position').count*3);c.fill(1);
      geo.setAttribute('color',new THREE.BufferAttribute(c,3));
    }
    mesh.castShadow=target===root&&mat!==lit;mesh.receiveShadow=mat!==lit;
    mesh.computeBoundingSphere();target.add(mesh);
  }
  const tracks=[
    {cx:-4.1,cz:7.17,rx:11.95,r:.99,period:72,phase:.13},
    {cx:13.75,cz:8.25,rx:6.65,r:.80,period:48,phase:.70},
    {cx:-13.2,cz:8.83,rx:7.53,r:.79,period:72,phase:.12}
  ];
  function update(t,dusk){
    tide.value=t%144;phase.value=dusk;
    for(let i=0;i<boatGroups.length;i++) {
      // Constant-speed routes with tangent-matched straights and turning
      // circles keep each vessel on its own clear reach of the waterfront.
      const b=tracks[i], h=b.rx-b.r, turn=Math.PI*b.r, perimeter=4*h+2*turn;
      const d=((t/b.period+b.phase)%1)*perimeter;
      let x,z,vx,vz;
      if(d<2*h){
        x=b.cx-h+d;z=b.cz+b.r;vx=1;vz=0;
      }else if(d<2*h+turn){
        const a=(d-2*h)/b.r;vx=Math.cos(a);vz=-Math.sin(a);
        x=b.cx+h-b.r*vz;z=b.cz+b.r*vx;
      }else if(d<4*h+turn){
        x=b.cx+h-(d-2*h-turn);z=b.cz-b.r;vx=-1;vz=0;
      }else{
        const a=(d-4*h-turn)/b.r;vx=-Math.cos(a);vz=Math.sin(a);
        x=b.cx-h-b.r*vz;z=b.cz+b.r*vx;
      }
      const group=boatGroups[i];
      group.position.set(x,.035+.015*Math.sin(t*tau/3.6+i),z);
      group.rotation.set(Math.sin(t*tau/4+i)*.019,-Math.atan2(vz,vx),Math.cos(t*tau/3.6+i)*.014,'YXZ');
      boatUniforms[i].set(x,z,vx,vz);
    }
  }
  update(0,.55);
  return {update};
}
