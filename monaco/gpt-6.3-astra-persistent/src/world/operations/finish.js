import * as T from 'three';

// Color, roughness, metalness, surface code and artwork row.
export const frost=[0xf7f8f8,.273,.145],silver=[0xb9c3ce,.237,.716],pearl=[0xe5ebef,.181,.253];
export const black=[0x111820,.335,.329],iron=[0x383f44,.517,.392],steel=[0x7c858d,.269,.778];
export const rubber=[0x161a1e,.738,.052],trim=[0x151719,.516,.131],carbon=[0x222931,.44,.228];
export const signal=[0xdf172b,.251,.205],garnet=[0xa1091c,.246,.221],ocean=[0x132639,.243,.277],azur=[0x146c98,.242,.235];
export const glass=[0x182e42,.119,.683,1],lens=[0x0e1b29,.069,.817,1];
export const red=[0xff180b,.159,.44,2],green=[0x00f775,.163,.411,2],flash=[0xff230e,.148,.295,3];
export const amber=[0xff8a16,.157,.277,5],headlamp=[0xdceeff,.146,.623,2];
export const decal=row=>[0xffffff,.341,.161,4,row];
const words=[
  ['AZUR TV','#ffffff',.75],['DIRECT','#e42537',.88],['RIVIERA','#142333',.821],
  ['MC  •  07','#171d24',.813],['MC  •  21','#ffffff',.813],['DANGER','#ffffff',.937],
  ['ASSISTANCE','#142333',.821],['SERVICE PISTE','#ffffff',.75],
  ['MONACO','#ffffff',.868],['SECOURS','#cc142d',.795],['TÉLÉVISION','#ffffff',.639],
  ['RÉGIE  04','#101e2c',.824],['GRUE  8T','#182838',.731],
  ['AZUR TV','#152132',.88],['PRESSE','#142535',.743],['INTERVENTION','#192534',.731]
];
function artwork(){
  const c=document.createElement('canvas');c.width=1024;c.height=1024;
  const g=c.getContext('2d');g.textAlign='center';g.textBaseline='middle';
  words.forEach(([name,color,k],i)=>{
    const x=(i%2)*512+256,y=(i>>1)*128+64;
    g.font='italic 900 '+Math.floor(116*k)+'px Helvetica Neue, Arial, sans-serif';
    g.fillStyle=color;g.fillText(name,x,y+5,498);
  });
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  map.name='Race operations • lettering';
  return map;
}

export function finish(maps,time){
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:1,metalness:1,vertexColors:true});
  const labels=artwork();
  material.name='Field equipment • painted metal, glass and markings';
  material.customProgramCacheKey=()=> 'mc-operations';
  material.onBeforeCompile=s=>{
    s.uniforms.livery={value:labels};s.uniforms.localSky={value:maps.reflection};s.uniforms.clock=time;
    s.vertexShader=s.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec4 finish;
        varying vec4 vSkin;
        varying vec2 badge,section;
      `)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vSkin=finish;
        section=vec2(position.z,uv.y);
        badge=(vec2(mod(finish.w,2.),7.-floor(finish.w*.5))+uv)/vec2(2.,8.);
      `)
      .replace('#include <project_vertex>',`#include <project_vertex>
        if(finish.z==4.)gl_Position.z-=min(.000000139*gl_Position.w,.000043);
      `);
    s.fragmentShader=s.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec4 vSkin;
        varying vec2 badge,section;
        uniform sampler2D livery,localSky;
        uniform float clock;
        float weatherSeal(vec2 p,vec4 limits,float roundness){
          vec2 w=(limits.zw-limits.xy)*.5;
          vec2 d=abs(p-limits.xy-w)-w+roundness;
          return length(max(d,vec2(0.)))+min(max(d.x,d.y),0.)-roundness;
        }
      `)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float glazing=float(vSkin.z==1.);
        if(vSkin.z==6.){
          float z=section.x,arc=min(section.y,1.-section.y)*6.28318531;
          vec2 p=vec2(z,arc);
          float mask=weatherSeal(p,vec4(-3.167,.032,-2.031,1.984),.083);
          mask=min(mask,weatherSeal(p,vec4(-1.991,.744,-1.002,1.734),.091));
          mask=min(mask,weatherSeal(p,vec4(-.922,.785,.164,1.746),.105));
          mask=min(mask,weatherSeal(p,vec4(.231,.916,.676,1.614),.089));
          vec3 stripe=vSkin.w<.5?vec3(.731,.011,.022):vec3(.019,.263,.491);
          vec3 rim=vSkin.w<.5?vec3(.012,.025,.039):vec3(.952,.956,.937);
          float u=clamp((z+3.159)/6.35,0.,1.);
          float edge=2.243-u*u*1.142+.108*smoothstep(3.6,5.9,z);
          if(arc>edge-.095&&arc<edge+.305+.29*u)diffuseColor.rgb=arc<edge?rim:stripe;
          if(mask<.016){
            diffuseColor.rgb=mask<-.024?vec3(.012,.034,.064):vec3(.008,.012,.015);
            glazing=float(mask<-.024);
          }
        }
        if(vSkin.z==4.){
          vec4 label=texture2D(livery,badge);
          if(label.a<.39)discard;
          diffuseColor.rgb*=label.rgb;
        }
      `)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        roughnessFactor*=mix(vSkin.x,.124,glazing);
        metalnessFactor*=mix(vSkin.y,.693,glazing);
      `)
      .replace('#include <opaque_fragment>',`
        if(glazing>.5){
          vec3 eye=normalize(vViewPosition);
          vec3 dir=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          vec2 st=vec2(fract(.519+atan(dir.z,dir.x)*.159155),.5+asin(clamp(dir.y,-1.,1.))*.31831);
          vec3 shine=min(vec3(2.6),texture2D(localSky,st).rgb);
          outgoingLight=outgoingLight*.697+shine*vec3(.087,.132,.168)*(.59+pow(1.-abs(dot(eye,normal)),2.));
        }else if(vSkin.z==2.){
          outgoingLight+=diffuseColor.rgb*1.17;
        }else if(vSkin.z==3.){
          outgoingLight+=diffuseColor.rgb*9.*(1.-smoothstep(.016,.103,fract(.941*clock)));
        }else if(vSkin.z==5.){
          outgoingLight+=diffuseColor.rgb*(.28+3.15*pow(max(0.,sin(clock*11.218+normal.x*2.9+normal.z)),6.));
        }
        #include <opaque_fragment>
      `);
  };
  return material;
}

export function part(root,name,yard,material,shadow=false){
  const mesh=new T.Mesh(yard.geometry(),material);
  mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=shadow;
  root.add(mesh);
  return mesh;
}
