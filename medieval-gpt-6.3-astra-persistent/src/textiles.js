import {M} from './mesh.js';
import {min,max,sin,cos,TAU,PI,unit,cross,sub,tint,smooth,clamp,mix} from './math.js';

// Add compression folds to sleeves and the cloth gathered by the belt.
// Row interpolation keeps the outer silhouette continuous at the elbows.
export function folds(g,rows,col,mat,segments,pleats){
 const torso=g.bone===1,skirt=torso&&rows[0][0]<-.21;
 const upper=g.bone===3||g.bone===4;
 const fore=g.bone===5||g.bone===6;
 const leg=g.bone>=7;
 const n=mat===M.jerkin?49:skirt?54:torso?46:fore||leg?26:32;
 const layer=[];
 const circumference=TAU*Math.max(...rows.map(r=>(r[1]+r[2])*.5));
 const loops=Math.max(1,Math.round(circumference/.158));
 const maxY=rows.at(-1)[0],minY=rows[0][0];
 for(let i=0;i<rows.length-1;i++){
  const p=rows[Math.max(i-1,0)],a=rows[i],b=rows[i+1],q=rows[Math.min(i+2,rows.length-1)];
  const steps=clamp(Math.ceil((b[0]-a[0])/.021),2,skirt?7:5);
  for(let j=0;j<steps;j++){
   const u=j/steps;
   const v=Array.from({length:6},(_,k)=>{
    const x=a[k]||0,y=b[k]||0;
    return k===1||k===2?mix(x,y,u)+u*(1.-u)*((1-u)*(.5*((y-(p[k]||0)))-(y-x))-u*(.5*((q[k]||0)-x)-(y-x))):mix(x,y,u);
   });
   layer.push(v);
  }
 }
 layer.push(rows.at(-1));
 const seed=g.bone*3.1375;
 const mesh=layer.map(([y,r,d,z=0,k=0,shift=0])=>{
  const f=(y-minY)/(maxY-minY),end=smooth(0,.083,f)*smooth(0,.086,1-f);
  return Array.from({length:n},(_,i)=>{
   let a=TAU*i/n+(upper||fore?PI:0);
   let twist=shift+.48*sin(3*a+seed+4*y)+.41*sin(6.241*y+4*a)+.27*y;
   let u=pleats*a+twist;
   let fold=.67*sin(u)+.31*cos((pleats-2)*a+twist*.44)-.27*cos(2*u+.28);
   let wrinkle=0;
   if(skirt){
    wrinkle=.017*cos(3*a+19.*y)+.014*sin(2*a+34*y);
    fold+=.173*sin((pleats+2)*a+.884*twist);
   }else if(torso){
    const across=69*y+3.81*cos(2*a+2.4*y)+sin(5*a+5*y);
    wrinkle=(.034*sin(across)+.018*sin(1.684*across))*(1.-smooth(.142,.32,y));
    wrinkle+=.021*sin(28*y+3.8*cos(2*a-2*y))+.011*cos(2*u+13.46*y);
   }else{
    const elbow=mat===M.jerkin?1.-smooth(.021,.202,Math.abs(y)):upper?1.-smooth(.11,.39,f):fore?smooth(.21,.97,f):.417;
    const across=94.*y+4.27*sin(a-2.8*y+seed)+1.91*sin(3*a+seed+y*12.87);
    wrinkle=(.047*sin(across)+.031*sin(across*.519+.32)+.02*sin(across*1.247+seed))*(.64+.88*elbow);
    wrinkle+=.03*sin(43*y+3.11*cos(2*a+seed));
   }
   const bulge=1+k*fold+wrinkle*end;
   const height=y+k*.038*cos(a*3)+end*(skirt?.0058:.0033)*sin(5*a+y*21.73);
   const color=tint(col,.965+.073*fold+.369*wrinkle);
   return {p:[sin(a)*r*bulge,height,z+d*cos(a)*bulge],color,uv:[i/n*loops*.158,y+.0037*fold]};
  });
 });
 g.room((n+1)*mesh.length);
 for(let j=0;j<mesh.length;j++)for(let i=0;i<=n;i++){
  const row=mesh[j];
  const {p,color,uv}=row[i%n];
  const dh=sub(mesh[min(j+1,mesh.length-1)][i%n].p,mesh[max(0,j-1)][i%n].p);
  const dr=sub(row[(i+1)%n].p,row[(i+n-1)%n].p);
  const normal=unit(cross(dr,dh));
  const k=g.vertex(p,normal,i===n?[loops*.158,uv[1]]:uv,color,mat);
  if(i&&j)g.indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
 }
}

