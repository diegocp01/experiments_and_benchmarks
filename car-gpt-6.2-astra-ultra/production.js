// Press, paint and final-fit equipment. Distances are in scene units with +X down the line.
export function buildProduction(T, scene) {
  const floor = 3.2;
  const fixed = new T.Group();
  const moving = new T.Group();
  const v3 = (x, y, z) => new T.Vector3(x, y, z);
  const up = v3(0, 1, 0);
  const tau = Math.PI * 2;
  const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
  const ease = n => (n = clamp(n), n * n * (3 - 2 * n));
  const standard = (color, metalness, roughness) => new T.MeshStandardMaterial({ color, metalness, roughness });
  const glow = (color, power = 1) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power) });
  const mat = {
    iron: standard(0x424d52, .83, .39), tool: standard(0x9ba5a7, .89, .27),
    chrome: standard(0xd6dedc, .95, .18), black: standard(0x1b272c, .54, .42),
    rubber: standard(0x242c30, .09, .73), belt: standard(0x425056, .52, .63),
    amber: standard(0xee741d, .46, .32), amberShade: standard(0xa54413, .55, .38),
    cream: standard(0xd1d4c8, .56, .32), cool: standard(0x6f949b, .62, .39),
    enamel: standard(0xc3c9ba, .58, .37), yellow: standard(0xe9ac33, .31, .43),
    glass: new T.MeshPhysicalMaterial({color: 0x253c44, metalness: .5, roughness: .08, clearcoat: 1}),
    bare: standard(0xbac4c8, .84, .24), copper: standard(0xaf7859, .82, .3),
    white: glow(0xd5f4ff, 2.8), boothTube: glow(0x52e1f4,2.68), blueDiffuser: standard(0x63b8cd,.41,.29), jade: glow(0x67e3cc, 1.65), gold: glow(0xffb454, 2.1),
    red: glow(0xff6b37, 1.25), rubberSeam: standard(0x181f21, .05, .91)
  };
  // Fine cast-enamel grain, chipped edges and oil marks are drawn into a small tile.
  function shopTexture(){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=160;
    const c=canvas.getContext('2d'),pix=c.createImageData(160,160);
    let rng=701343;const sample=()=>(rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296;
    for(let i=0;i<pix.data.length;i+=4){
      const value=230+Math.round(sample()*25);pix.data[i]=pix.data[i+1]=pix.data[i+2]=value;pix.data[i+3]=255;
    }
    c.putImageData(pix,0,0);
    for(let i=0;i<13;i++){
      const x=sample()*160,y=sample()*160;
      c.strokeStyle='rgba(45,48,47,'+(.085+sample()*.19)+')';c.lineWidth=.35+sample()*.67;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+sample()*6,y+sample()*1.6);c.stroke();
    }
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex;
  }
  const grain=shopTexture();
  for(const m of [mat.amber,mat.amberShade,mat.cream,mat.belt,mat.bare,mat.enamel])m.map=grain;
  const cube = new T.BoxGeometry();
  const cyl = new T.CylinderGeometry(1, 1, 1, 16);
  const disc = new T.CylinderGeometry(1, 1, 1, 28);
  const boltGeo = new T.CylinderGeometry(1, 1, 1, 6);
  const mesh = (par, geo, material, x=0,y=0,z=0) => {
    const o = new T.Mesh(geo, material); o.position.set(x, y, z); par.add(o); return o;
  };
  const group = (par,x=0,y=0,z=0) => { const o = new T.Group(); o.position.set(x,y,z); par.add(o); return o; };
  function box(par,m,x,y,z,w,h,d) { const o = mesh(par,cube,m,x,y,z); o.scale.set(w,h,d); return o; }
  function roller(par,m,x,y,z,r,h,axis='y',geo=cyl) {
    const o = mesh(par,geo,m,x,y,z); o.scale.set(r,h,r);
    if(axis==='x') o.rotation.z = -Math.PI/2;
    if(axis==='z') o.rotation.x = Math.PI/2;
    return o;
  }
  function rod(par,m,a,b,r,geo=cyl) {
    const A=v3(...a), B=v3(...b), displacement=B.clone().sub(A), half=A.lerp(B,.5);
    const o=roller(par,m,half.x,half.y,half.z,r,displacement.length(),'y',geo);
    o.quaternion.setFromUnitVectors(up,displacement.normalize());return o;
  }
  const tubeGeo=(points,r,steps=16)=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>v3(...p))),steps,r,6,false);
  const tube=(par,m,points,r,steps=16)=>mesh(par,tubeGeo(points,r,steps),m);
  function shape(points, depth, bevel=0){
    const s = new T.Shape();s.moveTo(...points[0]);for(const p of points.slice(1))s.lineTo(...p);s.closePath();
    const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,steps:1});
    g.translate(0,0,-depth/2);return g;
  }
  // Each moving part retains a local transform while the renderer instances repeated hardware.
  const dynamicBatches = [];
  function finishMoving() {
    moving.updateMatrixWorld(true);
    const batches = new Map();
    moving.traverse(o=>{
      if(!o.isMesh)return;
      const key=o.geometry.uuid+o.material.uuid;
      if(!batches.has(key))batches.set(key,[]);
      batches.get(key).push(o);
    });
    for(const parts of batches.values()){
      const {geometry,material}=parts[0], draw=new T.InstancedMesh(geometry,material,parts.length);
      draw.instanceMatrix.setUsage(T.DynamicDrawUsage);draw.frustumCulled=false;
      draw.castShadow=!material.isMeshBasicMaterial;draw.receiveShadow=draw.castShadow;
      scene.add(draw);dynamicBatches.push({draw,parts});
    }
  }
  function finishFixed(){
    fixed.updateMatrixWorld(true);
    const batches=new Map();
    fixed.traverse(o=>{
      if(!o.isMesh)return;
      if(!batches.has(o.material))batches.set(o.material,[]);
      batches.get(o.material).push(o);
    });
    for(const [material,parts] of batches){
      let n=0, count=0;
      for(const {geometry:g} of parts){n+=g.attributes.position.count; count+=g.index?g.index.count:g.attributes.position.count;}
      const pos=new Float32Array(n*3), normals=new Float32Array(n*3), uv=new Float32Array(n*2);
      const indices=n>65535?new Uint32Array(count):new Uint16Array(count);
      const p=new T.Vector3(), nm=new T.Matrix3(); let off=0, ii=0;
      for(const o of parts){
        const g=o.geometry,{position,normal,uv:tex}=g.attributes; nm.getNormalMatrix(o.matrixWorld);
        for(let i=0;i<position.count;i++){
          p.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld).toArray(pos,(off+i)*3);
          p.fromBufferAttribute(normal,i).applyNormalMatrix(nm).toArray(normals,(off+i)*3);
          if(tex){uv[(off+i)*2]=tex.getX(i);uv[(off+i)*2+1]=tex.getY(i);}
        }
        if(g.index){for(let i=0;i<g.index.count;i++)indices[ii++]=off+g.index.getX(i);}
        else{for(let i=0;i<position.count;i++)indices[ii++]=off+i;}
        off+=position.count;
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));
      g.setAttribute('normal',new T.BufferAttribute(normals,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(indices,1));
      const o=new T.Mesh(g,material);o.castShadow=!material.isMeshBasicMaterial;o.receiveShadow=o.castShadow;scene.add(o);
    }
  }
  function lettering(text, sub, bg='#203138', ink='#d9e7dc'){
    const c=document.createElement('canvas');c.width=640;c.height=144;const g=c.getContext('2d');
    g.fillStyle=bg;g.fillRect(0,0,640,144);g.fillStyle=ink;g.fillRect(12,13,7,118);
    g.font='bold 60px Helvetica, Arial, sans-serif';g.fillText(text,36,74);
    g.font='500 26px Menlo, monospace';g.fillText(sub,38,117);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    return new T.MeshStandardMaterial({map:tex, metalness:.24,roughness:.46,emissive:0xb8d4cf,emissiveMap:tex,emissiveIntensity:.16});
  }
  // Slat conveyor sunk into the production deck, machine-bed flanges and yellow clearance marks.
  box(fixed,mat.black,0,floor+.012,0,21.7,.023,1.8);
  for(const z of [-.83,.83]){
    box(fixed,mat.iron,0,floor+.032,z,21.64,.042,.115);
    box(fixed,mat.tool,0,floor+.055,z,21.64,.018,.034);
    for(let x=-10.4;x<10.65;x+=.66) roller(fixed,mat.black,x,floor+.056,z-.022,.024,.009,'y',boltGeo);
    for(let x=-10.56;x<10.7;x+=1.18)box(fixed,mat.yellow,x,floor+.013,z*1.17,.61,.01,.024);
  }
  for(let x=-10.65;x<10.7;x+=.239){
    box(fixed,mat.belt,x,floor+.025,0,.196,.039,1.52);
    for(const z of [-.60,.60])box(fixed,mat.tool,x,floor+.049,z,.14,.012,.076);
  }
  function cabinet(x,z,side=1){
    box(fixed,mat.black,x,floor+.055,z,.70,.09,.38);
    box(fixed,mat.cream,x,floor+.48,z,.65,.78,.34);
    box(fixed,mat.cool,x-.155,floor+.48,z+side*.177,.29,.72,.016);
    box(fixed,mat.black,x+.164,floor+.64,z+side*.181,.202,.155,.026);
    box(fixed,mat.jade,x+.164,floor+.64,z+side*.198,.159,.103,.008);
    for(let k=0;k<6;k++)box(fixed,mat.iron,x+.15,floor+.19+.032*k,z+side*.18,.209,.010,.01);
    box(fixed,mat.black,x-.10,floor+.49,z+side*.197,.024,.103,.024);
    for(let k=0;k<3;k++)roller(fixed,[mat.red,mat.black,mat.gold][k],x+.087+k*.073,floor+.512,z+side*.2,.019,.020,'z');
    rod(fixed,mat.iron,[x+.214,floor+.88,z],[x+.214,floor+1.09,z],.022);
    for(let k=0;k<3;k++)roller(fixed,[mat.jade,mat.yellow,mat.red][k],x+.214,floor+1.09+k*.047,z,.037,.039);
  }
  cabinet(-9.96,-1.54);cabinet(-2.14,-1.86);cabinet(8.97,-1.73);
  for(const [from,to,z,sgn] of [[-9.98,-9.1,-1.5,-1],[-2.13,-4.13,-1.63,-1],[8.97,7.95,-1.7,-1],[-6.08,-6.96,1.50,1],[-4.95,-4,1.52,1]]){
    if(sgn===1){
      box(fixed,mat.iron,from,floor+.116,z,.226,.222,.168);
      box(fixed,mat.black,from,floor+.239,z,.239,.024,.179);
      for(const dx of [-.081,.081])roller(fixed,mat.tool,from+dx,floor+.254,z,.013,.008,'y',boltGeo);
    }
    for(let k=0;k<2;k++){
      const rise=k*.026;
      tube(fixed,k===0?mat.rubber:mat.black,[[from,floor+.24,z],[from+.09,floor+.085,z+sgn*.18],[from+(to-from)*.29,floor+.039+rise,z+sgn*(.28+rise)],[from+(to-from)*.76,floor+.035+rise,z+sgn*(.31+rise)],[to-.09,floor+.097,z+sgn*.18],[to,floor+.18,z]],.019+k*.006);
    }
  }
  function sign(x, text, subtitle){
    const z=1.82; const board=group(fixed,x,floor+.32,z);
    for(const dx of [-.40,.40])box(board,mat.iron,dx,-.15,0,.031,.32,.047);
    box(board,mat.black,0,.04,0,1.05,.263,.057);
    mesh(board,new T.PlaneGeometry(1.016,.228),lettering(text,subtitle),0,.043,.031);
    box(board,mat.gold,-.505,.04,.03,.019,.202,.012);
  }
  sign(-8.08,'01  /  BODY','ROBOTIC WELD');sign(-3.12,'02  /  TRIM','PANEL MARRIAGE');
  sign(2.08,'03  /  COAT','SPRAY ENCLOSURE');sign(7.08,'04  /  FINAL','WHEEL + GLAZING');

  // Shoulder, elbow, forearm and two-stage wrist. The TCP has a two-link inverse kinematic solution.
  const upperShell=shape([[-.055,-.08],[.05,-.145],[.23,-.145],[.55,-.084],[.84,-.075],[1,.0],[.94,.103],[.73,.112],[.27,.17],[.04,.153],[-.07,.076]],.17,.025);
  const lowerShell=shape([[-.065,-.07],[.12,-.114],[.35,-.072],[.80,-.037],[.98,-.056],[1.035,0],[.955,.06],[.75,.083],[.33,.135],[.12,.16],[-.045,.11]],.135,.016);
  const hoseUpper=tubeGeo([[.04,.145,-.073],[.035,.246,-.104],[.198,.255,-.102],[.42,.165,-.108],[.69,.141,-.108],[.91,.19,-.12],[1,.13,-.13]],.021);
  const hoseLower=tubeGeo([[.01,.165,-.10],[.11,.211,-.10],[.36,.17,-.083],[.60,.095,-.079],[.83,.115,-.079],[.975,.06,-.048]],.019);
  const armRig=[];
  function joint(par,x,y,r,w){
    roller(par,mat.amberShade,x,y,0,r,w,'z',disc);
    for(const s of [-1,1]){
      roller(par,mat.black,x,y,s*(w/2+.013),r*.84,.03,'z');
      roller(par,mat.tool,x,y,s*(w/2+.035),r*.56,.024,'z');
      roller(par,mat.black,x,y,s*(w/2+.051),r*.22,.017,'z',boltGeo);
      for(let i=0;i<4;i++){
        const a=i*tau/4+Math.PI/4;
        roller(par,mat.chrome,x+r*.69*Math.cos(a),y+r*.69*Math.sin(a),s*(w/2+.034),r*.062,.012,'z',boltGeo);
      }
    }
  }
  function robot(x,z,type,side,upperLength=.97,lowerLength=1.04){
    const mount=group(fixed,x,floor,z); 
    box(mount,mat.iron,0,.055,0,.65,.105,.61);
    for(const dx of [-.26,.26])for(const dz of [-.24,.24])roller(mount,mat.tool,dx,.12,dz,.039,.038,'y',boltGeo);
    roller(mount,mat.iron,0,.183,0,.255,.15);roller(mount,mat.black,0,.267,0,.226,.05);
    const base=group(moving,x,floor+.29,z);
    roller(base,mat.amber,0,.08,0,.24,.145);box(base,mat.amber,-.056,.17,0,.38,.21,.34);
    for(const s of [-1,1])box(base,mat.amber,-.03,.242,s*.134,.25,.172,.088);
    box(base,mat.black,-.19,.164,-.03,.10,.13,.18);
    const shoulderHeight=.295;
    const upper=group(base,0,shoulderHeight,0), elbow=group(upper,upperLength,0,0);
    const a=mesh(upper,upperShell,mat.amber);a.scale.x=upperLength;
    const b=mesh(elbow,lowerShell,mat.amber);b.scale.x=lowerLength;
    mesh(upper,hoseUpper,mat.rubber).scale.x=upperLength;
    mesh(elbow,hoseLower,mat.rubber).scale.x=lowerLength;
    // Cast housings, ribbed motor and balanced pneumatic strut.
    joint(upper,0,0,.162,.366);joint(elbow,0,0,.135,.273);
    box(upper,mat.cream,upperLength*.42,.012,.113,.19,.065,.008);
    for(let k=0;k<3;k++)box(upper,mat.black,upperLength*.37+k*.033,.012,.119,.016,.039,.003);
    roller(elbow,mat.black,.054,.025,-.189,.091,.111,'z');
    for(let j=0;j<4;j++)roller(elbow,mat.iron,.054,.025,-.154-j*.022,.098,.010,'z');
    rod(upper,mat.iron,[.13,-.14,.10],[upperLength*.56,-.125,.10],.047);
    rod(upper,mat.chrome,[upperLength*.45,-.127,.10],[upperLength*.89,-.050,.10],.026);
    const wrist=group(elbow,lowerLength,0,0);joint(wrist,0,0,.079,.156);
    // Fixed offset from wrist to tool centre; the wrist compensates both preceding joint rotations.
    const reach=.20, drop=type==='weld'?.16:.12;
    const tip=[reach,-drop,0];rod(wrist,mat.iron,[0,0,0],[.097,-.050,0],.06);
    rod(wrist,mat.chrome,[.077,-.04,0],[.157,-.083,0],.048);
    rod(wrist,type==='weld'?mat.copper:mat.black,[.149,-.076,0],tip,type==='weld'?.024:.036);
    if(type!=='weld'){
      roller(wrist,mat.black,.17,-.096,0,.068,.095,'z');
      for(const s of [-1,1])rod(wrist,mat.tool,[.15,-.08,s*.035],[.196,-drop,s*.052],.013);
    }
    const rig={type,side,x,z,base,upper,elbow,wrist,shoulder:floor+.29+shoulderHeight,upperLength,lowerLength,reach,drop,target:v3(0,0,0),hit:v3(0,0,0)};
    armRig.push(rig);return rig;
  }
  const leftWeld=robot(-9.1,-1.44,'weld',-1);
  const rightWeld=robot(-6.96,1.45,'weld',1);
  const panelArms=[robot(-4.13,-1.56,'door',-1),robot(-4.00,1.53,'door',1)];
  const glazer=robot(7.95,-1.68,'window',-1,1.05,1.15);
  function pose(rig,target){
    const dx=target.x-rig.x,dz=target.z-rig.z, r=Math.hypot(dx,dz);
    const heading=Math.atan2(dz,dx), h=target.y+rig.drop-rig.shoulder;
    const wristRadius=r-rig.reach,a=rig.upperLength,b=rig.lowerLength;
    const d=clamp(Math.hypot(wristRadius,h),Math.abs(a-b)+.001,a+b-.001);
    const u=Math.atan2(h,wristRadius)+Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1));
    const e=-Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1));
    rig.base.rotation.y=-heading;rig.upper.rotation.z=u;rig.elbow.rotation.z=e;rig.wrist.rotation.z=-(u+e);
    const rr=a*Math.cos(u)+b*Math.cos(u+e)+rig.reach;
    rig.hit.set(rig.x+rr*Math.cos(heading),rig.shoulder+a*Math.sin(u)+b*Math.sin(u+e)-rig.drop,rig.z+rr*Math.sin(heading));
  }
  // Door handling fixture, coolant hose and magazines of stamped outer panels.
  const doorPanel=shape([[-.485,-.164],[-.45,-.194],[.413,-.186],[.51,-.057],[.452,.136],[.176,.188],[-.448,.166],[-.508,.077]],.032,.016);
  function door(par,side,finish){
    mesh(par,doorPanel,finish);
    for(const s of [-1,1]){
      rod(par,mat.tool,[-.467,.141,s*.026],[-.329,.420,s*.026],.017);
      rod(par,mat.tool,[-.329,.42,s*.026],[.13,.433,s*.026],.016);
      rod(par,mat.tool,[.13,.433,s*.026],[.449,.157,s*.026],.017);
    }
    box(par,mat.chrome,-.281,.08,side*.033,.137,.023,.012);
    rod(par,mat.tool,[-.42,-.105,side*.028],[.386,-.096,side*.028],.011);
  }
  const doors=panelArms.map((rig,i)=>{
    const s=rig.side,handle=group(moving);door(handle,s,mat.bare);
    const rack=group(fixed,-2.65,floor,-1.56*s);
    box(rack,mat.iron,0,.13,0,1.19,.15,.43);
    for(const dx of [-.5,.5]){
      box(rack,mat.yellow,dx,.44,0,.047,.51,.047);
      rod(rack,mat.black,[dx,.14,.18],[dx,.58,-.08],.022);
    }
    const spare=group(rack,0,.50,.08);spare.rotation.x=-.15;door(spare,s,mat.bare);
    return handle;
  });
  // Low independent wheel carriers approach the hubs as the glazing robot sets the windscreen.
  const wheelShuttles=[];
  for(const side of [-1,1]){
    for(const axle of [-.91,.91]){
      const x=7+axle;
      box(fixed,mat.black,x,floor+.015,side*1.4,.686,.028,.261);
      for(const dx of [-.354,.354])box(fixed,mat.tool,x+dx,floor+.026,side*1.4,.026,.028,.306);
      box(fixed,mat.iron,x,floor+.049,side*1.22,.38,.071,.85);
      for(const dx of [-.105,.105])rod(fixed,mat.chrome,[x+dx,floor+.092,side*.89],[x+dx,floor+.092,side*1.69],.020);
      const carrier=group(moving,x,floor+.102,0);
      box(carrier,mat.black,0,.041,side*.12,.28,.075,.37);
      box(carrier,mat.amber,0,.148,side*.175,.18,.229,.12);
      roller(carrier,mat.iron,0,.247,side*.122,.089,.108,'z');
      const tire=group(moving,x,3.545,0);
      roller(tire,mat.rubber,0,0,0,.302,.177,'z',disc);
      for(const sz of [-1,1]){
        roller(tire,mat.rubberSeam,0,0,sz*.090,.271,.012,'z',disc);
        roller(tire,mat.tool,0,0,sz*.099,.194,.017,'z',disc);
        roller(tire,mat.black,0,0,sz*.109,.168,.014,'z',disc);
        for(let j=0;j<5;j++){
          const a=j*tau/5, o=box(tire,mat.tool,.093*Math.cos(a),.093*Math.sin(a),sz*.122,.135,.030,.012);
          o.rotation.z=a+.22;
        }
        roller(tire,mat.tool,0,0,sz*.123,.04,.019,'z',boltGeo);
      }
      wheelShuttles.push({carrier,tire,side});
    }
  }
  const windowPiece=group(moving);
  const windshieldShape=shape([[-.558,-.344],[.558,-.344],[.464,.344],[-.464,.344]],.012,.004);
  const windshield=mesh(windowPiece,windshieldShape,mat.glass);
  // X of the helper shape is lateral; local Y slopes up the windscreen toward the passenger cell.
  windshield.rotation.order='YXZ';windshield.rotation.y=Math.PI/2;windshield.rotation.x=-.90;
  const glassRack=group(fixed,7.05,floor,-1.48);
  box(glassRack,mat.iron,0,.11,0,.8,.122,.97);
  for(const z of [-.35,.35]){
    rod(glassRack,mat.tool,[.24,.18,z],[-.13,1.01,z],.026);
    rod(glassRack,mat.iron,[-.27,.17,z],[-.13,.91,z],.019);
    box(glassRack,mat.rubber,.115,.49,z,.108,.142,.104);
  }
  const glassStack=mesh(glassRack,windshieldShape,mat.glass,-.06,.88,-.04);
  glassStack.rotation.copy(windshield.rotation);
  const vacuumHead=group(moving);
  for(const s of [-1,1]){
    rod(vacuumHead,mat.iron,[-.09,.10,s*.19],[.092,.005,s*.19],.011);
    rod(vacuumHead,mat.iron,[0,.048,0],[0,.048,s*.191],.015);
    for(const dx of [-.082,.086]){
      const cup=roller(vacuumHead,mat.black,dx,.045-dx*.79,s*.19,.045,.022);
      cup.rotation.z=-.67;
    }
  }
  // Rear stainless wall with service doors and luminous louvres. Thin open portals expose the spray.
  const booth=group(fixed,2,floor,0);
  box(booth,mat.black,0,.085,-1.175,3.82,.17,.25);
  box(booth,mat.cool,0,1.05,-1.26,3.72,2.08,.145);
  for(let k=0;k<6;k++){
    const x=-1.52+k*.61;
    box(booth,mat.enamel,x,1.06,-1.162,.576,1.88,.067);
    box(booth,mat.iron,x,.528,-1.119,.46,.69,.019);
    for(let j=0;j<11;j++)box(booth,mat.cool,x,.238+j*.054,-1.092,.437,.019,.023);
    box(booth,mat.blueDiffuser,x,1.44,-1.089,.098,.818,.065);
    box(booth,mat.boothTube,x,1.44,-1.047,.045,.787,.016);
    for(const dx of [-.177,.177])box(booth,mat.cool,x+dx,1.40,-1.114,.011,.83,.014);
    box(booth,mat.black,x,1.922,-1.107,.47,.037,.033);
  }
  for(const x of [-1.88,1.88]){
    for(const s of [-1,1]){
      box(booth,mat.black,x,.119,s*1.13,.22,.237,.24);
      box(booth,mat.enamel,x,.96,s*1.13,.171,1.74,.169);
      box(booth,mat.cool,x-s*.052,.95,s*1.13,.027,1.61,.181);
      box(booth,mat.boothTube,x,1.09,s*1.033,.09,1.24,.022);
      rod(booth,mat.enamel,[x,1.82,s*1.13],[x,2.13,s*.86],.105);
      rod(booth,mat.boothTube,[x,1.8,s*1.041],[x,2.033,s*.843],.025);
    }
    box(booth,mat.enamel,x,2.13,0,.19,.177,1.76);
    box(booth,mat.boothTube,x,2.025,0,.100,.027,1.72);
    for(let j=0;j<5;j++)box(booth,mat.black,x,2.228,-.72+j*.36,.097,.012,.19);
  }
  // Central front wall is sliced just above the grating. Slim manifolds carry atomizers at both sides.
  box(booth,mat.cool,0,.145,1.15,3.59,.28,.093);
  box(booth,mat.tool,0,.291,1.15,3.61,.023,.11);
  box(booth,mat.jade,0,.211,1.203,3.07,.031,.012);
  box(booth,mat.cool,0,2.105,-1.04,3.87,.176,.49);
  box(booth,mat.boothTube,0,2.002,-.90,3.65,.028,.047);
  for(const side of [-1,1]){
    rod(booth,mat.tool,[-1.73,.51,side*1.027],[1.74,.51,side*1.027],.034);
    for(const xx of [-1.43,-.74,0,.74,1.43]){
      rod(booth,mat.tool,[xx,.45,side*1.035],[xx,.76,side*.96],.027);
      rod(booth,mat.black,[xx,.74,side*.973],[xx,.75,side*.877],.041);
    }
  }
  // Overhead atomizers angle inward, exposing the paint changing under the inspection strips.
  const overheadNozzles=[-1.29,-.51,.33,1.19];
  for(const x of overheadNozzles){
    rod(booth,mat.tool,[x,1.975,-1.06],[x,1.59,-.81],.039);
    rod(booth,mat.black,[x,1.61,-.823],[x,1.50,-.734],.058);
  }
  for(const x of [-1.71,1.70]){
    roller(booth,mat.black,x,2.219,-1.07,.083,.083);
    roller(booth,mat.gold,x,2.297,-1.07,.058,.093);
  }
  const coatLamp=new T.PointLight(0x77e6fc,4.8,4.2,2);coatLamp.position.set(2,4.88,-.41);scene.add(coatLamp);
  // Sealed LED bench lights are bolted to the back of each cell and rake across the work.
  for(const [x,offset] of [[-8.36,.49],[-3.13,.21],[7.4,-.23]]){
    const z=-1.84, post=group(fixed,x,floor,z);
    box(post,mat.iron,0,.04,0,.21,.08,.24);
    rod(post,mat.black,[0,.07,0],[0,1.62,0],.032);
    rod(post,mat.iron,[0,1.60,0],[offset,1.86,.42],.032);
    box(post,mat.black,offset,1.83,.48,.49,.083,.227);
    const lens=box(post,mat.white,offset,1.777,.497,.41,.020,.172);lens.rotation.x=.12;
    const lamp=new T.PointLight(0xbeecff,2.2,3.3,2);
    lamp.position.set(x+offset,floor+1.65,z+.57);scene.add(lamp);
  }

  finishFixed();finishMoving();
  const dst=new T.Vector3();
  const lineCar=(cars,x)=>{let best=null,n=2.35;for(const c of cars){if(!c.line)continue;const d=Math.abs(c.x-x);if(d<n){n=d;best=c;}}return best;};
  let seed=89546;const random=()=>(seed=(1664525*seed+1013904223)>>>0)/4294967296;
  const hash=n=>{const h=Math.sin(n*127.1+31.77)*43758.5453;return h-Math.floor(h)};
  function puffTexture(){
    const c=document.createElement('canvas');c.width=c.height=96;
    const g=c.getContext('2d'), pix=g.createImageData(96,96);
    function noise(x,y,scale){
      x=x*scale+11.31;y=y*scale-4.25;const xx=Math.floor(x),yy=Math.floor(y);
      const u=ease(x-xx),v=ease(y-yy);
      const a=hash(xx+yy*43),b=hash(xx+1+yy*43),d=hash(xx+(yy+1)*43),e=hash(xx+1+(yy+1)*43);
      return (a+(b-a)*u)*(1-v)+(d+(e-d)*u)*v;
    }
    for(let y=0;y<96;y++)for(let x=0;x<96;x++){
      const px=(x-47.5)/47.5,py=(y-47.5)/47.5,r=Math.hypot(px,py);
      const n=.50*noise(px,py,2.7)+.33*noise(px,py,5.4)+.17*noise(px,py,12.1);
      const a=clamp((.96-r + (n-.5)*.48)*1.35)*(.29+.71*n);
      const j=(y*96+x)*4;pix.data[j]=pix.data[j+1]=pix.data[j+2]=255;pix.data[j+3]=Math.round(255*a*a);
    }g.putImageData(pix,0,0);return new T.CanvasTexture(c);
  }
  function flareTexture(){
    const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.045,'rgba(255,255,255,.98)');
    grad.addColorStop(.14,'rgba(255,255,255,.44)');grad.addColorStop(.31,'rgba(255,255,255,.17)');
    grad.addColorStop(.58,'rgba(255,255,255,.04)');grad.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=grad;g.fillRect(0,0,128,128);return new T.CanvasTexture(c);
  }
  const softPuff=puffTexture(), glowMap=flareTexture();
  const smokeSpawns=[];
  // Camera-facing spheres of mist use a single draw and support perspective and orthographic cameras.
  const paintPuffs=138,count=paintPuffs+36,cloudGeo=new T.BufferGeometry();
  const centers=new Float32Array(count*3), puffInfo=new Float32Array(count*3), tones=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    const isSmoke=i>=paintPuffs;const color=new T.Color(isSmoke?0xc3c2b2:(i%4===0?0xc9eff3:0x78c7d2));
    color.toArray(tones,i*3);smokeSpawns.push({phase:random(),wobble:random()*tau,rate:.6+random()*.38,drift:random()*.4-.2,spread:random()});
  }
  cloudGeo.setAttribute('position',new T.BufferAttribute(centers,3).setUsage(T.DynamicDrawUsage));
  cloudGeo.setAttribute('puff',new T.BufferAttribute(puffInfo,3).setUsage(T.DynamicDrawUsage));
  cloudGeo.setAttribute('tint',new T.BufferAttribute(tones,3));
  const spriteShader=new T.ShaderMaterial({
    uniforms:{cloud:{value:softPuff},pixelHeight:{value:720}},
    transparent:true,depthWrite:false,
    vertexShader:`uniform float pixelHeight;attribute vec3 puff;attribute vec3 tint;
      varying vec3 shade;varying vec2 opacityAngle;
      void main(){ vec4 p=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(.5*pixelHeight*projectionMatrix[1][1]*puff.x/gl_Position.w,1.0,256.0);
      shade=tint; opacityAngle=puff.yz; }`,
    fragmentShader:`uniform sampler2D cloud;varying vec3 shade;varying vec2 opacityAngle;
      void main(){vec2 uv=gl_PointCoord-.5;float s=sin(opacityAngle.y),c=cos(opacityAngle.y);
      uv=mat2(c,-s,s,c)*uv+.5;if(any(lessThan(uv,vec2(0.0)))||any(greaterThan(uv,vec2(1.0))))discard;
      float a=texture2D(cloud,uv).a*opacityAngle.x;if(a<.002)discard;gl_FragColor=vec4(shade,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  });
  const clouds=new T.Points(cloudGeo,spriteShader);clouds.frustumCulled=false;clouds.renderOrder=3;
  clouds.onBeforeRender=r=>{spriteShader.uniforms.pixelHeight.value=r.domElement.height;};scene.add(clouds);
  // Suspended droplets are advected through expanding, turbulent spray cones.
  const sprayCount=1280,sprayGeo=new T.BufferGeometry(),jetSources=new Float32Array(sprayCount*3);
  const jetTravel=new Float32Array(sprayCount*3),jetSeeds=new Float32Array(sprayCount*4);
  for(let i=0;i<sprayCount;i++){
    const high=i<832, side=i%2?-1:1;
    const x=2+(high?overheadNozzles[i%4]:[-1.43,-.74,0,.74,1.43][Math.floor(i/2)%5]);
    jetSources.set([x,floor+(high?1.51:.75),high?-.734:side*.877],i*3);
    jetTravel.set([high?.06:.02,high?-.65:.17,high?.87:-side*.47],i*3);
    jetSeeds.set([random(),random()*tau,Math.sqrt(random()),random()],i*4);
  }
  sprayGeo.setAttribute('position',new T.BufferAttribute(jetSources,3));
  sprayGeo.setAttribute('travel',new T.BufferAttribute(jetTravel,3));
  sprayGeo.setAttribute('seed',new T.BufferAttribute(jetSeeds,4));
  const sprayMaterial=new T.ShaderMaterial({
    uniforms:{clock:{value:0},flow:{value:1},pixelHeight:{value:900}},transparent:true,depthWrite:false,
    vertexShader:`uniform float clock,flow,pixelHeight;attribute vec4 seed;attribute vec3 travel;varying float opacity;
      void main(){float t=fract(clock*(1.52+seed.w*.48)+seed.x);
      float width=(.016+.267*t)*seed.z, a=seed.y+.34*t*sin(clock+seed.x*11.);
      vec3 across=normalize(cross(normalize(travel),vec3(1.,0.,0.)));
      vec3 pos=position+t*travel+width*(cos(a)*vec3(1.,0.,0.)+sin(a)*across);
      pos.x+=t*t*.082*sin(seed.y*3.+clock*2.);
      vec4 p=modelViewMatrix*vec4(pos,1.); gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(pixelHeight*projectionMatrix[1][1]*(.009+t*.009)/gl_Position.w,1.,6.);
      opacity=(.17+.12*seed.w)*(1.-t*t)*flow;} `,
    fragmentShader:`varying float opacity;
      void main(){float rd=length(gl_PointCoord-.5)*2.;if(rd>=1.)discard;
      gl_FragColor=vec4(.47,.88,.96,opacity*(1.-rd*rd));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  });
  const spray=new T.Points(sprayGeo,sprayMaterial);spray.frustumCulled=false;spray.renderOrder=2;scene.add(spray);
  spray.onBeforeRender=r=>{sprayMaterial.uniforms.pixelHeight.value=r.domElement.height;};
  const welders=[leftWeld,rightWeld],flashes=[];
  const sparkPer=117,totalSparks=welders.length*sparkPer;
  const lines=new Float32Array(totalSparks*6), colors=new Float32Array(totalSparks*6);
  const sparkGeo=new T.BufferGeometry();
  const linePos=new T.BufferAttribute(lines,3).setUsage(T.DynamicDrawUsage),lineColor=new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage);
  sparkGeo.setAttribute('position',linePos);sparkGeo.setAttribute('color',lineColor);
  const sparkLines=new T.LineSegments(sparkGeo,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  sparkLines.frustumCulled=false;sparkLines.renderOrder=5;scene.add(sparkLines);
  const salt=Array.from({length:totalSparks},()=>({az:random()*tau,reach:.43+random()*1.09,lift:random()**1.22,life:.30+random()*.47,offset:random(),length:.023+random()*.085}));
  for(let i=0;i<2;i++){
    const lights=new T.PointLight(0xff811e,0,3.6,2);scene.add(lights);
    const halo=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:0xff7a22,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));
    halo.material.color.multiplyScalar(2.2);
    const core=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:0xfff4cc,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));
    for(const o of [halo,core]){o.renderOrder=6;scene.add(o);}
    flashes.push({lights,halo,core});
  }
  function arcPower(t,i){
    const cycle=((t%7)+7)%7;if(cycle<.31||cycle>4.22)return 0;
    const section=(cycle*.96+i*.42)%1;
    const contact=1-ease((section-.626)/.064);
    return contact*(.76+.24*Math.sin(t*107+i*27)**2);
  }
  // Each pair is a real seam on the shell: roof A/B bolt flanges, wheel-house crown or sill.
  // Coordinates follow the chassis rails in car.js; Z is positive here and mirrored per workcell.
  const seams=[
    [
      [[-.484,1.106,.478],[-.27,1.111,.48]],
      [[-.845,.767,.572],[-.719,.888,.542]],
      [[-.525,.416,.603],[-.26,.416,.603]],
      [[-.973,.627,.595],[-.901,.635,.595]]
    ],[
      [[.591,.711,.583],[.463,.813,.558]],
      [[.498,.416,.603],[.213,.416,.603]],
      [[.084,1.12,.484],[-.116,1.116,.482]],
      [[.87,.633,.595],[.953,.633,.595]]
    ]
  ];
  function aimWelder(rig,carX,time,i,out){
    const phase=((time%7)+7)%7, k=phase*.96+i*.42, segment=Math.floor(k)%4, frac=k%1;
    const [a,b]=seams[i][segment], next=seams[i][(segment+1)%4][0];
    const crawl=ease(frac/.69), lift=ease((frac-.69)/.31);
    const coord=j=>(a[j]+(b[j]-a[j])*crawl)*(1-lift)+next[j]*lift;
    out.set(carX+coord(0),3.24+coord(1)+Math.sin(lift*Math.PI)*.21,rig.side*(coord(2)+.011));
  }
  function updateEffects(time,cars) {
    const welding=lineCar(cars,-8),painting=lineCar(cars,2), x=welding?.x??-8;
    for(let w=0;w<2;w++){
      const rig=welders[w],{lights,halo,core}=flashes[w];
      const power=welding&&Math.abs(x+8)<.16?arcPower(time,w):0;
      lights.position.copy(rig.hit);lights.position.y+=.09; lights.intensity=power*6.3;
      halo.position.copy(rig.hit);core.position.copy(rig.hit);halo.scale.setScalar(1.14+power*.42);core.scale.setScalar(.31);
      halo.material.opacity=power*.93;core.material.opacity=power;halo.visible=core.visible=power>.005;
      for(let i=0;i<sparkPer;i++){
        const id=w*sparkPer+i,p=salt[id],t=(time+p.offset*p.life)%p.life,emit=time-t,off=id*6;
        const bright=welding&&Math.abs(x+8)<.34?arcPower(emit,w):0;
        if(!bright){for(let j=0;j<6;j++)colors[off+j]=0;continue;}
        aimWelder(rig,x,emit,w,dst);
        const tick=Math.floor((time+p.offset*p.life)/p.life);
        const az=p.az+tick*2.399, speed=p.reach*(1.18+p.lift*.99),vy=.86+p.lift*3.58;
        const velx=Math.cos(az)*speed,velz=(Math.sin(az)*.76+welders[w].side*.61)*speed;
        const life=t/p.life,t0=Math.max(0,t-p.length*(1-life*.49));
        const y0=dst.y+t0*(vy-5.48*t0), y1=dst.y+t*(vy-5.48*t);
        if(y1<floor+.04){for(let j=0;j<6;j++)colors[off+j]=0;continue;}
        lines[off]=dst.x+t0*velx;lines[off+1]=y0;lines[off+2]=dst.z+t0*velz;
        lines[off+3]=dst.x+t*velx;lines[off+4]=y1;lines[off+5]=dst.z+t*velz;
        const br=bright*(1-.87*life);
        colors[off]=br*1.45;colors[off+1]=br*.105;colors[off+2]=br*.009;
        colors[off+3]=br*3.1;colors[off+4]=br*(1.04-.81*life);colors[off+5]=br*.31*(1-life);
      }
    }
    linePos.needsUpdate=true;lineColor.needsUpdate=true;
    const paintPresence=painting?clamp(1.25-Math.abs(painting.x-2)*.50):.11;
    sprayMaterial.uniforms.clock.value=time;
    sprayMaterial.uniforms.flow.value=paintPresence;
    for(let i=0;i<count;i++){
      const p=smokeSpawns[i], k=(time*p.rate+p.phase)%1, a=Math.sin(Math.PI*k)**.75, j=i*3;
      if(i<paintPuffs){
        const s=i%2===0?-1:1,xx=2+[-1.43,-.74,0,.74,1.43][Math.floor(i/2)%5];
        if(i>=96){
          // Exhaust flow carries residual overspray along the shoulder and out under the rear header.
          centers[j]=1.04+(i%7)*.31+k*(.42+p.spread*.50);
          centers[j+1]=floor+.76+k*(.52+p.spread*.30);
          centers[j+2]=-.66+k*(.32+p.drift)+Math.sin(p.wobble+4*k)*k*.20;
        }else if(i%4===0){
          centers[j]=2+overheadNozzles[Math.floor(i/4)%4]+p.drift*k+.13*Math.sin(k*5+p.wobble);
          centers[j+1]=floor+1.51-k*.52+p.spread*.16*k;
          centers[j+2]=-.73+k*(.69+p.spread*.38);
        }else{
          centers[j]=xx+p.drift*k+Math.sin(p.wobble+k*3.2)*k*.32;
          centers[j+1]=floor+.74+k*(.29+p.spread*.28)+Math.sin(p.wobble)*k*.19;
          centers[j+2]=s*(.89-k*(.46+p.spread*.33));
        }
        puffInfo[j]=.13+k*(.84+p.spread*.43);puffInfo[j+1]=a*(.21+p.spread*.16)*paintPresence;
      }else{
        const w=i%2;const rig=welders[w];
        centers[j]=rig.hit.x+.14*Math.sin(p.wobble+k*3.5)*k-.35*k*k;
        centers[j+1]=rig.hit.y+.03+k*(.72+p.spread*.43);centers[j+2]=rig.hit.z+p.drift*k;
        puffInfo[j]=.055+k*(.42+p.spread*.21);
        puffInfo[j+1]=a*.16*(welding&&Math.abs(x+8)<.35?arcPower(time-k*.64,w):0);
      }
      puffInfo[j+2]=p.wobble+k*.79;
    }
    cloudGeo.attributes.position.needsUpdate=true;cloudGeo.attributes.puff.needsUpdate=true;
  }
  const idleWeld=[v3(-8.58,4.27,-.78),v3(-7.47,4.20,.83)];
  const zeroScale=1e-5;
  function update(time,cars=[]){
    const cyc=((time%7)+7)%7,welding=lineCar(cars,-8),panelCar=lineCar(cars,-3),finishCar=lineCar(cars,7);
    for(let i=0;i<2;i++){
      const rig=welders[i],atCell=welding?1-ease((Math.abs(welding.x+8)-.10)/.49):0;
      const present=atCell*ease(cyc/.30)*(1-ease((cyc-4.23)/.48));
      aimWelder(rig,welding?.x??-8,time,i,rig.target);rig.target.lerp(idleWeld[i],1-present);pose(rig,rig.target);
    }
    const insert=ease((cyc-.45)/2.93), withdraw=ease((cyc-3.42)/1.36), inPlace=insert*(1-withdraw);
    for(let i=0;i<2;i++){
      const rig=panelArms[i],side=rig.side, panel=doors[i],x=panelCar?.x??-3;
      const stable=panelCar?1-ease((Math.abs(x+3)-.045)/.40):0,approach=inPlace*stable;
      const px=-2.80+(-3.02+2.80)*approach,py=3.82+Math.sin(approach*Math.PI)*.20, pz=side*(1.52-.874*approach);
      panel.position.set(px,py,pz);panel.rotation.z=(1-approach)*.046;
      panel.scale.setScalar(cyc>3.39&&cyc<6.54?zeroScale:1);
      rig.target.set(px-.09,py+.008,pz+side*.069);pose(rig,rig.target);
    }
    const pushing=ease((cyc-1.12)/2.37)*(1-ease((cyc-3.53)/1.03)), married=finishCar&&Math.abs(finishCar.x-7)<.36;
    for(const {carrier,tire,side} of wheelShuttles){
      const z=side*(1.40-.813*pushing*(married?1:0));
      carrier.position.z=z;tire.position.z=z;
      // The lifting pallet replenishes the empty carrier just before the next chassis arrives.
      const feed=cyc>5.98?ease((cyc-5.98)/.83):1;
      tire.position.y=3.545-(1-feed)*.644;
      tire.scale.setScalar(cyc>3.49&&cyc<5.98?zeroScale:1);
    }
    const setting=ease((cyc-.42)/3.06)*(1-ease((cyc-3.51)/1.42))*(married?1:0);
    windowPiece.position.set(7.05+.32*setting,4.13+.043*setting+.28*Math.sin(setting*Math.PI),-1.44+1.44*setting);
    vacuumHead.position.copy(windowPiece.position);
    windowPiece.scale.setScalar(cyc>3.49&&cyc<6.57?zeroScale:1);
    glazer.target.copy(windowPiece.position);glazer.target.y+=.07;pose(glazer,glazer.target);
    updateEffects(time,cars);
    moving.updateMatrixWorld(true);
    for(const {draw,parts} of dynamicBatches){
      for(let i=0;i<parts.length;i++)draw.setMatrixAt(i,parts[i].matrixWorld);
      draw.instanceMatrix.needsUpdate=true;
    }
  }
  update(0,[]);return update;
}
