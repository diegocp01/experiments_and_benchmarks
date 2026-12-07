import * as T from './vendor/three.module.js';
import {texture,rng,mat,mineral} from './kit.js';

export function lightScene(scene,renderer) {
  const hemisphere=new T.HemisphereLight(0x90afcb,0x34414c,.27);scene.add(hemisphere);
  const key=new T.DirectionalLight(0xc3d6ea,1.08);key.position.set(-19,31,18);
  key.castShadow=true;
  const s=key.shadow;s.mapSize.set(2048,2048);Object.assign(s.camera,{left:-23,right:23,top:23,bottom:-22,near:.5,far:85});s.normalBias=.034;s.bias=-.00025;s.radius=3;
  scene.add(key);
  const rim=new T.DirectionalLight(0x92bbdf,1.52);rim.position.set(12,12,-15);scene.add(rim);
  const city=new T.DirectionalLight(0xffb488,.22);city.position.set(17,4,11);scene.add(city);
  function practical(x,y,z,toX,toZ,color,power,angle,shadows=true){
    const lamp=new T.SpotLight(color,power,shadows?8.5:4.5,angle,.82,2);
    lamp.position.set(x,y,z);lamp.target.position.set(toX,y-2.75,toZ);
    lamp.castShadow=shadows;
    if(shadows){
      lamp.shadow.mapSize.set(768,512);lamp.shadow.camera.near=.16;
      lamp.shadow.bias=-.00035;lamp.shadow.normalBias=.018;
    }
    scene.add(lamp,lamp.target);
  }
  practical(-6.71,9.40,.11,-6.08,.71,0xe0fffd,31,1.14);
  practical(6.64,9.84,-1.64,6.93,-.15,0xffb674,41,1.17,false);
  practical(-6.65,13.30,-1.04,-5.65,.22,0xc7eafb,42,1.28);
  practical(6.12,13.26,-1.75,6.9,.15,0xf6e4bf,39,1.25,false);
  practical(6.37,6.47,-.84,6.09,1.62,0xbce1ee,35,1.25);
  practical(-6.8,6.41,-.5,-6.10,.83,0xd7e8ef,31,1.18,false);
  practical(-2.29,2.81,8.04,-2.6,6.75,0xffc391,26,1.18,false);
  practical(7.73,2.81,7.72,7.42,6.94,0xf9d29f,25,1.23,false);
  // Warm street and rooftop work lights give glass, stainless steel, and wet asphalt distinct highlights.
  const streetlight=new T.PointLight(0xffc999,23,9,2);
  streetlight.position.set(13.68,7.5,1.75);scene.add(streetlight);
  const streetWest=new T.PointLight(0xbee4f6,22,9,2);
  streetWest.position.set(-14.16,7.5,1.82);scene.add(streetWest);
  const erLetterLight=new T.PointLight(0xf63d32,5.6,4.5,2);
  erLetterLight.position.set(-6.2,5.75,5.77);scene.add(erLetterLight);
  const padFlood=new T.SpotLight(0xd3e6ec,102,19,.91,.87,2);
  padFlood.position.set(3.68,16.14,-2.31);padFlood.target.position.set(-2.13,14.3,.31);scene.add(padFlood,padFlood.target);
  const env=texture(512,256,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#93a4b6');sky.addColorStop(.36,'#839baa');sky.addColorStop(.5,'#33434e');sky.addColorStop(.64,'#262d34');sky.addColorStop(1,'#1a2027');
    c.fillStyle=sky;c.fillRect(0,0,w,h);const r=rng(192);
    for(let j=0;j<63;j++){let x=r()*w,y=108+r()*32;c.fillStyle=j%4?'#a5bdc5':'#dfbb97';c.fillRect(x,y,r()*6+1,r()*10+1);}
    c.fillStyle='#d3e6f4';c.fillRect(97,34,52,18);c.fillStyle='#aecce0';c.fillRect(377,60,75,13);c.fillStyle='#dbc4a9';c.fillRect(285,108,34,6);
  });
  env.mapping=T.EquirectangularReflectionMapping;
  const pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.34;
  pmrem.dispose();env.dispose();
}

