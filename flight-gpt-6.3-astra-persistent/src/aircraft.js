import * as T from 'three'
import { paint } from './aircraft/geometry.js'
import { makeWing } from './aircraft/wings.js'
import { makeEngine } from './aircraft/engines.js'
import { makeGear } from './aircraft/gear.js'
import { microfinish, nacelleMaterials } from './aircraft/finish.js'
import { makeBody } from './aircraft/body.js'
import { surfaceLighting,coatedMetal } from './aircraft/reflections.js'
import { landingLights } from './aircraft/lights.js'

export function createAircraft(){
  const root=new T.Group()
  root.name='Airframe'
  const materials={
    white:paint(0xe8e8e4,.23,.28), navy:paint(0x15314d,.22,.25),
    aluminium:paint(0xc4c8cc,.88,.28), titanium:paint(0x545a63,.81,.39,{side:T.DoubleSide}),
    dark:paint(0x262b32,.63,.48), black:paint(0x101012,.2,.68),
    glass:paint(0x1c2e40,.31,.11), rubber:paint(0x16181a,0,.81)
  }
  materials.finish=microfinish()
  Object.assign(materials,nacelleMaterials(materials))
  const light=materials.light=surfaceLighting()
  coatedMetal(materials.rim,light,.065,.825,true)
  coatedMetal(materials.cap,light,.062,.29)
  coatedMetal(materials.coat,light,.039)
  coatedMetal(materials.reverseCoat,light,.072)
  const body=makeBody(root,materials)
  const engines=[-1,1].map(side=>makeEngine(root,side,materials))
  const wings=[-1,1].map(side=>makeWing(root,side,materials))
  const gears=[0,1,2].map(index=>makeGear(root,index,materials))
  const illuminate=landingLights(root)
  
  return {root,body,engines,wings,gears,environment:light.environment,update(s,dt,view){
    body.visible=view!=='passenger' && view!=='cockpit'
    const exterior=view!=='cockpit'
    illuminate(s,view)
    if(body.visible)body.update(s)
    for(let i=0;i<2;i++){
      wings[i].root.visible=engines[i].engine.visible=exterior
      const bend=wings[i].update(s,dt||0)
      engines[i].engine.position.y=-1.43+bend*.07616
      engines[i].update(s,dt||0)
    }
    for(const gear of gears){
      gear.update(s,dt||0,view)
      if(!exterior)gear.root.visible=false
    }
  }}
}
