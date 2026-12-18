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

// A level can see the neighbouring chamber through its vaulted doorway.
// Work in world space and grow the opening by the projection of each
// performer's bounds, so an arm reaching through a door is never cropped.
export function chamber(x,y,z){
 if(z>9.63&&z<19.86&&x>-14.39&&x<14.25&&y>1.17&&y<19.784){
  if(x< -9.58)return 6;
  if(y<7.38)return 5;
  return y<12.67?(x<1.07?2:x<7.4?3:4):(x<1.07?0:1);
 }
 if(y>20.35&&y<28.36&&z> -6.47&&z<.967&&x> -7.669&&x<7.818)return x< -1.268?7:8;
 if(y< -1.764&&y> -6.371&&z>15.3&&z<42.633&&x> -25.2&&x<25.2)return 9;
 return -1;
}
// The open stairwell continues through the roof. A camera above its rim
// still sees the rooms below, but the guards and lamps on the roof stay
// outside. Do not change the indoor lighting or the camera's collision box.
export function observerChamber(x,y,z){
 if(y>=19.784&&y<25&&x> -14.58&&x< -9.04&&z>13.94&&z<19.92)return 6;
 return chamber(x,y,z);
}
function portal(eye,x,y,z,r,bound,top){
 const a=bound-eye.x,b=x-eye.x;
 if(Math.abs(b)<r||Math.abs(x-bound)<r||a*b<=0||Math.abs(a)>=Math.abs(b))return true;
 const t=a/b;
 const margin=r*t*(1+Math.abs((z-eye.z)/b))+.156;
 return Math.abs(eye.z+t*(z-eye.z)-14.849)<1.556+margin&&eye.y+t*(y-eye.y)<top+margin;
}
export function shareRoom(observer,eye,place,p,horse){
 if(observer===place)return true;
 if(observer<0)return place<0||place===6||place===9;
 if(place<0)return observer===6||observer===9;
 if(observer===6||place===6)return observer<7&&place<7;
 if(observer>4||place>4)return false;
 if((observer<2)!==(place<2))return false;
 const [x,y,z]=p,r=horse?1.886:1.057;
 if(observer<2||observer===2||place===2){
  if(!portal(eye,x,y+.931,z,r,1.07,observer<2?16.756:11.315))return false;
 }
 return (observer!==4&&place!==4)||portal(eye,x,y+.931,z,r,7.4,11.315);
}


// Static furnishings never leave their storey. Keep the shell, staircase
// and all the casters in the depth passes, including the far side of a door.
// From the stair or its open landing the camera can see into every floor.
export function canSeeArea(observer,area){
 if(observer===6||observer===9)return true;
 switch(area){
  case 'hall furnishings':return observer===0||observer===1;
  case 'workshops':return observer>=2&&observer<=4;
  case 'undercroft':return observer===5;
  case 'under the moat':return observer<0||observer===5;
  case 'upper chambers':return observer<0||observer===7||observer===8;
  case 'south curtain and abbey tracery':return true;
  case 'donjon and spires':return observer<0||observer===7||observer===8;
  case 'vaults and stairs':return observer<=5;
  default:return observer<0;
 }
}

