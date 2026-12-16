import * as T from 'three';
import {v3,mesh,smooth} from './math.js';
import {range} from './range.js';
import skyUrl from '../assets/clouds.jpg';
import {sunDir} from './atmosphere.js';
export {sunDir};
export function skyAndLight(scene,renderer){
 const tex=new T.TextureLoader().load(skyUrl);
 tex.wrapS=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;
 const airTime={value:0};
 const sky=mesh(new T.SphereGeometry(5600,52,36),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{dome:{value:tex},sun:{value:sunDir},clock:airTime},
 vertexShader:`varying vec3 ray;
 void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);gl_Position=p.xyww;}`,
 fragmentShader:`
 uniform sampler2D dome;uniform vec3 sun;varying vec3 ray;uniform float clock;
 void main(){
   vec3 v=normalize(ray);
   float h=v.y;
   vec3 cloud=normalize(v+vec3(.00058,0.,-.00022)*clock*max(0.,h));
   float a=atan(cloud.z,cloud.x);
   float zen=asin(clamp(cloud.y,-1.,1.));
   vec2 uv=vec2(.6383+(-1.9595-a)*.15915494,.5+(zen+.044*(1.-h))*.31831);
   uv.y=max(.502,uv.y);
   vec3 raw=textureLod(dome,uv,.07).rgb;
   float lum=dot(raw,vec3(.252,.649,.099));
   float dust=exp(-max(h,0.)*3.65);
   float light=max(0.,dot(sun,v));
   float dst=length(sun-v);
   float forward=pow(light,3.);
   float skyBlue=clamp((raw.b-raw.g)*3.6+(raw.b-raw.r)*2.4-.018,.0,1.);
   float clouds=1.-smoothstep(.19,.965,skyBlue);
   float clear=pow(1.-clouds,1.38);
   float height=max(0.,v.y);
   float horizon=exp(-height*7.8);
   float near=pow(light,5.7);
   float rim=pow(light,29.);
   float hot=clamp(1.32*near+.3*horizon-.13*clear,0.,1.);
   vec3 upper=vec3(.031,.069,.161)+vec3(.047,.089,.134)*exp(-2.85*height);
   vec3 skydome=mix(upper,vec3(.228,.256,.328),.85*exp(-4.65*height));
   vec3 skyCol=skydome*(.48+.88*max(.08,raw.b));
   skyCol+=vec3(.122,.100,.209)*(.07+.5*clear)*exp(-height*2.7);
   vec3 blue=mix(vec3(.067,.086,.16),vec3(.39,.384,.571),smoothstep(.06,.82,lum));
   vec3 red=mix(vec3(.106,.09,.171),vec3(1.796,.652,.431),pow(lum,2.37));
   vec3 cloudsLit=mix(blue,red,hot);
   cloudsLit*=.37+.86*smoothstep(.09,.83,lum);
   cloudsLit+=vec3(.82,.277,.153)*pow(lum,4.)*(.16+1.17*rim);
   vec3 c=mix(skyCol,cloudsLit,clouds);
   c+=vec3(.31,.094,.099)*(.13+.87*hot)*exp(-pow(abs(height-.139)*5.,2.));
   c+=vec3(.151,.107,.094)*(.5+1.21*forward)*horizon;
   c+=vec3(.281,.107,.034)*pow(light,7.)*(.38+.62*clouds);
   c+=vec3(1.,.432,.123)*(.0052/(.0022+dst*dst)+4.13*exp(-dst*28.)+55.*(1.-smoothstep(.0041,.0051,dst)));
   c+=vec3(.117,.093,.149)*exp(-height*10.5)*(1.-forward);
   c=mix(vec3(.126,.119,.122),c,smoothstep(-.168,.022,h));
   gl_FragColor=vec4(c,1.);
 }`
 }),scene);
 sky.frustumCulled=false;sky.renderOrder=-500;
 const sun=new T.DirectionalLight(0xffa765,5.5);
 sun.castShadow=true;
 sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{near:1,far:399,left:-55,right:55,bottom:-44,top:44});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.026;sun.shadow.bias=-.00009;sun.shadow.radius=2.12;
 const fill=new T.HemisphereLight(0xa5c5f9,0xf6b688,.711);
 const rim=new T.DirectionalLight(0xc3dcff,.52);
 rim.position.set(3,4,2);scene.add(sun,sun.target,fill,rim);
 scene.fog=new T.FogExp2(0x83838c,.001335);
 const ready=new Promise((resolve,reject)=>{
   const isReady=()=>{
     if(!tex.image){requestAnimationFrame(isReady);return}
     const temp=new T.Scene();temp.add(sky.clone());
     const pmrem=new T.PMREMGenerator(renderer);
     scene.environment=pmrem.fromScene(temp,.013,.1,7000,{size:256}).texture;
     scene.environmentIntensity=.93;
     pmrem.dispose();resolve();
   };isReady();
 });
 const farReady=range(scene,sunDir);
 // Snap the centre in light space by one texel to suppress crawling shadows.
 const right=v3().crossVectors(v3(0,1,0),sunDir).normalize(),up=v3().crossVectors(sunDir,right);
 const snap=(p,axis,step)=>{const f=p.dot(axis);p.addScaledVector(axis,Math.round(f/step)*step-f)};
 return {ready:Promise.all([ready,farReady]),update(pos,camera,time){
    airTime.value=time;
    const target=sun.target.position;
    target.set(pos.x,Math.max(0,pos.y),pos.z+8);
    if(camera.position.x>105&&camera.position.x<109&&Math.abs(camera.position.z)<2&&time>7.31)
        target.lerp(v3(101,0,0),smooth(7.31,7.85,time));
    snap(target,right,110/2048);snap(target,up,88/2048);
    sun.position.copy(target).addScaledVector(sunDir,182);
 }};
}
