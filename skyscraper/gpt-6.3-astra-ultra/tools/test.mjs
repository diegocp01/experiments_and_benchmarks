import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import './framing.mjs'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const failures=[]
const url=process.env.TEST_URL||pathToFileURL(resolve('Rise.html')).href
function errorChecks(page){
  page.on('pageerror',e=>failures.push(e.message))
  page.on('console',m=>{if(m.type()==='error')failures.push(m.text())})
  page.on('request',r=>{if(!r.url().startsWith(url))failures.push(r.url())})
}
const mouse=await browser.newPage({viewport:{width:1280,height:820}})
errorChecks(mouse)
const frame=page=>page.evaluate(()=>window.lastFrame)
async function seek(page,fraction){
 const b=await page.locator('#scrub').boundingBox()
 await page.mouse.click(b.x+fraction*b.width,b.y+b.height/2)
 await page.waitForFunction(f=>Math.abs(window.lastFrame.time-60*f)<.17,fraction,{timeout:3500})
}
try{
 await mouse.goto(url+'?paused')
 await mouse.waitForFunction(()=>!!window.lastFrame)
 for(let [fraction,stage] of [[.05,'Excavation'],[.16,'Foundation pour'],[.27,'Concrete core'],[.39,'Steel frame'],[.53,'Curtain wall'],[.94,'Complete'],[.315,'Steel frame'],[.01,'Site preparation']]){
   await seek(mouse,fraction)
   assert.equal(await mouse.textContent('#stage'),stage)
   assert.equal((await frame(mouse)).playing,false)
 }
 console.log('Pause, reverse and forward seeking, chapter labels passed')
 await seek(mouse,.5)
 const a=(await frame(mouse)).view.angle
 await mouse.mouse.move(80,320)
 await mouse.mouse.down()
 await mouse.mouse.move(1130,346,{steps:10})
 await mouse.mouse.up()
 await mouse.waitForTimeout(175)
 const b=(await frame(mouse)).view.angle
 assert(Math.abs(a-b)>2*Math.PI)
 await mouse.mouse.wheel(0,-220)
 await mouse.waitForTimeout(500)
 assert((await frame(mouse)).view.zoom<.85)
 assert.equal((await frame(mouse)).view.angle,b)
 await mouse.waitForFunction(b=>Math.abs(window.lastFrame.view.angle-b)>.004,b,{timeout:5500})
 await mouse.locator('#home').click()
 await mouse.waitForTimeout(420)
 const reset=(await frame(mouse)).view
 assert(Math.abs(reset.zoom-1)<.002&&Math.abs(reset.angle-.636)<.001)
 console.log('360-degree drag, wheel zoom, pause after input, automatic orbit and reset passed')
 await mouse.keyboard.press('End')
 await mouse.waitForFunction(()=>window.lastFrame.time===60)
 await mouse.locator('#play').click()
 await mouse.waitForFunction(()=>window.lastFrame.time<1)
 assert.equal((await frame(mouse)).playing,true)
 await mouse.keyboard.press('Space')
 await mouse.waitForFunction(()=>!window.lastFrame.playing)
 console.log('Play, loop and keyboard pause passed')
 await mouse.close()
 const touch=await browser.newPage({hasTouch:true,isMobile:true,deviceScaleFactor:2,viewport:{width:390,height:844}})
 errorChecks(touch)
 await touch.goto(url+'?paused&time=29')
 await touch.waitForFunction(()=>!!window.lastFrame)
 const session=await touch.context().newCDPSession(touch)
 const dispatch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 await touch.screenshot({path:join(tmpdir(),'rise-phone.jpg'),type:'jpeg',quality:94})
 const original=(await frame(touch)).view
 await dispatch('touchStart',[{x:64,y:346,id:1}])
 await dispatch('touchMove',[{x:280,y:346,id:1}])
 await dispatch('touchEnd',[])
 await touch.waitForTimeout(225)
 assert(Math.abs((await frame(touch)).view.angle-original.angle)>1)
 await dispatch('touchStart',[{x:137,y:388,id:1},{x:233,y:388,id:2}])
 await dispatch('touchMove',[{x:81,y:388,id:1},{x:289,y:388,id:2}])
 await dispatch('touchEnd',[])
 await touch.waitForTimeout(450)
 assert((await frame(touch)).view.zoom<.65)
 const box=await touch.locator('#scrub').boundingBox()
 await touch.touchscreen.tap(box.x+box.width*.96,box.y+box.height/2)
 await touch.waitForFunction(()=>window.lastFrame.time>56)
 assert.equal(await touch.textContent('#stage'),'Complete')
 console.log('Touch drag, pinch, and touch timeline passed')
 await touch.close()
 assert.deepEqual(failures,[])
 console.log('No browser errors or external requests')
}finally{await browser.close()}
