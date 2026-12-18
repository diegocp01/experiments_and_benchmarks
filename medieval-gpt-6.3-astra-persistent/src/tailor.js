import {M} from './mesh.js';
import {cos,sin,PI,TAU,sub,unit,cross,smooth,mix,hash,tint} from './math.js';

// A cut of cloth with smooth normals at the bias and separately sewn
// edges. The two coordinates remain in metres across the LODs.
function pattern(g,point,n,m,w,h,colour,up=false,chart=null){
 g.room((n+1)*(m+1));
 const row=n+1;
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const u=i/n,v=j/m,d=.002;
  const along=sub(point(u+d,v),point(u-d,v));
  const across=sub(point(u,v+d),point(u,v-d));
  const normal=unit(up?cross(along,across):cross(across,along));
  const tone=typeof colour==='number'?colour:colour(u,v);
  const k=g.vertex(point(u,v),normal,chart?chart(u,v):[u*w,v*h],tone,M.cloth);
  if(i&&j){
   const a=k-row-1;
   if(up)g.indices.push(a,a+1,k,a,k,k-1);
   else g.indices.push(a,k,a+1,a,k-1,k);
  }
 }
}

function hem(g,p,n,r,col){
 let last=p(0);
 for(let i=1;i<=n;i++){
  const pos=p(i/n);
  g.rod(last,pos,r,col,M.cloth,7,r,false);
  g.ball(...pos,r*.987,r*.987,r*.987,col,M.cloth,6,4);
  last=pos;
 }
}
function levels(g,make){
 if(g.detail)g.detail(()=>make(true),()=>make(false));
 else make(true);
}

