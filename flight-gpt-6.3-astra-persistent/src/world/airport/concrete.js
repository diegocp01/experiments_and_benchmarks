import * as T from 'three'
import {sunDir,shaderEnd,worldVertex} from '../../util.js'
import {GROUND} from './geometry.js'
import {apronX,apronZ} from './terminal.js'
import {aerial} from '../terrain.js'

// Cover only the occupied hardstands. The original georeferenced orthophoto
// beneath the scenery contains parked aircraft photographed on earlier days.
const stands=[
  [[112,531],[125,505],[169,501],[171,491],[315,491],[358,522],[397,572],[397,626],[362,664],[141,664],[109,635]],
  [[152,777],[181,751],[392,750],[440,718],[487,742],[495,862],[467,900],[157,900]],
  [[517,754],[659,754],[659,907],[638,929],[540,929],[517,910]],
  [[697,732],[800,732],[833,750],[895,750],[895,852],[807,926],[721,926],[702,902]],
  [[711,529],[774,535],[807,563],[888,563],[908,586],[908,671],[884,701],[716,701]],
  [[696,533],[642,502],[716,443],[716,229],[745,190],[808,190],[847,231],[847,374],[909,391],[928,415],[928,465],[896,494],[802,494]],
  [[464,398],[464,144],[496,100],[539,80],[568,84],[615,119],[625,171],[625,411],[588,458],[531,448]]
]
const remote=[
  [[213,-2749],[551,-2749],[551,-2543],[213,-2543]],
  [[302,-2471],[623,-2471],[623,-2328],[302,-2328]],
  [[353,-2088],[639,-2088],[639,-1962],[353,-1962]],
  [[676,-3629],[898,-3863],[953,-3807],[808,-3537]],
  [[118,-3826],[397,-3927],[588,-3820],[483,-3670],[202,-3626]]
]

export function hardstands(parent){
  const pos=[],indices=[]
  for(const footprint of [...stands.map(p=>p.map(([x,z])=>[apronX(x),apronZ(z)])),...remote]){
    const base=pos.length/3
    const vertices=footprint.map(([x,z])=>new T.Vector2(x,-z))
    for(const tri of T.ShapeUtils.triangulateShape(vertices,[]))indices.push(...tri.map(i=>i+base))
    for(const [x,z] of footprint)pos.push(x,GROUND+.007,z)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices)
  const mat=new T.ShaderMaterial({
    uniforms:{lightDir:{value:sunDir}},vertexShader:worldVertex,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 lightDir;
      varying vec3 vWorld;
      ${aerial}
      float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1237,.1133,.1178));a+=dot(a,a.yzx+18.43);return fract((a.x+a.y)*a.z);}
      float noise(vec2 p){
        vec2 a=floor(p),s=fract(p);
        s=s*s*(3.-2.*s);
        return mix(mix(hash(a),hash(a+vec2(1,0)),s.x),mix(hash(a+vec2(0,1)),hash(a+1.),s.x),s.y);
      }
      void main(){
        #include <logdepthbuf_fragment>
        vec2 p=vWorld.xz,slab=p/6.1,deriv=fwidth(slab);
        vec2 line=abs(fract(slab+.5)-.5);
        vec2 edge=(1.-smoothstep(.006-deriv*.51,.006+deriv*.51,line))*(1.-smoothstep(.045,.271,deriv));
        float tint=.033*hash(floor(slab))+.053*noise(p*.042)+.08*noise(p*.0054)+.022*noise(p*.41);
        tint+=.272-.126*max(edge.x,edge.y);
        vec3 c=vec3(.988,.968,.958)*tint;
        c*=vec3(.275,.29,.353)+vec3(.422,.247,.152);
        c+=vec3(.041,.044,.056)*pow(1.-abs(normalize(vWorld-cameraPosition).y),4.);
        gl_FragColor=vec4(aerial(c,vWorld),1.);
        ${shaderEnd}
      }`
  })
  const deck=new T.Mesh(g,mat)
  deck.name='Terminal and maintenance hardstands'
  parent.add(deck)
}
