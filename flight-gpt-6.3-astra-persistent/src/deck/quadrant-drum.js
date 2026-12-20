import * as T from 'three';
import {Bench,group} from './parts.js';
import {legends} from './glareshield.js';
import {contact} from './patina.js';
import {arc,skin} from './quadrant-form.js';
import {mesh,rng} from '../util.js';

const radius=.1575,extent=1.115,width=.288,height=2*extent*radius;
const finish=0x888784,rail=0xada394,dark=0x1d2025;
const speed=[['DN',-.608],['ARM',-.392],['FLT',.294],['UP',.64]];
const flaps=[0,2,5,10,15,20,25,30].map(value=>[value===0?'UP':String(value),-.32+.92*value/30]);
const trimStep=.0151;
const tangent=(b,x,a,r)=>b.frame(x,.193+r*Math.cos(a),-.437+r*Math.sin(a),a-Math.PI/2);
const chart=(x,a)=>[.5+x/width,.5-a/(extent*2)];

function scalePlate(mats,axes){
  const map=legends(width,height,1152,'#595b61',api=>{
    const {text,rect,line,c}=api,random=rng(44681);
    // Grease darkens the edges that touch the slider plates. Most of
    // the scuffing follows the direction in which each lever travels.
    for(const sign of [-1,1]){
      rect(.13*sign,0,.026,height,'#181c22');
      rect(.064*sign,0,.014,height,'#272930');
      rect(.05782*sign,0,.0066,.169,'#0f121a');
      for(const x of [.038,.108]){
        for(const side of [-1,1]){
          const a=x*sign+side*(x===.108?.009:.0106);
          const stain=c.createLinearGradient(a,0,a+side*.0081,0);
          stain.addColorStop(0,'#0a0b10dd');stain.addColorStop(.54,'#0b0c1136');stain.addColorStop(1,'#0b0c1100');
          rect(a+side*.004,0,.0082,height,stain);
          for(let j=0;j<87;j++){
            const x0=a+side*(.0012+.005*random()**2),y0=(random()-.5)*height;
            line(x0,y0,x0+.00021*random(),y0+.0003+random()**7*.062,
              j%3?'#1113178c':'#ebdcad82',.00022+.00038*random());
          }
        }
      }
      for(let j=0;j<170;j++){
        const x=(.05+random()*.049)*sign,y=(random()-.5)*height;
        line(x,y,x+.00044*random(),y+.0004+.058*random()**5,j%3?'#1a181b46':'#ede6d934',.00011+.00028*random());
      }
      rect(.078*sign,0,.032,.175,'#222730c4');
      rect(.068*sign,.011,.009,.041,'#496848');
      rect(.086*sign,.011,.003,.041,'#618557');
      for(let j=0;j<21;j++){
        const y=(10-j)*trimStep*.5;
        const w=j%2?.005:.009;
        rect((.062+w*.5)*sign,y,w,j%2?.00092:.00153,'#e7dcc7');
        if(!(j%2))text(.078*sign,y,String(j/2),.0077,'#eee9d8');
      }
      text(.076*sign,.121,'STAB',.0067);text(.076*sign,.111,'TRIM',.0067);
      text(.076*sign,.094,'NOSE UP',.0063);
      text(.076*sign,-.095,'NOSE DN',.0065);
      for(const dir of [-1,1]){
        const x=sign*.076;
        for(const end of [-1,1])contact(api,x+.008*end,.148*dir,.014,.019);
      }
      const right=sign===1;
      const marks=right?flaps:speed;
      for(const [label,angle] of marks){
        const y=-angle*radius;
        text(sign*.1314,y,label,right?.0076:.0068,'#efe9d7',700);
        rect(sign*.122,y,.0052,.00142,'#eee6d1');
      }
      text(sign*.131,.121,right?'FLAP':'SPEED',.0063);
      if(!right)text(sign*.131,.112,'BRAKE',.0061);
      if(right)text(sign*.131,-.121,'DOWN',.0062);
      for(const y of [-.148,.15])contact(api,.131*sign,y,.011,.012);
    }
    rect(0,0,.039,height,'#292b2f');
    for(const x of [-.018,.018])line(x,-.168,x,.168,'#ab9b77',.00071);
    for(const [label,a] of [['MAX',-.61],['CLB',-.35],['IDLE',.36],['REV',.712]]) {
      const y=-a*radius;
      text(0,y,label,.0076,'#ede5d5',700);
      for(const s of [-1,1])line(s*.0118,y,s*.0176,y,'#efe6d1',.0016);
    }
    text(0,.142,'THRUST',.0071);
    for(const [label,y] of [['A',.018],['/',.006],['T',-.006]])text(0,y,label,.0087);
    for(const sign of [-1,1]) {
      line(-.011,sign*.078,.011,sign*.078,'#ded4bf',.00097);
      contact(api,0,sign*.159,.016,.016);
    }
  });
  const surface=new T.MeshStandardMaterial({map,roughness:.93,metalness:.27,
    bumpMap:mats.resin.bumpMap,bumpScale:.000036,roughnessMap:mats.resin.roughnessMap});
  // Live contact on the scale: the stationary irradiance bake deliberately
  // omits actuators. The two independent throttles, flap and brake project
  // a soft footprint onto the neighboring curved faces as they move.
  surface.onBeforeCompile=shader=>{
    shader.uniforms.actuatorAngles=axes;
    shader.fragmentShader='uniform vec4 actuatorAngles;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float leverX=(vMapUv.x-.5)*.288;
        float arcAngle=(.5-vMapUv.y)*2.23;
        vec2 axes=leverX<.0?actuatorAngles.xy:actuatorAngles.zw;
        vec2 radial=vec2(arcAngle)-axes;
        vec2 nearX=abs(vec2(leverX))-vec2(.038,.108);
        vec2 edgeGap=max(vec2(.0),abs(radial)-vec2(.121,.077));
        vec2 lateral=max(vec2(.0),abs(nearX)-vec2(.010,.0087));
        vec2 underFoot=exp(-edgeGap*edgeGap*82.-lateral*lateral*9520.);
        vec2 castGap=max(vec2(.0),abs(radial+.037)-vec2(.124,.091));
        vec2 broad=exp(-castGap*castGap*12.-nearX*nearX*626.);
        float contactShadow=(1.-.486*max(underFoot.x,underFoot.y))*(1.-.275*broad.x)*(1.-.192*broad.y);
        outgoingLight*=contactShadow;
        #include <opaque_fragment>`);
  };
  return surface;
}

