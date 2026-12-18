import {tornStandard} from './scorch.js';
import {tapestry} from './masonry.js';
import {terrainHeight} from './terrain.js';
import {wheel} from './wrights.js';
import {C,M} from './mesh.js';
import {PI,sin,cos,abs,random,tint} from './math.js';

// A split board is a closed shell with its own torn end grain. The teeth
// are part of the mesh in the light bake as well as in the main pass.
function splinters(g,x,y,z,width,height,d,shade,r){
 const n=12,slope=r(-.234,.274);
 const grain=r(.13,.93),v=r(-.8,.8);
 const ends=Array.from({length:n+1},(_,i)=>height+slope*(i/n-.5)+r(-.031,.053)+(r()>.65?r(.026,.163):0));
 const point=(i,b,t)=>{
  const a=i/n-.5;
  return [x+width*a+t*slope*.244,y+t*ends[i],z+b*d*.5-t*.015*(.3+cos(i*2.386))];
 };
 const colour=tint(shade,1.17);
 for(let i=0;i<n;i++){
  const A=point(i,1,0),B=point(i+1,1,0),D=point(i,1,1),E=point(i+1,1,1);
  const F=point(i,-1,0),G=point(i+1,-1,0),H=point(i,-1,1),I=point(i+1,-1,1);
  const u=grain+i/n*width*.64,a=u+width*.64/n;
  const uv=[[u,v],[a,v],[a,v+ends[i+1]*.58],[u,v+ends[i]*.58]];
  g.quad(A,B,E,D,shade,M.scorchedOak,uv);
  g.quad(F,H,I,G,shade,M.scorchedOak,[uv[0],uv[3],uv[2],uv[1]]);
  g.quad(D,E,I,H,colour,M.scorchedOak);
  g.quad(F,G,B,A,shade,M.scorchedOak);
  if(!i)g.quad(F,A,D,H,shade,M.scorchedOak);
  if(i===n-1)g.quad(B,G,I,E,shade,M.scorchedOak);
 }
}
function bolt(g,x,y,z,s=1){
 g.rod([x,y,z],[x,y,z+s*.029],.053,0x504032,M.wrought,8);
 g.rod([x,y,z+s*.021],[x,y,z+s*.058],.038,0x81705b,M.wrought,6,.03);
}

