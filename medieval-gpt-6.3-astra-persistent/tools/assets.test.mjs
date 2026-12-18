import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {faceIndices} from '../src/visibility.js';
import {gallery} from '../src/vistas.js';
import {unpack} from '../src/wares.js';

const file=name=>readFileSync(new URL('../assets/'+name,import.meta.url));
const bytes=name=>gunzipSync(file(name+'.bin.gz'));
const sum=data=>createHash('sha256').update(data).digest('hex');

test('each camera has its own correctly sized photograph',()=>{
 const hashes=new Set();
 for(const [id] of gallery){
  const jpg=file('view-'+id+'.jpg');
  assert.equal(jpg.readUInt16BE(0),0xffd8,id);
  assert.equal(jpg.readUInt16BE(jpg.length-2),0xffd9,id);
  const pos=jpg.indexOf(Buffer.from([0xff,0xc0]));
  assert.ok(pos>0&&jpg.length>2500,id);
  assert.equal(jpg.readUInt16BE(pos+5),203,id);
  assert.equal(jpg.readUInt16BE(pos+7),360,id);
  hashes.add(sum(jpg));
 }
 assert.equal(hashes.size,gallery.length);
});

test('packed mesh indices, bone influences and morph targets stay inside their buffers',()=>{
 const head=bytes('head'),horse=bytes('steed');
 for(const [body,stride,offset] of [[head,36,16],[horse,40,8]]){
  const n=body.readUInt32LE(),count=body.readUInt32LE(4);
  assert.ok(n>10000&&n<65536&&count%3===0);
  const index=new Uint16Array(body.buffer,body.byteOffset+offset+n*stride,count);
  assert.ok(index.every(v=>v<n));
  let end=offset+stride*n+count*2;
  const v=new Float32Array(body.buffer,body.byteOffset+offset,n*(stride===36?9:8));
  assert.ok(v.every(Number.isFinite));
  if(body===head){
   const bases=body.readUInt32LE(8),rows=body.readUInt32LE(12);
   assert.equal(bases,11);assert.equal(rows,Math.ceil(n/1024));
   assert.ok(new Uint16Array(body.buffer,body.byteOffset+end,(body.byteLength-end)/2).every(h=>(h&0x7c00)!==0x7c00));
   end+=1024*rows*bases*16;
  }else{
   for(let j=8+32*n;j<8+40*n;j+=8){
    for(let k=0;k<4;k++)assert.ok(body[j+k]<16);
    assert.equal(body[j+4]+body[j+5]+body[j+6]+body[j+7],255);
   }
  }
  assert.equal(body.length,end);
 }
 const wares=file('wares.bin');
 const copy=wares.buffer.slice(wares.byteOffset,wares.byteOffset+wares.length);
 assert.equal(unpack(copy).length,11);
 assert.throws(()=>unpack(copy.slice(0,-4)));
});

test('lamp depths and probe coefficients match the same bake',()=>{
 const manifest=JSON.parse(file('lighting.json'));
 for(const record of manifest.files){
  const data=file(record.name);
  assert.equal(data.length,record.bytes);
  assert.equal(record.sha256,sum(data));
 }
 assert.equal(bytes('ambient').length,144*160*120*4);
 assert.equal(bytes('lamps').length,manifest.lights*192*192*2);
 assert.equal(bytes('alpine').length,9437184);
 assert.equal(bytes('silk').length,720*27*17*3*6);
});

test('all 48 blast fields are isolated and the gas rises and cools as it expands',()=>{
 const buf=bytes('blast'),n=96;
 assert.equal(buf.length,384*288*384*2);
 let start,prev;
 for(let j=0;j<48;j++){
  const x=j%4*n,y=Math.floor(j/4)%3*n,z=Math.floor(j/12)*n;
  let mass=0,heat=0,centre=0,leaks=0;
  for(let k=0;k<n;k++)for(let i=0;i<n;i++){
   let idx=2*(x+384*(y+i+288*(z+k)));
   const boundary=!k||!i||k===n-1||i===n-1;
   for(let col=0;col<n;col++,idx+=2){
    const d=buf[idx],h=buf[idx+1];
    if(boundary||col===0||col===n-1)leaks|=d|h;
    mass+=d;heat+=h;centre+=d*i;
   }
  }
  assert.equal(leaks,0,'gas escaped tile '+j);
  assert.ok(mass>1000000&&heat>1000000);
  centre/=mass;
  if(!j)start={mass,heat,centre};
  else assert.ok(Math.abs(mass/prev.mass-1)<.1&&Math.abs(centre-prev.centre)<1);
  prev={mass,heat,centre};
 }
 assert.ok(prev.centre>start.centre+4);
 assert.ok(prev.heat<start.heat*.5);
});

