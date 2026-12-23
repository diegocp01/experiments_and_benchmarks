import * as T from 'three';
import {marbleTop} from './bistro.js';
import {windowOptics,opticalShader} from './prism.js';
import {liveScreen} from './handset.js';
import {watchSurfaces} from './watch.js';
import {sunDir} from '../world/lighting.js';
import {assetURL} from '../assets.js';
import {seeded,canvasTexture,contactTexture,tau} from './kit.js';

function fingerFilm() {
  return canvasTexture(1024,512,c=>{
    c.fillStyle='#000'; c.fillRect(0,0,1024,512);
    const rnd=seeded(456);
    for(let i=0;i<17;i++){
      c.save(); c.translate(rnd()*1024,25+rnd()**2*425);c.rotate(rnd()*3);
      for(let j=0;j<11;j++){
        c.beginPath();c.ellipse(0,-j*.2,1+j*.95,1+j*1.55,.21,-1.4+rnd(),3.5+rnd());c.strokeStyle='rgba(255,255,255,'+(.22+rnd()*.41)+')';c.lineWidth=.72;c.stroke();
      } c.restore();
    }
    for(let i=0;i<2100;i++){
      const x=rnd()*1024,y=rnd()*512;c.fillStyle='rgba(255,255,255,'+(.04+rnd()*.17)+')';c.fillRect(x,y,.7,rnd()**3*9+.7);
    }
  });
}

