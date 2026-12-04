import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

// A modern white house the sea has started to take, laid out from the reference top
// view. Its glass stands square to the incoming waves at the inland end of the block:
// upper terrace to the left, lounge deck with the fire and stairs to the right, a
// sheltered pool of surf right below the glass. Only what stands on the ground floor
// joins the collision envelope, so water really runs in across the floor, through the
// broken panes and around the furniture. The upper floors overhang it.
export const FLOOR=3.62,LOUNGE=4.2;
export const FACING=Math.PI/2; // the glass runs across the block, facing straight out to sea
const UNDER=FLOOR+2.1,DECK=UNDER+.28,CEILING=DECK+2.05,ROOF=CEILING+.18,RIGHT=11.99;
const OX=8.44,OZ=0,CA=0,SA=1;
// Plan coordinates: u runs along the glass, v runs out toward the sea.
const planX=(u,v)=>OX+u*CA-v*SA,planZ=(u,v)=>OZ+u*SA+v*CA;
const plan=(u,v)=>[planX(u,v),planZ(u,v)];
// Everything at the block's cut face stops just short of it, and covers the last solver row.
const EDGE=6.06,GLASS_U0=-1.69,GLASS_U1=3.79,INSIDE_V=-3.31,STRIP_V=1.72,LOUNGE_U=2.36,LOUNGE_V=5.42;
// The ground floor and the strip of terrace before the glass, behind a low kerb the waves top.
const SLAB_MAIN=[plan(4.7,-3.55),plan(-2.6,-3.55),plan(-2.6,.85),plan(GLASS_U0,.85),plan(GLASS_U0,STRIP_V),plan(LOUNGE_U,STRIP_V),plan(4.7,STRIP_V)];
const SLAB_LOUNGE=[plan(LOUNGE_U,STRIP_V),plan(EDGE,STRIP_V),plan(EDGE,LOUNGE_V),plan(LOUNGE_U,LOUNGE_V)];
function inside(poly,x,z){
 let hit=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [xi,zi]=poly[i],[xj,zj]=poly[j];
  if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)hit=!hit;
 }
 return hit;
}
export const slabLevel=(x,z)=>inside(SLAB_MAIN,x,z)?FLOOR:inside(SLAB_LOUNGE,x,z)?LOUNGE:0;
export const FACADE={x:OX,z:OZ,ca:CA,sa:SA,levels:[FLOOR,UNDER,DECK,CEILING]};

