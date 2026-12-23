import {noseDetail,podDetail,floorDetail,tailDetail,diffuser} from './bodyDetail.js';
import {halo,cockpitShell,seatedDriver} from './survival.js';
import {Build,abs,cos,sin,max,mix,clamp,PI,TAU,carbon,matte,black,steel,paint,trim,accent,cover,mark,gold,satin,white} from './geometry.js';

const nose=[
  [-2.78,0,.173,.024,.015],[-2.75,0,.176,.075,.037],[-2.68,0,.19,.098,.056],
  [-2.42,0,.258,.115,.094],[-2.14,0,.352,.137,.13],[-1.86,0,.415,.174,.15],
  [-1.59,0,.432,.203,.177],[-1.16,0,.417,.223,.219],[-.79,0,.38,.253,.249],[-.59,0,.363,.297,.254],
  [-.555,0,.352,.293,.244]
];
const sides=[
  [-.62,.251,.363,.039,.247],[-.52,.26,.35,.062,.251],[-.36,.266,.339,.075,.258],[-.07,.263,.342,.084,.261],
  [.16,.239,.37,.087,.267],[.27,.221,.39,.093,.293],[.41,.185,.384,.11,.305],[.72,.15,.328,.111,.235],[1.44,.10,.237,.091,.162]
];
const coverProfile=[
  [.223,0,.44,.21,.23],[.321,0,.509,.245,.307],[.477,0,.54,.275,.349],[.745,0,.501,.257,.302],
  [1.085,0,.429,.226,.271],[1.42,0,.36,.197,.242],[1.73,0,.326,.17,.216],[1.902,0,.301,.165,.199]
];
const engine=[
  [.329,0,.891,.116,.11],[.372,0,.904,.143,.132],[.491,0,.89,.145,.15],
  [.64,0,.833,.132,.165],[.91,0,.729,.104,.181],[1.3,0,.605,.068,.167],[1.72,0,.5,.03,.117]
];
const pod=[
  [-.559,.53,.49,.242,.04],[-.497,.531,.451,.269,.119],[-.356,.509,.44,.284,.146],
  [-.08,.501,.422,.283,.153],[.18,.486,.402,.27,.154],[.45,.461,.356,.257,.152],
  [.726,.419,.299,.236,.127],[.97,.375,.236,.206,.094],[1.246,.333,.17,.173,.066],
  [1.425,.267,.143,.124,.045],[1.595,.218,.137,.07,.018]
];

