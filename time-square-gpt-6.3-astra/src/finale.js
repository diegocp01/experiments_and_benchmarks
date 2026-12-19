import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x,y,z) => new THREE.Vector3(x,y,z);
const tau = 2 * Math.PI;

// An original medium rescue helicopter. Forward is local +X. Bake the
// airframe, windows, trim, undercarriage and markings into two draw calls.
function airframe() {
  const body = new THREE.Group(), pieces = [[], []];
  const white = 0xf7faf5, red = 0xff331c, steel = 0x52677d, blue = 0x102338;
  const glass = 0x092340, black = 0x101621, gold = 0xffb318;
  const axis = V(0,1,0);
  function add(geometry, hex, glow = false) {
    if (geometry.index) geometry = geometry.toNonIndexed();
    geometry.deleteAttribute('uv');
    const color = new THREE.Color(hex);
    const rgb = new Float32Array(geometry.attributes.position.count * 3);
    for (let i=0;i<rgb.length;i+=3) color.toArray(rgb,i);
    geometry.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    pieces[+glow].push(geometry);
  }
  function rod(a,b,r,hex,r2=r,glow=false) {
    const from=V(...a), to=V(...b), vec=to.clone().sub(from);
    const geo=new THREE.CylinderGeometry(r2,r,vec.length(),10);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(axis,vec.normalize()));
    add(geo.translate(...from.lerp(to,.5).toArray()),hex,glow);
  }
  function oval(x,y,z,w,h,d,color,glow=false) {
    add(new THREE.SphereGeometry(1,16,10).scale(w,h,d).translate(x,y,z),color,glow);
  }
  function box(x,y,z,w,h,d,color,angle=0,glow=false) {
    add(new THREE.BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,z),color,glow);
  }
  // Cross sections: x, centre height, vertical and lateral radii, sweep.
  const hull=[
    [-2.59,.19,.33,.36,0],[-2.16,.03,.71,.76,0],
    [-1.6,0,.89,.99,-.29],[-.96,0,.97,1.03,-.29],
    [-.82,0,.98,1.04,-.29],[-.69,0,.99,1.05,-.29],
    [.35,0,1.03,1.07,0],[1.38,-.02,.98,1.01,0],
    [1.97,-.095,.838,.939,0],[2.55,-.23,.62,.72,0],
    [2.87,-.313,.443,.49,0],[3.08,-.37,.235,.27,0],[3.175,-.395,.012,.012,0]
  ];
  function skin(rings,hex,from=0,to=tau,inflate=0) {
    const vs=[],idx=[],columns=Math.ceil(28*(to-from)/tau);
    for(let i=0;i<rings.length;i++) {
      const [x,y,h,w,k]=rings[i];
      for(let j=0;j<=columns;j++) {
        const a=from+(to-from)*j/columns, u=Math.cos(a), index=vs.length/3;
        vs.push(x+k*u,y+(h+inflate)*u,(w+inflate)*Math.sin(a));
        if(i&&j) idx.push(index-columns-2,index-columns-1,index-1,index-1,index-columns-1,index);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vs,3));
    g.setIndex(idx); g.computeVertexNormals(); add(g,hex);
  }
  skin(hull.slice(0,3),white);
  skin(hull.slice(2,4),red);
  skin(hull.slice(3,5),white);
  skin(hull.slice(4,6),blue);
  skin(hull.slice(5),white);
  skin(hull.slice(7,11),glass,.078,1.79,.022);
  skin(hull.slice(7,11),glass,tau-1.79,tau-.078,.022);
  // Keep the supports aligned to the cabin curve even from below.
  const rib=(i,width,sweep,color)=>{
    const [x,y,h,w]=hull[i];
    skin([[x-width/2,y,h,w,sweep],[x+width/2,y,h,w,sweep]],color,0,tau,.047);
  };
  rib(6,.082,.026,white);
  rib(7,.132,-.062,white);
  rib(8,.056,-.025,steel);
  for (const s of [-1,1]) {
    // Cockpit pillars, door, recessed glazing and painted rocker stripe.
    skin(hull.slice(6,8),glass,s>0?.78:tau-1.795,s>0?1.795:tau-.78,.021);
    skin(hull.slice(5,7),glass,s>0?.83:tau-1.79,s>0?1.79:tau-.83,.022);
    skin(hull.slice(5,11),red,s>0?2.19:tau-2.50,s>0?2.50:tau-2.19,.022);
    skin(hull.slice(5,11),blue,s>0?2.59:tau-2.69,s>0?2.69:tau-2.59,.022);
    skin(hull.slice(5,11),0x1d4564,s>0?.88:tau-1.127,s>0?1.127:tau-.88,.033);
    skin(hull.slice(5,11),0x527897,s>0?1.125:tau-1.16,s>0?1.16:tau-1.125,.034);
    skin(hull.slice(5,11),0x1e3a60,s>0?1.16:tau-1.31,s>0?1.31:tau-1.16,.034);
    box(-.36,-.33,1.01*s,.26,.045,.05,black);
    box(.64,-.33,1.015*s,.21,.047,.055,black);
    // Engine housings and aft-facing hot exhaust.
    oval(-.66,.83,.42*s,1.45,.466,.453,red);
    oval(.62,.9,.42*s,.299,.31,.329,blue);
    for(let i=0;i<4;i++) box(.899,.79+.062*i,.42*s,.047,.022,.48,steel);
    rod([-1.54,.995,.46*s],[-2.28,1.1,.46*s],.265,steel,.241);
    rod([-2.28,1.1,.46*s],[-2.33,1.11,.46*s],.204,black);
    // Outboard skids, diagonal supports, buoyancy pods and foot rails.
    for(const x of [-.995,1.29]) {
      rod([x,-.57,.57*s],[x-.19,-1.41,1.083*s],.075,steel);
      rod([x+.07,-.51,.59*s],[x-.013,-1.01,1.243*s],.035,steel);
    }
    rod([-1.05,-1.01,1.243*s],[1.29,-1.01,1.243*s],.04,steel);
    rod([-1.9,-1.41,1.083*s],[1.95,-1.41,1.083*s],.089,blue);
    rod([1.95,-1.41,1.083*s],[2.29,-1.17,1.083*s],.088,blue,.068);
    oval(-.43,-.789,.911*s,1.17,.194,.184,red);
    // Stabilizer and position beacons.
    rod([-4.9,.72,0],[-5.13,.72,1.62*s],.159,white,.08);
    oval(-5.13,.72,1.64*s,.116,.073,.063,s>0?0xff2412:0x33ffb2,true);
  }
  // Tapered tail boom and swept fin with a shrouded tail rotor.
  rod([-2.12,.19,0],[-3.015,.31,0],.489,white,.357);
  rod([-3.015,.31,0],[-3.54,.38,0],.357,red,.329);
  rod([-3.54,.38,0],[-6.46,.783,0],.329,white,.198);
  box(-6.342,1.15,0,.9,2.365,.26,red,.31);
  box(-6.628,2.024,0,.926,.169,.277,white,.31);
  rod([-6.21,.862,-.153],[-6.21,.862,.153],.719,red);
  for(const s of [-1,1]) {
    rod([-6.21,.862,.159*s],[-6.21,.862,.177*s],.537,blue);
    for(let j=0;j<6;j++) box(-6.21,.862,.189*s,1.017,.044,.012,steel,j*Math.PI/6);
    oval(-6.21,.862,.191*s,.14,.14,.071,white);
  }
  // Main mast and chin-mounted searchlight.
  rod([0,.91,0],[0,1.63,0],.124,steel);
  rod([0,1.495,0],[0,1.618,0],.34,black);
  oval(0,1.63,0,.299,.121,.299,white);
  oval(2.12,-.9,.21,.284,.25,.29,blue);
  oval(2.184,-1.035,.262,.202,.169,.208,0xeaffff,true);
  rod([.93,-.81,-.29],[.36,-1.459,-.29],.025,blue,.011);
  for (const [i,group] of pieces.entries()) {
    const mat=i?new THREE.MeshBasicMaterial({vertexColors:true})
      :new THREE.MeshPhongMaterial({vertexColors:true,emissive:0x0c101a,specular:0x344251,shininess:27});
    body.add(new THREE.Mesh(mergeGeometries(group),mat));
  }
  return body;
}

