import * as T from 'three';
import {movement} from './deformation.js';
import {livery,tunnelBounce} from './finishes.js';
import {GRID,AERO} from './teams.js';
import {getCircuitAtlas} from './atlas.js';
import {varnish,finishRadiance} from './varnish.js';

let printAtlas, grainMap;
// All teams, markings, labels and instrument artwork share one mip chain.
function makeAtlas(){
  const c=document.createElement('canvas');
  c.width=c.height=2048;
  const g=c.getContext('2d');
  g.textAlign='center';
  g.textBaseline='middle';
  g.fillStyle='#fff';
  const label=(text,x,y,w,h,style='italic 900',family='Arial Black, Arial, sans-serif')=>{
    g.save();g.translate(x+w/2,y+h/2);
    g.font=style+' 80px '+family;
    const m=g.measureText(text);
    const yShift=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5;
    const span=Math.max(m.width,m.actualBoundingBoxLeft*2,m.actualBoundingBoxRight*2,1);
    g.scale((w-9)/span,(h-9)/Math.max(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent,1));
    g.fillText(text,0,yShift);g.restore();
  };
  const teams=[...new Set(GRID.map(q=>q.team))];
  teams.forEach((team,k)=>{
    const row=GRID.filter(q=>q.team===team).sort((a,b)=>a.index-b.index);
    const y=k*80;
    const style=['italic 900','bold','italic 800','900','italic bold'][row[0].design];
    const font=['Helvetica Neue, Arial, sans-serif','Georgia, serif','Arial Black, Arial, sans-serif','Arial Black, Arial, sans-serif','Trebuchet MS, Arial, sans-serif'][row[0].design];
    label(team.split('').join(' '),0,y,512,80,style,font);
    label(team+'   /   GP',512,y,512,80,style,font);
    label(team[0],1024,y,128,80,'italic 900',font);
    row.forEach(({number},i)=>label(String(number),1152+128*i,y,128,80,'italic 900'));
    label(team+'   MOTORSPORT',1408,y,512,80,'bold','Arial, sans-serif');
    g.save();
    g.translate(1920,y);
    g.beginPath();
    for(let j=0;j<3;j++){
      const off=j*9;
      g.moveTo(4+off,4+off*0.4);g.lineTo(29+off,4+off*.4);
      g.lineTo(53+off,44+off*.4);g.lineTo(92+off,4+off*.4);
      g.lineTo(116+off,4+off*.4);g.lineTo(57+off,74+off*.4);g.closePath();
      if(!j)g.fill();
    }
    g.restore();
  });
  const logos=['ALTIO','VALORE','N o r t h  /  9','∕∕   R A Y O','G I R O','e l i o','EQUINOX','⟡  PALAZZO','R I V A L E','ORBITAL','BELLUNO','Z E N I T','P I L O T','SPEED  •  LAB','NOVARA','CASA   D’ORO'];
  logos.forEach((t,i)=>label(t,i%4*512,896+Math.floor(i/4)*80,512,80,['italic 900','bold','bold','800'][i%4],['Arial Black,Arial','Georgia,serif','Helvetica Neue,Arial','Trebuchet MS,Arial'][i%4]));
  // Revolving tire manufacturer and compound markings. Annular surfaces,
  // so the type actually follows the sidewall curvature.
  for(let k=0;k<2;k++){
    const y=1220+k*116;
    label(k?'A P E X   ·   G P':'V O L T A',40,y,530,89,'italic 900');
    label(k?'18   ×   11':'18   ×   13.5',635,y+29,238,36,'bold');
    label('V O L T A',1065,y,525,89,'italic 900');
    label('GP     /     S L I C K',1660,y+18,324,41,'bold');
    g.fillRect(24,y+93,548,4);
    g.fillRect(1044,y+93,557,4);
    g.fillRect(612,y+84,259,5);
    g.fillRect(1651,y+83,349,5);
  }
  ['N','DRS','+1','PIT','OK','RAD','BB+','BB−','ERS','OT','R','DIF','TALK','PL','−1','M'].forEach((t,i)=>{
    label(t,i*128,1460,128,70,'900','Arial, sans-serif');
  });
  g.save();g.translate(256,1792);
  for(let j=0;j<12;j++) {
    g.fillStyle=['#edfaff','#fdd351','#f84123','#40d7ff'][Math.floor(j/3)];
    g.fillRect(-5,-247,10,30);
    g.font='bold 46px Arial';
    g.fillText(String(j+1),0,-193);
    g.rotate(Math.PI/6);
  }
  g.restore();
  label('V E L O C E',535,1590,752,121,'italic 900');
  label('M O N A C O    •    2 0 2 6',535,1730,752,88,'bold');
  label('V 2 6    /    R A C E    S Y S T E M S',535,1840,752,60,'700');
  label('FASTER   TOGETHER',535,1923,752,71,'700');
  // FIA-style inspection labels, small serials and alignment bars.
  g.fillStyle='#fff';
  for(let k=0;k<74;k++)g.fillRect(1328+8*k,1590,2+Math.round(3*Math.abs(Math.sin(k*777))),126);
  label('VE  //  27  003   +   MC   26',1328,1720,600,56,'700','monospace');
  label('P U L L   ↑',1328,1840,512,80,'bold');
  label('C A U T I O N    ∕   H O T',1328,1940,600,68,'bold');
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  return t;
}