function bodyShell(b,q){
  const n=[8,12,16,24][q],d=[1,1,2,3][q];
  b.loft(nose,['paint',.191,.194,30],q===3?48:n,q===3?4:d,.682);
  b.loft(coverProfile,['paint',.219,.269,32],n,d,.68);
  b.loft(engine,['accent',.21,.23,33],n,d,.71);
  b.loft([[.325,0,.893,.108,.091],[.327,0,.893,.109,.092]],black,n,1,.65);
  b.ellipsoid([0,.912,.334],[.11,.093,.019],black,n,n/2,.7);
  b.box([0,.906,.312],[.012,.18,.022],carbon);
  b.box([0,.323,-.082],[.455,.244,.95],matte);
  b.loft([[-.805,0,.192,.226,.12],[-.465,0,.156,.254,.105],[.3,0,.164,.247,.104],[1.5,0,.172,.175,.12]],matte,8,1,.55);
  b.loft([[.202,0,.512,.214,.151],[.286,0,.53,.239,.191],[.346,0,.5,.267,.217]],matte,12,1,.55);
  b.box([0,1.058,.441],[.041,.082,.047],carbon);
  b.rod([-.147,1.104,.444],[.147,1.104,.444],.019,carbon,8,1.34,[0,1,0],true);
  b.box([0,1.122,.436],[.23,.007,.023],['cap',.28,.25]);
  if(q>0){
    b.rod([0,1.116,.446],[0,1.156,.449],.005,black,5);
    b.rod([0,.622,-1.18],[0,.786,-1.16],.0034,black,5);
    b.rod([.023,.618,-.889],[.023,.714,-.863],.0025,steel,5);
    b.rod([0,.633,-1.18],[0,.658,-1.179],.011,carbon,7,1,null,true);
    b.ellipsoid([0,.668,-.722],[.013,.042,.024],matte,8,4,.68);
    b.rod([0,.68,-.744],[0,.68,-.746],.007,['#395579',.09,.54],8,1,null,true);
    noseDetail(b,q,nose);
  }
  for(const s of [-1,1]){
    b.loft(sides.map(a=>[a[0],a[1]*s,...a.slice(2)]),paint,n,d,.57);
    b.loft(pod.map(a=>[a[0],a[1]*s,...a.slice(2)]),['paint',.222,.27,31],n,d,.56,(p,a,c,v)=>{
      p[0]+=s*(v-.31)*.043;p[5]=.28+.72*clamp(v*.76+.6);
      return p;
    });
    const c=.535*s;
    b.ellipsoid([c,.455,-.531],[.239,.081,.043],black,n,6,.62);
    b.pipe([[.284*s,.521,-.566],[.54*s,.551,-.597],[.741*s,.545,-.576],[.796*s,.503,-.528],[.803*s,.42,-.477]],.017,accent,q?8:4,q?3:1,1.5);
    b.face([.253*s,.168,-.905],[.891*s,.083,-.905],[.884*s,.08,1.279],[.211*s,.087,1.5],carbon);
    b.face([.236*s,.147,-.922],[.889*s,.065,-.922],[.891*s,.083,-.905],[.253*s,.168,-.905],cover);
    b.face([.885*s,.062,-.914],[.888*s,.064,1.292],[.887*s,.092,1.29],[.891*s,.092,-.914],carbon);
    b.face([.894*s,.088,-.883],[.894*s,.084,.305],[.894*s,.092,.305],[.894*s,.11,-.883],trim);
    // Wheel-wake deflector, floor leading-edge fences
    b.face([.865*s,.09,-1.121],[.875*s,.088,-.716],[.76*s,.386,-.637],[.737*s,.406,-.91],carbon);
    if(q>0){
      for(let j=0;j<4;j++){
        const x=s*(.363+.125*j);
        b.face([x,.085,-1.014],[x+.032*s,.095,-.629],[x+.026*s,.292,-.621],[x,.178,-1.045],matte);
        b.face([.732*s,.213+.063*j,-1.044],[.85*s,.196+.062*j,-1.068],[.834*s,.184+.06*j,-.756],[.744*s,.193+.057*j,-.687],carbon);
      }
      // Triple-chord mirror support and fairing
      b.rod([s*.261,.585,-.562],[s*.557,.621,-.568],.0085,carbon,8,2);
      b.rod([s*.447,.55,-.39],[s*.531,.608,-.542],.0078,carbon,7,1.31);
      b.rod([s*.629,.549,-.427],[s*.652,.606,-.542],.0085,paint,7,1.64);
      if(q<3){
      b.ellipsoid([s*.59,.655,-.577],[.12,.049,.055],cover,n,8,.47);
      b.face([s*.473,.676,-.617],[s*.702,.676,-.617],[s*.702,.695,-.617],[s*.473,.695,-.617],paint);
      b.face([s*.59+.086,.628,-.633],[s*.59-.086,.628,-.633],[s*.59-.086,.673,-.633],[s*.59+.086,.673,-.633],mark(13));
      for(const a of [-1,1])b.rod([s*.59+a*.086,.613,-.534],[s*.59+a*.086,.691,-.534],.004,black,5);
      }
      // Engine-cover fin and intake bypass
      b.face([s*.015,.989,.585],[s*.015,.697,1.432],[s*.015,.493,1.494],[s*.015,.769,.648],accent);
      b.pipe([[.171*s,.726,.412],[.188*s,.698,.623],[.164*s,.647,.886],[.124*s,.593,1.204],[.115*s,.538,1.51]],.0065,trim,5,d);
      podDetail(b,q,s,pod,engine);
      floorDetail(b,q,s);
    }
  }
  // Undertray, sloped diffuser, support strakes
  b.box([0,.063,.062],[.577,.027,2.532],black);
  // Twin sacrificial titanium skids sit 22 mm over the reference plane.
  // Their trailing edges are the spark emitters in the contact simulation.
  b.box([0,.045,.079],[.288,.015,2.57],['#544131',.66,.06]);
  for(const s of [-1,1]){
    const x=s*.11;
    b.box([x,.0305,1.145],[.051,.017,.43],['#a0998d',.297,.869]);
    if(q>1){
      for(const z of [.955,1.142,1.334]){
        b.lathe([x,.022,z],'y',[[.001,.008],[0,.0067],[0,.003],[.001,0]],steel,8);
      }
    }
  }
  diffuser(b,q);
  b.loft([[1.598,0,.299,.162,.165],[2.092,0,.313,.103,.111],[2.319,0,.303,.077,.098],[2.397,0,.291,.076,.08]],carbon,n,1,.53);
  b.lathe([0,.468,2.006],'z',[[-.203,.077],[-.097,.073],[.125,.061],[.136,.063],[.137,.058],[.062,.056]],['#847462',.25,.8],n);
  tailDetail(b,q);
  b.lathe([0,.301,2.394],'z',[[0,.064],[.01,.065],[.013,0]],black,n);
  b.lathe([0,.301,2.395],'z',[[.013,.055],[.016,.05],[.016,.033],[.014,.031]],['#b31321',.21,.18,4],n);
  if(q>1){
    for(let j=0;j<22;j++){
      const a=j*TAU/22;
      b.ellipsoid([.044*cos(a),.301+.044*sin(a),2.413],[.0048,.007,.0045],['#ef4340',.15,.12,4],6,4);
    }
  }
}

