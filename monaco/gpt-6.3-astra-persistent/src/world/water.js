import * as T from 'three'
import {vec} from './mesh.js'
import {sunDir} from './lighting.js'
export function sea(scene,maps,fleetShadow){
 const time={value:0},reflections=new T.WebGLRenderTarget(640,360,{type:T.HalfFloatType,depthBuffer:true,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const mirrorCam=new T.PerspectiveCamera()
 mirrorCam.layers.enable(2)
 const projection=new T.Matrix4(),uvProject=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
 const mtl=new T.ShaderMaterial({
 uniforms:{t:time,fleetShadow:{value:fleetShadow},solar:{value:sunDir},map:{value:maps.noise},mirror:{value:reflections.texture},transform:{value:projection},hasReflection:{value:0}},
 vertexShader:`
 uniform float t;
 uniform mat4 transform; varying vec3 world; varying vec4 reflected;
 void main(){
   vec4 p=modelMatrix*vec4(position,1.);
   p.y+=.0418*sin(dot(p.xz,vec2(.598,.409))-1.46*t)+.02*cos(dot(p.xz,vec2(.343,-.655))-1.97*t);
   world=p.xyz;
   reflected=transform*p;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`,
 fragmentShader:`
 uniform float t;uniform vec3 solar;uniform sampler2D map;uniform sampler2D mirror;uniform sampler2D fleetShadow;uniform float hasReflection;
 varying vec3 world;varying vec4 reflected;
 void main(){
  vec3 delta=cameraPosition-world;
  float dist=length(delta);vec3 V=normalize(delta);
  vec2 p=world.xz;
  // Wind waves, their oblique reflection off the breakwater and small
  // wind-driven facets. The long wave slopes are the analytic derivatives
  // of the mesh displacements. Capillary components are texture filtered.
  vec2 fetch=vec2(dot(p,vec2(.851,.526)),dot(p,vec2(-.526,.851)));
  vec2 chop=texture2D(map,fetch*vec2(.0017,.00098)+vec2(-.0011,.00072)*t).gb-.5;
  vec2 n1=texture2D(map,fetch*vec2(.0079,.00327)+vec2(-.0027,-.0015)*t+chop*.004).gb-.5;
  vec2 n2=texture2D(map,p*vec2(.024,.011)+vec2(-.0052,.0021)*t+n1*.004).gb-.5;
  vec2 n3=texture2D(map,fetch*vec2(.071,.039)+vec2(-.009,.002)*t+n1*.004).gb-.5;
  vec2 n4=texture2D(map,p*vec2(.218,.157)+vec2(.015,-.012)*t).gb-.5;
  float a=dot(p,vec2(.598,.409))-1.46*t,b=dot(p,vec2(.343,-.655))-1.97*t;
  vec2 swell=cos(a)*vec2(.025,.0171)-sin(b)*vec2(.00684,-.01313);
  vec2 wind=chop*.178+n1*.259+n3*.172;
  vec2 slope=swell+mat2(.851,.526,-.526,.851)*wind+n2*.224+n4*.091;
  vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
  float e=clamp(dot(V,N),0.,1.);
  float F=.022+.978*pow(1.-e,5.);
  vec3 R=reflect(-V,N);

  // The sandy, shallow side of the quay scatters green. In the channel,
  // light takes a much longer path through the upper layer of blue water.
  vec4 lower=texture2D(map,fetch*.00051+vec2(.00024,.00037)*t);
  float depth=clamp(.064+smoothstep(76.,349.,p.x)*.663+.225*smoothstep(-135.,186.,p.y)+.14*chop.x+.11*lower.r,.0,1.);
  vec2 shadowUV=(p+vec2(0.,288.)+slope*.89+n2*.255)/vec2(1024.,768.);
  float hull=texture2D(fleetShadow,shadowUV).r;
  float ridges=.89+.38*chop.y-.16*chop.x+.127*lower.r+.107*sin(a+b);
  vec3 base=mix(vec3(.0068,.179,.252),vec3(.0041,.054,.146),depth)*ridges*mix(.174,1.,hull);
  base+=vec3(.006,.048,.063)*smoothstep(.081,.59,R.y)*hull;

  // Planar radiance is captured by a separate clipped camera, then projected
  // into the two axes of the reflected image. Distortion follows the actual
  // water normal and decays as the distant ripples become subpixel.
  vec3 reflectedSky=mix(vec3(.104,.227,.443),vec3(.052,.167,.432),smoothstep(-.018,.57,R.y));
  vec2 along=normalize(delta.xz+vec2(.0001,0.));
  vec2 perturb=vec2(dot(slope,vec2(-along.y,along.x)),dot(slope,along));
  vec2 uv=reflected.xy/max(.001,reflected.w)+perturb*vec2(.057,.26)*clamp(113./dist,.184,1.04);
  vec2 msk=smoothstep(vec2(.002),vec2(.04),uv)*smoothstep(vec2(0.),vec2(.035),1.-uv);
  float visible=msk.x*msk.y*step(.0,reflected.w)*hasReflection;
  vec3 projected=textureLod(mirror,clamp(uv,.0,1.),.373+smoothstep(134.,920.,dist)).rgb;
  vec3 refl=mix(reflectedSky,projected*vec3(.786,.87,1.),visible);
  refl*=vec3(.69,.848,1.03)*mix(.48,1.,hull);
  vec3 c=mix(base,refl,min(.769,F*.676+.081));

  // Narrow solar lobe and a field of moving highlights. Sunlight reflected
  // off the painted hulls reaches the ripples from a wider range of azimuths.
  float m=clamp(dot(R,solar),0.,1.);
  float sparkle=pow(m,1419.)*49.+pow(m,147.)*1.571+pow(m,11.)*.147;
  // Crossfade wave bands by their projected size. A glint should remain
  // narrow when the viewer moves down from the balcony or zooms into it.
  float pixel=min(length(dFdx(p)),length(dFdy(p)));
  vec2 rip=fetch+vec2(-.207,.094)*t;
  vec4 fine=textureLod(map,rip*vec2(.174,.093)+n1*.008,0.);
  vec4 middle=textureLod(map,rip*vec2(.042,.019)+n1*.005,0.);
  vec4 coarse=textureLod(map,rip*vec2(.0097,.0052)+chop*.004,0.);
  vec3 facets=smoothstep(vec3(.765),vec3(.968),vec3(fine.a,middle.r,coarse.a))*
              smoothstep(vec3(.473),vec3(.777),vec3(fine.b,middle.a,coarse.r)+.26*chop.x);
  float small=mix(facets.x,facets.y,smoothstep(.009,.063,pixel));
  float glitter=mix(small,facets.z,smoothstep(.077,.298,pixel));
  float fetchMask=.139+.861*smoothstep(-.319,.337,1.33*chop.x-.539*chop.y+.19*sin(a-.4*b));
  glitter*=(.17+.83*F)*(.416+1.18*m*m)*(1.-smoothstep(1391.,2297.,dist))*fetchMask;
  c+=hull*(vec3(1.,.946,.827)*sparkle+vec3(.842,.94,1.)*glitter*5.094);
  float haze=1.-exp(-dist*.000254);
  c=mix(c,vec3(.541,.702,1.078),haze*haze);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
 })
 // Concentrate real surface displacement around the marina, preserving
 // the far horizon without tessellating the whole 18.6 km square.
 const surface=new T.PlaneGeometry(2,2,136,116),verts=surface.attributes.position
 const stretch=(a,c,k)=>c*a+(9300-c)*Math.pow(a,k)
 for(let i=0;i<verts.count;i++){
   verts.setXYZ(i,294+stretch(verts.getX(i),263,15),-28+stretch(verts.getY(i),219,15),0)
 }
 const ocean=new T.Mesh(surface,mtl)
 ocean.rotation.x=-Math.PI/2;ocean.name='Mediterranean';scene.add(ocean)
 let stamp=-999
 const up=vec(),d=vec(),seaPlane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4()
 const lastDir=new T.Quaternion()
 function clipReflection(){
    // In the reflected view, replace the near plane with the water surface.
    // This discards foundations and the submerged part of every hull before
    // they can occlude any reflected light. See Lengyel, Oblique View Frustum.
    seaPlane.setComponents(0,1,0,.028).applyMatrix4(mirrorCam.matrixWorldInverse)
    clip.set(...seaPlane.normal,seaPlane.constant)
    const p=mirrorCam.projectionMatrix.elements
    q.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14])
    const dist=clip.dot(q)
    if(dist<=.001)return false
    clip.multiplyScalar(2/dist)
    p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w
    mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert()
    return true
 }
 return {ocean,update(t){time.value=t},
   reflect(renderer,camera,t,force=false){
    if(camera.position.y<.045)return
    if(Math.abs(t-stamp)<.134&&!force&&Math.abs(lastDir.dot(camera.quaternion))>.996)return
    lastDir.copy(camera.quaternion)
    stamp=t
    mirrorCam.position.copy(camera.position);mirrorCam.position.y*=-1
    up.set(0,1,0).applyQuaternion(camera.quaternion);up.y*=-1
    mirrorCam.up.copy(up)
    camera.getWorldDirection(d);d.y*=-1;mirrorCam.lookAt(d.add(mirrorCam.position))
    mirrorCam.fov=camera.fov;mirrorCam.aspect=camera.aspect;mirrorCam.near=.12;mirrorCam.far=3850
    mirrorCam.updateProjectionMatrix();mirrorCam.updateMatrixWorld()
    projection.copy(uvProject).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse)
    if(!clipReflection()){mtl.uniforms.hasReflection.value=0;return}
    ocean.visible=false
    const target=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate=false
    renderer.setRenderTarget(reflections);renderer.state.buffers.depth.setMask(true);renderer.render(scene,mirrorCam)
    renderer.setRenderTarget(target);renderer.shadowMap.autoUpdate=shadows
    ocean.visible=true;mtl.uniforms.hasReflection.value=1
   }}
}
