// R = grease depth, G = interrupted friction ridges, B = hairline scores.
// The centre panel is 357 × 198 mm under a single clear cover.
import * as T from 'three';
import {rand,TAU} from './shapes.js';
import {sunShader} from './sun.js';
import {highlights} from './reflections.js';

export function contactMap(){
  const w=1536,h=864,canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d',{alpha:false}),r=rand(522399);
  c.fillStyle='#000';c.fillRect(0,0,w,h);
  c.globalCompositeOperation='lighter';c.lineCap='round';
  const stain=(x,y,a,b,alpha)=>{
    c.save();c.translate(x,y);c.scale(a,b);
    const q=c.createRadialGradient(0,0,0,0,0,1);
    q.addColorStop(0,'#ff0000');q.addColorStop(.61,'#c50000');q.addColorStop(1,'#000');
    c.fillStyle=q;c.globalAlpha=alpha;c.fillRect(-1,-1,2,2);c.restore();
  };
  function swipe(x,y,length,width,angle){
    c.save();c.translate(x,y);c.rotate(angle);
    for(let j=0;j<12;j++)stain(length*j/12,Math.sin(j*.35)*width*.32,length*.15,width*(.75+r()*.45),.019+r()*.045);
    c.restore();
  }
  function print(x,y,size,turn,gain) {
    c.save();c.translate(x,y);c.rotate(turn);c.scale(size*(.79+r()*.28),size*(.92+r()*.45));
    stain(0,-1,47,53,.33*gain);
    stain(3,4,33,44,.10*gain);
    stain(7,10,26,22,.09*gain);
    stain(7,37,16,37,.12*gain);
    stain(-19,24,11,19,.15*gain);
    const offset=TAU*r();
    for(let i=0;i<19;i++){
      const radius=2.24*i+1.9,phase=i*.16;
      const angle=offset+TAU*r();
      c.beginPath();
      for(let j=0;j<=72;j++){
        const a=angle+TAU*j/72;
        const q=radius+.56*Math.cos(3*a+phase)+.63*Math.sin(a*4+phase*.5);
        const xx=Math.cos(a)*q*(.86+.06*Math.sin(a+.5))+.62*Math.sin(phase)+.08*r();
        const yy=Math.sin(a)*q*1.12+.31*xx*Math.sin(a-.5)-4.5*Math.sin(phase-1)+.08*r();
        if(j&&r()>.076)c.lineTo(xx,yy);else c.moveTo(xx,yy);
      }
      c.strokeStyle='lime';c.lineWidth=.64+r()*.89;
      c.globalAlpha=gain*(.19+r()*.39)*Math.sin(.49+2.65*i/19);c.stroke();
    }
    c.restore();
  }
  for(let i=0;i<20;i++)swipe(w*r(),h*r(),53+r()*190,10+r()*42,TAU*r());
  for(const [x,y,s,g] of [
    [.112,.23,1.07,.64],[.169,.28,.82,.43],[.317,.35,.99,.79],[.357,.394,.86,.31],
    [.461,.51,.89,.48],[.256,.647,1.12,.48],[.223,.702,.92,.4],[.464,.92,.93,.71],
    [.548,.896,.94,.48],[.647,.899,.87,.44],[.830,.923,1.,.49],[.877,.854,.97,.26],
    [.801,.716,1.16,1.],[.845,.654,.92,.66],[.879,.723,.81,.91],[.782,.67,.94,.31],
    [.689,.416,.94,.56],[.871,.338,1.02,.85],[.753,.214,.79,.52],[.123,.906,.96,.46]
  ])print(x*w,y*h,s,.275+r()*.72,g);
  for(let i=0;i<512;i++){
    const x=r()*w,y=r()*h,a=r()*TAU;
    const length=1+Math.pow(r(),4)*91;
    const dx=Math.cos(a)*length,dy=Math.sin(a)*length;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.54+(r()-.5)*3,y+dy*.56,x+dx,y+dy);
    c.lineWidth=.48+r()*.62;c.strokeStyle='blue';c.globalAlpha=.13+r()*.7;c.stroke();
  }
  for(let i=0;i<2012;i++){
    c.fillStyle='blue';c.globalAlpha=.29+r()*.64;
    const rad=.33+r()**5*1.58;
    c.fillRect(w*r(),h*r(),rad,.5+rad);
  }
  const t=new T.CanvasTexture(canvas);t.anisotropy=4;t.wrapS=t.wrapT=T.RepeatWrapping;
  return t;
}

export function optics(material,trim,isTouch,isPhone=false){
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,trim.extra,{panelEye:trim.eye,carInverse:trim.local,wear:trim.wear,isTouch:{value:isTouch?1:0},
      fingerprints:{value:isPhone?new T.Vector4(.199,.745,.705,.10):new T.Vector4(1,1,0,0)}});
    shader.vertexShader=`
      uniform mat4 carInverse;
      varying vec3 panelPoint;
      varying vec3 panelNormal;
      varying vec2 screenUV;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      screenUV=uv;
      mat4 localPanel=carInverse*modelMatrix;
      panelPoint=(localPanel*vec4(position,1.)).xyz;
      panelNormal=normalize(localPanel[2].xyz);
    `);
    shader.fragmentShader=`
      ${sunShader}
      ${highlights}
      varying vec3 panelPoint;
      varying vec3 panelNormal;
      varying vec2 screenUV;
      uniform vec3 panelEye;
      uniform sampler2D wear;
      uniform float isTouch;
      uniform vec4 fingerprints;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 ray=normalize(panelPoint-panelEye),norm=normalize(panelNormal);
      vec3 reverse=reflect(ray,norm);
      vec3 dirt=texture2D(wear,screenUV*fingerprints.xy+fingerprints.zw).rgb;
      float facing=abs(dot(ray,norm));
      float grease=isTouch*(.38*dirt.r+.61*dirt.g);
      float micro=dirt.b*(.19+.48*isTouch);
      float rough=.115+.49*grease+.5*micro;
      float window;
      vec3 reflected=glazing(panelPoint,reverse,rough,window);
      float sunlit=cabShadow(panelPoint);
      float directional=sunlit*max(.0,dot(cabSunRay,norm));
      float incidence=pow(max(.0,dot(reverse,cabSunRay)),6.);
      float rim=pow(1.-facing,4.);
      float gloss=.019+.18*rim;
      // A grazing smear scatters light into the dark areas and slightly
      // attenuates transmission over bright labels.
      vec3 oil=vec3(.075,.078,.092)+.057*reflected+
        vec3(.91,.55,.23)*directional*(.18+incidence);
      diffuseColor.rgb*=1.-.195*grease-.47*micro-.148*rim;
      diffuseColor.rgb+=reflected*gloss*(1.-.58*grease);
      diffuseColor.rgb+=oil*(grease+micro)+vec3(.0014,.0013,.0018);
      diffuseColor.rgb+=vec3(.22,.15,.094)*directional*(.114+incidence);
    `);
  };
  material.customProgramCacheKey=()=>'laminated-display-v1';
  return material;
}
