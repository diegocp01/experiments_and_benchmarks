// Interior camera booms collapse before they cross the room perimeter.
import {cos,sin,abs,min,max} from './math.js';
export const rooms=[
 [-9.65,12.67,10.101, .89,18.91,19.79],
 [1.21,12.67,10.101, 14,18.91,19.79],
 [-9.65,7.39,10.101, .89,11.992,19.79],
 [1.21,7.39,10.101, 7.151,11.992,19.79],
 [7.574,7.39,10.101, 14,11.992,19.79],
 [-9.65,1.295,10.101, 14,6.701,19.79],
 [-14.263,1.165,14.277, -9.65,19.69,19.78],
 [-7.43,20.458,-6.34, -.62,27.881,.912],
 [-.62,20.458,-6.34, 7.72,27.881,.912],
 [-24,-5.919,38.33, 24,-2.055,42.67],
 [-1.424,-5.919,17.011, 2.201,-2.055,38.36],
 [-9.442,-5.919,15.365, 1.39,-2.055,18.28]
];
export function roomAt([x,y,z]){
 return rooms.find(([X,Y,Z,u,v,w])=>x>X&&x<u&&y>Y&&y<v&&z>Z&&z<w);
}
export function reach([x,y,z,a,b,r],room){
 if(!room)return r;
 const direction=[cos(b)*sin(a),sin(b),cos(b)*cos(a)];
 const point=[x,y,z];
 for(let i=0;i<3;i++){
  const d=direction[i];
  if(abs(d)<.0001)continue;
  const gap=room[i+(d>0?3:0)]-point[i];
  r=min(r,(abs(gap)-.247)/abs(d));
 }
 return max(.23,r);
}
