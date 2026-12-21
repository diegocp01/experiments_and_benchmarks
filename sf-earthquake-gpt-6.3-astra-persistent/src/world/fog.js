import * as T from 'three';
import {air,output} from './air.js';
import {rng} from './material.js';

// A train of flattened volumes describes the marine inversion. Each volume
// is intersected in its own scaled coordinates, so a high flyover sees the
// upper layer while a side view sees the thin, sheared edge. The field is
// advected in world space, independently of the camera and of frame rate.
export function marineLayer(scene,shared){
  const rand=rng(83523);
  const centers=[],sizes=[];
  const bank=(x,y,z,run,drift,spread,r,h,alpha,n)=>{
    for(let i=0;i<n;i++){
      const t=(i+rand())/n-.5;
      const s=.6+rand()*.89;
      const strand=Math.sin(4.42*t)*.32+Math.sin(t*14.6)*.19;
      centers.push(x+t*run,y+(rand()-.5)*h*.68+h*strand*.58,
        z+t*drift+spread*(strand+rand()-.5),rand()*824.);
      sizes.push(r*s*(.91+rand()*.68),h*(.63+rand()*.61),
        r*s*(.51+rand()*.58),alpha*(.62+.73*rand()));
    }
  };
  // Stratus behind the waterline and along the shoulders of the headlands.
  bank(-2300,42,-1480,2800,42,485,490,49,.348,12);
  bank(-2600,58,530,3200,1270,710,620,69,.31,8);
  bank(776,72,116,1080,575,160,184,35,.308,7);
  bank(1276,62,-2064,1900,-900,389,267,46,.286,11);
  bank(3720,42,-743,2800,-1250,2930,823,88,.26,9);
  // An ebbing vein of fog curls around the two towers. Keep the first few
  // hundred metres of the deck clear enough to read individual traffic.
  bank(-614,63,-432,861,-51,129,176,37,.627,12);
  bank(-524,43,-994,762,439,155,174,36,.376,9);
  bank(-176,88,-548,528,-142,87,134,26,.396,8);
  bank(-65,94,-741,331,95,45,105,23,.235,5);
  bank(506,48,-1398,608,114,52,93,23,.204,5);
  bank(-66,99,-38,499,31,75,119,16,.138,5);
  bank(-322,88,84,774,107,63,131,39,.44,7);
  bank(-282,34,-1436,615,-84,84,154,33,.379,6);
  bank(462,83,-312,456,-128,95,123,23,.166,5);
  bank(496,89,-776,314,-39,118,92,21,.184,5);
  // Detached strips pulled out into the channel beneath the inversion.
  bank(-412,43,-54,241,209,65,115,22,.368,6);
  bank(-682,54,-176,531,94,71,146,34,.412,6);
  // A narrow tongue sits just below the deck on the bay side. Its leading
  // filaments reach up through the hangers and catch the sun from the west.
  bank(-232,72,-173,396,-148,46,98,24,.572,9);
  bank(-97,81,-283,222,-72,21,66,12,.219,6);

  // An enclosing dodecagon keeps the fragment program off the empty
  // corners of the billboard, especially when a bank fills the horizon.
  const pane=new T.CircleGeometry(1,12);
  const geom=new T.InstancedBufferGeometry();
  geom.index=pane.index;
  geom.setAttribute('position',pane.attributes.position);
  geom.setAttribute('core',new T.InstancedBufferAttribute(new Float32Array(centers),4));
  geom.setAttribute('radii',new T.InstancedBufferAttribute(new Float32Array(sizes),4));
  geom.instanceCount=centers.length/4;
  const uniforms={...shared,densitySteps:{value:2}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec4 core;
      attribute vec4 radii;
      uniform float hour;
      uniform int densitySteps;
      varying vec3 mist;
      varying vec3 root;
      varying vec3 extent;
      varying float weight;
      varying float cycle;
      void main(){
        vec3 r=radii.xyz;
        float age=hour+core.w;
        float wind=3.3+.48*sin(core.w*3.04);
        vec3 p=core.xyz+vec3(-hour*wind,
          2.1*sin(age*.169)+3.5*sin(age*.0528),-.476*hour+4.*sin(age*.09));
        vec3 eye=(cameraPosition-p)/r;
        float d=max(.001,length(eye));
        weight=radii.w*smoothstep(.71,1.71,d);
        if(weight<.002||(densitySteps==0&&weight<.149)){
          gl_Position=vec4(0.,0.,3.,1.);
          return;
        }
        vec3 toward=eye/d;
        vec3 horizontal=normalize(cross(abs(toward.y)>.998?vec3(0.,0.,1.):vec3(0.,1.,0.),toward));
        vec3 vertical=cross(toward,horizontal);
        vec3 local=position.x*horizontal+position.y*vertical;
        // Cover the perspective silhouette of the scaled sphere. The
        // fragment stage finds the near and far intersections on this ray.
        mist=p+local*r*(1.036+.55/max(1.,d*d-.62));
        root=p;
        extent=r;
        cycle=core.w;
        gl_Position=projectionMatrix*viewMatrix*vec4(mist,1.);
      }`,
    fragmentShader:air+`
      uniform highp sampler3D marine;
      uniform sampler2D spine;
      uniform int densitySteps;
      varying vec3 mist;
      varying vec3 root;
      varying vec3 extent;
      varying float weight;
      varying float cycle;
      float towerShadow(vec3 p,float z){
        float delta=p.z-z;
        vec2 uv=p.xy-delta*(sunVector.xy/sunVector.z);
        if(delta<0.||abs(uv.x)>24.3+delta*.009||uv.y>233.)return 0.;
        float penumbra=3.3+delta*.009;
        float iron=1.-smoothstep(2.7,6.5+penumbra,abs(abs(uv.x)-14.+.01*uv.y));
        float beam=1.-smoothstep(1.1,3.7+penumbra,abs(fract((uv.y-81.)/21.)-.4)*21.);
        float mask=max(iron,beam*smoothstep(67.,78.,uv.y));
        return mask*(1.-smoothstep(14.,21.+penumbra,abs(uv.x)))*
               (1.-smoothstep(220.,233.,uv.y));
      }
      float shadow(vec3 p){
        if(p.x>46.||p.x< -1260.)return 0.;
        float tower=max(towerShadow(p,0.),towerShadow(p,-1280.));
        vec2 uv=p.zy-p.x*(sunVector.zy/sunVector.x);
        if(uv.y>97.||uv.y<4.||uv.x< -2010.||uv.x>545.||p.x>0.)return .86*tower;
        vec3 deck=texture2D(spine,vec2((uv.x+2120.)/2800.,.5)).rgb;
        float stop=1.-smoothstep(3.8,14.-.009*p.x,abs(uv.y+15.-100.*deck.g));
        return max(.86*tower,.93*stop*deck.b);
      }
      void main(){
        vec3 ray=normalize(mist-cameraPosition);
        vec3 origin=(cameraPosition-root)/extent;
        vec3 dr=ray/extent;
        float inv=1./dot(dr,dr);
        float t=-dot(origin,dr)*inv;
        vec3 closest=origin+t*dr;
        float b=dot(closest,closest);
        if(b>=1.||t<=0.)discard;
        float path=sqrt((1.-b)*inv);
        vec3 sampleAt=cameraPosition+t*ray;
        vec3 wind=vec3(3.37*hour,0.,.46*hour);
        float k=clamp(182./extent.x,.28,1.37);
        vec3 stepSize=k*vec3(.00221,.00592,.00221);
        vec3 uvw=(sampleAt+wind)*stepSize+vec3(.016,.005,.0087)*cycle;
        // Three-point quadrature through the body of the cloud. Red is
        // density, green is sunlight transmitted from the upwind boundary.
        vec2 light=texture(marine,uvw).rg;
        float nearby=1.-smoothstep(820.,1395.,t);
        if(densitySteps>1&&nearby>0.){
          vec3 du=ray*stepSize*path*.53;
          vec2 nearFog=texture(marine,uvw-du).rg;
          vec2 farFog=texture(marine,uvw+du).rg;
          light+=nearby*(nearFog*.31+farFog*.23-light*.54);
        }
        vec2 detailUV=(uvw.xz+uvw.yy*vec2(.36,1.7))*1.41+.00039*hour;
        vec3 detail=texture2D(front,detailUV).rgb;
        float field=light.r+.439*(detail.b-.48)+.218*(detail.g-.52)-.263*b;
        float density=smoothstep(.189,.624,field)*(1.-b);
        if(density*weight<.0023)discard;
        float transport=clamp(2.6*path/extent.x,.26,1.84);
        float opacity=1.-exp(-weight*density*transport*1.73);
        float direct=sat(dot(ray,sunVector));
        float forward=.46*pow(direct,4.)+1.21*pow(direct,26.);
        // Transmission through both the local eddy and its parent bank.
        // Finding the second boundary along the sun direction creates a
        // bright leading edge while preserving a slate-blue underside.
        vec3 lightDir=normalize(sunVector/extent);
        float along=dot(closest,lightDir);
        float toEdge=sqrt(max(0.,1.-b+along*along))-along;
        float edge=exp(-1.294*toEdge*(.69+.67*density));
        float sunlit=smoothstep(.114,.883,light.g*.87+.197*closest.y+.64*edge-.131*density+.226*(detail.r-.5));
        float transmission=sunlit+.27*edge;
        if(densitySteps>0)transmission*=1.-shadow(sampleAt)*.86;
        vec3 base=mix(vec3(.067,.084,.139),vec3(.182,.219,.276),sat(.471+.62*closest.y));
        vec3 phase=vec3(.727,.341,.156)+vec3(1.21,.517,.18)*forward;
        vec3 color=base+phase*transmission;
        gl_FragColor=vec4(haze(color,sampleAt),opacity);
        ${output}
      }`
  });
  const fog=new T.Mesh(geom,material);
  fog.name='Golden Gate • advected marine inversion';
  fog.frustumCulled=false;
  fog.renderOrder=-45;
  scene.add(fog);
  let quality=2;
  fog.onBeforeRender=(renderer,scene,camera)=>{
    uniforms.densitySteps.value=camera.userData?.mirror?0:quality===0?1:3;
  };
  return state=>{quality=state.quality??2};
}
