// Original mesh construction in metres. The waterline is y=0 and the bow
// points down -Z. Parts are packed into one geometry per class for instancing.
import * as T from 'three';

const TAU=2*Math.PI;
const paint=0,metal=1,glass=2,cloth=3,light=4,scanner=5,wood=6,grip=7,matte=8,enamel=9;
const porcelain=0xf6f6ec, shell=0xe5e7df, steel=0xb6c1c5, alloy=0x839399,
  gunmetal=0x293340, rubber=0x181c22, navy=0x10375c, blue=0x006693,
  watch=0x142533, orange=0xe7520a, deck=0xa8a69d, teak=0x987459;

class Yard {
  constructor(){
    this.pos=[];this.colors=[];this.finish=[];this.indices=[];
    this.color=new T.Color();
  }
  face(points,color,finish=paint){
    const first=this.finish.length,c=this.color.setHex(color);
    for(const p of points){
      this.pos.push(...p);this.colors.push(c.r,c.g,c.b);this.finish.push(finish);
    }
    for(let k=2;k<points.length;k++)this.indices.push(first,first+k-1,first+k);
  }
  // Join two ordered cross-sections, with flat normals at gunwales and rails.
  band(a,b,color,finish=paint){
    for(let k=0;k<a.length;k++){
      const j=(k+1)%a.length;
      this.face([a[k],a[j],b[j],b[k]],color,finish);
    }
  }
  loft(rows,color,finish=paint){
    const rings=rows.map(([x,y,width,z0,z1,cut=0])=>{
      const l=x-width*.5,r=x+width*.5;
      return cut?[
        [l+cut,y,z0],[r-cut,y,z0],[r,y,z0+cut],[r,y,z1-cut],
        [r-cut,y,z1],[l+cut,y,z1],[l,y,z1-cut],[l,y,z0+cut]
      ]:[[l,y,z0],[r,y,z0],[r,y,z1],[l,y,z1]];
    });
    this.face(rings[0],color,finish);
    for(let i=1;i<rings.length;i++)this.band(rings[i-1],rings[i],color,finish);
    this.face(rings.at(-1).toReversed(),color,finish);
  }
  block(x,y,z,w,h,l,color,finish=paint){
    this.loft([[x,y-h*.5,w,z-l*.5,z+l*.5],[x,y+h*.5,w,z-l*.5,z+l*.5]],color,finish);
  }
  // Polygon spar of arbitrary orientation. A rectangular spar uses a square
  // cross section for railings which resolve to a fraction of a screen pixel.
  spar(a,b,r,color,finish=metal,n=4,to=r){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const u=new T.Vector3(0,1,0);
    if(Math.abs(v.y)>.9)u.set(1,0,0);
    u.cross(v).normalize();
    const w=new T.Vector3().crossVectors(u,v),A=[],B=[];
    for(let k=0;k<n;k++){
      const q=(k+.5)*TAU/n,d=u.clone().multiplyScalar(Math.cos(q)).addScaledVector(w,Math.sin(q));
      A.push([a[0]+r*d.x,a[1]+r*d.y,a[2]+r*d.z]);
      B.push([b[0]+to*d.x,b[1]+to*d.y,b[2]+to*d.z]);
    }
    this.band(A,B,color,finish);
    if(n>4){this.face(A,color,finish);this.face(B.toReversed(),color,finish)}
  }
  rails(a,b,height,spans){
    for(let i=0;i<=spans;i++){
      const p=a.map((v,j)=>v+(b[j]-v)*i/spans);
      this.spar(p,[p[0],p[1]+height,p[2]],.029,steel);
    }
    for(const d of [.49,1])this.spar([a[0],a[1]+d*height,a[2]],[b[0],b[1]+d*height,b[2]],d===1?.031:.017,steel);
  }
  railRing(x,y,z,r,side=false){
    const n=16;
    const p=i=>side?[x,y+r*Math.cos(i*TAU/n),z+r*Math.sin(i*TAU/n)]:
      [x+r*Math.sin(i*TAU/n),y+r*Math.cos(i*TAU/n),z];
    for(let i=0;i<n;i++)this.spar(p(i),p(i+1),side?.068:.024,side?i%4?orange:shell:steel,side?matte:metal);
    if(!side)for(let i=0;i<4;i++)this.spar([x,y,z],p(i*4),.014,steel);
  }
  winch(x,y,z,scale=1){
    const a=(h)=>[x,y+h*scale,z];
    this.spar(a(0),a(.089),.166*scale,steel,metal,7);
    this.spar(a(.089),a(.249),.126*scale,gunmetal,matte,7,.096*scale);
    this.spar(a(.249),a(.288),.153*scale,steel,metal,7);
  }
  hatch(x,y,z,w,d){
    this.block(x,y+.029,z,w,.082,d,steel,metal);
    this.block(x,y+.073,z,w-.09,.035,d-.095,watch,glass);
    this.block(x,y+.087,z+d*.428,w*.54,.041,.059,steel,metal);
  }
  sail(point,color,n=14,m=13){
    const c=this.color.setHex(color);
    const base=this.finish.length;
    // Shared luff-to-leech sections give a continuous curved normal even
    // where the entire top row meets at a single reinforced head.
    for(let j=0;j<=m;j++){
      const top=j===m;
      for(let i=0;i<=(top?0:n);i++){
        this.pos.push(...point(i/n,j/m));
        this.colors.push(c.r,c.g,c.b);
        this.finish.push(cloth);
      }
      if(j===0)continue;
      for(let i=0;i<n;i++){
        const a=base+(j-1)*(n+1)+i,b=a+n+1;
        this.indices.push(a,a+1,top?b-i:b);
        if(!top)this.indices.push(a+1,b+1,b);
      }
    }
  }
  crew(x,y,z,coat,cap,scale=1){
    // Seated adult with a forward lean, oilskins and a peaked cap.
    const at=(a,b,c)=>[x+a*scale,y+b*scale,z+c*scale];
    const leg=0x202f3d,skin=0xb87a59;
    for(const s of [-1,1]){
      this.spar(at(s*.109,.43,.09),at(s*.118,.49,-.31),.103*scale,leg,matte);
      this.spar(at(s*.118,.49,-.31),at(s*.13,.071,-.38),.084*scale,leg,matte,4,.055*scale);
      this.spar(at(s*.13,.058,-.37),at(s*.13,.056,-.539),.078*scale,gunmetal,matte);
      this.spar(at(s*.19,.93,-.064),at(s*.237,.657,-.12),.092*scale,coat,matte);
      this.spar(at(s*.237,.657,-.12),at(s*.149,.691,-.403),.074*scale,coat,matte,4,.056*scale);
      this.spar(at(s*.149,.691,-.403),at(s*.128,.691,-.469),.062*scale,skin,matte);
    }
    this.spar(at(0,.39,.066),at(0,.972,-.083),.179*scale,coat,matte,7,.232*scale);
    this.spar(at(0,.991,-.107),at(0,1.183,-.144),.086*scale,skin,matte,7,.116*scale);
    this.spar(at(0,1.171,-.148),at(0,1.263,-.132),.126*scale,cap,matte,7,.092*scale);
    this.block(...at(0,1.191,-.223),.199*scale,.022*scale,.16*scale,cap,matte);
  }
  radar(x,y,z,size){
    const at=(a,b,c)=>[x+a*size,y+b*size,z+c*size];
    this.spar(at(0,0,0),at(0,2.58,0),.159*size,shell,metal,6,.076*size);
    this.spar(at(-.85,.82,0),at(.85,.82,0),.074*size,shell,metal);
    this.spar(at(.69,.83,0),at(.69,2.6,0),.028*size,alloy);
    this.spar(at(-.69,.83,0),at(-.69,2.07,0),.028*size,alloy);
    this.block(...at(0,2,0),1.21*size,.094*size,.128*size,porcelain,scanner+z*.05);
    this.block(...at(0,2.65,0),.143*size,.132*size,.142*size,0xffe7b2,light);
  }
  // Stations specify longitudinal distance, half beam and sheer. A dry,
  // flared bow grows out of a narrower submerged V section.
  hull(x,stations,color,rub=gunmetal,cap=deck){
    const rings=stations.map(([z,w,h])=>[
      [x-w,y(h),z],[x-w*.937,.504,z],[x-w*.88,.307,z],
      [x-w*.851,.211,z],[x-w*.809,.02,z],[x-w*.59,-.92,z+.04],
      [x+w*.59,-.92,z+.04],[x+w*.809,.02,z],[x+w*.851,.211,z],
      [x+w*.88,.307,z],[x+w*.937,.504,z],[x+w,y(h),z],
      [x+w*1.012,h,z],[x-w*1.012,h,z]
    ]);
    function y(h){return h-Math.min(h*.13,.17)}
    for(let i=1;i<rings.length;i++){
      const a=rings[i-1],b=rings[i];
      for(let j=0;j<a.length;j++){
        const k=(j+1)%a.length,points=[a[j],b[j],b[k],a[k]];
        if(j===12)this.face(points,cap,cap===teak?wood:grip);
        else if(j===13||j===11)this.face(points,rub,enamel);
        else if(j>=4&&j<=6)this.face(points,0x723630,matte);
        else if(j===2||j===8)this.face(points,color===navy?shell:navy,enamel);
        else this.face(points,color,enamel);
      }
    }
    this.face(rings[0],color);this.face(rings.at(-1),color);
  }
  // Apply waterline markings and inset glazing along the sloped topsides.
  topside(x,stations,s,points,color,finish=enamel,offset=.016){
    this.face(points.map(([z,y])=>{
      const j=stations.findIndex(([a])=>a>=z),a=stations[j-1],b=stations[j];
      const t=(z-a[0])/(b[0]-a[0]);
      const w=a[1]+(b[1]-a[1])*t,h=a[2]+(b[2]-a[2])*t;
      const f=(y-.504)/(h-Math.min(h*.13,.17)-.504);
      return [x+s*(w*(.937+.063*f)+offset),y,z];
    }),color,finish);
  }
  finishMesh(){
    const g=new T.BufferGeometry();
    g.setIndex(this.indices);
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    g.setAttribute('finish',new T.Float32BufferAttribute(this.finish,1));
    g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
}

function catamaran(y){
  // Broad bridge deck on two separate demi-hulls, with a tunnel below.
  const stations=[[-20.5,.27,2.8],[-18.4,.86,2.66],[-14,1.41,2.46],[-8,1.62,2.34],
    [12,1.62,2.27],[18,1.38,2.27],[20.5,1.17,2.27]];
  for(const s of [-1,1]){
    const x=4.12*s;
    y.hull(x,stations,navy,steel);
    y.spar([x,2.98,-18.7],[x,2.98,-17.85],.54,shell,paint,10);
    y.spar([x,4.9,13.64],[x,4.9,14.44],.56,shell,paint,10);
    y.rails([4.78*s,2.53,-18.25],[5.57*s,2.36,-13.52],.98,3);
    y.rails([5.45*s,2.29,10.4],[5.26*s,2.29,19.3],1.04,5);
    y.rails([5.17*s,5.27,9.72],[5.17*s,5.27,16.96],1.12,4);
    for(const z of [-9.97,-8.97,6.78,7.78,14.53]){
      y.spar([s*5.78,.88,z],[s*5.78,2.4,z],.196,rubber,paint,6);
    }
    // Painted diagonal hull bands, stainless rubrail and boarding recesses.
    y.topside(x,stations,s,[[-7.6,.63],[-5,2.13],[5,2.13],[.87,.63]],blue);
    y.topside(x,stations,s,[[.87,.63],[5,2.13],[8,2.13],[4.12,.63]],0x0f9f98);
    y.block(s*5.64,1.95,2,.17,.095,26,steel,metal);
    y.block(s*5.37,3.49,7.24,.057,2.13,1.47,watch,glass);
    y.block(s*5.34,3.55,-8.96,.057,2.05,1.36,watch,glass);
  }
  y.loft([[0,1.85,10.23,-19.86,20.44,.55],[0,2.35,11.11,-19.88,20.44,.74]],deck,grip);
  y.rails([-4.38,2.35,-19.77],[4.38,2.35,-19.77],1.02,6);
  y.rails([-4.82,2.35,20.22],[4.82,2.35,20.22],1.08,5);
  y.loft([[0,2.32,10.59,-15.16,15.1,1.22],[0,3.18,10.59,-14.96,15.1,1.22]],shell);
  y.loft([[0,3.17,10.6,-14.94,15.09,1.19],[0,4.64,10.6,-14.76,15.09,1.19]],watch,glass);
  y.loft([[0,4.63,10.61,-14.76,15.12,1.23],[0,5.17,10.84,-14.91,15.24,1.39]],porcelain);
  y.loft([[0,5.09,11.08,-15.63,17.17,1.62],[0,5.29,11.08,-15.63,17.17,1.62]],porcelain);
  y.loft([[0,5.28,10.47,-14.09,12.29,.92],[0,5.98,10.42,-11.23,12.29,.95]],shell);
  y.loft([[0,5.96,10.45,-11.24,12.12,.95],[0,7.51,10.42,-7.61,10.12,.96]],watch,glass);
  y.loft([[0,7.5,10.43,-7.63,10.14,.96],[0,7.89,10.45,-7,9.45,.9]],shell);
  y.loft([[0,7.83,10.75,-7.3,13.1,.89],[0,8.02,10.75,-7.3,13.1,.89]],porcelain,grip);
  // Smoothly sloped white foredeck and a separate forward-raked pilot house.
  y.face([[-4.44,5.31,-14.21],[4.44,5.31,-14.21],[4.45,7.92,-7.23],[-4.45,7.92,-7.23]],porcelain,grip);
  for(const x of [-3.65,-1.23,1.23,3.65])y.spar([x,5.34,-14.21],[x,7.95,-7.23],.042,shell);
  for(const x of [-2.44,2.44]){
    y.face([[x-.63,6.39,-11.44],[x+.63,6.39,-11.44],[x+.63,6.806,-10.33],[x-.63,6.806,-10.33]],steel,metal);
    for(let i=0;i<8;i++){
      const y0=6.41+i*.049,z=-11.428+i*.131;
      y.spar([x-.513,y0,z],[x+.513,y0,z],.036,gunmetal,matte);
    }
  }
  y.loft([[0,7.73,8.99,-7.28,-1.58,1],[0,8.56,9.16,-7.53,-1.57,1.11]],porcelain);
  y.loft([[0,8.53,9.16,-7.58,-1.56,1.1],[0,9.9,9.65,-8.19,-1.12,1.38]],watch,glass);
  y.loft([[0,9.89,10.16,-8.52,-.89,1.39],[0,10.09,10.16,-8.52,-.89,1.39]],porcelain);
  for(const x of [-3.27,-1.72,0,1.72,3.27]){
    y.spar([x,8.51,-7.61],[x,9.92,-8.22],.081,porcelain);
    y.spar([x,3.13,-14.97],[x,4.69,-14.79],.06,steel);
    y.spar([x,3.14,15.11],[x,4.68,15.11],.071,alloy);
  }
  y.rails([-5.17,5.27,16.96],[5.17,5.27,16.96],1.12,6);
  y.rails([-3.78,8.02,12.68],[3.78,8.02,12.68],.89,5);
  for(const s of [-1,1]){
    for(let z=-13;z<14;z+=1.59)y.block(s*5.302,3.9,z,.08,1.49,.063,alloy,metal);
    for(let z=-7;z<9;z+=1.54)y.block(s*5.222,6.74,z,.085,1.56,.073,alloy,metal);
    for(let z=-6.1;z<-1.65;z+=1.32)y.spar([s*4.61,8.5,z],[s*4.84,9.91,z],.072,porcelain);
    y.spar([s*4.27,8.02,10.43],[s*4.27,9.41,10.89],.65,porcelain,paint,8,.56);
    y.spar([s*4.27,9.41,10.89],[s*4.27,9.51,10.91],.56,gunmetal,paint,8);
    y.block(s*3.3,10.34,-5.55,.4,.47,.52,steel,metal);
    y.block(s*4.91,9.97,-5.77,.24,.23,.23,s<0?0xff3311:0x36ffa3,light);
    y.block(s*5.314,2.87,.25,.042,.163,26.45,blue,enamel);
    y.block(s*5.313,2.72,.25,.042,.052,26.45,navy,enamel);
    y.winch(s*2.37,2.35,-18.16,1.69);
    y.winch(s*3.93,2.35,18.97,1.72);
    y.railRing(s*5.23,5.922,15.93,.314,true);
    y.rails([s*5.13,8.02,-1.07],[s*5.13,8.02,11.76],.89,8);
    y.hatch(s*2.51,8.02,1.18,1.77,1.26);
    y.spar([s*3.72,10.09,-3.07],[s*3.72,12.24,-3.07],.048,alloy);
    y.spar([s*1.53,10.09,-5.4],[s*1.53,10.39,-5.4],.484,shell,paint,10,.403);
    y.block(s*2.47,8.268,5.15,1.811,.504,4.08,steel,metal);
    for(let z=3.37;z<7.17;z+=.286)y.block(s*2.47,8.526,z,1.51,.047,.134,gunmetal,matte);
    for(let z=1.12;z<7.56;z+=1.44){
      y.spar([s*4.42,8.392,z-.62],[s*4.42,8.392,z+.62],.402,porcelain,paint,8);
      for(const d of [-.39,.39])y.spar([s*4.42,8.392,z+d-.044],[s*4.42,8.392,z+d+.044],.425,gunmetal,matte,8);
    }
    for(const z of [13.41,14.52,15.63]){
      y.block(s*2.54,5.51,z,2.307,.441,.52,alloy,matte);
      y.block(s*2.54,5.95,z+.215,2.307,.617,.114,blue,matte);
      y.block(s*2.54,5.745,z-.038,2.307,.103,.423,blue,matte);
    }
  }
  y.crew(2.91,5.29,14.52,0x447b89,gunmetal);
  y.crew(2.19,5.29,14.52,teak,navy,.94);
  y.crew(-1.74,5.29,15.63,navy,orange);
  for(let i=0;i<20;i++)y.block(0,8.06,-.86+i*.51,.67,.087,.079,alloy,metal);
  y.block(0,10.17,-2.08,6.52,.24,.62,alloy,metal);
  y.radar(0,10.13,-3.25,1.43);
}

function launch(y,patrol){
  const color=patrol?alloy:porcelain;
  const stations=[[-7.08,.065,1.86],[-6.19,1.11,1.64],[-5.14,1.69,1.53],[-3.4,2.12,1.3],
    [-.4,2.24,1.22],[4.71,2.12,1.16],[6.17,1.96,1.1],[6.8,1.64,1.01]];
  y.hull(0,stations,color,patrol?rubber:navy,patrol?alloy:teak);
  y.loft([[0,.493,3.27,6.39,7.01,.12],[0,.611,3.32,6.39,7.01,.13]],
    patrol?steel:teak,patrol?grip:wood);
  y.railRing(-1.94,1.563,4.981,.212,true);
  y.spar([.771,-.16,7.016],[.771,.71,7.016],.037,steel);
  y.spar([1.22,-.16,7.016],[1.22,.71,7.016],.037,steel);
  for(const h of [.019,.286,.553])y.spar([.769,h,7.033],[1.22,h,7.033],.034,steel);
  // A recessed transom gate and glazed door on the after bulkhead.
  y.block(0,1.894,3.431,1.013,1.352,.139,steel,metal);
  y.block(0,1.916,3.499,.871,1.223,.046,watch,glass);
  y.block(-.317,1.797,3.533,.152,.038,.042,steel,metal);
  y.block(0,3.343,3.372,3.021,.163,.548,shell);
  y.block(0,1.301,3.648,1.013,.144,.297,teak,wood);
  y.winch(0,1.684,-6.19,.674);
  for(const s of [-1,1]){
    y.rails([s*.31,1.8,-6.72],[s*1.93,1.39,-3.54],.62,2);
    y.rails([s*1.93,1.39,-3.54],[s*1.97,1.14,4.97],.65,4);
    y.rails([s*1.97,1.14,4.97],[s*1.5,1,6.39],.72,2);
    const edge=stations.map(([z,w,h])=>[s*(w+.016),h-.085,z]);
    for(let j=1;j<edge.length;j++){
      y.spar(edge[j-1],edge[j],patrol?.143:.044,patrol?rubber:steel,patrol?paint:metal,6);
    }
    y.block(s*.968,1.298,5.826,1.018,.493,.832,patrol?steel:porcelain);
    y.block(s*.968,1.572,5.792,.957,.112,.79,patrol?gunmetal:0xc5b096,matte);
    y.block(s*.968,1.722,6.076,.957,.301,.147,patrol?rubber:0xc5b096,matte);
    y.block(s*1.7,3.58,.37,.19,.19,.2,s<0?0xff3514:0x2aff89,light);
    y.spar([s*.517,1.323,3.476],[s*.517,3.37,3.188],.053,shell);
    y.spar([s*.99,2.26,3.339],[s*.99,3.48,3.129],.047,shell);
    y.spar([s*1.391,2.049,3.903],[s*1.391,3.291,3.386],.058,steel);
    y.spar([s*1.391,1.159,4.041],[s*1.391,2.049,3.903],.058,steel);
    y.winch(s*1.729,1.171,4.309,.717);
    y.spar([s*1.277,1.137,6.271],[s*1.277,1.137,6.582],.052,steel);
    for(const z of [-2.17,-1.25,-.33,.59,1.51,2.43]){
      y.topside(0,stations,s,[[z-.324,.74],[z-.271,.87],[z+.25,.87],[z+.311,.742],[z+.27,.643],[z-.233,.643]],steel,metal);
      y.topside(0,stations,s,[[z-.288,.74],[z-.247,.842],[z+.226,.842],[z+.279,.742],[z+.245,.676],[z-.209,.676]],watch,glass,.025);
    }
  }
  y.loft([[0,1.21,3.46,-4.09,3.46,.54],[0,2.3,3.26,-3.49,3.31,.38]],patrol?orange:porcelain);
  y.loft([[0,2.29,3.23,-3.46,3.31,.37],[0,3.47,3.24,patrol?-3.77:-2.29,3.1,.36]],watch,glass);
  y.loft([[0,3.45,3.53,patrol?-3.99:-2.58,3.32,.41],[0,3.64,3.49,patrol?-4:-2.6,3.31,.38]],patrol?orange:porcelain);
  for(let i=-1;i<=1;i++)y.spar([i*.91,2.26,-3.48],[i*.91,3.53,patrol?-3.82:-2.36],.057,color);
  for(const s of [-1,1])for(let z=-1.89;z<3;z+=1.21)y.block(s*1.625,2.89,z,.068,1.22,.084,color);
  if(patrol){
    y.block(0,3.75,-.92,2.6,.29,1.13,shell);
    y.spar([0,1.497,-5.11],[0,2,-5.11],.265,steel,metal,7);
    for(const s of [-1,1]){
      y.topside(0,stations,s,[[-4.89,.517],[-4.18,1.168],[-3.67,1.143],[-4.38,.517]],orange);
      y.topside(0,stations,s,[[-4.32,.517],[-3.61,1.147],[-3.45,1.137],[-4.16,.517]],navy);
      y.spar([s*1.4,3.635,.707],[s*1.4,5.765,1.116],.026,steel);
      y.spar([s*1.459,3.62,-2.78],[s*1.459,3.735,-2.78],.144,alloy,metal,8);
      y.spar([s*1.459,3.721,-2.78],[s*1.459,3.921,-2.78],.137,blue,glass,8);
      y.spar([s*1.53,.985,6.141],[s*1.53,1.734,6.647],.137,rubber,matte,6);
    }
    y.radar(0,3.69,1.12,1.04);
  }else{
    y.hatch(0,1.497,-4.677,.88,.722);
    y.loft([[0,3.64,2.76,-1.34,2.77,.33],[0,4.13,2.41,-.77,2.49,.33]],porcelain);
    y.loft([[0,4.12,2.43,-.77,2.47,.32],[0,4.67,2.24,-.24,2.41,.33]],watch,glass);
    y.block(0,4.72,.91,2.63,.14,3.21,shell);
    for(const s of [-1,1]){
      y.spar([s*.765,4.09,-.816],[s*.765,4.69,-.267],.044,shell);
      for(const z of [.166,1.341,2.073])y.spar([s*1.223,4.128,z],[s*1.13,4.699,z],.044,steel);
      y.spar([s*.837,4.787,.194],[s*.837,4.948,.194],.239,shell,paint,8,.201);
      y.spar([s*1.037,4.729,1.816],[s*1.037,5.941,2.137],.021,steel);
    }
    y.hatch(0,4.787,.081,.922,.686);
    y.rails([-1.09,3.67,2.96],[1.09,3.67,2.96],.68,2);
    y.radar(0,4.81,1.21,.72);
  }
}

function sloop(y){
  y.hull(0,[[-6.94,.03,1.31],[-6.29,.62,1.28],[-4.65,1.32,1.16],[-1.74,1.97,1.12],
    [.21,2.11,1.1],[3.13,1.99,1.09],[5.71,1.46,1.05],[6.24,1.08,1.04]],porcelain,navy,shell);
  y.loft([[0,1.05,2.49,-3.42,2.81,.34],[0,1.49,2.12,-2.55,2.69,.34]],navy,glass);
  y.block(0,1.54,.074,2.21,.11,5.29,porcelain);
  y.block(0,1.125,4.27,1.84,.09,2.64,teak,wood);
  y.hatch(0,1.595,-2.09,.83,.54);
  y.hatch(0,1.595,.09,.87,.75);
  y.hatch(0,1.157,-4.36,.69,.74);
  y.block(0,1.664,2.07,1.15,.159,1.13,teak,wood);
  y.block(0,1.371,2.794,.97,.57,.165,watch,glass);
  y.spar([0,1.51,-1.13],[0,17.08,-1.13],.118,shell,metal,6,.062);
  y.spar([0,2.51,-1.035],[0,16.89,-1.035],.038,shell,paint);
  y.spar([0,2.47,-1.13],[-.82,2.46,5.31],.139,steel);
  y.spar([-.79,2.45,5.16],[0,1.14,5.63],.021,shell);
  y.spar([0,16.09,-1.13],[0,1.27,-6.84],.024,steel);
  y.spar([-.57,2.52,-1.39],[-1.53,1.41,2.04],.014,teak,matte);
  y.spar([0,1.31,-6.89],[0,1.49,-6.35],.09,steel);
  y.winch(0,1.27,-5.84,.76);
  y.railRing(.87,1.792,4.18,.263);
  y.spar([.87,1.09,4.14],[.87,1.792,4.14],.071,steel,metal,6);
  y.spar([.87,1.792,4.14],[.87,1.792,4.197],.071,steel,metal,6);
  y.crew(.87,1.177,4.604,orange,shell,.866);
  y.railRing(-1.51,1.458,4.56,.216,true);
  y.spar([-1.07,1.08,5.71],[-1.07,2.04,5.71],.027,steel);
  y.rails([-1.04,1.04,5.77],[1.04,1.04,5.77],.58,2);
  for(const s of [-1,1]){
    y.spar([0,15.28,-1.13],[s*1.94,1.09,1.2],.025,steel);
    y.spar([0,11.18,-1.13],[s*1.28,1.08,5.45],.028,steel);
    y.rails([s*1.97,1.1,-1.45],[s*1.69,1.09,4.03],.54,3);
    y.rails([s*1.97,1.1,-1.45],[s*.24,1.33,-6.61],.54,3);
    y.rails([s*1.69,1.09,4.03],[s*1.04,1.04,5.77],.58,1);
    y.spar([s*1.64,8.2,-1.13],[0,8.2,-1.13],.061,steel);
    y.block(s*1.614,8.237,-1.13,.119,.098,.096,s<0?0xff3514:0x2aff89,light);
    for(const z of [-2.09,-.72,.67,1.94])y.spar([s*1.242,1.084,z],[s*1.075,1.493,z],.052,shell);
    y.block(s*1.039,1.257,3.903,.652,.322,2.199,shell);
    y.block(s*1.039,1.453,3.903,.623,.072,2.161,teak,wood);
    y.winch(s*1.538,1.104,2.047);
    y.winch(s*1.546,1.099,3.392,.839);
  }
  // Two separately curved sails. Membrane tension falls toward the leech.
  for(const jib of [false,true]){
    function point(u,v){
      const high=jib?15.8:16.88,low=jib?1.95:2.59;
      const x=-(1-v)*((jib?.57:.82)*u+Math.sin(u*Math.PI)*(.73+.22*Math.sin(v*4)));
      const z=jib?-1.24-(1-v)*(5.34-5.19*u):-1.035+(1-v)*6.315*u;
      return [x,low+v*(high-low)+(jib?.57*u*(1-v):0),z];
    }
    y.sail(point,jib?0xf5e5c5:0xfdfbf0);
  }
}

function tug(y){
  y.hull(0,[[-13.4,.24,3.6],[-12.6,2.63,3.35],[-10.4,4.29,2.92],[-7,5.04,2.75],
    [5.86,5.16,2.6],[10.1,4.87,2.51],[12.6,3.44,2.47],[13.38,1.4,2.45]],navy,rubber,0x766157);
  y.loft([[0,2.63,7.97,-7.53,5.98,1.45],[0,6.31,7.28,-6.99,5.73,.82]],shell);
  y.block(0,6.33,-1.03,8.05,.41,13.47,orange);
  y.loft([[0,6.48,6.69,-6.51,2.45,1.06],[0,7.53,6.73,-6.65,2.48,1.06]],porcelain);
  y.loft([[0,7.52,6.75,-6.67,2.49,1.05],[0,9.49,7.13,-7.17,2.91,1.05]],watch,glass);
  y.loft([[0,9.49,7.37,-7.43,3.09,.95],[0,9.79,7.37,-7.43,3.09,.95]],shell);
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const z=-6.31+2.56*i;
      y.spar([s*5.28,1.03,z],[s*5.28,2.81,z],.49,rubber,paint,7);
      y.block(s*3.76,4.89,-5.71+i*2.01,.14,.98,.91,watch,glass);
    }
    for(let i=0;i<5;i++){
      const z=-5.15+i*1.62;
      y.spar([s*3.41,7.47,z],[s*3.62,9.53,z],.104,shell);
    }
    const stack=s*2.72;
    y.spar([stack,6.41,4.37],[stack,10.03,5.1],.89,orange,paint,8);
    y.spar([stack,10.03,5.1],[stack,10.42,5.17],.89,rubber,paint,8);
    y.rails([s*4.72,2.7,-7.37],[s*4.72,2.64,8.56],1.14,6);
    y.spar([s*1.5,2.54,9.42],[s*1.5,4.06,9.42],.46,gunmetal,metal,6);
    y.spar([s*3.67,2.61,-10.4],[0,2.95,-13.41],.74,rubber,paint,8);
    y.winch(s*2.71,2.88,-9.16,2.38);
    y.winch(s*3.81,2.54,9.45,1.62);
    y.railRing(s*4.79,3.242,4.19,.367,true);
    y.rails([s*3.77,6.53,-5.45],[s*3.77,6.53,4.39],1.1,6);
    y.spar([s*2.82,9.78,-2.15],[s*2.82,11.96,-2.15],.041,steel);
    y.block(s*3.68,9.62,-3.31,.189,.171,.23,s<0?0xff3514:0x2aff89,light);
    y.hatch(s*1.72,9.79,.47,1.36,1.04);
    for(let z=1.16;z<3.49;z+=.236)y.block(s*3.884,3.682,z,.137,.692,.092,gunmetal,matte);
  }
  for(const x of [-2.31,-1.155,0,1.155,2.31])y.spar([x,7.49,-6.71],[x,9.53,-7.21],.095,shell);
  y.spar([-2.03,4.06,9.42],[2.03,4.06,9.42],.48,gunmetal,metal,6);
  y.block(0,4.201,-7.434,1.614,2.87,.32,steel,metal);
  y.block(0,4.23,-7.607,1.328,2.634,.056,shell);
  y.block(0,4.864,-7.644,.884,.881,.046,watch,glass);
  y.block(.49,3.93,-7.655,.191,.057,.076,alloy,metal);
  for(const x of [-1.773,1.773]){
    y.spar([x,3.038,-7.573],[x,4.043,-7.445],.039,steel);
    y.spar([x,4.043,-7.445],[x,4.043,-7.198],.039,steel);
    y.spar([x,3.038,-7.573],[x,3.038,-7.213],.039,steel);
    y.spar([x,4.814,-7.267],[x,4.814,-7.429],.394,steel,metal,9);
    y.spar([x,4.814,-7.431],[x,4.814,-7.447],.332,watch,glass,9);
  }
  y.radar(0,9.85,-1.64,1.83);
}

export function makeGeometry(type){
  const yard=new Yard();
  if(type==='ferry')catamaran(yard);
  else if(type==='sail')sloop(yard);
  else if(type==='tug')tug(yard);
  else launch(yard,type==='patrol');
  return yard.finishMesh();
}
