import {at,abs,mix,max,clamp,cos,sin,PI,TAU,carbon,matte,black,steel,paint,trim,accent,cover,mark,gold,satin} from './geometry.js';

// Invert monotone longitudinal stations for graphics laid directly on curved
// body sections. Decals and fasteners share the surface they are attached to.
function frame(stations,z){
  let lo=0,hi=1;
  for(let i=0;i<13;i++){
    const mid=.5*(lo+hi);
    if(at(stations,mid)[0]<z)lo=mid;else hi=mid;
  }
  return at(stations,.5*(lo+hi));
}
function roof(profile,x,z,exp=.682,extra=.002){
  const a=frame(profile,z),k=clamp(abs(x-a[1])/a[3]);
  return [x,a[2]+a[4]*Math.pow(max(0,1-k**(2/exp)),exp*.5)+extra,z];
}
export function noseDetail(b,q,nose){
  const decals=[
    [6,-2.709,-2.487,.116],[10,-2.39,-2.296,.166],[14,-2.209,-2.125,.175],
    [4,-2.057,-1.783,.209],[1,-1.674,-1.566,.246],[16,-1.455,-1.382,.197]
  ];
  for(const [slot,za,zb,w] of decals){
    b.patch(q>1?10:4,q>1?9:4,(u,v)=>roof(nose,(.5-u)*w,mix(za,zb,v),.682,q>1?.0037:.0087),mark(slot,'contrast'));
  }
  b.patch(8,3,(u,v)=>roof(nose,(u-.5)*.108,mix(-.861,-.964,v)),mark(6,'trim'));
  b.loft([[-2.785,0,.17,.006,.006],[-2.78,0,.173,.024,.015],[-2.758,0,.175,.062,.032]],paint,12,1,.61);
  if(q<2)return;
  // Panel joints, witness marks, nose catch and pressure ports.
  for(const z of [-2.468,-1.732,-1.096,-.818]){
    const f=frame(nose,z);
    b.patch(14,1,(u,v)=>roof(nose,mix(-.8,.8,u)*f[3],z+.0019*v),['#55242b',.35,.25]);
  }
  for(const s of [-1,1]){
    for(const z of [-2.443,-1.699,-1.066,-.841]){
      const a=frame(nose,z),pos=roof(nose,s*a[3]*.635,z);
      b.lathe(pos,'y',[[0,.0067],[.001,.0061],[.0015,.0049],[.0015,0]],satin,10);
      b.lathe(pos,'y',[[.0015,.0026],[.0017,0]],black,6);
    }
    b.patch(7,2,(u,v)=>roof(nose,s*(.068+.047*u),-.685-.018*v),cover);
    b.patch(7,2,(u,v)=>roof(nose,s*(.068+.047*u),-.713-.007*v),trim);
    b.lathe([s*.023,.627,-.889],'y',[[0,.006],[.004,.006],[.005,0]],steel,8);
  }
}