export function kerchief(g,role){
 const cook=role==='cook',maid=role==='maid',coif=cook||maid;
 const linen=cook?0xdfd1ba:maid?0xe7dac2:0xd1bfa6;
 g.mark(2);
 levels(g,fine=>{
  const n=fine?86:28;
  // A gathered linen sack, tied over the bun at the nape. The front
  // fold holds the cloth taut, the excess falls across the back.
  const crown=(u,v)=>{
   const a=u*TAU+PI,t=v*1.57058;
   const f=.5+.5*cos(a),rear=1-f;
   const root=.148+.035*f-.029*rear+(coif?.019*f:0);
   const fold=12*a+.77*sin(3*a)+.86*cos(4*a+v*5)+1.104*v;
   const crimp=(.008*sin(fold)-.0041*cos(2.*fold)+.0021*cos(21.*a+v*7.181))*(1-.74*v);
   const bulge=sin(PI*v);
   const swelling=coif?(maid?.099:.129)+.125*rear:.331;
   const rad=cos(t)*(.909+swelling*bulge+.072*smooth(.0,.162,v))+
     (coif?.051*f*f*sin(PI*v):0);
   const amt=coif?.33+.47*rear+.41*smooth(.127,.428,v):1;
   const r=amt*(crimp+.0094*sin(a*3+3.31*v)+.0035*sin(a*7-v*4.21));
   const x=rad*(.127+r)*sin(a)-.011*v*v;
   const y=mix(root,.309,sin(t))+.008*bulge*sin(a*3+.51)+rad*(.26*crimp-.011*sin(a));
   const z=rad*(.152+r)*cos(a)-.03-.041*rear*rad-(cook?.036:.034)*v-.022*v*rear*rad;
   return [x,y,z];
  };
  const band=(u,v)=>{
   const a=TAU*u+PI,f=.5+.5*cos(a);
   const fold=.0032*sin(a*8+v*.77)+.0021*sin(a*11-2.26*v);
   const rad=.0047*sin(PI*v)+(coif?.0031:.0121)*v+fold+.0016*sin(v*12.566+2.32*cos(3*a));
   return [(.128+rad)*sin(a),.084+(coif?.105:.078)*f+(coif?.036:.041)*v-.012*sin(a)+.004*cos(4*a+2*v),
    (.153+rad)*cos(a)-.017-.062*(1-f)-.002*v-(coif?.008*f*f:0)];
  };
  const grain=(u,v)=>{
   const radius=.188*(1-v);
   return [radius*sin(TAU*u),radius*1.173*cos(TAU*u)];
  };
  pattern(g,crown,n,fine?24:8,.887,.241,(u,v)=>tint(linen,.86+.142*smooth(.0,.181,v)+.032*sin(u*18.85+.361)),true,grain);
  pattern(g,band,n,fine?9:3,.923,.038,0xe1d4bd,true);
  if(fine){
   hem(g,u=>band(u,.039),n,.0019,0xbbaa8c);
   hem(g,u=>band(u,.942),n,.0024,0xdfcfb2);
   for(let i=0;i<91;i++){
    const v=.176+.026*sin(4*i);
    g.rod(band((i+.11)/91,v),band((i+.71)/91,v),.00084,0xb7a183,M.cloth,5);
   }
  }
  if(maid){
   // A dyed tape bound over the coif, with two narrow guards and
   // diagonal whip stitches across the folded front edge.
   const woven=(u,v)=>{
    const [x,y,z]=band(u,.336+.48*v),a=u*TAU+PI;
    return [x+.0023*sin(a),y,z+.0023*cos(a)];
   };
   pattern(g,woven,n,fine?7:3,.962,.019,0x754336,true);
   if(fine){
    for(const t of [0,1])hem(g,u=>woven(u,t),n,.00106,0xbbb08e);
    for(let j=0;j<138;j++)g.rod(woven((j+.1)/138,.236),woven((j+.71)/138,.761),.00081,0xd2a569,M.cloth,5);
   }
   // The wimple hangs behind the ears and is tucked under the back
   // of the mantle. The centre line is cut on the bias.
   const veil=(u,v)=>{
    const a=(u-.5)*(3.628+.171*v);
    const wrinkle=.009*cos(11*a+4*v)+.0024*sin(16*a-5.41*v);
    const z=.206+.027*v+.036*sin(PI*v)-.049*smooth(0,.331,Math.abs(a));
    const x=.143-.032*v+.009*sin(5.49*v)+wrinkle;
    const seam=band(-a/TAU,.411-.918*v);
    const drop=[x*sin(a),.131+.047*(a/1.81)**2-v*(.207+.013*cos(a*5))-.011*sin(a),
       -.021-(z+wrinkle)*cos(a)+.007*sin(2*a-4.31*v)];
    return drop.map((p,i)=>mix(seam[i],p,smooth(.024,.283,v)));
   };
   pattern(g,veil,fine?64:22,fine?32:8,.636,.204,0xd6c4a3,true);
   if(fine)for(const u of [0,1])hem(g,t=>veil(u,t),27,.0017,0xb09a77);
  }
  if(!maid)for(let side of [-1,1]){
   const tie=(u,v)=>{
    const a=u-.5;
    const wave=.0021*sin(7.3*u+v*2.847)+.0013*cos(14.86*u+8*v);
    const x=.115+.017*sin(v*3.941)-.026*v*v+.024*v*v*v-.004*smooth(.7,1.,1-v);
    return [side*(x+a*.025*v+wave),.157-v*(side>0?.194:.216)-.006*a+.002*sin(v*7),
      .063-.164*v-.023*sin(3.65*v)+a*(.051+.014*cos(6*v))];
   };
   pattern(g,tie,fine?8:4,fine?15:7,.052,.213,0xcbba9d,side>0);
   if(fine)hem(g,u=>tie(1,u),13,.00134,0xb59e7f);
  }
  g.tilt(-.013,.119,-.217,.061,.28,()=>{
   const knot=(u,v)=>{
    const a=u*TAU;
    const R=Math.cos((v-.5)*3.12)*(.041+.015*sin(v*5.16+.7*a)+.004*cos(7*a+v*4));
    return [R*sin(a),.113*(v-.5),.69*R*cos(a)];
   };
   pattern(g,knot,24,10,.197,.163,0xc8b8a2,true);
  });
 });
}

