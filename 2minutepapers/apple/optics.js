import {Vector3} from './vendor/three/three.module.js';

export const N_AIR=1,N_WATER=1.333,N_COAT=1.5;
export const WATER_LEVEL=.45,WATER_HALF_X=13,WATER_HALF_Z=2.75,WATER_FLOOR=-1.6;
const WAVE_AMPLITUDE=.029,EPSILON=.001;
// Water absorbs red first. The coefficients are real water's ordering, scaled up so it shows at this scene's size.
const WATER_ABSORPTION=[.34,.075,.035];
const BOUNDS={min:new Vector3(-16,-3,-9),max:new Vector3(16,10,12)};

// Same surface as the water shader in app.js: its local (x,y) is world (x,-z).
export function waterHeight(x,z,time){
  const y=-z,r=Math.hypot(x,y);
  return WATER_LEVEL+.006*Math.sin(r*9-time*.8)*Math.exp(-r*.24)+.004*Math.sin(x*3+y*9+time*.35)+.002*Math.sin(x*5-y*16-time*.3);
}
export function waterNormal(x,z,time){
  const e=.002,dx=(waterHeight(x+e,z,time)-waterHeight(x-e,z,time))/(2*e),dz=(waterHeight(x,z+e,time)-waterHeight(x,z-e,time))/(2*e);
  return new Vector3(-dx,1,-dz).normalize();
}
const insideFootprint=p=>Math.abs(p.x)<=WATER_HALF_X&&Math.abs(p.z)<=WATER_HALF_Z;
export const isUnderwater=(p,time)=>insideFootprint(p)&&p.y>WATER_FLOOR&&p.y<waterHeight(p.x,p.z,time);

// Finds the crossing inside the thin band the waves can occupy, then refines it by bisection.
export function intersectWater(origin,direction,time){
  if(Math.abs(direction.y)<1e-7)return null;
  const a=(WATER_LEVEL+WAVE_AMPLITUDE-origin.y)/direction.y,b=(WATER_LEVEL-WAVE_AMPLITUDE-origin.y)/direction.y;
  let start=Math.max(Math.min(a,b),EPSILON);const end=Math.max(a,b);
  if(end<EPSILON)return null;
  const gap=t=>{const x=origin.x+direction.x*t,z=origin.z+direction.z*t;return origin.y+direction.y*t-waterHeight(x,z,time);};
  let previous=gap(start);const steps=24;
  for(let i=1;i<=steps;i++){
    let t=start+(end-start)*i/steps,value=gap(t);
    if(previous*value<=0){
      let low=start+(end-start)*(i-1)/steps,high=t;
      for(let k=0;k<24;k++){const mid=(low+high)/2,m=gap(mid);if(m*previous<=0)high=mid;else low=mid;}
      const point=origin.clone().addScaledVector(direction,high);
      return insideFootprint(point)?{distance:high,point,normal:waterNormal(point.x,point.z,time)}:null;
    }
    previous=value;
  }
  return null;
}
// The water volume is a block: its front and back walls are also air/water interfaces.
function intersectWaterWall(origin,direction,time){
  let nearest=null;
  for(const side of [-1,1]){
    if(Math.abs(direction.z)<1e-7)continue;
    const distance=(side*WATER_HALF_Z-origin.z)/direction.z;
    if(distance<EPSILON||(nearest&&distance>nearest.distance))continue;
    const point=origin.clone().addScaledVector(direction,distance);
    if(Math.abs(point.x)<=WATER_HALF_X&&point.y>WATER_FLOOR&&point.y<waterHeight(point.x,point.z,time))nearest={distance,point,normal:new Vector3(0,0,side)};
  }
  return nearest;
}

