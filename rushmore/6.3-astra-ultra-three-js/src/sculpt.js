import * as T from 'three';
import {abs,max,min,sin,cos,sqrt,exp,pow,PI,s,mix,profile,noise,bell,grid,clamp,smoothMax} from './math.js';

// Each portrait is hewn in its own oblique cut of the same rock.
const portraits=[
  {name:'Washington', x:-22.7, y:3.5, z:8.5, yaw:.04, pitch:.06, roll:-.018, w:1.095, h:1.128,
    contour:[-10,1,-9,3.44,-8,4.77,-6,5.5,-3,5.72,-1,5.94,2,5.96,4,6.04,6,5.55,7.5,4.4,8.8,1,10,0]},
  {name:'Jefferson',x:-6.9,y:1.26,z:2.56,yaw:-.058,pitch:.218,roll:-.087,w:.973,h:1.04,
    contour:[-10,1,-9,2.28,-7,4.23,-4,5.1,-1,6,1,5.82,4,5.85,6.7,5.15,8,3,9.5,0]},
  {name:'Roosevelt',x:6.65,y:-3.84,z:-1.8,yaw:-.146,pitch:.078,roll:.006,w:1.074,h:.982,
    contour:[-10,1,-9.2,3.1,-8,4.6,-6,5.45,-3,6.04,0,6.22,2,6.14,5,6,7,4.4,8,2.5,9,0]},
  {name:'Lincoln',x:21.28,y:-1.13,z:3.21,yaw:.155,pitch:.03,roll:.045,w:1,h:1.134,
    contour:[-10,.6,-9.35,2.65,-7.5,4.1,-5,4.92,-3,5.35,-1,5.94,1,5.76,4,5.68,6,5.45,8,3.6,9.6,0]}
];
const jaw=[-12,-9,-9.7,-3.9,-9.05,-1.3,-8.35,.12,-7.55,.46,-6.72,.05,-6.2,.11,-5.4,.43,-4.1,.51,-3.2,.1,-1.2,-.22,0,-.49,1,.25,1.65,.38,2.8,.49,4,.28,5.5,-.16,7,-1.23,8,-2.65,9,-5.2,10,-9];
const bridge=[-4.38,0,-3.96,.31,-3.63,1.88,-3.22,2.54,-2.74,2.66,-2.15,2.43,-1.2,1.96,-.1,1.42,.8,.68,1.54,0];
const spread=[-4.3,.41,-3.74,.52,-3.22,.84,-2.42,.79,-1.65,.63,-.3,.61,1.8,.9];
function carve(i,p,u,v){
  const W=i===0,J=i===1,R=i===2,L=i===3;
  let x=(u-.5)*24, y=(v-.5)*32-24*pow(max(0,1-v*5),2);
  const a=abs(x), sign=Math.sign(x);
  const b=max(.01,profile(p.contour,y)), t=a/b;
  const work=s(1.12,.94,t)*s(-10.4,-8.9,y)*s(9.5,8,y);
  const cranium=sqrt(max(.001,1-min(t*t,.998)));
  let z=profile(jaw,y)-(1-cranium)*mix(5.6,7.4,s(-4,1,y)) -max(0,t-1)*9;
  if(W){
    z+=.312*bell((a-2.8)/1.67,(y+7.54)/1.1)-.167*bell(a/1.4,(y+7.94)/1.08);
  }
  if(J){
    z-=.39*bell((a-2.39)/1.69,(y+7.32)/1.73)+.148*bell(a/.94,(y+7.15)/.66);
    z+=.214*bell((a-2.17)/2.6,(y-3.43)/1.75);
  }
  let shade=1;
  if(a<6.6 && y<7 && y>-10.5){
    // Malar planes, orbital basin and temples.
    const ex=a-(W?2.49:J?2.36:R?2.45:2.37);
    const ey=y-(L?.056:J?-.027:W?.008:.043)*ex-(L?.094:.034)*sign;
    const cheek=L?1.03:J?.72:W?.69:.75;
    const volume=W?.31:J?-.08:R?.57:-.44;
    z+=cheek*bell((a-3.35)/1.68,(y+1.79)/1.12)
      +.43*bell((a-4.66)/.88,(y+.6)/1.47)
      -(L?1.57:J?.67:.35)*bell((a-3.75)/1.07,(y+4.12)/1.96)
      -.48*bell((a-5.14)/.85,(y-1.05)/1.13)
      +.25*bell((a-4.4)/.96,(y+6.15)/1.4)
      +volume*bell((a-3.61)/1.91,(y+3.9)/2.64);
    const hood=L?.99:J?.78:R?.96:.86;
    z-=hood*bell(ex/1.91,ey/1.02);
    const arch=ey-(L?.77:J?1.13:R?.85:.96)+(J?.17:.115)*ex*ex-(W?.105:J?-.017:.077)*ex;
    z+=(L?1.13:W?.86:R?.68:.56)*bell(ex/2.21,arch/.61)+.38*bell((a-.78)/.64,(y-1.28)/1);
    z+=.18*bell(ex/1.65,(arch-.18)/.192);
    // The eyelids overlap the rounded ball, leaving a narrow stone glint
    // within the deep semicircular socket of each iris.
    const dx=ex/(J?1.24:1.34);
    const rim=max(0,1-dx*dx);
    const outer=s(1.12,.86,abs(dx));
    const top=(L?.34:W?.318:.39)*rim-.024-.095*dx*rim;
    const bottom=-(J?.35:R?.27:.285)*rim-.053-.054*dx*rim;
    z+=.83*bell(ex/1.22,ey/.74);
    z+=outer*((W?.27:.217)*bell((ey-top-.065)/.145)+.21*bell((ey-bottom+.013)/.104)
      -.245*bell((ey-top-.317)/.097)-.36*bell((ey-top+.07)/.086)-.156*bell((ey-bottom-.103)/.08));
    const opening=s(bottom-.05,bottom+.043,ey)*s(top+.04,top-.042,ey)*outer;
    const ox=ex+.05+sign*(J?-.056:L?.011:W?.09:-.088),oy=ey-(J?.073:.026);
    const pupil=sqrt(ox*ox+oy*oy);
    const glint=bell((ox+sign*.112)/.094,(oy-.04)/.128);
    const recess=s(.422,.307,pupil)*opening*(1.-.84*glint);
    z-=.39*recess;
    shade*=1-.68*recess-.08*opening;
    shade*=1.-.48*outer*bell((ey-top+.06)/.101);
    const bag=ey+(R?.8:L?.744:.67)-.112*ex*ex;
    z+=((L?.36:.23)*bell(bag/.293)-.154*bell((bag+.24)/.115))*bell(ex/1.36);
    const line=a-.56+.084*(y-1.7)+.037*sin(y*4.51+sign);
    z-=(L?.18:W?.088:J?.039:.117)*bell(line/.123,(y-1.69)/.72);
    z+=.126*bell(a/.44,(y-1.24)/.88);
    if(L||J)z-=.059*bell((y-3.14-.058*x*x+.043*sin(2*x))/.071)*bell(x/2.6);
    if(L)z-=.063*bell((y-3.51-.06*x*x-.071*cos(1.4*x))/.082)*bell(x/2.4);
    // Bridge, wings and deep saddles of the nostrils.
    const ny=y+(L?.35:J?-.086:R?-.14:.013);
    const nx=abs(x+(L?.13:.055)*sin(.97*ny+i));
    const w=profile(spread,ny)*(R?1.22:J?.91:L?.99:1.074);
    z+=(W?1.047:L?.974:J?.975:.91)*profile(bridge,ny)*exp(-pow(nx/w,W?2.48:2.23))
     +(W?.27:J?-.08:L?.18:.01)*bell(nx/.68,(ny+1.84)/1.03);
    const wing=nx-(R?1.134:W?1.023:.955);
    z+=1.24*bell(wing/(R?.62:.508),(ny+3.21)/.476);
    z+=(W?.23:J?.34:L?.2:.28)*bell(nx/.79,(ny+3.17)/.5);
    const nostril=bell((wing+.11)/.367,(ny+3.51-.15*wing)/.153);
    z-=.77*nostril;
    z-=.26*bell((wing-.49)/.143,(ny+3.22)/.54);
    shade*=1-.82*nostril;
    // Fold around the mouth and fine line between lips.
    const fold=a-1.41+(R?.76:J?.54:W?.58:.663)*(ny+3.46)+.105*(ny+4.76)**2;
    const naso=(L?1.28:R?1.12:J?.67:.84)*bell((ny+4.94)/1.57);
    z+=(.326*bell((fold-.55)/.63)-.266*bell((fold+.02)/.17))*naso;
    z+=.49*bell(x/2.96,(y+5.04)/1.45)+.129*bell((a-.414)/.21,(y+4.52)/.62);
    const lip=y+(W?5.24:J?5.15:L?5.61:5.42)+(W?.183:L?-.072:J?.06:.178)*(x*x/6.6)
      +.044*sin(x*1.24+i)-.087*bell((a-.6)/.34);
    const mouth=s(L?3.08:W?2.88:2.7,2.03,a);
    const filler=W?.54:J?1.:L?.76:.96;
    z+=(R?.12:1)*mouth*(filler*(.34*bell((lip-.205)/.272)+.41*bell((lip+.25)/.275))-.306*bell(lip/.09));
    z-=.295*bell((a-(L?2.71:2.43))/.274,lip/.31);
    shade*=1-(R?.11:.65)*mouth*bell(lip/.089);
    z+=(J?.32:L?.81:.48)*bell(a/2.46,(y+7.87)/1.012)-.19*bell(a/1.61,(y+6.21)/.29);
    if(R){
      const path=y+4.96+.042*a+.105*a*a+.084*noise(x*2.22,y*.86);
      const tuft=s(-1.1,-.68,path)*s(1.37,.47,path)*s(3.58,2.88,a)*s(-7.07,-6.48,y);
      const strokes=14.3*a+8.7*y+1.2*sin(y*1.84)+1.13*sin(x*3.07)+.47*noise(x*3.47,y*1.9);
      const grooves=.63*cos(strokes)+.28*sin(strokes*1.47+.84*x)+.22*sin(5.45*a+3*y);
      z+=tuft*(1.32+.132*grooves+.22*noise(x*2.47,y*.98)-.23*bell(x/.32));
      shade*=1.-tuft*.137;
      const lens=sqrt(((ex+.063)/1.68)**2+((ey+.291)/1.258)**2);
      z+=.465*bell((lens-1)/.081)+.41*bell((y-.47+.29*a*a)/.161)*s(1.06,.72,a);
      z-=.24*bell((lens-1.099)/.052);
    }
    if(L){
      const beard=max(s(2.68,4.01,a)*s(-.52,-3.89,y),s(-6.19,-6.72,y+.21*sin(1.74*x)));
      const fluting=.61*noise(x*2.38+y*.46,y*.72)+.32*noise(x*5.4+y*.48,y*1.54);
      z+=beard*(.68+.58*fluting+.21*noise(x*1.14,y*.59));
      shade*=1.-.185*beard;
      z-=.19*bell((a-3.21)/.165,(y+5.16)/.99);
    }
  }
  const rimY=(W?5.7:J?5.68:R?5.1:5.51)
      -(W?3.9:J?4.6:R?3.34:4.95)*pow(a/5,W?5.5:J?4.6:4.23)
      +(L?.57*sin(x*.88):W?.26*cos(x*1.32):.33*sin(x*.97+.3*i));
  const side=s(3.98,6.34,a);
  const wave=sin(x*(J?2.8:1.42)+1.45*y);
  const edge=y-rimY+(W?.16:J?.44:.28)*(.63*wave+.67*noise(x*2.3,y*1.24));
  const locks=s(W?-.52:-.38,W?.64:.34,edge)*s(J?-7.2:W?-3.37:-3.14,J?-3.86:W?-1.9:-.16,y)
              *s(8.68,7.45,a)*s(10,8.4,y);
  const curl=noise(x*1.74,y*1.19);
  const wisps=noise(x*3.18,y*4.26);
  let rhythm,thickness;
  if(W){
    // Broad rolled locks behind the temples, brushed back off the forehead.
    const sweep=x*.87-.19*y+.28*sin(y*1.25)+.31*cos(.94*x);
    const swirl=y+.23*a+.14*sin(3*x);
    rhythm=mix(.109*cos(sweep*3.11)+.048*cos(sweep*7.68),.271*cos(swirl*2.46)+.083*cos(swirl*6.54),side);
    thickness=.68+.55*side;
  }else if(J){
    const locks1=sin(x*2.19+y*1.57+.96*sin(y*3.13+.58*x)+.68*curl);
    rhythm=.36*locks1+.254*cos(y*3.84-x*2.52+.91*locks1)+.12*wisps;
    thickness=1.52+.38*side+.68*bell((x-2)/1.5,(y-6.4)/1.47);
  }else if(R){
    rhythm=.21*curl+.104*wisps+.188*sin(y*4.08+x*1.42);
    thickness=.94+.37*side;
  }else{
    const swirl=y+.28*x+.48*cos(x*.83)+.147*curl+.139*sin(y*1.41);
    rhythm=.352*sin(3.58*swirl)+.156*cos(9.8*swirl)+.136*curl;
    thickness=1.31+1.07*bell((x+1.7)/2.8,(y-6.83)/1.77);
  }
  const coif=locks*(thickness+rhythm+.16*curl+.064*wisps);
  z+=coif;
  const shelf=-5.63-.058*x*x-1.57*s(-5,1,y)
               +(J?1.83:W?1.37:L?.88:.61)*s(-4.52,-9.25,y);
  const temple=-4.58-.63*(a-5.5)-.126*(y-2.83)**2+coif;
  const ear=-4.28-3.11*((a-6.05)**2)-.60*(y+1)**2
    +.88*bell((a-6.28)/.49,(y+1.24)/1.16)-1.32*bell((a-6.04)/.265,(y+.91)/.78);
  const sides=smoothMax(temple,ear,.39);
  const crag=smoothMax(shelf,sides,.38);
  let head=smoothMax(z,crag,.48);
  let finish=max(work,locks*.62)*s(-.46,.75,z-crag);
  finish=max(finish,.79*s(-.6,.68,sides-shelf)*s(7.25,6.5,a));
  shade*=1.-.19*locks;
  if(L){
    const jawline=-11.04+.131*a*a+.281*noise(x*2.62,y*1.1);
    const stroke=x+.123*y+.086*sin(2.86*y+.43*x);
    const locks=.31*noise(stroke*2.47,y*.74)+.138*noise(stroke*4.17,y*1.27)
                    +.076*noise(stroke*6.48,y*1.78);
    const shag=1.54+.27*bell(a/2.34,(y+7.84)/1.14)-.154*a*a+locks
      -2.3*s(jawline+1.33,jawline-.2,y)-6.12*s(jawline,jawline-1.04,y);
    const blend=s(-6.66,-7.78,y+.19*noise(x*1.51,y*.89))*s(5.18,3.79,a);
    head=mix(head,smoothMax(crag,shag,.52),blend);
    finish=max(finish,.66*s(jawline-.13,jawline+.51,y)*s(-6,-7,y));
  }
  // The scarf folds and both broad shoulders disappear into abandoned cuts
  // below the finished features. Avoid a ledge just below the jaw.
  const collar=s(-9.34,-16.43,y);
  const lapel=y+15.82-.81*a-.31*x;
  const chisel=s(-8.85,-11.41,y)*s(-25,-16,y);
  let depth=head;
  if(W){
    const edge=x+.47+.23*(y+12);
    const band=y+12.1-.168*x-.039*x*x;
    const knot=1.51*bell(edge/1.69,(y+13.82)/1.68);
    const stock= .63*bell(band/.95)+.39*bell((band+.86)/.27)+.2*bell((band-.72)/.29);
    const tails=(1.33*bell((edge+.46)/.77)+.89*bell((edge-1.24)/.64))*s(-12.7,-15.23,y);
    const planes=s(.4,1.49,lapel)*s(1.28,5.22,a-.12*x);
    depth+=s(-9.11,-17.61,y)*2.81+chisel*(knot+stock+tails+1.51*planes+.76*bell(lapel/.47));
    depth+=s(-13,-19,y)*s(2.6,7,a)*2.46;
    finish=max(finish,.83*chisel*s(7.18,3.62,a));
  }else if(J){
    depth+=s(-8.74,-14.5,y)*(-.69+.64*noise(x*.22,y*.117));
    depth+=s(-6.3,-12,y)*.81*abs(x*.54+.21*(y+9));
    depth-=1.31*bell((x-1.6)/4.4,(y+10.68)/1.57);
    finish=max(finish,.41*chisel*s(6.7,2.2,a));
  }else depth+=collar*1.43+chisel*(1.3+noise(x*.31,y*.176));
  // Return the edges and top of this surface into the granite core.
  const lateral=s(6.32+1.11*chisel,12,a), crown=s(7.67,16,y);
  const back=1-(1-lateral)*(1-crown);
  depth=mix(depth,-32,back);
  depth=mix(depth,-7,s(-27,-40,y));
  const rough=(1-finish)*(.47+.73*back);
  let X=x*p.w*cos(p.roll)-y*p.h*sin(p.roll),Y=x*p.w*sin(p.roll)+y*p.h*cos(p.roll);
  const zz=depth*cos(p.pitch)-Y*sin(p.pitch);
  let sx=p.x+X*cos(p.yaw)+zz*sin(p.yaw);
  let sy=p.y+Y*cos(p.pitch)+depth*sin(p.pitch);
  let sz=p.z+zz*cos(p.yaw)-X*sin(p.yaw);
  if(W){
    sx+=chisel*x*.29;
    const roll=bell((sz-1.4)/3,(sy-4.5)/4.8);
    sx+=sign*roll*(.52+.31*cos(sy*2.39+sz*.53)+.138*sin(sy*6.48+sz));
  }
  if(J){
    sx+=sign*bell((sz+5.1)/3.45,(sy-1.21)/5.48)*(.65+.44*noise(sy*1.32,sz*1.11));
  }
  if(L)sy+=1.17*bell((x+1.74)/2.89,(y-7.8)/2.66);
  const submerge=max(s(9,16,y),s(9+chisel,12,a));
  sx*=1-.43*submerge;
  sy=mix(sy,-25,submerge);
  sz=mix(sz,-30,submerge*submerge);
  let r=noise(sx*.37+sz*.24,sy*.27-sz*.066)+.48*noise(sx*.86+sz*.64,sy*.94);
  r+=.18*noise(sx*2.33+sz*1.83,sy*2.69);
  sx+=rough*(r*.74+.22*noise(sy*1.74,sz*1.64));
  sy+=rough*(.79*noise(sx*.59,sz*.32)+.26*noise(sx*1.42,sz*1.34));
  sz+=rough*r+.014*r+.009*noise(x*2.83,y*3.12);
  return [sx,sy,sz,finish,shade];
}
export function sculptures(mat){
  const group=new T.Group();
  portraits.forEach((p,i)=>{
    const mesh=new T.Mesh(grid(340,416,(u,v)=>carve(i,p,u,v)),mat);
    mesh.name=p.name;
    group.add(mesh);
  });
  return group;
}
