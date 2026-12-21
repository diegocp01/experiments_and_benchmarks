import * as T from 'three';
import skyURL from '../../public/world/radiance.jpg';
import billowURL from '../../public/world/billows.jpg';
import waveURL from '../../public/world/fetch.jpg';
import volumeURL from '../../public/world/marine.bin';

export const sun = new T.Vector3(.851, .142, -.94).normalize();
export function texture(url, waiting, wrap=true, aniso=1){
  const loader=new T.TextureLoader();
  let resolve,reject;
  waiting.push(new Promise((r,j)=>{resolve=r;reject=j;}));
  const result=loader.load(url,resolve,undefined,reject);
  result.flipY=false;
  result.wrapS=result.wrapT=wrap?T.RepeatWrapping:T.ClampToEdgeWrapping;
  result.anisotropy=aniso;
  return result;
}
export async function binary(data){
  // Data URLs are bundled into the offline page. Avoid a fetch() here so the
  // same route works under file:// even if networking is completely disabled.
  const raw=atob(data.slice(data.indexOf(',')+1));
  const buf=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)buf[i]=raw.charCodeAt(i);
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export const output=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
export const air=`
uniform vec3 sunVector;
uniform sampler2D front;
uniform sampler2D radiance;
uniform float hour;
float sat(float a){return clamp(a,0.,1.);}
float sq(float x){return x*x;}
vec3 clearSky(vec3 direction){
  float el=asin(clamp(direction.y,0.,1.))*.63661977;
  float align=.9321/(1.-asin(sunVector.y)*.63661977);
  float alt=clamp((1.-el)*align,0.,.9999);
  float az=.5999+(atan(direction.z,direction.x)-atan(sunVector.z,sunVector.x))*.15915494;
  // atan wraps at the dateline. Its implicit derivative jumps a full
  // panorama there and would create a vertical stripe in sky and sea.
  vec2 grad=vec2(dFdx(az),dFdy(az));
  grad-=round(grad);
  vec3 rad=textureGrad(radiance,vec2(az,alt),vec2(grad.x,dFdx(alt)),vec2(grad.y,dFdy(alt))).rgb;
  return exp2(rad*9.1-3.1);
}
vec3 inscatter(vec3 dr){
  float glow=sat(dot(dr,sunVector));
  float heat=pow(glow,5.);
  return mix(vec3(.731,.624,.564),vec3(1.142,.549,.298),heat)+vec3(1.27,.456,.143)*pow(glow,46.);
}
vec3 haze(vec3 color, vec3 world){
  vec3 ray=world-cameraPosition;
  float d=length(ray);
  vec3 dr=ray/max(.001,d);
  float earth=smoothstep(15500.,20500.,d);
  float height=clamp((world.y+cameraPosition.y)*.00071,0.,.64);
  float tau=(d*.000089+sat(d*.00042)*.032)*(1.-height);
  tau+=smoothstep(240.,3200.,d)*.043*(1.-smoothstep(24.,155.,world.y));
  vec3 trans=exp(-tau*vec3(.912,1.,1.1))*(1.-earth);
  return mix(mix(vec3(.303,.331,.405),inscatter(dr)*.618,pow(sat(dot(dr,sunVector)),3.)),color,trans);
}
`;

