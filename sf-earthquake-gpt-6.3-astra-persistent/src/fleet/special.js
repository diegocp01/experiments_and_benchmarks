import { PI,TAU,S,J,mix,lerp3,seq,add,mul,paint,black,rubber,graphite,steel,shadow,alum,tire,glass,darkGlass,red,rear,head,signal,running,inset,leather } from './form.js';
import {plate} from './fascia.js';

const carbon=[S.GLOSS,0x252730],alloy=[S.CHROME,0x878889],polished=[S.CHROME,0xdfd9cc],
  backing=[S.WEAVE,0x242528],reflector=[S.FABRIC,0xe4dfca],cherry=[S.GLOSS,0xb0351c],
  brass=[S.CHROME,0x967443],oil=[S.GLOSS,0x171a1d],accent=[S.FABRIC,0xbb391a],
  LED=[S.BRAKE,0x840713],cloth=[S.WEAVE,0x333539],stitch=[S.FABRIC,0x5c5e5f],
  shell=[S.GLOSS,0xf2efe6],visor=[S.GLOSS,0x1b262e],sole=[S.RUBBER,0x181818];

function mechanical(g,p){
  const {r,base}=p,h=g.hi,m=g.medium;
  const hub=base*.5;
  // Stamped engine cases and lower sump.
  g.oval([0,.457,-.124],[.174,.209,.216],oil,m?12:6,m?6:4);
  if(m){
    g.box([0,.281,-.1],[.318,.116,.439],rubber,h?.031:0);
    g.tube([[0,.366,-.18],[0,.563,-.252],[0,.709,-.317]],[.164,.139,.153],graphite,h?11:7);
    g.box([0,.568,-.416],[.312,.251,.059],inset);
    g.box([0,.628,-.397],[.324,.024,.047],alloy);
  }
  if(h){
    for(let k=0;k<10;k++)g.box([0,.466+.021*k,-.448],[.286,.004,.009],alloy);
    for(let k=0;k<7;k++)g.box([0,.445+.034*k,-.189-.015*k],[.321,.011,.239],graphite);
    // Twin stainless exhaust headers flow into one shielded silencer.
    for(const x of [-.094,-.028,.045,.102]){
      g.tube([[x,.488,-.302],[x,.459,-.366],[x,.392,-.372],[x,.226,-.326],
        [x,.193,-.264],[x+.021,.191,-.039],[.137,.242,.133]],.022,alloy,8);
    }
    g.tube([[.137,.242,.129],[.182,.273,.223],[.221,.322,.319],[.224,.349,.405]],[.038,.041,.043,.061],steel,9);
    const start=[.224,.348,.391],end=[.194,.527,.863];
    const tip=t=>lerp3(start,end,t);
    g.tube([start,tip(.104),tip(.847),tip(.97),end],[.057,.073,.074,.058,.051],alloy,13,true);
    g.tube([tip(.129),tip(.847)],[.073,.075],carbon,13);
    for(const t of [.128,.825])g.tube([tip(t),tip(t+.027)],.076,steel,13);
    g.tube([end,tip(1.041)],.048,steel,12,true);
    g.tube([tip(1.042),tip(1.046)],.041,shadow,12,true);
    g.tube([[.237,.444,.512],[.192,.603,.336],[.136,.736,.209]],.012,graphite,6);
    // Coaxial monoshock pressure cylinder and winding.
    g.tube([[0,.49,.14],[0,.701,.296]],.024,polished,8);
    g.tube(seq(67,t=>[.044*Math.cos(t*TAU*6),.498+.196*t,.164+.128*t+.039*Math.sin(t*TAU*6)]),.0079,cherry,6);
  }
  for(const s of [-1,1]){
    const X=x=>s*x;
    const at=[X(.141),.426,-.109];
    g.tube([[X(.126),.392,-.076],[X(.178),.686,-.39],[X(.151),.79,-.469]],.026,graphite,m?7:4);
    g.tube([[X(.142),.427,.102],[X(.158),.741,.262],[X(.147),.825,.578]],.024,black,m?8:4);
    if(m){
      g.tube([[X(.174),.72,-.402],[X(.183),.511,.047],[X(.151),.754,.202]],.021,accent,h?8:5);
      g.tube([[X(.138),.687,-.299],[X(.169),.661,-.104],[X(.152),.597,.101]],.026,carbon,7);
      g.wheel(at,[[0,.111],[X(.021),.116],[X(.044),.108],[X(.059),.089],[X(.059),0]],graphite,h?18:9,s<0);
      g.wheel(at,[[X(.061),.056],[X(.068),.048],[X(.068),0]],alloy,h?13:7,s<0);
      if(h){
        for(let k=0;k<7;k++){
          const a=k*TAU/7;
          g.wheel(add(at,[X(.05),Math.cos(a)*.096,Math.sin(a)*.096]),[[0,.009],[X(.012),.008],[X(.012),0]],steel,6,s<0);
        }
        g.tube([[X(.185),.325,.094],[X(.265),.325,.094]],.021,tire,8,true);
        g.tube([[X(.164),.331,-.131],[X(.177),.318,.094],[X(.173),.417,.181]],.019,alloy,6);
        g.tube([[X(.154),.402,-.246],[X(.204),.602,-.091],[X(.174),.666,.013]],.011,black,5);
      }
    }
    // Steering head and telescoping fork.
    const front=[0,r,-hub],rearPivot=[0,r,hub];
    g.rig(J.FORK,front);
    const leg=(t,x=.095)=>[X(x),r+.677*t,-hub+.259*t];
    g.tube([leg(-.044),leg(.379),leg(.41)],[.027,.032,.024],graphite,m?9:5,true);
    g.tube([leg(.41),leg(.98)],.022,polished,m?8:5);
    if(m){
      g.tube([leg(.665),leg(.989)],.032,brass,9);
      g.tube([leg(.113,.123),leg(.218,.122)],.0125,signal,7,true);
      g.box([X(.081),r+.071,-hub+.102],[.047,.094,.081],brass,h?.021:0);
      g.tube([leg(.231),leg(.38,.128),leg(.616,.123),leg(.892)],.008,black,5);
      g.wheel(front,[[X(.024),.021],[X(.123),.021],[X(.13),0]],steel,h?10:6,s<0);
    }
    g.rig(J.SWING,rearPivot);
    g.tube([[X(.119),r,hub],[X(.121),.335,.448],[X(.144),.453,.097]],[.033,.044,.041],graphite,m?9:5,true);
    if(m){
      g.tube([[X(.123),r,hub],[X(.13),.445,.513],[X(.131),.463,.124]],.023,black,6);
      g.wheel(rearPivot,[[X(.077),.022],[X(.152),.022],[X(.152),0]],steel,9,s<0);
      if(s<0){
        g.wheel(rearPivot,[[-.112,.11],[-.117,.081]],brass,h?24:12,true);
        for(const y of [r-.106,r+.106])g.tube([[-.117,y,hub],[-.117,y+.062,.169]],.012,oil,5);
        if(h)for(let k=0;k<31;k++){
          const t=k/30;
          g.box([-.128,r-.106+.062*t,mix(hub,.169,t)],[.008,.011,.014],alloy);
        }
      }
    }
    g.rig();
  }
  if(m){
    for(const d of [-1,1]){
      g.rig(d<0?J.FORK:J.SWING,[0,r,d*hub]);
      const t=d<0?.098:.116;
      g.patch(h?14:7,h?6:3,d<0?paint:black,(u,v)=>{
        const theta=mix(d<0?-1.033:-1.429,d<0?.948:.582,u);
        const x=v*2-1;
        const rad=r+(d<0?.059:.064)-x*x*.047;
        return [x*t,r+Math.cos(theta)*rad,d*hub+Math.sin(theta)*rad];
      });
      g.rig();
    }
  }
}

