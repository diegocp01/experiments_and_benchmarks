import * as THREE from './vendor/three.module.js';

const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const q = clamp((x-a)/(b-a)); return q*q*(3-2*q); };
function rng(seed) {
  return () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
}
function noise(x, y, seed = 0) {
  function hash(a,b) {
    let n = Math.imul(a,374761393) + Math.imul(b,668265263) + seed;
    n = Math.imul(n ^ (n >>> 13),1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  const a=Math.floor(x), b=Math.floor(y), u=smooth(0,1,x-a), v=smooth(0,1,y-b);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(a,b),hash(a+1,b),u),THREE.MathUtils.lerp(hash(a,b+1),hash(a+1,b+1),u),v);
}
function canvasMap(w,h,draw,repeat=false) {
  const canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4;
  if(repeat) map.wrapS=map.wrapT=THREE.RepeatWrapping;
  return map;
}

// A continuous soil profile. The broad bands meander while smaller mineral
// lenses and inclusions follow the bedding planes.
function stratumMap() {
  return canvasMap(1536,384,(ctx,w,h)=>{
    const image=ctx.createImageData(w,h), data=image.data, random=rng(71012);
    const knots=[
      [0,[69,59,46]],[.09,[83,66,46]],[.115,[113,92,67]],[.145,[99,76,52]],
      [.30,[126,91,60]],[.35,[140,108,77]],[.385,[106,81,64]],[.41,[115,83,57]],
      [.56,[105,77,57]],[.605,[147,124,96]],[.63,[111,101,87]],[.67,[86,82,73]],
      [.755,[72,70,68]],[.80,[106,99,87]],[.83,[83,82,79]],[1,[57,61,62]]
    ];
    for(let x=0;x<w;x++) {
      const u=x/w;
      const wobble=.034*Math.sin(u*13.1+.7)+.021*Math.cos(u*24.8)+.009*Math.sin(u*80);
      for(let y=0;y<h;y++) {
        const v=y/h;
        const field=v+wobble*(.3+.7*Math.sin(v*2.7))+.012*(noise(x/65,y/31)-.5);
        let j=0; while(j<knots.length-2 && field>knots[j+1][0]) j++;
        const q=smooth(knots[j][0],knots[j+1][0],field);
        const grain=(random()-.5)*22+(noise(x/24,y/11,321)-.5)*20+(noise(x/110,y/3.5)-.5)*13;
        const idx=(y*w+x)*4;
        for(let k=0;k<3;k++) data[idx+k]=knots[j][1][k]*(1-q)+knots[j+1][1][k]*q+grain;
        data[idx+3]=255;
      }
    }
    ctx.putImageData(image,0,0);
    for(let i=0;i<4200;i++){
      const x=random()*w,y=random()*h,r=.45+random()**3*5.4*(.35+y/h);
      ctx.save();ctx.translate(x,y);ctx.rotate((random()-.5)*.9);
      ctx.fillStyle=random()>.5?'rgba(211,196,162,.24)':'rgba(20,21,20,.34)';
      ctx.beginPath();ctx.moveTo(-r,.1*r);ctx.lineTo(-.48*r,-.55*r);ctx.lineTo(.28*r,-.43*r);
      ctx.lineTo(r,.04*r);ctx.lineTo(.55*r,.52*r);ctx.lineTo(-.5*r,.41*r);ctx.fill();ctx.restore();
    }
  });
}
function aggregateMap(kind) {
  return canvasMap(512,512,(ctx,w,h)=>{
    const random=rng(kind==='road'?851:521), soil=kind==='soil', stone=kind==='paver';
    const px=ctx.createImageData(w,h);
    const base=soil?[124,105,80]:stone?[130,127,112]:[66,69,69];
    for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
      const n=(random()-.5)*(soil?27:19)+(noise(x/43,y/43)-.5)*(soil?21:9)+(noise(x/9,y/9)-.5)*9;
      const j=4*(y*w+x);
      for(let k=0;k<3;k++) px.data[j+k]=base[k]+n;
      px.data[j+3]=255;
    }
    ctx.putImageData(px,0,0);
    if(soil){
      for(let i=0;i<5500;i++) {
        const x=random()*w,y=random()*h,r=.3+2*random()**4;
        ctx.fillStyle=random()<.5?'rgba(226,207,163,.32)':'rgba(46,37,30,.3)';
        ctx.fillRect(x,y,r*1.5,r);
      }
      // Paired track marks from machinery traversing the gravel.
      for(let i=0;i<4;i++){
        ctx.save();ctx.translate(random()*w,random()*h);ctx.rotate(random()*Math.PI);
        for(let j=-70;j<70;j++)for(const side of [-1,1]){
          ctx.fillStyle='rgba(45,40,31,'+(.025+.06*random())+')';
          ctx.fillRect(j*5,side*12,2,6);
        }
        ctx.restore();
      }
    }else if(stone){
      for(let j=0;j<8;j++) {
        ctx.fillStyle='#635f52';ctx.fillRect(0,j*64,w,2);
        for(let i=-1;i<5;i++)ctx.fillRect(i*128+(j%2)*64,j*64,2,64);
      }
    }else{
      for(let i=0;i<9;i++) {
        let x=random()*w,y=random()*h;ctx.beginPath();ctx.moveTo(x,y);
        for(let j=0;j<5+random()*12;j++){x+=random()*8;y+=(random()-.5)*12;ctx.lineTo(x,y);}
        ctx.strokeStyle='rgba(21,23,23,.32)';ctx.lineWidth=.8;ctx.stroke();
      }
    }
  },true);
}

