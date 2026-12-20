import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {assemble,turned} from './machining.js';
import {mesh,mat,canvasMap,rad,rng} from '../util.js';

export function finishes(){
  const rand=rng(671);
  const grain=canvasMap(512,512,(c,img)=>{
    const data=c.createImageData(512,512);
    for(let i=0;i<data.data.length;i+=4){
      const v=112+(rand()+rand()-1)*113;
      for(let j=0;j<3;j++)data.data[i+j]=v;
      data.data[i+3]=255;
    }
    c.putImageData(data,0,0);
    for(let i=0;i<490;i++){
      const x=rand()*512,y=rand()*512;
      c.strokeStyle=rand()>.5?'#1117':'#fff4';c.lineWidth=rand()*.52;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*25,y+rand()*3);c.stroke();
    }
  });
  grain.colorSpace=T.NoColorSpace;grain.wrapS=grain.wrapT=T.RepeatWrapping;
  const finish=(roughness,metalness,relief=.000045)=>{
    const m=mat(0xffffff,roughness,metalness,{bumpMap:grain,bumpScale:relief,roughnessMap:grain});
    m.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec3 p=position;
        #ifdef USE_INSTANCING
          p=(instanceMatrix*vec4(p,1.)).xyz;
        #endif
        vec2 coords=(p.xy+p.z*vec2(.717,.913))*1.75;
        vBumpMapUv=coords;
        vRoughnessMapUv=coords;
      `);
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
       float roughnessFactor=roughness*(.77+.45*texture2D(roughnessMap,vRoughnessMapUv).g);
      `);
    };
    return m;
  };
  const mats={
    resin:finish(.7,.085),soft:finish(.82,.028,.00019),alloy:finish(.39,.73,.000035),
    coat:finish(.41,.18,.00002),rubber:finish(.55,.022,.000094),
    glass:mat(0x22384b,.11,.5,{envMapIntensity:.15}),lit:new T.MeshBasicMaterial({color:0xffffff}),
    flat:new T.MeshBasicMaterial({color:0xffffff})
  };
  return mats;
}
const geoCache=new Map(),tmpEuler=new T.Euler(),tmpQuat=new T.Quaternion();
function geometry(key,make){
  if(!geoCache.has(key))geoCache.set(key,make());
  return geoCache.get(key);
}
export const graphite=0x20232a,ash=0x535865,rubber=0x12141a,gray=0x3b404d,bone=0xc5bcaf,silver=0x989ca4,ink=0x12151a;
export function group(parent,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);g.rotation.set(rx,ry,rz,'YXZ');return g;
}
// Batch cockpit parts by finish. Use actual fillets in the geometry. A tiny
// screen-print, roughness changes and radiused edges catch different light.
export class Bench{
  constructor(root,mats){this.root=root;this.mats=mats;this.bins=new Map()}
  // Place components on a sloping face while retaining the parent's batch.
  frame(x,y,z,rx=0,ry=0,rz=0){
    const b=new Bench(this.root,this.mats);
    b.bins=this.bins;
    b.basis=new T.Matrix4().makeRotationFromEuler(tmpEuler.set(rx,ry,rz,'YXZ')).setPosition(x,y,z);
    if(this.basis)b.basis.premultiply(this.basis);
    return b;
  }
  place(geo,type,color,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){
    const m=this.mats[type];
    const key=type+geo.id;
    if(!this.bins.has(key))this.bins.set(key,{type,geo,m,items:[]});
    const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),tmpQuat.setFromEuler(tmpEuler.set(rx,ry,rz,'YXZ')),new T.Vector3(w,h,d));
    if(this.basis)matrix.premultiply(this.basis);
    this.bins.get(key).items.push([matrix,new T.Color(color)]);
  }
  block(type,color,x,y,z,w,h,d,b=0,rx=0,ry=0,rz=0){
    if(b) {
      const bevel=b===true?.09:b;
      this.place(geometry('round'+bevel,()=>new RoundedBoxGeometry(1,1,1,1,bevel)),type,color,x,y,z,w,h,d,rx,ry,rz);
    }
    else this.place(geometry('box',()=>new T.BoxGeometry()),type,color,x,y,z,w,h,d,rx,ry,rz);
  }
  pin(type,color,x,y,z,r,l,mode=0,segments=20,top=1,rz=0){
    const geo=geometry('pin'+segments+'-'+top,()=>new T.CylinderGeometry(top,1,1,segments));
    const rx=mode===0?Math.PI/2:0;
    this.place(geo,type,color,x,y,z,r,l,r,rx,0,mode===2?-Math.PI*.5:rz);
  }
  rivet(x,y,z,r=.0034){
    const angle=Math.sin(x*38-y*428)*3;
    const finish=angle<-.68?0x848281:angle>2?0xc2b49f:0xa8a8a6;
    this.place(turned('well',[[0,1.49],[.0004,1.42],[.0008,1.21],[.00046,.5]],14),'rubber',0x11141a,x,y,z,r,r);
    this.place(turned('screw',[[.00041,1.1],[.00119,1.04],[.00172,.83],[.00174,.02]],14),'alloy',finish,x,y,z,r,r);
    for(let i=0;i<2;i++)this.block('resin',0x191b20,x,y,z+.00178,r*1.29,r*.246,.00016,0,0,0,angle+i*1.5708);
  }
  link(type,color,a,b,r,rEnd=r,n=12){
    const v1=new T.Vector3(...a),v2=new T.Vector3(...b);
    const dir=v2.clone().sub(v1),p=v1.lerp(v2,.5);
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize());
    const rotation=new T.Euler().setFromQuaternion(q,'YXZ');
    this.place(geometry('link'+n+'-'+rEnd/r,()=>new T.CylinderGeometry(rEnd/r,1,1,n)),type,color,p.x,p.y,p.z,r,dir.length(),r,rotation.x,rotation.y,rotation.z);
  }
  strut(type,color,a,b,w,d=w){
    const v1=new T.Vector3(...a),v2=new T.Vector3(...b),dir=v2.clone().sub(v1),p=v1.lerp(v2,.5);
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize());
    const rotation=new T.Euler().setFromQuaternion(q,'YXZ');
    this.block(type,color,p.x,p.y,p.z,w,dir.length(),d,.065,rotation.x,rotation.y,rotation.z);
  }
  knob(x,y,z,r=.015,col=bone,rot=.22){
    this.place(turned('seat',[[0,1.3],[.0012,1.35],[.0032,1.18],[.0032,.8]],24),'rubber',0x171a1f,x,y,z,r,r);
    this.place(turned('collar',[[.0024,1.17],[.0041,1.17],[.0052,1.1],[.0057,.84]],24),'alloy',0x969891,x,y,z,r,r);
    this.place(turned('flutes',[[.0052,.88],[.0064,1.05,.084],[.0217,.966,.107],[.0232,.881,.052],[.0237,.764]],32),
      'resin',col,x,y,z,r,r,1,0,0,-rot);
    this.place(turned('cap',[[.02341,.785],[.0242,.793],[.0252,.761],[.02556,.638],[.02568,.007]],24),
      'coat',col,x,y,z,r,r);
    this.block('resin',0x1c1e21,x+Math.sin(rot)*r*.457,y+Math.cos(rot)*r*.457,z+.02562,.0016,r*.763,.00046,0,0,0,-rot);
  }
  flush(shadow=true){assemble(this.root,this.bins,shadow)}
}
export function panel(parent,x,y,z,w,h,color,texture,unlit=false){
  const m=unlit?new T.MeshBasicMaterial({map:texture,color,toneMapped:false}):mat(color,.62,.09,{map:texture});
  const o=mesh(parent,new T.PlaneGeometry(w,h),m,x,y,z,false);o.receiveShadow=!unlit;return o;
}
export function winding(parent,points,material,shadow=true){
  const a=points.flatMap((p,i)=>i<2?[]:[...points[0],...points[i-1],...p]);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.computeVertexNormals();
  const uv=Array.from({length:a.length/3},(_,i)=>[a[i*3]*2+a[i*3+2],a[i*3+1]+a[i*3+2]*1.5]).flat();
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return mesh(parent,g,material,0,0,0,shadow);
}
