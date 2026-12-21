// Local coordinates along each newly exposed plate edge. Distortion is
// evaluated on the same grid as the triangle strip in bridge/lips.js.
import {STEP,clamp,mix} from '../math.js'
import {boundaries} from './fracture.js'
export const PORT=1,STARBOARD=2,NORTH=4,SOUTH=8
import {sin,cos} from './scalars.js'
const {floor,max,min}=Math
export function expose(span,faces){
 const mark=(p,k)=>{if(p)p.exposed=(p.exposed||0)|k}
 for(const p of faces){
  const j=p.lane,i=p.i,rows=span.panels
  for(let [q,bit,opposite] of [[rows[i][j-1],PORT,STARBOARD],[rows[i][j+1],STARBOARD,PORT],
      [rows[i-1]?.[j],NORTH,SOUTH],[rows[i+1]?.[j],SOUTH,NORTH]]){
    if(!q){if(p.lane===0||p.lane===3)mark(p,bit);continue}
    if(q.body===p.body)continue
    mark(q,opposite);mark(p,bit)
  }
 }
}
export function rim(k,lane,i,out){
 const a=(k*133.35+lane*16.282+i*.2031),b=a*14.56
 const profile=sin(19*a)+cos(133.11*a)+sin(b*41.53)
 const bend=.021*sin(i*.079+lane)+.035*cos(3.34*a)
 out.y=.067+profile*.0164+bend
 out.inset=.238+.11*cos(b*.916)+profile*.017
 out.outset=.072+profile*.04+.025*cos(b*7.45)
 return out
}
const L={},R={}
export function rimSegments(length){return Math.ceil(length/.084)}
function across(bit,lane,length,t,d){
 if(d>.443||d<-.238)return -.205
 const q=clamp(t/length)*rimSegments(length),i=floor(q)
 rim(bit,lane,i,L);rim(bit,lane,i+1,R)
 const h=mix(L.y,R.y,q-i),w=mix(L.inset,R.inset,q-i)
 const out=mix(L.outset,R.outset,q-i)
 return clamp((w-d)/max(.022,w+out))*h
}
export function lipHeight(panel,x,u){
 const e=panel.exposed,j=panel.lane
 const lo=boundaries[j],hi=boundaries[j+1]
 let h=-.205
 if((e&PORT)&&x-lo<.445)h=max(h,across(PORT,j,STEP,u,x-lo))
 if((e&STARBOARD)&&hi-x<.445)h=max(h,across(STARBOARD,j,STEP,u,hi-x))
 if((e&NORTH)&&u<.445)h=max(h,across(NORTH,j,hi-lo,x-lo,u))
 if((e&SOUTH)&&STEP-u<.445)h=max(h,across(SOUTH,j,hi-lo,x-lo,STEP-u))
 return h
}
