import * as THREE from 'three';
import { batchStatic, box, beam, canvasTexture, material, seeded } from './kit.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const wrap = (x, length) => ((x % length) + length) % length;

function track(points) {
  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    distances.push(distances[i - 1] + points[i - 1].distanceTo(points[i]));
  }
  const length = distances.at(-1);
  function locate(distance, position, direction) {
    const d = Math.max(0, Math.min(distance, length - 1e-7));
    let lo = 0;
    let hi = distances.length - 1;
    while (hi - lo > 1) {
      const mid = (hi + lo) >> 1;
      if (distances[mid] < d) lo = mid;
      else hi = mid;
    }
    direction.subVectors(points[hi], points[lo]).normalize();
    position.copy(points[lo]).addScaledVector(direction, d - distances[lo]);
  }
  return { points, distances, length, locate };
}

function oval(left, right, middle, radius, height) {
  const points = [v3(left, height, middle + radius), v3(right, height, middle + radius)];
  for (let i = 1; i <= 26; i++) {
    const a = Math.PI * (0.5 - i / 26);
    points.push(v3(right + radius * Math.cos(a), height, middle + radius * Math.sin(a)));
  }
  points.push(v3(left, height, middle - radius));
  for (let i = 1; i <= 26; i++) {
    const a = -Math.PI * (0.5 + i / 26);
    points.push(v3(left + radius * Math.cos(a), height, middle + radius * Math.sin(a)));
  }
  return track(points);
}

// A belt section is swept along its actual dispatch path. The top's V coordinate
// is arc length in metres, so its tread moves at a consistent speed on inclines.
function ribbon(route, left, right, leftY, rightY) {
  const vertices = [], uv = [], indices = [];
  const points = route.points;
  const tangent = v3(0, 0, 0);
  for (let i = 0; i < points.length; i++) {
    tangent.subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(0, i - 1)]);
    const len = Math.hypot(tangent.x, tangent.z);
    const nx = -tangent.z / len;
    const nz = tangent.x / len;
    const p = points[i];
    vertices.push(p.x + nx * left, p.y + leftY, p.z + nz * left,
      p.x + nx * right, p.y + rightY, p.z + nz * right);
    uv.push(0, route.distances[i], 1, route.distances[i]);
    if (i > 0) {
      const j = i * 2;
      indices.push(j - 2, j - 1, j, j - 1, j + 1, j);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function patina(rng) {
  const tex = canvasTexture(768, 192, (c, w, h) => {
    c.fillStyle = '#b4ada0'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 20000; i++) {
      c.fillStyle = rng() > .5 ? 'rgba(32,32,29,.08)' : 'rgba(250,246,232,.12)';
      c.fillRect(rng() * w, rng() * h, rng() * 2 + 1, rng() * 2 + 1);
    }
    for (let i = 0; i < 36; i++) {
      c.fillStyle = 'rgba(57,46,42,.035)';
      c.fillRect(rng() * w, 0, 2 + rng() * 28, rng() * h * .92);
    }
    c.fillStyle = 'rgba(43,40,34,.23)'; c.fillRect(0, 0, 3, h); c.fillRect(0, h * .55, w, 1);
    for (let x = 36; x < w; x += 126) for (const y of [20, 89, 166]) {
      c.fillStyle = 'rgba(53,43,36,.4)'; c.beginPath(); c.arc(x, y, 1.8, 0, Math.PI * 2); c.fill();
    }
  });
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = 8;
  return tex;
}

function marking(label, heading) {
  return canvasTexture(512, 128, (c, w, h) => {
    c.fillStyle = '#152324'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#c9a066'; c.fillRect(0, 0, 10, h);
    c.fillStyle = '#e8dfc1'; c.font = '700 54px Arial'; c.fillText(label, 24, 61);
    c.font = '500 21px Arial'; c.fillText(heading, 27, 101);
    c.fillStyle = '#a5d7c5'; c.fillRect(w - 34, 20, 12, 12);
  });
}

function roundedCase() {
  const geom = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4);
  const pos = geom.attributes.position;
  const normal = geom.attributes.normal;
  const p = v3(0, 0, 0), inner = v3(0, 0, 0), delta = v3(0, 0, 0);
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    inner.copy(p).clampScalar(-.36, .36);
    delta.subVectors(p, inner).normalize();
    p.copy(inner).addScaledVector(delta, .14);
    pos.setXYZ(i, p.x, p.y, p.z); normal.setXYZ(i, delta.x, delta.y, delta.z);
  }
  return geom;
}

