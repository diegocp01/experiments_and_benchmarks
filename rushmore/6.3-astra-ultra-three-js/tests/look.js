import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--no-first-run']});
try{
const page=await browser.newPage({viewport:{width:+process.env.W||1440,height:+process.env.H||900}});
page.on('console',m=>console.log(m.text().slice(0,1400)));
page.on('pageerror',err=>console.log(err.stack));
const now=Date.now();
await page.goto(pathToFileURL(resolve('index.html')).href+'?review');
await page.waitForFunction(()=>window.review,{},{timeout:15000});
console.log(Date.now()-now,await page.evaluate(()=>{let gl=review.renderer.getContext();return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),review.renderer.info.render.triangles]}));
for(const spec of process.argv.slice(2)){
 let [name,...vals]=spec.split(',');
 if(vals.length) await page.evaluate(args=>review.controls.set(...args),vals.map(Number));
 await page.waitForTimeout(120);
 await page.screenshot({path:'/tmp/'+name+'.png'});
}
}finally{await browser.close()}
