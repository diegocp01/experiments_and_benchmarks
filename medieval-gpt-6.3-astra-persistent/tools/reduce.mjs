// Build-time only. Keep UV charts and shading normals when reducing props.
import {MeshoptSimplifier as mesh} from 'meshoptimizer';
import {readFileSync} from 'node:fs';
await mesh.ready;
const data=readFileSync(0);
const source=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
const [n,m,target]=new Uint32Array(source,0,3);
const positions=new Float32Array(source,12,3*n);
const attrs=new Float32Array(source,12+12*n,5*n);
const index=new Uint32Array(source,12+32*n,m);
const [tris]=mesh.simplifyWithAttributes(index,positions,3,attrs,5,[.028,.028,.028,.287,.287],null,
  Math.min(m,3*target),.124,['Permissive','Prune']);
process.stdout.write(Buffer.from(tris.buffer,tris.byteOffset,tris.byteLength));