// Four dark blades with concentric, motion-blurred tip bands. The short
// trailing arc avoids aliasing when the renderer drops a frame.
function rotor() {
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(10.58,10.58),
    new THREE.ShaderMaterial({
      uniforms:{phase:{value:0}},depthWrite:false,transparent:true,side:THREE.DoubleSide,
      vertexShader:`
        varying vec2 p;
        void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:`
        varying vec2 p;
        uniform float phase;
        void main(){
          float r=length(p);
          if(r>1.||r<.05)discard;
          float blade=fract((atan(p.y,p.x)+phase)*.63661977);
          float a=.056+.51*pow(1.-blade,5.)+.29*(1.-smoothstep(.02,.055,blade*r));
          float stripe=step(.938,r)+step(.886,r)-step(.899,r);
          gl_FragColor=vec4(mix(vec3(.01,.018,.025),vec3(1.,.53,.018),stripe),a);
          #include <colorspace_fragment>
        }
      `
    }));
  mesh.position.y=1.57;
  mesh.rotation.x=-Math.PI/2;
  mesh.material.forceSinglePass=true;
  return mesh;
}

function glowMap(){
  const rgba=new Uint8Array(64*64*4);
  for (let y=0;y<64;y++) for(let x=0;x<64;x++) {
    const r=Math.hypot((x-31.5)/32,(y-31.5)/32);
    rgba.set([255,255,255,Math.floor(255*Math.max(0,1-r)**3)],4*(64*y+x));
  }
  const map=new THREE.DataTexture(rgba,64,64);
  map.magFilter=map.minFilter=THREE.LinearFilter;
  map.needsUpdate=true;
  return map;
}

function searchBeam(){
  const cone = new THREE.CylinderGeometry(.158,.009,1,32,1,true).translate(0,.5,0);
  return new THREE.Mesh(cone,new THREE.ShaderMaterial({
    depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,side:THREE.FrontSide,
    vertexShader:`
      varying float distanceAlong;
      varying vec3 n;
      varying vec3 viewDir;
      void main(){
        n=normalMatrix*normal;
        distanceAlong=position.y;
        vec4 v=modelViewMatrix*vec4(position,1.);
        viewDir=-v.xyz;gl_Position=projectionMatrix*v;
      }
    `,
    fragmentShader:`
      varying float distanceAlong;
      varying vec3 n;
      varying vec3 viewDir;
      void main(){
        float x=clamp(distanceAlong,0.,1.);
        float a=(.065+.48*exp(-7.*x)+.055*(1.-x))*smoothstep(.015,.58,dot(normalize(n),normalize(viewDir)));
        gl_FragColor=vec4(.61,.881,1.,a);
        #include <colorspace_fragment>
      }
    `
  }));
}

// Rockets, stars and their trails travel on the same ballistic paths. Use
// one GPU buffer so the finale doesn't cause a per-frame allocation spike.
function fireworks() {
  const centers=[],ignitions=[],velocities=[],colors=[];
  const palette=[0xffbc41,0xff2566,0x22d8ff,0x835bff,0xff5013,0xfff7d0];
  const bursts=[
    // x, y, z, ignition, size, hue
    [6.7,30,-149,.69,4.5,0],[17,31,-153,.96,5.1,2],
    [-3.5,31,-153,1.37,5,1],[26,29,-149,1.83,6.4,0],
    [8,36,-154,2.11,6.5,3],[19,33,-153,2.49,4.7,0],
    [3,29,-154,2.96,5.1,2],[12,32,-151,3.36,3.9,1],
    [22,34,-152,3.51,6.5,2],[34,30,-154,3.92,7,1],
    [-6,33,-150,4.25,6,0],[10,37,-155,4.61,6.7,4],
    [17,32,-151,4.99,4,0],[1.5,31,-149,5.55,4.2,1],
    [20,36,-153,5.95,5.8,3],[26,28,-150,6.35,4.1,0],
    [9,31,-151,6.74,4.7,2],[19,30,-152,7.2,5.4,1],
    [28,36,-153,7.42,6.4,0],[4,35,-155,7.69,6.2,0]
  ];
  let seed=6051;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  for(const [x,y,z,at,radius,index] of bursts) {
    for(let j=0;j<101;j++) {
      const angle=rand()*tau, u=rand()*2-1, v=Math.sqrt(1-u*u);
      const speed=radius*(.45+.55*Math.sqrt(rand()));
      const color=new THREE.Color(palette[index]).lerp(new THREE.Color(0xffedd0),rand()**5);
      for(let step=0;step<9;step++) {
        centers.push(x,y,z);
        ignitions.push(at);
        velocities.push(speed*v*Math.cos(angle),speed*u,speed*v*Math.sin(angle),step/9);
        colors.push(color.r,color.g,color.b,j);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(centers,3));
  geo.setAttribute('startTime',new THREE.Float32BufferAttribute(ignitions,1));
  geo.setAttribute('velocity',new THREE.Float32BufferAttribute(velocities,4));
  geo.setAttribute('hue',new THREE.Float32BufferAttribute(colors,4));
  const stars=new THREE.Points(geo,new THREE.ShaderMaterial({
    uniforms:{clock:{value:0},scale:{value:1}},
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute float startTime;
      attribute vec4 velocity;
      attribute vec4 hue;
      varying vec4 spark;
      uniform float clock;
      uniform float scale;
      void main(){
        float ignition=mod(clock-startTime+1.,8.25)-1.;
        float trail=velocity.w;
        bool rocket=ignition<0.;
        if(ignition>1.73||(rocket&&hue.w>0.)){
          gl_Position=vec4(2.,2.,2.,1.);
          gl_PointSize=1.;return;
        }
        float t=max(0.,ignition-trail*.176);
        vec3 coord=position.xyz;
        float size=1.;
        if(rocket){
          coord.y+=ignition*23.-trail*2.;
          coord.x+=ignition*1.32;
          spark=vec4(1.,.58,.23,1.-trail);
        }else{
          coord+=velocity.xyz*(1.13*(1.-exp(-2.39*t)));
          coord.y-=t*t*1.89;
          float fade=(1.-smoothstep(.49,1.73,ignition))*(1.-trail);
          float glitter=.77+.23*sin(hue.w*5.13+clock*24.);
          spark=vec4(mix(hue.xyz,vec3(1.,.94,.81),exp(-t*9.)),fade*glitter);
          size=1.34-trail*.71+.36*glitter;
        }
        vec4 view=modelViewMatrix*vec4(coord,1.);
        gl_PointSize=clamp(size*scale/max(1.,-view.z),1.25,10.);
        gl_Position=projectionMatrix*view;
      }
    `,
    fragmentShader:`
      varying vec4 spark;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float intensity=1.-smoothstep(.06,1.,dot(p,p));
        gl_FragColor=vec4(spark.rgb,intensity*spark.a);
        #include <colorspace_fragment>
      }
    `
  }));
  stars.frustumCulled=false;
  stars.onBeforeRender=renderer=>{ stars.material.uniforms.scale.value=renderer.domElement.height*.178; };
  return stars;
}

