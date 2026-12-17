// What the camera sees where the falling brands break up. A little fuel
// can linger on a ledge. It cannot hang on a vertical face or burn in water.
import {M} from './mesh.js';
import {smooth} from './math.js';

export function residue(event,age){
 const [nx,ny,nz]=event.normal;
 const roof=event.surface===M.slate;
 const wet=event.surface===M.water;
 const iron=event.surface===M.iron;
 const ledge=smooth(.07,.83,ny);
 const life=wet?0:iron?.28:roof?1.46+.73*ledge:.32+1.17*ledge;
 const heat=age>=0&&age<life?1-smooth(.084,life,age):0;
 const [x,y,z]=event.to;
 const slip=roof?.49*Math.min(life,Math.max(0,age))**2:0;
 const lift=.117+ny*slip;
 return {
  x:x+nx*lift,y:y+ny*lift-slip,z:z+nz*lift,heat,
  soot:roof?.81:iron?.22:.49,
  size:(.873+.798*event.power)*Math.sqrt(heat),
  dust:wet?.196:iron?.149:roof?.248:.357
 };
}