export function damask(ctx){
 // The design is stored as an embroidery mask. The fragment shader adds
 // a worn metallic glint only to the raised weft and the fine outlines.
 ctx.fillStyle='#000';ctx.fillRect(0,0,512,512);
 const curve=(d,fill,line='#dfc37d',w=2)=>{
  const p=new Path2D(d);
  if(fill){ctx.fillStyle=fill;ctx.fill(p)}
  if(line){ctx.strokeStyle=line;ctx.lineWidth=w;ctx.stroke(p)}
 };
 const pair=fn=>{for(let sign of [-1,1]){ctx.save();ctx.scale(sign,1);fn();ctx.restore()}};
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const origin=j===0?256:0;
  ctx.save();ctx.translate(512*i+origin,256+j*256);
  pair(()=>{
   curve('M0 -249 C28 -173 113 -142 172 -117 C240 -90 255 -55 255 0 C255 94 127 109 70 167 C33 206 5 222 0 258',null,'#d1a156',6);
   curve('M0 -224 Q35 -180 65 -163 C110 -132 164 -117 202 -92 C131 -119 131 -62 75 -91 Q135 -92 88 -131 Q31 -155 0 -224','#796230');
   curve('M0 185 Q14 142 94 105 C171 73 198 0 151 -22 C106 -43 103 21 132 8 C120 37 93 5 99 -9 C107 -59 186 -63 205 -11 Q205 -62 171 -72 Q235 -70 229 1 Q218 67 153 82 Q185 60 187 37 Q134 107 89 121 Q31 151 0 185','#995e23');
   curve('M2 80 C22 14 91 -30 61 -70 C27 -118 99 -110 78 -55 Q103 -59 119 -68 C98 -31 26 2 2 80','#885123');
   curve('M0 107 Q28 81 72 74 Q128 57 116 20 Q100 2 87 23 Q117 29 85 47 Q15 36 0 107','#ab7431');
   curve('M0 51 Q-4 -12 22 -55 Q49 -102 0 -156 L0 -128 C-16 -59 16 -64 0 51','#c07c35');
   curve('M41 91 C60 68 135 78 158 13',null,'#dcac4c',3);
   for(let q=0;q<11;q++){
    const t=q/11;
    ctx.beginPath();ctx.arc(34+t*126,-165+t*55,3+(q%2)*1.36,0,TAU);ctx.fillStyle='#db945d';ctx.fill();
   }
  });
  ctx.restore();
 }
}


export function cloak(g,actor){
 const king=actor.role==='king',ride=actor.style==='ride';
 const length=king?1.257:ride?1.113:.874;
 const p=(u,v)=>{
  const a=2*u-1,f=smooth(0,.194,v);
  const phase=28.637*u+.683*sin(v*5.38+u*7.389);
  const fold=(.029*sin(phase)+.012*sin(phase*2.13)+.0129*sin(18*u+v*5.13));
  const flow=ride?.516:.157,hang=ride?.772:1.;
  const edge=.069*v*v*(.533*sin(21.41*u)+.35*cos(38.71*u)+.58*a*a);
  return [a*(.188+.083*f+v*(ride?.263:.071))+.024*sin(v*3.74)*v,
   -hang*length*v+.028*(1-f)+.041*cos(3.31*u)*v+edge-.104*a*a*(1-f),
   .041*(1-f)+.068*a*a*(1-f)-.146*f-flow*length*v-.063*sin(v*PI)+fold*(.53+v*1.226)];
 };
 g.mark(king?1:13,3);
 const n=33,m=22;
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const u=i/n,v=j/m;
  const du=sub(p(u+.003,v),p(u-.003,v)),dv=sub(p(u,v+.003),p(u,v-.003));
  const k=g.vertex(p(u,v),unit(cross(du,dv)),[u,v],king?0xf6dfdf:0xd3cbc3,51);
  if(i&&j)g.indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
 }
}


