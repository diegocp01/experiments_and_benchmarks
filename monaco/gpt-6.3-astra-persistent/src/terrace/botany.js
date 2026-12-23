import * as T from 'three';
import {seeded,tau,tone,V,contact} from './kit.js';

function leafShape(){
  const geo=new T.BufferGeometry();
  const p=[],i=[],c=[],uv=[];
  for(let j=0;j<=4;j++){
    const t=j*.25,w=Math.max(.014,Math.sin(Math.PI*t));
    for(let u=-1;u<=1;u++){
      p.push(u*w*.5,t,.18*t*t-.075*w*Math.abs(u));
      const f=.67+t*.33+.13*(u===1);
      c.push(f,f,f);uv.push(.5+.5*u,t);
    }
    if(j<4)for(let k=0;k<2;k++){
      const o=j*3+k;i.push(o,o+1,o+3,o+1,o+4,o+3);
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(i);geo.computeVertexNormals();return geo;
}
const leaf=leafShape();

function planter(b,x,y,z,r,h,type) {
  b.lathe(type==='cotto'?'stucco':'travertine',type==='cotto'?0xac6940:type==='window'?0xffcf87:0xe4cdb0,x,y,z,
    [[0,0],[r*.69,.001],[r*.75,h*.056],[r*.91,h*.4],[r*.979,h*.79],[r,.963*h],[r*.984,h],[r*.84,h],[r*.83,h*.91],[0,h*.91]],24);
  b.cyl('stucco',0x3a2a19,x,y+h*.923,z,.837*r,h*.019,.82*r,0,18);
  contact(b,x,y,z,r*3.2,r*3.1);
}

// Transport a grooved, elliptical section along a tapering branch. Adjacent
// sections share normals, including the bark ridges at the closing seam.
function limb(b,knots,width,end,n,m,rng) {
  const path=new T.CatmullRomCurve3(knots.map(p=>V(...p)));
  const p=[],ix=[],uv=[],color=[];
  const phase=tau*rng(), turn=(rng()-.5)*.78;
  let u=V(1,0,0);
  for(let i=0;i<=n;i++){
    const t=i/n,center=path.getPoint(t),tangent=path.getTangent(t);
    const side=V().crossVectors(tangent,u).normalize();
    u=V().crossVectors(side,tangent).normalize();
    const rad=(width*(1-t)+end*t)*(1+.27*Math.exp(-t*22)+.034*Math.sin(17*t));
    for(let j=0;j<m;j++){
      const a=tau*j/m+turn*t;
      const relief=.09*Math.sin(5*a+phase)+.05*Math.cos(11*a+phase*2+2.4*t)+.058*rng();
      const rr=rad*(1+relief);
      const point=center.clone().addScaledVector(u,rr*Math.cos(a)).addScaledVector(side,rr*.91*Math.sin(a));
      p.push(point.x,point.y,point.z);
      const shade=.61+relief*1.21+.21*rng();
      color.push(shade,shade,shade);uv.push(j/m,t);
      if(i<n){
        const k=i*m+j,o=i*m+(j+1)%m;
        ix.push(k,o,o+m,k,o+m,k+m);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
  b.add(geo,'bark',0x937552);
}

export function olive(b,x,y,z,scale=1,hero=false) {
  const rng=seeded(17977+Math.floor(x*836));
  b.at(x,y,z,hero?0:rng()*tau,()=>{
    planter(b,0,0,0,.145,hero?.306:.237,hero?'window':'stone');
    for(let i=0;i<(hero?103:11);i++){
      const a=i*2.4,r=.109*Math.sqrt(rng());
      b.ball('stucco',tone(0x9b805e,rng()*.74+.36),r*Math.sin(a),(hero?.288:.222)+.005*rng(),r*Math.cos(a),.0093,.006,.008,[rng(),rng(),rng()],hero?7:5);
    }
    const stem=hero?
      [[.006,.25,.001],[-.058,.338,-.048],[-.108,.441,-.078],[-.121,.529,-.097],[-.121,.634,-.113],[-.148,.721,-.129],[-.27,.831,-.18]]:
      [[.016,.203,0],[-.021,.347,.011],[-.006,.459,.027],[.003,.541,.017],[-.019,.631,.005],[0,.745,-.001],[.036,.836,-.012]];
    limb(b,stem,hero?.048:.036,.010,hero?29:14,hero?29:13,rng);
    if(hero)for(let j=0;j<5;j++){
      const a=tau*j/5;
      limb(b,[[.081*Math.sin(a),.284,.081*Math.cos(a)],[.034*Math.sin(a),.324,.034*Math.cos(a)],[-.082,.389,-.066]],.014,.011,6,8,rng);
    }
    // Low sprays reach out over the window table. Their moving leaves break up
    // the sun on the marble and throw a soft pattern over the glass stems.
    const lower=hero?[[.198,.742,.184],[.297,.648,.271],[.228,.646,.314],[.457,.748,.33],[.356,.692,.232],[.275,.739,.224],[.063,.671,.145],[.151,.551,.295],[.198,.669,.467],[.38,.756,.163],[.297,.618,.39],[.333,.598,.204]]:[];
    const rim=hero?[[-.271,.728,-.31],[-.346,.721,-.263],[-.408,.749,-.157],[-.227,.716,-.234],[-.378,.777,-.31],[-.299,.702,-.19],[-.169,.723,-.086]]:[];
    const forks=hero?[
      [2,[.041,.518,-.02],[.095,.578,.096]],
      [3,[.021,.579,.06],[.125,.647,.168]],
      [4,[.068,.652,-.069],[.156,.677,.032]],
      [4,[-.144,.687,-.197],[-.216,.712,-.239]],
      [5,[-.223,.733,-.156],[-.298,.761,-.184]]
    ]:[];
    const forksRng=seeded(78);
    for(const [joint,knee,tip] of forks)limb(b,[stem[joint],knee,tip],.015,.0063,12,8,forksRng);
    for(let i=0;i<(hero?23+lower.length+rim.length:19);i++){
      const a=i*2.399+.63*rng(),rad=.128+rng()*.192;
      const low=lower[i-23],crown=rim[i-23-lower.length];
      const fork=low?forks[i%3]:crown?forks[3+i%2]:null;
      const base=fork?fork[2]:stem[(hero?4:3)+(i%2)],ht=crown?crown[1]:low?low[1]:(hero?.886:.862)+.217*rng()-.29*rad;
      const tip=crown||low||[(hero?-.111:0)+Math.sin(a)*rad,ht,(hero?-.087:0)+Math.cos(a)*rad];
      const knee=[base[0]*.49+tip[0]*.51+.041*(rng()-.5),ht-.064-rng()*.082,base[2]*.57+tip[2]*.43];
      if(crown)knee[1]=.71+.03*Math.sin(i*1.52);
      if(low)knee[1]=.552+.114*(.5+.5*Math.sin(i*1.75));
      limb(b,[base,knee,tip],fork?.0054:hero?.0088:.0069,.0015,hero?7:4,hero?7:5,rng);
      for(let j=0;j<3;j++){
        const u=a+2*(rng()-.5),r=.071+rng()*.093;
        const d=j*.366,t0=V(...knee).lerp(V(...tip),d),t1=t0.clone().add(V(Math.sin(u)*r,.042+rng()*.108,Math.cos(u)*r));
        b.rod('bark',0x777443,t0.toArray(),t1.toArray(),.0028,.0007,4);
        const pairs=crown?3:hero&&!low?5:4;
        for(let k=0;k<pairs;k++){
          const q=(k+.68)/pairs,p=t0.clone().lerp(t1,q);
          const heading=u+k*1.78;
          for(let side=0;side<2;side++){
            const realLen=((crown?.067:.077)+.048*rng())*(1.08-.27*q);
            const col=tone(k%4===1?0x929760:k%4===2?0x546437:0x798342,rng()*.59+.47);
            b.add(leaf,'leaf',col,p.x,p.y,p.z,realLen*.203,realLen,realLen,
              [.89+.86*rng()-.49*q,heading+Math.PI*side+.31*rng(),rng()-.5,'YXZ']);
          }
        }
        if(hero&&rng()<.24){
          const fruit=t0.clone().lerp(t1,.456);
          b.ball('paint',tone(0x5b5e23,.56+rng()*.3),fruit.x,fruit.y-.012,fruit.z,.0066,.012,.0066,[.3,u,.51],6);
        }
      }
    }
  },scale);
}
export function palm(b,x,z,s=1) {
  const rng=seeded(884+Math.floor(x*528));
  b.at(x,0,z,rng()*tau,()=>{
    planter(b,0,.002,0,.32,.568,'cotto');
    for(let n=0;n<19;n++){
      const a=n*2.39,h=.78+rng()*.94,rad=.32+.56*rng(),bend=.41+rng()*.53;
      b.at(0,.49,0,a,()=>{
        const pt=t=>[.06+rad*t,h*t-bend*t**3,0];
        const knots=Array.from({length:6},(_,i)=>pt(i/5));
        b.tube('stucco',0x5a7026,knots,.009,9,4);
        for(let j=0;j<12;j++){
          const u=(j+9)/21, [px,py,pz]=pt(u),w=.27*Math.sin(.48+(1-u)*4.3);
          for(const sign of [-1,1]){
            b.add(leaf,'leaf',tone(0x506027,.53+.61*rng()),px,py,pz,.045,w,w,[sign*1.8,sign*.7,.4,'YXZ']);
          }
        }
      })
    }
  },s);
}

export function spray(b,x,y,z,scale=1){
  const r=seeded(9839);
  b.at(x,y,z,.34,()=>{
    b.lathe('ceramic',0xddd3bd,0,0,0,[[0,.001],[.078,.001],[.089,.024],[.093,.115],[.061,.181],[.05,.193],[.043,.191],[.045,.16]],16);
    for(let i=0;i<27;i++){
      const d=r()*.20,a=tau*r(),px=d*Math.sin(a),pz=d*Math.cos(a),py=.48+.15*r()-d*1.22;
      b.rod('stucco',0x4a5b2e,[0,.17,0],[px,py,pz],.0021,.0014,4);
      const f=tone(i%4===0?0xfff0dc:i%3===0?0xeb806f:0xb12654,.69+.53*r());
      for(let j=0;j<4;j++)b.add(leaf,'leaf',f,px,py,pz,.041,.036,.032,[1.31,1.54*j+r(),.2,'YXZ']);
      b.add(leaf,'leaf',tone(0x435b31,r()+.22),px*.63,.29,pz*.63,.043,.115,.13,[1.214,a,.4,'YXZ']);
    }
  },scale);
}