function trim(g,panes){
  const m=g.medium,h=g.hi;
  // Sculpt a continuous tank, saddle, pillion and tapered tail rather than
  // stacking cylinders. Stations are [z, half-width, deck height, keel].
  const loft=(rows,mat)=>{
    g.patch(h?16:m?10:6,rows.length-1,mat,(u,v,i,j)=>{
      const [z,w,top,bottom]=rows[j];
      const th=u*TAU,a=Math.sin(th),b=Math.cos(th);
      const x=w*Math.sign(a)*Math.abs(a)**.79;
      const y=mix(bottom,top,.5+.5*Math.sign(b)*Math.abs(b)**.763);
      return [x,y,z];
    },true);
  };
  loft([[-.612,.047,.821,.63],[-.493,.173,.928,.598],[-.372,.219,.988,.526],[-.206,.209,1.005,.618],
    [-.139,.186,.974,.65],[-.071,.166,.908,.662],[.064,.112,.819,.732]],paint);
  loft([[-.069,.121,.835,.671],[.152,.145,.848,.636],[.365,.164,.859,.692],[.572,.163,.879,.735],
    [.744,.122,.879,.784],[.831,.043,.851,.821]],paint);
  loft([[-.046,.084,.866,.793],[.111,.147,.863,.778],[.262,.153,.886,.779],[.411,.146,.922,.807],
    [.606,.146,.931,.852],[.709,.097,.913,.864],[.74,.044,.889,.874]],rubber);
  if(h){
    g.tube([[0,1.001,-.216],[0,1.011,-.216]],.061,alloy,14,true);
    g.tube([[0,1.011,-.216],[0,1.014,-.216]],.048,black,14,true);
    g.box([0,1.016,-.216],[.049,.006,.018],steel);
  }
  for(const s of [-1,1]){
    const fair=(u,v,d=0)=>{
      const z=mix(-.593,-.041,u)+.019*v;
      const width=.153+.073*Math.sin(u*PI)+.019*v;
      const top=.839+.106*Math.sin(PI*u);
      const low=.794-.239*Math.sin(PI*u)**.741;
      return [s*(width+d),mix(low,top,v),z];
    };
    g.patch(h?11:m?6:3,h?4:2,paint,(u,v)=>fair(u,v),s>0);
    if(m){
      g.patch(7,2,carbon,(u,v)=>fair(mix(.138,.853,u),mix(.119,.591,v),.006),s>0);
      g.patch(8,1,accent,(u,v)=>fair(mix(.05,.867,u),mix(.619,.714,v)-u*.127,.008),s>0);
      g.patch(8,1,reflector,(u,v)=>fair(mix(.082,.837,u),mix(.718,.744,v)-u*.118,.009),s>0);
      if(h)for(let k=0;k<3;k++)g.patch(2,1,shadow,(u,v)=>fair(.285+.079*k+.066*u-.067*v,.201+.197*v,.011),s>0);
      g.tube([[s*.141,.787,.286],[s*.183,.848,.436],[s*.161,.868,.662],[s*.062,.874,.78]],.014,graphite,h?7:4);
      g.tube([[s*.044,.802,.717],[s*.141,.748,.842]],.013,rubber,6);
      g.oval([s*.146,.748,.848],[.042,.019,.022],signal,h?9:6,h?6:3);
    }
  }
  // Tail lamp, seat bracket, plate light and mud flap.
  g.box([0,.817,.779],[.217,.062,.116],black,h?.017:0);
  g.patch(h?13:5,2,red,(u,v)=>[(u-.5)*.226,.797+.059*v+.019*(2*u-1)**2,.852-.031*(2*u-1)**2]);
  g.patch(h?12:4,1,rear,(u,v)=>[(u-.5)*.214,.811+v*.018+.021*Math.abs(2*u-1),.855-.03*(2*u-1)**2]);
  if(m){
    g.tube([[0,.776,.779],[0,.714,.932],[0,.611,1.016]],[.041,.034,.021],rubber,6);
    g.tube([[0,.641,.98],[0,.558,1.031]],.024,tire,6);
    g.tube([[0,.81,.748],[0,.817,.822]],.064,oil,8);
    g.box([0,.686,.999],[.191,.145,.028],black);
    g.box([0,.747,1.014],[.084,.018,.023],alum);
    g.box([0,.541,1.043],[.102,.035,.021],red);
    plate(g,0,.673,1.026,1,true);
    if(h)for(let k=-3;k<=3;k++)g.oval([k*.022,.838,.854-.004*Math.abs(k)],[.009,.007,.005],LED,6,4);
  }
  const nose=(u,v,d=0)=>{
    const width=mix(.109,.167,v)+.056*Math.sin(v*PI);
    return [u*width,.728+.351*v+.063*Math.pow(u,2),-.916+.279*v*v+.124*u*u-d];
  };
  g.patch(h?14:m?8:4,h?8:m?4:2,paint,(u,v)=>nose(u*2-1,v),true);
  for(const s of [-1,1]){
    // Return from the head lamp bezels to the tank side and steering head.
    const fairing=(u,v,d=0)=>{
      const edge=nose(s,v);
      const aft=[s*(.153+.037*v),.706+.256*v,-.478+.104*v];
      const q=lerp3(edge,aft,u);
      q[0]+=s*(d+.027*Math.sin(u*PI));
      q[1]+=.033*Math.sin(u*PI);
      return q;
    };
    g.patch(h?7:m?4:1,h?6:m?3:1,paint,(u,v)=>fairing(u,v),s>0);
    if(m){
      g.patch(7,1,carbon,(u,v)=>fairing(u,.157+.189*v+.071*u,.004),s>0);
      g.patch(7,1,accent,(u,v)=>fairing(u,.301+.052*v+.075*u,.008),s>0);
      g.patch(7,1,reflector,(u,v)=>fairing(u,.357+.024*v+.076*u,.009),s>0);
    }
    const lamp=(u,v,d)=>nose(s*mix(.081,.84,u),mix(.284,.578,v)+.095*u,d);
    g.patch(h?8:3,2,black,(u,v)=>lamp(u,v,.012),s>0);
    g.patch(h?6:2,1,head,(u,v)=>lamp(mix(.107,.817,u),mix(.293,.591,v),.022),s>0);
    if(m){
      g.patch(6,1,running,(u,v)=>lamp(mix(.074,.921,u),mix(.767,.92,v),.023),s>0);
      g.tube([nose(s*.98,.498),[s*.164,.934,-.574],[s*.147,.885,-.466]],.027,black,6);
      g.oval([s*.211,.911,-.77],[.032,.024,.038],signal,7,4);
    }
  }
  g.patch(m?6:2,2,black,(u,v)=>{
    const f=nose(u*2-1,0);
    return lerp3(f,[(u*2-1)*.139,.706,-.465],v);
  });
  if(m){
    const screen=(u,v)=>[u*(.196-.052*v),.979+.315*v-.036*u*u,-.771+.236*v+.088*u*u];
    panes.patch(h?10:5,h?6:2,darkGlass,(u,v)=>screen(u*2-1,v),true);
    g.tube(seq(h?10:5,t=>screen(t*2-1,1)),.005,black,4);
    g.box([0,1.071,-.588],[.196,.109,.059],rubber,h?.018:0);
    g.box([0,1.074,-.556],[.153,.073,.009],visor);
    for(const s of [-1,1]){
      g.tube([screen(s,0),screen(s,.476)],.014,graphite,5);
      g.rig(J.BARS,[0,.956,-.507]);
      g.tube([[0,.956,-.507],[s*.158,1.018,-.474],[s*.279,1.034,-.403],[s*.384,1.034,-.399]],.016,alloy,7);
      g.tube([[s*.284,1.033,-.407],[s*.384,1.034,-.394]],.023,black,8,true);
      g.tube([[s*.254,1.047,-.473],[s*.328,1.144,-.498],[s*.378,1.178,-.499]],.009,alloy,6);
      g.oval([s*.369,1.179,-.494],[.069,.042,.024],black,h?11:7,h?6:4);
      g.oval([s*.369,1.179,-.477],[.061,.034,.011],steel,h?10:6,h?6:3);
      g.tube([[s*.255,1.036,-.435],[s*.276,1.038,-.482],[s*.365,1.044,-.46]],.007,alum,5);
      g.rig();
      if(h){
        g.tube([[s*.269,1.018,-.416],[s*.242,.98,-.48],[s*.173,.93,-.503],[s*.108,.861,-.55]],.006,black,5);
        for(const y of [.129,.282])g.oval(screen(s*.819,y),[.009,.009,.009],steel,6,4);
      }
    }
  }
}