function profile(shader) {
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`
    #include <common>
    attribute vec3 profile;
    varying vec3 vSection;
  `).replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vSection=profile;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
    #include <common>
    varying vec3 vSection;
    float strip(float c,float w){
      return 1.-smoothstep(.0,w+fwidth(c),abs(c));
    }
  `);
}

// Subpixel highlights on glass need a sharper, more directional response than
// the building-scale environment mip. Profile coordinates stay local to each
// vessel even after the geometry is combined into one draw.
function crystal(rail=false,stone,optics=null){
  const m=new T.MeshStandardMaterial({metalness:.13,roughness:rail?.13:.051,vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false});
  if(rail){m.map=fingerFilm();m.map.colorSpace=T.NoColorSpace}
  m.forceSinglePass=true;
  m.userData={order:rail?3:8,casts:false,receives:false};
  m.customProgramCacheKey=()=>rail?'lobby-rail-8':optics?'window-flute-1':'lobby-flute-7';
  m.onBeforeCompile=shader=>{
    if(optics)opticalShader(shader,optics);
    if(!rail)profile(shader);
    else {
      // Project a reflection ray into the apartment. The plate and the
      // pedestal are in this same coordinate frame, even during the dive.
      shader.uniforms.railStone={value:stone};
      const vars='varying vec3 railPoint,railNormal,railEye;';
      shader.vertexShader=vars+'\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        railPoint=position;railNormal=normal;
        railEye=mvPosition.xyz*mat3(modelViewMatrix);
      `);
      shader.fragmentShader=vars+'\nuniform sampler2D railStone;\n'+shader.fragmentShader;
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',rail?'float residue=texture2D(map,vMapUv).r;':'float residue=0.;')
      .replace('#include <opaque_fragment>',`
        float inner=abs(dot(normal,normalize(vViewPosition)));
        float fres=pow(1.-inner,3.);
        vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float sky=smoothstep(-.09,.22,reflected.y);
        float brilliance=clamp(length(totalSpecular),.0,1.);
        ${rail?`
        vec3 path=reflect(normalize(railEye),normalize(railNormal));
        float dist=railPoint.y/max(-path.y,.013);
        vec2 hit=railPoint.xz+path.xz*dist;
        vec3 stone=texture2D(railStone,hit*.385).rgb;
        vec2 tile=abs(fract((hit+vec2(.45,.053))/vec2(.9,.954)+.5)-.5);
        vec2 seam=smoothstep(vec2(.001),vec2(.005)+fwidth(tile),tile);
        vec3 room=stone*vec3(.758,.7,.607)*(.51+.49*seam.x*seam.y);
        room*=1.-.74*smoothstep(1.16,2.79,hit.y);
        float stemT=clamp(dot(vec2(${marbleTop.x},${marbleTop.z})-railPoint.xz,path.xz)/max(.001,dot(path.xz,path.xz)),0.,dist);
        vec2 base=railPoint.xz+stemT*path.xz-vec2(${marbleTop.x},${marbleTop.z});
        float leg=1.-smoothstep(.026,.041,length(base));
        float foot=1.-smoothstep(.153,.245,length(hit-vec2(${marbleTop.x},${marbleTop.z})));
        room=mix(room,vec3(.034,.028,.019),max(leg,foot));
        float exterior=max(smoothstep(3.83,4.46,hit.y),smoothstep(-.19,-.024,path.y));
        room=mix(room,mix(vec3(.018,.023,.03),vec3(.45,.689,.96),sky),exterior);
        float cut=1.-smoothstep(.0008,.0029,min(vMapUv.x,1.-vMapUv.x));
        float sheen=1.-smoothstep(.19,.57,inner);
        outgoingLight=.028*totalDiffuse+totalSpecular*2.06+room*vec3(.89,.997,1.02);
        outgoingLight+=residue*vec3(.51,.52,.51)*(.76+1.1*sheen);
        outgoingLight=mix(outgoingLight,vec3(.041,.105,.09),cut*.78);
        diffuseColor.a=clamp(.153+.473*fres+.143*sheen+.236*residue+.19*brilliance+.25*cut,0.,.78);
        `:`
        float shaft=step(length(vSection.xz),.008)*step(.009,vSection.y)*step(vSection.y,.113);
        float foot=step(abs(vSection.y-.004),.0055)*step(length(vSection.xz),.034);
        float bead=step(.215,length(vSection));
        float striplight=strip(reflected.x-.31,.076)*.76+strip(reflected.z+.84,.052)*.68;
        float warm=strip(reflected.x+.58,.054)*(.8+.2*sky)+strip(reflected.y+.3,.109)*.39;
        float frame=strip(reflected.z-.13,.094)+strip(reflected.x+.01,.063);
        float sunspot=pow(max(0.,dot(reflected,vec3(${sunDir.toArray().join(',')}))),65.);
        float rim=strip(vSection.y-.240,.0012);
        vec3 base=mix(vec3(.024,.018,.013),vec3(.47,.639,.84),sky);
        vec3 reflection=base+vec3(1.28,1.41,1.59)*striplight+vec3(1.23,.832,.43)*warm;
        reflection=mix(reflection,vec3(.019,.017,.014),frame*.65);
        outgoingLight=reflection*.83+.093*totalDiffuse+2.36*totalSpecular;
        outgoingLight+=vec3(2.23,1.99,1.75)*(sunspot+.15*rim+.14*shaft);
        diffuseColor.a=clamp(.037+.79*fres+.37*brilliance+.375*sunspot+.117*striplight+.089*frame+
          .112*warm+.228*rim+.173*shaft+.105*foot+.042*bead,.032,.92);
        ${optics?`
        float elev=dot(normalize(vViewPosition),mat3(viewMatrix)*vec3(0.,1.,0.));
        float height=.19+.058*max(elev,0.)/max(.05,sqrt(1.-elev*elev));
        float lensArea=smoothstep(height,height+.007,vSection.y)*(1.-smoothstep(.238,.241,vSection.y));
        float clearPart=max(lensArea,max(foot,shaft*.976))*fluteLens.w;
        if(clearPart>.01){
          float theta=1.-inner;
          float edgeGlow=strip(length(vSection.xz)-.029,.00161)*foot;
          float power=mix(.068+.107*theta+.261*shaft,.019+.115*edgeGlow,foot);
          vec3 behind=throughGlass(normal,.03,vViewPosition.z,power,outgoingLight);
          float ratio=clamp(diffuseColor.a*.64+.46*theta*theta,0.,.94);
          float extra=.023+.106*striplight+.209*edgeGlow+.72*fres+.77*sunspot;
          ratio=mix(ratio,min(.918,extra),foot);
          vec3 bevel=reflection+totalSpecular*1.34+vec3(.51,.434,.317)*edgeGlow;
          vec3 base=behind*mix(vec3(1.),vec3(.983,.994,1.037),foot);
          outgoingLight=mix(outgoingLight,mix(base,bevel,ratio),clearPart);
          diffuseColor.a=mix(diffuseColor.a,mix(.937,.693,foot),clearPart);
        }
        // Condensate droplets carry their unit sphere in vSection. Their
        // glints change as the light and view direction cross each other.
        float drop=smoothstep(.34,.58,length(vSection));
        diffuseColor.a*=1.-drop*(.288+.147*cos(fluteTime*.885+vSection.y*3.));
        `:''}
        `}
        #include <opaque_fragment>
      `);
  };
  return m;
}
function brut(optics=null) {
  const m=new T.MeshStandardMaterial({metalness:.045,roughness:.102,vertexColors:true,transparent:true,depthWrite:false,opacity:.68});
  m.userData={order:6};
  m.customProgramCacheKey=()=>optics?'window-brut-1':'suite-brut-1';
  m.onBeforeCompile=shader=>{
    if(optics)opticalShader(shader,optics);
    profile(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float face=abs(dot(normal,normalize(vViewPosition)));
      float edge=pow(1.-face,1.54);
      float dry=smoothstep(.34,.57,diffuseColor.r);
      float top=smoothstep(.62,.96,inverseTransformDirection(normal,viewMatrix).y);
      float radius=length(vSection.xz);
      float thick=smoothstep(.008,.026,radius);
      vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float line=strip(r.x-.37,.121)+.62*strip(r.z+.77,.12);
      float shade=clamp(1.76*length(totalDiffuse),.24,.91);
      float e=.215+.59*edge+.49*top+.36*line+.38*(1.-thick);
      vec3 light=mix(vec3(.50,.256,.066),vec3(1.33,.846,.294),e);
      light=mix(light,vec3(1.476,1.159,.638),top*.75);
      outgoingLight=mix(outgoingLight+.061*diffuseColor.rgb,
        shade*(.71*light+.18*totalDiffuse)+totalSpecular*1.68,dry);
      diffuseColor.a=mix(.641,.564+.169*edge+.102*top,dry);
      ${optics?`
      if(dry>.5&&vSection.y>.109){
        float depth=clamp(sqrt(max(.0,1.-edge))*.91*thick,.07,1.);
        vec3 ray=throughGlass(normal,.031,vViewPosition.z,1.07,outgoingLight);
        vec3 glassRay=ray*exp(-vec3(.166,.831,2.744)*depth);
        float sparkle=pow(max(dot(r,vec3(${sunDir.toArray().join(',')})),.0),38.);
        float wall=strip(abs(dot(normal,normalize(vViewPosition)))-.339,.141);
        float flare=strip(r.y+.594,.163)*(.14+.86*strip(r.x-.3,.517));
        vec3 lightPool=vec3(.851,.448,.081)*(.108+.55*edge+.417*line+.73*(1.-thick)+.744*flare);
        vec3 volume=.693*glassRay+lightPool+vec3(1.47,1.12,.544)*sparkle;
        volume=volume*(1.-.281*wall)+vec3(.343,.27,.141)*strip(r.z-.043,.074);
        vec2 at=vSection.xz;
        float ring=smoothstep(.022,.026,radius);
        float ripple=sin(134.*at.x+.78*sin(at.y*241.+fluteTime*2.1)+fluteTime*2.7);
        float wave=sin(357.*length(at+vec2(.007,-.008))-fluteTime*6.);
        vec3 surface=.192*glassRay+vec3(.599,.338,.071);
        float rim=smoothstep(.025,.0266,radius)*(.43+.23*sin(287.*at.x+.7*ripple));
        surface+=vec3(1.65,1.31,.64)*(rim+.21*ring+.031*ripple+.019*wave+.147*line);
        volume=mix(volume,surface,top)+1.18*totalSpecular;
        outgoingLight=mix(outgoingLight,volume,fluteLens.w);
        diffuseColor.a=mix(diffuseColor.a,.937,fluteLens.w);
      }
      `:''}
      #include <opaque_fragment>
    `);
  };
  return m;
}

export function crystalPair(table,breeze) {
  const optics=windowOptics(table,breeze);
  for(const m of table.children){
    if(m.name.endsWith(' / stone')){
      m.material=m.material.clone();m.material.color.setRGB(1.68,1.44,1.211);
    }
    if(m.name.endsWith(' / ceramic')){
      const fruit=m.material=m.material.clone();
      fruit.roughness=.243;
      fruit.customProgramCacheKey=()=>'suite-olives-1';
      fruit.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec2 orchard;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\n orchard=uv;');
        shader.fragmentShader='varying vec2 orchard;\n'+shader.fragmentShader
          .replace('#include <opaque_fragment>',`
            vec2 pore=floor(orchard*127.);
            float speck=fract(41.234*fract(dot(pore,vec2(.1391,.17833))));
            float cured=1.-smoothstep(.44,.571,diffuseColor.g/max(.0021,diffuseColor.r));
            vec3 glow=mix(vec3(.056,.034,.005),vec3(.014,.005,.002),cured);
            float edge=1.-abs(dot(normal,normalize(vViewPosition)));
            outgoingLight+=glow*(.51+.74*edge);
            outgoingLight+=diffuseColor.rgb*.36;
            outgoingLight*=1.-.163*smoothstep(.877,.987,speck);
            #include <opaque_fragment>
          `);
      };
    }
    if(m.name.endsWith(' / glass'))m.material=crystal(false,null,optics);
    if(m.name.endsWith(' / drink')){
      m.material=brut(optics);m.onBeforeRender=optics.copy;
    }
  }
  return optics.follow;
}

// The handrail's narrow glints need a sharper response than the rough PMREM
// mip on the building. An analytic horizon lobe fills the subpixel highlights.
function inox(){
  const m=new T.MeshStandardMaterial({metalness:.91,roughness:.128,vertexColors:true});
  m.customProgramCacheKey=()=>'suite-inox-1';
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float sky=smoothstep(-.025,.055,reflected.y);
      float horiz=1.-smoothstep(0.,.115,abs(reflected.y+.22));
      vec3 balcony=mix(vec3(.074,.044,.028),vec3(.245,.532,1.016),sky);
      float warm=1.-smoothstep(.034,.173,abs(reflected.y+.47));
      float glint=1.-smoothstep(.029,.184,abs(reflected.y-.67-.057*reflected.x));
      float lip=1.-smoothstep(.01,.101,abs(reflected.y-.896));
      balcony+=warm*vec3(.86,.588,.349)+horiz*vec3(1.25,.94,.51);
      balcony+=glint*vec3(1.68,1.83,2.41)+lip*vec3(.36,.48,.68);
      outgoingLight=.54*outgoingLight+.81*balcony*diffuseColor.rgb;
      #include <opaque_fragment>
    `);
  };
  return m;
}
function eyewear(){
  const m=new T.MeshStandardMaterial({metalness:.37,roughness:.091,vertexColors:true});
  m.customProgramCacheKey=()=>'suite-lens-1';
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float sky=smoothstep(-.034,.167,reflected.y);
      float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      float glint=1.-smoothstep(.012,.064,abs(reflected.y+.031));
      vec3 tint=mix(vec3(.006,.007,.008),vec3(.032,.061,.103),sky);
      outgoingLight=.28*totalDiffuse+.26*totalSpecular+tint*(.54+edge*.66)+glint*vec3(.076,.067,.053);
      #include <opaque_fragment>
    `);
  };
  return m;
}
function wineLabel() {
  return canvasTexture(512,512,(c,w,h)=>{
    c.fillStyle='#f0e8cb';c.fillRect(0,0,w,h);c.strokeStyle='#9d6c32';c.lineWidth=4;
    c.strokeRect(10,10,492,492);c.lineWidth=1.5;c.strokeRect(20,20,472,472);
    c.textAlign='center';c.fillStyle='#292728';
    c.font='300 22px Georgia';c.fillText('C H A M P A G N E',256,72);
    c.fillStyle='#94682e';c.font='italic bold 102px Georgia';c.fillText('C',256,193);
    c.lineWidth=2;c.beginPath();c.ellipse(256,156,49,61,0,0,tau);c.stroke();
    c.fillStyle='#282426';c.font='44px Georgia';c.fillText('MAISON CALVI',256,280);
    c.font='italic 28px Georgia';c.fillText('Blanc de Blancs',256,327);
    c.strokeStyle='#94682e';c.beginPath();c.moveTo(70,356);c.lineTo(442,356);c.stroke();
    c.font='24px Georgia';c.fillText('B R U T   •   2 0 1 8',256,400);
    c.font='18px Georgia';c.fillText('R E I M S    F R A N C E',256,461);
  })
}
function printing(){
  return canvasTexture(512,704,(c,w,h)=>{
    c.fillStyle='#ac1223';c.fillRect(0,0,w,h);c.fillStyle='#f9f0dc';
    c.font='bold 94px Helvetica Neue, Arial';c.fillText('MONACO',26,124);
    c.font='bold 35px Helvetica Neue, Arial';c.fillText('GRAND PRIX',35,171);
    c.font='20px Georgia';c.fillText('P R I N C I P A U T É',35,55);
    c.fillStyle='#18191c';c.beginPath();c.moveTo(-4,455);c.lineTo(533,212);c.lineTo(533,475);c.lineTo(-4,698);c.fill();
    c.fillStyle='#e4bb78';c.beginPath();c.moveTo(-4,431);c.lineTo(533,188);c.lineTo(533,204);c.lineTo(-4,450);c.fill();
    c.fillStyle='#fef8eb';c.font='italic bold 92px Georgia';c.fillText('27',349,403);c.font='22px Arial';c.fillText('DIMANCHE  2026',266,662);
  })
}

function naturalStone(stone,kind) {
  const bark=kind==='bark';
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:bark?.92:.77,map:bark?null:stone});
  m.customProgramCacheKey=()=>kind+'-grain-1';
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`
      #include <common>
      varying vec3 vPoint;
      varying vec2 vBark;
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vPoint=position;
      vBark=uv;
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
      #include <common>
      varying vec3 vPoint;
      varying vec2 vBark;
      float silt(vec3 point) {
        vec3 id=floor(point);
        vec3 p3  = fract(id*.1031);
        p3+=dot(p3,p3.yxz+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float crease(vec2 p){
        vec2 a=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(silt(vec3(a,7.)),silt(vec3(a+vec2(1.,0.),7.)),f.x),
                   mix(silt(vec3(a+vec2(0.,1.),7.)),silt(vec3(a+1.,7.)),f.x),f.y);
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float attenuation=1.-smoothstep(.0008,.004,length(fwidth(vPoint)));
      float dust=silt(vPoint*790.);
      float pit=silt(vPoint*225.+vPoint.y*13.);
      ${bark?`
      float flow=crease(vBark*vec2(11.,6.))+.48*crease(vBark*vec2(37.,18.));
      vec2 fibres=vec2(vBark.x+.064*flow,vBark.y);
      float furrow=crease(fibres*vec2(37.,12.));
      float crack=crease(fibres*vec2(116.,32.));
      float rind=crease(vPoint.xy*54.+vPoint.z*16.);
      float shade=.48+.34*rind+.52*furrow;
      shade*=.46+.54*smoothstep(.05,.32,crack+(.089*(dust-.5)));
      diffuseColor.rgb*=shade*(1.+attenuation*(.83*(dust-.5)+.54*(pit-.5)));
      diffuseColor.rgb+=smoothstep(.71,.857,rind+crack*.063)*vec3(.036,.039,.027);
      `:`
      float pits=smoothstep(.866,.98,pit);
      diffuseColor.rgb*=1.+attenuation*(.51*(dust-.5)-.438*pits);
      `}
    `);
  };
  return m;
}

function summerLeaves(breeze) {
  const foliage=new T.MeshStandardMaterial({vertexColors:true,roughness:.75,side:T.DoubleSide});
  const depth=new T.MeshDepthMaterial({side:T.DoubleSide});
  const bend=shader=>{
    shader.uniforms.breeze=breeze;
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`
      #include <common>
      varying vec2 vBlade;
      uniform float breeze;
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vBlade=uv;
      float gust=sin(4.71*position.z+position.x*8.7+2.14*breeze+position.y);
      float flutter=sin(3.63*breeze+position.z*31.+17.1*position.x+20.*position.y);
      transformed+=vec3(.0041*gust,.0022*flutter,.0019*gust)*uv.y*uv.y;
    `);
  };
  depth.onBeforeCompile=bend;
  foliage.onBeforeCompile=shader=>{
    bend(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
      #include <common>
      varying vec2 vBlade;
    `).replace('#include <opaque_fragment>',`
      float vein=(1.-smoothstep(.0,.045,abs(vBlade.x-.5)))*(1.-smoothstep(.02,.28,fwidth(vBlade.x)));
      outgoingLight+=diffuseColor.rgb*vec3(.32,.39,.14)*(.55+.45*vBlade.y);
      outgoingLight*=1.+.11*vein;
      #include <opaque_fragment>
    `);
  };
  foliage.userData.depth=depth;
  return foliage;
}

