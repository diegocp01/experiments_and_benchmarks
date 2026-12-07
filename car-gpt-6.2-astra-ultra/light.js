import * as T from './vendor/three.module.min.js';

export function lightFactory(renderer,scene){
  // A panoramic bank of softboxes gives the sheet metal coherent, curved reflections.
  const w=512,h=256,data=new Float32Array(w*h*4);
  const panels=[
    [-2.16,.46,.57,.17,[3.0,3.7,3.95]],[-.95,.22,.32,.085,[1.8,2.40,2.44]],
    [.75,.48,.91,.095,[4.2,4.5,4.6]],[2.52,.28,.23,.18,[2.8,1.72,1.01]],
    [-.42,1.05,.69,.18,[3.9,4.6,5.1]],[2.54,.94,.57,.065,[3.1,3.4,3.5]],
    [1.76,-.09,.065,.26,[1.1,1.5,1.6]],[-2.64,-.10,.05,.3,[1.3,1.45,1.4]]
  ];
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=(i+.5)/w*Math.PI*2-Math.PI, b=(j+.5)/h*Math.PI-Math.PI/2;
    const sky=Math.max(0,Math.sin(b));
    const rgb=[.021+sky*.24,.028+sky*.29,.034+sky*.36];
    for(const [x,y,dx,dy,col] of panels){
      const da=Math.abs(Math.atan2(Math.sin(a-x),Math.cos(a-x))), d=Math.max(da/dx,Math.abs(b-y)/dy);
      const glow=Math.max(0,1-Math.max(0,d-.90)*7);
      if(glow)for(let c=0;c<3;c++)rgb[c]+=col[c]*glow;
    }
    data.set([...rgb,1],(j*w+i)*4);
  }
  const hdr=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
  hdr.mapping=T.EquirectangularReflectionMapping;hdr.needsUpdate=true;
  const pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromEquirectangular(hdr).texture;hdr.dispose();pmrem.dispose();
  scene.environmentIntensity=.36;
  scene.add(new T.HemisphereLight(0xaccde5,0x404b48,.33));
  const key=new T.DirectionalLight(0xb5cef0,.80);key.position.set(-9,19,8);key.target.position.set(0,1,0);
  key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-19,right:19,top:14,bottom:-14,near:.5,far:55});
  key.shadow.normalBias=.022;key.shadow.bias=-.00025;key.shadow.radius=2;
  scene.add(key,key.target);
  const rim=new T.DirectionalLight(0x99cbe2,.87);rim.position.set(8,10,-11);scene.add(rim);
  const fill=new T.DirectionalLight(0xffba85,.16);fill.position.set(9,3,7);scene.add(fill);
  // Broad contact shadow on the dark cyc beneath the floating section.
  const soft=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 xy;void main(){xy=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 xy;
      void main(){
        vec2 d=abs(xy)-vec2(12.7,4.35);
        float a=exp(-.086*dot(max(d,0.),max(d,0.)));
        gl_FragColor=vec4(.0007,.0016,.002,a*.58);
      }`});
  const shadow=new T.Mesh(new T.PlaneGeometry(60,47),soft);
  shadow.rotation.x=-Math.PI/2;shadow.position.set(.30,-1.43,1.06);scene.add(shadow);
}
