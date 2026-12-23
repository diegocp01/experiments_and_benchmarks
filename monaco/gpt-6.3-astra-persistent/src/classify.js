// A car arriving a lap down can still be on circuit after the picture
// settles. Continue the 120 Hz race from a complete post-flag checkpoint
// without advancing the presentation, changing the tape or predicting gaps.
import {createSim,DT,PLAYER} from './sim.js'

export function classification(sim){
 const run=createSim(sim.track)
 run.restore(sim.save())
 const end=run.time+240,coast={}
 const done=()=>run.order.at(-1).finish!==null||run.time>=end
 return {
   tick(n=96){
     for(let i=0;i<n&&!done();i++)run.step(DT,coast)
     return done()
   },
   get final(){return done()},
   get table(){
     const gap=run.order[0].finish
     return run.order.map(c=>({position:c.pos,id:c.id,player:c.id===PLAYER,name:c.name,team:c.team,number:c.number,finish:c.finish,delta:c.finish===null?null:c.finish-gap}))
   }
 }
}
