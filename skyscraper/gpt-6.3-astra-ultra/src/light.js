import * as T from 'three'
import {smooth,clamp,lerp,TAU,PI,grainMap} from './common.js'

export function lighting(scene,renderer,sky,quality) {
  const sun=new T.DirectionalLight(0xffffff,3.3)
  const hemi=new T.HemisphereLight(0xe6f1ff,0xc9bba9,1.6)
  const rim=new T.DirectionalLight(0x93c6ff,.32)
  const work=new T.PointLight(0xffd597,0,44,1.6)
  const deckLight=new T.PointLight(0xffc780,0,30,1.65)
  const siteLight=new T.PointLight(0xffce8b,0,52,1.8)
  scene.add(sun,sun.target,hemi,rim,work,siteLight,deckLight)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const extent=quality?4096:2048
  sun.shadow.mapSize.set(extent,extent)
  sun.shadow.normalBias=.047
  sun.shadow.bias=-.00009
  sun.shadow.camera.near=20;sun.shadow.camera.far=390
  sun.castShadow=true
  const midday=new T.Color(0xfff0d7), gold=new T.Color(0xff944f), moon=new T.Color(0x95bdff)
  const dome=new T.Color(0xdaebff), dusk=new T.Color(0xffd3bc), cool=new T.Color(0x719bdf)
  const bounce=new T.Color(0xd5caba), blue=new T.Color(0x6e7da3)
  const lightDirection=sky.sunVec.value
  return function(t,height,frameY) {
    const a=TAU*(t/6+.163), altitude=Math.sin(a)
    const night=1-smooth(altitude,-.89,-.23)
    const amber=(1-smooth(Math.abs(altitude+.09),.03,.65))*(1-night)
    const azimuth=a-1.08
    const lat=.25+Math.max(.12,altitude)*.76+night*.42
    lightDirection.set(Math.cos(lat)*Math.sin(azimuth),Math.sin(lat),Math.cos(lat)*Math.cos(azimuth))
    Object.assign(sky.night,{value:night}); sky.amber.value=amber; sky.clockTime.value=t
    sun.position.copy(lightDirection).multiplyScalar(207)
    let target=Math.max(0,height*.51-3)
    sun.position.y+=target;sun.target.position.y=target
    const w=Math.max(51,Math.sqrt((target+21)**2+41**2))
    Object.assign(sun.shadow.camera,{top:w,bottom:-w,left:-w,right:w})
    sun.shadow.camera.updateProjectionMatrix()
    sun.color.copy(midday).lerp(gold,amber).lerp(moon,night)
    sun.intensity=lerp(3.9+.42*altitude,1.29,night)
    hemi.color.copy(dome).lerp(dusk,amber*.37).lerp(cool,night)
    hemi.groundColor.copy(bounce).lerp(blue,night)
    hemi.intensity=lerp(1.68-.45*amber,1.3,night)
    rim.position.set(-lightDirection.x,.32,-lightDirection.z)
    rim.intensity=.54+night*.25
    work.position.set(-6,height+5.3,8)
    work.intensity=night*124*(1-smooth(t,46,49))
    deckLight.position.set(6,frameY-4,12)
    deckLight.intensity=night*96*smooth(t,18,23)*(1-smooth(t,45,48))
    siteLight.position.set(9,10,17)
    siteLight.intensity=night*163
    return night
  }
}

