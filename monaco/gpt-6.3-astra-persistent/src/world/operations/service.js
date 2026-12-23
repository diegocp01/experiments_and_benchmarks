import * as T from 'three';
import {Yard} from '../../fleet/yard.js';
import {roles,van,yellow,warning} from './equipment.js';
import {crane,hook} from './crane.js';
import {frost} from './finish.js';

// Parking poses fitted to the local terrain triangles by survey.mjs.
// [X, road Y, Z, yaw, crossfall, longitudinal slope].
export const vans=[
  {zone:'Chiron',kind:1,pose:[53,2.26,26,.2,-.0002,-.0024]},
  {zone:'Chiron',kind:0,pose:[54,2.241,35,.2,0,-.0019]},
  {zone:'Piscine',kind:0,pose:[68,2.191,134,.18,-.0052,-.0006]},
  {zone:'Piscine',kind:2,pose:[75,2.14,134,.18,-.0083,-.0003]},
  {zone:'Rascasse',kind:1,pose:[142,2.086,307,1.4,-.0056,.0009]},
  {zone:'Rascasse',kind:2,pose:[141,2.123,312,1.4,-.0077,-.0004]},
  {zone:'Louis II',kind:1,pose:[378,2.154,-192.1,1.71,.0215,.006]},
  {zone:'Yacht Club',kind:0,pose:[466.8,2.125,-176,.193,0,0]},
  {zone:'Yacht Club',kind:1,pose:[469.1,2.125,-166.4,3.32,0,0]},
  {zone:'Yacht Club',kind:2,pose:[478,2.125,-123.6,.199,0,0]},
  {zone:'Yacht Club',kind:0,pose:[480.1,2.125,-114.7,3.33,0,0]}
];
export const cranes=[
  {zone:'Chiron',pose:[61,2.214,44,.3,-.0011,-.002],slew:-1.511,elevation:1.117,length:18.23,drop:2.24,coat:yellow},
  {zone:'Rascasse',pose:[131,2.096,305,1,-.0094,.0014],slew:-1.461,elevation:1.093,length:21.1,drop:3.64,coat:warning},
  {zone:'Louis II',pose:[367,2.425,-191.1,1.71,0,0],slew:-1.376,elevation:1.214,length:17.6,drop:2.15,coat:yellow,pad:.456},
  {zone:'Sainte Dévote',pose:[43,7.576,-162,1.7,0,0],slew:-.935,elevation:1.096,length:16.8,drop:2.62,coat:frost,pad:1.689}
];

function transform([x,y,z,yaw,sx,sz]){
  const matrix=new T.Matrix4();
  matrix.makeRotationFromEuler(new T.Euler(-Math.atan(sz),yaw,Math.atan(sx),'YXZ'));
  matrix.setPosition(x,y,z);
  return matrix;
}
function shadowPlane(b,matrix,x,z,w,d,height=.023){
  const p=new T.Vector3();
  b.patch(1,1,(u,v)=>{
    p.set(x+(u-.5)*w,height,z+(v-.5)*d).applyMatrix4(matrix);
    return p.toArray();
  });
}
function shadows(root,b){
  const mat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
    vertexShader:`varying vec2 texel;
    void main(){texel=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 texel;
    void main(){
      float d=length(max(vec2(0.),abs(texel)-vec2(.48,.62))*vec2(1.85,2.52));
      gl_FragColor=vec4(.012,.013,.016,.586*(1.-smoothstep(.043,1.,d)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const mesh=new T.Mesh(b.geometry(),mat);mesh.layers.set(1);
  mesh.name='Operations • tire and contact shadows';root.add(mesh);
}

export function service(root,material){
  const b=new Yard(),rigs=[];
  const bodies=roles.map((_,i)=>[van(i,0).geometry(),van(i,1).geometry()]);
  function fit(def,geometries,heavy=false){
    const rig=new T.Group(),matrix=transform(def.pose);
    rig.name=(heavy?'Grue mobile':roles[def.kind])+' • '+def.zone;
    rig.matrix.copy(matrix);rig.matrixAutoUpdate=false;
    const mesh=new T.Mesh(geometries[0],material);
    mesh.name=rig.name;mesh.castShadow=mesh.receiveShadow=true;
    if(!heavy)mesh.layers.set(1);
    rig.add(mesh);root.add(rig);
    const pos=new T.Vector3().setFromMatrixPosition(matrix);
    shadowPlane(b,matrix,0,0,heavy?4.45:3.185,heavy?12.6:8.19);
    if(def.kind===0){
      shadowPlane(b,matrix,.443,4.103,1.453,1.171);
      shadowPlane(b,matrix,-.737,4.118,.674,.784);
    }
    for(const s of [-1,1]){
      if(heavy)for(const z of [-3.616,4.003])shadowPlane(b,matrix,s*2.871,z,1.193,1.124);
      for(const z of heavy?[-2.517,1.266,2.953]:[-2.001,1.815]){
        shadowPlane(b,matrix,s*(heavy?1.061:.941),z,heavy?1.06:.69,heavy?1.579:.979);
      }
    }
    const entry={def,heavy,rig,mesh,pos,geometries};
    rigs.push(entry);
    return entry;
  }
  for(const def of vans)fit(def,bodies[def.kind]);
  for(const def of cranes){
    const near=crane(def),low=crane(def,0);
    const item=fit(def,[low.body.geometry(),near.body.geometry()],true);
    const h=new T.Mesh(hook(def.drop).geometry(),material);
    h.position.fromArray(near.pivot);
    h.name='Mouflage • '+def.zone;
    h.receiveShadow=true;
    item.rig.add(h);item.hook=h;
  }
  shadows(root,b);
  function update(camera,time,quality=1){
    const factor=Math.min(1.9,Math.tan(camera.fov*Math.PI/360)/.599)/Math.max(.5,quality);
    for(const {heavy,pos,rig,mesh,geometries,hook} of rigs){
      const distance=camera.position.distanceTo(pos)*factor;
      rig.visible=distance<(heavy?827:449);
      if(!rig.visible)continue;
      mesh.geometry=geometries[distance<(heavy?127:82)?1:0];
      if(hook){
        const t=time+pos.x;
        hook.rotation.x=.034*Math.sin(t*1.831)+.006*Math.cos(t*.573);
        hook.rotation.z=.027*Math.cos(t*1.861)+.011*Math.sin(t*.722);
        hook.rotation.y=.386*Math.sin(t*.55);
      }
    }
  }
  return {rigs,update};
}
