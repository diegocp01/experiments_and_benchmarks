import * as THREE from 'three';

// One mesh per independently moving part, with all colours baked into the vertices.
const gold = 0xffb114, lemon = 0xffc934, ochre = 0xd67204, steel = 0x39404a;
const metal = 0x9da4a1, ivory = 0xf1ead8, ballast = 0xa69e8b, red = 0xe24221;
const cable = 0x7a7872, glazing = 0x183240, beacon = 0xff2407, lamp = 0xffedbb;
const floor = 3.65;
const unitBox = new THREE.BoxGeometry();
const unitCylinder = new THREE.CylinderGeometry(.5, .5, 1, 12);
const unitHook = new THREE.TorusGeometry(.19, .052, 6, 14, 1.49 * Math.PI);
const up = new THREE.Vector3(0, 1, 0);
const limit = (v, lo=0, hi=1) => Math.min(hi, Math.max(lo, v));
function ramp(v, lo, hi) {
  const f = limit((v - lo)/(hi - lo));
  return f*f*(3 - 2*f);
}
const mix = (a,b,p) => a + (b-a)*p;

function batch(draw) {
  const positions = [], normals = [], colors = [], lights = [], indices = [];
  const matrix = new THREE.Matrix4(), normal = new THREE.Matrix3();
  const v = new THREE.Vector3(), c = new THREE.Color();
  function add(g, x,y,z, w,h,d, color, q = new THREE.Quaternion()) {
    matrix.compose(new THREE.Vector3(x,y,z), q, new THREE.Vector3(w,h,d));
    normal.getNormalMatrix(matrix);
    const start = positions.length / 3;
    const glow = color === beacon ? 2 : color === lamp ? 1 : 0;
    c.setHex(color);
    for (let i=0; i<g.attributes.position.count; i++) {
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(matrix);
      positions.push(v.x,v.y,v.z);
      v.fromBufferAttribute(g.attributes.normal, i).applyNormalMatrix(normal);
      normals.push(v.x,v.y,v.z);
      colors.push(c.r,c.g,c.b);
      lights.push(glow);
    }
    for (const i of g.index.array) indices.push(start + i);
  }
  const box = (...args) => add(unitBox, ...args);
  const cylinder = (x,y,z, w,h,color, q) => add(unitCylinder, x,y,z,w,h,w,color,q);
  function bar(x,y,z, X,Y,Z, size, color) {
    const direction = new THREE.Vector3(X-x,Y-y,Z-z);
    const length = direction.length();
    const rot = new THREE.Quaternion().setFromUnitVectors(up,direction.normalize());
    box((x+X)*.5,(y+Y)*.5,(z+Z)*.5,size,length+.015,size,color,rot);
  }
  function rail(x,z, X,Z, y, steps, color=gold) {
    for (let i=0; i<=steps; i++) box(mix(x,X,i/steps),y+.48,mix(z,Z,i/steps),.055,.98,.055,color);
    for (const dh of [.51, .96]) bar(x,y+dh,z, X,y+dh,Z,.048,color);
  }
  draw({add,box,cylinder,bar,rail});
  const result = new THREE.BufferGeometry();
  for (const [name,data,n] of [['position',positions,3],['normal',normals,3],['color',colors,3],['signal',lights,1]]) {
    result.setAttribute(name, new THREE.Float32BufferAttribute(data,n));
  }
  result.setIndex(indices);
  return result;
}

