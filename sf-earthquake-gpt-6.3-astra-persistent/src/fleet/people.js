import { PI,TAU,S,J,clamp,mix,lerp3,seq,smooth,add,mul,paint,black,rubber,graphite,steel,shadow,alum,tire,glass,darkGlass,red,rear,head,signal,running,inset,ivory,leather } from './form.js';
import {portrait} from './portrait.js';
import {throat,trainer,runnerHand,runnerSkin} from './walking.js';
const skin=[S.SKIN,0xce926c],hair=[S.HAIR,0x34241b],shirt=[S.UNIFORM,0x577795],belt=[S.FABRIC,0x28292b];
const seating=[S.FABRIC,0x2c2a29],piping=[S.FABRIC,0x423c38];

function greeting(g,e){
  const p=(x,y,z)=>add(e,[x,y,z]);
  g.rig(J.GREETING,e);
  const wrist=p(-.048,.153,-.049);
  g.tube([e,p(-.016,.043,-.014),p(-.043,.117,-.042),wrist],[.032,.033,.022,.018],skin,9);
  g.oval(p(-.043,.181,-.049),[.014,.033,.029],skin,12,7);
  g.tube([p(-.041,.171,-.067),p(-.044,.188,-.083),p(-.044,.206,-.091)],[.011,.009,.006],skin,8,true);
  g.oval(p(-.044,.206,-.091),[.0058,.006,.0058],skin,7,4);
  for(let i=0;i<4;i++){
    const z=-.067+i*.013;
    const tip=[.247,.254,.248,.231][i];
    const end=p(-.037+.004*Math.cos(i*PI*.5),tip,z+(i-1.5)*.011);
    const major=p(-.047,.208,z+(i-1.5)*.002),minor=p(-.045,tip-.019,z+(i-1.5)*.007);
    g.tube([p(-.044,.192,z),major,minor,lerp3(minor,end,.279),end],
      [.0069,.0066,.0057,.0056,.0044],skin,7);
    g.oval(major,[.006,.006,.0064],skin,7,4);
    g.oval(end,[.0045,.0047,.0044],skin,7,4);
  }
  const crease=[S.SKIN,0x965744];
  g.tube([p(-.058,.184,-.051),p(-.055,.172,-.062),p(-.053,.169,-.063)],.00071,crease,4);
  g.tube([p(-.053,.193,-.065),p(-.057,.188,-.054),p(-.053,.191,-.031)],.00057,crease,4);
  g.oval(p(-.05,.172,-.061),[.007,.016,.013],skin,9,5);
  g.tube([p(-.043,.13,-.044),p(-.046,.143,-.049)],[.024,.022],[S.FABRIC,0x53a8af],11);
}

