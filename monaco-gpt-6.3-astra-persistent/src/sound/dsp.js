// Self-contained on purpose. Exactly this kernel runs in the AudioWorklet,
// the file fallback and the streaming video renderer. No DOM, scene graph,
// timers, random global state or per-sample allocations.
export function createMixer(rate,bank) {
  const {sin,cos,abs,sqrt,exp,max,min,PI}=Math,twopi=2*PI;
  const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
  const sat=x=>x/(1+.48*abs(x));
  const filter=f=>1-exp(-twopi*f/rate);
  const wave=new Float32Array(2049);
  for(let i=0;i<=2048;i++)wave[i]=sin(i*twopi/2048);
  const tone=x=>wave[x&2047];
  const step=2048/rate;
  let rng=0x11aa23eb;
  const noise=()=>{
    rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;
    return rng/2147483648;
  };
  // A four-stroke V6 completes one combustion cycle in two turns. Six
  // pressure impulses at 120-degree spacing excite both exhaust banks.
  // Each team's timings and pipe resonances colour the load crossfade.
  function buildTimbre(team){
    const load=new Float32Array(2049),lift=new Float32Array(2049);
    for(let h=1;h<=90;h++){
      const heat=1+noise()*.17;
      const q=h%6===0?.89:h%3===0?.49:h%2===0?.139:.103;
      const phase=h*(.39+team*.12)+noise()*(h%6===0?.54:2.64);
      const pipe=.85+.25*cos(.241*h+team*.63)+.18*sin(h*.82);
      const resonance=1+.44*exp(-((h-14-team%3)**2)/33);
      const impulse=q*heat*pipe*resonance*(h<=6?1:6/h)*.63*(h===6?.59:h===3?.75:1);
      const bleed=(h<6?1.6:.72)*(h%2===0?1:.7)*(1+.40*noise());
      for(let i=0;i<2048;i++){
        const a=i*h*twopi/2048+phase;
        load[i]+=impulse*sin(a);
        lift[i]+=impulse*bleed*sin(a+.28*h+team*.01);
      }
    }
    for(const samples of [load,lift]){
      let power=0;
      for(let i=0;i<2048;i++)power+=samples[i]*samples[i];
      const scale=.404/sqrt(power/2048);
      for(let i=0;i<2048;i++)samples[i]=sat(samples[i]*scale);
      samples[2048]=samples[0];
    }
    return {load,lift};
  }
  const teams=Array.from({length:11},(_,i)=>buildTimbre(i));
  // Field textures are stationary at 10,000 RPM. The emitted pitch is
  // integrated per engine sample, so they follow the live crank and Doppler.
  const exhaust=bank.exhaust,shift=bank.shift;
  const grainStep=exhaust?exhaust.rate/(10000*rate):0;
  const engines=Array.from({length:22},(_,id)=>({
    id,table:teams[id>>1],phase:1024+noise()*1023,mesh:0,turbo:0,electric:0,shaft:0,
    grain:0,air:0,block:0,lp:0,toneA:0,toneB:0,gear:0,shift:0,thud:0,cut:0,throttle:0,
    overrun:0,burst:0,tireHi:0,tireBand:0,inlet:0,pipe:0,surge:0,ring:new Float32Array(128),pointer:0,
    hub:0,bump:0,skin:0,panel:0,
    exhaust:exhaust?((id*.618+.11)%1)*exhaust.length:0,gearSound:-1,
    gain:0,pan:0,pitch:0,bright:0,brake:0,drive:0,scrub:0,speed:0,kerb:0,
    target:null,
  }));
  const voices=[];
  const chunk=128;
  const left=new Float32Array(chunk),right=new Float32Array(chunk),radio=new Float32Array(chunk);
  const azimuthL=pan=>sqrt(1-clamp(pan,-.986,.986));
  const azimuthR=pan=>sqrt(1+clamp(pan,-.986,.986));
  let env={helmet:0,tunnel:0,canyon:.7,wind:0,wheel:0,velocity:0};
  let wind=0,helmet=0,tunnel=0,canyon=.75,duck=0;
  let carbon=0,chip=0,impactPan=0,impactPhase=0;
  let suspended=true,volume=0;
  function voice(key,x,intercom=false){
    const pair=bank[key+'L'],a=pair||bank[key];
    if(!a)return;
    const b=pair?bank[key+'R']:a;
    let v;
    for(let i=0;i<voices.length;i++){
      if(voices[i].key===key&&!voices[i].dead&&!intercom){v=voices[i];break;}
    }
    const position=(x.pos||0)*a.rate;
    if(!v){
      v={a:a.pcm,b:b.pcm,key,n:a.length,step:a.rate/rate,rate:a.rate,
        pos:x.loop?position%a.length:position,l:0,r:0,wantL:0,wantR:0,intercom,
        loop:!!x.loop,dead:false};
      voices.push(v);
    } else if(!x.loop&&Math.abs(position-v.pos)>a.rate*.28&&position<a.length) v.pos=position;
    v.speed=v.step*(x.rate||1);
    v.wantL=x.level*azimuthL(x.pan||0);
    v.wantR=x.level*azimuthR(x.pan||0);
  }
  function control(state){
    suspended=!!state.pause;
    if(suspended)return;
    if(state.jump){
      for(let i=0;i<voices.length;i++){
        const v=voices[i];v.dead=true;v.wantL=v.wantR=0;
      }
      for(let i=0;i<engines.length;i++){
        const e=engines[i];e.gear=e.pitch=e.shift=e.overrun=e.cut=e.thud=e.hub=e.panel=e.skin=0;e.gearSound=-1;
      }
      carbon=chip=0;
    }
    env=state;
    for(let i=0;i<engines.length;i++)engines[i].target=null;
    for(const x of state.motors){
      const e=engines[x.id];if(!e)continue;
      if(e.gear&&e.gear!==x.gear&&!state.cut&&e.gain>.003){
        e.shift=x.gear>e.gear?1:-1;e.thud=1;e.gearSound=shift&&e.shift>0?0:-1;e.cut=rate*(e.shift>0?.041:.021);
      }
      // A fresh kerb edge or a strike on the underfloor excites the sprung
      // mass. Subsequent tiles arrive at a rate set by ground speed.
      if(state.cut||x.self<=.02)e.hub=e.panel=e.skin=0;
      else if(e.last){
        const impulse=max((x.kerb-e.last.kerb)*1.39,(x.sparks-e.last.sparks)*.34);
        if(impulse>e.hub){e.hub=impulse;e.bump=0;}
      }
      e.gear=x.gear;e.target=x;
      if(!e.pitch||e.gain<1e-5){
        e.pitch=x.rpm*x.doppler;e.pan=x.pan;e.bright=filter(x.cutoff);
        e.throttle=x.gas;e.speed=x.v;
      }
    }
    // A source outside the nearest set fades to silence before being retired.
    for(let i=0;i<voices.length;i++){
      const v=voices[i];if(!v.intercom)v.wantL=v.wantR=0;
    }
    for(const x of state.clips)if(x.level>.00005)voice(x.key,x);
    if(state.radio){
      for(let i=0;i<voices.length;i++){
        const v=voices[i];if(v.intercom){v.dead=true;v.wantL=v.wantR=0;}
      }
      voice(state.radio,{level:.325},true);
    }
    if(state.strike>carbon){
      carbon=state.strike;chip=carbon;impactPan=state.strikePan;impactPhase=0;
    }
  }
  const fast=filter(4150),slow=filter(163),airSpeed=filter(2180),mid=filter(636),
    clickDecay=exp(-1/(rate*.021)),fireDecay=exp(-1/(rate*.037));
  function motor(e,n){
    const x=e.target;
    if(!x){
      if(e.gain<.00005){e.gain=0;e.gear=0;return;}
      if(!e.last)return;
    }else e.last=x;
    const c=e.last;
    const track=(1-exp(-n/(rate*.016)))/n,rotate=(1-exp(-n/(rate*.011)))/n;
    const dg=((x?c.gain:0)-e.gain)*track,dp=(c.pan-e.pan)*rotate;
    const df=(c.rpm*c.doppler-e.pitch)*rotate;
    const da=(c.gas-e.throttle)*track,db=(c.brake-e.brake)*track;
    const de=(c.deploy+.77*c.regen-e.drive)*track;
    const dl=(filter(c.cutoff)-e.bright)*track,dv=(c.v-e.speed)*track;
    const ds=(clamp(c.scrub+c.lock*.58+c.spin*.31)-e.scrub)*rotate;
    const dk=(c.kerb-e.kerb)*rotate;
    const self=c.self,gear=c.gear;
    const chassis=.17+.83*self,bite=.94+.4*env.wheel*self;
    const wheelWhine=step*46/2.1991*c.doppler;
    const windup=(.116+.023*c.gas)*step;
    const electric=step*(.184+.005*gear);
    const tires=2*sin(PI*(760+246*c.lock+86*c.spin+2*c.v)/rate);
    const squeal=.24-.14*c.lock;
    const speed=clamp(c.v/83);
    const grunt=(.76+.24*clamp((c.rpm-4100)/5800))*(.86+.14*speed);
    const resonance=2*sin(PI*(382+36*e.id%87+120*speed)/rate);
    const valveStep=step*(83+speed*31);
    const left0=azimuthL(e.pan),right0=azimuthR(e.pan);
    const lp=(azimuthL(e.pan+dp*n)-left0)/n,rp=(azimuthR(e.pan+dp*n)-right0)/n;
    const {load,lift}=e.table;
    let hub=e.hub,bump=e.bump,skin=e.skin,panel=e.panel;
    const flex=2*sin(PI*(158+12*speed)/rate);
    let texture=e.exhaust,knock=e.gearSound;
    const changeSpeed=shift?(shift.rate/rate)*(1.06+.021*e.gear+.047*(e.id%3))*c.doppler:0;
    let phase=e.phase,line=e.mesh,turb=e.turbo,power=e.electric,shaft=e.shaft;
    let gas=e.throttle,brake=e.brake,hz=e.pitch,gain=e.gain,k=e.kerb,bright=e.bright;
    let v=e.speed,drive=e.drive,scrub=e.scrub;
    let grain=e.grain,air=e.air,block=e.block,lpout=e.lp;
    let low=e.tireHi,band=e.tireBand;
    let thud=e.thud,cut=e.cut,overrun=e.overrun,burst=e.burst;
    let pointer=e.pointer,ring=e.ring,side=e.pan;
    let turbo=e.toneA,mesh=e.toneB,inlet=e.inlet,pipe=e.pipe,surge=e.surge;
    for(let i=0;i<n;i++){
      gain+=dg;side+=dp;hz+=df;gas+=da;brake+=db;drive+=de;
      bright+=dl;v+=dv;scrub+=ds;k+=dk;
      const a=noise(),b=noise();
      grain+=(a-grain)*slow;air+=(a-air)*fast;block+=(b-block)*mid;
      if(cut>0)cut--;
      thud*=clickDecay;
      burst*=fireDecay;
      const miss=1-gas;
      const grit=.092+miss*.138;
      // Cycle-to-cycle jitter and stochastic exhaust turbulence are free of
      // the loop repetition that would give a fixed RPM a static tone.
      phase+=hz*step/120*(1+grit*grain+.023*a+.033*block);
      if(phase>=2048){
        phase-=2048;
        overrun=miss*clamp(.42+.71*noise())*(.36+brake);
        if(miss>.54&&brake>.06&&noise()>.87)burst=.42+.34*brake;
      }
      const j=phase|0,u=phase-j;
      const loaded=load[j]+(load[j+1]-load[j])*u;
      const coast=lift[j]+(lift[j+1]-lift[j])*u;
      let stroke=coast+gas*(loaded-coast);
      if(exhaust){
        const q=texture|0;
        const valve=exhaust.pcm[q]+(exhaust.pcm[q+1]-exhaust.pcm[q])*(texture-q);
        stroke=stroke*(.714+.042*self)+valve*(.94-.12*self);
        texture+=grainStep*hz*(1+.042*grain);
        if(texture>=exhaust.length)texture-=exhaust.length;
      }
      const pressure=(.57+.51*gas+brake*.19)*(cut>0?.16:1)*grunt;
      const rumble=(tone(phase)+.78*tone(2*phase+90))*(.048+.097*self);
      inlet+=resonance*pipe;
      pipe+=resonance*(a-inlet-.49*pipe);
      const rush=(air*.22+block*.62+grain*.49+pipe*.48)*(.62+.5*gas);
      const gritLoad=1+.61*air+.77*block-.48*overrun;
      let out=((stroke*(.87-self*.17)+rumble)*gritLoad+rush)*pressure;
      surge+=valveStep;
      if(surge>=2048)surge-=2048;
      if(thud>.00001||burst>.00001){
        const snap=thud*(e.shift>0?.70:.67)+burst*.64;
        out+=(b*.32+block*1.65+grain*1.19+.34*tone(phase)+.45*tone(surge))*snap;
      }
      if(knock>=0){
        const q=knock|0;
        const change=shift.pcm[q]+(shift.pcm[q+1]-shift.pcm[q])*(knock-q);
        out+=change*(.27+.19*speed)*(1-knock/shift.length);
        knock+=changeSpeed;
        if(knock>=shift.length)knock=-1;
      }
      // Gear mesh is tied to wheel speed. Turbine spool lags the crank.
      // A distinct electric tone follows motor deployment and regeneration.
      line+=wheelWhine*v;
      if(line>=2048)line-=2048;
      mesh+=(hz*windup-mesh)*.00046;
      turbo+=(mesh-turbo)*.00057;
      turb+=turbo*(1+.015*grain);power+=hz*electric;shaft+=v*step;
      if(turb>=2048)turb-=2048;
      if(power>=2048)power-=2048;
      if(shaft>=2048)shaft-=2048;
      out+=chassis*(tone(line)*(.049+.039*gas)*speed+tone(turb)*(.033+.043*gas)
        +tone(power)*drive*.098+tone(phase*(12+gear))*brake*.033);
      // A resonant friction band and irregular low-frequency wheel impacts.
      low+=tires*band;
      band+=tires*(b-low-squeal*band);
      out+=(.53+.47*chassis)*bite*scrub*(.36*band+.22*air+.36*block);
      out+=k*chassis*bite*(.33*tone(shaft)+block*.71+b*.13);
      out+=c.sparks*chassis*.11*(b-air);
      if(self>.02){
        bump+=step*(63+46*hub);
        if(bump>=2048)bump-=2048;
        const push=chassis*speed*(.46*tone(bump)+1.9*block+.41*a)*hub;
        skin+=flex*panel;
        panel+=flex*(push*2.1+.19*air+.05*stroke-skin-.09*panel);
        out+=self*(push+panel*(.41+.22*speed));
        hub*=fireDecay;
      }
      lpout+=bright*(out-lpout);
      const sample=lpout*gain;
      ring[pointer]=sample;
      // Interaural time and level differences both reverse when the camera
      // turns around. The fractional delay avoids zipper noise on fast passes.
      const d=abs(side)*rate*.00056,offset=d|0,f=d-offset;
      const shade=ring[(pointer-offset)&127]*(1-f)+ring[(pointer-offset-1)&127]*f;
      left[i]+=(side>0?shade:sample)*(left0+i*lp);
      right[i]+=(side<0?shade:sample)*(right0+i*rp);
      pointer=(pointer+1)&127;
    }
    e.hub=hub;e.bump=bump;e.skin=skin;e.panel=panel;
    e.exhaust=texture;e.gearSound=knock;
    e.phase=phase;e.mesh=line;e.turbo=turb;e.electric=power;e.shaft=shaft;
    e.speed=v;e.throttle=gas;e.brake=brake;e.pitch=hz;e.pan=side;e.gain=gain;
    e.grain=grain;e.air=air;e.block=block;e.lp=lpout;e.kerb=k;e.bright=bright;
    e.drive=drive;e.scrub=scrub;e.tireHi=low;e.tireBand=band;e.pointer=pointer;
    e.cut=cut;e.thud=thud;e.overrun=overrun;e.burst=burst;e.toneA=turbo;e.toneB=mesh;
    e.inlet=inlet;e.pipe=pipe;e.surge=surge;
  }
  function speech(n){
    let talking=0;
    for(let k=voices.length-1;k>=0;k--){
      const v=voices[k],a=v.a,b=v.b;
      const blend=(1-exp(-n/(rate*(v.intercom?.003:v.loop?.032:.006))))/n;
      let p=v.pos,l=v.l,r=v.r;
      const dl=(v.wantL-l)*blend,dr=(v.wantR-r)*blend;
      if(v.intercom&&!v.dead)talking=1;
      for(let i=0;i<n;i++){
        if(p>=v.n){if(!v.loop)break;p-=v.n;}
        const j=p|0,u=p-j;
        l+=dl;r+=dr;
        const sample=a[j]+(a[j+1]-a[j])*u;
        if(v.intercom)radio[i]+=sample*l;
        else{
          left[i]+=sample*l;
          right[i]+=(b[j]+(b[j+1]-b[j])*u)*r;
        }
        p+=v.speed;
      }
      v.l=l;v.r=r;v.pos=p;
      if(p>=v.n&&!v.loop||!v.wantL&&!v.wantR&&l+r<.00003)voices.splice(k,1);
    }
    return talking;
  }
  // A four-delay orthogonal feedback network diffuses the city reflections.
  // The tunnel adds close cross-wall returns and lengthens the decay.
  const times=[.02973,.04081,.05743,.07319].map(x=>Math.round(x*rate));
  const lines=times.map(n=>new Float32Array(n));
  const history=new Float32Array(32768);
  const early=[.0081,.0138,.0237,.0497,.0711,.1337,.1949].map(x=>Math.round(x*rate));
  let d0=0,d1=0,d2=0,d3=0,w0=0,w1=0,w2=0,w3=0,ptr=0;
  let lowL=0,lowR=0,gust=0,windL=0,windR=0,farL=0,farR=0,zeroL=0,zeroR=0;
  const smooth=filter(8),visc=filter(3280),low=filter(1250),dc=filter(27),broad=filter(1680),
    gale=filter(94),breeze=filter(17),impactDecay=exp(-1/(rate*.12)),chipDecay=exp(-1/(rate*.037));
  function render(outL,outR,start=0,length=outL.length-start){
    let end=start+length;
    while(start<end){
      const n=min(chunk,end-start);
      if(suspended&&volume<.0001){
        outL.fill(0,start,end);outR.fill(0,start,end);return;
      }
      left.fill(0);right.fill(0);radio.fill(0);
      for(let i=0;i<engines.length;i++)motor(engines[i],n);
      const talk=speech(n);
      const aPan=azimuthL(impactPan),bPan=azimuthR(impactPan);
      for(let i=0;i<n;i++){
        wind+=(env.wind-wind)*smooth;
        helmet+=(env.helmet-helmet)*smooth;tunnel+=(env.tunnel-tunnel)*smooth;
        canyon+=(env.canyon-canyon)*smooth;
        volume+=((suspended?0:1)-volume)*smooth;
        duck+=(talk-duck)*(talk?.00138:.00016);
        let l=left[i],r=right[i];
        const a=noise(),b=noise();
        if(carbon>.0001){
          impactPhase+=step*(48+74*chip);
          const hit=(tone(impactPhase)*.43+a*.22)*carbon+b*chip*.39;
          l+=hit*aPan;r+=hit*bPan;carbon*=impactDecay;chip*=chipDecay;
        }
        const dry=(l+r)*.5;
        history[ptr]=dry;
        const e0=history[(ptr-early[0])&32767],e1=history[(ptr-early[1])&32767],
          e2=history[(ptr-early[2])&32767],e3=history[(ptr-early[3])&32767],
          e4=history[(ptr-early[4])&32767],e5=history[(ptr-early[5])&32767],
          e6=history[(ptr-early[6])&32767];
        ptr=(ptr+1)&32767;
        w0+=visc*(lines[0][d0]-w0);w1+=visc*(lines[1][d1]-w1);
        w2+=visc*(lines[2][d2]-w2);w3+=visc*(lines[3][d3]-w3);
        const gain=.245+.048*canyon+.122*tunnel;
        const sum=w0+w1,diff=w0-w1,comb=w2+w3,sub=w2-w3;
        lines[0][d0]=l*.52+(sum+comb)*gain;
        lines[1][d1]=r*.52+(diff+sub)*gain;
        lines[2][d2]=e2*.56+(sum-comb)*gain;
        lines[3][d3]=e1*.56+(diff-sub)*gain;
        if(++d0===times[0])d0=0;
        if(++d1===times[1])d1=0;
        if(++d2===times[2])d2=0;
        if(++d3===times[3])d3=0;
        const late=(.16+.19*canyon)*(.99-.48*helmet);
        const wet=late+.68*tunnel;
        l+=(e3*.56+e5*.40+e6*.17)*late+(w0-w2+.55*w3)*wet+tunnel*(.42*e0+.31*e2);
        r+=(e4*.61+e6*.43+e5*.13)*late+(w1+w2-.58*w3)*wet+tunnel*(.45*e1+.26*e3);
        lowL+=low*(l-lowL);lowR+=low*(r-lowR);
        l+=helmet*.64*(lowL-l);r+=helmet*.64*(lowR-r);
        // Turbulence travels through the car and the visor. Independent upper
        // bands preserve width even when the engine is directly behind you.
        gust+=breeze*(a-gust);
        windL+=gale*(a-windL);windR+=gale*(b-windR);
        farL+=broad*(a-farL);farR+=broad*(b-farR);
        const buffeting=(.58+abs(gust)*5.4)*wind*(1-.52*tunnel);
        l+=buffeting*(windL*.93+farL*.31+gust*.82+a*.016);
        r+=buffeting*(windR*.93+farR*.31+gust*.82+b*.016);
        const bed=1-.24*duck;
        l=l*bed+radio[i];r=r*bed+radio[i];
        zeroL+=dc*(l-zeroL);zeroR+=dc*(r-zeroR);
        const x=(l-zeroL)*1.56,y=(r-zeroR)*1.56;
        outL[start+i]=volume*x/sqrt(1+1.17*x*x);
        outR[start+i]=volume*y/sqrt(1+1.17*y*y);
      }
      start+=n;
    }
  }
  return {control,render};
}
