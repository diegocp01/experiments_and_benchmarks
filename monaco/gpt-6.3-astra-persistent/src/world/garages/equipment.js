import * as T from 'three';
import {Build} from '../../car/geometry.js';
import {point,facing} from './layout.js';
import {col,tint} from '../mesh.js';
import {pale,white,aluminium,steel,charcoal,rubber,shadow,red,lip} from './builder.js';

const {PI,cos,sin}=Math;
const soft=0xdf2632,medium=0xffd134,hard=0xebe8e2;

function spare(n){
  const b=new Build(),o=[0,0,0];
  // Symmetric racing slick with a concave sidewall, recessed rim, hub
  // recess and colored compound band. Its local axle is +X.
  b.lathe(o,'x',[[-.164,.233],[-.17,.308],[-.151,.346],[-.132,.353],[.132,.353],[.151,.346],[.17,.308],[.164,.233]],['#27262a'],n);
  b.lathe(o,'x',[[-.166,.227],[.166,.227]],['#121419'],n);
  for(const side of [-1,1]){
    const layer=(pairs,color,k=n)=>b.lathe(o,'x',pairs.map(([d,r])=>[d*side,r]),[color],k);
    layer([[.168,.316],[.17,.297],[.167,.274]],'#202126');
    layer([[.1702,.288],[.171,.297]],'#ffffff');
    layer([[.165,.248],[.171,.239],[.168,.221],[.153,.21]],'#505457');
    layer([[.153,.21],[.125,.178],[.119,.092],[.141,.043],[.118,.04]],'#15171c');
    if(n>12){
      layer([[.161,.256],[.17,.258],[.167,.266]],'#454342');
      layer([[.117,.076],[.141,.038],[.141,.029]],'#888584',10);
      for(let j=0;j<9;j++){
        const a=j*PI*2/9;
        const pos=(r,x,k)=>[side*x,r*cos(a+k),r*sin(a+k)];
        b.face(pos(.061,.14,0),pos(.193,.134,.184),pos(.191,.136,.251),pos(.059,.143,.176),['#404346']);
      }
    }
  }
  return b.geometry();
}

export function wheelBay(parent){
  const list=[],mtl=new T.MeshStandardMaterial({roughness:.594,metalness:.16,vertexColors:true,side:T.DoubleSide});
  const clip=new T.Frustum(),vp=new T.Matrix4(),spot=new T.Sphere();
  let zone;
  mtl.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n if(color.b<.95)vColor.rgb=color.rgb;');
  };
  mtl.customProgramCacheKey=()=>'pit-spare';
  function wheel(s,d,h,compound,angle=0){
    const p=point(s,d,h);
    const m=new T.Matrix4().makeRotationY(facing(s)+angle).setPosition(p);
    list.push({m,p,compound:col(compound),zone});
  }
  function finish(){
    const levels=[12,22].map(n=>{
      const o=new T.InstancedMesh(spare(n),mtl,list.length);
      o.name='Garage • spare tires';o.layers.set(1);o.frustumCulled=false;
      o.instanceMatrix.setUsage(T.DynamicDrawUsage);
      o.castShadow=n>12;o.receiveShadow=true;parent.add(o);return o;
    });
    return function update(camera,dist,scale){
      for(const o of levels)o.count=0;
      if(dist<308&&camera.position.y<103){
        clip.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
        spot.radius=.416;
      }
      if(dist<308&&camera.position.y<103)for(const entry of list){
        if(!entry.zone.shop.visible)continue;
        spot.center.copy(entry.p);
        if(!clip.intersectsSphere(spot))continue;
        const d=camera.position.distanceTo(entry.p)*scale;
        if(d>81)continue;
        const o=levels[d<21?1:0];
        o.setMatrixAt(o.count,entry.m);o.setColorAt(o.count,entry.compound);o.count++;
      }
      for(const o of levels){
        o.visible=o.count>0;
        if(!o.visible)continue;
        for(const a of [o.instanceMatrix,o.instanceColor]){a.clearUpdateRanges();a.addUpdateRange(0,o.count*a.itemSize);a.needsUpdate=true}
      }
    };
  }
  return {wheel,finish,setZone(t){zone=t}};
}