import {weave} from '../src/ringmail.js';
test('wire relief has a dark backing, crossing courses and unit hemisphere normals',()=>{
 const N=512,span=4*N*N;
 const data=new Uint8Array(3*span);
 weave(N,data,1);
 assert.ok(!data.subarray(0,span).some(Boolean)&&!data.subarray(2*span).some(Boolean));
 let wire=0,front=0,below=0;
 for(let i=span;i<2*span;i+=4){
  const [x,y]=[data[i]/127.5-1,data[i+1]/127.5-1];
  assert.ok(x*x+y*y<1.026);
  if(!data[i+3])continue;
  wire++;
  if(data[i+3]>208)front++;
  if(data[i+3]<89)below++;
 }
 assert.ok(wire>.6*N*N&&wire<.82*N*N);
 assert.ok(front>.15*wire&&below>.09*wire);
});

test('each of the 72 fire fields has a guard band and the loop flows continuously',()=>{
 const data=bytes('hearth'),side=64,h=100,total=72;
 assert.equal(data.length,256*300*384*2);
 const plane=j=>2*(j%4*side+256*(Math.floor(j/4)%3*h+300*Math.floor(j/12)*side));
 const changes=[];
 for(let j=0;j<total;j++){
  const a=plane(j),b=plane((j+1)%total);
  let fuel=0,heat=0,edge=0,delta=0;
  for(let z=0;z<side;z++)for(let y=0;y<h;y++){
   let p=(z*300+y)*512;
   const wall=z===0||z===side-1||y===0||y===h-1;
   for(let x=0;x<side;x++,p+=2){
    const d=data[a+p],t=data[a+p+1];
    if(wall||x===0||x===side-1)edge|=d|t;
    fuel+=d;heat+=t;
    delta+=Math.abs(d-data[b+p])+Math.abs(t-data[b+p+1]);
   }
  }
  assert.equal(edge,0,'leak in frame '+j);
  assert.ok(fuel>1800000&&heat>1800000);
  changes.push(delta/(2*side*h*side));
 }
 const mean=changes.reduce((a,b)=>a+b)/total;
 assert.ok(mean>1&&mean<4);
 assert.ok(changes.every(v=>v>.68*mean&&v<1.32*mean),'discontinuous change at a frame boundary');
});

import {packProbes,stations,probeSize,lobes} from '../src/reflectance.js';
test('packed reflections keep 18 distinct locations and five increasingly soft levels',()=>{
 const data=bytes('probes'),n=probeSize,N=4*n,stride=n*n*4;
 assert.equal(data.length,stations.length*lobes*stride);
 const offset=16;
 const atlas=Buffer.alloc(4*N*N*(offset+Math.ceil(stations.length*lobes/16)));
 packProbes(data,atlas,offset,N);
 assert.ok(!atlas.subarray(0,offset*N*N*4).some(Boolean));
 const known=new Set();
 for(let i=0;i<stations.length;i++){
  let last=Infinity;
  known.add(sum(data.subarray(stride*i*lobes,stride*(i*lobes+1))));
  for(let j=0;j<lobes;j++){
   const tile=i*lobes+j;
   const x=tile%4*n,y=Math.floor(tile/4)%4*n,z=Math.floor(tile/16)+offset;
   let variation=0,light=0;
   for(let row=0;row<n;row++){
    const start=4*(x+N*(y+row+z*N)),pos=tile*stride+4*n*row;
    assert.ok(data.subarray(pos,pos+4*n).equals(atlas.subarray(start,start+4*n)));
    for(let p=pos;p<pos+4*n-4;p+=4){
     assert.equal(data[p+3],255);
     variation+=Math.abs(data[p]-data[p+4])+Math.abs(data[p+1]-data[p+5])+Math.abs(data[p+2]-data[p+6]);
     light+=data[p]+data[p+1]+data[p+2];
    }
   }
   assert.ok(light>n*n*12&&variation<last,stations[i][0]+' roughness '+j);
   last=variation;
  }
 }
 assert.equal(known.size,stations.length);
});

test('every head LOD shares the rig and keeps both eyes, lips, teeth and brows',()=>{
 const head=bytes('head');
 const n=head.readUInt32LE(),count=head.readUInt32LE(4);
 const data=new Float32Array(head.buffer,head.byteOffset+16,9*n);
 const indices=new Uint16Array(head.buffer,head.byteOffset+16+36*n,count);
 const vertices=new Set(indices);
 let previous=Infinity;
 for(const level of [indices,faceIndices(data,indices),faceIndices(data,indices,true)]){
  assert.ok(level.length<previous*.55&&level.length%3===0);
  previous=level.length;
  const sides=new Set(),parts=new Map();
  for(let i=0;i<level.length;i+=3){
   const a=level[i],b=level[i+1],c=level[i+2],material=data[a*9+8];
   assert.ok(vertices.has(a)&&vertices.has(b)&&vertices.has(c));
   assert.equal(data[b*9+8],material);assert.equal(data[c*9+8],material);
   if(material===43||material===44)sides.add(material+' '+Math.sign(data[a*9]));
   parts.set(material,(parts.get(material)||0)+1);
  }
  assert.ok([41,42,43,44].every(zone=>parts.get(zone)>190));
  for(const id of ['43 -1','43 1','44 -1','44 1'])assert.ok(sides.has(id));
 }
});


