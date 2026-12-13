import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:+process.env.W||1152,height:+process.env.H||774}})
page.on('pageerror',console.error)
page.on('console',m=>console.log(m.type(),m.text().slice(0,2400)))
try{
  await page.goto(pathToFileURL(resolve('Rise.html')).href+'?manual')
  console.log('load',await page.evaluate(()=>window.draw!=null))
  const times=process.argv.slice(2).map(Number)
  for(let t of times.length?times:[3.4,32.5,55,58,0,9.4,15.3,25,40,45,48.8,51.4,59.8]){
    let info=await page.evaluate(([t,settings])=>window.draw(t,settings),[t,JSON.parse(process.env.OPTIONS||'{}')])
    console.log(t,info.night.toFixed(2),Math.round(info.view.dist))
    await page.screenshot({path:join(tmpdir(),(process.env.OUT||'rise')+'-'+t+'.jpg'),type:'jpeg',quality:96})
  }
}finally{await browser.close()}