const signs = [-1,1];
function craneParts() {
  // The hollow mast is assembled from identical sections. Fixed ladder and power
  // cable remain registered to the bottom section as each new one goes in.
  const mast = batch(({box,bar}) => {
    const r = .96;
    for (const a of signs) {
      for (const b of signs) {
        box(a*r,floor/2,b*r, .18,floor,.18,gold);
        box(a*r,.13,b*r, .23,.2,.23,ochre);
        box(a*r,.29,b*r, .22,.07,.22,lemon);
      }
      box(0,.06,a*r,1.9,.12,.12,gold);
      box(a*r,.06,0,.12,.12,1.9,gold);
      bar(-a*r,0,a*r,a*r,1.825,a*r,.125,lemon);
      bar(a*r,1.825,a*r,-a*r,floor,a*r,.125,gold);
      bar(a*r,0,a*r,a*r,1.825,-a*r,.125,lemon);
      bar(a*r,1.825,-a*r,a*r,floor,a*r,.125,gold);
      box(-.51,1.825,a*.27,.052,floor,.05,metal);
    }
    box(.66,1.825,.7,.077,floor,.077,cable);
    for (let n=0; n<10; ++n) box(-.51,n*.365,0,.056,.05,.54,metal);
  });
  const base = batch(({box}) => {
    box(0,.155,0,3.93,.31,3.93,ballast);
    for (const a of signs) {
      box(a*.96,.4,0,.4,.19,3.14,steel);
      for (const b of signs) box(a*.96,.54,b*.96,.34,.16,.34,ochre);
    }
  });
  const tie = [3.15,8.15].map(reach => batch(({box,bar}) => {
    for (const a of signs) {
      bar(.93,0,a*.92,reach,0,-a*2.18,.19,steel);
      bar(.93,0,a*.92,reach,0,a*2.18,.17,gold);
      box(reach,0,a*2.18,.32,.38,.52,steel);
      box(0,0,a*1.08,2.35,.38,.21,ochre);
      box(a*1.08,0,0,.21,.38,2.35,gold);
    }
  }));
  const collar = batch(({box,bar,rail}) => {
    for (const a of signs) {
      for (const b of signs) {
        box(a*1.29,-2.52,b*1.29,.16,5.08,.16,lemon);
        box(a*1.11,-2.5,b*1.11,.14,4.95,.14,metal);
      }
      for (let k=0; k<4; ++k) {
        const y=-k*1.63-.07;
        box(0,y,a*1.29,2.62,.16,.14,gold);
        box(a*1.29,y,0,.14,.16,2.62,gold);
        if (k<3) {
          const h = 1.29*(k%2 ? -1 : 1);
          bar(h,y,a*1.29,-h,y-1.63,a*1.29,.105,ochre);
          bar(a*1.29,y,-h,a*1.29,y-1.63,h,.105,ochre);
        }
      }
      // Open-centred climbing platform and hydraulic rams.
      box(a*1.73,-4.92,0,.96,.18,4.3,gold);
      box(0,-4.92,a*1.73,2.61,.18,.96,gold);
      rail(a*2.1,-2.1,a*2.1,2.1,-4.86,4,ochre);
      rail(-2.1,a*2.1,2.1,a*2.1,-4.86,4,ochre);
      box(a*1.48,-3.41,0,.28,2.5,.32,red);
      box(a*1.48,-1.15,0,.16,2.1,.17,metal);
    }
    box(0,-.08,0,3.42,.31,3.42,gold);
  });
  const head = batch(({box,bar,cylinder,rail}) => {
    cylinder(0,.24,0,3.25,.35,steel);
    cylinder(0,.47,0,3.12,.19,lemon);
    box(-.1,.75,0,4,.45,3.6,ochre);
    for (const a of signs) {
      box(0,1.08,a*1.48,4.06,.23,.63,gold);
      bar(-1.32,1.17,a*.9,.04,7.58,a*.27,.2,gold);
      bar(1.31,1.17,a*.9,.07,7.58,a*.27,.21,lemon);
      for (let k=0;k<4;k++) {
        const d=1.24-.25*k, h=.86-k*.15, y=1.39+1.46*k, side=k%2?1:-1;
        bar(side*d,y,a*h,side*(.26-d),y+1.46,a*(h-.15),.1,gold);
        bar(-d,y,a*h,d,y,a*h,.12,ochre);
        bar(a*d,y,-h,a*d,y,h,.115,gold);
      }
      box(-1.19,3.45,a*.25,.05,4.62,.05,metal);
      box(-1.46,1.49,a*1.46,.61,.65,.58,steel);
    }
    for(let i=0;i<13;++i) box(-1.19,1.27+i*.35,0,.055,.05,.53,metal);
    box(0,7.58,0,1.04,.36,.96,red);
    cylinder(0,7.94,0,.31,.41,beacon);
    // Offset operator's cab: glazing, sunshade, window frames, door, floodlights.
    rail(-1.96,1.72,1.91,1.72,1.18,3);
    box(.48,1.22,-1.92,2.38,.26,1.42,steel);
    box(.48,1.56,-1.92,2.12,.49,1.3,ivory);
    box(.48,2.35,-1.92,2.04,1.27,1.21,glazing);
    box(.44,3.06,-1.92,2.44,.19,1.46,ivory);
    box(.04,3.25,-1.92,1.18,.24,.8,metal);
    box(-.56,2.24,-1.92,.23,1.56,1.29,ivory);
    for (const a of signs) {
      for(const x of [.22,1.45]) box(x,2.31,-1.92+.62*a,.086,1.38,.077,ivory);
      box(1.75,.72,1.31*a,.4,.41,.55,steel);
      box(1.8,.5,1.31*a,.37,.072,.48,lamp);
    }
    box(.92,1.95,-1.927,1.23,.09,1.29,ivory);
  });
  const boom = batch(({box,bar,cylinder}) => {
    box(14,3.06,0,28,.16,.18,lemon);
    for(const a of signs) {
      box(14,1.27,.86*a,28,.235,.18,gold);
      box(14,1.14,.86*a,28,.075,.2,ochre);
      for(let k=0;k<14;++k) {
        const x=k*2, color=k===13 ? red : k===12 ? ivory : gold;
        bar(x,1.34,.86*a,x+1,3.04,0,.115,color);
        bar(x+1,3.04,0,x+2,1.34,.86*a,.115,color);
        bar(x,1.29,.86*a,x+1,1.29,0,.08,ochre);
        box(x+1,1.3,0,.115,.11,1.71,color);
      }
      bar(0,7.67,a*.3,10.91,3.04,a*.07,.093,cable);
      bar(0,7.66,a*.3,22.99,3.04,a*.07,.094,cable);
      box(27.93,1.34,a*.83,.23,.72,.32,red);
      bar(27.92,1.24,.86*a,27.92,3.12,0,.16,red);
      box(22.98,3.16,0,.58,.32,.36,ochre);
    }
    box(27.85,3.1,0,.42,.27,.45,red);
    cylinder(27.86,3.43,0,.265,.38,beacon);
    box(11,3.15,0,.55,.35,.33,ochre);
    box(7,1.45,.54,14,.083,.53,metal);
    bar(0,1.97,.9,14,1.97,.9,.035,metal);
    for(let k=1;k<8;k++) box(k*2,1.67,.9,.042,.63,.042,metal);
    for (let k=0;k<3;k++) {
      const x = 5+10*k;
      box(x,1.12,0,.63,.26,.66,steel);
      box(x,.89,0,.55,.24,.55,lamp);
    }
  });
  const tail = batch(({box,bar,rail,cylinder}) => {
    box(-5,1.3,0,10,.33,2.4,gold);
    for(const a of signs) {
      box(-5,1.09,a*1.16,10,.22,.18,ochre);
      bar(.04,7.64,a*.26,-8.31,1.42,a*1.16,.114,cable);
      bar(.04,7.64,a*.26,-5.25,1.42,a*1.16,.095,steel);
      rail(-9.95,a*1.16,-1.75,a*1.16,1.48,7,lemon);
      box(-4.33,1.99,a*1.18,2.08,.9,.062,ivory);
      for (let i=0;i<3;i++)
        bar(-4.94+.51*i,1.7,a*1.222,-4.69+.51*i,2.28,a*1.222,.135,red);
    }
    for(let k=0;k<5;++k) {
      const x=-9.64+k*.58;
      box(x,1.17,0,.54,2.7,1.92,ballast);
      box(x,2.56,0,.22,.14,.42,steel);
    }
    box(-6.1,2.05,0,1.71,1.14,1.64,ivory);
    box(-6.1,2.67,0,1.81,.1,1.79,metal);
    cylinder(-3.58,2.18,0,1.15,1.5,steel,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2));
    box(-9.97,1.63,0,.21,1.83,2.24,red);
    box(-10.09,1.63,0,.06,.5,2.24,ivory);
    cylinder(-9.96,2.74,0,.24,.35,beacon);
  });
  const trolley = batch(({box}) => {
    box(0,1,0,1.61,.26,2.05,ochre);
    for(const a of signs) {
      box(0,1.26,a,.99,.43,.17,lemon);
      box(0,.68,a*.32,.73,.57,.22,steel);
    }
  });
  const ropes = batch(({box}) => {
    for(const s of signs) box(0,-.5,s*.28,.05,1,.05,cable);
  });
  const hook = batch(({box,bar,add}) => {
    box(0,.95,0,.51,.65,.69,steel);
    for (const s of signs) {
      box(0,.96,s*.36,.64,.7,.11,gold);
      bar(-.25,.7,s*.43,.19,1.21,s*.43,.15,steel);
    }
    box(0,.54,0,.17,.4,.17,steel);
    add(unitHook,0,.22,0,1,1,1,steel,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),1.54));
  });
  const payload = batch(({box,bar}) => {
    for (const a of signs) {
      bar(0,0,0,0,-1.52,1.65*a,.057,cable);
      box(0,-1.74,a*1.65,1.26,.61,.09,red);
      for (const h of [-1.95,-1.52]) box(a*.31,h,0,.54,.105,5.2,metal);
      box(a*.31,-1.73,0,.14,.41,5.2,steel);
    }
  });
  const stack = batch(({box}) => {
    for (const a of signs) {
      box(0,.075,a*1.68,1.44,.15,.2,ballast);
      for (let j=0;j<2;j++) {
        const h=.36+.442*j;
        for (const d of [-.175,.175]) box(a*.31,h+d,0,.54,.08,5.2,metal);
        box(a*.31,h,0,.14,.37,5.2,steel);
      }
    }
  });
  return {base,mast,tie,collar,head,boom,tail,trolley,ropes,hook,payload,stack};
}