const KERB=.1;
// Warm fittings in plan coordinates: u, height, v, brightness, cone axis y, cutoff, colour.
const WARM=[1,.78,.55],AMBER=[1,.56,.26];
const LAMPS=[
 [-.7,UNDER-.03,-1.7,5,-1,.05,WARM],[1,UNDER-.03,-1.7,5.4,-1,.05,WARM],[2.8,UNDER-.03,-1.7,5.4,-1,.05,WARM],
 [.5,CEILING-.03,-1.8,5.4,-1,.05,WARM],[2.7,CEILING-.03,-1.8,5.6,-1,.05,WARM],
 [0,UNDER-.03,.9,1.6,-1,.1,WARM],[2.6,UNDER-.03,.9,1.6,-1,.1,WARM],
 [-2.05,FLOOR+.08,.98,3.4,1,.45,WARM],[4.25,FLOOR+.08,.2,3.4,1,.45,WARM],
 [4.9,FLOOR+.7,-.3,3,1,.42,WARM],[4.9,FLOOR+.7,-1.7,3,1,.42,WARM],[4.9,FLOOR+.7,-3,2.7,1,.42,WARM],
 [5.42,FLOOR+.74,-.76,1.7,1,-.1,WARM],[5.5,FLOOR+.74,-3.21,1.3,1,-.1,WARM],
 [3.6,LOUNGE+.8,4.55,1.9,-1,-2,AMBER],
].map(([u,y,v,power,axis,cut,color])=>({pos:new THREE.Vector4(planX(u,v),y,planZ(u,v),power),axis:new THREE.Vector4(0,axis,0,cut),color:new THREE.Color(...color)}));
function lampify(material,shared){
 shared.uLampPos??={value:LAMPS.map(l=>l.pos)};
 shared.uLampAxis??={value:LAMPS.map(l=>l.axis)};
 shared.uLampColor??={value:LAMPS.map(l=>l.color)};
 const prior=material.onBeforeCompile;
 material.onBeforeCompile=(shader,renderer)=>{
  prior.call(material,shader,renderer);
  Object.assign(shader.uniforms,{uLampPos:shared.uLampPos,uLampAxis:shared.uLampAxis,uLampColor:shared.uLampColor,uFireState:shared.uFireState});
  shader.vertexShader='varying vec3 vHouse;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHouse=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader=`varying vec3 vHouse;uniform sampler2D uFireState;uniform vec4 uLampPos[${LAMPS.length}],uLampAxis[${LAMPS.length}];uniform vec3 uLampColor[${LAMPS.length}];\n`+shader.fragmentShader.replace('#include <lights_fragment_end>',`
   // Image light has no shadows. Rooms and the space under the deck see little sky.
   vec2 planned=vec2(vHouse.z-${OZ.toFixed(2)},${OX.toFixed(2)}-vHouse.x);
   float roofed=vHouse.y<${UNDER.toFixed(2)}?1.-smoothstep(.3,2.2,planned.y):0.;
   float indoors=planned.y<0.&&planned.y>-3.4&&planned.x>${GLASS_U0.toFixed(2)}&&planned.x<4.5&&vHouse.y<${UNDER.toFixed(2)}?1.:(planned.y<-.85&&planned.y>-3.4&&planned.x>-.9&&planned.x<4.5&&vHouse.y>${DECK.toFixed(2)}&&vHouse.y<${CEILING.toFixed(2)}?1.:0.);
   float sky=(1.-roofed*.45)*(1.-indoors*.74);
   iblIrradiance*=sky;radiance*=sky;
   #include <lights_fragment_end>
   for(int i=0;i<${LAMPS.length};i++){
    vec3 toLamp=(viewMatrix*vec4(uLampPos[i].xyz,1.)).xyz-geometryPosition;
    float distance2=dot(toLamp,toLamp);toLamp/=sqrt(distance2);
    float cone=smoothstep(uLampAxis[i].w,uLampAxis[i].w+.35,dot(-toLamp,mat3(viewMatrix)*uLampAxis[i].xyz));
    float firePower=i==${LAMPS.length-1}?1.-texture2D(uFireState,vec2(.5)).r:1.;
    IncidentLight lamp;lamp.color=uLampColor[i]*uLampPos[i].w*cone*firePower/(distance2+.14);lamp.direction=toLamp;lamp.visible=true;
    RE_Direct(lamp,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
   }`);
 };
 const key=material.customProgramCacheKey?.call(material)??'';
 material.customProgramCacheKey=()=>key+'-lamps';
 return material;
}

export function buildHouse(group,{shared,surfaceMaterial,random,noise}){
 shared.uFireState??={value:null};
 const plain=(options)=>lampify(Object.assign(new THREE.MeshStandardMaterial(options),{onBeforeCompile(){}}),shared);
 const materials={
  plaster:lampify(Object.assign(surfaceMaterial('#eeeef2','plaster',shared),{envMapIntensity:1.08}),shared),
  floor:lampify(Object.assign(surfaceMaterial('#dedad0','floor',shared),{envMapIntensity:1.4}),shared),
  concrete:plain({color:'#8f8d88',roughness:.8}),
  frame:plain({color:'#26231f',roughness:.42,metalness:.65}),
  linen:plain({color:'#ece9e2',roughness:.92}),
  sofa:plain({color:'#dcd8cf',roughness:.95}),
  taupe:plain({color:'#837b70',roughness:.9}),
  charcoal:plain({color:'#2c2c2e',roughness:.7}),
  wood:plain({color:'#7c5c40',roughness:.55}),
  counter:plain({color:'#e9e6df',roughness:.28}),
  planter:plain({color:'#a8a49c',roughness:.85}),
  rust:plain({color:'#6a3d24',roughness:.85,metalness:.3}),
  bark:plain({color:'#6d5a45',roughness:.95}),
  lava:plain({color:'#141416',roughness:.9}),
  accent:plain({color:'#a39a8c',roughness:.8}),
  cabinet:plain({color:'#46525f',roughness:.45}),
  art:plain({color:'#d9d6cf',roughness:.8}),
 };
 const unlit={glow:new THREE.MeshBasicMaterial({color:new THREE.Color(3.1,2.5,1.75)}),soft:new THREE.MeshBasicMaterial({color:new THREE.Color(2.1,1.8,1.42)})};
 const glass=new THREE.MeshStandardMaterial({color:'#c9dbe0',roughness:.05,metalness:.1,transparent:true,opacity:.17,side:THREE.DoubleSide,depthWrite:false,envMapIntensity:2.2});
 const sheer=lampify(Object.assign(new THREE.MeshStandardMaterial({color:'#c9c4b9',roughness:.9,transparent:true,opacity:.74,side:THREE.DoubleSide,depthWrite:false}),{onBeforeCompile(){}}),shared);
 const leaf=lampify(Object.assign(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.72}),{onBeforeCompile(){}}),shared);
 const parts=new Map(),solid=[];
 // Everything is modelled square to the glass, then turned onto the site.
 const toSite=new THREE.Matrix4().compose(new THREE.Vector3(OX,0,OZ),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,-FACING,0)),new THREE.Vector3(1,1,1));
 const store=(key,geometry,collide)=>{
  const g=(geometry.index?geometry.toNonIndexed():geometry);g.deleteAttribute('uv');
  if(!parts.has(key))parts.set(key,[]);parts.get(key).push(g);
  if(collide)solid.push(g.clone());
 };
 const put=(key,geometry,collide=false)=>{geometry.applyMatrix4(toSite);store(key,geometry,collide);};
 const place=(g,u,y,v,yaw=0,pitch=0,roll=0)=>g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(u,y,v),new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,yaw,roll)),new THREE.Vector3(1,1,1)));
 const box=(key,u0,u1,y0,y1,v0,v1,collide=false)=>put(key,place(new THREE.BoxGeometry(u1-u0,y1-y0,v1-v0),(u0+u1)/2,(y0+y1)/2,(v0+v1)/2),collide);
 // Plates cut to the site: boxes in true world position, flat outlines extruded upward.
 const siteBox=(key,x0,x1,y0,y1,z0,z1,collide=false)=>store(key,new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0).translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),collide);
 const plate=(key,outline,y0,y1,collide=false)=>{
  const g=new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x,z])=>new THREE.Vector2(x,-z))),{depth:y1-y0,bevelEnabled:false});
  g.rotateX(-Math.PI/2);g.translate(0,y0,0);store(key,g,collide);
 };
 // Soft-cornered furniture. Rounded corners catch the light the way real edges do.
 function soft(w,h,d,r=.04,puff=0){
  const seg=5;let g=new THREE.BoxGeometry(w,h,d,seg,seg,seg);g.deleteAttribute('normal');g.deleteAttribute('uv');g=mergeVertices(g,1e-4);
  const half=new THREE.Vector3(w/2,h/2,d/2),inner=half.clone().subScalar(r),neg=inner.clone().negate(),p=g.attributes.position,v=new THREE.Vector3(),q=new THREE.Vector3(),n=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i);q.copy(v).clamp(neg,inner);n.copy(v).sub(q);
   if(n.lengthSq()>1e-9)v.copy(q).addScaledVector(n.normalize(),r);
   if(puff)v.y+=Math.sign(v.y)*puff*(1-(v.x/half.x)**2)*(1-(v.z/half.z)**2);
   p.setXYZ(i,v.x,v.y,v.z);
  }
  g.computeVertexNormals();return g;
 }
 const cushion=(key,w,h,d,u,y,v,yaw=0,pitch=0,roll=0,collide=false)=>put(key,place(soft(w,h,d,Math.min(h,w,d)*.24,h*.05),u,y,v,yaw,pitch,roll),collide);
 // A concrete lump with its surface chewed away, for rubble and spalled corners.
 function chunk(radius,seed){
  let g=new THREE.IcosahedronGeometry(radius,2);g.deleteAttribute('normal');g.deleteAttribute('uv');g=mergeVertices(g,1e-4);
  const p=g.attributes.position,v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).normalize();
   const a=noise(v.x*2.3+seed,v.y*2.3,v.z*2.3),s=.55+a*.75;
   p.setXYZ(i,v.x*radius*s*(1+Math.round(a*3)*.08),v.y*radius*s*.7,v.z*radius*s);
  }
  g.computeVertexNormals();return g;
 }
 // A sheet of glass broken along a jagged line, flat in the plane it was hung in.
 function shard(points,makePoint){
  const positions=[],c=points.reduce((s,p)=>[s[0]+p[0]/points.length,s[1]+p[1]/points.length],[0,0]);
  for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];positions.push(...makePoint(c),...makePoint(a),...makePoint(b));}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();put('glass',g);
 }
 const disc=(u,y,v,radius=.05)=>put('glow',place(new THREE.CylinderGeometry(radius,radius,.012,16),u,y,v));
 const Y=FLOOR;

 // ---- Structure -----------------------------------------------------------------
 plate('floor',SLAB_MAIN,2.2,FLOOR,true);
 plate('floor',SLAB_LOUNGE,2.2,LOUNGE,true);
 siteBox('plaster',RIGHT-.22,RIGHT,FLOOR,UNDER,-2.6,4.7,true);siteBox('plaster',RIGHT-.22,RIGHT,UNDER,CEILING,-1.95,4.7);   // back wall
 // The kerb the waves top: water that gets over stays on the floor as a shallow flood.
 box('floor',GLASS_U0,LOUNGE_U,FLOOR,FLOOR+KERB,STRIP_V-.13,STRIP_V,true);box('floor',GLASS_U0-.13,GLASS_U0,FLOOR,FLOOR+KERB,.85,STRIP_V,true);box('floor',-2.6,GLASS_U0,FLOOR,FLOOR+KERB,.72,.85,true);box('floor',-2.6,-2.47,FLOOR,FLOOR+KERB,-3.55,.85,true);
 box('plaster',4.45,4.7,FLOOR,CEILING,-3.55,0,true);                          // right wall
 box('plaster',GLASS_U1,4.7,FLOOR,UNDER,-.22,.04,true);                       // solid return beside the glass, washed by uplights
 box('plaster',-1.95,GLASS_U0,FLOOR,UNDER,INSIDE_V,-1.45,true);               // left wall, ending where the side glass was
 box('plaster',1.42,1.64,FLOOR,UNDER,INSIDE_V,-2.25,true);                    // kitchen partition
 // The main pier carries the deck.
 put('plaster',place(soft(.92,UNDER-FLOOR+.1,1.35,.08),-2.15,(FLOOR+UNDER)/2,.18),true);
 // Deck, roof and the upper floor's walls. None of these touch the water.
 plate('plaster',[plan(4.7,-3.55),plan(-4,-3.55),plan(-4,-2.4),plan(-5.59,-2.4),plan(-5.59,1.99),plan(GLASS_U0,1.99),plan(GLASS_U0,1.62),plan(4.7,1.62)],UNDER,DECK);
 plate('plaster',[plan(4.75,-3.55),plan(-4.02,-3.55),plan(-4.02,-1.02),plan(-2,-1.02),plan(-2,.3),plan(4.75,.3)],CEILING,ROOF);
 box('plaster',-1.95,-.9,DECK,CEILING,INSIDE_V,-.9);                         // white block beside the bedroom glass; the roof runs on past it
 box('plaster',GLASS_U1,4.7,DECK,CEILING,-1.17,-.9);
 for(let u=-1.2;u<4.4;u+=1.4)disc(u,CEILING-.008,.08,.055);
 for(let u=-.7;u<3.4;u+=1.75)disc(u,UNDER-.008,-1.7,.055);
 for(let u=-.9;u<4.4;u+=1.3)disc(u,UNDER-.008,.9);
 for(let u=-5;u<-2.2;u+=1.3)disc(u,UNDER-.008,.95);
 for(let u=.5;u<3;u+=2.2)disc(u,CEILING-.008,-1.8);
 // Little lights set into the floors, as in the reference: along the deck's edges and under the flood.
 for(let u=-5.3;u<-1.9;u+=1.1)disc(u,DECK+.006,1.82,.028);
 for(let v=-2.1;v<1.7;v+=1.25)disc(-5.4,DECK+.006,v,.028);
 for(let u=-1.3;u<3.8;u+=1)disc(u,FLOOR+.004,.72,.04);
 for(const [u,v] of [[2.5,1.95],[4.55,1.95],[2.5,5.25],[4.55,5.25],[2.5,3.6]])disc(u,LOUNGE+.004,v,.03);
 // Roof: a long skylight and three vents.
 box('frame',1,2.92,ROOF,ROOF+.05,-2.62,-1.42);box('soft',1.05,2.87,ROOF+.05,ROOF+.056,-2.57,-1.47);
 for(let v=-2.3;v<-1.5;v+=.28)box('frame',1,2.92,ROOF+.056,ROOF+.075,v,v+.04);
 for(const [u,d] of [[-1.03,.24],[-.6,.17],[.15,.24]])box('plaster',u-d/2,u+d/2,ROOF,ROOF+.2,-2.45-d/2,-2.45+d/2);

 // ---- Ground-floor glass ----------------------------------------------------------
 const panels=4,gw=(GLASS_U1-GLASS_U0)/panels,tall=UNDER-FLOOR;
 box('frame',GLASS_U0-.03,GLASS_U1,FLOOR,FLOOR+.045,-.03,.03);box('frame',GLASS_U0-.03,GLASS_U1,UNDER-.05,UNDER,-.03,.03);
 for(let i=0;i<=panels;i++){const u=GLASS_U0+i*gw;box('frame',u-.018,u+.018,FLOOR,UNDER,-.03,.03,true);}
 for(let i=2;i<panels;i++)box('glass',GLASS_U0+i*gw,GLASS_U0+(i+1)*gw,FLOOR,UNDER,-.008,.008,true);
 // First panel is smashed: a few daggers still stand in the frame. The second has been forced off its track.
 shard([[0,0],[gw,0],[gw,.5],[.74*gw,.2],[.56*gw,.82],[.34*gw,.28],[.2*gw,1.15],[.07*gw,.3],[0,.62]],([a,b])=>[GLASS_U0+a,FLOOR+b,0]);
 shard([[0,tall],[gw,tall],[gw,tall-.7],[.7*gw,tall-.25],[.42*gw,tall-.68],[.2*gw,tall-.22]],([a,b])=>[GLASS_U0+a,FLOOR+b,0]);
 {const g=new THREE.BoxGeometry(gw*.98,tall-.06,.016);place(g,GLASS_U0+1.72*gw,(FLOOR+UNDER)/2,-.3,.32,0,-.035);put('glass',g);
  const f=new THREE.BoxGeometry(gw*.98,.04,.04);place(f,GLASS_U0+1.72*gw,FLOOR+.04,-.3,.32,0,-.035);put('frame',f);}
 // Side glass toward the rocks is gone too, leaving an open way in.
 box('frame',GLASS_U0-.04,GLASS_U0+.04,UNDER-.05,UNDER,-1.45,-.03);
 shard([[0,tall],[.9,tall],[.9,tall-.6],[.6,tall-.3],[.3,tall-.72],[.08,tall-.3]],([a,b])=>[GLASS_U0,FLOOR+b,-1.4+a]);
 for(let i=0;i<46;i++){
  const u=GLASS_U0+random()*3.2,v=-1.2+random()*2.6,size=.03+random()*.07,g=new THREE.BufferGeometry();
  const a=random()*6.28,points=[0,1,2].flatMap(k=>[Math.cos(a+k*2.1)*size,.012+random()*.01,Math.sin(a+k*2.1)*size]);
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.computeVertexNormals();place(g,u,FLOOR,v);put('glass',g);
 }

 // ---- Ground-floor interior ---------------------------------------------------------
 box('taupe',-1.5,1.3,Y,Y+.012,-3,-.5);
 const lounge=-.2;
 cushion('sofa',2.2,.34,.95,lounge,Y+.19,-2.45,.09,0,0,true);
 cushion('sofa',2.2,.5,.3,lounge,Y+.42,-2.85,.09,0,0,true);
 cushion('linen',.65,.17,.72,lounge-.45,Y+.44,-2.4,.09);cushion('linen',.65,.17,.72,lounge+.3,Y+.44,-2.38,.09);cushion('linen',.5,.42,.13,lounge+.8,Y+.56,-2.66,.12,-.3);cushion('taupe',.44,.38,.12,lounge-.85,Y+.55,-2.74,-.2,-.3);
 // The coffee table has been shoved skew by the flood.
 put('wood',place(soft(1.2,.08,.64,.02),lounge+.1,Y+.29,-1.25,.42,0,.04));
 for(const [du,dv] of [[-.48,-.2],[.48,-.2],[-.48,.2],[.48,.2]])box('frame',lounge+.1+du-.02,lounge+.1+du+.02,Y,Y+.27,-1.25+dv-.02,-1.25+dv+.02,true);
 // Kitchen.
 const island=2.65;
 put('counter',place(soft(1.9,.62,.72,.015),island,Y+.31,-1.7),true);
 put('wood',place(soft(1.82,.06,.62,.015),island,Y+.03,-1.7));
 box('counter',1.64,4.45,Y,Y+.62,INSIDE_V,INSIDE_V+.55,true);
 box('cabinet',1.64,4.45,Y+1.32,Y+1.98,INSIDE_V,INSIDE_V+.3);box('cabinet',1.64,4.45,Y+.06,Y+.58,INSIDE_V+.54,INSIDE_V+.56);
 box('soft',1.64,4.45,Y+.66,Y+1.29,INSIDE_V+.002,INSIDE_V+.008);
 box('glow',1.64,4.45,Y+1.305,Y+1.32,INSIDE_V+.06,INSIDE_V+.24);
 for(const du of [-.6,0,.6]){
  put('charcoal',place(new THREE.CylinderGeometry(.16,.16,.05,16),island+du,Y+.5,-1.02));
  put('frame',place(new THREE.CylinderGeometry(.018,.018,.48,8),island+du,Y+.24,-1.02));
  put('frame',place(new THREE.CylinderGeometry(.006,.006,.6,6),island+du,UNDER-.3,-1.7));
  put('glow',place(new THREE.SphereGeometry(.06,12,8),island+du,UNDER-.63,-1.7));
 }
 put('charcoal',place(new THREE.CylinderGeometry(.17,.17,.05,16),3.45,Y+.09,-.45,0,1.3,.2));   // a stool on its side
 // Curtains: real folds, pooled in the wet at the foot.
 function curtain(u0,u1,y0,y1,v){
  const span=u1-u0,g=new THREE.PlaneGeometry(span,y1-y0,Math.max(12,Math.round(span*40)),4),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const a=(p.getX(i)+span/2)*22;p.setZ(i,Math.sin(a)*.035+Math.sin(a*.37)*.02);}
  g.computeVertexNormals();g.translate((u0+u1)/2,(y0+y1)/2,v);put('sheer',g);
 }
 curtain(GLASS_U0+.08,GLASS_U0+.7,Y,UNDER-.05,-.18);curtain(.45,.95,Y,UNDER-.05,-.18);curtain(3.15,3.75,Y,UNDER-.05,-.18);
 box('accent',GLASS_U0,1.42,Y,UNDER,INSIDE_V+.001,INSIDE_V+.012);
 box('frame',-1.3,.5,Y+.85,Y+1.75,INSIDE_V+.012,INSIDE_V+.024);box('art',-1.25,.45,Y+.9,Y+1.7,INSIDE_V+.024,INSIDE_V+.03);
 for(const [u,y,w,h] of [[-.9,1.2,.5,.1],[-.5,1.35,.34,.26],[-.12,1.15,.42,.09],[.1,1.42,.2,.18]])box('charcoal',u-w/2,u+w/2,Y+y,Y+y+h,INSIDE_V+.03,INSIDE_V+.034);
 box('soft',GLASS_U0+.15,4.4,UNDER-.012,UNDER-.004,-3.2,-2.95);box('soft',GLASS_U0+.15,GLASS_U1,UNDER-.012,UNDER-.004,-.34,-.24);

 // ---- Upper floor -------------------------------------------------------------------
 const UY=DECK,upperV=-.9,upperU=-.9;
 box('frame',upperU,GLASS_U1,UY,UY+.04,upperV-.03,upperV+.03);box('frame',upperU,GLASS_U1,CEILING-.05,CEILING,upperV-.03,upperV+.03);
 for(let i=0;i<=3;i++){const u=upperU+i*(GLASS_U1-upperU)/3;box('frame',u-.016,u+.016,UY,CEILING,upperV-.03,upperV+.03);if(i<3)box('glass',u,u+(GLASS_U1-upperU)/3,UY,CEILING,upperV-.008,upperV+.008);}
 box('taupe',-.5,3.9,UY,UY+.012,-3,-.7);
 const bedU=1.6;
 box('accent',-.9,4.45,UY,CEILING,INSIDE_V+.001,INSIDE_V+.012);
 box('charcoal',bedU-1.45,bedU+1.45,UY+.02,UY+1.15,INSIDE_V+.012,INSIDE_V+.09);
 box('frame',-.55,.05,UY+1.,UY+1.75,INSIDE_V+.012,INSIDE_V+.024);box('art',-.52,.02,UY+1.03,UY+1.72,INSIDE_V+.024,INSIDE_V+.03);
 for(const [u,y,w,h] of [[-.3,1.2,.24,.06],[-.18,1.36,.16,.2],[-.34,1.48,.16,.05]])box('charcoal',u-w/2,u+w/2,UY+y,UY+y+h,INSIDE_V+.03,INSIDE_V+.034);
 put('charcoal',place(soft(2.2,.22,1.8,.05),bedU,UY+.15,-2.3));
 put('linen',place(soft(2.1,.26,1.74,.09,.03),bedU,UY+.38,-2.3));
 put('taupe',place(soft(2.14,.09,.6,.04),bedU,UY+.5,-1.7));
 for(const du of [-.72,-.22,.28,.76])cushion('linen',.53,.22,.2,bedU+du,UY+.67,-3,du*.1,-.5);
 for(const du of [-1.36,1.36]){put('wood',place(soft(.4,.34,.36,.02),bedU+du,UY+.17,-3.05));put('soft',place(new THREE.SphereGeometry(.09,14,10),bedU+du,UY+.45,-3.05));}
 box('frame',3.5,4.1,UY+1.35,UY+1.85,INSIDE_V+.012,INSIDE_V+.024);box('art',3.53,4.07,UY+1.38,UY+1.82,INSIDE_V+.024,INSIDE_V+.03);
 box('soft',upperU+.08,upperU+.16,CEILING-.012,CEILING-.004,-3.2,-1.15);box('soft',3.7,3.78,CEILING-.012,CEILING-.004,-3.2,-1.15);
 curtain(upperU+.05,upperU+.7,UY,CEILING-.05,upperV-.16);curtain(GLASS_U1-.7,GLASS_U1-.05,UY,CEILING-.05,upperV-.16);
 box('soft',upperU+.1,4.4,CEILING-.012,CEILING-.004,-3.2,-2.95);box('soft',upperU+.1,GLASS_U1-.08,CEILING-.012,CEILING-.004,-1.17,-1.05);
 // Glass rails. One panel is gone, one is a stump, and a lounger has slid toward the edge.
 const railY=DECK,rail=(u0,v0,u1,v1,broken=false)=>{
  if(!broken){const g=new THREE.BoxGeometry(Math.hypot(u1-u0,v1-v0),.62,.014);place(g,(u0+u1)/2,railY+.31,(v0+v1)/2,-Math.atan2(v1-v0,u1-u0));put('glass',g);}
  put('frame',place(new THREE.BoxGeometry(.012,.62,.012),u0,railY+.31,v0));
 };
 const railV=1.93,railU0=-5.53,span=.96;
 for(let i=0;i<4;i++){const u=railU0+i*span;if(i!==1)rail(u,railV,u+span,railV,i===2);}
 for(let i=0;i<4;i++){const v=-2.35+i*1.07;rail(railU0,v,railU0,v+1.07);}
 shard([[0,0],[span,0],[span,.3],[.6,.12],[.34,.44],[0,.2]],([a,b])=>[railU0+2*span+a,DECK+b,railV]);
 for(let i=0;i<6;i++){const u=GLASS_U0+i*1.05;rail(u,1.57,u+1.05,1.57);}
 for(let i=0;i<2;i++){const u=railU0+i*.78;rail(u,-2.38,u+.78,-2.38);}
 for(let i=0;i<3;i++){const v=-3.5+i*.37;rail(-3.98,v,-3.98,v+.37);}
 for(let i=0;i<2;i++){const u=-3.98+i*1.01;rail(u,-3.5,u+1.01,-3.5);}
 const lounger=(u,v,yaw=0,tilt=0)=>{
  put('wood',place(soft(.62,.04,1.75,.015),u,DECK+.17,v,yaw,tilt));
  cushion('linen',.58,.09,1.25,u,DECK+.23,v+.2,yaw,tilt);
  cushion('linen',.58,.09,.5,u-Math.sin(yaw)*.72,DECK+.36,v-Math.cos(yaw)*.72,yaw,tilt-.62);
 };
 lounger(-4.5,.42,.32);lounger(-3.6,.56,.18,.04);
 put('wood',place(new THREE.CylinderGeometry(.14,.14,.3,16),-4.06,DECK+.15,.3));

 // ---- Lounge deck -------------------------------------------------------------------
 const LY=LOUNGE,fire=[3.6,4.55],su=1.5,sv=.35;
 // Water must reach the burner, not merely touch the concrete table's foot.
 shared.houseFire={x:planX(...fire),z:planZ(...fire),height:LY+.425,halfWidth:.36};
 put('concrete',place(soft(1.06,.42,1.06,.015),fire[0],LY+.21,fire[1]),true);
 put('lava',place(soft(.72,.03,.72,.01),fire[0],LY+.425,fire[1]));
 for(let i=0;i<44;i++)put('lava',place(new THREE.IcosahedronGeometry(.03+random()*.028,0),fire[0]-.34+random()*.68,LY+.45,fire[1]-.34+random()*.68,random()*6,random()*6));
 // L-shaped outdoor sofa on a glowing plinth.
 put('planter',place(soft(2,.12,.86,.015),3.42+su,LY+.11,2.32+sv),true);put('planter',place(soft(.84,.12,1.24,.015),4.0+su,LY+.11,3.24+sv),true);
 box('glow',2.46+su,4.38+su,LY+.012,LY+.024,1.92+sv,2.72+sv);
 cushion('sofa',1.95,.3,.8,3.42+su,LY+.3,2.34+sv,0,0,0,true);cushion('sofa',.8,.3,1.2,4+su,LY+.3,3.26+sv,0,0,0,true);
 cushion('sofa',1.95,.42,.24,3.42+su,LY+.58,1.98+sv,0,-.12);cushion('sofa',.24,.42,1.85,4.36+su,LY+.58,2.86+sv,0,0,.12);
 cushion('linen',.74,.42,.2,2.9+su,LY+.66,2.14+sv,-.08,-.32);cushion('linen',.74,.42,.2,3.66+su,LY+.66,2.12+sv,.04,-.32);cushion('linen',.2,.42,.74,4.2+su,LY+.66,3.2+sv,0,0,.32);
 // Stairs from the deck down into the surf, lit under each nosing.
 const steps=5,run=.32,rise=(LOUNGE-3.14)/steps;
 for(let i=0;i<steps;i++){
  const top=LOUNGE-(i+1)*rise,v0=LOUNGE_V+i*run;
  box('plaster',3.6,EDGE,2.2,top,v0,v0+run,true);
  box('glow',3.64,6,top-.06,top-.028,v0+run-.012,v0+run+.004);
 }
 // Planted hedge running up the right side of the block.
 siteBox('plaster',6.5,RIGHT,2.2,FLOOR+.62,4.7,EDGE,true);
 const hedgeTop=FLOOR+.62;

 // ---- Damage: torn slab edge, rubble, debris ----------------------------------------
 for(let i=0;i<14;i++){const u=-1.6+random()*3.8,v=1.82+random()*.9,g=chunk(.05+random()*.1,i*3.1);place(g,u,FLOOR-.62+random()*.14,v,random()*6,random()*2);put('concrete',g,i%2===0);}
 put('planter',place(new THREE.CylinderGeometry(.22,.16,.44,20),2.0,FLOOR+.18,1.1,.5,0,Math.PI/2-.08),true);   // a pot on its side

 // ---- Plants -------------------------------------------------------------------------
 const leaves=[];
 const leafQuad=(p,dir,side,length,width,color)=>{
  const a=p.clone().addScaledVector(side,width),b=p.clone().addScaledVector(dir,length*.5).addScaledVector(side,-width),c=p.clone().addScaledVector(dir,length),d=p.clone().addScaledVector(dir,length*.5).addScaledVector(side,width);
  leaves.push([a,b,c,a,c,d].map(v=>[v.x,v.y,v.z,color.r,color.g,color.b]));
 };
 const palette=[new THREE.Color('#4a5c3c'),new THREE.Color('#62744c'),new THREE.Color('#3b4e32'),new THREE.Color('#78885e')];
 const palmGreen=[new THREE.Color('#2f4d25'),new THREE.Color('#3f6330'),new THREE.Color('#25401f')];
 function palm(x,y,z,scale){
  store('plaster',new THREE.CylinderGeometry(.26*scale,.19*scale,.5*scale,24).translate(x,y+.25*scale,z));
  const fronds=19,up=new THREE.Vector3();
  for(let f=0;f<fronds;f++){
   const yaw=f/fronds*Math.PI*2*1.618+random(),rise=.8+random()*.95,len=(.62+random()*.36)*scale;
   const out=new THREE.Vector3(Math.cos(yaw),0,Math.sin(yaw)),side=new THREE.Vector3(-out.z,0,out.x);
   for(let s=2;s<20;s++){
    const t=s/20,root=new THREE.Vector3(x,y+.7*scale,z).addScaledVector(out,t*len).setY(y+.7*scale+Math.sin(t*2.2)*rise*len*.6-t*t*.4*len);
    const size=.3*scale*Math.sin(Math.min(t*1.15,1)*Math.PI)**.5+.03;
    for(const dirSign of [-1,1]){
     up.copy(side).multiplyScalar(dirSign).addScaledVector(out,.35).add(new THREE.Vector3(0,-.42,0)).normalize();
     leafQuad(root,up,out,size,.02*scale,palmGreen[(f+s)%3]);
    }
   }
  }
  store('bark',new THREE.CylinderGeometry(.02*scale,.035*scale,.3*scale,8).translate(x,y+.62*scale,z));
 }
 palm(planX(-4.98,-2),DECK,planZ(-4.98,-2),1.45);palm(planX(-2.44,.28),DECK,planZ(-2.44,.28),.85);
 function bush(x,y,z,radius,count,tone=0){
  const c=new THREE.Vector3(x,y,z);
  for(let i=0;i<count;i++){
   const a=random()*6.283,b=Math.acos(2*random()-1),r=radius*Math.cbrt(random());
   const p=new THREE.Vector3(Math.sin(b)*Math.cos(a),Math.cos(b)*.82,Math.sin(b)*Math.sin(a)).multiplyScalar(r).add(c);
   const dir=new THREE.Vector3(random()-.5,random()-.3,random()-.5).normalize(),side=new THREE.Vector3(random()-.5,random()-.5,random()-.5).cross(dir).normalize();
   const color=palette[(tone+Math.floor(random()*4))%4].clone().multiplyScalar(.75+.5*random()*(p.y-c.y+radius)/(2*radius)+.2);
   leafQuad(p,dir,side,.09+random()*.04,.015,color);
  }
 }
 // Two olive trees in the hedge, lit from below.
 const olive=(base,scale=1)=>{
  const limb=(points,radius)=>{const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p).multiplyScalar(scale).add(base)));store('bark',new THREE.TubeGeometry(curve,14,radius*scale,8,false));};
  limb([[0,0,0],[.04,.7,.03],[-.08,1.25,.02],[-.1,1.65,.06]],.085);
  limb([[-.1,1.45,.05],[-.5,2,-.1],[-.95,2.5,-.2]],.042);limb([[-.1,1.55,.05],[.3,2.15,.28],[.5,2.75,.42]],.04);limb([[-.1,1.65,.06],[-.25,2.3,.45],[-.45,3,.7]],.036);limb([[-.08,1.5,.0],[.25,2.05,-.4],[.45,2.6,-.7]],.034);limb([[-.1,1.65,.06],[-.05,2.4,-.1],[-.1,3.15,-.15]],.036);
  for(const [dx,dy,dz,r,n] of [[-1,2.65,-.25,.72,1500],[.55,2.9,.45,.66,1350],[-.5,3.15,.75,.68,1350],[.5,2.75,-.75,.62,1200],[-.12,3.35,-.15,.78,1650],[-.6,2.5,.4,.5,650],[.15,2.5,.1,.5,700]])bush(base.x+dx*scale,base.y+dy*scale,base.z+dz*scale,r*scale,n);
 };
 olive(new THREE.Vector3(9.2,hedgeTop,5.4),.86);olive(new THREE.Vector3(11.7,hedgeTop,5.55),.6);
 // The hedge itself, with warm lights tucked in among the leaves.
 for(let i=0;i<22;i++){const x=6.7+i/21*5+(random()-.5)*.3,z=4.98+random()*.85;bush(x,hedgeTop+.2+random()*.14,z,.3+random()*.08,190,i);}
 for(let x=7;x<11.5;x+=1.15)put('glow',new THREE.SphereGeometry(.035,10,8).translate(5.1,hedgeTop+.1,8.44-x));
 // A large agave at the seaward end of the hedge, and more beside the sofa.
 for(const [x,z,scale] of [[6.75,5.3,1.25],[7.3,5.72,.8],[9.4,5.45,.8]]){
  for(let b=0;b<24;b++){
   const a=b/24*6.283,tall=(.5+random()*.45)*scale,dir=new THREE.Vector3(Math.cos(a)*.62,1,Math.sin(a)*.62).normalize(),side=new THREE.Vector3(Math.sin(a),0,-Math.cos(a));
   leafQuad(new THREE.Vector3(x,hedgeTop,z),dir,side,tall,.032*scale,palette[b%4]);
  }
 }
 // Ivy spilling down the block's cut face from the hedge.
 for(let s=0;s<30;s++){
  const x=6.6+s*.17+random()*.08,z=6.04;let y=hedgeTop+.05;const end=hedgeTop-.3-random()*random()*1.5;
  for(;y>end;y-=.016){
   const p=new THREE.Vector3(x+Math.sin(y*7+s)*.05+(random()-.5)*.06,y,z+.015+random()*.09);
   leafQuad(p,new THREE.Vector3(random()-.5,-.4-random()*.5,random()).normalize(),new THREE.Vector3(1,0,0),.07,.026,palette[Math.floor(random()*4)]);
  }
 }
 // Planting along the roof's back edge.
 for(let i=0;i<9;i++)bush(11.78,ROOF+.12+random()*.08,1.55+i*.37+(random()-.5)*.1,.24,130,i);
 {const geometry=new THREE.BufferGeometry(),count=leaves.length*6,positions=new Float32Array(count*3),colors=new Float32Array(count*3);
  leaves.forEach((quad,i)=>quad.forEach((v,k)=>{positions.set(v.slice(0,3),(i*6+k)*3);colors.set(v.slice(3),(i*6+k)*3);}));
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,leaf);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);}

 // Living flame: a few crossed sheets whose shape is a rising noise field.
 const flame=new THREE.ShaderMaterial({uniforms:{uTime:shared.uTime??(shared.uTime={value:0}),uFireState:shared.uFireState},transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float uTime;uniform sampler2D uFireState;varying vec2 vUv;
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5),b=fract(sin(dot(i+vec2(1.,0.),vec2(127.1,311.7)))*43758.5),c=fract(sin(dot(i+vec2(0.,1.),vec2(127.1,311.7)))*43758.5),d=fract(sin(dot(i+vec2(1.,1.),vec2(127.1,311.7)))*43758.5);return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
   void main(){
    if(texture2D(uFireState,vec2(.5)).r>.5)discard;
    vec2 p=vec2(vUv.x*5.,vUv.y*1.7-uTime*1.5);float f=n(p)*.6+n(p*2.1+3.)*.3+n(p*4.3)*.1;
    float tongues=.5+.5*sin(vUv.x*19.+f*4.);
    float h=smoothstep(1.,.05,vUv.y/(.28+.72*f*tongues))*smoothstep(0.,.1,vUv.x)*smoothstep(1.,.9,vUv.x);
    vec3 c=mix(vec3(3.2,.75,.12),vec3(5.,3.4,1.2),smoothstep(.2,.9,h));
    gl_FragColor=vec4(c*h*h,h);
   }`});
 for(const [dv,w,yaw] of [[0,.72,.6],[-.05,.66,1.3],[.05,.6,-.1]]){const q=new THREE.Mesh(new THREE.PlaneGeometry(w,.6),flame);q.position.set(planX(fire[0],fire[1]+dv),LY+.72,planZ(fire[0],fire[1]+dv));q.rotation.y=yaw;group.add(q);}

 // Merge and hand over.
 const keyed={...materials,...unlit,glass,sheer};
 for(const [key,list] of parts){
  const geometry=mergeGeometries(list.map(g=>{for(const name of Object.keys(g.attributes))if(name!=='position'&&name!=='normal')g.deleteAttribute(name);if(!g.attributes.normal)g.computeVertexNormals();return g;}));
  const mesh=new THREE.Mesh(geometry,keyed[key]);mesh.name=`House ${key}`;
  const clear=key==='glass'||key==='sheer'||key==='glow'||key==='soft';
  mesh.castShadow=!clear;mesh.receiveShadow=!clear&&key!=='glass';
  group.add(mesh);
 }
 const collider=new THREE.Mesh(mergeGeometries(solid.map(g=>{for(const name of Object.keys(g.attributes))if(name!=='position')g.deleteAttribute(name);return g;})));
 collider.name='House structure';collider.userData.house=true;
 return {colliders:[collider],posts:[]};
}
