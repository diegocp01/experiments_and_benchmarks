import * as T from 'three';
import {batch,contact,rectangle,seeded,tone,tau,V} from './kit.js';

const peach=0xe0c4a1,ivory=0xeae0d0,stone=0xdecfb9,auburn=0x4a3829,bronze=0x7a6050;
const pitch=3.47;
const awningColors=[0x526a66,0xc58873,0x536076,0xab784d,0x9a4e38];

function shade(b,x,y,z,w,drop,color,rand) {
  const bands=Math.ceil(w/.16),d=.96+rand()*.31, length=Math.hypot(drop,d);
  const angle=-Math.atan2(drop,d);
  for(let j=0;j<bands;j++){
    const a=x-w*.5+(j+.5)*(w/bands),col=tone(j%2?color:0xf8ecda,.86+.10*rand());
    b.box('stucco',col,a,y-drop*.5,z-d*.5,w/bands+.001,.032,length,[angle,0,0]);
    b.box('stucco',col,a,y-drop-.087,z-d,w/bands+.001,.174,.024);
  }
  b.rod('metal',0xb8aea0,[x-w*.5,y-drop,z-d],[x+w*.5,y-drop,z-d],.027);
  for(const a of [x-w*.49,x+w*.49])b.rod('metal',0xbeafa0,[a,y-drop-.81,z],[a,y-drop,z-d],.02);
}

export function buildArchitecture(mats,root){
  const b=batch('Résidence du Port · structure',mats),rand=seeded(1317);
  const skin=batch('Shutters & terraces',mats);
  const levels=Array.from({length:11},(_,i)=>i-4),planters=[];
  // Leave the viewing apartment open, down to its rear wall.
  b.box('stucco',peach,0,4.31,13.60,22.48,38.46,6.15);
  b.box('stucco',peach,0,-7.54,7.335,22.48,14.50,6.36);
  b.box('stucco',peach,0,13.52,7.335,22.48,20.05,6.36);
  b.box('stucco',stone,0,-14.28,2.37,22.4,1.24,3.84);
  for(const i of levels){
    const y=pitch*i, main=i===0, z=main?-.10:.0;
    const front=i===1?.02:z;
    b.box('stucco',ivory,0,y-.133,(16.78+front)/2,22.75,.26,16.78-front);
    b.box('stucco',tone(stone,.78),0,y-.119,front-.014,22.77,.082,.039);
    b.box('paint',bronze,0,y-.215,front-.011,22.76,.019,.026);
    for(const side of [-1,1]){
      for(let j=0;j<4;j++){
        const x=side*11.26,zw=6.47+j*2.73;
        b.box('mirror',tone(0x3a5156,.58+rand()*.51),x,y+1.66,zw,.045,2.56,1.77);
        b.box('stucco',ivory,x,y+.365,zw,.24,.14,1.99);
        b.box('metal',bronze,x+side*.041,y+1.66,zw,.07,2.56,.048);
        for(const s of [-1,1])skin.box('stucco',stone,x,y+1.66,zw+s*.942,.20,2.56,.11);
      }
      b.box('stucco',stone,side*11.11,y+1.61,4.44,.47,3.22,.96);
      for(const zx of [.64,2.21,3.8])skin.box('metal',0xc1bdac,side*11.25,y+.564,zx,.054,1.10,.053);
      skin.box('mirror',0x536870,side*11.25,y+.56,2.1,.024,.93,4.16);
      b.box('paint',ivory,side*11.25,y+1.085,2.12,.11,.08,4.19);
    }
    if(main)continue;
    const balconyColor=awningColors[(i+4)%awningColors.length];
    for(let j=0;j<8;j++){
      const x=(j-3.5)*2.72;
      b.box('mirror',tone(0x435a61,.32+rand()*.78),x,y+1.511,4.14,2.48,2.94,.084);
      b.box('stucco',peach,x-1.35,y+1.58,4.07,.21,3.17,.24);
      b.box('metal',auburn,x,y+1.49,4.08,.06,2.91,.125);
      b.box('paint',tone(0xccbab1,.56+rand()*.44),x,y+2.91,4.0,2.54,.27,.21);
      if(i<6&&rand()<.62)shade(skin,x,y+2.96,4.0,2.57,.37+rand()*.71,balconyColor,rand);
      if(i<6){
        skin.box('wood',tone(0xc29d7a,.65+.19*rand()),x,y+3.188,2.24,2.713,.025,3.62,0,'timber');
        skin.cyl('metal',0x372f23,x,y+3.16,1.81,.071,.026,.073,0,8);
        skin.cyl('glow',0xe9b288,x,y+3.145,1.81,.05,.01,.05,0,8);
      }
      if(rand()<.47){
        const xx=x-.84+rand();
        planters.push({x:xx,y});
        skin.box('stucco',rand()<.65?ivory:0xbc7e50,xx,y+.242,.53,1.08,.48,.50);
        for(let j=0;j<7;j++){
          const xf=xx+.89*(rand()-.5),yf=y+.48+rand()*.31;
          skin.ball('stucco',tone(rand()<.73?0x617034:0x9b2148,.4+rand()*.84),xf,yf,.5,.192,.194,.226,0,5);
        }
      }
    }
    skin.box('ghost',0x9cbbbf,0,y+.55,.082,22.4,.96,.017);
    b.box('paint',ivory,0,y+1.06,.09,22.64,.087,.091);
    b.box('metal',0x98998a,0,y+.09,.10,22.56,.052,.056);
    for(let j=-14;j<=14;j++)skin.box('metal',0xbbbab2,j*.8,y+.555,.097,.031,1.04,.038);
  }
  // Base arcade, fluted piers, continuous roof cornice.
  for(let i=-4;i<=4;i++){
    const x=i*2.67;
    b.box('stucco',peach,x,-12.23,1.55,.57,4.43,1.44);
    b.box('stucco',stone,x,-10.93,1.55,.74,.31,1.65);
    b.box('stucco',ivory,x,-11.12,1.55,.69,.09,1.56);
    b.box('stucco',ivory,x,-13.42,1.55,.83,.55,1.65);
  }
  b.box('stucco',peach,0,23.44,8.47,22.64,.71,16.49);
  b.box('stucco',ivory,0,23.73,8.41,22.82,.16,16.82);
  b.box('stucco',stone,0,23.94,8.41,22.54,.26,16.57);
  for(let j=-2;j<=2;j++){
    const x=j*4.41;
    b.box('mirror',0x36464e,x,4.06,16.69,3.14,36.09,.04);
    for(let i=-3;i<=6;i++)b.box('stucco',ivory,x,i*pitch,16.71,3.23,.58,.08);
  }
  const structure=b.finish(root),balconies=skin.finish(root);
  return {structure,balconies,planters,pitch};
}

