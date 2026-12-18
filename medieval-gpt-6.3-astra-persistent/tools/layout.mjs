// Run the actual view panel without instantiating a renderer. Sweep the
// CSS breakpoints including both sides of a narrow phone and a short window.
// The live camera, audio and touch checks are in selector.mjs and shutter.mjs.
import {browser} from './browser.mjs';
import {strict as assert} from 'node:assert';
import {gallery,highlight} from '../src/vistas.js';

const url=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const engine=await browser();
try{
 const page=await engine.newPage({hasTouch:true,reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/src/main.js',route=>route.fulfill({contentType:'text/javascript',body:`
  import {selector} from './selector.js';
  document.getElementById('veil').remove();
  const orbit={selected:'knight',aim(id){this.selected=id}};
  const sync=selector(orbit,document.getElementById('stage'),new URLSearchParams(),()=>{});
  window.atView=id=>{orbit.aim(id);sync()};
 `}));
 await page.goto(url);
 await page.waitForFunction(()=>window.atView!==undefined);
 const labels=gallery.map(([id])=>id).filter(id=>highlight(id)).concat('tour','knight');
 const widths=[320,321,340,341,342,360,372,373,390,412,413,414,430,460,461,540,580,581,680,768,1024,1280,1536];
 const sizes=widths.map(w=>[w,w<580?659:829]).concat([[320,320],[568,320],[581,305],[667,375],[844,390],[920,515],[920,516]]);
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height});
  const issues=await page.evaluate(names=>{
   const problems=[];
   const get=id=>document.getElementById(id);
   const rect=el=>el.getBoundingClientRect();
   const bar=get('bar');
   for(const id of names){
    window.atView(id);
    let last=-1;
    for(const button of bar.querySelectorAll('button:not([hidden])')){
     const r=rect(button);
     if(r.left<last||r.left<0||r.top<0||r.bottom>innerHeight||r.right>innerWidth||
       r.width<44||r.height<44||button.scrollWidth>button.clientWidth+1)
      problems.push([id,button.id,r.x,r.width,button.scrollWidth]);
     last=r.right;
    }
   }
   get('choose').click();
   const panel=rect(get('angles'));
   const frames=get('frames'),box=rect(frames);
   if(panel.x<0||panel.y<0||panel.right>innerWidth+.1||panel.bottom>rect(bar).top||box.height<85)
    problems.push(['panel',panel.x,panel.y,panel.width,box.height]);
   for(const node of document.querySelectorAll('#angles header button')){
    const r=rect(node);
    if(r.left<panel.left||r.right>panel.right||node.id!=='dismiss'&&r.right>rect(get('dismiss')).x||r.width<40||r.height<44||node.scrollWidth>node.clientWidth+.5)
     problems.push([node.textContent||node.id,r.x,r.width]);
   }
   for(const node of frames.querySelectorAll('button')){
    const r=rect(node),text=node.querySelector('span');
    if(r.x<box.left||r.right>box.right||text.scrollWidth>text.clientWidth+1||
       rect(text).top<r.top+2||r.height<56)problems.push([text.textContent,r.x,r.width,r.height]);
   }
   get('dismiss').click();
   return problems;
  },labels);
  if(issues.length)errors.push([width,height,issues]);
 }
 assert.deepEqual(errors,[]);
 console.log(sizes.length,'window sizes,',gallery.length,'views,',labels.length,'control layouts passed');
}finally{await engine.close()}
