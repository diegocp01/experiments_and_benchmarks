import {Build,at,mix,abs,black,carbon,matte,steel,satin,paint,trim,cover,accent,mark,PI,TAU,sin,cos} from './geometry.js';

const rings=[
  // height, lateral radius, longitudinal radius and Z center
  [.642,.067,.073,.099],[.653,.096,.109,.093],[.666,.121,.146,.086],
  [.689,.132,.158,.086],[.729,.139,.159,.086],[.746,.144,.153,.088],
  [.773,.145,.147,.089],[.828,.145,.147,.092],[.864,.143,.145,.093],
  [.888,.137,.139,.096],[.914,.124,.127,.097],[.932,.107,.113,.101],
  [.948,.083,.093,.104],[.958,.057,.064,.105],[.965,.024,.028,.105],[.966,.001,.001,.105]
];
const point=(a,v,off=0)=>{
  const [y,w,r,z]=at(rings,v);
  return [(w+off)*sin(a),y+Math.max(0,v-.7)*3*off,z-(r+off)*cos(a)];
};
const lens=(a,v,off=0)=>{
  const bow=.0033*cos((v-.45)*PI);
  return [sin(a)*(.153+off+bow),.756+.104*v+.011*(1-cos(a)),.088-(.155+off+bow-.017*(v-.5))*cos(a)];
};

const alloy=['#c1c3c0',.19,.89],hardcoat=['#201f24',.31,.53],rubber=['#0a090c',.61,.08];
// The small forehead ram-air ducts sit ahead of the edge of the helmet
// graphics. A rolled upper lip casts a shadow over the three intake cells.
function browVent(b,s){
  const hood=(u,v,d=0)=>{
    const t=2*u-1,k=1-t*t;
    const a=.698+t*(.148-.033*v)+.026*v;
    const h=.592+.048*v+.002*t+.005*k;
    return point(a*s,h,.003+.002*k+.0045*Math.pow(1-v,1.21)*k+d);
  };
  b.patch(16,5,(u,v)=>hood(u,v),hardcoat);
  const front=(u,v,extra=0)=>{
    const t=2*u-1,k=1-t*t;
    return point(s*(.698+t*(.147-.006*v)),.586+.0145*v+.002*t+.004*k,
      .00335+.0067*k+.0005*v+extra);
  };
  b.patch(16,3,(u,v)=>front(u,v),rubber);
  for(let i=0;i<3;i++){
    b.patch(4,2,(u,v)=>front(.064+i*.306+.252*u,.184+.654*v,.00027),black);
    b.patch(5,1,(u,v)=>front(.058+i*.306+.255*u,.119+.087*v,.00064),satin);
  }
  b.patch(16,1,(u,v)=>front(u,.86+.14*v,.00049),alloy);
  for(const edge of [0,1])b.patch(6,2,(u,v)=>hood(edge,.02+.947*u,-.0032*v),satin);
  for(const i of [1,2])b.patch(2,2,(u,v)=>front(i*.306+.025+.039*u,.094+.767*v,.00072),satin);
}

function lensFittings(b,s,hero){
  // Countersunk fasteners following the curvature of the visor. Distances
  // here are in metres along and across the local tangent plane.
  function washer(a,h,profile,material,n=20){
    b.patch(n,profile.length-1,(u,v,i,j)=>{
      const [radius,depth]=profile[j],t=u*TAU;
      return lens(s*(a+radius/.159*cos(t)),h+radius/.104*sin(t),depth);
    },material,true);
  }
  const post=(p,m,n)=>washer(1.049,.558,p,m,n);
  const hinge=(p,m,n)=>washer(1.517,.488,p,m,n);
  hinge([[.021,.0021],[.0207,.0052],[.0195,.0067],[.0121,.0069]],hardcoat,24);
  hinge([[.0132,.0068],[.0129,.008],[.0105,.0083],[.008,.0077]],satin,24);
  hinge([[.0083,.0074],[.0074,.0089],[.0052,.0094],[0,.0094]],alloy,20);
  hinge([[.0037,.0095],[0,.0095]],black,6);
  if(hero){
    // Layered tear-offs are folded back toward the hinge so an index
    // finger can grab the exposed corner at full speed.
    for(let i=0;i<2;i++){
      const strip=(u,v,d=0)=>lens(s*(1.027+u*(.369-i*.053)+.013*v),
        .487+.109*v+.061*u+.024*i-.022*sin(PI*u),
        .0044+.0016*i+.00095*u+.0016*u*u+d);
      b.patch(14,3,(u,v)=>strip(u,v),i?['#68757a',.19,.76]:['#484d50',.19,.62]);
      b.patch(14,1,(u,v)=>strip(u,.963+.037*v,.0002),alloy);
      b.patch(2,2,(u,v)=>strip(.929+.073*u,v,.00017),i?paint:trim);
    }
    for(let j=0;j<6;j++){
      const t=j*TAU/6;
      b.patch(3,2,(u,v)=>lens(s*(1.517+cos(t+.21*u)*(.090+.023*v)),
        .488+sin(t+.21*u)*(.134+.037*v),.00715),satin);
    }
  }
  post([[.0104,.0023],[.0102,.005],[.0097,.0068],[.0075,.0075]],rubber);
  post([[.0082,.0069],[.0078,.0089],[.0049,.0092]],alloy);
  post([[.0055,.0091],[.0048,.0105],[.0047,.011],[.0037,.0116],[0,.0116]],satin,14);
  post([[.0036,.0115],[.0031,.0119],[.0018,.0119]],steel,12);
  post([[.00193,.0121],[0,.0121]],black,6);
}

