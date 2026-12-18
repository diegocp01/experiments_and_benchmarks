import * as T from '../vendor/three.module.min.js';

// All the hot cores can share a depth-writing draw. Smoke and flame
// cannot. A cloud behind a flying stone and another in front have to
// bracket the stone in the transparent list. Keep a pool of single
// volume draws with one shared program. Three projects the actual
// centre for each observer, including the reflected one in the moat.
export function volumes(parent,base,material,attributes){
 const pool=[];
 function create(){
  const g=new T.InstancedBufferGeometry().copy(base);
  g.instanceCount=1;g.boundingSphere=new T.Sphere();
  const buffers=attributes.map(([key,attr])=>{
   const single=new T.InstancedBufferAttribute(new Float32Array(attr.itemSize),attr.itemSize);
   single.setUsage(T.DynamicDrawUsage);
   g.setAttribute(key,single);
   return single;
  });
  const mesh=new T.Mesh(g,material);
  mesh.frustumCulled=false;mesh.renderOrder=8;mesh.layers.set(1);parent.add(mesh);
  return {mesh,buffers,bounds:g.boundingSphere};
 }
 return count=>{
  while(pool.length<count)pool.push(create());
  for(let i=0;i<pool.length;i++){
   const {mesh,buffers,bounds}=pool[i];
   mesh.visible=i<count;
   if(!mesh.visible)continue;
   for(let j=0;j<buffers.length;j++){
    buffers[j].copyAt(0,attributes[j][1],i);
    buffers[j].needsUpdate=true;
   }
   bounds.center.fromArray(buffers[0].array);
   bounds.radius=buffers[0].array[3];
  }
 };
}
