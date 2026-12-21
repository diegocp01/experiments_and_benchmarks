import {PI,TAU,S,J,mix,add,seq,paint,black,rubber,graphite,tire,glass,darkGlass,red,rear,signal,head,steel,alum,inset,shadow,leather} from './form.js';
import {plate} from './fascia.js';
import {person} from './people.js';

const green=[S.FABRIC,0x177447], lime=[S.FABRIC,0x97a937], gold=[S.FABRIC,0xf6ad3e],
  white=[S.FABRIC,0xe1e3de], redHub=[S.GLOSS,0x99221c], skirt=[S.SKIRT,0x212326],
  beacon=[S.MARKER,0xe34808], shade=[S.FABRIC,0x1a2630], route=[S.ROUTE,0xffffff],
  district=[S.DISTRICT,0xffffff];

function opening(g,s,W,start,end,high,base,r,bus){
  const lo=bus?.258:.361;
  const fender=r+.102;
  const cut=h=>Math.min(high,h);
  const mids=[-base/2,...(bus?[base/2]:[])];
  const stops=[start];
  for(const hub of mids){
    stops.push(hub-fender-.029,...seq(g.hi?13:7,u=>hub-Math.cos(PI*u)*fender),hub+fender+.029);
  }
  stops.push(end);
  function bottom(z){
    const d=Math.abs(z)-base/2;
    return Math.abs(d)-fender<.0001?r+Math.sqrt(Math.max(0,fender*fender-d*d)):lo;
  }
  const skin=(u,z)=>[s*(W-(1-u)**4*.032),mix(bottom(z),high,u),z];
  g.patch(g.hi?5:2,stops,paint,skin,s<0);
  for(const hub of mids){
    const zz=stops.filter(z=>Math.abs(z-hub)<fender+.031);
    g.patch(1,zz,inset,(u,z)=>[s*(W-.032-u*.409),bottom(z),z],s>0);
    g.patch(1,zz,shadow,(u,z)=>[s*(W-.441),mix(lo,bottom(z),u),z],s<0);
    const pts=zz.map(z=>[s*(W-.013),bottom(z),z]);
    g.tube(pts,.027,bus?rubber:paint,g.hi?6:4);
    g.box([s*(W-.173),.279,hub+fender+.074],[.279,.375,.029],tire);
  }
}
function mirrors(g,bus,W,L){
  for(const s of [-1,1]){
    const x=(W+.196)*s,y=bus?2.253:2.114,z=-L+.071;
    g.rig(J.DOOR);
    g.tube([[s*(W-.021),y+.384,z+.31],[x,y+.354,z+.069],[x,y+.307,z],[x,y,z]],.027,black,6);
    g.box([x,y,z],[.183,.363,.101],rubber,g.hi?.034:0);
    g.box([x,y,z+.061],[.146,.319,.021],alum);
    if(g.hi){
      g.box([x,y-.224,z],[.169,.119,.108],rubber,.018);
      g.box([x,y-.224,z+.068],[.139,.094,.023],steel);
      g.tube([[x,y-.289,z+.021],[s*(W-.035),y-.381,z+.317]],.017,graphite,5);
    }
    g.rig();
  }
}
function seat(g,x,y,z){
  g.box([x,y-.283,z+.196],[.457,.454,.144],shade);
  g.box([x,y-.041,z+.198],[.272,.19,.12],leather);
}
function commercialGlass(g,panes,p,bus){
  const W=p.w/2-(bus?0:.056),L=p.l/2,h=g.hi,gl=panes;
  const low=bus?1.233:1.473,high=bus?2.689:2.42;
  const front=(u,v,d=0)=>[u*(W-.055),mix(low,high,v)+.042*(1-u*u),
    -L+.044+.092*v+.09*u*u+.113*u**8-d];
  gl.patch(h?11:5,h?5:2,glass,(u,v)=>front(u*2-1,v),true);
  for(const t of [-1,1]){
    const glassSide=[t*W,1.582,-L+.225];
    g.tube(seq(6,v=>front(t,v,.004)),.062,paint,6);
    g.tube(seq(5,v=>front(t*.928,v,.003)),.023,black,5);
    if(h){
      const pt=(x,y)=>front(x*t,y,.021);
      g.tube([pt(.576,.008),pt(.575,.156),pt(bus?.286:.354,bus?.721:.237)],.016,black,5);
      g.tube([pt(.462,bus?.31:.112),pt(.184,bus?.907:.307)],.011,black,5);
    }
  }
  for(const v of [0,1])g.tube(seq(h?14:6,u=>front(2*u-1,v,.002)),.051,black,7);
  if(bus)g.tube([front(0,0,.003),front(0,1,.003)],.022,black,6);
  g.box([0,low-.012,-L+.301],[W*1.783,.169,.492],rubber);
  const y=bus?1.945:1.984,z=-L+(bus?.944:1.069);
  seat(g,-.599,y,z);
  if(!bus)seat(g,.548,y,z);
  if(h){
    person(g,[-.599,y,z],0,1,true);
    g.tube([[-.588,y-.549,z-.741],[-.588,y-.388,z-.463]],.046,black,5);
    g.box([0,high-.072,-L+.264],[.339,.103,.046],graphite);
  }else{
    g.rig(J.HEAD,[-.599,y,z]);
    g.oval([-.599,y,z],[.09,.117,.106],[S.SKIN,0xaf7a65],7,4);
    g.oval([-.599,y+.041,z+.021],[.098,.094,.117],[S.HAIR,0x271e1c],7,4);
    g.rig();
  }
}