export function railing(mats,root) {
  const b=batch('316L rail · laminated glass',mats);
  // The salon steps out above the promenade in a shallow, faceted bow.
  // The long diagonal lights share a viewing axis with the harbour.
  const edge=[[-11.24,0],[-1.268,0],[-.814,.145],[-.512,.004],[.689,-.555],
    [.996,-.614],[1.283,-.568],[2.771,-.077],[3.237,0],[11.24,0]];
  const H=1.148;
  const points=edge.map(([x,z])=>V(x,H,z));
  function span(a,c,panelCount){
    const width=a.distanceTo(c),angle=Math.atan2(a.z-c.z,c.x-a.x);
    const panel=width/panelCount;
    const mid=a.clone().lerp(c,.5);
    b.at(mid.x,0,mid.z,angle,()=>{
      b.box('metal',0x90918b,0,.035,.0,width,.068,.063);
      b.box('paint',0x262a29,0,.072,.0,width,.012,.026);
      b.box('inox',0xc5c1b4,0,.024,.038,width,.043,.014);
      b.box('paint',0x30332f,0,H-.018,.0,width,.008,.020);
      for(let j=0;j<panelCount;j++){
        const x=panel*(j+.5)-width*.5;
        rectangle(b,'rail',0xbae1dc,x,H*.5+.02,0,panel-.007,H-.078);
        for(const side of [-1,1]){
          const cut=x+side*(panel*.5-.005);
          b.box('ghost',0x95c5b5,cut,H*.5+.02,0,.0032,H-.078,.016);
          b.box('ghost',0x649684,cut+side*.001,H*.5+.02,-.0009,.0013,H-.078,.013);
          if(panel<.36&&side>0)continue;
          const anchor=x+side*(panel*.5-Math.min(.13,panel*.25));
          for(const y of [.143,.262]){
            b.cyl('inox',0xd3d4cc,anchor,y,.003,.021,.057,.021,[Math.PI/2,0,0],14);
            b.cyl('metal',0x555152,anchor,y,.032,.005,.003,.005,[Math.PI/2,0,0],6);
          }
          b.round('metal',0x84847e,anchor,.151,-.031,.039,.284,.047,.006);
        }
        if(j>0&&j%2===1){
          b.box('inox',0xb2b7ba,x-panel*.5,H*.5,-.016,.026,H-.019,.039);
          b.box('paint',0x292c29,x-panel*.5,.025,-.01,.039,.016,.065);
        }
      }
    });
  }
  function segment(a,c,r=.0177,n=56){
    b.rod('inox',0xd0d1cd,a.toArray(),c.toArray(),r,r,n);
  }
  let last=points[0];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],p=points[i],q=points[i+1];
    span(a,p,Math.ceil(a.distanceTo(p)/1.628));
    if(!q){segment(last,p);break}
    const start=p.clone().lerp(a,.048/a.distanceTo(p));
    const end=p.clone().lerp(q,.048/q.distanceTo(p));
    segment(last,start);
    const bend=new T.QuadraticBezierCurve3(start,p,end);
    b.add(new T.TubeGeometry(bend,7,.0177,40,false),'inox',0xd0d1cd);
    last=end;
    if(i===3||i===6){
      const axis=q.clone().sub(p).normalize();
      const center=p.clone().addScaledVector(axis,.072);
      segment(center.clone().addScaledVector(axis,-.0033),center.clone().addScaledVector(axis,.0033),.01835,40);
    }
  }
  // Real stone underneath the outward panels. Only this floor projects from
  // the slab, leaving the rail, its fasteners and the marble return visible.
  const front=[[-.562,-.052],[-.461,-.083],[.677,-.621],[.996,-.684],
    [1.303,-.638],[2.792,-.15],[3.28,-.098]];
  const outline=new T.Shape();
  outline.moveTo(front[0][0],.019);
  for(const [x,z] of front)outline.lineTo(x,-z);
  outline.lineTo(front.at(-1)[0],.019);outline.closePath();
  const slab=new T.ExtrudeGeometry(outline,{depth:.221,bevelEnabled:false}).rotateX(-Math.PI/2);
  const tile=new T.ExtrudeGeometry(outline,{depth:.031,bevelEnabled:false}).rotateX(-Math.PI/2);
  b.add(slab,'stucco',ivory,0,-.255,0);
  b.add(tile,'stone',0xfbf6ed,0,-.029,0,1,1,1,0,'floor');
  for(let i=1;i<front.length;i++){
    const [x,z]=front[i-1],[u,v]=front[i];
    const len=Math.hypot(x-u,z-v);
    b.box('paint',bronze,(x+u)*.5,-.205,(z+v)*.5,len+.002,.019,.022,Math.atan2(z-v,u-x));
  }
  const guard=b.finish(root);
  for(const m of guard.children)if(m.name.endsWith(' / inox'))m.receiveShadow=false;
  return guard;
}

