import {BACK,FRONT,MEZZ} from './layout.js';
import {pale,white,steel,aluminium,charcoal,shadow,rubber,navy} from './builder.js';
import {hospitality,terraceHeight} from './club.js';

const sightline=i=>i===5||i===6;

// Lowered bridge over the central pair of bays. Transparent between
// the low observation rails, it keeps the pool visible from the terrace.
function poolBridge(parts,t){
  const {solid,frame,guest,art,sign}=parts;
  const {start:a,end:b,s,i,color,trim}=t,h=MEZZ;
  const d=BACK+.18,e=FRONT+.215;
  solid.flat(a,b,d,e,h+.007,0x696f75);
  for(const z of [d,e]){
    const first=z===d?a:b,other=z===d?b:a;
    solid.line(a,b,z,h+.43,.85,.093,0x344451);
    frame.line(a,b,z,h+1.037,.063,.071,aluminium);
    for(let j=0;j<11;j++)frame.unit(a+.471+j*2.001,z,h+.562,.055,.054,.964,aluminium);
    if(z===d)sign.panel(other,first,z-.054,h+.064,h+.748,white,art['MONACO  GRAND  PRIX']);
    else for(const u of [s-7.51,s+7.51])sign.panel(u-2.804,u+2.804,z+.069,h+.012,h+.753,white,art[i===5?'CÔTE  D’AZUR':'P I S T A']);
  }
  const outside=i===5?a:b;
  const inward=i===5?1:-1;
  // Half-flight stair on each outer wall. The treads reach the terrace
  // slab at a guarded opening between the two upper pavilions.
  const rise=(terraceHeight(i)-h)/14;
  for(let j=0;j<14;j++){
    const x=outside+inward*(4.35-j*.306);
    solid.unit(x,23.02,h+(j+1)*rise-.062,.315,1.53,.117,pale);
    if(j%3===0)for(const p of [22.26,23.78])frame.post(x,p,h+(j+1)*rise-.031,h+(j+1)*rise+.891,.032,aluminium,4);
  }
  for(const p of [22.26,23.78]){
    frame.bar([outside+inward*4.51,p,h+.105],[outside,p,terraceHeight(i)-.069],.085,steel,4);
    frame.bar([outside+inward*4.51,p,h+1.038],[outside,p,terraceHeight(i)+.888],.034,aluminium,5);
  }
  for(let j=0;j<9;j++){
    const x=s-8.614+j*2.226;
    if((j+i)%4===0)continue;
    guest(x,d+.647,h+.019,-1,j%3?pale:color);
  }
  for(let side of [-1,1]){
    const x=s+side*7.42;
    solid.unit(x,26.45,h+.46,5.137,1.032,.896,0x202a36);
    frame.unit(x,26.45,h+.923,5.165,1.1,.09,aluminium);
    frame.unit(x,26.974,h+.78,4.917,.051,.069,trim);
    if(side>0)for(let j=0;j<3;j++){
      frame.unit(x-1.607+1.64*j,26.574,h+1.25,1.278,.599,.547,color);
    }
  }
  // Each team protects its timing hardware independently.
  const z=h+1.995;
  for(const x of [s-4.306,s+4.306])for(const d of [27.074,29.522])frame.unit(x,d,h+.973,.065,.066,1.972,aluminium);
  solid.block(s-4.562,s+4.562,26.82,29.755,z-.057,z,pale);
  frame.line(s-4.59,s+4.59,29.754,z-.09,.166,.067,color);
}

