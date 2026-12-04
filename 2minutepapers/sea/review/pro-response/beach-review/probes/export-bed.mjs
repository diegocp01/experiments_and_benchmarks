// Run from the attachment extraction workspace. Arguments: project directory, output directory.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=path.resolve(process.argv[2]??'review-source/sea-review/project');
const out=path.resolve(process.argv[3]??'review-work/numerics/inputs');
fs.mkdirSync(out,{recursive:true});
const threeURL=pathToFileURL(path.join(root,'vendor/three/three.module.js')).href;
const utilsURL=pathToFileURL(path.join(out,'utils.mjs')).href;
fs.writeFileSync(path.join(out,'utils.mjs'),fs.readFileSync(path.join(root,'vendor/three/addons/utils/BufferGeometryUtils.js'),'utf8').replaceAll("from 'three'",`from '${threeURL}'`));
fs.writeFileSync(path.join(out,'shore.mjs'),fs.readFileSync(path.join(root,'shore.js'),'utf8').replaceAll("from 'three'",`from '${threeURL}'`).replaceAll("from 'three/addons/utils/BufferGeometryUtils.js'",`from '${utilsURL}'`));
const THREE=await import(threeURL);
const shore=await import(pathToFileURL(path.join(out,'shore.mjs')).href);
const placed=shore.buildShore(new THREE.Scene(),{uFoamTex:{value:null}});
for(const [nx,ny] of [[128,64],[360,180],[512,256],[1024,512]]){
 const bed=shore.buildBed(nx,ny,placed);
 fs.writeFileSync(path.join(out,`bed-${nx}.bin`),new Uint8Array(bed.buffer));
 console.log(`Exported original buildBed ${nx}x${ny}`);
}
fs.writeFileSync(path.join(out,'placed.json'),JSON.stringify(placed));
