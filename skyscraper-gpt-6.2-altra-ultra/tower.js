import * as THREE from './vendor/three.module.js';

const STORIES = 26;
const RISE = 1.37;
const STEP = 0.0195;
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const noise = n => {
  const x = Math.sin(n * 19.137 + 14.722) * 26621.43;
  return x - Math.floor(x);
};

function polygon(w, d, c) {
  return [[-w+c,d],[w-c,d],[w,d-c],[w,-d+c],[w-c,-d],[-w+c,-d],[-w,-d+c],[-w,d-c]];
}

function plateGeometry(points) {
  const shape = new THREE.Shape(points.map(([x,z]) => new THREE.Vector2(x, -z)));
  const geometry = new THREE.ExtrudeGeometry(shape, {depth:1, bevelEnabled:false});
  return geometry.rotateX(-Math.PI / 2);
}

function castConcrete(color) {
  const material = new THREE.MeshStandardMaterial({color, roughness:0.86});
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 towerSurface;\n' + shader.vertexShader
      .replace('#include <project_vertex>', `towerSurface = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;
      #include <project_vertex>`);
    shader.fragmentShader = 'varying vec3 towerSurface;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p=vec2(towerSurface.x+towerSurface.z,towerSurface.y);
        vec2 tile=fract(p*vec2(.65,1.46));
        vec2 joint=min(tile,1.-tile);
        float seam=1.-smoothstep(.002,.011,min(joint.x,joint.y));
        float tie=1.-smoothstep(.008,.024,length((fract(p*vec2(1.3,2.92)+.25)-.5)*vec2(.8,1.)));
        float mottle=.5*sin(dot(towerSurface,vec3(1.7,.9,2.3)))+.5*sin(dot(towerSurface,vec3(3.1,5.2,2.4)));
        diffuseColor.rgb *= .982+.025*mottle-.13*seam-.2*tie;`);
  };
  return material;
}

// Each pane contains a little box-projected office. Its walls, blinds and ceiling
// luminaires shift with the viewing angle behind the reflected environment.
function curtainWall(night) {
  const glass = new THREE.MeshStandardMaterial({color:0x7292a0, metalness:.70, roughness:.155, envMapIntensity:1.22});
  glass.onBeforeCompile = shader => {
    shader.uniforms.towerNight = night;
    shader.vertexShader = `attribute vec4 office;
      varying vec4 room;
      varying vec2 windowUV;
      varying vec3 roomRay;
      varying vec3 facadePosition;
      varying vec3 facadeNormal;\n` + shader.vertexShader.replace('#include <project_vertex>', `
      vec3 eye=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz-cameraPosition;
      mat3 axes=mat3(modelMatrix*instanceMatrix);
      roomRay=vec3(dot(eye,normalize(axes[0])),dot(eye,normalize(axes[1])),-dot(eye,normalize(axes[2])));
      facadePosition=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      facadeNormal=normalize(axes[2]);
      room=office; windowUV=uv;
      #include <project_vertex>`);
    shader.fragmentShader = `uniform float towerNight;
      varying vec4 room;
      varying vec2 windowUV;
      varying vec3 roomRay;
      varying vec3 facadePosition;
      varying vec3 facadeNormal;\n` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 uvw=windowUV;
      float paneTint=room.x;
      float officeOn=smoothstep(room.y-.055,room.y+.055,towerNight);
      vec3 ray=normalize(roomRay);
      vec2 xy=clamp(uvw,.001,.999);
      vec2 delta=vec2(ray.x,ray.y)*vec2(.83,1.);
      vec2 wallTime=(step(vec2(0.),delta)-xy)/(delta+vec2(.00001));
      float rear=.95/max(.05,ray.z);
      float dist=min(rear,min(wallTime.x,wallTime.y));
      vec2 hit=xy+dist*delta;
      float ceiling=step(wallTime.y,min(rear,wallTime.x)+.0001)*step(0.,delta.y);
      float floorPlane=step(wallTime.y,min(rear,wallTime.x)+.0001)*step(delta.y,0.);
      float back=step(rear,min(wallTime.x,wallTime.y)+.0001);
      float casing=step(.018,uvw.x)*step(uvw.x,.982)*step(.035,uvw.y)*step(uvw.y,.983);
      float spandrel=1.-smoothstep(.155,.172,uvw.y);
      float opening=casing*(1.-spandrel);
      float blinds=step(1.-room.w,uvw.y);
      float slat=.65+.35*smoothstep(.03,.21,fract(uvw.y*18.));
      float lamp=ceiling*(1.-smoothstep(.018,.055,abs(hit.x-.52)))*step(.13,dist)*step(dist,.88);
      float partitions=back*(.26*step(.77,hit.x)+.18*step(hit.y,.28));
      float furniture=step(.24,uvw.x)*step(uvw.x,.77)*step(.24,uvw.y)*step(uvw.y,.30)*step(.26,paneTint);
      float inside=.58+.13*back+.17*ceiling-.29*floorPlane-partitions-.30*furniture;
      inside=mix(inside,slat*.88,blinds);
      vec3 warmth=mix(vec3(1.00,.46,.16),vec3(.72,.83,.89),pow(room.z,2.1));
      float edgeLight=smoothstep(.97,.996,max(uvw.x,1.-uvw.x));
      diffuseColor.rgb *= mix(.70,1.15,paneTint)*mix(1.,.72,spandrel);
      diffuseColor.rgb += opening*(inside*.022+blinds*.018)*vec3(.62,.80,.91);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.048,.066,.078),1.-casing);
      // Ray intersection with a cylindrical urban panorama at a finite distance.
      // Nearer reflected roofs slip across panes as the viewer orbits.
      vec3 incident=normalize(facadePosition-cameraPosition);
      vec3 reflected=reflect(incident,normalize(facadeNormal));
      float dr=max(.045,length(reflected.xz));
      vec2 horiz=reflected.xz/dr;
      float radial=dot(facadePosition.xz,horiz);
      float depthToCity=-radial+sqrt(max(1.,radial*radial+28.*28.-dot(facadePosition.xz,facadePosition.xz)));
      vec2 cityPoint=facadePosition.xz+horiz*depthToCity;
      float az=atan(cityPoint.y,cityPoint.x);
      float bend=(paneTint-.5)*.044+sin(uvw.x*3.1416)*sin(uvw.y*3.1416)*.018;
      float aw=(az/6.2831853+.5)*26.+bend;
      float blockId=floor(aw);
      float seed=fract(sin(blockId*127.1+31.9)*4375.73);
      float seed2=fract(sin(blockId*74.7+45.)*3319.52);
      float elevation=facadePosition.y+reflected.y*depthToCity/dr+bend*5.;
      float skyline=-8.+seed*19.+step(.36,fract(aw))*step(fract(aw),.83)*1.25;
      float skyFrac=smoothstep(skyline-.24,skyline+.24,elevation);
      float sunSide=.5+.5*cos(az-1.46);
      float clouds=.5+.5*sin(az*9.+elevation*.18+.92*sin(elevation*.28-az*3.5));
      float thinCloud=smoothstep(.40,1.,clouds)*(.55+.45*sin(elevation*.31+az*15.));
      vec3 sky=mix(vec3(.10,.25,.38),vec3(.55,.61,.57),sunSide*sunSide);
      sky+=thinCloud*vec3(.125,.17,.19);
      sky*=mix(.92,.57,smoothstep(7.,33.,elevation));
      float cityWindows=smoothstep(.21,.29,fract(aw*12.))*smoothstep(.10,.25,fract(elevation*.67+.1));
      vec3 neighbor=mix(vec3(.027,.054,.071),vec3(.105,.155,.165),seed2*.76+cityWindows*.23);
      neighbor*=mix(.58,1.,smoothstep(-18.,2.,elevation));
      float warmStreet=exp(-abs(elevation+1.)*.46)*(.3+seed*.7);
      vec3 daylightMirror=mix(neighbor,sky,skyFrac);
      daylightMirror*=mix(.80,1.13,paneTint);
      vec3 officeGlow=daylightMirror*(1.-towerNight*.935)*mix(.57,1.,opening);
      officeGlow+=vec3(.088,.046,.018)*warmStreet*towerNight*cityWindows;
      float lum=mix(.29,.85,fract(room.z*13.43+room.y*1.7));
      officeGlow+=warmth*(inside*.58+lamp*.62)*lum*officeOn*opening;
      officeGlow+=edgeLight*.009;
      `).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance+=officeGlow;`);
  };
  return glass;
}

