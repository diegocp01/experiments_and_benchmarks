import * as T from 'three';
import {Parts,TAU,pose,V,cat,grid,corners,mix,ease,clamp} from './shapes.js';
import {F} from './finish.js';
import {key} from './legends.js';
import {hoodDeformation} from './bodywork.js';
import {overhead} from './overhead.js';

export const EYE=V(-.381,1.335,-.08);
export const WHEEL=V(-.407,1.090,-.515);
export const ANGLE=-.276;
export const CLUSTER=pose(-.411,1.069,-.695,-.205);
export const DISPLAY=pose(.027,.959,-.677,-.205,-.159);
export const W=1.78;
export const sideX=y=>.914-.208*(y-1.06);
export function windshield(u,v) {
  const t=u*2-1;
  const x=t*mix(.911,.77,v),y=1.054+v*.699-.012*t*t;
  const camber=-.0072*Math.sin(Math.PI*v)+.009*t*t*ease(.70,1,v);
  return [x,y,-1.194+.22*x*x+(y-1.054)*.813+camber];
}
export function windshieldUV(x,y){
  let v=clamp((y-1.054)/.699,.018,.982);
  for(let j=0;j<2;j++)v=clamp((y-1.054+.012*(x/mix(.911,.77,v))**2)/.699,.018,.982);
  const u=clamp(.5+.5*x/mix(.911,.77,v),.02,.98);
  return [u,v];
}
export function rearGlass(u,v){
  const t=u*2-1;
  return [t*mix(.883,.749,v),1.158+v*.548-.027*t*t,
    mix(2.296-.102*t*t,1.989-.108*t*t,v)];
}

function cornerPost(p,f,x0,y0,z0,x1,y1,z1,w,d,tip=.8) {
  const outline=corners(w,d,Math.min(w,d)*.26,3);
  p.add(grid(outline.length,5,(u,v,i)=>{
    const [x,z]=outline[i%outline.length],s=mix(1,tip,v);
    return [mix(x0,x1,v)+x*s,mix(y0,y1,v),mix(z0,z1,v)+z*s];
  },true,true),f);
}

