import {PerspectiveCamera,Scene,Matrix4,Vector3} from 'three'
import {state} from '../src/tower.js'
import {orbit,travel} from '../src/camera.js'
import {createCranes} from '../src/cranes.js'
import assert from 'node:assert/strict'
const camera=new PerspectiveCamera(25.5,1.6,.5,600)
const control=orbit({addEventListener(){}},camera)
const scene=new Scene()
const crane=createCranes(scene)
const pos=new Vector3(),m=new Matrix4()
for(const aspect of [16/9, 390/844,1.18]){
 camera.aspect=aspect
 let maxY=-Infinity,maxX=-Infinity,yt,xt
 for(let i=0;i<1800;i++){
   const t=i/30
   const {coreY,frameY,glassLevels}=state(t)
   assert(coreY>=frameY-.0001&&frameY/3.65>=glassLevels-.0001)
   crane(t,frameY,coreY,0)
   scene.updateMatrixWorld()
   control.update(t,0,1000,{angle:.636-travel(t)})
   camera.updateMatrixWorld()
   scene.traverseVisible(obj=>{
     if(!obj.geometry||obj.isInstancedMesh)return
     const g=obj.geometry
     if(!g.boundingBox)g.computeBoundingBox()
     const b=g.boundingBox
     m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(obj.matrixWorld)
     for(let i=0;i<8;i++){
       pos.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).applyMatrix4(m)
       if(pos.y>maxY){maxY=pos.y;yt=t}
       if(Math.abs(pos.x)>maxX){maxX=Math.abs(pos.x);xt=t}
     }
   })
 }
 console.log(aspect,{maxY,yt,maxX,xt})
 assert(maxY<1&&maxX<1)
}
