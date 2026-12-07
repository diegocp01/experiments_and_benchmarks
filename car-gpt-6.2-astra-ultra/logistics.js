// Live storage, vertical transfer cells and overhead body shuttles.
// Rigid parts sharing a finish and primitive are submitted in a single draw.
export function buildLogistics(T, scene, makeCar) {
  const root = new T.Group();
  root.name = 'Powertrain stores and material handling';
  scene.add(root);
  const m = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3();
  const up = new T.Vector3(0, 1, 0), rot = new T.Euler();
  const chunks = new Map(), animatedBatches = [];
  const colors = {
    dark: 0x28383d, graphite: 0x37454a, rubber: 0x242829, rail: 0x849395,
    alloy: 0xbac1bb, orange: 0xd76c2f, yellow: 0xe4a331, white: 0xe4e7d7,
    blue: 0x476773, teal: 0x527676, rack: 0x415763, silver: 0xd0d3c7
  };
  const {dark, graphite, rubber, rail, alloy, orange, yellow, white, blue, teal, rack, silver} = colors;
  const contactCanvas=document.createElement('canvas');
  contactCanvas.width=contactCanvas.height=64;
  const cc=contactCanvas.getContext('2d');
  const falloff=cc.createRadialGradient(32,32,1,32,32,31);
  falloff.addColorStop(0,'rgba(12,19,22,.55)');falloff.addColorStop(.65,'rgba(12,19,22,.27)');
  falloff.addColorStop(1,'rgba(12,19,22,0)');
  cc.fillStyle=falloff;cc.fillRect(0,0,64,64);
  const ambientContact=new T.CanvasTexture(contactCanvas);
  ambientContact.colorSpace=T.SRGBColorSpace;
  const materials = {
    metal: new T.MeshStandardMaterial({color:0xffffff, metalness:.56, roughness:.4}),
    paint: new T.MeshStandardMaterial({color:0xffffff, metalness:.29, roughness:.54}),
    soft: new T.MeshStandardMaterial({color:0xffffff, metalness:.03, roughness:.83}),
    vestOrange: new T.MeshStandardMaterial({color:0xffffff,roughness:.83,emissive:0xf88223,emissiveIntensity:.115}),
    vestLime: new T.MeshStandardMaterial({color:0xffffff,roughness:.83,emissive:0xc5d43c,emissiveIntensity:.105}),
    safetyTape: new T.MeshStandardMaterial({color:0xffffff,metalness:.17,roughness:.39,emissive:0xc3cec3,emissiveIntensity:.075}),
    lit: new T.MeshBasicMaterial({color:0xffffff, toneMapped:false}),
    lens: new T.MeshBasicMaterial({color:new T.Color(3.2,2.84,2.38)}),
    contact: new T.MeshBasicMaterial({map:ambientContact,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
  };
  const tireProfile = [
    [.57,-.47],[.61,-.53],[.76,-.56],[.89,-.50],[.94,-.39],
    [1,-.32],[1,-.22],[.97,-.20],[.97,-.17],[1,-.15],[1,-.03],
    [.97,-.01],[.97,.02],[1,.04],[1,.15],[.97,.17],[.97,.2],[1,.22],
    [1,.32],[.94,.39],[.89,.50],[.76,.56],[.61,.53],[.57,.47],[.57,-.47]
  ].map(([r,y]) => new T.Vector2(r,y));
  const shapes = {
    box:new T.BoxGeometry(1,1,1), cyl:new T.CylinderGeometry(1,1,1,12),
    taper:new T.CylinderGeometry(.80,1,1,12), oval:new T.SphereGeometry(1,12,8),
    card:new T.PlaneGeometry(1,1), tire:new T.LatheGeometry(tireProfile,28)
  };
  function add(anchor, shape, finish, color, x,y,z, w,h,d, e=null, orientation=null) {
    const key = shape + '/' + finish;
    if (!chunks.has(key)) chunks.set(key, {shape, finish, items:[]});
    const matrix = new T.Matrix4().compose(
      new T.Vector3(x,y,z),
      orientation || (e ? new T.Quaternion().setFromEuler(rot.set(...e)) : new T.Quaternion()),
      new T.Vector3(w,h,d)
    );
    chunks.get(key).items.push({anchor, matrix, color});
  }
  const b = (a,c,x,y,z,w,h,d,finish='paint',e=null) => add(a,'box',finish,c,x,y,z,w,h,d,e);
  const c = (a,col,x,y,z,r,h,finish='metal',e=null) => add(a,'cyl',finish,col,x,y,z,r,h,r,e);
  const ell = (a,col,x,y,z,rx,ry,rz,finish='soft',e=null) => add(a,'oval',finish,col,x,y,z,rx,ry,rz,e);
  const shade = (a,x,y,z,w,d)=>add(a,'card','contact',0xffffff,x,y,z,w,d,1,[-Math.PI/2,0,0]);
  function rod(a,col,A,B,r,finish='metal',width=null) {
    const len = v.set(B[0]-A[0],B[1]-A[1],B[2]-A[2]).length();
    q.setFromUnitVectors(up,v.multiplyScalar(1/len));
    add(a,width ? 'box':'cyl', finish,col,(A[0]+B[0])/2,(A[1]+B[1])/2,(A[2]+B[2])/2,r,len,width||r,null,q);
  }
  function actor(label) {
    const group = new T.Group(); group.name=label;root.add(group);return group;
  }
  let seed=6219;
  function rand() {seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  const halfPi = Math.PI/2;
  function label(caption, prefix, x,y,z,w,h, angle=0, color='#e4d9ba') {
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#293338';ctx.fillRect(0,0,768,128);
    ctx.fillStyle='#d7933c';ctx.fillRect(0,0,10,128);
    ctx.fillStyle=color;ctx.font='bold 54px Arial';ctx.textBaseline='middle';
    ctx.fillText(caption,28,60,580);
    ctx.fillStyle='#e5b469';ctx.font='bold 35px monospace';ctx.textAlign='right';ctx.fillText(prefix,746,65);
    ctx.fillStyle='#8d9a9c';ctx.fillRect(26,105,713,2);
    const texture=new T.CanvasTexture(canvas); texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:texture,roughness:.53,metalness:.19}));
    mesh.position.set(x,y,z);mesh.rotation.y=angle;root.add(mesh);
  }

  // Pallet racks with roll-formed uprights, screened shelf decks and cross ties.
  function tote(x,y,z,w,h,d,col) {
    b(null,col,x,y+h*.48,z,w*.96,h*.96,d*.95);
    b(null,col,x,y+h-.016,z,w+.018,.039,d+.02);
    b(null,0x58636a,x,y+.022,z,w-.023,.039,d-.015);
    b(null,0xd5d3c3,x-w*.16,y+h*.57,z+d*.478,w*.30,.074,.006,'soft');
    b(null,0x303b3f,x+w*.17,y+h*.65,z+d*.48,w*.21,.045,.008,'soft');
    for (const i of [-.39,.41]) b(null,col,x+w*i,y+h*.50,z+d*.485,.026,h*.70,.014);
  }
  function carton(x,y,z,w,h,d,ink) {
    b(null,ink,x,y+h/2,z,w,h,d,'soft');
    b(null,0xbaa379,x,y+h+.002,z,w*.132,.006,d*.989,'soft');
    b(null,0xaa8c60,x,y+h*.83,z+d/2+.002,w*.132,h*.34,.006,'soft');
    b(null,0xdad2b7,x+w*.19,y+h*.63,z+d/2+.007,w*.25,h*.32,.006,'soft');
    for(let j=0;j<5;j++)b(null,graphite,x+w*(.11+.035*j),y+h*.638,z+d/2+.011,.007+j%2*.005,h*.17,.004);
  }
  function storeLight(x,z,width,rear) {
    const y=2.582, cx=x+width*.095, cz=z+1.04, len=width*.47;
    // A powder-coated channel, cut-off side shields and intermittent cross louvers.
    for(const side of [-1,1]){
      b(null,rack,cx+side*len*.37,2.77,cz,.040,.31,.067);
      b(null,0x727879,cx+side*(len/2+.021),y+.025,cz,.055,.136,.263,'metal');
      b(null,0x566168,cx,y+.031,cz+side*.109,len,.102,.028,'metal',[side*.24,0,0]);
    }
    b(null,graphite,cx,y+.078,cz,len,.076,.247);
    b(null,0xf9dfb7,cx,y+.010,cz,len*.968,.042,.195,'lens');
    for(let k=-3;k<=3;k++)b(null,alloy,cx+k*len*.136,y-.003,cz,.012,.035,.203,'metal');
    const spot=new T.SpotLight(0xffbc85,rear?6.5:10.4,4.8,1.12,.72,2);
    spot.name='Shielded warm-white aisle luminaire';
    spot.position.set(cx,y-.052,cz+.01);
    spot.target.position.set(cx-.22,.89,z+.17);
    root.add(spot,spot.target);
  }
  function storageRack(x,z,width,type) {
    const y0=.16, depth=1.02;
    shade(null,x,.157,z,width*1.12,2.04);
    for (const dx of [-1,0,1]) for (const dz of [-1,1]) {
      const X=x+dx*width/2,Z=z+dz*depth/2;
      b(null,rack,X,y0+1.14,Z,.080,2.28,.085);
      b(null,rail,X,y0+.026,Z,.147,.05,.14,'metal');
      if(dz===1) for(let y=.36;y<2.4;y+=.24)b(null,dark,X,y,Z+.044,.029,.066,.006);
    }
    for (const yy of [.37,1.09,1.83]) {
      b(null,0x66777c,x,yy,z,width,.065,depth-.052,'metal');
      for(const dz of [-1,1]) b(null,0xc1773f,x,yy+.009,z+dz*depth*.48,width+.07,.105,.074);
      for(const dx of [-.47,0,.47]) b(null,rail,x+width*dx,yy,z,.10,.095,depth);
    }
    for(const side of [-1,1]) {
      const X=x+width*side/2;
      for(let level=0;level<2;level++){
        const ya=.32+level*1.0;rod(null,rail,[X,ya,z-.48],[X,ya+.96,z+.48],.028,'metal',.038);
        rod(null,rail,[X,ya,z+.48],[X,ya+.96,z-.48],.028,'metal',.038);
      }
    }
    const tones=[0x81918c,0x667e8d,0xa99c83,0x587673,0xabb0a5,0x586776];
    for(let ix=0;ix<6;ix++)for(let level=0;level<3;level++){
      const X=x-width/2+(ix+.50)*width/6+(rand()-.5)*.079, Y=[.414,1.135,1.875][level];
      const Z=z+(rand()-.46)*.14;
      shade(null,X,Y-.007,Z,width/5.7,.918);
      if (type==='tires' && (ix+level)%3!==0) {
        const n=1+(rand()*4|0);
        for(let i=0;i<n;i++){
          add(null,'tire','soft',i%2?0x292e31:0x303538,X+(rand()-.5)*.026,Y+.07+i*.132,Z+.02,.237,.127,.237);
        }
      } else if (type==='engines'&&level===1&&ix%2===0) {
        engine(null,X,Y,Z+.07,.76);
      } else {
        if(level===2 && rand()<.27) continue;
        const H=.18+rand()*.20,W=width/6*(.62+rand()*.25),D=.58+rand()*.20;
        if(rand()<.34){
          carton(X,Y,Z,W,H,D,rand()<.5?0xb09976:0x99896b);
          if(H<.27&&rand()<.53)carton(X+.016,Y+H+.008,Z-.032,W*.83,.20,D*.77,0xb39e7e);
        }else{
          const col=tones[(rand()*tones.length)|0];
          tote(X,Y,Z,W,H,D,col);
          if(H<.27&&rand()<.53)tote(X-.012,Y+H+.008,Z-.018,W*.95,H*.88,D*.95,col);
        }
      }
    }
    b(null,dark,x,2.44,z+.43,width+.04,.07,.16);
    storeLight(x,z,width,z<0);
  }
  function engine(parent,x,y,z,s=1) {
    const E=(col,xx,yy,zz,w,h,d,finish='metal',e=null)=>b(parent,col,x+xx*s,y+yy*s,z+zz*s,w*s,h*s,d*s,finish,e);
    E(0x555e5a,0,.12,0,.48,.19,.34);
    E(0x858e87,0,.26,0,.53,.19,.32);
    for(const side of [-1,1]){
      E(0xb6bdb5,0,.35,side*.13,.56,.16,.13,'metal',[side*.37,0,0]);
      E(0x424c4c,0,.434,side*.154,.53,.056,.135,'paint',[side*.37,0,0]);
      E(0xc1bdb4,0,.465,side*.166,.27,.019,.037);
      for(let i=0;i<4;i++) {
        const xx=x+(-.19+i*.126)*s;
        rod(parent,0x8f8072,[xx,y+.30*s,z+side*.18*s],[xx+.045*s,y+.19*s,z+side*.25*s],.024*s);
      }
      E(0x807265,0,.19,side*.244,.43,.037,.047);
    }
    for(const yy of [.17,.32])c(parent,0x3d4647,x+.276*s,y+yy*s,z, .069*s,.045*s,'metal',[0,0,halfPi]);
    E(0x9aaba7,-.24,.326,-.03,.087,.13,.15);
  }
  storageRack(-7.96,.53,4.65,'engines');
  storageRack(-1.45,.46,4.36,'bins');
  storageRack(7.70,.61,4.78,'tires');
  storageRack(3.32,-2.72,3.75,'bins');
  label('POWERTRAIN','A-01',-7.96,2.177,1.096,2.05,.265);
  label('STORES','B-02',-1.45,2.177,1.026,1.47,.23);
  label('WHEEL SETS','C-03',7.70,2.177,1.177,1.85,.25);

  // Floor-mounted parts supply belt. The enclosure hides the handoff to/from
  // the storage line when a load starts its next cycle.
  function feedBelt(x,zMin,zMax,height,color,id) {
    const z=(zMin+zMax)/2, len=zMax-zMin;
    for(const dx of [-.45,.45]){
      b(null,graphite,x+dx,height-.05,z,.055,.12,len);
      for(const Z of [zMin+.16,zMax-.13]) if (height<1) b(null,rail,x+dx,.21,Z,.055,.30,.07);
    }
    for(let Z=zMin+.05;Z<zMax;Z+=.12)c(null,rail,x,height-.04,Z,.042,.83,'metal',[0,0,halfPi]);
    const hood=(zMin+1.96)/2, hoodLen=1.96-zMin;
    for(const dx of [-.473,.473]) {
      b(null,color,x+dx,height+.364,hood,.052,.77,hoodLen);
      b(null,rail,x+dx,height+.743,hood,.06,.036,hoodLen);
    }
    b(null,color,x,height+.764,hood,.99,.06,hoodLen+.04);
    b(null,0x38464b,x,height+.35,zMin,.96,.76,.03);
    for(let j=0;j<6;j++)b(null,graphite,x-.3+j*.12,height+.798,hood,.053,.012,hoodLen*.53);
    b(null,0x8de2d8,x+.474,height+.56,1.98,.058,.104,.05,'lit');
    label(id,'',x,height+.726,1.981,.6,.083);
    const gate=actor('Roll-up transfer door');
    gate.position.set(x,height+.708,1.974);
    b(gate,0x59676b,0,-.341,0,.889,.683,.019);
    for(let j=0;j<6;j++)b(gate,0x78868b,0,-.06-j*.112,.013,.881,.018,.012,'metal');
    b(gate,rubber,0,-.679,.005,.885,.039,.034,'soft');
    return gate;
  }
  function agv() {
    const a=actor('Pallet shuttle');
    shade(a,-.024,.002,0,1.13,.83);
    b(a,rubber,-.08,.135,0,.83,.163,.626,'soft');
    b(a,0xdd9d36,-.10,.237,0,.76,.158,.587);
    b(a,graphite,-.08,.327,0,.61,.036,.48);
    for(const side of [-1,1]){
      b(a,graphite,-.09,.182,side*.298,.47,.054,.019);
      for(const xx of [-.32,.18]){
        c(a,rubber,xx,.115,side*.27,.10,.08,'soft',[halfPi,0,0]);
        c(a,rail,xx,.115,side*.312,.053,.018,'metal',[halfPi,0,0]);
      }
      b(a,rail,.517,.105,side*.167,.62,.047,.07,'metal');
      b(a,0xf0edc3,-.06,.253,side*.295,.418,.024,.008);
    }
    b(a,graphite,.25,.255,0,.10,.30,.48);
    c(a,graphite,-.22,.382,-.072,.069,.082);
    c(a,0x6cded5,-.22,.423,-.072,.063,.026,'lit');
    c(a,alloy,-.22,.44,-.072,.075,.019);
    for(const dz of [-.19,.19]) b(a,0xc2ecf0,.286,.24,dz,.027,.038,.067,'lit');
    return a;
  }
  function load(kind) {
    const a=actor(kind==='tires'?'Pallet of wheels':'Machined engine pallet');
    for (const dz of [-.215,0,.215]) b(a,0x786954,0,.035,dz,.695,.066,.073,'soft');
    for(let i=0;i<5;i++)b(a,0xae946f,-.29+i*.145,.075,0,.108,.028,.58,'soft');
    if(kind==='engine')engine(a,0,.09,0,1.16);
    else {
      for(let k=0;k<4;k++)add(a,'tire','soft',k%2?0x292f33:0x323637,0,.165+k*.145,0,.268,.14,.268);
    }
    return a;
  }
  function lift(x) {
    // Dual chain mast with guides, grooved sheaves, guide shoes, load apron.
    const z=2.86, mastZ=2.37;
    for(const dx of [-.584,.584]){
      const X=x+dx;
      b(null,graphite,X,1.89,mastZ,.095,3.49,.163);
      b(null,rail,X,1.91,mastZ+.095,.047,3.46,.027,'metal');
      b(null,dark,X+.063,1.88,mastZ+.027,.018,3.24,.021);
      c(null,rail,X,3.57,mastZ+.035,.080,.11,'metal',[0,0,halfPi]);
      b(null,orange,X,.196,mastZ,.20,.09,.29);
      for(let i=0;i<4;i++)b(null,alloy,X,1+.64*i,mastZ+.103,.075,.034,.018);
    }
    b(null,graphite,x,3.61,mastZ,1.24,.135,.162);
    b(null,orange,x,.27,mastZ,1.27,.17,.16);
    const a=actor('Vertical transfer platform');
    b(a,graphite,0,-.092,0,1.24,.176,1.03);
    b(a,0xacb6aa,0,-.015,0,1.16,.048,.95,'metal');
    b(a,yellow,0,-.092,.519,1.25,.145,.019);
    for(let i=0;i<7;i++) b(a,graphite,-.50+.16*i,-.091,.532,.068,.141,.009,'paint',[0,0,-.35]);
    for(const dx of [-.585,.585]){
      b(a,alloy,dx,.117,-.410,.064,.46,.084);
      b(a,graphite,dx,.23,-.439,.118,.092,.084);
      c(a,rail,dx,.235,-.460,.044,.099,'metal',[0,0,halfPi]);
    }
    a.position.set(x,.32,z);return a;
  }
  function transferCell(xLift,xPick,kind) {
    const dir=Math.sign(xLift-xPick), z=2.86;
    b(null,0x59605c,(xLift+xPick)/2,.086,z-.1,Math.abs(xLift-xPick)+1.65,.148,1.39);
    for(const side of [-1,1]){
      const edge=z+side*.42;
      b(null,0xc5a361,(xLift+xPick)/2,.163,edge,Math.abs(xLift-xPick)+1.31,.008,.024,'soft');
    }
    for(let j=0;j<5;j++)b(null,0xd6b15a,xLift+dir*(.75+.11*j),.164,z,.036,.009,.70,'soft',[0,-.25*dir,0]);
    // The upper buffer sits flush with the slab, across the landing opening.
    const intake=feedBelt(xLift,1.08,2.39,3.245,0x52676a,kind==='engine'?'ENG':'WHL');
    const outlet=feedBelt(xPick,1.03,2.64,.345,teal,'OUT');
    const vehicle=agv(), cargo=load(kind), apron=lift(xLift);
    vehicle.rotation.y=dir<0?Math.PI:0;
    return {dir,z,xLift,xPick,vehicle,cargo,apron,intake,outlet};
  }
  const cells=[transferCell(-7.75,-3.51,'engine'),transferCell(7.25,3.31,'tires')];

  // Reciprocating electrified monorail with independent double-bogie hangers.
  const railY=6.62, railZ=-2.55;
  b(null,0x586269,0,railY,railZ,21.3,.126,.14,'metal');
  for(const dy of [-.09,.09])b(null,rail,0,railY+dy,railZ,21.38,.052,.24,'metal');
  b(null,0xb69b4c,0,railY+.002,railZ+.088,21.25,.032,.016);
  for(const xx of [-9.86,-5.37,0,5.37,9.86]){
    b(null,rack,xx,6.86,-3.26,.12,.141,1.65);
    rod(null,rail,[xx,6.48,-4.00],[xx,6.82,-2.74],.046,'metal',.051);
    b(null,rail,xx,6.765,railZ,.149,.18,.17,'metal');
    for(const dz of [-.14,.14])c(null,graphite,xx,6.766,railZ+dz,.056,.06,'metal');
  }
  for(const xx of [-10.4,10.4]){
    b(null,orange,xx,railY-.055,railZ,.15,.27,.32);
    b(null,rubber,xx+(xx<0?.095:-.095),railY-.08,railZ,.07,.16,.25,'soft');
  }
  function bodyCarrier(index,loaded) {
    const anchor=actor('Overhead shuttle '+index);
    for(const xx of [-.64,.64]){
      for(const dz of [-.125,.125]){
        c(anchor,graphite,xx,.00,dz,.105,.077,'metal',[halfPi,0,0]);
        c(anchor,alloy,xx,0,dz*1.30,.048,.022,'metal',[halfPi,0,0]);
        b(anchor,0xb9853f,xx,-.105,dz*1.25,.241,.103,.055);
      }
      b(anchor,graphite,xx,-.185,0,.19,.109,.353);
    }
    b(anchor,rack,0,-.19,0,1.68,.091,.12);
    c(anchor,alloy,.21,-.251,0,.10,.28,'metal',[0,0,halfPi]);
    for(const xx of [-.92,.92]){
      rod(anchor,rail,[xx*.696,-.20,0],[xx,-.336,0],.065,'metal',.082);
      b(anchor,0xa18d62,xx,-.342,0,.083,.059,1.57);
      for(const side of [-1,1]){
        const zz=side*.774;
        rod(anchor,0xaa956c,[xx,-.344,zz],[xx,-1.63,zz],.048,'metal',.055);
        rod(anchor,rail,[xx,-1.60,zz],[xx,-1.691,zz*.68],.056,'metal',.063);
        b(anchor,graphite,xx,-1.677,zz*.66,.20,.08,.277);
        c(anchor,alloy,xx,-1.586,zz,.053,.057,'metal',[halfPi,0,0]);
      }
    }
    if(loaded){
      const body=makeCar('shell');
      body.position.set(0,-1.935,0);anchor.add(body);
    }
    anchor.position.set(0,railY,railZ);
    return anchor;
  }
  const shuttles=[bodyCarrier(1,true),bodyCarrier(2,false),bodyCarrier(3,true)];

  // Cloth follows chest, shoulder and hip cross sections. Tape ribbons are
  // sampled on the same surface so the stripes remain visible on every side.
  function garmentGeometry(tape) {
    const pos=[], idx=[], uv=[];
    function surface(theta,t,pad) {
      const sn=Math.sin(theta), cs=Math.cos(theta), side=Math.abs(sn);
      const shoulder=Math.exp(-((side-.58)**2)/.075);
      const neckline=.022*Math.exp(-sn*sn/.1)*Math.max(0,cs);
      const armhole=.061*side**7;
      const top=.806+.053*shoulder-neckline-armhole;
      const y=.546+(top-.546)*t;
      const chest=Math.sin(t*Math.PI*.9)**2;
      const w=.143+.025*chest+.004*Math.cos(t*2*Math.PI);
      const d=.097+.017*chest;
      const fold=.0035*Math.cos(5*theta+.8)*Math.cos(2*t)*(.9-.4*t);
      return [sn*(w+fold+pad),y,cs*(d+fold+pad)+.009*t];
    }
    function panel(a,b,t0,t1,nu,nv,pad) {
      const base=pos.length/3;
      for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
        const u=i/nu,v=j/nv,theta=a+(b-a)*u;
        // Horizontal tapes lie at a constant height, despite the armholes.
        const top=surface(theta,1,0)[1];
        const low=typeof t0==='function'?t0(top):t0, high=typeof t1==='function'?t1(top):t1;
        pos.push(...surface(theta,low+(high-low)*v,pad));uv.push(u,v);
        if(j<nv&&i<nu){const k=base+j*(nu+1)+i;idx.push(k,k+1,k+nu+1,k+1,k+nu+2,k+nu+1);}
      }
    }
    if(!tape)panel(-Math.PI,Math.PI,0,1,36,10,0);
    else {
      for(const y of [.595,.644])panel(-Math.PI,Math.PI,top=>(y-.546)/(top-.546),top=>(y+.022-.546)/(top-.546),36,1,.0019);
      for(const a of [-2.60,-.54,.54,2.60])panel(a-.088,a+.088,top=>(.657-.546)/(top-.546),1,4,7,.0022);
    }
    for(const side of [-1,1]) {
      const base=pos.length/3,nu=5,nv=8,margin=tape?.0023:0;
      for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
        const u=i/nu,v=j/nv,angle=tape?.452+.176*u:.30+.52*u;
        const front=surface(side*angle,1,margin),back=surface(side*(Math.PI-angle),1,margin);
        const p=front.map((d,k)=>d+(back[k]-d)*v);p[1]+=.017*Math.sin(v*Math.PI)+margin;
        pos.push(...p);uv.push(u,v);
        if(j<nv&&i<nu){const k=base+j*(nu+1)+i;
          if(side>0)idx.push(k,k+1,k+nu+1,k+1,k+nu+2,k+nu+1);
          else idx.push(k,k+nu+1,k+1,k+1,k+nu+1,k+nu+2);
        }
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
  }
  function contour(rows,segments=24) {
    const p=[],idx=[],uv=[];
    for(let j=0;j<rows.length;j++)for(let i=0;i<=segments;i++){
      const [y,w,d,center]=rows[j],a=i/segments*2*Math.PI;
      p.push(Math.sin(a)*w,y,center+Math.cos(a)*d);uv.push(i/segments,j/(rows.length-1));
      if(i<segments&&j+1<rows.length){const k=j*(segments+1)+i;idx.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1);}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
  }
  shapes.vest=garmentGeometry(false);shapes.tape=garmentGeometry(true);
  shapes.face=contour([[.006,.019,.034,.022],[.018,.048,.052,.017],[.048,.064,.067,.013],[.080,.075,.074,.007],[.109,.074,.073,.005],[.142,.059,.063,0],[.151,.025,.031,0],[.152,.001,.001,0]]);
  shapes.hardhat=contour([[.117,.091,.094,.001],[.125,.092,.093,0],[.141,.089,.092,0],[.162,.076,.082,-.002],[.178,.054,.065,-.003],[.186,.025,.036,-.003],[.188,.001,.001,-.003]]);
  shapes.workLimb=contour([[-.5,.88,.84,0],[-.40,.97,.94,0],[-.18,1,.99,.005],[.06,.94,.98,0],[.32,.83,.85,0],[.50,.76,.77,0]],14);
  function joint(parent,x,y,z) {const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;}
  function limb(a,col,A,B,r,finish='soft') {
    const len=v.set(B[0]-A[0],B[1]-A[1],B[2]-A[2]).length();
    q.setFromUnitVectors(up,v.multiplyScalar(1/len));
    add(a,'workLimb',finish,col,(A[0]+B[0])*.5,(A[1]+B[1])*.5,(A[2]+B[2])*.5,r,len,r,null,q);
  }
  function sleeve(a,shade,pose,side,S,E,H) {
    const name='sleeve'+pose+(side<0?'L':'R');
    if(!shapes[name]){
      const sv=new T.Vector3(...S),ev=new T.Vector3(...E),hv=new T.Vector3(...H);
      const path=new T.CatmullRomCurve3([new T.Vector3(side*.103,.805,.002),sv,sv.clone().lerp(ev,.40),ev,ev.clone().lerp(hv,.45),hv]);
      const count=22,radials=14,axes=path.computeFrenetFrames(count,false),pts=[],indices=[];
      const radii=[[0,.032],[.11,.060],[.28,.063],[.51,.048],[.62,.048],[.75,.052],[1,.037]];
      for(let j=0;j<=count;j++){
        const t=j/count,p=path.getPointAt(t),k=Math.max(1,radii.findIndex(s=>s[0]>=t)),l=radii[k-1],r=radii[k];
        const f=(t-l[0])/(r[0]-l[0]),radius=l[1]+(r[1]-l[1])*f;
        for(let i=0;i<=radials;i++){
          const ang=i/radials*2*Math.PI,crease=1+.029*Math.cos(ang*3+j*.31);
          const point=p.clone().addScaledVector(axes.normals[j],radius*Math.cos(ang)*crease).addScaledVector(axes.binormals[j],radius*Math.sin(ang)*.96);
          pts.push(point.x,point.y,point.z);
          if(i<radials&&j<count){const n=j*(radials+1)+i;indices.push(n,n+1,n+radials+1,n+1,n+radials+2,n+radials+1);}
        }
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(indices);g.computeVertexNormals();shapes[name]=g;
    }
    add(a,name,'soft',shade,0,0,0,1,1,1);
  }
  const people=[];
  function worker(x,y,z,yaw,pose,orangeVest=false) {
    const a=actor('Assembly technician'), garment=orangeVest?0xf38528:0xc8d944;
    a.position.set(x,y,z);a.rotation.y=yaw;a.scale.setScalar(1.155);
    shade(a,0,.002,.012,.48,.40);
    const trousers=0x354852, shirt=0x546a77, boot=0x524b40, skin=pose%2?0xb78569:0x9e735a;
    for(const side of [-1,1]) {
      const dx=side*.086, st=side*(pose===2?.059:.033);
      const foot=joint(a,dx,0,st);foot.rotation.y=side*.13;
      ell(foot,0x313333,0,.035,.029,.065,.029,.101);
      ell(foot,boot,0,.062,.045,.061,.044,.089);
      ell(foot,boot,0,.093,-.006,.056,.071,.062);
      b(foot,0x746956,0,.089,.062,.068,.012,.022,'soft');
      for(let i=0;i<2;i++)rod(foot,0x8e836a,[-.023,.100+i*.008,.051-i*.024],[.022,.101+i*.008,.058-i*.024],.003,'soft');
      const hip=[side*.069,.526,.000],knee=[dx*.94,.325,st+.009],ankle=[dx,.106,st-.008];
      limb(a,trousers,hip,knee,.081);ell(a,trousers,...knee,.065,.065,.065);
      limb(a,trousers,knee,ankle,.066);
      ell(a,0x40515a,knee[0],knee[1]+.011,knee[2]+.041,.050,.060,.023);
      b(a,0x40515b,dx+side*.049,.41,st,.032,.085,.070,'soft',[.06,0,-side*.04]);
      limb(a,0x9ca9a8,[dx,.165,st],[dx,.148,st],.060);
    }
    ell(a,trousers,0,.515,0,.142,.084,.088);
    add(a,'cyl','soft',0x3e4443,0,.548,0,.140,.03,.087);
    const pivot=joint(a,0,.523,0),torso=joint(pivot,0,-.523,0);
    // Tucked work shirt fills only the openings of the independent vest shell.
    ell(torso,shirt,0,.721,0,.136,.139,.088);
    ell(torso,shirt,0,.795,.001,.143,.060,.080);
    for(const s of [-1,1])ell(torso,shirt,s*.080,.806,0,.060,.058,.082);
    add(torso,'vest',orangeVest?'vestOrange':'vestLime',garment,0,0,0,1,1,1);
    add(torso,'tape','safetyTape',0xd7ddca,0,0,0,1,1,1);
    b(torso,0x5a654a,.004,.690,.120,.009,.218,.007,'soft');
    b(torso,garment,-.069,.686,.108,.056,.035,.011,'soft',[0,-.22,-.05]);
    b(torso,0xdae1d9,-.069,.695,.116,.046,.013,.006,'soft',[0,-.22,-.05]);
    b(torso,graphite,.071,.708,.113,.036,.065,.013,'soft',[0,.22,0]);
    c(torso,skin,0,.844,.002,.044,.073,'soft');
    const head=joint(torso,0,.849,.002);
    add(head,'face','soft',skin,0,0,0,1,1,1);
    ell(head,skin,0,.071,.079,.018,.027,.024);
    for(const s of [-1,1]){
      ell(head,skin,s*.073,.067,-.009,.016,.024,.014);
      ell(head,0x483e39,s*.035,.091,.072,.023,.008,.008);
      rod(head,0x393d3b,[s*.054,.095,.063],[s*.075,.089,-.005],.004,'soft');
    }
    ell(head,0x3c3b36,0,.097,-.038,.073,.044,.046);
    const hat=pose===1?0xe4ba56:0xe6e3d2;
    add(head,'hardhat','paint',hat,0,0,0,1,1,1);
    ell(head,hat,0,.120,.017,.101,.010,.110,'paint');
    ell(head,hat,0,.119,.060,.088,.008,.086,'paint');
    for(const s of [-1,1]) {
      rod(head,hat,[s*.028,.163,-.055],[s*.027,.186,-.018],.008,'paint',.010);
      rod(head,hat,[s*.027,.186,-.018],[s*.026,.183,.044],.008,'paint',.010);
    }
    const hands=pose===1?[[.090,.689,.209],[-.090,.689,.209]]
      :pose===2?[[.188,.754,.213],[-.134,.556,.075]]
      :[[.153,.574,.104],[-.118,.670,.16]];
    for(const side of [1,-1]){
      const H=hands[side<0?1:0],shoulder=[side*.135,.788,.006];
      const elbow=pose===1?[side*.177,.644,.083]:[side*.177,(H[1]+.785)*.50-.043,.058];
      sleeve(torso,shirt,pose,side,shoulder,elbow,H);
      const cuff=elbow.map((vv,i)=>vv*.15+H[i]*.85);
      limb(torso,0x374b57,cuff,H,.042);
      ell(torso,0x515249,...H,.032,.043,.028,'soft',[-.42,0,side*.10]);
      ell(torso,0x666456,H[0]-.019*side,H[1]+.006,H[2]+.015,.016,.024,.014);
    }
    if(pose===1) {
      const tablet=joint(torso,0,.691,.225);tablet.rotation.x=-2.24;
      b(tablet,graphite,0,0,0,.176,.109,.018);
      b(tablet,0x3b686a,0,0,.010,.148,.083,.004);
      for(let i=0;i<3;i++)b(tablet,0xa7ccbb,-.02,.023-i*.017,.014,.066-i*.012,.004,.003,'lit');
    }else if(pose===2){
      b(torso,graphite,.189,.783,.244,.064,.054,.09,'paint',[-.27,.08,0]);
      b(torso,0x91d5cd,.191,.797,.286,.035,.011,.006,'lit',[-.27,.08,0]);
    }else {
      b(torso,0x6a6251,-.113,.678,.174,.143,.102,.012,'soft',[-.57,-.15,.12]);
      b(torso,0xcdc5ae,-.114,.681,.183,.116,.085,.006,'soft',[-.57,-.15,.12]);
    }
    people.push({head,pivot,pose});
  }
  worker(-5.67,3.205,1.76,.36,1);
  worker(4.77,3.205,1.79,2.30,2,true);
  worker(-8.93,.16,1.67,1.76,0,true);
  worker(.69,.16,1.92,1.32,1);
  // Commit geometry once, updating only the rigid transforms that actually move.
  root.updateWorldMatrix(true,true);
  for(const {shape,finish,items} of chunks.values()){
    const batch=new T.InstancedMesh(shapes[shape],materials[finish],items.length);
    batch.name='Logistics '+shape+' '+finish;
    batch.castShadow=!['lit','lens','contact'].includes(finish);batch.receiveShadow=batch.castShadow;batch.frustumCulled=false;
    const moving=[];
    items.forEach(({anchor,matrix,color},index)=>{
      batch.setColorAt(index,new T.Color(color));
      if(anchor) {
        batch.setMatrixAt(index,m.multiplyMatrices(anchor.matrixWorld,matrix));
        moving.push({index,anchor,matrix});
      } else batch.setMatrixAt(index,matrix);
    });
    if(moving.length) {
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      animatedBatches.push({batch,moving});
    }
    root.add(batch);
  }
  const smooth=n=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n);};
  const progress=(t,a,b)=>smooth((t-a)/(b-a));
  const mix=(a,b,s)=>a+(b-a)*s;
  function animateCell(parts,t) {
    const {dir,z,xLift,xPick,vehicle,cargo,apron,intake,outlet}=parts;
    const outward = progress(t,2.5,7.35), returning = progress(t,8.45,13.65);
    const height = .32+2.925*(progress(t,8.55,13.16)-progress(t,17.78,22.4));
    apron.position.y=height;
    intake.scale.y=1-.97*(progress(t,12.40,13.40)-progress(t,16.58,17.44));
    outlet.scale.y=1-.97*(progress(t,0,.65)-progress(t,2.05,2.87));
    const vx=mix(xPick-dir*.64,xLift-dir*.64,outward-returning);
    vehicle.position.set(vx,.164,z);
    if(t<8.55) {
      cargo.position.set(vx+dir*.64,.341+.018*(progress(t,1.7,2.44)-progress(t,7.45,8.13)),mix(1.35,z,progress(t,.12,2.20)));
    } else if(t<17.6) {
      cargo.position.set(xLift,height+.017,mix(z,1.37,progress(t,13.32,16.68)));
    } else {
      // The consumed pallet and the next staged pallet are both inside housings.
      cargo.position.set(xPick,.341,1.35);
    }
  }
  return function updateLogistics(time) {
    const cycle=24;
    cells.forEach((p,i)=>animateCell(p,(time+i*12+4.2)%cycle));
    const phase=(time%28)/28;
    const shuttleTravel=phase<.5?progress(phase,.07,.44):1-progress(phase,.57,.94);
    shuttles.forEach((a,i)=>{a.position.x=[-7.63,-.86,5.81][i]+(shuttleTravel-.5)*2.54;});
    for(let i=0;i<people.length;i++){
      const {head,pivot,pose}=people[i], beat=time*.60+i*1.7;
      pivot.rotation.x=(pose===1?.085:.04)+Math.sin(beat)*.011;
      head.rotation.x=(pose===1?.275:pose===2?.145:.12)+Math.sin(beat*.88)*.056;
      head.rotation.y=(pose===2?.24:-.086)+Math.sin(beat*.64)*.125;
    }
    root.updateMatrixWorld(true);
    for(const {batch,moving} of animatedBatches){
      for(const p of moving)batch.setMatrixAt(p.index,m.multiplyMatrices(p.anchor.matrixWorld,p.matrix));
      batch.instanceMatrix.needsUpdate=true;
    }
  };
}
