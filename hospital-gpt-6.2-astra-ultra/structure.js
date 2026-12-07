import * as T from './vendor/three.module.js';
import {TAU,group,mesh,box,cyl,rod,tube,rng,texture,mineral,mat,lit,panel,lettering} from './kit.js';
import {buildGarage} from './garage.js';

export function buildStructure(scene) {
  const g=group(scene),rand=rng(833);
  const grain=mineral([180,182,182],42,27);
  const conc=mat(0x8f9a9e,.9,.015,{map:grain}), edge=mat(0xb2b4ac,.9,.02,{map:grain});
  const seam=mat(0x262f37,.8),iron=mat(0x44515b,.48,.59),galv=mat(0x82949d,.36,.65);
  const zinc=mat(0x97aab2,.45,.55),bolts=mat(0xb2bdc1,.29,.8),char=mat(0x212b34,.71,.23);
  const red=mat(0xa34432,.49,.22),copper=mat(0x9a6e43,.41,.64),blue=mat(0x4a7382,.5,.49),black=mat(0x171e26,.58,.24);
  const ivory=mat(0xc9d0cf,.52,.25),amber=mat(0xcc9b47,.51,.23);
  const warmLamp=lit(0xffd195,2.1),coldLamp=lit(0xd6f4ff,2.8);
  const wallM=mat(0x91a6ad,.8,.06),clad=mat(0x52636c,.5,.44),darkglass=mat(0x203549,.16,.52);
  const redLamp=lit(0xfe5533,3),rimLamp=lit(0x64dcb8,2.15);
  const slabTops=[0,3.45,6.9,10.35,13.8];
  function pillar(x,z,y0,y1,w=.29) {
    box(g,x,y0+(y1-y0)/2,z,w,y1-y0,w*.85,iron);
    box(g,x,y0+.09,z,w+.13,.18,w+.12,galv);
  }
  function ibeam(x,y,z,width) {
    box(g,x,y,z,width,.21,.06,iron);
    for(const yy of [-.107,.107])box(g,x,y+yy,z,width,.035,.235,galv);
  }
  function slab(y,roof){
    // Three separate slab sections keep the elevator shaft genuinely open.
    const w=21.6;
    const pieces=[[-6.15,-.2,9.3,9.4],[6.15,-.2,9.3,9.4],[0,1.5,3,6]];
    if(roof)pieces.push([0,-3.2,3,3.4]);
    for(const [x,z,dx,dz] of pieces){
      box(g,x,y-.155,z,dx,.27,dz,conc);
      box(g,x,y-.026,z,dx,.052,dz,roof?char:ivory);
    }
    // Lamination is visible where the floor plate is sliced.
    box(g,0,y-.06,4.529,w,.085,.066,edge);
    box(g,0,y-.132,4.533,w,.036,.065,seam);
    box(g,0,y-.234,4.527,w,.159,.056,conc);
    for(let x=-10.65;x<10.75;x+=.40){
      box(g,x,y-.228,4.559,.20,.061,.014,seam);
      if(Math.round((x+10.65)/.4)%3===0)box(g,x+.113,y-.18,4.562,.029,.025,.017,copper);
    }
    const floorIndex=Math.round(y/3.45);
    const lineM=[red,galv,copper,blue][(floorIndex+2)%4];
    for(let i=0;i<3;i++){
      rod(g,[-10.72,y-.38-i*.082,4.14],[10.72,y-.38-i*.082,4.14],i===0?.057:.032,i===0?lineM:i===1?galv:red);
    }
    for(let x=-10.5;x<10.6;x+=1.64){
      box(g,x,y-.36,4.13,.049,.29,.26,galv);
      box(g,x,y-.506,4.12,.19,.031,.33,galv);
    }
    for(const x of [-10.79,10.79]){
      box(g,x,y-.08,-.18,.062,.16,9.4,edge);
      box(g,x,y-.19,-.18,.064,.04,9.4,black);
    }
  }
  // Independent floating foundation, with a stepped steel shoe and exposed aggregate facing.
  box(g,-.4,-.86,1.85,29.94,.34,16.96,char);
  box(g,-.4,-.67,1.85,30.63,.12,17.59,iron);
  box(g,-.4,-.355,1.85,30.8,.51,17.7,conc);
  box(g,-.4,-.094,1.85,30.87,.035,17.77,seam);
  box(g,-.4,-.044,1.85,30.86,.081,17.76,mat(0x747776,.86,.04,{map:grain}));
  for(let x=-15.15;x<14.94;x+=2.55){
    box(g,x,-.365,10.711,.018,.52,.014,seam);
    for(const dx of [.16,2.32])box(g,x+dx,-.424,10.718,.036,.036,.018,iron);
  }
  // Off-cut utilities emerge from the strata at one foundation corner.
  const buried=[red,blue,iron,copper];
  for(let i=0;i<4;i++){
    const x=11.63+i*.55;
    let o=cyl(g,x,-.33,10.747,.166,.077,buried[i],20);o.rotation.x=Math.PI/2;
    o=cyl(g,x,-.33,10.79,.115,.012,black,20);o.rotation.x=Math.PI/2;
  }
  for(const y of slabTops.slice(1))slab(y,y===13.8);
  const frontDeck=box(g,-.4,3.25,7.50,30.80,.37,6.0,conc);
  box(g,-13.08,3.25,-.45,4.56,.37,9.92,conc);
  box(g,12.70,3.25,-.45,3.8,.37,9.92,conc);
  for(let x=-15.6;x<14.8;x+=.54)box(g,x,3.235,10.513,.26,.086,.013,seam);
  box(g,-.4,3.385,10.52,30.82,.053,.068,galv);
  ibeam(-.4,2.977,10.11,30.8);
  for(const x of [-14.85,-6.62,3.03,13.90]) {
    const z=9.67;box(g,x,1.48,z,.48,2.96,.46,conc);
    box(g,x,.66,z,.489,.66,.47,amber);
    box(g,x,.82,z,.494,.09,.474,black);
    box(g,x,.59,z,.494,.09,.474,black);
    box(g,x,2.85,z,.87,.20,.84,conc);
  }
  // Garage girders, services, numbered columns, and practical strip fixtures.
  for(const x of [-13,-6.8,.1,6.8,13.2]) {
    box(g,x,2.95,2.14,.23,.29,15.8,iron);
    box(g,x,3.06,2.14,.39,.05,15.8,galv);
  }
  for(let i=0;i<4;i++)rod(g,[-15,2.72+i*.055,8.87+i*.15],[14.83,2.72+i*.055,8.87+i*.15],i===0?.09:.052,[red,iron,copper,blue][i]);
  for(const x of [-10.55,-3.7,3.8,10.65]){
    box(g,x,2.82,7.4,2.0,.14,.33,char);box(g,x,2.735,7.4,1.9,.035,.24,warmLamp);
    box(g,x,2.86,.5,1.85,.10,.24,iron);box(g,x,2.80,.5,1.77,.028,.21,coldLamp);
  }
  for(const y of [3.45,6.9,10.35]){
    const ceil=y+3.14;
    for(const x of [-10.61,10.61]){pillar(x,4.29,y,ceil,.22);pillar(x,-4.6,y,ceil,.34);}
    for(const x of [-5.1,4.38])pillar(x,-4.61,y,ceil,.28);
    for(let j=0;j<9;j++){
      const x=-9.6+j*2.4;
      box(g,x,y+.53,-4.82,2.366,1.06,.16,wallM);
      box(g,x,y+2.92,-4.82,2.366,.44,.16,wallM);
      box(g,x,y+1.91,-4.83,2.36,1.65,.090,darkglass);
      box(g,x,y+1.04,-4.72,2.4,.069,.22,zinc);
      box(g,x+1.162,y+1.91,-4.75,.073,1.7,.14,iron);
      box(g,x,y+2.37,-4.75,2.38,.033,.14,iron);
      // Vertical blinds behind the darker perimeter glazing.
      if((j+Math.round(y))%3===0)for(let k=0;k<7;k++)box(g,x,y+1.52+k*.17,-4.75,2.23,.045,.07,clad);
    }
    for(let i=0;i<4;i++){
      const z=-3.63+i*2.34;
      box(g,-10.765,y+.61,z,.16,1.22,2.31,wallM);
      box(g,-10.765,y+2.94,z,.16,.39,2.31,clad);
      box(g,-10.79,y+1.99,z,.06,1.5,2.30,darkglass);
      box(g,-10.81,y+1.95,z-1.115,.12,1.6,.074,iron);
      box(g,-10.83,y+1.24,z,.2,.07,2.31,galv);
    }
    // Exposed risers and a suspended cable ladder at the sawn right face.
    for(const [i,m] of [red,blue,copper,galv,black].entries()){
      const z=-1.61+i*.202;
      rod(g,[10.79,y+.035,z],[10.79,ceil,z],i===0?.112:.057,m);
      for(const yy of [.43,2.35]){const ring=cyl(g,10.79,y+yy,z,i===0?.137:.077,.078,bolts);ring.castShadow=false;}
    }
    for(let i=0;i<4;i++) {
      const z=-.67+i*.103; 
      tube(g,[[10.72,y+.2,z],[10.72,y+2.34,z],[10.68,y+2.70,z+.14],[10.57,y+2.78,z+.5],[10.52,y+2.8,2.55]],.024,black);
    }
    for(let j=0;j<8;j++)box(g,10.52,y+2.71,-2.8+j*.78,.40,.033,.055,galv);
    // Flanged rectangular supply duct, folded seams, hangers and inspection labels.
    box(g,9.99,y+2.89,-.15,.57,.34,7.26,zinc);
    for(let z=-3.6;z<3.49;z+=.88){
      box(g,9.99,y+2.89,z,.606,.373,.038,galv);
      rod(g,[9.65,y+2.70,z],[9.65,ceil,z],.012,bolts);
    }
    box(g,9.99,y+2.89,3.49,.51,.27,.012,black);
    for(let j=0;j<5;j++)box(g,9.77+j*.105,y+2.89,3.507,.012,.235,.027,galv);
    for(const x of [-7.6,-3.65,3.25,7.34]){
      box(g,x,ceil-.063,2.3,2.31,.10,.32,iron);
      box(g,x,ceil-.127,2.3,2.18,.032,.23,(y===6.9&&x>0)?warmLamp:coldLamp);
    }
    // Visible soffit conduit down the circulation gallery.
    for(const xx of [-8.5,-4.3,3.35,7.4])box(g,xx,ceil-.08,1.91,.05,.17,4.26,clad);
  }
  // The rear elevation has continuous ribbon windows and ventilated rainscreen spandrels.
  for(let k=0;k<4;k++){
    const y=k*3.45;box(g,0,y+.53,-4.96,21.64,1.05,.22,clad);
    for(let j=0;j<16;j++)box(g,-10.2+j*1.36,y+.55,-5.085,.019,1.04,.02,black);
    for(let j=0;j<4;j++)box(g,0,y+.21+j*.18,-5.081,21.54,.019,.016,iron);
  }
  box(g,0,1.57,-4.86,30.15,3.15,.22,conc);
  for(let z=-4.6;z<4.3;z+=1.7)box(g,-10.93,8.64,z,.24,10.3,.087,galv);
  const cross=lit(0xa8e5eb,1.7);
  box(g,-11.04,11.83,-2.64,.14,1.45,.44,cross);box(g,-11.04,11.83,-2.64,.14,.44,1.45,cross);
  const large=lettering('INPATIENT   /   EMERGENCY','#dce7e7','#34464e',69);
  panel(g,-2.65,11.04,-5.087,7.55,1.12,large,Math.PI);

  // A shallow cantilever and a suspended, internally illuminated ER sign.
  const canopy=mat(0x4b5b66,.35,.62);
  box(g,-6.02,6.26,5.08,8.57,.23,1.31,canopy);
  box(g,-6.02,6.41,5.08,8.68,.055,1.4,galv);
  box(g,-6.03,6.18,5.72,8.64,.17,.14,char);
  box(g,-6.03,6.078,5.74,8.59,.035,.09,lit(0xe63e34,1.15));
  const er=texture(1024,128,(c,w,h)=>{
    c.fillStyle='#441c23';c.fillRect(0,0,w,h);c.fillStyle='#ea503e';c.fillRect(0,0,150,h);
    c.fillStyle='#fff4e1';c.fillRect(61,23,30,82);c.fillRect(35,50,82,28);
    c.font='600 85px Helvetica Neue, Arial, sans-serif';c.textBaseline='middle';c.fillText('EMERGENCY',183,70);
  });
  box(g,-6.2,5.827,5.61,5.44,.59,.18,char);
  panel(g,-6.2,5.834,5.718,5.38,.575,er,0,1.35);
  for(let x=-9.65;x<-1.8;x+=1.92) {
    rod(g,[x,6.56,4.26],[x,6.42,5.56],.026,bolts);
    box(g,x,6.123,5.09,.54,.032,.36,coldLamp);
  }
  buildGarage(g);
  return {root:g, materials:{iron,zinc,char,galv,bolts,clad,redLamp,rimLamp,black,ivory,amber,conc,seam,copper,red}};
}
