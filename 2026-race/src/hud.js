import {teams,months,ease,sat,gateTime,results} from './timing'
import {images} from './kit'
const acid='#dbff44',ink='#0b0f14'
const pad=n=>String(n).padStart(2,'0')
const style=(n,weight=700)=>weight+' '+n+'px Inter'
const sport=(n,ital=true)=>(ital?'italic ':'')+'800 '+n+'px Barlow'
const label=r=>r?r.model.replace(', Codex Harness',' · Codex').replace('Beta 0309 Reasoning','Beta (Reasoning)').replace(' (Thinking 32K)',' · 32K Thinking'):'Unranked'
export function graphics(c,st){
 const {t,m,f,present:k,result}=st
 const finish=t>=72.06
 const winner=result.order[0],lead=teams[winner]
 // Hold the last completed checkpoint through the next cut. The date and
 // score belong to that snapshot even as the live standings move on.
 const completed=t>=gateTime(m)?m:m-1
 const w=1920,h=1080
 c.save();c.scale(c.canvas.width/w,c.canvas.height/h)
 function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function text(str,x,y,font,col='white',align='left',limit=3000,spacing=0){
  c.fillStyle=col;c.font=font;c.textAlign=align
  if(spacing)c.letterSpacing=spacing+'px'
  c.fillText(str,x,y,limit)
  if(spacing)c.letterSpacing='0px'
 }
 function fade(y,h,ap,up){
  let g=c.createLinearGradient(0,y,0,y+h)
  const stops=[0,.18,.46,.74,1],values=[ap,ap*.92,ap*.61,.205,0]
  for(let i=0;i<stops.length;i++)g.addColorStop(stops[i],'rgba(5,9,14,'+values[up?4-i:i]+')')
  rect(0,y,w,h,g)
 }
 fade(0,236,.79,false);fade(814,266,.97,true)
 if(finish){
  c.save()
  c.globalAlpha=ease((t-72.06)/.49)
  let gradient=c.createLinearGradient(0,0,980,0)
  gradient.addColorStop(0,'#070d14ec');gradient.addColorStop(.69,'#070d1480');gradient.addColorStop(1,'#070d1400')
  rect(0,0,980,1080,gradient)
  c.restore()
 }
 c.save()
 c.translate(63,44)
 c.transform(1,0,-.17,1,0,0)
 for(let i=0;i<3;i++)rect(i*15,0,i===2?22:10,28,acid)
 c.restore()
 text('THE 2026 CODE RACE',131,73,sport(42),'#fff')
 text('ARENA.AI    /    WEBDEV',61,110,style(18,750),'#edf0f3','left',505,3.25)
 const current=k.date.split('-'),date=months[+current[1]-1].slice(0,3).toUpperCase()+' '+current[2]
 const count=pad(m+1)+'   /   12'
 text(finish?'DECEMBER 13':months[m].toUpperCase(),1859,92,sport(70),'white','right')
 text(finish?'2026   •   PARTIAL MONTH':'CHECKPOINT   '+count,1858,126,style(18,750),acid,'right',381,2.1)
 // Date-stamped observed scores. Never animate the numerals through fictional values.
 const order=k.order
 const top=927
 text('ARENA RATING',62,top-21,style(19,800),acid,'left',300,2.7)
 text(' /  '+date+'   2026'+(k.index===143?'     •     PROVISIONAL':''),276,top-21,style(19,650),'#f3f4f5','left',720,1.6)
 for(let i=0;i<12;i++){
  const x=1346+i*43
  rect(x,top-32,38,6,'#ffffff4d')
  if(i<=m)rect(x,top-32,38*(i===m?sat(f/6):1),6,i===m?acid:teams[results[i].order[0]].color)
 }
 for(let i=0;i<5;i++){
  const j=order[i],row=k.rows[j],team=teams[j],color=row?team.color:'#99a1ae',x=62+i*364
  const blackCar=row&&team.id==='SpaceXAI'
  c.save();if(!row)c.globalAlpha=.63
  // Silver edges keep the black livery identifiable against the timing strip.
  if(blackCar){
   rect(x,top-1,339,6,team.stripe)
   rect(x-1.5,top+19.5,36,38,team.stripe)
   rect(x+243,top+13,101,48,color)
  }
  rect(x,top,339,4,color)
  rect(x,top+21,33,35,color)
  text(row?String(i+1):'–',x+16,top+48,sport(29,false),blackCar?team.ink:ink,'center')
  text(team.name,x+44,top+49,style(28,760),'#fff','left',190)
  text(row?String(row.score):'—',x+339,top+55,sport(51,false),blackCar?team.ink:color,'right')
  text(label(row),x,top+94,style(22,530),'#e3e7ee','left',338)
  c.restore()
 }
 function alert(a,title,sub,color,icon){
  if(a<=.005)return
  c.save();c.globalAlpha=a;c.translate(960,47-(1-a)*23)
  const width=528
  c.save();c.transform(1,0,-.16,1,0,0)
  rect(-width/2+8,0,width,92,'#0a1018ed')
  rect(-width/2+8,0,92,92,color);rect(-width/2+width+8,0,7,92,color)
  c.restore()
  c.drawImage(images[icon+'black'],-249,18,57,57)
  text(title,-145,36,style(17,820),color,'left',374,2.7)
  text(sub,-146,77,sport(43),'#fff','left',375)
  c.restore()
 }
 function checkpoint(i){
  if(i<0||i===11)return false
  const elapsed=t-gateTime(i)
  const hold=i===7?2.84:3.16
  const a=ease(elapsed/.17)*ease((hold-elapsed)/.18)
  if(a<=.005)return false
  const snapshot=results[i],id=snapshot.order[0],lab=teams[id],row=snapshot.rows[id]
  const col=lab.color
  c.save();c.globalAlpha=a;c.translate(960,37-(1-a)*18)
  c.save();c.transform(1,0,-.15,1,0,0)
  rect(-408,0,834,116,'#080f17f5')
  rect(-408,0,112,116,col)
  rect(420,0,7,116,col)
  c.restore()
  c.drawImage(images[lab.icon+'black'],-397,22,72,72)
  text(months[i].toUpperCase()+' WINNER   /   '+lab.name.toUpperCase(),-273,39,style(21,820),col,'left',532,1.85)
  text(row.model,-275,94,sport(50),'white','left',532)
  rect(278,21,2,74,'#ffffff40')
  text(String(row.score),344,63,sport(57,false),col,'center',116)
  text('RATING',344,94,style(17,760),'#edf1f8','center',113,1.9)
  c.restore()
  return true
 }
 if(!finish){
  if(checkpoint(completed)){c.restore();return}
  else if(m===3)alert(ease((f-2.42)/.26)*ease((4.34-f)/.26),'APR 22   /   NEW ENTRY','Meta   ·   Muse Spark',teams[4].color,'meta')
  else if(m===8&&k.order[0]===3)alert(ease((f-1.47)/.24)*ease((3.29-f)/.2),'SEP 05   /   NEW LEADER','OpenAI   ·   GPT-6 Astra',teams[3].color,'openai')
  else if(m===11&&k.order[0]===3)alert(ease((f-3.28)/.2)*ease((5.51-f)/.27),'DEC 11   /   NEW LEADER','OpenAI   ·   GPT-6.3 Astra',teams[3].color,'openai')
 }else{
  const a=ease((t-72.06)/.49)
  c.save();c.globalAlpha=a
  c.translate((a-1)*70,0)
  rect(62,324,69,6,lead.color)
  text('DECEMBER 13 LEADER',62,388,style(27,790),lead.color,'left',570,3.2)
  text(lead.name,51,549,sport(189),'white')
  text(result.rows[winner].model,62,619,style(45,700),'white')
  text(result.rows[winner].score.toLocaleString('en-US'),60,724,sport(96,false),lead.color)
  text('+'+(result.rows[winner].score-result.rows[result.order[1]].score)+' over Anthropic',266,719,style(26,600),'white')
  text('Anthropic won all 11 earlier checkpoints.',62,788,style(24,550),'#e3e9ed')
  c.restore()
 }
 c.restore()
}
