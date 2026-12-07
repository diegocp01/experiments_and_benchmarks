import * as T from './vendor/three.module.js';
import {texture,rng} from './kit.js';

// A distant 360-degree city, drawn in layers and defocused at its own scale.
export function cityTexture() {
  const w=4096,h=512,r=rng(4720);
  const t=texture(w,h,(ctx)=>{
    const base=document.createElement('canvas');base.width=w;base.height=h;
    const c=base.getContext('2d');c.fillStyle='#192a38';c.fillRect(0,0,w,h);
    const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#0a141f');grad.addColorStop(.38,'#233544');grad.addColorStop(.56,'#2c3e49');grad.addColorStop(1,'#0d1a26');
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    for(let layer=0;layer<3;layer++){
      let x=-6;
      while(x<w){
        const wid=8+r()*28+layer*11,top=213+layer*39+r()*44-(r()<.11?r()*62:0);
        c.fillStyle=['#243541','#20303d','#192935'][layer];c.fillRect(x,top,wid,h-top);
        for(let yy=top+3;yy<h;yy+=4.3+layer*.6){
          for(let xx=x+2;xx<x+wid-1;xx+=3.4+layer*.9){
            if(r()<.27){c.fillStyle=r()<.41?'rgba(175,140,99,'+(.1+r()*.29)+')':'rgba(138,167,179,'+(.08+r()*.23)+')';c.fillRect(xx,yy,1.3+layer*.4,1.2);}
          }
        }
        x+=wid+1+r()*5;
      }
    }
    // Tiny, irregular out-of-focus city windows. The foreground stays unbroken black.
    for(let i=0;i<980;i++){
      const x=r()*w,y=248+r()*152;c.fillStyle=r()<.4?'#ddae76':'#a6c3cc';
      c.globalAlpha=.13+r()*.51;c.beginPath();c.arc(x,y,.55+r()*1.3,0,Math.PI*2);c.fill();
    }
    c.globalAlpha=1;ctx.filter='blur(1.65px)';ctx.drawImage(base,-w,0);ctx.drawImage(base,0,0);ctx.drawImage(base,w,0);ctx.filter='none';
  });
  t.wrapS=T.RepeatWrapping;return t;
}
