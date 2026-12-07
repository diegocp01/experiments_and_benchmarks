import * as T from './vendor/three.module.min.js';

// Integrate light scattered by dust along a view ray inside a short, elliptical headlight beam.
const length=3.35;
const shape=new T.BoxGeometry(length,1.13,1.39).translate(length/2,-.18,0);
const beam=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
    varying vec3 eye,local;
    void main(){
      local=position;
      eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec3 eye,local;
    void main(){
      vec3 ray=normalize(local-eye);
      vec3 lo=(vec3(.001,-.745,-.695)-eye)/ray,hi=(vec3(3.349,.385,.695)-eye)/ray;
      vec3 mins=min(lo,hi), maxs=max(lo,hi);
      float front=max(0.,max(mins.x,max(mins.y,mins.z))),back=min(maxs.x,min(maxs.y,maxs.z));
      if(back<=front)discard;
      float stepSize=(back-front)/13., density=0.;
      for(int i=0;i<13;i++){
        vec3 p=eye+ray*(front+(float(i)+.5)*stepSize);
        float s=p.x/3.35;
        vec2 off=vec2((p.y+.103*p.x)/(.026+.094*p.x),p.z/(.052+.174*p.x));
        float fall=exp(-2.2*dot(off,off))*pow(max(0.,1.-s),2.);
        density+=fall*stepSize*smoothstep(-.47,-.40,p.y);
      }
      gl_FragColor=vec4(.59,.82,.99,min(.25,density*.21));
    }`
});
export function fitHeadlights(car){
  const pair=new T.Group();
  for(const side of [-1,1]){
    const m=new T.Mesh(shape,beam);m.position.set(1.495,.478,.405*side);m.rotation.y=side*-.036;
    m.renderOrder=4;pair.add(m);
  }
  car.add(pair);return pair;
}

// Dust is visible in the high bays directly over the work, fading before the deck.
export function highBayHaze(scene){
  const shape=new T.BoxGeometry(2.65,3.22,2.65).translate(0,-1.61,0);
  const haze=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:beam.vertexShader,
    fragmentShader:`
      varying vec3 eye,local;
      void main(){
        vec3 ray=normalize(local-eye);
        vec3 l=(vec3(-1.325,-3.22,-1.325)-eye)/ray,h=(vec3(1.325,0.,1.325)-eye)/ray;
        vec3 mn=min(l,h),mx=max(l,h);
        float start=max(0.,max(mn.x,max(mn.y,mn.z))),end=min(mx.x,min(mx.y,mx.z));
        if(end<=start)discard;
        float stepSize=(end-start)/11., f=0.;
        for(int i=0;i<11;i++){
          vec3 p=eye+ray*(start+(float(i)+.5)*stepSize);
          float t=clamp(-p.y/3.22,0.,1.);
          vec2 off=p.xz/(.13+.92*t);
          f+=stepSize*exp(-2.65*dot(off,off))*pow(1.-t,.8)*smoothstep(0.,.055,t);
        }
        gl_FragColor=vec4(.32,.51,.61,min(.12,f*.043));
      }`
  });
  const lamps=[];scene.traverse(o=>{if(o.isSpotLight&&o.position.y>6)lamps.push(o);});
  for(const source of lamps){
    const light=new T.Mesh(shape,haze);light.position.copy(source.position);light.position.y-=.10;
    const down=new T.Vector3(0,-1,0),to=source.target.position.clone().sub(source.position).normalize();
    light.quaternion.setFromUnitVectors(down,to);light.renderOrder=2;scene.add(light);
  }
}