function channel(b,x,half) {
  // The blank is open beneath each guide. A pressed felt seal, channel
  // walls and the rolled edges of two metal rails sit at different depths.
  const put=(type,tint,profile)=>b.place(arc(profile,-extent,extent,48),type,tint,0,0,0);
  put('rubber',0x15171b,[
    [x-half,.155],[x-half+.001,.148],[x-half+.003,.1465],
    [x-.001,.148],[x,.145],[x+.001,.148],[x+half-.003,.1465],
    [x+half-.001,.148],[x+half,.155]
  ]);
  for(const sign of [-1,1]){
    const rim=x+sign*half;
    const side=[[0,.145],[0,.1569],[.00027,.1582],[.00086,.1588],[.0016,.159],
       [.0024,.15851],[.003,.15748],[.00345,.1561]];
    const profile=side.map(([u,r])=>[rim+u*sign,r]);
    if(sign===-1)profile.reverse();
    put('alloy',sign<0?rail:finish,profile);
    const points=[-.99,.964];
    if(half>.01)points.push(.72);
    for(const a of points)tangent(b,rim+sign*.00165,a,.15888).rivet(0,0,-.00047,.00184);
  }
}

function tracks(mount,mats,b,axes) {
  const plate=scalePlate(mats,axes);
  // Leave real slots for the four stems and a narrow trim indicator
  // groove in each stationary panel. Hardware and lettering use one datum.
  const spans=[[-.144,-.117],[-.099,-.061],[-.0545,-.0486],
    [-.0274,.0274],[.0486,.0545],[.061,.099],[.117,.144]];
  const elements=spans.map(([a,c])=>arc([[a,radius],[c,radius]],-extent,extent,60,chart));
  const pos=[],normal=[],uv=[],indices=[];
  for(const geo of elements) {
    const count=pos.length/3;
    for(const i of geo.index.array)indices.push(count+i);
    pos.push(...geo.attributes.position.array);normal.push(...geo.attributes.normal.array);uv.push(...geo.attributes.uv.array);
  }
  const scale=new T.BufferGeometry();
  for(const [key,data,n] of [['position',pos,3],['normal',normal,3],['uv',uv,2]])scale.setAttribute(key,new T.Float32BufferAttribute(data,n));
  scale.setIndex(indices);
  mesh(mount,scale,plate,0,0,0).name='Pedestal · thrust and trim scales';
  for(const s of [-1,1]){
    channel(b,s*.038,.0106);
    channel(b,s*.108,.009);
    const roll=[[-.0025,.155],[-.0019,.1574],[-.0012,.1591],[.0008,.1594],[.0023,.1577],[.0028,.137]];
    const edge=roll.map(([dx,r])=>[s*(.143+dx),r]);
    const groove=[[-.004,.1572],[-.0036,.158],[-.0032,.1558],[-.0028,.1532],
      [.0028,.1532],[.0032,.1558],[.0036,.158],[.004,.1572]].map(([dx,r])=>[s*(.05775+dx),r]);
    if(s<0){edge.reverse();groove.reverse()}
    b.place(arc(edge,-extent,extent),'alloy',0x888583,0,0,0);
    b.place(arc(groove,-extent,extent),'rubber',0x202126,0,0,0);
    for(const [,a] of s===1?flaps:speed) {
      const t=tangent(b,.1173*s,a,.1581);
      t.block('alloy',0xb8ad9c,0,0,.00082,.009,.0045,.00257,.139);
      t.block('rubber',0x202027,0,0,.00221,.0076,.002,.00068);
    }
    for(const sy of [-1,1]){
      const t=tangent(b,.076*s,sy*.94,.15756);
      for(const j of [-1,1])t.rivet(.008*j,0,0,.0032);
      tangent(b,.131*s,sy*.945,.15753).rivet(0,0,0,.0037);
    }
    const end=tangent(b,0,s*extent,.1473);
    end.block('resin',0x222328,0,0,0,.29,.012,.029,.125);
    end.block('alloy',0x79766f,0,0,.014,.284,.006,.0024,.16);
    for(const x of [-.128,.128])end.rivet(x,0,.015,.0021);
    tangent(b,0,s*1.009,.15757).rivet(0,0,0,.0036);
  }
}

