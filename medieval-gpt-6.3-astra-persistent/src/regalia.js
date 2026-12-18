import {M,C} from './mesh.js';
import {TAU,PI,cos,sin,tint,hash,unit,random,add,mul,cross,sub,smooth} from './math.js';
import {strand} from './groom.js';

const antique=0xbb843e,champagne=0xdab46e,brass=0x865327,tarnish=0x54341e;
export function jewel(g,x,y,z,r,h,c,n=10){
 // A narrow girdle and two tiers of offset kite facets around the table.
 // Encode local coordinates and pavilion cut in the same two attributes
 // used for the other fittings. Smooth pearls stay in the unit square.
 const p=(i,a,h)=>[x+r*a*sin(i/n*TAU),y+r*1.112*a*cos(i/n*TAU),z+h];
 const st=a=>[4*(n-9)+(a[0]-x)/r,(a[1]-y)/(r*1.112)];
 const cut=(a,b,d)=>g.tri(a,d,b,c,M.gem,[st(a),st(d),st(b)]);
 for(let i=0;i<n;i++){
  const q=p(i,1,h*.113),a=p(i+.5,.681,h*.677),b=p(i+1,1,h*.113);
  const v=p(i,.359,h),m=p(i-.5,.681,h*.677),w=p(i+1,.359,h);
  cut(a,q,b);
  cut(a,m,q);
  cut(a,v,m);
  cut(a,w,v);
  cut(v,w,[x,y,z+h]);
  const bottom=p(i,.986,-h*.068),next=p(i+1,.986,-h*.068);
  cut(q,bottom,next);cut(q,next,b);
 }
}
// Curved, chased gilt sheet with rolled rims. The band follows the depth
// of the forehead rather than the widest point of the loose hair.
export function circlet(g){
 g.mark(2);
 const ellipse=(a,h,off=0)=>[(.121+off)*sin(a),h,(.142+off)*cos(a)-.009];
 const n=84;
 const profile=[[.192,-.008,tarnish],[.192,.000,brass],[.194,.003,champagne],[.197,.003,antique],
  [.199,.000,tarnish],[.201,.002,antique],[.204,.001,brass],[.209,.0,antique],
  [.232,.0,antique],[.235,.001,brass],[.237,.0017,champagne],[.239,0,tarnish],
  [.241,.002,antique],[.244,.003,champagne],[.246,.0,antique],[.245,-.008,tarnish],[.192,-.008,brass]];
 for(let i=0;i<=n;i++){
  const a=TAU*i/n;
  for(let j=0;j<profile.length;j++){
   const [h,off,c]=profile[j];
   const prev=profile[j?j-1:profile.length-2],next=profile[j+1]||profile[1];
   const rise=next[0]-prev[0],flare=next[1]-prev[1];
   const N=unit([rise*sin(a),-flare,rise*cos(a)]);
   const k=g.vertex(ellipse(a,h,off),N,[.831*i/n,h],c,M.gold);
   if(i&&j){const m=k-profile.length;g.indices.push(m-1,k-1,k,m-1,k,m)}
  }
 }
 g.ball(0,.237,-.013,.113,.066,.134,0x581321,M.cloth,40,16);
 for(let i=0;i<12;i++){
  const a=TAU*i/12;
  const normal=unit([sin(a)/.121,0,cos(a)/.142]);
  const tangent=[normal[2],0,-normal[0]];
  const tall=i%2===0;
  g.frame(ellipse(a,.22),tangent,[0,1,0],normal,()=>{
   const len=tall?.078:.05;
   const arc=(x,y,z=0)=>[x,y,z-3.27*x*x-.04*y];
   // A raised bezel with a dark undercut and a small garnet.
   g.ball(0,.0,.003,.019,.017,.006,tarnish,M.gold,14,7);
   g.torus(0,0,.007,.0148,.00253,champagne,M.gold,21,6);
   jewel(g,0,0,.006,.0122,.0088,tall?0x76191f:0x25534e);
   // Palmette outline. Four curved flutes and rolled petal tips replace
   // a solid point and let backlight through between the enamel leaves.
   for(let s of [-1,1]){
    const leaf=(t,u)=>{
     const curl=t*PI*1.34,reach=tall?.023:.016;
     const width=.0015+.0048*sin(PI*t);
     return arc(s*((.002+reach*(1-cos(curl))*.53)+u*width),
       .022+len*(t*.598+.128*sin(PI*t*1.69)),.0007+sin(PI*t)*.003-.0028*u*u);
    };
    for(let j=0;j<10;j++){
     const t=j*.1,k=t+.1;
     for(let u of [-1,0])g.quad(leaf(t,u),leaf(t,u+1),leaf(k,u+1),leaf(k,u),u===-1?antique:champagne,M.gold);
    }
    g.ball(...leaf(1,0),.0036,.0042,.0032,champagne,M.gold,8,5);
   }
   const spear=(u,v)=>arc(u*(.002+.0058*sin(v*PI)**2),.019+v*len,.0031-.0031*u*u);
   for(let j=0;j<12;j++)for(let s of [-1,0]){
    const q=j/12,h=q+1/12;
    g.quad(spear(s,q),spear(s+1,q),spear(s+1,h),spear(s,h),s===0?antique:champagne,M.gold);
   }
   g.ball(0,len+.019,.0,.0052,.0059,.0052,0xe1d2ae,M.gem,10,6);
   g.torus(0,.031,0,.009,.002,champagne,M.gold,13,5);
   g.detail(()=>{
    for(let s of [-1,1]){
     for(let u of [-1,1]){
      let last;
      for(let k=0;k<=13;k++){
       const t=k/13,h=t*7.382-.967;
       const p=arc(s*(.025+.0067*cos(h)*(1.-.61*t)),u*(.0056+.00687*sin(h)*(1.-.73*t)),.0026);
       if(k)g.rod(last,p,.00089,champagne,M.gold,5,.00078,false);
       last=p;
      }
     }
     for(let k=0;k<8;k++){
      const p=arc(.01527*sin(k*PI/4),.0148*cos(k*PI/4),.009);
      if(p[0]*s<0)continue;
      g.ball(...p,.0018,.00194,.00187,antique,M.gold,6,4);
     }
    }
   });
  });
 }
 g.detail(()=>{
  for(let i=0;i<178;i++)for(let h of [.201,.237]){
   g.ball(...ellipse(i*TAU/178,h,.0024),.00161,.00147,.00161,champagne,M.gold,5,3);
  }
 });
}

