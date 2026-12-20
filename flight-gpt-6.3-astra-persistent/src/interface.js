import {smooth} from './util.js';
import {toThreshold} from './flight/constants.js';

const fmt=n=>Math.round(n).toLocaleString('en-US');
const shortcut=(code,label)=>'<button type="button" data-action="'+code+'">'+label+'</button>';
const key=s=>'<kbd>'+s+'</kbd>';
const keySet=(a,b)=>'<div class="combo"><span>'+a.split(' ').map(key).join('')+'</span><span>'+b+'</span></div>';
const stat=(label,value,unit='')=>'<div><span>'+label+'</span><strong>'+value+'<em>'+unit+'</em></strong></div>';

function outcomes(s,c,success){
  const title=success?'EVERYONE MADE IT.':s.reason.toUpperCase();
  const a=s.stats;
  const stats=success?
    '<div class="stats">'+stat('Score',s.score,'/ 100')+stat('Touchdown',fmt(a.speed*1.94384),'kt')+stat('Sink rate',a.sink.toFixed(2),'m/s')+
    stat('Off centre',Math.abs(a.offset).toFixed(1),'m')+stat('Runway left',fmt(a.remaining),'m')+'</div>':
    '<div class="learn">'+failureTip(s)+'</div>';
  const retry=shortcut('KeyR',(c.touch?'':key('R'))+' Retry landing');
  const replay=success?shortcut('Replay','Replay from cabin'):'';
  return '<div class="outcome '+(success?'safe':'failed')+'"><h1>'+title+'</h1><footer>'+stats+'<div class="actions">'+retry+replay+'</div></footer></div>';
}
function failureTip(s){
  if(s.reason==='Gear-up landing'||s.reason==='Landing gear not locked')return 'Lower the landing gear early and wait for all three green lights.';
  if(s.reason==='Runway excursion')return 'Line up with the centreline. After touchdown, steer gently and hold the brakes.';
  if(s.reason==='Runway overrun')return 'Aim for the first pair of wide white bars. Hold the brakes after contact.';
  if(s.reason==='Tire failure at high speed')return 'Set landing flaps and reduce thrust toward 140 knots.';
  if(/sideways|wing strike|engine strike/.test(s.reason))return 'Keep the wings level and follow the centreline through touchdown.';
  if(s.reason==='Tail strike')return 'Raise the nose only slightly. Ease off as the main wheels touch.';
  if(s.reason==='Gear overload'||s.reason==='Belly landing')return 'Keep the wings level and slow your descent just before touchdown.';
  if(s.reason==='Hard landing'||s.reason==='Nose strike')return 'Follow the glide path. Raise the nose gently just before the wheels touch.';
  if(/bay|short/.test(s.reason))return 'Watch the vertical speed and leave enough height to clear the seawall.';
  if(s.phase==='missed')return 'The aircraft passed the approach. Pitch and thrust are yours from the handoff.';
  return 'Check your ground track and line up with the painted centreline.';
}
const imagery='<small class="imagery">Adapted from <a href="https://data.ca.gov/%40california-department-of-fish-and-wildlife/naip-2022-60cm-california" target="_blank" rel="noopener noreferrer">NAIP 2022 · California Dept. of Fish and Wildlife</a> &nbsp;·&nbsp; <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> &nbsp;·&nbsp; SFX by elevenlabs.io</small>';
function pause(c,s){
  const flying=s.t>=23;
  const shortcuts=c.touch?
    '<p>Drag to look around. Pinch to zoom. Double-tap to face forward.</p>'+(flying?'<p>Use the left pad to bank and pitch. The + and − buttons change thrust. Hold Brake after touchdown.</p>':''):
    '<div class="keys">'+(flying?
      keySet('↑ ↓','Pitch')+keySet('← →','Bank')+keySet('W S','Thrust')+keySet('Space','Brakes')+keySet('G','Landing gear')+keySet('F','Landing flaps')+
      keySet('C','Switch view')+keySet('R','Retry landing'):'')+keySet('H','Hide interface')+keySet('M','Sound')+'</div>'+
      '<p>Drag to look around. Scroll to zoom. Double-click to face forward.</p>';
  return '<div class="pause"><div><h1>PAUSED</h1>'+shortcuts+(c.touch?'<p>Choose Look around, then tap once to return.</p>':'')+'<div class="actions">'+shortcut('KeyP',(c.touch?'':key('P'))+' Resume')+
    shortcut('KeyH',(c.touch?'':key('H'))+' Look around')+
    shortcut('KeyM',c.muted?'Unmute':'Mute')+(s.t>=18?shortcut('KeyR','Retry landing'):'')+'</div>'+imagery+'</div></div>';
}
export function ui(){
  const node=id=>document.getElementById(id);
  const hud=node('hud'),clock=node('clock'),cue=node('cue'),message=node('message'),ribbon=node('ribbon'),touch=node('touch'),result=node('result'),paused=node('paused');
  const set=(el,text)=>{if(el.dataset.value!==text){el.innerHTML=text;el.dataset.value=text}};
  const show=(el,v)=>{if(el.hidden===v)el.hidden=!v};
  const opacity=(el,n)=>{const v=n.toFixed(3);if(el.style.opacity!=v)el.style.opacity=v};
  let tPrev=-1;
  let priorResult='';
  return function(s,c,view){
    const t=s.t,inSeat=t<18-1e-6,over=s.endTime!=null,pilot=t>=23-1e-6&&!over;
    if(t<tPrev||tPrev<0){
      priorResult='';
    }
    tPrev=t;
    const input=c.input(),touching=c.touch;
    show(hud,c.paused?!c.inspect:!c.hidden);
    show(clock,inSeat&&!c.paused);
    if(inSeat)set(clock,'00:'+String(Math.ceil(18-t-1e-7)).padStart(2,'0'));
    show(paused,c.paused);
    if(c.paused)set(paused,pause(c,s));
    show(touch,touching&&pilot&&!c.hidden&&!c.paused&&t>25.35);
    show(result,over&&!c.paused);
    show(message,pilot&&t<26.01&&!c.paused);
    show(ribbon,pilot&&t>25.4&&!c.paused);
    show(cue,pilot&&t>25.4&&!c.paused);
    if(c.paused)return;
    if(over){

      const age=s.t-s.endTime;
      if(priorResult!==s.phase+':'+s.endTime+':'+s.score){
        priorResult=s.phase+':'+s.endTime+':'+s.score;
        set(result,outcomes(s,c,s.phase==='success'));
      }
      const intro=smooth(.39,1.26,age);
      opacity(result,intro);
      result.style.setProperty('--stats',smooth(1.83,2.83,age).toFixed(3));
      return;
    }
    if(!pilot)return;
    if(t<26.01){
      set(message,'YOU HAVE CONTROL.');
      opacity(message,smooth(23,23.57,t)*(1-smooth(25.06,25.86,t)));
    }
    if(t<=25.4)return;
    const down=s.phase==='rollout',gear=s.gearTarget,flaps=s.flapsTarget;
    const fade=smooth(25.41,26.06,t);
    const alert=down?(s.brakes>.15?'BRAKING':''):s.stall>.12?'STALL':
      s.radioHeight<66&&s.gear<.99?'GEAR UNSAFE':s.vy< -7.8&&s.radioHeight<150?'SINK RATE':'';
    set(cue,alert);cue.className=down?'good':'now';opacity(cue,fade);
    const select=shortcut('KeyC',(touching?'':key('C'))+(c.chase?'Cockpit':'Exterior'))+shortcut('KeyP',(touching?'':key('P'))+'Pause');
    const airspeed=fmt(Math.max(0,down?s.groundSpeed:s.ias)*1.94384);
    const height=fmt(Math.max(0,s.radioHeight*3.28084));
    const along=toThreshold(s);
    const distance=down?'Roll '+fmt(s.stats.landingRoll)+' m':along<0?'Threshold + '+fmt(-along)+' m':along<555?fmt(along)+' m':(along/1852).toFixed(1)+' NM';
    const route='<b>SFO</b> &nbsp;'+s.runway+'<span>'+distance+'</span>';
    const angle=(s.pathTrim||0)*180/Math.PI;
    const track=((Math.round(284+(s.track??s.heading)*180/Math.PI)%360)+360)%360;
    const metric=(value,label)=>'<span><em>'+label+'</em> '+value+'</span>';
    const speed=metric(airspeed+' kt',down?'GS':'IAS');
    const vertical=10*Math.round(s.vy*19.685);
    const instrument=speed+(down?metric(fmt(s.stats.remaining)+' m','Left'):
      metric(height+' ft','AGL')+metric((vertical>0?'+':'')+fmt(vertical),'FPM')+
      metric((angle>.049?'+':'')+angle.toFixed(1)+'°','Trim'))+
      metric(fmt(100*s.throttle)+'%','Thr')+metric(String(track||360).padStart(3,'0')+'°','Trk');
    const gearState=s.gear>=.999?'Down':s.gear<.001?'Up':fmt(s.gear*100)+'%';
    const explain=touching?'':'<div class="legend">'+keySet('← →',down?'Steer':'Bank')+
      keySet('↑ ↓','Pitch')+keySet('W S','Thrust')+keySet('G','Gear '+gearState)+
      keySet('F','Flaps '+fmt(s.flaps*30)+'°')+keySet('Space','Brakes')+keySet('R','Retry')+'</div>';
    if(!ribbon.childElementCount)ribbon.innerHTML='<div class="route"></div><div class="readings"></div><div class="lesson"></div><div class="quick"></div>';
    const [nav,numbers,lesson,actions]=ribbon.children;
    set(nav,route);set(numbers,instrument);set(lesson,explain);set(actions,select);
    opacity(ribbon,fade);
    if(touching){
      for(const [code,on] of [['KeyG',gear],['KeyF',flaps===1]]){
        const b=touch.querySelector('[data-key="'+code+'"]');
        b.classList.toggle('on',!!on);b.setAttribute('aria-pressed',String(!!on));
      }
    }
  };
}
