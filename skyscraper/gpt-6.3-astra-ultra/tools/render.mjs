import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const fps=+process.env.FPS||30
const width=+process.env.W||1920, height=+process.env.H||1080
const ffmpeg=process.env.FFMPEG||'ffmpeg'
const frames=+process.env.FRAMES||60*fps
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width,height}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
try{
  await page.goto(pathToFileURL(resolve('Rise.html')).href+'?manual&clean&hq')
  console.log(await page.evaluate(()=>{
    const render=document.querySelector('canvas')
    const gl=render.getContext('webgl2')
    const overlay=document.createElement('canvas')
    overlay.width=render.width;overlay.height=render.height
    const ctx=overlay.getContext('2d',{alpha:false})
    window.capture=t=>{
      const info=window.draw(t)
      ctx.drawImage(render,0,0)
      ctx.save()
      const k=overlay.height/900
      ctx.scale(k,k)
      ctx.shadowBlur=6;ctx.shadowColor='rgba(0,0,0,.74)'
      ctx.fillStyle=info.night>.52?'#bad6ff':'#ffd291'
      ctx.beginPath();ctx.arc(52,54,4,0,2*Math.PI);ctx.fill()
      ctx.letterSpacing='1.65px'
      ctx.fillStyle='white';ctx.font='600 15px Menlo, monospace'
      ctx.fillText(document.querySelector('#day').textContent,68,59)
      ctx.restore()
      return overlay.toDataURL('image/jpeg',.968).split(',')[1]
    }
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  }))
  const encoder=spawn(ffmpeg,['-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','-','-pix_fmt','yuv420p','-vcodec','libx264','-preset','fast','-crf','15','-movflags','+faststart',process.env.OUT||'Rise.mp4'],{stdio:['pipe','inherit','inherit']})
  const done=once(encoder,'close'),start=Date.now()
  for(let f=0;f<frames;f++){
    const data=await page.evaluate(t=>window.capture(t),f/fps+(+process.env.FROM||0))
    if(errors.length)throw new Error(errors.join('\n'))
    if(!encoder.stdin.write(Buffer.from(data,'base64')))await once(encoder.stdin,'drain')
    if((f+1)%90===0||f===9)console.log(f+1,'of',frames,'elapsed',((Date.now()-start)/1000).toFixed(1)+'s')
  }
  encoder.stdin.end()
  const [code]=await done
  if(code!==0)throw new Error('FFmpeg exited '+code)
}finally{await browser.close()}
