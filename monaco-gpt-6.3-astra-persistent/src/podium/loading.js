// The linear color pass has different GLSL variants from the display. Warm
// only the exact programs that are about to draw there, one group per frame
// of the return flight. No extra scene, camera, render target or draw.
export function preparation(){
 const prepared=new WeakSet(),textures=new Set(),pending=[]
 function add(root){
   if(prepared.has(root))return
   prepared.add(root)
   pending.push(root)
   root.traverse(o=>{
     const mat=o.material
     if(!mat||prepared.has(mat))return
     prepared.add(mat)
     for(const map of [mat.map,mat.normalMap])if(map&&!prepared.has(map))textures.add(map)
     // Driver and press lettering is bound in onBeforeCompile, not mat.map.
     if(!o.isSkinnedMesh&&!o.isInstancedMesh)return
     const original=mat.onBeforeCompile,key=mat.customProgramCacheKey()
     mat.onBeforeCompile=function(shader,renderer){
       original.call(this,shader,renderer)
       for(const k of ['staffPrint','signage','pressMarks']){
         const map=shader.uniforms[k]?.value
         if(map?.isCanvasTexture&&!prepared.has(map))textures.add(map)
       }
     }
     mat.customProgramCacheKey=()=>key
   })
 }
 function next(renderer,scene,camera){
   if(pending.length){
     const group=pending.shift()
     renderer.compileAsync?.(group,camera,scene).catch(e=>console.warn('Podium shader warmup',e))
   }else if(textures.size){
     const map=textures.values().next().value
     prepared.add(map);textures.delete(map)
     renderer.initTexture?.(map)
   }
 }
 return {add,queue(camera,ready){
   if(ready&&(pending.length||textures.size))camera.userData.prizeWarm=next
   else if(camera.userData.prizeWarm)delete camera.userData.prizeWarm
 }}
}