// Piecewise shaped instrument panel. The brow is part of the skin, so its
// shadow and highlight remain continuous over the sides of the binnacle.
function dashTop(u,v){
  const x=W*(u-.5);
  const mask=1-ease(.135,.304,Math.abs(x+.408));
  return [x,1.070+.037*v+.084*mask*ease(.08,.81,v)-.005*ease(.84,1,v),
    mix(-1.219+.186*x*x,-.764+.047*x*x+.044*mask,v)];
}
function dashFace(u,v){
  const [x,y,z]=dashTop(u,1);
  return [x,y-.055*v+.018*(1-ease(.13,.302,Math.abs(x+.408)))*v,z+.01*Math.sin(v*3.14159)];
}
function dashTrim(p){
  p.box(F.void,0,.804,-1.010,1.85,.461,.505,.052,.033);
  // The pressed speaker insert and twin-needle seam are flush under the
  // leather skin. The shader resolves those sub-mm features on this mesh.
  p.add(grid(66,16,dashTop),[0x31302f,.693,0,14]);
  p.add(grid(48,5,dashFace),F.cowl);
  for(const u of [0,1])p.add(grid(8,1,(v,h)=>{
    const [x,y,z]=dashTop(u,v);return [x,mix(1,y,h),z];
  }),F.hide);
  // Defroster slots with four individual vanes per outlet.
  for(const s of [-1,1]){
    p.box(F.void,.35*s,1.076,-1.10,.527,.016,.035,.006,.003,0,-s*.102);
    for(let q=0;q<4;q++)p.box(F.trim,.35*s,1.083,-1.109+q*.006,.515,.003,.002,0,0,0,-s*.102);
  }
  // Continuous black return, walnut panel and matching strips of satin alloy.
  p.box(F.gloss,.0,.990,-.794,1.79,.137,.117,.026,.012);
  p.box(F.wood,.398,.901,-.782,.974,.138,.106,.024,.015,-.04);
  p.box(F.black,.53,.688,-.808,.727,.311,.176,.049,.03,-.035);
  p.box(F.rubber,.538,.776,-.720,.617,.006,.003,.002);
  p.box(F.nickel,.553,.806,-.714,.141,.012,.013,.006,.004);
  for(const [x,w] of [[.438,.893],[-.793,.192]]){
    p.box(F.satin,x,1.036,-.732,w,.008,.017,.003);
    p.box(F.void,x,1.001,-.733,w,.054,.027,.007);
    for(let i=-1;i<=1;i++)p.box(F.gun,x,1.002+i*.014,-.715,w-.006,.004,.023,.0018,.001,-.1);
    for(let i=-2;i<=2;i++)p.box(F.trim,x+w*i*.157,1.002,-.723,.004,.044,.011);
    const tab= x+(w>.3?.299:0);
    p.box(F.nickel,tab,1.004,-.698,.058,.009,.018,.004,.004);
    p.box(F.chrome,tab,1.010,-.691,.044,.002,.006);
    p.box(F.satin,x,.967,-.728,w,.007,.016,.003);
    p.box(F.amber,x,.954,-.727,w,.002,.004);
  }
  // Housed instrument module set back under the stitched brow.
  p.local(CLUSTER,a=>{
    a.box(F.void,0,0,-.025,.464,.206,.065,.031,.013);
    a.box(F.gun,0,0,.009,.421,.170,.012,.022,.005);
    a.box(F.gloss,0,0,.014,.413,.163,.009,.019,.004);
  });
  // Upper centre outlets. The separate vertical vanes sit in the shadow
  // behind each pair of satin-edged shutters and a ribbed thumb tab.
  p.local(pose(.058,1.069,-.735,-.103,-.039),a=>{
    a.box(F.cowl,0,.002,-.003,.437,.056,.031,.012,.006);
    a.box(F.nickel,0,0,.011,.431,.049,.009,.008,.003);
    a.box(F.void,0,0,.016,.428,.046,.006,.007,.002);
    for(const s of [-1,1]){
      const x=.117*s;
      for(let i=-4;i<=4;i++)a.box(F.trim,x+i*.02,0,.020,.003,.041,.005,.001);
      for(const j of [-1,1]){
        a.box(F.trim,x,.010*j,.022,.186,.004,.013,.0017,.001,-.195);
      }
      a.box(F.nickel,x,0,.024,.189,.0017,.011,.0007,.0006);
      a.box(F.satin,x,0,.031,.036,.006,.009,.0026,.0017);
      a.box(F.gloss,x,0,.036,.031,.004,.003,.0014,.001);
      for(let i=-5;i<=5;i++)a.box(F.gun,x+i*.0024,0,.038,.0011,.003,.002);
    }
    a.box(F.gun,0,0,.021,.044,.045,.013,.004,.003);
    a.box(key('hazard',F.gloss),0,0,.029,.040,.042,.008,.003,.002);
  });
  p.local(DISPLAY,a=>{
    a.box(F.rubber,0,0,-.050,.275,.182,.088,.034,.018);
    a.box(F.nickel,0,0,.001,.385,.221,.022,.024,.006);
    a.box(F.gloss,0,0,.011,.383,.219,.011,.023,.005);
    a.box(F.chrome,0,-.109,.006,.345,.002,.008);
    a.ball(F.trim,.0,.103,.0167,.0025,.0025,.0008);
  });
  // Chassis fixed steering column with both stalks and sculpted end caps.
  p.rod(F.black,[WHEEL.x,.973,-.776],[WHEEL.x,1.065,-.564],.064,.052,32);
  p.box(F.trim,WHEEL.x,.981,-.712,.206,.108,.118,.046,.024,ANGLE);
  for(const s of [-1,1]){
    p.rod(F.rubber,[WHEEL.x+.077*s,.947,-.703],[WHEEL.x+.184*s,1.008,-.675],.018,.013);
    p.box(F.trim,WHEEL.x+.190*s,1.014,-.67,.073,.033,.036,.012,.008,0,-s*.22,s*.18);
    p.box(F.gun,WHEEL.x+.216*s,1.020,-.665,.006,.033,.036,.002,.002,0,-s*.22,s*.18);
    for(let i=0;i<3;i++)p.box(F.ivory,WHEEL.x+(.177+.006*i)*s,1.013,-.651,.002,.006,.001);
  }
  p.drum(F.satin,-.139,.942,-.711,.023,.023,.017,Math.PI/2);
  p.drum(F.gloss,-.139,.942,-.702,.020,.020,.014,Math.PI/2);
  p.ring(F.mint,-.139,.942,-.694,.015,.00068);
  p.box(key('io',F.gloss),-.139,.942,-.694,.022,.022,.002,.004,.0007);
}

