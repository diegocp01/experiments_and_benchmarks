import {caution} from '../deck/signals.js';
import * as T from 'three';
import {rng,sunDir,smooth} from '../util.js';

// Three independent layers. Abrasion marks follow arcs left by a cloth, the
// ridge pattern belongs to the near acrylic and dust to the outer pressure pane.
function wear(){
  const rand=rng(54829),size=1536;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d');
  c.fillStyle='#000';c.fillRect(0,0,size,size);
  c.globalCompositeOperation='lighter';
  c.lineCap='round';
  for(let i=0;i<5100;i++){
    const x=rand()*size,y=rand()*size,r=.18+rand()**5*2.31;
    c.fillStyle='rgba(240,0,0,'+(.15+rand()*.72)+')';
    c.beginPath();c.ellipse(x,y,r,r*.71,rand()*4,0,Math.PI*2);c.fill();
  }
  for(let j=0;j<64;j++){
    const x=rand()*size,y=rand()*size,a=rand()*Math.PI*2;
    c.save();c.translate(x,y);c.rotate(a);
    for(let i=0;i<51;i++){
      let len=rand()**2*95+4,ox=rand()*155-78,oy=rand()*110-55;
      c.strokeStyle='rgba(0,0,255,'+(.03+rand()**4*.54)+')';
      c.beginPath();c.lineWidth=.25+.89*rand();
      c.moveTo(ox,oy);c.quadraticCurveTo(ox+len*.51,oy-len*.037+rand(),ox+len,oy+len*(rand()-.5)*.091);c.stroke();
    }
    c.restore();
  }
  for(const [x,y,a,k] of [[.146,.368,.65,.96],[.217,.284,.4,.63],[.892,.633,-.72,1.26],[.814,.409,.1,.92],[.658,.209,.481,.96],[.599,.785,-.42,.74],[.401,.736,-.28,.7],[.231,.643,.93,.54]]){
    c.save();c.translate(x*size,y*size);c.rotate(a);c.scale(k,k*1.18);
    const g=c.createRadialGradient(0,0,1,0,0,72);
    g.addColorStop(0,'rgba(0,255,0,.082)');g.addColorStop(.6,'rgba(0,255,0,.067)');g.addColorStop(1,'rgba(0,255,0,0)');
    c.fillStyle=g;c.fillRect(-80,-80,160,160);
    for(let i=0;i<27;i++){
      const r=3+2.23*i,w=Math.sin(i*.123);
      c.beginPath();c.strokeStyle='rgba(0,255,0,'+(rand()*.285*w)+')';c.lineWidth=1.23;
      for(let j=0;j<=149;j++){
        const t=j*Math.PI/74,ax=Math.sin(t),ay=Math.cos(t),b=r*(1+Math.sin(3*t+i*.023)*.097+Math.sin(t*6.3+i*.33)*.014);
        if(rand()<.032)c.moveTo(ax*b,ay*b);
        else c.lineTo(ax*b+ay*ay*3,ay*b+ax*5);
      }
      c.stroke();
    }
    c.restore();
  }
  // Fine concentric arcs from cleaning and broader oily film dispersed
  // over the pressure pane. They move with the glass, never the camera.
  for(let k=0;k<9;k++){
    let x=size*(rand()*.92+.08),y=(rand()*.84+.06)*size;
    for(let j=0;j<28;j++){
      const r=(.31+rand()*.206)*size, a=rand()*6.28;
      c.beginPath();
      c.strokeStyle='rgba(0,0,255,'+(.012+.29*rand()**3)+')';
      c.lineWidth=.63+rand()*.68;c.arc(x,y,r,a,a+.48*rand());c.stroke();
    }
  }
  for(let i=0;i<138;i++){
    let x=rand()*size,y=rand()*size,l=21+rand()**3*273,a=rand()*6.28;
    c.save();c.translate(x,y);c.rotate(a);c.scale(l*.84,l*.297);
    const fade=c.createRadialGradient(0,0,0,0,0,1);
    fade.addColorStop(0,'rgba(255,0,0,'+(.018+.104*rand()**3)+')');
    fade.addColorStop(1,'rgba(255,0,0,0)');
    c.fillStyle=fade;c.fillRect(-1,-1,2,2);c.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
  return map;
}
const vert=/* glsl */`
  varying vec3 positionLocal;
  varying vec2 st;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main(){
    st=uv;positionLocal=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    #include <logdepthbuf_vertex>
  }`;
const frag=/* glsl */`
  varying vec3 positionLocal;
  varying vec2 st;
  uniform sampler2D wear;
  uniform sampler2D interior;
  uniform mat3 mirrorCamera;
  uniform vec3 eye;
  uniform vec3 N;
  uniform vec3 toSun;
  uniform vec3 centre;
  uniform float flash;
  uniform float cockpit;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main(){
    #include <logdepthbuf_fragment>
    vec3 d=normalize(positionLocal-eye);
    float incidence=abs(dot(d,N));
    float falloff=pow(1.-incidence,4.);
    vec2 uv=st*(1.+cockpit*.7);
    vec3 layer=texture2D(wear,uv,.53).rgb;
    vec3 outside=texture2D(wear,uv+.37+.057*vec2(d.z,-d.y),.46).rgb;
    vec3 rd=reflect(d,N);
    // The central projection is captured inside the actual cabin. Apply the
    // lateral parallax at the nearest seat and a fainter second-surface ghost.
    vec3 ray=mirrorCamera*(rd+(positionLocal-centre)*mix(.89,.75,cockpit));
    vec2 p=.5-ray.xy/max(.01,-ray.z)*vec2(-.265,-.316);
    vec2 edge=abs(p-.5);
    float gate=(1.-smoothstep(.39,.5,max(edge.x,edge.y)))*smoothstep(.0,.3,-ray.z);
    vec3 ref=texture2D(interior,p,1.64).rgb+texture2D(interior,p+vec2(-.006,.004),2.55).rgb*.29;
    float fresnel=(.084+.34*falloff)*gate*(1.-.23*cockpit);
    float sunAngle=length(d-toSun);
    float sunlight=exp(-sunAngle*3.24);
    float point=exp(-sunAngle*14.);
    float scat=.976*layer.g+layer.b*1.24+outside.r*.81+layer.r*.68;
    vec3 dirt=vec3(1.,.636,.294)*(.010+.44*sunlight+.69*point+.078*flash*(1.-cockpit))*scat;
    float rim=smoothstep(.347,.52,max(abs(st.x-.5),abs(st.y-.5)));
    float diffusion=(.751+.249*rim)*(1.-.62*cockpit);
    // Premultiplied radiance. Only the small absorption term reduces the
    // transmission of the HDR light through the two panes.
    vec3 tint=vec3(.0015,.00192,.0028)*(1.+cockpit);
    vec3 glow=vec3(1.,.18,.023)*flash*.018*(1.-cockpit);
    vec3 result=(ref*fresnel+glow+dirt+tint)*diffusion;
    // Sun ghost from the second interface of the outboard pane.
    float ghost=length(d-toSun+vec3(.004,.016,-.019));
    result+=vec3(1.,.594,.196)*(.024*exp(-ghost*51.)+.112*(1.-smoothstep(.005,.012,ghost)));
    if(cockpit>.5&&flash>.0){
      // Trace the faint laminated double from the two warning lights.
      // Intersect their plane in deck coordinates. Most viewing angles
      // see only its soft light scattered by the lower windscreen.
      float t=(-.804-positionLocal.z)/max(rd.z,.05);
      vec2 hit=positionLocal.xy+rd.xy*t;
      vec2 delta=vec2(abs(hit.x)-.632,hit.y+.312);
      float facing=smoothstep(.01,.295,rd.z)*smoothstep(.01,.12,t);
      vec2 q=abs(delta)-vec2(.04,.018);
      float boundary=length(max(q,.0))+min(.0,max(q.x,q.y));
      float ghost=exp(-max(.0,boundary)*22.)*.037+.091*(1.-smoothstep(-.008,.018,boundary));
      float warmth=clamp(.5+delta.x*sign(hit.x)*15.,.0,1.);
      result+=mix(vec3(1.,.103,.015),vec3(1.,.394,.046),warmth)*flash*ghost*facing;
    }
    // Small breather bore in the centre pressure pane. Trace through the
    // acrylic first, otherwise a 3 mm hole looks like a long projection
    // sticking out of the glazing at this grazing viewing angle.
    float absorption=.018+scat*.038+fresnel*.43+rim*.021;
    vec2 footprint=fwidth(positionLocal.yz);
    if(cockpit<.5&&st.y<.225&&abs(st.x-.5)<.15){
      vec2 a=positionLocal.yz+d.yz*(.0075/d.x)-vec2(.479,-6.4);
      vec3 inside=refract(d,vec3(1.,0.,0.),.67114);
      vec2 run=inside.yz*(.00267/max(.1,-inside.x));
      float h=clamp(-dot(a,run)/max(dot(run,run),1e-8),.0,1.);
      vec2 hit=a+run*h;
      vec2 face=normalize(hit+vec2(1e-9));
      float distance=length(hit);
      float inner=length(a);
      float aa=min(.0019,.000038+.594*dot(abs(face),footprint));
      float drill=1.-smoothstep(.00133-aa,.00133+aa,distance);
      float rim=exp(-abs(inner-.001395)/(.000135+.44*aa));
      float glow=exp(-abs(distance-.001365)/(.000075+.417*aa));
      float diffusion=exp(-max(0.,distance-.0013)*997.);
      float light=.48+.37*face.x-.17*face.y;
      vec3 caustic=vec3(1.,.832,.633)*light*(rim*.28+.16*glow)*(.25+.75*aa/(aa+.00017));
      absorption+=drill*.52+rim*.113+.078*diffusion;
      result+=caustic+vec3(.009,.013,.019)*(.58*drill+diffusion);
    }
    gl_FragColor=vec4(result,absorption);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function pane(root,points,uniforms,pilot){
  const a=points.map(p=>new T.Vector3(...p));
  const centre=a.reduce((p,v)=>p.add(v),new T.Vector3()).multiplyScalar(.25);
  const n=new T.Vector3().subVectors(a[1],a[0]).cross(new T.Vector3().subVectors(a[3],a[0])).normalize();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
  geo.setIndex([0,1,2,2,3,0]);
  const m=new T.ShaderMaterial({
    vertexShader:vert,fragmentShader:frag,side:T.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{...uniforms,N:{value:n},centre:{value:centre},cockpit:{value:+pilot}},
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor
  });
  m.forceSinglePass=true;
  const obj=new T.Mesh(geo,m);
  obj.name=pilot?'Laminated windshield':'Acrylic pressure pane';
  obj.renderOrder=128;root.add(obj);
}
export function glazing(renderer,scene,cabin,deck){
  const dirt=wear();
  function glazingUnit(owner,pilot){
    const group=new T.Group();owner.root.add(group);
    const probe=new T.PerspectiveCamera(115,1.192,.023,100);
    const target=new T.WebGLRenderTarget(608,512,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter});
    const u={
      eye:{value:new T.Vector3()},toSun:{value:new T.Vector3()},flash:{value:0},wear:{value:dirt},
      interior:{value:target.texture},mirrorCamera:{value:new T.Matrix3()}
    };
    if(pilot){
      for(const side of [-1,1]){
        const panels=[[[.014*side,-.238,-1.495],[.014*side,.377,-1.085]],[[.945*side,-.292,-1.12],[.832*side,.398,-.808]],[[1.293*side,-.342,-.285],[1.194*side,.447,-.158]],[[1.422*side,-.368,.521],[1.316*side,.476,.516]]];
        for(let i=0;i<panels.length-1;i++)pane(group,[panels[i][0],panels[i+1][0],panels[i+1][1],panels[i][1]],u,true);
      }
    }else{
      pane(group,[[-1.877,.42,-6.213],[-1.877,.42,-6.587],[-1.877,.88,-6.587],[-1.877,.88,-6.213]],u,false);
    }
    const inverse=new T.Matrix4(),facing=new T.Quaternion(),local=new T.Vector3();
    const centre=pilot?new T.Vector3(-.48,.051,-1.073):new T.Vector3(-1.845,.657,-6.404);
    const aim=pilot?new T.Vector3(-.143,-.532,-.28):new T.Vector3(.4,.65,-6.4);
    const base=new T.Matrix4().lookAt(centre,aim,T.Object3D.DEFAULT_UP);
    u.mirrorCamera.value.setFromMatrix4(base).transpose();
    let sampled=false;
    function update(s,cam){
      owner.root.updateWorldMatrix(true,false);
      const wm=owner.root.matrixWorld;
      inverse.copy(wm).invert();
      u.eye.value.copy(cam.position).applyMatrix4(inverse);
      u.toSun.value.copy(sunDir).transformDirection(inverse);
      const t=s.t-18;u.flash.value=pilot?caution(s):t<0?0:Math.exp(-Math.max(0,t-.13)*3);
      if(sampled)return;
      group.visible=false;
      probe.position.copy(centre).applyMatrix4(wm);
      owner.root.getWorldQuaternion(facing);
      probe.quaternion.setFromRotationMatrix(base).premultiply(facing);probe.updateMatrixWorld();
      if(!pilot)owner.update(s,0,'passenger',probe);
      const prior=renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(scene,probe);
      renderer.setRenderTarget(prior);
      group.visible=true;
      if(!pilot)owner.update(s,0,'passenger',cam);
      sampled=true;
    }
    return {update,target};
  }
  const cabinGlass=glazingUnit(cabin,false),deckGlass=glazingUnit(deck,true);
  return {cabinGlass,deckGlass,update(s,cam,view){
    if(view==='passenger')cabinGlass.update(s,cam);
    if(view==='cockpit')deckGlass.update(s,cam);
  }};
}
