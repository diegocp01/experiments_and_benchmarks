// Offline sound design. The build bakes one synchronous stereo bed for each
// physical camera. Only the transport and listener perspective run in-browser.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {seconds,getState,atX} from './flight.js';
import {placements,clamp} from './math.js';
import {waterFilm} from './rain.js';
import {bottleMotion,drinkSpot} from './turnout.js';
import {recoverySteps,listeners,soundAt,gustAt,pressureAt,panelTone,propagation} from './response.js';
const sampleRate = 32000, tau = Math.PI*2;
const sat = x => Math.min(1,Math.max(0,x));
function smooth(a,b,x) {
  const u=sat((x-a)/(b-a));
  return u*u*(3-2*u);
}
const bell = x => Math.exp(-x*x);
const lerp = (a,b,x) => a+(b-a)*x;

// Unit-RMS noise bands. Move the centre frequencies with the turbine pitch
// while keeping the loudness independent of the width of each band.
function band(hz,Q) {
  let b,a1,a2,scale,x1=0,x2=0,y1=0,y2=0;
  const process=x=>{
    const y=b*(x-x2)+a1*y1-a2*y2;
    x2=x1; x1=x; y2=y1; y1=y;
    return y*scale;
  };
  process.tune=ratio=>{
    const w=tau*hz*ratio/sampleRate, alpha=Math.sin(w)/(2*Q);
    b=alpha/(1+alpha);
    a1=2*Math.cos(w)/(1+alpha);
    a2=1-2*b;
    scale=Math.sqrt(3/b);
  };
  process.tune(1);
  return process;
}

// Stereo transients are kept phase-coherent. The travelling camera only
// receives a sustained texture with no embedded second crossing.
function pcm(file,channels){
 const buffer=readFileSync(fileURLToPath(new URL('../assets/'+file+'.bin',import.meta.url)));
 const s=new Int16Array(buffer.buffer,buffer.byteOffset,buffer.length/2);
 return (t,c=0)=>{
    const u=t*24000,j=u|0,i=j*channels+c;
    if(t<0||i+channels>=s.length)return 0;
    return lerp(s[i],s[i+channels],u-j)/32768;
 };
}
const chicago=pcm('crowd-air',2),take=pcm('run',2),turbine=pcm('turbine',1);
// Extend the broadband turbine texture with overlapping windows from the
// steady approach. No second pass-by transient appears in the travelling shot.
function grains(sample,rnd,n,orbit){
  let raw=new Float32Array(n);
  if(!sample)return raw;
  for(let start=-.51;start<seconds;start+=.082+.104*rnd()){
    const t=Math.max(0,start);
    const u=smooth(0,4.91,t),v=smooth(6,14.91,t);
    const size=.42+.23*rnd();
    const zoom=(.57+.62*rnd())*(.73+.27*u)*(1-.31*v);
    const from=7.7+rnd()*3.96;
    const amplitude=(.29+rnd()*.23)*(1-.17*v);
    const frames=Math.round(size*sampleRate),k=Math.round(start*sampleRate);
    for(let j=0;j<frames;j++){
      const idx=k+j;
      if(idx<0||idx>=n)continue;
      const a=j/frames,win=Math.sin(Math.PI*a)**2;
      raw[idx]+=amplitude*win*sample(from+(j/sampleRate)*zoom*(1+.023*a));
    }
  }
  return raw;
}
function reflection(time,feedback,brightness) {
  const ring=new Float32Array(Math.round(time*sampleRate));
  let pos=0,lp=0;
  return input=>{
    const output=ring[pos];
    lp+=brightness*(output-lp);
    ring[pos]=input+feedback*lp;
    if(++pos===ring.length)pos=0;
    return output;
  };
}

