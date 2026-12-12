// Compute the initial material and all its mip levels on the GPU.
export function material(device,code,entryPoint='granite'){
 const module=device.createShaderModule({label:'Granite',code});
 const levels=12;
 const texture=device.createTexture({size:[2048,2048],mipLevelCount:levels,format:'rgba8unorm',
  usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING});
 const build=device.createComputePipeline({layout:'auto',compute:{module,entryPoint}});
 const downsample=device.createComputePipeline({layout:'auto',compute:{module,entryPoint:'reduce'}});
 const encode=device.createCommandEncoder();
 const view=level=>texture.createView({baseMipLevel:level,mipLevelCount:1});
 for(let i=0;i<levels;i++){
  const pipe=i?downsample:build;
  const entries=[{binding:0,resource:view(i)}];
  if(i)entries.push({binding:1,resource:view(i-1)});
  const pass=encode.beginComputePass();
  pass.setPipeline(pipe);
  pass.setBindGroup(0,device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries}));
  const size=Math.ceil((2048>>i)/8);
  pass.dispatchWorkgroups(size,size);
  pass.end();
 }
 device.queue.submit([encode.finish()]);
 return texture;
}

export function gradients(device,code,field){
 const module=device.createShaderModule({code});
 const pipe=device.createComputePipeline({layout:'auto',compute:{module,entryPoint:'gradients'}});
 const surface=device.createTexture({size:[field.width,field.height],mipLevelCount:field.mipLevelCount,
   format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING});
 const encode=device.createCommandEncoder();
 for(let i=0;i<field.mipLevelCount;i++){
  const level={baseMipLevel:i,mipLevelCount:1};
  const pass=encode.beginComputePass();
  pass.setPipeline(pipe);
  pass.setBindGroup(0,device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[
    {binding:0,resource:surface.createView(level)},{binding:1,resource:field.createView(level)}]}));
  const size=Math.ceil((field.width>>i)/8);
  pass.dispatchWorkgroups(size,size);
  pass.end();
 }
 device.queue.submit([encode.finish()]);
 return surface;
}
