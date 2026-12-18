import { chromium,webkit } from 'playwright';
import { existsSync } from 'node:fs';
const chrome = [
  process.env.BROWSER_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].find(p => p && existsSync(p));
export async function browser() {
  if(process.env.BROWSER==='webkit')return webkit.launch({executablePath:process.env.BROWSER_PATH,headless:true});
  return chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling',
      '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']
  });
}
if(process.argv[1]?.endsWith('/browser.mjs')) {
 const b=await browser(), p=await b.newPage();
 console.log(await p.evaluate(()=>{let gl=document.createElement('canvas').getContext('webgl2');return [navigator.userAgent,gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),gl?.getSupportedExtensions()]})); await b.close()
}
