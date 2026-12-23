import {Group,Vector3} from 'three';
import {anchorTerrace} from '../director.js';
import {sample,wrap,diff,balconyS} from '../track.js';
import {helicopterPosition} from '../world/operations/routes.js';
import {HANDOFF,PLAYER} from '../sim.js';
import {duration} from './bank.js';
import {Engineer} from './radio.js';
import {PODIUM_AT,SPRAY_AT} from '../story.js';

const {min,max,sqrt,abs,sin,exp}=Math;
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
const mix=(a,b,f)=>a+(b-a)*f;
const ease=(a,b,x)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f);};
// Resolve the static emitter locations once through the very same transform
// as the room. This remains exact as the terrace framing changes.
const room={root:new Group()};
anchorTerrace(room);
export const terrace=(x,y,z)=>room.root.localToWorld(new Vector3(x,y,z)).toArray();
const landing=terrace(.13,1.755,.61);
const table=terrace(.55,1.14,.38),other=terrace(-2.24,1.1,.77),screen=terrace(-8.29,1.91,3.68);
const chatter=[
  ['tv1',.1,screen,.068],['tv2',6.31,screen,.074],['tv3',13.49,screen,.069],
  ['table1',.27,terrace(2.12,1.64,.81),.176],['table2',2.68,terrace(2.82,1.67,1.9),.181],
  ['table3',6.42,terrace(2.12,1.64,.81),.152],
  ['fr1',2.66,terrace(-1.52,1.69,.39),.135],['fr2',9.07,terrace(-1.24,1.69,.72),.116],
  ['it1',10.14,terrace(3.92,1.64,.86),.151],['it2',13.16,terrace(-2.95,1.60,.78),.144],
  ['it3',15.46,terrace(3.92,1.64,.86),.166],
  ['toast',1.85,table,.199],['crystal',7.94,other,.183],['toast',15.81,table,.177],
  ['laugh',6.19,terrace(-1.63,1.64,.52),.132],
];
const tunnelMouth=s=>ease(1509,1535,s)*ease(1966,1945,s);
const tunnelRoad=Array.from({length:45},(_,i)=>sample(1513+i*10));
const distance=(p,q)=>sqrt((p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2);
const norm=(x,y,z)=>sqrt(x*x+y*y+z*z);
const fromRoad=c=>{const a=sample(c.s),d=c.d||0;return [a.x+a.rx*d,a.y+a.bank*d,a.z+a.rz*d];};

// Intersect the observer's backwards sound cone with each vehicle's recent
// path. A remote engine is heard where it was at emission, with the gear and
// power it had then. The derivative of emission time is its Doppler ratio.
class Emitter {
  constructor(){this.samples=[];this.emitted=-1;}
  sample(car,position,time,ear,dt,cut){
    const h=this.samples;
    const r={x:position[0],y:position[1]+.43,z:position[2],time,s:car.s,
      rpm:car.rpm||4100,gear:car.gear||1,gas:car.throttle||0,brake:car.brake||0,v:car.v||0,
      deploy:car.deploy||0,regen:(car.regen||0)/350000,scrub:car.scrub||0,
      lock:car.lock||0,spin:car.wheelspin||0,kerb:car.kerb||0,impact:car.impact||0,sparks:car.sparks||0};
    if(!h.length||time>h[h.length-1].time)h.push(r);
    while(h.length>2&&h[1].time<time-1.3)h.shift();
    const [x,y,z]=ear;
    let i=h.length-1,a=h[i],b=a,later=0,delay=time-a.time-norm(a.x-x,a.y-y,a.z-z)/343;
    while(i>0&&delay<0){
      b=a;later=delay;a=h[--i];delay=time-a.time-norm(a.x-x,a.y-y,a.z-z)/343;
    }
    let u=later<0?clamp(delay/(delay-later)):0;
    const emitted=mix(a.time,b.time,u);
    let doppler=cut||this.emitted<0||dt<1e-5||delay<0?1:clamp((emitted-this.emitted)/dt,.69,1.40);
    this.emitted=emitted;
    const dx=mix(a.x,b.x,u)-x,dy=mix(a.y,b.y,u)-y,dz=mix(a.z,b.z,u)-z;
    const d=max(.12,norm(dx,dy,dz)),v=mix(a.v,b.v,u);
    const c=u<.5?a:b;
    return {id:car.id,d,dx,dy,dz,doppler,v,rpm:mix(a.rpm,b.rpm,u),gas:mix(a.gas,b.gas,u),
      brake:mix(a.brake,b.brake,u),gear:c.gear,s:wrap(c.s),deploy:c.deploy,regen:c.regen,
      scrub:c.scrub,lock:c.lock,spin:c.spin,kerb:c.kerb,impact:c.impact,sparks:c.sparks};
  }
}

export class SoundScene {
  constructor(){this.clear();}
  clear(){
    this.history=[];this.engineer=new Engineer();
    this.time=null;this.eye=null;this.mode=null;
    this.nearest=0;this.pass=0;this.finished=null;
  }
  next(frame){
    const {time:t,cars,cam,positions,events=[],mode=t<HANDOFF?-1:0}=frame;
    const player=frame.player||cars[PLAYER];
    let dt=this.time===null?0:t-this.time;
    const jump=this.time===null||dt<-.0001||dt>.40;
    if(jump){
      if(this.time===null||dt<0)this.clear();
      else this.history=[];
      dt=0;
    }
    const eye=cam.position,[qx,qy,qz,qw]=cam.quaternion;
    const rx=1-2*(qy*qy+qz*qz),ry=2*(qx*qy+qz*qw),rz=2*(qx*qz-qy*qw);
    const pan=(x,y,z,d)=>clamp((rx*x+ry*y+rz*z)/max(.2,d),-.98,.98);
    const bearing=p=>pan(p[0]-eye[0],p[1]-eye[1],p[2]-eye[2],distance(p,eye));
    const cut=jump||mode!==this.mode||!this.eye||distance(this.eye,eye)>6+110*dt;
    this.eye=eye.slice();this.mode=mode;this.time=t;
    const terraceDistance=distance(landing,eye);
    const balcony=(1-ease(4.6,17,terraceDistance))*(mode===-1?1-ease(18,19.48,t):1);
    const hero=positions?.[PLAYER]||fromRoad(player);
    const carDistance=distance(eye,hero);
    const helmet=mode===0?1:mode===-1?ease(22.68,23.20,t):mode===11?1-ease(.83,2.2,carDistance):0;
    const tracking=mode===0||mode===1||mode===2||mode===3||mode===4||mode===5||mode===8;
    const loc=wrap(player.s);
    let station=balcony>.25||mode===9?wrap(balconyS):loc,tunnel=0;
    if(tracking||mode===11&&carDistance<10)tunnel=tunnelMouth(loc);
    else if(mode===10||mode===6||mode===7){
      let best=100;
      for(const a of tunnelRoad){
        const d=norm(eye[0]-a.x,eye[1]-a.y,eye[2]-a.z);
        if(d<best){best=d;station=a.s;}
      }
      tunnel=tunnelMouth(station)*ease(14,6,best);
    }
    const canyon=(.56+.44*ease(2080,1700,station)+.37*ease(2770,3070,station))*(1-.72*ease(15,90,carDistance)*(1-balcony));
    const motors=[];
    let pack=0;
    let pass=0;
    for(const car of cars){
      const id=car.id,xyz=positions?.[id]||fromRoad(car);
      const emitter=this.history[id]||(this.history[id]=new Emitter());
      const m=emitter.sample(car,xyz,t,eye,dt,cut);
      const d=m.d,isPlayer=id===PLAYER,atWheel=isPlayer?helmet:0;
      const road=sample(m.s),rear=(road.tx*m.dx+road.tz*m.dz)/d;
      const side=pan(m.dx,m.dy,m.dz,d);
      const island=abs(diff(station,m.s));
      const hidden=ease(24,155,island-d)*ease(17,64,d)*(mode===7||mode===8||mode===10||mode===11?0:1);
      const roof=abs(tunnel-tunnelMouth(m.s));
      const obstruction=1-.78*max(hidden,roof*ease(14,61,d));
      const focus=mode===-1?ease(18.16,20.60,t):0;
      const onboard=tracking&&isPlayer;
      const direct=1/(1+(d/23)**1.49);
      const rolloff=direct*obstruction*ease(460,305,d);
      const exterior=.494*rolloff*(.95+.136*rear)*(.89+.11*clamp(m.v/34));
      let gain=mix(exterior*(1-.51*helmet),.321,atWheel);
      gain*=1+.515*balcony*ease(110,28,d);
      gain*=1+focus*(isPlayer?.085:-.44);
      if(mode===11)gain*=.56;
      if(mode===7)gain*=1.45;
      if(isPlayer&&mode===2)gain*=.87;
      m.gain=gain;
      m.pan=side*(onboard||atWheel?0:1);
      m.cutoff=mix((780+8150/(1+d*.037))*obstruction,2130,atWheel);
      m.self=isPlayer?clamp((1-ease(3,11,carDistance))*(.58+.42*helmet)):0;
      m.priority=gain*(.74+.26*m.gas);
      if(gain>.0006)motors.push(m);
      // Distant moving cars feed diffuse reflections independently of the
      // six nearest dry voices. A stopped field falls silent in this layer.
      if(!isPlayer)pack+=gain*ease(14,52,d)*clamp(m.v/45);
      pass=max(pass,direct*clamp(m.v/55));
    }
    // A budget of six simultaneous engines keeps the render thread below
    // its deadline. All 22 propagation histories run even when inaudible.
    motors.sort((a,b)=>b.priority-a.priority||a.id-b.id);
    motors.length=min(6,motors.length);
    this.pass=max(pass,this.pass*exp(-dt*2.2));
    const radio=this.engineer.next({...frame,player},dt);
    if(player.finish!=null&&this.finished===null)this.finished=t;
    const finish=this.finished!==null?max(0,t-HANDOFF-player.finish):-1;
    let strike=0,strikePan=0;
    for(let i=events.length-1;i>=0;i--){
      const e=events[i];
      if(e.time<=t-max(.00001,dt)-1e-7)break;
      if(e.type==='contact'&&e.id===PLAYER&&e.impact>.18){
        strike=max(strike,clamp(e.impact/12,.13,1));strikePan=e.side*.67;
      }
    }
    const standZone=ease(695,350,station)+ease(2080,2480,station);
    const final=player.lap===2?ease(2320,3320,loc):0;
    const close=clamp(player.overlap/5||0);
    const cockpit=1-.73*helmet;
    const atmosphere=(1-tunnel*.92)*cockpit;
    const celebration=finish>=0?ease(0,.5,finish):0;
    const flight=helicopterPosition(t),range=distance(flight,eye);
    helicopterPosition(t-range/343,0,flight);
    const airborne=mode===7&&carDistance>34;
    const air=airborne?.78:(.12+.037*balcony+.025*sin(t*.78))*atmosphere*clamp(265/(range+29),.27,1.47);
    const clip=(key,level,pan=0,pos=0,rate=1,loop=true)=>({key,level,pan,pos,rate,loop});
    const clips=[
      clip('lounge',balcony*(.089+.03*(1-this.pass)),0,t),
      clip('port',(.035+.034*standZone+.023*balcony)*atmosphere,0,t),
      clip('pack',.43*clamp(pack*1.25)*atmosphere,0,t),
      clip('rotor',air,airborne?.03:bearing(flight)*.88,t+.82),
      clip('stand',(.034+.024*standZone+.101*this.pass+.088*close+.25*final)*atmosphere+.32*celebration,0,t),
      clip('clap',(.008+.028*close+.124*final)*atmosphere+.58*celebration,0,t),
      clip('breath',helmet*(.181+.31*ease(27.9,23.1,t)+.03*clamp(-player.ax/27||0)),0,max(0,t-22.53),.96+.12*clamp(abs(player.ay||0)/27)+.06*close),
    ];
    // Sparse location layers, following the same retarded emission time as
    // the 22 synthesis voices. The pass is centred on the actual source,
    // even if a battle changes order on the way to the balcony.
    const once=(name,level,pos,pan=0)=>{
      const key='el_'+name;
      if(pos>=0&&pos<duration(key)&&level>.0001)clips.push(clip(key,level,pan,pos,1,false));
    };
    if(balcony>.001){
      const local=finish<0?t:finish-.1;
      once('garden',balcony*.164,local,-.19);
      once('glasses',balcony*.167,local-8.87,.21);
      const channels=[false,false];
      for(const m of motors){
        const k=m.id%2;
        if(m.v<38||channels[k])continue;
        const offset=diff(m.s,balconyS)/max(44,m.v);
        if(abs(offset)>1.69)continue;
        channels[k]=true;
        once(k?'flyA':'flyB',(.089+.40*m.gain)*balcony*ease(1.69,.62,abs(offset)),
          (k?1.79:1.74)+offset,m.pan*.94);
      }
    }
    if(tunnel>.001&&player.v>25){
      once('arches',.227*tunnel*clamp(player.v/65),(loc-1513)/71.4);
    }
    if(finish>=0){
      once('stands',player.pos<=3?.52:.298,finish);
      if(player.pos<=3){
        once('stands',.482,finish-PODIUM_AT);
        once('spray',.86,finish-SPRAY_AT,-.16);
      }
    }
    if(balcony>.01&&t<19.5){
      for(const [key,start,p,level] of chatter){
        if(t<start||t>start+duration(key))continue;
        clips.push(clip(key,level*balcony,bearing(p)*.9,t-start,1,false));
      }
    }
    if(finish>=0&&finish<duration('cheer'))
      clips.push(clip('cheer',player.pos<=3?.78:.47,0,finish,1,false));
    const velocity=tracking||mode===-1&&carDistance<18?clamp(player.v/83):0;
    const wind=velocity**1.7*(.68+.42*(1-helmet))+.22*ease(18.62,19.74,t)*ease(20.74,19.98,t);
    return {t,cut,jump,helmet,tunnel,canyon,motors,clips,radio,strike,strikePan,wind,
      wheel:mode===5?1:0,velocity,mode};
  }
}