function pointer(root,mats){
  const g=group(root,0,.193,-.437);
  g.name='Pedestal · stabilizer pointers';
  const b=new Bench(g,mats);
  for(const s of [-1,1]){
    const t=b.frame(.0578*s,.1578,0,-Math.PI/2);
    t.block('rubber',dark,0,0,-.001,.0055,.018,.007,.14);
    t.block('alloy',0xbcb6a9,.0003*s,0,.0025,.0062,.0129,.0023,.14);
    const start=-.0019*s,tip=.0099*s;
    const line=(x,w)=>[[x,-w,.004],[x,w,.004]];
    t.place(skin([line(start,.0043),line(tip,.00035)],false,s>0),'resin',0xf0cb84,0,0,0);
  }
  b.flush();g.traverse(o=>o.userData.skipBake=true);return g;
}

export function instrumentDrum(root,mats,b){
  const axes={value:new T.Vector4()};
  b.pin('resin',0x191b1d,0,.193,-.437,.141,.289,2,64);
  tracks(root,mats,b,axes);
  const trim=pointer(root,mats);
  return (s,turn)=>{
    trim.rotation.x=.038-.106*turn;
    axes.value.set(.36-(s.failed?0:s.throttle)*.97,-.392+1.032*s.spoilers,
      .36-.97*s.throttle,-.32+.92*s.flaps);
  };
}
