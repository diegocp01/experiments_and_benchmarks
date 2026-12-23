import {BACK,MEZZ,CLUB,TEAMS} from './layout.js';
import {white,pale,steel,aluminium,charcoal,navy,red,lip} from './builder.js';
import {restrictedDeck} from './walkway.js';

export function raceControl(p){
  const {solid,frame,sign,art,light,glass,timing,display,guest,staff}=p;
  const a=5.28,b=46.041,west=10.182,east=29.65;
  solid.block(-42,48,9.39,BACK+.1,-1.417,2.146,0xb5b5ae,false);
  restrictedDeck(p,TEAMS.slice(-3));
  // Restricted access deck beside the timing line. Roller doors face the
  // straight. Marshal posts and timing lights are placed by the circuit.
  solid.block(a,b,west,east,-.18,MEZZ,0xd1d2ca,false);
  for(const [start,end] of [[-41.934,4.9],[a,b]]){
    solid.line(start,end,9.653,2.372,.614,.358,steel);
    for(let s=start+.38;s<end;s+=2.91){
      frame.unit(s,9.614,2.92,.054,.064,1.5,aluminium);
      if(s<0)guest(s+.112,10.271,2.158,-1,(Math.round(s)%3)?white:0xcf1a27);
    }
    frame.line(start,end,9.593,3.621,.066,.062,pale);
    frame.line(start,end,9.593,3.213,.033,.039,aluminium);
    const n=Math.ceil((end-start)/12.65);
    for(let i=0;i<n;i++){
      const x=start+(end-start)*i/n,y=start+(end-start)*(i+1)/n;
      sign.panel(y-.027,x+.027,9.457,1.941,2.688,white,art[['MONACO  GRAND  PRIX','A U R U M','A P E X','MONTE–CARLO'][i%4]]);
    }
  }
  for(let j=0;j<5;j++){
    const x=a+4.106+j*8.147;
    sign.panel(x-3.875,x+3.875,east+.021,.082,2.371,white,art.truss);
    solid.unit(x,east+.235,2.662,8.129,.512,.542,j===1?red:navy);
    const label=['PARC  FERMÉ','FIRE   •   POMPIERS','RACE  CONTROL','S C R U T I N E E R I N G','←   MÉDICAL'][j];
    sign.panel(x-3.879,x+3.879,east+.516,2.402,2.913,pale,art[label]);
    for(const side of [-1,1])frame.unit(x+3.876*side,east+.105,1.219,.148,.137,2.402,pale);
    frame.unit(x,east+.234,.481,1.348,.411,.92,steel);
    sign.panel(x-.638,x+.638,east+.463,.072,.878,pale,art.grille);
  }
  // Overhanging gallery with dark glazing and white roof fins.
  for(let j=0;j<3;j++){
    const base=[MEZZ,CLUB,CLUB+2.823][j];
    const z=base+2.772,l=[a,a+.24,23.081][j],r=[b,b-.112,b-1.69][j];
    const d=west+.418+j*1.083,f=east-.854-j*.463;
    solid.block(l,r,d-.544,f+.682,base-.247,base,pale);
    solid.block(l+.139,r-.152,d+.018,f-.022,base,z-.24,0x253144);
    for(const side of [-1,1]){
      const edge=side<0?d:f;
      glass.panel(side<0?r:l,side<0?l:r,edge,base+.267,z-.211,0x415669,undefined,.422);
      const count=Math.max(3,Math.round((r-l)/2.13));
      for(let k=0;k<=count;k++)frame.unit(l+k*(r-l)/count,edge,base+1.368,.079,.136,2.446,aluminium);
      for(let h of [base+.517,z-.317])frame.line(l,r,edge,h,.072,.272,j===2?lip:pale);
    }
    for(const x of [l,r]){
      glass.cross(x,x===l?d:f,x===l?f:d,base+.249,z-.164,0x42576a,undefined,.383);
      for(let k=d;k<=f;k+=1.898)frame.unit(x,k,base+1.328,.126,.072,2.401,aluminium);
    }
    solid.block(l-.48,r+.476,d-.816,f+.867,z-.268,z,white);
    frame.line(l-.481,r+.474,d-.817,z-.347,.179,.079,j===1?red:steel);
    frame.line(l-.481,r+.474,f+.868,z-.347,.179,.079,j===1?red:steel);
  }
  const top=CLUB+5.595;
  const title='DIRECTION DE COURSE';
  sign.panel(25.1,42.132,east-1.013,top-1.922,top-.573,white,art[title]);
  sign.panel(42.132,25.1,west+1.871,top-1.922,top-.573,white,art['RACE  CONTROL']);
  sign.cross(22.961,west+2.98,east-2.24,top-1.953,top-.498,white,art['RACE  CONTROL']);
  for(let k=0;k<9;k++)guest(8.899+k*1.432,west+2.884,CLUB+2.823,-1,k%2?white:navy);
  for(let j=0;j<4;j++){
    const s=27.114+4.928*j;
    solid.unit(s,23.1,top+.29,3.742,2.375,.588,pale);
    sign.flat(s-1.734,s+1.734,22.094,24.036,top+.594,white,art.grille);
    frame.line(s-1.875,s+1.875,23.99,top+.436,.061,.079,aluminium);
  }
  const mast=39.673;
  solid.block(mast-1.29,mast+1.292,14.4,17.21,top,top+.423,steel);
  for(let k=0;k<3;k++){
    const x=mast-.629+.635*k;
    frame.post(x,15.694,top+.366,top+4.038+k*.442,.041,aluminium,8);
    light.post(x,15.694,top+4.02+k*.442,top+4.156+k*.442,.075,red,8);
  }
  solid.unit(13.321,10.631,CLUB+1.705,8.971,2.412,9.901,navy);
  display.panel(17.544,9.111,9.388,CLUB-2.299,CLUB+5.168,pale,timing.tower);
  sign.panel(17.592,9.087,9.385,CLUB+5.203,CLUB+6.204,pale,art['CHRONOMÉTRAGE']);
  solid.unit(13.321,10.631,CLUB+6.343,9.002,2.42,.27,white);
  // The active return monitor is repeated on the end face, visible when
  // looking down the pit entry and into the start/finish approach.
  solid.unit(a-.223,17.27,CLUB+.097,.561,7.021,6.208,charcoal);
  display.cross(a-.516,13.901,20.642,CLUB-2.821,CLUB+3.012,white,timing.tower);
  for(let j=0;j<7;j++){
    const s=12.12+j*4.094;
    frame.post(s,east+.931,.0,1.043,.061,red,6);
    frame.post(s,east+.931,.527,.783,.063,pale,6);
    if(j%2===0)staff(s,east+1.844,.002,1,'marshal');
  }
}
