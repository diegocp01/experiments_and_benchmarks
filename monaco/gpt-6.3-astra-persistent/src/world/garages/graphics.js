import * as T from 'three';
import {drawTex,rng} from '../mesh.js';
import {TEAMS} from './layout.js';

const paper='#f9f8ee',ink='#10131a',gold='#f4ce7e',red='#bd192b',blue='#112c4a';
const face='Arial, sans-serif',serif='Georgia, serif';
const rect=(x,y,w,h,n=2048)=>[(x+1)/n,1-(y+h-1)/n,(x+w-1)/n,1-(y+1)/n];
const text=(g,t,x,y,h,w,c,style='bold',font=face)=>{
  g.fillStyle=c;g.font=style+' '+h+'px '+font;g.textAlign='center';g.textBaseline='middle';g.fillText(t,x,y,w);
};
const box=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
function band(g,x,y,w,h,bg,fg,t,f,size=66){
  box(g,x,y,w,h,bg);text(g,t,x+w*.5,y+h*.524,size,w*.9,fg,f||'italic 900');
}
const inkOn=h=>new T.Color(h).getHSL({}).l>.59||h==='#ffcd16'?ink:paper;
const label=name=>name?name.split(' ').at(-1).toUpperCase():'';

export function artwork(){
  const slots={};
  const map=drawTex(2048,2048,g=>{
    box(g,0,0,2048,2048,ink);
    for(const team of TEAMS){
      const {i,team:name,color,accent,trim,cars}=team,y=i*98;
      slots['team'+i]=rect(0,y,600,94);
      band(g,0,y,600,94,color,inkOn(color),name.split('').join(' '),'italic 900',64);
      box(g,0,y,12,94,accent);box(g,12,y,4,94,trim);
      box(g,584,y,4,94,trim);box(g,588,y,12,94,accent);
      for(let j=0;j<2;j++){
        const n=cars[j].number,x=604+j*542;
        slots['driver'+cars[j].id]=rect(x,y,538,94);
        box(g,x,y,538,94,ink);box(g,x+126,y+8,6,78,trim);
        band(g,x,y,127,94,color,inkOn(color),String(n),'italic 900',74);
        text(g,name,x+338,y+51,60,351,paper,'900');
        slots['number'+cars[j].id]=rect(1688+92*j,y,90,94);
        band(g,1688+92*j,y,90,94,color,inkOn(color),String(n),'italic 900',82);
      }
      slots['equipment'+i]=rect(1876,y,172,94);
      box(g,1876,y,172,94,'#1b222a');
      box(g,1880,y+5,164,51,color);
      text(g,'BOX  '+String(i+1).padStart(2,'0'),1962,y+31,32,153,inkOn(color),'900');
      text(g,'P I T   /   W A L L',1962,y+75,18,145,paper);
    }
    const words=[
      ['MONACO  GRAND  PRIX',paper,red],['A U R U M','#094c3c',gold],['P I S T A','#f5c91a','#bd1c22'],
      ['PORT  HERCULE',blue,paper],['A P E X',ink,paper],['MONTE–CARLO',red,paper],['CÔTE  D’AZUR',blue,paper],
      ['RACE  CONTROL',ink,paper],['PIT  EXIT  →',ink,gold],['PARC  FERMÉ',red,paper],['PIT  LANE',red,paper],
      ['ACCÈS  RÉSERVÉ',paper,ink],['P I L O T',ink,paper],['R I V I E R A','#22688d',paper],
      ['FIRE   •   POMPIERS',red,paper],['DIRECTION DE COURSE',blue,paper],['←   MÉDICAL',paper,'#136646'],
      ['G R A N D   P R I X',ink,gold],['MONACO',red,paper],['S A L O N    A Z U R',blue,gold],
      ['CHRONOMÉTRAGE',ink,paper],['S C R U T I N E E R I N G',paper,ink],['GARAGE   01',ink,gold],['V I P    /    S U I T E S',blue,paper]
    ];
    words.forEach(([t,b,f],i)=>{
      const x=i%3*683,y=1080+Math.floor(i/3)*97;
      slots[t]=rect(x,y,680,94);
      box(g,x,y,680,94,b);
      const elegant=i===1||i===3||i===6||i===19||i===22;
      text(g,t,x+340,y+51,i===18?77:64,623,f,elegant?'bold':i===2||i===5?'italic 900':'900',elegant?serif:face);
      if(i===5||i===0)box(g,x+23,y+82,634,2,f);
    });
    for(let j=0;j<2;j++){
      const x=92+j*191;slots[j?'end':'limit']=rect(x-92,1859,184,184);
      box(g,x-92,1859,184,184,paper);
      g.beginPath();g.arc(x,1951,78,0,Math.PI*2);
      g.strokeStyle=j?'#858685':red;g.lineWidth=13;g.stroke();
      text(g,'60',x,1956,84,110,j?'#666864':ink,'bold');
      if(j)for(let k=0;k<3;k++){
        g.beginPath();g.moveTo(x-63+k*11,1994+k*9);g.lineTo(x+40+k*11,1890+k*9);g.lineWidth=7;g.strokeStyle=ink;g.stroke();
      }
    }
    slots.grille=rect(383,1859,269,184);
    for(let y=1859;y<2044;y+=9){
      box(g,383,y,508,9,'#262a2d');box(g,383,y,508,4,'#626b72');box(g,383,y,508,1,'#868984');
    }
    for(let x=383;x<888;x+=61)box(g,x,1859,4,184,'#33363d');
    // Acoustically sealed access doors with steel kick plates, transverse
    // push bars and small reinforced-glass viewing slits.
    slots.access=rect(656,1859,235,184);
    box(g,656,1859,235,184,'#263243');
    for(let j=0;j<2;j++){
      const x=661+j*114;
      box(g,x,1863,110,176,'#435366');
      box(g,x+3,1867,104,166,'#344352');
      box(g,x+9+68*j,1881,22,58,'#778790');
      box(g,x+11+68*j,1883,18,54,'#121824');
      box(g,x+12,1951,86,8,'#142532');
      box(g,x+12,1951,86,4,'#c0c1ba');
      box(g,x+4,2008,102,24,'#73838c');
      box(g,x+4,2008,102,2,'#bccac7');
    }
    slots.truss=rect(905,1859,366,184);
    box(g,905,1859,366,184,'#ced0c7');
    for(let y=1861;y<=2041;y+=10){
      box(g,905,y,366,3,'#a4a7a1');box(g,905,y+3,366,1,'#ebebe3');
    }
    slots.hazard=rect(1280,1859,768,184);
    g.save();g.beginPath();g.rect(1280,1859,768,184);g.clip();
    for(let x=1118;x<2208;x+=93){
      g.beginPath();g.moveTo(x,2050);g.lineTo(x+140,1850);g.lineWidth=46;g.strokeStyle='#f2b31d';g.stroke();
    }
    g.restore();
  },false);
  let printed=false;
  function drivers(sim){
    if(printed||!sim?.cars?.length)return;
    const g=map.image.getContext('2d');
    for(const {cars,i} of TEAMS)cars.forEach(({id},j)=>{
      const x=604+j*542,y=i*98,n=sim.cars.find(c=>c.id===id)?.name;
      if(!n)return;
      box(g,x+136,y,402,94,ink);
      text(g,label(n),x+337,y+50,61,357,paper,'900');
    });
    map.needsUpdate=true;printed=true;
  }
  return {map,slots,drivers};
}

