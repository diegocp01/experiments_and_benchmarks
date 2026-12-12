import * as T from 'three';
const shadow = `
  uniform highp sampler2DShadow sunMap;
  uniform mat4 sunView;
  uniform vec2 sunPixel;
  float sunVisibility(vec3 p, vec3 n){
    vec3 uv=(sunView*vec4(p+.071*n,1.)).xyz*.5+.5;
    if (min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))<.002)return 1.;
    float d=uv.z-.00012;
    float sum=0.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      sum+=texture(sunMap,vec3(uv.xy+vec2(i,j)*sunPixel*.72,d));
    }
    return sum/9.;
  }
`;
export function lights(renderer){
  const sun = new T.Vector3(-.764,.338,.591).normalize();
  const cam=new T.OrthographicCamera(-140,140,140,-140,.1,500);
  const target=new T.Vector3(0,-26,-12);
  cam.position.copy(sun).multiplyScalar(240).add(target);
  cam.lookAt(target);cam.updateMatrixWorld();
  const size=4096;
  const rt=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size,T.UnsignedIntType)});
  rt.depthTexture.compareFunction=T.LessEqualCompare;
  rt.depthTexture.magFilter=rt.depthTexture.minFilter=T.LinearFilter;
  const shadowUniforms={
    sunMap:{value:rt.depthTexture},
    sunView:{value: new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)},
    sunPixel:{value:new T.Vector2(1/size,1/size)}
  };
  function bake(rock, trees){
    const world=new T.Scene(),depth=new T.MeshBasicMaterial({side:T.DoubleSide});
    rock.traverse(o=>{if(o.isMesh){let m=new T.Mesh(o.geometry,depth);world.add(m)}});
    if(trees)world.add(trees);
    renderer.setRenderTarget(rt);
    renderer.render(world,cam);
    renderer.setRenderTarget(null);
    depth.dispose();
  }
  return {renderer,sun,bake,shadow,shadowUniforms}
}
