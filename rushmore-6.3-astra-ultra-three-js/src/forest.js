import * as T from 'three';
import {clamp, mix, rng, noise, s, smoothMax} from './math.js';

const {sin, cos, PI, sqrt} = Math;
const vec = (x,y,z) => new T.Vector3(x,y,z);
const forms = 8;
const atlasSize = 4;
const tile = 256;

// Draw sprays of needles in fascicles on small woody shoots. The red channel
// stores a shade factor and the green channel distinguishes bark.
function sprigAtlas() {
  const random = rng(291060);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = tile * atlasSize;
  const ctx = canvas.getContext('2d');
  for (let i=0; i<atlasSize**2; i++) {
    ctx.save();
    ctx.translate(i%4 * tile, Math.floor(i/4)*tile);
    ctx.beginPath();
    ctx.rect(3,3,tile-6,tile-6);
    ctx.clip();
    const warm = random();
    const shoots = [];
    const twig = (ax,ay,bx,by,r) => {
      ctx.beginPath();
      ctx.moveTo(ax,ay);
      ctx.lineTo(bx,by);
      ctx.lineWidth=r;
      ctx.strokeStyle='rgb(106,255,0)';
      ctx.stroke();
    };
    let x = 128, y = 253;
    const steps = 6 + Math.floor(random()*5);
    const bend = (random()-.5)*48;
    for (let j=0; j<steps; j++) {
      const t=j/steps;
      const u=128+bend*t+random()*12-6;
      const v=253-(j+1)/steps*213;
      twig(x,y,u,v,5-4*t);
      for(let side=-1; side<=1; side+=2) {
        if (random()<.25)continue;
        const w=(30+random()*52)*(1-.66*t);
        const ex=u+side*w, ey=v-(12+random()*56)*(1-.64*t);
        twig(u,v,ex,ey,2.3);
        const a = Math.atan2(ex-u,v-ey);
        shoots.push([ex,ey,a,t],[mix(u,ex,.5),mix(v,ey,.5),a*.5,t]);
        if (random()<.25) shoots.push([u,v,a*.9,t]);
      }
      x=u; y=v;
    }
    shoots.push([x,y,0,1]);
    for (const [x,y,a,t] of shoots) {
      const n = 17 + random()*18;
      const h = (16+random()*21) * (.85+warm*.22);
      const value = 68+random()*87+t*38;
      for (let k=0;k<n;k++) {
        const angle = a+(random()-.5)*3.5;
        const length = h*(.38+.65*random());
        const ox=x+random()*6-3, oy=y+random()*5;
        ctx.beginPath();
        ctx.moveTo(ox,oy);
        ctx.quadraticCurveTo(
          ox+sin(angle*.78)*length*.6,oy-cos(angle*.84)*length*.66,
          ox+sin(angle)*length,oy-cos(angle)*length
        );
        ctx.lineWidth=.72+random()*1.55;
        ctx.strokeStyle='rgb('+Math.floor(value+random()*68)+',0,0)';
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.anisotropy=4;
  return texture;
}

function buffer() {
  const pos=[], normals=[], uv=[], weights=[], indices=[];
  function vertex(p,n,x,y,type,shade){
    pos.push(p.x,p.y,p.z);
    normals.push(n.x,n.y,n.z);
    uv.push(x,y);
    weights.push(type,shade);
  }
  function quad(a,b,c,d,n,m,rect,type,shade,tip=shade) {
    const [x,y,w,h]=rect;
    const k=pos.length/3;
    vertex(a,n,x,y,type,shade);
    vertex(b,n,x+w,y,type,shade);
    vertex(c,m,x+w,y+h,type,tip);
    vertex(d,m,x,y+h,type,tip);
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  function stem(path,width,sides,shade) {
    const axis=path.at(-1).clone().sub(path[0]).normalize();
    const u=vec(0,1,0);
    if(Math.abs(axis.y)>.9)u.set(1,0,0);
    u.cross(axis).normalize();
    const v=axis.clone().cross(u);
    for(let j=0;j<path.length;j++) {
      const k=pos.length/3;
      for(let i=0;i<sides;i++) {
        const angle=i*PI*2/sides;
        const n=u.clone().multiplyScalar(cos(angle)).addScaledVector(v,sin(angle));
        vertex(path[j].clone().addScaledVector(n,width[j]),n,0,0,0,shade);
        const a=k+i,b=k+(i+1)%sides;
        if(j)indices.push(a-sides,b-sides,b,b,a,a-sides);
      }
    }
  }
  function finish() {
    const g = new T.BufferGeometry();
    for(const [name,data,size] of [['position',pos,3],['normal',normals,3],['uv',uv,2],['weights',weights,2]]) {
      g.setAttribute(name, new T.Float32BufferAttribute(data,size));
    }
    g.setIndex(indices);
    g.computeBoundingSphere();
    return g;
  }
  return {quad, stem, finish};
}

function ponderosa(id) {
  const random=rng(3415651+id*31057);
  const high=buffer(), mid=buffer();
  const leanX=(random()-.5)*.064, leanZ=(random()-.5)*.064;
  const phase=random()*6.28;
  const foot=.24+random()*.21;
  const width=.139+random()*.037;
  const treetop=a=>vec(
    (sin(phase+a*8)*.006+leanX)*a, a, (sin(phase+a*6)*.003+leanZ)*a);
  const bole=[-.063,0,.045,.14,.24,.33,.48,.59,.68,.79,.87,.94,1].map(treetop);
  const radius=.0098+random()*.0032;
  const taper=p=>radius*(.055+Math.pow(1-p.y,.72))*(p.y<=0?1.5:1);
  high.stem(bole,bole.map(taper),12,.9);
  const main=bole.filter((p,i)=>!(i%3));
  mid.stem(main,main.map(taper),4,.81);
  // The tips curl up into the light, while the largest supporting branches
  // bow under their own weight. Each spray wraps a physical branch in space.
  function spray(g,a,b,w,orient,shade,spread) {
    const forward=b.clone().sub(a).normalize();
    const u=vec(cos(orient),0,sin(orient)).cross(forward);
    if(u.lengthSq()<.00001)u.set(0,1,0);
    u.normalize();
    const v=u.clone().cross(forward).normalize();
    const n0=vec(a.x,.055,a.z).normalize();
    const n1=vec(b.x,.063+spread,b.z).normalize();
    const phase=random()*Math.PI;
    for(let j=0;j<2;j++) {
      const x=Math.floor(random()*4), y=Math.floor(random()*4);
      const angle=phase+j*(1.16+random()*.75);
      const h=u.clone().multiplyScalar(cos(angle)).addScaledVector(v,sin(angle)).multiplyScalar(w*.5);
      const root=h.clone().multiplyScalar(.64);
      const top=b.clone().addScaledVector(h,random()-.5).addScaledVector(forward,w*(random()-.44)*.35);
      const tangent=h.clone().addScaledVector(forward,(random()-.5)*w*.76);
      g.quad(a.clone().sub(root),a.clone().add(root),top.clone().add(tangent),top.clone().sub(tangent),
        n0,n1,[x/4,y/4,.25,.25],1,shade*.63,shade);
    }
  }
  function vector(angle,len,y) {return vec(cos(angle)*len,y,sin(angle)*len)}
  for(let j=0;j<26;j++) {
    const t=.056+random()*(foot+.12);
    const origin=treetop(t);
    const a=random()*6.28, len=.012+random()**2*.075;
    const bend=origin.clone().add(vector(a,len*.6,len*(random()-.5)));
    const end=bend.clone().add(vector(a+.6,len*.4,-len*.24));
    high.stem([origin,bend,end],[.0033,.0017,.0004],4,.73);
    if(random()<.7)high.stem([bend,bend.clone().add(vector(a-.72,len*.35,.014))],[.0012,.00015],3,.62);
  }
  // Irregular whorls, with broken boughs and open gaps between layers.
  const rings=13+Math.floor(random()*3);
  let angle=phase;
  for(let i=0;i<rings;i++) {
    const f=i/rings;
    const whorl=foot+(.985-foot)*(i+random()*.47)/rings;
    const arms=4+Math.floor(random()*3);
    const growth=width*Math.pow(1-f,.54)*(.79+random()*.4);
    for(let j=0;j<arms;j++) {
      const y=whorl+.028*(random()-.48);
      angle+=2*PI/arms+random()*.74-.37;
      const len=growth*(.55+random()*.67);
      const drop=(random()*.33-.26+f*.22)*len;
      const origin=treetop(y);
      const turn=angle+random()*.54-.27;
      const knee=origin.clone().add(vector(angle,len*.46,drop*.6-.006));
      const tip=origin.clone().add(vector(turn,len,drop));
      const spread=Math.min(.048,len*.55);
      const power=(.73+random()*.29)*(.74+.26*f);
      high.stem([origin,knee,tip],[len*.023,.0013,.00035],4,.69);
      const end=tip.clone().add(vector(turn,.023,.006+random()*.013));
      spray(mid,origin,end,Math.min(.12,len+.024),angle+1.07,power,.04);
      for(let k=0;k<6;k++) {
        const t=.34+random()*.14+k*.095;
        const start=vec(0,0,0).lerpVectors(knee,tip,t*2-1);
        if(t<.5) start.lerpVectors(origin,knee,t*2);
        const bearing=turn+(k%2?1:-1)*(.43+random()*.94);
        const extent=spread*(.57+random()*.88);
        const shoot=start.clone().add(vector(bearing,extent,-.006+random()*.029+f*.006));
        high.stem([start,shoot],[.0011,.00025],3,.68);
        spray(high,start,shoot,extent*.86+.024,bearing+.83,power*(.91+random()*.21),.045);
      }
      spray(high,knee,end,spread+.019,turn+1.2,power+.07,.03);
    }
  }
  for(let k=0;k<8;k++){
    const y=.941+.041*k/8;
    const a=angle+k*2.37;
    const sprout=treetop(y).add(vector(a,.035-k*.0035,.024+random()*.014));
    for(const geo of [high,mid])spray(geo,treetop(y),sprout,.029,a,.97,.03);
  }
  return [high.finish(),mid.finish()];
}

// Distant crowns are the *same* procedurally grown trees. Bake their
// branch detail once from three axes with no illumination or haze.
function distant(renderer,trees,needle) {
  const scene=new T.Scene();
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{needle:{value:needle}},
    vertexShader:`
      attribute vec2 weights;
      varying vec4 attrs;
      varying float depth;
      void main() {
        attrs=vec4(uv,weights);
        vec4 view=modelViewMatrix*vec4(position,1.);
        depth=modelMatrix[3].y>4.6?position.y:.5+.85*(view.z+8.);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec4 attrs;
      varying float depth;
      uniform sampler2D needle;
      void main() {
        vec4 tex=texture2D(needle,attrs.xy);
        if(attrs.z<.5)tex=vec4(.87,1.,0.,1.);
        if(tex.a<.29)discard;
        gl_FragColor=vec4(tex.r*attrs.w,tex.g,depth,tex.a);
      }`
  });
  // Each column holds two side elevations and a smaller plan view.
  // Blue holds depth within the crown to recover relief in the light.
  const geos=[];
  for(let i=0;i<trees.length;i++) {
    const g=buffer();
    for(let j=0;j<3;j++) {
      const m=new T.Mesh(trees[i][0],mat);
      m.position.set(i+.5,2.25*j+.225,0);
      if(j===1)m.rotation.y=PI*.5;
      if(j===2) {
        m.rotation.x=PI*.5;
        m.position.y=5;
      }
      m.scale.setScalar(1.8);
      scene.add(m);
      const half=1/3.6;
      const start=j<2?-.125:-half;
      const end=j<2?1.125:half;
      const point=(u,v)=>j===0?vec(u,v,0):j===1?vec(0,v,u):vec(u,.71,-v);
      const n=vec(0,1,0);
      g.quad(point(-half,start),point(half,start),point(half,end),point(-half,end),n,n,
        [i/forms,j*2.25/5.5,1/forms,(j===2?1:2.25)/5.5],j===2?3:2,1);
    }
    geos.push(g.finish());
  }
  const camera=new T.OrthographicCamera(0,forms,5.5,0,.1,15);
  camera.position.z=8;
  const rt=new T.WebGLRenderTarget(256*forms,1408,{
    minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true
  });
  const prev=renderer.getRenderTarget(), bg=renderer.getClearColor(new T.Color()), alpha=renderer.getClearAlpha();
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0,0);
  renderer.render(scene,camera);
  renderer.setRenderTarget(prev);
  renderer.setClearColor(bg,alpha);
  mat.dispose();
  return [geos,rt.texture];
}

function pineMaterial(options,needle,crown,pass) {
  const far=pass===2, shadow=pass===3;
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    // MSAA uses alpha for subpixel needle coverage. Keep the framebuffer
    // alpha untouched so the background cannot bleed through the edges.
    alphaToCoverage:!shadow,
    blending:shadow?T.NoBlending:T.CustomBlending, blendSrc:T.OneFactor, blendDst:T.ZeroFactor,
    blendSrcAlpha:T.ZeroFactor, blendDstAlpha:T.OneFactor,
    uniforms:{
      ...options.shadowUniforms, forestSun:{value:options.sun},
      branchAtlas:{value:far?crown:needle}
    },
    vertexShader:`
      attribute vec2 weights;
      attribute float lodWeight;
      varying float detail;
      varying vec3 wPos,wNormal;
      varying vec4 attrs;
      varying float tint;
      void main() {
        detail=lodWeight;
        wPos=(instanceMatrix*vec4(position,1.)).xyz;
        wNormal=mat3(instanceMatrix)*normal;
        attrs=vec4(uv,weights);
        // Vary needle age and reflectance independently of tree orientation.
        tint=fract(dot(instanceMatrix[3].xz,vec2(.717,.293)));
        ${far?'wNormal=mat3(instanceMatrix)*vec3(position.x,.075,position.z)/length(instanceMatrix[1].xyz);':''}
        gl_Position=projectionMatrix*viewMatrix*vec4(wPos,1.);
      }`,
    fragmentShader:shadow ? `
      varying vec4 attrs;
      uniform sampler2D branchAtlas;
      void main() {
        if(attrs.z>.5 && texture2D(branchAtlas,attrs.xy).a<.29)discard;
        gl_FragColor=vec4(1.);
      }` : `
      varying vec3 wPos,wNormal;
      varying vec4 attrs;
      varying float tint,detail;
      uniform sampler2D branchAtlas;
      uniform vec3 forestSun;
      ${options.haze}
      ${options.shadow}
      float pineHash(vec2 uv) {
        vec3 h=fract(uv.xyx*vec3(.1031,.103,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      void main() {
        vec4 tex=texture2D(branchAtlas,attrs.xy);
        float dist=length(cameraPosition-wPos);
        bool stem=attrs.z<.5;
        if(stem)tex=vec4(.92,1.,0.,1.);
        float alpha=smoothstep(.12,.52,tex.a);
        if(detail<.999) {
          // Overlap the coverage of adjacent levels to avoid holes as
          // branches trade geometry for a lower-resolution representation.
          float jitter=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
          alpha*=smoothstep(.01,.68,detail+(jitter-.5)*.16);
        }
        if(attrs.z>2.5)alpha*=smoothstep(.14,.47,abs(cameraPosition.y-wPos.y)/dist);
        if(alpha<.05)discard;
        vec3 n=normalize(wNormal);
        float shade=attrs.w*clamp(tex.r/max(tex.a,.22),.18,1.);
        float bark=clamp(tex.g/max(tex.a,.23),0.,1.);
        ${far?`
        float relief=tex.b/max(tex.a,.2);
        if(attrs.z>2.5) {
          shade*=.22+.95*relief;
        } else {
          vec3 view=(cameraPosition-wPos)/dist;
          float z=clamp((relief-.5)*.6,-.11,.18);
          n=normalize(wNormal+vec3(view.x,0.,view.z)*z);
          shade*=.65+.28*clamp(1.+5.*z,0.,1.);
        }
        `:''}
        vec3 leaf=mix(vec3(.036,.068,.037),vec3(.088,.113,.050),tint);
        vec3 wood=vec3(.089,.054,.037);
        if(stem && dist<32.) {
          vec2 q=vec2(wPos.x+wPos.z*.73,wPos.y)*vec2(25.,4.);
          q.x+=.34*sin(q.y*3.2);
          float grain=pineHash(floor(q))*.77+pineHash(floor(q*4.))*.4;
          wood*=.45+grain;
        }
        vec3 base=mix(leaf,wood,bark);
        float lambert=dot(n,forestSun);
        float diff=mix(.24+.72*max(lambert,0.),max(lambert,0.),bark);
        float edge=pow(max(dot(normalize(wPos-cameraPosition),forestSun),0.),7.);
        float vis=sunVisibility(wPos,n);
        float outside=smoothstep(116.,188.,length(wPos.xz));
        vis=mix(vis,.74+.22*tint,outside);
        vec3 sky=vec3(.15,.17,.21)+n.y*vec3(.09,.13,.18);
        vec3 sun=vec3(1.26,.88,.55)*(diff+edge*.53*(1.-bark))*vis;
        vec3 col=base*(sky+sun)*shade;
        gl_FragColor=vec4(haze(col,wPos),alpha);
        #include <colorspace_fragment>
      }`
  });
}