export function motorcycle(g,panes,p){
  mechanical(g,p);
  trim(g,panes);
  rider(g);
}
function rider(g){
  const h=g.hi,m=g.medium;
  g.rig(J.OCCUPANT,[0,.888,.123]);
  const rings=[
    [.84,.139,.133,.141],[.926,.169,.127,.144],[.984,.164,.119,.093],
    [1.026,.17,.119,.062],[1.051,.155,.124,.049],[1.137,.164,.119,.034],
    [1.224,.19,.13,-.003],[1.289,.213,.129,-.03],[1.34,.203,.11,-.052],
    [1.368,.143,.081,-.071],[1.393,.098,.078,-.09]
  ];
  const jacket=(u,v,d=0)=>{
    const i=Math.min(9,Math.floor(v*10)),k=v*10-i;
    const q=rings[i].map((x,j)=>mix(x,rings[i+1][j],k));
    const a=u*TAU;
    const pleat=(.001+.002*(v<.56))*Math.sin(a*9+v*PI);
    return [(q[1]+d+pleat)*Math.sin(a),q[0],q[3]+(q[2]+d+pleat)*Math.cos(a)];
  };
  g.patch(h?18:m?10:6,h?10:m?7:4,backing,(u,v)=>jacket(u,v));
  if(m){
    g.patch(h?18:10,1,cloth,(u,v)=>jacket(u,.202+.089*v,.005));
    g.patch(h?18:10,1,reflector,(u,v)=>jacket(u,.273+.014*v,.008));
  }
  g.tube([[0,1.346,-.066],[0,1.466,-.099]],[.087,.069],tire,m?9:6);
  for(const s of [-1,1]){
    const a=[s*.096,.919,.167],b=[s*.231,.654,-.116],c=[s*.207,.407,.157];
    const elbow=[s*.277,1.132,-.179],shoulder=[s*.184,1.277,-.03],hand=[s*.321,1.043,-.407];
    // Trousers, knee pads and a pair of boots resting on the rider pegs.
    g.tube([a,lerp3(a,b,.28),lerp3(a,b,.82),b,lerp3(b,c,.29),lerp3(b,c,.51),c],
      [.108,.112,.08,.078,.061,.079,.05],cloth,h?11:m?8:5);
    g.oval([s*.218,.381,.089],[.062,.066,.127],sole,h?11:m?8:5,h?6:4);
    g.tube([shoulder,lerp3(shoulder,elbow,.35),lerp3(shoulder,elbow,.9),elbow,lerp3(elbow,hand,.231),lerp3(elbow,hand,.788),hand],
      [.083,.077,.066,.058,.069,.047,.039],backing,h?11:m?8:5);
    g.oval(shoulder,[.078,.084,.091],cloth,h?15:6,h?9:3);
    g.oval(hand,[.056,.054,.068],tire,h?10:6,h?6:4);
    if(m){
      g.oval(add(b,[.029*s,-.004,-.017]),[.056,.084,.064],graphite,h?9:6,h?6:4);
      g.tube([c,lerp3(c,b,.29)],[.072,.068],sole,h?9:6);
      g.oval([s*.222,.346,.082],[.064,.024,.142],tire,h?11:6,h?5:3);
      g.tube([lerp3(shoulder,elbow,.386),lerp3(shoulder,elbow,.479)],[.078,.077],reflector,h?11:7);
      g.tube([lerp3(shoulder,elbow,.482),lerp3(shoulder,elbow,.524)],[.078,.077],accent,h?11:7);
      g.tube([lerp3(elbow,hand,.642),lerp3(elbow,hand,.779)],[.062,.057],rubber,h?9:6);
      g.tube([lerp3(elbow,hand,.711),lerp3(elbow,hand,.749)],.061,reflector,h?9:6);
      g.oval(add(elbow,[s*.031,.004,.014]),[.044,.075,.064],rubber,h?14:6,h?9:3);
      g.tube([[s*.136,1.334,.061],[s*.166,1.33,-.088],[s*.159,1.25,-.137],
        [s*.169,1.151,-.065],[s*.164,1.083,.088],[s*.103,1.124,.153]],.023,graphite,h?8:5);
    }
    if(h){
      // Hinged elbow shell, protective shoulder cap and accordion cuffs.
      for(let i=0;i<5;i++){
        const t=.827+i*.039;
        g.tube([lerp3(elbow,hand,t),lerp3(elbow,hand,t+.021)],[.048-.001*i,.048-.001*i],graphite,10);
      }
      for(let j=0;j<4;j++){
        g.tube(seq(7,t=>{
          const y=.049*(t-.5)*2;
          const z=.025*(j-1.5)+.005*Math.cos(t*PI);
          const off=.043*Math.sqrt(Math.max(.01,1-(y/.075)**2-(z/.064)**2));
          return add(elbow,[s*(.031+off),y+.004,z+.014]);
        }),.003,stitch,4);
      }
      g.tube(seq(10,t=>add(shoulder,[s*.068*Math.sin(t*PI),.063-.041*Math.sin(t*PI),.061*Math.cos(t*PI)])),.0039,graphite,5);
      for(const t of [.243,.313,.399]){
        const seam=lerp3(a,b,t);
        g.tube([add(seam,[s*.088,.019,-.051]),add(seam,[s*.101,.029,-.018]),add(seam,[s*.115,-.001,.026])],.0028,stitch,4);
      }
      g.tube([add(shoulder,[s*.039,.052,.036]),add(shoulder,[s*.059,.052,.005]),add(shoulder,[s*.06,.043,-.041])],.005,stitch,4);
      g.tube([[s*.186,1.372,-.028],[s*.141,1.399,-.104],[s*.095,1.382,-.143]],.021,rubber,6);
      g.tube([[s*.211,.936,.12],[s*.257,.821,.015],[s*.294,.666,-.088],
        [s*.271,.536,.028],[s*.273,.421,.151]],.0046,stitch,4);
      g.tube([[s*.246,1.329,-.073],[s*.267,1.246,-.08],[s*.317,1.182,-.146]],.0057,reflector,5);
      g.tube([[s*.341,1.138,-.214],[s*.354,1.116,-.264],[s*.357,1.088,-.322]],.005,accent,5);
      g.tube([[s*.254,.383,-.021],[s*.274,.391,.016],[s*.285,.412,.117]],.005,stitch,4);
      for(let j=0;j<4;j++){
        const x=s*(.292+j*.018);
        g.tube([[x,1.077,-.438],[x,1.052,-.459],[x,1.021,-.448],[x,1.013,-.416]],.011,graphite,6);
        g.oval([x,1.082,-.437],[.009,.01,.012],cloth,6,3);
      }
      g.tube([add(hand,[-s*.025,.003,.004]),[s*.282,1.021,-.407],[s*.296,1.009,-.431]],.016,sole,6);
    }
  }
  // Profiled weatherproof pack with webbing and retroreflective chevrons.
  const bag=(x,y,z)=>[x,1.168+y,.204+z-.422*y];
  g.oval(bag(0,0,0),[.151,.194,.092],rubber,h?16:m?10:6,h?10:5,t=>[t[0],t[1],t[2]-.422*t[1]]);
  if(m){
    g.oval(bag(0,-.012,.066),[.132,.153,.063],cloth,h?14:8,h?8:4,t=>[t[0],t[1],t[2]-.422*t[1]]);
    g.tube(seq(h?20:11,t=>bag(.119*Math.cos(t*TAU),.152*Math.sin(t*TAU)-.009,.073)),.007,black,h?6:4);
    g.tube([bag(-.047,.172,0),bag(-.038,.214,.005),bag(.038,.214,.005),bag(.047,.172,0)],.009,backing,6);
    for(const s of [-1,1]){
      g.tube([bag(s*.009,.064,.121),bag(s*.081,.091,.098)],.009,reflector,5);
      g.tube([bag(s*.009,.033,.128),bag(s*.076,.059,.112)],.006,accent,5);
      if(h){
        g.tube([bag(s*.118,.059,.079),bag(s*.129,-.033,.077),bag(s*.091,-.123,.086)],.004,stitch,4);
        g.tube([bag(s*.068,-.088,.101),bag(s*.011,-.117,.11)],.005,stitch,4);
        g.box(bag(s*.114,.022,.089),[.013,.027,.014],alloy);
      }
    }
    g.box(bag(0,-.048,.124),[.087,.031,.012],black,h?.005:0);
    if(h)for(let i=-3;i<=3;i++)g.box(bag(i*.01,-.048,.133),[.006,.01,.004],i===0?accent:alum);
  }
  helmet(g);
  g.rig();
}

