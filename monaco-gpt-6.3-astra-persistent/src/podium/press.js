import * as T from 'three'
import {anchor} from '../terrace/duties.js'
import {batch,clearKit} from '../terrace/kit.js'
import {drawTex,std} from '../world/mesh.js'

// Every photographer wears a distinct pool bib. Keep its digits in the
// clothing shader so they deform with the shoulder blades during a pan.
function bibs(guests){
 const map=drawTex(1024,496,c=>{
   c.textAlign='center';c.textBaseline='middle';c.font='italic 900 99px Arial'
   for(let i=0;i<16;i++){
     const x=i%4*256,y=Math.floor(i/4)*124
     c.fillStyle='#111c29';c.fillRect(x,y,256,124)
     c.fillStyle='#fffaf2';c.fillText(String(62+i*17).padStart(3,'0'),x+128,y+61,214)
     c.fillStyle='#ffbd6c';c.fillRect(x+13,y+112,230,4)
   }
 },false)
 const seen=new Set()
 guests.root.traverse(o=>{
   const m=o.material
   if(!o.isInstancedMesh||!m.map||seen.has(m)||!m.defines?.CREW_DETAIL)return
   seen.add(m)
   const init=m.onBeforeCompile,key=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>key+'-bib'
   m.onBeforeCompile=function(shader,r){
     init.call(this,shader,r)
     shader.uniforms.pressMarks={value:map}
     shader.vertexShader='varying float poolId;\n'+shader.vertexShader
       .replace('#include <project_vertex>', 'poolId=mod(staffID,16.);\n#include <project_vertex>')
     shader.fragmentShader='varying float poolId; uniform sampler2D pressMarks;\n'+shader.fragmentShader
       .replace('#include <roughnessmap_fragment>',`
         #include <roughnessmap_fragment>
         if(mainKit.a==4.&&vSurface.y==1.&&vLocal.z<.024){
           vec2 uv=vec2(.5-vLocal.x/.263,.5+(vLocal.y/altKit.a-.699)/.054);
           if(max(abs(uv.x-.5),abs(uv.y-.5))<.486){
             vec2 cell=vec2(mod(poolId,4.),3.-floor(poolId/4.));
             vec3 number=texture2D(pressMarks,(cell+uv)*.25).rgb;
             diffuseColor.rgb=number*(.29+.711*vSurface.x);
           }
         }
       `)
   }
 })
}
const shots=[.546,1.338,1.836,2.103,2.416,3.396,4.538,4.94,5.853,6.77,7.826,9.817]
export function pool(guests,photographers){
 bibs(guests)
 const material=std({roughness:.497}),black=0x191d22
 const b=batch('Reportage · flashes',{unit:material})
 // The lamp bolts to an offset bracket, keeping clear of the cap brim.
 b.box('unit',0x343a40,-.045,.038,.053,.114,.008,.021)
 b.round('unit',black,-.103,.076,.052,.049,.084,.046,.004)
 b.round('unit',black,-.103,.134,.068,.083,.057,.097,.006)
 b.round('unit',0x6d7c74,-.103,.084,.026,.039,.029,.004,.001)
 b.box('unit',0xa82920,-.103,.061,.027,.009,.006,.006)
 b.box('unit',0xe9e9da,-.103,.134,.119,.074,.047,.012)
 for(let j=0;j<6;j++)b.box('unit',0xadb2b3,-.103,.114+j*.0078,.125,.073,.001,.0014)
 const geometry=b.finish().children[0].geometry
 clearKit()
 const count=photographers.length,pulse=new T.InstancedBufferAttribute(new Float32Array(count),1)
 geometry.setAttribute('pulse',pulse)
 material.onBeforeCompile=s=>{
   s.vertexShader='attribute float pulse; varying float live;\n'+s.vertexShader
     .replace('#include <begin_vertex>', '#include <begin_vertex>\nlive=pulse*smoothstep(.109,.12,position.z);')
   s.fragmentShader='varying float live;\n'+s.fragmentShader.replace('#include <opaque_fragment>',
     'outgoingLight+=live*vec3(24.,27.,31.);\n#include <opaque_fragment>')
 }
 const lamps=new T.InstancedMesh(geometry,material,count)
 lamps.name='Reportage · flashes';lamps.frustumCulled=false;lamps.layers.set(1)
 guests.root.add(lamps)
 const grip=new T.Matrix4()
 return t=>{
    let peak=0
    lamps.count=0
    for(let i=0;i<count;i++){
      const a=photographers[i]
      let k=0
      for(let j=i;j<shots.length;j+=count)k+=Math.exp(-Math.pow((t-shots[j])*35,2))
      peak+=k
      if(!Number.isFinite(a.last))continue
      grip.fromArray(a.row,anchor.grip*16).premultiply(a.matrix)
      lamps.setMatrixAt(lamps.count,grip)
      pulse.setX(lamps.count++,k)
    }
    lamps.instanceMatrix.needsUpdate=pulse.needsUpdate=true
    return .314*peak
 }
}
