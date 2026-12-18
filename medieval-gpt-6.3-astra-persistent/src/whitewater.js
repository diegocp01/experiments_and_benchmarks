// Playback order is by time, whereas the compressed stream follows each
// parcel. Build adjacent pairs once. Jumping backwards, including across
// the loop, needs the same single upload as advancing by one frame.
export function unpackWater(buffer){
 const view=new DataView(buffer);
 const n=view.getUint32(0,true),frames=view.getUint32(4,true);
 const tracks=view.getUint32(8,true),count=view.getUint32(12,true);
 const about=16+2*n*n*frames;
 if(n!==112||frames!==101||count<tracks||about+12*tracks+8*count!==buffer.byteLength)throw Error('Incomplete water simulation');
 const pool=new Uint8Array(buffer,16,about-16);
 const offset=new Uint32Array(frames),length=new Uint32Array(frames);
 let y=about;
 for(let i=0;i<tracks;i++){
  const start=view.getUint8(y),run=view.getUint8(y+1);
  if(run<2||start+run>frames)throw Error('Bad water trajectory');
  for(let f=0;f<run-1;f++)length[start+f]++;
  y+=run*8+4;
 }
 for(let j=1;j<frames;j++)offset[j]=offset[j-1]+length[j-1];
 if(offset[frames-1]!==count||y!==buffer.byteLength)throw Error('Truncated water trajectories');
 const data=new Int16Array(9*count),at=offset.slice(),input=new Int16Array(buffer);
 y=about/2;
 for(let i=0;i<tracks;i++){
  const tag=input[y++],seed=input[y++],start=tag&255,run=tag>>>8;
  let x=input[y++],h=input[y++],z=input[y++],w=input[y++],a=0,b=0,c=0;
  for(let j=1;j<run;j++){
   const k=9*at[start+j-1]++;
   data[k]=x;data[k+1]=h;data[k+2]=z;data[k+3]=w;
   x+=a+=input[y++];h+=b+=input[y++];z+=c+=input[y++];w=input[y++];
   data[k+4]=x;data[k+5]=h;data[k+6]=z;data[k+7]=w;data[k+8]=seed;
  }
 }
 return {pool,n,frames,data,offset,length};
}

export const inlet=`
uniform vec4 poolStrike;
uniform vec2 incoming;
mat2 toWorldXZ(){
 return mat2(incoming,vec2(-incoming.y,incoming.x));
}
`;

// This load has a single trajectory in the clock, well separated from
// the others. A smaller stone scales length by its diameter ratio and
// time by the square root of that ratio to keep gravity unchanged.
export function impactFrame(event,shot,direction){
 if(!event){shot.w=0;return}
 const {cue,age}=event;
 const scale=Math.sqrt(cue.power/.827);
 const frame=age*40/Math.sqrt(scale);
 if(frame>=100||frame<0){shot.w=0;return}
 const [x,,z]=cue.to;
 direction.set(x-cue.source[0],z-cue.source[2]).normalize();
 shot.set(x,z,frame,scale);
}