// The same two rows of linear work lights illuminate both fixed machinery and
// traveling bags. Evaluate each row's nearest fixture at the fragment's real
// position so a case picks up a highlight as it crosses the light.
function illuminateWorkHall(mat) {
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 workHallPosition;')
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec4 workHallLocal=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          workHallLocal=instanceMatrix*workHallLocal;
        #endif
        workHallPosition=(modelMatrix*workHallLocal).xyz;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 workHallPosition;
        vec3 workFixture(float startX, float stationY, float stationZ, float halfLength,
            vec3 lampColor, vec3 surface, vec3 n, vec3 viewDir, float gloss) {
          float cx=clamp(startX+22.*floor((workHallPosition.x-startX)/22.+.5),startX,startX+22.*floor((81.-startX)/22.));
          vec3 source=vec3(cx+clamp(workHallPosition.x-cx,-halfLength,halfLength),stationY,stationZ);
          vec3 ray=source-workHallPosition;
          float dist2=dot(ray,ray);
          vec3 l=normalize(mat3(viewMatrix)*ray);
          float incidence=max(dot(n,l),0.);
          float diffuse=.15+.85*incidence;
          vec3 halfway=normalize(viewDir+l);
          float spec=pow(max(dot(n,halfway),0.),mix(12.,44.,gloss))*(.009+.085*gloss)*incidence;
          return lampColor/(dist2+5.)*(surface*diffuse+vec3(spec));
        }`)
      .replace('#include <opaque_fragment>',`
        vec3 workView=normalize(vViewPosition);
        float polished=1.-roughnessFactor;
        outgoingLight += workFixture(-118.,-2.34,85.7,2.07,vec3(43.,43.,36.),
          diffuseColor.rgb,normal,workView,polished);
        outgoingLight += workFixture(-108.,-2.16,96.65,1.67,vec3(49.,39.,25.),
          diffuseColor.rgb,normal,workView,polished);
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=> 'meridian-baggage-work-lamps';
  mat.needsUpdate=true;
}

