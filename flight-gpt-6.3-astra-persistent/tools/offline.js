// This module is bundled only into the standalone build. Keep fetch scoped
// to this bundle so a file URL never has to read its neighbours on disk.
import {DefaultLoadingManager} from 'three';

const assets=new Map();
const absolute=name=>new URL(name,document.baseURI).href;
for(const el of document.querySelectorAll('script[data-tlf]')){
  assets.set(absolute(el.dataset.tlf),{el,type:el.dataset.mime});
}
function lookup(value){
  const path=absolute(value?.url||String(value));
  const resource=assets.get(path);
  if(!resource)throw new Error('Missing offline resource '+path.slice(path.lastIndexOf('/')+1));
  if(!resource.blob){
    const encoded=resource.el.textContent;
    let data;
    if(Uint8Array.fromBase64)data=Uint8Array.fromBase64(encoded);
    else{
      const decoded=atob(encoded);
      data=new Uint8Array(decoded.length);
      for(let k=0;k<decoded.length;k++)data[k]=decoded.charCodeAt(k);
    }
    resource.blob=new Blob([data],{type:resource.type});
    resource.el.remove();resource.el=null;
  }
  return resource;
}
export async function readLocal(input){
  const resource=lookup(input);
  return new Response(resource.blob);
}
DefaultLoadingManager.setURLModifier(name=>{
  if(/^(?:blob|data):/.test(name))return name;
  const resource=lookup(name);
  return resource.url??=URL.createObjectURL(resource.blob);
});
// Fallback sources need not remain in the DOM on an ASTC device.
function dropUnused(){
  if(!window.flight?.ready){requestAnimationFrame(dropUnused);return}
  for(const r of assets.values()){
    if(r.el){r.el.remove();r.el=null}
    if(r.url)URL.revokeObjectURL(r.url);
  }
}
requestAnimationFrame(dropUnused);

