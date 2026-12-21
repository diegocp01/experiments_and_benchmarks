import {Span} from './span.js'
import {FallingSection} from './physics/frame.js'
import {Brace} from './physics/bracing.js'
import {allocateContacts,indexTraffic} from './physics/road-contact.js'
export function capture(sim){
 let state={...sim,random:null,span:{...sim.span,emit:null},cells:null,activeCars:null,boxes:null,pairs:null}
 return structuredClone(state)
}
// The structured clone preserves graph identity, in particular the panels
// referenced by the severed beams, suspension links and fatigue model.
export function restore(state,Simulation,copy=true){
 let sim=Object.setPrototypeOf(copy?structuredClone(state):state,Simulation.prototype)
 Object.setPrototypeOf(sim.span,Span.prototype)
 if(!sim.span.fallingBins){
  sim.span.fallingBins=Array.from(sim.span.panels,()=>[])
  sim.span.indexFaces()
 }
 for(let g of sim.span.groups)Object.setPrototypeOf(g,FallingSection.prototype)
 if(!sim.span.braces)Object.assign(sim.span,{braces:[],braceSerial:1,buckles:[],braceBins:sim.span.panels.map(()=>[])})
 for(let g of sim.span.braces)Object.setPrototypeOf(g,Brace.prototype)
 sim.span.emit=sim.emit.bind(sim)
 sim.random=()=>{sim.rngState=(Math.imul(sim.rngState,1664525)+1013904223)>>>0;return sim.rngState/4294967296}
 allocateContacts(sim);indexTraffic(sim)
 return sim
}