export function ermine(g){
 const furs=0xcfc2a8;
 const p=(a,v)=>{
  const edge=.0045*sin(a*7+v*3)+.003*cos(a*17+v);
  const f=v<0?v*.41:v,x=sin(a)*(.071+f*.233+edge);
  const z=cos(a)*(.071+f*.136+edge);
  const y=.544+.038*sin(PI*f)-f*(.123+.056*cos(a))+.012*cos(a*2)+.008*sin(8*a+3*v)*v;
  return [x,y,z];
 };
 const n=136;
 const yAxis=t=>[sin(t),.414,cos(t)];
 g.mark(1);
 for(let i=0;i<=n;i++)for(let j=0;j<=15;j++){
  const a=TAU*i/n;
  const h=.023*sin(11*a+.79)+.012*cos(31*a-.388)+.011*sin(51*a);
  const v=(j-1)/14+(j>11?h:0);
  let point=p(a,v);
  if(j===0)point[1]-=.041;
  const turn=j===15?1:j===14?.16:0;
  const axis=unit(yAxis(a));
  if(turn>0.)point=sub(point,mul(axis,.022*turn));
  const surface=unit(cross(sub(p(a,v+.02),p(a,v-.02)),sub(p(a+.031,v),p(a-.031,v))));
  const N=unit(add(surface,mul([.41*sin(a),-1,.31*cos(a)],turn*3.41)));
  const k=g.vertex(point,N,[a*.202,v*.243],tint(furs,(.76+.24*smooth(.13,.57,v))*(1.-.27*turn)),M.ermine);
  if(i&&j)g.indices.push(k-17,k,k-1,k-17,k-16,k);
 }
 g.detail(()=>{
  const r=random(782);
  // Wide, short underfur with a second, finer layer of silvery tips.
  // Grow the tips in little fans. Their length and the direction of
  // the nap change together as it passes over each folded pelt.
  for(let i=0;i<1397;i++){
   const a=r(0,TAU),v=r(.059,1.005),front=cos(a);
   const base=v>.824,tufts=front>-.22?7:3;
   const length=base?r(.06,.211):r(.07,.172);
   const curl=.044*cos(7*a-2.17*v)+.023*sin(21*a+1.4*v)+r(-.031,.031);
   const lift=r(.0043,.0091);
   const dye=r(.861,1.051);
   for(let k=0;k<tufts;k++){
    const angle=a+r(-.031,.031),seed=i*17+k;
    const len=length*r(.592,1.064);
    const dir=curl+r(-.019,.019);
    const b=v+r(-.021,.026);
    const colour=tint(k===0?0xb5a68a:0xd1caba,dye*r(.841,1.129));
    strand(g,t=>{
     const u=angle+dir*t+.008*sin(4.073*t+seed);
     const point=p(u,b+len*t);
     const bend=.0016+.0012*cos(5.31*t+seed)+lift*sin(t*2.29)*(k===0?.53:1.);
     return add(point,mul(unit(yAxis(u)),bend));
    },unit(yAxis(angle)),k===0?r(.00114,.00202):r(.000161,.000661),colour,seed,4);
   }
  }
  // The last row of tufts rolls over the turned-under hide. Distribute
  // the tips independently to break the cut edge of the backing.
  for(let i=0;i<486;i++){
   const u=i<351?r(-1.606,1.606):r(1.606,TAU-1.606);
   const v=r(.811,.923),end=r(1.007,1.102)+.026*sin(11*u+.79);
   const slope=r(-.043,.063),lift=r(.0051,.0121);
   for(let k=0;k<5;k++){
    const a=u+r(-.018,.018),v1=end+r(-.022,.032);
    const wav=r(-.013,.019),w=k===0?r(.00136,.00232):r(.000197,.000883);
    const c=tint(k===0?0xbcac91:0xd5c9af,r(.78,1.033));
    strand(g,t=>{
     const dir=a+slope*t+wav*sin(t*4.07);
     let point=p(dir,v+(v1-v)*t);
     const turn=t*t*t;
     point[1]+=.009*turn;
     return add(point,mul(unit(yAxis(dir)),.0009+lift*sin(2.211*t)-.009*turn));
    },unit(yAxis(a)),w,c,71*i+k,4);
   }
  }
  // Tail tips are narrow at the root, with scattered pale guard hairs.
  for(let i=0;i<23;i++){
   const a=TAU*i/23+r(-.047,.047),v=(i%2?.276:.632)+r(-.074,.04);
   const dir=r(-.054,.036),reach=r(.141,.216);
   for(let k=0;k<63;k++){
    const root=a+r(-.022,.022),len=r(.507,1.173)*reach,fan=r(-.04,.042);
    const lift=r(.0067,.0131),h=v+r(-.027,.031);
    strand(g,t=>{
     const u=root+dir*t+fan*t*t+.006*sin(5.14*t+.94*k);
     return add(p(u,h+len*t),mul(unit(yAxis(root)),lift+.0051*sin(PI*t)));
    },unit(yAxis(root)),r(.00013,.000602),tint(k%11===0?0x9f906e:0x332d28,r(.657,1.26)),i*13+k,5);
   }
  }
 },null,'hair');
 for(let j=0;j<=44;j++){
  const t=j/22-1;
  const y=.317+t*t*.068,z=.192-.014*t*t;
  g.at(.134*t,y,z,j%2===0?1.21:0,()=>g.torus(0,0,0,.0055,.00153,C.gold,M.gold,9,4));
 }
 g.torus(0,.301,.194,.022,.0046,champagne,M.gold,24,7);
 jewel(g,0,.301,.193,.018,.013,0x184943);
}