export function createTower(scene) {
  const root = new THREE.Group();
  root.name = 'Meridian Tower';
  scene.add(root);
  const night = {value:0};
  const standard = (color, metalness=0, roughness=.62) => new THREE.MeshStandardMaterial({color,metalness,roughness});
  const concrete = castConcrete(0xb0ada1);
  const deck = castConcrete(0x8f8c80);
  const subgrade = standard(0x746d61);
  const steel = standard(0x865b45,.42,.56);
  const joints = standard(0x6b584b,.42);
  const beamWeb = standard(0x584c41,.4);
  const rebar = standard(0x765039,.47);
  const metal = standard(0x8a9597,.70,.27);
  const bronze = standard(0x9c8970,.59,.28);
  const dark = standard(0x394348,.45);
  const trim = standard(0x64757a,.68,.32);
  const wood = standard(0xa37850);
  const glass = curtainWall(night);
  const box = new THREE.BoxGeometry();
  const pane = new THREE.PlaneGeometry();
  const round = new THREE.CylinderGeometry(.5,.5,1,12);
  const channels = new Map();
  const obj = new THREE.Object3D();
  const up = new THREE.Vector3(0,1,0);
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  function put(geo, mat, birth, x,y,z, sx,sy,sz, ry=0, data=null, q=null) {
    const key=geo.uuid+mat.uuid;
    if (!channels.has(key)) channels.set(key,{geo,mat,items:[]});
    obj.position.set(x,y,z);
    if (q) obj.quaternion.copy(q);
    else obj.rotation.set(0,ry,0);
    obj.scale.set(sx,sy,sz);
    obj.updateMatrix();
    channels.get(key).items.push({birth,m:obj.matrix.clone(),data});
  }
  function cube(mat,t,x,y,z,sx,sy,sz,ry=0) { put(box,mat,t,x,y,z,sx,sy,sz,ry); }
  function rod(mat,t,p1,p2,width,depth=width,geo=box) {
    a.fromArray(p1); b.fromArray(p2).sub(a);
    const length=b.length(), q=new THREE.Quaternion().setFromUnitVectors(up,b.normalize());
    put(geo,mat,t,a.x+b.x*length*.5,a.y+b.y*length*.5,a.z+b.z*length*.5,width,length,depth,0,null,q);
  }

  // Basement piles, rebar mats, raft strips, retaining walls and grade slab.
  for (let row=0;row<4;row++) {
    for (let col=0;col<5;col++) {
      const x=(col-2)*2.53, z=(row-1.5)*2.65;
      put(round,concrete,.131+row*.002+col*.0008,x,-2.88,z,.57,.40,.57);
      for (const dx of [-.16,.16]) for (const dz of [-.16,.16])
        put(round,rebar,.144+row*.0015,x+dx,-2.55,z+dz,.045,.69,.045);
    }
  }
  for(let i=0;i<33;i++) cube(rebar,.147+i*.00025,(i-16)*.373,-2.66,0,.038,.038,9.88);
  for(let i=0;i<27;i++) cube(rebar,.15+i*.00022,0,-2.62,(i-13)*.373,12,.033,.035);
  for(let i=0;i<12;i++) cube(concrete,.157+i*.0018,-5.65+i*1.026,-2.71,0,1.031,.60,10.06);
  for(const side of [-1,1]) {
    for(let i=0;i<6;i++) cube(subgrade,.174+i*.0032,-5.10+i*2.04,-1.36,side*4.94,2.05,2.59,.22);
    for(let i=0;i<5;i++) cube(subgrade,.183+i*.0027,side*6.01,-1.36,-3.96+i*1.98,.22,2.59,2.0);
  }
  for(let i=0;i<10;i++) cube(concrete,.210+i*.0021,-5.571+i*1.238,-.016,0,1.24,.19,10.22);

  const tiers=[
    {w:6.05,d:4.95,c:.86},
    {w:5.45,d:4.35,c:1.02},
    {w:4.75,d:3.80,c:1.20}
  ];
  const floorTier=i=>tiers[i<15?0:i<21?1:2];
  for(const tier of tiers) {
    tier.outline=polygon(tier.w,tier.d,tier.c);
    tier.plate=plateGeometry(tier.outline);
  }

  const coreW=3.60,coreD=2.72;
  for(let level=0;level<STORIES+1;level++) {
    const y=.12+level*RISE;
    const coreAt=.217+level*.01825;
    const base=level===0?-.06:y;
    const h=RISE+.012;
    for (const side of [-1,1]) {
      cube(concrete,coreAt,side*(coreW/2-.10),base+h/2,0,.20,h,coreD);
      cube(concrete,coreAt+.0008,0,base+h*.89,side*(coreD/2-.09),coreW,h*.22,.18);
      for (const x of [-1.49,-.06,1.44])
        cube(concrete,coreAt+.0008,x,base+h*.395,side*(coreD/2-.09),.59,h*.79,.18);
    }
    cube(dark,coreAt+.004,0,base+h*.51,0,coreW-.38,h*.97,.12);
    cube(deck,coreAt+.0025,0,base+.038,0,coreW,.076,coreD);
  }

  function iColumn(t,x,y,z,h,angle=0) {
    for(const s of [-1,1]) cube(steel,t,x+Math.sin(angle)*s*.076,y,z+Math.cos(angle)*s*.076,.17,h,.035,angle);
    cube(beamWeb,t,x,y,z,.039,h,.15,angle);
    cube(joints,t+.001,x,y-h/2+.11,z,.195,.17,.19,angle);
  }
  function girder(t,x,y,z,len,angle,width=.14) {
    cube(beamWeb,t,x,y,z,len,.155,width*.32,angle);
    cube(steel,t,x,y+.083,z,len,.032,width,angle);
    cube(steel,t,x,y-.083,z,len,.032,width,angle);
  }

  const workLamp=new THREE.MeshStandardMaterial({color:0xcbb88c,emissive:0xffc785,emissiveIntensity:0});
  const accentLamp=new THREE.MeshStandardMaterial({color:0x967959,emissive:0xffba75,emissiveIntensity:0});
  const lampPools=new THREE.ShaderMaterial({
    uniforms:{darkness:night}, depthWrite:false, transparent:true, blending:THREE.AdditiveBlending,
    vertexShader:`varying vec2 lampUV;void main(){
      lampUV=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 lampUV;uniform float darkness;void main(){
      vec2 p=(lampUV-.5)*2.;float pool=max(0.,1.-dot(p,p));
      gl_FragColor=vec4(.94,.58,.29,darkness*pow(pool,2.2)*.34);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const poolGeo=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const safetyFloors=[];
  const cable = standard(0xd6a74a,.18);
  for(let i=0;i<=STORIES;i++) {
    const tier = floorTier(Math.min(i,25));
    const {w,d,outline,plate} = tier;
    const y=.12+i*RISE;
    const steelAt=.267+i*STEP;
    const deckAt=.280+i*STEP;
    // A setback includes the terrace on the roof of the larger floor below.
    const deckTier=floorTier(Math.min(25,Math.max(0,i-1)));
    put(deckTier.plate,deck,deckAt,0,y-.09,0,1,.112,1);
    if(i===STORIES) break;
    const faceAt=.369+i*.0198;
    const railParts=[];
    const rail=(x,yy,z,sx,sy,sz,yyaw=0)=>{
      obj.position.set(x,yy,z); obj.scale.set(sx,sy,sz); obj.rotation.set(0,yyaw,0); obj.updateMatrix();
      railParts.push(obj.matrix.clone());
    };
    for(let face=0;face<8;face++) {
      const [x0,z0]=outline[face], [x1,z1]=outline[(face+1)%8];
      const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz);
      const tx=dx/len,tz=dz/len,nx=-tz,nz=tx,ang=Math.atan2(-tz,tx);
      const cx=(x0+x1)*.5,cz=(z0+z1)*.5;
      const fphase=steelAt+face*.00042;
      const spans=Math.max(1,Math.round(len/2.8));
      for(let j=0;j<spans;j++) {
        const v=j/spans;
        iColumn(fphase+j*.00047,x0+dx*v-nx*.155,y+RISE/2,z0+dz*v-nz*.155,RISE,ang);
        rail(x0+dx*v-nx*.105,y+.29,z0+dz*v-nz*.105,.046,.53,.044,ang);
      }
      girder(fphase+.007,cx-nx*.14,y+RISE-.16,cz-nz*.14,len-.04,ang);
      rail(cx-nx*.105,y+.50,cz-nz*.105,len,.031,.033,ang);
      rail(cx-nx*.105,y+.27,cz-nz*.105,len,.021,.025,ang);
      const nw=Math.max(1,Math.round(len/.99));
      for(let j=0;j<nw;j++){
        const k=(j+.5)/nw, width=len/nw;
        const xx=x0+dx*k, zz=z0+dz*k;
        const seed=i*197+face*31+j;
        const roomGroup=Math.floor((j+(i%3===0?1:0))/3);
        const groupSeed=i*113+face*17+roomGroup;
        const lightThreshold=.42+noise(groupSeed+41)*1.11;
        const blind=noise(seed+112)>.70?.13+.62*noise(seed+27):0;
        put(pane,glass,faceAt+face*.00125+j*.00058,xx+nx*.047,y+RISE/2,zz+nz*.047,
          width-.014,RISE-.035,1,ang,[noise(seed+7),lightThreshold,noise(groupSeed+91),blind]);
        if(j%3===0 || j===nw-1 && face%2===1) {
          const k0=j/nw;
          cube(metal,faceAt+.0142,x0+dx*k0+nx*.061,y+RISE*.5,z0+dz*k0+nz*.061,.063,RISE,.085,ang);
        }
      }
      // Continuous metal sill catches a narrow line of sky between glass ribbons.
      cube(trim,faceAt+.014,cx+nx*.062,y+.023,cz+nz*.062,len+.025,.058,.071,ang);
      if(i===14 || i===20 || i===25)
        cube(metal,faceAt+.015,cx+nx*.06,y+RISE-.025,cz+nz*.06,len+.1,.145,.18,ang);
      if(face%2===1) { // Raised metal arrises articulate all four corners.
        cube(metal,faceAt+.014,x0+nx*.036,y+.5*RISE,z0+nz*.036,.117,RISE,.117,ang);
      }
    }
    for(let j=-2;j<=2;j++) {
      const x=j*(w-.46)/2.6;
      girder(steelAt+.0106+j*.0005,x,y+RISE-.16,0,d*2-.4,Math.PI/2,.115);
    }
    for(const z of [-d*.53,d*.53]) {
      girder(steelAt+.008,0,y+RISE-.17,z,w*2-.34,0);
      for (const x of [-w*.52,w*.52]) iColumn(steelAt+.003,x,y+RISE/2,z,RISE);
    }
    // Moment frame braces occupy only mechanical-storey bays.
    if([6,14,20,24].includes(i)) for(const sx of [-1,1]) for(const sz of [-1,1]) {
      const x=sx*(w-1.14),z=sz*(d-.18);
      rod(steel,steelAt+.009,[x,y+.02,z],[x-sx*2.04,y+RISE-.20,z],.082);
    }
    const safety=new THREE.InstancedMesh(box,cable,railParts.length);
    railParts.forEach((m,j)=>safety.setMatrixAt(j,m)); safety.visible=false; root.add(safety);
    safetyFloors.push({mesh:safety,from:deckAt+.0006,to:faceAt+.006});
    // Tripods and packs of decking follow the active floors. Occupied offices
    // later hide this temporary equipment behind their sealed curtain walls.
    if(i%3!==1) {
      const side=i%2===0?1:-1;
      const lx=side*(w-1.18),lz=(i%4<2?1:-1)*(d-1.12);
      const setAt=deckAt+.0032;
      rod(trim,setAt,[lx,y+.23,lz],[lx,y+.79,lz],.032);
      for(let j=0;j<3;j++){
        const th=j*TAU/3;
        rod(bronze,setAt,[lx+Math.cos(th)*.23,y+.035,lz+Math.sin(th)*.23],[lx,y+.36,lz],.025);
      }
      cube(dark,setAt,lx,y+.80,lz,.30,.14,.11,side*.29);
      cube(workLamp,setAt,lx,y+.80,lz+.062,.25,.096,.028,side*.29);
      cube(workLamp,setAt,lx,y+.80,lz-.062,.25,.096,.028,side*.29);
      put(poolGeo,lampPools,setAt,lx-side*.40,y+.031,lz*.90,2.16,1,1.49);
      const sx=-lx*.78,sz=lz*.84;
      for(let j=0;j<3;j++) {
        cube(wood,setAt,sx+(j-1)*.66,y+.081,sz,.12,.12,.71,-.10);
      }
      for(let j=0;j<5;j++)
        cube(i%3?wood:trim,setAt,sx,y+.16+j*.048,sz,1.8,.032,.61,-.10);
      for(const bind of [-.57,.57]) cube(dark,setAt,sx+bind,y+.27,sz,.033,.30,.632,-.10);
    }
    // Small bundles of ceiling services remain visible on completed open slabs.
    if(i%3===1) {
      for(let j=0;j<4;j++) cube(trim,deckAt+.001,2.76,y+.064+j*.055,1.02,1.55,.05,.37);
    }
  }

  // Tier roofs with clean stone coping, terrace planters and bronze guard rails.
  const planters=standard(0x627069);
  const leaves=standard(0x475b39,0,.87);
  const shrub=new THREE.IcosahedronGeometry(.5,1);
  for(const [level,outer] of [[15,tiers[0]],[21,tiers[1]]]) {
    const t=.87+(level-15)*.0012,y=.16+level*RISE;
    for(let k=0;k<8;k++){
      const [x0,z0]=outer.outline[k],[x1,z1]=outer.outline[(k+1)%8];
      const len=Math.hypot(x1-x0,z1-z0),ang=Math.atan2(z0-z1,x1-x0);
      cube(trim,t,(x0+x1)/2,y+.17,(z0+z1)/2,len,.037,.045,ang);
      for(let j=0;j<Math.ceil(len/.9);j++) {
        const f=j/Math.ceil(len/.9);
        cube(metal,t,x0+(x1-x0)*f,y+.105,z0+(z1-z0)*f,.033,.21,.032);
      }
    }
    for(const s of [-1,1]) for(let k=-1;k<=1;k++) {
      const z=s*(outer.d-.22),x=k*2.6;
      cube(planters,t+.004,x,y+.09,z,1.8,.17,.34);
      for(let p=0;p<5;p++) put(shrub,leaves,t+.006,x+(p-2)*.32,y+.23,z,.49,.26+noise(level+p)*.13,.37,p*.4);
    }
  }

  const top=RISE*STORIES+.12;
  const roofSkin=standard(0x566269,.53,.40);
  cube(dark,.79,0,top+.40,0,4.04,.8,3.05);
  for (const sign of [-1,1]){
    cube(roofSkin,.805,0,top+.77,sign*1.56,4.48,1.54,.11);
    cube(roofSkin,.805,sign*2.19,top+.77,0,.11,1.54,3.15);
    for(let k=0;k<10;k++) {
      cube(trim,.81,0,top+.14+k*.14,sign*1.64,4.39,.047,.11);
      cube(trim,.81,sign*2.25,top+.14+k*.14,0,.10,.047,3.19);
    }
    cube(bronze,.832,0,top+1.57,sign*1.63,4.58,.09,.14);
    cube(bronze,.832,sign*2.24,top+1.57,0,.14,.09,3.33);
  }
  // Mechanical roof screen and ventilation equipment.
  cube(deck,.833,0,top+1.53,0,4.4,.15,3.24);
  for(let i=0;i<3;i++){
    const x=(i-1)*1.12;
    cube(roofSkin,.843,x,top+1.84,.20,.91,.48,1.36);
    put(round,dark,.845,x,top+2.10,.20,.56,.060,.56);
    for(let k=0;k<4;k++) cube(trim,.845,x,top+2.14,.20,.045,.019,.53,k*Math.PI/4);
  }
  for(const s of [-1,1]) {
    cube(metal,.842,s*3.24,top+.38,0,.145,.76,3.0);
    for(let k=0;k<3;k++) cube(roofSkin,.844,s*3.33,top+.49,-.9+k*.91,.87,.98,.66);
  }
  for(let k=0;k<8;k++) {
    const [x0,z0]=tiers[2].outline[k],[x1,z1]=tiers[2].outline[(k+1)%8];
    const len=Math.hypot(x1-x0,z1-z0),ang=Math.atan2(z0-z1,x1-x0);
    cube(trim,.846,(x0+x1)/2,top+.26,(z0+z1)/2,len,.52,.092,ang);
    cube(metal,.85,(x0+x1)/2,top+.53,(z0+z1)/2,len+.07,.052,.145,ang);
  }
  // A sloping veil of anodized fins shelters the rooftop mechanical plant.
  // Each blade has its own shadow gap, so the crown reads in backlight.
  const crownMetal=standard(0x9aaeb1,.63,.28);
  const finHeight=z=>1.00+(2.55-z)*.48;
  for(const sx of [-1,1]){
    const x=sx*2.75;
    for(let n=0;n<23;n++) {
      const z=-2.55+5.10*n/22,h=finHeight(z);
      cube(crownMetal,.854+n*.00042,x,top+h*.5,z,.14,h,.12,-sx*.25);
    }
    rod(accentLamp,.88,[x+sx*.062,top+finHeight(-2.55)+.025,-2.55],[x+sx*.062,top+finHeight(2.55)+.025,2.55],.037);
    rod(metal,.865,[x,top+finHeight(-2.55),-2.55],[x,top+finHeight(2.55),2.55],.108);
    rod(bronze,.864,[x,top+1.12,-2.53],[x,top+1.12,2.53],.075);
  }
  for(let n=0;n<24;n++) {
    const x=-2.75+n*5.5/23;
    cube(crownMetal,.862+n*.00034,x,top+1.71,-2.55,.12,3.42,.135);
  }
  cube(bronze,.874,0,top+3.46,-2.55,5.62,.11,.13);
  const mastBase=[-1.5,top+1.61,-.7];
  rod(trim,.856,mastBase,[-1.5,top+3.30,-.7],.081,.081,round);
  rod(metal,.86,[-1.5,top+3.30,-.7],[-1.5,top+4.27,-.7],.036,.036,round);
  for(let i=0;i<3;i++){
    const angle=i*TAU/3;
    rod(trim,.86,[-1.5+Math.cos(angle)*.57,top+1.61,-.7+Math.sin(angle)*.57],[-1.5,top+2.65,-.7],.022);
  }

  // Entrance canopy, door frames and the bronze fins flanking the lobby.
  for(const side of [-1,1]){
    cube(metal,.872,0,2.28,side*5.37,4.86,.17,1.14);
    cube(bronze,.875,0,2.18,side*5.74,4.86,.068,.24);
    for(const x of [-2.17,2.17]){
      cube(bronze,.875,x,1.14,side*5.78,.10,2.21,.11);
      for(let i=0;i<4;i++) cube(bronze,.879,x+Math.sign(x)*i*.16,1.19,side*5.01,.056,2.16,.19);
    }
    for(const x of [-.84,0,.84]) cube(metal,.88,x,.60,side*5.009,.047,1.16,.08);
  }
  for(const sign of [-1,1]) {
    const front=sign*5.87;
    for (let i=0;i<13;i++)
      cube(bronze,.885,(i-6)*.367,2.314,sign*5.36,.055,.077,1.16);
    for(let i=0;i<2;i++) {
      const x=(i-.5)*1.18;
      cube(dark,.886,x,.66,sign*5.079,.94,1.22,.13);
      cube(metal,.887,x,.65,sign*5.156,.037,1.18,.034);
      cube(bronze,.887,x+.25,.56,sign*5.163,.026,.24,.028);
    }
    cube(accentLamp,.89,0,2.155,front-.008*sign,4.63,.041,.065);
    for (const x of [-1.84,1.84])
      rod(metal,.889,[x,2.30,front],[x,2.90,sign*5.02],.043,.043,round);
  }
  // Climbing core shutters and their cantilevered access walkways.
  const shutter=new THREE.Group();
  const form=standard(0xc48547,.18,.65);
  const formDeck=standard(0x99764e,.12,.73);
  function tempBox(mat,x,y,z,sx,sy,sz) {
    const mesh=new THREE.Mesh(box,mat); mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
    mesh.castShadow=true;mesh.receiveShadow=true;shutter.add(mesh);
  }
  for(const s of [-1,1]){
    tempBox(form,0,-.32,s*(coreD/2+.07),coreW+.24,.66,.104);
    tempBox(form,s*(coreW/2+.07),-.32,0,.104,.66,coreD+.24);
    tempBox(formDeck,0,-.53,s*(coreD/2+.24),coreW+.83,.088,.46);
    tempBox(formDeck,s*(coreW/2+.26),-.53,0,.45,.088,coreD+.08);
    tempBox(cable,0,-.10,s*(coreD/2+.45),coreW+.85,.043,.035);
    tempBox(cable,s*(coreW/2+.46),-.10,0,.035,.043,coreD+.9);
    for(const x of [-1.98,-.61,.62,1.98]) tempBox(dark,x,-.31,s*(coreD/2+.45),.038,.48,.038);
    for(const z of [-1.18,0,1.18]) tempBox(rebar,s*(coreW/2-.06),.31,z,.042,.62,.042);
  }
  root.add(shutter);

  const batches=[];
  for (const {geo,mat,items} of channels.values()) {
    items.sort((a,b)=>a.birth-b.birth);
    const geometry=mat===glass?geo.clone():geo;
    const mesh=new THREE.InstancedMesh(geometry,mat,items.length);
    if(mat===glass) geometry.setAttribute('office',new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap(item=>item.data)),4));
    items.forEach((item,i)=>mesh.setMatrixAt(i,item.m));
    mesh.computeBoundingSphere();
    mesh.castShadow=mat!==glass && mat!==rebar && mat!==lampPools;
    mesh.receiveShadow=true;
    mesh.count=0;
    root.add(mesh);
    batches.push({mesh,times:items.map(i=>i.birth)});
  }
  return function update(t, darkness) {
    night.value=clamp(darkness,0,1);
    workLamp.emissiveIntensity=night.value*3.5;
    accentLamp.emissiveIntensity=night.value*1.5;
    for (const {mesh,times} of batches) {
      let lo=0,hi=times.length;
      while(lo<hi) {const mid=(lo+hi)>>>1;if(times[mid]<=t)lo=mid+1;else hi=mid;}
      mesh.count=lo; mesh.visible=lo>0;
    }
    for(const floor of safetyFloors) floor.mesh.visible=t>=floor.from&&t<floor.to;
    shutter.visible=t>=.217&&t<.711;
    if(shutter.visible) {
      const lift=clamp(Math.floor((t-.217)/.01825),0,26);
      shutter.position.y=.12+(lift+1)*RISE;
    }
  };
}
