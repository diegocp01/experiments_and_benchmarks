export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const mix=(a,b,k)=>a+(b-a)*k
export const move=(a,b,k)=>a+clamp(b-a,-k,k)
export function smooth(a,b,x){let u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
export function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
export const PI=Math.PI,TAU=PI*2
export const angle=a=>a-TAU*Math.round(a/TAU)
// Level datum is mean higher high water. The crown ordinates on the
// District elevation sheet are 268.70 ft at midspan, 248.08 at the towers.
export const height=s=>{
 const d=Math.abs(s-640)
 if(d<640)return 80.1624-6.284976*(d/640)**2
 if(d<983){let u=(d-640)/343;return 73.877424-6.73671*u-2.40729*u*u}
 let v=Math.min(368,d-983)
 return 64.733424-.033677*v-.000035*v*v
}
export const STEP=1280/84, FIRST=-45,LAST=140,SAFE=1700,N=LAST-FIRST
export const ground=s=>Math.floor(s/STEP)-FIRST
export const station=i=>(i+FIRST)*STEP