// A turned edge around a gathered linen cuff. The inner layer disappears
// inside the sleeve. The outer layer takes the bend of the king's wrist.
function lining(g){
 const rows=[
  [17,16,20,.33],[4,17,21,.44],[-6,23,29,.57],[-11,27,35,.61],
  [-13,33,38,.733],[-13.8,34,39.7,.88],[-13.6,35,40.5,1.13],
  [-11,35.7,41.6,1.09],[-9,36.3,42.1,.879],[-7,35.8,42.4,.774],
  [-6,36.6,43.1,1.031],[-4,37.6,44.8,1.11],[0,39.4,45.7,.971],
  [5,40.1,46.1,.96],[12,42,47.1,.893],[18,46,47,.764],[25,49,50,.55],
  [30,52,52,.484],[33,47,47,.381]
 ];
 const t=96;
 const shape=(i,j)=>{
  const [y,a,b]=rows[j],q=TAU*i/t;
  const h=1.78*sin(q*4+.27)+1.01*sin(q*7+1.38);
  const f=sin(q*13+.031*y)+.61*sin(q*19-.03*y)+.36*sin(q*27+.03*y);
  const k=(.98+.471*cos(q*5)+.61*smooth(-7,11,y))*f;
  return [sin(q)*(a+k)*.001,(y+h+.671*f)*.001,cos(q)*(b+k)*.001];
 };
 g.mark(14);
 for(let j=0;j<rows.length;j++)for(let i=0;i<=t;i++){
  const A=shape(i,Math.max(0,j-1)),B=shape(i,Math.min(rows.length-1,j+1));
  const N=unit(cross(sub(shape(i+1,j),shape(i-1,j)),sub(B,A)));
  const colour=tint(j===9?0xac8053:0xd9bc93,rows[j][3]);
  const k=g.vertex(shape(i,j),N,[.27*i/t,j*.004],colour,M.wristLinen);
  if(i&&j)g.indices.push(k-t-2,k-t-1,k,k-t-2,k,k-1);
 }
}

