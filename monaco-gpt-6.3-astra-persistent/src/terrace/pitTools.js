import * as T from 'three';
import {wheel} from '../car/wheels.js';
import {anchor} from './duties.js';
import {tau} from './kit.js';

const rubber=0x16181c,black=0x0e1014,steel=0x92959b,metal=0x474c53,red=0xec2c1c;
const xAxis=[0,0,Math.PI/2],zAxis=[Math.PI/2,0,0];
const k='gear';

function helmet(b,far,tag){
  const head=part=>tag(anchor.head,part);
  const m=far?10:24,n=far?6:14;
  b.ball(k,0xffffff,0,-.004,-.09,.125,.149,.162,null,m);
  b.ball(k,0xffffff,0,-.088,-.038,.113,.061,.134,null,m);
  head(1);
  // Dark flexible neck seal, visor gasket and wraparound shield.
  b.cyl(k,rubber,0,-.127,-.081,.098,.046,.114,null,m);
  const patch=(color,scale,p,a,t,h)=>{
    const geo=new T.SphereGeometry(1,m,Math.max(2,n>>1),p,a,t,h);
    b.add(geo,k,color,0,-.004,-.09,.125*scale,.149*scale,.162*scale);
  };
  patch(black,1.026,.106,Math.PI-.212,1.19,.786);
  head();
  patch(0x637588,1.037,.153,Math.PI-.306,1.248,.660);
  head(6);
  patch(0xffffff,1.013,0,tau,.993,.074);head(2);
  if(far)return;
  patch(0xffffff,1.012,0,tau,1.083,.037);head(2);
  b.box(k,black,0,-.082,.094,.068,.028,.008,[-.242,0,0]);
  for(let i=0;i<5;i++)b.box(k,metal,0,-.093+i*.005,.099,.062,.0019,.002,[-.242,0,0]);
  for(const d of [-1,1]){
    b.cyl(k,rubber,d*.133,-.006,-.071,.026,.016,.026,xAxis,11);
    b.cyl(k,steel,d*.142,-.006,-.071,.011,.004,.011,xAxis,10);
    b.cyl(k,black,d*.145,-.006,-.071,.005,.004,.005,xAxis,6);
    b.ball(k,black,.053*d,.109,.007,.018,.007,.02,[.54,0,-d*.33],8);
    b.box(k,black,.067*d,-.094,.072,.033,.012,.006,[-.195,d*.725,0]);
    b.tube(k,rubber,[[.026*d,.149,-.103],[.022*d,.136,-.026],[.020*d,.113,.02]],.0026,7,5);
  }
  head();
}
function slick(b,far,tag){
  // Match the race chassis exactly. Remove the rotating spoke blur patch,
  // which only makes sense for a wheel attached to a moving car.
  const geo=wheel(far?0:2,1),a=geo.attributes,ix=geo.index.array;
  const ids=[];
  for(let i=0;i<ix.length;i+=3){
    if(a.surface.getZ(ix[i])<20)ids.push(ix[i],ix[i+1],ix[i+2]);
  }
  geo.setIndex(ids);
  const label=[];
  for(let i=0;i<a.position.count;i++){
    const c=a.color.getX(i),decal=a.surface.getW(i)===8;
    if(c<0)a.color.setXYZ(i,1,1,1);
    label.push(decal?7:c<0?8:0);
  }
  const start=b.pools.get(k).p.length/3;
  b.add(geo,k,0xffffff,0,0,0,1,1,1,-Math.PI/2);
  tag(anchor.grip,0,start,label);
}
function impact(b,far,tag){
  const n=far?7:18;
  const section=(color,start,end,r,s=r)=>b.cyl(k,color,0,0,(start+end)*.5,r,end-start,s,zAxis,n);
  section(black,-.116,-.083,.047,.062);
  section(metal,-.084,.034,.061,.061);
  section(steel,.034,.089,.062,.043);
  section(black,.082,.173,.041);
  section(steel,.13,.171,.043);
  section(0xaf7a37,.169,.231,.035);
  section(black,.231,.234,.028);
  b.cyl(k,rubber,0,-.091,-.061,.023,.128,.029,[.11,0,0],n);
  b.cyl(k,steel,0,-.151,-.069,.019,.052,.024,[.11,0,0],n);
  b.cyl(k,rubber,.073,-.012,.05,.017,.106,.017,xAxis,n);
  b.box(k,red,0,-.078,-.028,.021,.015,.024);
  tag(anchor.grip);
  section(0xffffff,-.072,-.01,.063);tag(anchor.grip,1);
  if(!far){
    for(let i=0;i<9;i++){
      const a=i*tau/9;
      b.cyl(k,0x787b81,.051*Math.cos(a),.051*Math.sin(a),.055,.006,.02,.005,zAxis,6);
    }
    b.box(k,0x5b6167,0,.059,.017,.042,.015,.054);
    b.box(k,0x2ccc74,0,.068,.017,.029,.004,.026);
    section(steel,-.101,-.093,.056);
    section(red,.11,.118,.042);
    section(0x4c5155,.056,.063,.056);
    tag(anchor.grip);
  }
  // Hose is static on the garage floor. The raised section moves with the
  // coupling at the base of the tool and flexes from its first ground contact.
  b.tube(k,black,[[-.073,.243,.414],[-.137,.071,.434],[-.271,.014,.373],[-.431,.014,.163],[-.399,.014,-.372],[-.233,.014,-.537],[-.093,.014,-.502],[-.113,.014,-.375],[-.319,.032,-.324],[-.504,.014,-.53],[-.411,.014,-.836]],.0125,far?14:35,far?4:7);
  tag(anchor.ground,9);
}
function jack(b,far,tag){
  const n=far?8:15;
  b.box(k,metal,0,.071,.828,.407,.069,.162);
  for(const d of [-1,1]){
    b.rod(k,steel,[.141*d,.072,.81],[.127*d,.054,1.203],.023,.022,n);
    b.cyl(k,rubber,d*.194,.077,.824,.076,.06,.076,xAxis,n);
    b.cyl(k,metal,d*.225,.077,.824,.034,.009,.034,xAxis,n);
    b.cyl(k,steel,d*.233,.077,.824,.013,.01,.013,xAxis,n);
    b.box(k,black,d*.124,.044,1.167,.029,.032,.201);
    b.rod(k,rubber,[d*.154,.098,.809],[d*.069,.164,.786],.013,.014,n);
  }
  b.box(k,rubber,0,.061,1.19,.301,.039,.163);
  b.box(k,0xf5a119,0,.079,1.239,.283,.011,.043);
  tag(anchor.ground);
  for(const d of [-1,1]){
    const x=d*.067;
    b.rod(k,metal,[x,0,0],[x,.356,0],.027,.022,n);
    b.rod(k,rubber,[x,.341,0],[d*.093,.957,.003],.023,.016,n);
    b.rod(k,steel,[d*.093,.949,.003],[d*.147,1.112,0],.017,.015,n);
    b.cyl(k,black,d*.183,1.112,0,.019,.181,.019,xAxis,n);
    b.cyl(k,red,d*.271,1.112,0,.022,.017,.022,xAxis,n);
    if(!far){
      b.rod(k,rubber,[x,.316,.002],[d*.051,.157,.082],.014,.012,7);
      b.tube(k,black,[[d*.189,1.121,.009],[d*.128,1.057,.026],[d*.075,.781,.038],[.069,.147,.021]],.004,12,5);
    }
  }
  b.cyl(k,steel,0,1.112,0,.015,.321,.015,xAxis,n);
  tag(anchor.grip);
  b.box(k,0xffffff,0,.681,0,.169,.31,.031);
  tag(anchor.grip,1);
  b.box(k,0xffffff,0,.59,.017,.169,.034,.006);
  tag(anchor.grip,2);
}
export function pitTools(b,role,far,tag){
  helmet(b,far,tag);
  if(role==='tyre')slick(b,far,tag);
  if(role==='gun')impact(b,far,tag);
  if(role==='jack')jack(b,far,tag);
}
