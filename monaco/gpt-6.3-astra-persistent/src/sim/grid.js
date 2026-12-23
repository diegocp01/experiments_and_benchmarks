import { GRID } from '../car/teams.js';
import { clamp, G, MASS, R, WB } from './path.js';
import { chooseGear, engineRPM } from './vehicle.js';

// Fictional drivers. Skill, aggression, precision, risk tolerance and reaction
// time are independent; the quickest qualifier may not be the best defender.
const drivers = [
  ['Luca Vieri', .98,.64,.98,.67,.155], ['Mika Voss', .95,.77,.93,.81,.146],
  ['Elio Maris', .91,.48,.89,.54,.181], ['Alex Moreau', .97,.76,.95,.72,.164],
  ['Felix Hahn', .94,.94,.86,.91,.137], ['Diego Solari', .89,.74,.91,.70,.164],
  ['Noah Serrano', .88,.66,.87,.66,.181], ['Akira Matsuda', .90,.41,.95,.49,.153],
  ['Rui Mendes', .85,.85,.78,.80,.175], ['Andrea Ricci', .82,.72,.83,.67,.182],
  ['Samira Bell', .86,.62,.92,.58,.173], ['Lucas Mora', .83,.57,.85,.61,.193],
  ['Ren Abe', .82,.86,.77,.82,.164], ['Marc Villiers', .79,.65,.80,.69,.216],
  ['Max Adler', .81,.54,.89,.46,.184], ['João Mota', .77,.72,.71,.76,.197],
  ['Leo Bianchi', .75,.77,.82,.70,.221], ['Ian Shaw', .74,.48,.88,.55,.228],
  ['Kaito Mori', .77,.81,.73,.78,.201], ['Nina Alves', .73,.63,.82,.62,.195],
  ['Theo Brandt', .70,.78,.66,.84,.218], ['Dario Costa', .71,.58,.79,.69,.221],
];

// Existing stints at the opening of the race. Mendes and Bianchi are
// nursing older rubber while Ricci and Shaw have just changed their tyres.
const stint={8:.27,9:.045,16:.27,17:.045};

export function makeCar(id,s,d,v,path,seed) {
  const [name,skill,aggression,precision,risk,reaction]=drivers[id], gear=chooseGear(v);
  const wheels=Array.from({length:4},(_,i)=>({
    spin:id*1.31,omega:v/R,steer:0,travel:0,temp:92+((id+i)%5),brakeTemp:i<2?510:450,
    wear:stint[id]??(.045+.01*((id*3)%8)), lock:0, puncture:false,damage:0, load:MASS*G*.25,
    fx:0,fy:0,slip:0,angle:0,compression:0,damping:0,ground:0,contact:true,
    camber:i<2?-.047:-.025, radius:R,grip:1,slipSpeed:0,
  }));
  const k=path.k(s), steer=clamp(Math.atan(k*WB),-.5,.5);
  const ai={state:'race',target:d,speed:v,offset:d-path.line(s),side:0,
    hold:0,pressure:0,duel:false,concede:0,wait:0,caution:0,charge:0,rival:-1,apex:0,route:0,edge:0,rejoin:0,safeD:0,error:0,lapse:0,following:-1,avoid:0,
    obstacle:-1,attack:-1,cooldown:0,traffic:100,left:0,right:0,split:0,laneSide:0,spine:1};
  return {
    ...GRID[id],name,skill,aggression,precision,risk,reaction,flag:'green',
    openingEnergy:id>=18?'push':id===3||id===4?'exit':'save',
    rng:(Math.imul(id+51,1234567)+seed*88753)>>>0, ai, wheels,
    s,d,v,yaw:path.yaw(s),steer,throttle:.75,brake:0,gear,rpm:engineRPM(v,gear),
    battery:.74+(id%6)*.045,deploy:0,ax:0,ay:k*v*v,roll:0,pitch:0,ride:0,lap:1,
    pos:id+1,gapAhead:0,gapBehind:0,delta:0,brakeBias:.565,
    damage:0,wing:0,suspension:0,damageSide:1,body:0,finish:null,finishLap:0,
    vz:0,yawRate:k*v,shiftCut:0,gearDelay:0,deploying:false,activeAero:0,
    drag:0,downforce:0,frontBalance:.455,draft:0,dirty:0,scrub:0,
    impact:0,kerb:0,sparks:0,brakeLights:false,contacts:[],wallTimer:0,sideContact:0,
    longLoad:0,latLoad:0,fuel:5.1,harvest:0,regen:0,boost:false,
    oldS:s,sdot:v,ddot:0,lock:0,wall:0,wheelspin:0,forceX:0,forceY:0,
    lineSpeed:v,alongside:-1,overlap:0,
    _wallPeak:0,_wallSide:0,_contactPeak:0,_opponent:-1,_panic:0,_shift:0,_slide:0,_classified:false,_hold:0,_gas:0,_brake:0,_motor:0,_tc:true,_abs:true,_auto:true,_input:0,
    _power:0,_brakes:0,_steer:steer,_intent:0,_delay:0,
  };
}