// Cut the mantle over the clavicles. A series of tapered, radial folds
// compress over the shoulders and open onto the chest. Keep the inner
// edge behind the rolled binding so two layers never compete for depth.
export function mantle(g,actor){
 const prisoner=actor.role==='prisoner',porter=actor.role==='porter'||actor.role==='runner';
 const cook=actor.role==='cook',maid=actor.role==='maid';
 const col=cook?0x567377:maid?0xc4b8a0:prisoner?0x887261:porter?0x674f3e:[0xbfac8e,0x92765c,0x7a624c][actor.outfit]??0xbaab97;
 g.mark(1);
 const p=(u,t)=>{
  const opening=prisoner?.115+.054*t:0;
  const a=opening+(TAU-2*opening)*u+(prisoner?0:PI);
  const front=.5+.5*cos(a),tip=Math.pow(front,4.);
  const side=sin(a)**2;
  const pleat=(prisoner?10:13)*a+.647*sin(3*a+3*t)+.217*sin(7*a-4*t)+t;
  const flutes=(.0081*sin(pleat)+.0021*sin(21*a+.731*sin(3*a+3*t)+1.71*t)+.0029*cos(2*pleat));
  const wrinkle=.0052*cos(33*t+3*sin(2*a+3*t))*sin(PI*t);
  const sag=.009*sin(5*a+3*t)+.0083*cos(2*a-2*t);
  const radial=flutes*(.681+t*.41)+.0094*sin(PI*t)+.0041*sin(7*a+3*t);
  const shoulder=prisoner||porter?0:side*side*smooth(.289,.876,t);
  const y=.512+(cook?.017-.016*side*t:0)+.013*(1-front)-.012*front-(.114+(prisoner?.071:.105)*tip)*t+sag+wrinkle
          +.025*side*sin(PI*t)-.012*tip*sin(PI*t)+.068*shoulder*(1.-smooth(.71,1.66,t));
  const x=(.084+(prisoner?.143:.176)*t+radial*.692+.044*shoulder)*sin(a);
  const z=(.086+(.118+.028*tip)*t+radial*.822+.024*sin(t*PI))*cos(a)+.006;
  return [x,y,z];
 };
 levels(g,fine=>{
  const n=fine?(cook||maid?116:84):32;
  pattern(g,p,n,fine?(cook||maid?34:17):6,1.122,.219,(u,t)=>{
   const binding=1.-smooth(.017,.083,Math.min(t,1-t));
   return tint(col,.863+.094*sin(u*TAU*3+4.15*t)+.076*sin(PI*t)+.091*binding);
  });
  // Turn the top edge into the lining, kept under the wearer's jaw.
  pattern(g,(u,t)=>{
   const [x,y,z]=p(u,0),r=1-.371*t;
   return [x*r,y-.027*t,z*r];
  },n,3,.47,.037,tint(col,.434),true);
  if(!fine)return;
  for(let i of [0,1])hem(g,u=>p(u,i),n,i?.0028:.0047,tint(col,i?.59:1.051));
  if(prisoner){
   for(let side of [0,1]){
    hem(g,u=>p(side,u),22,.00269,0x655142);
    for(let j=0;j<10;j++){
     const r=hash(j,side+7),a=p(side,(j+.7)/11);
     const b=[a[0]+(side?1:-1)*.008*r,a[1]-.008,a[2]+.007*r];
     g.rod(a,b,.00072,0x987356,M.cloth,4,.00051);
     g.rod(b,[b[0]-.007*r,b[1]-.026*r,b[2]+.009],.00054,0xae856d,M.cloth,4,.00012);
    }
   }
   return;
  }
  if(cook||maid){
   // Two narrow woven guards with a linen herringbone at the turned edge.
   for(let k of [.041,.926]){
    const tape=(u,v)=>{
     const [x,y,z]=p(u,k+.053*v);
     return [x*1.008,y+.00146,z*1.008];
    };
    pattern(g,tape,n,5,k<.1?.661:1.729,.014,maid?0x753b34:0x354640);
    for(let v of [0,1])hem(g,u=>tape(u,v),n,.0011,0xba9363);
    for(let j=0,m=k<.1?76:168;j<m;j++){
     const v=j%2?.218:.824;
     g.rod(tape((j+.091)/m,v),tape((j+.91)/m,1.-v),.000812,0xe0c49b,M.cloth,5);
    }
   }
  }else for(let i=0;i<112;i++){
   const a=p((i+.17)/112,.96),b=p((i+.71)/112,.96);
   g.rod(a,b,.00093,tint(col,1.296),M.cloth,5);
  }
  // The clasp and pin sit on the high side of the drape.
  const pos=p(.552,.649);
  pos[1]+=.012;pos[2]+=.013;
  g.at(...pos,.331,()=>{
   g.tilt(0,0,.001,-.497,0,()=>{
    g.torus(0,0,.002,.022,.0029,0xb47e43,M.gold,21,6);
    g.rod([-.021,.006,0],[.027,-.004,.006],.0021,0xdaa551,M.gold,7,.00054);
    g.ball(-.023,.006,.002,.0036,.0038,.004,0xf0c77b,M.gold,8,4);
   });
  });
 });
}


