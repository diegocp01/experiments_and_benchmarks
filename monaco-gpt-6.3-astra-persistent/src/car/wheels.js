import {Build,carbon,matte,black,steel,paint,gold,satin,mark,TAU,sin,cos} from './geometry.js';

export const hubs=[[-.81,.35,-1.7],[.81,.35,-1.7],[-.7775,.35,1.7],[.7775,.35,1.7]];
export const radius=.355;
const tyre=['#242425',.678,.045,3],sidewall=['#19191c',.476,.066,7];
export function wheel(q,i){
  const b=new Build(), rear=i>1, side=i%2===0?-1:1;
  b.part=10+i;
  const w=rear?.1725:.14;
  const n=[12,20,44,88][q];
  const lathe=(rows,f,k=n)=>b.lathe([0,0,0],'x',rows.map(([x,r,t,ao])=>[side*x,r,t,ao]),f,k);
  // Preserve a uniform UV distance across the tread even where the tyre
  // shoulder rolls away. A very slight crown softens the specular break.
  if(q===3){
    const half=[[-w,.229,.0],[-w-.002,.295,.104],[-w+.004,.321,.189],[-w+.009,.336,.256],
      [-w+.015,.347,.335],[-w+.021,.351,.382],[-w+.028,.353,.412],[-w+.039,.354,.43],
      [-.513*w,.35463,.45],[-.283*w,.35502,.472],[-.12*w,.35527,.489]];
    lathe([...half,[0,.35538,.5],...half.slice().reverse().map(([x,r,t])=>[-x,r,1-t])],tyre);
  }else lathe([[-w,.229],[-w-.002,.295],[-w+.007,.33],[-w+.019,.35],[-w+.034,.3545],[w-.034,.3545],[w-.019,.35],[w-.007,.33],[w+.002,.295],[w,.229]],tyre);
  for(const s of [-1,1]){
    const x=s*w;
    lathe([[x,.235],[s*(w+.003),.252],[s*(w+.005),.29],[s*(w+.002),.319],[s*(w-.003),.337]],sidewall);
    lathe([[s*(w+.004),.316],[s*(w+.005),.322]],['tireInk',.51,.08]);
    if(q){
      b.patch(n,1,(u,v)=>{
        const a=-side*s*u*TAU,r=.272+.038*v;
        return [side*s*(w+.006+.001*v),r*cos(a),r*sin(a)];
      },['tireInk',.57,.058,16+i,rear?7:8],true);
      lathe([[s*(w+.0038),.253],[s*(w+.0044),.255]],['#48474a',.42,.13]);
      if(q===3){
        for(const [r,k] of [[.264,.0054],[.268,.0055],[.326,.0011],[.332,-.0002]]){
          lathe([[s*(w+k),r-.0008],[s*(w+k+.00085),r],[s*(w+k),r+.00081]],sidewall);
        }
      }
      lathe([[x,.245],[s*(w+.002),.235],[s*(w-.006),.223],[s*(w-.021),.217],[s*(w-.034),.219]],satin);
    }
  }
  lathe([[-w+.005,.23],[w-.008,.23],[w-.024,.211],[w-.088,.211],[w-.095,0]],black);
  lathe([[w-.102,.187],[w-.085,.182],[w-.084,.06]],['#454442',.47,.62,10+i],q>1?n:12);
  lathe([[w-.151,.059],[w-.063,.071],[w-.017,.061],[w-.016,0]],carbon,q?n/2:8);
  lathe([[w-.021,.047],[w-.01,.044],[w-.007,.03],[w-.012,.017],[w-.013,0]],side>0?gold:['#73caac',.3,.75],q?12:6);
  if(q){
    const spokes=q>1?12:8;
    for(let j=0;j<spokes;j++){
      const a=j*TAU/spokes;
      const pt=(r,d,s=0)=>[side*(w+d),cos(a)*r-sin(a)*s,sin(a)*r+cos(a)*s];
      for(const dir of [-1,1]){
        b.face(pt(.051,-.024,dir*.006),pt(.078,-.027,dir*.02),pt(.225,-.012,dir*.046),pt(.211,-.027,dir*.019),satin);
        if(q>1)b.face(pt(.051,-.024,dir*.006),pt(.064,-.062,dir*.012),pt(.222,-.043,dir*.025),pt(.211,-.027,dir*.019),carbon);
      }
    }
  }
  if(q>1){
    lathe([[w-.009,.212],[w-.003,.216],[w-.005,.219]],steel);
    lathe([[w-.017,.061],[w-.017,.053]],steel);
    lathe([[w-.009,.023],[w-.007,.02],[w-.005,.01],[w-.011,0]],black,12);
    // Stepped wheel barrel, locking collar and radial ventilation slots.
    lathe([[w-.001,.222],[w-.003,.226],[w-.001,.229],[w,.23]],carbon);
    lathe([[w,.229],[w+.001,.2308]],steel);
    lathe([[w-.008,.039],[w-.005,.039],[w-.005,.042],[w-.011,.047]],satin);
    lathe([[w-.003,.02],[w-.004,.021],[w-.009,.023]],steel,18);
    lathe([[w-.015,.053],[w-.01,.054],[w-.012,.056]],gold,24);
    lathe([[w-.081,.181],[w-.081,.185],[w-.086,.19]],satin,24);
    for(let j=0;j<18;j++){
      const a=j*TAU/18;
      const disc=(r,b=0)=>[side*(w-.081),r*cos(a+b),r*sin(a+b)];
      b.face(disc(.13,-.034),disc(.172,-.055),disc(.17,.004),disc(.129,.024),matte);
    }
    if(q===3){
      for(let j=0;j<6;j++){
        const a=TAU*j/6;
        b.lathe([side*(w-.006),.03*cos(a),.03*sin(a)],'x',[[0,.0039],[side*.002,.0036],[side*.002,0]],satin,6);
      }
    }
    const particles=q===3?125:24;
    let seed=13;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(let j=0;j<particles;j++){
      const a=rand()*TAU,x=(rand()-.5)*1.68*w;
      const r=.35357+rand()*.00103;
      b.ellipsoid([x,r*sin(a),r*cos(a)],[.001+rand()*.0025,.001+rand()*.0026,.001+rand()*.0022],['#262627',.747,.052,8],4,2);
    }
  }
  if(q>0){
    // At speed, a rotating spoke sweeps a sizeable arc over a shutter interval.
    lathe([[w-.011,.062],[w-.006,.08],[w-.012,.13],[w-.01,.165],[w-.005,.192],[w-.003,.207]],['#595962',.34,.59,20+i]);
  }
  return b.geometry();
}
export function suspension(q){
  const b=new Build();
  for(const [i,[x,,z]] of hubs.entries()){
    b.part=20+i;
    const s=Math.sign(x),rear=i>1, anchor=s*(rear?.098:.138),outer=x-s*(rear?.147:.119);
    const n=q?7:4;
    for(const [height,half,r] of [[.197,rear?.33:.46,.012],[.425,rear?.53:.421,.014]]){
      for(const d of [-1,1]){
        const ax=rear?(d===1?.064:.158)*s:(d===1?.188:.111)*s;
        const ay=rear&&d===1?(height<.27?.304:height-.065):d<0&&!rear?height*.76+.083:height+.053;
        b.rod([ax,ay,z+half*d],[outer,height,z+.035*d],r,carbon,n,2.13);
        if(q>1){
          b.rod([outer+d*.006,height-.002,z+.033*d],[outer-s*.051,height+.004,z+.065*d],r*1.12,satin,n,1.64);
          b.ellipsoid([ax,ay,z+half*d],[.032,.019,.046],matte,8,4);
        }
      }
    }
    b.rod([anchor,rear?.363:.501,z+.232],[outer,.21,z+.045],.016,carbon,n,1.28);
    b.rod([rear?anchor:.105*s,.341,z-.326],[outer,.331,z-.095],.009,carbon,n,1.34);
    b.rod([outer,.169,z],[outer,.482,z],.052,matte,n,.69);
    if(q>0){
      b.rod([outer,.332,z-.094],[outer,.352,z+.031],.024,satin,n);
      b.ellipsoid([outer,.308,z-.102],[.032,.117,.092],carbon,10,6,.58);
      b.face([outer-.033,.293,z-.194],[outer+.033,.293,z-.194],[outer+.031,.393,z-.194],[outer-.032,.393,z-.194],black);
      b.pipe([[anchor,.45,z-.236],[s*.251,.483,z-.175],[outer-s*.114,.439,z-.057],[outer,.345,z-.012]],.005,black,5,2);
    }
  }
  return b.geometry();
}