function controlStand(parts,t){
  const {solid,frame,glass,sign,art,light,staff,timing,display}=parts;
  const {start:a,end:b,s,color,trim,i,team}=t;
  const h=MEZZ,z=terraceHeight(i);
  const overlook=FRONT+.461,cut=sightline(i);
  solid.block(a,b,BACK,FRONT+.185,h-.189,h,pale);
  if(!cut){
    solid.block(a+.027,b-.027,BACK+.072,FRONT-4.217,h,z-.23,0x393d41);
    glass.panel(b-.08,a+.08,BACK-.012,h+.194,z-.262,0x445962,undefined,.49);
    for(let j=0;j<=9;j++)frame.unit(a+.146+j*(b-a-.292)/9,BACK-.019,(h+z)*.5,.097,.092,z-h-.011,aluminium);
    if(i<9){
      frame.line(a,b,BACK-.101,h+.054,.236,.219,white);
      frame.line(a,b,BACK-.101,h+1.05,.049,.21,aluminium);
    }
    // The real pit wall team watches the fast lane from the first floor.
    solid.panel(a,b,FRONT-4.027,h,h+2.319,steel,undefined,.371);
    // Equipment alcoves behind the consoles. Keep the bright wall
    // illumination local to the electronics, away from the driving camera.
    light.line(s-3.732,s+3.732,FRONT-4.002,h+1.976,.033,.061,0xc6d4dd);
    for(const side of [-1,1]){
      const x=s+2.258*side;
      frame.unit(x,FRONT-3.864,h+1.13,2.836,.317,1.533,0x373e45);
      sign.panel(x-1.34,x+1.34,FRONT-3.697,h+.431,h+1.825,white,art.grille);
      for(let j=0;j<3;j++)light.unit(x-1.18+j*.916,FRONT-3.684,h+1.679,.162,.047,.032,j?0x68c8bc:trim);
      frame.unit(x,FRONT-3.561,h+1.186,2.451,.256,.646,shadow);
      display.panel(x-1.164,x+1.164,FRONT-3.423,h+.921,h+1.445,white,timing.monitor(i));
    }
    frame.line(s-.11,s+.11,FRONT-3.724,h+1.144,2.187,.131,aluminium);
    for(const side of [-1,1]){
      const x=s+side*6.877;
      solid.block(x-2.766,x+2.766,FRONT-3.91,FRONT-.628,h,h+2.389,navy);
      glass.panel(x-2.725,x+2.725,FRONT-.611,h+.547,h+2.25,0x40525c,undefined,.427);
      frame.unit(x,FRONT-.592,h+1.409,.072,.089,1.83,pale);
      sign.panel(x-2.349,x+2.349,FRONT-.574,h+.101,h+.599,pale,art[side===1?'A P E X':'P I L O T']);
    }
  }else{
    poolBridge(parts,t);
  }
  solid.block(s-4.32,s+4.32,FRONT-.88,overlook,h-.121,h+.814,charcoal);
  solid.line(s-4.32,s+4.32,overlook,h+.813,.127,.192,color);
  sign.panel(s-3.99,s+3.99,overlook+.126,h+.102,h+.767,white,art['team'+i]);
  frame.line(s-4.11,s+4.11,FRONT-.566,h+.813,.073,.724,steel);
  for(let j=0;j<7;j++){
    const x=s-3.34+1.113*j;
    frame.unit(x,FRONT-1.42,h+.309,.541,.57,.618,charcoal);
    frame.unit(x,FRONT-1.714,h+.795,.554,.059,.614,steel);
    frame.unit(x,FRONT-.531,h+1.056,.782,.071,.354,shadow);
    frame.unit(x,FRONT-.454,h+1.033,.398,.079,.171,0x33323b);
    frame.unit(x,FRONT-.454,h+.924,.046,.044,.227,steel);
    frame.unit(x,FRONT-.785,h+.861,.513,.197,.029,rubber);
    display.panel(x+.364,x-.364,FRONT-.574,h+.909,h+1.209,white,timing.monitor(i));
    if(j===1||j===4||j===5&&i%2===0)staff(x,FRONT-1.364,h,.993,'headset',team,.636);
  }
  if(!cut){
    light.line(s-3.89,s+3.89,FRONT-1.764,z-.331,.032,.138,0xfff3da);
    solid.block(a+.012,a+.19,BACK-.07,overlook+.067,h-.15,z,white);
    solid.block(b-.188,b-.019,BACK-.07,overlook+.067,h-.15,z,white);
    for(const x of [a+.201,b-.201,s-4.09,s+4.09])frame.unit(x,overlook-.181,(z+h)*.5,.117,.114,z-h,pale);
  }
  frame.line(a,b,overlook,h-.063,.097,.117,trim);
}

export function teamBuilding(parts,t){
  const {solid,frame,sign,art,light,display,timing}=parts;
  const {start:a,end:b,s,color,trim,accent,cars,i}=t;
  const h=MEZZ;
  // Roller doors and service plinths on the start/finish side.
  solid.block(a+.01,b-.01,BACK,23.38,-.694,h-.072,pale,false);
  for(let j=0;j<3;j++){
    const x=a+3.58+7.14*j;
    sign.panel(x+2.846,x-2.846,BACK-.014,.113,2.581,pale,art.truss);
    frame.unit(x,BACK-.071,2.66,5.97,.26,.198,steel);
    frame.unit(x-3.1,BACK-.116,1.479,.171,.231,h,pale);
  }
  solid.panel(a,b,23.403,.08,h-.205,0x343840,undefined,.382);
  solid.flat(a,b,23.31,FRONT,.061,0x636468);
  for(const x of [a+.126,b-.126]){
    solid.block(x-.141,x+.141,23.202,FRONT+.128,0,h-.121,pale,false);
    frame.unit(x,FRONT+.196,1.426,.248,.14,2.852,color);
  }
  solid.block(a+.21,b-.21,FRONT-.17,FRONT+.147,2.51,h-.106,shadow);
  frame.line(a+.21,b-.21,FRONT+.167,2.553,.073,.124,trim);
  frame.line(a+.21,b-.21,FRONT+.16,h-.138,.115,.12,color);
  sign.panel(s-2.922,s+2.922,FRONT+.183,2.515,h-.131,white,art['PORT  HERCULE']);
  solid.block(s-1.16,s+1.16,23.24,FRONT-.281,.008,2.768,0x242b32);
  sign.panel(s-.985,s+.985,FRONT-.265,1.74,2.247,pale,art['equipment'+i]);
  display.panel(s-1.01,s+1.01,FRONT-.263,1.061,1.644,white,timing.monitor(i));
  for(let j=0;j<2;j++){
    const x=s+(j?5.84:-5.84);
    // Printed driver names, team colors, service rails and bay luminaires.
    sign.panel(x-2.747,x+2.747,FRONT+.181,2.547,h-.115,white,art['driver'+cars[j].id]);
    solid.unit(x,23.67,1.426,7.95,.48,2.67,0x292c31);
    sign.panel(x-2.748,x+2.748,23.916,1.895,2.379,pale,art[j?'A P E X':'P I S T A']);
    for(let side of [-1,1]){
      const u=x+side*2.216;
      light.unit(u,26.631,2.734,.146,4.82,.063,0xebf4ff);
      frame.unit(u,26.633,2.79,.229,4.92,.112,steel);
      frame.unit(x+side*4.336,FRONT-.016,1.409,.204,.25,2.768,color);
      frame.unit(x+side*4.336,FRONT+.127,1.948,.204,.041,.234,accent);
      sign.panel(x+side*4.336-.186,x+side*4.336+.186,FRONT+.165,1.214,1.734,white,art['number'+cars[j].id]);
    }
    light.unit(x,26.56,2.767,4.41,.121,.052,0xf9f5de);
    light.line(x-4.051,x+4.051,FRONT-.224,2.479,.064,.124,0xfff5df);
  }
  controlStand(parts,t);
  if(!sightline(i))hospitality(parts,t);
}