function stitch(p,fn,along,width=.0016){
  const strip=grid(26,1,(u,v)=>{
    const q=fn(u);
    q[1]+=(v-.5)*width;
    return q;
  });
  const attr=strip.attributes.uv;
  for(let i=0;i<attr.count;i++)attr.setX(i,attr.getX(i)*along/.00492);
  p.add(strip,[0x9f8367,.67,0,11]);
}
function handle(p,s,x){
  // The pressed alloy surround leans with the sweep of the armrest.
  const frame=pose(x,.906,.061).multiply(new T.Matrix4().makeShear(0,0,-s*.38,0,0,0));
  p.local(frame,a=>{
    a.box(F.gun,0,0,-.003,.205,.084,.024,.014,.008,0,0,0,6);
    a.box(F.chrome,0,0,.007,.197,.078,.012,.012,.004,0,0,0,6);
    a.box(F.gloss,0,0,.011,.192,.074,.009,.010,.002,0,0,0,7);
    a.box(F.void,0,0,.014,.181,.065,.005,.008,.002,0,0,0,7);
    a.box(F.gun,0,-.034,.016,.174,.002,.004,.001);
    a.box(F.satin,s*.068,.0,.020,.034,.056,.014,.004,.003);
    a.box(F.trim,s*.068,.008,.027,.029,.033,.004,.003,.001);
    a.box(F.rubber,s*.067,.024,.030,.014,.002,.003,.001);
    a.box(F.red,s*.067,.024,.031,.008,.0018,.001);
  });
  const lever=(u,v)=>{
    const a=u*TAU;
    const fade=Math.sqrt(Math.max(.0001,1-clamp((v-.908)/.092)**2));
    const depth=.086+.023*Math.sin(v*2.335);
    const lift=.895+.010*ease(.0,.9,v)-.003*ease(.84,1,v);
    const bevel=t=>Math.sign(t)*Math.pow(Math.abs(t),.51);
    const y=lift+(.0084+.002*ease(.61,.9,v))*fade*bevel(Math.cos(a));
    const z=depth+.009*fade*bevel(Math.sin(a));
    return [x+s*(.079-v*.151),y,z];
  };
  p.add(grid(16,21,lever,s>0,true),F.satin);
  p.pipe(F.chrome,Array.from({length:14},(_,i)=>lever(.143,.03+i*.072)),.00095,16,5);
  p.pipe(F.gun,Array.from({length:14},(_,i)=>lever(.336,.03+i*.072)),.00067,16,5);
  p.box(F.gun,x+s*.145,.902,.061,.040,.067,.016,.010,.003);
  for(const j of [-1,1])p.box(key(j<0?'lock':'unlock'),x+s*.145,.902+j*.015,.069,.034,.029,.009,.005);
}
function door(p,s,rear=false){
  const z=rear?.929:-.252, len=rear?1.001:1.272;
  p.local(pose(.888*s,0,z,0,-s*Math.PI/2),a=>{
    a.box(F.trim,0,.729,-.048,len,.654,.125,.044,.024);
    a.box(F.hide,0,1.031,.013,len-.012,.106,.083,.023,.014);
    a.box(F.rubber,0,1.081,-.012,len-.012,.026,.039,.010);
    a.box(F.satin,0,1.083,.008,len-.014,.004,.005,.002);
    const crest=u=>1.001+.017*ease(.40,1,u);
    for(const lift of [.0,.0042])stitch(a,u=>[s*(u-.5)*(len-.122),crest(u)+lift,.055],len-.122);
    a.box(F.woodDark,0,.922,.031,len-.025,.125,.044,.022,.012,-.118);
    a.box(F.chrome,0,.964,.06,len-.037,.006,.009,.002);
    a.box(F.amber,0,.952,.059,len-.039,.003,.006,.001);
    a.box(F.gun,0,.862,.064,len-.037,.007,.012,.002);
    a.box(F.chrome,0,.864,.070,len-.039,.002,.002,.001);
    a.box(F.cognac,0,.775,.039,len-.045,.218,.064,.036,.017);
    const rest=(u,v)=>{
      const a=u*TAU;
      const cap=Math.sqrt(Math.max(.0001,1-clamp((Math.abs(v-.5)-.451)/.049)**2));
      const y=.758+.015*ease(.37,.07,v)+.005*Math.sin(v*5.);
      return [s*len*.815*(v-.5),y+cap*.043*Math.cos(a),.076+.006*Math.sin(4*v)+cap*.076*Math.sin(a)];
    };
    a.add(grid(20,38,rest,s<0,true),F.saddle);
    a.pipe(F.piping,Array.from({length:23},(_,i)=>rest(.198,.071+i*.039)),.0018,26,5);
    for(const u of [.221,.238])stitch(a,v=>{const q=rest(u,.061+v*.875);q[2]+=.0012;return q;},.71*len);
    const front=-s*(len*.5-.335);
    handle(a,s,front);
    a.box(F.gloss,front*.69,.810,.104,.189,.019,.066,.009,.005,0,0,-.036*s);
    a.box(F.void,s*.011,.798,.100,.149,.008,.041,.004,.003);
    a.box(F.trim,s*.011,.802,.098,.137,.006,.031,.003);
    for(let j=0;j<(s<0&&!rear?4:1);j++){
      const x=front*.69+s*(.033-.064*(j>>1)),q=.115-(j%2)*.025;
      a.box(F.trim,x,.819,q,.044,.011,.018,.004,.003,.0,.0,.095*s);
      a.box(F.satin,x+s*.018,.826,q,.005,.004,.017);
      a.box(key('window'),x,.8246,q,.017,.013,.001,.001,.0004,-Math.PI/2,0,.095*s);
    }
    if(s<0&&!rear){
      a.box(key('memory'),front-.19,.841,.076,.121,.026,.011,.005,.002);
      a.drum(F.gun,front*.69-s*.066,.823,.103,.020,.019,.010);
      a.drum(F.trim,front*.69-s*.066,.829,.103,.016,.016,.007);
      a.box(F.ivory,front*.69-s*.066,.833,.092,.0014,.001,.004);
    }
    // Low speaker, bright ring and a recessed storage pocket.
    a.drum([0x464340,.43,.69,9],front,.595,.035,.09,.09,.037,Math.PI/2,0,0,36);
    a.ring(F.nickel,front,.595,.054,.086,.002);
    a.ring(F.chrome,front,.595,.056,.081,.0007);
    a.box(F.void,s*.148,.579,.034,len*.45,.135,.042,.044,.011);
    a.box(F.black,s*.148,.522,.056,len*.5,.113,.080,.024,.018);
  });
}
function greenhouse(p) {
  p.box(F.carpet,0,.388,.455,1.958,.105,3.737,.025);
  p.box(F.trim,0,.831,2.222,1.849,.664,.145,.051,.024);
  p.box(F.hide,0,1.091,2.21,1.835,.122,.157,.023,.019);
  p.box(F.carpet,0,1.028,1.905,1.76,.072,.625,.035);
  p.box(F.rubber,0,1.152,2.267,1.773,.019,.126,.009,.006);
  p.box(F.trim,0,1.709,1.932,1.586,.105,.174,.046,.023);
  for(const s of [-1,1]){
    p.box(F.trim,s*.883,.748,1.862,.137,.720,.859,.041,.033);
    p.box(F.black,s*.883,1.092,1.83,.166,.083,.813,.026,.018);
    door(p,s);door(p,s,true);
    cornerPost(p,F.rubber,.912*s,1.011,-1.02,.772*s,1.776,-.456,.115,.155);
    cornerPost(p,F.suede,.886*s,1.017,-1.016,.748*s,1.775,-.463,.092,.133);
    const foot=windshield(s>0?1:0,0),cap=windshield(s>0?1:0,1);
    p.pipe(F.rubber,[foot,cap],.029,2,8);
    cornerPost(p,F.trim,.906*s,1.000,.410,.772*s,1.751,.395,.109,.171);
    cornerPost(p,F.suede,.882*s,1.019,.409,.754*s,1.756,.395,.086,.123);
    p.box(F.rubber,.863*s,.764,.405,.124,.703,.052,.019,.014);
    cornerPost(p,F.trim,.901*s,1.02,1.446,.774*s,1.752,1.312,.126,.15);
    cornerPost(p,F.suede,.886*s,1.087,1.485,.748*s,1.729,1.344,.101,.152);
    cornerPost(p,F.suede,.882*s,1.052,2.13,.756*s,1.725,1.805,.143,.298);
    p.box(F.suede,.712*s,1.753,.729,.185,.102,2.572,.046,.028);
    p.box(F.rubber,.785*s,1.686,.676,.065,.043,2.427,.016,.014);
    // Folding grab handles and flush pivots.
    for(const z of [-.12,.79]){
      const x=.694*s;
      p.pipe(F.trim,[[x,1.704,z-.125],[x-.019*s,1.644,z-.100],[x-.023*s,1.626,z-.061],[x-.023*s,1.626,z+.061],[x-.019*s,1.644,z+.100],[x,1.704,z+.125]],.012,16);
      for(const t of [-1,1])p.box(F.black,x,1.696,z+.124*t,.058,.018,.052,.009);
    }
    // A-pillars terminate at the sail panels and tweeters.
    p.box(F.trim,.875*s,1.045,-.925,.135,.173,.275,.031,.018,-.25);
    p.box(F.black,.906*s,1.039,-.742,.103,.084,.435,.022,.012);
    const axis=V(-.139*s,.758,.552).normalize();
    const normal=V(-s,.0,.32).projectOnPlane(axis).normalize();
    const cross=axis.clone().cross(normal).normalize();
    const tr=new T.Matrix4().makeBasis(cross,axis,normal).setPosition(.807*s,1.197,-.880);
    p.local(tr,a=>{
      a.box(F.suede,0,0,-.009,.068,.107,.026,.020,.008,0,0,0,6);
      a.box(F.rubber,0,0,.003,.056,.090,.009,.018,.003,0,0,0,6);
      a.box(F.gold,0,0,.006,.052,.085,.009,.016,.003,0,0,0,6);
      a.box([0x7b684f,.39,.65,9],0,0,.009,.047,.078,.006,.014,.002,0,0,0,6);
    });
  }
  p.box(F.suede,0,1.752,-.507,1.541,.092,.294,.036,.022);
  p.box(F.suede,0,1.749,1.659,1.573,.114,.683,.032,.023);
  for(const x of [-.623,.623])p.box(F.rubber,x,1.726,.472,.026,.054,1.740,.012,.009);
  for(const z of [-.372,.515,1.314])p.box(F.black,0,1.744,z,1.275,.065,.069,.021,.015);
  overhead(p,F);
}
export function buildShell(parent,material) {
  const shell=new Parts('Pillars, headlining & door cards');
  greenhouse(shell);shell.finish(parent,material);
  const dash=new Parts('Instrument panel');
  dashTrim(dash);dash.finish(parent,material);
}
// The exterior and driver views share the same stamped sheet. x is in
// body-space metres and v runs from the leading lip to the wiper channel.
export function hoodPoint(x,v){
  const edge=Math.abs(x);
  const shoulder=edge+.062*(1-v);
  const y=.993+v*.080-.108*ease(.86,1.026,edge)+.021*ease(.515,.556,shoulder)*(1-ease(.694,.793,shoulder))
    -.13*Math.pow(1-v,7)+.014*Math.sin(Math.PI*v)-.009*ease(.221,.542,edge);
  return [x,y,mix(-2.445+.194*x*x,-1.299+.202*x*x,v)];
}
export function buildHood(parent,material) {
  const p=new Parts('Bonnet, scuttle and blades');
  const hood=grid(92,57,(u,v)=>hoodPoint(1.017*(2*u-1),v),true);
  p.add(hood,[...F.shell,15]);
  // Recessed rain channel between the glass and the rear lip of the hood.
  p.add(grid(38,9,(u,v)=>{
    const x=(2*u-1)*.964;
    return [x,1.048-.026*Math.sin(v*Math.PI)+.022*ease(.26,0,v),-1.358+.214*x*x+.215*v];
  },true),F.rubber);
  const edge=y=>Array.from({length:25},(_,i)=>{
    const x=.921*(i/12-1);
    return [x,y-.011*x*x,-1.182+.22*x*x];
  });
  p.pipe(F.rubber,edge(1.073),.008,34,8);
  p.pipe(F.black,edge(1.078),.003,34,6);
  for(const s of [-1,1]) {
    const arm=s*.695,hinge=V(arm,1.068,-1.235+.20*arm*arm);
    p.drum(F.black,...hinge,.019,.022,.021,0,0,0,12);
    p.drum(F.gun,hinge.x,hinge.y+.012,hinge.z,.009,.009,.008,0,0,0,6);
    const blade=(u,h=0)=>{
      const x=s*mix(.064,.732,u);
      return [x,1.087+h+.005*u-.008*x*x,-1.193+.219*x*x+.005*u];
    };
    const center=blade(.49,.004);
    const path=h=>Array.from({length:14},(_,k)=>blade(k/13,h));
    p.pipe(F.rubber,path(-.007),.0042,17,5);
    p.pipe(F.trim,path(.001),.0056,17,6);
    p.pipe(F.gun,path(.006),.00155,17,5);
    p.pipe(F.black,[hinge.toArray(),[arm*.92,1.088,-1.167],[s*.548,1.095,-1.178],center],.0065,12);
    p.box(F.rubber,...center,.077,.017,.021,.004,.003,0,-s*.174);
    p.box(F.gun,center[0],center[1]+.009,center[2],.052,.002,.012,.001,.0006,0,-s*.174);
    for(const u of [.02,.25,.736,.981])p.box(F.rubber,...blade(u,.001),.016,.013,.017,.003,.002,0,-s*.37*u);
  }
  const body=p.finish(parent,material);
  body.damage=hoodDeformation(body,hood.attributes.position.count);
  return body;
}