function casters(b,x,d,w,l,h=.066){
  for(let s of [-1,1])for(let t of [-1,1]){
    const u=x+s*w,v=d+t*l;
    b.bar([u-.052,v,h+.079],[u+.052,v,h+.079],.08,rubber,7);
    b.unit(u,v,h+.123,.028,.084,.138,steel);
  }
}

function rack(p,t,x,d,sign){
  const {tools:b,art}=p;
  const h=.006;
  casters(b,x,d,1.067,.188,h);
  for(let side of [-1,1]){
    const a=x+1.187*side;
    for(let depth of [d-.206,d+.206])b.unit(a,depth,.982,.043,.043,1.794,aluminium);
    b.bar([a,d-.237,1.336],[a,d+.241,1.336],.036,t.color);
  }
  for(let j=0;j<2;j++){
    const y=.197+j*.779,c=[soft,medium,hard][(t.i+j)%3];
    for(let edge of [-1,1])b.line(x-1.22,x+1.22,d+edge*.179,y,.081,.09,j?steel:t.color);
    for(let i=-1;i<=1;i++)p.wheel(x+.763*i,d,y+.389,c);
  }
  b.unit(x,d,1.853,2.478,.502,.271,charcoal);
  sign.panel(x-1.199,x+1.199,d+.258,1.725,1.976,pale,art['P I S T A']);
}

function caseUnit(b,x,d,h,w,coat){
  casters(b,x,d,w*.412,.227,h);
  b.unit(x,d,h+.53,w,.654,.733,coat);
  b.unit(x,d,h+.927,w+.04,.675,.091,charcoal);
  b.unit(x,d,h+.976,w-.04,.64,.022,aluminium);
  for(let j=0;j<5;j++){
    const y=h+.265+j*.129;
    b.unit(x,d+.329,y,w-.079,.024,.108,steel);
    b.unit(x,d+.35,y+.022,w*.58,.039,.021,aluminium);
  }
  for(let side of [-1,1])b.unit(x+w*.488*side,d+.309,h+.533,.038,.07,.704,aluminium);
}

function gasBottles(b,x,d){
  for(let j=0;j<3;j++){
    const u=x+j*.247;
    b.post(u,d,.072,1.16,.109,j===0?0x476989:charcoal,9);
    b.oval(point(u,d,1.16),.109,.139,.109,j===0?white:0x797e86,0,7);
    b.post(u,d,1.27,1.37,.036,lip,6);
    b.post(u,d,1.355,1.394,.078,red,8);
    b.post(u,d,.873,.982,.112,ivoryTape,9);
  }
  for(let u of [x-.14,x+.64])b.unit(u,d+.098,.678,.034,.039,1.242,steel);
  b.line(x-.134,x+.622,d+.116,.648,.083,.016,steel);
}
const ivoryTape=0xdadecb;

function hose(b,path,r,color){
  for(let i=0;i+1<path.length;i++)b.bar(path[i],path[i+1],r,color,5);
}

