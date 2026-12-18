// Greyscale cutouts in the art array. The main axis of each spray runs from
// y=0 at the branch collar to y=1 at the bud. Geometry supplies the droop,
// two lateral fans and a more upright crest, independent of the viewer.
import {TAU,PI,cos,sin,tint,random,mix,unit} from './math.js';
import {M,C} from './mesh.js';

export function foliage(c,kind){
 c.clearRect(0,0,512,512);
 const r=random(9531+791*kind);
 const grey=k=>'rgb('+[k|0,k|0,k|0]+')';
 function line(x,y,a,b,width,tone){
  c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=grey(tone);c.lineWidth=width;c.stroke();
 }
 if(kind<3){
  // Branchlets are drawn tip-last, including patches of bare older wood.
  function shoot(x,y,a,len,radius,level){
   const n=level===2?14:level===1?7:8;
   const bend=r(-.317,.317),tint=r(112,167);
   for(let i=0;i<n;i++){
    const u=i/n,w=radius*(1.-.74*u);
    const angle=a+bend*u+r(-.072,.071),h=len/n;
    const X=x+sin(angle)*h,Y=y-cos(angle)*h;
    line(x,y,X,Y,w,level===2?61:level===1?97:tint);
    if(level>0&&u>(level===2?.054:.023)){
     for(let sign of [1,-1]){
      if(r()<(kind===2?.264:.106)&&u<.82)continue;
      const fan=level===2?.514:.509;
      let reach=len*fan*(1.-.74*u)*r(.63,1.071);
      let ba=angle+sign*r(.631,1.27)*(1.-u*.348);
      if(level===2&&kind===1)ba+=sign*.203;
      shoot(X,Y,ba,reach,w*(level===2?.473:.536),level-1);
     }
    }else if(level===0){
     const d=(11.05+4.17*u)*r(.71,1.25);
     for(let sign of [1,-1]){
      let b=angle+r(.378,1.318)*sign;
      line(x,y,x+sin(b)*d,y-cos(b)*d,r(.814,2.08),tint+u*54+r(-32,40));
     }
    }
    x=X;y=Y;
   }
  }
  shoot(256,510,0,436,11,2);
  if(kind===1)shoot(256,399,-.226,292,4.1,2);
  return;
 }
 const seed=kind===3;
 // Smaller plants are drawn as clumps, so the seeds can be thinner than
 // a display pixel while the outline of the whole ear stays continuous.
 if(seed){
  for(let i=0;i<39;i++){
   // Sow along the entire curve. Keep a margin on both sides for mipmaps.
   let x=r(28,484),y=516,h=r(155,393),dx=r(Math.max(-141,26-x),Math.min(137,483-x));
   const X=x+dx,Y=y-h,tone=r(122,196);
   c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.164,y-h*.71,X,Y);c.strokeStyle=grey(tone);c.lineWidth=r(1.38,2.64);c.stroke();
   if(i%4===1){
    for(let j=0;j<9;j++){
     let f=j/9,u=X+dx*.076*f,v=Y-51*f;
     line(u,v,u+dx*.01,v-9,1.66,tone);
     const L=r(11,23),s=j%2?1:-1;
     line(u,v,u+s*7,v-L,r(2.3,4.1),tone+r(21,65));
     line(u+s*6,v-L*.8,u+s*12,v-L-19,.87,tone+40);
    }
   }
   for(let k=0;k<3;k++){
    let l=r(83,232),a=r(Math.max(-.86,(16-x)/l),Math.min(.86,(496-x)/l)),b=r(-1,1);
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+31*a,y-l*.82,x+l*a,y-.86*l+55*b);
    c.quadraticCurveTo(x+29*a+6,y-l*.81,x+5,y+5);c.fillStyle=grey(tone+r(-27,47));c.fill();
   }
  }
 }else{
  for(let m=0;m<6;m++){
   c.save();const x=r(78,427),l=r(164,467),stride=l/15;
   c.translate(x,514);c.rotate(r(Math.max(-.791,(43-x)/l),Math.min(.791,(467-x)/l)));
   line(0,0,0,-l,3.46,137);
   for(let j=1;j<=15;j++){
    let v=j/15;
    for(let s of [1,-1]){
     const dx=r(34,69)*s*(1.-v*.873),y=-stride*j;
     c.beginPath();c.moveTo(0,y+3);c.bezierCurveTo(dx*.45,y-24,dx*.77,y-12,dx,y-r(23,39));
     c.bezierCurveTo(dx*.87,y-9,dx*.46,y+11,0,y+3);
     c.fillStyle=grey(r(97,171)+v*37);c.fill();
     line(0,y,dx*.863,y-20,1.42,201);
    }
   }
   c.restore();
  }
 }
}
export function bough(g,p,tip,u,v,l,col){
 const r=random(Math.round(p[1]*29837+l*392+u*7341));
 const bend=r(-.191,-.071),pitch=r(-.069,.121);
 const flip=r.sign(),fan=r(.411,.563),dy=tip[1]-p[1];
 const axis=(t,a,h)=>[p[0]+l*(u*t+v*a),p[1]+t*dy+l*h,p[2]+l*(v*t-u*a)];
 if(l>.27)g.rod(p,axis(.823,0,bend*.57),.012+.017*l,C.dark,M.oak,5,.004,false);
 for(let d=0;d<2;d++){
  let id=r.int(0,2),taper=d?.57:1,twist=r(-.195,.165);
  const across=d?flip*r(.273,.611):r(.64,.871),lift=d?r(.76,1.09):r(-.427,.382);
  const start=d?.036:0,offset=d?-.069:.012;
  let last;
  for(let j=0;j<=3;j++){
   let t=j/3,k=start+t*(1.079-start),sag=bend*sin(PI*k)+pitch*k*k*k;
   let shift=twist*sin(PI*k),spread=fan*taper*(1.+.07*sin(PI*k));
   let pt=s=>axis(k,shift+s*spread*across,sag+s*spread*lift+offset);
   const cur=[pt(-1),pt(1)];
   if(j>0){
    const tone=tint(col,r(.947,1.073)*(d?.927:1));
    const n=unit([u*.782,.348+(d?-.18:0),v*.782]);
    const x=id*2;
    g.quad(last[0],last[1],cur[1],cur[0],tone,M.spruce,[[x,t-1/3],[x+1,t-1/3],[x+1,t],[x,t]],n);
   }
   last=cur;
  }
 }
}