function busBody(g,panes,p){
  const {w,l,h,base,r}=p,W=w/2,L=l/2,m=g.medium,hi=g.hi;
  const gl=panes;
  if(!m){
    g.box([0,.921,0],[w,1.212,l],paint);
    g.box([0,2.13,0],[w-.041,1.257,l-.061],glass);
    g.box([0,2.923,0],[w,.357,l],paint);
    for(const s of [-1,1])g.quad([W*s,1.163,-L],[W*s,1.422,-L],[W*s,1.163,L],[W*s,1.422,L],green,s<0);
  }else{
    // White coach with the green bay commuter band and folded front doors.
    for(const s of [-1,1]){
      opening(g,s,W,-L+.206,L-.217,1.542,base,r,true);
      const nose=-L+.265,back=L-.206;
      const shell=(y,d,t,mat,z=(nose+back)/2,length=back-nose)=>g.box([s*(W-.011),y,z],[d,t,length],mat);
      shell(1.277,.052,.197,green);
      shell(1.428,.053,.103,lime);
      shell(1.361,.054,.021,gold);
      shell(1.553,.047,.083,black);
      shell(.422,.045,.046,rubber,0,base-1.314);
      for(let i=0;i<9;i++){
        const a=mix(nose,back,i/9),b=mix(nose,back,(i+1)/9);
        const door=s>0&&i===0;
        const y=i===0&&s<0?1.497:1.571;
        if(door){
          for(let k=0;k<2;k++){
            const mid=a+(b-a)*(.25+k*.5);
            g.box([s*W,.949,mid],[.036,1.37,.632],black);
            g.box([s*(W+.018),.957,mid],[.022,1.101,.507],glass);
            g.box([s*(W+.023),2.123,mid],[.017,1.24,.037],black);
          }
        }
        gl.patch(hi?3:1,hi?3:1,i===0?glass:darkGlass,(u,v)=>[s*(W-.012+.014*Math.sin(v*PI)),mix(y,2.719,v),mix(a,b,u)],s>0);
        g.box([s*(W-.019),(y+2.712)*.5,a],[.081,2.741-y,.081],black);
        if(i>0)g.box([s*(W+.007),2.429,(a+b)/2],[.018,.031,b-a],graphite);
        if(!hi&&i>0){
          const z=(a+b)*.5;
          g.box([s*.915,1.861,z-.318],[.438,.526,.153],shade);
          g.box([s*.915,1.861,z+.318],[.438,.526,.153],shade);
        }
        if(hi&&i>0){
          const z=(a+b)*.5;
          for(const d of [-.298,.29]){
            const x=s*.923;
            g.box([x,1.836,z+d+.16],[.441,.536,.111],shade);
            g.box([x,2.074,z+d+.162],[.343,.119,.124],leather);
            if((i+(s>0?1:0)+(d>0?1:0))%3!==0){
              const local=(i*47+(s>0?17:3)+(d>0?167:0))%3;
              const color=[0x3e3833,0x343d4c,0x572c32][local];
              g.oval([x,1.783,z+d-.009],[.173,.212,.093],[S.FABRIC,color],7,4);
              g.oval([x,2.088,z+d],[.085,.122,.104],[S.SKIN,0x9b6c56],8,4);
              g.oval([x,2.135,z+d+.021],[.091,.092,.102],[S.HAIR,0x402719],7,4);
            }
          }
        }
      }
      g.box([s*(W-.026),1.984,back],[.069,1.471,.093],black);
      if(hi){
        // Luggage compartment doors, service panels, recessed catches.
        for(let i=0;i<4;i++){
          const z0=-2.512+i*1.256,z1=z0+1.241;
          g.tube([[s*(W+.003),1.11,z0],[s*(W+.003),.461,z0],[s*(W+.003),.461,z1],[s*(W+.003),1.11,z1]],.004,graphite,3);
          g.box([s*(W+.012),.977,(z0+z1)/2],[.024,.051,.167],graphite);
        }
        for(let i=0;i<10;i++)g.box([s*(W+.012),.572+.054*i,L-.989],[.019,.019,1.227],rubber);
        for(let i=0;i<4;i++)g.box([s*(W+.009),1.134,mix(-L+.398,L-.407,i/3)],[.031,.047,.099],beacon);
      }
    }
    g.box([0,.667,0],[1.371,.511,l-.527],shadow);
    g.box([0,1.251,0],[w-.151,.344,l-.391],inset);
    g.box([0,.752,-L+.215],[w-.018,.981,.375],paint,.082);
    g.box([0,1.488,L-.157],[w-.017,2.457,.306],paint,.097);
    g.box([0,2.909,0],[w,.441,l-.074],paint,.116);
    g.box([0,3.167,.459],[w-.593,.273,l*.573],graphite,hi?.073:0);
    g.box([0,2.866,-L+.067],[w-.176,.331,.139],black);
    g.patch(1,1,route,(u,v)=>[(.5-u)*2.024,2.756+v*.231,-L-.009]);
    g.patch(1,1,route,(u,v)=>[(u-.5)*1.739,2.735+v*.246,L+.01]);
    for(const s of [-1,1]){
      g.patch(1,1,district,(u,v)=>[s*(W+.003),2.784+.22*v,mix(-L+1.729,-L+5.348,s>0?1-u:u)]);
      g.box([s*(W-.271),1.967,L-.019],[.169,1.189,.139],paint);
      for(let i=0;i<3;i++){
        g.box([s*(W-.237),.708+i*.172,L+.011],[.221,.147,.046],i===1?signal:rear);
        g.box([s*(W-.197),2.914+i*.037,L+.036],[.136,.037,.011],rear);
      }
    }
    commercialGlass(g,panes,p,true);
    mirrors(g,true,W,L);
    for(const s of [-1,1])g.box([0,.421,s*(L-.029)],[w+.016,.251,.209],skirt,.042);
    g.box([0,1.926,L+.007],[w-.681,.946,.021],graphite);
    for(let k=0;k<14;k++)g.box([0,1.484+k*.067,L+.019],[w-.648,.041,.033],paint);
    for(const s of [-1,1]){
      g.box([0,1.249,s*(L-.005)],[w-.145,.138,.049],green);
      g.box([0,1.145,s*(L-.005)],[w-.145,.073,.05],gold);
      for(let j=0;j<5;j++)g.box([-.858+.429*j,3.071,s*(L-.072)],[.123,.058,.043],s>0?red:beacon);
    }
    // Folded bicycle rack in front of the bumper.
    if(hi){
      for(const x of [-.666,-.186,.291,.714])g.tube([[x,.466,-L-.098],[x,.86,-L-.085],[x,.921,-L-.019]],.018,black,6);
      for(const y of [.579,.814])g.tube([[-.739,y,-L-.104],[.783,y,-L-.104]],.02,black,6);
      for(let k=0;k<9;k++)g.box([0,3.307,-2.259+.345*k],[1.625,.022,.057],inset);
    }
  }
  for(const s of [-1,1]){
    if(m)g.box([s*.983,.758,-L+.002],[.436,.199,.084],inset);
    g.box([s*.968,.769,-L-.041],[.246,.115,.037],head);
    if(m)g.box([s*1.14,.759,-L-.041],[.061,.111,.039],signal);
    if(!m)g.box([s*(W-.205),.952,L+.017],[.215,.146,.046],rear);
  }
  if(m){
    plate(g,.016,.911,L+.011);
    plate(g,.012,.968,-L-.056,-1);
  }
}

