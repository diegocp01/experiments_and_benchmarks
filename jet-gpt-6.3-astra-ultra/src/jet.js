import {occupant} from './occupant.js';
import {mist} from './atmosphere.js';
import {wingStations} from './planform.js';
import {finishes} from './coatings.js';
import {squash,loadedProfile,rubberShader} from './tyres.js';
import * as T from 'three';

// All dimensions in metres, origin at the main gear contact line. +X points forward.
const pi = Math.PI, tau = 2*pi, V = (x,y,z) => new T.Vector3(x,y,z);
const mix = (a,b,t) => a + (b-a)*t;
const sat = x => Math.max(0,Math.min(1,x));
const fade = x => sat(x)**2*(3-2*sat(x));
const signed = (a,p) => Math.sign(a)*Math.abs(a)**p;

// The panel drawings use local surface coordinates. Rivet lines, worn paint,
// streaks, access covers and markings all follow the moving airframe.
function paint(w,h,[left,right,low,high],base,draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d');
  c.fillStyle = base; c.fillRect(0,0,w,h);
  c.setTransform(w/(right-left),0,0,-h/(high-low),-left*w/(right-left),high*h/(high-low));
  let seed = 714;
  const rand = () => ((seed = Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296;
  function path(pts) {
    c.beginPath();
    for (let i=0;i<pts.length;i+=2) c.lineTo(pts[i],pts[i+1]);
  }
  const poly = (color,...p) => {path(p); c.fillStyle=color; c.fill()};
  const stroke = (color,width,...p) => {path(p);c.lineWidth=width; c.strokeStyle=color; c.stroke()};
  function seam(...p) {
    stroke('#0d162136',.026,...p);
    stroke('#10141818',.048,...p);
    stroke('#131d2880',.009,...p);
    c.save(); c.translate(.009,.007); stroke('#f7fcfc73',.006,...p); c.restore();
    // Offset rows of flush fasteners, with both a bevel and an oxidised edge.
    for(let k=0;k<p.length-2;k+=2){
      const x=p[k],y=p[k+1],a=p[k+2]-x,b=p[k+3]-y,len=Math.hypot(a,b);
      if(len<.37)continue;
      for(let n=.025;n<len-.012;n+=.082){
        const px=x+(n*a-.026*b)/len,py=y+(n*b+.026*a)/len;
        c.fillStyle='#f3efe33f';c.fillRect(px,py+.003,.011,.013);
        c.fillStyle='#161d2981';c.fillRect(px,py,.012,.011);
      }
    }
  }
  function panel(x,y,w,h) {
    c.fillStyle = rand()>.5?'#ffffff10':'#0009160f';
    c.fillRect(x,y,w,h);
    seam(x,y,x+w,y,x+w,y+h,x,y+h,x,y);
    for(let i=.037;i<w-.01;i+=.072) {
      for(const j of [.022,h-.03]) { c.fillStyle='#20262e94';c.fillRect(x+i,y+j,.014,.014); }
    }
  }
  function label(text,x,y,size,col,side=1,sx=.85) {
    c.save();
    c.translate(x,y); c.scale(size*side*sx/100,-size/100);
    c.textAlign='center'; c.font='900 100px Arial,sans-serif'; c.fillStyle=col;
    c.fillText(text,0,0); c.restore();
  }
  draw({c,rand,poly,label,seam,stroke,panel});
  // Gradual oxidisation and hand-cleaned patches. Keep these in material
  // space so the pattern never swims when the camera tracks the jet.
  const area=Math.min(1,(right-left)*(high-low)*.019);
  for(let layer=0;layer<18+242*area;layer++){
    const u=mix(left,right,rand()),v=mix(low,high,rand());
    const radius=.06+.96*rand();
    const gradient=c.createRadialGradient(u,v,0,u,v,radius);
    const red=rand()>.45;
    gradient.addColorStop(0,red?'rgba(45,32,22,.074)':'rgba(201,218,227,.08)');
    gradient.addColorStop(1,red?'rgba(31,27,23,0)':'rgba(158,173,195,0)');
    c.fillStyle=gradient;c.fillRect(u-radius,v-radius,radius*2,radius*2);
  }
  for(let i=0;i<177+3523*area;i++) {
    const x=mix(left,right,rand()), y=mix(low,high,rand());
    stroke(rand()>.38?'#19263408':'#ffffff09',.004+.02*rand(),x,y,x-rand()*.85,y);
  }
  c.resetTransform();
  const pixels=c.getImageData(0,0,w,h), data=pixels.data;
  for(let i=0;i<data.length;i+=4) {
    const d=(rand()-.5)*17;
    data[i]+=d;data[i+1]+=d;data[i+2]+=d;
  }
  c.putImageData(pixels,0,0);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace; tex.anisotropy=8;
  return tex;
}
const orange='#f17832', frost='#d8ddd9', ink='#303e48';
function hullSkin(s) {
  return paint(4096,768,[-7,12,-pi,0],'#8c98a2',({c,rand,poly,seam,panel,label,stroke})=>{
    poly('#667788',-7,0,8.2,0,7.2,-.87,5,-.89,3,-1.37,1,-1.37,1.7,-1.1,-.78,-1.1,-2,-1.69,-5,-1.69,-7,-1.25);
    poly('#536375',-4.5,0,3.7,0,2,-.67,.3,-.67,-.6,-.34,-2.2,-.34);
    poly('#a2aeb6',-7,-pi,12,-pi,12,-1.93,5,-1.93,4.67,-2.2,1.7,-2.2,.9,-1.87,-4,-1.87,-5,-2.12,-7,-2.12);
    poly('#697380',8.48,0,12,0,12,-pi,8.79,-pi,8.79,-1.82,8.48,-1.4);
    poly('#414e5b',-4.5,0,-7,0,-7,-pi,-4.55,-pi,-4.25,-1.67);
    for(let x=-4.62;x<8;x+=.91+.63*rand()) {
      seam(x,0,x,-.71,x+.2,-.95,x+.2,-1.76,x,-2,x,-pi);
      panel(x+.1,-2.44,.47,.27);
      if(x<3)panel(x+.13,-.54,.59,.39);
    }
    seam(-5,-1.69,8.68,-1.69);seam(-4.45,-2.63,8.7,-2.63);
    seam(8.48,0,8.48,-1.4,8.79,-1.82,8.79,-pi);
    for (const x of [-3.71,-.91,1.72,4.7,6.1]) {
      panel(x,-1.54,.41,.24);
      for(let i=0;i<3;i++)stroke('#26333fc4',.012,x+.08,-1.38-i*.028,x+.18+.06*rand(),-1.38-i*.028);
      if(x<2)for(let i=0;i<8;i++)stroke('#122437d9',.031,x+i*.068,-.64,x+i*.068+.073,-.88);
    }
    // Asymmetric inspection covers, drain streaks and latches under the belly.
    for(const [x,y,w,h] of [[-4.07,-3.117,.53,.37],[-3.39,-3.15,1.49,.46],[-1.621,-3.046,.72,.178],[-.652,-3.143,1.6,.33],[1.126,-3.099,.629,.394],[2.195,-3.094,.755,.334],[3.67,-3.07,.535,.236],[4.41,-2.881,1.67,.253],[6.51,-3.12,.401,.303]]){
      panel(x,y,w,h);
      for(let j=0;j<3;j++)stroke('#2932388c',.013,x+w*.24,y+h*.64-j*.025,x+w*.47-.046*rand(),y+h*.64-j*.025);
      if(w>1)for(let j=0;j<7;j++)stroke('#17253396',.031,x+w*.66+j*.057,y+.04,x+w*.63+j*.057,y+h*.74);
      stroke('#5a5f6370',.044,x+.05,y+.013,x-.291,y+.01);
      for(let j=0;j<19;j++)stroke('#44433c0e',.034,x+.09,y+.054+rand()*.104,x-.615*rand(),y+.039+.12*rand());
    }
    label('07',8.02,-1.67,.68,ink,s);
    label('EXPERIMENTAL',8.02,-1.84,.076,ink,s);
    // Restrained registration and maintenance stencil groups.
    for(const [x,a] of [[-3.13,-2.04],[-.04,-2.35],[2.5,-1.62],[4.04,-1.51],[6.24,-2.06],[7.41,-1.928]]){
      stroke('#1f2c3984',.017,x-.21,a,x+.02,a);
      for(let i=0;i<4;i++)stroke('#23323d86',.009,x-.21,a-.04-i*.021,x-.09+.11*rand(),a-.04-i*.021);
      stroke('#2f363baf',.011,x-.256,a+.038,x+.076,a+.038,x+.076,a-.155,x-.256,a-.155,x-.256,a+.038);
    }
    for(const x of [-3.715,-2.148,-1.247,.536,3.313,5.238]){
      const v=x<4?-2.397:-1.95;
      c.fillStyle='#222f3c80';c.beginPath();c.arc(x,v,.052,0,tau);c.fill();c.fillStyle='#aeb0a9a1';c.beginPath();c.arc(x,v,.038,0,tau);c.fill();
      for(let i=0;i<31;i++){
        const dy=v+(rand()-.5)*.069;
        stroke('#090f1b0d',.006,x,dy,x-.46*rand(),dy-.018*rand());
      }
    }
    label('07    DEMONSTRATOR',2.349,-1.563,.046,frost,s);
    poly('#efbb54',5.23,-1.14,5.23,-1.24,5.6,-1.24,5.6,-1.3,5.82,-1.19,5.6,-1.08,5.6,-1.14);
    label('RESCUE',5.41,-1.216,.061,ink,s);
    for (const x of [4.72,6.06]) {
      stroke('#c5462c',.019,x,-1.14,x+.19,-1.14,x+.095,-1.29,x,-1.14);
    }
    for (let i=0;i<50;i++) {
      const x=-4.6+rand()*12.3, y=-rand()*pi;
      c.fillStyle='#0613271a'; c.fillRect(x,y,.004,.53*rand());
    }
  });
}
// One continuous wrap under the two side fairings, separate from the central
// spine. The join is tucked into the upper surface. A change in surface finish
// and broad, irregular streaks break up the small repeated fasteners.
function outerSkin() {
  return paint(2560,1280,[-6,5,-pi,pi],'#99a5ae',({c,rand,poly,seam,panel,stroke})=>{
    poly('#667486',-6,.913,-1.92,1.033,-1.15,1.45,2.83,1.45,3.72,1.912,5,1.912,5,pi,-6,pi);
    poly('#657284',-6,-1.76,1.69,-2.09,5,-1.81,5,-pi,-6,-pi);
    poly('#acb5b9',-5.29,-.86,-2.53,-.84,.31,-1.13,5,-1.26,5,.76,2.83,.76,2.11,.57,-2.42,.57,-3.18,.98,-5.29,.98);
    for(const k of [-4.89,-4.51,-3.93,-2.71,-1.82,-.522,.51,1.812,2.726,3.91]){
       const shift=rand()*.19-.12;
       seam(k,-pi,k,-1.831,k+.111,-1.726,k+.111,-1.,k,-.81,k,.526,k+shift,.71,k+shift,1.78,k-.158,2.02,k-.158,pi);
    }
    seam(-5.7,.536,4.83,.536);seam(-5.7,-.806,4.83,-.806);
    seam(-5.61,1.274,-2.584,1.274,-2.32,1.523,4.81,1.523);
    seam(-4.566,-1.281,1.807,-1.281,2.08,-1.516,4.678,-1.516);
    for(const [x,y,w,h] of [[-4.38,-.55,.36,.81],[-3.707,.705,.783,.394],[-3.561,-.414,.692,.622],[-2.554,-.673,.57,.273],[-1.591,-.68,.82,.481],[-1.388,.823,.534,.349],[-.431,-.65,.662,.28],[.617,1.022,.95,.308],[.708,-.641,.877,.23],[1.994,-.572,.33,.39],[2.944,.68,.629,.547],[2.946,-.21,.77,.527]]){
       panel(x,y,w,h);
       for(let j=0;j<3;j++)stroke('#20334172',.009,x+.08,y+h*.67-j*.029,x+.13+rand()*.14,y+h*.67-j*.029);
    }
    for(const [x,y,amount] of [[-3.632,.39,8],[-2.57,.11,5],[2.49,.207,3],[3.12,1.768,8]]){
       for(let j=0;j<amount;j++){
          const u=x+j*.077;
          stroke('#25313799',.031,u,y,u+.079,y-.207);
          stroke('#e0dbc680',.008,u+.025,y,u+.098,y-.218);
       }
    }
    for(const x of [-4.201,-3.19,-2.237,-1.019,.138,1.456,2.454,3.62]){
       const y=rand()*.294+.093;
       const r=.026+rand()*.058;
       c.fillStyle='#212633a6';c.beginPath();c.arc(x,y,r,0,tau);c.fill();
       c.fillStyle='#b0bac0';c.beginPath();c.arc(x,y,r*.831,0,tau);c.fill();
       stroke('#16232b7d',.008,x-r*.46,y,x+r*.46,y);
       for(let j=0;j<59;j++){
          const Y=y+(rand()-.5)*r;
          stroke('#27191609',rand()*.044,x-r*.81,Y,x-r*.81-1.152*rand()**2,Y+.063*(rand()-.5));
       }
    }
    // Heat tint and wiped metal aft.
    const band=c.createLinearGradient(-5.764,0,-4.175,0);
    for(const [p,col] of [[0,'#413939'],[.082,'#626065'],[.36,'#545358'],[.496,'#514e50'],[.732,'#595558'],[.96,'#827d79'],[1,'#5f6269']])band.addColorStop(p,col);
    c.fillStyle=band;c.fillRect(-6,-pi,1.811,2*pi);
    for(let j=0;j<17;j++){
       const y=-pi+tau*j/17;
       stroke('#27283174',.016,-5.86,y,-4.172,y);
       for(let i=0;i<35;i++){
          const z=y+rand()*.37;
          stroke(rand()<.43?'#c2a18517':'#1c21311e',rand()*.046,-5.881,z,-5.714+rand()*1.52,z);
       }
    }
    for(const x of [-5.665,-5.126,-4.341,-4.186])seam(x,-pi,x,pi);
    for(const z of [.85,1.17,-1.21]){
       stroke('#262935ad',.017,2.976,z,3.476,z);
       for(let i=0;i<4;i++)stroke('#38405384',.009,2.993,z-.039-i*.019,3.19+rand()*.125,z-.039-i*.019);
    }
  });
}
function wingSkin() {
  return paint(3072,1536,[-8,8,0,8],'#8794a1',({poly,stroke,panel,seam,label})=>{
    poly('#687888',-7,1.8,7,1.8,5,2.35,1.67,2.35,.35,3.64,-1.04,3.64,-.52,3.13,-2.81,3.13,-4.49,4.81,-7.3,4.81);
    poly('#717e8f',-2.45,4.53,.6,4.53,-2.72,7.6,-5,7.6,-4.11,6.53,-2.91,6.53,-1.84,5.55,-3.6,5.55);
    poly('#97a2ac',-2.74,7.18,2.86,2.04,2.3,2.04,-3.28,7.18);
    seam(-3.21,7.13,2.45,2.02);seam(-3.67,7.13,1.97,2.02);
    seam(-3.73,1.84,-2.48,3.32,-2.23,4.64,-3.01,6.6,-3.01,7.1);
    stroke('#1e2b348c',.027,-3.73,1.84,-2.48,3.32,-2.23,4.64,-3.01,6.6,-3.01,7.1);
    for(const z of [2.24,2.67,3.32,4.64,5.91,6.62,6.97])seam(-7.6,z,4.7,z);
    for(const x of [-5.2,-4.6,-3.83,-3.37,-1.77,-1,-.33,.43,1,2,2.7]) {
      seam(x,1.05,x,2.67,x-.8,3.32,x-.8,5.91);
      panel(x+.06,2.38,.33,.2);
      panel(x-.73,3.56,.36,.29);
    }
    seam(-7.14,4.79,-4.43,1.69);
    poly(orange,-4,6.91,-4,7.5,-2.1,7.5,-2.1,6.91);
    poly('#364452',-4,6.8,-4,6.9,-2.1,6.9,-2.1,6.8);
    poly('#ced5da',-6.42,4.77,-3,1.8,-3.36,1.8,-6.79,4.77);
    for (const x of [-2.94,-2.5,-1.84,-1.16,-.5,.26,1])label('NO STEP',x,2.79,.082,ink);
    stroke('#303f4fb3',.02,-3.44,3.09,.04,3.09,2.08,1.23);
    // broken annulus and swept numeral on upper and lower wings
    for(const color of ['#445563','#bcc6cf']) {
      const r=color==='#445563'?.48:.36;
      const p=[];
      for(let i=0;i<40;i++)p.push(-1.61+r*Math.cos(i*tau/40),4.68+r*Math.sin(i*tau/40));
      poly(color,...p);
    }
    poly('#445563',-.95,4.68,-1.89,4.97,-1.68,4.68,-1.89,4.39);
  });
}
function finSkin(s) {
  return paint(1536,960,[-7,-1,2,5.75],'#586779',({poly,seam,stroke,label,panel})=>{
    poly('#364552',-7,5.75,-1,5.75,-1,2.71,-2.24,2.71,-5.4,4.05,-7,4.05);
    poly('#222f3c',-7,5.75,-1,5.75,-1,5.04,-7,5.04);
    poly(orange,-7,5.31,-1,5.31,-1,5.53,-7,5.53);
    stroke(frost,.034,-7,5.21,-1,5.21);
    for (const y of [2.89,3.56,4.88,5.07])seam(-6.72,y,-2,y);
    seam(-4.34,2.4,-5.78,5.5); seam(-5.26,2.72,-5.78,5.08);
    seam(-3.06,2.74,-5.61,5.5);
    panel(-4.25,3.08,.38,.27);panel(-5.22,3.04,.68,.22);
    label('07',-4.89,4.12,1.01,frost,s);
    label('FLIGHT TEST',-4.73,3.88,.156,frost,s);
    label('XA  227',-3.52,3.02,.19,'#d2dae1',s);
    stroke('#a8b1b9',.061,-5.46,3.73,-4.12,3.73);
  });
}

export function makeJet() {
  const root = new T.Group();
  root.name='Flight test 07';
  function group(parent=root) {
    const obj = new T.Group(); parent.add(obj);return obj;
  }
  const finish=finishes();
  const metal = (roughness,metalness,props={})=>new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,side:T.DoubleSide,...props});
  const satin = metal(.43,.33), alloy=metal(.265,.77), matte=metal(.86,.02);
  const trimmed = (map,hull=false) => {
    const mat=metal(.395,.364,{map,bumpMap:map,bumpScale:.0042,envMapIntensity:1.17});
    mat.userData.trimmed=true;mat.userData.hull=hull;
    return mat;
  };
  const plan = trimmed(wingSkin()),outer=trimmed(outerSkin(),true);
  const wings=group(),stabs=[],tipLights=[];
  const strobe=new T.MeshBasicMaterial({color:0xfff3dd,toneMapped:false});
  const taxi=new T.MeshBasicMaterial({color:new T.Color(9,7.8,6.3),side:T.DoubleSide});
  const lights=[];
  const haloMap=(()=>{
    const data=new Uint8Array(64*64*4);
    for(let j=0;j<64;j++)for(let i=0;i<64;i++){
      const r=Math.hypot(i-31.5,j-31.5)/32;
      data.set([255,255,255,Math.round(255*Math.max(0,1-r)**4.5)],(j*64+i)*4);
    }
    const tex=new T.DataTexture(data,64,64);tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
  })();
  function halo(parent,p,col,width) {
    const light=new T.Sprite(new T.SpriteMaterial({map:haloMap,color:new T.Color(...col),depthWrite:false,blending:T.AdditiveBlending,transparent:true}));
    light.material.blending=T.CustomBlending;
    light.material.blendSrc=T.SrcAlphaFactor;light.material.blendDst=T.OneFactor;
    light.material.blendSrcAlpha=T.ZeroFactor;light.material.blendDstAlpha=T.OneFactor;
    light.position.set(...p);light.scale.set(width,width,1);light.renderOrder=14;
    parent.add(light);return light;
  }
  const tail = {1:trimmed(finSkin(1)), '-1':trimmed(finSkin(-1))};
  const glass=metal(.065,.48,{transparent:true,opacity:.64,depthWrite:false,envMapIntensity:2.13,side:T.FrontSide});
  glass.onBeforeCompile=finish.glass;mist(glass);
  glass.blending=T.CustomBlending;
  glass.blendSrc=T.SrcAlphaFactor;glass.blendDst=T.OneMinusSrcAlphaFactor;
  glass.blendSrcAlpha=T.ZeroFactor;glass.blendDstAlpha=T.ZeroFactor;
  const lamp = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
  const flame = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
  const tire='#17191a', dark='#1e2630', steel='#8b949b', silver='#cdd0cd', white='#d8dbd6';
  // Bake local transforms and colours into one indexed buffer per material per moving part.
  const batches = new Map();
  function part(parent,g,m,col='#ffffff',p=null,rot=null) {
    if (rot) g.applyQuaternion(rot);
    if (p) g.translate(...p);
    if (!batches.has(parent))batches.set(parent,new Map());
    const materials=batches.get(parent);
    if(!materials.has(m))materials.set(m,{pos:[],normal:[],uv:[],rgb:[],indices:[]});
    const {pos,normal,uv,rgb,indices}=materials.get(m),start=pos.length/3;
    const a=g.attributes;
    const tint=new T.Color(col);
    for (let i=0;i<a.position.count;i++) {
      pos.push(a.position.getX(i),a.position.getY(i),a.position.getZ(i));
      normal.push(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i));
      uv.push(a.uv?.getX(i) ?? 0,a.uv?.getY(i) ?? 0);
      rgb.push(tint.r,tint.g,tint.b);
    }
    for(let i=0;i<(g.index?.count??a.position.count);i++)indices.push(start+(g.index?g.index.getX(i):i));
    g.dispose();
  }
  function grid(parent,m,color,rows,cols,at,reverse=false) {
    const pos=[],uv=[],idx=[];
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++) {
      const [x,y,z,u=i/rows,v=j/cols]=at(i,j);
      pos.push(x,y,z);uv.push(u,v);
      if(i<rows && j<cols) {
        const a=i*(cols+1)+j, b=a+cols+1;
        if(reverse)idx.push(a,a+1,b,b,a+1,b+1);else idx.push(a,b,a+1,b,b+1,a+1);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); g.setIndex(idx);g.computeVertexNormals();
    part(parent,g,m,color);
  }
  const box=(par,m,c,p,size,angles=[0,0,0])=>part(par,new T.BoxGeometry(...size),m,c,p,new T.Quaternion().setFromEuler(new T.Euler(...angles)));
  const bulb=(par,m,c,p,r,n=18)=>part(par,new T.SphereGeometry(1,n,Math.round(n*.68)).scale(...r),m,c,p);
  function rod(par,m,c,a,b,r,r2=r,n=10,open=false) {
    const d=V(...b).sub(V(...a)),g=new T.CylinderGeometry(r2,r,d.length(),n,1,open);
    part(par,g,m,c,a.map((x,i)=>(x+b[i])*.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));
  }
  function bead(par,m,col,points,r) {
    part(par,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),points.length*2,r,6,false),m,col);
  }
  // Interpolate each station independently to keep all longitudinal seams aligned.
  const smooth = (stations,n=4) => {
    const out=[];
    for(let i=0;i<stations.length-1;i++)for(let j=0;j<n;j++) {
      const a=stations[Math.max(0,i-1)],b=stations[i],c=stations[i+1],d=stations[Math.min(stations.length-1,i+2)];
      const t=j/n;
      out.push(b.map((q,k)=>{
        const h=c[0]-b[0],m0=h*(c[k]-a[k])/(c[0]-a[0]),m1=h*(d[k]-b[k])/(d[0]-b[0]);
        return mix(q,c[k],fade(t))+t*(1-t)*((1-t)*m0-t*m1);
      }));
    }
    out.push(stations[stations.length-1]); return out;
  };
  const spine=smooth([
    // x, vertical centre, dorsal and ventral radii, half-beam, exponent
    [-6.35,2.49,.03,.05,.04,.82],[-6.08,2.45,.13,.17,.26,.79],
    [-5.24,2.42,.36,.46,.61,.82],[-4.06,2.43,.45,.63,1.47,.8],
    [-2,2.43,.54,.7,1.77,.8],[.27,2.42,.67,.86,1.5,.75],
    [2.18,2.42,.83,.87,1.15,.8],[3.6,2.46,.86,.79,1.04,.87],
    [5.34,2.45,.75,.7,.92,.82],[6.7,2.41,.68,.63,.8,.82],
    [7.81,2.35,.55,.56,.709,.85],[8.63,2.29,.48,.49,.609,.92],
    [9.43,2.22,.387,.36,.46,.97],[10.45,2.14,.222,.18,.254,1],
    [11.36,2.04,.059,.051,.068,1],[11.55,2.018,.005,.006,.005,1]
  ]);
  for(const s of [-1,1]) {
    const skin=trimmed(hullSkin(s),true);
    grid(root,skin,undefined,spine.length-1,28,(i,j)=>{
      const [x,y,h,b,w,e]=spine[i],a=pi*j/28;
      return [x,y+signed(Math.cos(a),e)*(j>14?b:h),s*w*signed(Math.sin(a),e),(x+7)/19,1-j/28];
    },s===1);
    // Each nacelle flares into a raked, recessed intake.
    const nacelle = smooth([
      // x, y, z, height, width, exponent, lip bias
      [-5.72,2.32,1.08,.692,.682,1,0],[-5.08,2.32,1.09,.757,.744,.98,0],
      [-3.61,2.31,1.13,.828,.849,.94,0],[-2.1,2.29,1.21,.862,.93,.85,0],
      [.03,2.19,1.36,.848,.94,.7,0],[1.47,2.13,1.52,.765,.778,.56,0],
      [3.05,2.13,1.487,.676,.707,.39,.12],[4.49,2.13,1.37,.566,.625,.29,1]
    ]);
    const scoop=(i,j,shrink=1,offset=0)=>{
      const [x,y,z,h,w,e,rake]=nacelle[i],a=pi*j/24;
      const v=signed(Math.cos(a),e)*shrink,u=signed(Math.sin(a),e)*shrink;
      const X=x+rake*(v*.355-u*.245)+offset;
      return [X,y+h*v,s*(z+u*w+v*.137*rake),(X+7)/19,1-Math.abs(j)/24];
    };
    grid(root,outer,undefined,nacelle.length-1,48,(i,j)=>{
      const p=scoop(i,j-48);
      p[3]=(p[0]+6)/11;
      p[4]=j/48;
      return p;
    },s===1);
    const lip=nacelle.length-1;
    const rim = [[1,-.128],[1.007,-.033],[.992,.0],[.951,-.035],[.859,-.29],[.75,-1.08],[0,-1.09]];
    for(let k=0;k<rim.length-1;k++)grid(root,k<3?satin:matte,[steel,'#adb3b4',steel,dark,'#10151b','#050609'][k],1,48,
      (i,j)=>scoop(lip,j-24,...rim[i+k]),s===1);
    // Spanwise airfoil lofts with a rolled leading edge and a very thin trailing edge.
    const samples=[0,.026,.09,.2,.39,.57,.71,.83,.924,.974,.994,1];
    function aero(stations,fin=false,par=wings) {
      for (const side of [-1,1]) grid(par,fin?tail[s*side]:plan,undefined,stations.length-1,samples.length-1,(i,j)=>{
        const [z0,y0,a,b,r]=stations[i],u=samples[j],x=mix(a,b,u);
        const t=r*side*(Math.sqrt(1-u)*u*(1.52+1.42*u));
        const y=y0+(fin?-.37*t:t),z=z0+(fin?t:0);
        return [x,y,s*z,fin?(x+7)/6:(x+8)/16,fin?(y-2)/3.75:z/8];
      },fin?s*side===1:s*side===-1);
    }
    aero(wingStations);
    const stab=group();
    stabs.push({s,stab});
    aero([[1.44,2.38,-5.41,-2.86,.15],[1.78,2.38,-6.64,-3.12,.15],[1.98,2.38,-7.24,-3.25,.145],[3.31,2.33,-7.45,-4.52,.093],[4.66,2.28,-7.45,-5.95,.045],[4.68,2.28,-7.43,-5.97,.003]],false,stab);
    aero([[1.69,2.39,-5.72,-1.6,.22],[1.82,2.79,-5.83,-1.91,.18],[2.04,3.37,-5.98,-2.59,.143],[2.83,5.48,-6.38,-4.69,.048],[2.837,5.50,-6.37,-4.71,.002]],true,root);
    const tip=group(); tipLights.push(tip);
    rod(tip,satin,steel,[-3.71,2.405,s*7.069],[-2.45,2.406,s*7.069],.042,.056);
    bulb(tip,lamp,s>0?'#40ffba':'#ff3522',[-2.66,2.423,s*7.096],[.124,.047,.046],10);
    const flash=[-3.675,2.426,s*7.097];
    bulb(tip,strobe,undefined,flash,[.08,.04,.037],9);
    lights.push(halo(tip,flash,[3.6,4.2,5.1],.86));
    halo(tip,[-2.66,2.43,s*7.125],s>0?[.04,1.1,.52]:[1.4,.07,.018],.56);
    // Small hinges and joint covers break up the straight edge in silhouette.
    for(const [x0,z0,h] of [[-2.63,3.2,.158],[-2.47,4.64,.12],[-2.87,6.23,.09]]){
      bulb(wings,satin,'#7e8588',[x0,2.49-h*.51,s*z0],[.233,h*.48,.063],12);
      rod(wings,alloy,steel,[x0-.085,2.49-h*.53,s*z0-.08],[x0-.085,2.49-h*.53,s*z0+.08],.025);
    }
    bulb(root,lamp,'#fbecc6',[-6.275,5.49,s*2.828],[.053,.033,.033],10);
  }

  // Flush bubble canopy, gasket, gold-coated visor and a recessed cockpit.
  const canopy=smooth([
    [2.22,3.13,.09,.11],[3.12,3.10,.30,.45],[4.03,3.057,.64,.60],
    [4.94,3.035,.921,.629],[5.61,3.034,.995,.616],[6.18,3.02,.922,.583],
    [6.69,3.005,.713,.51],[7.26,2.957,.335,.365],[7.91,2.833,.018,.065]
  ]);
  // Locate the glass rail exactly where the two swept surfaces meet.
  const sills=canopy.map(([x,y,h,w])=>{
    const k=spine.findIndex(p=>p[0]>=x);
    const [,b,r,,width,e]=spine[k].map((v,j)=>mix(spine[k-1][j],v,(x-spine[k-1][0])/(spine[k][0]-spine[k-1][0])));
    const deck=z=>b+r*(1-(Math.abs(z)/width)**(2/e))**(e/2);
    let lower=0,upper=pi/2;
    for(let n=0;n<10;n++) {
      const a=(lower+upper)*.5;
      if(y+h*Math.cos(a)**.86>deck(w*Math.sin(a))+.013)lower=a;
      else upper=a;
    }
    return {deck,angle:upper};
  });
  const pane=(i,j,scale=1)=>{
    const [x,y,h,w]=canopy[i],a=sills[i].angle*(j/16-1);
    return [x,y+h*signed(Math.cos(a),.86)*scale,w*Math.sin(a)*scale];
  };
  grid(root,glass,'#394b58',canopy.length-10,32,(i,j)=>pane(i+9,j),true);
  grid(root,satin,'#566574',9,32,pane,true);
  grid(root,matte,'#151c23',canopy.length-10,20,(i,j)=>{
    const [x,,z]=pane(i+9,1.6*j);
    return [x,sills[i+9].deck(z)+.019,z];
  },true);
  for(const i of [9,22]) {
    bead(root,satin,dark,Array.from({length:33},(_,j)=>pane(i,j,1.007)),i===9?.059:.024);
    bead(root,satin,steel,Array.from({length:33},(_,j)=>pane(i,j,1.039)),.012);
  }
  for(const s of [0,32]) {
    const rail = canopy.map((_,i)=>pane(i,s));
    bead(root,satin,dark,rail,.043);
    bead(root,satin,'#68798a',rail.map(([x,y,z])=>[x,y-.043,z*1.053]),.04);
  }
  box(root,matte,dark,[5.02,3.477,0],[.214,.598,.43],[0,0,.198]);
  box(root,matte,'#252b31',[5.057,3.734,0],[.248,.269,.389],[0,0,.198]);
  // Stitched headrest and shoulder webbing, ribbed clothing and a dark,
  // curved visor. These small shapes stay in silhouette through the canopy.
  const head=group(),torso=group();
  const posePilot=occupant(),bodyPose={};
  const polish=metal(.103,.807,{envMapIntensity:2.13});
  const shell=[
     [3.548,.092,.105,-.034],[3.572,.128,.138,-.027],[3.644,.159,.164,-.012],
     [3.708,.164,.17,0],[3.761,.158,.159,.006],[3.804,.14,.147,.005],
     [3.842,.105,.113,-.003],[3.865,.057,.062,-.009],[3.873,.001,.001,-.009]];
  const dome=(i,j,f=1)=>{
    const [y,rx,rz,dx]=shell[i];
    const a=j*tau/44,front=Math.max(0,Math.cos(a));
    return [5.443+dx+rx*f*Math.cos(a),y+front**2*Math.max(0,3.725-y)*.49,rz*f*Math.sin(a)];
  };
  grid(head,satin,'#b7bbaf',shell.length-1,44,dome);
  bead(head,matte,dark,Array.from({length:45},(_,j)=>dome(0,j)),.014);
  bead(head,matte,'#454a43',Array.from({length:45},(_,j)=>dome(1,j)),.005);
  for(const s of [-1,1]){
     bead(head,satin,'#454b4f',shell.map((_,i)=>dome(i,s*12,1.006)),.0061);
     bead(head,matte,'#94633f',shell.slice(2).map((_,i)=>dome(i+2,s*13,1.006)),.004);
     bead(head,matte,'#303638',[[5.315,3.625,s*.081],[5.48,3.635,s*.162],[5.576,3.692,s*.136]],.014);
     rod(head,matte,'#2c3031',[5.424,3.637,s*.127],[5.424,3.637,s*.168],.069,.064,24);
     rod(head,satin,'#4f5248',[5.424,3.637,s*.168],[5.424,3.637,s*.174],.047,.044,21);
     bulb(head,alloy,'#77776c',[5.434,3.648,s*.174],[.009,.009,.004]);
     bead(head,matte,'#21282e',[[5.41,3.668,s*.15],[5.498,3.739,s*.159],[5.56,3.776,s*.132],[5.599,3.786,s*.094]],.0133);
  }
  const mask=(i,j)=>{
    const theta=(j/32-.5)*2.86,phi=i/13-.44;
    const rad=1-.254*phi*phi;
    return [5.471+(.169+.016*Math.sin(pi*i/13))*rad*Math.cos(theta),
      3.701+.146*phi+.012*(1-Math.cos(theta))+.014*Math.abs(Math.sin(theta))*phi,
      .166*rad*Math.sin(theta)];
  };
  grid(head,polish,'#192c35',13,32,mask);
  for(const i of [0,13])bead(head,matte,'#20282b',Array.from({length:33},(_,j)=>mask(i,j)),.009);
  bead(head,alloy,'#53636a',Array.from({length:30},(_,j)=>mask(10,j+1)),.0021);
  bulb(head,matte,'#434744',[5.603,3.603,0],[.084,.083,.109],24);
  for(let i=0;i<5;i++)bead(head,matte,'#303631',[[5.67,3.613-i*.011,-.045],[5.688,3.611-i*.011,0],[5.668,3.613-i*.011,.045]],.0026);
  bead(torso,matte,'#282e2f',[[5.641,3.581,0],[5.71,3.511,.058],[5.726,3.445,.119],[5.668,3.347,.164]],.022);
  for(let i=0;i<7;i++)bulb(torso,matte,'#404540',[5.711+.014*Math.sin(i*.72),3.505-i*.013,.058+i*.011],[.026,.016,.024],10);
  bulb(torso,matte,'#4e5844',[5.41,3.339,0],[.218,.274,.288],24);
  bulb(torso,matte,'#353f31',[5.413,3.53,0],[.163,.083,.174],20);
  for(const s of [-1,1]){
    bulb(torso,matte,'#434b37',[5.389,3.421,s*.221],[.112,.121,.097]);
    rod(torso,matte,'#525b46',[5.397,3.42,s*.24],[5.56,3.271,s*.28],.099,.081);
    rod(torso,matte,'#424e39',[5.56,3.271,s*.28],[5.862,3.313,s*.242],.071,.052);
    for(let k=0;k<3;k++){
       const x=5.426+.019*k,y=3.463-.016*k;
       bead(torso,matte,k===2?'#373e31':'#585e4b',[[x-.075,y-.057,s*.315],[x,y-.064,s*.328],[x+.024,y-.09,s*.321]],.007);
    }
    bulb(torso,matte,'#242522',[5.844,3.31,s*.243],[.074,.048,.061]);
    for(let k=0;k<4;k++)bulb(torso,matte,'#36372f',[5.896,3.337-k*.016,s*(.25-.004*k)],[.038,.0092,.02],10);
    box(root,matte,dark,[5.018,3.482,s*.216],[.16,.412,.093],[0,0,.198]);
    for(const x of [5.846,5.932,6.018])box(root,matte,dark,[x,3.266,s*.401],[.076,.089,.107]);
    const web=[[5.17,3.568,s*.135],[5.27,3.548,s*.145],[5.395,3.558,s*.155],[5.559,3.49,s*.124],[5.612,3.35,s*.094]];
    bead(torso,matte,'#827960',web,.026);
    for(const dz of [-.017,.017])bead(torso,matte,'#d2bd91',web.map(([x,y,z])=>[x,y+.016,z+dz]),.0032);
    box(torso,alloy,'#6d706c',[5.524,3.513,s*.127],[.018,.066,.075],[0,0,.899]);
    for(const [x,y] of [[5.074,3.642],[5.042,3.744],[5.021,3.81]]){
       box(root,satin,'#56595c',[x,y,s*.197],[.123,.008,.013],[0,0,.217]);
       bulb(root,alloy,'#8b8a78',[x+.036,y+.008,s*.204],[.008,.008,.007],10);
    }
  }
  bulb(root,matte,'#1a1f24',[6.353,3.21,0],[.618,.24,.381]);
  box(root,glass,'#86ccc6',[6.17,3.516,0],[.019,.229,.219],[0,0,-.325]);
  // Tapered exhaust collars. Vary the oxide colour and the lip profile petal by petal.
  for(const s of [-1,1]) {
    const point=(x,r,a)=>[x,2.32+Math.cos(a)*r,1.08*s+Math.sin(a)*r];
    const ring=(m,col,x,r,x2,r2,n=56)=>rod(root,m,col,point(x,0,0),point(x2,0,0),r,r2,n,true);
    ring(alloy,'#656364',-5.55,.711,-6.01,.707);
    ring(alloy,'#a49e93',-5.614,.728,-5.683,.72);
    ring(alloy,'#323540',-5.78,.727,-5.803,.725);
    ring(alloy,'#a5998d',-5.904,.719,-5.985,.734);
    ring(alloy,'#363237',-6,.705,-6.838,.583);
    ring(matte,'#412c30',-6.844,.558,-6.03,.481);
    const incandescence=['#ffe7ad','#ffd675','#ffc743','#ffac31','#ff9522','#f56b20','#cc421a','#842716'];
    incandescence.forEach((color,k)=>{
      const a=k/incandescence.length,b=(k+1)/incandescence.length;
      ring(flame,color,mix(-6.36,-6.85,a),mix(.491,.548,a),mix(-6.36,-6.85,b),mix(.491,.548,b));
    });
    for(let i=0;i<20;i++) {
      const a0=i*tau/20;
      grid(root,alloy,['#756f6a','#595a62','#847a6f','#6d6967','#737478'][i%5],3,4,(j,k)=>
        point([-5.971,-6.12,-6.749,-6.85][j]+(k%4===0 && j===3?.041:0),[.724,.718,.628,.61][j]-(k%4===0?.018:0),a0+tau/20*k*.247));
      grid(root,alloy,'#ac9d90',1,4,(j,k)=>point(-6.85+(k%4===0?.041:0),j?.552:.609,a0+tau/20*k*.248));
      rod(root,alloy,'#a99b84',point(-5.886,.717,a0),point(-6.149,.704,a0),.022,.027,6);
      rod(root,flame,'#ffb061',point(-6.22,.448,a0),point(-6.817,.54,a0),.022,.009,5);
    }
    rod(root,flame,'#fff9d9',point(-6.365,0,0),point(-6.379,0,0),.485,.508,56);
    for(let i=0;i<20;i++){
      const a=i*tau/20;
      rod(root,satin,'#303039',point(-6.041,.723,a),point(-6.769,.617,a-.008),.014,.011,6);
      for(const [x,r] of [[-6.178,.721],[-6.719,.639],[-5.815,.733]]){
        bulb(root,alloy,'#bdb3a1',point(x,r,a+.116),[.016,.016,.016],7);
      }
    }
  }
  // Hinges live at the bay ceiling. The external fairings close over the
  // retracted wheels as the last part of the cycle completes.
  const trucks=[];
  const fairing=trimmed(paint(1024,384,[-.9,.9,0,.62],'#949faa',({panel,stroke,label,seam})=>{
    seam(-.847,.394,-.744,.57,-.431,.57,-.193,.439,.691,.439,.821,.264);
    seam(-.801,.059,.83,.059);
    panel(-.783,.23,.351,.194); panel(-.32,.115,.61,.247);
    panel(.434,.17,.319,.128);
    stroke(ink,.008,-.9,.56,.9,.56);
    stroke('#bd4327',.026,-.9,.012,.9,.012);
    for(let i=0;i<5;i++)stroke(ink,.008,-.706,.35-i*.023,-.58+.028*(i%3),.35-i*.023);
    stroke('#a4834c',.016,-.704,.382,-.512,.382);
    for(let j=0;j<3;j++) stroke(ink,.009,-.23,.186+.043*j,.039+j*.055,.186+.043*j);
  }));
  for(const side of [0,1,-1]) {
    const front=side===0;
    const x=front?6.04:0, z=side*1.82, y=front?1.867:1.587;
    const strut=group(), bay=group(), door=group();
    const r=front?.249:.375, tread=front?.117:.242;
    const direction=front?-1:1;
    strut.position.set(x,y,z);
    bay.position.set(x+direction*.61,y-.032,z);
    door.position.set(x+direction*.61,y-.027,z+(.31*(side||1)));
    const lower=group(strut),wheel=group(lower),lugs=group(wheel),spun=group(wheel);
    const rubber=metal(.72,.037),arc={value:0};
    rubber.userData.tread={front,arc};
    trucks.push({strut,door,bay,side,direction,lower,wheel,lugs,spun,r,rubber,arc});
    box(bay,matte,'#151b20',[0,0,0],[1.78,.045,.584]);
    const mirror=side||1;
    const profile=[[-.898,.421],[-.722,.62],[-.43,.62],[-.22,.49],[.739,.49],[.897,.271]];
    grid(door,fairing,undefined,profile.length-1,4,(i,j)=>{
      const [px,height]=profile[i],depth=height*j/4;
      return [px,-.034*Math.sin(pi*j/4),-depth*mirror,(mirror*px+.9)/1.8,1-depth/.62];
    },mirror===1);
    for(const d of [-1,1]) {
      rod(door,alloy,steel,[d*.595,.015,-.014*mirror],[d*.595,.015,-.474*mirror],.032);
      box(door,alloy,steel,[d*.595,.018,-.068*mirror],[.206,.048,.127]);
    }
    const y0=r-y;
    wheel.position.y=y0;
    rod(strut,alloy,white,[0,.051,0],[.013,y0*.647,0],.081,.099);
    rod(lower,alloy,'#d2d8dd',[.013,y0*.538,0],[.009,y0*.96,0],.055);
    for(const [d,w,radius,col] of [[.12,.064,.102,steel],[.49,.047,.11,white],[.61,.073,.114,'#36373a'],[.654,.033,.105,silver]]){
      rod(strut,alloy,col,[.013,y0*d,0],[.013,y0*d-w,0],radius);
    }
    rod(lower,alloy,white,[0,y0*.897,0],[0,y0*.965,0],.083);
    for(const a of [1,-1]){
      rod(lower,satin,steel,[0,y0*.932,.116*a],[0,y0*.781,.078*a],.035);
      for(const dx of [-.08,.08])bulb(lower,alloy,'#524e48',[dx,y0*.905,.095*a],[.013,.024,.019],6);
    }
    rod(lower,alloy,steel,[0,y0*.96,0],[0,y0,0],.092);
    rod(strut,alloy,steel,[.013,y0*.58,0],[.523,-.023,0],.047);
    rod(strut,alloy,white,[.523,-.023,0],[.247,y0*.332,0],.067);
    rod(strut,alloy,steel,[-.21,y0*.683,0],[0,y0*.5,0],.034);
    rod(strut,alloy,steel,[-.21,y0*.683,0],[0,y0*.892,0],.033);
    bead(strut,matte,tire,[[-.083,-.035,.049],[-.105,y0*.576,.07],[-.172,y0*.816,.085],[0,y0,.082]],.013);
    rod(lower,alloy,steel,[0,y0,-.196],[0,y0,.196],.065);
    for(const a of [-1,1]){
      rod(strut,satin,'#45484c',[-.064,-.27,.085*a],[-.176,y0*.618,.114*a],.012);
      rod(strut,alloy,silver,[-.096,-.25,.085*a],[-.134,y0*.49,.096*a],.017);
      bead(strut,matte,'#363337',[[.07,-.108,.071*a],[.113,-.479,.087*a],[.146,y0*.64,.114*a],[.129,y0*.684,.111*a],[.056,y0*.844,.097*a]],.014);
      rod(lower,alloy,'#252429',[0,y0*.862,.098*a],[.022,y0*.89,.163*a],.023);
      for(const [dx,yy,rad] of [[-.213,y0*.684,.045],[0,y0*.477,.038],[.27,y0*.31,.05]]){
        rod(strut,alloy,'#b6b6b1',[dx,yy,a*.025],[dx,yy,a*.096],rad);
        rod(strut,satin,'#3d4040',[dx,yy,a*.097],[dx,yy,a*.106],rad*.61,rad*.56,6);
      }
    }
    if(!front){
      // Move the line of the gear leg clear of the sidewall instead of
      // ending the silhouette at the upper edge of the tyre.
      for(const a of [-1,1]){
        rod(lower,alloy,'#6a6f70',[-.012,y0*.725,.081*a],[-.026,y0*.77,.161*a],.052);
        rod(lower,alloy,'#969b9b',[-.025,y0*.765,.161*a],[0,y0,.169*a],.053,.059);
        rod(lower,alloy,'#56595a',[0,y0,.166*a],[0,y0,.217*a],.093);
        rod(lower,alloy,'#929491',[0,y0,.21*a],[0,y0,.231*a],.064,.064,7);
        rod(lower,satin,'#393d41',[0,y0,.23*a],[0,y0,.239*a],.029);
      }
    }
    for(const dz of front?[-.117,.117]:[0]) {
      const axle=(m,col,r,width,offset=0)=>rod(wheel,m,col,[0,0,dz+offset-width/2],[0,0,dz+offset+width/2],r,r,48);
      axle(rubber,'#101112',r-.004,tread*.781);
      for(let k=-2;k<3;k++)axle(rubber,'#1f2021',r,tread*.133,k*tread*.155);
      axle(alloy,white,r*.574,tread*1.067);
      for(const s of [-1,1]) {
        part(wheel,new T.TorusGeometry(r*.775,r*.207,10,44).scale(1,1,front?.59:.848),rubber,'#252729',[0,0,dz+s*tread*.286]);
        for(const diameter of [.703,.727,.805,.868]){
          part(wheel,new T.TorusGeometry(r*diameter,.003,4,36),rubber,'#1d1e1e',[0,0,dz+s*tread*.529]);
        }
        axle(satin,'#596268',r*.478,.017,s*tread*.555);
        axle(alloy,'#b6bab6',r*.264,.029,s*tread*.6);
        axle(alloy,'#5f6465',r*.184,.029,s*tread*.657);
        axle(alloy,'#2d3639',r*.133,.022,s*tread*.711);
        axle(alloy,'#c7c3bf',r*.094,.037,s*tread*.74);
        for(const [hue,diameter,size] of [['#22272a',.448,.028],['#555857',.415,.021],['#757575',.377,.022],['#333536',.349,.022],['#8a9197',.32,.017]]){
           part(spun,new T.TorusGeometry(r*diameter,r*size,6,48),satin,hue,[0,0,dz+s*tread*.603]);
        }
        part(wheel,new T.TorusGeometry(r*.547,.0063,8,48),alloy,'#6b6e70',[0,0,dz+s*tread*.527]);
        for(let j=0;j<10;j++) {
          const a=tau*j/10;
          bulb(lugs,alloy,silver,[r*.385*Math.cos(a),r*.385*Math.sin(a),dz+s*tread*.592],[.018,.018,.012],6);
          bulb(lugs,matte,'#29303b',[r*.385*Math.cos(a+.314),r*.385*Math.sin(a+.314),dz+s*tread*.601],[r*.054,r*.058,.008],6);
        }
      }
    }
    if(front) {
      for(const q of [-1,1]) {
        rod(strut,alloy,steel,[.021,-.459,.105*q],[.174,-.459,.105*q],.091,.104);
        bulb(strut,taxi,'#fff4d4',[.178,-.459,.105*q],[.032,.091,.091]);
        halo(strut,[.22,-.459,.105*q],[1.64,1.34,1.05],.83);
      }
    }
  }
  const movers=[];
  const tagged=new Set();
  for(const [parent,materials] of batches) for(const [mat,b] of materials) {
    const g=new T.BufferGeometry();
    for(const [key,array,size] of [['position',b.pos,3],['normal',b.normal,3],['uv',b.uv,2],['color',b.rgb,3]])g.setAttribute(key,new T.Float32BufferAttribute(array,size));
    g.setIndex(b.indices);
    // Designate solid aircraft pixels in the otherwise unused HDR alpha
    // channel. Camera tracking has a different velocity from the background.
    if(!mat.transparent&&!tagged.has(mat)){
      tagged.add(mat);
      const finishType=mat.userData.tread?'tyre'+mat.userData.tread.front:mat===flame?'core':mat.userData.hull?'hull':mat.userData.trimmed?'skin':'plain';
      mat.onBeforeCompile=shader=>{
        if(mat.userData.tread)rubberShader(shader,mat.userData.tread.front,mat.userData.tread.arc);
        else if(mat===flame)finish.fire(shader);
        else if(mat.userData.trimmed)finish.skin(shader,mat.userData.hull);
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\n gl_FragColor.a=0.;');
      };
      mist(mat);
      mat.customProgramCacheKey=()=>'airframe-'+finishType;
    }
    if(parent===wings){
      const p=g.attributes.position,n=g.attributes.normal;
      const v=new Float32Array(p.count*4);
      for(let j=0;j<p.count;j++){
        const x=p.getX(j),z=Math.abs(p.getZ(j)),hinge=-2.42-.32*Math.max(0,z-4.36);
        const amount=Math.min(0,x-hinge)*fade((z-2.38)/.61)*fade((6.98-z)/.37);
        const fraction=fade((z-4.27)/.74);
        v.set([Math.max(0,(z-1.85)/5.25)**2,amount*(1-fraction),amount*fraction*Math.sign(p.getZ(j)),p.getY(j)],j*4);
      }
      movers.push({p,n,g,v});
    }
    const mesh = new T.Mesh(g,mat);
    mesh.castShadow=mesh.receiveShadow=!mat.transparent && !mat.isMeshBasicMaterial;
    parent.add(mesh);
  }
  for(const truck of trucks){
     const tyre=truck.wheel.children.find(o=>o.material===truck.rubber);
     truck.deform=loadedProfile(tyre.geometry,truck.r,truck.side===0);
  }
  batches.clear();
  head.position.set(5.456,3.56,0);
  for(const m of head.children)m.geometry.translate(-5.456,-3.56,0);
  const pivot=V(-5.06,2.35,0);
  for(const {stab} of stabs) {
    stab.position.copy(pivot);
    for(const mesh of stab.children)mesh.geometry.translate(-pivot.x,-pivot.y,0);
  }
  function update(t,f,shutter=0,samples=1) {
    posePilot(t,bodyPose);
    const {lean,sink,lateral,nod,twist,tilt,shoulder}=bodyPose;
    head.position.set(5.456+lean,3.56+sink,lateral);
    head.rotation.set(tilt,twist,nod,'YXZ');
    torso.position.set(lean*.48,shoulder,lateral*.56);
    finish.step(t,fade((f.wheelAge-3.45)/.924));
    const flash=theta=>Math.exp(-((theta/.022)**2));
    const cycle=t%1.27,glint=flash(cycle-.179)+.72*flash(cycle-.31);
    for(const o of lights)o.material.opacity=glint;
    strobe.color.setScalar(.46+13.4*glint);
    for(const {s,stab} of stabs)stab.rotation.z=f.elevator+.098*s*f.rollRate;
    for(const tip of tipLights)tip.position.y=f.flex;
    for(const {p,v,g} of movers){
      for(let j=0;j<p.count;j++){
        const i=j*4;
        p.setY(j,v[i+3]+v[i]*f.flex+v[i+1]*.198*f.flap+v[i+2]*.46*f.rollRate);
      }
      p.needsUpdate=true;
      g.computeVertexNormals();
    }
    for(const {strut,door,bay,side,direction,lower,wheel,lugs,spun,deform,arc} of trucks) {
      const a=fade((f.wheelAge-(side?1.57:1.77)) / (side?2.03:1.94));
      const close=fade((f.wheelAge-(side?3.32:3.51))/.924);
      strut.rotation.z=direction*a*1.692;
      strut.position.y=(side?1.587:1.867)+.28*fade((a-.62)/.38);
      strut.visible=a<.994;
      door.rotation.x=-(side||1)*(1-close)*1.324;
      door.position.y=(side?1.56:1.84)+close*(side?.264:.142);
      bay.visible=close<.89;
      door.visible=close<.996;
      const swept=shutter*(side?f.spin:f.spinNose);
      // A temporal render divides one shutter opening into small slices.
      // Select the annular hub representation from the whole sweep. Using
      // the slice alone aliases regularly spaced bright studs into a stop.
      spun.visible=swept*samples>.479;lugs.visible=!spun.visible;
      const stroke=side?f.main:f.nose;
      const compression=squash(stroke,side?f.mainLoad:f.noseLoad,!side);
      arc.value=swept;
      lower.position.y=stroke-compression/Math.cos(f.pitch);
      wheel.rotation.z=-(side?f.wheel:f.noseWheel);
      deform(f.pitch+wheel.rotation.z,compression);
    }
    const glow=(.25+1.28*f.power)*(.977+.051*Math.sin(t*101)+.034*Math.sin(t*87));
    flame.color.setRGB(glow**2.16,glow**1.76,glow**1.23);
  }
  return {root,update,trucks,capture:finish.capture};
}
