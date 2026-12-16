// Along-track film of water shared by the asphalt, the tyres ejecting
// droplets, the slower suspended mist and the sound-design pass.
import {smooth} from './math.js';
export function waterFilm(x,z){
 const sin=Math.sin;
 const xy=x+.37*z;
 const h=.48+.29*sin(.271*xy+.54)+.157*sin(.69*x+.87*z)+.195*sin(x*.091-.9*z)
      +.114*sin(x*1.752+2.86*z)+.078*sin(x*3.41+.92*z);
 return smooth(.21,.77,h);
}
export const filmGLSL=`
float waterFilm(vec2 p) {
  float x=p.x,z=p.y;
  float xy=x+.37*z;
  float h=.48+.29*sin(.271*xy+.54)+.157*sin(.69*x+.87*z)+.195*sin(x*.091-.9*z)
      +.114*sin(x*1.752+2.86*z)+.078*sin(x*3.41+.92*z);
  return smoothstep(.21,.77,h);
}`;
