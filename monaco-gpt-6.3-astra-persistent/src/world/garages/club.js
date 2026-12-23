import {tint} from '../mesh.js';
import {BACK,FRONT,CLUB} from './layout.js';
import {pale,white,steel,aluminium,teak,ivory,navy,lip} from './builder.js';

const {PI,sin,cos}=Math;
const guestColors=[0xf9efe2,0xf5f5da,0xfffbf6,0x97c5cd,0xd2213c,0x21345b,0x314651,0x919da7];
export const terraceHeight=i=>i>=3&&i<=8?CLUB-.264:CLUB;

function balustrade({frame},a,b,d,h){
  frame.line(a,b,d,h+.97,.047,.063,aluminium);
  frame.panel(a,b,d,h+.32,h+.35,aluminium);
  frame.panel(a,b,d,h+.64,h+.665,aluminium);
  const intervals=Math.ceil((b-a)/2.15);
  for(let i=0;i<=intervals;i++)frame.unit(a+(b-a)*i/intervals,d,h+.48,.046,.052,.99,aluminium);
}

function parasol({frame},s,d,h,tone){
  frame.post(s,d,h,h+2.12,.021,aluminium);
  frame.post(s,d,h,h+.08,.254,steel);
  for(let j=0;j<8;j++){
    const vertex=(i,r,y)=>[s+r*cos(i*PI/4),d+r*sin(i*PI/4),h+y];
    const c=j%2?tone:tint(tone,.93);
    frame.face(vertex(j,.09,2.26),vertex(j+1,.09,2.26),vertex(j+1,1.53,1.991),vertex(j,1.53,1.991),c);
    frame.face(vertex(j,1.53,1.994),vertex(j+1,1.53,1.994),vertex(j+1,1.53,1.871),vertex(j,1.53,1.871),tint(c,.89));
  }
  frame.post(s,d,h+2.17,h+2.29,.106,tone);
}

function serviceTray(f,x,d,h){
  f.post(x,d,h,h+.017,.236,aluminium,9);
  f.post(x+.061,d+.061,h+.017,h+.245,.043,0x163426,6);
  f.post(x+.061,d+.061,h+.245,h+.343,.017,lip,5);
  f.post(x+.061,d+.061,h+.078,h+.174,.046,ivory,6);
  for(const side of [-1,1]){
    const u=x-.086,v=d+side*.083;
    f.post(u,v,h+.017,h+.105,.009,aluminium,4);
    f.post(u,v,h+.105,h+.204,.033,lip,5);
  }
}

function planter(frame,x,d,h){
  frame.unit(x,d,h+.241,.758,.76,.456,white);
  frame.unit(x,d,h+.473,.697,.696,.051,0x493a2e);
  // Alternating curved blades reach above the white corner planters.
  for(let j=0;j<17;j++){
    const a=j*2.399,v=sin(a),u=cos(a);
    const r=.131+.317*(.5+.5*sin(1.414*j)),y=h+.862-.473*r+.134*cos(3.467*j);
    const mid=[x+u*r*.68,y,d+v*r*.68];
    const c=j%3?0x4d782a:0x6f933e;
    frame.face([x+.041*u,d+.041*v,h+.465],[mid[0]-.082*v,mid[2]+.082*u,mid[1]],
      [x+r*u,d+r*v,y+.493-r],[mid[0]+.082*v,mid[2]-.082*u,mid[1]],c);
  }
}