export function atmosphere(scene, waiting){
  const radiance=texture(skyURL,waiting,false);
  radiance.wrapS=T.RepeatWrapping;
  const volume=new T.Data3DTexture(null,80,80,80);
  volume.format=T.RGFormat;
  volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping;
  volume.minFilter=volume.magFilter=T.LinearFilter;
  waiting.push(binary(volumeURL).then(data=>{
    const raw=new Uint8Array(data);
    if(raw.length===80*80*80){
      const channels=new Uint8Array(2*raw.length);
      for(let j=0;j<raw.length;j++){
        channels[2*j]=(raw[j]&15)*17;
        channels[2*j+1]=(raw[j]>>4)*17;
      }
      volume.image.data=channels;
    }else volume.image.data=raw;
    volume.needsUpdate=true;
  }));
  const shared={
    sunVector:{value:sun}, hour:{value:0}, front:{value:texture(billowURL,waiting)},
    fetchMap:{value:texture(waveURL,waiting)}, radiance:{value:radiance},
    marine:{value:volume}
  };
  const sphere=new T.Mesh(new T.SphereGeometry(1,48,32),new T.ShaderMaterial({
    side:T.BackSide,uniforms:shared,depthWrite:false,depthTest:true,
    vertexShader:`
      varying vec3 skyRay;
      void main(){
        skyRay=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        #ifdef USE_REVERSED_DEPTH_BUFFER
          gl_Position=vec4(p.xy,0.,p.w);
        #else
          gl_Position=p.xyww;
        #endif
      }`,
    fragmentShader:air+`
      varying vec3 skyRay;
      uniform highp sampler3D marine;
      // Scattered altocumulus above the marine inversion. The sky ray is
      // projected onto two ranges so their wind and parallax are distinct.
      float horizon(inout vec3 sky, vec3 ray, float mu){
        if(ray.y>.295||ray.y<-.016)return 0.;
        vec3 airMass=(cameraPosition+vec3(5.71*hour,0.,.72*hour))*.000044;
        vec3 p=vec3(ray.x,ray.y*3.56,ray.z)*1.145+airMass+vec3(.4,-.37,.221);
        vec2 cloud=texture(marine,p).rg;
        vec2 lace=texture(marine,p*2.96+airMass*1.61).rg;
        vec2 bank=texture(marine,vec3(p.x,p.y*1.86,p.z)*1.37+vec3(.32,.185,-.09)).rg;
        vec3 shred=texture2D(front,vec2(2.12*ray.x-1.96*ray.z,ray.y*7.+ray.z*.41)+airMass.xy).rgb;
        float elevation=ray.y+.022*(lace.r-.5)+.009*(shred.b-.5);
        float stratus=smoothstep(-.019,.014,elevation)*(1.-smoothstep(.038,.083,elevation));
        float coverage=(1.-smoothstep(.113,.286,elevation))*smoothstep(.018,.065,elevation);
        float density=.61*cloud.r+.26*lace.r+.13*shred.g+.22*(shred.b-.5);
        float optical=coverage*smoothstep(.428,.696,density);
        float veil=stratus*smoothstep(.328,.686,.71*bank.r+.29*cloud.r+.18*(shred.b-.5));
        optical=max(optical,veil*.82);
        float transmit=mix(cloud.g*.72+lace.g*.28,bank.g,veil);
        float warm=pow(mu,3.);
        float corona=pow(mu,42.);
        // The inversion is dark where the long solar path crosses a bank.
        // Thin edges transmit the warm light grazing the top of each cell.
        float rim=smoothstep(.34,.62,.69*transmit+.34*lace.g+.47*(.63-density)+.14*shred.g);
        vec3 shade=mix(vec3(.081,.104,.174),vec3(.258,.124,.094),warm);
        vec3 light=mix(vec3(1.36,.672,.352),vec3(2.47,1.124,.42),warm);
        vec3 sunlit=mix(shade,light,smoothstep(.082,.646,transmit+.137*(shred.g-.52)));
        sunlit+=vec3(1.87,.77,.25)*corona*(.201+1.13*transmit);
        float lip=smoothstep(.29,.486,density)*(1.-smoothstep(.486,.64,density));
        sunlit+=vec3(1.68,.739,.214)*lip*(warm+.314)*(.332+rim*.97);
        float opacity=optical*(.823-.197*corona);
        sky=mix(sky,sunlit,opacity);
        return optical;
      }
      void main(){
        vec3 dr=normalize(skyRay);
        float mu=sat(dot(dr,sunVector));
        float low=1.-smoothstep(.011,.32,dr.y);
        float warm=pow(mu,5.);
        vec3 sky=clearSky(dr);
        // Filmic exposure rolls from cooler zenith to peach aerosol scattering.
        sky*=mix(vec3(.172,.304,.487),vec3(.78,.376,.203),low);
        float stratum=smoothstep(.026,.23,dr.y);
        vec3 clearBlue=mix(vec3(.278,.398,.598),vec3(.065,.165,.341),smoothstep(.098,.54,dr.y));
        sky=mix(sky,clearBlue,(1.-pow(mu,20.))*.42*stratum);
        float d=max(.024,dr.y+.012);
        vec2 a=(dr.xz*.146/d)+cameraPosition.xz*.000039+vec2(hour*.00043,0.);
        vec3 cells=texture2D(front,a*vec2(.69,1.72)).rgb;
        vec3 detail=texture2D(front,a*vec2(1.74,2.1)+hour*.00013).rgb;
        float cloud=smoothstep(.539,.817,.44*cells.r+.24*cells.g+.24*cells.b+detail.b*.21);
        cloud*=.82*smoothstep(-.01,.092,dr.y)*(1.-smoothstep(.36,.71,dr.y));
        vec3 shade=mix(vec3(.194,.222,.29),vec3(1.05,.794,.651),sat(.6*detail.g+cells.b-.13));
        shade=mix(shade,shade*vec3(1.25,.95,.763),low);
        sky=mix(sky,shade*(.68+.77*warm),cloud);
        float rim=1.-smoothstep(-.008,.09,dr.y);
        sky=sky/(1.+max(sky.r-.857,0.)*.82);
        sky=mix(sky,inscatter(dr)*vec3(1.37,.934,.766),rim*.58);
        // Low-angle light scattering over the eastern hills. The cooler
        // Earth's shadow below this band keeps the shoreline legible.
        float dusk=smoothstep(.0,.066,dr.y)*(1.-smoothstep(.066,.205,dr.y));
        sky+=vec3(.346,.101,.016)*dusk*(1.-warm);
        float obscured=horizon(sky,dr,mu);
        float disk=length(dr-sunVector);
        vec3 bloom=vec3(1.,.376,.084)*(.917*exp(-disk*10.9)+3.13*exp(-disk*59.));
        bloom*=1.-.44*obscured;
        sky+=bloom;
        sky+=vec3(32.,22.,12.)*(1.-.54*obscured)*(1.-smoothstep(.0056,.0068,disk));
        if(dr.y<-.016)sky=mix(sky,vec3(.046,.064,.074),smoothstep(-.016,-.29,dr.y));
        gl_FragColor=vec4(sky,1.);
        ${output}
      }`
  }));
  sphere.frustumCulled=false;
  sphere.name='Western sky • solar aureole and wind-sheared cirrus';
  sphere.renderOrder=1000;
  scene.add(sphere);
  return shared;
}
