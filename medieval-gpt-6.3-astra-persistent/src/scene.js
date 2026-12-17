import {closeKeep} from './holds.js';
import {valley} from './valley.js';
import {World} from './world.js';
import {terrain} from './terrain.js';
import {fortress} from './fortress.js';
import {interiors} from './interiors.js';
import {field} from './field.js';
import {resolveSurfaces} from './surfaces-hit.js';

export function buildWorld(){
 const w=new World();
 terrain(w);
 fortress(w);
 interiors(w);
 field(w);
 closeKeep(w);
 valley(w);
 w.g.flush();
 resolveSurfaces(w);
 return w;
}
