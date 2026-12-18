import {shots,bells} from './score.js';
import {moves} from './council.js';
import {lanePosition,leadHorse,bridleRoad,escort} from './tracks.js';

// A camera mark includes its own lens. The time in the fourth column is
// only for the thumbnail. Switching angles always preserves the live clock.
export const shelves=['All','Castle','Battlefield','Overviews'];
const keep=1,field=2,wide=3;
export const gallery=[
 ['home','The valley',wide,0],
 ['knight','Gate knight',keep,19.69,[25.675,9.038,13.357,1.192,.129,1.653,52,3.47,-.069]],
 ['table','War table',keep,24.52,[-4.381,14.412,14.432,-.185,.161,4.977,24.806,3.34,-.416]],
 ['mortars','Mortars',field,59.429,[-40.44,3.757,29.433,-.006,.138,6.902,28.5,2.85,-.158]],
 ['lane','Castle lane',keep,16.91,[.63,9.033,5.542,1.513,.033,8.241,26,2.45,-.74]],
 ['nave','Chapel aisle',keep,42.931,[3.052,22.579,-4.084,-.13,-.206,4.854,15.617,2.7,-1.127]],
 ['hall','Great hall',keep,29.19,[7.87,14.18,15.804,1.51,.096,5.386,33,2.93,-1.375]],
 ['cavalry','Mounted knights',field,54.973,[0,3.009,0,.286,.572,6.007,31.97,2.938,-.08]],
 ['rider','On horseback',field,54.66,[.294,3.466,0,.625,-.134,2.726,35.4,3.27,-.115]],
 ['aerial','Above the keep',wide,36.77,[0,16,0,.79,.71,105,24,4.5,-7]],
 ['king','The king',keep,27.268,[-4.311,14.407,14.59,.495,-.036,1.56,54,2.88,-.056]],
 ['causeway','Drawbridge',field,12.19,[24.16,10.809,15.591,.681,-.214,22.05,25,2.4]],
 ['flight','In flight',field,66.732,[27.74,30.48,9.018,1.832,.134,8.994,25.4,3.48,0]],
 ['engine','Catapult',field,18.225,[52.805,6.73,13.842,.728,.097,12.93,24.827,2.77,-.89]],
 ['watchman','Tower guard',keep,15.32,[26.979,21.448,10.682,.278,.116,1.838,47,2.82,-.076]],
 ['rose','Rose window',keep,44.049,[3.108,23.821,-4.707,.088,-.152,5.204,18.237,2.8,-.36]],
 ['chart','The map',keep,25.84,[-4.138,13.933,15.119,.98,.298,1.703,56,3.29,-.08]],
 ['anvil','Blacksmith',keep,34.13,[4.097,8.784,16.393,-.888,.057,2.101,36,2.54,.062]],
 ['breach','Battlements',field,69.27,[22.094,18.431,19.347,.931,.061,19.864,32,2.75,-.485]],
 ['northwall','North face',wide,49.33,[-3,19.318,-3,3.267,.113,91,24.8,3.12,-9]],
 ['parapet','On the wall',keep,59.246,[-24.0932,14.1879,15.7163,2.39,.597,8.452,26,4.37,-2.144]],
 ['column','The infantry',field,8.821,[-42.531,3.314,8.191,.468,.103,13.901,35,2.817,2.417]],
 ['spiral','Spiral stairs',keep,21.639,[-12.251,18.509,17.576,.622,.843,2.285,20.3,2.49,-.083]],
 ['cookhouse','Kitchens',keep,31.751,[-5.131,8.726,14.554,.588,.179,2.741,37,2.7]],
 ['stud','Stables',keep,36.611,[10.847,8.907,16.751,.551,.113,3.19,32.5,2.93,.103]],
 ['moat','The moat',field,73.591,[1.617,2.013,25.741,1.391,-.11,9.57,33,2.68,-.25]],
 ['sentry','Inner gate',keep,21.333,[23.311,8.945,15.792,.897,.086,2.329,41,2.7,-.101]],
 ['belfry','Bell tower',wide,45.061,[0,31.066,2.094,.295,-.162,5.622,46,3.073,-.089]],
 ['spires','The spires',wide,71.33,[-2.4,38.475,-6.232,.871,-.119,56.8,40.93,3.98,-2.66]],
 ['burning','Burning camp',field,6.45,[35.319,5.579,35.64,.561,-.052,11.669,24,2.5,-.35]],
 ['lantern','Bedchamber',keep,47.066,[-5.201,21.736,-2.148,.323,.098,2.732,39,2.63,-.177]],
 ['prison','Dungeon',keep,39.524,[3.762,2.859,15.498,.031,-.027,1.969,42,2.28,-.02]],
 ['hearth','Open hearth',keep,31.118,[-6.441,8.466,11.317,-.427,.218,2.418,28,2.64,-.219]],
 ['escape','Escape passage',keep,8.81,[0,-4.231,28.648,-.022,.01,9.89,22,2.64,-.34]],
 ['sleep','Asleep',keep,47.89,[-6.304,21.399,.461,1.992,.371,1.026,42,2.43,-.056]],
 ['chant','Chant book',keep,43.529,[3.157,22.17,-4.306,.615,.474,1.2,28.1,3.48,-.009]],
 ['tower','Siege tower',field,49.027,[47.86,9.324,21.31,.834,-.384,14.796,22.41,2.42,-1.31]],
 ['toast','The toast',keep,30.334,[5.824,13.921,14.782,-.567,.082,1.254,40,3.33,-.132]],
 ['moon','Moonlit keep',wide,77.31,[-4.18,44.63,-9.13,.996,-.367,85,83,3.44,-1.9]],
 ['westwall','Western approach',wide,63.12,[-2,15,2,-.918,.254,99,24,2.94,-8]]
];
// A deliberate second action takes the viewer to a highlight. Use the
// resolved trajectories: the first point of contact can shorten the arc.
export function highlight(id){
 switch(id){
  case 'toast':return ['Raise cup',29.172];
  case 'belfry':return ['Ring bell',bells[7]-1.207];
  case 'spiral':return ['See runner',19.328];
  case 'parapet':
  case 'mortars':return ['See launch',shots[31].launch-1.43];
  case 'flight':return ['Follow shot',shots[31].launch-1.672];
  case 'engine':return ['See launch',shots[39].launch-1.42];
  case 'breach':return ['See impact',shots[39].land-1.49];
  case 'moat':return ['See splash',shots[43].land-1.51];
  case 'chart':
  case 'table':return ['King’s move',moves[1][0]-1.316];
  case 'watchman':return ['See alarm',shots[39].launch+.587];
  case 'tour':return ['Restart',0];
  default:return null;
 }
}
export const stills=Object.fromEntries(gallery.filter(e=>e[4]).map(([id,,,,pose])=>[id,pose]));
export function alongside(time,view="cavalry"){
 if(view==="rider")return escort(time,stills.rider);
 const theta=bridleRoad.angle(leadHorse-Math.PI*time/20);
 const [x,z]=lanePosition(theta,2.681);
 const pose=stills.cavalry.slice(0,6);
 pose[0]=x;pose[2]=z;pose[3]+=theta+Math.PI;
 return pose;
}
