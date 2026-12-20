import * as T from 'three';
import {KTXLoader} from 'three/addons/loaders/KTXLoader.js';

// Only large static maps have block-compressed mip chains. Probes, gauges,
// animated labels and the other streaming surfaces remain renderable.
let native=false;
export function selectFormats(renderer,query){
  if(typeof __COMPACT_FLIGHT__!=='undefined'&&__COMPACT_FLIGHT__)return;
  native=!query.has('unpacked')&&renderer.extensions.has('WEBGL_compressed_texture_astc');
}
export async function physicalMap(loader,name){
  if(native){
    try{
      const response=await fetch('./gpu/'+name+'.ktx.gz');
      if(!response.ok)throw new Error('missing texture');
      const reader=response.body.pipeThrough(new DecompressionStream('gzip'));
      const data=await new Response(reader).arrayBuffer();
      const ktx=new KTXLoader().parse(data,true);
      const srgb=ktx.format>=0x93d0;
      // The KTX header uses the GL sRGB internal format. WebGLRenderer
      // derives this from the linear ASTC format and the colour space.
      const format=ktx.format-(srgb?32:0);
      if(format<0x93b0||format>0x93bd)throw new Error('invalid block format');
      for(const level of ktx.mipmaps){
        level.width=Math.floor(level.width);level.height=Math.floor(level.height);
      }
      const texture=new T.CompressedTexture(ktx.mipmaps,ktx.width,ktx.height,format);
      texture.name=name;
      texture.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
      texture.needsUpdate=true;
      return texture;
    }catch(e){
      console.warn('Loading the standard texture for',name,e.message);
    }
  }
  return loader.loadAsync('./'+name);
}