// The stable hand's hood lies folded behind the collar. Each layer
// starts under the previous one, with a separate rolled edge on the bias.
export function hood(g){
 g.mark(1);
 const flax=0xaa855a,edge=0x382b23;
 const cowl=(u,v)=>{
  const a=TAU*u,t=cos(a),back=(.5-.5*t)**2;
  const crease=5*a+2.913*v+.477*sin(7*a-.4*v);
  const ridge=sin(3.82*PI*v+1.21*sin(3*a+v)-.351*sin(2*a-4*v));
  const dr=.009*sin(crease)+.004*cos(13*a+5*v)+.016*ridge*sin(PI*v);
  const sag=(.089+.202*back+.071*t*t)*v;
  const X=(.092+.132*v+dr+.041*sin(PI*v))*sin(a);
  const Y=.553-sag+.008*cos(4*a+v)+.007*sin(7*a-3.876*v)-.009*ridge*sin(PI*v);
  const Z=(.092+.077*v+.046*back*v+.046*sin(PI*v)+dr)*t;
  return [X,Y,Z];
 };
 const n=91;
 pattern(g,cowl,n,41,1.043,.331,(u,v)=>{
  const folded=.086*cos(11*v+sin(u*TAU*3));
  return tint(0x4b5144,.906+folded+.056*sin(u*TAU*4+3*v));
 });
 pattern(g,(u,v)=>{
  const [x,y,z]=cowl(u,0),f=1-.442*v;
  return [x*f,y-.036*v,z*f];
 },n,4,.587,.03,edge,true);
 for(const v of [0,1]){
  hem(g,u=>cowl(u,v),n,v?.0041:.0057,edge);
  const t=v?.961:.054;
  for(let j=0;j<n;j++){
   const p=cowl((j+.09)/n,t+.007*sin(13*j));
   const q=cowl((j+.65)/n,t);
   g.rod(p,q,.0012,flax,M.cloth,5);
  }
 }
}

// The monk's cowl is cut around the face, then gathered down the back
// into a short tail. The seam runs from the brow to the nape. The mantle
// beneath follows the shoulders, leaving the neck free to turn.
export function cowl(g,priest){
 g.mark(2);
 const seam=priest?0x9e7143:0x765037;
 const serge=priest?0x59412e:0x593f2c;
 const behind=0x221812;
 const rim=(u,v)=>{
  const a=TAU*u,b=cos(a),s=sin(a);
  const fold=sin(6*a+.611+v*3.31+.6*sin(2*a+3*v))+.44*cos(13*a-5*v)+.312*sin(18*a-2.46*v);
  const ruche=.0042*fold+.0023*sin(PI*6*v+a*3);
  const ridge=.007*Math.abs(s)**.909;
  const low=(1-b)**2*.25;
  const q=PI*.5*smooth(.334,1.03,v);
  const width=(.116+.038*smooth(0,.32,v)+.022*sin(PI*v)+ruche)*cos(q);
  const length=(.157+.045*smooth(0,.34,v)+.014*sin(PI*v)+ruche+ridge)*cos(q);
  const y=.125+b*length-.076*v**4-.022*low-.016*sin(3*a-.521)*sin(PI*v);
  const z=.116-.355*v+.055*b*(1-v)-.031*sin(PI*v)+.007*sin(3*a+6.51*v)+
   .014*cos(2*a+.22)*cos(q)+.013*fold*sin(PI*v);
  return [s*width+.016*v*v*sin(6*v),y,z];
 };
 levels(g,fine=>{
  const n=fine?86:29;
  const pigment=(u,v)=>tint(serge,.992+.076*sin(13*PI*v+cos(TAU*3*u))-.286*smooth(.76,.995,v));
  pattern(g,rim,n,fine?36:12,1.119,.43,pigment,true);
  const reveal=(u,v)=>{
   const a=TAU*u,[x,y,z]=rim(u,v*.203);
   const f=.019*v;
   return [x-f*sin(a),y-f*cos(a),z-.009*v];
  };
  pattern(g,(u,v)=>reveal(u,Math.max(0,v)),n,6,1.,.109,behind);
  const cap=rim(0,1);
  g.ball(...cap,.005,.018,.02,serge,M.cloth,8,5);
  for(let mark of [0,.5]){
   const p=t=>rim(mark,t);
   if(fine)hem(g,p,39,.0027,seam);
  }
  // Flat facing on the inside, turned twice at the edge.
  const face=(u,v)=>{
   const a=u*TAU,[x,y,z]=rim(u,.077*v);
   const dx=.0028+.0025*sin(PI*v);
   return [x+dx*sin(a),y+dx*cos(a),z+.0017*cos(1.5*v)];
  };
  pattern(g,face,n,fine?5:2,1.12,.034,priest?0x825d36:0x583e27,true);
  if(fine){
   hem(g,u=>face(u,0),n,.0042,0x473322);
   hem(g,u=>face(u,.937),n,.00191,seam);
   // Tiny uneven diagonal whipstitches set across the folded edge.
   for(let i=0;i<129;i++){
    const u=(i+.4)/129,v=.282+.065*sin(74*i);
    g.rod(face(u-.0022,v-.061),face(u+.0024,v+.043),.00087,seam,M.cloth,5);
   }
  }
 });
}