function stand(ground,options) {
  const random=rng(5670283), edge=rng(7116);
  const trees=Array.from({length:forms},()=>[]);
  const heroes=options.heroes??[];
  function plant(x,z,h,hero,root=ground(x,z),sapling=false) {
    const a=random()*PI*2;
    const y=root;
    if(!hero) {
      // Keep the opening corridor open through the natural gap in the stand.
      const near=x+48, along=115-z;
      const d=.386*near+.923*along;
      const side=Math.abs(.923*near-.386*along);
      if(near*near+along*along<7)return;
      if(d>0 && d<72) {
        const reach=s(.17,.47,side/d);
        const limit=-30+d*mix(-.015,.29,reach)-y;
        h=Math.min(h,limit);
      }
      if(h<3.3)return;
    }
    const m=new T.Matrix4().makeRotationY(a);
    const girth=h*(.82+random()*.38);
    m.scale(vec(girth,h,girth));
    m.setPosition(x,y,z);
    const kind=Math.floor(random()*forms);
    const range=.86+random()*.27;
    // Break up the outer stand where individual pines overlap the
    // more distant canopy. Use a separate stream to keep the ridge stable.
    if(!hero) {
      const r=sqrt(x*x+z*z);
      const edgeRadius=256+26*noise(x*.027,z*.027)-19*edge();
      if(r>=edgeRadius)return;
      const taper=1-.37*s(Math.max(210,edgeRadius-28),edgeRadius,r);
      m.scale(vec(taper,taper,taper));
      h*=taper;
    }
    trees[kind].push({x,y,z,h,m,hero,range,sapling});
  }
  for(const tree of heroes) plant(tree.x,tree.z,tree.height,true);
  const spacing=3.57;
  for(let i=-80;i<=80;i++) for(let j=-80;j<=80;j++) {
    const x=(i+random()*.87)*spacing, z=(j+random()*.87)*spacing;
    const r=sqrt(x*x+z*z);
    if(r>285)continue;
    const chance=options.density(x,z);
    if(!chance || random()>chance*(.85+.43*noise(.041*x,.041*z)))continue;
    if(heroes.some(t=>(t.x-x)**2+(t.z-z)**2<10))continue;
    const lush=noise(.027*x,.027*z);
    const h=10+random()*9+3*lush+1.6*noise(.082*x,.082*z);
    plant(x,z,h,false);
  }
  for(const t of options.saplings??[]) plant(t.x,t.z,t.height,true,t.y,true);
  return trees;
}

