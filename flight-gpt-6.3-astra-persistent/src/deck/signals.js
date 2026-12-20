import {smooth} from '../util.js';

// Share the filament rise and decay between the lamp, its reflection on
// passing hands and trim, and the much fainter double image in the glass.
export function caution(s){
  if(!s.failed)return 0;
  const phase=(s.t-18)%1;
  const flash=smooth(0,.046,phase)*(1.-smooth(.468,.593,phase));
  return .174+.826*flash*(1.-smooth(31.5,32,s.t));
}

