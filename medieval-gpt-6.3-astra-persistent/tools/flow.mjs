// Offline cache builders. Run node tools/flow.mjs for the impact or
// node tools/flow.mjs --hearth for the continuous flames.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const hearth=process.argv.includes('--hearth');
const name=hearth?'hearth':'blast',dir='review/work/'+(hearth?'hearth':'pyro');
const raw=dir+'/fields.raw',exe=dir+'/flow';
mkdirSync(dir,{recursive:true});
if(!process.argv.includes('--pack')){
 const source=hearth?'tools/hearth.cpp':'tools/flow.cpp';
 execFileSync(process.env.CXX||'c++',['-O3','-std=c++17','-pthread',source,'-o',exe],{stdio:'inherit'});
 execFileSync(exe,[raw],{stdio:'inherit'});
}
// X changes fastest in both the lattice and the atlas. Pack texture
// rows offline to avoid a second full-size buffer when loading the scene.
const [n,h,frames]=hearth?[64,100,72]:[96,96,48],cols=4,rows=3,size=n*h*n*2;
const field=readFileSync(raw);
if(field.length!==frames*size)throw Error('Truncated '+name+' lattice');
const atlas=Buffer.allocUnsafe(field.length);
for(let j=0;j<frames;j++){
 const x=j%cols*n,y=Math.floor(j/cols)%rows*h,z=Math.floor(j/(cols*rows))*n;
 for(let k=0;k<n;k++)for(let i=0;i<h;i++){
  const at=2*(x+cols*n*(y+i+rows*h*(z+k))),src=j*size+2*n*(i+k*h);
  field.copy(atlas,at,src,src+2*n);
 }
}
const data=gzipSync(atlas,{level:7});
writeFileSync('assets/'+name+'.bin.gz',data);
console.log('Saved '+(data.length/1048576).toFixed(2)+' MiB of '+name+' simulation.');

