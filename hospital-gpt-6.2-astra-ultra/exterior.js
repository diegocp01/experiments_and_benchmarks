import * as T from './vendor/three.module.js';
import {TAU,group,mesh,box,cyl,rod,tube,rng,texture,mineral,mat,lit,panel,lettering} from './kit.js';

export function buildExterior(scene,m,wet) {
  const g=group(scene),{iron,zinc,char,galv,bolts,clad,redLamp,rimLamp,black,ivory,amber,conc,seam,copper,red}=m;
  const rand=rng(88);
  const lamp=lit(0xffd090,2.7),cool=lit(0xc7f0f9,2.9);
  const patch=mat(0x454e51,.86,.08);
  const asphalt=mineral([94,99,101],9,38);asphalt.repeat.set(6,3);
  const roof=mat(0x627079,.9,.09,{map:asphalt});
  box(g,0,13.824,-.2,21.6,.048,9.39,roof);
  for(const x of [-10.73,10.73]){box(g,x,13.967,-.2,.17,.245,9.44,clad);box(g,x,14.098,-.2,.23,.024,9.48,galv);}
  for(const z of [-4.86,4.46]){box(g,0,13.957,z,21.62,.225,.13,clad);box(g,0,14.079,z,21.66,.027,.197,galv);}
  for(let x=-9.4;x<10.8;x+=1.22)box(g,x,13.853,-.16,.023,.012,9.06,seam);
  for(const z of [-3.28,-.67,2.14])box(g,0,13.853,z,21.3,.012,.024,seam);

  // Raised landing mat. All paint, non-slip texture and rubber scuffs are generated on canvas.
  const padTex=texture(1024,1024,(c,w,h)=>{
    c.fillStyle='#444f54';c.fillRect(0,0,w,h);
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      const gray=61+Math.floor(rand()*12);c.fillStyle='rgb('+gray+','+(gray+10)+','+(gray+13)+')';
      c.fillRect(x*128+.85,y*128+.85,126.3,126.3);
    }
    c.strokeStyle='#c7aa61';c.lineWidth=9;c.setLineDash([64,14]);c.strokeRect(24,24,976,976);c.setLineDash([]);
    c.strokeStyle='#d0c8a4';c.lineWidth=18;c.beginPath();c.arc(512,512,391,0,TAU);c.stroke();
    c.strokeStyle='#d2a44b';c.lineWidth=6;c.beginPath();c.arc(512,512,417,0,TAU);c.stroke();
    c.save();c.translate(512,512);
    c.fillStyle='#c7c8bb';c.fillRect(-169,-185,77,370);c.fillRect(92,-185,77,370);c.fillRect(-99,-35,198,69);
    c.restore();
    c.fillStyle='#d0bb7a';c.font='bold 34px monospace';c.fillText('09',47,80);c.fillText('27',927,955);
    c.font='21px monospace';c.fillText('5.0 T',70,956);
    const img=c.getImageData(0,0,w,h),d=img.data;
    for(let i=0;i<d.length;i+=4){const n=(rand()-.5)*15-(rand()<.025?28:0);d[i]+=n;d[i+1]+=n;d[i+2]+=n;}c.putImageData(img,0,0);
    for(let i=0;i<100;i++){
      c.strokeStyle='rgba(21,29,32,'+(rand()*.12)+')';c.lineWidth=rand()*4+1;
      let x=rand()*w,y=rand()*h;c.beginPath();c.moveTo(x,y);c.lineTo(x+8+rand()*61,y+rand()*13-6);c.stroke();
    }
  });
  box(g,-2.6,13.921,0,8.65,.14,8.53,iron);
  const pad=mesh(g,new T.PlaneGeometry(8.6,8.52),mat(0xffffff,.56,.18,{map:padTex}),-2.6,14.002,0);pad.rotation.x=-Math.PI/2;
  for(const x of [-6.80,-4.72,-2.6,-.48,1.60])for(const z of [-4.18,4.18]){
    cyl(g,x,14.026,z,.106,.076,black);cyl(g,x,14.075,z,.067,.054,rimLamp);
  }
  for(const x of [-6.8,1.60])for(const z of [-2.1,0,2.1]){cyl(g,x,14.025,z,.106,.070,black);cyl(g,x,14.075,z,.067,.055,rimLamp);}
  for(const x of [-10.54,10.54])for(const z of [-4.66,4.28]){
    cyl(g,x,14.14,z,.13,.13,galv);cyl(g,x,14.27,z,.075,.15,redLamp);
  }
  // Mechanical penthouse, galvanized fan-coil packs and a folded sheet-metal duct network.
  const hvac=mat(0x99a4a3,.56,.49),blackout=mat(0x28373d,.62,.36),fan=mat(0x51616a,.4,.7);
  const bladeShape=new T.Shape();bladeShape.moveTo(.055,-.055);bladeShape.quadraticCurveTo(.36,-.21,.50,-.07);bladeShape.quadraticCurveTo(.53,.06,.45,.10);bladeShape.quadraticCurveTo(.32,.055,.06,.075);
  const bladeGeo=new T.ShapeGeometry(bladeShape,6);
  const fanGroups=[];
  function fanpack(x,z,w=2.02,d=3.56,h=.99) {
    for(const offset of [-.65,.65])box(g,x+offset,13.953,z,.22,.20,d+.18,iron);
    const y=14.03;box(g,x,y+h/2,z,w,h,d,hvac);
    for(const zz of [-d*.48,d*.48])box(g,x,y+.11,z+zz,w+.065,.12,.13,galv);
    for(const xx of [-w*.49,w*.49]){
      box(g,x+xx,y+h*.58,z,.07,h*.6,d*.88,blackout);
      for(let i=0;i<9;i++)box(g,x+xx*1.027,y+.23+i*.064,z,.05,.028,d*.87,galv);
    }
    for(const zz of [-.25,.25]){
      const cz=z+zz*d,cy=y+h;
      cyl(g,x,cy+.032,cz,.64,.07,iron,28);cyl(g,x,cy+.078,cz,.555,.021,blackout,28);
      const rot=group(g,x,cy+.097,cz);rot.userData.dynamic=true;fanGroups.push(rot);
      for(let k=0;k<6;k++){const p=group(rot);p.rotation.y=k*TAU/6;const b=mesh(p,bladeGeo,fan,0,0,0);b.rotation.x=-Math.PI/2;}
      cyl(g,x,cy+.13,cz,.115,.058,galv,14);
      for(let a=0;a<6;a++){const theta=a*Math.PI/6;
        rod(g,[x-.54*Math.cos(theta),cy+.16,cz-.54*Math.sin(theta)],[x+.54*Math.cos(theta),cy+.16,cz+.54*Math.sin(theta)],.013,iron,5);}
      for(const radius of [.21,.36,.50]){
        const r=mesh(g,new T.TorusGeometry(radius,.009,4,32),galv,x,cy+.165,cz);r.rotation.x=-Math.PI/2;
      }
    }
  }
  fanpack(7.32,1.98,2.10,3.47,1.05);fanpack(4.4,1.93,2.1,3.48,1.05);
  box(g,6.22,14.78,-2.72,4.32,1.85,2.82,clad);
  box(g,6.22,15.73,-2.72,4.53,.145,2.99,galv);
  for(let x=4.17;x<8.36;x+=.205)box(g,x,14.79,-1.30,.043,1.76,.072,iron);
  box(g,5.02,14.70,-1.234,.92,1.70,.085,seam);box(g,5.02,14.70,-1.178,.80,1.60,.036,clad);
  box(g,5.29,14.65,-1.142,.17,.04,.064,bolts);
  box(g,5.02,15.62,-1.20,.64,.085,.22,cool);
  for(let i=0;i<12;i++)box(g,7.09,14.44+i*.075,-1.243,1.25,.042,.14,galv);
  // Exhausts, insulators, valve wheels and service conduits on the opposite roof edge.
  for(let i=0;i<3;i++){
    const z=-2.71+i*1.53;box(g,-8.98,13.939,z,1.32,.14,1.02,galv);
    cyl(g,-8.98,14.19,z,.34,.46,clad,20);cyl(g,-8.98,14.43,z,.44,.07,iron,20);
    const cap=mesh(g,new T.ConeGeometry(.48,.22,22),zinc,-8.98,14.57,z);cap.castShadow=true;
  }
  for(let i=0;i<3;i++){
    const z=2.9+i*.28;rod(g,[-10.52,14.105,z],[-7.35,14.105,z],i?.055:.1,i===2?copper:galv);
    tube(g,[[-7.35,14.105,z],[-7.19,14.11,z],[-7.12,14.03,z],[-7.12,13.87,z]],i?.055:.10,i===2?copper:galv);
  }
  box(g,9.37,14.21,-.42,.75,.56,7.28,zinc);
  for(let z=-3.8;z<3.15;z+=.68)box(g,9.37,14.21,z,.79,.595,.043,galv);
  for(let x=8.66;x<=9.98;x+=1.24)rod(g,[x,13.92,-4.4],[x,15.02,-4.4],.035,galv);
  rod(g,[8.66,15.02,-4.4],[9.9,15.02,-4.4],.035,galv);

  // Concrete sidewalk and apron, with expansion joints, trench drains and worn traffic paint.
  const streetY=3.452;
  const roadPieces=[[-.4,7.50,30.8,6],[-13.08,-.45,4.56,9.90],[12.7,-.45,3.8,9.90]];
  const roads=[];
  for(const [x,z,w,d] of roadPieces){
    const r=mesh(g,new T.PlaneGeometry(w,d),wet,x,streetY,z);r.rotation.x=-Math.PI/2;r.userData.keep=true;r.castShadow=false;roads.push(r);
  }
  const walk=mat(0x96a2a3,.77,.05,{map:mineral([200,198,189],33,31)});
  box(g,.03,3.483,4.72,21.7,.063,.43,walk);
  for(let x=-10.44;x<10.75;x+=1.03)box(g,x,3.516,4.72,.018,.006,.42,clad);
  const whitePaint=mat(0xb5b7aa,.7,.03),yellowPaint=mat(0xc5a35d,.72,.02);
  for(let x=-14.92;x<14.0;x+=2)box(g,x,streetY+.009,9.69,1.03,.009,.059,whitePaint);
  for(let i=0;i<7;i++) {
    const x=6.22+i*.39;
    box(g,x,streetY+.008,7.45,.20,.009,4.14,whitePaint);
  }
  for(let i=0;i<10;i++)box(g,-10.48+i*.73,streetY+.011,5.13,.41,.009,.085,yellowPaint);
  function arrow(x,z) {
    box(g,x,streetY+.013,z,.92,.008,.10,whitePaint);
    for(const s of [-1,1]){const b=box(g,x-.38,streetY+.014,z+s*.13,.43,.009,.082,whitePaint);b.rotation.y=s*.64;}
  }arrow(.9,9.04);arrow(-10.5,9.04);
  const drain=mat(0x242f35,.37,.58);
  for(let x=-14.1;x<15;x+=4.01) {
    box(g,x,streetY+.009,10.13,1.18,.011,.24,drain);
    for(let i=0;i<13;i++)box(g,x-.54+i*.09,streetY+.022,10.13,.028,.013,.20,galv);
  }
  for(const x of [-10.43,-8.93,-2.55,-1.1,10.21]){
    const z=5.12;cyl(g,x,3.49,z,.142,.075,iron);cyl(g,x,3.85,z,.081,.71,galv);
    cyl(g,x,4.05,z,.086,.12,amber);cyl(g,x,4.239,z,.086,.065,bolts);
  }
  // Side drive lighting only; keep the open section unobstructed.
  for(const [x,z,sgn] of [[-14.99,1.82,1],[14.42,1.75,-1]]) {
    box(g,x,3.56,z,.47,.21,.45,conc);cyl(g,x,5.56,z,.072,3.96,galv,12);
    tube(g,[[x,7.50,z],[x,7.71,z],[x+sgn*.21,7.82,z],[x+sgn*.78,7.82,z]],.05,galv);
    box(g,x+sgn*.79,7.79,z,.64,.11,.32,iron);box(g,x+sgn*.79,7.72,z,.52,.025,.24,lamp);
  }
  return {roads,update(t){fanGroups.forEach((f,i)=>f.rotation.y=TAU*t/72*(i%2?44:48));}};
}
