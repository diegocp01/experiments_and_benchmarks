import * as T from 'three';

// A short-lived forward probe sees the actual street, buildings, sky, cars
// and gantries in front of the driver. The visor's curved normals project a
// different section of that image into each pixel of the lens.
export function makeProbe(root,head,vars){
  const camera=new T.PerspectiveCamera(101,2,.05,1750);
  camera.layers.enable(2);
  const target=new T.WebGLRenderTarget(1536,768,{depthBuffer:true,stencilBuffer:false,samples:2});
  target.texture.colorSpace=T.SRGBColorSpace;
  target.texture.name='Forward reflection probe';
  vars.carProbe.value=target.texture;
  const projection=vars.probeProjection.value;
  return (renderer,scene,eye=null,weight=0)=>{
    if(!root.visible||!head.parent.visible)return;
    const previous=renderer.getRenderTarget();
    const active=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
    const auto=renderer.shadowMap.autoUpdate,update=renderer.shadowMap.needsUpdate;
    const visible=head.visible, xr=renderer.xr.enabled;
    try{
      camera.position.set(0,.817,.056).applyQuaternion(head.parent.quaternion).add(head.parent.position).applyQuaternion(root.quaternion).add(root.position);
      camera.quaternion.copy(root.quaternion).multiply(head.parent.quaternion);
      if(eye&&weight>0){
        camera.position.lerp(eye.position,weight);
        camera.quaternion.slerp(eye.quaternion,weight);
      }
      camera.updateMatrixWorld(true);
      projection.copy(camera.matrixWorldInverse).setPosition(0,0,0).premultiply(camera.projectionMatrix);
      renderer.xr.enabled=false;
      head.visible=false;vars.carProbe.value=null;
      renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
      renderer.setRenderTarget(target);renderer.render(scene,camera);
      vars.probeStrength.value=1;
    } finally {
      head.visible=visible;vars.carProbe.value=target.texture;
      renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=update;
      renderer.setRenderTarget(previous,active,mip);renderer.xr.enabled=xr;
    }
  };
}