// The linen follows the wrist into the opening. The heavier embroidered
// cuff and its two turned gold hems stay on the sleeve.
export function royalSleeve(g,side){
 const joint=5+side;
 g.mark(joint);
 const n=54;
 const bands=[
  [-.292,.038,0xc3af8a,M.cloth],[-.285,.049,0xdfcaa6,M.cloth],
  [-.264,.052,0xd6b691,M.cloth],[-.261,.055,0x6a321b,M.leather],
  [-.26,.067,tarnish],[-.258,.068,champagne],[-.256,.069,antique],
  [-.253,.069,champagne],[-.251,.066,brass],[-.248,.065,tarnish],
  [-.245,.067,champagne],[-.242,.066,brass],[-.239,.065,0x742618,M.brocade],
  [-.205,.065,0x7d271b,M.brocade],[-.2,.065,antique],[-.198,.067,champagne],
  [-.195,.067,brass],[-.192,.065,tarnish],[-.189,.066,antique],
  [-.187,.068,champagne],[-.182,.068,antique],[-.18,.059,tarnish]
 ];
 if(side){
  lining(g);g.mark(joint);
  bands.splice(0,3,[ -.265,.049,0x755533,M.cloth]);
 }
 for(let i=0;i<=n;i++)for(let j=0;j<bands.length;j++){
  const a=TAU*i/n,[y,r,c,m=M.gold]=bands[j];
  const r1=r+(j<(side?2:4)?.00173*sin(a*16+j*.56)+.0012*cos(a*20):.0004*cos(12*a));
  const A=bands[Math.max(0,j-1)],B=bands[Math.min(bands.length-1,j+1)];
  const diff=B[0]-A[0];
  const N=unit([diff*sin(a),A[1]-B[1],diff*cos(a)]);
  const k=g.vertex([r1*sin(a),y,r1*cos(a)],N,[.42*i/n,y],c,m);
  const l=k-bands.length;
  if(i&&j)g.indices.push(l-1,k-1,k,l-1,k,l);
 }
 for(let i=0;i<12;i++){
  g.at(0,-.222,0,TAU*i/12,()=>{
   g.ball(0,0,.064,.014,.016,.0038,0x431e11,M.leather,16,8);
   g.ball(0,0,.065,.011,.013,.0044,brass,M.gold,16,8);
   g.torus(0,0,.068,.0097,.00149,champagne,M.gold,18,6);
   jewel(g,0,0,.068,.0086,.00492,i%3===1?0x14413a:0x991826,12);
   for(let k of [-1,1]){
    g.rod([.0128,0,.065],[.0161,.011*k,.064],.00122,antique,M.gold,5,.00156);
    g.ball(.0163,k*.012,.0641,.0029,.0029,.0029,k<0?C.linen:C.gold,M.gold,8,5);
   }
  });
 }
 for(let j=0;j<57;j++){
  const q=TAU*j/57;
  for(let h of [-.244,-.197])g.ball(.0663*sin(q),h,.0663*cos(q),.00217,.00235,.00217,antique,M.gold,6,4);
 }
}

