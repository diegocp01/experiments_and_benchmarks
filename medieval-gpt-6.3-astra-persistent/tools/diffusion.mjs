// Isolate the film's optical spread from fog, AO and camera defocus.
// Simulate a boundary between light and shade on a 64 × 48 mm test piece.
// The same source at two magnifications must scatter over the same distance.
import {browser} from './browser.mjs';
import {reflectedPath} from '../src/reflections.js';
import {solidFrag,solidVert} from '../src/shading.js';
import {firmament} from '../src/sky.js';
import {strict as assert} from 'node:assert';
const b=await browser();
let sky;
firmament({add(m){sky=m.material.fragmentShader}},{});
try{
 const p=await b.newPage();
 const results=await p.evaluate(({reflectedPath,sky,solidVert,solidFrag})=>{
  const c=document.createElement('canvas');
  const gl=c.getContext('webgl2');
  if(!gl?.getExtension('EXT_color_buffer_float'))throw Error('Requires floating point render targets');
  const header='#version 300 es\nprecision highp float;\nprecision highp int;\n';
  const compile=(type,shader)=>{
   const id=gl.createShader(type);
   gl.shaderSource(id,header+shader);
   gl.compileShader(id);
   if(!gl.getShaderParameter(id,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(id));
   return id;
  };
  const link=(vert,frag)=>{
   const program=gl.createProgram();
   gl.attachShader(program,compile(gl.VERTEX_SHADER,vert));
   gl.attachShader(program,compile(gl.FRAGMENT_SHADER,frag));
   gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
   return program;
  };
  compile(gl.FRAGMENT_SHADER,sky);
  for(const defines of ['#define PEOPLE 1\n','#define PEOPLE 1\n#define PORTRAIT 1\n']){
   const vs='in vec3 position,normal; in vec2 uv; uniform mat4 projectionMatrix,viewMatrix,modelMatrix;\n';
   gl.deleteProgram(link(defines+vs+solidVert,defines+solidFrag));
  }
  function run(rings,mm,scenario){
   const width=Math.round(64/mm),height=Math.round(48/mm);
   const program=link(`
    out vec2 v;
    void main(){
      v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(2.*v-1.,0.,1.);
    }`,`
    #define TISSUE_RINGS ${rings}
    #define REFLECT_STEPS 20
    #define GROWTH_RATE 1.216
    in vec2 v;
    uniform vec2 px;
    uniform sampler2D source,depth;
    uniform float noisePhase;
    out vec4 outColor;
    float sat(float x){return clamp(x,0.,1.);}
    ${reflectedPath}`);
   gl.useProgram(program);
   gl.viewport(0,0,width,height);
   const u=name=>gl.getUniformLocation(program,name);
   const texture=(unit,buf)=>{
    const t=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,width,height,0,gl.RGBA,gl.FLOAT,buf);
    for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.NEAREST);
    return t;
   };
   const fb=gl.createFramebuffer();
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture(2,null),0);
   const source=new Float32Array(width*height*4),depth=source.slice();
   for(let i=0;i<width*height;i++){
    const dark=i%width<width/2;
    const q=dark?.25:.49;
    source.set([q,q,q,!dark&&scenario==='metal'?1:2],i*4);
    depth[i*4]=!dark&&scenario==='gap'?.7:.5;
   }
   texture(0,source);texture(1,depth);
   gl.uniform1i(u('source'),0);gl.uniform1i(u('depth'),1);
   gl.uniform2f(u('px'),1/width,1/height);
   gl.uniform4f(u('lens'),.016,.012,1,1);
   gl.uniform1f(u('diffusion'),1);
   const trace=new Float32Array(width*4),profile=new Float64Array(width*4);
   const n=13;
   for(let i=0;i<n;i++){
    gl.uniform1f(u('noisePhase'),i/n);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.readPixels(0,height/2,width,1,gl.RGBA,gl.FLOAT,trace);
    for(let j=0;j<profile.length;j++)profile[j]+=trace[j]/n;
   }
   let energy=[0,0,0],gain=0,drift=0;
   for(let x=0;x<width/2;x++)for(let j=0;j<3;j++){
    const value=profile[x*4+j];
    energy[j]+=(value-.25)*mm;
    if(x<width/4)drift=Math.max(drift,Math.abs(value-.25));
    if(scenario==='step')gain=Math.max(gain,Math.abs(value+profile[(width-1-x)*4+j]-.74));
   }
   return {rings,mm,scenario,energy,gain,drift,error:gl.getError()};
  }
  return [run(7,.5,'step'),run(11,.25,'step'),run(11,.125,'step'),run(11,.25,'metal'),run(11,.25,'gap')];
 },{reflectedPath,sky,solidVert,solidFrag});
 for(const r of results){
  assert.equal(r.error,0);
  assert(r.gain<1e-5&&r.drift<1e-5);
  const [red,green,blue]=r.energy;
  if(r.scenario==='step')assert(red>green&&green>blue&&blue>.0001);
  else assert(r.energy.every(v=>Math.abs(v)<1e-5));
  console.log(r.rings,'rings',r.mm,'mm per pixel',r.scenario,r.energy.map(x=>x.toFixed(6)));
 }
 assert(Math.abs(results[1].energy[0]/results[2].energy[0]-1)<.16);
}finally{await b.close()}

