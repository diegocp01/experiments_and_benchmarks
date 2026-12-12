import * as T from 'three';

// Integrate visibility over the sphere once at launch. Each GPU pass projects
// the mountain from a different direction and adds cosine-weighted irradiance
// to a one-texel-per-vertex light map. The result stays fixed during orbit.
export function accessibility(renderer,rock){
  const meshes=[];
  let count=0;
  rock.traverse(m=>{if(m.isMesh){meshes.push(m);count+=m.geometry.attributes.position.count}});
  const w=1536,h=Math.ceil(count/w);
  const coords=new Float32Array(w*h*4),normal=new Uint8Array(w*h*4);
  let k=0;
  for(const m of meshes){
    const {position:p,normal:n}=m.geometry.attributes;
    for(let i=0;i<p.count;i++,k++){
      for(let j=0;j<3;j++){
        coords[4*k+j]=p.array[3*i+j];
        normal[4*k+j]=Math.round(n.array[3*i+j]*127.5+127.5);
      }
      coords[4*k+3]=1;
    }
  }
  const pos=new T.DataTexture(coords,w,h,T.RGBAFormat,T.FloatType);
  const nor=new T.DataTexture(normal,w,h);
  pos.needsUpdate=nor.needsUpdate=true;
  const size=2048;
  const rt=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size,T.UnsignedIntType)});
  const result=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
  const view=new T.OrthographicCamera(-93,93,93,-93,1,360);
  const light=new T.Vector3(), center=new T.Vector3(0,-27,-22);
  const matrix=new T.Matrix4();
  const sample=new T.ShaderMaterial({
    uniforms:{mapPos:{value:pos},mapNor:{value:nor},depth:{value:rt.depthTexture},pv:{value:matrix},dir:{value:light}},
    vertexShader:`void main(){gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D mapPos,mapNor,depth;
      uniform mat4 pv;
      uniform vec3 dir;
      void main(){
        ivec2 st=ivec2(gl_FragCoord.xy);
        vec3 n=texelFetch(mapNor,st,0).xyz*2.-1.;
        float weight=clamp(dot(n,dir),0.,1.);
        vec4 p=texelFetch(mapPos,st,0);
        vec3 uv=(pv*(p+vec4(n*.068,0.))).xyz*.5+.5;
        float d=(uv.z-texture2D(depth,uv.xy).r)*359.;
        float vis=1.-smoothstep(.016,.078,d);
        if(any(greaterThan(abs(uv.xy-.5),vec2(.499))))vis=1.;
        gl_FragColor=vec4(vis,1.,0.,1.)*weight*.083;
      }`,
    transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    depthTest:false,depthWrite:false
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),sample);
  quad.frustumCulled=false;
  const world=new T.Scene(),depth=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});
  for(const m of meshes)world.add(new T.Mesh(m.geometry,depth));
  renderer.autoClear=false;
  renderer.setRenderTarget(result);
  renderer.clear();
  for(let i=0;i<40;i++){
    const y=(i+.5)/20-1,r=Math.sqrt(1-y*y);
    light.set(r*Math.cos(i*2.39996323),y,r*Math.sin(i*2.39996323));
    view.position.copy(light).multiplyScalar(180).add(center);
    view.lookAt(center);view.updateMatrixWorld();
    matrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
    renderer.setRenderTarget(rt);renderer.clearDepth();
    renderer.render(world,view);
    renderer.setRenderTarget(result);
    renderer.render(quad,view);
  }
  const data=new Uint8Array(w*h*4);
  renderer.readRenderTargetPixels(result,0,0,w,h,data);
  renderer.autoClear=true;
  renderer.setRenderTarget(null);
  k=0;
  for(const m of meshes){
    const {stone}=m.geometry.attributes;
    const idx=m.geometry.index.array;
    const values=new Float32Array(stone.count);
    for(let i=0;i<values.length;i++,k++)values[i]=data[k*4]/Math.max(1,data[k*4+1]);
    const scratch=new Float32Array(values.length),weights=new Uint16Array(values.length);
    for(let pass=0;pass<2;pass++){
      scratch.fill(0);weights.fill(0);
      for(let j=0;j<idx.length;j+=3){
        const u=idx[j],v=idx[j+1],w=idx[j+2];
        scratch[u]+=values[v]+values[w];weights[u]+=2;
        scratch[v]+=values[w]+values[u];weights[v]+=2;
        scratch[w]+=values[u]+values[v];weights[w]+=2;
      }
      for(let i=0;i<values.length;i++){
        values[i]=.46*values[i]+.54*scratch[i]/Math.max(weights[i],1);
      }
    }
    for(let i=0;i<values.length;i++)stone.array[i*3+1]*=.15+.85*values[i];
    stone.needsUpdate=true;
  }
  for(const resource of [sample,quad.geometry,depth,pos,nor,rt,result])resource.dispose();
}
