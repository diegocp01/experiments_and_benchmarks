import * as T from 'three';
import {shoreline} from './fringe/shore.js';
import {groundCover,turf} from './fringe/turf.js';
import {signage,groundShadows} from './fringe/signs.js';
import {instruments} from './fringe/equipment.js';
import {birds} from './fringe/birds.js';
import {papiStation,papiX} from './layout.js';

// Keep small objects out of the main shadow pass. Each part owns culling
// against the active camera, including the inspection and replay cameras.
export function fringe(parent,runways,paths){
  const start=performance.now();
  const root=new T.Group();
  root.name='SFO · runway shoulders and shoreline';parent.add(root);
  const coast=shoreline(root);
  const cover=groundCover(runways,paths),grass=turf(root,cover);
  const shade=groundShadows(root);
  const signs=signage(root,runways,cover,shade);
  const aids=instruments(root,cover,signs.all,shade);
  const shadows=shade.build();
  const obstacles=signs.all.concat(aids.obstacles);
  for(const {frame,id} of runways)if(id<2)for(let n=0;n<4;n++){
    const [x,,z]=frame.p(papiX(n),0,-papiStation[id]);
    cover.trim(x,z,1.62,1.09,frame.yaw);
    obstacles.push({x,z,w:.98,d:.95,h:.84,heading:frame.yaw,kind:'papi'});
  }
  const flock=birds(root);
  const frustum=new T.Frustum(),projection=new T.Matrix4();
  const summary={shoreSections:coast.clusters,signs:signs.counts,socks:aids.socks,sensors:aids.sensors,beacons:aids.beacons};
  function update(s,camera){
    if(!camera)return;
    const zoom=Math.max(1,Math.min(4,camera.projectionMatrix.elements[5]*.33));
    shadows.visible=camera.position.z<730*zoom;
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    coast.update(s,camera,frustum,zoom);
    grass.update(s,camera,frustum,zoom);
    signs.update(s,camera,frustum,zoom);
    aids.update(s,camera,frustum,zoom);
    flock.update(s,camera,frustum,zoom);
  }
  return {root,summary,update,signs:signs.all,holds:signs.holds,obstacles,cover:cover.map,
    surface:coast.surface,cost:performance.now()-start,
    junctions:cover.junctions,isIntersection:cover.isIntersection};
}