export function createSite(scene) {
  const random=rng(29385);
  const site=new THREE.Group(), active=new THREE.Group(), finish=new THREE.Group();
  scene.add(site);site.add(active,finish);
  const boxGeom=new THREE.BoxGeometry(1,1,1);
  const cylinder=new THREE.CylinderGeometry(1,1,1,12);
  const batch=new Map(), dummy=new THREE.Object3D();
  const material=(color,roughness=.85,extra={})=>new THREE.MeshStandardMaterial({color,roughness,...extra});
  const palette={
    curb:material(0xbebaae), concrete:material(0x9b9b8e), steel:material(0x778380,.49,{metalness:.56}),
    iron:material(0x363c3d,.62,{metalness:.48}), paint:material(0xd6cbb2),
    ochre:material(0xcf9441), timber:material(0x946b46), blue:material(0x596e71),
    clay:material(0x875942), dark:material(0x393932), white:material(0xe2dfcf),
    orange:material(0xe55b27), grass:material(0x5a6546)
  };
  const vec=(a)=>new THREE.Vector3(...a);
  function item(group,geo,mat,p,s,quat=null,col=null) {
    const key=group.uuid+geo.uuid+mat.uuid;
    if(!batch.has(key))batch.set(key,{group,geo,mat,matrices:[],colors:[]});
    dummy.position.set(...p);dummy.scale.set(...s);dummy.quaternion.identity();if(quat)dummy.quaternion.copy(quat);
    dummy.updateMatrix();const set=batch.get(key);set.matrices.push(dummy.matrix.clone());set.colors.push(col);
  }
  function box(group,mat,x,y,z,w,h,d) {item(group,boxGeom,mat,[x,y,z],[w,h,d]);}
  function rod(group,mat,a,b,r) {
    const A=vec(a),B=vec(b),mid=A.clone().lerp(B,.5),diff=B.sub(A);
    item(group,cylinder,mat,mid.toArray(),[r,diff.length(),r],new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),diff.normalize()));
  }
  function mesh(group,geo,mat) {const m=new THREE.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;group.add(m);return m;}
  const soilMap=aggregateMap('soil'),roadMap=aggregateMap('road'),paveMap=aggregateMap('paver');
  const dirt=material(0xffffff,.98,{map:soilMap,bumpMap:soilMap,bumpScale:.045});
  const road=material(0xffffff,.92,{map:roadMap,bumpMap:roadMap,bumpScale:.012});
  const pave=material(0xffffff,.9,{map:paveMap,bumpMap:paveMap,bumpScale:.015});
  function pad(group,mat,x0,x1,z0,z1,y,tile) {
    const g=new THREE.PlaneGeometry(x1-x0,z1-z0);g.rotateX(-Math.PI/2);
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(x1-x0)/tile,uv.getY(i)*(z1-z0)/tile);
    const m=mesh(group,g,mat);m.position.set((x1+x0)/2,y,(z1+z0)/2);m.castShadow=false;return m;
  }

  const profile=stratumMap();
  const edgeMaterial=material(0xffffff,.97,{map:profile,bumpMap:profile,bumpScale:.042,side:THREE.DoubleSide,vertexColors:true});
  const underside=[];
  const corners=[[-11.5,-9.5],[11.5,-9.5],[11.5,9.5],[-11.5,9.5]];
  const rockGeometry=new THREE.DodecahedronGeometry(1,0),rockMat=material(0xffffff,.98);
  for(let side=0;side<4;side++) {
    const [x0,z0]=corners[side], [x1,z1]=corners[(side+1)%4];
    const len=Math.hypot(x1-x0,z1-z0), n=Math.ceil(len*2.9),ny=16;
    const normal=[(z1-z0)/len, -(x1-x0)/len],positions=[],colors=[],uv=[],indices=[];
    for(let j=0;j<=ny;j++)for(let i=0;i<=n;i++){
      const s=i/n,v=j/ny,x=x0+(x1-x0)*s,z=z0+(z1-z0)*s;
      const inner=Math.sin(s*Math.PI)**.3;
      const chips=v**4*(.12+.085*Math.sin(i*2.11+.8)+.12*noise(i*.4,side+14));
      const chisel=inner*v*.06*(noise(i+71,j+8)-.5)-chips*inner;
      positions.push(x+normal[0]*chisel,-4.65*v+v**4*inner*(.20*Math.sin(s*12+side)+.18*noise(i*.55,side)),z+normal[1]*chisel);
      if(j===ny && i<n)underside.push(...positions.slice(-3));
      const tone=1-(v**5)*.24-random()*.045;colors.push(tone,tone,tone);
      uv.push(side%2===0?s:1-s,1-v);
      const k=j*(n+1)+i;
      if(j<ny&&i<n)indices.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    mesh(site,g,edgeMaterial);
    for(let j=0;j<Math.floor(len*3.7);j++){
      const s=.015+.97*random(),y=-.28-random()*4.02;
      const x=x0+(x1-x0)*s,z=z0+(z1-z0)*s,r=.018+random()**3*.135;
      const color=new THREE.Color().setHSL(.068+random()*.032,.05+random()*.20,.12+random()*.19,THREE.SRGBColorSpace);
      const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(random()*.5,random()*2,random()*.65));
      item(site,rockGeometry,rockMat,[x-normal[0]*.036,y,z-normal[1]*.036],[r*1.63,r*.50,r],q,color);
    }
  }
  const bottom=new THREE.BufferGeometry(),bi=[],count=underside.length/3;
  underside.push(0,-4.68,0);
  for(let i=0;i<count;i++)bi.push(count,i,(i+1)%count);
  bottom.setAttribute('position',new THREE.Float32BufferAttribute(underside,3));bottom.setIndex(bi);bottom.computeVertexNormals();
  mesh(site,bottom,material(0x3b3c3b,.98,{side:THREE.DoubleSide}));

  // Four strips make a real hole. The dynamically terraced cut occupies it.
  const px=7.30,pz=6.20;
  pad(site,dirt,-11.5,-px,-9.5,9.5,0,7);
  pad(site,dirt,px,11.5,-9.5,9.5,0,7);
  pad(site,dirt,-px,px,-9.5,-pz,0,7);
  pad(site,dirt,-px,px,pz,9.5,0,7);
  const pitPositions=[], pitUV=[],indices=[],pitDeep=[],pitFill=[];
  const rings=[
    [7.30,6.20,0,0],[7.08,5.98,-.85,0],[6.85,5.75,-.91,0],
    [6.72,5.62,-1.78,0],[6.50,5.40,-1.82,0],[6.25,5.15,-3,-.015],
    [5.98,4.98,-3,-.015],[5.97,4.97,-3,-3]
  ];
  // Separate ledges from banks so the rim of each lift catches raking light.
  function bankVertex(side,step,level) {
    const [rx,rz,dep,end]=rings[level],q=step/36;
    const corners=[[-rx,-rz],[rx,-rz],[rx,rz],[-rx,rz]];
    const a=corners[side],b=corners[(side+1)%4];
    const strength=Math.sin(Math.PI*q)*Math.sin(Math.PI*level/5);
    const rag=level>0&&level<5?strength*(.12*Math.sin(q*35+side*5)+.14*(noise(q*19,level+side*5)-.5)):0;
    let x=a[0]+q*(b[0]-a[0]),z=a[1]+q*(b[1]-a[1]);
    if(side%2===0)z+=rag;else x+=rag;
    const depth=dep+(level>0&&level<5?rag*.55:0);
    const index=pitDeep.length;
    pitPositions.push(x,0,z);pitDeep.push(depth);pitFill.push(end);
    pitUV.push(x/7,-z/7);
    return index;
  }
  for(let level=0;level<rings.length-1;level++)for(let side=0;side<4;side++){
    for(let j=0;j<=36;j++){
      const u=bankVertex(side,j,level), d=bankVertex(side,j,level+1);
      if(j>0)indices.push(u-2,d-2,u,u,d-2,d);
    }
  }
  const center=pitDeep.length;pitPositions.push(0,0,0);pitDeep.push(-3);pitFill.push(-3);pitUV.push(0,0);
  for(let side=0;side<4;side++)for(let j=0;j<36;j++)
    indices.push(center,bankVertex(side,j+1,7),bankVertex(side,j,7));
  const pitGeo=new THREE.BufferGeometry();
  pitGeo.setAttribute('position',new THREE.Float32BufferAttribute(pitPositions,3));pitGeo.setAttribute('uv',new THREE.Float32BufferAttribute(pitUV,2));pitGeo.setIndex(indices);pitGeo.computeVertexNormals();
  const pitMat=dirt.clone();pitMat.side=THREE.DoubleSide;pitMat.bumpMap=null;
  pitMat.onBeforeCompile=(shader)=>{
    shader.vertexShader='varying vec3 vEarthPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvEarthPosition=position;');
    shader.fragmentShader='varying vec3 vEarthPosition;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 n=abs(normalize(cross(dFdx(vEarthPosition),dFdy(vEarthPosition))));
      vec3 blend=pow(n,vec3(4.)); blend/=max(dot(blend,vec3(1.)),.001);
      vec3 texel=texture2D(map,vEarthPosition.zy/5.1).rgb*blend.x
                 +texture2D(map,vec2(vEarthPosition.x,-vEarthPosition.z)/7.).rgb*blend.y
                 +texture2D(map,vEarthPosition.xy/5.1).rgb*blend.z;
      float bed=sin(vEarthPosition.y*19.+.92*sin(vEarthPosition.x*2.2+vEarthPosition.z*.8)+.6*sin(vEarthPosition.z*3.5));
      float seam=smoothstep(.47,1.,bed)*.14*(1.-blend.y);
      float damp=clamp(-vEarthPosition.y/4.,0.,1.);
      diffuseColor.rgb*=texel*mix(vec3(1.),vec3(.69,.57,.46),damp)*(1.-seam);
    `);
  };
  const pitMesh=mesh(site,pitGeo,pitMat);
  // Temporary haul ramp along the west wall, removed with the last spoil.
  const rampGeo=new THREE.BufferGeometry(),rampP=[],rampUV=[],rampI=[],rampWeight=[];
  for(let j=0;j<=18;j++){
    const q=j/18,z=6.18-q*9.08;
    for(const [dx,bank] of [[-1.30,1],[-.88,0],[.88,0],[1.30,1]]){
      const offset=bank?Math.sign(dx)*(.9+(1-q)*1.20):dx;
      rampP.push(-6+offset,.003,z);rampUV.push(offset/5,z/5);rampWeight.push(bank?1:q);
    }
    if(j<18)for(let k=0;k<3;k++){const a=j*4+k;rampI.push(a,a+1,a+4,a+1,a+5,a+4);}
  }
  rampGeo.setAttribute('position',new THREE.Float32BufferAttribute(rampP,3));rampGeo.setAttribute('uv',new THREE.Float32BufferAttribute(rampUV,2));rampGeo.setIndex(rampI);rampGeo.computeVertexNormals();
  const ramp=mesh(site,rampGeo,pitMat);
  const trackGroup=new THREE.Group(),floorTracks=new THREE.Group();site.add(trackGroup);site.add(floorTracks);
  const wheelTrack=canvasMap(128,128,(c,w,h)=>{
    c.clearRect(0,0,w,h);const prng=rng(3382);
    const rut=c.createLinearGradient(0,0,w,0);rut.addColorStop(0,'rgba(76,61,42,0)');rut.addColorStop(.16,'rgba(76,61,42,.22)');rut.addColorStop(.84,'rgba(76,61,42,.22)');rut.addColorStop(1,'rgba(76,61,42,0)');c.fillStyle=rut;c.fillRect(0,0,w,h);
    for(let j=-1;j<9;j++)for(const side of [-1,1]){
      const x=64+side*21+prng()*3,y=j*16;
      c.fillStyle='rgba(38,29,18,'+(.4+prng()*.35)+')';c.beginPath();c.moveTo(x-17,y+5*side);c.lineTo(x+15,y-5*side);c.lineTo(x+15,y+7-5*side);c.lineTo(x-17,y+7+5*side);c.fill();
    }
    for(let i=0;i<2100;i++){c.clearRect(prng()*w,prng()*h,1+prng()*3,1+prng()*2);}
  },true);
  const rubber=material(0x81715c,.99,{map:wheelTrack,transparent:true,opacity:.43,depthWrite:false});
  function skid(group,points,gauge,width){
    const curve=new THREE.CatmullRomCurve3(points.map(vec)),pos=[],uv=[],idx=[];
    const length=curve.getLength(), n=Math.ceil(length*5);
    for(const side of [-1,1]){
      const start=pos.length/3;
      for(let i=0;i<=n;i++){
        const q=i/n,p=curve.getPointAt(q),tan=curve.getTangentAt(q),nx=-tan.z,nz=tan.x;
        for(const edge of [-1,1]){
          const d=gauge*.5*side+width*.5*edge;
          pos.push(p.x+nx*d,.019,p.z+nz*d);uv.push((edge+1)*.5,q*length/.86);
        }
        if(i<n){const k=start+2*i;idx.push(k,k+2,k+1,k+1,k+2,k+3);}
      }
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const m=mesh(group,g,rubber);m.castShadow=false;
  }
  rubber.side=THREE.DoubleSide;
  skid(trackGroup,[[-8.0,0,7.03],[-8.18,0,4.55],[-8.18,0,-.65],[-8.14,0,-4.44]],.67,.21);
  skid(trackGroup,[[10.7,0,5.9],[9.47,0,5.68],[8.57,0,3.72],[8.46,0,-3.28],[7.72,0,-5.87]],.71,.22);
  skid(trackGroup,[[-7.9,0,6.94],[-7.1,0,6.58],[-5.7,0,6.55],[-2.1,0,6.58],[.3,0,6.63]],.53,.18);
  skid(floorTracks,[[-5.9,0,-2.94],[-4.85,0,-3.02],[-3.66,0,-2.55],[-1.55,0,-1.2],[.44,0,.86]],.76,.28);
  skid(floorTracks,[[-4.5,0,-2.8],[-3.55,0,-3.41],[-2.52,0,-3.54],[-.4,0,-2.44],[1.45,0,-1.48]],.76,.28);

  // Narrow urban streets and raised curbs. End faces expose utilities
  // at their true depths below each street.
  const cut=material(0x393b3a);
  box(site,cut,0,-.065,8.52,23,.15,1.96);pad(site,road,-11.5,11.5,7.54,9.5,.014,3.4);
  box(site,cut,-10.52,-.065,-.98,1.96,.15,17.04);pad(site,road,-11.5,-9.54,-9.5,7.54,.016,3.4);
  pad(site,pave,-9.54,11.5,7.02,7.54,.083,3);
  pad(site,pave,-9.54,-9.02,-9.5,7.04,.083,3);
  for(let x=-9.5;x<11.46;x+=.54)box(site,palette.curb,Math.min(x+.265,11.42),.055,7.54,Math.min(.527,11.5-x),.11,.12);
  for(let z=-9.45;z<7.5;z+=.54)box(site,palette.curb,-9.54,.055,z+.26,.12,.11,.522);
  const lineMat=material(0xc8c4a9);
  for(let x=-7.6;x<11.2;x+=2.15)box(site,lineMat,x,.020,8.52,.86,.008,.038);
  for(let z=-8.8;z<6.5;z+=2.15)box(site,lineMat,-10.53,.022,z,.038,.008,.86);
  for(let z=7.7;z<9.5;z+=.25)box(site,palette.paint,-8.93,.023,z,.56,.008,.114);
  for(let x=-11.35;x<-9.58;x+=.25)box(site,palette.paint,x,.024,6.92,.114,.008,.56);
  const manhole=material(0x474947,.65,{metalness:.44});
  for(const [x,z] of [[-4.25,8.91],[8.25,8.17],[-10.15,-3]]) {
    item(site,cylinder,manhole,[x,.024,z],[.18,.016,.18]);
    for(let i=-2;i<=2;i++)box(site,palette.iron,x,.036,z+i*.045,.225-Math.abs(i)*.025,.009,.014);
  }
  for(const x of [-6.3,2.4,9.2]) {
    box(site,palette.iron,x,.022,7.68,.36,.02,.18);
    for(let i=0;i<6;i++)box(site,palette.steel,x-.14+i*.055,.035,7.68,.012,.008,.16);
  }
  function pipeEnd(x,y,z,axis,r){
    const dir=vec(axis),base=new THREE.Vector3(x,y,z);
    function disk(radius,lo,hi,mat){
      const a=base.clone().addScaledVector(dir,lo),b=base.clone().addScaledVector(dir,hi);
      rod(site,mat,a.toArray(),b.toArray(),radius);
    }
    disk(r*1.23,-.026,.022,palette.concrete);disk(r,.022,.045,palette.iron);disk(r*.76,.045,.049,cut);
    disk(r*.58,.049,.052,material(0x181d1c));
  }
  for(const sz of [-1,1]) {
    pipeEnd(-10.37,-1.05,sz*9.5,[0,0,sz],.26);
    pipeEnd(-9.82,-.64,sz*9.5,[0,0,sz],.087);
    pipeEnd(-9.59,-.68,sz*9.5,[0,0,sz],.074);
  }
  for(const sx of [-1,1]){
    pipeEnd(sx*11.5,-.92,8.44,[sx,0,0],.23);
    pipeEnd(sx*11.5,-.54,7.95,[sx,0,0],.10);
  }

  const survey=new THREE.Group();site.add(survey);
  const pink=material(0xe67e57),peg=material(0xbe9469);
  for(const [x,z] of [[-7.65,-6.49],[-7.65,6.48],[7.63,-6.46],[7.63,6.47]]){
    box(survey,peg,x,.135,z,.045,.27,.045);
    box(survey,pink,x+.064,.246,z,.13,.062,.017);
    box(survey,palette.paint,x,.013,z,.48,.008,.021);
    box(survey,palette.paint,x,.013,z,.021,.008,.48);
  }
  const wireMap=canvasMap(128,128,(c,w,h)=>{
    c.clearRect(0,0,w,h);c.lineWidth=4.2;c.strokeStyle='#9daba9';
    for(let i=-2;i<3;i++)for(const slope of [-1,1]){
      c.beginPath();c.moveTo(i*w,0);c.lineTo(i*w+slope*w,h);c.stroke();
    }
  },true);
  const fenceMat=material(0xc4c7be,.66,{map:wireMap,alphaTest:.38,side:THREE.DoubleSide,metalness:.42});
  function fence(a,b) {
    const A=vec(a),B=vec(b),span=B.clone().sub(A),len=span.length(),unit=span.clone().normalize();
    const n=Math.ceil(len/1.85);
    const fenceY=.76;
    for(let i=0;i<=n;i++){
      const p=A.clone().addScaledVector(unit,len*i/n);
      rod(active,palette.steel,[p.x,0,p.z],[p.x,fenceY+.05,p.z],.023);
      box(active,palette.concrete,p.x,.045,p.z,.29,.09,.23);
    }
    rod(active,palette.steel,[A.x,fenceY,A.z],[B.x,fenceY,B.z],.021);
    rod(active,palette.steel,[A.x,.11,A.z],[B.x,.11,B.z],.014);
    const pos=[A.x,.1,A.z,B.x,.1,B.z,B.x,fenceY,B.z,A.x,fenceY,A.z];
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,len/.12,0,len/.12,5.5,0,5.5],2));geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();
    const m=mesh(active,geo,fenceMat);m.castShadow=false;
  }
  fence([-6.8,0,6.97],[11.11,0,6.97]);fence([11.12,0,6.97],[11.12,0,-9.18]);
  fence([11.12,0,-9.18],[-8.94,0,-9.18]);fence([-8.94,0,-9.18],[-8.94,0,5.70]);
  const cabin=material(0xe1dcd0), corrugated=material(0xb8b8a9);
  const cabinWindow=material(0x465f69,.20,{metalness:.6});
  function fieldOffice(x,z,w,d) {
    box(active,palette.concrete,x,.105,z,w+.12,.21,d+.12);
    box(active,cabin,x,.74,z,w,1.08,d);
    box(active,palette.iron,x,.235,z,w+.03,.08,d+.03);
    box(active,corrugated,x,1.30,z,w+.13,.09,d+.13);
    for(let i=0;i<w/.13;i++)box(active,palette.curb,x-w/2+.07+i*.13,1.36,z,.033,.027,d+.11);
    const front=z+d/2+.017;
    for(const xx of [x-w*.28,x+w*.05]){
      box(active,palette.white,xx,.85,front,.65,.45,.025);
      box(active,cabinWindow,xx,.855,front+.02,.58,.37,.018);
      box(active,palette.steel,xx,.855,front+.037,.023,.38,.018);
    }
    box(active,palette.steel,x+w*.36,.69,front,.48,.89,.045);
    box(active,cabinWindow,x+w*.36,.905,front+.032,.31,.30,.018);
    box(active,palette.iron,x+w*.36+.165,.61,front+.039,.042,.025,.018);
    for(let j=0;j<2;j++)box(active,palette.concrete,x+w*.36,.04+.05*j,front+.28-j*.12,.61,.08+.10*j,.28);
    box(active,palette.concrete,x-w*.21,1.46,z,.62,.21,.45);
    for(let i=0;i<6;i++)box(active,palette.iron,x-w*.21-.23+i*.087,1.572,z,.035,.012,.31);
  }
  fieldOffice(8.31,-7.83,4.05,1.66);
  // Bundled reinforcing bar, stacked forms, and a corrugated job box.
  for(let i=0;i<10;i++)for(let j=0;j<2;j++) {
    const x=.95+i*.093,z=-7.63;
    rod(active,palette.iron,[x,.115+.073*j,z-1.0],[x,.115+.073*j,z+1.03+random()*.14],.033);
  }
  for(let j=0;j<6;j++)for(let i=0;i<3;i++)box(active,palette.timber,3.04,j*.044+.045,-7.9+i*.17,1.9,.041,.15);
  box(active,palette.blue,-1.62,.48,-8.11,2.85,.88,1.05);
  for(let j=0;j<22;j++)box(active,palette.steel,-2.95+j*.129,.48,-7.568,.017,.79,.018);
  box(active,palette.steel,-1.62,.935,-8.11,2.89,.045,1.08);
  const soilPile=new THREE.Group();active.add(soilPile);
  const pileGeo=new THREE.SphereGeometry(1,23,10,0,Math.PI*2,0,Math.PI/2);
  const pp=pileGeo.attributes.position;
  for(let i=0;i<pp.count;i++) {
    const x=pp.getX(i), y=pp.getY(i),z=pp.getZ(i);
    const ripple=.84+.24*noise((x+3)*7,(z+3)*7);
    pp.setXYZ(i,x*ripple,y*(.74+.4*noise(x*4+2,z*4+2)),z*ripple);
  }
  pileGeo.computeVertexNormals();
  for(const [x,z,w,h,d] of [[-5.7,-7.72,2.05,.96,1.02],[-3.91,-7.74,1.17,.74,.85]]){
    const m=mesh(soilPile,pileGeo,dirt);m.position.set(x,.006,z);m.scale.set(w,h,d);
  }
  const coneGeo=new THREE.ConeGeometry(1,1,8);
  for(const [x,z] of [[-7.12,6.88],[-8.76,5.96],[8.94,4.2],[9.25,4.18]]) {
    box(active,palette.iron,x,.025,z,.20,.045,.20);
    item(active,coneGeo,palette.orange,[x,.173,z],[.085,.27,.085]);
    item(active,cylinder,palette.white,[x,.175,z],[.048,.043,.048]);
  }

  // Permanent streetscape and the planted arrival court.
  pad(finish,pave,-8.98,11.12,-9.17,7.01,.094,4.5);
  const lamp=material(0xffddac,.4,{emissive:0xffce8f,emissiveIntensity:.02});
  const glowCanvas=document.createElement('canvas');
  glowCanvas.width=glowCanvas.height=64;
  const glowContext=glowCanvas.getContext('2d');
  const gradient=glowContext.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'rgba(255,255,255,.92)');gradient.addColorStop(.22,'rgba(255,255,255,.5)');
  gradient.addColorStop(1,'rgba(255,255,255,0)');glowContext.fillStyle=gradient;glowContext.fillRect(0,0,64,64);
  const glowMap=new THREE.CanvasTexture(glowCanvas);
  const amberPool=new THREE.MeshBasicMaterial({map:glowMap,color:0xffcc8a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  const halo=new THREE.SpriteMaterial({map:glowMap,color:0xffcf90,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  const beams=[];
  const lenses=material(0xffdeac,.32,{emissive:0xffbd79});
  const lightTowers=new THREE.Group();site.add(lightTowers);
  for(const [x,z,tx,tz,warm] of [[8.3,4.25,2,1.3,true],[-3.35,-7.5,-2.8,-1,false]]){
    box(lightTowers,palette.ochre,x,.23,z,.75,.40,.72);
    for(const dx of [-.26,.26])box(lightTowers,palette.iron,x+dx,.08,z,.18,.15,.90);
    rod(lightTowers,palette.steel,[x,.4,z],[x,3.25,z],.055);
    const lampHead=new THREE.Group();lightTowers.add(lampHead);lampHead.position.set(x,3.23,z);
    lampHead.lookAt(tx,-2,tz);
    for(const side of [-1,1]){
      box(lampHead,palette.iron,side*.24,0,0,.41,.31,.17);
      box(lampHead,lenses,side*.24,0,.093,.35,.25,.02);
    }
    const flare=new THREE.Sprite(halo);flare.position.set(0,0,.155);flare.scale.set(1.05,.85,1);lampHead.add(flare);
    const spot=new THREE.SpotLight(warm?0xffc181:0xc6e4ff,0,32,.69,.68,2);
    spot.position.copy(lampHead.position);spot.target.position.set(tx,-2.5,tz);scene.add(spot,spot.target);
    beams.push({spot,x,z,tx,tz,warm});
  }
  function streetLamp(x,z,side) {
    rod(site,palette.iron,[x,.081,z],[x,2.63,z],.044);
    item(site,cylinder,palette.iron,[x,.23,z],[.083,.29,.083]);
    rod(site,palette.iron,[x,2.54,z],[x,2.75,z+side*.39],.032);
    box(site,palette.iron,x,2.75,z+side*.42,.18,.068,.30);
    box(site,lamp,x,2.71,z+side*.42,.15,.018,.24);
    const pool=new THREE.Mesh(new THREE.PlaneGeometry(2.7,2.3),amberPool);
    pool.rotation.x=-Math.PI/2;pool.position.set(x,.029,z+side*.96);site.add(pool);
  }
  streetLamp(8.95,7.25,1);streetLamp(-5.9,7.25,1);streetLamp(-9.3,-5.65,-1);

  const bark=material(0x5a5141);
  const leafMap=canvasMap(128,128,(ctx,w,h)=>{
    const rand=rng(183);
    ctx.clearRect(0,0,w,h);
    ctx.strokeStyle='#8a866b';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(64,124);ctx.quadraticCurveTo(55,51,69,5);ctx.stroke();
    for(let j=0;j<34;j++){
      const y=10+rand()*102, side=j%2?1:-1;
      const x=63+side*(2+rand()*Math.sin(Math.PI*y/130)*38);
      ctx.strokeStyle='#a19c84';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(62,y+9);ctx.lineTo(x,y);ctx.stroke();
      const tone=Math.floor(166+rand()*77);ctx.fillStyle='rgb('+tone+','+Math.min(255,tone+9)+','+(tone-23)+')';
      ctx.beginPath();ctx.ellipse(x,y,3+rand()*4,5+rand()*6,.75*side,0,Math.PI*2);ctx.fill();
    }
  });
  const leafMat=material(0xffffff,.85,{map:leafMap,alphaTest:.34,side:THREE.DoubleSide});
  const leafGeometry=new THREE.PlaneGeometry(1,1);
  const canopyColors=[0x61714a,0x7e8854,0x65754f,0x7a875b,0x859162,0x596f50].map(c=>new THREE.Color(c));
  function tree(x,z,size) {
    const base=.22,ht=1.97*size;
    rod(finish,bark,[x,base,z],[x+.04*size,ht,z],.075*size);
    for(let j=0;j<9;j++){
      const ang=j*2.399+random()*.52,r=(.29+.32*random())*size;
      const from=[x+.02,ht*(.56+.33*random()),z];
      const tip=[x+Math.cos(ang)*r,ht*(.94+.32*random()),z+Math.sin(ang)*r];
      rod(finish,bark,from,tip,.023*size);
    }
    for(let j=0;j<190;j++){
      const yy=random()*2-1,ang=random()*2*Math.PI;
      const radius=Math.sqrt(1-yy*yy)*Math.cbrt(random())*(.61+.17*Math.sin(ang*3+yy*5))*size;
      const px=x+Math.cos(ang)*radius,pz=z+Math.sin(ang)*radius;
      const q=new THREE.Quaternion().setFromEuler(new THREE.Euler((random()-.5)*1.8,ang+random(),(random()-.5)*1.65,'YXZ'));
      const color=canopyColors[Math.floor(random()*canopyColors.length)];
      item(finish,leafGeometry,leafMat,[px,ht*(1.07+.36*yy),pz],[size*.54,size*.59,1],q,color);
    }
  }
  const shrubGeo=new THREE.IcosahedronGeometry(1,1),shrubMat=material(0xffffff,.96);
  const shrubColors=[0x464e33,0x535b39,0x566443,0x64714a,0x707742,0x67744c].map(c=>new THREE.Color(c));
  function underplant(x,z,w,d) {
    const n=Math.floor(w*d*24);
    for(let j=0;j<n;j++){
      const sx=x+w*(random()-.5)*.87,sz=z+d*(random()-.5)*.85;
      const h=.082+random()*.085,r=.085+random()*.10;
      const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(random()*.25,random()*6,random()*.24));
      item(finish,shrubGeo,shrubMat,[sx,.29+h*.64,sz],[r,h,r*.89],q,shrubColors[Math.floor(random()*shrubColors.length)]);
    }
  }
  for(const [x,z,size] of [[-7.85,-5.35,.94],[-7.85,1.1,1.05],[9.26,-6.82,1.05],[9.26,-2.97,1.14],[9.26,.97,1.04],[9.26,4.9,1.09],[4.47,6.16,.89],[-3.8,6.16,.94]]) {
    const horizontal=Math.abs(z)>5.8&&Math.abs(x)<6;
    box(finish,palette.curb,x,.175,z,horizontal?2.4:1.38,.18,horizontal?1.04:2.05);
    box(finish,palette.grass,x,.275,z,horizontal?2.25:1.23,.04,horizontal?.90:1.90);
    underplant(x,z,horizontal?2.25:1.23,horizontal?.90:1.90);
    tree(x,z,size);
  }
  for(const [x,z] of [[7.83,-4.8],[7.83,3.17],[-6.83,-2.0],[-6.84,3.65]]){
    for(const dz of [-.47,.47])box(finish,palette.iron,x,.234,z+dz,.31,.24,.075);
    for(let j=0;j<5;j++)box(finish,palette.timber,x-.18+.088*j,.39,z,.070,.075,1.31);
  }
  // Dark stone bands define the promenade and turn toward the lobby doors.
  const basalt=material(0x77766c);
  for(const x of [7.30,7.43,10.69])box(finish,basalt,x,.100,0,.065,.009,14.02);
  for(const z of [5.55,5.68])box(finish,basalt,0,.100,z,14.55,.009,.060);
  for(const x of [-1.72,1.72])box(finish,basalt,x,.102,6.28,.10,.009,1.46);
  for(const z of [-7.87,-5.71,-1.23,3.21]) {
    box(finish,palette.concrete,10.66,.22,z,.63,.22,1.25);
    box(finish,palette.grass,10.66,.333,z,.54,.03,1.15);
    underplant(10.66,z,.55,1.1);
  }
  for(const z of [-4.65,-4.23,-3.81,-3.39]) {
    rod(finish,palette.steel,[-8.55,.11,z],[-8.55,.58,z],.020);
    rod(finish,palette.steel,[-8.13,.11,z],[-8.13,.58,z],.020);
    rod(finish,palette.steel,[-8.55,.58,z],[-8.13,.58,z],.020);
  }
  for(let j=0;j<5;j++){
    const x=-1.34+j*.67;
    rod(finish,palette.steel,[x,.1,6.68],[x,.54,6.68],.057);
    item(finish,cylinder,lamp,[x,.49,6.68],[.059,.052,.059]);
  }

  for(const {group,geo,mat,matrices,colors} of batch.values()){
    const m=new THREE.InstancedMesh(geo,mat,matrices.length);
    matrices.forEach((mx,i)=>{m.setMatrixAt(i,mx);if(colors[i])m.setColorAt(i,colors[i]);});
    m.castShadow=m.receiveShadow=true;group.add(m);
  }
  let lastDig=-1,lastFill=-1;
  return function update(t,night) {
    const setup=smooth(.02,.034,t)*(1-smooth(.902,.92,t));
    lightTowers.visible=setup>.01;
    lightTowers.scale.y=Math.max(.001,setup);
    amberPool.opacity=night*.39;halo.opacity=night*.8;lenses.emissiveIntensity=.04+night*4;
    for(const {spot,x,z,tx,tz,warm} of beams){
      if(t<.92){
        spot.position.set(x,3.23,z);spot.target.position.set(tx,-2.6+2.7*smooth(.174,.223,t),tz);
        spot.intensity=(warm?165:132)*night*setup;
      }else{
        const side=warm?1:-1;spot.position.set(0,2.1,side*5.7);spot.target.position.set(0,.05,side*6.58);
        spot.intensity=22*night;
      }
    }
    const dig=smooth(.022,.145,t),fill=smooth(.209,.241,t);
    if(dig!==lastDig||fill!==lastFill) {
      const p=pitGeo.attributes.position;
      for(let j=0;j<p.count;j++)p.setY(j,THREE.MathUtils.lerp(pitDeep[j]*dig,pitFill[j],fill));
      p.needsUpdate=true;pitGeo.computeVertexNormals();
      lastDig=dig;lastFill=fill;
    }
    pitMesh.visible=t<.925;
    trackGroup.visible=t>.027&&t<.925;rubber.opacity=.60*smooth(.027,.071,t);
    floorTracks.visible=t>.067&&t<.17;floorTracks.position.y=-3*dig;
    ramp.visible=t>.022&&t<.150;
    if(ramp.visible){
      const gone=smooth(.125,.15,t),p=rampGeo.attributes.position;
      for(let i=0;i<p.count;i++)p.setY(i,.006-3*dig*(rampWeight[i]+gone*(1-rampWeight[i])));
      p.needsUpdate=true;rampGeo.computeVertexNormals();
    }
    survey.visible=t>.002&&t<.203;
    active.visible=t>.009&&t<.921;
    active.scale.y=Math.max(.0001,smooth(.009,.030,t)*(1-smooth(.899,.921,t)));
    soilPile.visible=t>.031&&t<.231;
    soilPile.scale.y=Math.max(.001,smooth(.031,.138,t)*(1-smooth(.16,.231,t)));
    finish.visible=t>.903;
    if(finish.visible) finish.scale.y=Math.max(.001,smooth(.903,.932,t));
    lamp.emissiveIntensity=.04+night*3.2;
  };
}
