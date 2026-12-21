import {tyreWear} from "./bridge/rubber.js"
import {solids} from './effects/solids.js'
import {architecture} from './bridge/architecture.js'
import {surfaceLibrary} from './bridge/materials.js'
import {roadway} from './bridge/deck.js'
import {suspension} from './bridge/fixtures.js'

export function createBridge({scene,renderer}){
 const materials=surfaceLibrary(renderer)
 const deck=roadway(scene,materials),rubber=tyreWear(scene)
 const rubble=solids(scene,materials.maps)
 const towers=architecture(scene,materials)
 const cables=suspension(scene,materials)
 return {update(state){
 materials.maps.coatingTime.value=state.time
 towers(state);deck(state);rubber(state);cables(state);rubble(state)
 },ready:Promise.all([materials.ready,deck.ready])}
}