export function addForest(scene,ground,options) {
  const group=new T.Group(), shadowGroup=new T.Group();
  group.name='Ponderosa forest';
  const needle=sprigAtlas();
  const trees=Array.from({length:forms},(_,i)=>ponderosa(i));
  const [far,crown]=distant(options.renderer,trees,needle);
  const materials=[0,1,2,3].map(i=>pineMaterial(options,needle,crown,i));
  const standData=stand(ground,options);
  const batches=standData.map((records,i)=>{
    const levels=[...trees[i],far[i]].map((geometry,j)=>{
      const mesh=new T.InstancedMesh(geometry,materials[j],records.length);
      const weight=new T.InstancedBufferAttribute(new Float32Array(records.length),1);
      geometry.setAttribute('lodWeight',weight.setUsage(T.DynamicDrawUsage));
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled=false;
      mesh.count=0;
      group.add(mesh);
      return mesh;
    });
    const casters=records.filter(t=>t.x*t.x+t.z*t.z<195*195);
    const shadow=new T.InstancedMesh(trees[i][1],materials[3],casters.length);
    casters.forEach((t,j)=>shadow.setMatrixAt(j,t.m));
    shadowGroup.add(shadow);
    return {levels,records};
  });
  scene.add(group);
  const clip=new T.Frustum(), matrix=new T.Matrix4(), box=new T.Sphere();
  function instance(mesh,t,weight) {
    mesh.geometry.attributes.lodWeight.array[mesh.count]=weight;
    mesh.setMatrixAt(mesh.count++,t.m);
  }
  function update(camera) {
    const zoom=clamp(camera.zoom,1,1.8);
    camera.updateMatrixWorld();
    clip.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const {levels,records} of batches) {
      for(const mesh of levels)mesh.count=0;
      for(const t of records) {
        box.center.set(t.x,t.y+t.h*.52,t.z);
        box.radius=t.h*.56;
        if(!clip.intersectsSphere(box))continue;
        const metres=box.center.distanceTo(camera.position);
        const dist=metres/t.h/t.range/zoom;
        // Range in tree heights keeps projecting roughly the same detail
        // for the shorter clifftop pines and the tall valley stands.
        const near=t.hero?4:2.3;
        const far=6.8+2.4*Math.abs(camera.position.y-box.center.y)/Math.max(metres,1);
        const i=dist>5?1:0;
        const f=s(.9,1.10,dist/(i?far:near));
        if(f<1)instance(levels[i],t,1-f);
        if(f>0)instance(levels[i+1],t,f);
      }
      for(const mesh of levels) {
        mesh.visible=mesh.count>0;
        if(mesh.visible) {
          const weight=mesh.geometry.attributes.lodWeight;
          weight.clearUpdateRanges();
          weight.addUpdateRange(0,mesh.count);
          weight.needsUpdate=true;
          mesh.instanceMatrix.clearUpdateRanges();
          mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
          mesh.instanceMatrix.needsUpdate=true;
        }
      }
    }
  }
  // Each crown has a rounded clearance envelope. Nearby trees merge into
  // smooth rises along the camera path instead of abrupt steps at trunks.
  const cells=new Map();
  const cell=(x,z)=>Math.floor(x/24)+Math.floor(z/24)*128;
  for(const records of standData)for(const t of records){
    const key=cell(t.x,t.z);
    if(!cells.has(key)) cells.set(key,[]);
    cells.get(key).push(t);
  }
  function ceiling(x,z,radius=3,aim) {
    const ax=aim?aim.x-x:0, az=aim?aim.z-z:0, distance=sqrt(ax*ax+az*az);
    const look=s(70,105,distance);
    const reach=Math.ceil((look>0?98:radius+21)/24), key=cell(x,z);
    let top=ground(x,z), sight=top;
    for(let i=-reach;i<=reach;i++)for(let j=-reach;j<=reach;j++) {
      const cellTrees=cells.get(key+i+j*128);
      if(!cellTrees)continue;
      for(const t of cellTrees){
        const dx=t.x-x, dz=t.z-z;
        const d=Math.max(0,sqrt(dx*dx+dz*dz)-radius-.04*t.h);
        const y=t.y+t.h*1.04-.22*d*d;
        top=smoothMax(y,top,1.2);
        if(!look || t.sapling)continue;
        // Project treetops back to the lens along the sightline. On low
        // orbits this lifts the camera gently over an intervening crest.
        const along=(dx*ax+dz*az)/distance;
        if(along< -14||along>98)continue;
        const side=Math.abs(dx*az-dz*ax)/distance;
        const lateral=Math.max(side-.06*along,0);
        const tip=t.y+t.h+.034*along;
        const f=Math.min(.62,along/distance);
        const required=(tip-aim.y*f)/(1-f)-1.2-.025*lateral*lateral
          -.085*Math.max(0,along-65)**2-.15*Math.max(0,12-along)**2;
        sight=smoothMax(required,sight,1.8);
      }
    }
    // Keep the assist below the highest forest floor, leaving local
    // collision clearance and the opening view unchanged above the crest.
    const assisted=-smoothMax(-sight,34,4);
    return mix(top,Math.max(top,assisted),look);
  }
  return {group,shadowGroup,update,crown,ceiling};
}