import {unpackWater,impactFrame} from '../src/whitewater.js';
import {DataUtils,Vector2,Vector4} from '../vendor/three.module.min.js';
test('moat impact can be sought by time, keeps gravity and returns to still water',()=>{
 const compressed=bytes('water');
 const buffer=compressed.buffer.slice(compressed.byteOffset,compressed.byteOffset+compressed.byteLength);
 const {pool,n,frames,data,length,offset}=unpackWater(buffer);
 assert.equal(frames,101);assert.equal(pool.length,n*n*frames*2);
 assert.equal(bytes('spume').length,360*360*288);
 assert.throws(()=>unpackWater(buffer.slice(0,-2)));
 assert.ok(offset.at(-1)>500000);
 const heights=[];
 for(let i=0;i<frames-1;i++){
  let h=0;
  assert.equal(offset[i+1]-offset[i],length[i]);
  for(let k=9*offset[i];k<9*offset[i+1];k+=9){
   const dx=data[k]-data[k+4],dy=data[k+1]-data[k+5],dz=data[k+2]-data[k+6];
   h=Math.max(h,data[k+1]/2048);
   if(dx*dx+dy*dy+dz*dz>(2048*26/40+2)**2||data[k+1]<0||data[k+5]<0)
    assert.fail('discontinuous water path in frame '+i);
  }
  heights.push(h);
 }
 assert.ok(heights[0]<.15&&heights[13]>.75&&heights[44]>2.5&&heights[88]<.33);
 const v=new Vector4(),d=new Vector2(),cue={power:.827,to:[1,0,-3],source:[-2,9,1]};
 for(let frame of [84,5,21,99,0,41]){
  impactFrame({age:frame/40,cue},v,d);
  assert.equal(v.w,1);assert.ok(Math.abs(v.z-frame)<1.e-5&&Math.abs(d.x-.6)<1.e-5&&Math.abs(d.y+.8)<1.e-5);
 }
 cue.power*=.25;
 impactFrame({age:1/Math.sqrt(2),cue},v,d);
 assert.equal(v.w,.5);assert.ok(Math.abs(v.z-40)<1.e-5);
 impactFrame({age:2.5,cue},v,d);assert.equal(v.w,0);
 impactFrame(null,v,d);assert.equal(v.w,0);
});

test('each eyebrow root follows all eleven deformations of the actual skin beneath it',()=>{
 const head=bytes('head');
 const n=head.readUInt32LE(),count=head.readUInt32LE(4),stride=head.readUInt32LE(12)*1024;
 const v=new Float32Array(head.buffer,head.byteOffset+16,9*n);
 const idx=new Uint16Array(head.buffer,head.byteOffset+16+36*n,count);
 const muscle=new Uint16Array(head.buffer,head.byteOffset+16+36*n+count*2);
 const delta=(i,layer,k)=>DataUtils.fromHalfFloat(muscle[(layer*stride*2+i)*4+k]);
 const triangles=[];
 for(let j=0;j<count;j+=3){
  const a=idx[j],b=idx[j+1],c=idx[j+2];
  if(v[a*9+8]!==41)continue;
  const x=v[a*9],y=v[a*9+1];
  if(y<.102||y>.186||v[a*9+2]<-.012)continue;
  const ux=v[b*9]-x,uy=v[b*9+1]-y,vx=v[c*9]-x,vy=v[c*9+1]-y;
  const area=ux*vy-uy*vx;
  if(Math.abs(area)>1e-12)triangles.push({a,b,c,x,y,ux,uy,vx,vy,area});
 }
 let roots=0,maxGap=0,error=0;
 for(let i=0;i<n;i++){
  if(v[i*9+8]!==44||v[i*9+6]>=1.5||v[i*9+7]!==0)continue;
  let match,limit=-Infinity;
  for(const {a,b,c,x,y,ux,uy,vx,vy,area} of triangles){
   const dx=v[i*9]-x,dy=v[i*9+1]-y;
   const u=(dx*vy-dy*vx)/area,w=(ux*dy-uy*dx)/area,t=1-u-w;
   if(Math.min(t,u,w)<-1e-5)continue;
   const z=t*v[a*9+2]+u*v[b*9+2]+w*v[c*9+2];
   if(z>limit){limit=z;match={a,b,c,t,u,w}}
  }
  assert.ok(match,'missing root '+i);
  const gap=limit-v[i*9+2];
  assert.ok(gap>0&&gap<.000072,'root depth '+gap);
  maxGap=Math.max(maxGap,gap);
  const {a,b,c,t,u,w}=match;
  for(let j=0;j<11;j++){
   let d2=0;
   for(let k=0;k<3;k++){
    const p=t*delta(a,j,k)+u*delta(b,j,k)+w*delta(c,j,k);
    d2+=(p-delta(i,j,k))**2;
   }
   error=Math.max(error,Math.sqrt(d2));
  }
  roots++;
 }
 console.log(roots/2,'brow strands, maximum depth and muscle error in microns',maxGap*1e6,error*1e6);
 assert.ok(roots>=1200&&error<.000008);
});
