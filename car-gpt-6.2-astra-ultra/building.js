/* Static architecture for the cutaway. All surface markings, grain and glazing
   are made at startup. Identical steelwork shares instanced draw calls. */
export function buildArchitecture(T, scene) {
  const root = new T.Group();
  root.name = 'Nightshift Motor Works | structural section';
  scene.add(root);
  let seed = 584921;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const mat = (color, metalness = .15, roughness = .66, extra = {}) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, ...extra });
  const emitter = (color, strength) => mat(color, .08, .32, {
    emissive: color, emissiveIntensity: strength
  });
  const steel = mat(0x394b50, .68, .46);
  const dark = mat(0x273339, .52, .63);
  const black = mat(0x141e22, .26, .75);
  const zinc = mat(0x97a8a4, .72, .44);
  const brushed = mat(0x798b8b, .63, .50);
  const edge = mat(0xbfb8a0, .42, .56);
  const putty = mat(0x929893, .22, .71);
  const ochre = mat(0xc79537, .34, .58);
  const brickRed = mat(0x9f4f36, .36, .6);
  const rubber = mat(0x141a1a, .08, .84);
  const tubeLight = emitter(0xc1eeff, 3.7);
  const green = emitter(0x68ffd4, 2.4);
  const glazing = [
    0x49616a, 0x516971, 0x43585e, 0x566a70,
    0x686e68, 0x3b525c
  ].map(color => mat(color, .47, .24, {emissive: color, emissiveIntensity: .19}));
  const cube = new T.BoxGeometry();
  const tube = new T.CylinderGeometry(.5, .5, 1, 10);
  const flange = new T.CylinderGeometry(.5, .5, 1, 16);
  const hex = new T.CylinderGeometry(.5, .5, 1, 6);
  const plane = new T.PlaneGeometry();
  const batches = new Map();
  const tmp = new T.Object3D();
  const up = new T.Vector3(0, 1, 0);
  function push(geometry, material, matrix) {
    const key = geometry.uuid + material.uuid;
    if (!batches.has(key)) batches.set(key, {geometry, material, matrices: []});
    batches.get(key).matrices.push(matrix.clone());
  }
  function shape(geometry, material, x,y,z, w,h,d, rx=0,ry=0,rz=0) {
    tmp.position.set(x,y,z);
    tmp.scale.set(w,h,d);
    tmp.rotation.set(rx,ry,rz);
    tmp.updateMatrix();
    push(geometry,material,tmp.matrix);
  }
  const box = (m,x,y,z,w,h,d,rx=0,ry=0,rz=0) =>
    shape(cube,m,x,y,z,w,h,d,rx,ry,rz);
  const round = (m,x,y,z,diam,h,rx=0,rz=0,g=tube) =>
    shape(g,m,x,y,z,diam,h,diam,rx,0,rz);
  function bar(a,b,w,d,m,geo=cube) {
    const v = new T.Vector3(b[0]-a[0], b[1]-a[1], b[2]-a[2]);
    tmp.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    tmp.scale.set(w,v.length(),d);
    tmp.quaternion.setFromUnitVectors(up, v.normalize());
    tmp.updateMatrix();
    push(geo,m,tmp.matrix);
  }
  const pipe=(a,b,r,m)=>bar(a,b,r*2,r*2,m,tube);
  function canvasMap(width,height,draw) {
    const canvas=document.createElement('canvas');
    canvas.width=width;
    canvas.height=height;
    draw(canvas.getContext('2d'),width,height);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=8;
    return map;
  }
  function concrete(floor) {
    return canvasMap(2048,768,(ctx,w,h)=>{
      const cols=floor?[137,145,144]:[83,90,90];
      const pixels=ctx.createImageData(w,h);
      // Low-frequency mottling and mineral grain are drawn at separate scales.
      const nx=34, ny=15;
      const noise=Array.from({length:(nx+1)*(ny+1)},()=>random()*2-1);
      for(let y=0;y<h;y++) {
        const v=y/h*ny,v0=Math.floor(v),fy=v-v0,sy=fy*fy*(3-2*fy);
        for(let x=0;x<w;x++) {
          const u=x/w*nx,u0=Math.floor(u),fx=u-u0,sx=fx*fx*(3-2*fx);
          const i=v0*(nx+1)+u0;
          const n=(noise[i]*(1-sx)+noise[i+1]*sx)*(1-sy)
            +(noise[i+nx+1]*(1-sx)+noise[i+nx+2]*sx)*sy;
          const grain = n*7+(random()-.5)*13;
          const p=4*(x+y*w);
          for(let k=0;k<3;k++) pixels.data[p+k]=cols[k]+grain;
          pixels.data[p+3]=255;
        }
      }
      ctx.putImageData(pixels,0,0);
      for(let i=0;i<20000;i++){
        ctx.fillStyle=random()>.5?'rgba(235,231,211,.11)':'rgba(20,27,29,.10)';
        ctx.fillRect(random()*w,random()*h,random()*3+1,random()*1.8+.35);
      }
      function seam(x1,y1,x2,y2) {
        ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
        ctx.strokeStyle='rgba(31,39,40,.36)';ctx.lineWidth=1.8;ctx.stroke();
        ctx.beginPath();ctx.moveTo(x1+1.4,y1+1.4);ctx.lineTo(x2+1.4,y2+1.4);
        ctx.strokeStyle='rgba(204,207,196,.26)';ctx.lineWidth=1.3;ctx.stroke();
      }
      for(let i=1;i<8;i++) seam(i*w/8,0,i*w/8,h);
      for(let i=1;i<4;i++) seam(0,i*h/4,w,i*h/4);
      for(let i=0;i<250;i++) {
        const x=random()*w,y=random()*h;
        ctx.strokeStyle='rgba(35,43,43,.09)';
        ctx.lineWidth=random()*2+.5;
        ctx.beginPath();ctx.moveTo(x,y);
        ctx.bezierCurveTo(x+11,y+1,x+20,y-random()*10,x+random()*42,y-4);
        ctx.stroke();
      }
      if(floor){
        // Faded service lane and grime at the feet of the masonry.
        for(const v of [.25,.89]){
          ctx.fillStyle='rgba(232,201,116,.71)';ctx.fillRect(8,h*v,w-16,3.7);
        }
        const grime=ctx.createLinearGradient(0,0,0,h*.16);
        grime.addColorStop(0,'rgba(20,29,32,.5)');grime.addColorStop(1,'rgba(30,37,37,0)');
        ctx.fillStyle=grime;ctx.fillRect(0,0,w,h*.16);
      }
    });
  }
  const deckMap=concrete(true), baseMap=concrete(false);
  const deckFloor=mat(0xffffff,.22,.66,{map:deckMap,bumpMap:deckMap,bumpScale:.014});
  const yard=mat(0xffffff,.12,.78,{map:baseMap,bumpMap:baseMap,bumpScale:.027});
  const slab=mat(0xb0b2a4,.12,.85);
  const lowerSlab=mat(0x75807a,.15,.79);
  const lettering=(map)=>mat(0xffffff,.23,.53,{map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.12});
  // The chamfered plinth has separate concrete, isolation joint and steel skirt.
  function chassis(halfX,halfZ,midZ,top,depth,chamfer,surface,sides) {
    const pts=[[-halfX+chamfer,-halfZ],[halfX-chamfer,-halfZ],[halfX,-halfZ+chamfer],
      [halfX,halfZ-chamfer],[halfX-chamfer,halfZ],[-halfX+chamfer,halfZ],
      [-halfX,halfZ-chamfer],[-halfX,-halfZ+chamfer]];
    const outline=new T.Shape();
    pts.forEach(([x,z],i)=>i?outline.lineTo(x,-z):outline.moveTo(x,-z));
    outline.closePath();
    const geo=new T.ExtrudeGeometry(outline,{depth:depth-.04,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.024,bevelThickness:.02,curveSegments:1});
    const uv=geo.attributes.uv, pos=geo.attributes.position;
    // End caps use world-planar UVs normalized to one generated slab.
    for(let i=0;i<uv.count;i++) uv.setXY(i,(pos.getX(i)+halfX)/(2*halfX),(pos.getY(i)+halfZ)/(2*halfZ));
    geo.rotateX(-Math.PI/2);
    const mesh=new T.Mesh(geo,[surface,sides]);
    mesh.position.set(0,top-depth+.02,midZ);
    mesh.receiveShadow=true;mesh.castShadow=true;root.add(mesh);
  }
  chassis(14.76,5.77,1,-.24,.52,.5,dark,dark);
  chassis(14.89,5.89,1,-.18,.13,.49,black,black);
  chassis(15,6,1,0,.205,.47,yard,lowerSlab);
  const plaque=lettering(canvasMap(640,108,(ctx,w,h)=>{
    ctx.fillStyle='#2b3638';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#b2b9ae';ctx.fillRect(7,7,w-14,2);ctx.fillRect(7,h-10,w-14,2);
    ctx.fillStyle='#d2d3c1';ctx.font='bold 49px Helvetica, Arial';ctx.fillText('NMW  /  WORKS 04',28,72);
  }));
  shape(plane,plaque,-9.3,-.46,6.777,2.3,.39,1);
  // Castings include bolted inspection panels on every exposed side.
  for(let i=-5;i<=5;i++) {
    const x=i*2.58;
    for(const z of [-4.775,6.775]){
      box(black,x,-.47,z,.027,.44,.024);
      for(const y of [-.6,-.34]) round(zinc,x+.085,y,z,.055,.043,Math.PI/2,0,hex);
    }
  }
  for(const x of [-14.77,14.77]) for(let z=-3.4;z<6;z+=2.08) {
    box(black,x,-.475,z,.018,.44,.024);
    for(const y of [-.6,-.34]) round(zinc,x,y,z+.095,.052,.045,0,Math.PI/2,hex);
  }
  // Lower floor and its damp-proof curb sit inside the industrial foundation.
  box(lowerSlab,0,.075,-.93,21.83,.15,6.38);
  shape(plane,yard,0,.153,-.93,21.8,6.36,1,-Math.PI/2);
  box(slab,0,3.102,-.925,21.8,.19,6.35);
  shape(plane,deckFloor,0,3.201,-.925,21.79,6.35,1,-Math.PI/2);
  // Plate-girder front fascia, with segmented cut sections showing the slab web.
  box(steel,0,2.934,2.13,21.77,.25,.095);
  box(edge,0,3.145,2.255,21.81,.105,.025);
  box(brushed,0,3.06,2.215,21.8,.055,.155);
  box(zinc,0,2.806,2.13,21.82,.044,.18);
  for(let i=0;i<=32;i++){
    const x=-10.83+i*.677;
    box(dark,x,2.935,2.157,.057,.235,.13);
    if(i%2===0) {
      box(edge,x,3.095,2.272,.022,.16,.016);
      for(const y of [2.865,3.013])round(zinc,x,y,2.228,.035,.030,Math.PI/2,0,hex);
    }
  }
  for(const x of [-10.89,10.89]){
    box(steel,x,2.954,-.92,.07,.205,6.32);
    box(zinc,x,2.835,-.92,.17,.035,6.33);
    box(edge,x,3.125,-.92,.031,.142,6.34);
  }
  function column(x,z,bottom,top,size=.18) {
    const h=top-bottom,y=(top+bottom)/2;
    box(steel,x,y,z,.05,h,size);
    for(const zz of [-1,1]) box(steel,x,y,z+zz*size*.48,size,h,.036);
    box(dark,x,bottom+.033,z,size*1.75,.066,size*1.75);
    const s=size*.64;
    for(const xx of [x-s,x+s]) for(const zz of [z-s,z+s])
      round(brushed,xx,bottom+.079,zz,.040,.039,0,0,hex);
  }
  const bays=8;
  for(let i=0;i<=bays;i++){
    const x=-10.76+21.52*i/bays;
    column(x,-3.89,.16,7.1,.235);
    if(i%2===0){
      column(x,2.095,.16,2.91,.195);
      box(steel,x,2.875,-.91,.086,.21,6.18);
      box(brushed,x,2.762,-.91,.182,.036,6.18);
      box(brushed,x,2.997,-.91,.182,.033,6.18);
      // Knee braces at the transverse supports stop above head height.
      for(const sign of [-1,1]) {
        if(Math.abs(x+sign*.65)>10.86)continue;
        bar([x,2.39,2.095],[x+sign*.68,2.807,2.095],.06,.075,steel);
      }
    }
  }
  // Light service-balcony rail. Clear openings line up with both freight lifts.
  for(const [lo,hi] of [[-10.83,-8.49],[-7.00,6.47],[8.04,10.7]]){
    const count=Math.ceil((hi-lo)/1.48);
    for(let i=0;i<=count;i++){
      const x=lo+(hi-lo)*i/count;
      box(steel,x,3.55,2.181,.043,.685,.048);
      box(dark,x,3.226,2.181,.11,.045,.10);
    }
    pipe([lo,3.893,2.181],[hi,3.893,2.181],.025,zinc);
    pipe([lo,3.565,2.181],[hi,3.565,2.181],.014,brushed);
    box(steel,(lo+hi)/2,3.27,2.18,hi-lo,.11,.027);
  }
  for(const x of [-7.75,7.25]){
    box(ochre,x,3.211,2.063,1.48,.014,.263);
    for(let j=-3;j<=3;j++)box(black,x+j*.18,3.222,2.065,.08,.009,.254,0,-.43);
  }
  // Back wall combines insulated panels, a steel-sash clerestory and a lower
  // reinforced-concrete service gallery. The rear face is modeled as well.
  const panels=[0x889592,0x83908d,0x89938f,0x7b8987].map(c=>mat(c,.24,.68));
  const outerPanels=[0x535f5e,0x586461,0x626b65].map(c=>mat(c,.38,.66));
  const clearGlass=[0x789198,0x8b9e9e].map(c=>new T.MeshPhysicalMaterial({
    color:c,metalness:.13,roughness:.17,clearcoat:.5,clearcoatRoughness:.16,
    transparent:true,opacity:.21,depthWrite:false,side:T.DoubleSide
  }));
  // Cut all three skins and their folded ribs before fitting each window. This
  // leaves a true sightline through both levels to the equipment behind them.
  for(let i=0;i<bays;i++){
    const x=-10.76+(i+.5)*2.69, holes=[];
    if([1,3,5].includes(i))holes.push({lo:.687,hi:2.717,w:2.352,cols:3,rows:1});
    if([1,3,4,6].includes(i))holes.push({lo:3.598,hi:5.413,w:2.384,cols:3,rows:1});
    const openClerestory=[0,1,2,3,4,5,6].includes(i);
    if(openClerestory)holes.push({lo:5.57,hi:6.62,w:2.428,cols:5,rows:2});
    function panelSkin(m,xx,z,w,d,bottom,top){
      const l=xx-w*.5,r=xx+w*.5;
      let lastY=bottom;
      for(const {lo,hi,w:opening} of holes){
        const low=Math.max(lo,bottom),high=Math.min(hi,top);
        if(high<=low || r<=x-opening/2 || l>=x+opening/2)continue;
        if(low>lastY)box(m,xx,(low+lastY)/2,z,w,low-lastY,d);
        const left=x-opening*.5, right=x+opening*.5;
        if(l<left)box(m,(l+left)/2,(low+high)/2,z,left-l,high-low,d);
        if(r>right)box(m,(r+right)/2,(low+high)/2,z,r-right,high-low,d);
        lastY=high;
      }
      if(top>lastY)box(m,xx,(top+lastY)/2,z,w,top-lastY,d);
    }
    panelSkin(dark,x,-4.055,2.694,.15,.175,7.105);
    panelSkin(panels[i%4],x,-3.958,2.59,.055,.205,2.835);
    panelSkin(panels[(i+1)%4],x,-3.958,2.57,.073,3.27,5.45);
    box(panels[i%4],x,6.92,-3.963,2.59,.40,.065);
    for(let c=-5;c<=5;c++){
      panelSkin(panels[i%4],x+c*.225,-3.91,.026,.037,3.285,5.445);
      panelSkin(outerPanels[i%3],x+c*.225,-4.153,.04,.046,.315,7.005);
    }
    panelSkin(outerPanels[i%3],x,-4.139,2.645,.03,.265,7.095);
    if(!openClerestory){
      box(dark,x,6.085,-3.906,2.54,1.185,.095);
      box(dark,x,6.085,-4.19,2.54,1.185,.035);
      for(let c=0;c<5;c++) for(let r=0;r<2;r++){
        const xx=x+(c-2)*.487,yy=5.815+r*.538;
        const g=glazing[Math.floor(random()*glazing.length)];
        box(g,xx,yy,-3.843,.46,.504,.027);
        box(g,xx,yy,-4.215,.46,.504,.022);
      }
    }
    for(const {lo,hi,w,cols,rows} of holes){
      const mid=(lo+hi)/2,height=hi-lo,edgeY=.054;
      for(const u of [-1,1]){
        box(steel,x+u*w*.5,mid,-4.057,.071,height+.09,.308);
        box(steel,x,mid+u*height*.5,-4.057,w+.12,.079,.312);
      }
      box(brushed,x,lo-.016,-4.189,w+.166,edgeY,.153);
      box(black,x,hi-.031,-4.201,w,.024,.031);
      for(let c=1;c<cols;c++)box(steel,x-w*.5+w*c/cols,mid,-4.074,.034,height,.115);
      const transom=rows===2?mid:hi-.303;
      box(steel,x,transom,-4.079,w,.032,.103);
      for(let c=0;c<cols;c++){
        const xx=x-w*.5+w*(c+.5)/cols;
        shape(plane,clearGlass[(i+c)%2],xx,mid,-4.071,w/cols-.025,height-.046,1);
      }
      if(rows===1){
        for(const u of [-1,1])box(zinc,x+u*(w/2-.14),lo+.073,-4.199,.077,.04,.028);
      }
    }
    box(zinc,x,5.475,-3.863,2.67,.061,.186);
    box(steel,x,6.697,-3.895,2.65,.08,.152);
    // Lightweight roof outrigger and a rear-only strip of standing-seam roofing.
    const left=x-1.345;
    bar([left,6.87,-4.07],[left,7.10,-2.86],.09,.085,steel);
    bar([left,6.71,-3.955],[left,7.035,-3.10],.048,.065,brushed);
    box(steel,x,7.04,-3.59,2.72,.072,1.13,-.04);
    for(let c=0;c<7;c++)box(brushed,left+.10+c*.389,7.091,-3.6,.024,.035,1.15,-.04);
    bar([left,6.79,-3.02],[left+1.345,7.016,-3.02],.043,.043,brushed);
    bar([left+1.345,7.016,-3.02],[left+2.69,6.79,-3.02],.043,.043,brushed);
    // Through-wall steel cable supports and below-deck service channels.
    box(dark,x,2.636,-3.09,.14,.15,1.6);
    box(dark,x,4.91,-3.748,.075,.102,.51);
    box(brushed,x,4.93,-3.57,.238,.03,.09);
  }
  for(const [yy,zz,w,h] of [[6.78,-3.02,.064,.068],[7.035,-3.02,.081,.07],
    [7.094,-4.04,.13,.065],[5.42,-3.86,.112,.073],[3.27,-3.885,.11,.081]]){
    box(steel,0,yy,zz,21.76,h,w);
  }
  // Two high-visibility signs are part of the building, painted on enamel.
  const brand=lettering(canvasMap(1184,248,(c,w,h)=>{
    c.fillStyle='#293639';c.fillRect(0,0,w,h);
    c.strokeStyle='#8d9a97';c.lineWidth=3;c.strokeRect(8,8,w-16,h-16);
    c.fillStyle='#d4ad55';
    for(let i=0;i<3;i++){
      c.beginPath();c.moveTo(53+i*34,50);c.lineTo(75+i*34,50);
      c.lineTo(43+i*34,143);c.lineTo(21+i*34,143);c.closePath();c.fill();
    }
    c.fillStyle='#e0e1d1';c.font='bold 151px Helvetica,Arial';
    c.fillText('NIGHTSHIFT',173,153);
    c.font='bold 34px Helvetica,Arial';c.fillStyle='#acb9b2';
    c.fillText('M O T O R   W O R K S',178,208);
    c.textAlign='right';c.font='bold 32px monospace';c.fillStyle='#d4ad55';
    c.fillText('NW / 04',w-55,h-48);
    for(let i=0;i<660;i++){
      c.fillStyle=i%2?'rgba(37,44,45,.23)':'rgba(202,208,203,.19)';
      c.fillRect(random()*w,random()*h,1+random()*5,1+random()*1.5);
    }
  }));
  const signX=-4.82,signY=7.81,signZ=-3.57;
  brand.emissiveIntensity=.75;
  box(dark,signX,signY,signZ,5.43,1.14,.11);
  shape(plane,brand,signX,signY,signZ+.056,5.37,1.09,1);
  for(const dx of [-2.45,0,2.45]){
    const x=signX+dx;
    box(steel,x,7.47,signZ-.10,.097,.89,.095);
    box(brushed,x,7.119,signZ-.16,.27,.043,.29);
    bar([x,7.128,-4.014],[x,7.84,signZ-.104],.051,.051,steel);
    for(const yy of [-.458,.458])
      round(brushed,x,signY+yy,signZ+.074,.046,.029,Math.PI/2,0,hex);
  }
  // Fire service, pneumatics and process-water lines: pipe flats mount on saddles.
  for (const [y,z,diam,m] of [[4.91,-3.61,.092,brickRed],[4.72,-3.66,.078,brushed],
    [3.77,-3.75,.06,ochre],[2.56,-3.16,.14,brushed],[2.37,-3.37,.115,steel],
    [2.57,-3.52,.085,brickRed]]) {
    pipe([-10.73,y,z],[10.71,y,z],diam/2,m);
    for(let x=-10.44;x<=10.5;x+=1.32)
      round(zinc,x,y,z,diam+.027,.054,0,Math.PI/2,flange);
    for(let x=-9.2;x<11;x+=5.38){
      round(dark,x,y,z,diam+.067,.046,0,Math.PI/2,flange);
      round(brushed,x+.057,y,z,diam+.063,.04,0,Math.PI/2,flange);
    }
  }
  for(const x of [-10.37,-1.22,4.14,10.34]){
    pipe([x,.31,-3.71],[x,4.91,-3.71],.043,brickRed);
    for(const y of [.7,1.88,3.43,4.63])round(zinc,x,y,-3.71,.113,.051);
    pipe([x,1.32,-3.71],[x,1.32,-3.52],.042,brushed);
    // Reuse one torus geometry for all four valve wheels.
    shape(wheelGeom(),brickRed,x,1.32,-3.51,1,1,1);
    for(let i=0;i<3;i++){
      const a=i*Math.PI/3;
      bar([x-.11*Math.cos(a),1.32-.11*Math.sin(a),-3.515],
          [x+.11*Math.cos(a),1.32+.11*Math.sin(a),-3.515],.012,.015,brickRed);
    }
  }
  function wheelGeom(){
    return wheelGeom.geo || (wheelGeom.geo=new T.TorusGeometry(.115,.016,6,12));
  }
  // Linear fixtures have an extruded aluminum body and two separate tubes.
  const strip=(x,y,z,length,col=tubeLight)=>{
    box(dark,x,y+.045,z,length+.083,.09,.149);
    for(const dz of [-.035,.035])
      box(col,x,y-.008,z+dz,length,.027,.032);
    for(const u of [-1,1])box(brushed,x+u*(length/2+.003),y+.02,z,.044,.072,.151);
  };
  for(let x=-9.47;x<10;x+=2.69) {
    strip(x,2.696,.91,1.89);
    strip(x,6.727,-3.12,1.74);
    box(steel,x-.53,2.802,.91,.034,.198,.047);
    box(steel,x+.53,2.802,.91,.034,.198,.047);
  }
  // The surviving middle truss shows the original depth of the hall. Its
  // cut ends show both flanges, the central web and the lighter sawn faces.
  const crossX=.03;
  bar([crossX,7.09,-3.93],[crossX,7.46,-.69],.123,.092,steel);
  box(steel,crossX,6.85,-2.311,.112,.077,3.24);
  for(let i=0;i<6;i++){
    const za=-3.93+i*.54,zb=za+.54;
    const t1=7.09+i*.37/6,t2=t1+.37/6;
    const ya=i%2===0?6.85:t1, yb=i%2===0?t2:6.85;
    bar([crossX,ya,za],[crossX,yb,zb],.055,.058,brushed);
    box(steel,crossX,t1,za,.162,.13,.078);
    round(zinc,crossX+.090,t1,za,.035,.03,0,Math.PI/2,hex);
  }
  for(const y of [6.85,7.46])box(edge,crossX,y,-.678,.125,.081,.018);
  // Spun-metal high bays have thick rolled rims, ribbed drivers and a lightly
  // prismatic lens. Directed lights end above the warehouse ceiling.
  const shadeMetal=mat(0x526465,.63,.39);
  shadeMetal.side=T.DoubleSide;
  const shadeProfile=[[.059,.27],[.092,.25],[.099,.213],[.127,.183],[.208,.146],
    [.275,.102],[.331,.047],[.354,.012],[.357,0],[.349,-.009],[.341,-.007]];
  const shadeGeo=new T.LatheGeometry(shadeProfile.map(([x,y])=>new T.Vector2(x,y)),28);
  const rolledLip=new T.TorusGeometry(.348,.012,6,32);
  const lens=emitter(0xdcefee,2.65);
  const diffuser=new T.LatheGeometry([[.025,-.109],[.164,-.095],[.248,-.073],
    [.298,-.044],[.322,-.010]].map(([x,y])=>new T.Vector2(x,y)),28);
  for(const [x,z,aim] of [[-8.07,-1.31,-7.8],[crossX,-.8,-1.05],[8.07,-1.29,7.25]]){
    const y=6.37;
    if(x!==crossX){
      box(steel,x,7.076,(z-3.82)/2,.099,.103,z+3.82);
      bar([x,6.76,-3.83],[x,7.029,z-.43],.041,.047,steel);
      box(dark,x,6.915,-3.835,.213,.408,.094);
    }
    pipe([x,y+.354,z],[x,x===crossX?6.85:7.08,z],.017,rubber);
    round(black,x,y+.300,z,.147,.101);
    for(let i=0;i<4;i++)round(brushed,x,y+.259+i*.03,z,.162,.013);
    shape(shadeGeo,shadeMetal,x,y,z,1,1,1);
    shape(rolledLip,brushed,x,y-.002,z,1,1,1,Math.PI/2);
    shape(diffuser,lens,x,y,z,1,1,1);
    round(lens,x,y-.106,z,.067,.008,0,0,flange);
    for(let j=0;j<3;j++){
      const angle=j*Math.PI*2/3;
      bar([x+.337*Math.cos(angle),y-.008,z+.337*Math.sin(angle)],
        [x+.22*Math.cos(angle),y-.086,z+.22*Math.sin(angle)],.013,.015,brushed);
    }
    const lamp=new T.SpotLight(0xd8edff,23,4.48,.68,.73,2);
    lamp.position.set(x,y-.035,z);
    lamp.target.position.set(aim,3.24,.025);
    root.add(lamp,lamp.target);
  }
  // Hanging armored cable loops are caught by cable-tray rungs in the gallery.
  for(const [y,z] of [[2.63,-.98],[5.19,-3.51]]){
    for(const zz of [z-.115,z+.115])box(brushed,0,y,zz,21.33,.075,.032);
    for(let x=-10.55;x<10.7;x+=.31)box(steel,x,y-.028,z,.035,.039,.225);
    for(let k=0;k<3;k++)pipe([-10.65,y+.021,z-.057+k*.052],[10.65,y+.021,z-.057+k*.052],.019,rubber);
  }
  for(const x of [-8.48,-2.89,5.57]){
    const a=[x,5.2,-3.49], b=[x+.72,5.2,-3.49];
    const curve=new T.CatmullRomCurve3([new T.Vector3(...a),new T.Vector3(x+.19,4.8,-3.43),
      new T.Vector3(x+.49,4.68,-3.47),new T.Vector3(...b)]);
    const pts=curve.getPoints(9);
    for(let i=0;i<pts.length-1;i++)pipe(pts[i].toArray(),pts[i+1].toArray(),.019,rubber);
  }
  // Right-side shutter portal: a pocketed roller overhead preserves vehicle headroom.
  const gx=10.74, doorZ=.01, bottom=3.20, lintel=5.24, opening=1.93;
  for(const zz of [doorZ-opening/2-.075, doorZ+opening/2+.075]){
    column(gx,zz,bottom,lintel,.16);
    box(zinc,gx+.065,4.19,zz,.052,1.91,.064);
    for(let j=0;j<4;j++)box(j%2?black:ochre,gx,3.32+j*.153,zz,.188,.145,.199);
    box(dark,gx+.07,lintel-.12,zz,.12,.41,.24);
  }
  box(steel,gx,lintel,doorZ,.37,.31,2.38);
  box(brushed,gx,lintel+.106,doorZ,.408,.071,2.45);
  for(let j=0;j<3;j++)
    box(zinc,gx-.045,lintel-.205-j*.041,doorZ,.188,.034,1.941);
  box(dark,gx,5.00,doorZ+1.15,.245,.4,.103);
  round(green,gx,5.191,doorZ+1.15,.124,.102);
  const exitSign=lettering(canvasMap(640,78,(c,w,h)=>{
    c.fillStyle='#baa758';c.fillRect(0,0,w,h);
    c.fillStyle='#302e25';c.font='bold 51px Helvetica,Arial';c.textAlign='center';
    c.fillText('LINE EXIT   /   04',w/2,57);
  }));
  shape(plane,exitSign,gx+.188,lintel+.003,doorZ,1.67,.204,1,0,Math.PI/2);
  shape(plane,exitSign,gx-.188,lintel+.003,doorZ,1.67,.204,1,0,-Math.PI/2);
  // Rear personnel entrance is offset from the condensers. A shielded lamp
  // washes the threshold and the narrow apron immediately outside it.
  const doorX=-3.86,doorY=.952;
  box(dark,doorX,doorY,-4.196,1.046,1.802,.099);
  box(steel,doorX,.948,-4.251,.894,1.694,.042);
  box(brushed,doorX,.316,-4.278,.84,.327,.016);
  box(dark,doorX,.127,-4.326,1.045,.069,.248);
  box(black,doorX,1.282,-4.287,.364,.377,.027);
  box(glazing[1],doorX,1.282,-4.308,.306,.314,.017);
  box(brushed,doorX+.304,.895,-4.30,.041,.172,.026);
  box(brushed,doorX+.262,.913,-4.332,.113,.027,.047);
  for(const y of [.491,1.43])round(brushed,doorX-.423,y,-4.283,.030,.125);
  // A physical canopy, wire guard and opaque back prevent a floating light disc.
  box(dark,doorX,2.16,-4.211,.309,.203,.087);
  box(brushed,doorX,2.176,-4.371,.077,.069,.278);
  box(dark,doorX,2.144,-4.499,.381,.103,.239);
  const wallLens=emitter(0xffe7b5,2.14);
  box(wallLens,doorX,2.071,-4.506,.303,.071,.171);
  for(const dx of [-.105,0,.105])box(brushed,doorX+dx,2.066,-4.589,.014,.077,.016);
  const doorLamp=new T.SpotLight(0xffd6a0,12.6,3.1,.83,.68,2);
  doorLamp.position.set(doorX,2.045,-4.526);
  doorLamp.target.position.set(doorX,.537,-4.293);
  root.add(doorLamp,doorLamp.target);
  // Duct risers, access ladder and outside compressor units give the orbiting
  // camera an industrial rear elevation with a different silhouette.
  for(const x of [7.80,8.45]){
    pipe([x,.22,-4.49],[x,7.48,-4.49],.128,brushed);
    for(let y=.62;y<7.4;y+=.81) {
      round(zinc,x,y,-4.49,.284,.052);
      if(y<7.0)box(steel,x,y,-4.32,.112,.067,.29);
    }
    round(dark,x,7.51,-4.49,.31,.1);
    round(zinc,x,7.596,-4.49,.385,.073);
    round(black,x,7.635,-4.49,.232,.013);
  }
  for(const x of [-9.56,-9.08])pipe([x,.22,-4.495],[x,7.37,-4.495],.025,zinc);
  for(let y=.34;y<7.35;y+=.234) pipe([-9.56,y,-4.495],[-9.08,y,-4.495],.019,brushed);
  for(let y=1.18;y<7.2;y+=1.01)for(const x of [-9.56,-9.08])
    pipe([x,y,-4.22],[x,y,-4.49],.025,steel);
  const ventFan=new T.RingGeometry(.22,.27,24);
  for(const x of [-6.7,-5.1,.55,2.16]){
    box(dark,x,.19,-4.514,1.45,.22,.71);
    box(putty,x,.829,-4.46,1.34,1.1,.56);
    box(brushed,x,1.4,-4.46,1.38,.067,.598);
    box(dark,x,.869,-4.753,1.21,.87,.028);
    shape(ventFan,brushed,x,.881,-4.773,1,1,1,0,Math.PI);
    for(let j=0;j<13;j++)box(brushed,x,.487+j*.064,-4.786,1.115,.024,.026,-.24);
    for(const y of [.47,1.27])for(const dx of [-.58,.58])
      round(zinc,x+dx,y,-4.777,.043,.034,Math.PI/2,0,hex);
  }
  // A short wing wall terminates the rear service aisle at each end; it keeps
  // the sliced end walls recognizable without hiding either conveyor.
  for(const x of [-10.78,10.78]) {
    const sign=Math.sign(x);
    box(panels[1],x,4.38,-3.53,.135,2.35,.87);
    box(steel,x,5.607,-3.53,.164,.109,.91);
    column(x,-3.081,3.2,5.62,.144);
    box(edge,x+sign*.08,4.404,-3.084,.035,2.389,.079);
    for(let j=0;j<10;j++)box(brushed,x+sign*.077,3.32+j*.225,-3.515,.019,.023,.76);
  }
  // The sliced gable at the transfer end provides the original roof profile.
  // Only its frame survives forward of the clerestory, exposing the workcell.
  const lx=-10.76;
  bar([lx,7.03,-3.63],[lx,7.39,-.89],.112,.102,steel);
  bar([lx,7.39,-.89],[lx,7.03,1.78],.112,.102,steel);
  bar([lx,6.79,-3.63],[lx,6.79,1.79],.077,.070,brushed);
  const nodes=[[-3.63,7.03],[-2.94,6.79],[-2.25,7.21],[-1.57,6.79],
    [-.89,7.39],[-.22,6.79],[.45,7.21],[1.11,6.79],[1.78,7.03]];
  for(let i=1;i<nodes.length;i++) {
    bar([lx,nodes[i-1][1],nodes[i-1][0]],[lx,nodes[i][1],nodes[i][0]],.049,.044,brushed);
  }
  column(lx,1.79,3.20,7.05,.154);
  box(edge,lx,7.061,1.79,.164,.035,.167);
  bar([lx,6.29,1.79],[lx,6.79,1.20],.067,.075,steel);
  for(const x of [-10.47,-10.18]){
    bar([x,7.085,-3.53],[x,7.432,-.89],.038,.03,zinc);
  }
  box(steel,-10.48,7.236,-2.26,.585,.045,2.75,-.129);
  // At the delivery end, the roller door shares a lintel with the side wall.
  // A bank of tall wired-glass windows retains the view through the elevation.
  const end=10.745;
  box(putty,end,3.60,-2.03,.14,.79,2.01);
  box(dark,end,4.63,-2.03,.125,1.27,2.04);
  for(let j=0;j<4;j++) for(let k=0;k<2;k++) {
    const yy=4.288+k*.64, zz=-2.80+j*.511;
    box(glazing[(j+k)%glazing.length],end+.072,yy,zz,.019,.587,.459);
    box(glazing[(j+k+1)%glazing.length],end-.072,yy,zz,.019,.587,.459);
  }
  box(brushed,end,3.997,-2.033,.22,.049,2.04);
  box(steel,end,5.359,-1.50,.254,.192,5.15);
  box(zinc,end,5.486,-1.50,.318,.052,5.20);
  box(steel,end-.16,5.507,-1.50,.78,.037,5.18);
  for(let j=0;j<10;j++)box(zinc,end-.16,5.544,-3.94+.53*j,.77,.026,.031);
  for(const zz of [-2.8,-1.9,-1.13]){
    box(brushed,end+.083,3.57,zz,.02,.66,.021);
  }
  for(const zz of [-.98,1.06]){
    box(dark,end+.20,4.68,zz,.09,.217,.123);
    box(ochre,end+.254,4.69,zz,.027,.177,.086);
    box(black,end+.274,4.72,zz,.021,.07,.058);
  }
  // Older masonry survives where the corrugated shell was extended. Every
  // stretcher is individually offset so the exposed section retains its bond.
  const mortar=mat(0x635e52,.025,.95);
  const claySurface=canvasMap(128,64,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h);
    for(let j=0;j<w*h;j++){
      const v=Math.floor(211+random()*43);
      img.data[j*4]=v;img.data[j*4+1]=v-3;img.data[j*4+2]=v-6;img.data[j*4+3]=255;
    }
    ctx.putImageData(img,0,0);
    for(let k=0;k<270;k++){
      ctx.fillStyle=k%3?'rgba(84,72,63,.20)':'rgba(241,221,191,.36)';
      ctx.fillRect(random()*w,random()*h,random()*4+.6,random()*2+.4);
    }
  });
  const clay=[0x895e4d,0x8e6954,0x765340,0x694f43,0x986e54].map(color=>
    mat(color,.015,.93,{map:claySurface,bumpMap:claySurface,bumpScale:.004}));
  function masonry(x,z,bottom,height,width,depth,side=false) {
    const rows=Math.max(1,Math.round(height/.09)), pitch=height/rows;
    const brickPitch=.249;
    if(side)box(mortar,x,bottom+height/2,z,depth-.018,height,width-.014);
    else box(mortar,x,bottom+height/2,z,width-.014,height,depth-.018);
    for(let row=0;row<rows;row++) {
      const start=-width/2-(row%2)*brickPitch*.5;
      for(let cursor=start;cursor<width/2;cursor+=brickPitch){
        const lo=Math.max(cursor,-width/2),hi=Math.min(cursor+brickPitch,width/2);
        const len=hi-lo-.009;
        if(len<.034)continue;
        const shade=clay[Math.min(4,Math.floor(random()*5))];
        const d=depth+(random()-.5)*.009;
        const u=(lo+hi)/2,y=bottom+(row+.5)*pitch;
        if(side)box(shade,x,y,z+u,d,pitch-.007,len);
        else box(shade,x+u,y,z,len,pitch-.007,d);
      }
    }
  }
  for(const [x,w,h] of [[-10.60,.41,7.01],[-5.39,.54,7.0],[2.70,.48,7.0],[10.61,.41,7.01]]){
    masonry(x,-3.812,.16,h,w,.174);
    box(edge,x,7.19,-3.812,w+.048,.055,.245);
    box(lowerSlab,x,.25,-3.8,w+.115,.195,.292);
  }
  for(const x of [-9.39,4.04]){
    masonry(x,-3.862,3.22,2.188,2.42,.151);
    box(brushed,x,5.421,-3.845,2.48,.039,.202);
  }
  masonry(-10.765,-3.552,3.225,3.78,1.04,.267,true);
  masonry(10.765,-3.054,3.225,.749,2.91,.231,true);
  masonry(10.765,-3.58,3.975,1.392,.932,.231,true);
  masonry(10.759,-1.18,3.225,2.09,.30,.252,true);
  // Short stepped returns preserve exposed header ends at the left saw cut.
  for(let i=0;i<3;i++)
    masonry(-10.765,-2.975+.092*i,3.225,.45-i*.135,.178,.265,true);
  for(const x of [-5.38,2.69]){
    masonry(x,-4.212,.175,6.86,.509,.14);
    box(brushed,x,7.075,-4.221,.57,.091,.22);
  }
  for(const {geometry,material,matrices} of batches.values()){
    const mesh = new T.InstancedMesh(geometry,material,matrices.length);
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
    mesh.receiveShadow=true;
    mesh.castShadow=!material.transparent && material!==tubeLight && material!==green && geometry!==plane;
    mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();
    root.add(mesh);
  }
}
