const fs=require('node:fs'),{parseHTML}=require('linkedom'),{createCanvas,ImageData}=require('@napi-rs/canvas');
const assert=require('node:assert/strict');
const W=+process.argv[2]||1280,H=+process.argv[3]||720,touch=!!process.argv[4];
const html=fs.readFileSync(process.env.ENTRY||'dist/index.html','utf8');
const {window,document}=parseHTML(html),$=id=>document.getElementById(id);
const ctx=require('./context.cjs')(W,H);
let raf,now=0;
const element=document.createElement.bind(document);
document.createElement=(name,...a)=>name==='canvas'?createCanvas(1,1):element(name,...a);
const canvas=$('game');
Object.assign(canvas,{getContext:()=>ctx,setPointerCapture(){},clientWidth:W,clientHeight:H});ctx.canvas=canvas;
Object.assign(global,{document,window,HTMLButtonElement:window.HTMLButtonElement,self:window,devicePixelRatio:1,innerWidth:W,innerHeight:H,matchMedia:()=>({matches:touch}),
 addEventListener:window.addEventListener.bind(window),requestAnimationFrame:f=>raf=f,ImageData,Path2D:require('@napi-rs/canvas').Path2D});
const padX=W<=620?76:86,jumpX=W-(W<=620?67:77);
$('pad').getBoundingClientRect=()=>({x:padX-58,y:H-144,width:116,height:116});
const check=()=>{const code=ctx.getError();if(code)throw Error('GL error '+code)};
const shot=(name)=>{
 check();const data=new Uint8Array(W*H*4);ctx.readPixels(0,0,W,H,ctx.RGBA,ctx.UNSIGNED_BYTE,data);
 const c=createCanvas(W,H),c2=c.getContext('2d'),pic=c2.createImageData(W,H);
 for(let y=0;y<H;y++)pic.data.set(data.subarray(y*4*W,(y+1)*4*W),(H-y-1)*4*W);
 c2.putImageData(pic,0,0);
 fs.mkdirSync('qa/shots',{recursive:true});
 fs.writeFileSync('qa/shots/'+(touch?'phone-':'')+name+'.png',c.toBuffer('image/png'));
 console.log('Captured',name,$('timer').textContent,$('count').textContent);
};
const dispatch=(target,type,options)=>target.dispatchEvent(Object.assign(new window.Event(type,{bubbles:true}),options));
const key=(code,on)=>dispatch(window,on?'keydown':'keyup',{code,repeat:false});
const tap=code=>{key(code,true);key(code,false)};
const ptr=(type,id,x,y)=>dispatch(canvas,type,{pointerId:id,pointerType:'touch',clientX:x,clientY:y});
const step=(frames=1)=>raf(now+=1000*frames/60);
async function test(){
  const {run}=await import('../routes.js');
  new Function(document.querySelector('script').textContent)();
  raf(0);assert.equal($('loading').hidden,true);
  now=performance.now()+220;step();shot(touch?(W<H?'portrait':'landscape'):'start');
  if(!process.env.TEST)return;
  if(touch){
    assert(hud().classList.contains('touch'));ptr('pointerdown',1,padX,H-126);
    ptr('pointerdown',2,jumpX,H-76);step(6);ptr('pointerup',2,jumpX,H-76);
    for(let i=0;i<10;i++)step(6);
    ptr('pointerup',1,padX,H-126);step(6);
    assert.equal($('count').textContent,'5%');assert($('dialog').hidden);shot('touch-jump');
    $('clean').onclick({currentTarget:{blur(){}}});assert(hud().classList.contains('clean'));
    ptr('pointerdown',1,W*.5,H*.35);ptr('pointerup',1,W*.5,H*.35);ptr('pointerdown',1,W*.5,H*.35);ptr('pointerup',1,W*.5,H*.35);
    assert(!hud().classList.contains('clean'));
    tap('KeyR');
    if(process.env.TEST==='quick')return
  }
  function hud(){return $('hud')}
  key('KeyW',true);for(let i=0;i<14;i++)step(6);key('KeyW',false);
  assert.equal($('headline').textContent,'Into the lava');
  tap('KeyR');assert($('dialog').hidden);tap('KeyH');assert(hud().classList.contains('clean'));tap('KeyH');
  tap('KeyP');assert.equal($('headline').textContent,'Paused');tap('KeyP');
  console.log('Miss, restart, recording and pause OK');
  for(const shortcut of (touch?[false]:[false,true])){
    const {frames}=run(shortcut,21);
    let prev=[0,0],n=0;
    if(!touch)tap('KeyH');
    const targets=shortcut?[10,13,15]:[2,11,14,23,26,29,32,37,38];
    for(let j=0;j<frames.length;){
      const [x,z,jump]=frames[j];
      if(touch){
        if(x!==prev[0]||z!==prev[1]){
          const event=(!x&&!z)?'pointerup':(!prev[0]&&!prev[1])?'pointerdown':'pointermove';
          ptr(event,1,padX+x*34,H-86+z*34)
        }
        if(jump){ptr('pointerdown',2,jumpX,H-76);ptr('pointerup',2,jumpX,H-76)}
      }else{
      if(prev[0]!==x){if(prev[0])key(prev[0]>0?'KeyD':'KeyA',false);if(x)key(x>0?'KeyD':'KeyA',true)}
      if(prev[1]!==z)key('KeyW',z<0);
      if(jump)tap('Space');
      }
      prev=[x,z];
      let len=1;
      while(len<6&&j+len<frames.length&&frames[j+len][0]===x&&frames[j+len][1]===z&&!frames[j+len][2])len++;
      step(len);j+=len;
      if(n<targets.length&&j>=60*targets[n]){
        shot((shortcut?'cut':'run')+targets[n++]);
      }
      if(!$('dialog').hidden)throw Error($('headline').textContent+' at '+j)
    }
    for(let i=0;i<48;i++){step(6);if(i===25&&!shortcut)shot('arrival')}
    if(!touch)tap('KeyH');
    assert.equal($('headline').textContent,'You made it');
    assert.equal($('stats').textContent.includes('Shortcut'),shortcut);console.log($('stats').textContent);
    tap('KeyR');step();check();
  }
}
test().catch(e=>{console.error(e);process.exitCode=1});
