import * as T from 'three';
import {makeGeometry} from './boats/shipyard.js';
import {materials,wakes} from './boats/materials.js';
import {routes,timeAfloat,validatePath,speedFactor} from './boats/routes.js';
import {splash} from './boats/impact.js';
import {smooth,sunDir} from '../util.js';
import {buoyancy} from './boats/dynamics.js';

const water=-3.5;

export function vessels(scene,heightAt){
  const root=new T.Group();
  root.name='Bay traffic';
  scene.add(root);
  const tracks=routes(),shaders=materials(),groups=new Map();
  function add(geometry,material,name,count){
    const mesh=new T.InstancedMesh(geometry,material,count);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.name=name;
    mesh.frustumCulled=false; // The moving instances are culled individually.
    mesh.count=0;
    root.add(mesh);
    return mesh;
  }
  for(const kind of new Set(tracks.map(a=>a.kind))){
    const count=tracks.filter(a=>a.kind===kind).length;
    const shape=makeGeometry(kind);
    shape.setAttribute('behavior',new T.InstancedBufferAttribute(new Float32Array(2*count),2).setUsage(T.DynamicDrawUsage));
    groups.set(kind,add(shape,shaders.hull,kind,count));
  }
  const foam=add(wakes(tracks.length),shaders.wake,'Bow waves and propeller wash',tracks.length);
  const batches=[...root.children];
  const impact=splash(root,shaders.wake.uniforms.foam.value,water);
  const {vessel,trail,attitude}=foam.geometry.attributes;
  const transform=new T.Object3D(),frustum=new T.Frustum(),projection=new T.Matrix4();
  const bounds=new T.Sphere(),aft=new T.Vector3();
  let charted=false;
  function update(s,dt,view,camera){
    impact.update(s);
    shaders.bindEnvironment(scene.environment);
    if(!charted && heightAt && Number.isFinite(heightAt(0,0))){
      for(const a of tracks)validatePath(a,heightAt);
      charted=true;
    }
    const t=shaders.time.value=s.t;
    if(camera)frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const mesh of batches)mesh.count=0;
    let close=false;
    for(const a of tracks){
      const elapsed=timeAfloat(t,a.cutoff);
      const x=a.x+a.vx*elapsed,z=a.z+a.vz*elapsed;
      const fade=speedFactor(t,a.cutoff);
      const range=camera?Math.hypot(camera.position.x-x,camera.position.z-z):0;
      bounds.center.set(x,water+a.height*.5,z);
      bounds.radius=.55*Math.hypot(a.length,a.height);
      const visible=!camera||frustum.intersectsSphere(bounds);
      aft.set(-a.vx,0,-a.vz).multiplyScalar(.44*a.reach/a.speed);
      bounds.center.add(aft);
      bounds.radius=.75*a.reach+a.length;
      let wake=range<7700&&(!camera||frustum.intersectsSphere(bounds));
      if(!wake&&range<7700){
        const d=a.height*.5/sunDir.y;
        bounds.center.set(x-d*sunDir.x,water,z-d*sunDir.z);
        bounds.radius=d+a.length*.6;
        wake=frustum.intersectsSphere(bounds);
      }
      if(!visible&&!wake)continue;
      buoyancy(a,x,z,t,fade);
      if(visible){
        const group=groups.get(a.kind);
        transform.position.set(x,water+a.heave,z);
        transform.rotation.set(a.pitch,a.angle,a.roll,'YXZ');
        transform.scale.setScalar(a.scale);
        transform.updateMatrix();
        group.geometry.attributes.behavior.setXY(group.count,a.tack,a.style);
        group.setMatrixAt(group.count++,transform.matrix);
      }
      if(!wake)continue;
      if(camera&&camera.position.y<246&&range<255+Math.max(a.reach,a.height/sunDir.y))close=true;
      transform.position.set(x,water+.025,z);
      transform.rotation.set(0,a.angle,0);
      transform.scale.setScalar(1);
      transform.updateMatrix();
      const k=foam.count++;
      foam.setMatrixAt(k,transform.matrix);
      vessel.setXYZW(k,a.length,a.beam,a.speed*fade,a.style);
      trail.setXYZW(k,a.reach,a.slope,1-smooth(5100,7700,range),a.height);
      attitude.setXYZW(k,a.roll,a.pitch,a.heave,a.tack);
    }
    foam.geometry.userData.detail(close);
    for(const mesh of batches){
      mesh.visible=mesh.count>0;
      if(mesh.visible){
        mesh.instanceMatrix.needsUpdate=true;
        if(mesh!==foam)mesh.geometry.attributes.behavior.needsUpdate=true;
      }
    }
    if(foam.visible)vessel.needsUpdate=trail.needsUpdate=attitude.needsUpdate=true;
  }
  return {root,tracks,impact,update};
}