// Radius of the deformed droplet in app.js, as a function of direction on the unit sphere.
export function dropRadius(x,y,z){return 1+.10*Math.sin(5*y+3*x)+.065*Math.cos(6*z-4*y);}
function dropField(x,y,z){const r=Math.hypot(x,y,z);return r<1e-6?-1:r-dropRadius(x/r,y/r,z/r);}
const DROP_BOUND=1.17;
// Marches the droplet's visible deformed surface. Distances stay in world units for stretched droplets.
export function intersectDrop(origin,direction,inverse,normalMatrix){
  const o=origin.clone().applyMatrix4(inverse),e=inverse.elements;
  const d=new Vector3(e[0]*direction.x+e[4]*direction.y+e[8]*direction.z,e[1]*direction.x+e[5]*direction.y+e[9]*direction.z,e[2]*direction.x+e[6]*direction.y+e[10]*direction.z);
  const a=d.lengthSq(),b=2*o.dot(d),c=o.lengthSq()-DROP_BOUND*DROP_BOUND,discriminant=b*b-4*a*c;
  if(discriminant<0)return null;
  const root=Math.sqrt(discriminant),end=(-b+root)/(2*a);
  if(end<EPSILON)return null;
  let t=Math.max((-b-root)/(2*a),EPSILON);
  const speed=Math.sqrt(a),field=s=>dropField(o.x+d.x*s,o.y+d.y*s,o.z+d.z*s);
  let value=field(t);const sign=Math.sign(value)||1;
  for(let i=0;i<128&&t<end;i++){
    const next=Math.min(t+Math.max(Math.abs(value)*.45,.002)/speed,end),nextValue=field(next);
    if(Math.sign(nextValue)===-sign){
      let low=t,high=next;
      for(let k=0;k<20;k++){const mid=(low+high)/2;if(Math.sign(field(mid))===sign)low=mid;else high=mid;}
      const x=o.x+d.x*high,y=o.y+d.y*high,z=o.z+d.z*high,g=.002;
      const gradient=new Vector3(dropField(x+g,y,z)-dropField(x-g,y,z),dropField(x,y+g,z)-dropField(x,y-g,z),dropField(x,y,z+g)-dropField(x,y,z-g));
      return {distance:high,normal:gradient.applyMatrix3(normalMatrix).normalize(),point:origin.clone().addScaledVector(direction,high)};
    }
    t=next;value=nextValue;
  }
  return null;
}
function insideDrop(point,inverse){const p=point.clone().applyMatrix4(inverse);return dropField(p.x,p.y,p.z)<0;}
// A droplet is either the analytic deformed sphere or a mesh shape supplying its own intersect and contains.
const hitDrop=(drop,origin,direction)=>drop.intersect?drop.intersect(origin,direction):intersectDrop(origin,direction,drop.inverse,drop.normal);
const containsPoint=(drop,point)=>drop.contains?drop.contains(point):insideDrop(point,drop.inverse);

export function refractDirection(direction,outwardNormal,fromIndex,toIndex){
  const n=outwardNormal.clone();if(direction.dot(n)>0)n.negate();
  const eta=fromIndex/toIndex,cosine=-direction.dot(n),k=1-eta*eta*(1-cosine*cosine);
  if(k<0)return null;
  return direction.clone().multiplyScalar(eta).addScaledVector(n,eta*cosine-Math.sqrt(k)).normalize();
}
// Unpolarized Fresnel reflectance; 1 means total internal reflection.
export function fresnel(cosine,fromIndex,toIndex){
  const c=Math.min(1,Math.abs(cosine)),sinT2=(fromIndex/toIndex)**2*(1-c*c);
  if(sinT2>=1)return 1;
  const t=Math.sqrt(1-sinT2),s=(fromIndex*c-toIndex*t)/(fromIndex*c+toIndex*t),p=(fromIndex*t-toIndex*c)/(fromIndex*t+toIndex*c);
  return (s*s+p*p)/2;
}
function cosineHemisphere(normal,random){
  const n=normal.clone().normalize(),helper=Math.abs(n.x)<.8?new Vector3(1,0,0):new Vector3(0,1,0);
  const u=new Vector3().crossVectors(helper,n).normalize(),v=new Vector3().crossVectors(n,u);
  const r=Math.sqrt(random()),a=random()*2*Math.PI;
  return u.multiplyScalar(r*Math.cos(a)).addScaledVector(v,r*Math.sin(a)).addScaledVector(n,Math.sqrt(1-r*r)).normalize();
}
function exitDistance(origin,direction){
  let far=Infinity;
  for(const axis of ['x','y','z']){const d=direction[axis];if(Math.abs(d)<1e-9)continue;far=Math.min(far,((d>0?BOUNDS.max:BOUNDS.min)[axis]-origin[axis])/d);}
  return Math.max(far,0);
}

