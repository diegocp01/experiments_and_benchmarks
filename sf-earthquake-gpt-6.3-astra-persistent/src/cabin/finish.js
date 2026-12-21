import * as T from 'three';
import {skinMap,skinShader} from './skin.js';
import {inscriptionMap,inscriptionShader} from './legends.js';
import {contactMap} from './screen.js';
import {visorMark} from './overhead.js';
import {highlights,interiorLight} from './reflections.js';
import {transferShader} from './probe-grid.js';
import {sunShader} from './sun.js';
import {rand,clamp,TAU} from './shapes.js';

// sRGB albedo, microfacet roughness, metallic fraction and surface pattern.
export const F = {
  void:[0x070709,.91],rubber:[0x151518,.79,0,1],trim:[0x28272a,.59,0,1],black:[0x2e2b2d,.58,0,1],
  hide:[0x312f2c,.68,0,1],rim:[0x242122,.51,0,1],perforated:[0x252121,.54,0,2],
  saddle:[0x3b312e,.52,0,1],cognac:[0x3a302b,.6,0,2],piping:[0x4a3323,.62,0,1],
  wood:[0x55301a,.171,.15,3],woodDark:[0x4b2913,.156,.11,3],suede:[0x5a5148,.83,0,4],
  fabric:[0x252523,.69,0,4],web:[0x2e2f32,.76,.01,4],carpet:[0x101116,.94,0,4],
  satin:[0xd6d5ce,.30,.89,5],nickel:[0x8b8c92,.32,.85,5],chrome:[0xdfe4e9,.14,.97],
  gold:[0xd7b68d,.29,.77,5],gun:[0x56565a,.28,.75,5],gloss:[0x111114,.19,.24,6],
  ivory:[0xe2d5ba,.6,0,4],thread:[0x91765f,.63],flax:[0xce986e,.67],
  amber:[0x6a3a18,.35,.14,7],white:[0xf0eeec,.65,0,7],mint:[0x57eeee,.5,0,7],
  red:[0xff4b32,.4,0,7],copper:[0xffbd7a,.5,0,7],blue:[0x5b91ff,.5,0,7],
  shell:[0x3a444e,.26,.56],skin:[0xac8d79,.537,0,8],
  canvas:[0x2f2c26,.697,0,49],steel:[0xa2acb3,.268,.938,48],cowl:[0x31302f,.693,0,50]
};

function texture(){
  const n=256,size=n*n,r=rand(),data=new Uint8Array(size*4);
  const noise=Float32Array.from({length:size},r);
  const at=(x,y)=>noise[(x&255)+((y&255)<<8)];
  // The blue channel holds a seamless slice of figured walnut. Periodic
  // noise bends the growth rings around the darker eyes of the burl.
  function value(u,v,n){
    let x=u*n,y=v*n;
    const i=Math.floor(x),j=Math.floor(y),m=n-1;
    x-=i;y-=j;x=x*x*(3-2*x);y=y*y*(3-2*y);
    const a=at(i&m,j&m),b=at(i+1&m,j&m),c=at(i&m,j+1&m),d=at(i+1&m,j+1&m);
    return (a+(b-a)*x)*(1-y)+(c+(d-c)*x)*y;
  }
  function figure(u,v){
    const bow=value(u+.17,v-.23,4)-.5,flare=value(v+.7,u+.1,8)-.5;
    u+=.112*flare;v+=.34*bow+.05*flare;
    const a=value(u,v,8),b=value(u,v,16),c=value(u,v,32),d=value(u,v,64);
    const swirls=.42*a+.31*b+.18*c+.09*d;
    const band=.5+.5*Math.cos(TAU*(v*3+swirls*5.2));
    return clamp(.63*swirls+.18*band+.31*b*b+.21*d-.194);
  }
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const i=(x+y*n)*4,ix=x>>2,iy=y>>2;
    let first=100,second=100;
    for(let u=ix-1;u<=ix+1;u++)for(let v=iy-1;v<=iy+1;v++){
      const dx=x-4*(u+at(u*4,v*4)*.89),dy=y-4*(v+at(u*4+1,v*4)*.89);
      const d=dx*dx+dy*dy;
      if(d<first){second=first;first=d;}else if(d<second)second=d;
    }
    data[i]=255*clamp(.18+.53*(1-Math.exp(-(second-first)*.22))+(r()-.5)*.3);
    data[i+1]=255*r();
    data[i+2]=255*figure(x/n,y/n);
    // Staggered pores for drilled alloy and woven backing. Mip-filter
    // the coverage of the finished hole, not its centre or its radius.
    const cx=((x+(y>>4)%2*8)&15)-7.5,cy=(y&15)-7.5;
    data[i+3]=255*clamp((6.68-Math.hypot(cx,cy))*.68);
  }
  const tex=new T.DataTexture(data,n,n,T.RGBAFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.anisotropy=4;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true; return tex;
}