// Work clothes. The range of a baker's elbow is too wide to build the
// rolled cuff into the upper arm. Each turn over the forearm has a tucked
// underside, a bound edge and a loose fold whose depth varies by azimuth.
export function workSleeve(g,i,press){
 const s=i?1:-1,ivory=0xe0cfaf,dye=0x636754;
 const shirt=press?0x93aaa3:ivory;
 const make=fine=>{
  const n=fine?61:24;
  function tube(profile,m,kind,seed,wrinkles=.8){
   const field=(u,j)=>{
    let [y,w,d,amp=0,pinch=0]=profile[j];
    const angle=u*TAU+PI,knuckle=m===M.flourHand;
    const v=(y-profile[0][0])/(profile.at(-1)[0]-profile[0][0]);
    const seam=angle+seed+.47*sin(19*y+seed);
    const stretch=sin(PI*v);
    const wave=5.84*y+.62*cos(2.*angle-3.1*y)+.31*cos(3*angle+12.*y);
    const pleat=7*angle+wave+seed;
    const gather=.72*sin(pleat)+.39*sin(4*angle-.37*wave)-.215*sin(2*pleat-.191);
    const c=y*83.+4.*sin(angle+5.*y)+1.34*sin(2.83*y+angle*3+seed)+1.62*cos(angle*2-2.31*y);
    const line=.8*sin(c)+.356*sin(1.876*c+seam)+.36*cos(c+y*39.26);
    const bump=amp*gather+pinch*line*wrinkles;
    const h=y+(knuckle?.0004:.0027)*sin(4*angle+seed)+
      (knuckle?.0006:.0027)*sin(2*angle+.6*wave)+stretch*pinch*.731*sin(c+.74);
    const X=(w+bump)*sin(angle);
    const Z=(d+bump)*cos(angle)+.916*pinch*stretch;
    return [X,h,Z,1.+.028*gather+.387*bump+pinch*7.12*line];
   };
   const pts=profile.map((_,j)=>Array.from({length:n},(_,i)=>field(i/n,j)));
   const circumference=TAU*max(...profile.map(row=>row[1]));
   for(let j=0;j<profile.length;j++)for(let h=0;h<=n;h++){
    const k=h%n,row=pts[j];
    const [x,y,z,t]=row[k],p=[x,y,z];
    const N=unit(cross(sub(row[(k+1)%n],row[(k+n-1)%n]),sub(pts[min(j+1,pts.length-1)][k],pts[max(0,j-1)][k])));
    const tone=tint(typeof kind==='number'?kind:kind(j),t);
    const id=g.vertex(p,N,[h/n*circumference,y],tone,m);
    if(j&&h)g.indices.push(id-n-2,id-n-1,id,id-n-2,id,id-1);
   }
  }
  g.mark(3+i);
  const rows=[];
  const steps=fine?49:15;
  for(let k=0;k<=steps;k++){
   const u=k/steps;
   const y=-.304+.376*u;
   const r=.069+.015*smooth(.071,.324,u)+.009*sin(10.84*u+.83)*sin(PI*u)*.61;
   const round=Math.sqrt(max(.00019,1.-smooth(.778,1.,u)**2));
   const elbow=smooth(.01,.159,u)*(1.-smooth(.581,.936,u));
   const cap=smooth(.78,.97,u);
   rows.push([y,r*round,(r+.0041)*round,.0031*(1.-cap)+.0023*elbow,.00069*(1.-cap)+.00494*elbow]);
  }
  tube(rows,M.sleeve,shirt,.7+2.116*s);
  g.mark(5+i);
  // A dark edge of the shirt behind a lighter linen roll.
  tube([[-.147,.052,.051],[-.137,.058,.057,.0026],[-.125,.063,.062,.0039],[-.102,.068,.066,.0042],[-.075,.071,.073,.005,.004],[-.059,.073,.075,.005,.0037],[-.033,.071,.076,.005,.004],[-.018,.074,.074,.0043,.002],[.001,.075,.073,.0031,.0009],[.022,.07,.066,.0032],[.046,.056,.052,.0027],[.064,.031,.038,.002],[.071,.001,.001,0]],M.sleeve,shirt,i+.612);
  tube([[-.17,.045,.044,.001],[-.169,.055,.054,.0025],[-.164,.059,.059,.0035],
    [-.158,.062,.061,.0037],[-.155,.063,.062,.0037],[-.153,.063,.062,.0044],
    [-.147,.064,.063,.0043],[-.141,.071,.067,.0056],[-.136,.073,.069,.0043],
    [-.128,.072,.067,.0046],[-.122,.068,.066,.0044],[-.118,.064,.064,.0037],
    [-.116,.066,.065,.0047],[-.112,.071,.068,.005],[-.107,.074,.071,.0055],
    [-.098,.072,.073,.006],[-.092,.071,.071,.0058],[-.088,.068,.068,.0044],[-.083,.058,.061,.0023]],
    M.sleeve,j=>j===4||j===6?dye:j===5?0x667167:j===11?0xa39373:ivory,.714*s);
  if(press){
   g.mark(5+i,1);
   tube([[-.288,.021,.013],[-.277,.03,.022],[-.264,.034,.025,.00036],[-.247,.036,.026,.00046],
    [-.233,.035,.027,.00048],[-.219,.037,.03,.00063],[-.201,.04,.033,.00079],
    [-.181,.045,.04,.00076],[-.16,.049,.043,.00087],[-.143,.052,.045,.00051],[-.128,.055,.048]],
     M.flourHand,0xf3d6c7,.46);
  }
 };
 if(g.detail)g.detail(()=>make(true),()=>make(false));
 else make(true);
}
