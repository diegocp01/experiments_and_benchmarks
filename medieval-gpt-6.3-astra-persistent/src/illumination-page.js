// Two leaves of the household chapel's antiphonal. Everything is laid
// out in the scribe's frame. The mesh adds the gutter, curl and waviness.
import {quillLine} from './quill.js';
import {PI,TAU,random,sin,cos} from './math.js';

export function antiphon(c,right){
 const r=random(right?50672:24485);
 const ink='#2e1914',red='#a11f22',carmine='#761d23',blue='#193e64',lapis='#254870';
 const gold='#d29831',gilt='#edb646',ivory='#f9e5be',green='#3a503b',umber='#855a39';
 const x=(right?59:77),w=376,X=x+w;
 const disc=(x,y,s,f)=>{
  c.beginPath();c.fillStyle=f;c.arc(x,y,s,0,TAU);c.fill();
 };
 const pen=(x1,y1,x2,y2,line,colour)=>{
  c.beginPath();c.strokeStyle=colour;c.lineWidth=line;c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
 };
 const floral=(x,y,a,size,colour)=>{
  c.save();c.translate(x,y);c.rotate(a);c.scale(size,size);
  c.fillStyle=colour;c.strokeStyle=ink;c.lineWidth=.077;
  c.beginPath();c.moveTo(0,0);c.bezierCurveTo(.42,.39,.95,.06,1.26,-.27);
  c.bezierCurveTo(.78,-.15,.49,-.59,0,0);c.fill();c.stroke();
  pen(.093,-.02,.792,-.11,.066,gilt);c.restore();
 };
 const ornament=(x,y,s)=>{
  c.save();c.translate(x,y);c.scale(s,s);
  disc(0,0,1,ink);disc(0,0,.932,gilt);disc(0,0,.821,blue);
  for(let i=0;i<6;i++){
   c.rotate(TAU/6);disc(.541,0,.249,red);disc(.551,0,.178,gold);disc(.503,0,.113,ivory);
  }
  disc(0,0,.346,ink);disc(0,0,.297,gilt);disc(-.093,-.099,.111,ivory);
  c.restore();
 };
 const flowers=(x,y,j)=>{
  const dir=j?1:-1;
  let px=x,py=y;
  for(let f=0;f<=100;f++){
   const t=f/100,a=TAU*3*t+.11;
   const u=x+dir*(sin(a)*9+3*cos(3*a)),v=y+394*t;
   pen(px,py,u,v,1.63,ink);
   pen(px+1,py,u+1,v,.86,gold);
   if(f%3===1){
    const b=f%2?1:-1;
    floral(u,v,PI*.5-.924*b,r(6,13),r.pick([green,red,blue,gold]));
   }
   if(f%4===2)disc(u+r(-12,12),v,1.9,gold);
   if(f%16===7)ornament(u,v,8.1);
   px=u;py=v;
  }
 };
 // Warm parchment and very faint show-through from the other face.
 c.fillStyle=right?'#e1c18b':'#e5c897';c.fillRect(0,0,512,512);
 c.globalAlpha=.062;
 for(let j=0;j<21;j++)for(let i=x+r(-3,4);i<X-10;){
  const n=r(1,4);
  pen(i,59+j*19+r(-1,3),i+r(-1,5),67+j*19,n,umber);
  i+=n+r(1,7);
 }
 c.globalAlpha=1;
 for(let k=0;k<7;k++){
  const a=[16,15,13,10,8,6,4][k];
  c.lineWidth=k===2?3.8:k===5?.67:1.16;
  c.strokeStyle=[ink,gilt,right?red:blue,gilt,ink,gold,red][k];
  c.strokeRect(x-a,62-a,w+2*a,382+2*a);
 }
 const outside=right?X+38:x-38;
 flowers(outside,57,right);
 for(let sign of [-1,1]){
  const y=sign===1?462:43;
  for(let i=0;i<=20;i++){
   const u=x+.05*i*w;
   const b=i<10?PI:0;
   floral(u,y,b+.6*sign*(i<10?-1:1),9,i%2?green:blue);
   disc(u,y,2.4,gilt);disc(u+.63,y-.46,.9,ivory);
  }
  for(let u of [x-14,X+14])ornament(u,y-.6*sign,13.2);
 }
 // Letters are set one at a time to vary their slant, pressure and rhythm.
 function phrase(str,left,y,width,size,colour,style=false){
  c.font=(style?'italic ':'')+'bold '+size+'px Palatino, "Book Antiqua", Georgia, serif';
  const glyphs=[...str].map(ch=>[ch,c.measureText(ch).width*r(.962,1.029)+r(-.2,.32)]);
  const scale=width/glyphs.reduce((w,[,d])=>w+d,0);
  c.save();c.translate(left,y);c.scale(scale,1);
  for(const [ch,d] of glyphs){
   c.save();c.translate(0,r(-.52,.52));
   c.transform(r(.965,1.044),r(-.035,.032),r(-.092,.041),r(.95,1.034),0,0);
   c.fillStyle=colour;c.fillText(ch,0,0);c.restore();c.translate(d,0);
  }
  c.restore();
 }
 phrase(right?'Ad vesperas':'Oratio pro pace',x+103,35,w-206,17,red,true);
 phrase(right?'xlii':'xli',outside-15,482,29,13,ink,true);
 // Rubricated decorated capital. Short strokes pick out the gold leaf
 // which is separated from the ink by the reflectance shader.
 function initial(letter,x,y,s,shade){
  c.save();c.translate(x,y);c.scale(s,s*.802);
  c.fillStyle=ink;c.fillRect(0,0,100,100);
  c.fillStyle=gilt;c.fillRect(2,2,96,96);
  c.fillStyle=shade;c.fillRect(5,5,90,90);
  for(let j=0;j<6;j++)for(let i=0;i<6;i++){
   const a=12+i*15,b=12+j*15;
   pen(a-4,b,a+4,b,.83,ivory);pen(a,b-4,a,b+4,.83,ivory);disc(a,b,1.64,gold);
  }
  for(let k=0;k<4;k++){
   c.translate(100,0);c.rotate(PI/2);
   floral(12,12,1.255,17,gold);floral(12,12,-.04,19,red);ornament(11,11,8.4);
  }
  c.fillStyle=gilt;c.font='bold 89px Palatino, Georgia, serif';c.textAlign='center';
  c.strokeStyle=ink;c.lineWidth=4;c.strokeText(letter,50,80,78);c.fillText(letter,50,80,78);
  c.strokeStyle=ivory;c.lineWidth=.86;c.strokeText(letter,50,80,78);
  c.restore();
 }
 function chant(left,y,notes){
  for(let k=0;k<4;k++)pen(left,y+7.6*k,X-3,y+7.6*k+1,1.1,red);
  const at=(x,n)=>y+23.07-3.8*n+(x-left)/(X-left);
  const begin=left+6;
  c.fillStyle=ink;
  for(let d of [0,1])c.fillRect(begin,y+2.3+d*7.6,6,5.6);
  pen(begin,y+2.3,begin,y+17.5,1.69,ink);
  let u=left+23;
  for(const group of notes){
   if(group==='|')pen(u,y,u,y+24,1.29,ink);
   else {
    let i=0;
    for(let ch of group){
     const a=u+6.2*i,b=at(a,+ch);
     if(i)pen(a-2.86,at(a-6,+group[i-1]),a-2.86,b,1.46,ink);
     c.save();c.translate(a,b);c.rotate(-.18);
     c.fillStyle=ink;c.fillRect(-3.7,-2.44,7.35,4.81);c.restore();
     if(group.length===1&&r()<.47)pen(a+3.38,b,a+3.38,b+11.6,1.35,ink);
     i++;
    }
   }
   u+=(X-left-43)/notes.length;
  }
  pen(X-9,y+1,X-9,y+24,1.74,ink);pen(X-5,y+1,X-5,y+24,1,ink);
 }
 const words=right?['Audi nos, Domine, in hac hora,','custodi domum et viatores,','et rege nos in tenebris.','Fiat pax in atriis tuis,','et mane gaudium redeat.']:
  ['Domine, lumen in tenebris,','protege muros nostros.','Super nos manus tua sit,','et sub alis tuis requies.','Da pacem populo tuo.'];
 const notes=right?['4 56 3 5 4 32 3 5 43 4 23 2','43 5 65 5 4 3 45 4 | 5 4 3 23 2 3 2 1','12 3 4 5 4 5 65 4 3 34 2 3 43 4 23 2','6 5 3 4 56 3 2 1 23 2 3 4 5 4 3','3 34 5 6 5 | 56 4 3 43 4 3 2 32 1 0']:
  ['23 4 3 21 3 4 5 6 4 43 2','45 6 5 34 3 4 3 | 23 4 5 6 5 34 2 1','2 34 5 3 56 4 3 4 5 6 54 3 4 32 2 3','45 4 3 23 2 3 1 3 4 5 4 32 3 4 2','3 45 5 65 4 5 4 3 | 2 34 3 2 23 2 1'];
 for(let i=0;i<5;i++){
  const y=71+i*74,has=i===0||i===3;
  const box=i===0?.836:.587;
  const lead=has?100*box+10:4;
  pen(x+lead,y+57,X-3,y+58,.54,'#a07152');
  if(has)initial(words[i][0].toUpperCase(),x+4,y+(i===0?-2:13),box,(right===(i===0))?carmine:lapis);
  chant(x+lead,y,notes[i].split(' '));
  quillLine(c,words[i].slice(has?1:0),x+lead+2,y+56,w-lead-6,23.5,ink,r);
 }
 ornament(x+w/2,462,11);
}