export async function makeSurfaces(tvTexture,phoneTexture) {
  const loader=new T.TextureLoader();
  const load=async path=>{
    const tex=await loader.loadAsync(assetURL(path));tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex;
  };
  const [stone,timber,flax] = await Promise.all([load('assets/terrace/bottoncino.webp'),load('assets/terrace/canaletto.webp'),load('assets/terrace/flax.webp')]);
  const surface=(roughness,metalness=0,opts={})=>new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,...opts});
  const light=(color,intensity=1)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity),vertexColors:true});
  const contact=new T.MeshBasicMaterial({color:0x190f07,vertexColors:true,map:contactTexture(),transparent:true,depthWrite:false,opacity:.496});
  contact.userData={order:1};
  const drink=brut();
  const ghost=surface(.12,.54,{transparent:true,depthWrite:false,opacity:.29,side:T.DoubleSide});ghost.forceSinglePass=true;ghost.userData={order:2};
  const darkglass=surface(.153,.76,{emissive:0x080c0e});
  const fabrics=surface(.74,0,{map:flax,bumpMap:flax,bumpScale:.00045});
  const voile=surface(.93,0,{transparent:true,side:T.DoubleSide,opacity:.77,map:flax});
  voile.forceSinglePass=true;voile.userData={order:5};
  const breeze={value:0},greenery=summerLeaves(breeze);
  const screen=new T.MeshBasicMaterial({map:tvTexture??null,color:tvTexture?0xffffff:0x172125,vertexColors:true,toneMapped:false});
  const glow=light(0xffd197,2.7);
  const ret={
    localSun:{value:new T.Vector3(.701,.684,.206)},
    stucco:surface(.85),paint:surface(.42),metal:surface(.32,.70),inox:inox(),
    gold:surface(.205,.80),ceramic:surface(.18,.035),glass:crystal(),rail:crystal(true,stone),ghost,drink,
    stone:surface(.295,.04,{map:stone,bumpMap:stone,bumpScale:.00058}),
    breeze,bark:naturalStone(stone,'bark'),travertine:naturalStone(stone,'floor'),
    wood:surface(.46,.02,{map:timber}), fabric:fabrics,voile,leaf:greenery,contact,mirror:darkglass,lens:eyewear(),
    label:surface(.49,.05,{map:wineLabel()}),guide:surface(.39,.08,{map:printing()}),
    ...watchSurfaces(),screen,glow,shine:light(0xfff6d4,1.4)
  };
  ret.phone=liveScreen(phoneTexture??tvTexture??null,breeze,ret.rail.map);
  ret.floor=ret.stone.clone();ret.heroTop=ret.stone.clone();
  ret.heroTop.roughness=.188;ret.heroTop.bumpScale=.00026;
  return ret;
}