// Monaco stacks pit work, race engineers and guests vertically. Sightlines
// over the municipal pool are left open between the hospitality canopies.
export function hospitality(parts,t){
  const {solid,glass,frame,sign,art,r,guest}=parts;
  const {start:a,end:b,i,color}=t,h=terraceHeight(i);
  const open=i>=3&&i<=8;
  const L=BACK-.12,R=FRONT+.26;
  solid.block(a,b,L,R,h-.182,h,ivory);
  solid.flat(a+.033,b-.033,L+.07,R-.072,h+.012,teak);
  const banner=i%4===1?'A U R U M':i%4===3?'S A L O N    A Z U R':'MONACO  GRAND  PRIX';
  solid.panel(a,b,L,h-.635,h+.041,0xd7d8d6);
  solid.panel(b,a,R,h-.667,h+.037,0xd1d0cb);
  sign.panel(b-.11,a+.11,L-.027,h-.633,h+.05,white,art[banner]);
  sign.panel(a+.11,b-.11,R+.031,h-.668,h+.038,white,art[i%2?'P I S T A':'CÔTE  D’AZUR']);
  // The outer edge is a rolled section above two thin stainless cables.
  for(const side of [-1,1]){
    const edge=side>0?R-.116:L+.116;
    balustrade(parts,a+.041,b-.041,edge,h);
    for(let k=0;k<19;k++){
      if(r()<(open&&side<0?.41:side<0?.193:.295))continue;
      const x=a+.79+1.062*k+(r()-.5)*.218;
      const d=edge-side*(.431+r()*.422);
      const hue=r()<.206?color:guestColors[Math.floor(r()*guestColors.length)];
      guest(x,d,h+.022,side,hue);
      if(r()<.14)guest(x+.33,d-.79*side,h+.025,side,guestColors[i%8]);
    }
  }
  // The outer hospitality rooms enclose short bars. At the center
  // the bar opens directly onto the terrace between the two raceways.
  const f=BACK+(open?3.81:2.98),e=FRONT-(open?3.21:2.31);
  const left=a+.73,right=b-(open?11.06:1.21);
  const top=h+(open?2.29:2.49);
  if(!open){
    solid.block(left,right,f,e,h+.016,h+.735,navy);
    solid.block(left,right,f+.157,e-.154,h+.728,top-.118,steel);
    for(const [d,side] of [[f,-1],[e,1]]){
      glass.panel(side<0?right:left,side<0?left:right,d,h+.72,top-.093,0x566573,undefined,.328);
      frame.line(left,right,d,h+.849,.041,.085,aluminium);
      const spans=8;
      for(let j=0;j<=spans;j++)frame.unit(left+(right-left)*j/spans,d,h+(top-h)/2,.082,.082,top-h,white);
    }
  }else{
    solid.unit(a+5.34,25.63,h+.493,7.779,1.067,.982,0xe2dccc);
    frame.unit(a+5.34,25.63,h+1.026,7.983,1.272,.081,0xd7bb8d);
    frame.unit(a+5.34,25.062,h+.573,7.749,.036,.544,navy);
    frame.unit(a+5.34,26.19,h+.573,7.749,.049,.544,navy);
    sign.panel(a+7.729,a+2.951,25.043,h+.341,h+.803,white,art['S A L O N    A Z U R']);
    for(const dx of [2.041,4.319,7.648])serviceTray(frame,a+dx,25.709,h+1.069);
    for(let k=0;k<4;k++){
      guest(a+2.43+1.973*k,24.632,h+.017,1,pale);
      guest(a+2.61+1.871*k,26.78,h+.019,-1,guestColors[(i+k)%8]);
    }
  }
  if(!open||i===3||i===8){
    const pull=open?.419:2.042;
    solid.block(left-.39,right+.39,f-pull,e+pull,top-.089,top,ivory);
    frame.line(left-.404,right+.404,f-pull,top-.114,.198,.087,white);
    frame.line(left-.404,right+.404,e+pull,top-.114,.198,.087,white);
    // High points in the fabric, narrow seams and service grilles read from
    // the overhead shot while the thin fascia preserves the racing sightline.
    const spans=open?2:4;
    for(let j=0;j<spans;j++){
      const x0=left-.37+(right-left+.74)*j/spans,x1=left-.37+(right-left+.74)*(j+1)/spans;
      const crest=(e+f)*.5+.19*sin(i*7.1);
      const height=top+(open?.089:.246);
      frame.face([x0,f-pull,top+.005],[x1,f-pull,top+.005],[x1,crest,height],[x0,crest,height],pale);
      frame.face([x1,e+pull,top+.005],[x0,e+pull,top+.005],[x0,crest,height],[x1,crest,height],white);
      frame.bar([x0,f-pull,top+.028],[x0,crest,height],.023,aluminium,4);
      frame.bar([x0,e+pull,top+.028],[x0,crest,height],.023,aluminium,4);
      for(let d of [f-pull+.082,e+pull-.082])frame.unit(x0,d,(top+h)*.5,.064,.064,top-h,pale);
    }
    for(let d of [f-pull+.082,e+pull-.082])frame.unit(right+.267,d,(top+h)*.5,.064,.064,top-h,pale);
  }
  if(open){
    if(i===4||i===7)parasol(parts,b-7.91,24.58,h,pale);
    for(let k=0;k<3;k++){
      const x=b-1.67-k*2.21;
      frame.post(x,25.75,h,h+1.02,.047,aluminium,6);
      frame.post(x,25.75,h+.96,h+1.024,.424,pale,10);
      serviceTray(frame,x+.028,25.753,h+1.026);
      guest(x,25.016,h,1,guestColors[i%8]);
      guest(x-.412,26.37,h,-1,guestColors[(i+k+2)%8]);
    }
  }else{
    for(let j=0;j<2;j++){
      const x=left+.97+j*1.84;
      frame.unit(x,e+.683,top+.187,1.52,.88,.362,0xb5b4ae);
      sign.flat(x-.66,x+.66,e+.321,e+1.045,top+.371,white,art.grille);
    }
  }
  // Corner planters break up the regular module seam.
  for(const d of [L+1.95,R-1.88])planter(frame,b-.61,d,h);
}

