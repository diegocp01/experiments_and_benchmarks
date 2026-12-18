import {unpackWater} from './whitewater.js';
import {local} from './files.js';
// Local, linear data textures. No CDN, live asset API, decoder library or
// colour profile conversion between the baked channels and the shaders.
import * as T from '../vendor/three.module.min.js';
import {stations,probeSize,lobes} from './reflectance.js';

const asset=name=>local('assets/'+name);
async function load(name){
 const response=await fetch(asset(name));
 if(!response.ok)throw Error('Could not read '+name+' ('+response.status+')');
 return response;
}
export async function binary(name){
 const r=await load(name);
 if(!name.endsWith('.gz'))return r.arrayBuffer();
 return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
function textureArray(bytes,size,depth,anisotropy){
 const t=new T.DataArrayTexture(bytes,size,size,depth);
 t.wrapS=t.wrapT=T.RepeatWrapping;
 t.generateMipmaps=true;t.anisotropy=anisotropy;
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
 t.needsUpdate=true;
 return t;
}
export async function pixels(name,ctx,size){
 const blob=await (await load(name)).blob();
 const image=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
 ctx.drawImage(image,0,0,size,size);image.close();
 return ctx.getImageData(0,0,size,size).data;
}
export function pixelReader(size){
 const c=document.createElement('canvas');c.width=c.height=size;
 return c.getContext('2d',{willReadFrequently:true,alpha:false});
}
async function surfaces(mobile){
 const records=await (await load('surfaces.json')).json();
 const size=mobile?512:1024,stride=size*size*4;
 const settings=records.map(({repeat,strength,depth})=>new T.Vector3(1/repeat,strength,depth));
 // The last three layers are object-space UV atlases. They don't use
 // the stone shader's world-space dimensions or parallax coefficients.
 for(let i=0;i<3;i++)records.push({id:'wares'+i});
 const base=new Uint8Array(stride*records.length);
 const slopes=new Uint8Array(stride*records.length);
 // Limit peak memory on iOS. Each worker owns a single decode surface.
 let next=0;
 async function decode(){
  const context=pixelReader(size);
  while(next<records.length){
   const layer=next++,path=records[layer].id+'-';
   const [rgb,n,arm]=await Promise.all(['c','n','r'].map(k=>pixels(path+k+'.jpg',context,size)));
   base.set(rgb,stride*layer);slopes.set(n,stride*layer);
   for(let i=0,j=stride*layer;i<stride;i+=4,j+=4){
    base[j+3]=n[i+2];slopes[j+2]=arm[i];slopes[j+3]=arm[i+1];
   }
  }
  context.canvas.width=1;
 }
 await Promise.all(Array.from({length:mobile?2:4},decode));
 return {scanBase:{value:textureArray(base,size,records.length,mobile?2:4)},
  scanNormal:{value:textureArray(slopes,size,records.length,mobile?2:4)},scanInfo:{value:settings}};
}
async function lighting(){
 const [a,b,m]=await Promise.all([binary('lamps.bin.gz'),binary('ambient.bin.gz'),load('lighting.json').then(r=>r.json())]);
 const N=192,cols=19,rows=Math.ceil(m.lights/cols),total=N*N*m.lights;
 if(a.byteLength!==total*2||b.byteLength!==144*160*120*4)throw Error('Incomplete light bake');
 // A single RG8 atlas works even on GPUs with only 256 array layers.
 const pixels=new Uint8Array(cols*rows*N*N*2),bytes=new Uint8Array(a);
 for(let i=0;i<m.lights;i++){
  const start=(i%cols+Math.floor(i/cols)*cols*N)*N*2;
  for(let y=0;y<N;y++){
   let dst=start+y*cols*N*2,src=(i*N+y)*N;
   for(let x=0;x<N;x++,src++){
    pixels[dst++]=bytes[src];pixels[dst++]=bytes[total+src];
   }
  }
 }
 const lamps=new T.DataTexture(pixels,cols*N,rows*N,T.RGFormat,T.UnsignedByteType);
 lamps.magFilter=lamps.minFilter=T.LinearFilter;lamps.needsUpdate=true;
 const probes=new T.Data3DTexture(new Uint8Array(b),144,160,120);
 probes.magFilter=probes.minFilter=T.LinearFilter;probes.needsUpdate=true;
 return {lightShell:{value:lamps},irradiance:{value:probes}};
}
async function skies(){
 const loader=new T.TextureLoader();
 const entries=await Promise.all(['moon','highcloud','raincloud'].map(async id=>{
  const texture=await loader.loadAsync(asset(id+'.jpg').href);
  texture.wrapS=T.RepeatWrapping;
  return [id,{value:texture}];
 }));
 return Object.fromEntries(entries);
}
async function pyro(name,x,y,z,channels=2){
 const buf=await binary(name+'.bin.gz');
 if(buf.byteLength!==x*y*z*channels)throw Error('Incomplete '+name+' cache');
 const tex=new T.Data3DTexture(new Uint8Array(buf),x,y,z);
 tex.format=channels===2?T.RGFormat:T.RedFormat;
 tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
 return {[name]:{value:tex}};
}
async function specular(disable){
 const N=probeSize,depth=disable?0:stations.length*lobes;
 const raw=disable?new Uint8Array(0):new Uint8Array(await binary('probes.bin.gz'));
 if(raw.length!==N*N*4*depth)throw Error('Incomplete reflection data');
 return {probeData:raw,useGlints:{value:disable?0:1}};
}
export async function library(mobile,lightSmoke=mobile,unpolished=false){
 const [scans,baked,sky,terrain,blast,hearth,polish,drops,spume]=await Promise.all([surfaces(mobile),lighting(),skies(),
  binary('alpine.bin.gz'),lightSmoke?null:pyro('blast',384,288,384),lightSmoke?null:pyro('hearth',256,300,384),specular(unpolished),binary('water.bin.gz').then(unpackWater),
  lightSmoke?null:pyro('spume',360,360,288,1)]);
 const waterline=new T.Data3DTexture(drops.pool,drops.n,drops.n,drops.frames);
 waterline.format=T.RGFormat;waterline.magFilter=waterline.minFilter=T.LinearFilter;waterline.needsUpdate=true;
 return {drops,...spume,waterline:{value:waterline},...scans,...baked,...sky,...blast,...hearth,...polish,upland:{value:new Uint8Array(terrain)}};
}
