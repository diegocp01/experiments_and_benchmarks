import * as T from 'three';
import {Bench,graphite,ink,bone,gray,ash,rubber,silver,group,panel,winding} from './parts.js';
import {canvasMap,mesh,mat,rad,rng} from '../util.js';
import {legends} from './glareshield.js';

// A local basis on each pane. Fasteners, guides, and the shoulder of a
// compression seal follow the four slightly nonparallel sides of the glass.
const mixPoint=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
function trim(b,root,points,side,index){
  const [A,D,B,C]=points.map(p=>new T.Vector3(...p));
  const normal=B.clone().sub(A).cross(D.clone().sub(A)).normalize().multiplyScalar(side);
  const v=normal.toArray(),up=D.clone().sub(A).normalize(),X=up.clone().cross(normal).normalize();
  const pose=new T.Matrix4().makeBasis(X,up,normal);
  const p=(u,v,z)=>A.clone().lerp(B,u).lerp(D.clone().lerp(C,u),v).addScaledVector(normal,z).toArray();
  const connect=(a,c,w,depth,m='resin',col=graphite)=>b.strut(m,col,a,c,w,depth);
  const left=index===0?.041:.052,right=index===0?.058:.047;
  // Raised bead, black heating strip and dull steel retaining channel.
  for(const [d,depth,k,tint] of [[0,.028,.010,0x151619],[.012,.032,.003,.0],[.02,.021,.003,0x4d4948]]){
    const lo=.029+d+.002,hi=.956-d;
    const a=p(left+d,lo,depth),c=p(1-right-d,lo,depth),e=p(1-right-d,hi,depth),g=p(left+d,hi,depth);
    for(const [l,r] of [[a,c],[c,e],[e,g],[g,a]])b.link(k<.005?'coat':'rubber',tint||0x27262a,l,r,k,k,8);
  }
  const fast=(x,y,z=.065,r=.0041)=>{
    b.link('rubber',0x161719,p(x,y,z-.004),p(x,y,z+.001),r*1.4,r*1.4,12);
    b.link('alloy',0x938c7c,p(x,y,z),p(x,y,z+.0022),r,r*.89,12);
    const depth=z+.0023;
    b.link('resin',0x1e2022,p(x-.0027,y+.0016,depth),p(x+.0027,y-.0016,depth),.00064,.00064,5);
  };
  for(let k=0;k<7;k++){
    const u=.075+k*.1433;
    fast(u,.015,.043,.0034);
    fast(u,.976,.059,.0038);
  }
  if(index===0){
    // The sweep mechanism is mounted outside the laminate. Twin spring
    // carriers distribute pressure to eight clips along the rubber lip.
    const blade=(u,v=0,d=0)=>p(u,.107+.021*(.53-u)+v,-.009-d);
    const arm=(u,v=0,d=0)=>p(u,.061+.073*(.885-u)+v,-.063-d);
    const boss=(u,v,r=.006)=>{
      b.link('coat',0x26292e,p(u,v,-.082),p(u,v,-.036),r*1.2,r,14);
      b.link('alloy',0x827866,p(u,v,-.036),p(u,v,-.031),r*.81,r*.78,12);
    };
    connect(blade(.072),blade(.853),.007,.012,'rubber',0x0f1215);
    connect(blade(.073,.008,.008),blade(.852,.008,.008),.007,.009,'coat',0x31353b);
    for(let k=0;k<4;k++){
      const u=.171+k*.194;
      for(const d of [-1,1]){
        const x=u+d*.079;
        connect(blade(x,.005,.009),blade(u,.016,.024),.005,.008,'coat',0x292f36);
        connect(blade(x-.009,.005,.009),blade(x+.009,.005,.009),.012,.013,'rubber',0x1f2127);
        connect(blade(u,.016,.024),blade(u,.016,.033),.008,.008,'alloy',0x747776);
      }
      connect(blade(u,.016,.031),blade(k<2?.268:.656,.021,.041),.009,.012,'coat',0x343840);
    }
    for(const x of [.268,.656])connect(blade(x,.021,.041),blade(.462,.029,.048),.013,.016,'coat',0x24282e);
    connect(blade(.462,.028,.048),arm(.462),.022,.025,'alloy',0x45494e);
    connect(arm(.456),arm(.846),.014,.019,'coat',0x272b31);
    connect(arm(.491,.008),arm(.817,.008),.003,.024,'alloy',0x51575c);
    connect(arm(.473,-.018),arm(.867,-.021),.007,.012,'coat',0x21242b);
    boss(.462,.102);boss(.867,.067,.022);
    connect(arm(.817),arm(.867),.028,.033,'coat',0x424447);
    connect(p(.867,.072,-.058),p(.867,-.02,-.058),.036,.042,'coat',0x36373d);
    // The centre post has an unpainted inset strip and four captive bolts.
    connect(p(.002,.01,.071),p(.002,.99,.071),.016,.024,'rubber',0x131514);
    connect(p(.018,.061,.059),p(.018,.97,.059),.010,.008,'alloy',0x787777);
    for(let k=0;k<7;k++)fast(.014,.095+.133*k,.076,.0037);
    // The broad front pillar is a sleeve over a load-carrying member. A
    // rubber fairing on the foot meets the coaming behind the defroster.
    connect(p(.978,.015,.091),p(.978,.988,.091),.047,.044,'resin',0x3e4149);
    connect(p(.952,.015,.101),p(.952,.988,.101),.013,.015,'soft',0x262728);
    connect(p(.996,.054,.106),p(.996,.938,.106),.0079,.012,'alloy',0x777776);
    for(let i=0;i<8;i++)fast(.968,.059+.118*i,.115);
    // Capture the load path of the two heating bus bars with an inset
    // return. Thin unpainted metal catches the last light through the pane.
    b.link('alloy',0x86847f,p(.96,.198,.111),p(.96,.861,.111),.00146,.00146,8);
    b.link('rubber',0x171a20,p(.993,.204,.112),p(.993,.898,.112),.00194,.00194,9);
    for(const v of [.246,.629,.874]){
      fast(.985,v,.115,.0033);
      b.link('coat',0x827d76,p(.983,v-.007,.113),p(.989,v-.007,.113),.00051,.00051,6);
    }
    for(const [a,c] of [[.314,.505],[.728,.824]]){
      connect(p(.978,a,.116),p(.978,c,.116),.021,.010,'rubber',0x17191b);
      connect(p(.978,a+.023,.122),p(.978,c-.023,.122),.009,.005,'alloy',0x535456);
      fast(.978,a+.011,.125,.0034);fast(.978,c-.011,.125,.0034);
    }
    // Heated-glass terminals, a lock wire and the small instrument hood.
    for(let j=0;j<3;j++){
      connect(p(.78+j*.036,.026,.043),p(.78+j*.036,.061,.037),.022,.018,'resin',0x393c41);
      b.link('rubber',0x202123,p(.78+j*.036,.044,.056),p(.84,.011,.123),.0028,.0028,6);
    }
    const shoe=p(.986,.046,.085);
    b.block('resin',0x34363c,...shoe,.122,.069,.125,.19,0,.32*side);
    b.block('rubber',0x18191c,shoe[0],shoe[1]-.03,shoe[2],.13,.024,.133,.09);
    for(let j=0;j<8;j++){
      const a=.14+j*.087;
      const l=p(a,.046,.038);
      b.link('alloy',0x766d5c,l,p(a,.063,.042),.003,.0024,8);
    }
  }else{
    connect(p(.05,.022,.076),p(.962,.022,.076),.036,.032,'alloy',0x686761);
    connect(p(.05,.024,.094),p(.962,.024,.094),.018,.014,'rubber',0x141517);
    connect(p(.045,.011,.108),p(.969,.011,.108),.011,.011,'coat',0x9c9995);
    connect(p(.03,.97,.05),p(.963,.97,.05),.027,.03,'resin',0x383c43);
    for(let j=0;j<5;j++)fast(.105+j*.188,.016,.117,.0044);
    if(index===2){
      // Handle and its linkage are anchored at both ends of the sliding
      // window. No unsupported rod in the centre of the sky.
      for(const [a,k] of [[.156,0],[.747,1]]){
        connect(p(a-.069,.065,.082),p(a+.062,.065,.082),.062,.046,'rubber',0x1b1e22);
        connect(p(a-.064,.062,.097),p(a+.058,.062,.097),.041,.035,'resin',0x555862);
        b.link('alloy',silver,p(a,.065,.085),p(a,.065,.169),.026,.023,24);
        b.link('resin',graphite,p(a,.065,.136),p(a,.065,.171),.019,.017,24);
        for(const t of [-1,1])fast(a+t*.047,.059,.119);
        if(k===0){
          connect(p(a,.065,.151),p(a+.13,.146,.146),.023,.014,'alloy',0x858588);
          const knobs=[p(a+.125,.138,.15),p(a+.157,.152,.165),p(a+.27,.151,.167),p(a+.291,.13,.15)];
          for(let n=1;n<knobs.length;n++)b.link('rubber',0x181b22,knobs[n-1],knobs[n],.012,.012,16);
          connect(p(a+.29,.131,.15),p(a+.34,.04,.089),.018,.016,'resin',graphite);
        }else{
          connect(p(a,.065,.162),p(a+.101,.115,.162),.022,.039,'alloy',0x85827e);
          connect(p(a+.098,.115,.166),p(a+.101,.167,.166),.031,.039,'resin',0x9d3322);
        }
      }
      let mount=group(root,...p(.563,.043,.122));
      mount.quaternion.setFromRotationMatrix(pose);
      const plate=legends(.112,.024,410,'#dad0b4',({text,line})=>{
        text(0,.005,'WINDOW LOCK',.007,'#321d16');
        text(0,-.005,side===1?'UNLOCK    →':'←    UNLOCK',.0056,'#7c2114');
      });
      panel(mount,0,0,0,.104,.021,0xffffff,plate);
    }
    if(index===1){
      // Sun shade tracks above each outboard window.
      for(const z of [.077,.104]){
        b.link('alloy',0x888986,p(.079,.914,z),p(.947,.918,z),.0063,.0063,12);
      }
      for(const u of [.095,.487,.925]){
        connect(p(u,.97,.071),p(u,.912,.091),.022,.022,'resin',gray);
      }
    }
  }
}
export function fittings(root,mats,points,side,b){
  for(let i=0;i<3;i++)trim(b,root,[...points[i],...points[i+1]],side,i);
  // Sliding-window defogger, headset jacks, tiller and observer lighting.
  const shelf=group(root,1.137*side,-.414,-.033,-Math.PI/2,-Math.PI*.5*side);
  const ledge=legends(.819,.295,1376,'#31353c',({text,line,rect,dial,recess})=>{
    for(let i=0;i<9;i++){
      let u=(-.282+i*.07+.033)*side;
      dial(u,.027*side,.023);
      text(u,.062*side,['BOOM','MIC','SPKR','VHF 1','VHF 2','INT','CAB','PA','AUX'][i],.0085);
      text(u,-.046*side,['OXY','PHONE','NAV','ADF','HF','VOR','DME','BIAS','PWR'][i],.0072);
    }
    for(const v of [-.128,.112])line(-.39,v,.39,v,'#939693',.001);
    for(const u of [-.362,.362])line(u,-.13,u,.116,'#939693',.001);
    text(0,.134,'AUDIO CONTROL',.008);
  });
  panel(shelf,0,0,.002,.819,.295,0xffffff,ledge);
  const grip=group(root,side*1.047,-.525,-.503,.33,-side*1.38,.115);
  const tr=new Bench(grip,mats);
  tr.pin('rubber',0x191c22,0,0,0,.089,.026,0,40);
  tr.pin('resin',0x343841,0,0,.023,.074,.029,0,36);
  tr.pin('alloy',0x868780,0,0,.062,.016,.065,0,24);
  tr.pin('rubber',ink,0,0,.039,.022,.006,0,20);
  tr.pin('alloy',0x696862,0,0,.045,.019,.004,0,20);
  tr.block('wrap',ink,0,0,.096,.036,.163,.035,.24,0,0,-.72*side);
  const steering=tr.frame(0,0,.1134,0,0,-.72*side);
  steering.block('resin',0x343940,0,0,0,.019,.122,.003,.108);
  for(const k of [-1,1])steering.rivet(0,k*.052,.0016,.0031);
  for(let i=-3;i<=3;i++)steering.block('coat',0x22232a,0,.009*i,.0018,.016,.003,.001);
  for(let i=-7;i<=7;i++){
    const a=.13*i;
    tr.block('coat',i===0?0xb8b29b:0x8e908b,.066*Math.sin(a),.066*Math.cos(a),.0381,
      i===0?.003:.0012,i%3?.0046:.0077,.00071,0,0,-a);
  }
  for(let j=0;j<4;j++)tr.rivet(Math.sin(j*1.57)*.063,Math.cos(j*1.57)*.063,.037,.004);
  tr.flush();
  // A stowed smoked visor rides just below the ceiling, in front of the rail.
  const frame=group(root,.673*side,.357,-.784,.097,-.21*side,.023*side);
  const f=new Bench(frame,mats);
  f.block('resin',0x24282b,0,0,0,.387,.111,.011,.114);
  f.block('resin',0x32393b,0,0,.006,.37,.091,.003,.085);
  f.block('rubber',graphite,0,-.052,.013,.076,.012,.014,.17);
  f.pin('alloy',silver,0,.055,.004,.005,.435,2,20);
  for(let x of [-.185,.185]){
    f.block('soft',0x36383a,x,.064,.012,.037,.039,.035,.12);
    f.rivet(x,.066,.033);
  }
  f.flush();
}

