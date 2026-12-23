import * as T from 'three';
import {batch,tau} from './kit.js';
import {peak} from './overalls.js';
import {anchor} from './duties.js';
import {pitTools} from './pitTools.js';

const black=0x15171e,rubber=0x282a2d,metal=0x696c71,steel=0xc0c3c5,red=0xf32616;
const zAxis=[Math.PI/2,0,0],xAxis=[0,0,Math.PI/2];
const k='gear';
export const surface={fixed:0,team:1,trim:2,flag:3,barrel:4,lens:5,visor:6,orange:7};

// Every attachment has one rigid joint. Its absolute frame is solved together
// with the actor's skeleton, so a lens or radio stays attached during a pan.
export function equipment(role,far){
  const b=batch(role,{gear:{userData:{}}}),socket=[],mark=[];
  function tag(j,part=surface.fixed,start,custom){
    const n=b.pools.get(k)?.p.length/3||0;
    while(socket.length<n){socket.push(j);mark.push(custom?custom[mark.length-start]:part)}
  }
  const crew=role==='crew'||role==='headset',marsh=['flag','marshal','radio'].includes(role);
  const media=role==='photographer'||role==='camera';
  const pit=role==='gun'||role==='tyre'||role==='jack';
  const head=part=>tag(anchor.head,part),body=part=>tag(anchor.grip,part);
  const n=far?7:16;
  const rounded=(c,x,y,z,w,h,d,r)=>far?b.box(k,c,x,y,z,w,h,d):b.round(k,c,x,y,z,w,h,d,r);
  function barrel(c,x,y,z0,z1,r,s=r,open=false){
    b.cyl(k,c,x,y,(z0+z1)*.5,r,z1-z0,s,zAxis,n,open);
  }
  // Paneled team and official caps. Use the same curved bill as the podium.
  if(pit)pitTools(b,role,far,tag);
  else if(role!=='camera'){
    b.at(0,.038,-.093,[-.043,0,0],()=>{
      const shell=new T.SphereGeometry(1,far?8:18,far?4:8,0,tau,0,Math.PI*.559);
      const color=crew?0xffffff:marsh?0xf3ede0:0x252934;
      b.add(shell,k,color,0,0,0,.095,.091,.122);
      if(far)b.box(k,color,0,-.012,.136,.146,.011,.102);
      else b.add(peak(13),k,color);
      head(crew?surface.team:0);
      if(!far){
        b.ball(k,metal,0,.092,0,.006,.003,.006,null,6);
        for(const i of [-1,1]){
          b.tube(k,marsh?0xd4cdbd:0x36373c,[[0,.091,.003],[.034*i,.081,.041],[.055*i,.047,.081],[.066*i,.002,.092]],.00091,8,4);
          b.ball(k,black,.076*i,.051,-.024,.002,.0031,.0031,null,5);
        }
        b.add(new T.SphereGeometry(1,9,4,Math.PI*.5-.48,.96,1.018,.489),k,marsh?0xe92a23:0xf0e8dc,0,0,0,.096,.092,.123);
        head(crew?surface.trim:0);
        for(let i=-1;i<=1;i++)b.box(k,marsh?0xfff5ed:0x151b27,.011*i,.027,.119,.007,.021,.002,[-.132,0,-.32]);
      }
    });
    head();
  }
  if(crew||role==='radio'||role==='camera'){
    const ear=role==='camera'?.11:.113;
    for(const d of [-1,1]){
      b.cyl(k,rubber,d*.091,-.015,-.092,.048,.026,.048,xAxis,n);
      b.cyl(k,black,d*ear,-.015,-.092,.043,.026,.039,xAxis,n);
      head();
      b.cyl(k,crew?0xffffff:0xd33118,d*(ear+.013),-.015,-.092,.034,.011,.032,xAxis,n);
      head(crew?surface.team:0);
      if(!far){
        b.rod(k,metal,[d*.117,.003,-.106],[d*.102,.068,-.101],.003,.003,6);
        b.rod(k,metal,[d*.117,.003,-.076],[d*.102,.068,-.086],.003,.003,6);
        b.cyl(k,rubber,d*.131,-.018,-.096,.014,.01,.014,xAxis,n);
        b.cyl(k,steel,d*.136,-.018,-.096,.003,.002,.003,xAxis,n);
        b.rod(k,black,[d*.105,.04,-.09],[d*.098,.075,-.093],.0061,.0061,5);
      }
    }
    if(!far){
      const arc=[[-.105,.056,-.09],[-.066,.126,-.09],[.066,.126,-.09],[.105,.056,-.09]];
      for(const dz of [-.011,.011])b.tube(k,rubber,arc.map(([x,y,z])=>[x,y,z+dz]),.0041,11,5);
      b.tube(k,black,[[-.067,.123,-.09],[0,.145,-.09],[.067,.123,-.09]],.012,8,6);
      b.tube(k,rubber,[[.119,-.017,-.091],[.092,-.065,.006],[.038,-.067,.043]],.0029,11,5);
      b.ball(k,black,.031,-.067,.043,.016,.0086,.0084,[0,.38,0],8);
    }
    head();
  }else if(!media&&!pit&&!far){
    for(const d of [-1,1]){
      b.ball(k,0x263342,d*.033,-.002,.021,.032,.022,.006,[0,.28*d,0],12);head(surface.visor);
      b.tube(k,rubber,[[d*.061,.004,.015],[d*.073,.004,-.022],[d*.082,.008,-.095],[d*.083,-.003,-.12]],.0028,7,5);
    }
    b.box(k,black,0,.003,.023,.017,.004,.006);
    head();
  }

  if(role==='official'){
    b.box(k,0x151e29,0,0,0,.237,.295,.012);
    if(!far){
      b.box(k,0xf0ebda,0,0,-.008,.211,.276,.004);
      b.box(k,0xc82b1b,0,.089,-.0103,.163,.018,.001);
      for(let j=0;j<14;j++){
        b.box(k,metal,-.021,.061-.013*j,-.0103,.131,.0013,.001);
        b.box(k,j%3===0?0xc4562e:0x214f4e,.066,.061-.013*j,-.0103,.028,.0026,.001);
      }
      b.box(k,steel,0,.126,-.014,.091,.033,.008);
      b.box(k,black,0,.133,-.019,.073,.007,.003);
    }
    body();
  }
  if(role==='flag'){
    b.cyl(k,0xad875e,0,.369,0,.011,1.179,.011,null,n);
    b.cyl(k,black,0,-.054,0,.014,.252,.014,null,n);
    if(!far)b.ball(k,rubber,0,.961,0,.014,.016,.014,null,7);
    body();
    b.add(new T.PlaneGeometry(.684,.461,far?7:18,far?4:10),k,0xffffff,-.347,.716,0);
    body(surface.flag);
  }
  if(role==='photographer'){
    // Mechanical shutter, eyecup, pentaprism and vertical shutter grip.
    barrel(black,0,0,-.008,.021,.021);
    rounded(black,0,-.033,.047,.147,.111,.065,.01);
    rounded(rubber,-.054,-.036,.077,.047,.101,.036,.013);
    b.box(k,rubber,0,-.085,.047,.135,.032,.056);
    if(!far){
      b.box(k,0x343639,0,.015,.055,.061,.034,.047);
      b.box(k,metal,0,.033,.054,.03,.003,.016);
      b.box(k,0x0c1012,0,-.04,.012,.08,.055,.007);
      b.box(k,0x4e585f,0,-.04,.008,.073,.048,.003);
      b.cyl(k,rubber,.053,.025,.041,.014,.011,.014,null,13);
      b.cyl(k,black,-.052,.02,.047,.015,.017,.015,null,11);
      b.cyl(k,steel,-.052,.029,.047,.011,.003,.011,null,11);
      b.cyl(k,red,-.053,.016,.081,.008,.003,.008,null,11);
      for(let i=0;i<4;i++)barrel(metal,.054,-.022-i*.016,.01,.014,.005);
    }
    barrel(black,0,-.026,.076,.114,.039,.049);
    barrel(steel,0,-.026,.112,.122,.044,.044);
    body();
    // 600 mm prime. Change finish by photographer while retaining the ridged
    // rubber focus rings and optical coating on both white and black barrels.
    barrel(0xffffff,0,-.026,.119,.374,.048,.054);
    barrel(0xffffff,0,-.026,.374,.461,.054,.084);
    barrel(0xffffff,0,-.026,.461,.505,.084,.084);
    barrel(0xffffff,0,-.026,.502,.638,.086,.089,true);body(surface.barrel);
    barrel(black,0,-.026,.505,.638,.082,.085,true);
    barrel(black,0,-.026,.629,.641,.09,.089,true);
    if(!far)b.torus(k,black,0,-.026,.639,.086,.0038,[0,0,0],22,4);
    barrel(black,0,-.026,.282,.344,.055);
    barrel(red,0,-.026,.475,.484,.0848);
    b.box(k,rubber,0,-.083,.207,.048,.029,.092);
    if(!far){
      barrel(rubber,0,-.026,.142,.174,.052);
      barrel(black,0,-.026,.251,.265,.0532);
      for(let i=0;i<13;i++){
        const z=.282+i*.0048;
        barrel(0x33343a,0,-.026,z,z+.0023,.056,.056,true);
      }
      for(let i=0;i<5;i++)barrel(rubber,0,-.026,.511+i*.024,.513+i*.024,.082,.082,true);
      for(const d of [-1,1]){
        b.box(k,black,d*.049,-.026,.176,.011,.053,.062);
        for(let j=0;j<3;j++)b.box(k,metal,d*.056,-.04+j*.014,.176,.003,.006,.026);
      }
    }
    body();
    if(!far){
      b.torus(k,black,0,-.026,.513,.077,.006,[0,0,0],23,5);
      b.ball(k,0x506e87,0,-.026,.509,.074,.074,.009,null,18);
    }else barrel(0x4c6879,0,-.026,.508,.511,.078,.078);
    body(surface.lens);
    // Monopod lengths are solved in metres between the lens collar and ground.
    b.cyl(k,black,0,.5,0,.009,1,.014,null,n);
    for(const y of [.017,.31,.61,.96])b.cyl(k,rubber,0,y,0,.018,.031,.018,null,n);
    if(!far)for(const y of [.317,.617,.957])b.cyl(k,red,0,y,0,.0187,.003,.0187,null,n);
    tag(anchor.monopod);
  }
  if(role==='camera'){
    // Shoulder broadcast camera, eyepiece on a side arm, matte box,
    // battery pack, microphone in a shock mount and tally lamps.
    const x=-.109,y=-.013;
    rounded(black,x,y,-.025,.143,.154,.353,.014);
    rounded(rubber,x-.017,y-.132,-.074,.138,.091,.177,.021);
    b.box(k,0x222629,x,y,-.247,.124,.166,.11);
    b.box(k,0x373c41,x,y,.179,.137,.131,.076);
    b.box(k,rubber,x-.066,y-.089,.175,.066,.093,.075);
    barrel(rubber,x,y,.204,.326,.069);
    barrel(0x1a1a1a,x,y,.322,.411,.074,.098);
    b.box(k,black,x,y,.411,.241,.179,.057);
    b.box(k,0x33373d,x,y,.439,.204,.152,.012);
    body();
    if(!far)b.torus(k,black,x,y,.447,.068,.005,[0,0,0],22,5);
    body();
    b.ball(k,0x4b6978,x,y,.443,.066,.066,.013,null,far?7:16);body(surface.lens);
    b.box(k,rubber,-.026,0,.078,.138,.061,.067);
    barrel(black,0,0,-.008,.069,.024,.036);
    b.rod(k,black,[x,.073,-.132],[x,.129,-.121],.017,.017,n);
    b.rod(k,black,[x,.073,.072],[x,.129,.036],.017,.017,n);
    b.box(k,black,x,.127,-.021,.044,.034,.248);
    barrel(0x36383b,x-.044,.101,.08,.284,.036);
    b.box(k,red,x,.084,.034,.042,.024,.037);
    if(!far){
      b.box(k,red,x,.051,-.307,.051,.019,.016);
      b.box(k,0xfcefe7,x-.073,y,.027,.005,.054,.095);
      b.box(k,red,x-.076,y,.027,.003,.024,.082);
      b.rod(k,rubber,[x+.036,.061,-.183],[x+.036,.192,-.201],.006,.004,6);
      for(const d of [-1,1]){
        const ax=x+d*.073;
        for(let i=0;i<7;i++)b.box(k,0x090e11,ax,-.039+.013*i,-.161,.005,.005,.052);
        for(let i=0;i<4;i++)b.cyl(k,i===0?red:steel,ax,-.036,-.092+.027*i,.007,.009,.007,xAxis,8);
      }
      for(let i=0;i<8;i++)barrel(0x353637,x,y,.222+i*.011,.227+i*.011,.071,.071,true);
      b.tube(k,rubber,[[x,.089,.169],[x+.039,.162,.062],[x+.039,.127,-.144],[x,.087,-.15]],.0045,10,5);
    }
    body();
  }
  if(!media&&!pit){
    const hand=role==='radio',joint=hand?anchor.grip:anchor.hip;
    rounded(black,0,0,0,.053,.121,.041,.007);
    b.cyl(k,rubber,.014,.131,0,.005,.146,.0036,null,6);
    if(!far){
      b.cyl(k,black,-.011,.067,0,.011,.018,.011,null,7);
      b.box(k,0x7d9f97,0,.029,.021,.033,.021,.003);
      b.box(k,red,.026,.016,0,.006,.021,.021);
      for(let i=0;i<6;i++)b.box(k,0x4c4b49,0,.003-.008*i,.021,.038,.003,.002);
    }
    tag(joint);
  }
  const geo=b.finish().children[0].geometry;
  if(socket.length!==geo.attributes.position.count)throw Error('Unattached equipment '+role);
  geo.setAttribute('socket',new T.Uint8BufferAttribute(socket,1));
  geo.setAttribute('finish',new T.Uint8BufferAttribute(mark,1));
  return geo;
}