export function buildBaggage({ scene }) {
  const station = new THREE.Group(); station.name = 'Below grade • baggage handling';
  const dynamic = new THREE.Group();
  const fixed = new THREE.Group();
  station.add(fixed, dynamic); scene.add(station);
  const r = seeded(483);
  const arch = material(0x9a9283, .93, .03, { map: patina(r), emissive: 0x1d1812 });
  const slab = material(0x787672, .91, .04, { emissive: 0x1f1b16 });
  const steel = material(0x9ba49e, .43, .52, { emissive: 0x171913 });
  const dark = material(0x374746, .64, .44, { emissive: 0x13191a });
  const rail = material(0xc2953c, .53, .38, { emissive: 0x2c1b07 });
  const red = material(0x954835, .63, .25, { emissive: 0x291a12 });
  const pale = material(0xd0c6aa, .73, .1, { emissive: 0x29281c });
  const rubber = material(0x303638, .8, .06);
  const warmLight = new THREE.MeshBasicMaterial({color:new THREE.Color(2.1,1.51,.77)});
  const coolLight = new THREE.MeshBasicMaterial({color:new THREE.Color(1.02,1.7,1.61)});
  const strip = (x,y,z,w,h,d,m) => box(fixed,m,x,y,z,w,h,d);
  const tube = (a,b,radius,mat) => beam(fixed,mat,a,b,radius,8);
  const lampPool = canvasTexture(128,128,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,2,w/2,h/2,w/2);
    g.addColorStop(0,'rgba(255,212,140,.9)'); g.addColorStop(.55,'rgba(242,198,131,.45)'); g.addColorStop(1,'rgba(233,181,117,0)');
    c.fillStyle=g; c.fillRect(0,0,w,h);
  });
  const warmPool = new THREE.MeshBasicMaterial({ map:lampPool,transparent:true,depthWrite:false,
    color:0xffd496,blending:THREE.AdditiveBlending,opacity:.31 });
  const coolPool = warmPool.clone(); coolPool.color.set(0x94d5de); coolPool.opacity=.23;
  const poolGeo = new THREE.PlaneGeometry(1,1);
  function pool(x,y,z,w,h,floor,cool=false) {
    const o = new THREE.Mesh(poolGeo,cool?coolPool:warmPool);
    o.position.set(x,y,z); o.scale.set(w,h,1);
    if (floor) o.rotation.x=-Math.PI/2;
    fixed.add(o);
  }

  strip(-20,-14.3,84.7,206,.64,39.1,slab);
  // Paint the actual finished floor as a plan. Broad ambient occlusion belongs
  // below the overhead machinery, while narrow joints stay in the floor plane.
  const floorMap=canvasTexture(2048,384,(c,w,h)=>{
    c.fillStyle='#918d83'; c.fillRect(0,0,w,h);
    const fx=x=>(x+123)*w/206, fz=z=>(z-65.15)*h/39.1;
    for(let n=0;n<26000;n++) {
      c.fillStyle=r()>.5?'rgba(247,239,223,.09)':'rgba(35,38,32,.08)';
      c.fillRect(r()*w,r()*h,.8+r()*1.8,.8+r()*1.2);
    }
    for(const [z,sw,alpha] of [[72,9,.54],[85.25,4,.33],[97.5,4,.40],[81,1.3,.21]]) {
      const mid=fz(z),size=sw*h/39.1;
      const g=c.createLinearGradient(0,mid-size,0,mid+size);
      g.addColorStop(0,'rgba(33,29,21,0)');g.addColorStop(.5,'rgba(33,29,21,'+alpha+')');g.addColorStop(1,'rgba(33,29,21,0)');
      c.fillStyle=g;c.fillRect(0,mid-size,w,size*2);
    }
    c.strokeStyle='rgba(40,38,31,.26)'; c.lineWidth=1;
    for(let x=-120;x<82;x+=8) {c.beginPath();c.moveTo(fx(x),0);c.lineTo(fx(x),h);c.stroke();}
    for(let z=69;z<103;z+=8) {c.beginPath();c.moveTo(0,fz(z));c.lineTo(w,fz(z));c.stroke();}
    for(const x of [-82,-18,45]){
      c.save();c.translate(fx(x-4),fz(96));c.rotate(-.19);c.fillStyle='rgba(54,48,37,.23)'; c.fillRect(-27,-19,56,42);c.restore();
    }
    for(const x of [-99,-65,-33,1,34,66]){
      c.fillStyle='#423f37';c.fillRect(fx(x),fz(96),30,5);
      c.fillStyle='#827f74';for(let i=2;i<30;i+=3)c.fillRect(fx(x)+i,fz(96),1,5);
    }
  });
  const finish=new THREE.Mesh(new THREE.PlaneGeometry(206,39.1),material(0xc5c3bd,.8,.07,{map:floorMap,emissive:0x151512}));
  finish.rotation.x=-Math.PI/2;finish.position.set(-20,-13.966,84.7);finish.receiveShadow=true;fixed.add(finish);
  strip(-20,-7.45,65.45,206,13.5,.75,arch);
  for (const x of [-122.7,82.7]) strip(x,-7.6,84.4,.6,13.3,38.4,arch);
  strip(-20,-.81,73,206,.52,16,slab);
  strip(-20,-14.23,104.1,206,.55,.31,dark);
  strip(-20,-13.99,103.94,206,.13,.12,steel);
  strip(-20,-12.4,66.03,205,.13,.12,rail);
  strip(-20,-6.3,71.3,203,.42,10.1,slab);
  strip(-20,-6.45,76.28,203,.6,.22,dark);
  // Mechanical pipe racks, flanged fire main, overhead duct and hangers.
  for (const [z,y,radius,mat] of [[66.45,-3.12,.22,red],[66.5,-3.88,.15,steel],[67.3,-2.15,.30,steel],[67.93,-2.14,.19,steel]]) {
    tube([-121,y,z],[81,y,z],radius,mat);
    for (let x=-116;x<82;x+=12) tube([x,y,z],[x+.14,y,z],radius+.045,dark);
  }
  strip(-20,-2.32,72.6,202,1.2,2.3,steel);
  for(let x=-117;x<82;x+=6.2) strip(x,-2.32,72.6,.11,1.29,2.38,dark);
  for(let x=-118;x<82;x+=12.5) {
    strip(x,-4.4,66.2,.32,8.1,.65,slab);
    strip(x,-1.04,74.2,.36,.57,16.2,steel);
    strip(x,-3.16,74.23,4,.24,.44,dark);
    strip(x,-3.32,74.23,3.65,.09,.27,warmLight);
    pool(x,-6.065,72.5,13.5,9.4,true);
    pool(x,-6.9,65.845,14.2,13.5,false);
  }
  for(let x=-116;x<78;x+=9.2) {
    strip(x,-5.18,76,.092,1.9,.093,rail);
    strip(x,-9.9,71.3,.33,7.68,.33,steel);
    strip(x,-13.91,71.3,.8,.15,.72,slab);
  }
  for(const y of [-4.63,-5.27]) strip(-19.5,y,76,201,.072,.072,rail);
  // Panelled roller shutters, control boxes and vertical access on the rear deck.
  for (let i=0; i<6; i++) {
    const x=-103+i*32;
    strip(x,-8.85,66.02,7.1,10.3,.35,dark);
    strip(x,-10.24,66.26,6.1,7.17,.22,steel);
    for(let k=0;k<13;k++) strip(x,-13.53+k*.51,66.415,5.97,.06,.05,dark);
    strip(x+5,-8.42,66.35,1.68,2.4,.72,pale);
    strip(x+4.75,-8.3,66.75,.12,.52,.08,dark);
    strip(x+4.66,-7.65,66.75,.12,.09,.06,coolLight);
    for(const side of [-.34,.34]) tube([x-5.2+side,-13.85,67],[x-5.2+side,-4.2,67],.055,rail);
    for(let y=-13.5;y<-4.1;y+=.47) tube([x-5.55,y,67],[x-4.85,y,67],.041,steel);
  }
  // Exposed service road with separate maintenance turnouts.
  strip(-20,-13.94,101.4,204,.075,5.0,dark);
  for (const z of [98.98,103.79]) strip(-20,-13.891,z,204,.016,.105,rail);
  for(let x=-118;x<78;x+=8.8) strip(x,-13.894,101.4,3.0,.017,.13,pale);
  for (const x of [-118.9,78.9]) {
    strip(x,-9.58,96.1,1.16,8.6,1.22,slab);
    strip(x,-7.5,100.2,1.18,.63,7.8,slab);
    for(let y=-13.3;y<-9.9;y+=.79) strip(x,-.01+y,96.1,1.19,.28,1.25,rail);
  }

  const beltTexture = canvasTexture(96,128,(c,w,h)=>{
    c.fillStyle='#828987'; c.fillRect(0,0,w,h);
    for(let i=0;i<h;i+=4) {c.fillStyle='rgba(15,19,19,.14)'; c.fillRect(0,i,w,1);}
    c.fillStyle='#424b4b'; c.fillRect(0,0,w,3); c.fillStyle='#a2a6a0'; c.fillRect(0,3,w,1);
    for(let k=0;k<450;k++){c.fillStyle='rgba(60,64,59,.1)'; c.fillRect(r()*w,r()*h,1,1);}
    for (const x of [3,w-5]) {c.fillStyle='#b4b5a2';c.fillRect(x,3,1,4);}
  });
  beltTexture.wrapT=THREE.RepeatWrapping;
  const belting=material(0x666d69,.8,.09,{map:beltTexture,emissive:0x141b19});
  belting.side=THREE.DoubleSide;
  const cheek=steel.clone(); cheek.side=THREE.DoubleSide;
  const trim=dark.clone(); trim.side=THREE.DoubleSide;
  const yellowEdge=rail.clone(); yellowEdge.side=THREE.DoubleSide;
  const sweep=(route,l,r,y1,y2,mat)=>{
    const o=new THREE.Mesh(ribbon(route,l,r,y1,y2),mat); o.receiveShadow=true; fixed.add(o);
  };
  function machine(route,width,standSpacing,edges) {
    const w=width*.5;
    sweep(route,-w,w,0,0,belting);
    for(const side of [-1,1]){
      sweep(route,side*(w+.19),side*(w+.19),-.50,.14,cheek);
      sweep(route,side*(w+.19),side*w,.14,.14,trim);
      if(edges) sweep(route,side*(w+.21),side*(w+.21),-.04,.065,yellowEdge);
    }
    const p=v3(0,0,0),dir=v3(0,0,0);
    for(let d=1.2;d<route.length;d+=standSpacing){
      route.locate(d,p,dir);
      for(const side of [-1,1]){
        const dx=p.x-dir.z*w*.82*side,dz=p.z+dir.x*w*.82*side;
        const height=p.y+13.96-.44;
        strip(dx,-13.97+height/2,dz,.185,height,.19,steel);
        strip(dx,-13.88,dz,.49,.15,.49,dark);
      }
      tube([p.x-dir.z*w,p.y-.55,p.z+dir.x*w],[p.x+dir.z*w,p.y-.55,p.z-dir.x*w],.119,dark);
    }
  }
  const sorter=oval(-106,66,91.3,6.2,-5.80);
  machine(sorter,2.48,10,true);
  // Scan towers sit over the straight carrier path. Empty space beneath each
  // reader is tall enough for the largest hard case and its carrier plate.
  for (const [i,x] of [-94,-43,12,61].entries()) {
    const z=97.5;
    for(const side of [-1,1]) strip(x,-5.0,z+side*1.65,.25,2.5,.24,dark);
    strip(x,-3.82,z,.86,.49,3.53,steel);
    strip(x,-4.1,z,.33,.12,2.72,i%2?coolLight:warmLight);
    strip(x+.39,-3.79,z+1.82,.3,.36,.11,rail);
    pool(x,-13.895,94.1,14.8,12,true,i%2===1);
  }
  // Riveted stringers, motor drives and frame bracing support each span.
  for(const z of [85.1,97.5]) {
    strip(-20,-6.44,z+1.07,171.8,.16,.24,dark);
    strip(-20,-6.44,z-1.07,171.8,.16,.24,dark);
    for(let x=-103;x<66;x+=5) {
      strip(x,-6.01,z+1.46,.16,.44,.06,dark);
      strip(x,-6.01,z-1.46,.16,.44,.06,dark);
    }
    for(let x=-97;x<65;x+=22.2) {
      strip(x,-6.03,z+1.75,.66,.60,.59,dark);
      tube([x+.1,-6.11,z+1.83],[x+1.08,-6.11,z+1.83],.26,steel);
      for(let f=0;f<6;f++) tube([x+.26+f*.12,-6.11,z+1.83],[x+.30+f*.12,-6.11,z+1.83],.31,dark);
      strip(x+.3,-5.76,z+1.83,.36,.12,.38,rail);
    }
  }
  const post=v3(0,0,0),along=v3(0,0,0);
  for(let d=1.2;d<sorter.length;d+=10) {
    sorter.locate(d,post,along);
    if(Math.abs(along.z)>.05) continue;
    const z=post.z+2.48*.5*.82;
    for(const side of [-1,1]) tube([post.x+side*2.2,-6.46,z],[post.x,-9.21,z],.078,steel);
    strip(post.x,-9.21,z,.26,.28,.28,dark);
  }
  // Stereo readers behind the main loop, with suspended flexible curtains
  // at the portal openings and inspection access doors on their front panels.
  for(const x of [-70,27]){
    const z=85.1;
    for(const sg of [-1,1])strip(x,-4.85,z+sg*1.52,5.05,2.12,.32,steel);
    strip(x,-3.70,z,5.14,.40,3.39,pale);
    strip(x,-4.87,z+1.70,4.41,1.46,.09,dark);
    for(const dx of [-1.39,0,1.39]) {
      strip(x+dx,-4.90,z+1.77,1.30,1.34,.12,pale);
      strip(x+dx+.43,-4.92,z+1.844,.052,.24,.03,dark);
    }
    for(const sx of [-2.46,2.46]) for(let j=0;j<10;j++)
      strip(x+sx,-4.38,z-1.25+j*.27,.075,1.03,.249,rubber);
    strip(x,-3.84,z+1.72,3.35,.073,.082,coolLight);
    strip(x-.9,-4.79,z+1.88,.69,.44,.05,dark);
    strip(x-.9,-4.79,z+1.914,.53,.30,.03,coolLight);
  }
  // Aluminium unit-load containers staged on roller stands behind the road.
  const uldShape=new THREE.Shape();
  uldShape.moveTo(-1.46,.1);uldShape.lineTo(-1.02,-.87);uldShape.lineTo(1.46,-.87);uldShape.lineTo(1.46,.87);uldShape.lineTo(-1.46,.87);uldShape.closePath();
  const uldGeom=new THREE.ExtrudeGeometry(uldShape,{depth:1.51,bevelEnabled:true,bevelThickness:.07,bevelSize:.05,bevelSegments:1});
  for(const x of [-101,-97.5,-94,-61,-57.5,-54,-4.8,-1.3,2.2,28.5,32,64,67.5]) {
    const z=91.5+r()*.48;
    strip(x,-13.49,z+.7,3.11,.38,1.91,dark);
    for(const dx of [-.95,.95])tube([x+dx,-13.67,z+.04],[x+dx,-13.67,z+1.64],.24,rubber);
    const o=new THREE.Mesh(uldGeom,steel);o.position.set(x,-12.42,z);fixed.add(o);
    strip(x+.20,-12.40,z+1.60,2.23,1.35,.055,pale);
    for (const dx of [-.68,.66]) strip(x+dx,-12.4,z+1.64,.063,1.48,.029,dark);
    strip(x+.20,-11.75,z+1.64,2.25,.071,.032,steel);
    strip(x+.85,-12.65,z+1.65,.49,.21,.03,dark);
  }
  const gates=[-82,-18,45];
  const discharges=[],signals=[],paddles=[];
  const makeSpline=(p)=>track(new THREE.CatmullRomCurve3(p.map(a=>v3(...a)),false,'centripetal').getPoints(56));
  function rearDistance(x){return (66+106)+sorter.distances[27]-sorter.distances[1]+(66-x);}
  for(const [index,x] of gates.entries()) {
    const path=makeSpline([[x+12,-5.80,85.10],[x+10,-5.94,85.45],[x+7,-6.42,86.55],
      [x+3,-7.4,89.4],[x-.8,-8.6,93.05],[x-3.2,-9.56,96.2],[x-4.0,-10.28,98.2]]);
    discharges.push(path); machine(path,1.52,3.25,false);
    const pivot=new THREE.Group();
    pivot.position.set(x+12,-5.68,84.23);
    const arm=box(pivot,rail,-1.1,.19,0,2.28,.37,.16);
    const foot=box(pivot,dark,-1.08,.01,0,2.25,.08,.22);
    arm.castShadow=foot.castShadow=false;
    paddles.push(pivot); dynamic.add(pivot);
    // Destination cradle with roller end, protective mesh and tonneau of waiting dolly.
    strip(x-4.4,-12.68,98.7,3.55,.37,1.95,dark);
    for(const side of [-1,1]) {
      strip(x-4.4,-11.91,98.7+side*.94,3.50,1.48,.1,steel);
      strip(x-4.4,-11.14,98.7+side*.94,3.58,.11,.12,rail);
      for(const xx of [-1.12,1.12]) tube([x-4.4+xx,-13.17,98.7+side*.78],[x-4.4+xx,-13.17,98.7+side*1.03],.40,rubber);
    }
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(.24,.26,.24),coolLight);
    lamp.position.set(x+8.8,-4.35,86.66); dynamic.add(lamp); signals.push(lamp);
    strip(x+8.8,-5.21,86.66,.13,1.56,.13,steel);
    // Local side lighting across the bag make-up machinery.
    strip(x-8,-10.68,91.8,.16,6.46,.16,steel);
    strip(x-8,-6.92,91.8,.85,1.2,1.15,dark);
    strip(x-7.94,-7.54,91.8,.64,.08,.9,warmLight);
    pool(x-8,-13.949,92.1,19,11,true);
    // Upper-deck operator cabinetry and LED channel display.
    strip(x-1,-4.95,72.3,6.5,2.4,2.45,dark);
    strip(x-1,-4.83,73.55,6.15,1.95,.14,pale);
    for(const dx of [-1.5,.5,2.3]) {
      strip(x+dx,-4.87,73.645,.04,1.9,.03,steel);
      strip(x+dx+.14,-5,73.65,.05,.32,.04,dark);
    }
    const panelTex=marking('BHS  /  0'+(index+1),'OUTBOUND    •    SORTATION');
    const board = new THREE.Mesh(new THREE.PlaneGeometry(7.47,1.87),new THREE.MeshBasicMaterial({map:panelTex}));
    board.position.set(x-1,-3.18,73.55); fixed.add(board);
  }
  const induction=makeSpline([[-30,-2.95,65.95],[-35,-3.4,69.7],[-41,-4.13,76.5],[-48,-5.0,82.1],[-52,-5.6,84.5],[-55,-5.8,85.1]]);
  machine(induction,1.75,4.5,true);
  // Visible continuous slatted incline from the terminal's check-in plenum.
  for(let i=0;i<4;i++){
    strip(-29.5+i*.54,-1.95,66.9,.30,1.9,.105,dark);
  }
  // Paired concrete columns and steel headers frame the sorting room in bays.
  // The near side is entirely open, preserving the sectional view from above.
  for(let x=-121;x<83;x+=25.1) {
    strip(x,-7.4,81.2,.56,13.1,.61,slab);
    strip(x,-13.79,81.2,.98,.32,1.0,slab);
    strip(x,-10.29,81.2,.61,2.75,.66,rail);
    for(let i=0;i<3;i++)strip(x,-11.32+i*.87,81.2,.631,.18,.681,dark);
    strip(x,-1.17,74,.46,.78,17.8,slab);
    strip(x,-4.15,81.55,4.1,.22,.30,steel);
    strip(x,-4.3,81.61,3.76,.075,.15,coolLight);
    pool(x,-13.94,82.5,13,11,true,true);
  }
  // Suspended batten luminaires over the induction lanes, plus cantilever
  // lamps on the forward conveyor's service side. Keep their view side open.
  const linearWhite=new THREE.MeshBasicMaterial({color:new THREE.Color(3.25,3.08,2.41)});
  const linearHoney=new THREE.MeshBasicMaterial({color:new THREE.Color(3.48,2.71,1.71)});
  for(let n=0;n<10;n++){
    const xx=-118+n*22;
    tube([xx,-1.28,80.8],[xx,-1.54,85.7],.09,steel);
    tube([xx,-1.72,82.0],[xx,-2.23,85.7],.052,steel);
    for(const dx of [-1.67,1.67]) {
      tube([xx,-1.54,85.7],[xx+dx,-2.16,85.7],.044,dark);
    }
    strip(xx,-2.18,85.7,4.48,.22,.48,dark);
    strip(xx,-2.32,85.7,4.14,.13,.39,linearWhite);
    const front=xx+10;
    if(front>81)continue;
    strip(front,-9.65,94.45,.15,8.55,.16,steel);
    strip(front,-4.13,94.45,.13,3.27,.14,steel);
    tube([front,-2.56,94.45],[front,-1.98,96.65],.084,steel);
    tube([front,-3.30,94.45],[front,-2.06,96.19],.048,dark);
    strip(front,-2.02,96.65,3.61,.20,.46,dark);
    strip(front,-2.15,96.65,3.34,.13,.37,linearHoney);
  }
  batchStatic(fixed);
  // Underground machinery receives ambient light. Its own ceiling strips and
  // baked pools provide local practical lighting without first-surface shadows.
  fixed.traverse(o=>{if(o.isMesh) o.castShadow=false;});

  const carriers=66, slotLength=sorter.length/carriers;
  const feedCount=Math.ceil(induction.length/slotLength), count=carriers+feedCount;
  const boxGeo=new THREE.BoxGeometry(1,1,1);
  const inst=(geometry,mat,n,name)=>{
    const m=new THREE.InstancedMesh(geometry,mat,n);
    m.name=name; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled=false; dynamic.add(m); return m;
  };
  const bodies=inst(roundedCase(),material(0xffffff,.54,.16,{emissive:0x111210}),count,'Moulded baggage cases');
  const bands=inst(boxGeo,dark,count,'Case closures');
  const tags=inst(boxGeo,pale,count,'Dispatch tags');
  const handles=inst(boxGeo,rubber,count,'Suitcase handles');
  const sleds=inst(boxGeo,trim,carriers,'Cross-belt carrier trays');
  const palette=[0xa03e30,0xbc965c,0x5a8384,0x46525f,0x844f39,0x74796b,0xb6a998,0x516c85,0x984f54,0x353d48];
  const luggage=Array.from({length:carriers},(_,i)=>{
    const color=new THREE.Color(palette[Math.floor(r()*palette.length)]);
    bodies.setColorAt(i,color);
    return {color,w:.78+r()*.55,d:.48+r()*.32,h:.37+r()*.28,angle:(r()-.5)*.44,lane:Math.floor(r()*3),round:NaN};
  });
  const dummy=new THREE.Object3D(),position=v3(0,0,0),direction=v3(0,0,0);
  const vanish=new THREE.Matrix4().makeScale(0,0,0);
  function placeBag(i,p,heading,b=luggage[i]) {
    const angle=heading+b.angle;
    const yaw=Math.cos(angle),sway=Math.sin(angle);
    const put=(mesh,x,y,z,w,h,d)=>{
      dummy.position.set(p.x+x*yaw+z*sway,p.y+y,p.z-x*sway+z*yaw);
      dummy.rotation.set(0,angle,0); dummy.scale.set(w,h,d); dummy.updateMatrix(); mesh.setMatrixAt(i,dummy.matrix);
    };
    put(bodies,0,b.h*.5+.07,0,b.w,b.h,b.d);
    put(bands,-b.w*.18,b.h*.5+.07,0,.046,b.h*.98,b.d*1.018);
    put(tags,b.w*.24,b.h+.074,-b.d*.14,.18,.024,.105);
    put(handles,b.w*.50,b.h*.54,0,.074,.074,b.d*.36);
  }
  const meter0=rearDistance(-55);
  const displacements=gates.map(x=>wrap(rearDistance(x+12)-meter0,sorter.length));
  // A tow tractor and its towbar-linked dollies use the lower service road.
  const road=oval(-112,72,94.65,6.85,-13.85);
  const wagons=[];
  for(let i=0;i<4;i++){
    const g=new THREE.Group();dynamic.add(g);wagons.push(g);
    const add=(m,x,y,z,w,h,d)=>box(g,m,x,y,z,w,h,d);
    add(dark,0,.54,0,i===0?3.32:2.8,.32,1.54);
    if(i===0){
      add(rail,.76,.98,0,1.74,.69,1.5); add(pale,-.67,1.09,0,1.36,.69,1.56);
      add(dark,-.76,1.55,0,.57,.45,.8);
      for(const xx of [-1.25,-.04])for(const zz of [-.71,.71]) add(steel,xx,1.7,zz,.07,1.27,.07);
      add(pale,-.65,2.34,0,1.48,.14,1.65);
      for(const zz of [-.53,.53]) add(warmLight,1.64,1.03,zz,.06,.19,.23);
    } else {
      add(steel,0,.79,0,2.79,.14,1.63);
      for (const zz of [-.76,.76]) {
        add(dark,0,1.55,zz,2.67,.06,.06);
        for(const xx of [-1.28,0,1.28])add(steel,xx,1.18,zz,.055,.78,.06);
      }
      add(slab,-.42,1.19,0,1.52,.66,1.27);
      add(red,.83,1.07,0,.79,.43,1.15);
      add(steel,1.81,.55,0,1.04,.08,.10);
    }
    for(const xx of [-.9,.9])for(const zz of [-.76,.76]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.19,12),rubber);
      wheel.rotation.x=Math.PI/2; wheel.position.set(xx,.37,zz);g.add(wheel);
    }
    batchStatic(g);
  }
  const litMaterials=new Set();
  station.traverse(o=>{
    if(o.isMesh && o.material.isMeshStandardMaterial)litMaterials.add(o.material);
  });
  for(const mat of litMaterials)illuminateWorkHall(mat);
  return function update(t,world) {
    const speed=2.85;
    beltTexture.offset.y=-wrap(t*speed,1);
    const triggered=[0,0,0];
    let feeding=0;
    for(let i=0;i<carriers;i++){
      const distance=t*speed+i*sorter.length/carriers;
      const d=wrap(distance,sorter.length);
      const afterInput=wrap(d-meter0,sorter.length);
      const untilInput=sorter.length-afterInput;
      if(untilInput<=induction.length && feeding<feedCount) {
        induction.locate(induction.length-untilInput,position,direction);
        const feeder=carriers+feeding++;
        bodies.setColorAt(feeder,luggage[i].color);
        placeBag(feeder,position,-Math.atan2(direction.z,direction.x),luggage[i]);
      }
      const pass=Math.floor((distance-meter0)/sorter.length);
      const bag=luggage[i];
      if(pass!==bag.round) {
        bag.round=pass;
        const w=gates.map((_,g)=>1+2.25*(world.gates?.[g]?.service||0));
        let roll=wrap(Math.sin(i*98.171+pass*11.73)*17251.973,1)*(w[0]+w[1]+w[2]);
        bag.lane=roll<w[0]?0:roll<w[0]+w[1]?1:2;
      }
      sorter.locate(d,position,direction);
      let angle=-Math.atan2(direction.z,direction.x);
      dummy.position.copy(position);dummy.position.y+=.035;
      dummy.scale.set(1.48,.062,1.58);dummy.rotation.set(0,angle,0);dummy.updateMatrix();
      sleds.setMatrixAt(i,dummy.matrix);
      const branchOffset=afterInput-displacements[bag.lane];
      if(branchOffset>=-.9 && branchOffset<2.6)
        triggered[bag.lane]=Math.max(triggered[bag.lane],Math.sin(Math.PI*(branchOffset+.9)/3.5));
      if(branchOffset>=0) {
        const dst=discharges[bag.lane];
        if(branchOffset>dst.length+1.4) {
          for(const m of [bodies,bands,tags,handles])m.setMatrixAt(i,vanish);
          continue;
        }
        dst.locate(branchOffset,position,direction);
        if(branchOffset>dst.length)position.y-=(branchOffset-dst.length)*1.24;
        angle=-Math.atan2(direction.z,direction.x);
      }
      placeBag(i,position,angle);
    }
    for(let i=carriers+feeding;i<count;i++)
      for(const mesh of [bodies,bands,tags,handles])mesh.setMatrixAt(i,vanish);
    bodies.instanceColor.needsUpdate=true;
    for(const m of [bodies,bands,tags,handles,sleds])m.instanceMatrix.needsUpdate=true;
    for(let i=0;i<3;i++) {
      signals[i].material=triggered[i]>.1?warmLight:coolLight;
      paddles[i].rotation.y=triggered[i]*.58;
    }
    for(let i=0;i<wagons.length;i++){
      road.locate(wrap(t*3.25+53-i*3.67,road.length),position,direction);
      wagons[i].position.copy(position);wagons[i].rotation.y=-Math.atan2(direction.z,direction.x);
    }
  };
}
