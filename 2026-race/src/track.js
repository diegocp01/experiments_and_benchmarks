import * as T from 'three'
import {mix} from './timing'
const paths=[]
let x=0,z=0
for(let i=-600;i<=4250;i++){
 const yaw=.54*Math.sin(i/154-1.05)-.29*Math.sin(i/86+.9)+.22*Math.cos(i/290)
 const y=1.6*Math.sin(i/98-.52)+2.36*Math.cos(i/166)
 paths.push({x,z,y,yaw})
 x-=Math.sin(yaw); z-=Math.cos(yaw)
}
export function path(s){
 const k=Math.floor(s), f=s-k, a=paths[k+600], b=paths[k+601]
 const yaw=mix(a.yaw,b.yaw,f), pitch=Math.atan(b.y-a.y)
 return {x:mix(a.x,b.x,f),y:mix(a.y,b.y,f),z:mix(a.z,b.z,f),yaw,pitch}
}
export function pt(s,x=0,y=0){
 const p=path(s)
 return new T.Vector3(p.x+x*Math.cos(p.yaw),p.y+y,p.z-x*Math.sin(p.yaw))
}
export function place(obj,s,x,y=0,yaw=0){
 const p=path(s)
 obj.position.copy(pt(s,x,y))
 obj.rotation.set(p.pitch,p.yaw+yaw,0,'YXZ')
 return obj
}
export function rng(seed=834){
 return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
}
