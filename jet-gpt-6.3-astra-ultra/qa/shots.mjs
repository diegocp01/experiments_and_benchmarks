import {chromium} from 'playwright';
import {resolve} from 'node:path';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-first-run','--disable-background-timer-throttling','--enable-unsafe-swiftshader','--disable-features=CalculateNativeWinOcclusion']});
try{
 const page=await browser.newPage({viewport:{width:+process.env.W||1250,height:+process.env.H||700}});
 page.on('pageerror',e=>console.log('PAGE ERROR',e.message));page.on('console',m=>{if(!m.text().includes('GPU stall'))console.log(m.type(),m.text().slice(0,2400))});
 await page.goto('file://'+resolve('Afterburn.html')+'?test&native'+(process.env.DRY?'&dry':''));await page.waitForFunction(()=>window.review,null,{timeout:50000});
 if(process.env.SHUTTER)await page.evaluate(t=>window.review.setShutter(t),Number(process.env.SHUTTER));
 await page.addStyleTag({content:"#loading{display:none!important}*{transition:none!important}"});
 console.log(await page.evaluate(()=>{let gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));
 for(let name of process.argv.slice(2)){
  let [t,n,o,e,d]=name.split(',').map(Number);let hero=name==='hero';
  console.log(name,await page.evaluate(args=>window.review.frame(...args),[hero?5.72:t,n||0,hero,hero||!!process.env.UI,o,e,d]));
  await page.screenshot({path:'qa/'+(process.env.OUT||'')+name+'.jpg',quality:94});
 }
}finally{await browser.close()}