// Resolve linear HDR with contact shadows, soft lens glow, film curve and studio backdrop.
export function compositor(renderer,scene,camera,sky,quality){
  const float=renderer.extensions.has('EXT_color_buffer_float')
  const buffers=new T.WebGLRenderTarget(2,2,{
    type:float?T.HalfFloatType:T.UnsignedByteType,
    minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,
    depthTexture:new T.DepthTexture(2,2,T.UnsignedIntType),
    samples:quality?4:2
  })
  const output=new T.Scene(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const params={...sky, beauty:{value:buffers.texture},zbuf:{value:buffers.depthTexture},
    res:{value:new T.Vector2()}, planes:{value:new T.Vector2()}, cloudMap:{value:grainMap(994)},fov:{value:0}}
  const filter=new T.ShaderMaterial({
    uniforms:params,depthTest:false, depthWrite:false,
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D beauty,zbuf,cloudMap;
      uniform vec2 planes,res;
      uniform float night,amber,clockTime,fov;
      float depth(vec2 p) {
        float d=texture2D(zbuf,p).x;
        return planes.x*planes.y/(planes.y-d*(planes.y-planes.x));
      }
      vec3 positionAt(vec2 uv){
        float z=depth(uv);
        return vec3((uv-.5)*res/res.y*2.*fov,-1.)*z;
      }
      float grain(vec2 p) {
        return fract(52.982*fract(.06711056*p.x+.00583715*p.y));
      }
      float occlusion(vec2 p,vec3 pos,vec3 norm,float rand) {
        float ao=0.;
        float radius=clamp(1.85*res.y/(-2.*pos.z*fov),4.,46.);
        vec2 seed=vec2(cos(rand*6.28),sin(rand*6.28));
        for(int i=0;i<14;i++){
          float s=(float(i)+.5)/14.;
          vec2 d=seed*(1.18+s*s*radius)/res;
          vec3 delta=positionAt(p+d)-pos;
          float len=length(delta);
          ao+=max(0.,dot(norm,delta)/(len+.004)-.11)*(1.-smoothstep(.15,2.52,len));
          seed=mat2(-.73737,-.67549,.67549,-.73737)*seed;
        }
        return 1.-min(.53,ao*.109);
      }
      vec3 film(vec3 x) {
        x*=.86;
        return clamp((x*(2.12*x+.115))/(x*(2.16*x+.79)+.16),0.,1.);
      }
      void main(){
        vec2 uv=vUv, q=(uv-.5)*vec2(res.x/res.y,1.);
        float n=grain(gl_FragCoord.xy);
        float altitude=uv.y;
        float skyNoise=texture2D(cloudMap,uv*vec2(.6,1.)+vec2(.017*clockTime,0.)).r;
        float backlight=exp(-2.85*dot(q,q));
        vec3 air=mix(vec3(.009,.016,.030),vec3(.0029,.006,.015),night);
        air+=mix(vec3(.029,.060,.082),vec3(.010,.023,.055),night)*backlight*(.71+.4*skyNoise);
        air+=amber*vec3(.074,.028,.007)*backlight*(1.3-altitude);
        air*=.55+.46*altitude;
        vec4 col=texture2D(beauty,uv);
        vec3 pos=positionAt(uv);
        vec3 N=normalize(cross(dFdx(pos),dFdy(pos)));
        float ao=1.;
        if(col.a>.99 && pos.z> -planes.y+.1)ao=occlusion(uv,pos,N,n);
        vec3 c=col.rgb*ao;
        vec3 small=textureLod(beauty,uv,2.6).rgb;
        vec3 large=textureLod(beauty,uv,4.65).rgb;
        vec3 bloom=max(vec3(0.),small-.66)*.105+max(large-.34,vec3(0.))*.073;
        c=c+(1.-col.a)*air+bloom*(1.+.66*night);
        c*=1.-min(.64,dot(q,q)*.47);
        c=film(c)*vec3(1.015,1.,.989);
        c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.065);
        gl_FragColor=vec4(max(vec3(0.),c),1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(n-.5)*(.009+.018*(1.-col.a));
      }`
  })
  output.add(new T.Mesh(new T.PlaneGeometry(2,2),filter))
  return ()=>{
    renderer.getDrawingBufferSize(params.res.value)
    buffers.setSize(params.res.value.x,params.res.value.y)
    params.planes.value.set(camera.near,camera.far)
    params.fov.value=Math.tan(camera.fov*PI/360)
    renderer.setRenderTarget(buffers)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(output,quadCam)
  }
}
