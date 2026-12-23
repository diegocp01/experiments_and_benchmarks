// Pit coordinates are the timing straight's station, its right-hand
// offset and elevation above the apron. The road climbs beside this table.
import {sample} from '../../track.js';
import {GRID} from '../../car/teams.js';
import {vec,yaw} from '../mesh.js';

export const APRON=3.61,ENTRY=-240,EXIT=48,FAST=36.94,LANE_L=34.78,LANE_R=39.10;
export const BACK=20.27,FRONT=29.36,MEZZ=3.103,CLUB=5.763;
export const point=(s,d,h=0)=>{
  const a=sample(s);
  return vec(a.x+d*a.rx,APRON+h,a.z+d*a.rz);
};
export const facing=(s,side=0)=>yaw(sample(s))-side*Math.PI/2;
export const TEAMS=[17,14,13,12,9,5,4,2,1,3,0].map((id,i)=>{
  const team=GRID[id],cars=GRID.filter(c=>c.team===team.team);
  const start=-231+21.45*i,end=start+21.45;
  return {...team,cars,i,start,end,s:(start+end)*.5};
});
export function cameraSide(camera,s){
  const a=sample(s),dx=camera.position.x-a.x,dz=camera.position.z-a.z;
  return dx*a.rx+dz*a.rz;
}