export function scapular(g,priest){
 g.mark(1);
 const body=priest?0x59412b:0x684931,band=priest?0xb1833d:0x926d49;
 const cord=0xbbaa87;
 function cape(u,t){
  const a=TAU*u,c=cos(a),s=sin(a),d=.5-.5*c;
  const fold=.009*sin(6*a+7.24*t)+.006*cos(13*a-5.32*t)+.004*cos(18*a-.51+3*t);
  const wrinkle=.007*cos(8.29*PI*t+5*c+sin(3*a)+.877*sin(a*8));
  const w=.093+.153*sin(t*1.61)+.01*t+fold;
  const h=.514-(.167+.067*d+.052*c*c)*(.392*t+.608*t*t)-.008*sin(a*4+3*t);
  const depth=.091+.089*sin(t*1.697)+.029*d+fold+wrinkle;
  return [s*w,h+wrinkle,c*depth-.004];
 }
 levels(g,fine=>{
  const n=fine?84:27;
  pattern(g,cape,n,fine?27:9,1.626,.397,(u,v)=>tint(body,.836+.19*v+.078*sin(24*v+11*sin(TAU*u))));
  const accent=(u,v)=>{
   const [x,y,z]=cape(u,.915+v*.077);
   return [x+.004*sin(TAU*u),y+.003,z+.004*cos(TAU*u)];
  };
  pattern(g,accent,n,5,1.626,.035,priest?0x865922:0x432c1e);
  if(fine){
   for(const v of [0,.914,1]){
    hem(g,t=>cape(t,v),n,v===1?.0034:.00278,v===0?0x483728:band);
   }
   for(let j=0;j<129;j++){
    const a=j/129;
    g.rod(accent(a,.29),accent(a+.003,.54),.0013,band,M.cloth,6);
    g.rod(accent(a+.003,.54),accent(a+.006,.29),.0013,band,M.cloth,6);
   }
  }
 });
 for(const s of [-1,1]){
  const line=v=>{
   const p=cape(s*.147*(1-v)**1.38,.175+.832*v);
   return [p[0]+s*.004,p[1]+.006,p[2]+.006];
  };
  hem(g,line,23,.00332,priest?band:cord);
  g.rod(line(1),[0,.248,.191],.0034,priest?band:cord,M.cloth,7);
 }
 // The pendant hangs under the lowest point of the hood.
 const metal=priest?0xd8a753:0x976843;
 g.torus(0,.239,.191,.012,.0027,metal,M.wrought,16,6);
 g.tilt(0,.187,.172,.409,-.036,()=>{
  g.bevel(0,-.006,0,.021,.108,.011,metal,M.wrought,.0021,0);
  g.bevel(0,.013,0,.076,.018,.013,metal,M.wrought,.0021,0);
  for(const [x,y] of [[0,.047],[0,-.057],[-.034,.013],[.034,.013]]){
   g.ball(x,y,0,.009,.009,.007,metal,M.gold,10,5);
   g.ball(x,y,.007,.004,.004,.003,0xe4c47e,M.gold,8,5);
  }
  g.ball(0,.013,.005,.016,.016,.005,0x723d29,M.wrought,12,6);
  g.ball(0,.013,.008,.011,.011,.005,priest?0x3c7469:0xa78559,M.gem,12,7);
 });
}
