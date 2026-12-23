import * as T from 'three';
import {canvasTexture,tau} from './kit.js';

// A camera's recording tally sits in the device glass, in the same texture
// coordinates as the live lens. The extra row carries ten individual digits.
function finder(){
  return canvasTexture(640,424,c=>{
    c.fillStyle='#10181bc9';c.beginPath();c.roundRect(269,11,102,29,9);c.fill();
    c.fillStyle='#fe302a';c.beginPath();c.arc(285,25,6.6,0,tau);c.fill();
    c.textAlign='center';c.fillStyle='#f8faff';c.font='bold 18px Arial';
    c.fillText('00 :',313,31);
    c.font='bold 14px Arial';c.fillText('4K   60',589,30);
    c.strokeStyle='#ffffffb7';c.lineWidth=1.5;c.strokeRect(552,15,73,21);
    c.lineCap='square';
    for(const x of [-1,1])for(const y of [-1,1]){
      c.beginPath();c.moveTo(320+x*45,180+y*37);
      c.lineTo(320+x*62,180+y*37);c.lineTo(320+x*62,180+y*21);
      c.strokeStyle='#ffdb79aa';c.lineWidth=1.8;c.stroke();
    }
    c.fillStyle='#fff';c.textBaseline='middle';c.font='bold 36px Arial';
    for(let i=0;i<10;i++)c.fillText(i,32+i*64,393);
  });
}

export function liveScreen(map,breeze,smears){
  const material=new T.MeshBasicMaterial({map,color:map?0xffffff:0x15222b,toneMapped:false});
  if(!map)return material;
  const icons=finder();
  material.customProgramCacheKey=()=>'phone-wide-v2';
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{phoneFinder:{value:icons},phoneDust:{value:smears},clipTime:breeze});
    shader.vertexShader='varying vec3 handsetVector;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`
        #include <project_vertex>
        handsetVector=mvPosition.xyz*mat3(modelViewMatrix);
      `);
    shader.fragmentShader=`
      varying vec3 handsetVector;
      uniform sampler2D phoneFinder,phoneDust;
      uniform float clipTime;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=vMapUv*vec2(640.,360.);
      vec4 visor=texture2D(phoneFinder,vec2(p.x/640.,(64.+p.y)/424.));
      vec3 body=diffuseColor.rgb*vec3(1.133,1.122,1.155);
      body=mix(body,visor.rgb,visor.a);
      vec2 field=p-vec2(329.,322.);
      if(field.x>=0.&&field.y>=0.&&field.x<24.&&field.y<25.){
        float t=mod(floor(21.+clipTime),60.);
        float digit=field.x>12.?mod(t,10.):floor(t*.1);
        vec2 tile=vec2(32.+2.*(mod(field.x,12.)-6.)+digit*64.,7.+field.y*2.);
        body=mix(body,vec3(1.),texture2D(phoneFinder,tile/vec2(640.,424.)).a);
      }
      float dust=texture2D(phoneDust,(vMapUv-.5)*.639+.57).r;
      vec3 view=normalize(handsetVector);
      float fresnel=.025+.87*pow(1.-min(1.,abs(view.z)),4.);
      float pane=smoothstep(.113,.52,view.y+.38*view.x);
      float stripe=1.-smoothstep(.003,.059,abs(view.y-.111-.33*view.x));
      vec3 glow=mix(vec3(.174,.191,.24),vec3(.689,.789,1.),pane);
      glow+=stripe*vec3(.52,.422,.323);
      diffuseColor.rgb=body*.944+glow*fresnel+vec3(.103,.127,.136)*dust;
    `);
  };
  return material;
}
