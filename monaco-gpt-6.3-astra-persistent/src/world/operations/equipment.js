// Parked vehicles face local -Z. Chassis/body dimensions are metres and the
// tires sit on y=0. The three service bodies share the cab and running gear.
import {Yard,PI,TAU,sin,cos,tint} from '../../fleet/yard.js';
import {frost,silver,pearl,black,iron,steel,rubber,trim,signal,ocean,glass,red,amber,decal} from './finish.js';

export const yellow=[0xf5ac12,.294,.172],warning=[0xff5a0a,.233,.131];
const headlight=[0xd7e6e7,.16,.59],caution=[0xff921c,.193,.271];
export function badge(b,x,y,z,w,h,row){
  const d=Math.sign(x)*w*.5;
  b.face([x,y-h*.5,z+d],[x,y-h*.5,z-d],[x,y+h*.5,z-d],[x,y+h*.5,z+d],decal(row));
}
function rearBadge(b,y,z,w,h,row){
  b.face([-w*.5,y-h*.5,z],[w*.5,y-h*.5,z],[w*.5,y+h*.5,z],[-w*.5,y+h*.5,z],decal(row));
}
export function beacon(b,x,y,z,k=1){
  b.disc([x,y+.041*k,z],.114*k,.093*k,trim,7);
  b.disc([x,y+.163*k,z],.102*k,.167*k,amber,8,.092*k);
}
export function cone(b,x,z){
  b.box([x,.031,z],[.371,.063,.371],trim,true);
  for(let i=0;i<3;i++){
    const a=i*.175,y=.061+a;
    b.rod([x,y,z],[x,y+.175,z],.152-a*.211,i===1?pearl:warning,6,.152-(a+.175)*.211);
  }
}

// Compound wheel shoulder with a lightly flattened contact patch, concave
// pressed rim, cooling apertures, bearing and either bolts or a hub cover.
export function wheel(b,side,z,x,r,width,heavy=false){
  const near=b.q>0,n=near?20:12;
  const point=(u,d,offset=0)=>{
    const a=u*TAU;
    return [side*(x+width*offset),Math.max(.002,r*(.984+d*sin(a))),z+r*d*cos(a)];
  };
  const rings=near?[[-.97,.891],[-.83,.994],[-.198,1],[-.049,.938],[.007,.762],[-.013,.611]]:
    [[-.97,.934],[-.184,1],[.007,.858],[-.01,.595]];
  const profile=(knots,f)=>b.patch(n,knots.length-1,(u,v,i,j)=>point(u,knots[j][1],knots[j][0]),f,true);
  profile(rings,rubber);
  profile([[-.012,.619],[.015,.565],[-.082,.486],[-.081,0]],heavy?steel:silver);
  if(!near)return;
  const at=(a,y,z,x)=>
    [side*(b.q*.001+Math.abs(a[0])+x),a[1]+y*r,a[2]+z*r];
  for(let i=0;i<(heavy?10:6);i++){
    const a=i/(heavy?10:6),p=point(a,.405,-.071);
    b.patch(6,1,(u,v)=>at(p,sin(TAU*u)*v*.079,cos(TAU*u)*v*.079,.005),black);
    if(heavy){
      const q=point(a,.266,-.061);
      b.patch(5,1,(u,v)=>at(q,sin(TAU*u)*v*.039,cos(TAU*u)*v*.039,.012),silver);
    }
  }
  profile([[-.079,.273],[.052,.251],[.107,.202],[.107,0]],heavy?iron:steel);
  if(heavy){
    // Wide tread blocks read along the shoulder even in a low camera.
    for(let i=0;i<n;i++){
      const u=i/n;
      b.face(point(u,.944,-.054),point(u+.022,.944,-.054),point(u+.031,1,-.236),point(u+.012,1,-.236),trim);
    }
  }
}