export function salon(mats,root) {
  const b=batch('Pietra, ottone & walnut',mats);
  // Slab at -.003; mineral grout between individually laid 90cm tiles.
  b.box('stucco',0x8a8474,0,-.002,5.20,22.64,.002,10.53);
  const rnd=seeded(98);
  for(let j=-12;j<=12;j++)for(let i=0;i<11;i++){
    const z=(i+.5)*.954-.053;
    b.box('floor',tone(0xfffcf5,(.945+.055*rnd())*(1-.48*Math.min(1,z/7))),
      j*.9,.0006,z,.898,.003,.952,0,'floor');
  }
  for(const side of [-1,1]){
    b.box('stucco',0xbeb099,side*11.02,1.61,7.29,.32,3.22,6.54);
    b.box('wood',0xae8d68,side*10.80,1.625,7.41,.16,3.23,6.62,0,'timber');
    b.box('stucco',ivory,side*6.74,1.598,3.60,.314,3.187,1.02);
    b.box('wood',0xbd9982,side*6.74,1.598,3.066,.322,3.187,.064,0,'timber');
    for(let i=-3;i<=3;i++)b.box('metal',0x6d5743,side*6.74+.047*i,1.598,3.03,.007,3.187,.013);
    for(let j=0;j<2;j++){
      const x=side*(5.68-j*2.12);
      b.box('ghost',0x879899,x,1.53,4.405,2.03,3.006,.02);
      for(const edge of [-1,1]){
        b.box('metal',auburn,x+edge*1.034,1.54,4.405,.054,3.077,.122);
        b.box('metal',bronze,x,1.54+edge*1.496,4.405,2.02,.058,.122);
      }
      b.box('gold',0xe8ca87,x-side*.99,1.16,4.315,.018,.39,.027);
      b.box('metal',auburn,x-side*.99,1.16,4.286,.029,.418,.035);
    }
    b.box('mirror',0x32404a,side*8.78,1.563,4.285,3.76,3.026,.066);
  }
  b.box('paint',tone(0xe9d5b5,.36),0,1.61,10.44,21.47,3.22,.16);
  b.box('wood',0xc59b82,0,1.53,9.62,5.77,3.07,.24,0,'timber');
  b.box('metal',0x8e6a40,0,1.53,9.483,5.83,3.07,.036);
  b.box('stone',0xab9a89,0,1.54,9.421,5.009,2.965,.136);
  for(const side of [-1,1]){
    for(let i=0;i<13;i++){
      const x=side*(2.58+i*.07);
      b.box('wood',tone(0xd4ba99,.66+.16*rnd()),x,1.552,9.376,.044,3.086,.098,0,'timber');
    }
    b.box('glow',0xffaf60,side*2.528,1.545,9.387,.012,2.78,.036);
  }
  b.box('stucco',0x9f8e77,0,3.134,7.54,21.4,.102,6.07);
  b.box('wood',0xcfa982,0,3.165,2.205,22.53,.085,4.29,0,'timber');
  for(let i=0;i<31;i++)b.box('wood',tone(0xdac1a0,.64+.27*rnd()),0,3.117,.18+i*.132,22.42,.04,.119);
  for(const z of [1.26,3.27,6.15,8.95])for(let i=-4;i<=4;i++){
    const x=i*2.29,y=z<4?3.087:3.075;
    b.cyl('metal',0x3a3531,x,y,z,.074,.014,.077,0,14);
    b.cyl('glow',0xffcc80,x,y-.009,z,.048,.008,.048,0,14);
  }
  b.box('paint',0x6b5947,0,3.076,4.416,21.7,.24,.32);
  b.box('gold',0xb0a68e,0,.007,4.40,21.71,.012,.25);
  for(const z of [4.33,4.414,4.49])b.box('metal',0x39332f,0,.015,z,21.71,.014,.018);
  for(const x of [-1.76,1.76])b.box('metal',bronze,x,.006,2.21,.009,.006,4.331);
  for(const z of [.216,4.219])b.box('metal',bronze,0,.005,z,22.31,.003,.010);
  return b.finish(root);
}

