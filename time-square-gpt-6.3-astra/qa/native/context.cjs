// A subset of the WebGL2 rendering interface for exercising this game with
// Mesa's off-screen OpenGL ES driver. No browser, network, or DOM renderer.
const k=require('koffi'),{GL}=require('@luma.gl/constants');
module.exports=function context(w,h){
  const egl=k.load('libEGL.so.1'),gl=k.load('libGL.so.1');
  const p='void *',v='void',i='int',f='float',s='str';
  const I=(...args)=>new Int32Array([...args,0x3038]);
  const d=egl.func('eglGetPlatformDisplay',p,[i,p,p])(0x31dd,null,null);
  if(!egl.func('eglInitialize',i,[p,p,p])(d,null,null))throw Error('No EGL');
  const cfg=[null];
  const choose=egl.func('eglChooseConfig',i,[p,p,k.out(k.pointer(p)),i,p]);
  if(!choose(d,I(0x3033,1,0x3024,8,0x3023,8,0x3022,8,0x3025,24,0x3040,64),cfg,1,new Int32Array(1)))throw Error('No config');
  const ctx=egl.func('eglCreateContext',p,[p,p,p,p])(d,cfg[0],null,I(0x3098,3));
  const surface=egl.func('eglCreatePbufferSurface',p,[p,p,p])(d,cfg[0],I(0x3057,w,0x3056,h));
  if(!egl.func('eglMakeCurrent',i,[p,p,p,p])(d,surface,surface,ctx))throw Error('No EGL/GLES');
  const glfn=(name,args=[],result=v)=>gl.func('gl'+name[0].toUpperCase()+name.slice(1),result,args);
  const str=glfn('getString',[i],s);
  console.log(str(GL.VERSION),str(GL.RENDERER));
  const state={flip:false}; const rebind=egl.func('eglMakeCurrent',i,[p,p,p,p]);
  const obj={...GL, drawingBufferWidth:w,drawingBufferHeight:h,
    getContextAttributes:()=>({alpha:false,antialias:false,depth:true,stencil:false,preserveDrawingBuffer:true}),
    getExtension:()=>null,getShaderPrecisionFormat:()=>({rangeMin:127,rangeMax:127,precision:23}),
    getParameter(key){
      if([GL.VERSION,GL.VENDOR,GL.RENDERER,GL.SHADING_LANGUAGE_VERSION].includes(key))return str(key);
      const vals=new Int32Array(32);glfn('getIntegerv',[i,p])(key,vals);
      if([GL.VIEWPORT,GL.SCISSOR_BOX].includes(key))return vals.slice(0,4);
      return vals[0]
    },
    shaderSource:(id,code)=>glfn('shaderSource',[i,i,'const char **',p])(id,1,[code],null),
    getAttribLocation:glfn('getAttribLocation',[i,s],i),
    getUniformLocation:glfn('getUniformLocation',[i,s],i),
    createProgram:glfn('createProgram',[],i),createShader:glfn('createShader',[i],i),
    pixelStorei(key,val){if(key===GL.UNPACK_FLIP_Y_WEBGL)state.flip=val;else if(key<37440||key>37445)glfn('pixelStorei',[i,i])(key,+val)},
    getError:glfn('getError',[],i),
    bufferData(t,a,b){glfn('bufferData',[i,'intptr_t',p,i])(t,a.byteLength||a,a.byteLength?a:null,b)},
    bufferSubData(t,offset,a,start=0,len=a.length){glfn('bufferSubData',[i,'intptr_t','intptr_t',p])(t,offset,a.BYTES_PER_ELEMENT*len,a.subarray(start))},
    vertexAttribPointer:glfn('vertexAttribPointer',[i,i,i,'bool',i,'intptr_t']),
    vertexAttribIPointer:glfn('vertexAttribIPointer',[i,i,i,i,'intptr_t']),
    drawElements:glfn('drawElements',[i,i,i,'intptr_t']),
    drawElementsInstanced:glfn('drawElementsInstanced',[i,i,i,'intptr_t',i]),
    clearDepth:glfn('clearDepthf',[f]),
    readPixels:glfn('readPixels',[i,i,i,i,i,i,p]),
    drawBuffers(a){glfn('drawBuffers',[i,p])(a.length,new Uint32Array(a))}
  };
  for(const name of ['Buffer','VertexArray','Texture','Framebuffer','Renderbuffer']){
    obj['create'+name]=()=>{const a=new Uint32Array(1);glfn('gen'+name+'s',[i,p])(1,a);return name==='Framebuffer'?Object(a[0]):a[0]};
    obj['delete'+name]=id=>glfn('delete'+name+'s',[i,p])(1,new Uint32Array([id]));
  }
  for(const name of ['Program','Shader']){
    obj['get'+name+'Parameter']=(id,key)=>{const a=new Int32Array(1);glfn('get'+name+'iv',[i,i,p])(id,key,a);return name==='Framebuffer'?Object(a[0]):a[0]};
    obj['get'+name+'InfoLog']=id=>{const a=Buffer.alloc(16000);glfn('get'+name+'InfoLog',[i,i,p,p])(id,a.length,null,a);return a.toString().split('\0')[0]};
  }
  for(const name of ['getActiveAttrib','getActiveUniform']){
    obj[name]=(id,idx)=>{const a=Buffer.alloc(256),size=new Int32Array(1),type=new Int32Array(1);
      glfn(name,[i,i,i,p,p,p,p])(id,idx,256,null,size,type,a);return {size:size[0],type:type[0],name:a.toString().split('\0')[0]}}
  }
  for(const name of ['texImage2D','texImage3D','texSubImage2D','texSubImage3D']){
    obj[name]=(...a)=>{
      let data=a.pop();
      if(data?.getContext){
        const buf=data.getContext('2d').getImageData(0,0,data.width,data.height).data;
        if(a.length===6)a.splice(4,0,data.width,data.height);
        if(a.length===5)a.splice(3,0,data.width,data.height,0);
        if(state.flip){
          const bytes=data.width*4;data=Buffer.alloc(buf.length);
          for(let pos=0;pos<buf.length;pos+=bytes)data.set(buf.subarray(pos,pos+bytes),buf.length-pos-bytes)
        }else data=buf;
      }
      glfn(name,[...a.map(()=>i),p])(...a,data)
    }
  }
  for(let count=1;count<=4;count++){
    obj['uniform'+count+'f']=glfn('uniform'+count+'f',[i,...Array(count).fill(f)]);
    for(let suffix of ['fv','iv','uiv']){
      const name='uniform'+count+suffix;
      obj[name]=(loc,a)=>glfn(name,[i,i,p])(loc,a.length/count,Array.isArray(a)?new (suffix==='fv'?Float32Array:Int32Array)(a):a)
    }
    const name='uniformMatrix'+count+'fv';
    obj[name]=(loc,b,a)=>glfn(name,[i,i,'bool',p])(loc,a.length/count/count,b,a);
  }
  return new Proxy(obj,{get(o,key){
    if(typeof o[key]==="function" && ["readPixels","getParameter","clearColor","viewport","createProgram","getContextAttributes","useProgram","getExtension","createTexture","clear"].includes(key))rebind(d,surface,surface,ctx);if(key in o)return o[key];
    if(typeof key!=='string'||/^[A-Z]/.test(key)||key==='canvas')return undefined;
    const float=['lineWidth','polygonOffset','clearColor','blendColor'].includes(key);
    o[key]=(...a)=>{
      const fn=glfn(key,a.map(()=>float?f:i));
      return fn(...a.map(n=>Number(n)||0));
    };return o[key];
  }})
}