function helmet(g){
  const h=g.hi,m=g.medium,center=[0,1.516,-.134];
  g.rig(J.HEAD,center);
  const rings=[
    [-.124,.079,.088,.118],[-.119,.103,.11,.164],[-.102,.112,.132,.178],
    [-.065,.12,.149,.174],[-.008,.124,.157,.161],[.039,.123,.153,.148],
    [.079,.115,.135,.135],[.108,.096,.117,.113],[.128,.073,.094,.09],
    [.144,.048,.059,.06],[.152,.007,.009,.01]
  ];
  const place=(a,v,d=0)=>{
    const i=Math.min(9,Math.floor(v*10)),k=v*10-i;
    const [y,w,back,face]=rings[i].map((x,j)=>mix(x,rings[i+1][j],k));
    const s=Math.sin(a),c=Math.cos(a);
    return add(center,[(w+d)*s,y+Math.min(0,y)*.179*c,-(c>0?face+d:back+d)*c]);
  };
  const band=(u0,u1,v0,v1,mat,d=0,n=h?24:m?14:8,ny=h?6:m?3:2)=>{
    g.patch(n,ny,mat,(u,v)=>place(mix(u0,u1,u),mix(v0,v1,v),d),true);
  };
  band(-PI,PI,.06,1,shell,0,h?36:m?14:7,h?17:m?7:4);
  band(-PI,PI,.0,.087,sole,.001,h?19:9,1);
  band(-1.57,1.57,.281,.647,black,.004,h?20:9,h?5:2);
  band(-1.46,1.46,.319,.618,visor,.009,h?18:9,h?5:2);
  if(!m)return;
  band(-1.363,1.363,.592,.604,alloy,.01,h?16:9,1);
  band(-.331,.331,.159,.241,graphite,.005,6,2);
  band(-.247,.247,.178,.213,black,.007,6,1);
  for(const s of [-1,1]){
    const pivot=place(s*1.516,.453,.008);
    g.wheel(pivot,[[0,.022],[s*.009,.018],[s*.009,0]],black,h?11:7,s<0);
    band(s*1.63,s*PI,.228,.274,graphite,.004,8,1);
    band(s*1.614,s*PI,.284,.303,accent,.004,8,1);
    if(h){
      g.wheel(pivot,[[s*.009,.012],[s*.012,0]],alloy,8,s<0);
      band(s*.314,s*.491,.715,.853,graphite,.005,4,4);
      band(s*.384,s*.417,.736,.836,black,.008,2,3);
      band(s*2.318,s*2.941,.524,.568,graphite,.005,6,1);
      g.tube(seq(12,t=>place(s*mix(.461,1.425,t),mix(.105,.264,t),.002)),.003,black,4);
      g.tube(seq(7,t=>place(s*mix(1.757,2.921,t),.686,.003)),.003,alloy,4);
    }
  }
  if(h){
    g.box(place(-1.739,.221,.009),[.017,.055,.071],black,.007);
    g.oval(place(-1.751,.235,.018),[.009,.018,.017],graphite,9,4);
    g.oval(place(PI,.333,.004),[.031,.015,.006],oil,12,5);
    g.tube([place(PI-.113,.337,.012),place(PI+.113,.337,.012)],.003,reflector,4);
  }
}
