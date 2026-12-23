import * as T from 'three';
import {GRID} from '../car/teams.js';
import {V,batch,clamp,smooth} from './kit.js';
import {loadGuest,duplicate,axis,trunk,legs,reach,restArm,hand,handBasis,fingerAim} from './people.js';
import {raceCap,raceSuit} from './overalls.js';
import {bottle} from './champagne.js';
import {footprints} from './ambient.js';

const {sin,cos}=Math;

function socket(parent,name) {
  const item=new T.Object3D();item.name=name;parent.add(item);return item;
}

function offer(g,palm,lift,u){
  const r=g.info.height/1.79;
  // The wrist approaches the face laterally, then extends over the head.
  const target=V(-.208-.083*lift-.027*sin(u*2.15),r*(1.117+.845*lift),.423-.252*lift);
  const along=V(.804,.035,.593),index=V(-.593,0,.804);
  const q=handBasis(g,'Right',along,index);
  const dif=g.rest.RightHandMiddle1.clone().sub(g.rest.RightHand).applyQuaternion(q);
  reach(g,'Right',target.sub(dif),V(-.941,-.36,-.18));
  hand(g,'Right',along,index,.037);
  const center=g.p.RightHandMiddle1;
  palm.position.copy(center).add(V(-.006,.0277,-.005));
  const pad=(a,y,b)=>palm.position.clone().addScaledVector(along,a).addScaledVector(index,b).add(V(0,y,0));
  for(const [f,v] of [['Index',.026],['Middle',.003],['Ring',-.019],['Pinky',-.043]]){
    fingerAim(g,'Right',f,[pad(.047,-.024,v),pad(.073,-.015,v),pad(.092,.024,v)]);
  }
  const thumb=(x,y,z)=>palm.position.clone().add(V(x,y,z));
  fingerAim(g,'Right','Thumb',[thumb(-.089,-.018,.026),thumb(-.089,.009,.062),thumb(-.053,.023,.09)]);
  return palm;
}

function wave(g,side,u,strength=1) {
  const d=side==='Right'?-1:1;
  const swing=sin(5.14*u+.33*sin(3.9*u));
  const r=g.info.height/1.79;
  const target=V(d*(.325+.128*swing*strength),r*(1.773+strength*.145+.054*cos(3.7*u)),.197+.037*cos(3.66*u));
  reach(g,side,target,V(d,-.21,-.193));
  hand(g,side,V(d*.39*swing,1,.203),V(-d,.05,.037),.104+.033*sin(8.71*u));
}

function clasp(g,side,prop,y,r) {
  const d=side==='Right'?-1:1;
  const local=(a,b,c)=>V(a,y+b,c).applyQuaternion(prop.quaternion).add(prop.position);
  const orient=(a,b,c)=>V(a,b,c).applyQuaternion(prop.quaternion);
  const basis=handBasis(g,side,orient(-d*.408,.105,1),orient(0,1,0));
  const h=side+'Hand';
  const wrist=local(d*(r+(d===1?.024:.026)),0,.024).sub(g.rest[h+'Middle1'].clone().sub(g.rest[h]).applyQuaternion(basis));
  reach(g,side,wrist,V(d*.721,-.881,-.493));
  g.setQ(h,basis,true);
  const tip=(a,ax,e=d===1?.0201:.023)=>local(d*(r+e)*cos(a),ax,(r+e)*sin(a));
  for(const [f,bend] of [['Index',.018],['Middle',-.001],['Ring',-.019],['Pinky',-.037]]){
    const k=f==='Pinky'?.78:f==='Index'?.93:1;
    const angles=d===1?[1.445,2.22,2.88]:[1.11,1.65,2.17];
    fingerAim(g,side,f,angles.map((a,i)=>tip(a*k,bend-i*.002)));
  }
  const depth=d===1?.0152:.0191;
  fingerAim(g,side,'Thumb',[tip(-.94,.029,depth),tip(-1.49,.033,depth),tip(-1.93,.022,depth)]);
}