// Both cranes follow the same hoist choreography, mirrored about the site centre.
// Each trip starts and ends in the laydown area, so direct jumps in time are safe.
function crane(scene, parts, material, left) {
  const root = new THREE.Group();
  root.name = left ? 'West tower crane' : 'East tower crane';
  root.position.set(left ? -18 : 18,0,left ? 6 : -6);
  root.rotation.y = left ? 0 : Math.PI;
  scene.add(root);
  function mount(parent,geometry,copies) {
    const mesh = copies ? new THREE.InstancedMesh(geometry,material,copies) : new THREE.Mesh(geometry,material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const base = mount(root,parts.base), mast = mount(root,parts.mast,48);
  const stock = mount(root,parts.stack);
  // Different laydown bays keep the parked jibs from aligning in the orbit.
  const pickZ=left ? -8 : -3;
  const parked=Math.PI-Math.atan2(pickZ,5);
  stock.position.set(-5,0,pickZ);
  const ties = parts.tie.map(geometry => mount(root,geometry,7));
  const matrix = new THREE.Matrix4();
  const tieCounts = [0,0];
  for (let f=4;f<30;f+=4) {
    const setback = Number(f > (left ? 17 : 24));
    ties[setback].setMatrixAt(tieCounts[setback]++,matrix.makeTranslation(0,f*floor-.13,0));
  }
  for (let i=0;i<ties.length;i++) {
    ties[i].count=tieCounts[i];
    ties[i].computeBoundingSphere();
  }
  mast.frustumCulled = false;
  mast.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const collar = mount(root,parts.collar), head = mount(root,parts.head);
  const jib = mount(head,parts.boom), tail = mount(head,parts.tail);
  const trolley = mount(head,parts.trolley);
  const ropes = mount(trolley,parts.ropes), hook = mount(trolley,parts.hook);
  const load = mount(hook,parts.payload);
  ropes.position.y = .7;

  const [start,ready,finish,end,cycles] = left ? [11.7,14.8,48.86,51.8,8] : [14,17,45.95,48.72,7];
  return (t, frameY, coreY) => {
    root.visible = t > start && t < end;
    if (!root.visible) return;

    const build = Math.min((t-start)/(ready-start),(end-t)/(end-finish));
    const phase = ramp(build,.05,.68);
    stock.visible=build>.83;
    stock.scale.y=Math.max(.001,ramp(build,.83,.92));
    // Climb one section at a time. A short overlap keeps the mast inside the
    // hydraulic sleeve as it jacks up. The taller crane clears its neighbour.
    const demand = Math.max(15,frameY+12.5,coreY+6)/floor;
    const stops = Math.floor(demand);
    const top = (stops + ramp(demand-stops,.19,.77) + (left?4:0))*floor + 1.55;
    base.scale.y = Math.max(.005,ramp(build,0,.13));
    // The west crane starts on the raft before the ground slab is poured.
    const pad = left ? -5 : 0;
    base.position.y = pad;
    const foot = pad + .44;
    const height = mix(foot,top,phase);
    const sections = Math.max(0,(height-foot)/floor);
    mast.count = Math.ceil(sections);
    for(let n=0;n<mast.count;n++) {
      matrix.makeScale(1,Math.min(1,sections-n),1).setPosition(0,foot+n*floor,0);
      mast.setMatrixAt(n,matrix);
    }
    mast.instanceMatrix.needsUpdate=true;
    const braced = Math.max(0,Math.floor(Math.min(height-5.8,frameY-.42)/(4*floor)));
    ties[0].count=Math.min(tieCounts[0],braced);
    ties[1].count=Math.max(0,braced-tieCounts[0]);

    collar.visible = head.visible = build > .47;
    if (!head.visible) return;
    collar.position.y = head.position.y = height;
    collar.scale.setScalar(ramp(build,.47,.62));
    head.scale.setScalar(Math.max(.001,ramp(build,.49,.68)));
    head.rotation.y = -parked;
    tail.scale.x = Math.max(.001,ramp(build,.63,.81));
    jib.scale.x = Math.max(.001,ramp(build,.71,.96));
    trolley.visible = build > .87;
    if (!trolley.visible) return;

    const tripTime = cycles * limit((t-ready)/(finish-ready));
    const trip = Math.min(cycles-1,Math.floor(tripTime));
    const u = tripTime - trip;
    const slew = ramp(u,.2,.52)-ramp(u,.72,.95);
    const ground = ramp(build,.91,1) * (1-ramp(u,.022,.255))
      + (trip===cycles-1 ? 0 : ramp(u,.91,1));
    const drop = ramp(u,.495,.605) - ramp(u,.67,.756);
    const lift = Math.max(0,1-ground-drop);
    // The last delivery lands on the rooftop plant, above the two fan banks.
    const roof = trip===cycles-1;
    const bay=(trip+(left?3:0))%4;
    const dx = roof ? 15 : [9,10.4,10.1,9.7][bay] + (left ? ramp(frameY,52,60) : ramp(frameY,78,85))*.62;
    const dz = roof ? -6 : [-11,-6,-3,-10.5][bay];
    const heading = mix(parked,Math.PI*2 + Math.atan2(dz,dx),slew);
    head.rotation.y = -heading;
    trolley.position.x = mix(Math.hypot(5,pickZ),Math.hypot(dx,dz),slew);
    const level=frameY/floor;
    const deck = (Math.floor(level)+ramp(level%1,.62,.98))*floor;
    const landing = deck + (roof ? 5*ramp(t,44.03,46.45) : 0);
    const y = mix(mix(height-4.2,3.04,ground),landing + 2.27, drop);
    hook.position.y = y - height;
    ropes.scale.y = Math.max(.05,.7-hook.position.y-1.16);
    load.visible = build >= .99 && u < .65;
    load.rotation.y = heading + .16*Math.sin(13*u)*lift;
    load.rotation.x = Math.sin(24*u)*.052*lift;
    load.scale.y = 1-ramp(u,.615,.65);
    load.position.y = -2.21*(1-load.scale.y);
  };
}

export function createCranes(scene) {
  const parts = craneParts();
  const material = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.22});
  const lights = {value:new THREE.Vector2()};
  material.onBeforeCompile = shader => {
    shader.uniforms.craneLights = lights;
    shader.vertexShader = 'attribute float signal; varying float vSignal;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vSignal=signal;');
    shader.fragmentShader = 'uniform vec2 craneLights; varying float vSignal;\n' + shader.fragmentShader
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * (vSignal > 1.5 ? craneLights.y : (vSignal + .035) * craneLights.x);`);
  };
  const west = crane(scene,parts,material,true);
  const east = crane(scene,parts,material,false);
  return (t,frameY,coreY,night) => {
    lights.value.set(night*3,.33 + (1.1 + 6*night) * ramp(Math.cos(7.2*t),.26,.81));
    west(t,frameY,coreY);
    east(t,frameY,coreY);
  };
}
