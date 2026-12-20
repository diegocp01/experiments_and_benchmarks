import * as T from 'three'
import {canvasMap,mesh,rng,mat} from '../util.js'
import {bezel} from './machining.js'

// A very thin anti-reflection coating. The LCD stays emissive. Its upper
// surface reflects the side opening and its mullion in the LCD's own frame.
// Both the lobe and the cutoff move with the eye, avoiding a printed glare.
let haze
function wipes(){
  if(haze)return haze
  const random=rng(122002)
  haze=canvasMap(512,512,c=>{
    c.fillStyle='#100d0a';c.fillRect(0,0,512,512)
    for(let j=0;j<9;j++){
      const cx=734*random()-130,cy=512*random()
      c.save()
      c.translate(cx,cy);c.rotate(random()*6.283)
      for(let i=0;i<34;i++){
        const radius=171+random()*124
        c.beginPath()
        c.arc(0,0,radius,.04+random()*.14,.47+random()*.44)
        c.strokeStyle='rgba(118,113,119,'+(.016+.095*random())+')'
        c.lineWidth=.36+random()**2*3.12
        c.stroke()
      }
      c.restore()
    }
    for(let i=0;i<1755;i++){
      const x=random()*512,y=random()*512
      c.fillStyle='rgba(235,236,234,'+(.046+.38*random()**2)+')'
      c.fillRect(x,y,random()*.87+.39,random()*.84+.46)
    }
  })
  haze.wrapS=haze.wrapT=T.RepeatWrapping
  haze.colorSpace=T.NoColorSpace
  return haze
}
export function antiGlare(display,x,strength=1){
  const material=display.material
  material.customProgramCacheKey=()=>'Multifunction instrument glass'
  material.onBeforeCompile=shader=>{
    shader.uniforms.wipes={value:wipes()}
    shader.uniforms.glassUnit={value:new T.Vector2(x,strength)}
    shader.vertexShader='varying vec3 lcdEye;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      lcdEye=(-mvPosition.xyz)*mat3(modelViewMatrix);
    `)
    shader.fragmentShader='varying vec3 lcdEye; uniform vec2 glassUnit; uniform sampler2D wipes;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 xy=vMapUv*2.-1.;
        vec3 V=normalize(lcdEye);
        vec3 ray=reflect(-V,normalize(vec3(.018*xy,1.)));
        float dust=texture2D(wipes,vMapUv+glassUnit.x*vec2(.614,1.35)).r;
        vec2 edge=smoothstep(vec2(.82,.865),vec2(1.038),abs(xy));
        float border=max(edge.x,edge.y);
        float fade=pow(1.-clamp(V.z,0.,1.),3.);
        // Broad side aperture and two strips of cool light between shadows.
        vec2 uv=vec2(-ray.x+.165*xy.x,ray.y+.27*xy.y);
        float top=uv.y-.536*uv.x+.346;
        float trim=smoothstep(-.114,.052,top)-smoothstep(.262,.38,top);
        float side=trim*smoothstep(.065,.354,uv.x)*(1.-smoothstep(.473,.715,uv.x));
        float slash=smoothstep(-.03,.018,top)*(1.-smoothstep(.023,.086,top));
        float veil=(1.-smoothstep(-.315,.154,uv.y))*.69+.31;
        float smudge=max(dust-.06,0.);
        vec3 reflected=vec3(.014,.022,.038)*(.056+.45*fade+.175*veil);
        reflected+=vec3(.051,.048,.047)*(side+.24*slash)*(.264+fade);
        reflected+=vec3(.073,.105,.123)*smudge*(.51+.72*side);
        reflected+=vec3(.193,.128,.075)*smoothstep(.053,.602,uv.x)*side*.114;
        vec3 pixels=diffuseColor.rgb;
        pixels*=1.-glassUnit.y*(.274*border+.037*fade);
        pixels+=reflected*glassUnit.y*(1.-border*.61)*(1.-.65*clamp(max(pixels.r,pixels.g),0.,1.));
        diffuseColor.rgb=pixels;
      `)
  }
  return display
}

// A stepped surround and a satin strip on the pressed return. Each inset is
// defined in metres so the glass meets the dark gasket without a light gap.
export function frame(b,x){
  bezel(b,'resin',0x5e6570,x,0,.016,.284,.283,.012,
    [[0,-.005],[0,.0022],[.0021,.0052],[.004,.0062],[.009,.0061],[.011,.0048]])
  bezel(b,'alloy',0x716d66,x,0,.016,.267,.266,.006,
    [[0,.0054],[.00089,.00634],[.00205,.0062]])
  bezel(b,'rubber',0x161a21,x,0,.016,.264,.263,.006,
    [[0,.0057],[.0019,.0089],[.0046,.0105],[.0101,.0105],[.0121,.00935]])
  for(const a of [-1,1])for(const j of [-1,1])b.rivet(x+a*.134,j*.133,.0222,.00346)
  for(let i=0;i<3;i++){
    const a=x-.087+i*.018
    b.block('rubber',0x0e1117,a,-.133,.023,.015,.0075,.0024,.09)
    b.block('coat',0x676971,a,-.1327,.025,.0122,.0056,.0027,.112)
  }
  b.pin('rubber',0x23262d,x+.098,-.132,.024,.0068,.0044)
  b.pin('coat',0x898b82,x+.098,-.132,.027,.0046,.0037,0,14,.88)
  b.block('alloy',0x999388,x-.041,-.133,.0225,.037,.0021,.0012)
}

// Project each button's own part of a printed plate onto its raised cap.
// All the front faces share one material, with no transparent text layer.
export function raisedKeys(root,b,plate,width,height,z,keys){
  const p=[],uv=[],idx=[]
  for(const [x,y,w,h,lift=.0056] of keys){
    b.block('rubber',0x11141b,x,y,z+.0013,w+.0012,h+.0017,.0026,.071)
    b.block('coat',0x42464d,x,y,z+.5*lift,w-.0009,h-.0007,lift-.00034,.092)
    const n=p.length/3
    for(const [a,k] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const u=x+a*(w*.5-.00125),v=y+k*(h*.5-.00117)
      p.push(u,v,z+lift);uv.push(.5+u/width,.5+v/height)
    }
    idx.push(n,n+1,n+2,n,n+2,n+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  const m=mat(0xe4e3dd,.425,.081,{map:plate})
  const caps=mesh(root,g,m)
  caps.name='Printed selector caps'
  return caps
}
