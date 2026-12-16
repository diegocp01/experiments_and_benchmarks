import {elevation} from './range.js';
import {windTexture,breeze} from './field.js';
import {mist} from './atmosphere.js';
import * as T from 'three';
import {rng,canvasMap} from './math.js';

// The residential edge of the airfield. Surfaces are batched with baked dusk
// shading, leaving the moving shadow map entirely for the near field.
export function makePerimeter(land){
  const root=new T.Group();
  root.name='Residential edge and shelter belts';
  const random=rng(161031), r=(a,b)=>a+(b-a)*random(), pick=a=>a[Math.floor(random()*a.length)];
  const {sin,cos,PI}=Math, tau=PI*2;
  const trees=canvasMap(1536,1024,c=>{
    function stroke(x1,y1,x2,y2,w){
      c.lineWidth=w; c.strokeStyle='#342d29'; c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke();
    }
    // Crown clusters are laid down from shade to light with finer tufts
    // protruding from an irregular, forked silhouette.
    function crown(x,y,w,h,bright){
      for(let j=0;j<29;j++){
        const angle=random()*tau, radius=Math.sqrt(random());
        const a=x+cos(angle)*w*radius,b=y+sin(angle)*h*radius;
        let lum=bright*(.73-.45*sin(angle)*radius+.18*cos(angle)*radius)*r(.65,1.3);
        const sw=w*r(.18,.36),sh=h*r(.18,.42);
        for(let k=0;k<3;k++){
          const level=lum*(k===0?.58:k===1?.93:1.61);
          c.fillStyle='rgb('+Math.floor(74*level+15)+','+Math.floor(80*level+22)+','+Math.floor(40*level+21)+')';
          c.beginPath();
          for(let l=0;l<(k===0?3:11);l++){
            const dir=random()*tau, v=Math.sqrt(random());
            const ex=a+cos(dir)*v*sw, ey=b+sin(dir)*v*sh-k*sh*.27;
            const f=k===0?.79:k===1?r(.22,.53):r(.1,.26);
            c.moveTo(ex+sw*f,ey); c.ellipse(ex,ey,sw*f,sh*f,r(-.3,.3),0,tau);
          }
          c.fill();
        }
      }
    }
    for(let i=0;i<8;i++){
      c.save();c.translate(i%4*384,Math.floor(i/4)*512);
      c.beginPath(); c.rect(3,3,378,506); c.clip();
      const cedar=i>=5;
      const dx=r(-24,24);
      stroke(192,512,192+dx*.5,286,13);
      stroke(192+dx*.5,286,192+dx,cedar?48:114,6);
      for(let j=0;j<22;j++){
        let u=j/21;
        const y=cedar?388-u*347:328-u*251;
        const spread=cedar?101*(1-u)**.76:107*Math.sin(PI*(u*.78+.21))**.5;
        const x=192+dx*(1-y/512);
        for(let s of [-1,1]){
          let xx=x+s*spread*r(.29,1.04), yy=y+r(-16,18);
          let width=cedar?spread*.41+8:r(35,63),height=cedar?width*.74+9:r(29,58);
          stroke(x,y+31,xx,yy,cedar?2.8:4.7);
          crown(xx,yy,width,height,r(.72,1.21)*(.72+.32*u));
        }
      }
      c.restore();
    }
  });
  const facade=canvasMap(1536,768,c=>{
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    const fade=(x,y,w,h,from,to)=>{
      let g=c.createLinearGradient(x,y,x,y+h);g.addColorStop(0,from);g.addColorStop(1,to);rect(x,y,w,h,g);
    };
    for(let n=0;n<8;n++){
      c.save();c.translate(n%4*384,Math.floor(n/4)*384);
      c.beginPath();c.rect(0,0,384,384);c.clip();
      const wall=pick(['#c4b69f','#978a75','#b9ae9b','#b6aea7','#bab6ac','#d6bca0']);
      rect(0,0,384,384,wall);
      for(let i=0;i<384;i+=n%2?7:24){
        rect(0,i,384,1,'#261a1021');rect(0,i+1,384,1,'#ffedcf14');
      }
      rect(0,181,384,8,'#6a6055');rect(0,362,384,22,'#6f7069');
      for(let i=0;i<160;i++)fade(random()*384,random()*384,r(.5,8),r(11,58),'#3b2c1d15','#28131400');
      for(let floor=0;floor<2;floor++){
        const y=floor*184+53;
        for(let i=0;i<3;i++) {
          const x=19+i*119+((n%3)-1)*7;
          if(!floor&&i===2&&n%2===1)continue;
          if(floor&&i===0){
            rect(x+8,y-15,65,142,'#46352b');rect(x+16,y-10,46,76,'#735339');
            rect(x+32,y-10,5,76,'#3a2a22');rect(x+19,y+61,9,5,'#b7ae99');
            rect(x+4,y-25,74,11,'#302b26');
            continue;
          }
          let h=floor?84:99;
          const lit=random()<.38;
          rect(x-3,y-4,95,h+9,'#3b3632');
          for(let j=0;j<2;j++){
            let a=x+j*46;
            fade(a,y,42,h,lit?'#d59a58':'#514e50',lit?'#ffdb94':'#283238');
            for(let k=0;k<7;k++)rect(a+k*6,y,4,h,'#1e191215');
          }
          rect(x-7,y-11,105,8,'#473d36');
          if(!floor&&n%2===0) {
            rect(x-8,y+61,105,7,'#4a423c');
            for(let k=-6;k<100;k+=11)rect(x+k,y+63,3,48,'#403933');
          }
          fade(x-4,y-3,97,31,'#180f0d7e','#30160000');
        }
      }
      for(let i=0;i<2;i++){
        const x=i*358+8;
        rect(x,0,5,373,'#594b42');rect(x+1,0,2,373,'#a49580');
      }
      fade(0,0,384,80,'#2c211dd7','#42261500');
      fade(0,386,384,-72,'#2b2829d2','#20201b00');
      c.restore();
    }
  });
  const batch=()=>({p:[],c:[],i:[],uv:[]}), walls=batch(),green=batch(),lit=batch(),masonry=batch();
  const concrete=canvasMap(1024,128,c=>{
    c.fillStyle='#857f77'; c.fillRect(0,0,1024,128);
    for(let j=0;j<8;j++)for(let i=0;i<32;i++){
      c.fillStyle='rgba(230,220,205,'+r(.18,.33)+')';
      c.fillRect(i*32+1,j*16+1,31,15);
      if(j===1&&i%3===0){c.fillStyle='#45423c'; c.fillRect(i*32+6,20,19,6);}
    }
    for(let i=0;i<4800;i++){
      c.fillStyle=random()<.5?'#a49e8c44':'#312d2b22';
      c.fillRect(random()*1024,random()*128,r(.5,4),r(.5,4));
    }
    for(let i=0;i<290;i++){
      let h=r(4,89),g=c.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'#32291f46');g.addColorStop(1,'#29221c00');
      c.fillStyle=g;c.fillRect(random()*1024,0,r(1,13),h);
    }
  });
  const color=new T.Color();
  function quad(B,a,b,c,d,tint,light=1,slot=-1,base=.84){
    const k=B.p.length/3;
    B.p.push(...a,...b,...c,...d);
    B.i.push(k,k+1,k+2,k,k+2,k+3);
    color.set(tint).multiplyScalar(light);
    const low=[color.r*base,color.g*base,color.b*base];
    B.c.push(...low,...low,color.r,color.g,color.b,color.r,color.g,color.b);
    if(B===masonry)B.uv.push(0,0,1,0,1,1,0,1);
    else if(slot>=0){
      const u=slot%4/4,v=.5-Math.floor(slot/4)/2;
      B.uv.push(u+.002,v+.003,u+.248,v+.003,u+.248,v+.497,u+.002,v+.497);
    }
  }
  function ground(x,z,w,d,clr,y=.032){
    quad(lit,[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2],clr,1,-1,1);
  }
  function box(x,y,z,w,h,d,clr){
    const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],e=[x-w/2,y,z+d/2];
    const A=[a[0],y+h,a[2]],B=[b[0],y+h,b[2]],C=[c[0],y+h,c[2]],E=[e[0],y+h,e[2]];
    quad(lit,a,b,B,A,clr);quad(lit,b,c,C,B,clr,.46);quad(lit,c,e,E,C,clr,.39);quad(lit,e,a,A,E,clr,.86);quad(lit,A,B,C,E,clr,1.22);
  }
  function tree(x,z,h,w=h*r(.65,1.01),thick=false){
    const groundY=elevation(x,z);
    land.canopy(x,z,h,w,thick);
    const index=Math.floor(random()*8), a=random()*PI;
    const tint=pick([0xf2eee8,0xeee6c3,0xc7d3bf,0xbab293,0xe5cdb4,0xdedeca]);
    for(let i=0;i<2;i++){
      const dx=cos(a+i*PI/2)*w*.5,dz=sin(a+i*PI/2)*w*.5;
      const base=groundY-(thick?h*.28:.36);
      quad(green,[x-dx,base,z-dz],[x+dx,base,z+dz],[x+dx,h+groundY,z+dz],[x-dx,h+groundY,z-dz],tint,r(.68,1.14),index,.42);
    }
    if(w>3.5&&h>3.2&&Math.abs(x)<1100&&Math.abs(z)<560){
      const y=groundY+h*.617;
      // Angled branch canopies fill in the view straight down from the climb.
      const a=w*.365;
      quad(green,[x-a,y-.23*h,z-a],[x+a,y-.23*h,z-a],[x+a,y+.16*h,z+a],[x-a,y+.16*h,z+a],tint,.82,index,.69);
    }
  }
  // Broad gaps along the runway ends. Backdrop belts behind both sides of
  // the airfield overlap, so they still read as woodland when orbiting.
  for(let n=0;n<3;n++){
    for(let a=0;a<tau;a+=r(.006,.012)){
      const radius=523+158*n+72*sin(7*a+n)+55*sin(a*12+3*n)+r(-44,57);
      const x=cos(a)*radius,z=sin(a)*radius;
      if(z<95&&z>-377)continue;
      const h=18+6*sin(a*43+n)+4*sin(a*12)+r(-4,5);
      tree(x,z,h,h*.91,true);
    }
  }
  for(let j=0;j<3;j++)for(let x=-729;x<727;x+=r(3.2,8.4)){
    const z=242+83*j+23*sin(x*.041+j)+r(-13,14);
    const h=r(10,22)+3*sin(x*.19);
    tree(x,z,h,h*.93,true);
  }
  const detail=rng(19908);
  // Build three different roof silhouettes. This secondary random stream
  // only affects the detail pass, keeping the surveyed lots unchanged.
  function house(x,z){
    const w=r(6.7,11.5),d=r(6.2,9.1),level=detail(),h=r(5.62,7.43)*(level<.14?.72:level>.76?1.13:1),pitch=r(1.37,2.46);
    const kind=detail(),near=z<142&&x<368&&x>-484;
    land.structure(x,z,w,d,h+.55);
    const l=x-w/2,b=z-d/2;
    const roof=pick([0x484546,0x443e3a,0x424344,0x354046,0x705448,0x3a3b3f]);
    const shade=r(.67,1.09);
    const tint=[0xf7f5ef,0xdacfbe,0xafa7a1,0xbaa596,0xd4d2c7,0xeee9de][Math.floor(detail()*6)];
    ground(x,z,w+2,d+4,0x393331,.055);
    ground(x,z,13.5,19,0x56523e,.033);
    ground(x+1,z+2,w+2,d+6,0x393838,.045);
    const corners=[[l,0,b],[l+w,0,b],[l+w,0,b+d],[l,0,b+d]];
    for(let i=0;i<4;i++){
      const a=corners[i],e=corners[(i+1)%4];
      quad(walls,a,e,[e[0],h,e[2]],[a[0],h,a[2]],tint,shade*[1,.48,.42,.83][i],Math.floor(random()*8),.7);
    }
    const hip=random()>.32?Math.min(w,d)*.33:.06;
    const a=[l-.52,h,b-.57],e=[l+w+.52,h,b-.57],f=[l+w+.52,h,b+d+.57],g=[l-.52,h,b+d+.57];
    const A=[l+hip,h+pitch,z],B=[l+w-hip,h+pitch,z];
    if(kind<.171){
      // A shallow recessed roof, two perimeter upstands and a roof stair.
      box(x,h-.044,z,w+.29,.23,d+.28,0x575655);
      for(let side of [-1,1])box(x,h+.145,z+side*d*.5,w+.15,.26,.139,tint);
      box(x+w*.26,h+.17,z+.43,w*.31,1.41,2.5,0x89847b);
      box(x+w*.26,h+1.55,z+.43,w*.31+.22,.11,2.71,0x504a46);
      box(x-w*.25,h+.23,z-.44,1.03,.64,.75,0x9b968c);
    }else if(kind<.479){
      const front=[x,h+pitch,b-.56],rear=[x,h+pitch,b+d+.56];
      quad(lit,a,e,front,front,tint,.511);
      quad(lit,g,f,rear,rear,tint,.25);
      quad(lit,a,g,rear,front,roof,1.38);
      quad(lit,e,f,rear,front,roof,.62);
      box(x,h+pitch-.062,z,.211,.155,d+1.32,roof);
      if(near){
        box(x,h+.36,b-.62,.563,.432,.113,0x3b3836);
        box(x,h+.786,b-.632,.684,.062,.18,roof);
        for(let side of [-1,1]){
           const a0=[x,h+pitch+.07,b-.64],b0=[x+side*(w+.98)/2,h,b-.64];
           quad(lit,b0,a0,[x,h+pitch-.105,b-.64],[b0[0],h-.18,b-.64],roof,1.14);
        }
      }
    }else{
      quad(lit,a,e,B,A,roof,1.54);quad(lit,e,f,B,B,roof,.75);
      quad(lit,f,g,A,B,roof,.52);quad(lit,g,a,A,A,roof,1.08);
      box(x,h+pitch-.04,z,w-hip*2+.35,.17,.26,roof);
      if(near&&detail()<.48){
        const sheet=(u,v)=>[x+(u-.5)*w*.59,h+pitch*v+.094,b-.57+(d*.5+.57)*v];
        for(let k=0;k<5;k++)for(let j=0;j<2;j++){
          const u=.20*k,v=.092+j*.247;
          quad(lit,sheet(u,v),sheet(u+.191,v),sheet(u+.191,v+.236),sheet(u,v+.236),0x2b3743,.91,-1,.76);
        }
      }
    }
    const trim=kind<.17?0x646361:roof;
    box(x,h-.175,b-.521,w+1.12,.185,.152,trim);
    if(near){
       for(let side of [-1,1]){
          box(x+side*(w*.5-.085),.015,b-.126,.093,h-.012,.116,0x615b53);
          box(x+side*(w*.5-.085),h-.216,b-.284,.104,.123,.52,0x59534d);
       }
       if(detail()>.35){
          const reach=detail()<.46?w*.66:w*.338;
          const cy=h*.495,cx=x+.38*(w-reach);
          box(cx,cy-.21,b-.635,reach+.16,.211,1.445,0x4f4943);
          box(cx,cy+.91,b-1.27,reach+.15,.085,.103,0x4c4a48);
          box(cx,cy+.007,b-1.252,reach+.09,.46,.091,kind<.3?0x605d57:0x827668);
          for(let k=0;k<=6;k++)box(cx+reach*(k/6-.5),cy,b-1.281,.052,1,.067,0x373534);
          if(detail()<.38)box(cx+.344,cy+.484,b-.977,.802,.814,.164,0x958476);
       }
       if(detail()>.53){
          box(x-w*.305,h*.697,b-.249,1.078,.556,.462,0x96928a);
          box(x-w*.305,h*.697+.065,b-.488,.775,.422,.03,0x474747);
       }
       if(detail()<.33&&kind>=.171){
          const bX=x+w*.13;
          box(bX,h+pitch-.993,z+.224,.48,1.79,.56,0x63554b);
          box(bX,h+pitch+.754,z+.224,.64,.101,.729,0x403b38);
       }
    }
    if(random()<.27){
      const dx=x+w*.28;
      box(dx,h+.08,z,.06,pitch+1.94,.06,0x353233);
      box(dx,h+pitch+1.99,z,1.57,.046,.05,0x483e36);
    }
    if(random()<.43)box(x-w*.24,.04,b-.44,1.13,.77,.55,0x928b7d);
  }
  for(let j=0;j<5;j++){
    const z=87+j*34;
    ground(0,z,1435,6.5,0x474749,.062);
    for(let s of [-1,1])ground(0,z+s*2.9,1432,.115,0xbeb8ab,.074);
  }
  ground(0,66,1264,7,0x454447,.046);
  for(let s of [-1,1])ground(0,66+s*3.1,1264,.13,0xb3aea1,.055);
  for(let x=-681;x<687;x+=88)ground(x,143,5.1,163,0x484649,.053);
  for(let j=0;j<4;j++)for(let x=-689;x<709;x+=r(13.6,21.1)){
    const z=105+34*j+r(-3,3)+sin(x*.019+j)*2;
    if(random()<.72)house(x,z);
    else tree(x,z,r(6,14));
    tree(x+7.3,z-4,r(3,9));
    tree(x-6.2,z+5,r(4,9));
    if(random()<.29)tree(x+7.5,z-9,r(1.5,3),4,true);
  }
  // Distant apartment blocks rising above the roofline.
  for(let i=0;i<20;i++){
    const x=-674+i*70+r(-12,12), z=r(270,380),w=r(27,49),h=r(18,32);
    land.structure(x,z,w,15,h);
    box(x,0,z,w,h,15,0x817976);box(x-6,h,z,9,2.31,7,0x8c8278);
    ground(x,z,w+11,25,0x41413c);
    if(i%3!==2)box(x+w*.32,h,z,6,1.48,6,0x585857);
    for(let y=2;y<h-2;y+=3.22){
      const b=z-7.6;
      quad(lit,[x-w*.46,y,b],[x+w*.46,y,b],[x+w*.46,y+1.69,b],[x-w*.46,y+1.69,b],0x3e4142);
      for(let j=0;j<w/4;j++)if(random()<.27){
        const a=x-w*.44+j*3.5;
        quad(lit,[a,y,b-.1],[a+1.95,y,b-.1],[a+1.95,y+1.38,b-.1],[a,y+1.38,b-.1],0xffc789,1.04);
      }
    }
  }
  for(let x=-708;x<715;x+=r(5,12)){
    const z=83+1.1*sin(.1*x)+r(-.5,1.4);
    if(random()<.58)tree(x,z,r(5,11));
    tree(x+2,z,r(1.6,4.3),r(3.4,5.2),true);
  }
  // Power and telephone wires share concrete poles along the service road.
  const cables=[],loose=[];
  function wire(a,b,dip,n=10){
    let prev=a;
    for(let i=1;i<=n;i++){
      const u=i/n;
      let p=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u-4*dip*u*(1-u),a[2]+(b[2]-a[2])*u];
      cables.push(...prev,...p);
      const v=(i-1)/n;loose.push(4*v*(1-v),4*u*(1-u));prev=p;
    }
  }
  const streetLight=new T.Color(4.1,2.18,.64);
  for(let row=0;row<2;row++){
    let previous;
    for(let i=-12;i<=12;i++){
      const x=21+i*37.4+r(-1,1),z=71+row*63+1.15*sin(i*.76),h=11.6+r(-.51,.53);
      land.column(x,z,h,.14);
      box(x,0,z,.27,h,.27,0x58524d);
      box(x,h-.76,z,.14,.16,2.46,0x39373a);
      box(x,h-2.81,z,.24,.14,1.8,0x343139);
      box(x,.9,z,.288,1.15,.284,0x373335);
      for(let k=0;k<3;k++) box(x,1.06+k*.35,z,.293,.155,.29,0xba8e3c);
      if(i%3===1||i%3===-1){
        box(x+.32,h-3.67,z,.57,1.17,.69,0x575551);
        box(x+.32,h-2.62,z,.68,.12,.82,0x343433);
      }
      const ends=[];
      for(let [dz,dy] of [[-1.09,-.42],[.92,-.42],[0,.12],[.52,-2.53],[-.71,-2.62],[-.21,-3.64]]){
        box(x,h+dy-.27,z+dz,.13,.27,.13,0x655e51);
        ends.push([x,h+dy,z+dz]);
      }
      if(previous)ends.forEach((p,j)=>wire(previous[j],p,[.97,.94,1,1.41,1.42,1.05][j]));
      if(i%2===0){
        box(x,6.31,z-.84,.12,.13,1.81,0x4e4841);
        box(x,6.25,z-1.74,.51,.22,.98,0x4a4642);
        box(x,6.19,z-2.28,.42,.14,.15,streetLight);
        wire(ends[5],[x+4.3,6.1,z+22],1.67);
      }
      previous=ends;
    }
  }
  // Masonry walls and hedges break up the strip between green lots.
  for(let i=-16;i<17;i++){
    const x=i*19.4,z=75+.55*sin(x*.025);
    box(x,0,z,15.63,1.66,.31,0x736e64);
    quad(masonry,[x-7.81,0,z-.164],[x+7.81,0,z-.164],[x+7.81,1.66,z-.164],[x-7.81,1.66,z-.164],0xffffff,.77,-1,.43);
    box(x,1.66,z,15.89,.13,.45,0x514c45);
    for(let k=-3;k<=3;k++)box(x+k*2.49,0,z,.25,1.72,.41,0x656158);
    for(let k=0;k<7;k++)tree(x+r(-8.6,8.6),z+r(2.3,3.8),r(1.98,3.73),r(2.18,3.92),true);
    for(let k=0;k<7;k++)tree(x+r(-7.8,7.8),z-.5,r(.17,.64),r(.61,1.34),true);
    ground(x,z,16,1.6,0x3a3931,.061);
  }
  // Discontinuous windbreaks, small farm buildings and an orchard beyond the end markers.
  for(let j=0;j<4;j++){
    const lim=j<2?987:1292;
    for(let x=-1310;x<lim;x+=r(2.65,7.1)){
      const z=j<2?-374-j*88-15*sin(x*.03)+r(-9,8):475+j*56+r(-35,41);
      if(sin(.016*x+j*.5)+.71*sin(x*.065)+.25*r(-1,1)<-.52)continue;
      tree(x,z,j<2?r(5,14):r(11,21),r(4,12),true);
      if(random()<.52)tree(x+2,z+r(2,6),r(3,7),r(3.4,7.7),true);
    }
  }
  for(let i=0;i<218;i++){
    const u=r(0,tau),k=r(1.05,1.74);
    const X=Math.cos(u)*1390*k-116,Z=Math.sin(u)*785*k;
    if(elevation(X,Z)>208||random()<.31)continue;
    for(let n=0;n<r(10,29);n++){
       const dx=r(-112,112),dz=r(-25,25)+.5*dx;
       tree(X+dx,Z+dz,r(6.1,16.2),r(6.8,15.8),true);
    }
  }
  for(let i=0;i<10;i++){
    const edge=132+i*83;
    for(let z=-41;z<59;z+=r(2.3,4.2)){
      if(i<2||random()<.18||Math.abs(z-17)<3.)continue;
      const h=r(.88,2.4)+(random()<.14?r(4.1,7.9):0);
      tree(edge+r(-1,1),z,h,h*.64+1.32,true);
    }
    if(i>=2&&i%3===2){
      for(let j=0;j<9;j++)for(let k=0;k<15;k++){
        const x=edge+7.5+j*7.5+r(-.6,.6),z=-35+k*5.9+r(-.35,.35);
        tree(x,z,r(2.2,3.9),r(3.5,4.75),true);
      }
    }
    if(i===3||i===6||i===9){
      let X=edge+37,Z=-24;
      ground(X,Z,57,34,0x6e6b60,.068);
      ground(X+7,Z-13,7,24,0x716d69,.063);
      for(let [x,z,w,d,h] of [[X-6,Z,29,15,5.85],[X+16,Z+1,13,17,3.93]]){
        land.structure(x,z,w,d,h);
        box(x,.0,z,w,h,d,0x8c8979);
        box(x,h,z,w+.9,.415,d+1,0x3b3e40);
        for(let a=-1;a<2;a++)box(x+a*w*.29,h*.37,z+d*.5+.02,w*.234,h*.72,.21,0x353834);
        for(let a=0;a<4;a++)box(x,h+.24,z-5+a*3,w*.93,.27,.73,0x485365);
      }
      for(let a=0;a<14;a++)tree(X+r(-32,32),Z+19+r(-2,2),r(3.,8.9),r(3.,7.9),true);
    }
  }
  for(let x=166;x<1047;x+=r(3.6,8.4)){
    if(random()<.82)tree(x,57+r(-1.55,1.55),r(1.6,5.3),r(3.4,6.5),true);
    if(random()<.24)tree(x,-55+r(-1.,2.),r(2.7,8.5),r(2.4,6.),true);
  }
  for(let x=718;x<1078;x+=r(14.7,20.5)){
    for(let j=0;j<3;j++){
      const z=102+34*j;
      if(x>922&&j===1)continue;
      if(random()<.6)house(x,z);else tree(x,z,r(5,14));
      tree(x+6,z+r(-7,7),r(3,9));
    }
  }
  // A pinned line has its greatest excursion midway between poles.
  const wind={flowField:{value:windTexture()},simTime:{value:0},airTime:{value:0}};
  function sway(mat,cable){
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,wind);
      s.vertexShader=breeze+(cable?'attribute float sag;\n':'')+s.vertexShader;
      s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 gust=localWind(position.xz);
        float q=sin(airTime*2.39+position.x*.114+position.z*.06);
        ${cable?`
          transformed.xz+=sag*(.009+.009*q+.0031*sin(17.1*simTime))*gust.xy;
          transformed.y+=sag*(.013*q+.043*gust.z*sin(9.8*simTime+position.x*.078));
        `:`
          float sway=min(1.,max(0.,position.y*.063));
          transformed.xz+=(.017*q+.0063*sin(7.61*airTime+position.y+position.x*.16))*sway*gust.xy;
        `}
      `);
    };
  }
  root.userData.update=(t,wall)=>{wind.simTime.value=t;wind.airTime.value=wall};
  for(let [B,map] of [[lit,null],[walls,facade],[green,trees],[masonry,concrete]]){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(B.p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(B.c,3));
    if(map)geo.setAttribute('uv',new T.Float32BufferAttribute(B.uv,2));
    geo.setIndex(B.i);
    const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map,alphaTest:B===green?.29:0});
    if(B===green)sway(mat,false);
    root.add(new T.Mesh(geo,mist(mat)));
  }
  const wires=new T.BufferGeometry();
  wires.setAttribute('position',new T.Float32BufferAttribute(cables,3));
  wires.setAttribute('sag',new T.Float32BufferAttribute(loose,1));
  const insulated=new T.LineBasicMaterial({color:0x302b2c,opacity:.63,transparent:true,depthWrite:false});
  sway(insulated,true);
  root.add(new T.LineSegments(wires,insulated));
  return root;
}