// Continuous 2/2 twill, longitudinal rubber striations, dust and tiny surface
// scratches. Linear grayscale channels are packed so one sample is sufficient.
function makeGrain(){
  const n=512, data=new Uint8Array(n*n*4);
  let seed=3838;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const lines=Array.from({length:n},()=>rand());
  const bands=Array.from({length:n/8},()=>rand());
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(x+n*y)*4;
    const a=(x+y*.5)/16,b=(y-x*.5)/16;
    const up=((Math.floor(a)-Math.floor(b))&3)<2;
    const warp=up?a:b,weft=up?b:a;
    const glint=Math.abs(Math.sin(warp*Math.PI))**.714, cross=.5+.5*Math.cos(weft*Math.PI*.5);
    const r=rand();
    data[i]=Math.min(255,9+((up?133:49)+71*cross+16*Math.cos(warp*Math.PI*14))*glint+26*r);
    const stripe=lines[y]*68+bands[y>>3]*37+11*Math.sin(y*.2577)**2;
    data[i+1]=Math.min(255,29+stripe+51*r+rand()*13);
    data[i+2]=rand()*205;
    // Alternating rows of interlocking knit stitches visible on the hands.
    const row=y/8,u=x/7.11111+.33*Math.cos(row*Math.PI);
    const twist=.41*Math.cos(u*2*Math.PI+row*1.57)+.26*Math.sin(row*Math.PI*2);
    data[i+3]=Math.min(255,32+112*(.68+twist)+85*r);
  }
  for(let j=0;j<220;j++){
    const x=rand()*n,y=rand()*n, slope=rand()-.5,l=8+rand()*60;
    for(let k=0;k<l;k++)data[(((x+k)&511)+n*((y+k*slope)&511))*4+2]=215+40*Math.sin(Math.PI*k/l);
  }
  const t=new T.DataTexture(data,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
  return t;
}

