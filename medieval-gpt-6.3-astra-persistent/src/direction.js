import {leadHorse,bridleRoad,lanePosition,escort} from './tracks.js';
// Optional director's cut. Cuts fall on the bar lines in the score.
// Each pose is aim x/y/z, azimuth, elevation and subject distance in metres.
// The optional last array holds a focal length in mm, f-number and focus
// offsets in metres at the start and end of a take. On portrait takes
// a named performer supplies the final focus mark during playback.
import {mix,mod,smooth,loop} from './math.js';
export const takes=[
 [0,'The last watch',[0,21,0,.52,-.109,78],[0,18.96,1.49,.726,-.077,68.55],[19.9,3.5,-9]],
 [5,'Through the firelight',[35.42,5.928,35.83,.698,-.083,12.525],[35.12,5.492,35.17,.479,-.02,10.601],[23,2.4,-.54]],
 [7.5,'On the causeway',[-43.5,3.359,4.79,.441,.142,14.13],[-42,3.386,11.321,.485,.103,13.5],[33,2.8,3.5,1.84]],
 [10,'The gate',[24.16,10.809,15.591,.681,-.214,22.05],[23.864,10.289,15.263,.79,-.163,17.537],[25,2.4]],
 [12.5,'The burning tower',[27.179,6.736,20.573,-1.277,-.084,4.516],[27.37,6.975,20.065,-1.108,.019,4.137],[28,2.44,14.72,1.354]],
 [15,'Within the walls',[2.631,8.907,5.706,1.593,.049,8.575],[-1.986,9.01,5.431,1.489,.066,8.241],[25,2.35,-.85]],
 [17.5,'At the gate',[25.65,8.911,13.36,.681,.074,3.277],[25.678,9.045,13.36,1.256,.174,1.719],[39,2.37,-.107,-.022,'knight']],
 [20,'Spiral stairs',[-12.694,16.972,16.454,-.746,.932,2.231],[-11.59,19.349,17.814,1.247,.779,2.139],[21.3,2.24,-.104,-.018]],
 [22.5,'War council',[-4.77,14.391,14.965,-.414,.162,5.08],[-4.244,14.281,14.795,-.208,.103,4.471],[26,2.53,-1.24,.151]],
 [25,'The order',[-4.053,13.894,15.103,.947,.232,1.607],[-4.227,13.873,15.161,1.167,.158,1.459],[66,2.98,-.04,-.018]],
 [26.25,'The king’s decision',[-4.275,14.387,14.684,.643,-.132,1.588],[-4.239,14.462,14.479,.393,-.053,1.44],[52,2.37,-.046,-.048,'king']],
 [27.5,'Salt and bread',[9.092,14.17,15.804,1.48,.086,4.465],[6.308,14.009,15.692,1.283,.154,5.943],[33,2.87,-1.61,-.483]],
 [30,'The lower fire',[-5.174,8.717,14.636,.685,.275,3.247],[-4.999,8.682,14.588,.382,.083,2.372],[39,2.43,-.16,.059]],
 [32.5,'Iron and oak',[4.105,8.851,16.323,-.531,.078,2.837],[4.094,8.727,16.473,-1.083,.036,1.796],[37,2.41,.082,.091]],
 [35,'Restless horses',[10.836,8.872,16.678,.449,.113,3.104],[10.806,9.151,16.493,.653,.109,2.581],[34,2.57,-1.023,.163]],
 [37.5,'Undercroft',[3.756,2.823,15.474,-.083,.103,2.483],[3.781,2.886,15.52,.08,-.093,1.719],[45,2.13,-.356,.045]],
 [40,'Under the moat',[-.093,-4.615,20.624,.02,.067,11.992],[.075,-4.604,24.519,-.043,.029,5.354],[43.5,2.15,-.214,-.08]],
 [42.5,'The vigil',[3.064,22.515,-3.988,-.118,-.226,4.817],[3.107,23.801,-4.746,.07,-.132,4.848],[15.68,2.57,-3.238,-.484]],
 [44.6875,'The alarm',[0,31.309,2.237,-.304,.062,7.074],[0,30.871,1.687,.167,.122,12.237],[32,2.07]],
 [46.875,'The last quiet room',[-5.102,21.719,-2.202,.668,.074,2.932],[-5.574,21.851,-1.969,.09,.056,1.383],[43,2.71,-.312,-.061]],
 [48.75,'North wall',[-5,19.885,-3,3.44,.192,92],[.4,19.067,-4.36,2.768,-.012,83],[25,2.84,-10]],
 [52.5,'The column',[0,3.031,0,.118,.337,6.807],[0,3.137,0,.423,.232,5.783],[31,2.67,-.135]],
 [54.375,'The outrider',[.365,3.351,0,.727,-.153,3.292],[.236,3.621,0,.567,-.076,2.387],[37,4.46,-.064,.012]],
 [57.5,'From the field',[-40.32,3.702,29.627,.087,.119,7.29],[-39.384,4.251,29.015,-.113,.084,8.116],[25.8,2.91,-.366,.013]],
 [60,'The storm',[-2,15,2,-.918,.254,99],[0,17,0,-.418,.178,89],[24,2.94,-8]],
 [63.75,'The casting arm',[52.964,5.924,14.061,.582,.039,10.811],[53.736,6.903,14.268,.89,-.031,10.476],[25.5,2.9,-1.881,-.47]],
 [65.3125,'The watchman',[27.054,21.343,10.651,.341,.024,2.103],[27.165,21.443,10.652,.099,.411,1.416],[46.5,2.82,-.094,.124,'watchman']],
 [67.5,'When stone gives way',[16.612,19.171,17.377,.35,.172,26.485],[22.094,18.431,19.347,.931,.061,19.864],[32,2.75,-.485]],
 [72.5,'The moat',[1.617,2.549,25.741,1.052,-.071,10.454],[1.617,1.584,25.742,1.783,-.117,7.489],[28,2.56,-.11]],
 [76.25,'Last light',[0,18.38,0,.144,.004,84],[0,21,0,.52,-.109,78],[19.9,3.5,-9]]
];
export function glass(t){
 t=mod(t,loop);
 const j=takes.findLastIndex(k=>t>=k[0]),[start,,,,lens]=takes[j];
 const u=(t-start)/((takes[j+1]?.[0]??loop)-start);
 const [focal=0,stop=0,a=0,b=a,subject]=lens||[];
 return [focal,stop,mix(a,b,smooth(.06,.93,u)),subject];
}
export function tour(t) {
 t=mod(t,loop);
 let j=takes.findLastIndex(k=>t>=k[0]);
 let [start,title,a,b]=takes[j],length=(takes[j+1]?.[0]??loop)-start;
 let u=(t-start)/length;
 let k=j===0||j===takes.length-1?smooth(0,1,u):mix(u,smooth(0,1,u),.32);
 const pose=a.map((v,i)=>mix(v,b[i],k));
 if(title==='Spiral stairs'){
   // Arc above the messenger's outside shoulder, leaving the flame
   // beside his face as he turns around the central newel.
   const arc=4*u*(1-u);
   pose[0]-=.416*arc;
   pose[2]+=.264*arc;
 }
 if(title==='The outrider')return escort(t,pose);
 if(title==='The column'){
   const theta=bridleRoad.angle(leadHorse-Math.PI*t/20);
   const [x,z]=lanePosition(theta,2.681);
   pose[0]=x;pose[2]=z;
   pose[3]+=theta+Math.PI;
 }
 if(title==='The casting arm'){
   const lift=smooth(64.401,65.618,t);
   // Crane with the stone through the first three quarters of a second.
   pose[0]-=3.448*lift;
   pose[1]+=15.797*lift;
   pose[2]+=.712*lift;
   pose[3]+=.091*lift;
   pose[4]-=.632*lift;
   pose[5]+=14.387*lift;
 }
 if(title==='From the field'){
   const lift=smooth(59.108,60.116,t);
   pose[0]+=9.648*lift;
   pose[1]+=21.361*lift;
   pose[2]-=5.478*lift;
   pose[3]-=.298*lift;
   pose[4]-=.167*lift;
   pose[5]+=18.231*lift;
 }
 // A short damped pressure pulse reaches the camera just after the
 // gun and breach. Offset the aim and camera together, in the local
 // frame of the lens. The free camera and the other takes stay steady.
 if(title==='From the field'||title==='When stone gives way'){
   const mortar=title==='From the field';
   const d=t-(mortar?59.151:69.214);
   if(d>0&&d<.673){
    const gain=(mortar?.0091:.0073)*Math.exp(-7.78*d)*smooth(0,.019,d)*(1-smooth(.47,.673,d));
    const pitch=gain*(Math.sin(57*d)+.339*Math.sin(136*d+.912));
    const yaw=gain*(.69*Math.sin(42*d-.64)+.287*Math.sin(111*d));
    pose[0]+=pose[5]*yaw*Math.cos(pose[3]);
    pose[1]+=pose[5]*pitch;
    pose[2]-=pose[5]*yaw*Math.sin(pose[3]);
    pose[5]+=.082*(mortar?1:.77)*Math.sin(d*29)*gain/.0091;
   }
 }
 return pose;
}