function fender(b,s,z){
  const p=(u,v)=>[s*(1.071-.021*v),.356+(.41+.069*v)*sin(u*PI),z+(.421+.081*v)*cos(u*PI)];
  b.patch(12,1,p,trim);
  b.patch(12,1,(u,v)=>{const a=p(u,1);a[0]-=.109*s*v;return a},iron);
}
export function mirrors(b,s,x,y,z,scale=1){
  const k=scale;
  b.rod([s*x,y-.09*k,z],[s*(x+.153*k),y-.003*k,z-.096*k],.037*k,trim,5);
  b.cushion([s*(x+.186*k),y+.06*k,z-.085*k],[.185*k,.316*k,.116*k],trim,.055*k,2);
  b.box([s*(x+.191*k),y+.064*k,z-.022*k],[.139*k,.249*k,.012*k],glass);
  b.box([s*(x+.197*k),y+.046*k,z-.146*k],[.155*k,.034*k,.011*k],caution);
}

function antenna(b,near){
  // Tilted, offset-feed reflector. The dish normal and tangent frame are
  // shared by shell, receiver, support arms and rear stiffening ribs.
  const yaw=.71,pitch=.726,h=3.649,z=1.525;
  const up=sin(pitch),fore=cos(pitch),sx=sin(yaw),cz=cos(yaw);
  const local=(x,y,d)=>[x*cz+(d*fore-y*up)*sx,h+y*fore+d*up,z-x*sx+(d*fore-y*up)*cz];
  const pt=(a,r,depth=0)=>local(.844*r*cos(a),.962*r*sin(a),.166*r*r+depth);
  b.cushion([0,2.835,z],[1.218,.242,1.288],frost,.124,2);
  b.disc([0,3.035,z],.407,.214,steel,12,.342);
  b.rod([0,3.039,z],local(0,0,-.21),.136,iron,8);
  b.rod(local(0,0,-.42),local(0,0,.02),.194,trim,8);
  const n=near?24:12;
  for(const s of [0,-.059])b.patch(n,near?5:2,(u,v)=>pt(u*TAU,v,s),s?pearl:frost,true);
  b.patch(n,1,(u,v)=>pt(u*TAU,1,-.059*v),steel,true);
  const feed=local(0,-.493,.983);
  for(let i=0;i<3;i++){
    const a=i*TAU/3-PI*.5;
    b.rod(pt(a,.868),feed,.018,steel,4);
  }
  if(near)for(let i=0;i<12;i++)b.rod(local(0,0,-.142),pt(i*TAU/12,.982,-.058),.019,silver,4);
  b.rod(feed,local(0,-.399,.844),.077,ocean,7,.103);
  for(const s of [-1,1]){
    b.rod([s*.845,2.706,.553],[s*.845,2.706,2.675],.032,steel,4);
    for(const zz of [.664,2.509])b.rod([s*.845,2.639,zz],[s*.845,2.729,zz],.031,steel,4);
  }
  b.cushion([0,2.813,-.431],[1.314,.338,1.452],pearl,.208,2);
  b.disc([0,2.994,-.352],.412,.041,iron,12);
  if(near)for(let j=-3;j<=3;j++){
    const w=.804*Math.sqrt(1-(j/4)**2);
    b.box([0,3.028,-.352+j*.096],[w,.023,.043],silver);
  }
  b.disc([.692,2.724,-1.024],.076,.141,black,6);
  b.rod([.692,2.782,-1.024],[.687,4.325,-.845],.014,black,4,.007);
  // Broadcast flight cases on castors, live cable and drum at the tail.
  for(let j=0;j<2;j++){
    const x=.471-j*.224,y=.387+j*.571,z=4.103;
    b.box([x,y,z],[1.028,.566,.723],j?ocean:trim);
    for(const h of [-.267,.173,.267])b.box([x,y+h,z],[1.042,.035,.734],steel,true);
    if(!near)continue;
    for(const s of [-1,1]){
      b.box([x+s*.502,y,z],[.041,.548,.744],steel);
      b.box([x+s*.263,y+.139,z+.361],[.061,.112,.027],silver);
      b.box([x+s*.523,y-.064,z],[.028,.139,.277],black);
      b.box([x+s*.537,y-.048,z],[.031,.043,.197],steel);
      if(!j)for(const t of [-1,1])b.box([x+s*.459,.062,z+.306*t],[.087,.117,.111],trim);
    }
  }
  const start=[-.976,.302,4.118],end=[-.527,.302,4.118];
  b.rod(start,end,.239,warning,10);
  for(const x of [start[0],end[0]]){
    b.patch(12,1,(u,v)=>[x,.302+v*.307*sin(TAU*u),4.118+v*.307*cos(TAU*u)],iron);
  }
  if(near)for(let i=0;i<6;i++){
    const x=start[0]+i*.069;
    b.rod([x,.302,4.118],[x+.023,.302,4.118],.243,signal,12);
  }
  b.rod([-.799,.069,3.922],[-.662,.039,3.382],.026,warning);
  b.rod([-.662,.039,3.382],[-.563,.431,3.069],.026,warning);
  cone(b,-1.042,4.835);
}

