// Offline preparation of the two CC BY 4.0 models credited in src/assets/NOTES.md.
// node qa/fleet.js /path/to/executive-sedan.glb /path/to/luxury-suv.glb
// The precomputed output is included so a normal build is fully offline.
import fs from 'node:fs';
import {MeshoptSimplifier as simplify} from 'meshoptimizer';
await simplify.ready;
const id = name=>{
  if(/^Paint/.test(name))return 0;
  if(/^Glass/.test(name))return 1;
  if(/Chrome|Mirror$|Satin/.test(name))return 2;
  if(/Alloy$|Bolt/.test(name))return 3;
  if(/Steel|Disc|Exhaust|Alloy_Dark|Caliper/.test(name))return 4;
  if(/Tyre|Sidewall|Tread/.test(name))return 5;
  if(name==='Plate')return 6;
  if(/LED_Red/.test(name))return 7;
  if(name==='LED'||name==='Projector')return 8;
  if(name==='Lens_Red')return 9;
  if(name==='Lens')return 10;
  if(name==='Lamp_Amber')return 11;
  if(/Reflector|Lamp_RedDark/.test(name))return 12;
  if(/Grille|Mesh_/.test(name))return 13;
  if(/Gap|Arch|Frit|Lamp_Black/.test(name))return 14;
  if(/Seat/.test(name))return 15;
  return 16;
};
for(const [k,model] of ['sedan','suv'].entries()){
  const data=fs.readFileSync(process.argv[k+2]),len=data.readUInt32LE(12);
  const gltf=JSON.parse(data.subarray(20,20+len));
  if(gltf.asset.extras.author!=='vinish.dev')throw new Error('Unexpected asset');
  const parts=[];
  function array(i){
    const a=gltf.accessors[i],v=gltf.bufferViews[a.bufferView];
    const Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[a.componentType];
    const n={SCALAR:1,VEC2:2,VEC3:3}[a.type];
    const stride=v.byteStride?v.byteStride/Type.BYTES_PER_ELEMENT:n;
    const buf=new Type(data.buffer,data.byteOffset+len+28+(v.byteOffset||0)+(a.byteOffset||0),(a.count-1)*stride+n);
    return n===stride?buf:new Type(a.count*n).map((_,j)=>buf[Math.floor(j/n)*stride+j%n]);
  }
  for(const lod of [0,1])for(const mesh of gltf.meshes.slice(0,2)){
    const verts=[],index=[];
    for(const prim of mesh.primitives){
      const name=gltf.materials[prim.material].name;
      const m=id(name);
      if(/Spring|Damper|Cast|Pad|Speaker|Pedal|Chassis|Wood|Belt/.test(name))continue;
      if(lod&&/Bolt|Caliper|Screens|Handle_Cup|Wiper|Disc_Hat|Steel|Headliner|Sidewall|Mirror_Case/.test(name))continue;
      const pos=array(prim.attributes.POSITION),normal=array(prim.attributes.NORMAL);
      let idx=Uint32Array.from(array(prim.indices));
      const retain=lod?(m===0?.118:.072):(m===0?.62:.33);
      if(idx.length>350&&m!==7&&m!==8){
        [idx]=simplify.simplifyWithAttributes(idx,pos,3,normal,3,[.015,.015,.015],null,
          3*Math.round(idx.length/3*retain),lod?.027:.004,['Permissive']);
      }
      const mapping=new Map();
      for(const i of idx){
        if(!mapping.has(i)){
          const v=3*i;
          mapping.set(i,verts.length/5);
          const byte=j=>Math.max(-127,Math.round(127*normal[v+j]))&255;
          verts.push(...pos.slice(v,v+3).map(x=>Math.round(10000*x)),byte(0)|(byte(1)<<8),byte(2)|(m<<8));
        }
        index.push(mapping.get(i))
      }
    }
    if(verts.length/5>65534)throw new Error('Too many vertices');
    console.log(model,lod,mesh.name,verts.length/5,index.length/3);
    parts.push(Buffer.from(new Uint32Array([verts.length/5,index.length]).buffer),
               Buffer.from(new Int16Array(verts).buffer),Buffer.from(new Uint16Array(index).buffer));
    if((verts.length+index.length)%2)parts.push(Buffer.alloc(2));
  }
  fs.writeFileSync('src/assets/'+model+'.bin',Buffer.concat(parts));
}