// A pair of pins carries the weight of the cape. The stones are set
// proud of the ermine, with a deep bezel, claws and uneven seed pearls.
export function clasp(g,s){
 g.at(.117*s,.394,.198,.306*s,()=>g.tilt(0,0,0,-.357,0,()=>{
  g.ball(0,0,-.009,.039,.038,.018,brass,M.wrought,21,8);
  g.torus(0,0,.002,.036,.0036,tarnish,M.gold,35,7);
  g.ball(0,0,.005,.036,.036,.009,antique,M.gold,26,9);
  g.torus(0,0,.008,.031,.0019,brass,M.gold,36,6);
  g.torus(0,0,.013,.023,.0031,champagne,M.gold,34,7);
  g.torus(0,0,.015,.02,.00137,tarnish,M.gold,32,5);
  jewel(g,0,0,.0136,.0181,.0107,0x123e38,13);
  g.detail(()=>{
   for(let i=0;i<20;i++){
    const a=TAU*i/20,w=.00283+.00073*hash(i,50);
    g.at(.029*sin(a),.029*cos(a),.011,0,()=>{
     g.ball(0,0,0,w*1.24,w*1.24,.002,brass,M.gold,8,4);
     g.ball(0,0,.00164,w,.97*w,.92*w,tint(0xddcfa9,.8+.21*hash(i,19)),M.gem,10,5);
    });
    if(i%5===0)g.ball(.0171*sin(a),.0171*cos(a),.0166,.0029,.0031,.00218,champagne,M.gold,8,4);
    for(let j=0;j<3;j++){
     const b=a+TAU*j/60;
     g.ball(.037*sin(b),.037*cos(b),.005,.0018,.0018,.0019,champagne,M.gold,6,3);
    }
   }
  });
 }));
}