function pour(g,prop,u,h) {
  const turn=.487*sin(2.28*u+.37*sin(2*u)),elevation=.35+.159*sin(4.91*u+.183);
  prop.position.set(-.044+.049*sin(2.03*u),h*(.665+.041*sin(2.63*u)),.219+.011*cos(u*2)+.34*Math.min(0,h-1.792));
  prop.quaternion.copy(axis(Math.PI/2-elevation,turn,.17*cos(2*u)));
  clasp(g,'Right',prop,.097,.0445);
  clasp(g,'Left',prop,.265,h<1.77?.0186:.0171);
}

export async function podiumFactory(mats) {
  const roster=await Promise.all(['driver0','driver1','driver2'].map(loadGuest));
  // Call with an entry in GRID, or {team,number,variant,style:'trophy'}.
  function podium(options={}){
    const {number,color}=options;
    const lookup=GRID.find(q=>q.number===Number(number))||GRID.find(q=>q.team===options.team)||GRID[3];
    const team={...lookup,team:options.team??lookup.team,number:number??lookup.number,color:color??lookup.color};
    const index=((options.variant??(lookup.id%3))%3+3)%3;
    const g=duplicate(roster[index],0xffffff,0);
    const root=new T.Group();root.name='Podium · '+team.team+' '+team.number;
    root.add(g.root);g.root.rotation.y=Math.PI;g.root.position.y=.0022;
    raceSuit(g,team);raceCap(g,mats,team);
    const b=batch('Celebration · magnum',mats);
    bottle(b,0,0,0,0,Math.PI,true);
    const prop=b.finish(g.root);
    const palm=socket(g.root,'Right palm · award base');
    const nozzle=socket(prop,'Champagne · stream');nozzle.position.set(0,.33,0);nozzle.rotation.x=Math.PI/2;
    const contacts=footprints(root,[g]);
    let style=options.style??'wave';
    function setStyle(next){
      style=next;prop.visible=style==='spray';palm.visible=style==='trophy';
    }
    function update(t=0,lift) {
      const u=t+1.117*index,breath=sin(u*1.97);
      const isAward=style==='trophy',spraying=style==='spray';
      const raised=clamp(lift??smooth(.4,1.6,t)*(1-smooth(4.5,5.9,t)));
      const high=isAward?raised:spraying?0:1;
      const twist=spraying?.26*sin(u*2.05):.069*cos(1.8*u);
      const joy=.193+.14*sin(5.11*u)+.066*sin(7*u);
      trunk(g,{lean:spraying?.121:-.017+.023*breath,yaw:twist,turn:(spraying?.374:.265)*sin(1.64*u)+.042*breath,
        tilt:(spraying?.032:-.094-.098*high)+.068*sin(3.87*u),roll:.061*cos(1.84*u),
        sway:.021*cos(u*1.78),breath:.011*breath,lift:-.006+.004*breath,
        bend:.053*high+.041*sin(u*1.98),gaze:.047*sin(3.18*u),look:.037});
      legs(g,spraying?.129:.078);
      g.setQ('RightShoulder',axis(0,.032,-.476*high));
      g.setQ('LeftShoulder',axis(0,-.043,isAward?.349*high:0));
      if(spraying)pour(g,prop,u,g.info.height);
      else if(isAward){
        offer(g,palm,raised,u);
        const salute=smooth(.09,.91,raised);
        const at=V(.198+.115*salute+.095*sin(5.14*u)*salute,1.067+.802*salute,.298-.084*salute);
        reach(g,'Left',at,V(.81,-.72,-.08));
        hand(g,'Left',V(-.84+salute*(.84+.37*sin(5.14*u)),salute*1.22-.18,.42),V(-salute,1-salute,.24),.43-.256*salute);
      }else{
        wave(g,'Right',u);
        restArm(g,'Left',.245*sin(u*1.13),.6);
      }
      const blink=Math.max(0,cos(u*2.07))**163;
      g.expressions(t,blink,Math.max(.046,joy),.77+.136*breath);
      contacts();
    }
    setStyle(style);update(0);
    return {root,palm,nozzle,update,setStyle,actor:g};
  }
  return Object.assign(podium,{roster});
}