// A single changing texture serves the race-control board and all team
// consoles. The numbers and interval fields come from the race state.
export function timing(){
  const map=drawTex(768,512,()=>{},false);
  map.generateMipmaps=false;map.minFilter=T.LinearFilter;
  const g=map.image.getContext('2d');
  const slot=(x,y,w,h)=>[(x+1)/768,1-(y+h-1)/512,(x+w-1)/768,1-(y+1)/512];
  const tower=slot(0,0,500,512);
  const monitor=i=>slot(504,46*i,264,46);
  let tick=-1;
  function update(sim,time,near){
    if(!sim?.cars?.length)return;
    const next=Math.floor(time*(near?4:1));
    if(next===tick)return;
    tick=next;
    box(g,0,0,768,512,'#0a0f17');
    const order=Array.from(sim.cars).sort((a,b)=>a.pos-b.pos);
    const finish=!!order[0].finish;
    box(g,0,0,500,51,'#a60f28');
    text(g,'MONACO   /   '+(finish?'FINISH':'LAP  '+(order[0].lap||1)+'  /  2'),250,27,34,451,paper,'900');
    let delta=0;
    for(let i=0;i<10;i++){
      const c=order[i];if(!c)break;
      const y=i*45+56;
      if(i%2===0)box(g,5,y,490,43,'#1e242d');
      box(g,67,y+5,10,32,c.color);
      text(g,i+1,34,y+23,31,52,paper);
      text(g,c.number,122,y+23,30,66,gold);
      text(g,label(c.name),237,y+23,28,149,paper);
      const interval=c.gapAhead??0;delta+=interval;
      const value=i===0?'LEADER':Number.isFinite(delta)?'+'+delta.toFixed(3):'—';
      text(g,value,411,y+23,26,153,i?'#7ee5b6':gold,'bold','monospace');
    }
    TEAMS.forEach(({i,cars,color})=>{
      const y=46*i;
      box(g,505,y+1,4,42,color);
      for(let j=0;j<2;j++){
        const c=sim.cars.find(c=>c.id===cars[j].id);if(!c)continue;
        const x=542+116*j;
        text(g,'P'+c.pos,x,y+13,15,36,paper);
        text(g,c.number,x,y+33,16,32,gold);
        text(g,Math.max(0,Math.round(c.v*3.6)),x+54,y+13,16,47,'#70fdca');
        box(g,x+20,y+26,67,5,'#3d495b');
        box(g,x+20,y+26,67*Math.min(c.rpm/13000,1),5,'#fa9841');
        box(g,x+20,y+34,67*c.battery,4,'#54d1e4');
      }
    });
    map.needsUpdate=true;
  }
  return {map,tower,monitor,update};
}

