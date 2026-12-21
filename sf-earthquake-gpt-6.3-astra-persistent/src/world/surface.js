import {grade} from './grade.js';
import {relief} from './heights.js';

const field=new Uint8Array(145*506);
const deltas=atob(relief);
for(let i=0,p=0,h=0;i<deltas.length;){
  const d=deltas.charCodeAt(i++);
  if(d){h=(h+d)&255;field[p++]=h;}
  else {const n=deltas.charCodeAt(i++);field.fill(h,p,p+n);p+=n;}
}

// Return metres above the same MHHW datum as the suspension bridge.
// The water sentinel (-7) lets the fluid solver win on open spans.
// The detailed NOAA seafloor affects underwater rendering separately.
export function shoreHeight(x,z){
  if(x< -144||x>144||z< -1776||z>432||(z> -1248&&z< -48))return -7;
  const u=(x+144)*.5, v=z< -48?(z+1776)*.5:265+(z+48)*.5;
  const ix=Math.min(143,u|0),iz=Math.min(z< -48?263:504,v|0);
  const j=iz*145+ix;
  const ax=u-ix,az=v-iz;
  const a=field[j]*(1-ax)+field[j+1]*ax;
  const b=field[j+145]*(1-ax)+field[j+146]*ax;
  return (a+(b-a)*az)*.5-7+grade(x,z);
}
