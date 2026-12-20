// The distant layer moves only a small fraction of a pixel between
// exposures. Trace a different quadrant of each two-by-two footprint, then
// transport last frame's radiance along the wind to the new line of sight.
import * as T from 'three';

const resolve=`
uniform mat4 fromPrior;
uniform vec3 viewerShift;
uniform float cloudRise;
uniform float available;
uniform vec2 invCloud;
uniform vec2 spot;
uniform sampler2D sampleCloud;
uniform sampler2D previousCloud;
varying vec2 screen;
varying vec3 ray;

vec4 reconstructCloud(vec2 p){
  vec2 k=p/invCloud;
  vec2 q=floor(k-.5)+.5;
  vec2 t=k-q,s=1.-t;
  vec2 a=-.5*t*s*s,b=-.5*s*t*t;
  vec2 middle=1.-a-b;
  vec2 mid=(q+t*(.5+t*(2.-1.5*t))/middle)*invCloud;
  vec2 lo=(q-1.)*invCloud,hi=(q+2.)*invCloud;
  vec4 c=texture2D(previousCloud,mid)*middle.x*middle.y;
  c+=middle.y*(texture2D(previousCloud,vec2(lo.x,mid.y))*a.x+texture2D(previousCloud,vec2(hi.x,mid.y))*b.x);
  c+=middle.x*(texture2D(previousCloud,vec2(mid.x,lo.y))*a.y+texture2D(previousCloud,vec2(mid.x,hi.y))*b.y);
  return c/(1.-(a.x+b.x)*(a.y+b.y));
}

void main(){
  vec3 rd=normalize(ray);
  if(rd.y<.025){
    gl_FragColor=vec4(0.,0.,0.,1.);
    return;
  }
  vec4 now=texture2D(sampleCloud,screen-spot*invCloud);
  // Intersect the curved mid-layer at the time of this observation.
  // Work relative to the previous observer for subpixel precision.
  float dist=2.*cloudRise/(rd.y+sqrt(rd.y*rd.y+3.14e-7*cloudRise));
  vec4 clip=fromPrior*vec4(rd*dist+viewerShift,1.);
  vec2 uv=.5+.5*clip.xy/max(.01,clip.w);
  vec2 margin=(.5-abs(uv-.5))/invCloud;
  float history=available*smoothstep(1.,4.,min(margin.x,margin.y));
  if(history<.001||clip.w<.01){gl_FragColor=now;return;}
  vec4 prev=reconstructCloud(uv);
  prev=clamp(prev,vec4(0.),vec4(12.,10.,8.,1.));
  vec2 corner=mod(floor(gl_FragCoord.xy),2.)-.5;
  float missing=step(.5,length(corner-spot));
  // At sampled sites, integrate a new ray. At the other sites limit
  // the blend of interpolated data to retain thin silver linings.
  float delta=abs(prev.a-now.a);
  float weight=mix(.396,.976,missing);
  weight*=1.-.34*smoothstep(.31,.98,delta);
  gl_FragColor=mix(now,prev,weight*history);
}
`;

export function cloudHistory(renderer,scene,u,base,quadCam){
  const buffers=[base.clone(),base.clone()];
  const lastEye=new T.Vector3(),lastAim=new T.Vector3(),aim=new T.Vector3();
  const prior=new T.Matrix4(),view=new T.Matrix4();
  const shift=new T.Vector3(),spot=new T.Vector2(),grid=new T.Vector2();
  const blend=new T.Scene();
  const fx={
    fromPrior:{value:prior},viewerShift:{value:shift},cloudRise:{value:0},available:{value:0},
    invCloud:{value:grid},spot:{value:spot},sampleCloud:{value:base.texture},previousCloud:{value:null},viewToWorld:u.viewToWorld
  };
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:fx,depthTest:false,depthWrite:false,
    vertexShader:`
      uniform mat4 viewToWorld;
      varying vec3 ray;
      varying vec2 screen;
      void main(){
        ray=(viewToWorld*vec4(position.xy,1.,1.)).xyz;
        screen=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:resolve
  }));
  quad.frustumCulled=false;
  blend.add(quad);
  let lastTime=-10,life=0,lastView=null,lastProjection=1;
  const offsets=[[-.5,-.5],[.5,.5],[.5,-.5],[-.5,.5]];
  return (s,camera,mode,size,sample)=>{
    // Horizon detail varies more rapidly in elevation than in azimuth.
    const passenger=mode==='passenger',deck=mode==='cockpit';
    const x=Math.ceil(size.x*(passenger?.437:deck?.404:.336));
    const y=Math.ceil(size.y*(passenger?.551:deck?.481:.397));
    const dt=s.t-lastTime;
    camera.getWorldDirection(aim);
    const focus=camera.projectionMatrix.elements[5];
    const zoom=Math.abs(Math.log(focus/lastProjection));
    if(dt<0||dt>.094||lastView!==mode||base.width!==x||base.height!==y||sample===1||
      aim.dot(lastAim)<.911||zoom>.29)life=0;
    const index=life%2;
    base.setSize(x,y);
    for(const b of buffers)b.setSize(x*2,y*2);
    grid.set(.5/x,.5/y);
    spot.fromArray(offsets[life%4]);
    // Each pass has its own subpixel origin and integration jitter.
    u.cellOffset.value.copy(grid).multiply(spot).multiplyScalar(2);
    renderer.setRenderTarget(base);
    renderer.render(scene,quadCam);
    shift.subVectors(camera.position,lastEye);
    shift.x+=dt*.9;shift.z-=dt*5.7;
    fx.cloudRise.value=2040-camera.position.y;
    fx.previousCloud.value=buffers[1-index].texture;
    fx.available.value=life?Math.min(1,.35+.205*life)*(1-Math.min(.69,zoom*2.23)):0;
    renderer.setRenderTarget(buffers[index]);
    renderer.render(blend,quadCam);
    u.cloudRadiance.value=buffers[index].texture;
    prior.multiplyMatrices(camera.projectionMatrix,view.copy(camera.matrixWorldInverse).setPosition(0,0,0));
    lastEye.copy(camera.position);lastTime=s.t;lastAim.copy(aim);
    life++;lastView=mode;lastProjection=focus;
  };
}
