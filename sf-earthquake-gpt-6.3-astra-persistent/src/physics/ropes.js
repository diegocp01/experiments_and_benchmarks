// Fixed-step, unilateral (tension-only) cable constraints. The lower remnant
// can land on the deck, slide into traffic and follow its actual attachment.
import {point,advance,integrate} from './frame.js'
import {clamp,mix,STEP} from '../math.js'
import {sin,cos,hypot} from './scalars.js'
const {abs,min,max,sqrt}=Math
const scratch={},anchor={x:0,y:0,z:0}
function attachment(span,node,e,top,out){
 if(top){out.x=e*11.14+node.cx;out.y=node.cy+e*node.ct;out.z=-node.s;return}
 let x=11.14*e,p=span.edges[node.i]?.[e<0?0:1]?.pose
 if(p){
 out.x=p.x0+x*p.ux0;out.y=p.y0+p.uy0*x+.17;out.z=p.z0+p.uz0*x
 }else{out.x=x+node.x;out.y=node.y+node.r*x+.17;out.z=-node.s}
}
export function breakRope(span,n,e){
 const top={},bot={}
 attachment(span,n,e,true,top);attachment(span,n,e,false,bot)
 const length=max(1,hypot(top.x-bot.x,top.y-bot.y,top.z-bot.z))
 let ratio=clamp(.44+.23*cos(n.i*1.8+e)+.19*sin(n.i*2.71),.27,.87)
 if((n.i===56||n.i===span.firstSplice)&&e===1)ratio=clamp(1-9.24/length,.72,.94)
 const power=clamp((length+8)/80,.16,1),sound=span.emit('snap',mix(top.x,bot.x,ratio),mix(top.y,bot.y,ratio),-n.s,power,{i:n.i,side:e,length})
 const segments=[]
 for(let fixedTop of [true,false]){
 let portion=fixedTop?ratio:1-ratio,total=length*portion
 const count=clamp(Math.ceil(total/2.75),3,38)
 const points=[]
 for(let j=0;j<=count;j++){
 let u=j/count,w=fixedTop?ratio*u:1-(1-ratio)*u
 let v=-e*(7.3+3.6*sin(n.i*2.139))*u
 let y=power*(fixedTop?16:-13)*u*u
 let z=(4.7*cos(n.i*3.02)+1)*u
 points.push(point(mix(top.x,bot.x,w),mix(top.y,bot.y,w),-n.s,v,y,z))
 }
 segments.push({fixedTop,points,rest:total/count*.988,active:true,index:0})
 }
 return {i:n.i,e,segments,age:0,hit:-1,id:sound.id}
}
function limit(a,b,rest,first){
 let x=b.x-a.x,y=b.y-a.y,z=b.z-a.z
 let d2=x*x+y*y+z*z
 if(d2<=rest*rest)return
 let factor=(1-rest/sqrt(d2))*(first?1:.5)
 if(!first){a.x+=x*factor;a.y+=y*factor;a.z+=z*factor}
 b.x-=x*factor;b.y-=y*factor;b.z-=z*factor
}
function freezeTop(c,pin){
 const n=c.points.length-1
 for(let j=0;j<=n;j++){
 let p=c.points[j]
 p.x=pin.x;p.y=pin.y-j*c.rest;p.z=pin.z
 }
}
export function updateRopes(span,dt,t,player){
 const inv=1/dt
 for(let line of span.ropes){
 let node=span.nodes[line.i]
 line.age+=dt
 const far=abs(player.z+node.s)>185,old=line.age>9.5
 for(let c of line.segments){
 if(!c.active)continue
 attachment(span,node,line.e,c.fixedTop,anchor)
 if(c.fixedTop&&old&&far){freezeTop(c,anchor);continue}
 let points=c.points,n=points.length-1
 let head=points[0],minY=1e5,maxY=-1e5
 head.x=anchor.x;head.y=anchor.y;head.z=anchor.z
 for(let j=1;j<=n;j++){
 let p=points[j]
 advance(p,dt,1-dt*(.19+(old?.91:0)))
 p.x+=.72*dt*dt*(sin(t*1.27-j*.22+node.s)+.32)
 minY=min(p.y,minY);maxY=max(maxY,p.y)
 }
 if(maxY< -9&&head.y< -9){c.active=false;continue}
 let iterations=old?2:far?3:6
 for(let k=0;k<iterations;k++){
 for(let j=n;j>0;j--)limit(points[j-1],points[j],c.rest,j===1)
 for(let j=1;j<=n;j++)limit(points[j-1],points[j],c.rest,j===1)
 }
 for(let j=1;j<=n;j++){
 let p=points[j],friction=1
 if(p.y<92&&p.y>1&&abs(p.x)<12){
 const g=span.sample(p.x,-p.z,scratch,2)
 if(g.ok&&p.y<g.y+.047&&p.y0>g.y-.5&&p.y>g.y-.9){
 if(p.vy< -8&&line.age-line.hit>.55){
 line.hit=line.age;span.emit('whip',p.x,p.y,p.z,clamp(abs(p.vy)/27),{i:node.i})
 }
 p.y=g.y+.046;friction=.81
 }
 }
 integrate(p,inv)
 if(friction<1){p.vx*=friction;p.vz*=friction;p.vy=max(p.vy,0)*.25}
 if(p.y<0){p.vy*=.88;p.vx*=.94;p.vz*=.94}
 }
 }
 }
}