export function helmet(q){
  const b=new Build(), n=[10,16,26,80][q],fine=q>1,hero=q===3;
  const shell=['cap',.19,.18,2];
  b.patch(n,hero?39:q===2?15:8,(u,v)=>point((u-.5)*TAU,v),shell,true);
  // The visor is a curved separate lens with molded seals and a sponsor band.
  b.patch(n,hero?12:4,(u,v)=>lens((u-.5)*3.34,v*1.23-.123,.0014),rubber);
  b.patch(n,hero?18:fine?10:4,(u,v)=>lens((u-.5)*3.17,v,.0031),['#fff3de',.077,.864,6]);
  b.patch(n,hero?6:2,(u,v)=>lens((u-.5)*3.15,.836+.231*v,.0046),paint);
  b.patch(n,2,(u,v)=>lens((.5-u)*1.68,.856+.192*v,.0059),mark(1,'contrast'));
  if(q>0){
    for(let i=0;i<2;i++){
      const v=[-.016,.815][i];
      b.patch(n,1,(u,t)=>lens((u-.5)*3.12,v+.017*t,.0047),i?trim:carbon);
    }
    b.patch(n,2,(u,v)=>point((u-.5)*TAU,.026+.067*v,.0022),carbon,true);
    b.patch(n,4,(u,v)=>point((u-.5)*TAU,.131+.129*v,.0018),paint,true);
    b.patch(n,2,(u,v)=>point((u-.5)*TAU,.266+.014*v,.0016),trim,true);
    b.patch(n,4,(u,v)=>point((u-.5)*TAU,.647+.07*v,.002),paint,true);
    b.patch(n,4,(u,v)=>point((u-.5)*TAU,.723+.084*v,.002),cover,true);
    b.patch(n,1,(u,v)=>point((u-.5)*TAU,.807+.015*v,.002),trim,true);
    b.patch(n,3,(u,v)=>point((u-.5)*TAU,.823+.177*v,.002),paint,true);
    b.ellipsoid([0,.965,.105],[.0033,.0018,.0033],paint,12,4);
    b.patch(fine?20:8,3,(u,v)=>point((.5-u)*1.14,.16+.072*v,.004),mark(10,'contrast'));
    // The top race number reads correctly as the camera passes the intake.
    const crown=(x,z,d=0)=>[x,.967+d-1.9*(x*x+(z-.105)**2),z];
    b.patch(12,10,(u,v)=>crown((u-.5)*.089,.105+(.5-v)*.067,.0057),mark(4,'dark'));
    for(const s of [-1,1]){
      b.patch(3,11,(u,v)=>point(s*(.88+.51*v+(.124*u)),.316+.376*v,.0037),trim);
      b.patch(6,12,(u,v)=>point(s*(1.015+.515*v+.359*u),.315+.376*v,.0038),paint);
      b.patch(6,10,(u,v)=>point(s*(1.383+.514*v+.185*u),.315+.38*v,.004),cover);
      b.patch(12,6,(u,v)=>point(s*(1.903+.657*(s>0?1-u:u)),.382+.157*v,.0058),mark(4,'dark'));
      b.patch(8,4,(u,v)=>point(s*(1.664+1.218*(s>0?1-u:u)),.559+.059*v,.0036),mark(11,'dark'));
      b.patch(6,3,(u,v)=>lens(s*(.98+.408*(s>0?1-u:u)),.878+.167*v,.0062),mark(3,'contrast'));
      if(fine)lensFittings(b,s,hero);
      else b.lathe([s*.155,.818,.086],'x',[[0,.016],[s*.004,.017],[s*.006,.014],[s*.006,0]],satin,12);
      // Chin air intake slots, tear-off strips and front locking pins.
      b.patch(8,2,(u,v)=>point(s*(.045+.211*u),.275+.03*v,.0036),black);
      b.patch(8,2,(u,v)=>point(s*(.061+.18*u),.28+.007*v,.004),satin);
      if(fine){
        if(hero)browVent(b,s);
        else b.patch(6,2,(u,v)=>point(s*(.493+.33*u),.614+.024*v,.003),hardcoat);
        b.ellipsoid([s*.111,.692,.162],[.019,.02,.022],carbon,12,8,.74);
      }
    }
    b.patch(n,3,(u,v)=>point(mix(3.639,2.644,u),.454+.068*v,.006),mark(1,'dark'));
  }
  if(fine){
    b.patch(14,2,(u,v)=>point((.5-u)*.868,.577+.039*v,.0031),mark(14,'dark'));
    b.patch(16,1,(u,v)=>point((u-.5)*2.11,.304+.012*v,.0045),carbon);
    b.patch(24,2,(u,v)=>point((u-.5)*2.8,.334+.009*v,.0046),trim);
    // Small chin spoiler, clips and the clear front vent plate.
    b.patch(28,3,(u,v)=>point((u-.5)*2.51,.115+.024*v,.004+.005*v),cover);
    b.patch(20,2,(u,v)=>point((u-.5)*1.49,.28+.038*v,.0012),['#b4b7ba',.15,.62]);
    b.patch(12,1,(u,v)=>lens((u-.5)*.168,.012+.036*v,.0076),black);
    b.patch(12,1,(u,v)=>lens((u-.5)*.104,.019+.01*v,.008),steel);
    if(hero){
      // Raised edge of the bonded lens laminate and a recessed center clip.
      b.patch(n,2,(u,v)=>lens((u-.5)*3.172,.008+.012*v,.0038+.001*sin(v*PI)),hardcoat);
      b.patch(n,1,(u,v)=>lens((u-.5)*3.148,.774+.0036*v,.0036),satin);
      b.patch(n,1,(u,v)=>lens((u-.5)*3.148,.066+.003*v,.0035),satin);
      b.patch(n,3,(u,v)=>lens((u-.5)*3.185,1.069+.032*v,.0044-.003*v),hardcoat);
      b.patch(16,3,(u,v)=>lens((u-.5)*(.195+.025*v),-.065+.071*v,.0046+.0026*sin(v*PI)),satin);
      b.patch(12,1,(u,v)=>lens((u-.5)*.169,-.018+.014*v,.0078),alloy);
      for(let s of [-1,1]){
        b.patch(9,1,(u,v)=>lens(.079*s+.013*v*cos(TAU*u),.024+.021*v*sin(TAU*u),.00823),steel,true);
        b.patch(6,1,(u,v)=>lens(.079*s+.006*v*cos(TAU*u),.024+.009*v*sin(TAU*u),.00852),black,true);
      }
    }
    // Raised rear spoiler and rubber sealing strip.
    b.patch(22,3,(u,v)=>point(mix(2.01,4.273,u),.54+.089*v,.003+.021*v),carbon);
    b.patch(22,1,(u,v)=>point(mix(2.01,4.273,u),.62+.012*v,.023),paint);
  }
  return b.geometry();
}
export function wheelControls(q){
  const b=new Build();
  b.ellipsoid([0,0,0],[.124,.078,.027],carbon,16,10,.44);
  for(const s of [-1,1]){
    b.pipe([[s*.091,.064,0],[s*.131,.066,0],[s*.142,.01,0],[s*.132,-.054,0],[s*.071,-.065,0]],.021,matte,8,2);
    b.ellipsoid([s*.139,.009,.012],[.039,.059,.037],['paint',.68,.03,5],12,8,.78);
    b.ellipsoid([s*.113,.02,.032],[.025,.022,.017],['paint',.75,.01,5],10,5);
    b.rod([s*.132,-.035,.023],[s*.193,-.12,.198],.041,['paint',.68,.03,5],10);
    for(let i=0;i<4;i++)b.lathe([s*.085,.046-.027*i,.024],'z',[[0,.008],[.007,.008],[.009,0]],[[0xffba32,0xe41425,0x5bd4ff,0xffffff][i],.32,.17],10);
  }
  return b.geometry();
}
