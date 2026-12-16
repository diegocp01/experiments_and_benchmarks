// The same fifteen seconds, intercut between the moving and fixed cameras.
// Boundaries are aligned to a 48 fps frame and shared with the sound mix.
export const cut=[0,1.625,3.25,4.625,6.25,10.75,15];
export function shot(t) {
 for(let i=1;i<cut.length;i++)if(t<cut[i])return i-1;
 return cut.length-2;
}
export const angleOf=segment=>segment===3?0:segment===4?1:2;
export function filmSound(buffers){
 const {sampleRate,length}=buffers[0];
 const bed=new AudioBuffer({sampleRate,length,numberOfChannels:2});
 for(let i=0;i<2;i++){
   const [,over,near]=buffers.map(b=>b.getChannelData(i));
   const out=bed.getChannelData(i);
   const ramp=(a,b,t)=>{
     const h=Math.min(1,Math.max(0,(t-a)/(b-a)));
     return h*h*(3-2*h);
   };
   for(let n=0;n<length;n++){
     const t=n/sampleRate;
     const p=ramp(cut[2]-.73,cut[3]+.79,t);
     const c=ramp(cut[5]-.16,cut[5]+.32,t);
     const grow=.348+.43*ramp(0.,3.37,t);
     const position=i===0?-1:1;
     const pan=(ramp(3.47,6.28,t)-.53)*(1.-ramp(6.19,6.63,t))*.34*position;
     const pass=near[n]*grow*(1.-.83*p)*(1.-ramp(4.85,6.,t))+over[n]*(.13+.87*p)*(1.+pan);
     out[n]=Math.max(-.976,Math.min(.976,(pass*(1-.324*c)+near[n]*.72*c)*(1-.89*ramp(13.19,15,t))));
   }
 }
 return bed;
}
