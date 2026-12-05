import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z), up=V(0,1,0), ground=10.20;
const material=(color,roughness=.65,metalness=.1,extra={})=>new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});
export function finishSkyPark(scene){
  const group=new THREE.Group();group.name='Observation terraces and planting courts';scene.add(group);
  const teak=material('#986f4f',.63,.02),limestone=material('#c0b29a');
  const bronze=material('#ac8963',.42,.53), steel=material('#b9bcb6',.19,.87);
  const gravel=material('#393c30',.96,.01),matte=material('#50534c');
  const lights=material('#ffd6a2',.49,0,{emissive:0xffac52,emissiveIntensity:1.15});
  const batches=new Map(),box=new THREE.BoxGeometry(),cyl=new THREE.CylinderGeometry(1,1,1,16);
  function stamp(g,m,pos,scale,quat=new THREE.Quaternion()){
    const geometry=g.index?g.toNonIndexed():g.clone();
    geometry.deleteAttribute('uv');
    geometry.applyMatrix4(new THREE.Matrix4().compose(pos,quat,scale));
    if(!batches.has(m))batches.set(m,[]);batches.get(m).push(geometry);
  }
  function strut(a,b,r,m) {
    const d=b.clone().sub(a);
    stamp(cyl,m,a.clone().lerp(b,.5),V(r,d.length(),r),new THREE.Quaternion().setFromUnitVectors(up,d.normalize()));
  }
  function path(points,r,m,steps=24) {
    const curve=new THREE.CatmullRomCurve3(points);
    stamp(new THREE.TubeGeometry(curve,steps,r,8,false),m,V(0,0,0),V(1,1,1));
  }
  // The observation prow is terraced into the curved bow. Each nosing has
  // quarter-sawn teak boards and recessed brass footlights along the riser.
  const midZ=x=>-.76-.0028*x*x-.37*Math.max(0,(x-15.1)/5.9);
  function span(x) {
    const a=(x-15.1)/5.9;return Math.sqrt(Math.max(0,1-a*a))*(1-.23*a)*4.60;
  }
  for(let k=0;k<5;k++) {
    const x0=17.45+k*.48, x1=20.65;
    const profile=new THREE.Shape();
    for(let i=0;i<=27;i++) {
      const x=x0+(x1-x0)*i/27;
      const z=midZ(x)+span(x)-.39;
      if(i===0)profile.moveTo(x,-z);else profile.lineTo(x,-z);
    }
    for(let i=27;i>=0;i--) {
      const x=x0+(x1-x0)*i/27;profile.lineTo(x,-(midZ(x)-span(x)+.39));
    }
    profile.closePath();
    const g=new THREE.ExtrudeGeometry(profile,{depth:.114,bevelEnabled:true,bevelSize:.012,bevelThickness:.008,bevelSegments:2,curveSegments:6});
    g.rotateX(-Math.PI/2);stamp(g,k%2?teak:limestone,V(0,ground+.106*k,0),V(1,1,1));
    const z=midZ(x0), length=2*(span(x0)-.39);
    stamp(box,bronze,V(x0-.011,ground+.106*k+.079,z),V(.019,.025,length));
    for(let i=0;i<3;i++)stamp(box,lights,V(x0-.023,ground+.106*k+.055,z+(i-1)*length*.29),V(.022,.023,.15));
  }
  for(const sign of [-1,1]){
    const points=[];
    for(let j=0;j<=6;j++){
      const x=17.53+j*.36,z=midZ(x)+sign*1.1;
      const base=ground+.11*(1+Math.floor(j*.75));
      if(j%3===0)strut(V(x,base,z),V(x,base+.505,z),.022,bronze);
      points.push(V(x,ground+.59+j*.073,z));
    }
    path(points,.025,bronze,18);
  }

  // Curved stainless handrails turn down into rungs at the shallow end.
  for(let side of [-1,1]){
    const x=-15.20+side*.32,z=-.45-.0028*x*x;
    const points=[V(x,ground+.01,z-.31),V(x,ground+.48,z-.31),V(x,ground+.57,z-.21),V(x,ground+.57,z+.05),
      V(x,ground+.44,z+.25),V(x,ground-.24,z+.28),V(x,ground-1.10,z+.28)];
    path(points,.029,steel,40);
    stamp(cyl,steel,V(x,ground+.012,z-.31),V(.060,.025,.060));
  }
  for(let i=0;i<4;i++){
    const z=-.45-.0028*15.2*15.2+.28;
    stamp(box,steel,V(-15.2,ground-.16-i*.24,z),V(.65,.032,.105));
  }

  // A low, densely planted garden terminates the quieter end of the pool.
  // Leaves have an arched midrib and a folded cross section for glancing light.
  let seed=137801;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const positions=[], colors=[], indices=[];
  function leaf(base,angle,length,height,width,tone,bend,twist){
    const color=new THREE.Color(tone),start=positions.length/3,n=9;
    color.multiplyScalar(.78+rand()*.50);
    const fx=Math.sin(angle),fz=Math.cos(angle);
    for(let i=0;i<=n;i++){
      const t=i/n, reach=length*t*t, wave=Math.sin(Math.PI*t);
      const w=width*Math.pow(Math.max(.001,wave),.75);
      const x=base.x+fx*reach, z=base.z+fz*reach, y=base.y+t*height+wave*bend;
      for(let j=-1;j<=1;j++){
        const xx=x+fz*j*w,zz=z-fx*j*w;
        positions.push(xx,y-Math.abs(j)*w*.29+j*w*twist*t,zz);
        const c=color.clone().multiplyScalar((j===0?1.18:j===-1?.80:.94)*(.58+.42*Math.sqrt(t)));
        colors.push(c.r,c.g,c.b);
      }
      if(i<n)for(let j=0;j<2;j++){const a=start+i*3+j;indices.push(a,a+3,a+1,a+1,a+3,a+4);}
    }
  }
  function bed(x,z,rx,rz,count,height) {
    stamp(cyl,limestone,V(x,ground+.115,z),V(rx,.23,rz));
    stamp(cyl,bronze,V(x,ground+.21,z),V(rx+.006,.025,rz+.006));
    stamp(cyl,gravel,V(x,ground+.231,z),V(rx-.085,.017,rz-.085));
    const greens=['#58713b','#365d3d','#759044','#354b31','#415a33','#7a8b46','#526636'];
    for(let k=0;k<count;k++){
      const a=rand()*Math.PI*2, d=Math.sqrt(rand())*.79;
      const pos=V(x+Math.cos(a)*rx*d,ground+.245,z+Math.sin(a)*rz*d);
      const h=height*(.40+.72*rand()),n=7+Math.floor(rand()*7),angle=rand()*6.28;
      for(let j=0;j<n;j++)leaf(pos,angle+j*2.39996,(.10+.36*rand())*h,(.28+rand()*.80)*h,.045+.085*rand(),greens[Math.floor(rand()*greens.length)],(.08+rand()*.26)*h,rand()*.8-.4);
    }
  }
  bed(-18.0,-2.93,1.18,2.06,68,1.05);bed(-17.20,.30,.68,.84,26,.70);
  bed(15.94,.35,.64,.71,23,.56);
  for(const [x,z] of [[-18.13,-2.8],[-17.78,-3.74]]){
    const base=V(x,ground+.23,z);
    for(let i=0;i<7;i++){
      const a=rand()*6.283, h=1.+rand()*.65;
      const p=base.clone().add(V(Math.sin(a)*.28,h*.66,Math.cos(a)*.28));
      strut(base,p,.022,matte);leaf(p,a,.64+rand()*.35,h*.48,.13+rand()*.08,'#416b43',h*.32,rand()*.64-.32);
    }
  }
  const plants=new THREE.BufferGeometry();
  plants.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));plants.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));plants.setIndex(indices);plants.computeVertexNormals();
  const leaves=new THREE.Mesh(plants,material('#ffffff',.79,.03,{vertexColors:true,side:THREE.DoubleSide}));
  leaves.castShadow=true;leaves.receiveShadow=true;group.add(leaves);

  // The small fascia lettering is painted into a transparent texture at startup.
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;
  const ctx=canvas.getContext('2d');ctx.font='500 72px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#f2ddbb';ctx.fillText('S A N D S   S K Y P A R K',512,64);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const lettering=new THREE.Mesh(new THREE.PlaneGeometry(3.80,.47,24,1),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
  const p=lettering.geometry.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=16.46+p.getX(i),a=Math.max(0,(x-15.1)/5.9);
    const z=midZ(x)+4.68*Math.sqrt(1-a*a)*(1-.23*a);
    p.setXYZ(i,x,9.55+p.getY(i),z+.019);
  }
  lettering.geometry.computeBoundingSphere();group.add(lettering);
  for(const [m,items] of batches){
    const mesh=new THREE.Mesh(mergeGeometries(items,false),m);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
    items.forEach(i=>i.dispose());
  }
}
