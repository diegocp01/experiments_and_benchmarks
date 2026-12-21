// The family passes close enough for individual eyelids, skin colour,
// hairline and expression to be visible through two sets of windows.
import portrait from '../../public/fleet/portraits.bin';
import commuter from '../../public/fleet/heads.bin';
import { S,PI,TAU,add,mul,mix,clamp,smooth,seq } from './form.js';

function mesh(url){
  const bytes=Uint8Array.from(atob(url.slice(url.indexOf(',')+1)),c=>c.charCodeAt(0));
  const head=new DataView(bytes.buffer);
  const vertices=head.getUint16(0,true),count=head.getUint16(2,true);
  const triangles=new Uint16Array(bytes.buffer,4+20*vertices,3*count);
  return {head,vertices,triangles};
}
const near=mesh(portrait),regular=mesh(commuter);
const skin=[S.PORTRAIT,0xffffff], brow=[S.BROW,0x372923],eye=[S.EYE,0xffffff];

export function sculpt(g,o,size,index,detail){
  const {head,vertices,triangles}=detail?near:regular;
  const base=g.p.length/3;
  const w=[1.054,.963,1.049,.99][index],child=index>=2;
  const smile=detail?[.084,.347,.883,.327][index]:.129;
  const p=(x,y,z)=>add(o,mul([x,y,z],size));
  for(let i=0;i<vertices;i++){
    const d=4+i*20;
    const offset=j=>head.getInt8(d+13+j)*smile/9800;
    const coord=j=>head.getInt16(d+j*2,true)*.00001+offset(j);
    let x=coord(0)*w,y=coord(1),z=coord(2);
    // In profile the neck rotates less than the jaw. The torso continues
    // upwards into this overlap, hiding the lower ring as the head turns.
    const jaw=smooth(.017,.107,-y);
    const neck=smooth(.095,.133,-y);
    x*=1-.648*neck;
    z=mix(z,.013,neck*.789);
    if(child){
      x*=1+.019*jaw*clamp(1.44-Math.abs(x)*10.);
      z+=.013*clamp((-.091-z)*37.)-.002*jaw;
      y*=1-.128*jaw;
    }else if(index===1){
      x*=1-.117*jaw;
      z+=.006*clamp((-.093-z)*37.);
    }
    const side=Math.abs(x);
    const temples=smooth(.014,.028,side)*smooth(.066,.091,side)*smooth(.023,.0,z);
    const upper=smooth(.04,.081,y);
    const nose=smooth(.016,.002,side)*smooth(-.021,-.032,y)*smooth(-.046,-.034,y);
    const orbit=Math.hypot((side-.033)*.85,y-.004);
    const lip=Math.hypot(side*.302,y+(child?.053:.061));
    const front=smooth(-.024,-.071,z);
    const beard=smooth(-.014+temples*.033,-.053+temples*.033,y)*
      smooth(.051,-.009,z)*smooth(.009,.026,side+.27*(-y));
    const moustache=smooth(.014,.003,Math.abs(y+.042+side*.31))*smooth(.034,.023,side);
    const chin=smooth(.089,.132,-y);
    const root=1.-.47*upper-.21*temples;
    const faceAO=1.-(.219*exp2(-orbit*129.)+.232*nose+.21*exp2(-lip*301.))*front;
    const shade=index===0?1-(detail?.787:.517)*Math.max(beard,moustache):1;
    const ao=root*faceAO*(1-.48*chin)*shade;
    const alarm=j=>clamp(Math.round(head.getInt8(d+10+j)-offset(j)*5000),-127,127);
    const blink=j=>head.getInt8(d+8+j)+128;
    const u=blink(1)+(alarm(1)+128)*256;
    const v=blink(2)+(alarm(2)+128)*256;
    g.vertex(p(x,y,z),skin,u,v);
    // The RGB slot stores local occlusion and two UV coordinates. The
    // other surfaces in this draw still use the slot as vertex colours.
    const c=g.c.length;
    g.c[c-3]=ao;g.c[c-2]=head.getUint16(d+16,true)/65535;g.c[c-1]=head.getUint16(d+18,true)/65535;
    g.normals.push(base+i,head.getInt8(d+6)/127,head.getInt8(d+7)/127,head.getInt8(d+8)/127);
  }
  for(const i of triangles)g.i.push(base+i);

  // Recessed inner lip prevents a thin strip of throat colour showing
  // between the lips when the blink and smile shapes are combined.
  g.oval(p(0,child?-.053:-.061,child?-.087:-.089),mul([.017,.004,.0025],size),[S.FABRIC,0x44211c],10,4);
  for(const s of [-1,1]){
    const x=.03347*w*s;
    g.patch(detail?24:12,detail?10:6,eye,(u,v)=>{
      const a=u*TAU,b=v*PI*.566;
      const h=Math.sin(b)*Math.cos(a),j=Math.sin(b)*Math.sin(a);
      return p(x+.0145*h,.00041+.01457*j,-.06642-.01429*Math.cos(b)).concat(h,j);
    });
    // The brow tapers toward its outer corner. Small crossing fibres
    // break its edge without increasing the passenger material count.
    const shape=(t,h=0)=>{
      const spread=.013+.042*t;
      const y=.0158+.0062*Math.sin(t*PI*.98)+h;
      return p(s*spread*w,y,-.094+.0148*Math.pow(t,1.74));
    };
    const segments=detail?11:6;
    g.tube(seq(segments,t=>shape(t)),seq(segments,t=>size*(.00034+.00123*Math.pow(Math.sin(PI*t),.632))),brow,5);
    if(detail)for(let j=0;j<15;j++){
      const v=j/15;
      g.tube([shape(v,-.00135),shape(v+.029,.00027),shape(v+.059,.0017-.0015*v)],
        [.00068,.00044,.00014].map(x=>x*size),brow,3);
    }
  }
}

