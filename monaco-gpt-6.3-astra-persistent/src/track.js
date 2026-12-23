// Metric Frenet frame shared by rendering, tire contact, broadcast cameras and the AI.
// World X east, Z south. The centerline crosses the timing stripe at s = 0.
import { plan,scale } from './plan.js'
export const L=3337
export const wrap=x=>x-L*Math.floor(x/L)
export const diff=(s,ref)=>wrap(s-ref+L/2)-L/2
export const geo=(lon,lat)=>[(lon-7.421216)*80570*scale,(43.73543-lat)*111115*scale]
export const balconyS=-150
const clamp=(x,l=0,h=1)=>x<l?l:x>h?h:x
const smooth=x=>(x=clamp(x),x*x*(3-2*x))
const corners=[
 ['Sainte Dévote',222,1,27],['Beau Rivage',513,-1,30],['Massenet',794,-1,52],
 ['Casino',914,1,28],['Mirabeau Haute',1143,1,30],['Fairmont Hairpin',1278,-1,25],
 ['Mirabeau Bas',1362,1,22],['Portier',1448,1,19],['Tunnel',1770,1,0],
 ['Nouvelle Chicane',2112,-1,11],['Nouvelle Chicane',2139,1,16],['Tabac',2396,-1,25],
 ['Louis Chiron',2552,-1,19],['Piscine',2592,1,20],['Piscine',2719,1,13],
 ['Piscine',2744,-1,14],['La Rascasse',2878,-1,23],['La Rascasse',2942,1,26],['Anthony Noghès',3032,1,16]
].map(([name,s,sign,len],i)=>({name,s,sign,len,number:i+1}))
// Survey-inspired vertical and crossfall profiles, relative to Port Hercule water.
// Slope-limited Hermite interpolation keeps slope continuous at crests.
const alt=[[0,5.3],[90,5.8],[203,6.8],[240,7.6],[330,13.3],[505,28.15],[655,39],[746,42.5],[850,44.05],[909,44.25],[960,43.3],[991,41.9],[1088,34.1],[1146,30.5],[1195,27.4],[1247,22.4],[1294,19.8],[1358,15.4],[1448,12.1],[1540,11.7],[1710,13.05],[1875,12.5],[1970,9.7],[2075,5.1],[2140,3.55],[2295,3.3],[2400,3.7],[2530,2.7],[2655,2.44],[2826,2.25],[2945,2.62],[3040,3.5],[3190,4.6],[3337,5.3]]
const widths=[[0,12],[140,11.7],[207,12.5],[226,12],[282,9.8],[508,10.6],[689,11.3],[783,11.7],[859,10],[917,12.5],[980,10.6],[1060,10],[1150,12.1],[1206,9.6],[1274,10.2],[1308,9.5],[1359,10.7],[1410,9.7],[1449,10.3],[1520,10.1],[1720,10.45],[1927,10.2],[2010,11.7],[2085,12.4],[2116,10.6],[2140,10.4],[2170,11.7],[2250,10],[2399,10.3],[2485,9.3],[2552,10.4],[2635,9.8],[2717,10.6],[2745,10.5],[2794,10],[2897,10.1],[2944,11.8],[2990,10.8],[3032,10],[3092,10.4],[3220,12],[3337,12]]
function profile(p){
 const m=p.slice(1).map(([s,v],i)=>(v-p[i][1])/(s-p[i][0]))
 const d=m.map((b,i)=>{let a=m.at(i-1);return a*b<=0?0:2*a*b/(a+b)})
 d.push(d[0])
 return x=>{
  let i=0;while(i<p.length-2&&p[i+1][0]<x)i++
  const h=p[i+1][0]-p[i][0],u=(x-p[i][0])/h
  return p[i][1]+(p[i+1][1]-p[i][1])*u*u*(3-2*u)+h*u*(1-u)*((1-u)*d[i]-u*d[i+1])
 }
}
const height=profile(alt), width=profile(widths)
const j0=plan.length-1
function coord(s,axis){
 const i=Math.floor(s/2), j=i===j0?0:i+1, a=plan[i][axis], b=plan[j][axis],h=i===j0?1:2,u=(s-2*i)/h
 const da=(b-plan[i?i-1:j0][axis])/(i===0||i===j0?3:4)
 const db=(plan[j===j0?0:j+1][axis]-a)/(j===0||j===j0?3:4)
 return a+(b-a)*u*u*(3-2*u)+h*u*(1-u)*((1-u)*da-u*db)
}
const N=L*2
const table=Array.from({length:N},(_,i)=>{
 const s=i/2, x=coord(s,0), z=coord(s,1), a=wrap(s-1.5),b=wrap(s+1.5),dx=coord(b,0)-coord(a,0),dz=coord(b,1)-coord(a,1),len=Math.hypot(dx,dz)
 return {s,x,z,y:height(s),tx:dx/len,tz:dz/len,grade:(height(b)-height(a))/3,width:width(s),kerb:0,line:0}
})
for(let i=0;i<N;i++){
 const p=table[i],a=table[(i+N-6)%N],b=table[(i+6)%N]
 p.k=(a.tx*b.tz-a.tz*b.tx)/6
 p.bank=clamp(-p.k*.62,-.038,.033)+.004*Math.sin(i*.014)
 for(const c of corners){
  const ds=diff(p.s,c.s)
  if(Math.abs(ds)<c.len)p.kerb=c.sign
  if(c.number===9)continue
  const ra=c.len+12, span=Math.min(91,ra*1.8)
  p.line+=c.sign*(c.number===2?.8:1)*((p.width*.5-1.85)*Math.exp(-((ds/ra)**2))-1.8*Math.exp(-(((Math.abs(ds)-span)/(span*.55))**2)))
 }
 p.line=clamp(p.line,1.65-p.width*.5,p.width*.5-1.65)
}
export function sample(distance,out={}){
 const s=wrap(distance),i=(s*2)|0,a=table[i],b=table[(i+1)%N],u=s*2-i
 out.s=s;out.x=a.x+(b.x-a.x)*u;out.y=a.y+(b.y-a.y)*u;out.z=a.z+(b.z-a.z)*u
 out.tx=a.tx+(b.tx-a.tx)*u;out.tz=a.tz+(b.tz-a.tz)*u;out.rx=-out.tz;out.rz=out.tx
 out.k=a.k+(b.k-a.k)*u;out.grade=a.grade+(b.grade-a.grade)*u;out.bank=a.bank+(b.bank-a.bank)*u
 out.width=a.width+(b.width-a.width)*u;out.half=.5*out.width;out.tunnel=s>=1525&&s<1950;out.kerb=a.kerb
 return out
}
function line(distance){const s=wrap(distance)*2,i=s|0;return table[i].line+(table[(i+1)%N].line-table[i].line)*(s-i)}
export const track={length:L,corners,sample,line,wrap,diff,balconyS}
