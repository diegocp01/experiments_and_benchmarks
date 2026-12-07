// The desk, nautical instruments, and chart are made from geometry and engraving.
export function createDesk(T, scene) {
  const workshop = new T.Group();
  workshop.name = 'Captain’s night watch';
  scene.add(workshop);
  const pi = Math.PI, tau = 2 * pi;
  let state = 17291;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  const range = (a,b) => a + (b-a)*random();
  const mat = (color, roughness=0.7, other={}) => new T.MeshStandardMaterial({color,roughness,...other});
  const makeCanvas = (w,h) => { const c = document.createElement('canvas'); c.width=w; c.height=h; return [c,c.getContext('2d')]; };
  function tex(canvas, color=true) {
    const t = new T.CanvasTexture(canvas);
    if (color) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  function mesh(geo,material,parent=workshop,x=0,y=0,z=0) {
    const m = new T.Mesh(geo,material);
    m.position.set(x,y,z);
    m.receiveShadow=true; m.castShadow=true;
    parent.add(m); return m;
  }
  const box = (w,h,d,m,p,x,y,z) => mesh(new T.BoxGeometry(w,h,d),m,p,x,y,z);
  const cyl = (rt,rb,h,m,p,x,y,z,n=48) => mesh(new T.CylinderGeometry(rt,rb,h,n),m,p,x,y,z);
  function ring(r,tube,m,p,x,y,z) {
    const a=mesh(new T.TorusGeometry(r,tube,10,72),m,p,x,y,z);
    a.rotation.x=pi/2; return a;
  }
  function turned(profile,m,p,x=0,y=0,z=0) {
    return mesh(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),72),m,p,x,y,z);
  }
  function rounded(w,d,r) {
    const s = new T.Shape(), a=w/2-r,b=d/2-r;
    s.moveTo(-a,-d/2); s.lineTo(a,-d/2); s.quadraticCurveTo(w/2,-d/2,w/2,-b);
    s.lineTo(w/2,b); s.quadraticCurveTo(w/2,d/2,a,d/2); s.lineTo(-a,d/2);
    s.quadraticCurveTo(-w/2,d/2,-w/2,b); s.lineTo(-w/2,-b); s.quadraticCurveTo(-w/2,-d/2,-a,-d/2);
    return s;
  }
  function slab(w,d,h,r,m,p,x,y,z,bevel=.03) {
    const g = new T.ExtrudeGeometry(rounded(w,d,r),{depth:h,bevelEnabled:true,bevelSegments:3,steps:1,
      bevelThickness:bevel,bevelSize:bevel,curveSegments:8});
    g.rotateX(-pi/2); woodUV(g,w,h,d);
    return mesh(g,m,p,x,y,z);
  }
  function woodUV(geo,w,h,d) {
    const uv=geo.attributes.uv,position=geo.attributes.position,normal=geo.attributes.normal;
    for(let i=0;i<uv.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      if(Math.abs(normal.getY(i))>.57) uv.setXY(i,x/w+.5,z/d+.5);
      else uv.setXY(i,Math.abs(normal.getX(i))>.7?z/d+.5:x/w+.5,.48+y/(h*7));
    }
    uv.needsUpdate=true;
  }
  // Low- and high-frequency growth lines are phase-warped around scattered timber eyes.
  const noise = new Float32Array(256*256);
  for (let i=0;i<noise.length;i++) noise[i]=random();
  function field(x,y) {
    const i=Math.floor(x),j=Math.floor(y);
    let a=x-i,b=y-j; a=a*a*(3-2*a); b=b*b*(3-2*b);
    const k=((j&255)<<8)+(i&255), l=((j&255)<<8)+((i+1)&255);
    const c=noise[k]*(1-a)+noise[l]*a, d=noise[(k+256)&65535]*(1-a)+noise[(l+256)&65535]*a;
    return c*(1-b)+d*b;
  }
  function timber(w,h,boards) {
    const [c,g]=makeCanvas(w,h),[bump,bg]=makeCanvas(w,h),[rough,rg]=makeCanvas(w,h);
    const img=g.createImageData(w,h), rel=bg.createImageData(w,h), abras=rg.createImageData(w,h);
    const bh=h/boards;
    const knots=Array.from({length:boards},()=>[range(-.35,1.25)*w,range(.16,.83),range(.48,.99)]);
    for(let y=0;y<h;y++){
      const board=Math.floor(y/bh), yy=y%bh, [kx,ky,ka]=knots[board];
      for(let x=0;x<w;x++){
        const lane=board*13.6, fx=x/w, fy=yy/bh;
        const wave=field(3.7*fx,1.7*fy+lane)*.16+field(11*fx,3*fy+lane)*.034;
        const dx=(x-kx)/(w*.17),dy=(fy-ky)*3;
        const sw=dy*Math.exp(-2.5*dx*dx-1.4*dy*dy)*ka;
        const u=(fy+wave+sw)*bh;
        const band=field(x*.0041+lane,u*.074+lane);
        const grain=field(x*.016+lane,u*.78+lane);
        const pores=Math.pow(Math.max(0,field(x*.07,u*1.1)-.54)*2.2,2);
        const ringLine=(1+Math.sin(u*.62+.65*field(fx*24,lane+fy)*2))/2;
        const joint = boards===1? 1 : Math.min(1,.40+Math.min(yy,bh-yy)/2.2);
        const sheen= (.66+.48*band+.24*(grain-.5)+.072*ringLine-.54*pores+
          .035*(random()-.5))*(.94+.105*Math.sin(board*39.67+.4))*joint;
        const p=4*(y*w+x);
        img.data[p]= (boards===1?86:84)*sheen; img.data[p+1]=(boards===1?53:59)*sheen;
        img.data[p+2]=(boards===1?34:44)*sheen; img.data[p+3]=255;
        const relief=(130+55*grain+20*ringLine-125*pores)*joint;
        rel.data[p]=rel.data[p+1]=rel.data[p+2]=relief; rel.data[p+3]=255;
        abras.data[p]=abras.data[p+1]=abras.data[p+2]=139+49*band+21*(grain-.5)+68*pores+23*field(x*.019,y*.026);
        abras.data[p+3]=255;
      }
    }
    g.putImageData(img,0,0); bg.putImageData(rel,0,0);rg.putImageData(abras,0,0);
    if(boards>1) for(let i=0;i<boards;i++){
      const jx=Math.round(w*(.14+.74*((.31+i*.618033)%1))),by=i*bh;
      g.fillStyle='rgba(20,16,12,.48)';g.fillRect(jx,by+1,1.8,bh-2);
      g.fillStyle='rgba(221,183,137,.15)';g.fillRect(jx+2,by+2,1.1,bh-4);
      for(const dx of [-7,7])for(const dy of [.18,.82]){
        g.fillStyle='rgba(48,31,22,.55)';g.beginPath();g.ellipse(jx+dx,by+bh*dy,2.7,2.4,.2,0,tau);g.fill();
      }
    }
    for(let j=0;j<w*.045;j++){
      const xx=range(0,w),yy=range(0,h),le=range(3,24),end=range(-9,9);
      g.lineWidth=range(.38,1.1);g.strokeStyle='rgba(185,163,133,.25)';
      g.beginPath();g.moveTo(xx,yy);g.quadraticCurveTo(xx+le*.55,yy+end*.2,xx+le,yy+end);g.stroke();
    }
    for(let i=0;i<w*.9;i++){
      const x=range(0,w),y=range(0,h),len=range(2,28);
      g.lineWidth=range(.25,.7); g.strokeStyle=random()>.4?'rgba(241,197,144,.15)':'rgba(10,4,1,.19)';
      g.beginPath();g.moveTo(x,y);g.lineTo(x+len,y+range(-1.7,1.7));g.stroke();
    }
    return {map:tex(c),bumpMap:tex(bump,false),roughnessMap:tex(rough,false)};
  }
  const walnut=timber(1536,896,12), rosewood=timber(640,320,1);
  const deskmat=mat(0xffffff,.79,{...walnut,bumpScale:.034,metalness:.018});
  const carved=mat(0xffffff,.68,{...rosewood,bumpScale:.016,metalness:.018});
  const darkwood=mat(0x39251d,.56);
  const [patinaC,pc]=makeCanvas(256,256),patinaImg=pc.createImageData(256,256);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const q=(x+256*y)*4,n=field(x*.055+3,y*.055+7),m=field(x*.016+5,y*.032+1),v=.68+.24*m+.085*n+.055*random();
    patinaImg.data[q]=249*v;patinaImg.data[q+1]=242*v;patinaImg.data[q+2]=226*v;patinaImg.data[q+3]=255;
  }
  pc.putImageData(patinaImg,0,0);
  const brass=mat(0xba9966,.37,{metalness:.77,map:tex(patinaC)});
  const polished=mat(0xc9a05d,.24,{metalness:.78});
  const oldBrass=mat(0x79623d,.53,{metalness:.67});
  const blackMetal=mat(0x302d29,.37,{metalness:.66});
  box(23,.53,14,darkwood,workshop,0,-.29,0);
  const table=mesh(new T.PlaneGeometry(23,14),deskmat,workshop,0,0,0); table.rotation.x=-pi/2; table.castShadow=false;
  box(22.5,.64,13.55,carved,workshop,0,-.75,0);
  // The desk remains a solid piece of furniture in wider orbit views.
  for(const x of [-10.54,10.54])for(const z of [-6.17,6.17]){
    box(.65,.67,.65,darkwood,workshop,x,-1.22,z);
    turned([[.16,-4.48],[.225,-4.41],[.196,-4.22],[.157,-4.07],[.167,-3.94],
      [.189,-3.89],[.17,-3.79],[.265,-2.14],[.312,-2.03],[.307,-1.95],
      [.233,-1.89],[.236,-1.80],[.295,-1.76],[.313,-1.57],[.274,-1.50]],darkwood,workshop,x,0,z);
  }
  const iron=mat(0x625039,.55,{metalness:.57});
  for(const x of [-7,-2.34,2.34,7]){
    slab(.51,.16,.043,.06,oldBrass,workshop,x,-.83,6.81,.009).rotation.x=pi/2;
    const drawer=box(4.60,.48,.085,darkwood,workshop,x,-.77,6.81);
    const pull=ring(.107,.022,iron,workshop,x,-.78,6.893);pull.rotation.x=.28;
  }
  const [shadowC,sh]=makeCanvas(128,128);
  const shadowGrad=sh.createRadialGradient(64,64,0,64,64,64);
  shadowGrad.addColorStop(0,'rgba(17,10,7,.85)');shadowGrad.addColorStop(.52,'rgba(17,10,7,.48)');
  shadowGrad.addColorStop(1,'rgba(17,10,7,0)');sh.fillStyle=shadowGrad;sh.fillRect(0,0,128,128);
  const shadowT=tex(shadowC);
  function contact(x,z,w,d,alpha=1,y=.006) {
    const obj=mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shadowT,transparent:true,opacity:alpha,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),workshop,x,y,z);
    obj.rotation.x=-pi/2;obj.castShadow=obj.receiveShadow=false;
  }
  contact(-.4,0,8.1,3.9,.94);
  // The cradle is a pair of concave carved cheeks, lined with thin brass at the contact arc.
  const stand=new T.Group();workshop.add(stand);
  slab(6.55,2.13,.10,.18,carved,stand,-.33,.045,0,.035);
  slab(6.37,2.00,.045,.15,oldBrass,stand,-.33,.155,0,.012);
  slab(6.30,1.97,.105,.13,carved,stand,-.33,.195,0,.028);
  const maple=mat(0xa9895d,.57), ebony=mat(0x27241f,.49);
  function inlay(width,depth,r,thickness,material,y) {
    const shape=rounded(width,depth,r);
    const inner=rounded(width-thickness*2,depth-thickness*2,r-thickness);
    shape.holes.push(new T.Path(inner.getPoints(10)));
    const g=new T.ShapeGeometry(shape,16);g.rotateX(-pi/2);
    const veneer=mesh(g,material,stand,-.33,y,0);veneer.castShadow=false;
  }
  inlay(6.16,1.84,.115,.028,ebony,.3291);
  inlay(6.12,1.80,.095,.012,maple,.3296);
  inlay(6.02,1.70,.09,.010,maple,.3300);
  const pinMat=mat(0xb59a71,.47,{metalness:.55});
  for(const x of [-3.21,2.55])for(const z of [-.69,.69]) {
    const pin=new T.Group();stand.add(pin);pin.position.set(x,.3303,z);
    const star=new T.Shape();
    for(let i=0;i<8;i++){
      const ang=pi/4*i, r=i%2?.027:.114;
      const a=r*Math.cos(ang),b=r*Math.sin(ang);
      if(i)star.lineTo(a,b);else star.moveTo(a,b);
    }
    star.closePath();const inlaid=new T.ShapeGeometry(star);inlaid.rotateX(-pi/2);mesh(inlaid,pinMat,pin);
  }
  const contactY=z=>2.67-Math.sqrt(1.722*1.722-z*z);
  function cheek(x) {
    const s=new T.Shape(); s.moveTo(-1.21,contactY(-1.21));
    for(let i=1;i<=52;i++){const z=-1.21+2.42*i/52;s.lineTo(z,contactY(z));}
    s.bezierCurveTo(1.29,1.33,1.19,1.14,.99,1.04);
    s.bezierCurveTo(.73,.88,.67,.65,.75,.50);
    s.quadraticCurveTo(.84,.40,.94,.37);s.lineTo(.94,.30);s.lineTo(-.94,.30);s.lineTo(-.94,.37);
    s.bezierCurveTo(-.65,.47,-.58,.77,-.84,.94);
    s.bezierCurveTo(-1.13,1.13,-1.29,1.20,-1.21,contactY(-1.21));
    const shapeGeo=new T.ExtrudeGeometry(s,{depth:.33,bevelEnabled:true,bevelSize:.026,bevelThickness:.025,bevelSegments:3,curveSegments:10});
    shapeGeo.rotateY(-pi/2);woodUV(shapeGeo,.39,1.3,2.44);
    mesh(shapeGeo,carved,stand,x+.16,0,0);
    const strip=new T.Shape();strip.moveTo(-1.205,contactY(-1.205)+.012);
    for(let i=1;i<=52;i++){const z=-1.205+2.41*i/52;strip.lineTo(z,contactY(z)+.012);}
    for(let i=52;i>=0;i--){const z=-1.205+2.41*i/52;strip.lineTo(z,contactY(z)-.027);}
    strip.closePath();
    const sg=new T.ExtrudeGeometry(strip,{depth:.35,bevelEnabled:false});sg.rotateY(-pi/2);
    mesh(sg,oldBrass,stand,x+.175,0,0);
    for(const z of [-.83,.83]){
      const head=cyl(.055,.055,.018,polished,stand,x,1.006,z);
      head.rotation.z=pi/2;head.position.x+=.185;
    }
  }
  cheek(-2.51);cheek(1.31);
  for(const z of [-.55,.55]){
    const rail=cyl(.055,.055,3.7,oldBrass,stand,-.6,.49,z,20);rail.rotation.z=pi/2;
  }
  function labelTexture() {
    const [c,g]=makeCanvas(768,116);
    const grad=g.createLinearGradient(0,0,0,116);grad.addColorStop(0,'#bd9e66');grad.addColorStop(.26,'#9f8352');
    grad.addColorStop(.70,'#b6975e');grad.addColorStop(1,'#826740');g.fillStyle=grad;g.fillRect(0,0,768,116);
    for (let i=0;i<2800;i++){g.fillStyle=random()>.5?'rgba(51,33,14,.12)':'rgba(248,224,174,.13)';g.fillRect(range(0,768),range(0,116),range(1,12),.8);}
    g.lineWidth=2;g.strokeStyle='#655136';g.strokeRect(9,10,750,96);g.font='44px Georgia,serif';
    g.textBaseline='middle';g.textAlign='center';g.fillStyle='#332b22';g.fillText('T E M P E S T',384,58);
    for(const x of [29,739]) {g.fillStyle='#57472f';g.beginPath();g.arc(x,58,6,0,tau);g.fill();g.strokeStyle='#c4aa74';g.beginPath();g.moveTo(x-3,61);g.lineTo(x+3,55);g.stroke();}
    return tex(c);
  }
  const badge=mesh(new T.PlaneGeometry(1.68,.248),mat(0xffffff,.42,{metalness:.35,map:labelTexture(),side:T.DoubleSide}),stand,-.35,.19,1.116);
  badge.rotation.x=-.09;
  // Chart engraving is drawn at print resolution; coastlines share exact points with their shore hachures.
  function chartTexture() {
    const W=1600,H=960,[c,g]=makeCanvas(W,H);
    const paper=g.createImageData(W,H);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const q=(x+y*W)*4, distance=Math.min(x,W-x,y,H-y);
      const fiber=field(x*.084,y*.038),spot=field(x*.007,y*.007);
      const fold=Math.exp(-Math.pow((x-W*.505)/4,2))*.12+Math.exp(-Math.pow((y-H*.501)/3,2))*.08;
      const f=.78+.12*spot+.058*fiber+.09*random()+.105*Math.min(1,distance/68)-fold;
      paper.data[q]=196*f;paper.data[q+1]=166*f;paper.data[q+2]=119*f;paper.data[q+3]=255;
    }
    g.putImageData(paper,0,0);
    const ink='rgba(63,61,48,.73)',pale='rgba(66,84,78,.33)';
    g.strokeStyle=ink;g.lineWidth=3;g.strokeRect(32,32,W-64,H-64);
    g.lineWidth=1.3;g.strokeRect(41,41,W-82,H-82);g.strokeRect(50,50,W-100,H-100);
    g.save();g.beginPath();g.rect(51,51,W-102,H-102);g.clip();
    for(let x=85;x<W;x+=118){g.strokeStyle=pale;g.lineWidth=.8;g.beginPath();g.moveTo(x,40);g.bezierCurveTo(x-12,420,x-14,630,x-5,H);g.stroke();}
    for(let y=95;y<H;y+=92){g.beginPath();g.moveTo(39,y);g.lineTo(W-39,y-5);g.stroke();}
    for(const [cx,cy] of [[340,418],[802,623],[1190,280]]) {
      for(let j=0;j<32;j++) {
        g.beginPath();let ang=j*pi/16;
        g.moveTo(cx,cy);g.lineTo(cx+2100*Math.cos(ang),cy+2100*Math.sin(ang));
        g.strokeStyle=j%4===0?'rgba(114,73,57,.41)':'rgba(83,87,65,.26)';g.lineWidth=j%4==0?1.05:.65;g.stroke();
      }
    }
    function coast(coords, title, tx,ty, rotation=0) {
      const pts=[];
      for(let i=0;i<coords.length;i++){
        const a=coords[i],b=coords[(i+1)%coords.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
        const n=Math.max(2,Math.ceil(len/4));
        for(let j=0;j<n;j++){
          const t=j/n, ripple=(field(i*3+t*8,14)-.5)*7+(random()-.5)*3;
          pts.push([a[0]+t*dx-dy/len*ripple,a[1]+t*dy+dx/len*ripple]);
        }
      }
      function coastpath() {g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();}
      coastpath();g.fillStyle='rgba(125,129,87,.55)';g.fill();g.strokeStyle='rgba(147,99,69,.64)';g.lineWidth=5.2;g.stroke();
      g.lineWidth=1.2;g.strokeStyle=ink;g.stroke();
      g.save();coastpath();g.clip();
      for(let i=0;i<4000;i++){const x=range(0,W),y=range(0,H); g.strokeStyle='rgba(70,68,43,.34)';g.lineWidth=.65;g.beginPath();g.moveTo(x,y);g.lineTo(x+range(2,7),y-range(1,4));g.stroke();}
      g.restore();
      g.save();g.translate(tx,ty);g.rotate(rotation);g.textAlign='center';g.fillStyle=ink;g.font='italic 22px Georgia';g.fillText(title,0,0);g.restore();
    }
    coast([[1030,24],[1550,12],[1615,31],[1610,310],[1536,295],[1485,337],[1460,327],[1417,359],[1362,350],[1321,375],[1281,351],[1243,357],[1202,397],[1180,387],[1140,413],[1123,398],[1088,437],[1049,442],[1039,456],[1013,457],[1012,444],[1051,419],[1089,389],[1076,384],[1110,356],[1121,309],[1098,305],[1076,330],[1051,315],[1064,290],[1011,273],[1035,250],[1060,253],[1051,232],[1078,220],[1083,191],[1049,160],[1042,137],[1060,114],[1041,96],[1058,76]],'E N G L A N D',1347,224);
    coast([[1559,462],[1610,440],[1610,1010],[1195,1020],[1250,932],[1214,883],[1240,840],[1213,817],[1213,777],[1168,755],[1160,713],[1124,709],[1105,675],[1055,660],[1075,648],[1049,637],[1110,624],[1072,603],[1051,600],[1036,581],[1083,584],[1074,564],[1120,557],[1148,566],[1161,552],[1171,565],[1198,550],[1229,572],[1273,569],[1283,545],[1291,551],[1290,520],[1275,506],[1287,489],[1312,499],[1324,516],[1332,547],[1377,538],[1412,521],[1425,513],[1465,510],[1500,481]],'B R E T A G N E',1280,694,.06);
    coast([[718,40],[930,19],[920,81],[950,104],[962,144],[946,175],[920,190],[902,231],[872,239],[847,258],[784,267],[779,281],[748,269],[738,284],[708,283],[733,263],[700,275],[679,264],[722,238],[691,246],[683,236],[726,213],[702,192],[733,179],[716,153],[748,135],[708,132],[731,109],[694,109],[728,80]],'IRELAND',833,162,-.08);
    g.font='italic 20px Georgia';g.fillStyle=ink;
    g.fillText('Scilly Is.',899,475);g.fillText('Plymouth',1154,382);g.fillText('Ushant',979,593);
    for(let i=0;i<45;i++){let x=range(859,917),y=range(443,461);g.fillRect(x,y,range(1,3),range(1,3));}
    g.textAlign='center';g.font='italic 29px Georgia';g.fillStyle='rgba(71,75,65,.75)';g.fillText('M A R E     A T L A N T I C U M',580,309);
    g.font='italic 19px Georgia';g.fillText('The English Channel',1338,443);
    g.font='12px Georgia';g.fillStyle='rgba(53,65,58,.63)';
    for(let i=0;i<240;i++){const x=range(310,1140),y=range(325,770);g.fillText(String(Math.floor(25+(1120-x)*.08+range(0,30))),x,y);}
    function rose(x,y,r) {
      g.save();g.translate(x,y);g.strokeStyle=ink;
      for(const radius of [r*.72,r*.77,r*.88]){g.lineWidth=1.2;g.beginPath();g.arc(0,0,radius,0,tau);g.stroke();}
      for(let i=0;i<16;i++){
        g.save();g.rotate(i*pi/8);const h=i%4===0?r:i%2===0?r*.67:r*.49,wide=i%2===0?r*.092:r*.056;
        g.beginPath();g.moveTo(-wide,0);g.lineTo(0,-h);g.lineTo(wide,0);g.closePath();g.fillStyle='#bda377';g.fill();g.lineWidth=1;g.stroke();
        g.beginPath();g.moveTo(0,0);g.lineTo(0,-h);g.lineTo(wide,0);g.closePath();g.fillStyle='#626151';g.fill();g.restore();
      }
      g.font='italic 21px Georgia';g.fillStyle=ink;g.textAlign='center';g.fillText('N',0,-r-9);g.restore();
    }
    rose(340,418,84);
    g.strokeStyle=ink;g.fillStyle='#b7a07a';g.lineWidth=1.4;
    g.fillRect(72,685,461,181);g.strokeRect(72,685,461,181);g.strokeRect(79,693,447,164);
    g.textAlign='center';g.fillStyle='#49483d';g.font='italic 17px Georgia';g.fillText('A New Hydrographical Survey of',303,722);
    g.font='32px Georgia';g.fillText('THE WESTERN OCEAN',303,762);
    g.font='italic 17px Georgia';g.fillText('and the approaches to the English Channel',303,795);
    g.font='15px Georgia';g.fillText('L O N D O N    ·    M D C C L X I V',303,834);
    g.restore();
    for(let n=0;n<73;n++){const x=51+n*(W-102)/72;g.fillStyle=n%2?'#b9a072':'#68624d';g.fillRect(x,42,(W-102)/72,6);}
    return tex(c);
  }
  const chartMat=mat(0xffffff,.95,{map:chartTexture(),side:T.DoubleSide});
  const cw=6.25,ch=3.45,chartG=new T.PlaneGeometry(cw,ch,75,45);
  chartG.rotateX(-pi/2);
  const cv=chartG.attributes.position;
  for(let i=0;i<cv.count;i++){
    const x=cv.getX(i),z=cv.getZ(i),edge=Math.max(0,Math.abs(z)/ch*2-.74);
    const lift=.018*Math.pow(Math.abs(x)/cw*2,5)+.80*edge*edge*(.7+.3*Math.sin(x*2.8));
    cv.setY(i,.021+lift+.011*Math.sin(x*1.4+z*.9)+.01*Math.exp(-Math.abs(x)*18));
  }
  cv.needsUpdate=true;chartG.computeVertexNormals();
  const chart=mesh(chartG,chartMat,workshop,-3.63,0,2.12);
  chart.rotation.y=-.15;
  contact(-3.62,2.17,7.1,4.2,.76,.008);
  function compassFace() {
    const [c,g]=makeCanvas(512,512);
    const grad=g.createRadialGradient(232,214,12,256,256,250);
    grad.addColorStop(0,'#e0ce99');grad.addColorStop(.74,'#cbb783');grad.addColorStop(1,'#9d875f');
    g.fillStyle=grad;g.fillRect(0,0,512,512);
    for(let i=0;i<8000;i++){g.fillStyle=random()>.58?'rgba(46,37,23,.14)':'rgba(255,244,194,.14)';g.fillRect(range(0,512),range(0,512),1.4,1);}
    g.translate(256,256);
    for(const [r,lw] of [[235,3],[228,1],[205,1.6],[188,.75],[126,2],[120,.9]]) {
      g.lineWidth=lw;g.strokeStyle='#534f3e';g.beginPath();g.arc(0,0,r,0,tau);g.stroke();
    }
    for(let i=0;i<180;i++) {
      g.save();g.rotate(i*tau/180);
      g.fillStyle='#45443b';g.fillRect(-.8,-226,i%5===0?2.5:1.25,i%5===0?19:8);
      if(i%15===0){
        g.fillStyle='#635d46';g.font='14px Georgia';g.textAlign='center';g.fillText(String(i*2),0,-191);
      }
      g.restore();
    }
    for(let i=0;i<16;i++) {
      g.save();g.rotate(i*pi/8);const r=i%4===0?141:i%2===0?103:76;
      g.beginPath();g.moveTo(-17,0);g.lineTo(0,-r);g.lineTo(17,0);g.closePath();g.strokeStyle='#474a41';g.lineWidth=2;
      g.fillStyle='#b8a171';g.fill();g.stroke();g.beginPath();g.moveTo(0,0);g.lineTo(0,-r);g.lineTo(17,0);g.closePath();g.fillStyle=i%4===0?'#4b5650':'#746f58';g.fill();g.restore();
    }
    const cardinal=['N','E','S','W'];g.textAlign='center';g.textBaseline='middle';
    for(let i=0;i<4;i++) { const ang=i*pi/2;g.fillStyle=i===0?'#8b4831':'#373d36';g.font='bold 38px Georgia';g.fillText(cardinal[i],164*Math.sin(ang),-164*Math.cos(ang)); }
    return tex(c);
  }
  const instrument=new T.Group();workshop.add(instrument);
  instrument.position.set(-3.55,.056,2.26);instrument.rotation.y=-.40;
  contact(-3.55,2.26,1.83,1.72,.95,.063);
  turned([[0,0],[.49,0],[.55,.04],[.59,.09],[.60,.19],[.61,.21],[.61,.257],[.59,.27],[.55,.264],[.52,.235]],brass,instrument);
  ring(.578,.019,blackMetal,instrument,0,.113,0);
  ring(.587,.021,polished,instrument,0,.237,0);
  const face=mesh(new T.CircleGeometry(.554,88),mat(0xffffff,.60,{map:compassFace()}),instrument,0,.228,0);
  face.rotation.x=-pi/2;
  // The compass card sits below a faceted, two-tone magnetic needle.
  function needlePart(rot, color) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute([-.045,0,0, 0,.035,0, 0,0,-.425, 0,.035,0, .045,0,0, 0,0,-.425],3));
    geo.computeVertexNormals();
    const n=mesh(geo,mat(color,.3,{metalness:.56,side:T.DoubleSide}),instrument,0,.246,0);n.rotation.y=rot;
  }
  needlePart(.34,0x9e4a35);needlePart(pi+.34,0x919992);
  cyl(.038,.042,.031,polished,instrument,0,.276,0,24);
  ring(.529,.010,oldBrass,instrument,0,.252,0);
  const lens=mesh(new T.CircleGeometry(.548,88),new T.MeshPhysicalMaterial({color:0xeeeada,metalness:.09,roughness:.11,transparent:true,opacity:.065,depthWrite:false,clearcoat:1}),instrument,0,.299,0);
  lens.rotation.x=-pi/2;lens.castShadow=false;
  const ribs=new T.InstancedMesh(new T.BoxGeometry(.010,.061,.017),brass,100);
  const transform=new T.Object3D();
  for(let i=0;i<ribs.count;i++) {
    const ang=tau*i/ribs.count;
    transform.position.set(.598*Math.sin(ang),.172,.598*Math.cos(ang));transform.rotation.y=ang;transform.updateMatrix();ribs.setMatrixAt(i,transform.matrix);
  }
  instrument.add(ribs);
  const loop=ring(.140,.029,polished,instrument,0,.156,.726);loop.rotation.z=.08;
  box(.123,.089,.112,brass,instrument,0,.156,.598);
  // The hinged lid is propped behind the case, its interior engraved in concentric rings.
  const hinge=new T.Group();instrument.add(hinge);hinge.position.set(0,.185,-.568);hinge.rotation.x=.46;
  turned([[0,0],[.46,0],[.54,.007],[.565,.025],[.574,.059],[.562,.084],[.541,.080],[.527,.054],[.493,.043],[0,.040]],brass,hinge,0,0,-.565);
  for(const rr of [.20,.217,.397,.410,.471,.489])ring(rr,.004,oldBrass,hinge,0,.046,-.565);
  const pin=cyl(.038,.038,.29,polished,instrument,0,.205,-.555,24);pin.rotation.z=pi/2;
  const candle=new T.Group();candle.position.set(5.62,0,-1.65);workshop.add(candle);
  contact(5.62,-1.65,2.02,1.76,.92);
  // Turned chamberstick, rolled rim, and thumb-loop handle.
  turned([[0,.019],[.43,.019],[.51,.037],[.55,.073],[.57,.11],[.64,.15],[.68,.205],[.666,.23],[.630,.216],[.596,.18],[.494,.145],[.335,.122],[.20,.133],[.17,.170],[.23,.209],[.235,.249],[.19,.267],[.162,.292],[.148,.37],[.195,.417],[.236,.425],[.255,.475],[.258,.545],[.283,.568],[.281,.595],[.243,.594],[.224,.568]],brass,candle);
  ring(.657,.018,polished,candle,0,.212,0);ring(.246,.014,polished,candle,0,.474,0);
  const handlePoints=[new T.Vector3(.548,.14,0),new T.Vector3(.72,.19,0),new T.Vector3(.91,.39,0),new T.Vector3(.93,.51,0),new T.Vector3(.84,.568,0),new T.Vector3(.73,.48,0),new T.Vector3(.70,.35,0),new T.Vector3(.57,.27,0)];
  mesh(new T.TubeGeometry(new T.CatmullRomCurve3(handlePoints),36,.036,10,false),polished,candle);
  const wax=mat(0xffffff,.83,{vertexColors:true,emissive:0x321f10,emissiveIntensity:.16});
  // The point lights stand in for a finite flame. Limit their near-field irradiance
  // on the surrounding wax so the thin, translucent rim keeps its amber detail.
  wax.onBeforeCompile=shader=>{
    const pointSample='getPointLightInfo( pointLight, geometryPosition, directLight );';
    const wrapped=T.ShaderChunk.lights_fragment_begin.replace(pointSample,pointSample+
      'directLight.color /= 1.0 + max(max(directLight.color.r, directLight.color.g), directLight.color.b) / 2.8;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',wrapped);
  };
  const bottom=.534,top=3.52,nSide=144,nHeight=65;
  const drips=Array.from({length:19},(_,i)=>({
    a:i*tau/19+range(-.10,.10),length:.13+Math.pow(random(),1.9)*1.55,
    width:range(.06,.18), swell:range(.010,.046), phase:range(0,tau)
  }));
  const pos=[], colors=[],ind=[];
  const innerLip=[[.205,.005],[.185,-.006],[.155,-.022],[.117,-.050],[.075,-.070],[.002,-.075]];
  for(let j=0;j<=nHeight+innerLip.length;j++)for(let i=0;i<=nSide;i++){
    const a=i*tau/nSide,v=Math.min(1,j/nHeight),under=top-(bottom+(top-bottom)*v);
    const rim=.027*Math.sin(3*a+1.2)+.035*Math.sin(5*a-.4)+.008*Math.cos(11*a);
    let y=bottom+(top-bottom)*v+rim*Math.pow(v,10);
    let r=.216+.006*Math.cos(3*a+.35*v)+.004*Math.sin(9*a+3*v)+.002*Math.sin(15*a-6*v);
    for(const d of drips) {
      const center=d.a+.047*Math.sin(d.phase+under*3.9)*under;
      const angle=Math.atan2(Math.sin(a-center),Math.cos(a-center));
      const end=under/d.length, width=d.width*(.75+.36*Math.exp(-Math.pow((end-.91)/.16,2)));
      const sideShape=Math.exp(-Math.pow(angle/width,2));
      const lip=Math.max(0,Math.min(1,(1-end)*12));
      r+=d.swell*sideShape*lip*(.59+.57*Math.exp(-Math.pow((end-.91)/.14,2)));
    }
    if(j>nHeight){const fr=(j-nHeight)/innerLip.length,sl=innerLip[j-nHeight-1];r=sl[0];y=top+sl[1]+rim*(1-fr);}
    pos.push(Math.sin(a)*r,y,Math.cos(a)*r);
    const light=Math.exp(-under*4),twist=.013*Math.sin(6*a+v*2)+.006*Math.sin(15*a-v*5);
    colors.push(.72+twist+light*.22,.587+twist+light*.055,.414+twist-light*.03);
    if(j<nHeight+innerLip.length&&i<nSide){const k=j*(nSide+1)+i;ind.push(k,k+1,k+nSide+1,k+1,k+nSide+2,k+nSide+1);}
  }
  const waxGeo=new T.BufferGeometry();
  waxGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3));waxGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  waxGeo.setIndex(ind);waxGeo.computeVertexNormals();
  const waxBody=mesh(waxGeo,wax,candle);waxBody.receiveShadow=false;
  const wick=mesh(new T.CylinderGeometry(.014,.018,.171,12),mat(0x22180e,.8),candle,.008,top+.029,0);wick.rotation.z=-.09;
  const ember=mesh(new T.SphereGeometry(.016,12,10),new T.MeshBasicMaterial({color:0xde6b2b,toneMapped:false}),candle,.012,top+.105,0);
  const fire=new T.Group();candle.add(fire);fire.position.set(.012,top+.096,0);
  function fireShell(profile,color,multiplier,alpha) {
    const m=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(multiplier),transparent:alpha<1,opacity:alpha,toneMapped:false,depthWrite:false,blending:alpha<1?T.AdditiveBlending:T.NormalBlending});
    const obj=turned(profile,m,fire);obj.castShadow=obj.receiveShadow=false;return obj;
  }
  const outer=fireShell([[.001,0],[.021,.010],[.040,.038],[.048,.080],[.041,.137],[.026,.196],[.012,.248],[.001,.285]],0xff8c29,2.2,.76);
  const inner=fireShell([[.001,.014],[.019,.026],[.034,.055],[.036,.093],[.030,.137],[.017,.185],[.001,.232]],0xffeac6,7.4,1);
  // Displace each flame cross section, preserving a single continuous silhouette at every angle.
  for(const obj of [outer,inner]){
    const att=obj.geometry.attributes.position;
    for(let i=0;i<att.count;i++) {const h=att.getY(i);att.setX(i,att.getX(i)*1.12+.045*Math.pow(h/.285,2));att.setY(i,h*1.42);att.setZ(i,att.getZ(i)*1.12);}
    att.needsUpdate=true; obj.geometry.computeVertexNormals();
  }
  const [glowC,gc]=makeCanvas(160,160);
  const gg=gc.createRadialGradient(80,80,0,80,80,80);
  gg.addColorStop(0,'rgba(255,222,141,.52)');gg.addColorStop(.07,'rgba(255,183,86,.28)');gg.addColorStop(.24,'rgba(254,125,54,.15)');
  gg.addColorStop(.53,'rgba(220,71,29,.053)');gg.addColorStop(1,'rgba(227,105,29,0)');gc.fillStyle=gg;gc.fillRect(0,0,160,160);
  const aura=new T.Sprite(new T.SpriteMaterial({map:tex(glowC),color:0xffac82,toneMapped:false,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  aura.position.set(.022,top+.289,0);aura.scale.set(1.35,1.49,1);candle.add(aura);
  const candleLight=new T.PointLight(0xffa34f,23,16,2);candleLight.position.set(0,top+.26,.045);candle.add(candleLight);
  const waxScatter=new T.PointLight(0xffb267,.92,1.8,2);waxScatter.position.set(.12,top-.02,.35);candle.add(waxScatter);
  // Project the joinery onto the far side of the cabin along each view ray. This also
  // keeps it behind the bottle when a portrait camera orbits outside the virtual room.
  function cabinPanelling(){
    const W=1792,H=640,[c,g]=makeCanvas(W,H), pixels=g.createImageData(W,H);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const u=x/W,v=y/H;
      const grain=field(x*.032,y*.0028)*3.8+field(x*.0035,y*.019)*2.9;
      const moon=Math.exp(-Math.pow((u-.28)/.33,2)-Math.pow((v-.24)/.65,2));
      const candleGlow=Math.exp(-Math.pow((u-.84)/.20,2)-Math.pow((v-.59)/.31,2));
      const panelShade=3*Math.cos(u*pi*18+.3), n=grain+panelShade+random()*1.7;
      const q=(y*W+x)*4;
      pixels.data[q]=14+n+moon*3+candleGlow*11;
      pixels.data[q+1]=15+n+moon*6+candleGlow*5;
      pixels.data[q+2]=16+n+moon*9+candleGlow;
      pixels.data[q+3]=255;
    }
    g.putImageData(pixels,0,0);
    function mould(x,y,w,h,size){
      g.strokeStyle='rgba(4,5,7,.44)';g.lineWidth=size;g.strokeRect(x,y,w,h);
      g.strokeStyle='rgba(156,134,100,.085)';g.lineWidth=1.5;g.strokeRect(x+size*.5,y+size*.5,w-size,h-size);
      g.strokeStyle='rgba(5,7,8,.3)';g.lineWidth=1;g.strokeRect(x+size*.5+2,y+size*.5+2,w-size-4,h-size-4);
    }
    for(let j=-1;j<9;j++){
      mould(17+j*228,11,197,410,7);mould(17+j*228,461,197,233,7);
    }
    const trim=g.createLinearGradient(0,423,0,451);
    trim.addColorStop(0,'#27282a');trim.addColorStop(.10,'#1a1a1c');trim.addColorStop(.32,'#252427');
    trim.addColorStop(.68,'#1e1c1d');trim.addColorStop(.75,'#171719');trim.addColorStop(.82,'#2c2825');trim.addColorStop(1,'#131416');
    g.fillStyle=trim;g.fillRect(0,423,W,28);
    function port(x,y,r){
      g.save();g.translate(x,y);g.scale(1,.98);
      let grad=g.createRadialGradient(-r*.12,-r*.23,r*.75,0,0,r*1.18);
      grad.addColorStop(0,'#393d3c');grad.addColorStop(.48,'#30312f');grad.addColorStop(.56,'#46443a');
      grad.addColorStop(.64,'#262927');grad.addColorStop(.89,'#262627');grad.addColorStop(1,'#15161b');
      g.fillStyle=grad;g.beginPath();g.arc(0,0,r*1.17,0,tau);g.fill();
      g.beginPath();g.arc(0,0,r*.935,0,tau);g.clip();
      grad=g.createLinearGradient(-r,-r,r,r);grad.addColorStop(0,'#354b5a');grad.addColorStop(.50,'#3a5262');
      grad.addColorStop(.75,'#2d4050');grad.addColorStop(1,'#253845');g.fillStyle=grad;g.fillRect(-r,-r,2*r,2*r);
      for(let j=0;j<60;j++){
        const yy=range(-r,r);g.beginPath();g.moveTo(-r,yy);g.bezierCurveTo(-r*.28,yy-4,r*.4,yy+5,r,yy+2);
        g.strokeStyle='rgba(168,177,178,.025)';g.lineWidth=range(1,7);g.stroke();
      }
      g.fillStyle='#22292d';g.fillRect(-1.9,-r,3.8,r*2);g.fillRect(-r,r*.22,r*2,3.2);
      g.restore();
    }
    port(428,228,73);port(913,228,73);
    // Far-away nautical volume shadows break the repetition on the open shelves.
    g.fillStyle='rgba(4,6,8,.28)';g.fillRect(1209,230,362,150);
    g.fillStyle='#262423';g.fillRect(1199,376,379,10);
    let x=1218;
    for(let i=0;i<17;i++){
      const h=range(39,62),w=range(6,15);
      g.fillStyle=['#302c2a','#272c2e','#302a26','#2c2b26'][i%4];g.fillRect(x,376-h,w,h);
      g.fillStyle='rgba(144,123,82,.16)';g.fillRect(x,382-h,w,1);g.fillRect(x,365,w,1);x+=w+1.3;
    }
    const texture=tex(c);texture.wrapS=T.RepeatWrapping;
    return texture;
  }
  const roomMaterial=new T.ShaderMaterial({
    side:T.BackSide,depthTest:false,depthWrite:false,fog:false,
    uniforms:{wall:{value:cabinPanelling()}},
    vertexShader:`varying vec3 dir;
      void main(){dir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
    fragmentShader:`varying vec3 dir;uniform sampler2D wall;
      void main(){
        vec3 rd=normalize(dir);vec2 offset=cameraPosition.xz;
        offset*=4.8/(4.8+length(offset));
        vec3 eye=vec3(offset.x,2.+(cameraPosition.y-2.)/(1.+abs(cameraPosition.y-2.)*.21),offset.y);
        vec2 safeD=mix(vec2(-1.),vec2(1.),step(vec2(0.),rd.xz))*max(abs(rd.xz),vec2(.00001));
        vec2 farWall=(sign(safeD)*vec2(13.,12.)-eye.xz)/safeD;
        float t=min(farWall.x,farWall.y);
        vec3 hit=eye+rd*t;
        float u=(farWall.x<farWall.y?hit.z/-24.:hit.x/26.)+.5;
        u+=farWall.x<farWall.y?(rd.x>0.?.28:.66):(rd.z>0.?.49:0.);
        float v=(hit.y+1.)/10.;
        vec3 c=texture2D(wall,vec2(u,clamp(v,0.,1.))).rgb;
        c=mix(c,vec3(.004,.006,.008),smoothstep(.93,1.6,v));
        c=mix(c,vec3(.007,.006,.005),1.-smoothstep(-.45,.03,v));
        gl_FragColor=vec4(c,1.);
      }`
  });
  const backdrop=new T.Mesh(new T.BoxGeometry(2,2,2),roomMaterial);
  backdrop.name='Distant cabin';backdrop.renderOrder=-9000;backdrop.frustumCulled=false;workshop.add(backdrop);
  function update(phase,flash) {
    const wave=Math.sin(phase*19+.8)*.4+Math.sin(phase*37+1.4)*.24+Math.sin(phase*53-.1)*.17;
    fire.scale.set(1-.10*wave+.19*flash,1+.075*wave-.33*flash,1+.07*wave+.13*flash);
    fire.rotation.z=.072*Math.sin(17*phase)+.044*Math.sin(41*phase)-.36*flash;
    fire.rotation.x=.043*Math.cos(13*phase+.7)+.09*flash;
    candleLight.intensity=23*(1+.045*wave-.28*flash);
    candleLight.position.x=.021*Math.sin(phase*19)-.059*flash;
    waxScatter.intensity=.92*(1+.07*wave-.26*flash);
    aura.material.opacity=.82+.06*wave-.16*flash;
  }
  update(0,0);
  return update;
}
