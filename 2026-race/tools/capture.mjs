import {chromium} from 'playwright'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const width=+process.env.WIDTH||(process.argv.length>2?1280:2560),fps=+process.env.FPS||60
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=metal','--disable-background-timer-throttling','--disable-renderer-backgrounding','--ignore-gpu-blocklist','--disable-backgrounding-occluded-windows']})
try{
 const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)}})
 page.on('console',msg=>{if(msg.type()!=='debug')console.error(msg.text().slice(0,2000))})
 page.on('pageerror',e=>console.error(e.stack))
 await page.goto(pathToFileURL(resolve('index.html')).href+'?film=1&w='+width+(process.env.CLEAN?'&clean':''))
 await page.waitForFunction(()=>window.frame!=null,null,{timeout:35000})
 console.log('GPU',await page.evaluate(()=>window.gpu))
 const start=Date.now()
 let steps=process.argv.slice(2).map(Number), out=process.env.OUT||(steps.length?'review':'review/frames')
 fs.mkdirSync(out,{recursive:true})
 const film=!steps.length
 if(film)steps=Array.from({length:Math.round(fps*76)},(_,i)=>i/fps)
 for(let i=0;i<steps.length;i++){
  let file=out+'/'+(film?String(i).padStart(5,'0'):steps[i])+'.jpg'
  if(film&&fs.existsSync(file))continue
  let data=await page.evaluate(t=>window.frame(t,.97),steps[i])
  fs.writeFileSync(file,Buffer.from(data,'base64'))
  if(!film||i%90===0)console.log(file,Math.round((Date.now()-start)/(i+1))+'ms/frame')
 }
}finally{await browser.close()}
