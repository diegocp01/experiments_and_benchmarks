import * as T from 'three';

// All three rear lamps share a single transparent draw. The central diffuser
// light and each endplate strip already have physical LEDs on the chassis.
// This pass supplies only the optical scatter, including a small screen-space
// contribution so another car's brake warning is readable down the tunnel.
let geometry,material;
function makeGeometry(){
  const p=[],uv=[],types=[],idx=[];
  for(const s of [0,-1,1]){
    const base=p.length/3;
    for(const y of [-1,1])for(const x of [-1,1]){
      p.push(s*.526,s?.917:.301,s?2.426:2.427);
      uv.push(x,y);
      types.push(Math.abs(s));
    }
    idx.push(base,base+1,base+2,base+2,base+1,base+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('strip',new T.Float32BufferAttribute(types,1));
  g.setIndex(idx);
  g.boundingSphere=new T.Sphere(new T.Vector3(0,.593,2.41),1.02);
  return g;
}
function makeMaterial(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,
    vertexShader:/*glsl*/`
      attribute float strip;
      varying vec2 vCoords;
      varying vec3 vLight;
      void main(){
        vec4 c=modelViewMatrix*vec4(position,1.);
        vec3 n=normalize(modelViewMatrix[2].xyz);
        float facing=smoothstep(.09,.61,-dot(normalize(c.xyz),n));
        float d=max(0.,-c.z);
        float farGlow=smoothstep(4.,46.,d);
        float power=facing*(1.-smoothstep(60.,125.,d));
        vec2 size=mix(vec2(.193),vec2(.078,.232),strip)+min(vec2(.19),vec2(.0026,.0022)*d);
        vec3 p=position;
        p.xy+=uv*size;
        p.z+=strip*uv.y*.047;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        vCoords=uv;
        vLight=vec3(strip,farGlow,power);
      }
    `,
    fragmentShader:/*glsl*/`
      varying vec2 vCoords;
      varying vec3 vLight;
      void main(){
        vec2 uv=abs(vCoords);
        float strip=vLight.x;
        float d=length(vec2(uv.x,max(uv.y-strip*.45,0.)));
        float lens=exp(-4.9*d*d)*(.28+.17*vLight.y);
        float core=exp(-19.*d*d)*(.53+.38*vLight.y);
        float ring=1.-.66*(1.-strip)*(1.-smoothstep(.065,.164,d))*(1.-vLight.y);
        float glow=vLight.z*(lens+core*ring)*(1.-smoothstep(.79,1.,max(uv.x,uv.y)));
        vec3 color=vec3(1.,.009,.0006);
        gl_FragColor=vec4(color,glow);
        #include <colorspace_fragment>
      }
    `
  });
}
export function makeRearLights(root){
  const m=new T.Mesh(geometry??=makeGeometry(),material??=makeMaterial());
  m.name='Rear LED scatter';m.visible=false;
  root.add(m);
  return m;
}

// The 15 shift LEDs are individually modeled in cockpit.js. Halo intensity
// follows their actual level. Only one indexed pass is needed for the row.
export function shiftGlow(holder){
  const p=[],uv=[],index=[],colors=[];
  const dyes=[new T.Color(0x20ff8a),new T.Color(0xff3612),new T.Color(0x48b4ff)];
  for(let i=0;i<15;i++){
    const base=p.length/3;
    for(const y of [-1,1])for(const x of [-1,1]){
      p.push((i-7)*.00795+x*.011,.071+y*.011,.0287);
      uv.push(x,y);
      colors.push(...dyes[Math.floor(i/5)].toArray());
    }
    index.push(base,base+1,base+2,base+2,base+1,base+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(index);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,vertexColors:true,
    vertexShader:/*glsl*/`
      varying vec2 vCoords;
      varying vec3 vTint;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        vCoords=uv;
        vTint=color;
      }
    `,
    fragmentShader:/*glsl*/`
      varying vec2 vCoords;
      varying vec3 vTint;
      void main(){
        float d=dot(vCoords,vCoords);
        gl_FragColor=vec4(vTint,.43*exp(-4.8*d));
        #include <colorspace_fragment>
      }
    `
  });
  const mesh=new T.Mesh(g,mat);
  mesh.name='Shift light scatter';
  holder.add(mesh);
  return level=>{
    g.setDrawRange(0,level*6);
    mesh.visible=level>0;
  };
}
