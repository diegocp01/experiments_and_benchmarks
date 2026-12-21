import {smooth} from './form.js';

// The lens mesh, camera halo, contact light and neighbouring paint all use
// the same switch state. Replay time is the only clock.
export function indicator(a,t){
  const hazard=a.abandoned||a.damage>=.126;
  if(!hazard&&!a.signal)return 0;
  const id=a.id||0;
  const origin=hazard&&a.lastHit>0?a.lastHit:-id*.077;
  const cycle=(t-origin)*(1.319+(id%7)*.029);
  if(cycle-Math.floor(cycle)>.537)return 0;
  return hazard?2:a.signal;
}

// Alternating pairs of short flashes. Sign selects the lamp bank, the
// integer part selects the livery and the fraction carries pulse intensity.
export function lightbar(a,t){
  if(!a.emergency)return 0;
  const cycle=t*1.379+(a.id||0)*.173;
  const phase=cycle-Math.floor(cycle);
  const x=phase%0.5;
  const flash=(start,end)=>smooth(start,start+.009,x)*(1-smooth(end-.021,end,x));
  const brightness=flash(0,.142)+.826*flash(.201,.317);
  return (phase>.5?1:-1)*((a.kind==='van'?2:1)+.25*brightness);
}

export const barPower=code=>(Math.abs(code)%1)*4;
export const brakeSwitch=a=>smooth(.018,.053,a.brake||0);
