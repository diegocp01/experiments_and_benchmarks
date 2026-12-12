// Node is needed only to regenerate the portable edition. The viewer itself
// uses the browser's ES modules, WebGPU and WGSL. No external dependencies.
import {readFileSync,writeFileSync} from 'node:fs';
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const modules=new Map();
function gather(file){
 if(modules.has(file))return;
 const js=read(file).replace(/from\s+['"]\.\/([\w-]+\.js)['"]/g,(_,child)=>{
  gather(child);
  return "from 'rushmore/"+child+"'";
 });
 modules.set(file,js);
}
gather('main.js');
const imports=Object.fromEntries([...modules].filter(([key])=>key!=='main.js').map(([key,js])=>
 ['rushmore/'+key,'data:text/javascript;charset=utf-8,'+encodeURIComponent(js)]));
const shaders=['common.wgsl','scene.wgsl','granite.wgsl'].map(name=>
 '<script type="text/wgsl" id="'+name+'">\n'+read(name)+'</script>');
const scripts=[
 '<script type="importmap">'+JSON.stringify({imports})+'</script>',
 ...shaders,
 '<script type="module">\n'+modules.get('main.js')+'</script>'
];
const html=read('index.html').replace('<script type="module" src="main.js"></script>',()=>scripts.join('\n'));
writeFileSync(new URL('Mount Rushmore.html',import.meta.url),html);
console.log('Generated Mount Rushmore.html from',modules.size,'modules and',shaders.length,'shaders.');
