import {S,PI,TAU,seq,mix,smooth,add,mul} from './form.js';

export const runnerSkin=[S.SKIN,0xbb805f];
const skin=runnerSkin,finger=[S.FINGER,0xb87d5c],nail=[S.SKIN,0xd39577];

// The neck follows the shoulder joint. The upper rings continue into the
// rotating skull, including the shorter, narrower jaw of the back row.
export function throat(g,o,size,index,walker=false,detail=false){
  const build=index===1?.904:index>1?.846:1;
  const base=walker?.218:.192;
  const rise=walker?.163:.137;
  const profile=(a,t)=>{
    const c=Math.cos(a),s=Math.sin(a);
    const tendon=.005*Math.exp(-52*(Math.abs(s)-(.324+.623*t))**2)*smooth(.16,-.177,c);
    const larynx=.004*smooth(-.87,-1,c)*Math.sin(PI*t)**2;
    const shoulder=(1-t)**3;
    const taper=.0023*Math.sin(PI*t);
    const w=build*(.051+.044*shoulder+.004*t-taper+tendon);
    const d=build*(.059+.012*shoulder+.003*t+larynx+tendon);
    const center=walker?.013+.047*(1-t):.006+.021*(1-t);
    return add(o,mul([s*w,-base+rise*t+.016*c,c*d+center],size));
  };
  g.patch(detail?20:14,detail?7:5,[S.NECK,0xb57f62],(u,v)=>profile(TAU*u,v));
}

// Curled fingers with a second pose for the hand over the ear. Fingers
// open as the elbow lifts. Both poses use the same small skinning buffer.
export function runnerHand(g,s){
  const p=(x,y,z)=>[(.244+x)*s,.802+y,-.147+z];
  const elbow=g.origin;
  const palm=[[.065,.027,.028],[.041,.031,.032],[.016,.026,.037],
    [-.011,.024,.042],[-.028,.019,.041],[-.034,.012,.033],[-.037,0,0]];
  g.patch(12,palm.length-1,skin,(u,v,i,j)=>{
    const [y,w,d]=palm[j],a=TAU*u;
    return p(w*Math.sin(a)+.004*(1.-v),y,d*Math.cos(a));
  },s>0);
  g.oval(p(-.014,.01,-.017),[.018,.033,.022],skin,9,5);
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.0191,drop=[.027,.031,.029,.021][i];
    const fold=[[.013,.023],[.011,0],[.008,-.015],[.001,-.023],
      [-.011,-.025],[-.024,-.018],[-.028,-.002],[-.027,.003]];
    const open=[[.013,.023],[.011,0],[.009,-.015],[.007,-.027],
      [.003,-.039],[-.002,-.051],[-.009,-.063],[-.011,-.068]];
    const r=[.0112,.0114,.0101,.0097][i],len=[1,1.096,1,.83][i];
    const radii=[1.09,1.078,.991,.968,.912,.827,.681,.073];
    const bend=(pose,j)=>{
      const a=pose[Math.max(0,j-1)],b=pose[Math.min(7,j+1)];
      return Math.atan2(b[0]-a[0],a[1]-b[1]);
    };
    g.patch(7,7,finger,(u,v,k,j)=>{
      const h=r*radii[j]*Math.sin(u*TAU),depth=z+r*radii[j]*Math.cos(u*TAU);
      const contact=(points,a)=>p(points[j][0]+h*Math.cos(a),points[j][1]*len-drop+h*Math.sin(a),depth);
      const flex=bend(fold,j),extend=bend(open,j),q=contact(fold,flex),target=contact(open,extend);
      // The elbow rotates about X so this pivot component is free to
      // carry the matching change of angle for the finger normal.
      g.origin=[s*(extend-flex),g.origin[1],g.origin[2]];
      return [...q,target[0],target[1]];
    },s>0);
  }
  g.origin=elbow;
  g.tube([p(-.005,.017,-.022),p(-.022,.003,-.034),p(-.033,-.013,-.027),p(-.032,-.024,-.007)],
    [.021,.016,.013,.011],skin,8);
  g.oval(p(-.032,-.024,-.007),[.011,.012,.011],skin,7,4);
  g.oval(p(-.041,-.024,-.01),[.003,.008,.007],nail,6,3);
}