function wingBlade(b,front,slot,q,side){
  b.part=front?1+slot:(slot===0?0:slot+3);
  const n=q>1?22:q?12:6;
  const chord=front?[.227,.142,.112][slot]:[.246,.154,.126][slot];
  const f=slot===0?carbon:slot===2?cover:paint;
  const point=(u,v,thick=0)=>{
    const x=side*(front?mix(slot===0?0:.119,.792,u):.532*u);
    const k=abs(x);
    const sweep=front?.18*k+.068*sin(PI*u):.033*(1.-u);
    const z=(front?[-2.832,-2.627,-2.496][slot]:[1.876,2.102,2.243][slot])+chord*v+sweep;
    const y=(front?[.069,.121,.166][slot]:[.755,.836,.919][slot])+
      (front?[.043,.047,.049][slot]:[.095,.09,.087][slot])*v+
      (front?pow2(u)*.029+.042*sin(PI*u)**2:.066*pow2(u))-
      (front?.015:.023)*sin(PI*v)+thick;
    return [x,y,z];
  };
  function pow2(x){return x*x}
  const m=q>1?5:q?3:2;
  // The rear advertising screen is inked directly into each moving
  // element. A free-standing decal breaks away when an edge goes level.
  const screened=!front&&slot>0;
  const skin=(u,v,back)=>{
    const p=point(u,v,back?-(.006+.008*sin(v*PI)):0);
    return screened?[...p,.5+(back?1:-1)*p[0]/.948,.5*(slot-1+v)]:p;
  };
  const film=f=>screened?[f[0],f[1],f[2],f[3],-1]:f;
  b.patch(n,m,(u,v)=>skin(u,v,false),film(f));
  if(q>0){
    b.patch(n,m,(u,v)=>skin(u,v,true),film(carbon));
    b.patch(n,1,(u,v)=>point(u,0,-.007*v),f);
    b.patch(n,1,(u,v)=>point(u,1,-.006*v),slot===2?trim:carbon);
  }
}

function wings(b,q,active=false){
  for(const s of [-1,1]){
    for(const front of [true,false]){
      if(active){
        for(let k=1;k<=2;k++)wingBlade(b,front,k,q,s);
      }else wingBlade(b,front,0,q,s);
    }
    if(active)continue;
    b.part=1;
    b.pipe([[s*.071,.147,-2.702],[s*.083,.076,-2.68],[s*.092,.063,-2.616]],.014,carbon,6,1,1.54,[1,0,0]);
    const end=(u,v,pad=0)=>{
      const x=mix(mix(.789,.808,u),mix(.759,.786,u),v)+.009*sin(u*PI);
      const y=mix(mix(.067,.077,u),mix(.225,.293,u),v);
      const z=mix(mix(-2.664,-2.238,u),mix(-2.585,-2.261,u),v);
      return [s*(x+pad),y,z];
    };
    const m=q>1?10:5;
    b.patch(m,3,(u,v)=>end(u,v),cover);
    b.patch(m,2,(u,v)=>end(u,v,-.008),carbon);
    b.patch(m,1,(u,v)=>end(u,1,-.008*v),carbon);
    for(const t of [0,1])b.patch(1,1,(u,v)=>end(t,v,-.008*u),satin);
    b.face([.779*s,.08,-2.692],[.95*s,.055,-2.684],[.939*s,.112,-2.243],[.812*s,.113,-2.245],carbon);
    b.patch(m,2,(u,v)=>end(u,.862+v*.138,.0011),paint);
    b.patch(m,3,(u,v)=>end(.108+.802*(s<0?u:1-u),.197+.485*v,.002),mark(10));
    b.part=0;
    b.rod([.112*s,.461,1.875],[.128*s,.793,2.032],.011,carbon,6,3.2,[1,0,0]);
    b.face([s*.291,.334,1.85],[s*.365,.354,2.215],[s*.53,.779,2.359],[s*.53,.789,1.874],carbon);
    b.face([s*.53,.779,2.359],[s*.53,.789,1.874],[s*.53,1.065,1.962],[s*.53,1.072,2.446],cover);
    b.face([s*.532,1.051,1.948],[s*.532,1.069,2.443],[s*.532,1.04,2.435],[s*.532,1.021,1.944],accent);
    b.face([s*.536,.821,s>0?2.351:1.985],[s*.536,.821,s>0?1.985:2.351],[s*.536,.986,s>0?1.985:2.351],[s*.536,.986,s>0?2.351:1.985],mark(4));
    b.face([s*.531,.775,2.36],[s*.531,1.055,2.439],[s*.519,1.055,2.439],[s*.519,.775,2.36],['#e22b30',.24,.09,4]);
    if(q>0){
      b.part=1;
      for(const u of [.238,.504,.735]) b.rod([s*u,.094,-2.575+.17*u],[s*u,.221,-2.388+.17*u],.0054,carbon,5,1.7);
      b.part=0;
      b.rod([s*.131,.803,2.104],[s*.131,.875,2.276],.008,carbon,6);
      b.rod([s*.388,.816,2.097],[s*.389,.875,2.195],.006,carbon,5);
    }
  }
}

export function fixedCar(q){
  const b=new Build();
  b.part=30;bodyShell(b,q);
  b.part=0;cockpitShell(b,q);seatedDriver(b,q);halo(b,q);wings(b,q);
  return b.geometry();
}
export function activeWings(q){
  const b=new Build();wings(b,q,true);
  return b.geometry();
}
