import * as T from 'three';
import {firstRow,lastRow} from '../stations.js';
import { seatTrim, lapBelt } from './trim.js';
import { Parts } from './meshes.js';
import { seatFabrics } from './textiles.js';
import { seatPiping } from './needlework.js';
import { trayTable, tableHardware, serviceTray } from './table.js';
import { teaService } from './drink.js';

export const seatX=[-1.511,-1.015,-.519,.519,1.015,1.511], seatZ=-6.292, pitch=.792;
export const seatAt=(row,col)=>[seatX[col],0,seatZ+pitch*row];
const rim=0xd5d8e2, textile=0x3b5069, head=0xf0f5ff;

function seat(m,detail=false,open=false) {
  const p=new Parts();
  p.detail=detail;
  // The tops of the seat shells stay visible even several rows away.
  // Preserve their rounded silhouettes as the detailing falls away.
  p.box(m.patterned,rim,0,.348,.139,.449,.826,.071,.033,.136,0,0,4.8,8.5);
  p.box(m.fabric,textile,0,.343,.086,.431,.802,.086,.039,.136,0,0,5.1,8.6);
  p.box(m.patterned,head,0,.67,.096,.434,.243,.118,.055,.138,0,0,4,2.6);
  for(const dir of [-1,1])p.box(m.patterned,head,dir*.195,.65,.076,.056,.231,.103,.027,.145,-dir*.205,0,.91,2.47);
  p.simple=!detail;
  p.box(m.fabric,textile,0,-.054,-.158,.438,.104,.459,.036,-.067,0,0,5,5,.78);
  p.box(m.mould,0x26292d,0,-.124,-.158,.413,.047,.414);
  p.box(m.mould,0x9c9c98,0,.347,.171,.414,.747,.047,.023,.136);
  p.box(m.mould,0x242c35,0,.176,.182,.372,.166,.024,.01,.136);
  if(detail)seatPiping(p,m);
  for(const dir of [-1,1]) {
    if(detail) {
      p.box(m.fabric,0x263851,dir*.184,.272,.04,.073,.482,.083,.033,.134,0,0,1.5,6.3);
      p.box(m.mould,0x44464b,dir*.17,-.308,-.125,.031,.414,.07,.012,.151);
      p.box(m.mould,0x64666b,dir*.17,-.49,-.122,.039,.043,.369,.016);
    }
  }
  trayTable(p,m,open,detail);
  p.box(m.mould,0x404b56,0,.585,.221,.356,.185,.025,.012,.136);
  return p;
}

function arm(m,simple=false) {
  const p=new Parts(simple);
  p.box(m.mould,0x6e7278,0,.089,.054,.032,.23,.063,.014,.19);
  p.box(m.mould,0x696e75,0,.161,-.124,.049,.056,.47,.021);
  p.box(m.leather,0x222b3a,0,.201,-.124,.055,.048,.477,.021,0,0,0,1,2.6);
  p.box(m.mould,0x252c37,0,.169,-.358,.035,.02,.013,.004);
  return p;
}

export function buildSeats(root,m) {
  // Every solid seat part is closed. Back-face culling matters in a packed
  // cabin where dozens of overlapping seat shells can share a single pixel.
  const solid=Object.fromEntries(Object.entries(m).map(([name,material])=>{
    const copy=material.clone();copy.side=T.FrontSide;
    return [name,copy];
  }));
  Object.assign(solid,seatFabrics());
  const near=[],far=[],arms=[];
  for(let row=firstRow;row<=lastRow;row++) {
    for(let col=0;col<6;col++) {
      if(row===-1&&col===0) continue;
      // A few centimetres of individual adjustment break the repeated
      // horizon of headrests. The open table and its glass stay level.
      const compressed=T.MathUtils.euclideanModulo(Math.sin(row*67.16+col*17.51)*9151.13,1);
      const height=.941+.059*compressed;
      const full=Math.abs(row)<=(col<3?2:1);
      (full?near:far).push([...seatAt(row,col),0,height]);
    }
    for(const side of [-1,1])for(let k=0;k<4;k++) arms.push([side*(.272+.496*k),0,seatZ+row*pitch]);
  }
  seatTrim(root,solid,near,far,seatAt(-1,0));
  tableHardware(root,solid,near,seatAt(-1,0));
  lapBelt(root,m,seatX[0],seatZ);
  seat(solid,true,true).add(root,[seatAt(-1,0)],true,'Tray table');
  seat(solid,true).add(root,near,true,'Economy seats');
  seat(solid).add(root,far,false,'Distant rows');
  arm(solid).add(root,arms.filter(a=>Math.abs(a[2]-seatZ)<2),true,'Arm rests');
  arm(solid,true).add(root,arms.filter(a=>Math.abs(a[2]-seatZ)>=2),false,'Distant arm rests');
}

export function serving(root,m) {
  const tray=serviceTray(root,seatX[0],seatZ-pitch);
  return teaService(root,m,tray);
}