const sole=[S.RUBBER,0xbcb4a5],foam=[S.RUBBER,0x59534e],mesh=[S.CLOTH,0x323037];
const trim=[S.FABRIC,0x1e2023],lace=[S.CLOTH,0x817e78],tread=[S.RUBBER,0x292825];
const round=(x,k)=>Math.sign(x)*Math.abs(x)**k;

export function trainer(g,s,style){
  // A wide toe box, narrow arch and heel counter wrap the same last.
  // The contact patch remains at Y=0 even as the toe rises.
  const shape=(a,t)=>{
    const c=round(Math.cos(a),.837),r=round(Math.sin(a),.794);
    const z=mix(.139*c-.067,.059*c+.002,t);
    const outer=.053-.008*c-.008*Math.exp(-381*(z+.029)**2);
    const x=mix(outer,.048,t)*r;
    const toe=.016*smooth(-.131,-.204,z),heel=.008*smooth(.041,.073,z);
    const lift=toe+heel;
    return [x,lift,z];
  };
  const edge=(a,width,h,t=0)=>{
    const [x,lift,z]=shape(a,t);
    return [s*(.084+x*width),h+lift*(1.-t),z];
  };
  const rim=(width,h,width2,h2,surface)=>
    g.patch(18,1,surface,(u,v)=>edge(u*TAU,mix(width,width2,v),mix(h,h2,v)),s<0);
  rim(.904,.001,1.02,.009,tread);
  rim(1.02,.009,1.059,.023,sole);
  rim(1.059,.023,.989,.033,style?foam:sole);
  g.patch(18,1,tread,(u,v)=>{
    const q=edge(u*TAU,.904,.001);
    return [mix(s*.084,q[0],v),q[1],mix(-.064,q[2],v)];
  },s>0);
  for(let i=0;i<9;i++){
    const z=-.166+i*.025,length=i<4?.087:i<6?.066:.078;
    g.box([s*.084,.002+.016*smooth(-.131,-.204,z),z],[length,.004,.011],tread);
  }
  const upper=(a,t,out=0)=>{
    const c=Math.cos(a);
    const top=.126-.014*c-.014*(1.-Math.abs(c));
    const shape=mix(t,1-(1-t)**2,.74*(1.-smooth(.03,.898,-c)));
    const h=mix(.033,top,shape);
    const q=edge(a,.977+.066*Math.sin(t*PI),h,t);
    q[1]+=out;
    return q;
  };
  g.patch(18,6,mesh,(u,v)=>upper(u*TAU,v),s<0);
  g.tube(seq(16,t=>upper(TAU*t,1)),.007,trim,5);
  g.patch(8,2,trim,(u,v)=>upper((u-.5)*1.618,v*.859,.001),s<0);
  g.tube([upper(.041,.854),[s*.084,.129,.071],upper(.133,.968)],.005,lace,5);
  for(const sign of [-1,1]){
    const path=[upper(PI+sign*.864,.25,.002),upper(PI+sign*1.302,.313,.002),
      upper(PI+sign*1.858,.617,.003),upper(PI+sign*2.281,.624,.002)];
    g.tube(path,[.007,.009,.007,.004],style?lace:foam,5);
    g.tube(seq(5,t=>upper(PI+sign*.33,.376+.604*t,.002)),.0057,trim,5);
    for(let i=0;i<4;i++){
      const t=.389+i*.133;
      g.tube([upper(PI+.333*sign,t,.006),upper(PI,t+.042,.009),
        upper(PI-.333*sign,t+.095,.006)],.0026,lace,4);
    }
  }
}