function steeringHand(g,p,s,from,elbow,cuff,cloth,piping){
  // Finger joints close around the wheel itself. The thumb crosses the
  // inside of the rim, the four knuckles are visible from the outside.
  const wrist=p(s*.161,-.344,-.403);
  const forearm=t=>lerp3(elbow,wrist,t);
  const elbowTip=add(elbow,[s*.006,-.014,.003]);
  g.tube([from,cuff,elbowTip,forearm(.211),forearm(.298),forearm(.59),forearm(.661),forearm(.702)],
    [.063,.066,.054,.066,.06,.049,.053,.043],cloth,12);
  g.oval(elbowTip,[.058,.058,.058],cloth,10,6);
  g.tube([forearm(.662),forearm(.707),forearm(.739)],[.052,.048,.046],piping,14);
  g.tube([forearm(.7),forearm(.763),wrist],[.043,.039,.032],skin,10);
  const thenar=p(.142*s,-.316,-.431);
  g.oval(p(.166*s,-.329,-.435),[.034,.049,.032],skin,11,7);
  g.oval(thenar,[.019,.031,.024],skin,10,6);
  for(let i=0;i<4;i++){
    const y=.086-i*.0196;
    const rim=.161*Math.sqrt(1-(y/.154)**2);
    const z=-.441-.036*y/.154;
    const point=(a,b,d)=>p((rim+a)*s,y-.375+b,z+d);
    const knuckle=point(.023,0,.002);
    const curve=[point(.016,-.009,.027),knuckle,point(.02,.004,-.014),point(.004,.006,-.024),
      point(-.011,.006,-.023),point(-.018,.005,-.012)];
    const radius=[.0117,.0116,.0111,.0092][i];
    g.tube(curve,[1.19,1.03,.994,.959,.831,.683].map(r=>r*radius),skin,8);
    g.oval(knuckle,[radius,radius,radius],skin,7,4);
    g.oval(curve.at(-1),[.007,.007,.007],skin,7,4);
    g.tube([point(.028,.004,.002),point(.029,.006,-.004),point(.026,.005,-.011)],.00083,[S.SKIN,0x9f634d],4);
  }
  g.tube([thenar,p(s*.124,-.303,-.429),p(s*.113,-.294,-.446),p(s*.12,-.282,-.457)],
    [.016,.015,.013,.011],skin,9);
  g.oval(p(s*.12,-.282,-.457),[.011,.012,.011],skin,8,4);
  if(s===1)return;
  const strap=forearm(.807);
  g.tube([forearm(.767),forearm(.845)],[.041,.039],belt,14);
  const caseback=add(strap,[-.032,.019,0]);
  g.tube([caseback,add(caseback,[-.008,.004,0])],.019,steel,18,true);
  g.tube([add(caseback,[-.008,.004,0]),add(caseback,[-.01,.005,0])],.016,black,18,true);
  g.tube([add(caseback,[-.012,.006,0]),add(caseback,[-.013,.012,.009])],.0011,steel,4);
}
export function person(g,o,index=0,size=1,driver=true,detail=false,player=false){
  const child=index>=2;
  const top=player?[S.CLOTH,0x312e28]:detail?[S.CLOTH,[0x5d6252,0x97806e,0x7b9098,0xb07e66][index]]:
    index===3?[S.FABRIC,0x5b8d87]:index===2?[S.FABRIC,0xa5534f]:shirt;
  const p=(x,y,z)=>{
    const lift=player?.13*smooth(.092,.387,-z):child?.029*smooth(-.32,-.159,y):0;
    return add(o,[x*size,(y+lift)*size,z*size]);
  };
  g.rig(J.OCCUPANT+index,o);
  const blouse=[
    [-.551,.168,.104,-.019],[-.482,.181,.109,-.018],[-.441,.166,.108,-.019],
    [-.403,.169,.104,-.013],[-.327,.187,.124,.002],[-.26,.197,.112,.004],
    [-.222,.203,.114,.009],[-.183,.179,.096,.017],[-.159,.122,.081,.021],
    [-.149,.083,.071,.021],[-.151,.064,.056,.019]
  ];
  g.patch(detail?24:16,blouse.length-1,top,(u,v,i,j)=>{
    const angle=u*TAU,[y,w,d,z]=blouse[j];
    const fold=.0035*Math.sin(6*angle+y*4.9)+(detail?.0047*Math.cos(8*angle-24.81*y):0);
    return p((w+fold)*Math.cos(angle),y+.003*Math.cos(3*angle),(d+fold)*Math.sin(angle)+z);
  },true);
  throat(g,o,size,index,false,detail);
  const piping=child||detail?[...top,.61]:[S.UNIFORM,0x435f7c];
  g.tube(seq(15,t=>p(.074*Math.cos(TAU*t),-.149+.009*Math.sin(TAU*t),.062*Math.sin(TAU*t)+.019)),.0085*size,piping,5);
  if(detail&&driver){
    for(const s of [-1,1]){
      const lapel=[p(s*.054,-.12,.069),p(s*.083,-.113,.021),p(s*.063,-.133,-.045),p(s*.031,-.169,-.063),p(s*.003,-.227,-.107)];
      g.tube(lapel,[.026,.022,.031,.018,.005],top,8);
      g.tube(lapel.map(q=>add(q,[s*.012,0,-.013])),.0031,piping,5);
    }
    g.tube([p(0,-.19,-.087),p(0,-.223,-.109),p(.004,-.375,-.128)],.004,black,4);
    g.box(p(0,-.229,-.116),[.013,.029,.005],alum,.002);
  }
  if(child){
    if(detail){
      g.oval(p(0,-.181,.077),mul([.145,.081,.084],size),top,13,7);
      g.tube(seq(15,t=>p(.128*Math.cos(PI*t),-.178-.027*Math.sin(PI*t),.036+.086*Math.sin(PI*t))),
        .017*size,piping,7);
    }
    g.tube(seq(14,t=>p(.123*Math.cos(PI*t),-.153-.041*Math.sin(PI*t),.029+.073*Math.sin(PI*t))),
      .031*size,top,7);
    for(const s of [-1,1])g.tube([p(.097*s,-.147,-.018),p(.068*s,-.153,-.053),
      p(.043*s,-.193,-.086),p(.048*s,-.237,-.114)],.0028,[S.FABRIC,0xb9a79b],5);
  }
  for(const s of [-1,1]){
    const wrist=driver?p(s*.138,-.328,-.447):p(s*.063,-.506,-.253);
    const raised=index===2&&s<0;
    const shoulder=p(s*.16,-.234,.025),elbow=p(s*.198,driver?-.424:raised?-.354:-.464,driver?-.168:raised?-.177:-.109);
    g.oval(shoulder,mul([.073,.081,.074],size),top,9,5);
    const cuff=lerp3(shoulder,elbow,.754);
    g.tube([shoulder,lerp3(shoulder,elbow,.451),cuff,lerp3(shoulder,elbow,.81)],[.076,.07,.066,.061].map(v=>v*size),top,8);
    const trim=lerp3(shoulder,elbow,.806);
    g.tube([cuff,trim],[.067*size,.064*size],piping,8);
    if(detail&&driver){
      steeringHand(g,p,s,lerp3(shoulder,elbow,.598),elbow,trim,top,piping);
      g.tube([add(shoulder,[.051*s,.049,0]),add(cuff,[s*.064,.023,.009]),add(elbow,[s*.052,-.037,0])],.002,piping,4);
      continue;
    }
    if(raised){
      g.tube([cuff,elbow],[.044*size,.041*size],skin,8,true);
      g.oval(elbow,[.032,.033,.032],skin,8,4);
      greeting(g,elbow);g.rig(J.OCCUPANT+index,o);continue;
    }
    g.tube([cuff,elbow,lerp3(elbow,wrist,.314),wrist],[.047,.046,.051,.031].map(v=>v*size),skin,9);
    g.oval(wrist,mul([.035,.049,.043],size),skin,8,5);
    g.oval(add(wrist,[-.022*s,.021,-.015]),mul([.016,.028,.035],size),skin,6,4);
    if(driver&&s<0){
      const strap=lerp3(elbow,wrist,.731);
      g.tube([strap,lerp3(elbow,wrist,.81)],[.045,.041],belt,10);
      g.oval(add(strap,[-.029,.024,0]),[.021,.021,.023],steel,9,5);
      g.oval(add(strap,[-.036,.029,.001]),[.016,.017,.02],black,8,5);
    }
  }
  const side=Math.sign(o[0])||1;
  const lap=[p(.161*side,-.155,.216),p(.154*side,-.155,.104),p(.156*side,-.151,.018),
    p(.142*side,-.167,-.031),p(.117*side,-.208,-.08),p(.091*side,-.268,-.116),
    p(-.046*side,-.387,-.132),p(-.166*side,-.493,-.083),p(-.188*side,-.552,.02)];
  g.patch(1,lap.length-1,belt,(u,v,i,j)=>add(lap[j],mul([.032*side,.035,0],(u-.5)*size)));
  if(detail)g.tube(lap.map(q=>add(q,[side*.016,.009,0])),.0015,[S.FABRIC,0x75675e],4);
  for(const t of [-1,1])g.tube(lap.map(x=>add(x,mul([.017*side,.018,0],t*size))),.0016,belt,4);
  if(driver){
    const ctr=p(0,-.375,-.441);
    g.tube(seq(16,t=>add(ctr,mul([.161*Math.cos(TAU*t),.154*Math.sin(TAU*t),-.036*Math.sin(TAU*t)],size))),.015,rubber,5);
    g.box(ctr,[.146,.092,.046],rubber);
    for(const s of [-1,1])g.tube([ctr,p(s*.143,-.359,-.447)],[.026,.019],rubber,7);
  }
  g.rig(J.HEAD+index,o);
  portrait(g,o,size,index,detail);
  g.rig();
}

