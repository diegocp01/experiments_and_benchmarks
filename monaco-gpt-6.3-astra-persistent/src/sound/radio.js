import {duration} from './bank.js';
import {HANDOFF,PLAYER} from '../sim.js';
import {L,wrap} from '../track.js';

// A claim about position must survive a repass. Stale calls are dropped,
// never queued. The flag, final lap and critical damage take priority.
export class Engineer {
  constructor(){this.reset();}
  reset(){
    this.said=new Set();
    this.last=-100;this.free=-100;this.position=-1;this.change=0;
    this.gained=false;this.previousGap=0;this.trend=0;this.finish=null;
    this.lastLap=1;this.along=0;this.damaged=null;
  }
  next(frame,dt) {
    const {time:t,player:p,events=[]}=frame;
    if(t<HANDOFF-1e-6)return;
    const s=wrap(p.s),left=L-s,lap=p.lap||1;
    const say=key=>{
      this.said.add(key);this.last=t;this.free=t+duration(key);
      return key;
    };
    if(p.finish!=null) {
      if(this.finish!==null)return;
      this.finish=t;
      return say(['flag','win','silver','bronze','four'][p.pos]||'flag');
    }
    if(p.pos!==this.position){
      this.gained=p.pos<this.position;
      this.previous=this.position;this.position=p.pos;this.change=t;
    }
    const gap=p.gapAhead||0,behind=p.gapBehind||0;
    const closing=dt>0&&gap>0&&Math.abs(gap-this.previousGap)<.07?(this.previousGap-gap)/dt:0;
    this.trend+=(closing-this.trend)*Math.min(1,dt*2.5);
    this.previousGap=gap;
    const alongside=p.alongside>=0&&p.overlap>3.8;
    this.along=alongside?this.along+dt:0;
    for(let i=events.length-1;i>=0;i--){
      const event=events[i];
      if(event.time<t-Math.max(.08,dt+1e-5))break;
      if(event.type==='damage'&&event.id===PLAYER&&!this.said.has(event.part)){
        if(this.damaged!=='puncture')this.damaged=event.part;
      }
    }
    if(lap===2&&this.lastLap!==2){
      this.lastLap=2;
      if(s<55)return say('last');
    }
    if(t<=HANDOFF+.48&&!this.said.has('opening')&&lap===1&&Math.abs(p.s)<55&&p.pos===4)
      return say('opening');
    if(t<this.free+.7)return;
    if(this.damaged&&!this.said.has(this.damaged)){
      const key=this.damaged;this.damaged=null;return say(key);
    }
    if(!this.said.has('yellow')&&p.flag==='yellow'&&p.v>27)return say('yellow');
    if(t-this.last<5.5||left<210||s<55||p.v<8)return;
    const held=t-this.change;
    const key=['','first','second','third'][p.pos];
    if(key&&!this.said.has(key)&&this.gained&&held>1.75&&held<8&&behind>.075)return say(key);
    if(t-this.last<13)return;
    if(lap===2&&s>2770&&s<3060){
      if(p.pos===1&&!this.said.has('home'))return say('home');
      if(gap>0&&gap<.75&&!this.said.has('push'))return say('push');
    }
    if(s>2900||s>1565&&s<1950)return;
    if(this.along>.21&&p.v>24&&!this.said.has('room'))return say('room');
    if(!this.gained&&this.previous>0&&held>2.3&&held<4.2&&gap>.16&&gap<1.1&&!this.said.has('lost'))return say('lost');
    if(gap>=.55&&gap<.65&&this.trend>.019&&!this.said.has('tow'))return say('tow');
    if(behind>.09&&behind<.30&&p.v>44&&held>4&&!this.said.has('behind'))return say('behind');
    if(p.battery>.28&&!p.deploying&&p.deploy<.68&&p.throttle>.85&&p.ax>3&&gap>0&&gap<1.2&&
        (s>280&&s<450||s>1455&&s<1550)&&!this.said.has('boost'))return say('boost');
    if(p.battery<.07&&p.v>46&&!this.said.has('low'))return say('low');
  }
}