function booms(p,t){
  const {tools:b,sign,art,light}=p,{s,color,trim}=t;
  for(let side of [-1,1]){
    const a=s+side*1.317,x=s+side*1.878,z=2.332;
    b.unit(a,29.464,2.218,.191,.468,.592,steel);
    b.bar([a,29.515,z-.107],[x,33.919,z-.107],.052,aluminium,6);
    b.bar([a,29.49,z+.15],[x,33.934,z+.039],.074,charcoal,6);
    for(let k=0;k<3;k++){
      const u=a+(x-a)*k/3,d=29.49+k*1.443;
      b.bar([u,d,z+.119],[u+side*.184,d+1.446,z-.078],.026,aluminium,5);
    }
    b.unit(x,33.913,z,.216,.324,.328,color);
    b.unit(x,33.99,z-.241,.218,.171,.16,rubber);
    b.unit(a+side*.077,30.644,z-.15,.181,.241,.357,color);
    b.bar([x-.16,33.93,z-.24],[x+.16,33.93,z-.24],.036,lip,6);
    // The flexible lines sag between reel supports and clear the fast lane.
    const line=[];
    for(let j=0;j<=8;j++){
      const f=j/8;
      line.push([a+f*(x-a),29.594+4.315*f,z-.137-.182*Math.abs(sin(PI*f*2))]);
    }
    hose(b,line,.021,rubber);
    hose(b,[[x,33.91,z-.177],[x+.059*side,33.87,1.872],[x+.106*side,33.81,1.486],
      [x+.092*side,33.842,1.274],[x-.026*side,33.856,1.208],[x-.109*side,33.891,1.304],[x-.086*side,33.929,1.89]],.016,rubber);
    b.unit(x-.093*side,33.926,1.887,.063,.069,.201,trim);
    // Lollipop board and start lamps are mounted at the leading edge.
    if(side>0){
      const u=x+.757;
      b.bar([x,33.419,z],[u,33.321,z-.073],.051,steel);
      b.unit(u,33.321,z-.183,.181,1.601,.392,rubber);
      sign.cross(u-.096,32.624,34.017,z-.326,z-.037,white,art['team'+t.i]);
      light.oval(point(u-.096,33.899,z-.175),.038,.074,.07,0xbf0909,0,7);
    }
  }
}

// A spare three-element front wing, nose, supports and trolley. The pit
// crew can roll the entire assembly to either of the two bays.
function spareNose(p,t,x,d,j){
  const {tools:b,art,sign}=p;
  const {color,trim,accent}=t;
  casters(b,x,d,.695,.469);
  b.unit(x,d,.291,1.786,1.152,.074,steel);
  for(let side of [-1,1]){
    b.unit(x+.781*side,d,.522,.053,.053,.497,aluminium);
    b.unit(x+.087*side,d+.251,.718,.046,.164,.421,shadow);
    const u=x+.959*side;
    b.face([u,d+.034,.57],[u,d+.617,.557],[u,d+.541,.771],[u,d-.041,.868],color);
    b.bar([u,d+.131,.812],[u,d+.521,.76],.009,trim);
  }
  for(let k=0;k<3;k++){
    const corner=(a,l)=>{
      const f=(a-5)/5;
      return [x+.956*f,d+.538-.176*k-.178*l-.171*f*f,.557+.063*k+.075*l+.054*f*f];
    };
    for(let a=0;a<10;a++)b.face(corner(a,1),corner(a+1,1),corner(a+1,0),corner(a,0),[charcoal,color,shadow][k]);
  }
  b.unit(x,d-.258,.673,.259,.337,.618,charcoal);
  b.face([x-.184,d-.604,1.031],[x+.184,d-.604,1.031],[x+.086,d+.581,.724],[x-.086,d+.581,.724],color);
  b.face([x-.061,d+.594,.704],[x+.061,d+.594,.704],[x+.079,d+.543,.743],[x-.079,d+.543,.743],accent);
  for(const side of [-1,1]){
    b.face([x+side*.184,d-.604,1.031],[x+side*.086,d+.581,.724],
      [x+side*.063,d+.561,.646],[x+side*.122,d-.604,.777],color);
    b.bar([x+side*.159,d-.601,1.035],[x+side*.059,d+.522,.741],.0065,trim);
  }
  sign.face([x-.104,d+.094,.865],[x+.104,d+.094,.865],[x+.116,d-.195,.934],[x-.116,d-.195,.934],white,art['number'+t.cars[j].id]);
}

