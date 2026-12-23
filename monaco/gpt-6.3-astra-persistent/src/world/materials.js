import {loadAudience} from './spectators.js'
import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {assetURL} from '../assets.js'
import {rng} from './mesh.js'

export async function loadMaps(){
 const load=new T.TextureLoader, hdr=new HDRLoader
 async function jpg (name,color=true) {
  const tex=await load.loadAsync(assetURL('assets/world/'+name+'_1k.jpg'))
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=8
  if(color)tex.colorSpace=T.SRGBColorSpace
  return tex
 }
 async function sky(name){
  let tex=await hdr.loadAsync(assetURL('assets/world/'+name+'.hdr'))
  tex.mapping=T.EquirectangularReflectionMapping
  return tex
 }
 let [skyMap,reflection,asphalt,normal,stone,terrain,ortho,closeOrtho,district,bank,windows]=await Promise.all([
   sky('kloofendal_43d_clear_puresky_2k'),sky('simons_town_harbour_1k'),
   jpg('asphalt_track_diff'),jpg('asphalt_track_nor_gl',false),jpg('rock_wall_09_diff'),
   fetch(assetURL('assets/world/terrain.bin')).then(r=>r.arrayBuffer()),
   load.loadAsync(assetURL('assets/world/menton-bdortho.jpg')),
   load.loadAsync(assetURL('assets/world/beausoleil-ortho.jpg')),
   fetch(assetURL('assets/world/district.bin')).then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()),
   loadAudience(),load.loadAsync(assetURL('assets/world/window-cars.webp'))])
 windows.colorSpace=T.SRGBColorSpace;windows.flipY=false
 ortho.colorSpace=T.SRGBColorSpace;ortho.anisotropy=4
 closeOrtho.colorSpace=T.SRGBColorSpace;closeOrtho.anisotropy=4
 return {skyMap,reflection,asphalt,normal,stone,terrain,ortho,closeOrtho,district,bank,windows,noise:noiseTexture()}
}
export function noiseTexture(n=256){
 let pixels=new Uint8Array(n*n*4), random=rng(94547)
 const p=(x,y,i)=>pixels[(((x+n)%n)+((y+n)%n)*n)*4+i]
 for(let i=0;i<n*n;i++)pixels[i*4]=random()*256
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4
  let dx=0,dy=0,weight=0
  for(let v=-3;v<=3;v++)for(let u=-3;u<=3;u++){
    const s=Math.exp(-.63*(v*v+u*u));let val=p(x+u,y+v,0)-127
    dx+=val*s*u;dy+=val*s*v;weight+=s
  }
  pixels[i+1]=T.MathUtils.clamp(128+dx*.63,0,255)
  pixels[i+2]=T.MathUtils.clamp(128+dy*.63,0,255)
  pixels[i+3]=random()*256
 }
 const map=new T.DataTexture(pixels,n,n,T.RGBAFormat)
 map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 return map
}