export function tower(w,x,z,scale,a,burning=false){
 const g=w.g,y=terrainHeight(x,z)-.033,rng=random(20471+Math.round(x*48));
 const mat=burning?M.scorchedOak:M.sawn;
 const timber=(x,y,z,w,h,d,c)=>g.timber(x,y,z,w,h,d,tint(c,rng(.84,1.19)),.017,.64,mat);
 const brace=(p,q,w,d,c)=>g.joinery(p,q,w,d,tint(c,rng(.84,1.14)),.018,.61,mat);
 g.at(x,y,z,a,()=>{
  const staves=[2.83,2.17,3.25,4.591,4.318,3.68,6.19,5.731,7.046,6.82];
  for(let d of [-1,1]){
   timber(d*2.347,1.083,0,.493,.658,7.161,C.dark);
   for(let j of [-1,1]){
    wheel(g,d*2.742,1.074,2.513*j,1.088,10);
    brace([2.417*d,.689,2.943*j],[1.744*d,13.94,1.888*j],.414,.421,C.oak);
    if(d===1)timber(.0,.973,2.513*j,5.272,.293,.292,C.dark);
    for(let i=0;i<4;i++){
     let h=1.296+i*2.868,r=2.354-i*.14,f=2.8-.22*i;
     const offset=.108*j;
     brace([d*(r+offset),h,f*j],[d*(r-.144+offset),h+2.839,-(f-.236)*j],.187,.212,C.pine);
     brace([d*r,h,(f+.117*d)*j],[-d*(r-.144),h+2.842,(f-.231+.117*d)*j],.198,.219,C.oak);
    }
   }
  }
  for(let i=0;i<5;i++){
   let h=1.296+i*2.868,r=2.354-i*.14,f=2.8-.22*i;
   // The upper platform has fallen in towards the two central braces.
   if(burning&&i>=3){
    for(let k=-5;k<=5;k++){
     const edge=abs(k)/5,span=(2*f+.604)*(.177+.806*edge**2);
     for(let side of [-1,1]){
      const length=span*(.396+.089*sin(k*23.1+side*42.1));
      g.tilt(k*(2*r+.49)/11,h,side*(f+.302),side*rng(-.189,-.018)*(1.-edge),0,()=>{
       timber(0,0,-side*length/2,(2*r+.49)/11-.018,.183,length,C.oak);
      });
     }
    }
   }else g.box(0,h,0,2*r+.39,.201,2*f+.535,C.oak,M.plank);
   for(let s of [-1,1]){
    // Projecting ends of the cross joists, lower and upper handrails.
    timber(0,h-.079,(f+.19)*s,2*r+.713,.241,.243,C.oak);
    timber((r+.144)*s,h+.029,0,.234,.218,2*f+.698,C.dark);
    for(let j=0;j<3;j++){
     timber(r*s,h+.294+.327*j,0,.149,.305,2*f+.313,0x91613e);
    }
    timber(r*s,h+1.144,0,.213,.15,2*f+.435,C.pine);
    for(let j=0;j<2;j++){
     if(burning&&i>=3&&s===1){
      const end=i===3?rng(-.57,.238):rng(-1.284,.217);
      timber(.5*(r+end),h+.41+j*.55,f*s,r-end,.441,.139,C.oak);
      timber(-r+.189,h+.41+j*.55,f*s,.442,.418,.139,C.dark);
     }else timber(0,h+.41+j*.55,f*s,2*r,.433,.138,C.dark);
    }
    for(let v of [-1,1]){
     const X=(r+.023)*v,Z=(f+.24)*s;
     // Iron straps are let into mortises at the head of the upright.
     g.box(X,h+.123,Z,.182,.681,.045,0x5a4942,M.wrought);
     for(let l of [-.117,.363])bolt(g,X,h+l,Z+s*.017,s);
     g.box((r+.238)*v,h+.295,s*(f-.081),.04,.744,.143,C.iron,M.wrought);
     g.box((r+.048)*v,h+.056,s*(f+.112),.479,.137,.321,0x534332,M.wrought);
    }
   }
   if(i%2===0)w.torch(-r+.151,h+1.97,f-.188,.817,false,7,1.91);
   if(!burning&&i>0&&i<4)w.person('raider',.249,h+.134,-.691,-.84,'watch');
  }
  // The mantlet is fastened to battens in front of the deck, clear
  // of the fire cage at the end of the middle platform.
  for(let y of [4.695,6.637,9.873,11.766]){
   if(y>9&&burning)brace([.24,y,2.438],[1.936,y-.077,2.441],.194,.199,C.dark);
   else timber(0,y,2.45,3.942,.217,.194,C.dark);
  }
  for(let i=0;i<10;i++){
   const b=(i-4.5)*.392,h=burning?staves[i]:7.361+rng(-.032,.104);
   const top=4.5235+h,depth=2.625+rng(-.017,.019);
   const c=tint(i%2?0x714934:C.oak,rng(.72,1.19));
   if(burning)splinters(g,b,4.5235,depth,.369,h,.183,c,rng);
   else timber(b,4.5235+h/2,depth,.372,h,.183,c);
   for(let y of [4.695,6.637,9.873,11.766])if(y+.134<top)bolt(g,b+rng(-.037,.037),y,depth+.079);
  }
  for(let s of [-1,1]){
   if(s===1&&burning)brace([-.979,4.738,2.817],[1.784,10.962,2.81],.214,.191,0x79543b);
   else brace([-1.94,4.792,s*2.788],[1.94,11.979,s*2.801],.238,.221,C.oak);
   g.at(0,0,0,s*PI/2,()=>{
    if(!burning)tapestry(w,0,12.614,2.303,2.054,5.015,true);
    else {
     g.rod([-1.24,12.614,2.3],[1.24,12.614,2.3],.063,C.dark,M.scorchedOak);
     tornStandard(g,157+s);
    }
   });
  }
  if(burning){
   // The material uses the same world-space positions as the three
   // large plumes, including the altitude of this piece of the valley.
   w.pyres=[];
   const burn=(x,y,z,h,smoke,flux,range)=>{
    const source=g.point(x,y,z);
    w.fire(source,h*scale,smoke*scale,flux,range,3);
    w.pyres.push([...source,1/(h*scale)]);
   };
   burn(.473,9.981,-.487,6.473,2.492,86,14);
   burn(-1.52,12.711,1.591,4.283,1.61,48,11);
   burn(-1.517,7.122,2.31,3.117,0,24,8);
   const first=w.flames.at(-1);
   const lick=(x,y,z,h,flux=0)=>{
    const seed=first.seed+rng(.56,5.91),size=h*scale;
    const flame={p:g.point(x,y,z),seed,size,kind:3};
    w.flames.push(flame);
    if(flux){
     // Place the light at the exposed face of the batten. A smaller
     // tongue inside the post must not cause the whole deck to light up.
     flame.lamp=w.lamps.length;
     w.lamps.push({p:g.point(x,y+h*.32,z+.427),seed,range:h*2.5,power:flux,hue:0,variation:.37});
    }
   };
   for(const i of [0,1,2,4,6]){
    const b=(i-4.5)*.392;
    lick(b,4.311+staves[i],2.534,rng(.551,1.294));
   }
   lick(-1.157,6.505,2.512,1.903,6.71);
   lick(-.532,9.447,2.469,2.517,9.348);
   lick(.614,12.713,1.874,1.317);
   lick(1.915,10.289,.244,1.316);
  }else{
   w.pennant(1.742,12.891,-1.767,4.651,3.991,true);
   w.person('raider',.407,12.926,1.203,.14,'watch');
   w.person('raider',-1.131,12.926,-.496,.36,'watch');
  }
 },scale);
}