// A diffuse area-light approximation for the rooms, bounded by the slabs.
// It provides ceiling bounce and occlusion without light leaking through adjacent floors.
export function lightRooms(scene) {
  const visited=new Set();
  scene.traverse(o=>{
    const mats=Array.isArray(o.material)?o.material:[o.material];
    for(const m of mats) {
      if(!m?.isMeshStandardMaterial||visited.has(m)||m.userData.wet)continue;
      visited.add(m);
      const previous=m.onBeforeCompile;
      m.onBeforeCompile=function(shader,renderer) {
        previous.call(this,shader,renderer);
        shader.vertexShader='varying vec3 vRoomWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          vec4 roomPoint = vec4(transformed,1.);
          #ifdef USE_INSTANCING
            roomPoint=instanceMatrix*roomPoint;
          #endif
          vRoomWorld=(modelMatrix*roomPoint).xyz;
        `);
        shader.fragmentShader=`
          varying vec3 vRoomWorld;
          float roomFade(float d, float edge){return 1.0-smoothstep(0.0,edge,d);}
          float panelLux(vec3 p,vec3 n,vec3 at,vec2 halfWidth) {
            vec3 d=at-p;
            d.x=sign(d.x)*max(abs(d.x)-halfWidth.x,0.);
            d.z=sign(d.z)*max(abs(d.z)-halfWidth.y,0.);
            float dl=dot(d,d)+.52;
            return (max(dot(n,normalize(d+vec3(.0003))),0.)*.79+.21) * 4.3/(dl+2.2);
          }
        `+shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 pRoom=vRoomWorld;
          vec3 nRoom=inverseTransformDirection(normal,viewMatrix);
          float level=clamp(floor((pRoom.y+.01)/3.45),0.,3.);
          float hRoom=pRoom.y-level*3.45;
          float indoor=roomFade(max(abs(pRoom.x)-(level<.5?14.5:10.55),0.),.75)
             *roomFade(max(pRoom.z-(level<.5?10.:4.25),0.),1.1)
             *smoothstep(-5.12,-4.58,pRoom.z)*smoothstep(-.12,.04,pRoom.y)
             *(1.-smoothstep(3.08,3.43,hRoom));
          if(indoor>.001){
            vec3 localRoom=vec3(pRoom.x,hRoom,pRoom.z);
            vec3 lightColor=vec3(.80,1.05,1.18);
            if(level>1.5&&level<2.5)lightColor=mix(vec3(.74,1.17,1.19),vec3(1.65,1.00,.53),smoothstep(-.3,2.2,pRoom.x));
            if(level<.5)lightColor=vec3(1.08,.83,.60);
            if(level>2.5)lightColor=mix(vec3(.94,1.11,1.18),vec3(1.26,1.14,.89),smoothstep(-1.,9.,pRoom.x));
            float exposureRoom=level<.5?.19:.31;
            float lineX=clamp(floor((pRoom.x+12.5)/5.)*5.-10.,-10.,10.);
            float area=panelLux(localRoom,nRoom,vec3(lineX,3.02,level<.5?7.5:1.85),vec2(.88,.25));
            area+=panelLux(localRoom,nRoom,vec3(lineX,2.91,-2.4),vec2(.65,.62));
            if(level>1.5&&level<2.5&&pRoom.x<0.)area+=.48*panelLux(localRoom,nRoom,vec3(-6.3,2.56,.55),vec2(.48));
            outgoingLight+=diffuseColor.rgb*lightColor*(area+.09)*indoor*exposureRoom;
          }
          #include <opaque_fragment>
        `);
      };
      m.customProgramCacheKey=()=> 'night-shift-interior-v1';
      m.needsUpdate=true;
    }
  });
}

export function wetPavement() {
  const grain=mineral([67,74,78],119,42);
  const material=mat(0xabb3b8,.33,.32,{map:grain});
  material.userData.wet=true;
  const reflected={value:null},projection={value:new T.Matrix4()};
  material.onBeforeCompile=shader=>{
    shader.uniforms.uReflection=reflected;shader.uniforms.uMirrorPV=projection;
    shader.vertexShader='varying vec4 vReflection; varying vec3 vRoad; uniform mat4 uMirrorPV;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vRoad=(modelMatrix*vec4(transformed,1.)).xyz;
      vReflection=uMirrorPV*vec4(vRoad,1.);
    `);
    shader.fragmentShader='varying vec4 vReflection; varying vec3 vRoad; uniform sampler2D uReflection;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 gravel=texture2D(map,vRoad.xz*.54).rgb;
      diffuseColor.rgb*=gravel;
    `).replace('#include <opaque_fragment>',`
      vec2 rv=vReflection.xy/vReflection.w*.5+.5;
      float water=texture2D(map,vRoad.xz*vec2(.095,.133)).r;
      float wet=smoothstep(.039,.083,water);
      vec2 scatter=vec2(texture2D(map,vRoad.xz*.71).r,texture2D(map,vRoad.zx*.8+.2).r)-vec2(.058);
      rv+=scatter*.043;
      vec2 blur=vec2(.0019,.0028)*(1.32-.77*wet);
      vec3 reflectedRoad=texture2D(uReflection,rv).rgb*.32
       +(texture2D(uReflection,rv+blur).rgb+texture2D(uReflection,rv-blur).rgb
       +texture2D(uReflection,rv+vec2(blur.x,-blur.y)).rgb+texture2D(uReflection,rv+vec2(-blur.x,blur.y)).rgb)*.17;
      float fres=pow(1.-max(0.,dot(normalize(cameraPosition-vRoad),vec3(0.,1.,0.))),2.5);
      outgoingLight=mix(outgoingLight*.68,reflectedRoad,clamp(.13+wet*.30+fres*.45,0.,.77));
      #include <opaque_fragment>
    `);
  };
  return {material,reflected,projection};
}

export function mirrorSystem(roads,wet,renderer,scene) {
  const target=new T.WebGLRenderTarget(640,360,{type:T.HalfFloatType,depthBuffer:true});
  const camera=new T.PerspectiveCamera(),plane=new T.Plane(new T.Vector3(0,1,0),-3.455);
  const look=new T.Vector3(), clip=new T.Vector4(), q=new T.Vector4();
  wet.reflected.value=target.texture;
  return {
    size(w,h){const scale=Math.min(.62,900/w);target.setSize(Math.max(32,Math.round(w*scale)),Math.max(32,Math.round(h*scale)));},
    draw(source){
      camera.copy(source);camera.position.y=2*3.455-source.position.y;
      source.getWorldDirection(look);look.y=-look.y;look.add(camera.position);
      camera.up.set(0,-1,0);camera.lookAt(look);camera.rotateZ(Math.PI);
      camera.updateMatrixWorld(true);
      wet.projection.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      const cameraPlane=plane.clone().applyMatrix4(camera.matrixWorldInverse);
      clip.set(cameraPlane.normal.x,cameraPlane.normal.y,cameraPlane.normal.z,cameraPlane.constant);
      const e=camera.projectionMatrix.elements;
      q.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);clip.multiplyScalar(2/clip.dot(q));
      e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1.-.001;e[14]=clip.w;
      roads.forEach(o=>o.visible=false);
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);
      roads.forEach(o=>o.visible=true);
    },
  };
}