function boxTruck(g,panes,p){
  const {w,l,h,base,r}=p,W=w/2,L=l/2,m=g.medium,hi=g.hi;
  const cab=2.486,cW=W-.056,z0=-L+cab+.121,span=L-z0,center=(L+z0)*.5;
  const gl=panes;
  g.box([0,.674,0],[1.422,.447,l-.374],inset);
  g.box([0,2.371,center],[w-.09,2.511,span],[S.FABRIC,0xd7d9d6],m?.074:0);
  g.box([0,1.116,center],[w,.128,span],alum);
  if(!m){
    g.box([0,.966,-L+cab*.5],[2*cW,.893,cab],paint);
    g.box([0,1.989,-L+cab*.5],[2*cW-.098,1.161,cab-.046],glass);
  }else{
    g.box([0,.932,-L+.214],[2*cW-.006,1.073,.361],paint,.091);
    g.box([0,1.308,-L+cab*.5],[2*cW-.146,.276,cab-.199],paint);
    g.box([0,1.889,-L+cab-.262],[2*cW-.041,1.179,.527],paint,.041);
    for(const s of [-1,1]){
      opening(g,s,cW,-L+.211,-L+cab,1.439,base,r,false);
      gl.patch(2,2,glass,(u,v)=>[s*(cW-.021+.013*Math.sin(v*PI)),mix(1.418,2.504,v),mix(-L+.166,-L+cab-.399,u)],s>0);
      g.box([s*(cW-.043),1.965,-L+1.61],[.094,1.112,.061],black);
      g.box([s*(cW-.037),1.962,-L+cab-.311],[.091,1.103,.439],paint);
      g.box([s*cW,1.308,-L+cab-.56],[.046,.167,.063],black);
      g.box([s*cW,1.408,-L+1.015],[.061,.057,1.712],black);
      g.box([s*(W-.026),h-.106,center],[.056,.119,span-.04],steel);
      g.box([s*(W-.034),2.364,z0+.084],[.047,2.418,.124],alum);
      g.box([s*(W-.026),2.364,L-.071],[.05,2.449,.143],steel);
      g.patch(2,1,[S.MARK,0xffffff],(u,v)=>[s*(W-.04),1.574+1.537*v,mix(z0+.351,L-.347,s>0?1-u:u)]);
      g.box([s*(W-.412),.724,-.081],[.674,.543,1.121],graphite,hi?.077:0);
      if(hi){
        for(let k=0;k<14;k++){
          const z=mix(z0+.149,L-.152,k/13);
          g.box([s*(W-.002),1.139,z],[.019,.061,.386],k%2?red:white);
          for(let j=0;j<=2;j++)g.box([s*(W-.041),1.294+1.109*j,z],[.014,.021,.021],alum);
        }
        for(const z of [-.461,.331])g.box([s*(W-.372),.728,z],[.631,.557,.053],steel);
        g.box([s*(W-.179),.521,base*.5+.64],[.366,.722,.071],tire);
        g.tube([[s*cW,.991,-L+.273],[s*cW,1.377,-L+.268],[s*cW,1.443,-L+2.155],[s*cW,.967,-L+2.16]],.006,graphite,4);
      }
      g.box([s*(W-.067),2.338,L-.022],[.084,2.494,.062],alum);
      g.box([s*.584,2.378,L+.022],[.039,2.421,.047],steel);
      g.box([s*.614,1.973,L+.054],[.243,.071,.032],graphite);
      for(let i=0;i<5;i++)g.box([s*(W-.187),1.411+i*.447,L+.018],[.26,.041,.049],alum);
      g.box([s*.543,3.584,L+.004],[.174,.054,.01],red);
      g.box([s*(W-.174),3.451,z0+.231],[.053,.079,.183],beacon);
    }
    g.box([0,2.34,L+.013],[.014,2.326,.017],graphite);
    g.box([0,1.16,L-.018],[w,.149,.088],alum);
    for(let k=0;k<8;k++)g.box([-.997+.283*k,1.145,L+.037],[.27,.064,.021],k%2?red:white);
    for(let i=0;i<3;i++){
      g.box([-.218+.218*i,3.589,L+.013],[.085,.043,.023],red);
      g.box([-.227+.227*i,2.651,-L+.05],[.108,.043,.113],beacon);
    }
    commercialGlass(g,panes,p,false);
    mirrors(g,false,cW,L);
    g.box([0,.422,-L+.061],[w-.036,.267,.273],paint,.049);
    g.box([0,.844,-L+.027],[1.652,.477,.071],inset);
    for(let k=0;k<4;k++)g.box([0,.672+k*.108,-L-.016],[1.538,.073,.033],paint);
    g.box([0,1.141,-L+.023],[.429,.074,.034],alum);
    plate(g,0,.392,-L-.084,-1);
    plate(g,0,.855,L+.056);
    for(const s of [-1,1]){
      g.box([s*.669,.687,L-.148],[.117,.792,.191],rubber);
      g.box([s*.979,.791,-L+.014],[.318,.429,.107],black);
      g.box([s*1.003,.901,-L-.038],[.249,.133,.03],alum);
      g.box([s*1.112,.881,-L-.054],[.073,.139,.021],signal);
      g.box([s*.879,.863,L-.023],[.487,.181,.072],inset);
    }
  }
  g.box([0,2.557,-L+cab/2],[2*cW,.257,cab],paint,m?.074:0);
  g.box([0,.375,L-.071],[w-.183,.164,.123],alum);
  for(const s of [-1,1]){
    g.box([s*.979,.706,-L-.037],[.261,.143,.067],head);
    g.box([s*.917,.862,L+.027],[.254,.136,.057],rear);
    if(m)g.box([s*1.103,.858,L+.029],[.082,.136,.057],signal);
  }
}
export function rig(g,panes,p,bus){
  if(bus)busBody(g,panes,p);
  else boxTruck(g,panes,p);
}