export function cabin(g,p){
  const {van,pickup,sedan,W,H,L,a,b,at,bt,belt}=p;
  const y=van?1.737:H-(sedan?.268:pickup?.318:.294);
  const seats=van?2:4;
  const family=p.family||(!g.hi&&p.suv&&p.style===1),player=p.suv&&p.style===3;
  const z=van?-1.095:pickup?-.339:sedan?-.111:player?-.08:-.066;
  const w=player?.407:W*.479;
  const floor=belt(0)-.27;
  g.box([0,floor,(a+b)*.5],[1.418*W,.084,b-a-.541],rubber);
  g.box([0,belt(a)-.039,a+.212],[1.75*W,.216,.49],rubber,g.hi?.038:0);
  if(!van)g.box([0,belt(b)-.061,b-.345],[1.563*W,.108,.536],rubber);
  // Padded dashboard brow, windscreen sensor housing, rearview mirror,
  // roof lining and sun visors. These also darken the cabin behind the glass.
  const top=van?2.039:y+.106;
  const mount=p.windshield(-1,0,van?.638:.889,-.044);
  g.box(add(mount,[0,-.068,.126]),[.283,.084,.052],black,g.hi?.018:0);
  g.box(add(mount,[0,-.023,.042]),[.062,.083,.135],rubber);
  if(g.hi){
    for(const side of [-1,1]){
      g.box([side*w,top+.041,at+.162],[.43,.057,.189],[S.FABRIC,0x373738],.019);
      g.box([side*W*.782,belt(0)-.037,.037],[.065,.121,1.517],graphite);
    }
    g.box([0,belt(a)+.042,a+.254],[1.448*W,.101,.397],[S.FABRIC,0x252628],.043);
    g.oval([-w,belt(a)+.074,a+.402],[.279,.117,.189],rubber,11,5);
    g.box([.046,belt(a)+.127,a+.409],[.293,.147,.048],black,.013);
    g.box([0,floor+.089,z-.098],[.273,.217,.754],leather,.061);
    g.tube([[-w,belt(a)+.064,a+.476],[-w,player?1.09:y-.375,z-.476]],.062,black,8);
  }
  if(van){
    g.box([0,(floor+H)/2,-.536],[1.73*W,H-floor-.151,.069],[S.FABRIC,0x3b3936]);
    g.box([0,1.852,-.583],[.537,.355,.033],inset);
    if(g.hi)for(let t=-4;t<=4;t++)g.box([t*.057,1.851,-.611],[.022,.337,.017],rubber);
  }
  if(!van){
    const z0=z+(pickup?.982:.874)+.191;
    const top=y-.206;
    g.box([0,top-.168,z0],[W*1.433,.323,.154],seating,g.hi?.052:0);
    g.box([0,top+.026,z0],[W*.204,.086,.111],seating,g.hi?.031:0);
    if(g.hi)for(const s of [-1,1]){
      g.tube([[s*.177,top-.31,z0+.078],[s*.177,top-.046,z0+.078],[s*.183,top-.009,z0+.053]],.004,piping,4);
    }
  }
  for(let i=0;i<seats;i++){
    const row=i>>1,x=i%2===0?-w:w,sz=z+row*(pickup?.982:.874)+(i===1?family?.225:.169:0);
    const upper=player&&i===0?1.335:y-(row?.03:0)-(i===1?.046:family&&i===0?.022:0);
    const cushion=row?[.191,.13,.106]:family?[.212,.167,.119]:[.237,.186,.142];
    const centre=[x,upper-(row?.139:family?.081:.051),sz+(family?row?.303:.179:.198)];
    if(!g.hi){
      g.box([x,upper-.338,sz+.186],[.427,.412,.136],seating);
      g.box(centre,cushion,seating);
      if(i<2||family){
        const o=[x,upper-(row?.091:0),sz+(i===3?.238:0)];
        g.rig(J.HEAD+i,o);
        g.oval(o,mul([.092,.125,.112],row?.814:1),skin,6,4);
        g.oval(add(o,[0,.043,.017]),mul([.097,.092,.116],row?.814:1),hair,6,4);
        g.rig();
      }
      continue;
    }
    g.oval([x,upper-.358,sz+(family&&row?.259:.157)],[.231,row?.216:.24,.104],seating,11,7,t=>[t[0],t[1],t[2]+.171*t[1]]);
    g.box(centre,cushion,seating,.04);
    for(const side of [-1,1]){
      g.tube([add(centre,[.055*side,-.041,0]),add(centre,[.055*side,-.166,-.008])],.009,alum,6);
      g.tube([add(centre,[side*(cushion[0]*.5-.023),cushion[1]*.427,.026]),
        add(centre,[side*(cushion[0]*.5-.021),cushion[1]*.34,cushion[2]*.48]),
        add(centre,[side*(cushion[0]*.5-.021),-cushion[1]*.339,cushion[2]*.48])],.0023,piping,4);
    }
    if(i===0||i===1&&!player)person(g,[x,upper,sz],i,1,i===0,family||player,player);
    else if(family){
      const o=[i===3?x-.09:x,upper-(i===3?.022:.092),sz+(i===3?.194:-.019)];
      person(g,o,i,i===3?.753:.793,false,true);
    }
  }
  if(g.hi&&!player){
    // On severe impacts a frontal bag fills the space ahead of the driver.
    // A separate curtain responds to side loading at the window.
    const cloth=[S.BAG,0xc9c5b9],curtain=[S.CURTAIN,0xb7b5af];
    g.rig(J.OCCUPANT,[-w,y,z]);
    g.oval([-w,y-.171,z-.282],[.287,.242,.147],cloth,15,9,r=>[
      r[0],r[1],r[2]+r[1]*.223+.012*Math.sin(r[0]*38)+.009*Math.cos(r[1]*39)
    ]);
    // Window curtains hang from the headliner past the rear headrest. A
    // short tether at the B pillar splits the two inflation chambers.
    const ribs=van?8:16;
    for(const s of [-1,1]){
      const x=s*W*.718;
      const rib=(u,v)=>{
        const arc=van?u:u<.52?u/.52:(u-.52)/.48;
        const pleat=Math.cos(TAU*ribs*u+.292*Math.sin(4.5*v));
        const edge=Math.sqrt(Math.max(0,Math.sin(PI*v)*Math.sin(PI*arc)));
        const lower=y-.201+.004*pleat+.089*(arc*2-1)**6-.046*u+.009*Math.cos(23.6*u);
        const upper=top+.038-(van?.014:.052)*u*u;
        return [x+s*((.071-.019*pleat)*edge-.016*v),
          mix(lower,upper,v),mix(z-.451,z+(van?.429:pickup?1.278:1.165),u)];
      };
      g.patch(4*ribs,8,curtain,rib,s>0);
      g.tube(seq(ribs*3,t=>rib(t,.012)),.004,[S.CURTAIN,0x75756f],4);
    }
    g.rig();
  }
}
export function pedestrian(g,style=0){
  // Both legs use two equal 44 cm links. The shader solves the knee from
  // the ankle target and actual distance travelled on the moving deck.
  const h=g.hi;
  const skin=runnerSkin;
  const pants=[S.CLOTH,style?0x22242a:0x30333d],upper=[S.UNIFORM,style?0x374555:0x455974];
  const seam=[S.FABRIC,0x55545b],sole=[S.RUBBER,0xa2998d],toe=[S.FABRIC,0x242627];
  const H=.971,K=.531,A=.091,head=[0,1.631,-.221];
  g.rig(J.RUN,[0,H,0]);
  g.oval([0,H,-.011],[.165,.101,.108],pants,h?15:9,h?7:5);
  const cut=[
    [.958,.189,.137,-.019],[1.018,.184,.134,-.032],[1.079,.157,.119,-.048],
    [1.162,.147,.102,-.072],[1.226,.168,.106,-.111],[1.311,.188,.114,-.126],
    [1.389,.206,.116,-.144],[1.444,.172,.093,-.166],[1.473,.09,.081,-.175]
  ];
  const garment=(a,j,gap=0)=>{
    const [y,w,d,z]=cut[j],c=Math.cos(a);
    const crinkle=h?.003*Math.cos(a*7.+2.677*j)+.002*Math.sin(4*a-.931*j):0;
    const fabric=.004*Math.sin(5*a+j)+crinkle+gap;
    return [(w+fabric)*Math.sin(a),y+.005*Math.sin(3*a)+(j===8?.022*c:0),z+(d+fabric)*c];
  };
  g.patch(h?22:9,cut.length-1,style?upper:shirt,(u,v,i,j)=>garment(u*TAU,j));
  if(h){
    throat(g,head,.995,style,true,true);
    const collar=[S.UNIFORM,style?0x364356:0x456889,.775];
    g.tube(seq(22,t=>garment(t*TAU,8)),.011,collar,6);
    g.patch(22,2,collar,(u,v)=>lerp3(garment(u*TAU,8),[0,1.434,-.174],v*.429));
    for(const i of [0,1])g.tube(seq(22,t=>garment(TAU*t,i,.001)),.003,collar,4);
    for(const sign of [-1,1]){
      const shoulder=[garment(sign*2.03,8,.003),garment(sign*1.914,7,.003),garment(sign*1.871,6,.003)];
      g.tube(shoulder,.0037,collar,4);
      g.tube(seq(6,t=>garment(sign*1.748,Math.round(t*6),.001)),.002,collar,4);
    }
    if(style){
      const zipper=seq(8,t=>garment(PI,Math.round(8*t),.005));
      g.tube(zipper,.0041,rubber,5);
      g.box(zipper[7],[.015,.028,.007],alum,.002);
    }else{
      const logo=[S.CLOTH,0xacb6b2];
      g.tube([garment(2.479,5,.006),garment(2.591,5,.006),garment(2.629,6,.003)],
        [.003,.004,.001],logo,4);
    }
  }else g.tube([[0,1.443,-.167],[0,1.536,-.195],[0,1.598,-.216]],[.071,.056,.052],skin,7);
  if(style){
    g.oval([0,1.257,.059],[.164,.214,.096],leather,h?12:7,h?7:4,t=>[t[0],t[1],t[2]-.316*t[1]]);
    g.oval([0,1.214,.128],[.141,.146,.064],rubber,h?11:7,h?6:4,t=>[t[0],t[1],t[2]-.313*t[1]]);
    for(const s of [-1,1]){
      const strap=[[s*.118,1.382,.041],[s*.131,1.461,-.109],[s*.14,1.377,-.241],[s*.151,1.21,-.17],[s*.109,1.142,.024]];
      g.tube(strap,.022,rubber,h?7:5);
      if(h){
        g.tube(strap.map(q=>add(q,[.011*s,0,-.017])),.0025,seam,4);
        g.box([s*.144,1.348,-.249],[.046,.032,.015],black,.0037);
        g.box([s*.144,1.348,-.259],[.034,.014,.005],rubber);
      }
    }
    if(h)g.tube(seq(15,t=>[.146*Math.sin(TAU*t),1.221+.143*Math.cos(TAU*t),.147-.041*Math.cos(TAU*t)]),
      .0045,seam,5);
  }
  g.rig(J.RUN_HEAD,head);
  if(h)portrait(g,head,.963,style);
  else{
    g.oval(head,[.089,.126,.107],skin,8,5);
    g.oval(add(head,[0,.048,.021]),[.093,.082,.107],hair,7,4);
    g.oval(add(head,[0,-.027,-.088]),[.023,.032,.034],skin,6,3);
  }
  for(const s of [-1,1]){
    const left=+(s>0),hip=[.092*s,H,0],knee=[.088*s,K,0],ankle=[s*.084,A,0];
    const shoulder=[s*.184,1.389,-.147],elbow=[s*.232,1.081,-.147];
    g.rig(J.HIP_L+left,hip);
    g.tube([hip,lerp3(hip,knee,.254),lerp3(hip,knee,.69),knee],[.093,.101,.079,.066],pants,h?11:7);
    g.oval(knee,[.064,.073,.07],pants,h?9:6,h?5:3);
    if(h){
      g.tube([[s*.181,.939,0],[s*.189,.864,0],[s*.168,.673,0],[s*.152,.532,0]],.0037,seam,4);
      g.tube([[s*.177,.927,-.036],[s*.183,.853,.014],[s*.172,.832,.046]],.0043,seam,4);
    }
    g.rig(J.KNEE_L+left,knee);
    g.tube([knee,[s*.087,.398,.019],[s*.085,.328,.018],[s*.084,.172,.003],ankle],[.065,.069,.061,.039,.046],pants,h?10:7);
    if(h){
      g.tube([[s*.151,.527,0],[s*.153,.402,0],[s*.144,.337,.008],[s*.122,.138,.006]],.0034,seam,4);
      g.tube([[s*.084,.147,.003],[s*.084,.121,.003]],.048,seam,9);
      g.tube([[s*.084,.119,.003],ankle],.041,[S.FABRIC,0xadaaa1],8);
    }
    g.rig(J.FOOT_L+left,ankle);
    if(h)trainer(g,s,style);
    else{
      g.oval([s*.084,.069,-.061],[.056,.051,.127],toe,7,4,q=>[q[0],q[1]+q[2]*.174,q[2]]);
      g.oval([s*.084,.019,-.066],[.059,.018,.139],sole,7,3);
    }
    g.rig(J.UPPER_L+left,shoulder);
    g.oval(shoulder,[.076,.077,.079],style?upper:shirt,h?11:7,h?6:3);
    const cuff=lerp3(shoulder,elbow,.592);
    g.tube([shoulder,lerp3(shoulder,elbow,.364),cuff],[.075,.073,.065],style?upper:shirt,h?10:7);
    g.tube([cuff,lerp3(shoulder,elbow,.653)],[.066,.064],upper,h?9:6,true);
    g.tube([cuff,elbow],[.054,.043],style?upper:skin,h?12:6);
    g.oval(elbow,[.047,.048,.047],style?upper:skin,h?12:6,h?7:3);
    g.rig(J.LOWER_L+left,elbow);
    if(h){
      const forearm=[elbow,[s*.243,1.048,-.147],[s*.248,1.013,-.146],[s*.248,.953,-.149],
        [s*.248,.882,-.147],[s*.248,.857,-.147],[s*.248,.841,-.147]];
      g.tube(forearm,[.043,.048,.05,.042,.033,.031,.029],style?upper:skin,13);
    }else g.tube([elbow,[s*.251,1.007,-.147],[s*.248,.844,-.147]],[.044,.049,.03],style?upper:skin,7);
    if(h)runnerHand(g,s);
    else{
      g.oval([s*.243,.8,-.147],[.037,.069,.043],skin,7,4);
      g.oval([s*.221,.809,-.178],[.023,.044,.021],skin,7,4);
    }
    if(h&&s<0){
      g.tube([[s*.249,.892,-.147],[s*.249,.866,-.147]],.036,rubber,10);
      g.oval([s*.275,.877,-.147],[.014,.022,.022],black,8,4);
    }
  }
  g.rig();
}