export function boxSurface(){
  // The box is 5.4 m across and one module long. Four tires leave curved
  // braking and drive-off streaks across the yellow alignment bars.
  return drawTex(512,1024,g=>{
    const r=rng(53117);
    const base=g.createImageData(512,1024);
    for(let i=0;i<base.data.length;i+=4){
      const x=(i>>2)%512,y=i>>11;
      const value=134+Math.floor(r()*37)+3*Math.cos(y*.041+2*Math.sin(x*.017));
      base.data[i]=value+4;base.data[i+1]=value+3;base.data[i+2]=value;base.data[i+3]=255;
    }
    g.putImageData(base,0,0);
    for(let i=0;i<4;i++)box(g,0,256*i,512,1.6,'#818482');
    box(g,169,0,2,1024,'#888a89');box(g,493,0,1,1024,'#888a89');
    box(g,6,0,7,1024,paper);box(g,181,235,5,555,'#f1d239');
    box(g,179,238,281,4,'#f1d239');box(g,179,787,281,4,'#f1d239');
    box(g,270,507,164,9,'#fffcec');
    box(g,346,471,9,82,'#fffcec');
    for(const k of [-1,1]){
      for(const j of [-1,1]){
        const x=348+78*k,y=512+82*j;
        box(g,x-23,y-3,46,6,'#ffda21');box(g,x-4,y-33,8,66,'#ffda21');
      }
      for(let j=0;j<124;j++){
        const x=348+78*k+(r()-.5)*35;
        g.beginPath();g.moveTo(545+x-330,1029);g.bezierCurveTo(x+10,795,x+2,670,x,510);
        g.bezierCurveTo(x,300,x+7,232,x+214,-22);
        g.lineWidth=1+r()*4;g.strokeStyle='rgba(32,30,28,'+(.018+r()*.024)+')';g.stroke();
      }
    }
    for(let i=0;i<2700;i++)box(g,r()*512,r()*1024,1+r()*2,1+r()*4,'#534a4640');
  },false);
}