export function leathers(){
  const local={value:new T.Matrix4()},eye={value:new T.Vector3()},angles={value:new T.Vector3()},immersion={value:0},extra={};
  const grain={value:texture()},skin={value:skinMap()},glyphs={value:inscriptionMap()},wear={value:contactMap()};
  const placard={value:visorMark()},pressure={value:0},deposit={value:new T.Vector2()};
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1,metalness:1});
  material.onBeforeCompile=(s)=>{
    Object.assign(s.uniforms,{carInverse:local,cabinEye:eye,cabinSkin:skin,cabinGrain:grain,cabinLegends:glyphs,cabinWear:wear,watchAngles:angles,cabinImmersion:immersion,cabinNotice:placard,gripPressure:pressure,cabDust:deposit},extra);
    s.vertexShader=`
      uniform mat4 carInverse;
      attribute vec4 finish;
      varying vec4 vFinish;
      varying vec3 vTrim;
      varying vec3 vTrimNormal;
      varying vec2 vLocalUV;
      varying vec3 vLocal;
    `+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vFinish = finish;
      vTrim=position;vTrimNormal=normal;vLocalUV=uv;
      vLocal=(carInverse*modelMatrix*vec4(transformed,1.)).xyz;
    `);
    s.fragmentShader=`
      ${sunShader}
      ${highlights}
      ${transferShader}
      uniform mat4 carInverse;
      uniform vec3 cabinEye;
      uniform sampler2D cabinGrain;
      uniform sampler2D cabinSkin;
      uniform sampler2D cabinLegends;
      uniform sampler2D cabinWear;
      uniform vec3 watchAngles;
      uniform float cabinImmersion;
      uniform float gripPressure;
      uniform vec2 cabDust;
      uniform sampler2D cabinNotice;
      varying vec4 vFinish;
      varying vec3 vTrim;
      varying vec3 vTrimNormal;
      varying vec2 vLocalUV;
      varying vec3 vLocal;
    `+s.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      roughnessFactor=vFinish.x;
      metalnessFactor=vFinish.y;
      float finishId=floor(vFinish.z*255.+.5);
      vec2 texP=vec2(vTrim.x+vTrim.z*.67,vTrim.y+vTrim.z*.58);
      vec4 tex=texture2D(cabinGrain,texP*7.34);
      float tooth=1.-smoothstep(.67,3.47,length(fwidth(texP*1879.)));
      float bump=0.;
      float grille=1.;
      if(finishId==1.||finishId==2.||finishId==10.||finishId==14.||finishId==50.) {
        vec2 hide=texture2D(cabinGrain,texP*3.44).rg-.5;
        float closeUp=1.-smoothstep(.97,4.81,length(fwidth(texP*881.)));
        bump=(tex.r-.5)*.00020*tooth+hide.r*.00016*closeUp;
        bool cowl=finishId==14.||finishId==50.;
        roughnessFactor+=(tex.r-.5)*.167*tooth+(cowl?.117:.174)*hide.r;
        if(cowl)bump*=.49;
        diffuseColor.rgb*=.89+.22*tex.r+.14*hide.r;
        if(finishId==14.){
          // Band-limit the whole speaker aperture including its mounting
          // flange. A separate metallic lip oscillates across a single row
          // of pixels when viewed from this low driving position.
          vec2 aperturePos=vTrim.xz-vec2(.095,-.942);
          vec2 q=abs(aperturePos)-vec2(.161,.043);
          float dist=length(max(q,0.))+min(max(q.x,q.y),0.)-.021;
          float footprint=max(.00019,fwidth(dist)*.66);
          float panel=1.-smoothstep(-.0016-footprint,-.0016+footprint,dist);
          float flange=1.-smoothstep(-footprint,.0022+footprint,abs(dist));
          flange*=min(1.,.00158/footprint);
          vec2 cell=aperturePos*vec2(246.,215.);
          float fade=1.-smoothstep(.16,.54,length(fwidth(cell)));
          float hole=texture2D(cabinGrain,cell/16.).a;
          diffuseColor.rgb*=1.-panel*(.09+.77*hole);
          roughnessFactor=mix(roughnessFactor,.515+.267*hole,panel);
          metalnessFactor=mix(metalnessFactor,.197,panel);
          grille=1.-panel*(.11+.357*hole)-.33*flange;
          bump=mix(bump,.00023*fade*(1.-hole),panel)-.00038*flange;
          // Compression of the two stitched leather panels at the welt.
          float seam=.466*(vLocalUV.y-.947);
          float d=abs(seam);
          float aa=max(.00015,fwidth(seam)*.84);
          float crease=(1.-smoothstep(-aa,.0029+aa,d))*min(1.,.0026/aa);
          float lip=exp(-pow(abs(d-.0045)*392.,2.));
          float thread=(1.-smoothstep(-aa,.00115+aa,abs(d-.0082)))*min(1.,.00077/aa);
          float len=vTrim.x*166.;
          thread*=mix(.69,1.-smoothstep(.288,.395,abs(fract(len)-.5)),1.-smoothstep(.19,.57,fwidth(len)));
          diffuseColor.rgb*=1.-.48*crease+.096*lip;
          diffuseColor.rgb+=thread*vec3(.094,.069,.046);
          grille*=1.-.236*crease;
          bump+=(.000177*lip+.00015*thread-.00049*crease)*(1.-smoothstep(.00029,.00122,aa));
        }
        if(finishId==2.||finishId==10.){
          vec2 cell=texP*290.;
          float fade=1.-smoothstep(.15,.55,length(fwidth(cell)));
          cell.x+=mod(floor(cell.y),2.)*.5;
          float hole=fade*(1.-smoothstep(.135,.23,length(fract(cell)-.5)));
          diffuseColor.rgb*=1.-.85*hole;
          bump-=.00039*hole;
        }
        if(finishId==10.){
          // Diamond seams, compressed hide either side of a stitch and an
          // individual thread at the bottom of the channel.
          vec2 fabric=vLocalUV*vec2(4.,5.);
          vec2 bias=vec2(fabric.x+fabric.y,fabric.x-fabric.y);
          vec2 distance=abs(fract(bias+.5)-.5);
          float along=distance.x<distance.y?bias.y:bias.x;
          float seam=min(distance.x,distance.y);
          float footprint=clamp(length(fwidth(bias))*.48,.001,.19);
          float trench=1.-smoothstep(.009,.12+footprint,seam);
          float ditch=1.-smoothstep(.0,.028+footprint,seam);
          float glimmer=exp(-pow(abs(seam-.072)*22.,2.));
          float stitch=1.-smoothstep(.003,.015+footprint,seam);
          stitch*=mix(.67,step(.36,fract(along*11.)),1.-smoothstep(.021,.072,footprint));
          diffuseColor.rgb*=1.+.12*glimmer-.305*trench-.16*ditch;
          diffuseColor.rgb+=vec3(.031,.023,.017)*stitch;
          bump+=.00017*glimmer-.00081*trench-.00045*ditch+.00021*stitch;
          roughnessFactor+=.07*trench;
        }
      } else if(finishId==3.) {
        bool door=abs(vTrim.x)>.747;
        vec2 board=vec2(door?vTrim.z:vTrim.x,vTrim.y);
        if(abs(vTrim.x)<.20&&vTrim.y<.81)board=vTrim.zx;
        float curls=texture2D(cabinGrain,board*vec2(1.54,3.22)).b;
        float eyes=texture2D(cabinGrain,board*vec2(.93,1.47)).b;
        float ring=texture2D(cabinGrain,board*vec2(3.43,7.52)).b;
        float walnut=.52*curls+.30*eyes+.18*ring;
        diffuseColor.rgb*=.185+6.8*pow(walnut,3.45);
        diffuseColor.rgb+=vec3(.093,.026,.004)*smoothstep(.53,.83,curls);
        roughnessFactor+=.127*(.5-eyes)+.09*(tex.g-.5);
        bump=(ring-.5)*.000024;
      } else if(finishId==4.||finishId==49.) {
        vec2 thread=texP*234.88;
        float twill=sin(thread.x*6.283)*sin(thread.y*6.283)*(1.-smoothstep(.23,.73,length(fwidth(thread))));
        diffuseColor.rgb*=.785+.43*tex.g+.119*twill;
        bump=(tex.g-.5)*.00019*tooth;
        if(finishId==49.){
          // A diagonal woven twill follows the grain of the sleeve.
          vec2 cloth=vec2(vLocalUV.x*177.,vTrim.z*156.);
          float weave=sin(6.283*(cloth.x+cloth.y))*(1.-smoothstep(.169,.426,length(fwidth(cloth))));
          float crease=texture2D(cabinGrain,vec2(vTrim.x+vTrim.y,vTrim.z*.47)*2.1).b-.5;
          vec2 weaveUV=vec2(vLocalUV.x,vTrim.z);
          vec2 fabricNoise=texture2D(cabinGrain,weaveUV*vec2(2.,2.69)).rg-.5;
          float farField=1.-smoothstep(.22,.79,length(fwidth(cloth)));
          diffuseColor.rgb*=.992+.53*crease+.119*weave+.25*fabricNoise.g;
          bump=.000032*weave+.000132*crease+.000142*fabricNoise.r*farField;
        }
      } else if(finishId==5.||finishId==48.) {
        float brushed=texture2D(cabinGrain,vec2(.025,texP.y*17.)).g;
        roughnessFactor+=.097*(brushed-.5);
        if(finishId==48.)roughnessFactor+=.042*(tex.g-.5)*tooth;
      } else if(finishId==6.) {
        vec3 dots=texture2D(cabinWear,vec2(vTrim.x*.89+vTrim.z*.254,vTrim.y+vTrim.z)*vec2(2.8,5.08)).rgb;
        float scratch=dots.b;
        roughnessFactor+=.26*dots.r+.58*scratch;
        diffuseColor.rgb+=vec3(.024,.024,.028)*(dots.r+scratch);
        bump=.000023*dots.g-.000057*scratch;
      } else if(finishId==7.) {
        totalEmissiveRadiance+=diffuseColor.rgb*.84;
      } else if(finishId==8.) {
        ${skinShader}
      } else if(finishId==9.) {
        vec2 cell=vLocalUV*vec2(13.,22.);
        float fade=1.-smoothstep(.18,.53,length(fwidth(cell)));
        float hole=texture2D(cabinGrain,cell/16.).a;
        diffuseColor.rgb*=1.-.965*hole;
        metalnessFactor*=1.-hole*.84;
        roughnessFactor=mix(roughnessFactor,.87,hole*.85);
        grille=1.-.759*hole;
        bump=.00028*fade*(1.-hole);
      } else if(finishId==11.){
        vec2 q=vec2(fract(vLocalUV.x),vLocalUV.y)-.5;
        float fade=1.-smoothstep(.33,.89,fwidth(vLocalUV.x));
        float stitch=mix(.62,1.-smoothstep(.61,1.03,length(q*vec2(2.3,1.91))),fade);
        diffuseColor.rgb*=.140+.9*stitch;
        bump=.00029*stitch;
      } else if(finishId==12.){
        vec2 dial=(vLocalUV.yx-.5)*vec2(-2.,2.);
        float rad=length(dial);
        float theta=atan(dial.x,dial.y);
        float sunburst=.5+.48*sin(theta*17.+.28*sin(40.*theta));
        diffuseColor.rgb*=.78+.55*sunburst;
        float antialias=clamp(fwidth(rad)*.49,.009,.15);
        for(int i=0;i<3;i++){
          float angle=watchAngles[i];
          vec2 hand=vec2(sin(angle),cos(angle));
          float along=dot(dial,hand),across=dot(dial,vec2(-hand.y,hand.x));
          float extent=i==0?.52:i==1?.77:.86;
          float thickness=i==0?.045:i==1?.031:.012;
          float d=max(max(-.15-along,along-extent),abs(across)-thickness);
          vec3 tint=i==2?vec3(1.19,.285,.073):vec3(.79,.79,.719);
          totalEmissiveRadiance+=tint*(1.-smoothstep(-antialias,antialias,d))*.74;
        }
        totalEmissiveRadiance+=vec3(.48,.37,.208)*(1.-smoothstep(.039,.093,rad));
        roughnessFactor+=.061*sunburst;
      } else if(finishId==13.) {
        diffuseColor.rgb*=texture2D(cabinNotice,vLocalUV).rgb;
      } else if(finishId==15.) {
        // Painted aluminium. Pressure rings break up the clear coat along
        // high-strain folds while the panel gap follows the moving metal.
        vec2 uv=vLocalUV;
        float d=abs(abs(2.*uv.x-1.)-.821-.028*uv.y);
        float line=1.-smoothstep(.0019,.0037+fwidth(d),d);
        float stress=1.-vFinish.w;
        float score=texture2D(cabinWear,uv*vec2(3.,2.)).b;
        float grit=texture2D(cabinGrain,uv*vec2(3.,2.)).r;
        float exposed=smoothstep(.27,.74,stress)*smoothstep(.71,.96,grit+score*.39);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.253,.278,.292),exposed)*(1.-line*.95);
        diffuseColor.rgb+=vec3(.051,.038,.027)*stress*(.55+.45*grit);
        roughnessFactor+=.066+stress*(.21+score*.3)+line*.35;
        metalnessFactor=mix(metalnessFactor,.86,exposed);
        bump=-.00092*line+.00068*exposed-.00136*stress*score;
        float load=mix(cabDust.x,cabDust.y,smoothstep(.137,.86,uv.x));
        if(load>.001){
          vec4 clumps=texture2D(cabinGrain,uv*vec2(.628,.374));
          float streak=texture2D(cabinGrain,uv*vec2(2.4,.64)).b;
          float dust=min(1.,load*(.24+.41*clumps.b+.54*streak+.12*grit+.28*stress));
          float specks=smoothstep(.625,.871,clumps.g+.256*grit);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.132,.078),dust*(.17+.48*specks)*(1.-.77*line));
          roughnessFactor+=.18*dust;
          metalnessFactor*=1.-dust*.44;
          bump+=.000121*specks*dust;
        }
      } else if(finishId>=16.){
        ${inscriptionShader}
      }
      // Derive a micro-normal in view space, including on curved leather seams.
      vec3 surfX=dFdx(-vViewPosition),surfY=dFdy(-vViewPosition);
      vec3 gradX=cross(surfY,normal),gradY=cross(normal,surfX);
      float det=dot(surfX,gradX);
      vec3 grad=dFdx(bump)*gradX+dFdy(bump)*gradY;
      normal=normalize(normal-sign(det)*grad/max(abs(det),1.e-10));
    `).replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      ${interiorLight}
      if(cabinImmersion>.0){
        vec3 attenuation=mix(vec3(1.),vec3(.014,.135,.175),cabinImmersion);
        reflectedLight.directDiffuse*=attenuation*.5;
        reflectedLight.directSpecular*=attenuation*.24;
        reflectedLight.indirectDiffuse*=attenuation;
        reflectedLight.indirectSpecular*=attenuation;
      }
    `);
  };
  material.customProgramCacheKey=()=>'cabinLeather1';
  return {material,extra,local,eye,wear,immersion,deposit,update:(car,camera,time=0,player)=>{
    local.value.copy(car.matrixWorld).invert();
    eye.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(local.value);
    deposit.value.set(player?.contents?.dustL||0,player?.contents?.dustR||0);
    pressure.value=clamp(.115+Math.abs(player?.steer||0)*1.37+.66*(player?.quake||0)+.75*(player?.hit||0)+.26*(player?.brake||0));
    angles.value.set(TAU*((5+42/60+time/3600)/12),TAU*(42+time/60)/60,TAU*(time%60)/60);
    immersion.value=player?.wet?clamp((1.24-camera.matrixWorld.elements[13])/1.56):0;
  }};
}
