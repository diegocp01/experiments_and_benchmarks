import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {readFileSync} from 'node:fs'
const months=JSON.parse(readFileSync(new URL('../research/official/monthly.json',import.meta.url),'utf8'))
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal']})
try {
  const context = await browser.newContext({offline:true,viewport:{width:1024,height:656}})
  const page=await context.newPage(), errors=[], network=[]
  page.setDefaultTimeout(16000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  page.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url())})
  await page.addInitScript(()=>{
    const proto=CanvasRenderingContext2D.prototype
    const fill=proto.fillText,clear=proto.clearRect
    window.labels=[]
    proto.clearRect=function(...args){
      if(this.canvas.id==='hud')window.labels=[]
      return clear.apply(this,args)
    }
    proto.fillText=function(str,x,y,...args){
      if(this.canvas.id==='hud')window.labels.push([String(str),x,y])
      return fill.call(this,str,x,y,...args)
    }
    // Meter both Web Audio paths before Chrome's headless output device.
    window.meters={panners:[]}
    const tap=(node,key)=>{
      const a=node.context.createAnalyser(),buf=new Float32Array(2048)
      node.connect(a)
      window.meters[key]=()=>{
        a.getFloatTimeDomainData(buf)
        return Math.sqrt(buf.reduce((x,y)=>x+y*y,0)/buf.length)
      }
    }
    for (const [op,key] of [['createMediaElementSource','film'],['createDynamicsCompressor','orbit'],['createStereoPanner','pan']]){
      const original=AudioContext.prototype[op]
      AudioContext.prototype[op]=function(...args){
        const node=original.apply(this,args)
        if(key==='pan')meters.panners.push(node)
        else tap(node,key)
        return node
      }
    }
    window.Audio=new Proxy(window.Audio,{construct(target,args){
      const a=Reflect.construct(target,args)
      window.trackAudio=a
      return a
    }})
  })
  const wait=async(fn,arg)=>page.waitForFunction(fn,arg)
  const refresh=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
  const clock=()=>page.locator('#scrub').evaluate(el=>+el.value)
  const view=()=>page.locator('#screen').evaluate(el=>({...el.dataset}))
  const picture=async()=>createHash('sha256').update(await page.locator('#track').screenshot()).digest('hex')
  const seek=async n=>{
    await page.locator('#scrub').evaluate((el,n)=>{el.value=String(n);el.dispatchEvent(new Event('input',{bubbles:true}))},n)
    await refresh()
    assert(Math.abs(await clock()-n)<.03)
  }
  await page.goto(new URL('../index.html',import.meta.url).href)
  await wait(()=>!document.querySelector('#loading')&&+document.querySelector('#scrub').value>.15)
  await page.click('#play')
  await refresh()
  const paused=await clock()
  await page.waitForTimeout(150)
  assert.equal(paused,await clock())
  assert.equal((await view()).view,'director')
  const testLabels=async(i)=>{
    const rec=months[i]
    const row=Object.values(rec.labs).find(x=>x?.rank===1)
    const labels=await page.evaluate(()=>window.labels)
    const header=labels.filter(([text,x,y])=>y<800).map(([text])=>text)
    assert(header.includes(row.model),JSON.stringify(header))
    assert(header.includes(i===11?row.score.toLocaleString('en-US'):String(row.score)))
    if(i!==11)assert(header.some(s=>s.includes('WINNER   /   ANTHROPIC')))
    else assert(header.includes('DECEMBER 13 LEADER'))
  }
  for(let i=0;i<12;i++){
    await page.click('#results')
    const options=page.locator('#rows button')
    assert.equal(await options.count(),12)
    if(!i)await page.screenshot({path:'review/monthly-results.png'})
    const winner=Object.values(months[i].labs).find(x=>x?.rank===1)
    const fields=await options.nth(i).locator('*').allTextContents()
    assert.deepEqual(fields.slice(1),[i===11?'OpenAI':'Anthropic',winner.model,String(winner.score)])
    await options.nth(i).click()
    await refresh()
    await testLabels(i)
    assert.equal((await view()).view,'director')
    if(i<11){
      await seek((i+1)*6+.93)
      await testLabels(i)
    }
  }
  await page.keyboard.press('r')
  assert(await page.isVisible('#board'))
  await page.keyboard.press('Escape')
  assert(!await page.isVisible('#board'))
  console.log('Twelve results, seek buttons, model names, ratings, held banners and final leader passed')
  await seek(12)
  assert.match(await page.textContent('#clock'),/^0:12/)
  console.log('Offline autoplay, pause and seek passed')
  await page.selectOption('#follow','4')
  await refresh()
  assert(Math.abs(await clock()-20.95)<.03)
  assert.equal((await view()).view,'orbit')
  await page.click('#results')
  await page.locator('#rows button').nth(5).click()
  await refresh()
  assert.equal((await view()).view,'orbit')
  await testLabels(5)
  await seek(40)
  const views=new Set()
  for(const id of ['4','3','0','1','2']){
    await page.selectOption('#follow',id)
    await refresh()
    views.add(await picture())
  }
  assert.equal(views.size,5)
  const origin=await view(), initial=await picture()
  const b=await page.locator('#screen').boundingBox()
  const y=b.y+b.height*.5
  await page.mouse.move(b.x+1,y);await page.mouse.down()
  await page.mouse.move(b.x+b.width/2,y,{steps:3})
  await refresh()
  assert.notEqual(initial,await picture())
  await page.mouse.move(b.x+b.width-1,y,{steps:3})
  await page.mouse.up()
  await refresh()
  assert(Math.abs(+(await view()).angle-(+origin.angle)+Math.PI*2)<.02)
  await page.mouse.move(b.x+b.width/2,y)
  const preZoom=await picture()
  await page.mouse.wheel(0,-250)
  await wait(()=>+document.querySelector('#screen').dataset.zoom<9)
  assert.notEqual(preZoom,await picture())
  await page.mouse.wheel(0,500)
  await wait(()=>+document.querySelector('#screen').dataset.zoom>9.2)
  await page.click('#lens')
  await refresh()
  assert.equal((await view()).view,'director')
  assert.equal(await clock(),40)
  console.log('Five camera targets, 360° drag, wheel zoom and Director passed')
  await page.click('#overlay')
  assert(!await page.isVisible('#hud'))
  await page.keyboard.press('h')
  assert(await page.isVisible('#hud'))
  await page.click('#audio')
  await page.click('#play')
  await wait(()=>!window.trackAudio.paused && trackAudio.currentTime>40.25)
  assert(await page.evaluate(()=>!trackAudio.error && !trackAudio.muted && trackAudio.volume>0 &&
    Math.abs(trackAudio.duration-76)<.15 && Math.abs(+document.querySelector('#scrub').value-trackAudio.currentTime)<.4))
  await wait(()=>meters.film?.()>.002)
  await page.selectOption('#follow','3')
  await wait(()=>meters.panners.length>=7&&meters.orbit?.()>.003)
  const left=await page.evaluate(()=>meters.panners.slice(-7).map(p=>p.pan.value))
  await page.mouse.move(b.x+b.width*.20,y)
  await page.mouse.down()
  await page.mouse.move(b.x+b.width*.7,y,{steps:5})
  await page.mouse.up()
  await wait(a=>meters.panners.slice(-7,-2).some((p,i)=>Math.abs(p.pan.value-a[i])>.15),left)
  console.log('Director audio, free-camera sound and engine stereo motion passed')
  await page.click('#lens')
  await wait(()=>meters.orbit() < .0001 && meters.film()>.002)
  await page.click('#play')
  assert(await page.evaluate(()=>trackAudio.paused))
  await seek(75.34)
  await page.click('#play')
  await wait(()=>document.querySelector('#play').textContent==='Replay')
  await refresh()
  assert.equal(await clock(),76)
  await page.click('#play')
  await wait(()=>trackAudio.currentTime>.1 && trackAudio.currentTime<4 && !trackAudio.paused)
  await page.click('#audio')
  assert(await page.evaluate(()=>trackAudio.paused&&!trackAudio.error))
  assert(await clock()<5)
  console.log('Audio playback, audio sync, finish and replay passed')
  await page.click('#play')
  for(const [width,height] of [[390,844],[844,390],[1366,768]]){
    await page.setViewportSize({width,height})
    await refresh()
    const trigger=await page.locator('#results').boundingBox()
    assert(trigger.y>=0 && trigger.y+trigger.height<=height && trigger.x+trigger.width<width)
    await page.click('#results')
    const fits=await page.locator('#rows').evaluate(list=>({
      wide:list.scrollWidth<=list.clientWidth+1,full:list.scrollHeight<=list.clientHeight+1,
      visible:[...list.querySelectorAll('button span')].every(el=>el.scrollWidth<=el.clientWidth+1)
    }))
    assert(fits.wide&&fits.visible,JSON.stringify({width,...fits}))
    if(height>=768)assert(fits.full)
    await page.screenshot({path:'review/results-'+width+'.png'})
    await page.locator('#rows button').last().click()
    await refresh()
    await testLabels(11)
    await seek(1)
  }
  console.log('Monthly results in portrait, landscape and laptop layouts passed')
  assert.deepEqual(errors,[])
  assert.deepEqual(network,[])
  console.log('No HTTP requests or JS errors')
} finally {
  await browser.close()
}
