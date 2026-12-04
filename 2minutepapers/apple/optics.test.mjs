import assert from 'node:assert/strict';
import {Vector3,Matrix3,Matrix4} from './vendor/three/three.module.js';
import {N_WATER,WATER_FLOOR,intersectDrop,dropRadius,refractDirection,fresnel,waterHeight,waterNormal,intersectWater,tracePhoton,measurePath,pointAlongPath,colorAlongPath} from './optics.js';
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} is not within ${e} of ${b}`);
const dropAt=(x,y,z,size)=>{const m=new Matrix4().makeScale(size,size,size).setPosition(x,y,z);return {inverse:m.clone().invert(),normal:new Matrix3().getNormalMatrix(m)};};
const seeded=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};

// Droplet hits land on the same deformed surface the renderer draws, in world distance.
{
  const d=dropAt(0,0,0,2),hit=intersectDrop(new Vector3(-5,0,0),new Vector3(1,0,0),d.inverse,d.normal);
  near(hit.distance,5-2*dropRadius(-1,0,0),1e-4);assert.ok(hit.normal.x<0);
  const exit=intersectDrop(new Vector3(0,0,0),new Vector3(1,0,0),d.inverse,d.normal);near(exit.distance,2*dropRadius(1,0,0),1e-4);
  assert.equal(intersectDrop(new Vector3(-5,3,0),new Vector3(1,0,0),d.inverse,d.normal),null);
  assert.equal(intersectDrop(new Vector3(5,0,0),new Vector3(1,0,0),d.inverse,d.normal),null);
}
// Snell's law and total internal reflection.
{
  const incident=new Vector3(Math.sin(Math.PI/4),-Math.cos(Math.PI/4),0),up=new Vector3(0,1,0),t=refractDirection(incident,up,1,N_WATER);
  near(t.x,incident.x/N_WATER,1e-9);near(t.length(),1,1e-9);
  assert.equal(refractDirection(new Vector3(Math.sin(Math.PI/3),Math.cos(Math.PI/3),0),up,N_WATER,1),null);
}
// Fresnel: known normal-incidence value, TIR past the critical angle, mirror-like at grazing, same both ways at normal incidence.
{
  near(fresnel(1,1,N_WATER),((N_WATER-1)/(N_WATER+1))**2,1e-9);near(fresnel(1,N_WATER,1),fresnel(1,1,N_WATER),1e-9);
  assert.equal(fresnel(Math.cos(Math.PI/3),N_WATER,1),1);assert.ok(fresnel(.001,1,N_WATER)>.98);
  assert.ok(fresnel(Math.cos(Math.PI/3),1,N_WATER)<fresnel(Math.cos(Math.PI*.45),1,N_WATER));
}
// The water surface hit is on the live wave, with a normal from its slope.
{
  const hit=intersectWater(new Vector3(.7,3,.4),new Vector3(0,-1,0),2.5);
  near(hit.point.y,waterHeight(.7,.4,2.5),1e-5);
  const up=intersectWater(new Vector3(.7,-1,.4),new Vector3(0,1,0),2.5);near(up.point.y,hit.point.y,1e-5);
  assert.ok(hit.normal.distanceTo(waterNormal(.7,.4,2.5))<1e-9);assert.notEqual(hit.normal.y,1);
  assert.equal(intersectWater(new Vector3(.7,3,9),new Vector3(0,-1,0),2.5),null);
}
// Across many random photons through droplets and water, every bounce obeys the laws it claims to.
{
  const drops=[dropAt(0,3,0,.6),dropAt(1.2,2.2,.3,.45),dropAt(-1,1.6,-.4,.5),dropAt(.2,.2,0,.3)],random=seeded(77);
  const counts={refract:0,reflect:0,drop:0,water:0};
  for(let n=0;n<4000;n++){
    const target=new Vector3(-1.6+random()*3.2,.5+random()*3,-.6+random()*1.2),origin=new Vector3(-6,6,2);
    const path=tracePhoton({origin,direction:target.sub(origin).normalize(),random,dropsAt:()=>drops,timeAt:()=>1.5});
    assert.equal(path.points.length,path.colors.length/2+1);
    for(const c of path.colors)for(const v of c)assert.ok(v>=0&&v<=1);
    for(const e of path.events){
      if(e.kind!=='refract'&&e.kind!=='reflect')continue;
      counts[e.kind]++;counts[e.surface==='drop'?'drop':'water']++;
      near(e.outgoing.length(),1,1e-9);
      const sine=v=>new Vector3().crossVectors(v,e.normal).length();
      if(e.kind==='refract')near(e.fromIndex*sine(e.incident),e.toIndex*sine(e.outgoing),1e-6);
      else near(sine(e.incident),sine(e.outgoing),1e-6);
    }
  }
  assert.ok(counts.refract>1000&&counts.reflect>50&&counts.drop>500&&counts.water>500,JSON.stringify(counts));
}
// Reflection rate matches Fresnel statistically: this is sampled, not scripted.
{
  let reflected=0,reflectance=0,total=0;const random=seeded(5),theta=1.25;
  for(let n=0;n<20000;n++){
    const path=tracePhoton({origin:new Vector3(-Math.tan(theta)*4,4.45,.3),direction:new Vector3(Math.sin(theta),-Math.cos(theta),0),random,dropsAt:()=>[],maxSegments:2});
    const first=path.events.find(e=>e.surface==='water');if(!first)continue;total++;reflectance+=first.reflectance;if(first.kind==='reflect')reflected++;
  }
  assert.ok(total>19000);near(reflected/total,reflectance/total,.012);assert.ok(reflectance/total>.1);
}
// Light slows in water and red is absorbed first; a droplet under water has no interface to bend at.
{
  const submerged=dropAt(.3,-.5,.2,.35);
  const path=tracePhoton({origin:new Vector3(.3,3,.2),direction:new Vector3(0,-1,0),random:()=>.99,dropsAt:()=>[submerged]});
  assert.deepEqual(path.indices,[1,N_WATER]);assert.equal(path.events.at(-1).kind,'floor');near(path.points.at(-1).y,WATER_FLOOR,1e-9);assert.equal(path.points.length,3);
  const air=path.points[0].distanceTo(path.points[1]),water=path.points[1].distanceTo(path.points[2]);
  near(path.length,air+water*N_WATER,1e-9);
  const halfway=air+water*N_WATER/2,p=pointAlongPath(path,halfway,new Vector3());near(p.distanceTo(path.points[1]),water/2,1e-9);
  const [r,g,b]=colorAlongPath(path,path.length);assert.ok(r<g&&g<b&&b<1);assert.deepEqual(colorAlongPath(path,0),[1,1,1]);
}
// Matte surfaces keep the photon on the outside and tint it; a glancing coat hit stays untinted.
{
  const solid=(o,d)=>{if(d.y>=0||o.y<=5)return null;const distance=(5-o.y)/d.y;return {distance,point:o.clone().addScaledVector(d,distance),normal:new Vector3(0,1,0),albedo:[.6,.1,.1]};};
  const diffuse=tracePhoton({origin:new Vector3(0,8,0),direction:new Vector3(0,-1,0),random:seeded(9),dropsAt:()=>[],hitSolid:solid,maxSegments:2});
  const bounce=diffuse.events.find(e=>e.kind==='diffuse')||null;
  if(bounce){assert.ok(bounce.outgoing.y>0);assert.deepEqual(diffuse.colors.at(-1),[.6,.1,.1]);}
  let specular=0,matte=0;const random=seeded(11);
  for(let n=0;n<3000;n++){const e=tracePhoton({origin:new Vector3(0,8,0),direction:new Vector3(0,-1,0),random,dropsAt:()=>[],hitSolid:solid,maxSegments:2}).events[0];if(e.kind==='specular')specular++;else matte++;}
  near(specular/(specular+matte),fresnel(1,1,1.5),.012);
}
// Pulses move continuously around a corner.
{
  const path=measurePath([new Vector3(0,0,0),new Vector3(2,0,0),new Vector3(2,3,0)]);
  assert.equal(path.length,5);assert.deepEqual(pointAlongPath(path,3,new Vector3()).toArray(),[2,1,0]);
}
console.log('Optics checks passed: deformed droplet hits, Snell, total internal reflection, Fresnel values and sampling, live wave surface, c/n speed, absorption, merged water, matte scattering, continuous travel.');
// Mesh-shaped droplets plug in through intersect and contains, with the same refraction and interface rules.
{
  const sphere=dropAt(0,3,0,.8),meshDrop={
    intersect(o,d){return intersectDrop(o,d,sphere.inverse,sphere.normal);},
    contains(p){return p.distanceTo(new Vector3(0,3,0))<.75;}
  };
  const path=tracePhoton({origin:new Vector3(-4,3.3,0),direction:new Vector3(1,0,0),random:()=>.99,dropsAt:()=>[meshDrop]});
  const refractions=path.events.filter(e=>e.kind==='refract'&&e.surface==='drop');
  assert.ok(refractions.length>=2);assert.equal(path.indices[1],N_WATER);
  for(const e of refractions){const sine=v=>new Vector3().crossVectors(v,e.normal).length();near(e.fromIndex*sine(e.incident),e.toIndex*sine(e.outgoing),1e-6);}
}