function hazards(b,z,low,high,half){
  const a=high-low;
  for(const s of [-1,1])for(let j=0;j<4;j++){
    const base=low-a*.29+j*(a*.317);
    const p=(x,h)=>[s*x*half,Math.min(high,Math.max(low,base+h*a)),z];
    if(base+a*.52<low||base>high)continue;
    b.face(p(0,0),p(1,.37),p(1,.528),p(0,.158),signal);
  }
}

export const roles=['Régie mobile','Intervention','Secours'];
export function van(kind,q=1){
  const b=new Yard(q),tv=kind===0,rescue=kind===2;
  const coat=tv?frost:rescue?pearl:yellow,band=tv?ocean:rescue?signal:warning;
  const lower=tv?signal:rescue?signal:ocean;
  const base=tint(coat,.664);
  b.box([0,.414,0],[1.789,.287,5.985],trim);
  b.layer([[.236,.958,-2.945,3.02,.279,.129,.519],[.331,1.024,-3.087,3.07,.259,.101],[.57,1.03,-3.086,3.073,.253,.104]],trim,null,2);
  b.layer([[.482,1.007,-3.051,3.044,.296,.092,.759],[.704,1.019,-3.019,3.048,.279,.101],[1.038,1.029,-2.965,3.036,.298,.072],[1.256,1.011,-2.777,3.023,.272,.069]],coat,coat,3);
  b.layer([[1.242,1.01,-2.755,-.991,.301,.084],[1.441,1.006,-2.623,-.992,.246,.082],[2.235,.929,-1.91,-.981,.241,.06]],glass,null,3);
  b.layer([[2.214,.931,-1.939,-.968,.224,.063],[2.378,.952,-1.832,-.971,.257,.065],[2.508,.943,-1.623,-.967,.263,.067],[2.663,.874,-1.219,-.88,.189,.078]],coat,coat,3);
  b.layer([[1.119,1.028,-1.083,3.042,.071,.092],[2.409,1.013,-1.084,3.049,.061,.085],[2.593,.967,-1.079,3.019,.116,.129],[2.652,.909,-1.061,2.986,.145,.152]],coat,coat,2);
  b.box([0,.711,-3.034],[1.275,.427,.073],black);
  b.box([0,.355,-3.076],[1.209,.13,.071],iron);
  b.box([0,.487,-3.128],[.603,.154,.052],frost);
  b.box([-.237,.487,-3.161],[.061,.14,.018],ocean);
  b.box([0,.872,-3.078],[1.297,.071,.042],silver);
  if(q)for(let i=0;i<3;i++)b.box([0,.602+.083*i,-3.084],[1.207,.024,.027],steel);
  for(const s of [-1,1]){
    const x=s*1.032;
    for(const z of [-2.001,1.815]){
      wheel(b,s,z,1.084,.37,.287);
      fender(b,s,z);
    }
    b.box([s*1.017,.378,-.151],[.107,.139,2.902],trim);
    b.box([s*1.045,.349,-1.099],[.144,.056,.889],steel);
    b.box([s*1.013,.953,1.012],[.047,.157,3.94],lower);
    b.box([s*1.014,1.49,1.015],[.041,tv?.769:.52,3.94],band);
    if(!tv)b.box([x,1.47,1.015],[.024,.071,3.94],frost);
    b.box([s*1.022,2.423,.985],[.018,.067,3.881],lower);
    badge(b,s*1.045,tv?1.503:2.051,.977,tv?2.966:2.734,tv?.837:.64,tv?0:rescue?9:6);
    if(tv)badge(b,s*1.042,2.145,.938,1.576,.472,11);
    if(!tv&&q){
      for(let i=0;i<13;i++)b.box([s*1.046,1.362+(i%2)*.219,-.798+i*.295],[.01,.18,.289],frost);
    }
    b.rod([s*.986,1.257,-2.579],[s*.912,2.249,-1.793],.058,coat,6);
    b.rod([s*1.012,1.252,-1.102],[s*.919,2.286,-1.101],.067,coat,5);
    b.rod([s*1.021,1.259,-2.253],[s*.959,1.789,-2.225],.026,trim,4);
    mirrors(b,s,.996,1.536,-2.291);
    const left=s*.619,right=s*.928;
    b.face([left,.745,-3.046],[right,.773,-2.997],[right,1.034,-2.987],[left,1.029,-3.022],trim);
    b.face([left,.772,-3.054],[right,.812,-3.009],[right,1.011,-2.992],[left,1.001,-3.032],headlight);
    b.box([s*.765,.972,-3.012],[.281,.044,.071],pearl);
    b.box([s*.917,.902,-2.959],[.076,.184,.057],caution);
    b.box([s*.783,.422,-3.05],[.13,.087,.071],headlight);
    b.box([s*1.029,1.117,-1.303],[.041,.073,.251],trim);
    for(const z of [-1.027,2.891])b.box([x,1.583,z],[.011,1.961,.016],iron);
    b.box([s*.927,1.072,3.039],[.18,.894,.092],signal);
    b.box([s*.927,1.156,3.093],[.141,.127,.015],headlight);
    b.box([s*.927,1.374,3.098],[.141,.114,.015],caution);
    b.box([s*.868,.389,3.079],[.16,.081,.031],red);
    b.box([s*.531,2.594,3.029],[.187,.054,.024],signal);
    if(q){
      b.disc([s*.702,.862,-3.037],.054,.088,headlight,8);
      b.rod([s*.062,1.319,-2.721],[s*.689,1.412,-2.663],.014,trim,5);
      b.rod([s*1.035,1.145,-1.013],[s*1.028,1.11,-2.126],.011,base,3);
      for(const y of [.778,2.172])b.box([s*.782,y,3.059],[.148,.107,.063],silver);
    }
  }
  b.box([0,1.7,3.059],[1.627,1.573,.041],coat);
  if(tv){
    b.box([0,1.79,3.086],[1.619,.84,.014],ocean);
    rearBadge(b,1.797,3.098,1.49,.501,0);
    rearBadge(b,1.135,3.092,1.211,.284,14);
    antenna(b,q);
  }else{
    b.box([0,1.178,3.093],[1.557,.678,.031],yellow);
    hazards(b,3.116,.844,1.505,.777);
    rearBadge(b,1.917,3.105,1.57,.46,rescue?9:6);
    b.cushion([0,2.692,-.894],[1.634,.173,.349],trim,.124,2);
    for(const s of [-1,1]){
      b.cushion([s*.508,2.811,-.894],[.608,.192,.335],rescue?0x298be1:amber,.129,2);
      beacon(b,s*.717,2.642,2.705,.911);
    }
    b.box([0,2.787,-.901],[.403,.117,.326],pearl);
    if(rescue)b.cushion([0,2.719,1.263],[1.303,.209,1.101],pearl,.185,2);
    else if(q)for(const s of [-1,1])b.rod([s*.661,2.732,-.792],[s*.661,2.732,2.62],.049,steel,5);
  }
  b.box([0,1.532,3.121],[.022,2.013,.019],iron);
  b.box([-.191,1.023,3.134],[.273,.059,.019],trim);
  b.box([0,.64,3.102],[.614,.138,.035],frost);
  b.box([-.262,.64,3.123],[.059,.129,.012],ocean);
  return b;
}
