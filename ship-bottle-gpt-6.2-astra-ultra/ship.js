// A square-rigged frigate, built at miniature scale. Local +x points toward the bow.
export function createShip(THREE, scene) {
  const root = new THREE.Group();
  root.name = 'The miniature frigate';
  root.position.set(-0.5, 1.95, 0);
  scene.add(root);
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const color = (hex) => new THREE.Color(hex);
  const lerp = THREE.MathUtils.lerp;
  const PI = Math.PI;
  const standard = (c, options = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, ...options });
  const timber = standard(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
  const tar = standard(0x292521);
  const line = standard(0x5e5040);
  const runningLine = standard(0xad966f);
  const brass = standard(0xc59d59, { metalness: 0.47, roughness: 0.39 });
  const glass = standard(0x173035, { roughness: 0.18, metalness: 0.25, emissive: 0x493320, emissiveIntensity: 0.30 });
  const sparWood = standard(0x946945);
  const mastWood = standard(0xb99466);
  const batches = new Map();
  function buffer(mat) {
    if (!batches.has(mat)) batches.set(mat, { pos: [], colors: [], indices: [], uv: [] });
    return batches.get(mat);
  }
  function vertex(b, p, tint) {
    b.pos.push(p.x, p.y, p.z);
    if (tint) b.colors.push(tint.r, tint.g, tint.b);
  }
  function quad(mat, a, b, c, d, tint) {
    const buf = buffer(mat), i = buf.pos.length / 3;
    for (const p of [a, b, c, d]) vertex(buf, p, tint);
    if (mat === timber) {
      const normal = b.clone().sub(a).cross(d.clone().sub(a));
      const endGrain = Math.abs(normal.x) > Math.max(Math.abs(normal.y), Math.abs(normal.z));
      const horizontal = Math.abs(normal.y) > Math.abs(normal.z);
      for (const p of [a,b,c,d]) buf.uv.push((endGrain ? p.z : p.x)*.71, (horizontal ? p.z : p.y)*2.5);
    }
    buf.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  function tube(mat, a, b, r, endRadius = r, sides = 6, tint) {
    const axis = b.clone().sub(a).normalize();
    if (!axis.lengthSq()) return;
    const u = axis.clone().cross(Math.abs(axis.y) > 0.94 ? v(1, 0, 0) : v(0, 1, 0)).normalize();
    const w = axis.clone().cross(u);
    const buf = buffer(mat), first = buf.pos.length / 3;
    for (let s = 0; s < sides; s++) {
      const ang = 2 * PI * s / sides;
      const d = u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(w, Math.sin(ang));
      vertex(buf, a.clone().addScaledVector(d, r), tint);
      vertex(buf, b.clone().addScaledVector(d, endRadius), tint);
    }
    for (let s = 0; s < sides; s++) {
      const i = first + 2 * s, j = first + 2 * ((s + 1) % sides);
      buf.indices.push(i, j, j + 1, i, j + 1, i + 1);
    }
  }
  function cable(a, b, radius = 0.006, sag = 0.012, mat = line) {
    const n = sag ? 7 : 1;
    let last = a;
    for (let i = 1; i <= n; i++) {
      const t = i / n, p = a.clone().lerp(b, t);
      p.y -= 4 * sag * t * (1 - t);
      tube(mat, last, p, radius, radius, 4);
      last = p;
    }
  }
  function box(mat, x, y, z, dx, dy, dz, tint) {
    const p = [];
    for (let i = 0; i < 8; i++) p.push(v(x + dx * ((i & 1) ? 0.5 : -0.5), y + dy * ((i & 2) ? 0.5 : -0.5), z + dz * ((i & 4) ? 0.5 : -0.5)));
    for (const face of [[4, 5, 7, 6], [1, 0, 2, 3], [0, 4, 6, 2], [5, 1, 3, 7], [6, 7, 3, 2], [0, 1, 5, 4]]) quad(mat, ...face.map(i => p[i]), tint);
  }
  let seed = 219118;
  function rand() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
  // Tight grain and salt-worn streaks follow individual hull and deck planks.
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width=512;woodCanvas.height=192;
  const wc=woodCanvas.getContext('2d'), woodPixels=wc.createImageData(512,192);
  for(let y=0;y<192;y++) for(let x=0;x<512;x++) {
    const s=x/512*2*PI, t=y/192*2*PI;
    const twist=.9*Math.sin(s+2*t)+.56*Math.sin(2*s-3*t);
    const fine=.5+.5*Math.sin(35*t+2*twist+1.1*Math.sin(7*t-.5*Math.sin(s)));
    const wide=.5+.5*Math.sin(8*t+twist);
    const a=244-16*wide-30*Math.pow(fine,5)+6*(rand()-.5);
    const i=4*(x+512*y);
    woodPixels.data[i]=a+4;woodPixels.data[i+1]=a;woodPixels.data[i+2]=a-5;woodPixels.data[i+3]=255;
  }
  wc.putImageData(woodPixels,0,0);
  const planking=new THREE.CanvasTexture(woodCanvas);
  planking.wrapS=planking.wrapT=THREE.RepeatWrapping;planking.colorSpace=THREE.SRGBColorSpace;planking.anisotropy=4;
  timber.map=planking;timber.bumpMap=planking;timber.bumpScale=.004;
  const hullStart = -1.58, hullLength = 3.20;
  function beam(t) {
    const aft = 0.58 + 0.42 * (1 - Math.exp(-t * 14));
    return 0.445 * aft * Math.pow(Math.max(0, 1 - Math.pow(t, 3.40)), 0.79);
  }
  const deckY = t => 0.305 + 0.185 * Math.pow(1 - t, 3.5) + 0.146 * Math.pow(t, 3.8);
  const keelY = t => -0.395 + 0.14 * Math.pow(1 - t, 3.5) + 0.32 * Math.pow(t, 6.5);
  function side(t, h, sign, offset = 0) {
    const swell = Math.sin(Math.pow(h, 0.91) * 1.76);
    return v(hullStart + t * hullLength, lerp(keelY(t), deckY(t), h), sign * (beam(t) * swell + offset));
  }
  const darks = [0x382823, 0x48362a, 0x4b392c, 0x433024, 0x302a26];
  const copper = [0x7d563c, 0x85644a, 0x704f3c, 0x927255];
  const N = 58, rows = 14;
  for (const sign of [-1, 1]) {
    for (let row = 0; row < rows; row++) {
      let tint;
      for (let i = 0; i < N; i++) {
        if (!i || (i + 5 * row) % 12 === 0) {
          const palette = row < 5 ? copper : darks;
          const stripe = row === 10 ? 0xa38c66 : 0xb49a70;
          tint = color(row === 10 || row === 11 ? stripe : palette[Math.floor(rand() * palette.length)]).multiplyScalar(0.89 + 0.18 * rand());
        }
        const h0 = row / rows, h1 = (row + 1) / rows;
        const points = [side(i/N, h0, sign), side((i+1)/N, h0, sign), side((i+1)/N, h1, sign), side(i/N, h1, sign)];
        if (sign < 0) points.reverse();
        quad(timber, ...points, tint);
      }
    }
    for (const [h, r, material] of [[0.60, .016, tar], [.675, .014, tar], [.88, .010, brass], [1, .014, sparWood]]) {
      for (let i = 1; i <= N; i++) tube(material, side((i-1)/N,h,sign,.005), side(i/N,h,sign,.005), r, r, 6);
    }
    // Most hinged gunport lids are battened down against the weather.
    for (let i = 0; i < 11; i++) {
      const t = .095 + i * .076, dt = .014;
      const ajar = i===2 || i===6 || i===9;
      const points = [side(t-dt,.733,sign,.007),side(t+dt,.733,sign,.007),side(t+dt,.839,sign,.007),side(t-dt,.839,sign,.007)];
      if (sign < 0) points.reverse();
      quad(timber, ...points, color(ajar ? 0x302c23 : 0x665039));
      const coverBottom=ajar ? .809 : .746;
      const lidOffset=ajar ? .033 : .013;
      const lid=[side(t-dt,coverBottom,sign,lidOffset),side(t+dt,coverBottom,sign,lidOffset),side(t+dt,.842,sign,.013),side(t-dt,.842,sign,.013)];
      if(sign<0) lid.reverse();
      quad(timber,...lid,color(0x827052).multiplyScalar(.84+.25*rand()));
      for(const hx of [t-.009,t+.009]) tube(tar,side(hx,.838,sign,.017),side(hx,.813,sign,ajar ? .032 : .017),.0028);
    }
    // Fine quarter-gallery lights abaft the mizzen.
    for (let i=0; i<3; i++) {
      const t=.014+i*.027, a=t-.010, b=t+.010;
      const points=[side(a,.813,sign,.011),side(b,.813,sign,.011),side(b,.967,sign,.011),side(a,.967,sign,.011)];
      if (sign<0) points.reverse();
      quad(glass,...points);
      for(const h of [.81,.89,.97]) tube(brass,side(a,h,sign,.013),side(b,h,sign,.013),.004);
      for(const t1 of [a,b]) tube(brass,side(t1,.81,sign,.013),side(t1,.97,sign,.013),.005);
    }
    // Open fore and quarterdeck rails above the bulwarks.
    for (const [lo,hi,num] of [[.008,.27,9],[.77,.98,7]]) {
      let prior;
      for(let i=0;i<=num;i++) {
        const t=lerp(lo,hi,i/num), foot=side(t,1,sign), top=foot.clone().add(v(0,.073,0));
        tube(sparWood,foot,top,.009,.007);
        if(prior) tube(sparWood,prior,top,.010,.009);
        prior=top;
      }
    }
  }
  // The cambered weather deck, laid in individual fore-and-aft planks.
  for (let j=0;j<15;j++) {
    const a=2*j/15-1,b=2*(j+1)/15-1;
    let tint;
    for(let i=0;i<N;i++) {
      if(!i || (i+j*4)%15===0) tint=color(0xaa835a).multiplyScalar(.79+rand()*.30);
      const deck=(t,q)=>v(hullStart+t*hullLength,deckY(t)-.012+.017*(1-q*q),beam(t)*Math.sin(1.76)*q);
      quad(timber,deck(i/N,b),deck((i+1)/N,b),deck((i+1)/N,a),deck(i/N,a),tint);
    }
  }
  for(let j=0;j<rows;j++) quad(timber,side(0,j/rows,-1),side(0,j/rows,1),side(0,(j+1)/rows,1),side(0,(j+1)/rows,-1),color(j>9 ? 0x76543c:0x47372c));
  for(const y of [.22,.335,.432,.49]) tube(brass,v(-1.587,y,-.236),v(-1.587,y,.236),.009,.009);
  for(let i=0;i<5;i++) {
    const z=(i-2)*.085;
    box(glass,-1.588,.383,z,.012,.065,.067);
    for(const zz of [z-.035,z,z+.035]) tube(brass,v(-1.598,.350,zz),v(-1.598,.417,zz),.004);
  }
  tube(sparWood,v(1.12,.362,0),v(2.08,.716,0),.037,.018,10);
  tube(mastWood,v(1.61,.55,0),v(2.205,.775,0),.020,.009,8);
  for (const sign of [-1,1]) {
    cable(v(1.23,.35,.22*sign),v(2.04,.70,0),.007,.012);
    cable(v(1.52,.08,0),v(2.09,.713,0),.007,0);
  }
  // Hatch gratings, companionway and the spare boat on its chocks.
  for(const [x,y,d,w] of [[-.7,.357,.28,.29],[.34,.337,.30,.27],[1.13,.37,.17,.22]]) {
    box(timber,x,y,0,d,.040,w,color(0x543d2d));
    box(tar,x,y+.023,0,d*.82,.008,w*.81);
    for(let i=-3;i<=3;i++) box(sparWood,x+i*d*.116,y+.032,0,.009,.009,w*.81);
    for(let i=-2;i<=2;i++) box(sparWood,x,y+.031,i*w*.15,d*.82,.008,.008);
  }
  box(timber,-1.31,.474,0,.22,.094,.32,color(0x694a31));
  box(timber,-1.31,.532,0,.255,.021,.35,color(0x927652));
  for(let i=-3;i<=3;i++) box(sparWood,-1.31+i*.034,.546,0,.006,.004,.324);
  for(const sign of [-1,1]) {
    for(let i=0;i<5;i++) {
      const p=side(.34+i*.09,1,sign); p.z*=.9;
      tube(tar,p,p.clone().add(v(0,.047,0)),.012,.016);
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width=384;canvas.height=384;
  const ctx=canvas.getContext('2d'), cloth=ctx.createImageData(384,384);
  for(let y=0;y<384;y++) for(let x=0;x<384;x++) {
    const i=4*(y*384+x), panel=Math.floor(x/48);
    const edge=Math.min(x,383-x,y,383-y);
    const grain=(rand()-.5)*5+(x%2===0?1.1:-1.1)+(y%3===0?-1.7:1.0);
    const speckle=3.2*Math.sin(x*.028+1.7*Math.sin(y*.052))+2.2*Math.cos(y*.061-x*.025);
    const crease=Math.pow(.5+.5*Math.cos(x*.13+y*.018+.8*Math.sin(y*.016)),9);
    const age=7*Math.cos(panel*8.45)+speckle-5*crease-20*Math.exp(-edge/12)+grain*1.3;
    cloth.data[i]=219+age;cloth.data[i+1]=207+age;cloth.data[i+2]=183+age;cloth.data[i+3]=255;
  }
  ctx.putImageData(cloth,0,0);
  for(let x=0;x<=384;x+=48){ctx.fillStyle='rgba(92,65,40,.32)';ctx.fillRect(x,0,2.5,384);ctx.fillStyle='rgba(255,248,222,.4)';ctx.fillRect(x+3,0,1.5,384);}
  for(const y of [9,154,161,369,376]){ctx.fillStyle='rgba(105,84,57,.27)';ctx.fillRect(0,y,384,1.6);}
  // Reef points hang in pairs along one reinforced band.
  ctx.strokeStyle='rgba(83,63,42,.46)';ctx.lineWidth=1.05;
  for(let i=0;i<16;i++){const x=11+i*24;ctx.beginPath();ctx.moveTo(x,157);ctx.bezierCurveTo(x+1,163,x+4,169,x+2,174+(i%3));ctx.stroke();}
  const textile=new THREE.CanvasTexture(canvas);textile.colorSpace=THREE.SRGBColorSpace;textile.anisotropy=4;
  const linen=standard(0xfffaf0,{map:textile,side:THREE.DoubleSide,roughness:.94});
  const sailMeshes=[];
  function fabric(fn,columns,rows,mat=linen) {
    const vertices=[],uv=[],indices=[],shapeA=[],shapeB=[];
    for(let j=0;j<=rows;j++) for(let i=0;i<=columns;i++) {
      const u=i/columns, t=j/rows, p=fn(u,t,0), a=fn(u,t,1), b=fn(u,t,2);
      vertices.push(...p.toArray());shapeA.push(...a.toArray());shapeB.push(...b.toArray());uv.push(u,1-t);
      if(j<rows && i<columns) {const k=j*(columns+1)+i;indices.push(k,k+columns+1,k+1,k+1,k+columns+1,k+columns+2);}
    }
    const geo=new THREE.BufferGeometry();geo.setIndex(indices);geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();geo.morphAttributes.position=[shapeA,shapeB].map(a=>new THREE.Float32BufferAttribute(a,3));
    const m=new THREE.Mesh(geo,mat);m.castShadow=true;m.receiveShadow=true;root.add(m);sailMeshes.push(m);
    return m;
  }
  const braced=v(-.722,0,.692), wind=v(.692,0,.722);
  const rake=(x,y)=>v(x-.047*(y-.32),y,0);
  const masts=[
    {x:-1.04,head:1.59,top:1.05,tiers:[[1.40,1.12,.56,.70],[1.56,1.43,.34,.45]]},
    {x:-.14,head:2.03,top:1.26,tiers:[[1.20,.48,1.15,1.28],[1.67,1.265,.83,1.055],[1.937,1.72,.53,.715]]},
    {x:.805,head:1.80,top:1.09,tiers:[[1.073,.435,.99,1.074],[1.486,1.127,.71,.91],[1.722,1.529,.43,.58]]}
  ];
  for(const {x,head,top,tiers} of masts){
    tube(mastWood,rake(x,.31),rake(x,top+.055),.040,.027,12);
    tube(sparWood,rake(x,top-.09),rake(x,head-.16),.027,.015,9);
    tube(mastWood,rake(x,head-.24),rake(x,head+.018),.015,.007,8);
    for (let y=.48;y<top-.03;y+=.18) tube(tar,rake(x,y),rake(x,y+.027),.038-(y-.48)*.012,.038-(y-.48)*.012,9);
    const c=rake(x,top-.016);
    tube(tar,c.clone().add(v(0,-.062,0)),c,.06,.126,12);
    tube(sparWood,c,c.clone().add(v(0,.016,0)),.132,.132,12);
    for(const sign of [-1,1]){
      const lower=[];
      for(let j=0;j<5;j++){
        const lx=x-.31+j*.093, t=(lx-hullStart)/hullLength;
        const anchor=v(lx,deckY(t)-.054,sign*(beam(t)+.024));
        const high=rake(x,top+.06).add(v((j-2)*.009,0,.025*sign));
        tube(tar,anchor,high,.0076,.0048,5);
        tube(sparWood,anchor,anchor.clone().add(v(0,.034,0)),.018,.015,6);
        lower.push([anchor,high]);
      }
      for(let j=1;j<=11;j++){
        const t=j/13;
        const a=lower[0][0].clone().lerp(lower[0][1],t),b=lower[4][0].clone().lerp(lower[4][1],t);
        cable(a,b,.0035,.0035);
      }
      cable(rake(x,head-.11),v(x-.11,top-.02,.116*sign),.0048,0);
      cable(rake(x,head-.04),v(x-.47,.40,.34*sign),.0048,.011);
    }
    for(let k=0;k<tiers.length;k++){
      const [hi,lo,w0,w1]=tiers[k], ctr=rake(x,hi).add(v(.022,0,.005));
      const span=braced.clone().multiplyScalar(w0*.58);
      tube(sparWood,ctr.clone().sub(span),ctr,.012,.021,8);
      tube(sparWood,ctr,ctr.clone().add(span),.021,.012,8);
      const sailPoint=(u,t,morph)=>{
        const h=2*u-1, spanWidth=lerp(w0,w1,t),sinU=Math.sin(PI*u),sinT=Math.sin(PI*t);
        const depth=spanWidth*(.235*Math.pow(sinU,.80)*(.89*sinT+.54*t)+.046*sinT);
        // Unequal sheet tension twists the tack forward. Creases fan toward the opposite clew.
        const fold=.028*spanWidth*Math.sin(u*7.4*PI+t*(2.7-4.4*u)+k)*sinT*(.36+.64*t);
        const cornerFold=.028*spanWidth*Math.cos((u+.28*(1-t))*30.)*Math.exp(-9*u*u)*sinT;
        const flutter=morph ? .034*spanWidth*sinT*(.25+.75*sinU)*Math.sin(u*8.4+t*3.4+(morph-1)*2.6+k) : 0;
        const scallop=(.093+.045*spanWidth)*sinU*t+.018*t*Math.sin(3*PI*u);
        return ctr.clone().addScaledVector(braced,h*spanWidth*.5 - .023*h*sinT)
          .addScaledVector(wind,depth+fold+cornerFold+flutter+(.096+.048*h)*t)
          .add(v(-.03*t,lerp(-.017,lo-hi,t)-.024*sinU*(1-t)+scallop-.028*sinU*sinT+.038*h*t,0));
      };
      fabric(sailPoint,26,15);
      for(const sign of [-1,1]){
        const p=sailPoint(sign>0?1:0,1,0), yend=ctr.clone().addScaledVector(span,sign);
        if(k===0) cable(p,v(x-.34,.38,sign*.34),.0049,.022,runningLine);
        const lead=x<-.8 ? v(-1.49,.52,sign*.18) : v(x-.72,Math.max(.56,hi-.54),sign*.05);
        cable(yend,lead,.0043,.021,runningLine);
        cable(rake(x,Math.min(head,hi+.31)),yend,.0039,.01);
      }
    }
  }
  // The stays carry two triangular jibs forward and link the three mastheads.
  cable(rake(.805,1.77),v(2.16,.752,0),.007,.010);
  cable(rake(.805,1.50),v(1.82,.62,0),.006,.009);
  cable(rake(.805,1.15),v(1.53,.43,0),.008,.008);
  cable(rake(-.14,1.97),rake(.805,1.18),.007,.017);
  cable(rake(-.14,1.65),rake(.805,.55),.007,.018);
  cable(rake(-1.04,1.55),rake(-.14,.78),.006,.015);
  function triangular(tack,head,clew,fullness) {
    // Horizontal cross-sections of the triangle start just shy of its head.
    fabric((u,t,morph)=>{
      const f=.001+.999*t, a=head.clone().lerp(tack,f),b=head.clone().lerp(clew,f),p=a.lerp(b,u);
      p.z+=fullness*f*Math.sin(PI*u)*Math.sin(PI*(.10+.72*t));
      if(morph) p.z+=.017*Math.sin(PI*u)*f*Math.sin(6*t+u*4+morph*2.9);
      p.y+=.040*t*Math.sin(PI*u);
      return p;
    },15,17);
  }
  triangular(v(2.115,.755,.013),v(.92,1.643,.014),v(1.413,.693,.155),.096);
  triangular(v(1.765,.638,.013),v(.895,1.386,.014),v(1.134,.556,.18),.084);
  cable(v(1.413,.693,.155),v(1.02,.38,.29),.004,.012,runningLine);
  cable(v(1.134,.556,.18),v(.77,.37,.31),.004,.012,runningLine);
  // A gaff and boom stretch the four-sided spanker behind the mizzen.
  const gaffA=rake(-1.04,.93),gaffB=v(-1.62,1.269,.064),boomA=rake(-1.04,.598),boomB=v(-1.68,.695,.136);
  tube(sparWood,gaffA,gaffB,.020,.013,8);tube(sparWood,boomA,boomB,.021,.013,8);
  cable(rake(-1.04,1.49),gaffB,.005,.008);cable(rake(-1.04,1.07),boomB,.0045,.015);
  fabric((u,t,morph)=>{const top=gaffA.clone().lerp(gaffB,u*.96+.015),bot=boomA.clone().lerp(boomB,u*.96+.015);const p=top.lerp(bot,t*.94+.03);p.z+=.115*Math.sin(PI*u)*Math.sin(PI*t)+.024*t*Math.sin(PI*u);if(morph)p.z+=.02*Math.sin(PI*t)*Math.sin(PI*u)*Math.sin(u*5+t*5+morph*2);return p;},14,14);
  // Masthead pennant flies free. Its ripple is driven by the same periodic wind.
  const pennant=standard(0x8c392a,{side:THREE.DoubleSide,roughness:1});
  fabric((u,t,morph)=>{const p=rake(-.14,2.047);p.x+=.32*u;p.y-=.073*t*(1-u)+.016*u;p.z+=.040*u*Math.sin(8*u+.4+morph*1.8);return p;},14,3,pennant);
  for(const [mat,buf] of batches){
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(buf.pos,3));geo.setIndex(buf.indices);
    if(buf.colors.length) geo.setAttribute('color',new THREE.Float32BufferAttribute(buf.colors,3));
    if(buf.uv.length) geo.setAttribute('uv',new THREE.Float32BufferAttribute(buf.uv,2));
    geo.computeVertexNormals();geo.computeBoundingSphere();const m=new THREE.Mesh(geo,mat);m.castShadow=true;m.receiveShadow=true;root.add(m);
  }
  // A caged oil lamp hangs from a quarterdeck davit on the visible starboard rail.
  const lantern=new THREE.Group();lantern.position.set(-1.268,.867,.271);root.add(lantern);
  const bracket = new THREE.Group();root.add(bracket);
  function part(parent,geo,mat,p){const o=new THREE.Mesh(geo,mat);o.position.copy(p);parent.add(o);return o;}
  function pin(parent,a,b,r,mat,r2=r){const d=b.clone().sub(a);const o=part(parent,new THREE.CylinderGeometry(r2,r,d.length(),8),mat,a.clone().lerp(b,.5));o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o;}
  pin(bracket,v(-1.36,.46,.23),v(-1.36,.87,.23),.013,sparWood);
  pin(bracket,v(-1.365,.858,.23),v(-1.266,.865,.271),.010,brass);
  pin(bracket,v(-1.359,.778,.231),v(-1.295,.861,.26),.006,brass);
  pin(lantern,v(0,0,0),v(0,-.076,0),.0055,tar);
  const lampGlass=new THREE.MeshBasicMaterial({color:0xffc369,toneMapped:false});
  part(lantern,new THREE.CylinderGeometry(.031,.026,.077,6),lampGlass,v(0,-.137,0));
  part(lantern,new THREE.ConeGeometry(.054,.046,6),brass,v(0,-.092,0));
  part(lantern,new THREE.CylinderGeometry(.041,.032,.018,6),brass,v(0,-.183,0));
  for(let i=0;i<6;i++){const a=2*PI*i/6;pin(lantern,v(.036*Math.cos(a),-.108,.036*Math.sin(a)),v(.030*Math.cos(a),-.179,.030*Math.sin(a)),.0034,tar);}
  const lampLight=new THREE.PointLight(0xffa347,.37,1.45,2);lampLight.position.set(0,-.14,0);lantern.add(lampLight);
  const haloCanvas=document.createElement('canvas');haloCanvas.width=64;haloCanvas.height=64;const hc=haloCanvas.getContext('2d');const grad=hc.createRadialGradient(32,32,0,32,32,32);grad.addColorStop(0,'rgba(255,220,154,.90)');grad.addColorStop(.13,'rgba(255,182,92,.47)');grad.addColorStop(.45,'rgba(255,119,40,.12)');grad.addColorStop(1,'rgba(255,98,35,0)');hc.fillStyle=grad;hc.fillRect(0,0,64,64);
  const hm=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(haloCanvas),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:.64});
  const halo=new THREE.Sprite(hm);halo.position.copy(lampLight.position);halo.scale.setScalar(.331);lantern.add(halo);
  return function update(phase, flash=0){
    const crest=-1.55-3*phase+.58*Math.sin(phase);
    root.position.y=1.805+.063*Math.sin(crest)+.020*Math.sin(5*phase+.47);
    root.rotation.z=.131*Math.cos(crest)+.029*Math.cos(5*phase+.47);
    root.rotation.x=.075-.155*Math.cos(crest+.10)+.053*Math.sin(4*phase+1.06);
    root.rotation.y=.022*Math.sin(2*phase+.64);
    lantern.rotation.x=.28*Math.cos(crest-.79)+.09*Math.sin(4*phase+.52);
    lantern.rotation.z=-.23*Math.cos(crest-.73)-.05*Math.cos(5*phase-.16);
    for(let i=0;i<sailMeshes.length;i++){
      const m=sailMeshes[i], a=6*phase+i*.66;
      m.morphTargetInfluences[0]=.46+.39*Math.sin(a);
      m.morphTargetInfluences[1]=.43+.38*Math.cos(8*phase+i*1.17);
    }
    lampLight.intensity=.37+.025*Math.sin(13*phase+.5);
    hm.opacity=.64-.10*flash+.027*Math.sin(13*phase+.5);
  };
}
