// Cut-and-sewn presentation standards and the white-red flags above the
// grandstands. Each span integrates a travelling bend without stretching.
import * as T from 'three'
import {Batch,vec,lambert,std,drawTex,root} from '../world/mesh.js'
const {sin,cos,PI}=Math
function pennon(){
 return drawTex(1024,1024,(c,w,h)=>{
  c.fillStyle='#f5f4ed';c.fillRect(0,0,w,h)
  c.fillStyle='#d90129';c.fillRect(0,0,w,256)
  for(let i=0;i<14;i++)for(let j=0;j<7;j++)if((i+j)%2===0){
     c.fillStyle='#161719';c.fillRect(i*1024/14,512+j*512/7,1024/14+1,512/7+1)
  }
  c.setLineDash([5,3]);c.lineWidth=2
  for(let y of [0,512]){
    c.fillStyle='#f5eee9';c.fillRect(0,y,19,512)
    c.strokeStyle='#1c192950';c.strokeRect(8,y+7,1006,498)
    c.strokeStyle='#fcfce568';c.strokeRect(11,y+10,1000,492)
    c.fillStyle='#fffcf6';c.fillRect(0,y,1024,4)
  }
 },false)
}
export function flags(stage){
 const poles=new Batch(),cloth=new Batch(),coords=[],clock={value:0}
 for(let d of [-1,1]){
   for(let i=0;i<2;i++){
     const x=d*(i?10.809:8.879),z=3.935+i*.681,y=i?5.96:6.927
     const width=i?2.519:3.171
     poles.pole(vec(x,y*.5,z),.044,y,0xd2d1c2)
     poles.pole(vec(x,1.09,z),.064,2.097,0xa3a5a4)
     poles.pole(vec(x,.132,z),.197,.171,0x3e3f46)
     poles.oval(vec(x,y+.058,z),.088,.106,.088,0xf6d393)
     const base=vec(x,y-.016,z),nx=25,ny=11
     for(let a=0;a<nx;a++)for(let b=0;b<ny;b++){
       let s=a/nx,t=b/ny,u=(a+1)/nx,v=(b+1)/ny
       const off=i?.002:.502
       for(const [r,h] of [[s,t],[u,t],[u,v],[s,v]])coords.push(r,h,width,.896+.136*i)
       cloth.quad(base,base,base,base,0xffffff,s,off+.496*(1-t),u,off+.496*(1-v))
     }
   }
 }
 poles.mesh(stage,std({roughness:.379,metalness:.593}),true,true,'Podium · flagstaffs')
 const sail=lambert({map:pennon(),side:T.DoubleSide})
 sail.onBeforeCompile=s=>{
  s.uniforms.poleTime=clock
  s.vertexShader='attribute vec4 fold; uniform float poleTime; varying float wave;\n'+s.vertexShader
   .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(.23,.32,-.44);')
   .replace('#include <begin_vertex>',`
   vec3 transformed=position;
   float clock=poleTime;
   float edge=fold.x,w=fold.z,v=fold.y;
   float offset=position.x*.056+position.z*.78;
   float gust=.625+.212*sin(1.49*clock+offset)+.166*sin(2.36*clock-.514*offset);
   for(int j=0;j<8;j++){
     float u=edge*(float(j)+.5)*.125;
     float phase=9.16*u-4.21*clock+v+.632*gust+offset;
     float az=fold.w+(.269+.481*u)*sin(phase)+.266*sin(phase*1.76+v*.424)+.151*sin(17.*u-7.211*clock);
     float el=-.228*(1.-gust)+.119*cos(1.17*phase+.32*v);
     transformed+=edge*w*.125*vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));
     wave=.761+.336*cos(az);
   }
   transformed.y-=w*v*.568;
   transformed.y+=.047*w*v*edge*sin(6.*edge-3.45*clock+offset);
   `)
  s.fragmentShader='varying float wave;\n'+s.fragmentShader
   .replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     vec3 n=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
     normal=n*(dot(n,mat3(viewMatrix)*vec3(.602,.693,.493))>0.?1.:-1.);
   `).replace('#include <opaque_fragment>',`
     outgoingLight=(outgoingLight+diffuseColor.rgb*.34)*wave;
     #include <opaque_fragment>
   `)
 }
 const flag=cloth.mesh(stage,sail,false,true,'Podium · standards')
 flag.geometry.setAttribute('fold',new T.Float32BufferAttribute(coords,4))
 flag.geometry.boundingSphere.radius+=4;flag.layers.set(1)
 return (time,distance)=>{clock.value=time;flag.visible=distance<354}
}
