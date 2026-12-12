import {makeRaycast} from './raycast.js';
import {buildOutcrops,ledgePines} from './outcrops.js';
import {material,gradients} from './stone.js';
import {createPines} from './pines.js';
import {buildHills,ground} from './hills.js';
import {buildTalus} from './talus.js';
import {buildMountain} from './mountain.js';
import {camera} from './camera.js';
import {unit,sunMatrix,min} from './math.js';
const canvas=document.querySelector('canvas');
function fail(err){
 const out=document.querySelector('#error');out.hidden=false;out.textContent=err.message||err;console.error(err);
}
async function start(){
 const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});
 if(!adapter) throw Error('WebGPU requires a compatible GPU and a browser with hardware acceleration. Open this scene on localhost in Chrome.');
 console.log('WebGPU',adapter.info.vendor,adapter.info.architecture);
 const device=await adapter.requestDevice();
 device.addEventListener('uncapturederror',e=>fail(e.error));
 device.lost.then(e=>fail('WebGPU device lost. Reload this page. '+e.message));
 const context=canvas.getContext('webgpu'), format=navigator.gpu.getPreferredCanvasFormat();
 context.configure({device,format,alphaMode:'opaque'});
 const [common,wgsl,rock]=await Promise.all(['common.wgsl','scene.wgsl','granite.wgsl'].map(async name=>{
  const inline=document.getElementById(name);
  if(inline)return inline.textContent;
  const response=await fetch(name);
  if(!response.ok)throw Error('Missing shader '+name);
  return response.text();
 }));
 const module=device.createShaderModule({code:common+wgsl});
 const V=GPUShaderStage.VERTEX,F=GPUShaderStage.FRAGMENT;
 const layout=device.createBindGroupLayout({entries:[
  {binding:0,visibility:V|F,buffer:{}},{binding:1,visibility:F,texture:{sampleType:'depth'}},
  {binding:2,visibility:F,sampler:{type:'comparison'}},{binding:3,visibility:F,texture:{}},{binding:4,visibility:F,sampler:{}},{binding:5,visibility:F,texture:{}},{binding:6,visibility:F,texture:{}}
 ]});
 const postLayout=device.createBindGroupLayout({entries:[{binding:0,visibility:F,texture:{}},{binding:1,visibility:F,texture:{}},{binding:2,visibility:F,sampler:{}},{binding:3,visibility:F,texture:{sampleType:"depth"}}]});
 const meshLayout=device.createPipelineLayout({bindGroupLayouts:[layout]});
 const filmLayout=device.createPipelineLayout({bindGroupLayouts:[layout,postLayout]});
 const buffers=[{arrayStride:40,attributes:[{shaderLocation:0,offset:0,format:'float32x3'},{shaderLocation:1,offset:12,format:'float32x3'},{shaderLocation:2,offset:24,format:'float32x4'}]}];
 const depthStencil={format:'depth32float',depthWriteEnabled:true,depthCompare:'less'};
 const mainPass=device.createRenderPipeline({layout:meshLayout,vertex:{module,entryPoint:'meshV',buffers},fragment:{module,entryPoint:'meshF',targets:[{format:'rgba16float'}]},depthStencil});
 const depthPass=device.createRenderPipeline({layout:meshLayout,vertex:{module,entryPoint:'meshV',buffers},depthStencil});
 const skyPass=device.createRenderPipeline({layout:meshLayout,vertex:{module,entryPoint:'screenV'},fragment:{module,entryPoint:'skyF',targets:[{format:'rgba16float'}]},depthStencil:{...depthStencil,depthWriteEnabled:false,depthCompare:'less-equal'}});
 const filmPass=device.createRenderPipeline({layout:filmLayout,vertex:{module,entryPoint:'screenV'},fragment:{module,entryPoint:'filmF',targets:[{format},{format:'rgba16float'}]}});
 const makeTexture=(w,h,format='rgba16float')=>device.createTexture({size:[w,h],format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
 const shadowMap=makeTexture(4096,4096,'depth32float'),blank=makeTexture(1,1,'depth32float');
 const cmp=device.createSampler({compare:'less-equal',magFilter:'linear',minFilter:'linear'});
 const wrap=device.createSampler({magFilter:'linear',minFilter:'linear',mipmapFilter:'linear',addressModeU:'repeat',addressModeV:'repeat'});
 const linear=device.createSampler({magFilter:'linear',minFilter:'linear'});
 const granite=material(device,rock), vaporMap=material(device,rock,'wisps'), slopeMap=gradients(device,rock,granite);
 const uniform=()=>device.createBuffer({size:224,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
 const globals=uniform(),lightGlobals=uniform();
 function bind(layout,resources){return device.createBindGroup({layout,entries:resources.map((resource,binding)=>({binding,resource}))})}
 const group=bind(layout,[{buffer:globals},shadowMap.createView(),cmp,granite.createView(),wrap,vaporMap.createView(),slopeMap.createView()]);
 const depthGroup=bind(layout,[{buffer:lightGlobals},blank.createView(),cmp,granite.createView(),wrap,vaporMap.createView(),slopeMap.createView()]);
 function upload(array,usage){
  const b=device.createBuffer({size:array.byteLength,usage,mappedAtCreation:true});
  new array.constructor(b.getMappedRange()).set(array);b.unmap();return b;
 }
 function mesh({vertices,indices}){
  return {v:upload(vertices,GPUBufferUsage.VERTEX),i:upload(indices,GPUBufferUsage.INDEX),count:indices.length};
 }
 const sun=unit([-.706,.385,.702]),lightVP=sunMatrix(sun,186,[0,-24,-7]);
 console.time('geometry');
 const hills=buildHills(),mountain=buildMountain();
 const spurs=buildOutcrops();
 const meshes=[mesh(mountain),mesh(spurs),mesh(buildTalus(mountain.sample,ground)),mesh(hills)];
 hills.trees.push(...ledgePines([mountain,spurs]));
 const pines=createPines(device,layout,common,hills.trees);
 console.timeEnd('geometry');
 const depthAttachment=t=>({view:t.createView(),depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'store'});
 const colorAttachment=t=>({view:t.createView(),loadOp:'clear',storeOp:'store'});
 function draw(pass,bg,eye,vp,shadow=false){
  pass.setPipeline(shadow?depthPass:mainPass);pass.setBindGroup(0,bg);
  for(const m of meshes){pass.setVertexBuffer(0,m.v);pass.setIndexBuffer(m.i,'uint32');pass.drawIndexed(m.count)}
  pines.draw(pass,bg,eye,shadow,vp);
 }
 const lightEye=sun.map(x=>x*250);
 device.queue.writeBuffer(lightGlobals,0,new Float32Array([...lightVP,...lightVP,...lightEye,1,...sun,1]));
 const enc=device.createCommandEncoder();
 const shadow=enc.beginRenderPass({colorAttachments:[],depthStencilAttachment:depthAttachment(shadowMap)});
 draw(shadow,depthGroup,lightEye,lightVP,true);shadow.end();device.queue.submit([enc.finish()]);
 let frame=0,primed=0,pending=false,hdr,depth,history=[],w=0,h=0;
 let preview,previewDepth,quick=false,inFlight=0;
 let serial=0;
 const wake=()=>{quick=primed===2;serial++;frame=0;delete canvas.dataset.ready;schedule()};
 const pose=camera(canvas,wake,ground,makeRaycast([mountain,spurs]));
 function schedule(){if(!pending){pending=true;requestAnimationFrame(render)}}
 const samples=[[0,0],[-.375,.125],[.125,.375],[.375,-.125],[-.125,-.375],[.30,.32],[-.30,-.32],[-.28,.38],[.28,-.38]];
 function render(){
  pending=false;
  // Keep at most one completed frame ahead of the next input.
  if(inFlight>=2){schedule();return}
  const c=pose(),scale=min(devicePixelRatio,Math.sqrt(3700000/(canvas.clientWidth*canvas.clientHeight)));
  let W=Math.round(canvas.clientWidth*scale),H=Math.round(canvas.clientHeight*scale);
  if(!W||!H)return;
  if(W!==w||H!==h){
   hdr?.destroy();depth?.destroy();preview?.destroy();previewDepth?.destroy();history.forEach(t=>t.destroy());
   canvas.width=w=W;canvas.height=h=H;
   hdr=makeTexture(w,h);depth=makeTexture(w,h,'depth32float');
   history=[makeTexture(w,h),makeTexture(w,h)];frame=0;
   const ratio=Math.sqrt(1850000/(w*h));
   if(ratio<.93){
    const a=Math.round(w*ratio),b=Math.round(h*ratio);
    preview=makeTexture(a,b);previewDepth=makeTexture(a,b,'depth32float');
   }else {preview=previewDepth=null}
   quick=false;
  }
  // During a drag on a Retina display only the internal shading buffer
  // changes resolution. The canvas, projection and UI coordinates stay put.
  const moving=quick&&!!preview;
  quick=false;
  const color=moving?preview:hdr,zBuffer=moving?previewDepth:depth;
  const [jx,jy]=samples[frame],vp=c.vp(jx*2/w,jy*2/h);
  device.queue.writeBuffer(globals,0,new Float32Array([...vp,...lightVP,...c.eye,1,...sun,1,...c.direction,0,...c.r.map(x=>x*c.tan*c.aspect),0,...c.v.map(x=>x*c.tan),0,color.width,color.height,frame,0]));
  const encoder=device.createCommandEncoder();
  const pass=encoder.beginRenderPass({colorAttachments:[colorAttachment(color)],depthStencilAttachment:depthAttachment(zBuffer)});
  draw(pass,group,c.eye,vp);pass.setPipeline(skyPass);pass.setBindGroup(0,group);pass.draw(3);pass.end();
  const final=encoder.beginRenderPass({colorAttachments:[colorAttachment(context.getCurrentTexture()),colorAttachment(history[frame%2])]});
  final.setPipeline(filmPass);final.setBindGroup(0,group);
  final.setBindGroup(1,bind(postLayout,[color.createView(),history[1-frame%2].createView(),linear,zBuffer.createView()]));final.draw(3);final.end();
  device.queue.submit([encoder.finish()]);
  inFlight++;
  device.queue.onSubmittedWorkDone().then(()=>{inFlight--});
  if(moving){schedule();return}
  // Present a first frame immediately. Start the fixed sample sequence
  // only after material generation and the shadow pass are complete.
  if(primed<2){
   primed++;
   const generation=serial;
   device.queue.onSubmittedWorkDone().then(()=>{if(generation===serial)schedule()});
   return;
  }
  if(++frame<samples.length)schedule();
  else {
   const rendered=serial;
   device.queue.onSubmittedWorkDone().then(()=>{
    if(rendered===serial)canvas.dataset.ready='true';
   });
  }
 }
 wake();
}
start().catch(fail);