const exp2=x=>2**x;

// Hair clumps follow meridians from the part to the hairline. Unlike a
// stack of transparent cards these have closed roots and taper to a point,
// preserving the silhouette when the head turns or a window breaks.
export function hairline(g,o,size,index,detail){
  const p=(x,y,z)=>add(o,mul([x,y,z],size));
  const boy=index===2,child=index>=2,lady=index===1;
  const colour=[0x35281f,0x392219,0x523021,0x3b261b][index];
  const crown=boy?.144:lady?.131:.124;
  const width=boy?.097:child?.093:.091,depth=boy?.121:child?.118:.114;
  const scalp=(a,t,amount=0)=>{
    const c=Math.cos(a),s=Math.sin(a);
    const temple=smooth(.08,.49,c)*smooth(.596,.287,c);
    const ear=smooth(.371,.0,Math.abs(c));
    const line=.004+(boy?.043:.068)*Math.max(c,0.)-.093*Math.max(-c,0.)
      +.037*ear-.022*temple+.003*Math.cos(4*a)-.004*Math.sin(7*a);
    const inclination=t*Math.acos(clamp((line-.006)/crown,-1,1));
    const radial=Math.sin(inclination);
    return p(s*(width+amount)*radial,.006+(crown+amount)*Math.cos(inclination),.008-c*(depth+amount)*radial);
  };
  g.patch(detail?40:22,detail?9:6,[S.HAIR,colour,.49],(u,v)=>scalp(u*TAU,v));
  const n=detail?(boy?83:index===0?31:43):16;
  for(let i=0;i<n;i++){
    const a=TAU*(i+.061*Math.sin(i*2.362))/n-PI;
    const front=smooth(.42,.92,Math.cos(a));
    const bounce=.5+.5*Math.sin(i*5.371+index*13.615);
    const r=TAU/n*(.732+.19*bounce);
    const root=(boy?.483:lady?.312:.244)*Math.sign(a+(boy?.342:.075));
    const wave=(boy?.159:.066)*Math.sin(i*1.152);
    const fall=1.011+.03*bounce+front*(boy?.052+.041*Math.sin(i*1.971):.004);
    const layer=(t,u=0,fly=0)=>{
      const towards=.137+(fall-.137)*t;
      const a0=a-root*(1.-t)+wave*Math.sin(PI*t);
      const taper=1.-.928*smooth(.747,1.,t);
      const gap=.00073+(.0048+.0024*bounce)*Math.sin(PI*Math.max(.01,Math.min(.987,t))**.86)
        *(1.-.633*u*u)+fly;
      return scalp(a0+r*u*taper,towards,gap);
    };
    const strand=[S.TRESS,colour,.579+.711*bounce];
    g.patch(detail?3:2,detail?7:4,strand,(u,v)=>layer(v,2*u-1));
    if(detail&&((child&&front>.22)||i%6===0)){
      const fly=seq(6,t=>layer(.45+t*.56,.391*Math.sin(i*2.817+t*PI),.0013+.0015*t));
      g.tube(fly,[.0006,.00093,.00079,.00055,.00049,.0003,.00012].map(x=>x*size),strand,4);
    }
  }
  for(const s of [-1,1]){
    const sideburn=[S.HAIR,colour,.739];
    g.tube([p(s*.081,.031,-.036),p(s*.08,.017,-.031),p(s*.081,-.004,-.027),p(s*.084,-.022,-.031)],
      [.011,.008,.005,index===0?.003:.0009].map(x=>size*x),sideburn,5);
    if(lady){
      g.oval(p(s*.086,-.038,.004),mul([.004,.004,.004],size),[S.CHROME,0xbfa675],8,4);
    }
  }
}