export function podDetail(b,q,s,pod,engine){
  const panel=(start,end,low,high,slot,col)=>{
    b.patch(q>1?16:8,q>1?6:3,(u,v)=>{
      const z=mix(start,end,s===1?1-u:u);
      const a=frame(pod,z),k=mix(low,high,v);
      const x=a[1]+a[3]*Math.pow(max(0,1-Math.pow(abs(k),3.571)),.28)+(k-.31)*.043;
      return [s*(x+(q>1?.0029:.007)),a[2]+k*a[4],z];
    },slot===0?col:mark(slot,col));
  };
  panel(-.305,.606,-.152,.65,1,'contrast');
  panel(-.386,.928,-.43,-.36,0,accent);
  panel(-.304,.378,-.716,-.503,5,'trim');
  panel(.726,1.146,-.088,.537,13,'contrast');
  // Airbox number roundel and the team's technical partner.
  b.patch(10,5,(u,v)=>{
    const z=mix(.61,.927,s===1?1-u:u),r=frame(engine,z),k=mix(.14,.813,v);
    return [s*(r[3]*Math.pow(1-k**(2/.71),.355)+.004),r[2]+k*r[4],z];
  },mark(4,'airInk'));
  b.patch(8,5,(u,v)=>{
    const z=mix(.377,.551,s===1?1-u:u),r=frame(engine,z),k=mix(.048,.77,v);
    return [s*(r[3]*Math.pow(1-k**(2/.71),.355)+.0048),r[2]+k*r[4],z];
  },mark(6,'airInk'));
  const top=(x,z,h=.003)=>{
    const p=roof(pod,x-.028,z,.56,h);
    return [p[0]*s,p[1],p[2]];
  };
  // Cooling gills along the upper sidepod, each one with a shadowed slot
  // and a raised lip catching the light.
  const count=q>1?13:8;
  for(let j=0;j<count;j++){
    const z=.107+j*.465/count;
    const pos=(u,v,h)=>top(.321+.231*u,z+.059*u+v*.022,h);
    b.patch(5,1,(u,v)=>pos(u,v,.0055),black);
    b.patch(5,1,(u,v)=>pos(u,v*.19,.006+.004*v),carbon);
    if(q>1)b.patch(5,1,(u,v)=>pos(u,.2+.67*v,.01-.006*v),matte);
  }
  b.patch(9,5,(u,v)=>top(.378+.288*(s>0?u:1-u),-.234-.108*v+.057*u,.006),mark(11,'contrast'));
  if(q>1){
    b.patch(10,4,(u,v)=>top(.344+.194*(s>0?u:1-u),.843-.065*v+.056*u,.005),mark(17,'contrast'));
    b.patch(8,2,(u,v)=>top(.345+.102*u,-.367-.022*v,.006),mark(51));
    for(let j=0;j<10;j++){
      const pos=top(.594-.073*Math.max(0,j-5),-.291+.129*j);
      b.lathe(pos,'y',[[0,.006],[.0017,.005],[.0019,0]],satin,8);
      b.lathe(pos,'y',[[.002,.002],[.0022,0]],black,6);
    }
    // Ribbed horizontal vanes sit inside each intake, under its leading lip.
    for(let j=0;j<5;j++){
      const x=.328+j*.083;
      b.rod([s*x,.429,-.564],[s*x,.507,-.567],.0028,satin,5);
    }
  }
}

export function floorDetail(b,q,s){
  // A continuous carbon undercut joins the radiator and the flat floor.
  const plenum=[
    [-.8,.214,.171,.035,.073],[-.52,.309,.221,.137,.148],
    [-.266,.376,.237,.185,.157],[.155,.377,.226,.19,.15],
    [.581,.367,.189,.209,.105],[1.124,.301,.146,.197,.072],
    [1.435,.25,.142,.166,.038]
  ];
  b.loft(plenum.map(([z,x,...r])=>[z,x*s,...r]),carbon,q>1?16:8,q>1?2:1,.48);
  b.face([s*.202,.071,-.926],[s*.872,.067,-.919],[s*.882,.063,1.278],[s*.152,.064,1.485],matte);
  b.pipe([[s*.87,.077,-.907],[s*.895,.088,-.169],[s*.887,.092,.796],[s*.851,.084,1.167],[s*.693,.087,1.305]],.01,carbon,q>1?7:4,q>1?3:1,1.5);
  b.pipe([[s*.859,.098,-.728],[s*.877,.106,-.213],[s*.871,.112,.268],[s*.85,.119,.882],[s*.826,.124,1.124]],.006,carbon,6,q>1?2:1,2.8);
  if(q>1){
    b.face([s*.89,.082,-.878],[s*.886,.085,.926],[s*.865,.105,.927],[s*.875,.1,-.874],carbon);
    b.face([s*.824,.088,.589],[s*.829,.097,1.163],[s*.82,.156,1.146],[s*.831,.129,.791],carbon);
    for(let k=0;k<6;k++){
      const x=s*(.621+.034*k);
      b.rod([x,.086,1.042],[x-.048*s,.162,1.209],.0047,matte,4,2.7);
    }
    for(let i=0;i<10;i++){
      const z=-.651+i*.186;
      b.lathe([s*.879,.098,z],'y',[[0,.0044],[.001,.0044],[.0012,0]],satin,6);
    }
    b.face([s*.765,.117,-1.019],[s*.867,.107,-1.078],[s*.859,.181,-1.066],[s*.747,.19,-1.007],cover);
  }
}

