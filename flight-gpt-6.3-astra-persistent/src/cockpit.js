import {caution} from './deck/signals.js';
import {surfaces} from './deck/surfaces.js';
import {deckLighting} from './deck/lighting.js';
import {compass} from './deck/chronometers.js';
import * as T from 'three';
import {group,finishes} from './deck/parts.js';
import {glareshield} from './deck/glareshield.js';
import {consolePanel,controlsPedestal} from './deck/console.js';
import {shell} from './deck/shell.js';
import {columns} from './deck/columns.js';
import {captain} from './deck/captain.js';
import {firstOfficer} from './cabin/officer.js';

export const pilot=new T.Vector3(-.53,.76,-13.04);
export function cockpit(aircraft){
  const root=group(aircraft,0,pilot.y,pilot.z);
  root.name='Flight deck';
  const mats=finishes(),textures=surfaces(mats),heading=compass(root,mats);
  const coaming=group(root,0,.004,.073),panel=group(root,0,-.004,.114);
  const mcp=glareshield(coaming,mats);
  const console=consolePanel(panel,mats);
  const throttle=group(root,0,.014,-.012);
  const pedestal=controlsPedestal(throttle,mats);
  const yokes=columns(root,mats);
  const hero=captain(root,mats);
  const systems=shell(root,mats);
  const bounce=deckLighting(root);
  const officer=firstOfficer(root,bounce.u);
  const deckLight=new T.PointLight(0xffe0be,.156,2.3,2);
  deckLight.position.set(-.46,.031,-.548);root.add(deckLight);
  return {root,mats,panel,throttle,coaming,bounce,officer,captain:hero,ready:Promise.all([bounce.ready,textures,officer.ready,hero.ready]),update(s,dt,view,camera){
    root.visible=view==='cockpit';
    if(!root.visible)return;
    bounce.update(s,camera);mcp(s);heading(s);systems(s);console.update(s);yokes(s);pedestal(s);
    hero.update(s,dt,view,camera);
    officer.update(s,dt,view,camera);
    deckLight.intensity=.145+.053*bounce.u.sunlit.value+.053*caution(s);
  }};
}
