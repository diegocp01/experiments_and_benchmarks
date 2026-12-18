import {basket} from './wrought.js';
import {taper} from './setting.js';
import * as T from '../vendor/three.module.min.js';
import {MeshWriter,M,C} from './mesh.js';
import {random,floor,clamp,sin,cos,hypot,max,min,TAU} from './math.js';

export class World {
 constructor() {
  this.static=[];this.lamps=[];this.flames=[];this.mist=[];this.flags=[];this.flyers=[];
  this.cast=[];this.treads=[];this.decks=[];this.carts=[];this.breaks=[];this.hanging=[];
  this.seed=random(394);
  this.g=new MeshWriter({chunk:g=>this.static.push(g)});
  this.areas={};
 }
 section(name,fn) {
  this.g.flush();let i=this.static.length;
  fn();this.g.flush();
  for(let k=i;k<this.static.length;k++)this.static[k].userData.area=name;
  this.areas[name]=this.static.slice(i).reduce((s,g)=>s+g.index.count/3,0);
 }
 // Bookkeep the vertices of individual coping stones. Only the pieces
 // close to a late impact will need their own transforms.
 coping(fn,cap){
  this.g.room(896);
  const group=this.static.length;
  const course=(write,support)=>{
   const first=this.g.count,blocks=[];
   this.g.courses=blocks;
   write();
   this.g.courses=null;
   const part={first,last:this.g.count,group,blocks,support};
   this.breaks.push(part);
   return part;
  };
  const support=course(fn);
  if(cap)course(cap,support);
 }
 light(p,power=8,range=5,hue=0,variation=.21){
  const lamp={p,power,range,hue,variation,seed:this.seed(0,TAU)};
  this.lamps.push(lamp);return lamp;
 }
 fire(p,size=1,smoke=0,power=0,range=0,kind=0){
  const seed=this.seed(0,TAU);
  this.flames.push({p,size,seed,kind});
  // Use the same flicker phase for the emitter and the surfaces it lights.
  if(power>0)this.light([p[0],p[1]+size*.41,p[2]],power,range||size*5,kind===2?1:0,kind===1?.108:.337).seed=seed;
  if(power>0&&kind===3)this.flames.at(-1).lamp=this.lamps.length-1;
  if(smoke)this.smoke(p,smoke,0);
 }
 smoke(p,size=1,tone=0){this.mist.push({p,size,tone,seed:this.seed(0,TAU)})}
 torch(x,y,z,s=1,side=false,power=8,length=1.8*s){
  const g=this.g;
  g.at(x,y,z,0,()=>{
   basket(g,side,length/s);
   this.fire(g.point(0,0,0),.73*s,0,power*s,5*s);
   if(power>0)this.lamps.at(-1).basket=s;
  },s);
 }
 candle(x,y,z,s=1,power=1.15){
  let g=this.g;
  const height=taper(g,x,y,z,s,power);
  this.fire(g.point(x,height,z),.159*s,0,power,2.36,1);
 }
 pennant(x,y,z,height=5,width=3,enemy=false,angle=0){
  let g=this.g;
  g.cyl(x,y+height/2,z,.031*width,.0149*width,height,C.dark,M.oak,10);
  g.cyl(x,y+height+.24,z,.112,.006,.47,C.gold,M.gold,6);
  g.ball(x,y+height,z,.126,.14,.126,C.gold,M.gold,6,4);
  this.flags.push({p:g.point(x,y+height-.14,z),width:width*g.scale,h:width*.65*g.scale,enemy,angle,seed:this.seed(0,TAU)});
 }
 // Props placed with the same transform stack as their rooms.
 person(role,x,y,z,a=0,style='stand',params={}) {
  let g=this.g,dir=g.vector([sin(a),0,cos(a)]);
  this.cast.push({role,p:g.point(x,y,z),a:Math.atan2(dir[0],dir[2]),style,...params});
 }
}
export function prepareLights(lamps,uniforms){
 const n=lamps.length, sx=56, sy=26, sz=48, size=2.75,offset=[77,16.5,66];
 const texels=new Float32Array((n+1)*8);
 const index=new Uint16Array(sx*sy*sz*8),energy=new Float32Array(index.length);
 lamps.forEach(({p,power,range,hue,variation,seed,shadow=0},i)=>{
  const id=i+1;
  texels.set([...p,power,range,hue+2*shadow,variation,seed],id*8);
  const r=range/size,dims=[sx,sy,sz];
  const center=p.map((c,i)=>(c+offset[i])/size);
  let lo=center.map(c=>max(0,floor(c-r))),hi=center.map((c,i)=>min(dims[i]-1,floor(c+r)));
  for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++){
   let dx=x+.5-center[0],dy=y+.5-center[1],dz=z+.5-center[2];
   const dd=(dx*dx+dy*dy+dz*dz)*size*size;
   const v=power/(dd+.25)*clamp(1-dd/(range+2)**2)**2;
   if(v<.0001)continue;
   let k=8*(x+sx*(y+sy*z)),b=k+7;
   if(v<energy[b])continue;
   while(b>k && v>energy[b-1]){energy[b]=energy[b-1];index[b]=index[b-1];b--}
   index[b]=id;energy[b]=v;
  }
 });
 const lut=new T.DataTexture(texels,2,n+1,T.RGBAFormat,T.FloatType);
 lut.needsUpdate=true;
 const grid=new T.Data3DTexture(index,2*sx,sy,sz);
 grid.format=T.RGBAIntegerFormat;grid.type=T.UnsignedShortType;grid.internalFormat='RGBA16UI';
 grid.needsUpdate=true;
 Object.assign(uniforms,{lightIndex:{value:grid},lightTable:{value:lut}});
}

