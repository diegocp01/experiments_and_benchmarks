import {hoofBeats,bridleRoad,cavalryAngles,riderGap} from './tracks.js';
import {detailLoops} from './acoustics.js';
// The Last Watch. Original score in D minor, 32 bars of 4/4 at 96 bpm.
// Orchestra and foley share an offline Web Audio graph, including the same acoustic space.
import {bank} from './instruments.js';
import {shots,storms,bells,intensity} from './score.js';
import {loop,TAU,PI,sin,cos,random,abs,max,min,mod,clamp,mix,floor,smooth} from './math.js';
const D=[38,45,50,53,57,62],Bb=[34,41,46,50,53,58],F=[41,48,53,57,60,65],G=[31,38,43,46,50,55],A=[33,40,45,49,52,57],C=[36,43,48,52,55,60],Gs=[31,38,43,47,50,55],Am=[33,40,45,48,52,57];
const sequence=[D,Bb,F,C,D,G,Am,D, D,Gs,C,D,Bb,G,A,A, D,C,Bb,Am,G,Bb,A,D, Bb,C,D,G,A,D,Bb,A];
// Phrase entries give the onset in beats, MIDI pitch and sustained length in beats.
const tune=[
 [[0,62,1.49],[1.5,65,.46],[2,69,1.85]],[[0,70,1.44],[1.5,69,.41],[2,65,1],[3,62,.891]],
 [[0,60,1.21],[1.5,62,.43],[2,65,1.891]],[[0,67,1.94],[2,64,.74],[3,60,.842]],
 [[0,57,1.451],[1.5,60,.444],[2,62,1.794]],[[0,65,.846],[1,67,.895],[2,70,.918],[3,69,.772]],
 [[0,67,.861],[1,64,.84],[2,60,.432],[2.5,62,.441],[3,64,.821]],[[0,62,3.189]],
 [[0,74,1.451],[1.5,72,.5],[2,69,1.41],[3.5,65,.46]],[[0,67,1.495],[1.5,69,.411],[2,71,.931],[3,74,.97]],
 [[0,72,2.141],[2.5,67,.487],[3,64,.732]],[[0,65,.943],[1,64,.431],[1.5,60,.448],[2,62,1.81]],
 [[0,58,.971],[1,62,.979],[2,65,1.912]],[[0,67,.901],[1,70,.988],[2,74,1.372],[3.5,72,.471]],
 [[0,69,1.251],[1.5,67,.435],[2,64,.896],[3,61,.864]],[[0,57,2.453],[3,61,.811]],
 [[0,62,.788],[1,69,.391],[1.5,69,.319],[2,74,1.394],[3.5,72,.394]],[[0,72,.92],[1,67,.921],[2,64,1.473],[3.5,62,.493]],
 [[0,65,.741],[1,62,.412],[1.5,65,.338],[2,70,1.922]],[[0,69,1.124],[1.5,67,.481],[2,64,.974],[3,60,.85]],
 [[0,62,.791],[1,67,.872],[2,70,1.415],[3.5,69,.471]],[[0,65,1.342],[1.5,62,.42],[2,58,.961],[3,65,.865]],
 [[0,64,1.24],[1.5,61,.441],[2,57,.953],[3,61,.823]],[[0,62,1.82],[2,65,.848],[3,69,.925]],
 [[0,70,1.37],[1.5,74,.43],[2,77,1.74]],[[0,76,1.931],[2,72,.81],[3,67,.79]],
 [[0,69,.873],[1,74,.91],[2,77,1.391],[3.5,76,.419]],[[0,74,1.39],[1.5,72,.482],[2,70,1.71]],
 [[0,69,1.54],[2,64,.791],[3,61,.91]],[[0,62,3.528]],[[0,58,1.619],[2,53,1.293]],[[0,52,2.103],[3,57,.772]]
];
const bar=2.5,beat=bar/4;
import {mixer} from './mixer.js';
export function compose(rate,{musicOnly=false}={}) {
 const {context,channel,play,dry,room}=mixer(rate),voice=bank(context),r=random(270134);
 const strings=channel(.84,.43,9100),lead=channel(.872,.423,7600),percussion=channel(.89,.312),ambience=channel(.84,.153,6900),far=channel(.91,.548,4700);
 const note=(type,pitch,t,len,amp,pan,a=.096,release=.261,bus=strings)=>{
  let nearest=Math.round(pitch/4)*4;
  let ratio=2**((pitch-nearest)/12);
  play(bus,voice.ensemble(type,nearest),t,amp*r(.926,1.074),pan,ratio,len+release,a,release);
 };
 const pluck=(p,t,v,q)=>play(lead,voice.lute(p),t,v,q,1);
 const drum=(name,t,v,q=0,ratio=1)=>play(percussion,voice.drum(name,r.int(0,2)),t,v,q,ratio*r(.946,1.054));

 for(let i=0;i<32;i++) {
  const t=i*bar,ch=sequence[i],e=intensity(t+1),race=i>=16&&i<29;
  const swell=.7+e*.39;
  // A sustained fifth under the changing inner voices.
  note('bow',ch[0],t-.047,2.563,.201*swell,-.27,.214,.396);
  note('bow',ch[1],t+.031,2.434,.136*swell,.27,.197,.389);
  if(i>=4&&i<30)note('bow',ch[3],t-.037,2.342,.105*swell,-.473,.218,.46);
  if(i>=8&&i<30) {
   note('choir',ch[3]+12,t-.066,2.563,.085+.046*e,.43,.341,.582);
   note('choir',ch[2],t+.03,2.432,.109,-.1,.324,.519);
  }
  let arpeggio=i%2?[2,4,3,4,5,3,4,3]:[2,3,4,2,5,4,3,4];
  for(let j=0;j<8;j++){
   let k=t+j*beat*.5+r(-.01,.012),f=j%4===0?1:.67;
   if((i<16||i>28)&&!(j===6&&i%3===2))pluck(ch[arpeggio[j]]+12,k,(.084+.015*swell)*f,i%2?-.44:.42);
   if(i>=5&&i<29){
    const p=ch[[0,2,1,2,0,3,2,1][j]]+(i>20&&j===6?12:0);
    note('bow',p,k,.154,(race?.159:.116)*f,-.091,.035,.132);
   }
   if(race&&j%2===1)drum('shake',k,.042+.028*e,.37,1.151);
  }
  let type=i<4?'pipe':i<8?'reed':i<12?'bow':i<16?'brass':i<24?'bow':i<30?'brass':'pipe';
  for(let [pos,pitch,len] of tune[i]) {
   let time=t+pos*beat+r(-.01,.011);
   let low=type==='brass'||(type==='reed'&&i<7);
   note(type,pitch-(low?12:0),time,len*beat,.143+.041*e,.095,min(.114,len*beat*.276),.232,lead);
   if(i>=18&&i<29)note(type==='brass'?'bow':'brass',pitch-(low?0:12),time+.033,len*beat,.115,-.239,.088,.195,lead);
   if(i===3||i===7||i===15||i===23)pluck(pitch+12,time+.125,.043,.37);
  }
  if(i<29)drum('drum',t,.232+.133*e,-.086,i%4===0?.81:1);
  if(i>2&&i<29){
   drum('drum',t+beat*2,.163+.107*e,.14,1.067);
   if(i%2||race)drum('frame',t+beat*1.5,.16*e,-.479,.87);
   drum('frame',t+beat*3,.102+.117*e,.289,.849);
   if(race){
    drum('drum',t+beat*2.75,.206,-.241,.839);
    drum('frame',t+beat*.75,.132,.347,1.14);
    if(i%4===3)for(let k=0;k<4;k++)drum('frame',t+(3+k*.25)*beat,.084+k*.031,-.25+.141*k,.914);
   }
  }
  
 }

 if(!musicOnly){
 for(let i=0;i<bells.length;i++)play(far,voice.bell(i%4===1?57:50),bells[i],i%4===0?.18:.137,.215);
 for(let i=0;i<64;i++)play(far,voice.bell(76,true),i*1.25,.022*r(.78,1.04),.076,r(.986,1.013));
 
 // Wind, fire, distant voices and the rolling gait of passing horses.
 for(let i=0;i<16;i++){
  let t=i*5;
  play(ambience,voice.noise('wind',i%2),t,.116,i%2?-.59:.617,1,10,2.55,2.426);
  play(ambience,voice.noise('flame',i%3),t,.083,i%2?.65:-.67,1,9,1.32,1.946);
  play(far,voice.noise('crowd',i%2),t,.059+.066*intensity(t),i%2?.48:-.542,1,6.4,.953,1.412);
  if(i%2||i>9)play(far,voice.noise('shout',i%3),t+r(.6,3),.084+.048*intensity(t),r(-.71,.71),r(.819,1.024));
 }
 for(let j=0;j<379;j++)play(ambience,voice.noise('crack',j%6),r(0,80),r(.012,.044),r(-.94,.94),r(.54,1.452));
 // A broad stereo bed follows the four groups as they circle the field.
 // Nearby groups also have a distinct, listener-relative track.
 const hooves=random(71046);
 for(let start of cavalryAngles) {
  const a=start-riderGap*2;
  for(const beat of hoofBeats(a))for(let lap=0;lap<2;lap++){
   const t=beat.t+40*lap;
   const theta=bridleRoad.angle(a-t*TAU/40);
   const front=smooth(.469,.981,cos(theta)),k=beat.leg;
   const gain=(k===2?.143:k===3?.102:.086)*(.117+.86*front);
   play(ambience,voice.drum('hoof',k),t,gain,sin(theta)*.781,hooves(.827,1.072));
  }
 }
 for(let s of storms){
  play(far,voice.noise('thunder',s.place[0]<0?0:1),s.time+.794,.747*s.power,clamp(s.place[0]/86,-.45,.45),s.power>1?.884:.97);
 }
 for(let e of shots){
  const from=[-.781,.874,.219,-.913,.639,-.31,.91,-.741][e.from],to=e.to[0]/47;
  const mortar=e.from===0||e.from===7;
  play(far,voice.noise(mortar?'report':'release',e.id%3),e.launch,mortar?.474:.204,from,r(.873,1.107));
  play(ambience,voice.noise('flight',e.id%3),e.land-1.88,.128*e.power,from*.87,1,1.98,.14,.22,to);
  play(far,voice.noise(e.water?'water':'crash',e.id%3),e.land,(e.water?.379:.644)*e.power,to,r(.839,1.111));
  if(!e.water){
   for(let k=0;k<10;k++)play(ambience,voice.noise('stone',k%4),e.land+r(.04,.341)+k*.115,.179*e.power*(1-k*.078),to+r(-.157,.157),r(.571,1.422));
  }
 }
 }
 const hall=voice.reverb();
 return {dry,room,impulse:[hall.getChannelData(0),hall.getChannelData(1)]};
}
if(typeof self!=='undefined'&&typeof document==='undefined'){
 self.onmessage=({data:{rate,events,detail,musicOnly}})=>{
  if(detail){
   const loops=detailLoops();
   self.postMessage(loops,Object.values(loops).map(a=>a.buffer));
   return;
  }
  for(let e of events)Object.assign(shots[e.id],e);
  const tracks=compose(rate,{musicOnly});
  self.postMessage(tracks,[...tracks.dry,...tracks.room,...tracks.impulse].map(a=>a.buffer));
 };
}
