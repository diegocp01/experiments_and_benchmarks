import * as T from 'three';
import {painted} from './platforms.js';
import {clamp} from './game.js';

// A low-resolution scattering pass and depth-masked refraction. Only distant
// pixels bend, so the runner and the platform at your feet stay crisp.
export function composite(renderer,scene,cam){
  const view=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const geometry=new T.PlaneGeometry(2,2);
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const target=new T.WebGLRenderTarget(2,2,{depthTexture:new T.DepthTexture(2,2),
    type:hdr?T.HalfFloatType:T.UnsignedByteType,samples:0});
  const bloom=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
  const spread=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
  const vertexShader='varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const uniforms={
    source:{value:target.texture},zbuffer:{value:target.depthTexture},bloom:{value:bloom.texture},
    spread:{value:spread.texture},texel:{value:new T.Vector2()},t:{value:0},
    opening:{value:1},heat:{value:1},shock:{value:0}
  };
  const quad=new T.Mesh(geometry);quad.frustumCulled=false;
  function pass(fragmentShader){
    return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthWrite:false,depthTest:false});
  }
  const brighten=pass(`
    varying vec2 uv0;
    uniform sampler2D source;
    uniform vec2 texel;
    void main(){
      vec2 d=texel*1.2;
      vec3 col=.25*(texture2D(source,uv0+d).rgb+texture2D(source,uv0-d).rgb
             +texture2D(source,uv0+vec2(d.x,-d.y)).rgb+texture2D(source,uv0+vec2(-d.x,d.y)).rgb);
      col*=smoothstep(.32,.98,max(col.r,max(col.g,col.b)))*.76;
      gl_FragColor=vec4(col,1.);
    }
  `);
  const blur=pass(`
    varying vec2 uv0;
    uniform sampler2D bloom;
    uniform vec2 texel;
    void main(){
      vec2 d=texel*5.;
      vec3 col=texture2D(bloom,uv0).rgb*.2;
      for(int k=0;k<8;k++){
        float a=float(k)*.7854;
        vec2 p=vec2(cos(a),sin(a))*d;
        col+=texture2D(bloom,uv0+p*1.2).rgb*.065;
        col+=texture2D(bloom,uv0+p*3.45).rgb*.035;
      }
      gl_FragColor=vec4(col,1.);
    }
  `);
  const grade=pass(`
    varying vec2 uv0;
    uniform sampler2D source,zbuffer,bloom,spread;
    uniform vec2 texel;
    uniform float t,heat,shock,opening;
    float noise(vec2 v){return fract(52.982*fract(dot(v,vec2(.06711056,.00583715))));}
    void main(){
      vec2 optical=uv0-.5;
      float radius=dot(optical,optical);
      vec2 uv=uv0+optical*opening*.047*(radius-.5);
      float z=texture2D(zbuffer,uv).x;
      float depth=.08/(1.-z*.999765);
      vec3 glow=texture2D(spread,uv).rgb;
      float shimmer=smoothstep(10.,21.,depth)*(1.-smoothstep(.43,.85,uv.y))
                    *(.48+glow.r)*heat;
      vec2 wobble=vec2(sin(uv.y*148.+t*5.+sin(uv.x*57.-t)+sin(uv.y*460.+t*8.)),
         cos(uv.x*117.+sin(uv.y*77.+t*7.)+t*3.));
      uv+=shimmer*wobble*vec2(.00083,.00056);
      // A short resolving filter for subpixel LED borders, lamp rims
      // and chrome highlights. Slight lateral aberration toward the edges.
      vec2 a=texel*vec2(.47,.31);
      vec2 b=texel*vec2(-.31,.47);
      vec3 center=texture2D(source,uv).rgb;
      vec3 ring=.25*(texture2D(source,uv+a).rgb+texture2D(source,uv-a).rgb
                    +texture2D(source,uv+b).rgb+texture2D(source,uv-b).rgb);
      vec3 col=mix(center,ring,.3);
      vec2 ca=texel*optical*radius*3.6;
      col.rb=mix(col.rb,vec2(texture2D(source,uv+ca).r,texture2D(source,uv-ca).b),.28*opening);
      vec3 haze=vec3(0.);
      for (int j=1;j<=4;j++) {
        vec2 d=texel*vec2(14.*float(j),0.);
        haze+=(texture2D(spread,uv-d).rgb+texture2D(spread,uv+d).rgb)*.125;
      }
      col=col*.92+glow*(.34+.16*opening)+texture2D(bloom,uv).rgb*.105;
      col+=haze*vec3(.053,.067,.085)*opening;
      vec3 film=col*vec3(.98,1.04,1.08);
      // Soft highlight rolloff and a little cyan in the shadows.
      film=film*(2.2*film+.207)/(film*(1.99*film+.75)+.246);
      film+=vec3(.0007,.0022,.003);
      col=mix(col,film,opening);
      float contrast=smoothstep(0.,.5,col.r+col.g*.5);
      col+=vec3(.001,.002,.004)*(1.-contrast);
      col=pow(col,vec3(1.052,1.055,1.06));
      float edge=pow(length((uv0-.5)*vec2(1.,.88)),2.);
      col*=1.05-edge*(.77+opening*.14);
      col+=vec3(.89,.117,.006)*shock*(.22+edge*3.);
      col=mix(vec3(dot(col,vec3(.27,.64,.09))),col,.92-.043*opening);
      gl_FragColor=vec4(max(col,vec3(0.)),1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(noise(gl_FragCoord.xy+t*.1)-.5)*.016;
    }
  `);
  const dims=new T.Vector2();
  return (t,g)=>{
    renderer.getDrawingBufferSize(dims);
    const {x:w,y:h}=dims;
    if(w!==target.width||h!==target.height){
      target.setSize(w,h);
      bloom.setSize(Math.max(2,w>>2),Math.max(2,h>>2));
      spread.setSize(Math.max(2,w>>3),Math.max(2,h>>3));
      uniforms.texel.value.set(1/w,1/h);
    }
    uniforms.t.value=t;uniforms.opening.value=1-g.heat;uniforms.heat.value=g.heat*clamp(1.2-g.y*.06,0,1);
    uniforms.shock.value=g.mode==='dead'?Math.max(.18,1-g.deadTime*2.1):g.heat*clamp((1.4-g.y)*.39,0,.4);
    renderer.setRenderTarget(target);renderer.render(scene,cam);
    quad.material=brighten;renderer.setRenderTarget(bloom);renderer.render(quad,view);
    quad.material=blur;renderer.setRenderTarget(spread);renderer.render(quad,view);
    quad.material=grade;renderer.setRenderTarget(null);renderer.render(quad,view);
  }
}

