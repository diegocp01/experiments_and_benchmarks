import * as T from './vendor/three.module.min.js';
import {box,rod,batch,standard} from './modeling.js';

// A guided transport skid supports the frame until the tires carry its weight.
const skid=new T.Group(),base=standard(0x414f51,.64,.47), shoe=standard(0xb29253,.35,.55),pin=standard(0x9aaba9,.71,.36);
for(const z of [-.37,.37]){
  box(skid,base,0,.062,z,2.30,.10,.092);
  for(const x of [-.70,.70]){
    box(skid,base,x,.130,z,.118,.12,.13);
    rod(skid,pin,[x,.13,z],[x,.261,z],.040);
    box(skid,shoe,x,.263,z,.225,.045,.133);
  }
  for(const x of [-1.12,1.12])box(skid,shoe,x,.071,z,.08,.093,.095);
}
for(const x of [-.86,.86])box(skid,base,x,.081,0,.13,.074,.80);
batch(skid);
export const makeSkid=()=>skid.clone();
