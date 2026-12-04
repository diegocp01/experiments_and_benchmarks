export async function capture(){
 const files=['prototype-3d/app.js','prototype-3d/fluid.js','prototype-3d/surface.js','prototype-3d/evidence.js','prototype-3d/index.html','shore.js','ruins.js','collision.js','vendor/three-r187/three.core.js','vendor/three-r187/three.webgpu.js','vendor/three-r187/three.tsl.js','vendor/three-r187/addons/controls/OrbitControls.js','vendor/three-r187/addons/utils/BufferGeometryUtils.js','vendor/three-r187/addons/tsl/utils/Raymarching.js'];
 const hashes={};for(const f of files){const r=await fetch(new URL('../'+f,import.meta.url),{cache:'no-store'});if(!r.ok)throw new Error('Missing evidence source: '+f);const h=await crypto.subtle.digest('SHA-256',await r.arrayBuffer());hashes[f]=Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,'0')).join('');}
 return {capturedAtUTC:new Date().toISOString(),userAgent:navigator.userAgent,sourceHashes:hashes};
}