export function workshop(p,t){
  const {tools:b,sign,art,light,display,timing,staff}=p;
  const {i,s,color,team}=t,flip=i%2===0?1:-1;
  const ready=[2,5,8,9].includes(i);
  // Ground floor service lanes and labeled tool chests.
  for(let j=0;j<2;j++){
    const x=s+(j?5.84:-5.84);
    for(let k=0;k<5;k++){
      const q=x-3.11+k*1.547;
      b.unit(q,24.376,.613,1.512,.693,1.089,k%2?steel:color);
      b.unit(q,24.376,1.192,1.55,.724,.072,pale);
      for(let h of [.358,.596,.831,1.043])b.unit(q,24.751,h,1.326,.026,.051,aluminium);
      if(k%2===1)display.panel(q-.548,q+.548,24.059,1.153,1.606,white,timing.monitor(i));
    }
    const side=j?1:-1;
    caseUnit(b,x+side*2.78,27.616,.073,1.297,color);
    gasBottles(b,x-side*3.366,25.027);
    if(j===0)spareNose(p,t,x-.773,27.435,j);
    if(j===1&&i%3===1)spareNose(p,t,x+.327,26.418,j);
    for(let k=0;k<3;k++){
      const w=x+(k-1)*1.387;
      b.unit(w,24.776,1.394,.094,.079,.386,aluminium);
      b.unit(w,24.783,1.577,1.142,.096,.598,shadow);
      display.panel(w-.537,w+.537,24.837,1.311,1.826,white,timing.monitor(i));
    }
    for(const wall of [-1,1]){
      b.bar([x+wall*3.924,24.015,2.386],[x+wall*3.924,29.247,2.386],.039,aluminium);
      b.bar([x+wall*3.921,28.219,1.977],[x+wall*3.921,29.125,2.37],.031,steel);
    }
    // Broad anti-slip mats, cool overhead panels and fire extinguishers.
    b.flat(x-2.64,x+2.64,25.346,29.202,.076,0x363942);
    b.flat(x-2.64,x+2.64,29.159,29.228,.083,color);
    light.unit(x,29.251,2.497,7.946,.156,.074,0xeeeef1);
    const u=x+3.912*side;
    b.post(u,29.217,.068,.793,.112,red,9);
    b.post(u,29.217,.366,.549,.114,white,9);
    b.post(u,29.217,.788,.889,.024,charcoal,6);
    b.unit(u,29.2,.892,.221,.046,.034,shadow);
    const f=x+side*3.586;
    sign.panel(f-.254,f+.254,29.303,1.101,1.32,pale,art['FIRE   •   POMPIERS']);
    b.unit(f,29.26,1.202,.544,.066,.259,pale);
  }
  rack(p,t,s+7.624*flip,29.832,sign);
  caseUnit(b,s-8.344*flip,30.121,.012,1.712,tint(color,.706));
  caseUnit(b,s+.077,29.921,.009,1.691,steel);
  booms(p,t);
  // Crew are placed around their equipment, never across the fast lane.
  staff(s-.634,30.784,.014,-.052,'headset',team);
  staff(s+4.138*flip,28.638,.081,.787,'crew',team);
  staff(s-4.735*flip,30.041,.016,.921,'tyre',team);
  staff(s-6.265*flip,25.291,.074,-1,'crew',team);
  const out=s-1.815;
  staff(out,30.897,.008,1,'gun',team);
  p.wheel(out,31.806,.362,[medium,soft,hard][i%3]);
  b.unit(out,31.889,.094,.652,.24,.167,steel);
  if(ready){
    staff(s+1.686,30.914,.016,1,'gun',team);
    staff(s+2.899,31.282,.018,1.282,'tyre',team);
    staff(s+3.976,32.977,.016,2,'jack',team);
    staff(s-3.361,33.92,.01,-.929,'crew',team);
    staff(s-3.638,32.171,.009,.447,'tyre',team);
    p.wheel(s+1.686,31.815,.362,medium);
    p.wheel(s-2.816,33.361,.36,soft,.414);
  }else{
    staff(s+5.621,30.818,.02,1.064,i%2?'jack':'crew',team);
  }
}
