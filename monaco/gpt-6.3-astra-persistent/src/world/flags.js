import {sunDir} from './lighting.js'
import * as T from 'three'
import {Batch,vec,root,lambert,std,drawTex,pos,tint,rng} from './mesh.js'
const {sin,cos,PI}=Math
// The cloth coordinates are in metres. Integrating unit-length tangents, in
// place of displacing a rigid rectangle, keeps the free edge from stretching.
function fabric(){
 let tex=drawTex(1024,2048,(c,w)=>{
  for(let i=0;i<3;i++){
   let y=i*684
   c.fillStyle=['#f5f3e9','#102746','#fbefe5'][i];c.fillRect(0,y,1024,680)
   if(i===0){c.fillStyle='#ed1237';c.fillRect(0,y,1024,340)}
   if(i===1){
    // Original nautical pennant with laurel branches and a small gold crown.
    c.save();c.translate(512,y+354)
    c.fillStyle='#ffca66';c.strokeStyle='#ffca66';c.lineWidth=9
    for(let d of [-1,1]){
      c.save();c.scale(d,1);c.beginPath();c.moveTo(-35,221);c.quadraticCurveTo(230,163,188,-99);c.stroke()
      for(let j=0;j<10;j++){
        let t=j/9,x=377*t*(1-t)+.932*197*t*t,y=219*(1-t)**2+312*t*(1-t)-99*t*t
        for(let s of [-1,1]){
          c.beginPath();c.ellipse(x+23*s,y-24,13,43,s*(.96-.47*t)+.743*(1-t),0,PI*2);c.fill()
        }
      }
      c.restore()
    }
    c.beginPath();c.moveTo(-114,-129);c.lineTo(-154,-219);c.lineTo(-64,-185);c.lineTo(0,-246);c.lineTo(64,-185);c.lineTo(154,-219);c.lineTo(114,-129);c.closePath();c.fill()
    c.fillRect(-109,-117,218,14)
    for(let x of [-154,0,154]){c.beginPath();c.arc(x,x?-227:-253,12,0,2*PI);c.fill()}
    c.font='italic 700 213px Georgia';c.textAlign='center';c.fillText('M',-9,101)
    c.restore()
   }
   if(i===2){c.fillStyle='#154990';c.fillRect(0,y,341,680);c.fillStyle='#e7273d';c.fillRect(682,y,342,680)}
   c.strokeStyle='#161b2a40';c.lineWidth=2;c.strokeRect(9,y+8,1006,664)
   c.strokeStyle='#fffbec67';c.setLineDash([5,4]);c.strokeRect(11,y+11,1000,656);c.setLineDash([])
   c.fillStyle='#fff9e3';c.fillRect(0,y,20,680)
  }
 },false)
 return tex
}
const travel=`
uniform float windTime;
attribute vec4 rig;
varying float fold;
vec3 pennant(vec3 base){
 float t=windTime;
 float w=rig.x;
 vec2 st=rig.zw;
 float v=st.y;
 float offset=dot(base.xz,vec2(.026,.014));
 float gust=.61+.26*sin(t*1.481+offset)+.17*sin(t*2.431-.688*offset);
 float a=rig.y+.12*sin(t*.62+offset);
 vec2 fwd=vec2(cos(a),sin(a));
 vec2 right=vec2(-fwd.y,fwd.x);
 vec3 pos=base;
 vec3 tangent;
 for(int k=0;k<7;k++){
   float u=st.x*(float(k)+.5)/7.;
   float phase=9.02*u+offset-4.13*t+.92*v+1.33*gust;
   float horizontal=(.32+.28*u)*sin(phase)+.253*sin(phase*1.83+v*.31)+.14*sin(18.*u-8.1*t+offset);
   float vertical=.006-(1.-gust)*(.22+.49*u)+.108*cos(phase*1.24+v*.54);
   vec2 drift=fwd*cos(horizontal)+right*sin(horizontal);
   tangent=vec3(drift.x*cos(vertical),sin(vertical),drift.y*cos(vertical));
   pos+=tangent*st.x*w/7.;
 }
 pos.y-=w*v*.661;
 pos.y+=.078*w*v*st.x*sin(5.*st.x-3.3*t+offset);
 fold=clamp(.63+.51*dot(tangent.xz,vec2(.29,.96))+.28*gust,.33,1.24);
 return pos;
}`
export function ensigns(parent){
 const fabricBatch=new Batch(),poles=new Batch(),rig=[],tick={value:0}
 function fly(p,h,w,style,angle){
  const high=p.clone().add(vec(0,h,0))
  const white=0xddddd3
  poles.pole(p.clone().add(vec(0,h/2,0)),.051,h+.2,white,10)
  poles.pole(p.clone().add(vec(0,h/3.17,0)),.063,h*.64,0xb2b6b4,9)
  poles.pole(high,.076,.083,0x664e28,8)
  poles.oval(high.clone().add(vec(0,.127,0)),.094,.116,.094,0xdbad5e,0,9)
  poles.pole(p.clone().add(vec(.088,h/2,0)),.006,h,0xfdf2c6,3)
  const base=high.clone().add(vec(-.035,0,.024))
  const nx=29,ny=14
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const i=x/nx,j=y/ny,k=(x+1)/nx,l=(y+1)/ny
    for(let [u,v] of [[i,j],[k,j],[k,l],[i,l]])rig.push(w,angle,u,v)
    fabricBatch.quad(base,base,base,base,white,i,1-(style*684+2+676*j)/2048,k,1-(style*684+2+676*l)/2048)
  }
 }
 for(const [s,d,h,w,k,angle] of [[-135,18.96,12.95,3.685,0,2.91],[-146,19.43,12.63,3.05,1,3.19],[-110,17.56,10.5,3.28,0,3.01],[-88,17.4,11.6,3.05,2,2.86],[-79,17.55,11.53,3.14,0,3.08],[-194,19.3,11.52,3,1,3.15],[-206,19.28,11.52,3.6,0,3.22],[134,19.32,12,3.2,0,2.82],[205,19.8,11,3,0,2.79],[876,-10.22,11.84,3.7,0,3.23],[905,19.69,13.62,3.96,0,3.04],[2439,22.4,12,3.41,0,3.12],[2786,-19.7,10.44,3.53,2,2.95],[2801,-19.72,10.43,3.56,0,3.22],[2832,-19.8,12.66,3.78,1,3.14]])fly(pos(s,d,0),h,w,k,angle)
 fly(vec(-35,84.42,452.6),9.64,4.95,0,3.63)
 const mast=poles.mesh(parent,std({metalness:.46,roughness:.52}),true,true,'Flagstaffs')
 const material=lambert({side:T.DoubleSide,map:fabric()})
 material.onBeforeCompile=s=>{
   s.uniforms.windTime=tick
   s.vertexShader=travel+'\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=pennant(position);').replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(.1,.62,.67);')
   s.fragmentShader='varying float fold;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     vec3 n=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
     vec3 toward=mat3(viewMatrix)*vec3(${sunDir.toArray().join(',')});
     normal=n*(dot(n,toward)>0.?1.:-1.);
    `).replace('#include <opaque_fragment>',`
     outgoingLight=(outgoingLight+diffuseColor.rgb*.38)*fold;
     #include <opaque_fragment>
    `)
 }
 const mesh=fabricBatch.mesh(parent,material,false,true,'Race day standards')
 mesh.geometry.setAttribute('rig',new T.Float32BufferAttribute(rig,4))
 mesh.geometry.boundingSphere.radius+=5
 return {update:t=>tick.value=t}
}
