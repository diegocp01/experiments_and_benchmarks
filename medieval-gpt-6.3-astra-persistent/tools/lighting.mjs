// Offline bake input. The world seed, lamp order and triangle positions must
// match the browser. No dependency on OpenGL or the initial camera location.
import {buildWorld} from '../src/scene.js';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';

const w=buildWorld();
const dir='review/work/light';
await mkdir(dir,{recursive:true});
const root='assets/';
await mkdir(root,{recursive:true});
const statics=w.static.filter(g=>!g.userData.suspended);
const count=statics.reduce((n,g)=>n+g.index.count/3,0);
const buffer=new ArrayBuffer(8+count*40+w.lamps.length*28);
const u=new Uint32Array(buffer),f=new Float32Array(buffer);
u[0]=count;u[1]=w.lamps.length;
let j=2;
for(const {p,power,range,hue,basket=0} of w.lamps){f.set([...p,power,range,hue,basket],j);j+=7}
for(const g of statics){
 const {position,pigment}=g.attributes,idx=g.index.array;
 for(let i=0;i<idx.length;i+=3){
  for(let k=0;k<3;k++){
   let h=idx[i+k]*3;
   f[j++]=position.array[h];f[j++]=position.array[h+1];f[j++]=position.array[h+2];
  }
  let h=idx[i]*4;
  u[j++]=pigment.array[h]+256*pigment.array[h+1]+65536*pigment.array[h+2]+16777216*pigment.array[h+3];
 }
}
const data=Buffer.from(buffer);
const fingerprint=createHash('sha256').update(data).digest('hex');
console.log(count,'triangles,',w.lamps.length,'lights.',fingerprint);
if(process.argv.includes('--check')){
 const manifest=JSON.parse(await readFile(root+'lighting.json','utf-8'));
 if(manifest.geometry!==fingerprint)throw Error('Changed geometry or lamps. Run node tools/lighting.mjs');
 for(const file of manifest.files){
  const bytes=await readFile(root+file.name);
  if(createHash('sha256').update(bytes).digest('hex')!==file.sha256)throw Error('Rebake '+file.name);
 }
 console.log('Light caches match the world and their manifest.');
}else{
 await writeFile(dir+'/scene.bin',data);
 const rays=Number(process.env.RAYS||512);
 execFileSync(process.env.CXX||'c++',['-std=c++17','-O3','-ffast-math','-pthread','tools/lighting.cpp','-o',dir+'/radiance'],{stdio:'inherit'});
 execFileSync('./radiance',[String(rays)],{cwd:dir,stdio:'inherit'});
 const files=[];
 for(const id of ['lamps','ambient']){
  const blob=gzipSync(await readFile(dir+'/'+id+'.bin'),{level:7});
  const name=id+'.bin.gz';
  await writeFile(root+name,blob);
  files.push({name,bytes:blob.length,sha256:createHash('sha256').update(blob).digest('hex')});
 }
 const manifest={geometry:fingerprint,rays,lights:w.lamps.length,files};
 await writeFile(root+'lighting.json',JSON.stringify(manifest,null,2)+'\n');
 console.log(manifest);
}
