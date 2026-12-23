// Resolve a small patch of the active HDR camera into a second attachment
// before the two flutes draw. Straight lines and moving cars are then bent
// by the vessel. There is no second draw of the circuit or CPU pixel read.
import * as T from 'three';
import {bank,marbleTop} from './bistro.js';

export function windowOptics(table,breeze) {
  const region={value:new T.Vector4()},lens={value:new T.Vector4()};
  const backing={value:null};
  const point=new T.Vector3(),axis=new T.Vector3();
  let eye,active=false,frame;
  const uniforms={frameBounds:region,fluteLens:lens,fluteBackdrop:backing,fluteTime:breeze};
  function copy(renderer,scene,camera) {
    lens.value.w=0;
    const source=renderer.getRenderTarget();
    if(!active||camera!==eye||!source||source.texture.type!==T.HalfFloatType)return;
    const {width:w,height:h}=source;
    const f=.5*h*camera.projectionMatrix.elements[5];
    point.set((bank[0].x+bank[1].x)*.5,marbleTop.h+.19,.003)
      .applyMatrix4(table.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    if(point.z>-.165||point.z< -3.5)return;
    const span=Math.ceil(.285*f/Math.max(.01,-point.z-.116));
    point.applyMatrix4(camera.projectionMatrix);
    const x=Math.round((point.x+1)*w*.5),y=Math.round((point.y+1)*h*.5);
    const x0=Math.max(x-span,0),y0=Math.max(y-span,0);
    const x1=Math.min(x+span,w),y1=Math.min(y+span,h);
    if(x1<=x0||y1<=y0)return;
    if(!frame){
      frame=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false,generateMipmaps:false});
      backing.value=frame.texture;
    }else if(frame.width!==w||frame.height!==h)frame.setSize(w,h);
    const gl=renderer.getContext();
    const read=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    try{
      renderer.setRenderTarget(frame);
      // WebGL requires identical source and destination bounds for an
      // MSAA resolve, including their origins. Leave the other pixels alone.
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);
      gl.blitFramebuffer(x0,y0,x1,y1,x0,y0,x1,y1,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    }finally{
      renderer.setRenderTarget(source);
    }
    axis.set(0,1,0).transformDirection(camera.matrixWorldInverse);
    region.value.set(x0+1,y0+1,x1-1,y1-1);
    lens.value.set(axis.y,-axis.x,f,1);
  }
  function follow(camera,distance) {
    eye=camera;active=!!camera&&distance<5.0;
    if(frame&&distance>45){frame.dispose();frame=backing.value=null;lens.value.w=0}
  }
  return {uniforms,follow,copy};
}

export function opticalShader(shader,optics){
  Object.assign(shader.uniforms,optics.uniforms);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
    #include <common>
    uniform sampler2D fluteBackdrop;
    uniform vec4 frameBounds,fluteLens;
    uniform float fluteTime;
    vec3 throughGlass(vec3 normal,float width,float depth,float curvature,vec3 fallback){
      if(fluteLens.w<.5)return fallback;
      vec2 right=normalize(fluteLens.xy+vec2(.00001));
      vec2 upright=vec2(-right.y,right.x);
      float arc=clamp(dot(normal.xy,right),-.998,.998);
      // Angular deviation through two curved interfaces. Outside the
      // captured patch, transition to the environment reflection.
      float bend=2.*(asin(arc)-asin(arc/1.339));
      vec2 refractUV=right*bend*2.18+upright*dot(normal.xy,upright)*.849;
      vec2 delta=width*fluteLens.z/max(.02,depth)*curvature*refractUV;
      vec2 at=gl_FragCoord.xy-delta;
      vec2 margin=min(at-frameBounds.xy,frameBounds.zw-at);
      float influence=smoothstep(0.,12.,min(margin.x,margin.y));
      vec2 uv=clamp(at,frameBounds.xy,frameBounds.zw)/vec2(textureSize(fluteBackdrop,0));
      return mix(fallback,texture2D(fluteBackdrop,uv).rgb,influence);
    }
  `);
}