export function tailDetail(b,q){
  // Heat tint grades from bronze to blue at the welded titanium outlet.
  const colors=['#4d443d','#706052','#513e5e','#415273','#665348','#95704c','#b5935d','#675754','#53546c','#6b7287'];
  const n=q>1?36:14;
  colors.forEach((color,j)=>{
    const z=1.947+.019*j,r=.071-j*.00084;
    b.lathe([0,.468,z],'z',[[0,r],[.004,r+.0003],[.0191,r-.0007]],[color,.266,.87],n);
  });
  b.lathe([0,.468,2.132],'z',[[0,.064],[.005,.065],[.008,.065],[.011,.062],[.011,.059]],steel,n);
  b.lathe([0,.468,2.136],'z',[[.006,.059],[-.072,.056],[-.073,0]],black,n);
  for(const s of [-1,1]){
    b.rod([s*.119,.361,1.923],[s*.062,.439,2.034],.008,steel,7);
    b.pipe([[s*.164,.385,1.814],[s*.153,.429,1.92],[s*.091,.418,2.103],[s*.062,.394,2.198]],.011,carbon,7,2);
    b.pipe([[s*.292,.318,1.811],[s*.312,.366,1.982],[s*.394,.586,2.153],[s*.506,.794,2.301]],.01,carbon,6,2);
    b.pipe([[s*.271,.192,1.927],[s*.292,.274,2.046],[s*.321,.385,2.114]],.007,satin,6,2);
    if(q>1){
      b.face([s*.285,.326,1.995],[s*.306,.354,2.178],[s*.344,.427,2.137],[s*.302,.381,1.964],matte);
      for(let i=0;i<4;i++){
        const y=.233+.035*i;
        b.face([s*.16,y,1.933],[s*.12,y,2.182],[s*.12,y+.012,2.185],[s*.149,y+.02,1.932],matte);
      }
    }
  }
}

// Smooth venturi exit with rectangular channels and solid, tapered fences.
// The narrow channel in the middle accommodates the crash structure.
export function diffuser(b,q){
  const n=q>1?14:7;
  const roof=(x,v)=>{
    const k=abs(x)/.558;
    const z=1.066+1.105*v-.052*k*k*v;
    const y=.074+(.224-.024*k*k)*Math.pow(v,2.36)+.016*sin(v*PI);
    return [x,y,z];
  };
  b.patch(12,n,(u,v)=>{
    const x=(u-.5)*1.139;
    return [...roof(x,v),u,v,.44+.48*v*v];
  },matte);
  b.patch(12,1,(u,v)=>{
    const [x,y,z]=roof((u-.5)*1.14,1);
    return [x,y+.013*v,z+.001*v];
  },carbon);
  b.patch(12,1,(u,v)=>{
    const [x,y,z]=roof((u-.5)*1.14,1);
    return [x,y+.0115-.009*v,z-.027*v];
  },satin);
  for(let j=-3;j<=3;j++){
    const x=j*.186,w=abs(j)===3?.006:.0034;
    const pt=(u,v,s)=>{
      const [x0,y,z]=roof(x,u);
      return [x0+s*w,mix(.052+.014*Math.pow(u,4),y+.001,v),z-.039*u**4*(1-v),u,v,.26+.66*u**3];
    };
    for(const s of [-1,1])b.patch(n,1,(u,v)=>pt(u,v,s),carbon);
    b.patch(1,1,(u,v)=>pt(1,v,2*u-1),satin);
    if(q>1){
      b.patch(n,1,(u,v)=>pt(u,0,2*v-1),carbon);
      b.rod(pt(.98,1,-1).slice(0,3),pt(.98,1,1).slice(0,3),.0045,steel,6);
    }
  }
  for(const s of [-1,1]){
    b.rod([s*.523,.285,2.126],[s*.368,.36,2.188],.008,carbon,5,3.15,[0,0,1]);
    b.pipe([[s*.436,.287,2.142],[s*.475,.293,2.146],[s*.547,.302,2.138],[s*.566,.284,2.119]],.006,carbon,6,2,3.9,[0,1,0]);
    b.pipe([[s*.151,.267,2.107],[s*.208,.301,2.141],[s*.347,.342,2.121],[s*.372,.35,2.091]],.009,matte,6,2,2.71,[0,1,0]);
    if(q>1){
      b.rod([s*.537,.282,2.123],[s*.521,.322,2.081],.0058,satin,7,1.7);
      for(const x of [.137,.269,.392,.507]){
        const [u,v,z]=roof(x,1);
        b.lathe([u*s,v+.0067,z],'z',[[0,.004],[.0018,.0039],[.002,.0013],[.002,0]],steel,7);
      }
      for(let j=0;j<12;j++){
        const t=(j+.5)/12;
        b.box([s*.525,.775+.28*t,2.362+.079*t],[.009,.012,.005],['#ff2227',.15,.22,4]);
      }
    }
  }
  // Blackened inner throat prevents the road showing through from behind.
  b.face([-.561,.052,1.116],[.561,.052,1.116],[.561,.085,1.116],[-.561,.085,1.116],black);
}
