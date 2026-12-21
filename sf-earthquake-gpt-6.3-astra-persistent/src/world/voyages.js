import {rng} from '../math.js';

// Local tracks are defined once so the renderer and the offline clearance
// checks use the same headings, speeds and centres.
export function voyages(){
  const list=[],rand=rng(10488);
  const add=(type,x,z,angle,speed,scale,tint=0)=>list.push({type,x,z,angle,speed,scale,tint});
  add('ferry',-1917,-911,.39,10.1,1.12);
  add('ferry',-667,-1234,3.147,9.4,.89);
  add('ferry',-2820,384,-.26,6.6,1);
  add('motor',-284,-606,2.64,8.62,.9);
  add('motor',717,-840,-.098,7.7,1.23);
  add('motor',-884,105,3.6,6.7,1);
  add('motor',845,-804,3.16,8.72,.82);
  for(let j=0;j<29;j++){
    const near=j<3,west=j%4===0;
    const x=(west?1:-1)*((near?301:708)+rand()*(near?553:2020));
    const z=-189-rand()*909;
    const c=[0xe6e4d4,0xe8e8df,0xedd7b0,0xd8d7d4,0xc59d74,0xebe7e3][j%6];
    add('sail',x,z,west?.31-rand()*.72:2.82+rand()*.7,1.1+rand()*1.87,.66+rand()*.76,c);
  }
  return list;
}
