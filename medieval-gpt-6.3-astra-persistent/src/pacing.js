// Adjust the internal render targets only. The CSS size, lens, simulation
// clock and scene content stay identical at every pixel density.
const factors=[1,.82,.66];

export function resolutionControl(){
 let span=0,count=0,slow=0,tier=0,headroom=0,fastWindows=4;
 function reset(){
  span=count=slow=headroom=0;
 }
 function observe(seconds,visible=true){
  if(!visible||seconds>.5){reset();return false}
  if(!(seconds>0))return false;
  span+=Math.min(seconds,.15);
  count++;
  if(seconds>1/28)slow++;
  if(span<2.75)return false;
  const strained=span/count>1/28&&slow>count*.25;
  const fast=span/count<1/50&&slow<count*.02;
  span=count=slow=0;
  headroom=fast&&tier>0?headroom+1:0;
  if(strained&&tier<factors.length-1){
   tier++;
   return true;
  }
  if(headroom>=fastWindows){
   tier--;headroom=0;
   // Back off between attempts on hardware that can just reach
   // refresh rate at the lower scale but stalls at the higher one.
   fastWindows=Math.min(16,fastWindows+2);
   return true;
  }
  return false;
 }
 return {observe,reset,get scale(){return factors[tier]}};
}
