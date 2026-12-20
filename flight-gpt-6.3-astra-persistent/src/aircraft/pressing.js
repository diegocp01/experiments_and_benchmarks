import {mix,randomSequence,tau} from './geometry.js'

// Record a tooling pass from the same measured lines and fastener stations
// as the livery. They are drawn into the spare alpha channel after the ink
// and wear, so a highlight sees the indentation and the decal stays flat.
// No additional texture allocation or request, also on the damaged shell.
export function pressing(c,seed){
  if(typeof Path2D==='undefined')return null
  const random=randomSequence(seed*1879)
  const cuts=new Map(),screws=new Map()
  const screwHead=new Path2D(),tools=new Path2D()
  const path=(collection,width)=>{
    const key=Math.max(1,Math.round(width*3))/3
    if(!collection.has(key))collection.set(key,new Path2D())
    return collection.get(key)
  }
  const line=(x,y,a,b,w,strength)=>{
    const p=path(cuts,w*(.65+.58*strength))
    p.moveTo(x,y);p.lineTo(a,b)
  }
  const panel=(x,y,w,h,r)=>{
    const p=path(cuts,2.58)
    p.roundRect(x,y,w,h,r)
  }
  const row=(x,y,a,b,count,r)=>{
    const p=path(screws,.54*r)
    for(let k=0;k<=count;k++){
      const u=mix(x,a,k/count),v=mix(y,b,k/count)
      const radius=r*(.697+.176*random())
      p.moveTo(u+radius,v);p.arc(u,v,radius,0,tau)
      if(r>1.8&&random()<.71){
        const angle=tau*random(),dx=Math.cos(angle)*r*.39,dy=Math.sin(angle)*r*.39
        screwHead.moveTo(u-dx,v-dy);screwHead.lineTo(u+dx,v+dy)
        if(random()>.37){
          screwHead.moveTo(u-dy,v+dx);screwHead.lineTo(u+dy,v-dx)
        }
      }
    }
  }
  const score=(x,y,dx,dy)=>{
    tools.moveTo(x,y);tools.lineTo(x+dx,y+dy)
  }
  const seal=()=>{
    c.save()
    c.strokeStyle='#000';c.lineJoin='round';c.lineCap='round'
    c.globalCompositeOperation='destination-out'
    const stamp=(p,width,alpha)=>{c.lineWidth=width;c.globalAlpha=alpha;c.stroke(p)}
    for(const [width,p] of cuts){
      stamp(p,width*6.7,.031)
      stamp(p,width*2.17,.069)
      stamp(p,width*1.09,.22)
      stamp(p,width*.65,.52)
    }
    for(const [width,p] of screws){
      stamp(p,width*4.54,.042)
      stamp(p,width*1.78,.093)
      stamp(p,width,.305)
    }
    stamp(screwHead,.85,.45)
    stamp(tools,.73,.42)
    c.restore()
  }
  return {line,panel,row,score,seal}
}

// The reconstructed gradient is in metres on the curved, articulated
// surface. A two-pixel shift can represent millimetres on the intake and
// decimetres on a distant slat. Mipmaps filter detail below pixel size.
const depth=/* glsl */`
#ifdef USE_MAP
{
  vec2 uv=vMapUv,dx=dFdx(uv),dy=dFdy(uv);
  vec2 offset=vec2(textureGrad(map,uv+.5*dx,dx,dy).a-textureGrad(map,uv-.5*dx,dx,dy).a,
                   textureGrad(map,uv+.5*dy,dx,dy).a-textureGrad(map,uv-.5*dy,dx,dy).a);
  vec3 Tx=dFdx(-vViewPosition),Ty=dFdy(-vViewPosition);
  vec3 a=cross(Ty,normal),b=cross(normal,Tx);
  float det=dot(Tx,a);
  vec3 slope=(gauge*sign(det)/max(abs(det),1e-12))*(a*offset.x+b*offset.y);
  normal=normalize(normal-slope*inversesqrt(1.+2.63*dot(slope,slope)));
}
#endif
`
export function reliefShader(shader,gauge){
  if(!gauge)return
  shader.uniforms.gauge={value:gauge}
  shader.fragmentShader='uniform float gauge;\n'+shader.fragmentShader
    .replace('#include <normal_fragment_maps>',depth)
    .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float recessDepth=1.-sampledDiffuseColor.a;
      diffuseColor.a=opacity;
      diffuseColor.rgb*=1.-recessDepth*.62;
      roughnessFactor+=.367*recessDepth;
    `)
    .replace('#include <lights_physical_fragment>',`
      #include <lights_physical_fragment>
      material.specularColor*=1.-.87*recessDepth;
      material.specularF90*=1.-.82*recessDepth;
    `)
}
