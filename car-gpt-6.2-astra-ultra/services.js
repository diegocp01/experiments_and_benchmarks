// Mechanical roof plant and its access stair. The extraction duct is lofted along
// two gored bends, preserving a constant cross-section through both elbows.
import {box, rod, mesh, batch, canvasTexture, rng, standard} from './modeling.js';

export function buildServices(T, scene) {
  const fixed=new T.Group(), random=rng(682176);
  fixed.name='Process air and service access';
  scene.add(fixed);
  const grain=canvasTexture(256,128,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h);
    for(let y=0;y<h;y++){
      const streak=random()*11;
      for(let x=0;x<w;x++){
        const col=218+streak+random()*20;
        const k=(y*w+x)*4;
        pixels.data.set([col,col+1,col+1,255],k);
      }
    }
    ctx.putImageData(pixels,0,0);
    for(let i=0;i<320;i++){
      ctx.fillStyle=i%4?'rgba(74,75,66,.09)':'rgba(226,234,229,.16)';
      ctx.fillRect(random()*w,random()*h,random()*32+.8,.6+random());
    }
  });
  const zinc=standard(0xa0a7a2,.73,.41,{map:grain,side:T.DoubleSide});
  const flange=standard(0x859696,.69,.41);
  const dark=standard(0x334144,.53,.57);
  const rubber=standard(0x20282a,.12,.74);
  const paint=standard(0x778583,.41,.55,{map:grain});
  const blade=standard(0x789393,.65,.38,{side:T.DoubleSide});
  const bolt=standard(0xadbbb5,.73,.38);
  const safety=standard(0xbda45e,.33,.53);
  const B=(m,x,y,z,w,h,d)=>box(fixed,m,x,y,z,w,h,d);
  const R=(m,a,b,r,w)=>rod(fixed,m,a,b,r,w);
  const cylinder=new T.CylinderGeometry(1,1,1,20), hex=new T.CylinderGeometry(1,1,1,6);
  function disk(m,x,y,z,r,h,axis='y',g=cylinder) {
    const o=mesh(fixed,g,m,x,y,z);
    o.scale.set(r,h,r);
    if(axis==='z')o.rotation.x=Math.PI/2;
    if(axis==='x')o.rotation.z=Math.PI/2;
    return o;
  }
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const section=[];
  const xp=3.48,zp=-1.47,r1=.365,r2=.38,roof=7.52;
  function station(p,u,t,join=false) {
    section.push({p,u,v:t.clone().cross(u),join});
  }
  for(const y of [5.28,5.58,6.16,6.78,roof-r1])
    station(V(xp,y,zp),V(1,0,0),V(0,1,0),true);
  for(let i=1;i<=6;i++){
    const a=i*Math.PI/12,co=Math.cos(a),si=Math.sin(a);
    station(V(xp,roof-r1+r1*si,zp-r1+r1*co),V(1,0,0),V(0,co,-si),i%2===0);
  }
  for(const z of [-2.48,-3.05,-3.5+r2])
    station(V(xp,roof,z),V(1,0,0),V(0,0,-1),true);
  for(let i=1;i<=6;i++){
    const a=i*Math.PI/12,co=Math.cos(a),si=Math.sin(a);
    station(V(xp+r2-r2*co,roof,-3.5+r2-r2*si),V(co,0,si),V(si,0,-co),i%2===0);
  }
  for(const x of [4.47,4.92])station(V(x,roof,-3.5),V(0,0,1),V(1,0,0),true);
  const halfW=.230,halfD=.202;
  function corners(s,w,d){
    const c=.025;
    return [[-w+c,-d],[w-c,-d],[w,-d+c],[w,d-c],[w-c,d],[-w+c,d],[-w,d-c],[-w,-d+c]]
      .map(([u,v])=>s.p.clone().addScaledVector(s.u,u).addScaledVector(s.v,v));
  }
  const pos=[],uv=[],ix=[];
  section.forEach((s,i)=>{
    const end=corners(s,halfW,halfD);
    if(i){
      const start=corners(section[i-1],halfW,halfD);
      for(let j=0;j<8;j++){
        const k=(j+1)%8, base=pos.length/3;
        for(const p of [start[j],start[k],end[k],end[j]])pos.push(p.x,p.y,p.z);
        uv.push(0,0,1,0,1,1,0,1);ix.push(base,base+1,base+2,base,base+2,base+3);
      }
    }
    if(s.join){
      const rim=corners(s,halfW+.010,halfD+.010);
      for(let j=0;j<8;j++)R(flange,rim[j].toArray(),rim[(j+1)%8].toArray(),.026,.032);
    }
  });
  const duct=new T.BufferGeometry();
  duct.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  duct.setAttribute('uv',new T.Float32BufferAttribute(uv,2));duct.setIndex(ix);duct.computeVertexNormals();
  mesh(fixed,duct,zinc);
  // The intake boot is flashed into the original booth roof rather than floating
  // on the rear wall. Rubber isolation bellows interrupt the vibration path.
  B(dark,xp,5.325,-1.35,.64,.145,.55);
  B(flange,xp,5.411,-1.40,.583,.043,.565);
  for(let i=0;i<4;i++)B(rubber,xp,5.467+i*.044,zp,.47,.025,.419);
  for(const z of [-3.21,-2.90]){
    B(dark,xp,7.173,z,.72,.077,.083);
    for(const dx of [-.315,.315])B(flange,xp+dx,7.29,z,.037,.209,.044);
  }
  // Roof curb and bolted filter cabinet. The small guarded wheel belongs to the
  // motor enclosure; the cleaned process air leaves through the vertical stack.
  const ux=6.17,uz=-3.53;
  for(const z of [uz-.42,uz+.42]){
    B(dark,ux,7.161,z,2.89,.135,.115);
    B(flange,ux,7.236,z,2.95,.026,.169);
    for(const x of [4.91,6.13,7.43])disk(bolt,x,7.256,z,.027,.022,'y',hex);
  }
  B(rubber,ux,7.269,uz,2.67,.081,.982);
  B(paint,ux,7.685,uz,2.67,.806,.991);
  B(flange,ux,8.11,uz,2.75,.056,1.047);
  B(dark,ux,7.337,uz+.504,2.65,.056,.037);
  for(const x of [5.03,5.63,6.27,7.30]){
    B(dark,x,7.705,uz+.507,.033,.711,.022);
    for(const yy of [7.435,7.92])disk(bolt,x,yy,uz+.53,.022,.017,'z',hex);
  }
  for(const x of [5.32,5.935]){
    B(paint,x,7.678,uz+.509,.502,.627,.026);
    B(dark,x+.143,7.665,uz+.556,.029,.112,.049);
    for(const y of [7.486,7.866])B(flange,x-.198,y,uz+.548,.084,.045,.053);
    for(let i=0;i<4;i++)B(dark,x,7.839+.036*i,uz+.527,.235,.012,.015);
  }
  const tag=canvasTexture(480,120,(c,w,h)=>{
    c.fillStyle='#a9aea0';c.fillRect(0,0,w,h);
    c.fillStyle='#404844';c.fillRect(5,7,w-10,7);
    c.font='bold 45px Helvetica,Arial';c.fillText('EX–04',17,70);
    c.font='bold 21px monospace';c.fillText('PROCESS EXTRACT',176,68);
    c.fillRect(16,91,443,2);
  });
  const tagMat=standard(0xffffff,.26,.62,{map:tag});
  mesh(fixed,new T.PlaneGeometry(.54,.135),tagMat,5.50,7.74,uz+.535);
  const fx=6.79,fy=7.70,fz=uz+.533;
  disk(rubber,fx,fy,fz,.333,.042,'z');
  disk(dark,fx,fy,fz+.032,.30,.041,'z');
  const rotor=new T.Group();rotor.name='Guarded extract motor fan';rotor.position.set(fx,fy,fz+.06);
  const bladeShape=new T.Shape();
  bladeShape.moveTo(.056,.027);bladeShape.quadraticCurveTo(.103,.138,.221,.159);
  bladeShape.quadraticCurveTo(.270,.133,.267,.074);bladeShape.quadraticCurveTo(.147,.075,.069,-.006);bladeShape.closePath();
  const bladeGeo=new T.ShapeGeometry(bladeShape,8);
  for(let i=0;i<7;i++){const b=mesh(rotor,bladeGeo,blade);b.rotation.z=i*Math.PI*2/7;}
  batch(rotor);scene.add(rotor);
  disk(flange,fx,fy,fz+.091,.073,.071,'z');
  const ring=(r,thick)=>mesh(fixed,new T.TorusGeometry(r,thick,5,32),flange,fx,fy,fz+.114);
  for(const r of [.089,.151,.215,.270,.313])ring(r,r>.3?.012:.007);
  for(let i=0;i<4;i++){
    const a=i*Math.PI*.25,c=Math.cos(a)*.314,s=Math.sin(a)*.314;
    R(dark,[fx-c,fy-s,fz+.128],[fx+c,fy+s,fz+.128],.009);
  }
  // A rain curb, drain line and insulation seams surround the silenced outlet.
  const sx=7.079,sz=-3.58;
  disk(dark,sx,8.165,sz,.308,.068);
  disk(zinc,sx,8.318,sz,.209,.292);
  disk(flange,sx,8.475,sz,.246,.049);
  disk(zinc,sx,8.69,sz,.205,.415);
  disk(flange,sx,8.91,sz,.233,.040);
  disk(rubber,sx,8.934,sz,.191,.012);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    disk(bolt,sx+.265*Math.cos(a),8.212,sz+.265*Math.sin(a),.018,.029,'y',hex);
  }
  B(dark,7.485,7.71,uz,.078,.197,.145);
  R(flange,[7.54,7.73,uz],[7.54,7.30,uz],.025);
  for(const x of [4.92,5.69,6.49,7.39])
    B(flange,x,8.149,uz,.024,.025,.961);
  // Two stair flights use open bar grating, twin stringers and a shared landing
  // on the west service elevation, clear of the moving return tunnel.
  const pathZ=[-1.46,-3.57], midY=1.67, deckY=3.201;
  const stairWidth=.713;
  function landing(x,y,z,w,d){
    B(dark,x,y-.072,z,w,.12,d);
    B(flange,x,y,z,w,.042,d);
    for(let zz=z-d*.5+.036;zz<z+d*.5;zz+=.066)B(paint,x,y+.025,zz,w-.017,.012,.016);
  }
  landing(-12.08,midY,-3.83,1.64,.52);
  landing(-11.37,deckY,-1.42,1.02,.63);
  for(const x of [-12.83,-11.35]){
    B(dark,x,midY*.5,-4.028,.079,midY,.086);
    B(flange,x,.061,-4.028,.219,.121,.219);
  }
  B(dark,-11.63,1.6,-1.53,.086,3.2,.09);
  B(flange,-11.63,.072,-1.53,.212,.137,.217);
  function handrail(a,b){
    R(safety,a,b,.023);
    R(flange,[a[0],a[1]-.296,a[2]],[b[0],b[1]-.296,b[2]],.015);
  }
  for(let flight=0;flight<2;flight++){
    const x=flight===0?-12.505:-11.656;
    const ya=flight===0?.115:midY, yb=flight===0?midY:deckY;
    const za=pathZ[flight], zb=pathZ[1-flight];
    for(let i=0;i<11;i++){
      const t=(i+1)/11,y=ya+t*(yb-ya),z=za+(i+.5)/11*(zb-za);
      for(let j=0;j<5;j++)B(flange,x,y-.034,z+(j-2)*.036,stairWidth,.033,.019);
      for(const dx of [-.215,.215])B(dark,x+dx,y-.057,z,.025,.037,.186);
    }
    for(const dx of [-stairWidth*.5,stairWidth*.5]){
      R(dark,[x+dx,ya-.017,za],[x+dx,yb-.017,zb],.059,.093);
      handrail([x+dx,ya+.641,za],[x+dx,yb+.641,zb]);
      for(let j=0;j<4;j++){
        const t=j/3,z=za+(zb-za)*t,y=ya+(yb-ya)*t;
        B(flange,x+dx,y+.311,z,.027,.65,.033);
      }
    }
  }
  handrail([-12.86,midY+.64,-4.08],[-11.31,midY+.64,-4.08]);
  for(const x of [-12.86,-11.31]){
    B(flange,x,midY+.32,-4.08,.034,.642,.036);
    handrail([x,midY+.64,-4.08],[x,midY+.64,-3.57]);
  }
  handrail([-11.98,deckY+.64,-1.13],[-10.9,deckY+.64,-1.13]);
  for(const x of [-11.98,-10.9])B(flange,x,deckY+.32,-1.13,.034,.64,.036);
  batch(fixed);

  // One camera-facing instanced draw carries translucent soft-edged condensate.
  // Each wisp grows, drifts and fades out before its phase returns to the stack.
  const wispMap=canvasTexture(128,128,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);
    for(let i=0;i<29;i++){
      const a=random()*Math.PI*2,r=Math.sqrt(random())*.271*w;
      const x=w/2+Math.cos(a)*r,y=h/2+Math.sin(a)*r;
      const size=w*(.115+random()*.19),g=ctx.createRadialGradient(x,y,0,x,y,size);
      g.addColorStop(0,'rgba(214,222,218,.39)');g.addColorStop(.44,'rgba(192,209,211,.26)');g.addColorStop(1,'rgba(178,191,197,0)');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    }
  });
  const vaporGeo=new T.InstancedBufferGeometry();
  const face=new T.PlaneGeometry();
  vaporGeo.index=face.index;vaporGeo.setAttribute('position',face.attributes.position);
  vaporGeo.setAttribute('uv',face.attributes.uv);
  const data=[];
  for(let i=0;i<19;i++)data.push(i/19,random(),random(),random());
  vaporGeo.setAttribute('drift',new T.InstancedBufferAttribute(new Float32Array(data),4));
  vaporGeo.instanceCount=data.length/4;
  const vaporMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:{value:0},mist:{value:wispMap},mouth:{value:V(sx,8.944,sz)}},
    vertexShader:`
      attribute vec4 drift;uniform float clock;uniform vec3 mouth;varying vec2 vUv;varying float density;
      void main(){
        float f=fract(clock/5.6+drift.x);
        vec3 p=mouth+vec3(-f*f*1.54+(drift.y-.5)*(.09+.48*f)+.13*sin(6.*f+drift.z*6.)*f,
                     f*(1.25+.45*drift.y), f*f*.20+(drift.w-.5)*(.07+.39*f));
        float theta=drift.z*6.28+.43*f;float c=cos(theta),s=sin(theta);
        vec2 corner=mat2(c,-s,s,c)*position.xy*(.19+f*(.88+.5*drift.z));
        vec4 mv=modelViewMatrix*vec4(p,1.);mv.xy+=corner;
        gl_Position=projectionMatrix*mv;vUv=uv;
        density=smoothstep(0.,.12,f)*(1.-smoothstep(.41,1.,f))*.093;
      }`,
    fragmentShader:`
      uniform sampler2D mist;varying vec2 vUv;varying float density;
      void main(){
        vec4 t=texture2D(mist,vUv);
        gl_FragColor=vec4(vec3(.37,.47,.48),t.a*density);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const vapor=new T.Mesh(vaporGeo,vaporMat);
  vapor.frustumCulled=false;vapor.renderOrder=4;vapor.name='Filtered exhaust condensation';scene.add(vapor);
  return time=>{rotor.rotation.z=-time*13.9;vaporMat.uniforms.clock.value=time;};
}