export function windowLinen(mats,root) {
  // Differentiate the same wave used to move each panel so there is no need
  // to stream new positions and normals from the CPU each frame.
  mats.voile.customProgramCacheKey=()=>'suite-linen-1';
  mats.voile.onBeforeCompile=shader=>{
    shader.uniforms.breeze=mats.breeze;
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`
      #include <common>
      attribute float panel;
      uniform float breeze;
    `).replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      float t=uv.x, u=1.-uv.y, a=sqrt(u);
      vec2 phase=vec2(breeze*1.44+t*2.68-u*2.8+panel*1.3,breeze*2.18-u*5.+t*7.5);
      vec2 amplitude=vec2(.33,.14),c=amplitude*cos(phase);
      float wave=.5+dot(amplitude,sin(phase));
      vec3 offset=vec3(panel*.23*u*u,.088*u*u*u,-.278*u*a);
      float warp=15.*t+u*2.,b=.38*cos(warp);
      float dp=.085*cos(81.6814*t+.38*sin(warp));
      float dq=.066*cos(12.*t-u*5.);
      vec3 dt=vec3(2.49*panel*(1.+.22*u*u),0.,dp*(81.6814+15.*b)+dq*12.);
      vec3 du=vec3((t-.5)*2.49*panel*.44*u,-2.96,dp*2.*b-dq*5.);
      dt+=offset*dot(c,vec2(2.68,7.5));
      du+=offset*dot(c,vec2(-2.8,-5.))+wave*vec3(panel*.46*u,.264*u*u,-.417*a);
      objectNormal=normalize(cross(du,dt));
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed+=offset*wave;
    `);
  };
  for(const side of [-1,1]){
    const w=2.49, n=116, m=20;
    const geo=new T.PlaneGeometry(w,2.99,n,m);
    const a=geo.getAttribute('position');
    const colors=[];
    for(let i=0;i<a.count;i++){
      const t=i%(n+1)/n,u=Math.floor(i/(n+1))/m;
      const wave=Math.sin(tau*13*t+.38*Math.sin(15*t+u*2));
      const f=.76+.15*wave-.1*(1-u)**4;
      colors.push(f,f*.932,f*.84);
      a.setXYZ(i,(t-.5)*w*side*(1+.22*u*u),1.51-u*2.96,.085*wave+.066*Math.sin(12*t-u*5));
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setAttribute('panel',new T.BufferAttribute(new Float32Array(a.count).fill(side),1));
    geo.computeBoundingSphere();geo.boundingSphere.radius+=.39;
    const curtain=new T.Mesh(geo,mats.voile);curtain.name='Linen · sea breeze';curtain.position.set(side*3.81,1.51,4.055);
    curtain.receiveShadow=true;curtain.renderOrder=4;root.add(curtain);
  }
}

export function tv(b,x,y,z,w,angle=0) {
  const h=w*9/16;
  b.at(x,y,z,angle,()=>{
    b.round('paint',0x141316,0,0,0,w+.048,h+.048,.055,.019);
    rectangle(b,'screen',0xffffff,0,.002,-.035,w,h,Math.PI);
    b.box('metal',0x55504b,0,-h*.5-.023,-.029,.093,.003,.003);
    b.box('glow',0x94cacf,w*.45,-h*.5-.012,-.031,.005,.004,.002);
  })
}
