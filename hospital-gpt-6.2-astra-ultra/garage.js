import * as T from './vendor/three.module.js';
import {group,box,cyl,rod,mat,mesh,panel,lettering,shadowTexture} from './kit.js';

export function buildGarage(parent) {
  const rubber=mat(0x191d20,.84),well=mat(0x10161b,.83),rim=mat(0x414c55,.38,.6),hub=mat(0xa2adb3,.23,.74);
  const glass=mat(0x273f50,.14,.36,{side:T.DoubleSide,transparent:true,opacity:.66,depthWrite:false}),chrome=mat(0x96a3aa,.29,.7);
  const lamp=mat(0xc7dbe1,.21,.28),red=mat(0x9f2825,.27,.3),plate=mat(0xb6b4a3,.55);
  const stripe=mat(0xb3ac8f,.85),yellow=mat(0xbda548,.7),dark=mat(0x293137);
  const shadow=new T.MeshBasicMaterial({map:shadowTexture(),transparent:true,opacity:.74,depthWrite:false});
  const lerp=T.MathUtils.lerp;
  function patch(g,sample,m,nu,nv,flip=false){
    const verts=[],indices=[];
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)verts.push(...sample(i/nu,j/nv));
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
      const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;
      if(flip)indices.push(a,c,b,b,c,d);else indices.push(a,b,c,b,d,c);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(indices);geo.computeVertexNormals();return mesh(g,geo,m,0,0,0);
  }
  function strip(g,points,r,m){
    for(let i=1;i<points.length;i++)rod(g,points[i-1],points[i],r,m,6);
  }
  // Each longitudinal slice carries a wide shoulder and a shallow ridge along the hood.
  // Lower its wall between the wheel wells and cut a semicircle around each tire.
  function car(x,z,color,rotation=0,wagon=false){
    const g=group(parent,x,.02,z);g.rotation.y=rotation;
    const shell=mat(color,.28,.45,{side:T.DoubleSide});
    const front=1.29,rear=-1.32,r= wagon?.374:.341,cy=r+.004,clear=r+.044;
    const base=wagon?.306:.248;
    const profile=[
      [-2.18,.65,.73],[-2.11,.797,.82],[-1.90,.923,.90],[-1.53,.952,.938],
      [-.90,.963,.979],[.03,.959,.991],[.87,.937,.969],[1.33,.936,.906],
      [1.65,.902,.833],[1.91,.853,.765],[2.105,.787,.716],[2.18,.658,.680]
    ];
    const dimensions=p=>{
      let i=0;while(i<profile.length-2&&profile[i+1][0]<p)i++;
      const a=profile[i],b=profile[i+1],u=(p-a[0])/(b[0]-a[0]);
      return [lerp(a[1],b[1],u),lerp(a[2],b[2],u)+(wagon?.087:0)];
    };
    const stations=new Set(profile.map(p=>p[0]));
    for(const q of [rear,front])for(let i=0;i<=24;i++)stations.add(q+clear*Math.cos(Math.PI*i/24));
    const rows=[...stations].sort((a,b)=>a-b);
    const slices=rows.map(p=>{
      const [w,h]=dimensions(p),offset=Math.min(Math.abs(p-front),Math.abs(p-rear));
      const minY=offset<clear+.00001?cy+Math.sqrt(Math.max(0,clear*clear-offset*offset)):base;
      const shoulder=h-.092;
      const half=[[-w*.947,minY],[-w,minY+(shoulder-minY)*.60],[-w*.995,shoulder],[-w*.963,h-.024],[-w*.86,h+.013],[-w*.757,h+.019],[-w*.64,h+.007],[0,h+.04]];
      return [...half,...half.slice(0,-1).reverse().map(([xx,yy])=>[-xx,yy])].map(([xx,yy])=>[xx,yy,p]);
    });
    const verts=slices.flat(2),indices=[],N=slices[0].length;
    for(let i=1;i<slices.length;i++)for(let j=1;j<N;j++){
      const k=(i-1)*N+j-1;indices.push(k,k+N,k+1,k+1,k+N,k+N+1);
    }
    for(const i of [0,slices.length-1]){
      // A distinct front/rear normal keeps the fascias crisp below the curved hood.
      const cap=slices[i],k=verts.length/3;
      for(const xyz of cap)verts.push(...xyz);
      verts.push(0,base,cap[0][2]);
      for(let j=1;j<N;j++)i===0?indices.push(k+N,k+j-1,k+j):indices.push(k+N,k+j,k+j-1);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(indices);geo.computeVertexNormals();mesh(g,geo,shell,0,0,0);
    const sh=mesh(g,new T.PlaneGeometry(2.60,5.04),shadow,0,.004,0);sh.rotation.x=-Math.PI/2;sh.castShadow=false;
    box(g,0,.345,0,1.43,.175,3.83,well);
    const roofH=wagon?1.72:1.515,rb=wagon?-1.27:-.52,rf=wagon?.367:.270, frontFoot=wagon?1.04:1.10,backFoot=wagon?-1.81:-1.55;
    const glassBase=1.005+(wagon?.077:0);
    const cabinWidth=wagon?.687:.651,belt=.826;
    const fabric=mat(wagon?0x4f514e:0x435057,.87);
    box(g,0,glassBase+.017,-.38,1.53,.056,2.32,well);
    for(const sign of [-1,1]){
      for(const q of [-.77,.10]){
        const baseSeat=box(g,sign*.373,glassBase+.13,q,.48,.253,.14,fabric);baseSeat.rotation.x=-.17;
        const head=box(g,sign*.373,glassBase+.32,q-.055,.239,.146,.104,fabric);head.rotation.x=-.10;
      }
    }
    box(g,0,glassBase+.065,.777,1.52,.14,.223,well);
    const wheel=mesh(g,new T.TorusGeometry(.13,.017,5,18),well,-.365,glassBase+.185,.63);wheel.rotation.x=-.40;
    rod(g,[-.480,glassBase+.191,.63],[-.25,glassBase+.191,.63],.011,well,6);
    // Windscreen wraps across the cowl; the roof and side pillars are independent panels.
    const screen=(towardFront,u,v)=>{
      const across=u*2-1,foot=towardFront?frontFoot:backFoot,peak=towardFront?rf:rb;
      const width=lerp(cabinWidth,belt,v);
      return [across*width,lerp(roofH,glassBase,v)+.047*(1-across*across),
        lerp(peak,foot,v)+(towardFront?1:-1)*.066*v*(1-across*across)];
    };
    for(const end of [true,false]){
      patch(g,(u,v)=>screen(end,u,v),glass,14,8,!end);
      for(const side of [0,1])strip(g,[screen(end,side,0),screen(end,side,1)],wagon?.039:.033,shell);
      strip(g,Array.from({length:11},(_,k)=>screen(end,k/10,1)),.022,well);
      if(end)for(const offset of [.06,.50]){
        const left=screen(true,offset,.86),right=screen(true,offset+.31,.91);
        left[2]+=.012;right[2]+=.012;rod(g,left,right,.009,well,5);
      }
    }
    patch(g,(u,v)=>{const a=u*2-1;return [a*cabinWidth,roofH+.048*(1-a*a)+.017*Math.sin(Math.PI*v),lerp(rf,rb,v)];},shell,14,8);
    for(const side of [-1,1]){
      const flank=(u,v)=>[side*(lerp(cabinWidth,belt,v)+.012*Math.sin(Math.PI*v)),lerp(roofH,glassBase,v),lerp(lerp(rb,backFoot,v),lerp(rf,frontFoot,v),u)];
      patch(g,flank,glass,10,5,side>0);
      strip(g,[flank(0,0),flank(1,0)],.029,shell);
      strip(g,[flank(0,1),flank(1,1)],.019,chrome);
      const pillarZ=wagon?-.32:-.30;
      rod(g,[side*cabinWidth,roofH,pillarZ],[side*belt,glassBase,pillarZ+.09],.043,well,6);
      if(wagon){
        rod(g,[side*cabinWidth,roofH,-.88],[side*belt,glassBase,-.87],.031,well,6);
        for(const q of [rb+.14,rf-.15])box(g,side*.51,roofH+.078,q,.053,.065,.10,well);
        rod(g,[side*.51,roofH+.119,rb+.05],[side*.51,roofH+.119,rf-.07],.026,chrome,7);
      }
      const quarter=(z0)=>[side*dimensions(z0)[0]*.992,.88+(wagon?.062:0),z0];
      for(const q of [-.95,.12]){const p=quarter(q);box(g,p[0],p[1],p[2],.023,.027,.155,chrome);}
      const seamZ=-.20;strip(g,[[side*.92,.95+(wagon?.07:0),seamZ],[side*.964,.73,seamZ+.015],[side*.932,.35,seamZ+.04]],.006,well);
      rod(g,[side*.832,glassBase+.05,.61],[side*.963,glassBase+.05,.62],.032,well,7);
      const mirror=mesh(g,new T.SphereGeometry(1,12,7),shell,side*.991,glassBase+.087,.65);mirror.scale.set(.119,.064,.147);
      box(g,side*.942,.33,0,.060,.043,1.77,wagon?well:shell);
      for(const q of [rear,front]){
        // Dark barrel deep in the cutout, tire sidewall slightly inboard of the body.
        const inner=cyl(g,side*.776,cy,q,clear,.053,well,24);inner.rotation.z=Math.PI/2;
        const wheel=cyl(g,side*.825,cy,q,r,.188,rubber,32);wheel.rotation.z=Math.PI/2;
        const wheelFace=side*.923;
        const rimSeal=cyl(g,wheelFace,cy,q,r*.697,.015,chrome,26);rimSeal.rotation.z=Math.PI/2;
        const disc=cyl(g,side*.935,cy,q,r*.622,.012,rim,25);disc.rotation.z=Math.PI/2;
        for(let k=0;k<6;k++){
          const angle=k*Math.PI/3+.15;
          const spoke=(radius,extra)=>[side*.946,cy+Math.cos(angle+extra)*radius,q+Math.sin(angle+extra)*radius];
          for(const offset of [-.11,.11])rod(g,spoke(r*.17,0),spoke(r*.575,offset),.020,hub,5);
        }
        let cap=cyl(g,side*.951,cy,q,r*.21,.023,chrome,12);cap.rotation.z=Math.PI/2;
        // Continuous painted arch lip follows the tire instead of intersecting it.
        strip(g,Array.from({length:17},(_,i)=>{
          const a=i*Math.PI/16,zz=q+clear*Math.cos(a);
          return [side*(dimensions(zz)[0]*.952),cy+clear*Math.sin(a)+.005,zz];
        }),wagon?.019:.013,wagon?well:shell);
      }
    }
    const face=(sign,ax)=>{
      // Trace the actual bumper perimeter so the light lenses and grille sit on the skin.
      const widthAtEnd=sign>0?.658:.65;
      let z=2.18;
      if(ax>widthAtEnd){
        const i=profile.findIndex((p,k)=>k+1<profile.length&&((p[1]<=ax&&profile[k+1][1]>=ax&&sign<0)||(p[1]>=ax&&profile[k+1][1]<=ax&&sign>0)));
        if(i>=0){const a=profile[i],b=profile[i+1];z=Math.abs(lerp(a[0],b[0],(ax-a[1])/(b[1]-a[1])));}
      }
      return sign*(z+.018);
    };
    // Wraparound front projector lenses, slim daytime strips and rear lamp clusters.
    for(const side of [-1,1]){
      for(const direction of [-1,1]){
        const yLamp=(direction>0?.626:.695)+(wagon?.085:0);
        const lens=(u,v)=>{
          const a=lerp(.355,.864,u);return [side*a,yLamp+.082*u+.097*v*(.96-.24*u),face(direction,a)+direction*.012];
        };
        patch(g,lens,direction>0?lamp:red,12,2,side*direction<0);
        strip(g,Array.from({length:12},(_,i)=>lens(i/11,.06)),.013,direction>0?chrome:red);
        strip(g,Array.from({length:12},(_,i)=>lens(i/11,.92)),.010,well);
      }
    }
    const by=.405+(wagon?.06:0);
    patch(g,(u,v)=>{const xx=(2*u-1)*lerp(.54,.65,v);return [xx,by+v*.173,face(1,Math.abs(xx))+.011];},well,18,2);
    for(let i=0;i<3;i++){
      const y=by+.027+i*.046;
      strip(g,Array.from({length:11},(_,k)=>{const xx=(k/5-1)*(.49+.025*i);return [xx,y,face(1,Math.abs(xx))+.018];}),.006,chrome);
    }
    box(g,0,by+.157,2.214,.305,.115,.023,plate);
    box(g,0,by+.252,-2.190,.306,.099,.022,plate);
    for(const zz of [-2.17,2.17])box(g,0,by-.069,zz,.99,.041,.037,well);
  }
  for(let i=0;i<9;i++){
    const x=-13.4+i*3.22;box(parent,x,.02,6.25,.073,.011,5.4,stripe);
    if(i<8){box(parent,x+1.6,.103,4.02,1.63,.155,.25,dark);box(parent,x+1.6,.186,4.02,.58,.018,.255,yellow);}
  }
  car(-11.85,6.34,0x606d76,.012,true);car(-8.55,6.8,0x25353e,Math.PI-.027);
  car(-2.17,6.5,0x7f8f96,.032);car(1.03,6.65,0x72372d,-.042,true);
  car(7.49,6.34,0x254d51,Math.PI+.018,true);car(10.75,6.56,0x80878a,-.018);
  car(-7.8,-1.4,0x3c4859,Math.PI/2);car(5.5,-1.1,0x9a9a92,-Math.PI/2);
  const sign=lettering('P   /   LOWER GARAGE','#cfdedb','#283b40',62);
  panel(parent,7.6,2.16,-4.61,4.9,.8,sign);
  return parent;
}
