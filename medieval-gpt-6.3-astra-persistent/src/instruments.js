// Acoustic approximations synthesised from harmonic series, delay lines and filtered noise.
// The samples only live in memory. Each instrument is rendered at the session's sample rate.
import {random,TAU,sin,cos,PI,smooth,clamp,mix,floor,abs,mod,max,min} from './math.js';
export const hz=midi=>440*2**((midi-69)/12);
const gauss=(v,c,w)=>Math.exp(-(((v-c)/w)**2));
function spectrum(kind,f,h) {
 const q=f*h;
 if(kind==='bow')return (.55+1.6*gauss(q,477,201)+.82*gauss(q,1210,386)+.54*gauss(q,2700,590))*Math.pow(h,-1.21)*Math.exp(-q/6200);
 if(kind==='brass')return (.48+1.21*gauss(q,596,331)+.276*gauss(q,1210,273))*Math.pow(h,-.93)*Math.exp(-q/3550);
 if(kind==='pipe')return [0,1,.233,.109,.034,.069,.031,.018,.007,.008][h]||0;
 if(kind==='reed')return (h%2?1:.38)*(.81+1.5*gauss(q,1320,451))*Math.pow(h,-1.14)*Math.exp(-q/4100);
 if(kind==='choir')return (.12+gauss(q,589,108)*2.6+gauss(q,1021,129)*1.42+gauss(q,2300,279)*.54)*Math.pow(h,-1.11);
 return 0;
}
export function bank(ctx) {
 const rate=ctx.sampleRate,store=new Map();
 function make(key,dur,fn,unit=1,stereo=false){
  if(store.has(key))return store.get(key);
  const n=Math.ceil(dur*rate);
  let b=ctx.createBuffer(stereo?2:1,n,rate),peak=.001;
  for(let j=0;j<b.numberOfChannels;j++){
   let data=b.getChannelData(j),r=random(1321+j*157+[...key].reduce((p,c)=>((p<<5)-p+c.charCodeAt(0))|0,711));
   fn(data,n,r,j);
   const fade=min(100,n>>3);
   for(let i=0;i<n;i++){
    data[i]*=min(1,i/fade,(n-1-i)/fade);peak=max(peak,abs(data[i]));
   }
  }
  for(let c=0;c<b.numberOfChannels;c++){
   let v=b.getChannelData(c);for(let i=0;i<n;i++)v[i]*=unit/peak;
  }
  store.set(key,b);return b;
 }
 function ensemble(kind,midi){
  // The longest choral note and its release occupy 3.53 seconds after
  // pitch shifting. No need to synthesise the unused end of each note.
  return make(kind+midi,3.626,(data,n,r)=>{
   const base=hz(midi),players={bow:6,choir:7,pipe:1,brass:3,reed:2}[kind],size=2048;
   for(let j=0;j<players;j++) {
    const wt=new Float32Array(size);
    for(let h=1;h*base<Math.min(9500,rate*.42)&&h<62;h++){
     let level=spectrum(kind,base,h)*r(.74,1.14);
     if(level<.0003)continue;
     let phase=r(0,TAU);
     for(let i=0;i<size;i++)wt[i]+=sin(i*TAU*h/size+phase)*level;
    }
    let detune=1+(j-(players-1)*.5)*.00171;
    let inc=base*detune*size/rate,pos=r(0,size-1);
    let freq=r(4.09,5.76)*TAU/rate,rate1=r(.17,.69)*TAU/rate,theta=r(0,TAU);
    const vibrato=kind==='choir'?.00611:kind==='brass'?.00124:kind==='bow'?.00324:.00263;
    let burst=0,velocity=.95;
    for(let i=0;i<n;i++){
     // Update slow bow pressure and pitch drift at control rate.
     if(!(i&31)) {
      let mod=sin(i*rate1+theta);
      let vib=sin(i*freq+theta+mod*.78)*vibrato;
      velocity=inc*(1+vib+mod*.00189);
      burst=.849+.13*cos(i*rate1*2+theta)+.053*sin(i*freq*.92+theta);
     }
     const k=pos|0;
     data[i]+=(wt[k]+(wt[(k+1)&(size-1)]-wt[k])*(pos-k))*burst;
     pos+=velocity;if(pos>=size)pos-=size;
    }
   }
   let v=0;
   const air=kind==='pipe'?.096:kind==='bow'?.048:.037;
   for(let i=0;i<n;i++){
    v=.835*v+r(-1,1)*.165;
    data[i]+=v*air;
   }
  });
 }
 function lute(midi) {
  return make('gut'+midi,3.48,(data,n,r)=>{
   let f=hz(midi);
   for(let j=0;j<2;j++){
    let len=Math.max(6,Math.round(rate/(f*(j?1.0031:.9971))-.5));
    let string=new Float32Array(len),pos=0,prev=0;
    for(let i=0;i<len;i++)string[i]=r(-.6,.6)+sin(i/len*TAU)*.53;
    for(let i=0;i<n;i++){
     let v=string[pos],pluck=string[(pos+Math.floor(len*.22))%len];
     data[i]+=(v-.34*pluck)*Math.exp(-i/(rate*.941));
     string[pos]=(v*.4967+prev*.4999);
     prev=v;if(++pos===len)pos=0;
    }
   }
  });
 }
 function bell(midi,small=false){
  const f=hz(midi);
  return make('bell'+midi+(small?'s':''),small?1.87:8.34,(v,n,r)=>{
   const partials=small?[[1,.97,4.12],[1.52,.54,5.24],[2.96,.44,7.28],[4.68,.52,7.2],[6.15,.44,10.27]]:
     [[.501,.64,.552],[.998,.82,.73],[1.003,.36,.679],[1.198,.44,.981],[1.499,.175,1.6],[2.005,.62,1.376],[2.752,.238,1.41],[3.017,.141,1.82],[4.124,.163,2.119],[5.983,.178,3.52],[8.86,.102,7.13]];
   for(let [ratio,amp,damp] of partials){
    let a=r(0,TAU),w=f*TAU*ratio/rate,k=Math.exp(-damp/rate),q=amp;
    for(let i=0;i<n;i++){
     v[i]+=q*sin(w*i+a);q*=k;
    }
   }
   for(let i=0;i<rate*.073;i++)v[i]+=r(-.19,.19)*Math.exp(-i/rate*132);
  });
 }
 function drum(kind,j=0){
  return make(kind+j,kind==='drum'?2.23:.706,(v,n,r)=>{
   let body=0,shell=0,skin=0,air=0,noise=0;
   const large=kind==='drum',shoe=kind==='hoof',frame=kind==='frame',delay=shoe?.097:frame?.23:.55;
   const f=large?55:shoe?r(114,161):frame?149:344;
   let f0=f*r(.931,1.058);
   for(let i=0;i<n;i++){
    let t=i/rate;
    let q=f0*(1+.87*Math.exp(-t*27));
    body+=TAU*q/rate;shell+=TAU*q*1.674/rate;skin+=TAU*q*2.456/rate;
    let a=r(-1,1);air=air*.95+a*.05;noise=noise*.62+a*.38;
    let d=sin(body)*.95+sin(shell+.6)*.38+sin(skin+.31)*.19;
    v[i]=d*Math.exp(-t/delay)+(noise*.61+air*1.921)*Math.exp(-t*10.3)+a*(shoe?.578:frame?.763:.327)*Math.exp(-t*75);
    if(shoe)v[i]*=Math.exp(-t*23.2);
    if(kind==='shake')v[i]=(a-noise)*Math.exp(-t*28);
   }
  });
 }
 function noise(kind,idx=0) {
  const length={wind:10.63,flame:9.19,crack:.186,stone:.821,crash:3.32,flight:2.12,release:1.24,report:3.651,water:3.25,thunder:7.31,crowd:6.5,shout:2.186}[kind];
  return make(kind+idx,length,(v,n,r)=>{
   let a=0,b=0,c=0,d=0,p=0,g=0,h=0;
   const timbre=r(.876,1.21);
   let vol=0;
   for(let i=0;i<n;i++){
    const t=i/rate,f=i/n,x=r(-1,1);
    a+=.009*(x-a);b+=.032*(x-b);c+=.148*(x-c);d+=.418*(x-d);
    let body=(b-a)*3.3,rumble=a*5.4,air=c-b,hi=x-d;
    if(kind==='wind')v[i]=(body*.08+rumble*.25+air*.034)*(.78+.133*sin(t*2.041)+.064*sin(t*5.44));
    if(kind==='flame'){
     if(r()<.000703)vol=r(.051,.612);
     vol*=.989;
     v[i]=body*.05+rumble*.089+air*.054+vol*(hi*.58+air);
    }
    if(kind==='crack')v[i]=(hi*.84+c*.68)*Math.exp(-t*97);
    if(kind==='crash'||kind==='thunder') {
     const boom=kind==='crash',mult=boom?1.83:.597;
     let a0=Math.exp(-t*mult);
     let echoes=.2+sin(t*3.847)**2*.44+.146*cos(t*13.52)+.164*sin(t*8.26)**2;
     p+=TAU*(boom?37:31)*timbre*(1+1.361*Math.exp(-t*18))/rate;
     v[i]=(rumble*1.74+sin(p)*.49*Math.exp(-t*3.26)+body*.62)*a0*(boom?1:echoes*1.42);
     v[i]+=(air*1.73+hi*.446)*Math.exp(-t*(boom?14.838:5.06));
    }
    if(kind==='stone'){
     p+=TAU*(224*timbre+53*sin(t*17))/rate;
     v[i]=(body+.83*(d-c)+.379*sin(p))*Math.exp(-t*20.6)+.369*hi*Math.exp(-t*78);
    }
    if(kind==='flight'){
     let pan=smooth(0,.81,f)*smooth(1,.86,f);
     p+=TAU*(392-157*f+8.8*sin(7*t))*timbre/rate;
     v[i]=pan*(body+.62*air+.61*rumble+.06*sin(p));
    }
    if(kind==='report'){
     // A short report, then two quieter returns from the stone wall.
     p+=TAU*(43+86*Math.exp(-t*22))*timbre/rate;
     let pulse=Math.exp(-t*3.87);
     const back=(delay)=>t>delay?Math.exp(-(t-delay)*5.41):0;
     const slap=.624*back(.181)+.41*back(.382)+.299*back(.776);
     v[i]=(.619*body+1.497*rumble+.56*sin(p)*pulse)*(pulse+slap)
          +(1.55*hi+.971*air+body)*Math.exp(-t*26.9)
          +.421*air*slap+.296*rumble*Math.exp(-t*1.6);
    }
    if(kind==='release'){
     p+=TAU*(111+281*f)*timbre/rate;
     v[i]=(.74*body+.56*rumble+.236*sin(p))*Math.exp(-t*4)+(c-b)*smooth(0,.111,f)*smooth(.85,.24,f);
    }
    if(kind==='water'){
     v[i]=(1.064*rumble+body*.81)*Math.exp(-t*2.9)+(.21*hi+.91*air)*Math.exp(-t*1.31)*(.749+.229*sin(t*9.03));
    }
    if(kind==='shout'||kind==='crowd')v[i]=.135*body+.051*air;
   }
   if(kind==='shout'||kind==='crowd'){
    const sh=kind==='shout';
    for(let j=0;j<(sh?11:42);j++){
     const t0=r(0,sh?.349:length-.47),dur=r(.41,1.366),freq=r(91,214);
     let start=floor(t0*rate),phase=r(0,TAU),end=min(n,start+floor(dur*rate));
     for(let i=start;i<end;i++){
      const t=(i-start)/rate,rel=t/dur;
      phase+=TAU*freq*(.86+.34*sin(PI*rel)+.076*sin(17*t))/rate;
      v[i]+=.173*(sin(phase)+.81*sin(phase*2)+.583*sin(phase*4)+.416*sin(phase*5)+.193*sin(phase*7))*smooth(0,.16,rel)*smooth(1,.45,rel);
     }
    }
   }
  });
 }
 function reverb(){
  return make('hall',3.226,(v,n,r)=>{
   let b=0;
   for(let i=0;i<n;i++){
    let t=i/rate;
    b=mix(b,r(-1,1),.483);
    v[i]=t>.026?b*Math.exp(-t*2.187):0;
   }
   for(let k=0;k<24;k++){
    const t=r(.014,.113);v[floor(rate*t)]+=r(-2.1,2.1);
   }
  },1,true);
 }
 return {ensemble,lute,drum,noise,bell,reverb};
}
