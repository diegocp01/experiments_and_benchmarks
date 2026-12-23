import {index} from './index.js';

export const bankPath='assets/sound/riviera.bin';

// Signed log companding preserves the many quiet signals and makes local
// playback independent of native MP3/AAC decoders and their encoder delays.
export function decodeBank(bytes) {
  const data=bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const curve=new Float32Array(256);
  for(let i=-127;i<=127;i++)curve[i+128]=Math.sign(i)*(Math.pow(256,Math.abs(i)/127)-1)/255;
  const bank={};
  for(const [name,[start,length,rate]] of Object.entries(index)){
    if(start+length>data.length)throw Error('Incomplete sound bank');
    const pcm=new Float32Array(length+1);
    for(let i=0;i<length;i++)pcm[i]=curve[data[start+i]];
    pcm[length]=pcm[0]; // Sentinel for interpolation at a loop boundary.
    bank[name]={pcm,rate,length};
  }
  return bank;
}
export function duration(name) {
  // A stereo clip is stored as identically timed L and R stems.
  const entry=index[name]||index[name+'L'];
  return entry?entry[1]/entry[2]:0;
}