// Pearled sleeve pin held by a double braid that wraps around the
// shoulder cap. Follow the fabric all the way down to the socket.
export function agraffe(g,s){
 const bands=[
  [-.159,.092,.094],[-.156,.100,.102],[-.151,.102,.105],
  [-.143,.102,.104],[-.133,.104,.107],[-.124,.105,.108],[-.121,.095,.096]
 ];
 const p=(i,j)=>{
  const a=i/48*TAU;
  const [y,r,d]=bands[j];
  const lift=.0017*sin(a*6+.3)+.0019*cos(4*a-.26)+.0012*sin(12*a-.52);
  return [(r+lift)*sin(a),y+.0027*cos(3*a)+.0012*sin(7*a),(d+lift)*cos(a)];
 };
 for(let i=0;i<=48;i++)for(let j=0;j<bands.length;j++){
  const q=p(i,j);
  const N=unit(cross(sub(p(i+1,j),p(i-1,j)),sub(p(i,Math.min(j+1,6)),p(i,Math.max(j-1,0)))));
  const k=g.vertex(q,N,[i*.0161,j*.005],j===3?0x602518:brass,j===3?M.leather:M.gold);
  if(i&&j)g.indices.push(k-8,k-1,k,k-8,k,k-7);
 }
 g.at(s*.109,-.022,0,s*PI*.5,()=>{
  g.ball(0,0,-.004,.027,.029,.012,tarnish,M.gold,24,7);
  g.torus(0,0,.003,.0221,.0032,antique,M.gold,24,7);
  g.torus(0,0,.007,.0149,.0027,champagne,M.gold,24,6);
  jewel(g,0,0,.008,.013,.007,0x6c0f19);
  for(let i=0;i<12;i++){
   const a=i*TAU/12;
   g.ball(.0192*cos(a),.0194*sin(a),.007,.00242,.00261,.00266,i%3===1?0xc7b996:champagne,i%3===1?M.gem:M.gold,7,4);
  }
 });
 g.detail(()=>{
  for(let i=0;i<48;i++)for(let j of [1,5]){
   g.rod(p(i,j),p(i+1,j),.00191,champagne,M.gold,6,.00191,false);
  }
  for(let d of [-1,1]){
   const point=(u,j)=>{
    const angle=.347+u*1.478;
    const turn=TAU*4*u+j*PI;
    const y=.092*cos(angle)-.002+.0021*sin(turn);
    const w=.008+.018*sin(1.94*u)+.00193*cos(turn);
    return [s*((.123+.0021*sin(turn))*sin(angle)-.013*u),y,w*d];
   };
   for(let j=0;j<2;j++)for(let i=0;i<25;i++){
    g.rod(point(i/25,j),point((i+1)/25,j),.00232,j?brass:champagne,M.gold,6,.00232,false);
   }
  }
 });
}

// The councillors' folded hoods tuck around the neck and spread over
// the shoulders. Warp both piping and the chain by the same drape.
export function livery(g,actor){
 const bishop=actor.role==='bishop';
 const fold=(a,u)=>{
  const q=u*u*(3-2*u),v=sin(a),w=cos(a);
  const furrow=.006*sin(15*a+1.258*u)+.0022*cos(31*a-4.714*u);
  const tuck=.0089*sin(10.44*u+.521*sin(3*a));
  const fall=.14+.038*w-.0086*cos(7*a);
  const h=.538-fall*u+.008*sin(6*a+u)*u;
  const width=.087+.153*q+furrow+tuck;
  const depth=.094+.089*q+.81*furrow+tuck;
  return [width*v,h,depth*w+.008];
 };
 const n=56,rows=17;
 g.mark(1,bishop?0:3);
 for(let i=0;i<=n;i++)for(let j=0;j<=rows;j++){
  const a=i*TAU/n,d=j/rows;
  const U=sub(fold(a+.002,d),fold(a-.002,d)),V=sub(fold(a,d+.001),fold(a,d-.001));
  const N=unit(cross(V,U));
  const shade=.881+.087*sin(15*a+d)+.064*sin(11.32*d)+.067*cos(21.5*d+sin(9*a));
  const l=g.vertex(fold(a,d),N,[a*.157,d*.201],tint(bishop?0xbd9c63:0xd9d8c0,shade),M.brocade);
  if(i&&j){const q=l-rows-2;g.indices.push(q,q+1,l,q,l,l-1)}
 }
 for(let i=0;i<n;i++){
  const a=i*TAU/n,b=(i+1)*TAU/n;
  g.mark(1);
  for(let d of [.051,.863,.984])g.rod(fold(a,d),fold(b,d),d<.1?.0043:.0029,d>.91?antique:champagne,M.gold,6,undefined,false);
  let P=fold(a,1),Q=fold(b,1);
  g.quad(P,Q,[Q[0]*.807,Q[1]+.007,Q[2]*.703],[P[0]*.807,P[1]+.007,P[2]*.703],0x3c2820,M.leather);
 }
 const chain=t=>[.162*t,.303+.114*t*t,.202-.049*t*t+.004*sin(t*6.33)];
 for(let i=-22;i<=22;i++){
  const f=i/22,p=chain(f),axis=unit(sub(chain(f+.01),chain(f-.01)));
  const outward=unit([.47*f,0,1]),across=unit(cross(outward,axis));
  g.frame(p,axis,across,unit(cross(axis,across)),()=>{
   g.tilt(0,0,0,i%2?.968:-.319,0,()=>g.torus(0,0,0,.0065,.00152,i%3?antique:champagne,M.gold,10,4));
  });
 }
 for(let s of [-1,1]){
  const p=chain(s);
  g.ball(...p,.012,.012,.009,brass,M.gold,9,5);
  g.rod(p,[s*.144,.424,.103],.008,antique,M.gold,7);
 }
 g.torus(0,.284,.204,.022,.0037,champagne,M.gold,18,6);
 if(bishop){
  g.bevel(0,.252,.209,.019,.124,.012,champagne,M.gold,.0024);
  g.bevel(0,.274,.209,.092,.02,.013,champagne,M.gold,.0024);
 }else g.ball(0,.284,.202,.021,.022,.006,brass,M.gold,14,7);
 jewel(g,0,bishop?.274:.284,.212,.013,.0064,bishop?0x431a1f:0x50131b);
}