// A second, thin XZ light grid follows the moving torches. Only the little
// index map and a handful of transforms change each frame. Y attenuation is
// still evaluated per pixel so a runner does not light the room above him.
export function movingLightGrid(uniforms){
 const sx=80,sz=64,cap=96;
 const ids=new Uint8Array(sx*sz*4),priority=new Float32Array(ids.length);
 const values=new Float32Array(cap*8);
 const index=new T.DataTexture(ids,sx,sz,T.RGBAIntegerFormat,T.UnsignedByteType);
 index.internalFormat='RGBA8UI';index.needsUpdate=true;
 const torches=new T.DataTexture(values,cap,2,T.RGBAFormat,T.FloatType);
 torches.needsUpdate=true;
 Object.assign(uniforms,{movingIndex:{value:index},movingLight:{value:torches}});
 return (lights,t)=>{
  ids.fill(0);priority.fill(0);
  let count=0;
  for(const {p,seed,power=1,axis=null} of lights){
   if(++count===cap)break;
   const x=p[0],z=p[2];
   let j=count*4;
   values[j]=x;values[j+1]=p[1];values[j+2]=z;
   // Enclosed lights keep the wick and the hood axis on the same
   // moving joint. Row 2 is only sampled for the covered lantern.
   if(axis){
    values.set(axis,j+cap*4);
    for(let k=0;k<3;k++)values[j+k]+=axis[k]*.053;
   }else values[j+1]+=.164;
   values[j+3]=(axis?-power:power)*(2.998+.453*sin(t*TAU*97/80+seed)+.264*sin(t*TAU*172/80+seed*1.87));
   const cx=x*.5+sx/2-.5,cz=z*.5+sz/2-.5;
   for(let u=max(0,Math.ceil(cx-2.63));u<=min(sx-1,cx+2.63);u++){
    for(let v=max(0,Math.ceil(cz-2.63));v<=min(sz-1,cz+2.63);v++){
     const value=7.055-(u-cx)**2-(v-cz)**2;
     const i=(u+v*sx)*4;let k=i+3;
     if(value<=priority[k])continue;
     while(k>i&&value>priority[k-1]){
      priority[k]=priority[k-1];ids[k]=ids[k-1];k--;
     }
     priority[k]=value;ids[k]=count;
    }
   }
  }
  torches.needsUpdate=index.needsUpdate=true;
 };
}
