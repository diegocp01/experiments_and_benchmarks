// Revolved, slightly irregular hand-blown glass. All distances are scene units.
const axisHeight = 2.67;
const profile = [[-3.60,.01],[-3.597,.38],[-3.57,.76],[-3.49,1.20],[-3.37,1.48],[-3.17,1.65],[-2.88,1.715],[-2.45,1.73],[.95,1.73],[1.48,1.69],[1.82,1.61],[2.10,1.47],[2.34,1.24],[2.62,.96],[2.83,.73],[3.06,.585],[3.30,.535],[3.76,.532],[3.83,.535],[3.86,.562],[3.90,.562],[3.935,.535],[4.07,.538],[4.10,.58],[4.15,.633],[4.24,.645],[4.31,.636],[4.36,.606],[4.378,.55]];
function slope(i) {
  if (i===0 || i===profile.length-1) return 0;
  const a=profile[i-1],b=profile[i],c=profile[i+1];
  const u=(b[1]-a[1])/(b[0]-a[0]),v=(c[1]-b[1])/(c[0]-b[0]);
  return u*v>0 ? 2*u*v/(u+v) : 0;
}
function sampleSegment(i,t) {
  const [x,r]=profile[i],[xx,rr]=profile[i+1];
  const h=xx-x,t2=t*t,t3=t2*t;
  return [x+h*t,(2*t3-3*t2+1)*r+(t3-2*t2+t)*h*slope(i)+(-2*t3+3*t2)*rr+(t3-t2)*h*slope(i+1)];
}
export function innerRadius(x) {
  if(x<=profile[0][0]+.045 || x>4.36) return 0;
  let i=0;while(i<profile.length-2 && profile[i+1][0]<x) i++;
  return Math.max(0,sampleSegment(i,(x-profile[i][0])/(profile[i+1][0]-profile[i][0]))[1]-.055);
}
function shellGeometry(T) {
  // The heel has a shallow punt and an annular bearing surface.
  const path=[[-3.43,.001],[-3.436,.16],[-3.457,.35],[-3.493,.53],[-3.535,.68],[-3.576,.79],[-3.597,.85],[-3.599,.90],[-3.59,.96],[-3.566,1.03],[-3.535,1.105]];
  for(let i=3;i<profile.length-1;i++) {
    const count=Math.max(4,Math.ceil((profile[i+1][0]-profile[i][0])*14));
    for(let j=0;j<count;j++)path.push(sampleSegment(i,j/count));
  }
  path.push(profile.at(-1),[4.381,.52],[4.375,.488],[4.347,.478],[4.29,.477],[4.20,.478]);
  const pos=[],idx=[],segments=144;
  for(let j=0;j<path.length;j++) {
    const [x,r]=path[j];
    for(let k=0;k<segments;k++) {
      const a=Math.PI*2*k/segments;
      const error=(.0038*Math.sin(3*a+.63*x)+.0024*Math.cos(5*a-1.27*x)+.0018*Math.sin(2*a+3*x)) * Math.min(1,r*r);
      const radius=r+error;
      pos.push(x,axisHeight+Math.cos(a)*radius,Math.sin(a)*radius);
      if(j<path.length-1) {const n=(k+1)%segments,A=j*segments+k,B=j*segments+n;idx.push(A,B,A+segments,B,B+segments,A+segments);}
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}

function rng(seed) {return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}
function corkMap(T,end) {
  const canvas=document.createElement('canvas');canvas.width=end?512:1024;canvas.height=512;
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,random=rng(end?1794:79021);
  const octaves=[5,12,27,71,183].map(n=>({n,data:Float32Array.from({length:n*n},random)}));
  function noise(o,x,y) {
    const X=x*o.n,Y=y*o.n,i=Math.floor(X),j=Math.floor(Y),u=X-i,v=Y-j;
    const get=(a,b)=>o.data[((j+b)%o.n)*o.n+(i+a)%o.n];
    const s=u*u*(3-2*u),t=v*v*(3-2*v);
    return (get(0,0)*(1-s)+get(1,0)*s)*(1-t)+(get(0,1)*(1-s)+get(1,1)*s)*t-.5;
  }
  const img=c.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
    const X=x/w,Y=y/h,p=(x+y*w)*4;
    const v=noise(octaves[0],X,Y)*21+noise(octaves[1],X,Y)*26+noise(octaves[2],X,Y)*32+noise(octaves[3],X,Y)*29+noise(octaves[4],X,Y)*22+(random()-.5)*21;
    img.data[p]=149+v;img.data[p+1]=100+v*.87;img.data[p+2]=63+v*.69;img.data[p+3]=255;
  }
  c.putImageData(img,0,0);
  for(let i=0;i<(end?4300:7200);i++) {
    const x=random()*w,y=random()*h,r=(.35+Math.pow(random(),4)*4.7)*(end?.8:1);
    const len=r*(.65+random()*(end?1.3:2.4)),tilt=(random()-.5)*.6;
    c.fillStyle='rgba(218,172,117,.42)';c.beginPath();c.ellipse(x,y+1,len,r*.38,tilt,0,Math.PI*2);c.fill();
    c.fillStyle='rgba(49,30,18,'+(.28+random()*.47)+')';c.beginPath();c.ellipse(x,y,len,r*.40,tilt,0,Math.PI*2);c.fill();
  }
  if(end) {
    c.strokeStyle='rgba(54,37,23,.54)';c.lineWidth=4;c.beginPath();c.arc(256,256,152,0,Math.PI*2);c.stroke();
    c.lineWidth=1.5;c.beginPath();c.arc(256,256,142,0,Math.PI*2);c.stroke();
    c.save();c.translate(256,256);c.rotate(-.24);c.lineCap='round';c.lineWidth=7;
    c.beginPath();c.arc(0,-61,11,0,Math.PI*2);c.moveTo(0,-49);c.lineTo(0,70);c.moveTo(-37,-23);c.lineTo(37,-23);
    c.moveTo(-58,20);c.bezierCurveTo(-54,54,-20,59,0,74);c.bezierCurveTo(24,56,55,52,58,20);c.moveTo(-61,37);c.lineTo(-58,18);c.lineTo(-43,29);c.moveTo(61,37);c.lineTo(58,18);c.lineTo(43,29);c.stroke();c.restore();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}

function makeStopper(T,scene) {
  const sideMap=corkMap(T,false), endMap=corkMap(T,true);
  const corkMat=tex=>new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.018,roughness:.91});
  const knots=[[3.985,.458],[4.01,.476],[4.295,.491],[4.36,.49],[4.395,.524],[4.66,.553],[4.745,.557],[4.782,.54],[4.79,.513]];
  const g=new T.LatheGeometry(knots.map(([x,r])=>new T.Vector2(r,x)),96);g.rotateZ(-Math.PI/2);
  const cork=new T.Mesh(g,corkMat(sideMap));cork.position.y=axisHeight;cork.castShadow=true;scene.add(cork);
  const disk=new T.Mesh(new T.CircleGeometry(.514,96),corkMat(endMap));disk.rotation.y=Math.PI/2;disk.position.set(4.79,axisHeight,0);scene.add(disk);
  const corkFoot=new T.Mesh(new T.CircleGeometry(.458,96),corkMat(sideMap));
  corkFoot.rotation.y=-Math.PI/2;corkFoot.position.set(3.984,axisHeight,0);scene.add(corkFoot);
  // A whipped seiz­ing, with individual flax strands crossing on the helical turns.
  const texCanvas=document.createElement('canvas');texCanvas.width=384;texCanvas.height=64;const c=texCanvas.getContext('2d');
  c.fillStyle='#ae9062';c.fillRect(0,0,384,64);
  for(let x=-64;x<440;x+=5){c.strokeStyle=x%3?'#816d49':'#d1b386';c.lineWidth=1.6;c.beginPath();c.moveTo(x,0);c.lineTo(x+24,64);c.stroke();}
  const tex=new T.CanvasTexture(texCanvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;tex.repeat.set(13,1);
  const twine=new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.005,roughness:.95});
  const points=[];for(let j=0;j<=420;j++){const u=j/420,a=u*5.3*Math.PI*2;const r=.553+.008*Math.sin(a*2+u*7);points.push(new T.Vector3(3.54+.248*u,axisHeight+Math.cos(a)*r,Math.sin(a)*r));}
  const rope=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),420,.023,7,false),twine);rope.castShadow=true;scene.add(rope);
}

