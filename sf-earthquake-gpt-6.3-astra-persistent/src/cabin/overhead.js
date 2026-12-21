import * as T from 'three';
import {V,pose,TAU,grid} from './shapes.js';
import {key} from './legends.js';

export function visorMark(){
  const c=document.createElement('canvas');c.width=512;c.height=320;
  const ctx=c.getContext('2d',{alpha:false});
  ctx.fillStyle='#e4dfcb';ctx.fillRect(0,0,512,320);
  ctx.fillStyle='#d6ae3f';ctx.fillRect(0,0,512,71);
  ctx.strokeStyle='#292723';ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=7;
  ctx.strokeRect(4,4,504,312);
  const text=(t,x,y,n,w=590,colour='#282621')=>{
    ctx.textBaseline='middle';ctx.textAlign='left';ctx.font=w+' '+n+'px Arial';
    ctx.fillStyle=colour;ctx.fillText(t,x,y);
  };
  function stroke(d,width,c='#2d2d2b',solid=false){
    ctx.strokeStyle=c;ctx.fillStyle=c;ctx.lineWidth=width;
    const path=new Path2D(d);
    if(solid)ctx.fill(path);else ctx.stroke(path);
  }
  function dot(x,y,r,c='#282823',width=0){
    ctx.fillStyle=ctx.strokeStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,TAU);
    if(width){ctx.lineWidth=width;ctx.stroke();}else ctx.fill();
  }
  stroke('M22 58L50 13L78 58Z',5);text('!',44,45,29,900);
  text('WARNING',92,39,42,800);text('SRS   AIRBAG',346,40,20,700);
  stroke('M6 72H506',4);
  dot(96,168,75,'#a63022',11);
  stroke('M61 187Q77 209 133 199L120 173M133 199L146 136',13);
  dot(82,142,14);stroke('M72 169L93 181L113 173',13);
  dot(125,124,19,'#484746',4);stroke('M43 115L146 222',10,'#ad3827');
  text('FRONT AIRBAGS',196,108,25,750);
  text('See the owner’s manual',196,145,21,550);
  text('for seating positions and',196,174,21,550);
  text('child restraint guidance.',196,203,21,550);
  stroke('M18 257H494',2);
  stroke('M24 273Q42 267 58 278Q75 267 91 273V298Q75 293 58 301Q42 294 24 298ZM58 278V300',3);
  text('SRS    •    RESTRAINT SYSTEM',111,288,17,700);
  for(let i=0;i<34;i++){
    const x=393+3*i;
    ctx.fillRect(x,269,1+(i*19%7<4?1:0),35);
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}

// The visor hinges and safety placards sit under the headlining. The overhead
// panel uses a fine perforated microphone inlet and two ribbed lens covers.
export function overhead(p,F){
  for(const side of [-1,1]){
    p.local(pose(.399*side,1.681,-.484,-.047),a=>{
      a.box(F.void,0,.018,0,.483,.013,.247,.006,.004);
      a.box(F.suede,0,0,0,.475,.031,.236,.014,.011);
      a.box(F.rubber,-.036*side,-.017,0,.262,.008,.137,.003,.002);
      a.box(F.hide,-.036*side,-.021,0,.249,.008,.125,.003,.003);
      a.box(F.gun,-.036*side,-.026,.047,.083,.003,.012,.0014);
      a.box(F.trim,-.036*side,-.027,.047,.075,.003,.007,.0012);
      a.box(F.rubber,.155*side,-.0158,-.004,.116,.002,.076,.0008);
      a.box([0xedeae6,.72,0,13],.155*side,-.0172,-.004,.11,.06875,.001,.00048,.0003,Math.PI/2);
      a.rod(F.gun,[-.186*side,.002,-.118],[-.128*side,.002,-.118],.0065);
      a.box(F.trim,-.168*side,.002,-.119,.025,.024,.028,.006);
      a.rod(F.nickel,[.171*side,.0,-.114],[.222*side,.0,-.114],.007);
      a.box(F.trim,.214*side,.0,-.117,.034,.026,.033,.007);
      a.box(F.rubber,.201*side,-.016,.021,.009,.003,.129,.001);
    });
  }
  p.box(F.trim,0,1.68,-.529,.251,.090,.34,.044,.023);
  p.box(F.satin,0,1.638,-.521,.234,.019,.28,.008,.008);
  p.box(F.gloss,0,1.629,-.521,.231,.017,.276,.007,.006);
  for(const side of [-1,1]){
    const x=.068*side;
    p.box(F.gun,x,1.618,-.470,.071,.011,.112,.005,.004);
    p.box(F.ivory,x,1.614,-.470,.061,.009,.104,.004);
    for(let j=0;j<16;j++)p.box([0xb8ad92,.48],x,1.6088,-.515+j*.006,.056,.0017,.001);
    p.box(key('lamp'),x,1.616,-.560,.039,.029,.015,.006,.003,Math.PI/2);
    p.box([0x35343a,.54,.13,9],x,1.619,-.603,.063,.037,.005,.002,.001,Math.PI/2);
    p.box(F.rubber,x,1.617,-.636,.076,.006,.012,.002);
    p.ball(F.mint,x+.027*side,1.6105,-.634,.0013,.0011,.0013,0,0,0,8);
  }
  p.box(F.nickel,0,1.618,-.467,.043,.009,.077,.004);
  p.box(key('roof'),0,1.616,-.467,.038,.068,.014,.004,.003,Math.PI/2);
  p.box(key('SOS'),0,1.614,-.552,.044,.028,.014,.004,.003,Math.PI/2);
  p.drum(F.gun,0,1.619,-.603,.016,.016,.007);
  p.drum(F.gloss,0,1.615,-.603,.012,.013,.007);
  p.ball([0x1a3546,.15,.54],0,1.611,-.603,.008,.0028,.008);
  p.box(F.gun,0,1.623,-.391,.122,.008,.009,.004);
  for(const s of [-1,1]){
    p.box(F.trim,.352*s,1.695,1.467,.126,.017,.072,.008);
    p.box(F.ivory,.352*s,1.688,1.467,.082,.008,.037,.003);
    p.box(key('lamp'),.407*s,1.685,1.467,.024,.026,.012,.004,.002,Math.PI/2);
  }
}
