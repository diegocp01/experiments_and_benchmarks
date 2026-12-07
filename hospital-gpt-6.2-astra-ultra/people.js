import * as THREE from './vendor/three.module.js';

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;
const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const progress = (t, a, b) => ease((t - a) / (b - a));

function pivot(parent, x = 0, y = 0, z = 0) {
  const p = new THREE.Object3D();
  p.position.set(x, y, z);
  if (parent) parent.add(p);
  return p;
}

// Elliptical sections describe garments, skulls and shoes without hard joints.
function sections(rings, sides = 16) {
  const vertices = [], indices = [];
  for (const [y, width, depth, offset = 0] of rings) {
    for (let i = 0; i < sides; i++) {
      const a = TAU * i / sides;
      vertices.push(Math.sin(a) * width, y, Math.cos(a) * depth + offset);
    }
  }
  for (let j = 1; j < rings.length; j++) {
    for (let i = 0; i < sides; i++) {
      const a = (j - 1) * sides + i, b = (j - 1) * sides + (i + 1) % sides;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Model the forehead, eye sockets, cheekbones, nose and chin in one continuous surface.
function faceSurface() {
  const rings=[[-.50,.08,.13,.1],[-.45,.25,.315,.066],[-.36,.34,.396,.045],[-.22,.415,.45,.027],[-.03,.476,.48,.013],[.14,.486,.5,-.006],[.30,.457,.468,-.019],[.42,.354,.391,-.017],[.49,.191,.237,-.012],[.515,0,0,0]];
  const refined=[];
  for(let i=1;i<rings.length;i++)for(let j=0;j<4;j++)refined.push(rings[i].map((v,k)=>mix(rings[i-1][k],v,j/4)));
  refined.push(rings.at(-1));
  const sides=48, g=sections(refined,sides), pos=g.attributes.position;
  const gaussian=(v,a,s)=>Math.exp(-.5*((v-a)/s)**2);
  for(let i=0;i<pos.count;i++){
    const front=Math.cos(i%sides*TAU/sides);
    if(front<.25)continue;
    const x=pos.getX(i), y=pos.getY(i);
    let f=.11*gaussian(x,0,.071)*gaussian(y,-.032,.149)+.105*gaussian(x,0,.090)*gaussian(y,-.115,.055);
    f+=.044*gaussian(Math.abs(x),.096,.042)*gaussian(y,-.124,.049);
    f+=.043*gaussian(Math.abs(x),.24,.097)*gaussian(y,-.088,.076);
    f-=.048*gaussian(Math.abs(x),.192,.073)*gaussian(y,.046,.045);
    f+=.037*gaussian(Math.abs(x),.17,.089)*gaussian(y,.118,.049);
    f+=.032*gaussian(x,0,.16)*gaussian(y,-.315,.036);
    pos.setZ(i,pos.getZ(i)+f*front);
  }
  g.computeVertexNormals();return g;
}

// An asymmetric hairline leaves the forehead and ears exposed.
function scalp(style) {
  const sides=40, rings=12, pts=[],idx=[];
  const profile=[[-.28,.418,.447,.03],[-.03,.476,.48,.013],[.14,.486,.5,-.006],[.30,.457,.468,-.019],[.42,.354,.391,-.017],[.49,.191,.237,-.012],[.54,0,0,0]];
  for(let j=0;j<=rings;j++)for(let i=0;i<sides;i++){
    const a=i*TAU/sides, c=Math.cos(a), sn=Math.sin(a), t=j/rings;
    const base=-.047+.11*c+.195*Math.max(0,c)**2 + (style===2?.085:style===0?-.025:0)
      + (style===1 ? .077*sn*Math.max(0,c):0) + .018*Math.sin(5*a+.6)*Math.max(0,c);
    const y=mix(base,.538,t);
    const k=profile.findIndex(r=>r[0]>=y);
    const low=profile[Math.max(k-1,0)],hi=profile[k],frac=clamp((y-low[0])/(hi[0]-low[0]||1),0,1);
    const wave=(style===0?.005:.012)*Math.sin(a*17+t*2.2)*Math.sin(t*Math.PI);
    const extra=.026*(1-t)+wave;
    pts.push(sn*(mix(low[1],hi[1],frac)+extra),y,c*(mix(low[2],hi[2],frac)+extra)+mix(low[3],hi[3],frac));
  }
  for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){
    const a=j*sides+i,b=j*sides+(i+1)%sides;idx.push(a,b,a+sides,b,b+sides,a+sides);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();return g;
}

function figureWorkshop(scene) {
  const shapes = {
    box: new THREE.BoxGeometry(1, 1, 1),
    ball: new THREE.SphereGeometry(.5, 12, 9),
    cylinder: new THREE.CylinderGeometry(.5, .5, 1, 16),
    ring: new THREE.TorusGeometry(.46, .04, 7, 34),
    tubing: new THREE.CylinderGeometry(.5, .5, 1, 8),
    chest: sections([[-.51,0,0],[-.5,.46,.43],[-.37,.48,.47],[-.12,.43,.46],[.16,.46,.49],[.34,.5,.46],[.42,.47,.41],[.5,.25,.32],[.51,0,0]]),
    limb: sections([[-.5,.28,.31],[-.45,.37,.4],[-.2,.42,.42],[.12,.51,.50],[.34,.50,.48],[.48,.36,.36],[.5,0,0]],12),
    sleeve: sections([[-.5,0,0],[-.49,.49,.48],[-.32,.49,.46],[.15,.46,.5],[.33,.46,.48],[.48,.37,.41],[.5,0,0]],12),
    leg: sections([[-.5,0,0],[-.48,.36,.40],[-.3,.39,.43],[.10,.47,.5],[.28,.50,.5],[.47,.46,.44],[.5,0,0]],12),
    skull: faceSurface(), crop:scalp(0), parting:scalp(1), short:scalp(2),
    hair: sections([[-.5,.1,.10],[-.44,.42,.45],[-.32,.5,.5],[.05,.48,.50],[.34,.39,.41],[.49,.17,.19],[.5,0,0]],16),
    shoe: sections([[-.5,0,0],[-.48,.49,.5],[-.28,.5,.5],[.05,.46,.48],[.36,.39,.37,-.06],[.5,.32,.24,-.12]],12),
  };
  const rough = new THREE.MeshStandardMaterial({roughness:.78});
  const metal = new THREE.MeshStandardMaterial({roughness:.3,metalness:.72});
  const glass = new THREE.MeshStandardMaterial({color:0xc9e4e7,transparent:true,opacity:.19,roughness:.19,metalness:.12,depthWrite:false});
  const led = new THREE.MeshBasicMaterial({toneMapped:false});
  const finishes = { rough, metal, glass, led };
  const batches = new Map();
  const roots = [];
  const root = () => { const n = pivot(); roots.push(n); return n; };
  function part(parent, shape, color, x,y,z, w,h,d, finish='rough') {
    const n = pivot(parent,x,y,z);
    n.scale.set(w,h,d);
    const key = shape + ':' + finish;
    if (!batches.has(key)) batches.set(key,{geometry:shapes[shape], material:finishes[finish], items:[]});
    batches.get(key).items.push([n,color]);
    return n;
  }
  function bar(parent, color, start, end, width, finish='rough') {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end), dif = b.clone().sub(a);
    const m = part(parent,'tubing',color,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,width,dif.length(),width,finish);
    m.quaternion.setFromUnitVectors(UP, dif.normalize());
    return m;
  }
  function commit() {
    const tint = new THREE.Color();
    for (const batch of batches.values()) {
      const mesh = new THREE.InstancedMesh(batch.geometry,batch.material,batch.items.length);
      mesh.userData.dynamic = true;
      mesh.name = 'Hospital figures and lift';
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = batch.material === rough || batch.material === metal;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      batch.items.forEach(([,c],i)=>mesh.setColorAt(i,tint.set(c)));
      batch.mesh = mesh;
      scene.add(mesh);
    }
    return () => {
      for (const r of roots) r.updateMatrixWorld(true);
      for (const {mesh,items} of batches.values()) {
        for (let i=0; i<items.length; i++) mesh.setMatrixAt(i,items[i][0].matrixWorld);
        mesh.instanceMatrix.needsUpdate = true;
      }
    };
  }
  return {part,bar,root,commit};
}

const SKIN = [0xc28d70,0x925d43,0xe0b397,0xac785e,0x80523d,0xd59d80,0xbf8d77];
const HAIR = [0x322a29,0x272322,0x4b3930,0x352925,0x2b2727,0x725145,0x585453];
const CLOTHES = [
  [0x965941,0x4f5865],[0x6c7f91,0x605461],[0xccae83,0x455968],[0xaa7767,0x574e58],
  [0x6c7560,0x4a4a54],[0x937988,0x495462],[0xba9d83,0x3f5356],
];
const SCRUBS = [0x2d8190,0x508ca3,0x397b91,0x7b9baf,0x387479,0x628da6];
function makeFigure(work, id, role, opt={}) {
  const {part,bar} = work;
  const base = work.root(), rig = pivot(base);
  const scale = opt.scale || [1,.96,1.04,.98,1.03,.94,1.01][id % 7];
  base.scale.setScalar(scale);
  const skin = SKIN[id%SKIN.length], hair = [3,6,15,25].includes(id) ? 0x878580 : HAIR[id%HAIR.length];
  const civilian = ['visitor','patient'].includes(role), doctor=role==='doctor';
  const surgeon=role==='surgeon', emt=role==='emt', patient=role==='patient';
  const uniform = doctor ? 0xe2e7e5 : surgeon ? 0x3d998e : emt ? 0x324e60 : patient ? 0xaec0c4 : civilian ? CLOTHES[id%7][0] : SCRUBS[id%6];
  const pants = doctor ? 0x465b6a : surgeon ? 0x36867b : emt ? 0x354451 : patient ? 0x9dadb3 : civilian ? CLOTHES[id%7][1] : uniform;
  part(rig,'ball',pants,0,.899,-.007,.334,.192,.211);
  const torso = pivot(rig,0,1.065,0);
  const torsoWidth = [.395,.363,.405,.378][id%4];
  part(torso,'chest',uniform,0,.095,0,torsoWidth,doctor?.55:.46,.232);
  const neck = pivot(torso,0,.37,.003);
  part(neck,'cylinder',skin,0,-.015,0,.088,.104,.098);
  const head = pivot(neck,0,.105,0);
  head.rotation.x=.02;
  part(head,'skull',skin,0,0,0,.155,.214,.175);
  for (const s of [-1,1]) {
    part(head,'ball',skin,s*.075,-.004,-.003,.031,.053,.029);
    part(head,'ball',0xb29b87,s*.03,.009,.080,.025,.008,.009);
    part(head,'ball',0x413b33,s*.029,.009,.085,.009,.008,.004);
    const brow=part(head,'ball',hair,s*.031,.026,.085,.032,.006,.005);
    brow.rotation.z=s*.04;
  }
  if (id%7===1 || id===6) {
    for(const s of [-1,1]) {
      const lens=part(head,'ring',0x655952,s*.035,.008,.086,.061,.039,.05,'metal');
      lens.rotation.y=s*.15;bar(head,0x655952,[s*.06,.01,.076],[s*.078,.012,.003],.004,'metal');
    }
    bar(head,0x655952,[-.009,.012,.086],[.009,.012,.086],.005,'metal');
  }
  if (surgeon || opt.mask) {
    part(head,'ball',0xb5dad9,0,-.034,.07,.136,.086,.062);
    for(const s of [-1,1]) bar(head,0xdde9e4,[s*.053,-.032,.080],[s*.079,.004,.005],.005);
  } else {
    part(head,'ball',0x935d51,0,-.059,.088,.045,.006,.008);
  }
  const headwear = surgeon ? (id%2?0x559f9e:0x74b3c4) : hair;
  if(surgeon){
    part(head,'hair',headwear,0,.061,-.007,.168,.10,.19);
    part(head,'ball',headwear,0,.012,-.061,.156,.13,.087);
  } else {
    part(head,['parting','crop','short'][id%3],headwear,0,.002,-.003,.158,.217,.181);
    if(id%5===1) {
      const braid=part(head,'ball',hair,0,-.035,-.075,.138,.14,.057);
      braid.rotation.x=-.2;
    }
  }
  if (!surgeon && (id%3===0 || id%5===2)) {
    part(head,'ball',hair,0,-.033,-.098,.088,.081,.085);
    if(id%4===0) part(head,'ball',hair,0,-.077,-.092,.063,.10,.057);
  }
  if (doctor) {
    part(torso,'box',0x758e9a,0,.235,.109,.113,.124,.013);
    for (const s of [-1,1]) {
      const lapel = part(torso,'box',0xf3f2e9,s*.059,.209,.12,.045,.179,.013);
      lapel.rotation.z=-s*.35;
      part(torso,'box',0xc1d1d2,s*.105,-.035,.112,.082,.052,.011);
    }
    bar(torso,0x414b50,[-.052,.307,.088],[-.089,.213,.119],.011);
    bar(torso,0x414b50,[-.089,.213,.119],[-.087,.132,.122],.011);
    part(torso,'ball',0xb8c5c6,-.087,.121,.124,.038,.038,.014,'metal');
    bar(torso,0x414b50,[.045,.31,.089],[.065,.21,.118],.012);
  } else if (civilian && !patient) {
    const shade=new THREE.Color(uniform).multiplyScalar(.62);
    const trim=shade.getHex();
    if (id%3!==1) {
      part(torso,'box',trim,0,.088,.117,.011,.356,.007);
      for(const s of [-1,1]) {
        bar(torso,trim,[s*.052,.292,.088],[s*.025,.241,.114],.014);
        bar(torso,trim,[s*.130,.024,.105],[s*.09,-.022,.108],.012);
      }
      part(torso,'box',0x9b998d,0,.192,.124,.009,.038,.008,'metal');
    } else {
      part(torso,'ball',trim,0,.289,.004,.133,.044,.14);
    }
  } else if (!civilian) {
    for(const s of [-1,1]) bar(torso,0x335966,[s*.073,.282,.092],[0,.214,.118],.014);
  }
  if (!civilian) {
    part(torso,'box',0xecefe6,-.10,.14,.116,.055,.071,.012);
    part(torso,'box',0x4f7487,-.10,.152,.124,.043,.018,.005);
    if(emt) {
      part(torso,'box',0xb6c8ae,0,.033,.117,torsoWidth*.87,.036,.014);
      part(torso,'box',0xb6c8ae,0,.033,-.113,torsoWidth*.87,.036,.014);
      part(torso,'box',0x273339,.115,.18,.104,.049,.083,.04);
    }
  }
  const legs=[],arms=[];
  for(const s of [-1,1]) {
    const hip=pivot(rig,s*.089,.878,0), knee=pivot(hip,0,-.416,.003),ankle=pivot(knee,0,-.397,-.004);
    part(hip,'leg',pants,0,-.196,0,.173,.452,.18);
    part(knee,'leg',pants,0,-.187,-.004,.134,.424,.14);
    part(ankle,'shoe',civilian?0x524b49:0x829496,0,-.011,.051,.133,.12,.258);
    part(ankle,'shoe',civilian?0x827971:0xbdc8c6,0,-.049,.049,.135,.039,.26);
    legs.push({hip,knee,ankle});
    const shoulder = pivot(torso,s*torsoWidth*.433,.245,0), elbow=pivot(shoulder,s*.012,-.244,0),wrist=pivot(elbow,0,-.223,.003);
    const long = doctor || emt || civilian && !patient;
    part(shoulder,'limb',long?uniform:skin,0,-.122,0,.104,.254,.108);
    part(shoulder,'sleeve',uniform,0,long?-.123:-.063,0,.137,long?.268:.164,.144);
    part(elbow,'limb',long?uniform:skin,0,-.103,0,long?.103:.085,.245,long?.104:.09);
    part(wrist,'ball',surgeon?0xb7d4c4:skin,0,-.045,.009,.064,.11,.065);
    shoulder.rotation.z=s*.075;
    arms.push({shoulder,elbow,wrist,s});
  }
  if(opt.tablet) {
    const tablet=part(arms[0].wrist,'box',0x374b55,.049,-.054,.03,.143,.018,.19);
    tablet.rotation.z=.24;
    const screen =part(arms[0].wrist,'box',0xabc1c0,.049,-.042,.03,.118,.009,.16);
    screen.rotation.z=.24;
  }
  return {base,rig,torso,head,neck,arms,legs,id,scale};
}

function pose(a,t,mode='idle',phase=0,speed=0) {
  const idle=Math.sin(TAU*t/72*(3+a.id%3)+a.id*1.81);
  const beat=phase, torso=a.torso, seated=mode==='sit' || mode==='chair';
  a.rig.position.y=seated?-.34:(-.047-.019*Math.cos(beat*2)) * speed;
  torso.rotation.x = seated ? -.075 : mode==='operate'? .145 : mode==='push'? .12 : .035*speed+.016*idle;
  torso.rotation.z=Math.sin(beat)*speed*.032;
  torso.rotation.y=Math.sin(beat)*speed*.058;
  a.neck.rotation.y=.09*idle;
  a.neck.rotation.x=mode==='operate'?.28:mode==='tablet'?.2:seated?.095+idle*.032:-.035+idle*.025;
  for(let i=0;i<2;i++) {
    const s=i?1:-1, w=Math.sin(beat+s*Math.PI/2), {hip,knee,ankle}=a.legs[i], {shoulder,elbow}=a.arms[i];
    hip.rotation.x=seated?-1.47:0;
    knee.rotation.x=seated?1.49:.018;
    ankle.rotation.x=seated?.04:-.018;
    if (speed>.0001) {
      // Plant each sole for the support phase, then lift the trailing foot.
      const cycle=((beat/TAU+i*.5)%1+1)%1, support=.55;
      const swing=clamp((cycle-support)/(1-support),0,1);
      const forward=cycle<support ? mix(.322,-.322,cycle/support) : mix(-.322,.322,ease(swing));
      const lift=.113*Math.sin(Math.PI*swing);
      const drop=.813+a.rig.position.y-lift*speed, reach=clamp(Math.hypot(forward*speed,drop),.1,.8129);
      const upper=.416,lower=.397;
      const hipBend=Math.acos(clamp((upper*upper + reach*reach - lower*lower)/(2*upper*reach),-1,1));
      hip.rotation.x=Math.atan2(-forward*speed,drop)-hipBend;
      knee.rotation.x=Math.PI-Math.acos(clamp((upper*upper + lower*lower - reach*reach)/(2*upper*lower),-1,1));
      ankle.rotation.x=-hip.rotation.x-knee.rotation.x+.28*Math.sin(TAU*swing)*speed;
    }
    hip.rotation.z=seated?s*.062:s*.009;
    shoulder.rotation.x=-.05-w*.38*speed;
    shoulder.rotation.z=s*.075+idle*.015;
    elbow.rotation.x=-.16-(w*.5+.5)*.24*speed;
    if (mode==='operate') {
      shoulder.rotation.x=-.54+idle*.035;shoulder.rotation.z=-s*.06;
      elbow.rotation.x=-.59+s*idle*.09;
    } else if(mode==='push') {
      shoulder.rotation.x=-.42;elbow.rotation.x=-.56+idle*.025;
    } else if(seated) {
      shoulder.rotation.x=-.29+.039*idle;elbow.rotation.x=-.95-s*.12;
      if(mode==='sit' && a.id%4===1) {
        shoulder.rotation.x=-.47;elbow.rotation.x=i?-.94:-1.39;
        a.neck.rotation.x=.23;
      } else if(mode==='sit' && a.id%4===2) {
        torso.rotation.x=.113;
        shoulder.rotation.x=-.4;shoulder.rotation.z=-s*.105;elbow.rotation.x=-.82;
        a.neck.rotation.y=.27+.03*idle;
      } else if(mode==='sit' && a.id%4===3 && i===0) {
        shoulder.rotation.x=-.74;shoulder.rotation.z=-.13;elbow.rotation.x=-2.22;
        a.neck.rotation.z=-.06;
      }
    } else if(mode==='tablet') {
      shoulder.rotation.x=-.31;elbow.rotation.x=i?-.98:-1.38;
    } else if(mode==='desk') {
      shoulder.rotation.x=-.32+idle*.05;elbow.rotation.x=-1.14+idle*.04;
    }
  }
}

function makeLift(work) {
  const {root,part,bar}=work, frame=root(), cage=root();
  const steel=0x88989d, shadowSteel=0x435864,steelEdge=0xc7cfcc, rubber=0x354550, glass=0x9fcdd4;
  const plate=(p,c,x,y,z,w,h,d)=>part(p,'box',c,x,y,z,w,h,d,'metal');
  const rod=(p,c,a,b,r)=>bar(p,c,a,b,r,'metal');
  for(const x of [-1.335,1.335]) {
    plate(frame,shadowSteel,x,6.78,-4.39,.115,13.55,.13);
    plate(frame,steel,x,6.78,-3.28,.08,13.55,.12);
    plate(frame,steelEdge,x,6.78,-3.28,.145,13.55,.029);
    for(let k=0;k<8;k++)plate(frame,shadowSteel,x, .72+k*1.7,-3.73,.13,.08,.96);
  }
  const doors=[], lamps=[], digits=[];
  const digitPattern=['1111110','0110000','1101101','1111001'];
  // Flush, transparent landing doors keep the actual rider visible through the shaft.
  for(let f=0; f<4; f++) {
    const fy=3.45*f;
    const station=pivot(frame,0,fy,-1.57);
    plate(station,steel,0,.025,0,2.7,.05,.29);
    for(const x of [-1.33,1.33]) {
      plate(station,shadowSteel,x,1.19,0,.144,2.38,.177);
      plate(station,steelEdge,x,1.19,.09,.09,2.38,.025);
    }
    plate(station,steel,0,2.36,0,2.8,.18,.18);
    part(station,'box',rubber,0,2.35,.095,.56,.11,.025);
    const lamp=part(station,'box',0x93f6da,-.071,2.35,.113,.077,.028,.012,'led');
    lamps.push(lamp);
    const segments=[];
    for (const [dx,dy,horizontal] of [[0,.034,1],[.025,.017,0],[.025,-.017,0],[0,-.034,1],[-.025,-.017,0],[-.025,.017,0],[0,0,1]]) {
      segments.push(part(station,'box',0x9df5df,.069+dx,2.35+dy,.113,horizontal?.052:.008,horizontal?.008:.029,.009,'led'));
    }
    digits.push(segments);
    plate(station,steelEdge,1.42,1.17,.06,.13,.32,.07);
    part(station,'ball',0x8fd7c7,1.42,1.19,.106,.041,.041,.015,'led');
    const pair=[];
    for(const s of [-1,1]) {
      const leaf=pivot(station,s*.524,0,0);
      part(leaf,'box',glass,0,1.15,0,.88,2.18,.028,'glass');
      for(const xx of [-.425,.425]) plate(leaf,steel,xx,1.15,.014,.029,2.21,.055);
      plate(leaf,steel,0,.16,0,.88,.2,.05);
      plate(leaf,steel,0,2.2,0,.88,.065,.05);
      part(leaf,'box',0x80b6b8,0,1.15,.026,.87,.055,.018);
      pair.push(leaf);
    }
    doors.push(pair);
  }
  plate(cage,shadowSteel,0,-.077,-3.01,2.56,.18,2.93);
  plate(cage,steel,0,.025,-3.01,2.47,.04,2.88);
  for(const x of [-.83,.83])plate(cage,rubber,x,-.218,-3.02,.09,.16,2.37);
  plate(cage,steelEdge,0,-.09,-1.54,2.5,.08,.07);
  for(const s of [-1,1]) {
    const x=s*1.22;
    for(const z of [-4.4,-1.75])plate(cage,steel,x,1.165,z,.068,2.34,.068);
    part(cage,'box',glass,x,1.28,-3.06,.024,1.77,2.44,'glass');
    plate(cage,steel,x,.145,-3.05,.055,.20,2.65);
    rod(cage,steelEdge,[x-s*.055,1.01,-4.27],[x-s*.055,1.01,-1.84],.047);
    plate(cage,steelEdge,x,2.32,-3.05,.085,.08,2.72);
    part(cage,'box',0xddfff5,x-s*.033,2.249,-3.06,.04,.024,2.51,'led');
  }
  plate(cage,steel,0,1.17,-4.42,2.44,2.30,.065);
  for(const x of [-.76,0,.76])plate(cage,shadowSteel,x,1.19,-4.377,.018,2.20,.01);
  rod(cage,steelEdge,[-1.16,1.01,-4.32],[1.16,1.01,-4.32],.04);
  plate(cage,shadowSteel,0,2.36,-3.12,2.55,.085,2.7);
  part(cage,'box',0xf0ffef,0,2.30,-3.13,1.32,.014,.82,'led');
  const counter=root();
  plate(counter,shadowSteel,.92,0,-4.69,.68,1.46,.27);
  for(let i=0;i<8;i++)plate(counter,steel,.92,-.54+i*.151,-4.68,.56,.079,.31);
  const cables=[];
  for(const x of [-.45,-.36,-.27,.27,.36,.45])cables.push(part(frame,'cylinder',shadowSteel,x,5,-3.62,.027,10,.027,'metal'));
  const stops=[[0,7,0],[12,23,1],[28,35,2],[40,54,3],[61,67,1],[72,72,0]];
  return t=>{
    let selected=0;
    for(let i=1;i<stops.length;i++)if(t>=stops[i][0])selected=i;
    const [a,b,floor]=stops[selected],next=stops[Math.min(selected+1,stops.length-1)];
    const fy=t<=b?floor*3.45:mix(floor*3.45,next[2]*3.45,progress(t,b,next[0]));
    cage.position.y=fy;
    counter.position.y=12.16-fy;
    for(const c of cables) {
      const start=fy+2.41, end=13.54;
      c.position.y=(start+end)/2;c.scale.y=Math.max(.015,end-start);
    }
    const open=Math.min(progress(t,a+.13,a+1.30),1-progress(t,b-1.25,b-.07));
    for(let f=0;f<4;f++) {
      const amt=f===floor?open:0;
      doors[f].forEach((door,i)=>door.position.x=(i?1:-1)*(.448+amt*.74));
      lamps[f].scale.x=.012+.065*amt;
      const digit=digitPattern[Math.round(fy/3.45)];
      digits[f].forEach((segment,i)=>segment.position.z=digit[i]==='1'?.113:.056);
    }
    return fy;
  };
}

function headInBed(work, parent, id, x,y,z, role='patient') {
  const {part}=work, skin=SKIN[id%7], hair=HAIR[id%7];
  const sleeping=pivot(parent,x,y,z);
  sleeping.rotation.x=-Math.PI/2; sleeping.rotation.z=(id%3-1)*.14;
  part(sleeping,'skull',skin,0,0,0,.162,.219,.174);
  part(sleeping,'hair',role==='surgery'?0x5d9396:hair,0,.060,-.012,.163,.105,.177);

  for(const s of [-1,1]){
    part(sleeping,'ball',skin,s*.077,-.012,0,.027,.051,.033);
    part(sleeping,'ball',0x6e5146,s*.031,.000,.083,.028,.005,.004);
  }
  part(sleeping,'cylinder',skin,0,-.132,0,.084,.10,.092);
  part(sleeping,'ball',role==='surgery'?0x62a8a5:0xaac0c2,0,-.222,-.008,.38,.205,.188);
}

function wheelchair(work) {
  const {root,part,bar}=work, chair=root(), wheels=[];
  const chrome=0xc6d1cf, rubber=0x343f44, upholstery=0x476273;
  for(const s of [-1,1]) {
    const x = s*.293;
    const wheel=pivot(chair,x,.30,-.09);
    wheels.push(wheel);
    const hoop=part(wheel,'ring',rubber,0,0,0,.60,.60,.60);
    hoop.rotation.y=Math.PI/2;
    const rim=part(wheel,'ring',chrome,s*.018,0,0,.536,.536,.536,'metal');
    rim.rotation.y=Math.PI/2;
    for(let i=0;i<8;i++) {
      const ang=Math.PI*i/8,dy=Math.cos(ang)*.257,dz=Math.sin(ang)*.257;
      bar(wheel,chrome,[0,-dy,-dz],[0,dy,dz],.009,'metal');
    }
    const caster=part(chair,'cylinder',rubber,x*.81,.078,.305,.125,.055,.125);
    caster.rotation.z=Math.PI/2;
    bar(chair,chrome,[x,.88,-.31],[x,.13,-.12],.032,'metal');
    bar(chair,chrome,[x,.16,-.12],[x*.82,.16,.34],.032,'metal');
    bar(chair,chrome,[x,.47,-.25],[x,.47,.21],.029,'metal');
    bar(chair,chrome,[x,.69,-.1],[x,.51,.23],.027,'metal');
    bar(chair,chrome,[x,.47,.16],[x,.12,.43],.027,'metal');
    bar(chair,rubber,[x,.883,-.295],[x,.895,-.454],.051);
    part(chair,'box',rubber,x,.694,-.028,.065,.032,.35);
    part(chair,'box',rubber,x*.56,.117,.416,.225,.035,.165);
  }
  part(chair,'box',upholstery,0,.463,0,.525,.069,.475);
  const back=part(chair,'box',upholstery,0,.713,-.241,.515,.425,.062);
  back.rotation.x=-.085;
  return {chair,wheels};
}

function makeStretcher(work) {
  const {root,part,bar}=work,g=root();
  const frame=0xabbac0, accent=0xd99e49, rubber=0x434a4d;
  part(g,'box',frame,0,.686,0,.70,.079,1.92,'metal');
  part(g,'box',0x55818b,0,.751,-.105,.648,.105,1.66);
  part(g,'box',0xaac8ca,0,.805,-.10,.625,.04,1.645);
  part(g,'ball',0xe8e2ce,0,.839,-.626,.505,.105,.345);
  for(const s of [-1,1]) {
    const x=s*.291;
    bar(g,frame,[x,.175,-.637],[x,.175,.664],.064,'metal');
    bar(g,accent,[x,.208,-.60],[x,.67,.57],.065);
    bar(g,accent,[x,.208,.6],[x,.67,-.57],.065);
    for(const z of [-.68,.67]){
      bar(g,frame,[x,.18,z],[x,.102,z+.046],.055,'metal');
      const wheel=part(g,'cylinder',rubber,x,.085,z+.035,.15,.055,.15);
      wheel.rotation.z=Math.PI/2;
      const hub=part(g,'cylinder',frame,x+s*.031,.085,z+.035,.062,.014,.062,'metal');
      hub.rotation.z=Math.PI/2;
    }
    for (const z of [-.44,.37])bar(g,frame,[s*.353,.715,z],[s*.353,.947,z],.029,'metal');
    bar(g,frame,[s*.353,.95,-.47],[s*.353,.95,.4],.036,'metal');
  }
  for(const z of [-.955,.955])bar(g,rubber,[-.31,.713,z],[.31,.713,z],.047);
  headInBed(work,g,3,0,.918,-.648);
  part(g,'ball',0xa0bfbe,0,.836,.059,.47,.26,1.21);
  part(g,'ball',0xabc6c3,0,.815,.579,.38,.164,.47);
  for(let i=0;i<5;i++) {
    const fold=part(g,'ball',0xb6cfcb,0,.933-i*.011,-.23+i*.18,.4-i*.015,.037,.093);
    fold.rotation.y=(i%2?-.16:.13);
  }
  return g;
}

export function buildPeople(scene) {
  const work=figureWorkshop(scene);
  const moveLift=makeLift(work), idleFigures=[],walkers=[];
  let id=0;
  const person=(role,options)=>makeFigure(work,id++,role,options);
  const stand=(role,x,y,z,heading,mode='idle',options={})=>{
    const a=person(role,options);
    a.base.position.set(x,y,z);a.base.rotation.y=heading;
    idleFigures.push([a,mode]);
    return a;
  };
  const walk=(role,x1,x2,y,z,loops,offset,options={})=>{
    const a=person(role,options);
    walkers.push({a,x1,x2,y,z,loops,offset});
  };
  // A few empty places separate the waiting parties and preserve sight lines.
  for(const [x,z,turn] of [[3.5,1.9,-.15],[5.42,1.9,.12],[6.38,1.9,-.16],[9.26,1.9,.08],
      [4.46,-2.36,.13],[7.34,-2.36,-.12],[8.30,-2.36,.08],[9.26,.03,-.07]]) {
    stand('visitor',x,3.45,z,turn,'sit',{tablet:id===1||id===5});
  }
  stand('nurse',-5.65,3.45,-1.35,-.1,'desk');
  stand('nurse',-7.9,3.45,-1.35,.13,'desk');
  stand('doctor',-8.95,3.45,1.55,.71,'tablet',{tablet:true});
  stand('surgeon',-7.02,6.9,.42,Math.PI*.5,'operate');
  stand('surgeon',-5.60,6.9,.73,-Math.PI*.52,'operate');
  stand('surgeon',-6.32,6.9,-1.06,.04,'desk');
  stand('visitor',4.55,6.9,.7,Math.PI+.09,'sit');
  stand('nurse',7.95,6.9,.7,Math.PI-.05,'sit');
  stand('doctor',4.41,10.35,-.29,-Math.PI*.47,'tablet',{tablet:true});
  stand('nurse',-8.81,10.35,-.40,Math.PI*.55,'idle');
  const sleepers=work.root();
  headInBed(work,sleepers,4,-6.3,6.9+1.073,-.41,'surgery');
  for(const [i,x] of [-8,3.55,8].entries())headInBed(work,sleepers,i+1,x,10.35+1.08,-1.24);
  walk('nurse',2.41,9.62,3.45,3.72,3,.09);
  walk('doctor',-9.41,-2.39,6.9,3.50,3,.38);
  walk('nurse',-8.76,1.95,10.35,3.26,2,.8);
  walk('nurse',4.15,9.38,10.35,3.83,3,.57);

  const rideNurse=person('doctor',{tablet:true});
  const {chair,wheels}=wheelchair(work);
  const ridePatient=person('patient',{scale:.98}),attendant=person('nurse');
  const gurney=makeStretcher(work),crewA=person('emt'),crewB=person('emt');
  const path=new THREE.CatmullRomCurve3([
    [-1.10,7.91],[-.12,7.89],[.50,7.55],[.65,6.75],[.12,5.97],[-1.36,5.53],
    [-3.89,5.49],[-5.29,5.18],[-5.93,4.36],[-6.0,3.13],[-6.0,1.48],
  ].map(([x,z])=>new THREE.Vector3(x,0,z)));
  path.arcLengthDivisions=220;
  const pathLength=path.getLength(), railPosition=new THREE.Vector3(), railDirection=new THREE.Vector3();
  const upload=work.commit();
  function update(seconds) {
    const t=((seconds%72)+72)%72, fy=moveLift(t);
    for(const [a,mode] of idleFigures)pose(a,t,mode);
    for(const {a,x1,x2,y,z,loops,offset} of walkers) {
      const clock=(t/72*loops+offset)%1;
      let q,heading,velocity=0;
      // Walk, pause, pivot, then return. Distance drives the gait on both legs.
      if(clock<.41) {
        const p=clock/.41;q=ease(p);heading=Math.PI/2;velocity=Math.min(1,6*p*(1-p)*1.5);
      } else if(clock<.50) {
        q=1;heading=Math.PI/2+Math.PI*progress(clock,.426,.482);
      } else if(clock<.91) {
        const p=(clock-.5)/.41;q=1-ease(p);heading=Math.PI*1.5;velocity=Math.min(1,6*p*(1-p)*1.5);
      } else {
        q=0;heading=Math.PI*1.5+Math.PI*progress(clock,.925,.982);
      }
      const x=mix(x1,x2,q);
      a.base.position.set(x,y,z);a.base.rotation.y=heading;
      pose(a,t,'walk',(clock<.5?x-x1:x2-x)*5.25+a.id,velocity);
    }

    // The physician exits at emergency, attends the desk and boards the return trip.
    let nurseZ=-3.24,nurseX=-.61,nurseY=fy,heading=0,nurseStep=0;
    if(t>=13.45 && t<66) {
      const out=progress(t,13.45,19.3),across=progress(t,18.4,22.8);
      const recross=progress(t,56,60.4),back=progress(t,62.25,65.85);
      nurseZ=-3.24+5.52*(out-back);
      nurseX=-.61-2.12*(across-recross);
      nurseY=3.45;
      if(t<23)heading=-Math.PI/2*progress(t,18.35,19.9);
      else heading=-Math.PI/2+Math.PI*progress(t,54.4,55.95)+Math.PI/2*progress(t,60.35,61.85);
      const active=[[13.45,19.3],[18.6,22.8],[56,60.4],[62.25,65.85]];
      nurseStep=Math.max(...active.map(([a,b])=>{const p=clamp((t-a)/(b-a),0,1);return Math.min(1,8*p*(1-p));}));
    }
    if(t>=66)heading=Math.PI*(1-progress(t,68.3,71.3));
    rideNurse.base.position.set(nurseX,nurseY+.05,nurseZ);rideNurse.base.rotation.y=heading;
    pose(rideNurse,t,nurseStep>.06?'walk':'tablet',(nurseZ+nurseX)*5.5,nurseStep);

    // A wheelchair transfer rides up to the ward, clears the sill, and returns to ER.
    let z=2.23,y=3.45,yaw=Math.PI,step=0,walked=0;
    const approaches=[[14,19.7,-5.34],[41.55,45,4.32],[49.1,52.7,-4.32],[62.45,65.92,5.34]];
    for(const [a,b,length] of approaches) {
      const p=clamp((t-a)/(b-a),0,1);z+=length*ease(p);walked+=Math.abs(length)*ease(p);step+=Math.min(1,6*p*(1-p));
    }
    if(t>=19.7 && t<62.45)y=fy;
    yaw+=Math.PI*progress(t,31.0,33.7)+Math.PI*progress(t,46.05,48.30)+Math.PI*progress(t,56.55,60.08)+Math.PI*progress(t,67.4,70.5);
    const x=.38, chairY=y+.045;
    chair.position.set(x,chairY,z);chair.rotation.y=yaw;
    for(const wheel of wheels)wheel.rotation.x=z/.30;
    ridePatient.base.position.set(x,chairY,z+.008*Math.cos(yaw));ridePatient.base.rotation.y=yaw;
    pose(ridePatient,t,'chair');
    attendant.base.position.set(x-.66*Math.sin(yaw),chairY,z-.66*Math.cos(yaw));attendant.base.rotation.y=yaw;
    pose(attendant,t,'push',walked*5.25,step*.9);

    // Both ambulance crew stay beside the gurney during the handoff and the return trip.
    const advance=progress(t,1.6,13.6), retreat=progress(t,58.9,70.5), along=clamp(advance-retreat,0,1);
    path.getPointAt(along,railPosition);
    path.getTangentAt(along,railDirection);
    const angle=Math.atan2(railDirection.x,railDirection.z);
    const stride=Math.min(1,7*(advance*(1-advance)+retreat*(1-retreat)));
    gurney.position.set(railPosition.x,3.45,railPosition.z);gurney.rotation.y=angle;
    const cr=Math.cos(angle),sr=Math.sin(angle);
    const crew=[[crewA,.42,-.80],[crewB,-.48,.40]];
    for(const [a,side,fore] of crew) {
      a.base.position.set(railPosition.x+side*cr+fore*sr,3.45,railPosition.z-side*sr+fore*cr);
      a.base.rotation.y=angle+(a===crewA?-.33:.80) + (a===crewA?-.4:.23)*(1-stride);
      pose(a,t,'push',along*pathLength*5.35+a.id,stride);
    }
    upload();
  }
  update(0);
  return update;
}
