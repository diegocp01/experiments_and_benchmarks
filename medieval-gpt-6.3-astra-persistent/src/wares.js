import {local} from './files.js';
// All room builders and the offline lamp tracer read identical topology.
// These small inserts are merged straight into the existing spatial batches.
import {M} from './mesh.js';

const path=local('assets/wares.bin');
async function archive(){
 if(path.protocol==='file:'&&typeof document==='undefined'){
  const {readFile}=await import('node:fs/promises');
  const data=await readFile(path);
  return data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
 }
 const r=await fetch(path);
 if(!r.ok)throw Error('Missing wares.bin');
 return r.arrayBuffer();
}
export function unpack(data){
 const header=new DataView(data);
 let offset=0;
 function field(){const n=header.getUint32(offset,true);offset+=4;return n}
 const result=[];
 const count=field();
 if(count!==11)throw Error('Unexpected ware count');
 for(let i=0;i<count;i++){
  const vertices=field(),indices=field();
  const table=new Float32Array(data,offset,vertices*8);offset+=vertices*32;
  const index=new Uint16Array(data,offset,indices);offset+=(indices+(indices%2))*2;
  if(!vertices||indices%3||indices<3||index.some(v=>v>=vertices))throw Error('Damaged prop '+i);
  result.push({vertices,table,index});
 }
 if(offset!==data.byteLength)throw Error('Invalid prop archive');
 return result;
}
export const dishes=unpack(await archive());
export const wares={apple:0,pomegranate:1,pear:2,pitcher:3,pan:4,barrel:5,trencher:6,spoon:7,basket:8,jug:9,candlestick:10};
export function place(g,item,x,y,z,scale=1,angle=0,colour=0xffffff,tip=0,roll=0){
 const {vertices,table,index}=dishes[item];
 const mat=M.apple+item;
 // Rotation around the base requires a new resting height. Compute it
 // in the item's local coordinates, before applying the outer transform.
 let base=0;
 if(tip||roll){
  const a=Math.sin(roll),b=Math.cos(tip)*Math.cos(roll),c=-Math.sin(tip)*Math.cos(roll);
  base=Infinity;
  for(let k=0;k<table.length;k+=8)base=Math.min(base,a*table[k]+b*table[k+1]+c*table[k+2]);
 }
 g.at(x,y-base*scale,z,angle,()=>{
  g.tilt(0,0,0,tip,roll,()=>{
   g.room(vertices);
   const start=g.count;
   for(let k=0;k<table.length;k+=8){
    g.vertex([table[k],table[k+1],table[k+2]],[table[k+3],table[k+4],table[k+5]],[table[k+6],table[k+7]],colour,mat);
   }
   for(let v of index)g.indices.push(start+v);
  });
 },scale);
}