// Follows one photon. Every surface chooses reflect or transmit with its Fresnel probability;
// matte surfaces scatter over a cosine lobe and filter the photon by their color.
// dropsAt and timeAt let each segment see the scene as it is when the photon gets there.
export function tracePhoton({origin,direction,random,dropsAt,hitSolid=()=>null,timeAt=()=>0,maxSegments=12,minEnergy=.03}){
  let position=origin.clone(),heading=direction.clone().normalize(),color=[1,1,1],inDrop=-1,inWater=isUnderwater(position,timeAt(0)),optical=0;
  const points=[position.clone()],indices=[],colors=[],events=[];
  for(let segment=0;segment<maxSegments;segment++){
    const time=timeAt(optical),drops=dropsAt(optical),index=inDrop>=0||inWater?N_WATER:N_AIR;
    let nearest={distance:exitDistance(position,heading),kind:'exit'};
    const consider=(hit,kind,extra)=>{if(hit&&hit.distance>EPSILON&&hit.distance<nearest.distance)nearest={...hit,kind,...extra};};
    // Water meeting water has no interface, so submerged droplets and the surface inside a droplet are skipped.
    if(inDrop>=0)consider(hitDrop(drops[inDrop],position,heading),'drop',{drop:inDrop});
    else if(!inWater)for(let i=0;i<drops.length;i++)consider(hitDrop(drops[i],position,heading),'drop',{drop:i});
    if(inDrop<0){consider(intersectWater(position,heading,time),'water');consider(intersectWaterWall(position,heading,time),'wall');}
    if(inWater&&heading.y<0)consider({distance:(WATER_FLOOR-position.y)/heading.y,point:position.clone().addScaledVector(heading,(WATER_FLOOR-position.y)/heading.y)},'floor');
    consider(hitSolid(position,heading),'solid');
    const end=nearest.point||position.clone().addScaledVector(heading,nearest.distance);
    const absorbed=index===N_WATER?color.map((c,i)=>c*Math.exp(-WATER_ABSORPTION[i]*nearest.distance)):color;
    points.push(end.clone());indices.push(index);colors.push(color,absorbed);color=absorbed;optical+=nearest.distance*index;
    if(nearest.kind==='exit'||nearest.kind==='floor'){events.push({kind:nearest.kind,point:end});break;}
    const incident=heading.clone();
    if(nearest.kind==='solid'){
      const toward=nearest.normal.clone();if(heading.dot(toward)>0)toward.negate();
      const specular=random()<fresnel(heading.dot(toward),index,N_COAT);
      if(specular)heading=heading.clone().reflect(toward).normalize();
      else{heading=cosineHemisphere(toward,random);color=color.map((c,i)=>c*nearest.albedo[i]);}
      events.push({kind:specular?'specular':'diffuse',point:end,incident,normal:toward,outgoing:heading.clone()});
    }else{
      let toIndex=N_WATER,toDrop=inDrop,toWater=inWater;
      if(nearest.kind==='drop'){
        if(inDrop>=0){
          // Leaving a droplet can only mean air if it isn't merged with another droplet or the water body.
          const merged=drops.findIndex((d,i)=>i!==inDrop&&containsPoint(d,end));
          toDrop=merged;toWater=merged<0&&isUnderwater(end,time);toIndex=merged>=0||toWater?N_WATER:N_AIR;
        }else toDrop=nearest.drop;
      }else{toWater=!inWater;toIndex=toWater?N_WATER:N_AIR;}
      const reflectance=fresnel(heading.dot(nearest.normal),index,toIndex),reflected=random()<reflectance;
      const refracted=reflected?null:refractDirection(heading,nearest.normal,index,toIndex);
      if(refracted){heading=refracted;inDrop=toDrop;inWater=toWater;}
      else heading=heading.clone().reflect(nearest.normal).normalize();
      events.push({kind:refracted?'refract':'reflect',surface:nearest.kind,point:end,incident,normal:nearest.normal.clone(),outgoing:heading.clone(),fromIndex:index,toIndex:refracted?toIndex:index,reflectance});
    }
    if(Math.max(...color)<minEnergy){events.push({kind:'absorbed',point:end});break;}
    position=end.clone().addScaledVector(heading,EPSILON);
  }
  return {...measurePath(points,indices),colors,events};
}

// Distances are optical path length, so a pulse moving at constant optical speed travels at c/n in each medium.
export function measurePath(points,indices=[]){
  const distances=[0];for(let i=1;i<points.length;i++)distances.push(distances[i-1]+points[i].distanceTo(points[i-1])*(indices[i-1]??1));
  return {points,indices,distances,length:distances.at(-1)};
}
export function pointAlongPath(path,distance,out){
  for(let i=1;i<path.points.length;i++)if(distance<=path.distances[i])return out.lerpVectors(path.points[i-1],path.points[i],Math.max(0,(distance-path.distances[i-1])/(path.distances[i]-path.distances[i-1]||1)));
  return out.copy(path.points.at(-1));
}
export function colorAlongPath(path,distance){
  for(let i=1;i<path.points.length;i++)if(distance<=path.distances[i]){
    const t=Math.max(0,(distance-path.distances[i-1])/(path.distances[i]-path.distances[i-1]||1)),a=path.colors[(i-1)*2],b=path.colors[(i-1)*2+1];
    return a.map((c,k)=>c+(b[k]-c)*t);
  }
  return path.colors.at(-1);
}