function cloudMap(rnd){
  return painted(256,256,c=>{
    const image=c.createImageData(256,256);
    const n=Float32Array.from({length:128*128},rnd);
    const a=(x,y)=>n[(x&127)+128*(y&127)],f=x=>x*x*(3-2*x);
    function field(x,y){
      let u=x|0,v=y|0;
      const X=f(x-u),Y=f(y-v);
      return ((1-X)*a(u,v)+X*a(u+1,v))*(1-Y)+Y*((1-X)*a(u,v+1)+X*a(u+1,v+1));
    }
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const idx=4*(y*256+x),fade=1-Math.hypot(x-128,y-128)/128;
      let density=0;
      for(let f=1;f<=32;f*=2)density+=(field(x*f/55+3,y*f/55+16)-.5)*Math.pow(f,-.62);
      const b=clamp(.58+density*.47,.05,1);
      image.data.set([255*b,255*b,255*b,255*clamp((fade+density*.75-.16)*1.1,0,1)*clamp(fade*4,0,1)],idx)
    }
    c.putImageData(image,0,0);
  })
}
// Seamless overcast for the upper hemisphere. Build the octave stack once
// so the live sky only needs two drifting depth samples and a light gradient.
function cloudCeiling(){
  let state=718239;
  const sample=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const size=512,field=new Float32Array(size*size);
  for(let s=4;s<=256;s*=2){
    const n=Float32Array.from({length:s*s},sample);
    const at=(x,y)=>n[(y&(s-1))*s+(x&(s-1))];
    const fade=t=>t*t*(3-2*t);
    const wt=.65*(4/s)**.71;
    for(let y=0;y<size;y++){
      const v=y*s/size,j=v|0,b=fade(v-j);
      for(let x=0;x<size;x++){
        const u=x*s/size,i=u|0,a=fade(u-i);
        const r=at(i,j)*(1-a)+at(i+1,j)*a,q=at(i,j+1)*(1-a)+at(i+1,j+1)*a;
        field[y*size+x]+=wt*(r*(1-b)+q*b-.5);
      }
    }
  }
  const pixels=Uint8Array.from(field,v=>clamp(128+v*268,0,255));
  const map=new T.DataTexture(pixels,size,size,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}
export function weather(scene){
  let seed=635063;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const sky=new T.Mesh(new T.SphereGeometry(286,28,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{ceiling:{value:cloudCeiling()},seconds:{value:0},light:{value:0}},
    vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;
      uniform sampler2D ceiling;
      uniform float seconds,light;
      void main(){
        vec3 d=normalize(dir);
        float high=smoothstep(.04,.57,d.y);
        vec3 sky=mix(vec3(.27,.18,.14),vec3(.044,.077,.13),smoothstep(.025,.29,d.y));
        vec3 col=mix(sky,vec3(.008,.014,.033),high*.94);
        vec2 plane=d.xz/max(.21,d.y);
        vec2 wind=vec2(.0043,.0011)*seconds;
        float top=texture2D(ceiling,plane*.39+wind+.313).r;
        float base=texture2D(ceiling,plane*.78+wind*1.67+.12*top).r;
        float cover=smoothstep(.21,.79,top*.65+.35*base);
        vec3 bounce=mix(vec3(.032,.026,.044),vec3(.023,.034,.058),.5+.5*d.x);
        bounce+=light*vec3(.083,.018,.005);
        col=mix(col,col*(.64+.22*base)+bounce*cover,high);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=-100;scene.add(sky);
  const map=cloudMap(rnd),clouds=[];
  for(let i=0;i<65;i++){
    const high=i%4===0;
    const side=i%2===0?1:-1;
    const x=(8+rnd()*6)*side,z=4-rnd()*167;
    const y=high?12+rnd()*13:1.1+rnd()*4;
    const scale=high?13+rnd()*18:6+rnd()*10;
    const color=high?0x5d6b87:y<2.7?0xff7c48:(side===1?0x9781ba:0xcc6081);
    const c=new T.Sprite(new T.SpriteMaterial({map,color,fog:false,opacity:high?.46:.6,depthWrite:false}));
    c.scale.set(scale*1.6,scale,1);scene.add(c);
    clouds.push({c,x,y,z,phase:rnd()*12})
  }
  // Steam escapes in irregular puffs beside two street grates.
  const plumes=[];
  for(const [x,z,tint,base=0] of [[-9.76,-30.7,0xffd8c2,3.32],[-9.77,17.08,0xc5daff,3.32],[7.9,16.8,0xbcdaff],[-5.7,-38.7,0x9bbad5]]){
    for(let i=0;i<8;i++){
      const c=new T.Sprite(new T.SpriteMaterial({map,color:tint,transparent:true,depthWrite:false}));
      scene.add(c);plumes.push({c,x,z,base,phase:(i+rnd()*.48)*.125,drift:rnd()-.5});
    }
  }
  const embers=new T.BufferGeometry(),pos=[];
  for(let i=0;i<980;i++)pos.push(32*rnd()-16,20*rnd(),77*rnd());
  embers.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  const uniforms={time:{value:0},playerZ:{value:0},playerY:{value:0}};
  const ash=new T.Points(embers,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float time,playerZ,playerY;
      varying float life;
      void main(){
        vec3 p=position;
        float rate=fract(p.x*67.11);
        p.y=mod(p.y+time*(.6+rate*2.),20.);
        p.x+=sin(time+p.z)*1.17;
        p.z=playerZ+9.-mod(position.z+playerZ+.87*time,77.);
        p.y+=.72*max(0.,playerY-4.);
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((16.+rate*48.)/max(.3,-v.z),1.,10.);
        life=(1.-smoothstep(4.,20.,p.y))*smoothstep(.0,.52,abs(sin(time*rate+position.z)))*smoothstep(1.,4.,-v.z);
      }`,
    fragmentShader:`varying float life;
      void main(){vec2 q=gl_PointCoord-.5;q.x+=q.y*.4;
        float a=1.-smoothstep(.01,.46,length(q*vec2(1.9,1.)));
        gl_FragColor=vec4(1.,.27+.45*a,.035,a*life);
      }`
  }));ash.frustumCulled=false;scene.add(ash);
  return (t,g)=>{
    uniforms.time.value=t;uniforms.playerZ.value=g.z;uniforms.playerY.value=g.y;
    sky.position.z=g.z;
    sky.material.uniforms.seconds.value=t;
    sky.material.uniforms.light.value=T.MathUtils.smoothstep(g.heat,.27,.96);
    ash.visible=g.heat>.25;
    for(const {c,x,z,base,phase,drift} of plumes){
      c.visible=g.heat<.72;
      if(!c.visible)continue;
      const a=(t*.34+phase)%1;
      const scale=base?.78+4.3*a:.62+4*a;
      c.scale.set(scale,scale*1.34,1);
      c.position.set(x+(drift+.35)*a*1.52,base+.08+(base?5.58:3.78)*a,z+a*(1.22*drift-.3));
      c.material.opacity=(base?.44:.19)*Math.sin(Math.PI*Math.sqrt(a))*(1-g.heat);
      c.material.rotation=drift*5+a*1.45;
    }
    for(const {c,x,y,z,phase} of clouds){
      c.visible=z<g.z+20&&z>g.z-130;
      c.material.opacity=(y>=12?.27:.48)*g.heat+(y>=12?.065:.012);
      c.position.set(x+1.4*Math.sin(t*.27+phase),y+Math.sin(t*.56+phase),z+Math.sin(phase+t*.26)*2);
      c.material.rotation=.42*Math.sin(t*.16+phase);
    }
  }
}
