import * as T from 'three'
import {rng} from '../util.js'
import {surfaceMaterial} from './airport/geometry.js'
import {apronShade,fieldLights} from './airport/lighting.js'
import {terminals} from './airport/terminal.js'
import {industrial} from './airport/industrial.js'
import {parkedFleet,stands} from './airport/fleet.js'
import {concourses} from './airport/gates.js'
import {hardstands} from './airport/concrete.js'
import {service} from './airport/traffic.js'

export function createAirport(scene){
  const root=new T.Group()
  root.name='SFO · terminal and maintenance districts'
  scene.add(root)
  const ctx={material:surfaceMaterial(),lights:fieldLights(root),shade:apronShade(root),random:rng(19871)}
  terminals(root,ctx)
  industrial(root,ctx)
  ctx.gates=stands()
  const fleet=parkedFleet(root,ctx)
  const details=new T.Group()
  details.name='Near apron detail'
  root.add(details)
  concourses(root,details,ctx)
  hardstands(root)
  const traffic=service(details,ctx)
  root.userData.airport={fleet:fleet.count,stands:ctx.gates.length,...traffic.summary}
  const lights=ctx.lights.finish()
  ctx.shade.finish()
  const projection=new T.Matrix4(),frustum=new T.Frustum()
  return {root,fleet,update(s,dt,view,camera){
    if(camera)frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    fleet.update(camera,frustum)
    if(camera)details.visible=(Math.hypot(camera.position.x+418,camera.position.z+2446)-900) < Math.max(1750,camera.projectionMatrix.elements[5]*860)
    lights(s.t)
    ctx.material.uniforms.time.value=s.t
    if(details.visible)traffic.update(s.t,camera,frustum)
  }}
}
