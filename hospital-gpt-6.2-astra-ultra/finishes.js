import * as T from './vendor/three.module.js';
import {TAU,group,mesh,box,rod,cyl,tube,rng,mat,lit,texture,mineral,panel,lettering} from './kit.js';

export function addFinishes(scene,m) {
  const g=group(scene),random=rng(104);
  const {iron,galv,zinc,black,ivory,amber,red,clad,copper}=m;
  // Speckled, sealed sheet flooring continues only through the public circulation zones.
  const tiles=texture(512,512,(c,w,h)=>{
    c.fillStyle='#879698';c.fillRect(0,0,w,h);
    for(let i=0;i<44000;i++){
      c.fillStyle=i%4===0?'rgba(22,44,46,.24)':'rgba(227,229,215,.23)';
      const x=random()*w,y=random()*h,k=random()*1.6+.4;c.fillRect(x,y,k,k*(.4+random()*.8));
    }
    c.fillStyle='#718487';c.fillRect(0,0,w,1);c.fillRect(0,0,1,h);
  });
  tiles.wrapS=tiles.wrapT=T.RepeatWrapping;
  const flooring=mat(0xc5ccca,.39,.09,{map:tiles});
  const line=mat(0x4a666a,.50,.18);
  function floor(x,y,z,w,d) {
    const geo=new T.PlaneGeometry(w,d),uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/1.05,uv.getY(i)*d/1.05);
    const p=mesh(g,geo,flooring,x,y,z);p.rotation.x=-Math.PI/2;p.castShadow=false;p.receiveShadow=true;
  }
  for(const y of [3.45,6.90,10.35]){
    floor(0,y+.026,3.56,21.44,1.79);floor(0,y+.026,.58,3.10,4.21);
    box(g,0,y+.030,2.72,21.43,.012,.040,line);
    box(g,0,y+.030,2.80,21.43,.012,.015,line);
  }
  // Sliding entrance leaves, side lights, movement sensors and frit bands.
  const doorFrame=mat(0x5d7881,.33,.68), glazing=mat(0x84b5bc,.18,.51,{opacity:.18,transparent:true,depthWrite:false,side:T.DoubleSide});
  const stripe=mat(0xa8bfc0,.41,.15,{transparent:true,opacity:.68});
  const z=4.35,y=3.45;
  const glazed=(p,x,w,fy=0,side=false)=>{
    box(p,x,y+1.12+fy,z,w,2.21,.047,glazing);
    for(const s of [-1,1])box(p,x+s*w*.5,y+1.12+fy,z,.051,2.25,.09,doorFrame);
    for(const yy of [.058,2.23])box(p,x,y+yy+fy,z,w,.068,.089,doorFrame);
    box(p,x,y+1.15+fy,z+.028,w,.049,.011,stripe);
    box(p,x,y+1.04+fy,z+.028,w,.020,.011,stripe);
    if(side){for(let j=0;j<5;j++)box(p,x-.44+j*.19,y+1.21+fy,z+.03,.07,.018,.012,stripe);}
  };
  const leaves=[];
  for(const s of [-1,1]){
    glazed(g,-6+s*2.24,1.41,0,true);
    const door=group(g);door.userData.dynamic=true;glazed(door,-6+s*.755,1.49);door.position.z=.071;leaves.push(door);
  }
  box(g,-6,y+2.33,z,6,.13,.19,doorFrame);
  box(g,-6,y+2.32,z+.133,.255,.084,.09,black);
  for(const x of [-4.18,-7.82]){
    const geo=new T.PlaneGeometry(.295,.295);const o=mesh(g,geo,mat(0x708f93,.5,.09),x,y+1.46,z+.046);o.rotation.z=Math.PI/4;o.castShadow=false;
  }
  const enamel=mat(0x203b43,.42,.30),codes=[['01','EMERGENCY'],['02','SURGERY   /   CAFÉ'],['03','INPATIENT']];
  for(let k=0;k<3;k++){
    const [code,title]=codes[k],y=6.9+k*3.45;
    const sign=texture(640,90,(c,w,h)=>{
      c.fillStyle='#25383e';c.fillRect(0,0,w,h);c.fillStyle='#b0c5c2';c.fillRect(0,0,117,h);
      c.fillStyle='#23383e';c.textAlign='center';c.textBaseline='middle';c.font='bold 61px Arial';c.fillText(code,59,49);
      c.textAlign='left';c.fillStyle='#e1e5df';c.font='bold 45px Arial';c.fillText(title,140,48,474);
    });
    box(g,8.07,y-.23,4.584,3.27,.45,.09,enamel);
    panel(g,8.07,y-.23,4.637,3.20,.40,sign,0,.84);
    // At the corner the cut intersects pipe insulation, copper bores, steel flanges and bundled wiring.
    for(const [j,r,finish] of [[0,.12,red],[1,.11,clad],[2,.078,copper],[3,.057,iron]]){
      const x=10.21-j*.275,z=4.46,yy=y-.432;
      const outer=cyl(g,x,yy,z,r,.23,finish,18);outer.rotation.x=Math.PI/2;
      const rim=mesh(g,new T.TorusGeometry(r*.88,r*.109,6,18),zinc,x,yy,z+.12);
      const bore=cyl(g,x,yy,z+.118,r*.76,.012,black,18);bore.rotation.x=Math.PI/2;
    }
    // Bolted gusset plates and firestopping on the revealed beam-column connections.
    for(const x of [-10.6,10.6]){
      box(g,x,y-.52,4.36,.31,.31,.13,iron);
      for(const dx of [-.09,.09])for(const dy of [-.085,.085]){
        const b=cyl(g,x+dx,y-.52+dy,4.435,.025,.024,galv,6);b.rotation.x=Math.PI/2;
      }
    }
  }
  // A short return of the intact curtain wall makes the transition from facade to cut face readable.
  const curtainGlass=mat(0x294555,.17,.50),envelope=mat(0x8b9599,.50,.44);
  const glassBand=mat(0x617982,.31,.53);
  for(let k=0;k<3;k++){
    const base=3.45+k*3.45;
    box(g,10.83,base+.47,-3.39,.155,.94,2.92,envelope);
    box(g,10.83,base+2.98,-3.39,.155,.33,2.92,envelope);
    for(let i=0;i<3;i++){
      const cz=-4.36+i*.967;
      box(g,10.835,base+1.87,cz,.066,1.79,.94,curtainGlass);
      box(g,10.893,base+1.87,cz-.46,.10,1.91,.043,galv);
      box(g,10.888,base+1.32,cz,.082,.055,.928,glassBand);
      box(g,10.915,base+.46,cz-.47,.025,.91,.017,black);
    }
    box(g,10.92,base+.987,-3.4,.16,.065,2.95,zinc);
    box(g,10.88,base+1.60,-1.895,.21,3.16,.132,iron);
    // Insulation and copper behind the narrow sawn end of this returned wall.
    box(g,10.83,base+1.61,-1.806,.19,3.14,.062,mat(0x9f8867,.92));
    for(let i=0;i<7;i++)box(g,10.83,base+.16+i*.445,-1.766,.201,.030,.025,galv);
  }
  const signFrame=mat(0x283d46,.32,.64);
  for(const dy of [-.46,.46])box(g,11.36,11.75+dy,-2.10,.88,.071,.11,galv);
  box(g,11.90,11.75,-2.09,1.32,1.44,.182,signFrame);
  for(const front of [-1,1]){
    const z=-2.09+front*.099;
    box(g,11.90,11.75,z,.31,.97,.04,lit(0xc3ede7,2.05));
    box(g,11.90,11.75,z,.97,.31,.044,lit(0xc3ede7,2.05));
  }
  // Night windows on the intact facades have different blind heights and interior light levels.
  const windows=[];
  for(let n=0;n<7;n++){
    const warm=n===1||n===5,bright=[.14,.65,.34,.49,.12,.39,.26][n];
    const tex=texture(256,180,(c,w,h)=>{
      const pale=warm?'#b7a182':'#85a8b0',gr=c.createLinearGradient(0,0,84,h);
      gr.addColorStop(0,pale);gr.addColorStop(.72,warm?'#58706c':'#405965');gr.addColorStop(1,'#2c414e');
      c.fillStyle=gr;c.fillRect(0,0,w,h);
      c.fillStyle=warm?'#c7b495':'#a7bec0';c.fillRect(45+n*11,0,104,4);
      const bottom=34+(n*37)%125;
      c.fillStyle=warm?'#768786':'#687b82';c.fillRect(0,0,w,bottom);
      for(let y=0;y<bottom;y+=8){
        c.fillStyle='rgba(21,36,42,.50)';c.fillRect(0,y,w,2.5);
        c.fillStyle='rgba(189,201,196,.14)';c.fillRect(0,y+3,w,1.2);
      }
      c.fillStyle='rgba(28,46,52,.6)';c.fillRect(15+n*18,0,1,h);c.fillRect(222-n*4,0,1,h);
      c.fillStyle='rgba(27,42,46,.7)';
      if(n%2){c.fillRect(25,145,67,40);c.fillRect(188,107,38,64);c.fillRect(206,128,4,51);}
    });
    windows.push(new T.MeshStandardMaterial({map:tex,color:0x91a4aa,roughness:.18,metalness:.28,emissiveMap:tex,emissive:0xe3e5df,emissiveIntensity:bright}));
  }
  for(let k=0;k<3;k++){
    const y=3.45+k*3.45;
    for(let j=0;j<9;j++){
      const x=-9.6+j*2.4;
      const pane=mesh(g,new T.PlaneGeometry(2.29,1.55),windows[(j*3+k*2)%7],x,y+1.90,-4.901);
      pane.rotation.y=Math.PI;pane.castShadow=false;
      box(g,x+1.17,y+1.89,-4.948,.062,1.75,.14,galv);
      box(g,x,y+2.38,-4.942,2.34,.040,.09,iron);
      box(g,x,y+1.05,-4.952,2.40,.071,.18,galv);
    }
    for(let j=0;j<4;j++){
      const z=-3.63+j*2.34,pane=mesh(g,new T.PlaneGeometry(2.18,1.40),windows[(j+2*k+1)%7],-10.832,y+1.95,z);
      pane.rotation.y=-Math.PI/2;pane.castShadow=false;
    }
  }
  // Wall-mounted downpipes and the rear service entrance complete the orbit around the building.
  for(const x of [-9.9,8.92]){
    rod(g,[x,.28,-5.18],[x,13.86,-5.18],.097,clad);
    for(let y=.7;y<13.7;y+=1.63){const band=cyl(g,x,y,-5.18,.111,.079,galv);}
  }
  box(g,5.63,1.30,-5.017,2.09,2.58,.23,iron);
  for(const x of [5.12,6.14]){
    box(g,x,1.27,-5.146,.96,2.45,.071,clad);
    box(g,x,1.62,-5.188,.51,.58,.028,curtainGlass);
    box(g,x,1.08,-5.206,.75,.049,.064,galv);
  }
  box(g,5.62,2.62,-5.47,2.85,.12,.90,iron);
  box(g,5.62,2.542,-5.66,1.70,.04,.12,lit(0xffc28e,2.52));
  panel(g,5.62,2.34,-5.192,1.62,.25,lettering('SERVICE ENTRY','#cbd8d8','#33464b',67),Math.PI);
  for(let j=0;j<8;j++){
    const x=-7.6+j*.67;
    box(g,x,1.88,-5.034,.53,.70,.12,black);
    for(let k=0;k<6;k++)box(g,x,1.62+k*.11,-5.112,.53,.032,.072,galv);
  }
  // A wind indicator at the service end of the landing pad, clear of the rotor disc.
  const mastX=-8.3,mastZ=-3.94;
  cyl(g,mastX,13.96,mastZ,.24,.18,galv);
  rod(g,[mastX,14.04,mastZ],[mastX,16.0,mastZ],.043,zinc);
  const wind=group(g,mastX,15.97,mastZ);wind.userData.dynamic=true;
  const orange=mat(0xc6673b,.71,.015,{side:T.DoubleSide}),fabric=mat(0xd1cec0,.86,0,{side:T.DoubleSide});
  const rings=7,seg=16,pos=new Float32Array((rings+1)*(seg+1)*3),index=[];
  const sock=new T.BufferGeometry();sock.setAttribute('position',new T.BufferAttribute(pos,3));
  for(let i=0;i<rings;i++){
    const start=index.length;
    for(let j=0;j<seg;j++){const a=i*(seg+1)+j,b=a+1;index.push(a,b,a+seg+1,b,b+seg+1,a+seg+1);}
    sock.addGroup(start,index.length-start,(i%3===1)?1:0);
  }
  sock.setIndex(index);const cloth=mesh(wind,sock,[orange,fabric],0,0,0);cloth.frustumCulled=false;
  const circle=mesh(wind,new T.TorusGeometry(.177,.010,6,20),zinc,0,0,0);circle.rotation.y=Math.PI/2;
  function update(t){
    const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
    // Leaves open a moment before the paramedics reach the glass.
    const amount=smooth((t-6.65)/1.25)*(1-smooth((t-16.6)/1.6))+smooth((t-56.4)/1.25)*(1-smooth((t-66.5)/1.6));
    leaves.forEach((d,i)=>d.position.x=(i?1:-1)*amount*1.37);
    const phase=TAU*t/72;wind.rotation.y=.18+.12*Math.sin(phase*5);
    for(let i=0;i<=rings;i++)for(let j=0;j<=seg;j++){
      const f=i/rings,angle=TAU*j/seg,r=.177*(1-.57*f),k=(i*(seg+1)+j)*3;
      pos[k]=-f*1.25;pos[k+1]=r*Math.cos(angle)-.18*f*f+f*f*.068*Math.sin(phase*48-f*5);
      pos[k+2]=r*Math.sin(angle)+f*f*.115*Math.sin(phase*35-f*6);
    }
    sock.attributes.position.needsUpdate=true;sock.computeVertexNormals();
  }
  update(0);return update;
}
