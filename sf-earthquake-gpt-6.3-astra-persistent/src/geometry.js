import * as T from 'three'
const unitY=new T.Vector3(0,1,0),a=new T.Vector3(),b=new T.Vector3(),rot=new T.Quaternion(),size=new T.Vector3(),mat=new T.Matrix4(),norm=new T.Matrix3(),vec=new T.Vector3(),white=new T.Color(0xffffff)
const box=new T.BoxGeometry(1,1,1),cyl=new Map()
export class Batch{
 constructor(){this.pos=[];this.nor=[];this.rgb=[];this.index=[];this.uv=[]}
 add(geo,x,y,z,w,h,d,color,q=null){
 let n=this.pos.length/3,c=color?.isColor?color:new T.Color(color)
 mat.compose(a.set(x,y,z),q||rot.identity(),size.set(w,h,d));norm.getNormalMatrix(mat)
 let {position,normal,uv}=geo.attributes
 for(let i=0;i<position.count;i++){
 vec.fromBufferAttribute(position,i).applyMatrix4(mat);this.pos.push(vec.x,vec.y,vec.z)
 vec.fromBufferAttribute(normal,i).applyNormalMatrix(norm);this.nor.push(vec.x,vec.y,vec.z)
 this.rgb.push(c.r,c.g,c.b);this.uv.push(uv?.getX(i)||0,uv?.getY(i)||0)
 }
 if(geo.index)for(let v of geo.index.array)this.index.push(v+n)
 else for(let i=0;i<position.count;i++)this.index.push(i+n)
 return this
 }
 box(x,y,z,w,h,d,color,q){return this.add(box,x,y,z,w,h,d,color,q)}
 beam(x,y,z,X,Y,Z,w,d,color,sides=0){
 b.set(X-x,Y-y,Z-z);let h=b.length()
 if(h<.00001)return
 rot.setFromUnitVectors(unitY,b.normalize())
 if(sides&&!cyl.has(sides))cyl.set(sides,new T.CylinderGeometry(.5,.5,1,sides,1,false))
 this.add(sides?cyl.get(sides):box,(x+X)/2,(y+Y)/2,(z+Z)/2,w,h,d,color,rot)
 }
 geo(){
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.nor,3));g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
 g.setIndex(this.index);g.computeBoundingSphere();return g
 }
 mesh(scene,material=new T.MeshStandardMaterial({vertexColors:true})){
 let mesh=new T.Mesh(this.geo(),material);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);return mesh
 }
}
export function instances(scene,geo,mat,n,cast=true){
 let mesh=new T.InstancedMesh(geo,mat,n)
 mesh.castShadow=cast;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);return mesh
}
export function rod(mesh,i,x,y,z,X,Y,Z,r,d=r){
 b.set(X-x,Y-y,Z-z);let h=b.length()
 rot.setFromUnitVectors(unitY,b.normalize());mat.compose(a.set((x+X)*.5,(y+Y)*.5,(z+Z)*.5),rot,size.set(r,h,d))
 mesh.setMatrixAt(i,mat)
}