export function finale(scene) {
  const celebration = new THREE.Group();
  const ship=airframe(), disk=rotor(), beam=searchBeam(), map=glowMap();
  const stars=fireworks();
  const pool=new THREE.Mesh(new THREE.PlaneGeometry(6.5,8.6),
    new THREE.MeshBasicMaterial({map,color:0xb3eaff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  pool.rotation.x=-Math.PI/2;
  function flare(x,y,z,color,size) {
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
      color,map,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true
    }));
    sprite.scale.setScalar(size); sprite.position.set(x,y,z); ship.add(sprite);
    return sprite;
  }
  const beacon=flare(-6.67,2.36,0,0xff1711,2.65);
  const flood=flare(2.22,-1.073,.318,0xb9eeff,2.92);
  flare(-5.13,.72,1.72,0xff3112,1.73);
  flare(-5.13,.72,-1.72,0x16ff92,1.73);
  ship.add(disk);
  celebration.add(ship,beam,pool,stars);
  scene.add(celebration);
  celebration.visible=false;
  const axis=V(0,1,0), vector=V(0,0,0);
  return (t, winTime)=>{
    celebration.visible=winTime>=0;
    if (!celebration.visible) return;
    const a=winTime, entry=Math.max(0,1-a/3.46)**2.88;
    const bob=Math.sin(2.12*a);
    stars.material.uniforms.clock.value=a;
    disk.material.uniforms.phase.value=t*26;
    ship.position.set(14.85-29.85*entry+.29*Math.sin(a*1.29),28+11*entry**.9+.196*bob,-145.5-7*entry+.23*Math.cos(a*1.49));
    ship.rotation.set(-.051*bob-.185*entry,-1.28+.88*entry+.08*Math.sin(.89*a),-.145*entry+.026*Math.sin(3.13*a)+.086*Math.exp(-((a-2.15)**2)*2.4),'YXZ');
    beacon.material.opacity=.17+.83*(Math.sin(4.5*a)**24);
    flood.getWorldPosition(beam.position);
    pool.position.set(11+Math.sin(a*2.13)*(.87+10*entry),21.025,-136+Math.sin(1.37*a)*.5+3*entry);
    vector.subVectors(pool.position,beam.position);
    beam.scale.setScalar(vector.length());
    beam.quaternion.setFromUnitVectors(axis,vector.normalize());
    pool.material.opacity=.95*(1-entry);
  };
}