// A soft, gathered cap. One side of the crown hangs over the band,
// with folds starting at the band seam and widening over its edge.
export function cap(g,actor){
 const bias=actor.dispatch?1:-1;
 const n=48;
 const rows=[[.205,.113,.134,0],[.209,.122,.141,0],[.222,.124,.147,.003],[.236,.123,.146,.003],
  [.242,.123,.147,.008],[.253,.136,.151,.015],[.26,.151,.154,.023],[.278,.157,.157,.032],
  [.299,.139,.139,.036],[.314,.104,.101,.041],[.321,.063,.063,.041],[.324,.003,.003,.04]];
 g.mark(2,3);
 function point(a,q){
  const [h,w,d,x]=rows[q];
  const k=smooth(4,7,q)*(1.-smooth(8,11,q));
  const pleat=.009*sin(a*9+.42*q)+.0057*cos(15*a-.336*q);
  return [x*bias+(w+pleat*k)*sin(a),
   h-.0094*sin(2*a+.5)-.022*sin(a)*k*bias+.007*cos(8*a+q*.127)*k,
   -.017+(d+pleat*k)*cos(a)];
 }
 for(let i=0;i<=n;i++)for(let j=0;j<rows.length;j++){
  const a=i*TAU/n,U=sub(point(a+.001,j),point(a-.001,j));
  const V=sub(point(a,Math.min(j+1,rows.length-1)),point(a,Math.max(j-1,0)));
  const k=g.vertex(point(a,j),unit(cross(U,V)),[a*.146,j*.019],tint(0xf9e7d4,j<6?.723:.92+.071*sin(9*a)),j<5?M.brocade:M.cloth);
  if(i&&j){const q=k-rows.length-1;g.indices.push(q,k-1,k,q,k,q+1)}
 }
 g.mark(2);
 for(let j of [1,4])for(let i=0;i<n;i++){
  const p=point(i*TAU/n,j),q=point((i+1)*TAU/n,j);
  g.rod(p,q,.00216,j===1?champagne:antique,M.gold,6,undefined,false);
  if(j===1&&i%2===0)g.ball(...point(i*TAU/n,2),.0035,.0031,.0037,champagne,M.gold,7,4);
 }
 const a=.695*bias;
 g.at(...point(a,3),a,()=>{
  g.ball(0,0,.004,.025,.025,.008,brass,M.gold,16,8);
  g.torus(0,0,.011,.019,.0031,champagne,M.gold,16);
  jewel(g,0,0,.012,.014,.0069,0x7f181a);
 });
}