export const envGLSL=`
  vec3 reflectedRoom(vec3 p, vec3 r, sampler2D env) {
    vec2 envUV=vec2(atan(r.z,r.x)*.1591549431+.5,asin(clamp(r.y,-1.,1.))*.3183098862+.5);
    vec3 col=texture2D(env,envUV).rgb*.44;
    vec3 sampleDir=r;
    if(r.y<-.02){
      vec3 hit=p-r*(p.y/r.y);
      sampleDir=mix(r,normalize(hit-vec3(0.,2.67,0.)),smoothstep(.025,.21,-r.y));
    }
    col+=textureCube(cabinMap,sampleDir).rgb*.87;
    // Reflections are projected onto real wall planes, so the panes move with parallax.
    float d=(-6.4-p.x)/min(-.0001,r.x);
    vec2 q=(p+d*r).zy-vec2(1.4,5.2);
    vec2 sd=abs(q)-vec2(1.26,1.85);
    float window=1.-smoothstep(-.025,.075,max(sd.x,sd.y));
    float division=smoothstep(.018,.056,abs(q.x))*smoothstep(.025,.063,abs(q.y+.25));
    col+=step(r.x,-.015)*window*(.14+.86*division)*vec3(1.4,2.05,2.7);
    float d2=(7.0-p.y)/max(.001,r.y);
    vec2 roof=(p+d2*r).xz;
    vec2 b=abs(roof-vec2(-2.1,-1.6))-vec2(2.18,.13);
    col+=step(.012,r.y)*(1.-smoothstep(-.04,.17,max(b.x,b.y)))*vec3(1.04,1.32,1.52);
    // Soft scalloped glow and the thin highlight along the old sash window.
    vec2 sash=abs(q-vec2(.87,-.04))-vec2(.043,1.44);
    col+=step(r.x,-.015)*(1.-smoothstep(-.018,.065,max(sash.x,sash.y)))*vec3(2.4,3.1,3.3);
    vec3 toFlame=vec3(5.62,3.92,-1.65)-p;
    float candle=length(cross(r,normalize(toFlame)));
    col+=step(0.,dot(r,toFlame))*(exp(-candle*candle*1900.)*vec3(10.,5.8,2.1)+exp(-candle*candle*50.)*vec3(.9,.28,.045));
    return col;
  }
`;
const glassVert=`
  varying vec3 vWorld; varying vec3 vNorm;
  void main(){vWorld=(modelMatrix*vec4(position,1.)).xyz;vNorm=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);}
`;
export function createBottle(T, scene, glassScene, env, colorTexture, depthTexture, exterior) {
  makeStopper(T,scene);
  const geom=shellGeometry(T);
  const rear=new T.Mesh(geom,new T.ShaderMaterial({
    side:T.BackSide,transparent:true,depthWrite:false,uniforms:{room:{value:env},cabinMap:{value:exterior}},
    vertexShader:glassVert,fragmentShader:`uniform sampler2D room;uniform samplerCube cabinMap;varying vec3 vWorld;varying vec3 vNorm;
      ${envGLSL}
      void main(){vec3 I=normalize(vWorld-cameraPosition),n=normalize(vNorm);float f=pow(1.-abs(dot(n,I)),2.6);
        vec3 e=reflectedRoom(vWorld,reflect(I,n),room);gl_FragColor=vec4(e*.75+vec3(.015,.071,.065),.012+.145*f);}`
  }));rear.renderOrder=-15;scene.add(rear);
  const uniforms={backgroundTex:{value:colorTexture},depthTex:{value:depthTexture},room:{value:env},cabinMap:{value:exterior},resolution:{value:new T.Vector2(1,1)},flash:{value:0},phase:{value:0}};
  const mat=new T.ShaderMaterial({uniforms,vertexShader:glassVert,depthTest:false,depthWrite:false,fragmentShader:`
    uniform sampler2D backgroundTex, depthTex, room;uniform samplerCube cabinMap;
    uniform mat4 projectionMatrix;uniform vec2 resolution;uniform float flash,phase;
    varying vec3 vWorld;varying vec3 vNorm;
    ${envGLSL}
    float hash(vec2 p){return fract(sin(dot(p,vec2(34.327,71.719)))*41375.595);}
    void main(){
      vec2 uv=gl_FragCoord.xy/resolution;
      if(texture2D(depthTex,uv).x+0.000005<gl_FragCoord.z)discard;
      vec3 N=normalize(vNorm),I=normalize(vWorld-cameraPosition);float inc=clamp(dot(-I,N),0.,1.);
      vec3 p=vWorld;
      float vein=sin(p.x*4.3+p.y*2.+p.z)*sin(p.y*5.8-p.z*2.3);
      N=normalize(N+vec3(sin(2.8*p.y+2.9*p.z)*.007+vein*.005,sin(3.2*p.x+p.z)*.008,cos(5.3*p.y-p.x)*.006));
      // Occasional seeds trapped in the blown glass refract the image at their rims.
      float theta=atan(p.z,p.y-2.67);
      vec2 cells=vec2(p.x*7.9,(theta/6.2831853+.5)*58.);
      vec2 cell=floor(cells),local=fract(cells)-.19-.62*vec2(hash(cell+3.),hash(cell+8.4));
      local.x+=.19*local.y;
      vec2 bubble=local*vec2(1.,1.4);
      float br=.045+.090*hash(cell+9.1);
      float distBubble=length(bubble)/br;
      float keep=step(.963,hash(cell))*(1.-smoothstep(.80,1.12,distBubble));
      N=normalize(N+keep*.38*(vec3(1.,0.,0.)*bubble.x+normalize(vec3(0.,-sin(theta),cos(theta)))*bubble.y)/br);
      // Small beads left by spindrift on the inner wall, with menisci and a tapering runnel.
      vec2 wetUV=vec2(p.x*4.9,(theta/6.2831853+.5)*43.);
      vec2 wetID=floor(wetUV),wetP=fract(wetUV)-(.18+.64*vec2(hash(wetID+32.),hash(wetID+41.)));
      wetP.y*=p.z<0.?-1.:1.;
      float rs=.04+.115*pow(hash(wetID+23.),2.);
      vec2 drop=wetP/vec2(rs,rs*1.28);
      float radial=length(drop);
      float wetZone=smoothstep(1.99,2.25,p.y)*(1.-smoothstep(3.23,3.89,p.y))
                   *(1.-smoothstep(2.27,2.87,p.x))*smoothstep(-3.55,-3.18,p.x);
      float bead=step(.81,hash(wetID+13.))*wetZone*(1.-smoothstep(.73,1.12,radial));
      vec2 tangent=vec2(-sin(theta),cos(theta))*sign(p.z);
      N=normalize(N+bead*.42*vec3(drop.x,drop.y*tangent));
      float edge=1.-inc;
      vec3 vNormal=mat3(viewMatrix)*N;
      float path=.055/max(.13,inc);float d=length(cameraPosition-p);
      vec2 offset=-vNormal.xy*(.14+edge*.081)*path*(projectionMatrix[1][1]/d);
      offset.x*=resolution.y/resolution.x;
      offset+=bead*drop*vec2(.00066,.00095);
      vec2 st=clamp(uv+offset,.002,.998);
      vec3 base=texture2D(backgroundTex,st).rgb;
      base.r=texture2D(backgroundTex,clamp(uv+offset*1.04,.002,.998)).r;
      base.b=texture2D(backgroundTex,clamp(uv+offset*.97,.002,.998)).b;
      // Airborne spray is visible over the longer optical paths between the ship and the far wall.
      // Stop integration at the first opaque surface so that the hull stays in the foreground.
      float backDepth=texture2D(depthTex,st).x;
      float axial=11./(110.-backDepth*109.9);
      float travel=max(0.,axial/max(.1,-(mat3(viewMatrix)*I).z)-d);
      vec2 cylinder=p.yz-vec2(2.67,0.);
      float aa=max(.0001,dot(I.yz,I.yz)),bb=dot(cylinder,I.yz);
      float farWall=(-bb+sqrt(max(0.,bb*bb-aa*(dot(cylinder,cylinder)-2.99))))/aa;
      travel=min(travel,min(max(0.,farWall),7.4));
      vec3 sourcePos=mix(vec3(1.53,3.79,-.4),vec3(-2.36,3.82,-.32),step(0.,sin(phase)));
      float fog=0.,litFog=0.;
      for(int j=0;j<6;j++){
        vec3 q=p+I*(travel*(float(j)+.5)/6.);
        float radius=1.71-1.18*smoothstep(1.53,3.23,q.x)-.55*(1.-smoothstep(-3.58,-3.21,q.x));
        float mask=smoothstep(0.,.20,radius-length(q.yz-vec2(2.67,0.)))*smoothstep(-3.58,-3.30,q.x)*(1.-smoothstep(2.3,3.15,q.x));
        float layer=exp(-1.7*abs(q.y-2.48))+.34*exp(-4.*abs(q.y-3.59));
        float density=(.08+.07*(.5+.5*sin(q.x*3.1+q.z*1.6+phase+.75*sin(q.y*5.5+q.x*2.-phase))))*layer*mask*smoothstep(1.94,2.18,q.y);
        fog+=density;litFog+=density*exp(-.94*distance(q,sourcePos));
      }
      base=mix(base,vec3(.069,.114,.153),1.-exp(-fog*travel/6.));
      base+=flash*litFog*travel*.16*vec3(.33,.56,.90);
      vec3 reflectCol=reflectedRoom(p,reflect(I,N),room);
      float F=.043+.957*pow(edge,4.65);
      float inner=exp(-pow((inc-.23)/.095,2.));
      vec3 glassTint=exp(-vec3(.64,.11,.18)*path*1.28);
      vec3 col=base*glassTint*(1.-F)+reflectCol*F;
      col+=inner*vec3(.008,.028,.025)+pow(edge,8.)*vec3(.014,.055,.046);
      col+=keep*(.008+.18*pow(max(dot(normalize(bubble+vec2(.0001)),vec2(-.45,.89)),0.),5.))*vec3(.69,.82,.81);
      col+=bead*vec3(.37,.48,.54)*exp(-7.*dot(drop-vec2(-.34,-.38),drop-vec2(-.34,-.38)));
      col+=flash*(.012+.15*pow(edge,3.))*exp(-.47*distance(p,sourcePos))*vec3(.3,.55,1.);
      gl_FragColor=vec4(col,1.);
    }`});
  glassScene.add(new T.Mesh(geom,mat));
  return uniforms;
}
