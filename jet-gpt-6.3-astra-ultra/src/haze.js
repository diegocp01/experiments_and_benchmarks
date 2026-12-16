import {depthMetric} from './depth.js';
import * as T from 'three';
import {rng} from './math.js';
import {windTexture} from './field.js';
import {sunDir} from './atmosphere.js';

// Seamless density and curl seeds for turbulent dust, water and hot air.
// Mip levels keep the advected material stable on the long lens.
let volume;
export function turbulence(){
 if(volume)return volume;
 const size=64,r=rng(29371);
 const sample=Float32Array.from({length:size**3},()=>r());
 const data=new Uint8Array(size**3*2);
 function noise(x,y,z,n){
   const i=x|0,j=y|0,k=z|0;
   let u=x-i,v=y-j,w=z-k;
   u*=u*(3-2*u);v*=v*(3-2*v);w*=w*(3-2*w);
   const a=i&(n-1),b=(i+1)&(n-1),c=(j&(n-1))*64,d=((j+1)&(n-1))*64;
   const f=(k&(n-1))*4096,g=((k+1)&(n-1))*4096;
   return ((sample[f+c+a]*(1-u)+sample[f+c+b]*u)*(1-v)+(sample[f+d+a]*(1-u)+sample[f+d+b]*u)*v)*(1-w)
         +((sample[g+c+a]*(1-u)+sample[g+c+b]*u)*(1-v)+(sample[g+d+a]*(1-u)+sample[g+d+b]*u)*v)*w;
 }
 for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let i=x+y*size+z*size*size;
    const n1=noise(x*.125,y*.125,z*.125,8);
    const n2=noise(y*.25,z*.25,x*.25,16);
    const n3=noise(z*.5,x*.5,y*.5,32);
    const n4=sample[i];
    data[i*2]=255*(n1*.47+n2*.31+n3*.15+n4*.07);
    data[i*2+1]=255*(noise(y*.0625,x*.0625,z*.0625,4)*.62+n1*.32+n3*.06);
 }
 volume=new T.Data3DTexture(data,size,size,size);
 volume.format=T.RGFormat;volume.minFilter=T.LinearMipmapLinearFilter;
 volume.magFilter=T.LinearFilter;
 volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping;
 volume.generateMipmaps=true;volume.needsUpdate=true;
 return volume;
}
export function makeHaze(uniforms,make,contacts){
 const flags=new URLSearchParams(location.search);
 const show=!(flags.has("test")&&flags.has("dry"));
 const movie=flags.has("native");
 const rt=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,depthBuffer:false});
 const args={
    stepsDown:{value:contacts.steps},observers:{value:contacts.torsos},
    parcels:{value:windTexture()},density:{value:turbulence()},cameraBasis:{value:new T.Matrix3()},
    vantage:{value:new T.Vector3()},keyLight:{value:sunDir},
    air:{value:rt.texture},airOn:{value:0},movieTime:{value:0}
 };
 Object.assign(uniforms,args);
 const march=detail=>make(`
 ${depthMetric}
 uniform highp sampler3D density;
 uniform sampler2D depthMap,parcels,peopleInSun;
 uniform vec3 vantage,keyLight;
 uniform vec2 viewScale;
 uniform mat3 cameraBasis;
 uniform float movieTime,stagger;
 uniform vec4 observers[5],stepsDown[4];
 vec2 slab(vec3 ro,vec3 ray,vec3 a,vec3 b){
   vec3 inv=1./(ray+.0000001);
   vec3 p=(a-ro)*inv,h=(b-ro)*inv;
   vec3 lo=min(p,h),hi=max(p,h);
   return vec2(max(lo.x,max(lo.y,lo.z)),min(hi.x,min(hi.y,hi.z)));
 }
 // Project each air sample along the solar ray to the footprint atlas.
 // Divide the mipmapped height sum by its coverage to retain thin edges.
 float inShadow(vec3 p,bool dry){
   if(p.y>3.98)return 0.;
   vec2 st=p.xz-p.y*(keyLight.xz/keyLight.y);
   vec2 uv=dry?vec2((st.x-101.)/26.+.5,st.y/84.+.75):
               vec2(st.x/46.+.5,(st.y-40.)/54.+.25);
   if(abs(uv.x-.5)>.497||abs(uv.y-(dry?.75:.25))>.247)return 0.;
   vec2 rg=textureLod(peopleInSun,uv,1.37).rg;
   float gap=4.*rg.y/max(.025,rg.x)-p.y;
   return rg.x*smoothstep(.008,.168,gap);
 }
 void main(){
   vec3 eye=vec3((q-.5)*viewScale,-1.);
   vec3 ray=normalize(cameraBasis*eye);
   float d=texture2D(depthMap,q).r;
   float end=metres(d)*length(eye);
   vec2 runway=slab(vantage,ray,vec3(48.,-.05,-28.),vec3(154.,10.,29.));
   vec2 rail=slab(vantage,ray,vec3(-65.,-.06,23.),vec3(66.,5.4,47.));
   bool dry=runway.x<runway.y&&runway.y>.05&&runway.x<end;
   bool wet=rail.x<rail.y&&rail.y>.05&&rail.x<end;
   if(!dry&&!wet){gl_FragColor=vec4(0.);return;}
   vec2 segment=dry?runway:rail;
   if(wet&&max(.04,rail.x)<max(.04,runway.x)){segment=rail;dry=false;}
   float near=max(.065,segment.x),far=min(end,segment.y);
   if(near>=far){gl_FragColor=vec4(0.);return;}
   float cosAngle=clamp(dot(keyLight,ray),0.,1.);
   float rim=cosAngle*cosAngle*cosAngle;
   float jitter=fract(stagger+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   vec3 color=vec3(0.);
   float through=1.,time=movieTime;
   // Quadratic sample spacing puts more samples close to the operator.
   // Nearer surfaces truncate the ray. Spend the full budget on the long
   // path to the horizon, where several layers of the cloud overlap.
   int steps=dry?${detail?"58":"int(min(31.,6.35+3.32*sqrt(far-near)))"}:${detail?28:15};
   float prior=near;
   for(int i=0;i<${detail?58:31};i++){
     if(i>=steps||through<.029)break;
     float u=float(i+1)/float(steps);
     float next=mix(near,far,u*(.31+.69*u));
     float ds=next-prior;
     float along=mix(prior,next,jitter);
     prior=next;
     vec3 point=vantage+ray*along;
     vec4 flow=textureLod(parcels,(point.xz+vec2(459.25,84.))/vec2(740.,168.),0.);
     float age=(time-flow.x)/flow.a;
     if(age<-.22||age>5.31)continue;
     float drift=max(0.,age);
     float strength=flow.g;
     float transport=(1.-exp(-drift*1.07))*10.2*strength;
     vec3 wind=vec3(-cos(flow.z),.23,sin(flow.z));
     vec3 advected=point-wind*transport;
     advected.x+=drift*2.52;
     // Separated flow behind the turnout. The local deficit follows
     // shoulder height, then falls away into the turbulent return flow.
     float deficit=0.,scuff=0.;
     if(dry&&abs(point.x-99.)<6.3&&point.y<2.34&&abs(point.z)<7.48){
       for(int s=0;s<5;s++){
         vec4 body=observers[s];
         vec2 d=point.xz-body.xy;
         float lee=dot(d,wind.xz);
         if(lee<-.42||lee>3.85||point.y>body.z+.18)continue;
         float high=smoothstep(.0,.51,point.y);
         float edge=(.128+.163*high)+.116*max(.0,lee);
         float crossFlow=dot(d,vec2(-wind.z,wind.x));
         float wave=.144*sin(3.8*lee-9.1*time+5.*point.y)*max(.0,lee);
         float side=(crossFlow-wave)/edge;
         float cover=smoothstep(-.39,.09,lee)*(1.-smoothstep(.16,3.6,lee))*
                     (1.-smoothstep(body.z-.24,body.z+.168,point.y));
         float block=cover*(1.-smoothstep(.12,1.38,abs(side)));
         deficit=max(deficit,block);
         advected.z-=.42*block*side;
         advected.y+=.16*side*block*sin(13.*time-lee*3.);
       }
       if(point.y<.63){
          // Ankle-high puff on the exact heel strike, carried downwind.
          for(int k=0;k<4;k++){
             vec4 stepDown=stepsDown[k];
             float t=time-stepDown.z;
             if(t<=0.||t>.82)continue;
             vec2 axis=point.xz-stepDown.xy-wind.xz*t*(1.09+2.86*strength*t);
             float width=.148+.43*t;
             float a=point.y/(.033+.48*t);
             float puff=exp(-dot(axis,axis)/(width*width)-a*a*1.22);
             scuff+=puff*stepDown.w*6.8*smoothstep(.0,.054,t)*(1.-smoothstep(.037,.742,t));
          }
       }
     }
     // A shear layer near the surface curls the lifted material into rolls.
     float roll=1.76*advected.x+.68*advected.z-2.7*drift;
     float flatten=exp(-max(point.y,0.)*.68);
     advected.x+=.316*sin(roll+point.y*2.3)*flatten;
     advected.y+=.41*cos(roll-.83*point.y)*flatten+.165*sin(advected.z*1.97-4.1*drift);
     vec3 uvw=advected*.068+vec3(.01,.022,.016)*time;
     vec2 warp=textureLod(density,uvw,0.).rg;
     float front=age+(warp.y-.52)*.53-.076;
     float envelope=smoothstep(-.046,.49,front)*(1.-smoothstep(.48,3.78,front))*exp(-.52*max(.0,age-.66));
     float h=point.y;
     float H=(.29+2.75*(1.-exp(-1.77*drift)))*(dry?1.:.61)*(.62+1.08*warp.g);
     float cloud=1.-smoothstep(.012,H*1.64,h);
     float radial=dry?abs(point.z):abs(point.z-32.-min(9.,transport*.94))*1.61;
     float span=(1.-smoothstep(4.+drift*2.,25.,radial));
     float field=dry?smoothstep(49.,62.,point.x)*(1.-smoothstep(119.,151.,point.x)):
             smoothstep(-64.,-37.,point.x)*(1.-smoothstep(44.,65.,point.x));
     float source=dry?(.061+.187*exp(-pow(abs(point.x-102.)*.069,2.))):.037;
     source*=min(1.,strength*1.24)*field*span*envelope*cloud;
     source=source*(1.-.632*deficit)+scuff*(.34+.79*warp.y);
     if(source<.0001)continue;
     vec3 eddy=vec3(warp.g,warp.r,1.-warp.r)-.5;
     vec3 A=advected*.253+eddy*.49+vec3(.061,-.038,-.017)*time;
     vec2 grain=textureLod(density,A,min(2.,along*.012)).rg;
     float balls=.453*warp.r+.297*grain.g+.25*grain.r;
     float fine=textureLod(density,A*2.83+eddy,min(2.,along*.023)).r;
     float curl=sin(roll*2.+6.*grain.g-1.97*time);
     float n=.78*balls+.22*fine;
     float densityHere=smoothstep(.314,.721,n+.037*curl);
     float mass=source*(.018+3.17*pow(densityHere,2.27));
     // Estimate the upstream optical thickness towards the low sun. Short
     // steps self-shadow the curls, wide steps cover the bulk of the cloud.
     float thickness=.37*mass;
     for(int k=0;k<3;k++){
         float stride=k==0?.61:k==1?1.98:4.86;
         vec2 upstream=textureLod(density,uvw+keyLight*(stride*.068),.0).rg;
         vec2 curlUp=textureLod(density,A+keyLight*(stride*.253),float(k)*.525).rg;
         float w=.484*upstream.r+.294*curlUp.g+.222*curlUp.r;
         float scattered=smoothstep(.307,.721,w);
         float thinning=1.-smoothstep(.17,H*1.66,h+stride*keyLight.y);
         thickness+=source*thinning*scattered*scattered*(k==0?2.05:k==1?4.21:7.31);
     }
     float edge=clamp(.68+.32*h/max(.23,H)+1.26*(warp.g-.51)+.45*(fine-.5)-.35*mass,.2,1.27);
     float occluded=inShadow(point,dry);
     float sun=exp(-thickness*1.34)*edge*(1.-.864*occluded);
     vec3 ambient=mix(vec3(.073,.053,.048),vec3(.19,.169,.155),clamp(h*.368,0.,1.));
     vec3 light=ambient+vec3(1.16,.77,.408)*sun;
     light+=vec3(1.,.511,.235)*rim*(.64+.53*warp.g)*(.27+.84*sun);
     if(!dry)light=mix(light,vec3(.391,.367,.342),.5);
     light*=1.-.111*occluded;
     float absorbed=1.-exp(-ds*mass);
     color+=light*through*absorbed;
     through*=1.-absorbed;
   }
   gl_FragColor=vec4(color,1.-through);
 }`);
 // Opaque depths distinguish a nearby sleeve from the cloud behind it.
 // Resolve interleaved samples on each surface within the current frame
 // so a quick pan leaves no trace of the last frame in the moving air.
 const full=march(true),live=movie?null:march(false);
 const soft=movie?null:rt.clone();
 const resolve=movie?null:make(`
 ${depthMetric}
 uniform sampler2D depthMap,rawAir;
 void main(){
   vec2 pixelSize=1./vec2(textureSize(rawAir,0));
   float center=min(42.,metres(textureLod(depthMap,q,0.).r));
   float sum=0.;
   vec4 light=vec4(0.);
   for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
     vec2 index=vec2(i,j),uv=q+index*pixelSize;
     float end=min(42.,metres(textureLod(depthMap,uv,0.).r));
     float gap=(center-end)/(.075+.084*center);
     float w=1./((1.+gap*gap*3.7)*(1.+.58*dot(index,index)));
     sum+=w;
     light+=w*textureLod(rawAir,uv,0.);
   }
   gl_FragColor=light/sum;
 }`);
 uniforms.rawAir={value:rt.texture};
 let detail=movie;
 return {
   resize:(w,h,photo=false)=>{
     // Maintain a similar sample count in portrait and landscape. A still
     // photograph uses the same full resolution march as a film exposure.
     detail=movie||photo;
     const density=detail?.57:Math.min(.45,Math.sqrt(93400/(w*h)));
     rt.setSize(Math.ceil(w*density),Math.ceil(h*density));
     if(!detail)soft.setSize(rt.width,rt.height);
     args.air.value=detail?rt.texture:soft.texture;
   },
   render:(paint,camera,t)=>{
     const active=show&&t>5.63&&t<14.04;
     args.airOn.value=active?1:0;
     if(!active)return;
     contacts.sample(t);args.movieTime.value=t;
     args.cameraBasis.value.setFromMatrix4(camera.matrixWorld);
     args.vantage.value.copy(camera.position);
     paint(detail?full:live,rt);
     if(!detail)paint(resolve,soft);
   }
 };
}