export function makeCarMaterial(entry){
  const col=new T.Color(entry.color).multiplyScalar(entry.team==='VELOCE'?.591:.81);
  if(entry.team==='VELOCE')col.multiply(new T.Color(1,.643,.862));
  const alt = new T.Color(entry.accent);
  const light=col.getHSL({}).l;
  const team=[...new Set(GRID.map(t=>t.team))].indexOf(entry.team);
  const vars={
    aeroProfile:{value:new T.Vector4(...AERO[entry.team])},
    carColor:{value:col}, carAccent:{value:alt}, carTrim:{value:new T.Color(entry.trim)},
    airInk:{value:new T.Color(alt.getHSL({}).l>.36?'#101525':'#fffdf2')},
    carContrast:{value:new T.Color(light>.59?'#151923':'#fffdf8')},
    carHelmet:{value:new T.Color(entry.index?'#f6ff3e':'#fff6e6')},
    driverDye:{value:entry.team==='VELOCE'?new T.Color(-1,0,0):new T.Color(entry.color)},
    tireInk:{value:new T.Color(['#ff373c','#ffd534','#f9faf7'][entry.id%3])},
    carInkRow:{value:new T.Vector2(team*80,1152+128*entry.index)},
    inkAtlas:{value:printAtlas??=makeAtlas()},grainMap:{value:grainMap??=makeGrain()},
    carCondition:{value:new T.Vector4()},carTemps:{value:new T.Vector4()},
    carRoll:{value:new T.Vector4()},carRadius:{value:new T.Vector4()},
    carCamber:{value:new T.Vector4()},carSteer:{value:new T.Vector4()},
    carTravel:{value:new T.Vector4()},carSpeed:{value:new T.Vector4()},carWear:{value:new T.Vector4()},
    carDamage:{value:new T.Vector4()},
    carOrigin:{value:new T.Vector3()},carBasis:{value:new T.Matrix3()},carPlace:{value:new T.Vector4()},
    carProbe:{value:null},probeProjection:{value:new T.Matrix4()},probeStrength:{value:0},
    circuitAtlas:{value:getCircuitAtlas()},carReflect:{value:0},
    toFirstProbe:{value:new T.Vector4()},toSecondProbe:{value:new T.Vector4()},
  };
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1,side:T.DoubleSide,alphaToCoverage:true});
  mat.name='Vehicle finish · '+entry.team+' '+entry.number;
  mat.userData.uniforms=vars;
  mat.customProgramCacheKey=()=>'monaco-car-pbr-1';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,vars);
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        ${movement}
        attribute vec4 surface;
        uniform vec3 carColor,carAccent,carTrim,carContrast,carHelmet,tireInk,airInk,driverDye;
        uniform vec2 carInkRow;
        uniform vec4 carWear,carSpeed;
        varying vec4 vSurface;
        varying vec2 vPrint,vCarUv;
        varying vec3 vLocal;
        varying vec2 vWear;
        vec4 atlasRect(float id) {
          float row = carInkRow.x;
          if(id<1.5)return vec4(0.,row,512.,80.);
          if(id<2.5)return vec4(512.,row,512.,80.);
          if(id<3.5)return vec4(1024.,row,128.,80.);
          if(id<4.5)return vec4(carInkRow.y,row,128.,80.);
          if(id<5.5)return vec4(1408.,row,512.,80.);
          if(id<6.5)return vec4(1920.,row,128.,80.);
          if(id<8.5)return vec4(0.,1220.+(id-7.)*116.,2048.,116.);
          if(id<26.)return vec4(mod(id-10.,4.)*512.,896.+floor((id-10.)/4.)*80.,512.,80.);
          if(id<46.)return vec4((id-30.)*128.,1460.,128.,70.);
          if(id<47.)return vec4(0.,1536.,512.,512.);
          if(id<48.)return vec4(535.,1590.,752.,121.);
          if(id<49.)return vec4(535.,1730.,752.,88.);
          if(id<50.)return vec4(535.,1840.,752.,60.);
          if(id<51.)return vec4(535.,1923.,752.,71.);
          if(id<52.)return vec4(1328.,1590.,600.,186.);
          if(id<53.)return vec4(1328.,1840.,512.,80.);
          return vec4(1328.,1940.,600.,68.);
        }`)
      .replace('#include <begin_vertex>','vec3 transformed=deformCar(position);')
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        if(motion>1.5&&motion<5.5){
          objectNormal.yz=spinPlane(carCondition.w*(motion<3.5?.25:.39))*objectNormal.yz;
        }else if(motion>19.5&&motion<23.5){
          int corner=int(motion+.5)-20;
          float blend=clamp((abs(position.x)-.18)/.425,0.,1.);
          objectNormal.xz=spinPlane(carSteer[corner]*blend)*objectNormal.xz;
        }`)
      .replace('#include <color_vertex>',`#include <color_vertex>
        float k=-color.r;
        if(k>.5)vColor.rgb=k<1.5?carColor:k<2.5?carAccent:k<3.5?carTrim:k<4.5?carContrast:k<5.5?carHelmet:k<6.5?tireInk:k<7.5?vec3(.008,.012,.022):airInk;
        if(surface.z==5.&&driverDye.r>=0.&&color.r>3.*max(color.g,color.b)){
          vColor.rgb=driverDye*color.r*2.13;
        }
        vColor.rgb*=vColor.a;vColor.a=1.;
        vSurface=surface;vLocal=position;vCarUv=uv;
        if(motion>5.5&&motion<6.5)vLocal.z*=length(modelMatrix[2].xyz);
        int wheel=clamp(int(motion+.5)-10,0,3);
        vWear=motion>=9.5&&motion<13.5?vec2(carWear[wheel],carSpeed[wheel]):vec2(0.);
        vec4 r=atlasRect(abs(surface.w));
        vPrint=(r.xy+vec2(uv.x,1.-uv.y)*r.zw)/2048.;
        vPrint.y=1.-vPrint.y;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec4 vSurface;
        varying vec2 vPrint,vCarUv;
        varying vec3 vLocal;
        varying vec2 vWear;
        uniform sampler2D inkAtlas,grainMap,carProbe;
        uniform float probeStrength;
        uniform mat4 probeProjection;
        uniform vec4 carCondition,carTemps,carSpeed;
        varying float vFracture;
        uniform vec3 carColor,carTrim,carAccent,carOrigin;
        uniform mat3 carBasis;
        uniform vec4 carPlace;
        ${varnish}
        ${livery}
      `)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        if(vFracture>0.)discard;
        float kind=vSurface.z;
        float carCoverage=1.;
        float relief=0.;
        roughnessFactor*=vSurface.x;
        metalnessFactor*=vSurface.y;
        if(vSurface.w<-.5){
          float ink=texture2D(inkAtlas,vPrint).a;
          float inside=step(abs(vCarUv.x-.5),.5);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.97,.943,.887),ink*inside);
        }else if(vSurface.w>.5){
          vec4 ink=texture2D(inkAtlas,vPrint);
          if(vSurface.w>6.5&&vSurface.w<8.5){
            float speed=carSpeed[int(kind+.5)-16];
            // Integrate the painted lettering over a short exposure. This
            // preserves the compound color without a frozen or flashing tire.
            float blur=smoothstep(4.,47.,speed);
            float coverage=ink.a;
            if(blur>.002){
              float span=min(.199,speed*.000749);
              float accum=0.;
              for(int j=-3;j<=3;j++){
                float u=fract(vPrint.x+span*float(j)/6.);
                accum+=texture2D(inkAtlas,vec2(u,vPrint.y),2.55*blur).a;
              }
              coverage=mix(coverage,accum/7.,blur);
              coverage=mix(coverage,.129+.038*cos(vCarUv.x*12.566),smoothstep(84.,258.,speed)*.48);
            }
            diffuseColor.rgb=mix(vec3(.014),diffuseColor.rgb,coverage);
          }else{
            if(ink.a<.205)discard;
            carCoverage=smoothstep(.12,.87,ink.a);
            diffuseColor.rgb*=ink.rgb;
          }
        }
        vec2 grainUV=vec2(vLocal.x+.26*vLocal.z,vLocal.z+vLocal.y*.92)*9.574;
        if(kind>29.5){
          diffuseColor.rgb=racingPaint(diffuseColor.rgb,kind,vLocal,vCarUv);
          kind=2.;
        }
        if(kind>0.5&&kind<1.5){
          vec4 thread=texture2D(grainMap,grainUV);
          float w=thread.r;
          diffuseColor.rgb*=.382+w*1.435;
          roughnessFactor+=.245*(.422-w);
          metalnessFactor*=.71+.79*w;
          relief=.079*w+.012*thread.b;
          float filament=.32+.65*abs(dot(normalize(vViewPosition),normalize(vNormal)));
          totalEmissiveRadiance+=vec3(.041,.046,.048)*filament*w*w*(1.-.761*carPlace.y);
        }else if(kind>1.5&&kind<2.5){
          float grain=texture2D(grainMap,grainUV*.312).b;
          float scratches=smoothstep(.829,.97,grain)*(.113+carCondition.y*.864);
          roughnessFactor+=scratches*.31-.034;
          relief=.014*grain-.038*scratches;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55),scratches*.58);
          diffuseColor.rgb*=1.-.03*grain;
        }else if(kind>2.5&&kind<3.5){
          float seam=abs(vCarUv.y-.5);
          float spin=smoothstep(17.,142.,vWear.y);
          vec4 grain=texture2D(grainMap,vCarUv*vec2(3.,3.139));
          float band=texture2D(grainMap,vCarUv*vec2(1.,1.211)).g;
          float polished=texture2D(grainMap,vec2(.279,vCarUv.y*3.13)).g;
          float scrub=1.-smoothstep(.067,.132,seam);
          float raised=smoothstep(.044,.31,seam);
          float pickup=mix(grain.g,polished,.67*spin);
          float lane=sin(vCarUv.y*369.)*.031+.052*sin(107.331*vCarUv.y+1.356);
          diffuseColor.rgb*=(.104+pickup*1.537+.451*band+lane)*(.801+.22*raised);
          diffuseColor.rgb*=1.-.141*vWear.x+.13*scrub;
          roughnessFactor+=.39*(pickup-.5)-(.104+.094*vWear.x)*scrub-.031*raised+lane;
          relief=.062*pickup+.012*lane;
        }else if(kind>3.5&&kind<4.5){
          totalEmissiveRadiance+=vec3(1.,.002,.0001)*carCondition.x*.81;
        }else if(kind>4.5&&kind<5.5){
          vec4 yarn=texture2D(grainMap,vec2(vLocal.x+vLocal.z*.23,vLocal.y+vLocal.z*.84)*8.44);
          float w=yarn.a;
          diffuseColor.rgb*=.382+1.176*w;
          roughnessFactor+=.159*(w-.53);
          relief=.121*w;
        }else if(kind>5.5&&kind<6.5){
          vec3 reflected=mix(vec3(.70,.28,.16),vec3(.14,.42,.68),smoothstep(.05,.95,vCarUv.y));
          diffuseColor.rgb*=reflected;
        }else if(kind>6.5&&kind<7.5){
          float rubber=texture2D(grainMap,vCarUv*vec2(2.,.281)).g;
          diffuseColor.rgb*=.659+.716*rubber;
          roughnessFactor+=.136*(rubber-.5);
          relief=.027*rubber;
        }else if(kind>7.5&&kind<8.5){
          // Discrete pickup ceases to resolve during a long angular sweep.
          if(vWear.y>83.)discard;
          carCoverage=1.-smoothstep(25.,83.,vWear.y);
        }else if(kind>9.5&&kind<13.5){
          float heat=carTemps[int(kind+.5)-10];
          totalEmissiveRadiance+=vec3(1.,.074,.002)*heat*heat*2.2;
        }else if(kind>19.5&&kind<23.5){
          float speed=carSpeed[int(kind+.5)-20];
          if(speed<19.)discard;
          carCoverage=smoothstep(19.,64.,speed);
          float spread=max(.001,speed*.03125);
          float spokes=cos(vCarUv.x*75.398+vCarUv.y*1.3)*sin(spread)/spread;
          // The bevels catch skylight as continuous rings. Derivative
          // filtering removes the machining marks as the wheel recedes.
          float r=length(vLocal.yz);
          float rolloff=1.-smoothstep(.0006,.0035,fwidth(r));
          float turned=cos(2200.*r)*rolloff;
          float stepEdge=exp(-abs(r-.081)*365.)+exp(-abs(r-.193)*470.);
          float groove=.5+.5*cos(vCarUv.y*43.99);
          diffuseColor.rgb*=.73+.39*spokes+.11*groove+.17*stepEdge;
          roughnessFactor+=.083*groove+.021*turned-.071*stepEdge;
          // Exposure-weighted sky reflected from the alternating spoke
          // bevels and the silver inner barrel in the gaps between them.
          vec3 alloy=vec3(.017,.021,.028)*(1.-.82*carPlace.y);
          float facets=.81+.44*cos(77.*r+.35)+.66*spokes+.049*turned;
          totalEmissiveRadiance+=alloy*(facets+1.51*stepEdge)*carCoverage;
          totalEmissiveRadiance+=vec3(1.,.074,.002)*pow(carTemps[int(kind+.5)-20],2.)*.75;
        }
      `)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize(normal-vec3(dFdx(relief),dFdy(relief),0.));
      `)
      .replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
        ${finishRadiance}
      `)
      .replace('#include <opaque_fragment>',`
        if(kind>5.5&&kind<6.5){
          float cosine=max(dot(normal,normalize(vViewPosition)),0.);
          vec3 tint=mix(vec3(.46,.68,1.),vec3(1.,.47,.15),pow(cosine,3.));
          float ridge=smoothstep(.78,.97,vCarUv.y);
          if(probeStrength>0.){
            vec3 bounce=inverseTransformDirection(reflect(normalize(-vViewPosition),normal),viewMatrix);
            vec4 clip=probeProjection*vec4(bounce,0.);
            vec2 uv=.5+.5*clip.xy/max(.0001,clip.w);
            float crop=1.-smoothstep(.195,.521,length(uv-.5));
            vec3 sampleColor=texture2D(carProbe,clamp(uv,.001,.999)).rgb;
            float factor=smoothstep(.02,.28,clip.w)*crop*probeStrength;
            outgoingLight=mix(outgoingLight,1.13*sampleColor*tint+.02*diffuseColor.rgb,factor*.91);
          }
          outgoingLight*=1.-.66*ridge;
          // Fine film scuffs follow the visor, independently of the
          // reflected road, with most of the abrasion along its border.
          vec2 edge=vec2(abs(vCarUv.x-.5)*2.,abs(vCarUv.y-.41)*2.43);
          float margin=smoothstep(.36,.99,max(edge.x,edge.y));
          vec2 filmUV=vCarUv*vec2(4.798,.941);
          float dust=texture2D(grainMap,filmUV).b;
          float marks=smoothstep(.823,.989,dust);
          float veil=.0037+.011*margin+.093*marks*(.27+.73*margin);
          outgoingLight=mix(outgoingLight,vec3(.55,.637,.68),veil);
          outgoingLight*=1.+(dust-.39)*(.031+.104*margin);
        }
        ${tunnelBounce}
        #include <opaque_fragment>
        gl_FragColor.a*=carCoverage;
      `);
  };
  return mat;
}
