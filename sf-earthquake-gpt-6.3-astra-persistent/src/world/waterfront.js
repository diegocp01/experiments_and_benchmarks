import * as T from 'three';
import {Batch,merged,yaw,rng} from './material.js';
import {air,output} from './air.js';
import {quay,docks} from './basin.js';
import {mooredFleet} from './baker.js';
import {palace} from './palace.js';

const both=[-1,1];
const stone=0x96846f,straw=0xd4b58b,white=0xe4d6be,concrete=0x9a9386;
const tile=0x9a513a,dark=0x483c36,glass=0x435569;
function stucco(shared,slab=false){
  return new T.ShaderMaterial({
    uniforms:shared,vertexColors:true,side:T.DoubleSide,
    defines:slab?{QUAYS:1}:{},
    vertexShader:`
      varying vec3 world;
      varying vec3 face;
      varying vec3 tint;
      void main(){
        world=position;
        face=normal;
        tint=color;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:air+`
      uniform sampler2D marina;
      varying vec3 world;
      varying vec3 face;
      varying vec3 tint;
      void main(){
        vec3 n=normalize(face)*(gl_FrontFacing?1.:-1.);
        float up=sat(n.y*.5+.5);
        vec2 p=mix(vec2(world.x+world.z,world.y),world.xz,sat(abs(n.y)));
        vec3 grain=texture2D(front,p*vec2(.017,.028)).rgb;
        vec3 albedo=tint*(.753+.36*grain.r+.131*grain.b);
        float daylight=sat(dot(n,sunVector));
        vec3 fill=mix(vec3(.123,.13,.159),vec3(.48,.546,.649),up);
        float diffuse=.37+.63*smoothstep(.1,5.,world.y);
        #ifdef QUAYS
          if(n.y>.56){
            vec2 uv=(world.xz+vec2(4480.,3456.))/vec2(3072.,1536.);
            vec4 aerial=texture2D(marina,uv,-.33);
            vec3 survey=pow(max(aerial.rgb,vec3(.062)),vec3(2.03));
            float lawn=smoothstep(.016,.129,aerial.g-aerial.b);
            survey*=mix(vec3(.81),vec3(.84,1.03,.68),lawn);
            albedo=mix(albedo,survey,smoothstep(.44,.92,aerial.a)*.93);
            float groove=min(fract(world.x*.13),fract((world.z-.064*world.x)*.21));
            albedo*=.875+.21*grain.b-.11*(1.-smoothstep(.018,.067,groove))*(1.-lawn);
          }
        #else
          float r=length(world.xz+vec2(2432.3,2742.1));
          float inside=(1.-smoothstep(17.,25.,r))*(1.-smoothstep(26.,34.,world.y));
          diffuse*=1.-.57*inside;
          daylight*=1.-.98*inside;
          if(world.y>35.9&&r<23.3){
            // The capped dome has a darker base ring and vertical joints.
            vec2 d=world.xz+vec2(2432.3,2742.1);
            float line=atan(d.y,d.x)*15.279;
            float joint=1.-smoothstep(.024,.092,abs(fract(line)-.5));
            albedo*=.964+.123*grain.g-.134*joint;
          }
        #endif
        vec3 light=fill*diffuse+vec3(1.76,1.006,.539)*daylight;
        vec3 v=normalize(cameraPosition-world);
        float gleam=pow(sat(dot(n,normalize(v+sunVector))),51.);
        float pane=smoothstep(.03,.079,tint.b-tint.r);
        vec3 result=albedo*light;
        result+=gleam*vec3(.94,.628,.315)*(.083+1.38*pane)*daylight;
        result+=vec3(.056,.067,.084)*pane*(.29+.71*sat(v.y));
        gl_FragColor=vec4(haze(result,world),1.);
        ${output}
      }`
  });
}
function bar(b,x,z,X,Z,y,w,h,c){
  const dx=X-x,dz=Z-z;
  b.box((x+X)*.5,y,(z+Z)*.5,Math.hypot(dx,dz)+.095,h,w,c,yaw(-Math.atan2(dz,dx)));
}
function local(x,z,a){
  const c=Math.cos(a),s=Math.sin(a);
  return (u,h,v)=>[x+c*u+s*v,h,z-s*u+c*v];
}
function land(scene,shared,mass,detail){
  const coast=new Batch();
  const area=[...quay,[-2176,-2534],[-3320,-2530],[-3663,-2581],[-4152,-2597],[-4234,-2473]];
  const outer=new T.Shape(area.map(([x,z])=>new T.Vector2(x,-z)));
  const slab=new T.ExtrudeGeometry(outer,{depth:6.7,bevelEnabled:false}).rotateX(-Math.PI*.5);
  coast.add(slab,0,-3.26,0,1,1,1,0x756855);
  for(let i=1;i<quay.length;i++){
    const [x,z]=quay[i-1],[X,Z]=quay[i];
    bar(mass,x,z,X,Z,1.34,2.18,4.3,0x695849);
    bar(mass,x,z,X,Z,3.43,2.41,.39,0xa69883);
    const count=Math.ceil(Math.hypot(X-x,Z-z)/13.21);
    for(let j=0;j<count;j++){
      const t=j/count;
      detail.box(x+(X-x)*t,3.76,z+(Z-z)*t,.284,.62,.281,dark);
    }
  }
  // The long walking path and the parallel parking aisle of Marina Green.
  bar(mass,-3580,-2343,-2997,-2378,3.478,6.31,.078,0x887965);
  bar(mass,-3582,-2356,-3001,-2391,3.492,12.24,.092,0x544e47);
  const rnd=rng(449478);
  for(let j=0;j<197;j++){
    const x=-3572.8+j*2.884,z=-2351.6-.0602*(x+3572.8),q=yaw(-1.488);
    if(rnd()>.41)continue;
    const tint=[0xd3d1ca,0x555757,0x7b7971,0x8b3428,0x313639,0x272f3d][Math.floor(6*rnd())];
    detail.box(x,4.15,z,4.54,1.07,1.91,tint,q);
    detail.box(x,4.76,z,2.83,.53,1.81,0x464449,q);
  }
  return merged(scene,'Marina Green • quays and tidal basins',coast,stucco(shared,true));
}

function gable(b,at,q,length,width,y,rise,color){
  const pitch=Math.atan2(rise,width*.5);
  const g=new T.Shape([new T.Vector2(-width*.5,0),new T.Vector2(0,rise),new T.Vector2(width*.5,0)]);
  const walls=new T.ExtrudeGeometry(g,{depth:length,bevelEnabled:false});
  walls.translate(0,0,-length*.5).rotateY(Math.PI*.5);
  b.add(walls,...at(0,y,0),1,1,1,straw,q);
  const axis=new T.Vector3(1,0,0);
  for(const e of both){
    const rot=q.clone().multiply(new T.Quaternion().setFromAxisAngle(axis,pitch*e));
    b.box(...at(0,y+rise*.5,e*width*.25),length+.93,.37,Math.hypot(width*.5,rise)+.99,color,rot);
  }
  b.box(...at(0,y+rise+.13,0),length+.84,.43,.48,color,q);
}

function stFrancis(mass,trim){
  // Terracotta-roofed clubhouse at the head of the west breakwater, on
  // parcel 571. A colonnade looks north across the strait.
  function wing(x,z,width,depth,floor,a){
    const q=yaw(a),at=local(x,z,a);
    const mid=floor+3.47,top=mid+3.11;
    mass.box(...at(0,floor-.33,0),width+2.45,1.1,depth+2.08,stone,q);
    mass.box(...at(0,(top+floor)/2,0),width,top-floor,depth,white,q);
    for(const side of both){
      mass.box(...at(0,mid+1.46,side*depth*.5),width-.46,2.19,.22,glass,q);
      mass.box(...at(0,floor+1.84,side*depth*.5),width-.52,2.37,.234,0x343a3b,q);
      mass.box(...at(0,mid,side*(depth*.5+.45)),width+.25,.456,2.41,straw,q);
      mass.box(...at(0,top,side*(depth*.5+.38)),width+.39,.49,1.54,white,q);
      const sections=Math.round(width/3.97);
      for(let i=0;i<=sections;i++){
        const u=(width-.47)*(i/sections-.5),v=side*(depth*.5+.38);
        trim.box(...at(u,floor+1.83,v),.44,3.53,.7,straw,q);
        trim.box(...at(u,mid+1.45,v),.26,3.,.41,white,q);
        trim.box(...at(u,mid-.52,v),.87,.46,.87,white,q);
      }
    }
    gable(mass,at,q,width+1.42,depth+1.31,top+.24,Math.min(3.57,depth*.126),tile);
  }
  wing(-2652,-2276,40.67,35.29,3.42,.041);
  wing(-2605,-2270,44.55,29.14,3.56,.047);
  wing(-2620,-2284,15.93,19.06,4.39,1.57);
  wing(-2989.7,-2258.4,21.31,21.62,3.71,.104);
  mass.box(-2989.7,1.48,-2258.4,26.31,4.42,25.11,concrete,yaw(.104));
  mass.box(-2627,2.32,-2257.51,91.42,2.21,9.82,0x93836d,yaw(.036));
  for(const x of [-2627.4,-2668.,-2592.1,-3001.]){
    const z=x< -2800?-2244.:-2254.-(x+2627)*.036;
    mass.beam(x,3.3,z,x,19.61,z,.186,.186,white);
    trim.box(x-1.15,18.57,z,2.37,1.14,.051,x< -2630?0x40566a:0xaa5543);
  }
}
function sheds(mass,trim){
  // Lower Fort Mason, with long gabled transit sheds and paired warehouses.
  function shed(x,z,span,width,y,h,rise,isPier){
    const q=yaw(-1.505),at=local(x,z,-1.505);
    if(isPier){
      mass.box(...at(-4.73,1.98,0),span+24.7,2.72,width+11.24,0x93877a,q);
      for(let i=0;i<span;i+=6.7)for(const s of both){
        trim.box(...at(i-span*.5,1.38,s*(width*.5+5.03)),.84,5.71,.84,dark,q);
      }
    }
    mass.box(...at(0,(y+h)/2,0),span,h-y,width,0xd4b999,q);
    gable(mass,at,q,span,width,h,rise,isPier?0x6d6b63:tile);
    for(let e of both){
      const v=width*.5*e;
      mass.box(...at(0,h-2.83,v),span-.79,3.14,.42,0x534839,q);
      mass.box(...at(0,y+2.14,v),span-.54,4.12,.46,0x675845,q);
      mass.box(...at(0,h-.46,v),span+.28,.83,.61,0xbca88d,q);
      const n=Math.ceil(span/5.74);
      for(let k=0;k<=n;k++){
        const u=(k/n-.5)*(span-.81);
        const target=k%3===0?mass:trim;
        target.box(...at(u,(y+h)/2,v),.71,h-y,.756,0xd5c5ae,q);
        trim.box(...at(u,y+4.8,v-.58*e),4.97,.32,.67,0x8c795f,q);
      }
      const end=e*span*.5;
      mass.box(...at(end,y+2.59,0),.21,5.18,width*.64,0x695648,q);
      mass.box(...at(end,h-2.48,0),.33,2.98,width*.8,glass,q);
      for(let k=-3;k<=3;k++)trim.box(...at(end,h-2.44,width*.113*k),.366,3.57,.34,white,q);
      trim.box(...at(end,h+.32,0),.41,1.76,1.76,0x9a7447,q);
    }
  }
  shed(-4079,-2287,175.7,34.42,3.32,13.56,5.09,true);
  shed(-3977,-2294,175.94,28.73,3.32,15.72,4.72,true);
  shed(-3884,-2323,129.27,17.52,3.32,17.41,3.02,true);
  for(const x of [-4051,-4020,-3954,-3923])shed(x,-2450-(x+4000)*.06,64.4,21.53,2.5,17.27,4.02,false);
  shed(-3893,-2464,142.7,16.41,2.1,13.12,2.81,false);
}

// Keep every hull in an open slip, including both shores and the fairway.
export function berths(){
  const rnd=rng(21387),list=[];
  const segment=(x,z,[u,v,U,V])=>{
    const a=U-u,b=V-v;
    const t=Math.min(1,Math.max(0,((x-u)*a+(z-v)*b)/(a*a+b*b)));
    return (x-u-a*t)**2+(z-v-b*t)**2;
  };
  const wall=quay.slice(1).map((p,i)=>[...quay[i],...p]);
  for(let i=0;i<docks.length;i++){
    const [x,z,X,Z,side]=docks[i];
    const dx=X-x,dz=Z-z,L=Math.hypot(dx,dz);
    for(const k of side?[side]:both){
      for(let d=4.;d<L-3.7;d+=6.69){
        if(rnd()<.18)continue;
        const s=.76+.349*rnd(),r=1.31+5.82*s;
        const a=x+(dx*d-k*dz*r)/L,b=z+(dz*d+k*dx*r)/L;
        if(wall.some(w=>segment(a,b,w)<(5.81*s+1.24)**2))continue;
        if(docks.some((row,j)=>j!==i&&segment(a,b,row)<(6.22*s+1.1)**2))continue;
        if(list.some(([u,v,,,j])=>j!==i&&Math.hypot(a-u,b-v)<12.01))continue;
        list.push([a,b,Math.atan2(k*dx,-k*dz),s,i]);
      }
    }
  }
  return list;
}

function harbor(scene,shared,mat){
  const slips=berths(),fine=new Batch(),low=new Batch();
  for(const [x,z,X,Z] of docks){
    bar(low,x,z,X,Z,.395,1.68,.53,0x907f6f);
    const n=Math.ceil(Math.hypot(X-x,Z-z)/10.21);
    for(let j=0;j<=n;j++){
      const t=j/n;
      fine.box(x+(X-x)*t,1.44,z+(Z-z)*t,.43,5.6,.43,dark);
    }
  }
  const wood=merged(scene,'Marina • pontoons',low,mat);
  const posts=merged(scene,'Marina • pilings',fine,mat);
  const yachts=mooredFleet(scene,shared,slips);
  const distant=new Batch();
  for(const [x,z,a,s] of slips){
    distant.box(x,.318,z,9.59*s,1.51*s,2.71*s,0xd5d6cc,yaw(-a));
    distant.box(x,7.53*s,z,.313,13.59*s,.307,0xb9c1c6);
  }
  const field=merged(scene,'Marina • slips and distant masts',distant,mat);
  return camera=>{
    const d=camera.position.distanceTo(wood.geometry.boundingSphere.center);
    yachts.visible=d<1280;
    posts.visible=d<1610;
    field.visible=!yachts.visible&&d<5680;
  };
}

export function waterfront(scene,shared){
  const mat=stucco(shared);
  const main=new Batch(),details=new Batch();
  land(scene,shared,main,details);
  stFrancis(main,details);
  sheds(main,details);
  const fine=merged(scene,'Fort Mason and the yacht clubs • fittings and balconies',details,mat);
  const blocks=merged(scene,'West Harbor, Lower Fort Mason and Marina Green',main,mat);
  const marinas=harbor(scene,shared,mat);
  const rotunda=palace(scene,shared,mat);
  return camera=>{
    if(!camera)return;
    const d=camera.position.distanceTo(blocks.geometry.boundingSphere.center);
    fine.visible=d<1910;
    marinas(camera);
    rotunda(camera);
  };
}