export function renderMix(mode=0) {
  const orbit=mode===2, lowPass=mode===1;
  const place=listeners[lowPass?1:0].p,pass=place.sound;
  const sound={},motion={};
  const gain=lowPass?1.1:.997;
  const n=sampleRate*seconds;
  const left=new Float32Array(n),right=new Float32Array(n);
  let seed=370515+mode*17113;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const white=()=>rnd()*2-1;
  const burnBed=grains(u=>.5*(chicago(u,0)+chicago(u,1)),rnd,n,orbit);
  const trackL=band(112,.81),trackR=band(88,1.05);
  const wetL=band(1750,.61),wetR=band(1650,.73);
  let blade=0,splash=0;
  const airfield=band(440,.78);
  const growling=band(368,4.51),snarl=band(880,4.9),howl=band(630,9.81);
  const hum=band(113,3.84),rumble=band(47,1.51),gale=band(11.7,.83);
  let p1=0,p2=0,p3=0,spoolHz=0,dirty=0,scream=0,suction=0,hot=0,lowTone=0,crest=0;
  let nearLow=0,slowBass=0;
  const low=band(53,1.36),bass=band(102,1.06),body=band(221,.92);
  const growl=band(471,.92),fan=band(1140,1.04),spray=band(2940,.92),air=band(5900,1.03);
  const moving=[bass,body,growl,fan,spray,air];
  const buffeting=band(8,1.1),churn=band(29,.84),roil=band(3.9,.96);
  const turbulL=band(77,.79),turbulR=band(79,.79),washL=band(654,.72),washR=band(638,.72);
  const windL=band(160,.94),windR=band(151,.94),leavesL=band(1970,.8),leavesR=band(1830,.8);
  const thud=band(68,2.45),punch=band(168,1.34);
  const flutter=band(5,.77);
  const distantL=reflection(.2817,.542,.236),distantR=reflection(.3337,.496,.209);
  const wallL=reflection(.0913,.374,.5),wallR=reflection(.1167,.409,.453);
  const bounceL=reflection(.02471,-.236,.689),bounceR=reflection(.01813,-.211,.711);
  const spreadL=reflection(.0095,.04,.9),spreadR=reflection(.0131,.047,.92);
  let phase=0,sub=0,tonal=0,dcL=0,dcR=0;
  let rear,panL,panR,pitch,envelope,close,gustLevel,breeze,metalLevel,load=0,tread=0;
  for(let i=0;i<n;i++) {
    const t=i/sampleRate, u=t-pass;
    // Aircraft motion and wind change much more slowly than the waveform.
    // Evaluate those envelopes every millisecond, preserving audio-rate phase.
    if((i&31)===0) {
      if(orbit){
        getState(t,motion);
        rear=.825-.58*smooth(1.26,2.013,t)+.32*smooth(3.,5.82,t)-.315*smooth(10.,11.2,t)+.66*smooth(11.35,14.1,t);
        load=motion.ground;
        tread=motion.vx/68;
        splash=.5*(waterFilm(motion.x,1.82)+waterFilm(motion.x,-1.82));
        pitch=(.91+.074*smooth(0,5.2,t))*(.866+.144*motion.power);
        panL=1.046;panR=.954;
        close=.88;
        envelope=(.54+.153*rear)*motion.power;
        gustLevel=.074+.083*smooth(2,11,t);metalLevel=0;
      }else{
        soundAt(t,place.x,place.y,place.z,sound);
        rear=sound.aft;
        pitch=(.935+.065*smooth(0,4.8,t))*sound.pitch;
        const pan=(lowPass?.061:.52)*sound.side;
        panL=Math.sqrt(1-pan);panR=Math.sqrt(1+pan);
        close=1/Math.hypot(1,sound.range/83);
        // An automatic field-recorder gain curve preserves both the approach and the tail.
        const raw=Math.max(.001,sound.level);
        envelope=.99*raw**.83/Math.sqrt(1+.47*raw*raw)*(.75+.25*smooth(0,3.8,t))*(1-.42*smooth(10,15,t));
        gustLevel=.166*pressureAt(t,place)+1.2*gustAt(t,place);
        metalLevel=pressureAt(t,place)*.018;
      }
      for(const filter of moving)filter.tune(pitch);
      breeze=.145*Math.sin(2.7*t);
      // Broad compressor and exhaust resonances. Their pitches change
      // independently, with airspeed and a common propagation shift.
      const velocity=smooth(0,4.23,t);
      const reveal=orbit?.76+.28*velocity:1;
      const grow=orbit?velocity:smooth(-3.84,-.232,u);
      growling.tune(pitch*(.541+.58*grow));
      howl.tune(pitch*(.67+.5*grow));
      snarl.tune(pitch*(.67+.41*grow));
      hum.tune(pitch*(.79+.21*grow));
      suction=orbit?.52+.74*(1-rear):smooth(-4.16,-.23,u)*smooth(.347,.071,u);
      hot=orbit?.76+.62*rear:.76*pressureAt(t,place);
      spoolHz=pitch*(219+103*velocity)*(1.-.082*smooth(11.2,13.94,t));
      scream=orbit?.057*(1.-rear):.142*smooth(-2.86,-.062,u)*smooth(.353,-.128,u);
      lowTone=orbit?.37+.48*rear:.73+.67*grow;
      crest=orbit?.43+.61*rear:smooth(-.1,.06,u)*smooth(2.8,.65,u);
    }
    const w=white(),v=white(),a=white(),b=white();
    const swirl=roil(w),rake=churn(a),buff=buffeting(b);
    const tremolo=Math.max(.57,1+.047*swirl+.052*buff+.027*rake);
    // Two almost-coincident compressor tones over a pitch-shifted jet roar.
    const hz=348*pitch*(1+.0027*flutter(v));
    phase+=tau*hz/sampleRate;blade+=(.689+.134*smooth(0,5.82,t))*pitch/sampleRate;
    sub+=tau*hz*.245/sampleRate;
    tonal+=tau*hz*1.013/sampleRate;
    const whine=(Math.sin(phase)*.021+Math.sin(tonal)*.01+Math.sin(phase*2.73)*.011
      +Math.sin(tonal*4.137)*.005+Math.sin(phase*.51)*.018)*(.94-.62*rear);
    const lowEnd=(low(v)*.057+bass(w)*.069+body(v)*.04+Math.sin(sub)*.037)*(.74+.43*rear);
    const mid=growl(a)*.027+fan(w)*.014;
    const bite=(spray(b)*.012+air(v)*.008)*(.29+.71*close);
    const rasp=(mid+bite)*(.37+.34*close)*(1+.094*rake+.063*buff);
    nearLow+=.24*(burnBed[i]-nearLow);
    slowBass+=.018*(nearLow-slowBass);
    const bedLayer=(.22*burnBed[i]+.61*nearLow+.47*slowBass);
    const turbineLevel=(orbit?.162:.081)*envelope*(1.15-.59*rear);
    const fuel=gale(a);
    const angle=tau*spoolHz/sampleRate;
    p1+=angle*(1.+.0024*swirl-.0028*fuel);
    p2+=angle*(1.0193+.0041*buff);
    p3+=angle*(2.861+.0043*rake);
    const resonant=howl(v)*.46+growling(a)*.7+.26*snarl(w)+.81*hum(b);
    const whirr=.83*Math.sin(p1)+.53*Math.sin(p2)+.24*Math.sin(p3)+.3*Math.sin(1.71*p1+.1*swirl);
    const screamLevel=scream*(.83+.079*fuel+.091*rake);
    const turbineNote=whirr*screamLevel*(orbit?.57:.66)+resonant*(.042*suction+screamLevel*.45);
    const gravel=.32+.73*Math.min(1.,Math.abs(swirl*.81+.32*buff));
    const behind=take(6.114+.678*t,0);
    dirty+=.192*(behind-dirty);
    const fire=.072*hot*rumble(b)*(.86+.24*fuel)+.057*crest*Math.tanh(6.*(behind-.72*dirty))*gravel;
    const spool=turbine(blade+.863)*turbineLevel;
    const burn=((.67*lowEnd+rasp+.752*whine)*tremolo+bedLayer*(orbit?1.01:.46))*envelope*(orbit?1.04:.824);
    const direct=burn+spool+turbineNote+fire+metalLevel*panelTone(u);
    // A real stereo approach passes the two recording stations at different
    // times. Its recorded Doppler is already present, so it is not doubled.
    const fieldLevel=gain*(.41+.61*close);
    const growlPos=7.046+u*.944;
    const stereoPos=6.91+u*1.06;
    const recorded=(channel)=>fieldLevel*(.692*take(growlPos,channel)+.638*chicago(stereoPos,channel));
    const micL=orbit?0:recorded(0);
    const micR=orbit?0:recorded(1);
    const texture=.5*(micL+micR);
    const buffWindow=lowPass?smooth(-1.18,-.029,u)*smooth(.88,.34,u):.56*smooth(-1.25,-.11,u)*smooth(.79,.27,u);
    const shred=Math.tanh((direct+texture)*13.)*airfield(b);
    const overload=.049*buffWindow*shred;
    // Sound pressure transient, then a bass-heavy tail and a softer reflected hit.
    const age=t-pass, d=Math.max(0,age);
    const attack=smooth(0,.009,age);
    const shock=attack*Math.exp(-d*3.84);
    const crack=attack*Math.exp(-d*16.4);
    const pressure=tau*(39*d+2.76*(1-Math.exp(-d*18.1)));
    const boom=orbit?0:place.pressure*shock*(.373*Math.sin(pressure)+.124*Math.sin(pressure*2.007)+.101*thud(w))
      +crack*(.126*punch(a)+.094*v);
    const field=direct+.86*boom+.56*texture+overload;
    const tireLevel=orbit?load*(.44+.78*tread):0;
    const hydraulic=tireLevel*(.57+.19*rake+.125*buff);
    const slush=.036*(.19+.81*splash)*hydraulic;
    const roadL=tireLevel*.026*trackL(a)+slush*wetL(w);
    const roadR=tireLevel*.028*trackR(w)+slush*wetR(b);
    const echoL=wallL(field),echoR=wallR(field);
    const refL=distantL(.58*field+.47*echoR),refR=distantR(.58*field+.47*echoL);
    // Wind reaching the observer after the aircraft has passed.
    const gust=gustLevel*Math.max(.08,1+.245*buff+.15*swirl);
    const bed=.00181*(1+.137*swirl+breeze);
    const blowL=gust*(.061*turbulL(a)+.026*washL(w))+bed*(windL(a)+.33*leavesL(w));
    const blowR=gust*(.062*turbulR(b)+.025*washR(v))+bed*(windR(b)+.33*leavesR(v));
    const l=direct*panL+micL+overload+roadL+boom+.136*echoL+.177*refL+.11*bounceL(field)+.059*spreadL(direct)+blowL;
    const r=direct*panR+micR+overload+roadR+boom+.136*echoR+.177*refR+.11*bounceR(field)+.059*spreadR(direct)+blowR;
    dcL+=.0038*(l-dcL);dcR+=.0038*(r-dcR);
    left[i]=l-dcL;right[i]=r-dcR;
  }
  // Short grains of grit hitting the fence and camera, scattered in stereo.
  for(let k=0;k<(orbit?0:lowPass?349:149);k++) {
    const hit=(k<37?pass+.04:place.wash+.17)+rnd()**1.89*(k<37?.87:1.78)+white()*.064;
    const start=Math.round(hit*sampleRate),len=Math.round((.005+rnd()*.036)*sampleRate);
    const gain=(k<37?.042:.063*place.force)*rnd()**2.29, pan=.89*white(),freq=tau*(530+rnd()*5150)/sampleRate;
    for(let j=0;j<len;j++) {
      const click=gain*(Math.sin(j*freq)*.62+.59*white())*Math.exp(-6.8*j/len);
      left[start+j]+=click*(1-pan);right[start+j]+=click*(1+pan);
    }
  }
  if(!orbit) {
    // A loose rail rings after the first pressure peak. The wrist strap and
    // dry fabric make a lower sound when the gust arrives.
    for(let k=0;k<33;k++){
      const strap=k>=19;
      const a=(strap?place.wash+.09:pass)+rnd()**2*(strap?1.36:.58);
      const start=Math.floor(a*sampleRate),freq=tau*(strap?99+175*rnd():903+894*rnd())/sampleRate;
      const level=(strap?.035:.024)*rnd()**2,pan=.72*white();
      const len=Math.ceil(sampleRate*(strap?.18:.28));
      let h=0;
      for(let j=0;j<len;j++){
        h+=.19*(white()-h);
        const ring=(Math.sin(freq*j)+.43*Math.sin(2.66*freq*j+.2))*.72;
        const val=level*Math.exp(-j*(strap?7:5.72)/len)*(strap?h*4:ring);
        left[start+j]+=val*(1-pan);right[start+j]+=val*(1+pan);
      }
    }
  }
  // Landing sounds use the same coordinates and timing as the scene.
  function footfall(t,pan,gain,lowHz,rate,coda){
    const start=Math.floor(t*sampleRate),n=Math.ceil(sampleRate*coda);
    const grit=band(rate,1.87),heel=band(lowHz,2.16);
    let w=0;
    for(let j=0;j<n;j++){
       const u=j/n;
       const hit=white(),bounce=heel(hit);
       w+=.21*(hit-w);
       const scrape=.35*grit(hit)*(1+.6*Math.sin(j*.0021))+.75*w;
       const val=gain*(bounce*1.15*Math.exp(-10*u)+scrape*Math.exp(-5.19*u))*smooth(0,.012,u);
       left[start+j]+=val*(1-pan);
       right[start+j]+=val*(1+pan);
    }
  }
  if(orbit){
    // The front tyre leads the two mains over the painted pavement joints.
    for(let k=-46;k<-8;k++)for(const ahead of [6.04,0]){
       const t=atX(k*8.-1.-ahead);
       const f=getState(t);
       const load=ahead?5*f.noseLoad:f.mainLoad;
       if(t<.01||load<.015)continue;
       const level=(ahead?.049:.083)*load*(.22+.79*rnd());
       footfall(t+.041,ahead?.24:-.17,level,ahead?179:122,1186,.118);
    }
  }else if(lowPass){
    const listener=place;
    const delay=(x,z)=>Math.hypot(listener.x-x,listener.y,listener.z-z)/343;
    for(const [i,[latency,_,duration]] of Object.entries(recoverySteps)){
       const [x,,z]=placements[i],step=propagation(x,0,z).wash+latency;
       const pan=clamp(-z*.116,-.69,.69);
       footfall(step+delay(x,z),pan,.056,131,1532,.19);
       footfall(step+duration+delay(x,z),pan,.081,101,2031,.24);
    }
    const loose=bottleMotion();
    for(const {t,speed} of loose.hits)footfall(t+delay(...drinkSpot),.463,.069*speed,294,2570,.115);
  }
  // Linked stereo soft limiting preserves the stereo image at the loudest point.
  for(let i=0;i<n;i++) {
    const peak=Math.max(Math.abs(left[i]),Math.abs(right[i]));
    const peakSq=peak*peak*(1.61**2);
    const g=1.47*smooth(0,.083,i/sampleRate)*smooth(0,.267,(n-i)/sampleRate)/
      Math.sqrt(Math.sqrt(1+peakSq*peakSq));
    left[i]*=g;right[i]*=g;
  }
  return [left,right];
}


export function soundBeds() {
 const length=seconds*sampleRate;
 const data=new Int16Array(length*2*3);
 for(let mode=0;mode<3;mode++){
    const [a,b]=renderMix(mode);
    for(let j=0;j<length;j++){
       data[length*mode*2+j*2]=Math.round(a[j]*32767);
       data[length*mode*2+j*2+1]=Math.round(b[j]*32767);
    }
 }
 return new Uint8Array(data.buffer);
}
