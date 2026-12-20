import * as T from 'three';
import {Bench,graphite,ink,bone,gray,ash,rubber,silver,group,panel} from './parts.js';
import {legends} from './glareshield.js';
import {canvasMap,rad,rng} from '../util.js';

// Shared dimensions in metres. All switches, guards, fasteners and selector
// knobs sit on the corresponding silk-screen, including the small end panels.
export function rack(mount,mats,width,height,res,layout){
  const b=new Bench(mount,mats),lights=[],pointers=[];
  const rnd=rng(5073),dark='#171a20',chalk='#dad8ce';
  const z=.011;
  const tex=legends(width,height,res,'#292f38',api=>{
    const {rect,text,line,recess,dial,c}=api;
    const screw=(x,y,r=.0033)=>b.rivet(x,y,z+.00039,r);
    function bay(x,y,w,h,title,sz=.0063){
      const fade=c.createLinearGradient(0,-y-h/2,0,-y+h/2);
      const adj=Math.floor(rnd()*10);
      fade.addColorStop(0,'rgb('+(64+adj)+','+(71+adj)+','+(79+adj)+')');
      fade.addColorStop(.75,'rgb('+(53+adj)+','+(61+adj)+','+(69+adj)+')');
      fade.addColorStop(1,'#303642');
      rect(x,y,w-.0005,h-.0006,'#10131a');
      rect(x,y,w-.004,h-.004,fade,'#505863');
      line(x-w/2+.002,y+h/2-.002,x+w/2-.002,y+h/2-.002,'#8c8d8e',.0009);
      for(let d of [-1,1])for(let e of [-1,1])screw(x+d*(w/2-.009),y+e*(h/2-.009),.00335);
      if(title){
        const pad=(w-title.length*sz*.648)*.5;
        text(x,y+h/2-.0124,title,sz,chalk);
        if(pad>.028)for(const d of [-1,1])line(x+d*(w/2-.016),y+h/2-.0124,x+d*(w/2-pad+.003),y+h/2-.0124,chalk,.00074);
      }
    }
    function toggle(x,y,label='',on=true,cap=bone,legend=1){
      const sign=on?1:-1;
      if(label)text(x,y+.024,label,.0056,chalk);
      if(legend){text(x-.016,y+.009,'ON',.0044,chalk);text(x-.016,y-.009,'OFF',.0044,chalk)}
      b.pin('rubber',ink,x,y,z+.0009,.0089,.0018,0,14);
      b.pin('alloy',0x888b87,x,y,z+.0028,.0077,.0031,0,6,.92);
      b.pin('coat',graphite,x,y,z+.004,.0058,.0027,0,12,.86);
      b.link('alloy',0xbac0bf,[x,y,z+.005],[x,y+sign*.007,z+.019],.0025,.0028,9);
      b.link('resin',cap,[x,y+sign*.006,z+.016],[x,y+sign*.012,z+.029],.0038,.0049,10);
    }
    function guard(x,y,title,red=false){
      if(title)text(x,y+.024,title,.0053,chalk);
      b.block('rubber',ink,x,y,z+.003,.023,.036,.005,.08);
      b.block('resin',red?0x9d3325:0x242934,x,y,z+.012,.020,.031,.019,.106,.161);
      b.pin('alloy',silver,x,y+.013,z+.007,.004,.024,2,9);
      for(let i=-2;i<=2;i++)b.block('coat',red?0x822619:ink,x,y+i*.0033,z+.0215-i*.00054,.0165,.00069,.00062);
    }
    function cap(x,y,w,h,label,size=.005,color=chalk,highlight=0){
      recess(x,y,w,h);
      b.block('rubber',0x191c21,x,y,z+.003,w*.97,h*.95,.006,.073);
      b.block('coat',highlight||0x333944,x,y,z+.006,w*.945,h*.903,.0057,.073);
      const words=label.split('|');
      // Pack cap faces into one thin printed layer so their text follows
      // their physical height even at a very oblique angle.
      lights.push({x,y,w:w*.905,h:h*.88,words,size,color,background:highlight,cap:true});
    }
    function knob(x,y,label='',angle=.42,r=.012,col=bone,marks=null){
      const R=r*1.96;
      if(label)text(x,y+R+.011,label,.0054,chalk);
      dial(x,y,R,marks?marks.length*3-2:17);
      if(marks){
        marks.forEach((v,i)=>{
          const a=(i/(marks.length-1)-.5)*Math.PI*1.56;
          text(x+Math.sin(a)*(R+.007),y+Math.cos(a)*(R+.005),v,.0045,chalk);
        });
      }
      b.knob(x,y,z+.001,r,col,angle);
    }
    function lamp(x,y,label,lit=false,w=.037,h=.017,kind='amber',sz=.00495){
      recess(x,y,w,h);
      const words=label.split('|');
      words.forEach((a,k)=>text(x,y+((words.length-1)/2-k)*sz*1.17,a,sz,'#616368'));
      if(lit)lights.push({x,y,w,h,words,size:sz,lit,kind});
    }
    function digital(x,y,w,h,readout,kind='display',size=.011){
      recess(x,y,w,h);
      lights.push({x,y,w,h,words:[readout],size,lit:true,kind});
    }
    function gauge(x,y,r,name,unit,top,value,bottom=0){
      b.pin('rubber',0x16171c,x,y,z+.004,r*1.147,.009,0,40);
      b.pin('alloy',0x68696f,x,y,z+.008,r*1.083,.005,0,40);
      b.pin('resin',0x202329,x,y,z+.011,r*1.038,.004,0,40);
      const t=canvasMap(300,300,(c,img)=>{
        c.translate(150,150);
        const g=c.createRadialGradient(124,175,99,155,159,174);
        g.addColorStop(0,'#181b20');g.addColorStop(.62,'#0b0d10');g.addColorStop(1,'#454951');
        c.fillStyle=g;c.fillRect(-150,-150,300,300);
        c.fillStyle='#ede8de';c.textAlign='center';c.textBaseline='middle';
        for(let i=0;i<=40;i++){
          c.save();c.rotate((i/40-.5)*4.78);
          c.fillRect(i%4?-1:-2.1,-136,i%4?2:4.2,i%4?9:16);
          c.restore();
          if(!(i%8)){
            const a=(i/40-.5)*4.78;
            c.font='600 18px Arial';c.fillText(String(+(bottom+(top-bottom)*i/40).toFixed(1)),Math.sin(a)*98,-Math.cos(a)*98);
          }
        }
        c.font='bold 18px Arial';c.fillText(name,0,55);
        c.font='500 16px Arial';c.fillText(unit,0,78);
        const gloss=c.createLinearGradient(-30,-142,30,20);
        gloss.addColorStop(0,'#bcd8ea3d');gloss.addColorStop(1,'#97a4b000');
        c.fillStyle=gloss;c.fillRect(-150,-150,300,300);
      });
      const disk=new T.Mesh(new T.CircleGeometry(r,40),new T.MeshBasicMaterial({color:0x8d9198,map:t}));disk.position.set(x,y,z+.0134);mount.add(disk);
      const pivot=group(mount,x,y,z+.0143);
      const n=new Bench(pivot,mats);
      n.link('lit',0xdbd7ca,[0,-r*.25,0],[0,r*.88,0],r*.049,r*.012,8);
      n.pin('coat',graphite,0,0,.001,r*.13,.003,0,13);
      n.pin('alloy',silver,0,0,.002,r*.052,.002,0,12);
      n.flush(false);
      pointers.push(s=>pivot.rotation.z=-4.78*(Math.max(0,Math.min(1,(value(s)-bottom)/(top-bottom)))-.5));
    }
    layout({bay,toggle,guard,cap,knob,lamp,digital,gauge,screw,b,rect,text,line,dial,recess,z});
  });
  panel(mount,0,0,z,width,height,0xffffff,tex);
  b.flush(false);
  // Build one little atlas for all lit annunciators, buttons and readouts.
  // Its quads lie on the lenses rather than on the underlying engraved plate.
  const tw=1280,cols=8,w=tw/cols,h=62;
  const th=Math.ceil(lights.length/cols)*h;
  const litTex=canvasMap(tw,th,()=>{});
  const ctx=litTex.image.getContext('2d'),pos=[],uv=[],idx=[];
  for(const [i,a] of lights.entries()){
    const xi=(i%cols)*w,yi=Math.floor(i/cols)*h,v=pos.length/3;
    const y=z+(a.cap?.00895:.0005);
    a.xi=xi;a.yi=yi;a.past=null;
    for(const [px,py] of [[0,0],[1,0],[1,1],[0,1]]){
      pos.push(a.x+(px-.5)*a.w,a.y+(py-.5)*a.h,y);
      uv.push((xi+3+px*(w-6))/tw,1-(yi+3+(1-py)*(h-6))/th);
    }
    idx.push(v,v+1,v+2,v,v+2,v+3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
  const draw=new T.Mesh(geo,new T.MeshBasicMaterial({map:litTex,transparent:true,depthWrite:false}));
  draw.name='Backlit engraved caps and telltales';mount.add(draw);
  let last=-1;
  return s=>{
    for(const advance of pointers)advance(s);
    if(Math.abs(last-s.t)<.126)return;
    last=s.t;
    let changed=false;
    for(const a of lights){
      const on=typeof a.lit==='function'?a.lit(s):a.lit;
      const val=typeof a.words[0]==='function'?String(a.words[0](s)):null;
      const state=(on?'1':'0')+(val||'');
      if(a.past===state)continue;
      changed=true;a.past=state;
      const i=a.xi,j=a.yi;
      ctx.clearRect(i,j,w,h);
      if(!on&&!a.cap)continue;
      const fg=a.cap?a.color:({amber:'#29120a',blue:'#081322',white:'#131a1f',green:'#0a180b',display:'#ffb274',lcd:'#9cf4a3',cdu:'#dbdbdf'})[a.kind];
      const bg=({amber:'#f5a13e',blue:'#598ed9',white:'#c5c5bc',green:'#90dd94',display:'#14100c',lcd:'#031508',cdu:'#080e15'})[a.kind];
      ctx.save();
      const words=val?[val]:a.words;
      const size=(h-6)*a.size/a.h;
      ctx.translate(i+w*.5,j+h*.5);
      if(a.cap)ctx.globalAlpha=.59;
      else{ctx.fillStyle=bg;ctx.fillRect(-w*.5,-h*.5,w,h)}
      ctx.fillStyle=fg||'#fff';ctx.textBaseline='middle';ctx.textAlign='center';
      const mono=a.kind==='lcd'||a.kind==='display'||a.kind==='cdu';
      ctx.font=(mono?'500 ':'600 ')+size+(mono?'px Menlo, monospace':'px Arial');
      if(mono){ctx.shadowColor=fg;ctx.shadowBlur=3}
      const stretch=(w-6)/(h-6)*a.h/a.w;
      ctx.scale(stretch,1);
      words.forEach((v,k)=>ctx.fillText(v,0,(k-(words.length-1)/2)*size*1.14,(w-10)/stretch));
      ctx.restore();
    }
    if(changed)litTex.needsUpdate=true;
  };
}
