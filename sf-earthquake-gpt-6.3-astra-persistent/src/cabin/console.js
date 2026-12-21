import * as T from 'three';
import {Parts,V,pose,cat,TAU,grid,plate,mesh,group,clamp,mix,ease,rand} from './shapes.js';
import {F} from './finish.js';
import {key} from './legends.js';
import {rest,integrate,burstLimit} from './contents.js';
import {pouring} from './liquid.js';
import {clock} from './cluster.js';
import {optics} from './screen.js';

const Y=.783,CX=.049,CZ=-.220; // console surface, forward cup holder
const BODY=[0xefe6ce,.69,0,4],PAPER=[0xc7a579,.74,0,4];
const COFFEE=[0x351c0e,.17,.045],FOAM=[0xc78442,.58],MAT=[0x15161a,.78,0,4];

export function consoleFrame(body,material){
  const p=new Parts('Centre console and transmission controls');
  p.box(F.trim,0,.565,-.136,.383,.308,1.171,.042,.045);
  p.box(F.black,0,.683,-.13,.355,.138,1.132,.049,.038);
  p.box(F.woodDark,0,Y-.046,-.167,.307,.068,1.025,.032,.011);
  for(const s of [-1,1]){
    p.box(F.satin,s*.148,Y-.024,-.252,.012,.032,.889,.005);
    p.box(F.rim,s*.17,Y-.032,-.268,.043,.067,.859,.016,.01);
    p.box(F.thread,s*.166,Y+.0016,-.245,.001,.001,.809);
  }
  p.box(F.rim,0,Y+.008,.223,.324,.122,.413,.043,.031);
  p.box(F.void,0,Y+.036,.217,.0035,.069,.373,.001);
  for(const s of [-1,1]){
    p.box(F.hide,s*.080,Y+.053,.224,.154,.050,.368,.024,.018);
    p.box(F.thread,s*.132,Y+.078,.211,.0012,.001,.327);
  }
  p.box(F.gun,0,Y+.001,.017,.108,.022,.011,.006);
  p.box(F.gloss,0,Y-.015,-.34,.286,.020,.672,.009,.005);
  p.box(F.void,.051,Y-.009,-.166,.143,.014,.229,.006);
  for(const z of [CZ,CZ+.104]) {
    p.drum(F.gun,CX,Y-.005,z,.053,.053,.011,0,0,0,44);
    p.ring(F.nickel,CX,Y+.001,z,.0505,.0025,Math.PI/2,0,0,48);
    p.drum(F.void,CX,Y+.001,z,.047,.047,.005,0,0,0,44);
    p.ring(F.rubber,CX,Y+.003,z,.0428,.0036,Math.PI/2,0,0,36);
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2;
      p.box(F.rubber,CX+Math.cos(a)*.042,Y+.004,z+Math.sin(a)*.042,.010,.009,.023,.003,.003,0,-a);
    }
  }
  // Short rocker gear selector, engraved index, and knurled terrain controller.
  p.box(F.gun,-.076,Y-.006,-.383,.114,.019,.209,.009);
  p.box(F.gloss,-.076,Y+.002,-.383,.110,.012,.205,.006);
  p.box(F.void,-.087,Y+.007,-.383,.046,.006,.161,.003);
  p.box(F.trim,-.084,Y+.033,-.371,.050,.077,.082,.021,.012,.169);
  p.box(F.satin,-.084,Y+.065,-.363,.068,.031,.096,.015,.011,.116);
  p.box(F.black,-.084,Y+.080,-.364,.075,.027,.093,.013,.012,.144);
  p.box(F.gloss,-.084,Y+.090,-.351,.039,.008,.042,.004,.003,.144);
  p.box(key('gear'),-.084,Y+.094,-.358,.024,.021,.003,.003,.001,-Math.PI/2+.144);
  p.box(F.satin,-.084,Y+.093,-.337,.033,.003,.006);
  p.drum(F.gun,-.073,Y+.006,-.200,.052,.052,.014,0,0,0,42);
  p.drum(F.satin,-.073,Y+.018,-.200,.040,.043,.023,0,0,0,48);
  p.drum(F.gloss,-.073,Y+.030,-.200,.038,.038,.010,0,0,0,40);
  p.ring(F.chrome,-.073,Y+.036,-.200,.035,.001,Math.PI/2);
  p.ring(F.nickel,-.073,Y+.036,-.200,.029,.0007,Math.PI/2);
  for(let k=0;k<36;k++){
    const a=k*TAU/36;
    p.box(F.nickel,-.073+.042*Math.cos(a),Y+.019,-.200+.042*Math.sin(a),.003,.014,.001,0,0,0,-a);
  }
  p.box(key('mode',F.gloss),-.073,Y+.035,-.200,.036,.036,.002,.004,.0007,-Math.PI/2);
  for(let j=0;j<3;j++)p.box(key(['park','HOLD','heat'][j]),-.115+j*.04,Y+.001,-.109,.037,.035,.011,.005,.002,-Math.PI/2);
  p.box(F.trim,.053,Y-.002,-.462,.155,.009,.271,.004);
  p.box(MAT,.053,Y+.002,-.462,.145,.006,.257,.002);
  for(let i=0;i<17;i++)p.box(F.rubber,.053,Y+.005,-.572+i*.013,.135,.002,.004,.001);
  p.box(F.gloss,.074,Y+.013,-.307,.051,.028,.031,.008);
  p.box(F.nickel,.078,Y+.027,-.305,.013,.006,.005,.002);
  p.box(F.void,.078,Y+.030,-.305,.010,.003,.003,.001);
  // Angled climate panel below the central display.
  p.local(pose(0,.813,-.617,-.49),a=>{
    a.box(F.trim,0,-.02,-.018,.323,.097,.078,.024,.014);
    a.box(F.gloss,0,0,.014,.303,.073,.024,.019,.006);
    for(const s of [-1,1]){
      a.drum(F.satin,.110*s,0,.034,.027,.027,.025,Math.PI/2);
      a.drum(F.gloss,.110*s,0,.046,.023,.024,.011,Math.PI/2);
      a.ring(F.nickel,.110*s,0,.052,.019,.0011);
      a.box(F.ivory,.110*s,.014,.052,.002,.007,.001);
    }
    for(let i=-2;i<=2;i++)a.box(key(['defrost','fan','heat','A/C','recirc'][i+2]),i*.030,.002,.030,.028,.029,.013,.004);
    a.box(F.nickel,0,-.024,.026,.132,.003,.003);
  });
  return p.finish(body,material);
}
function basicTexture(w,h,paint){
  const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'));
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  return t;
}
function type(c,s,x,y,sz,color='#e8eae9',weight=500){
  c.fillStyle=color;c.font=weight+' '+sz+'px -apple-system, Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y);
}
function lettering(body){
  const index=basicTexture(512,384,()=>{});
  mesh(body,new T.PlaneGeometry(.118,.132),new T.MeshBasicMaterial({map:index,transparent:true,depthWrite:false}),-.080,Y+.009,-.382,-Math.PI/2);
  let old=-1;
  return gear=>{
    const selected=gear<0?1:gear===0?2:3;
    if(old===selected)return;
    old=selected;
    const c=index.image.getContext('2d');
    c.clearRect(0,0,512,384);
    'PRND'.split('').forEach((s,i)=>type(c,s,454,43+68*i,44,i===selected?'#fcbd6e':'#d8dfe8'));
    type(c,'M   /   S',357,326,31);
    index.needsUpdate=true;
  };
}
function telephone(body,trim){
  const material=trim.material;
  const phone=group(body,.048,Y+.009,-.453);
  const frame=new Parts('Telephone and lightning lead');
  frame.box(F.gun,0,.004,0,.078,.158,.011,.010,.003,-Math.PI/2,0,0,6);
  frame.box(F.gloss,0,.009,0,.077,.157,.005,.009,.002,-Math.PI/2,0,0,6);
  frame.box(F.nickel,-.039,.003,-.025,.002,.004,.025,.001);
  frame.box(F.nickel,.039,.003,-.018,.002,.004,.019,.001);
  frame.box(F.ivory,0,.004,.084,.010,.006,.013,.002);
  frame.box(F.ivory,0,.004,.091,.005,.005,.008,.002);
  frame.finish(phone,material);
  const screen=optics(new T.MeshBasicMaterial({toneMapped:false}),trim,true,true);
  const images=[];
  for(const alert of [false,true])images.push(basicTexture(384,800,c=>{
    const g=c.createLinearGradient(0,0,0,800);
    g.addColorStop(0,'#28465a');g.addColorStop(.55,'#e8a06e');g.addColorStop(1,'#111824');
    c.fillStyle=g;c.fillRect(0,0,384,800);
    for(let j=0;j<6;j++){
      c.fillStyle=['#d38867','#b96e60','#985760','#643e48','#412f3f','#221d2b'][j];
      c.beginPath();c.moveTo(0,800);
      for(let i=0;i<=384;i++){
        const x=i*.019;
        c.lineTo(i,374+j*58+32*Math.sin(x+j*.75)+12*Math.cos(3*x+j)+.6*Math.cos(x*28));
      }
      c.lineTo(384,800);c.fill();
    }
    type(c,'Friday',192,110,28);type(c,'5:42',192,188,94,'#fff6e4',400);
    type(c,'5G',61,34,17,'#eef3ee',650);
    c.strokeStyle='#eef3ee';c.lineWidth=2.6;
    c.beginPath();c.roundRect(298,27,37,14,4);c.stroke();
    c.fillStyle='#eef3ee';c.fillRect(302,31,25,6);c.fillRect(337,30,3,7);
    c.fillStyle='#07070b';c.beginPath();c.roundRect(135,11,114,29,16);c.fill();
    if(alert) {
      c.fillStyle='#24161dbb';c.beginPath();c.roundRect(10,289,364,133,26);c.fill();
      type(c,'EMERGENCY ALERT',192,323,21,'#ffd397',700);
      type(c,'Strong shaking nearby',192,365,24);type(c,'San Francisco Bay Area',192,394,18);
    }
    c.fillStyle='#eee';c.beginPath();c.roundRect(126,779,132,6,3);c.fill();
  }));
  screen.map=images[0];
  const minutes=[0,0];
  mesh(phone,plate(.072,.149,.008),screen,0,.0118,0,-Math.PI/2);
  const lead=new Parts('Braided charge lead');lead.add(grid(6,20,(u,v)=>[u,v,0]),F.ivory);
  const wire=lead.finish(body,material);wire.frustumCulled=false;
  function update(p,t,{x,z,turn,tiltY,cableX,cableZ}){
    const a=wire.geometry.attributes.position;
    phone.position.x=.050+x;phone.position.z=-.46+z;phone.rotation.y=turn;
    phone.position.y=Y+.007+tiltY*.55;
    const index=t>20?1:0;
    screen.map=images[index];
    const minute=Math.floor(t/60);
    if(minutes[index]!==minute){
      const c=screen.map.image.getContext('2d');
      const g=c.createLinearGradient(0,0,0,800);
      g.addColorStop(0,'#28465a');g.addColorStop(.55,'#e8a06e');g.addColorStop(1,'#111824');
      c.fillStyle=g;c.fillRect(0,132,384,116);
      type(c,clock(t).split(' ')[0],192,188,94,'#fff6e4',400);
      minutes[index]=minute;
      screen.map.needsUpdate=true;
    }
    phone.updateMatrix();
    const start=V(0,.004,.094).applyMatrix4(phone.matrix);
    const points=[
      start,start.clone().add(V(0,.006,.017)),
      V(start.x-.025+cableX,Y+.034+Math.max(.003,z),-.322+cableZ),
      V(.037+cableX*.73,Y+.048+z*.62,-.286+cableZ*.42),
      V(.076,Y+.042,-.294),
      V(.078,Y+.026,-.305)
    ];
    const line=cat(points);
    for(let j=0;j<=20;j++){
      const pos=line.getPoint(j/20),d=line.getTangent(j/20);
      const vec=d.clone().cross(V(1,0,0)).normalize();
      const other=d.clone().cross(vec).normalize();
      for(let i=0;i<=6;i++){
        const k=i*TAU/6,p0=pos.clone().addScaledVector(vec,.00175*Math.cos(k)).addScaledVector(other,.00175*Math.sin(k));
        a.setXYZ(j*7+i,p0.x,p0.y,p0.z);
      }
    }
    a.needsUpdate=true;wire.geometry.computeVertexNormals();
  }
  return update;
}

function coffee(body,material){
  const cup=group(body,CX,Y-.019,CZ),p=new Parts('Paper cup and sleeve');
  const R=.047,H=.155;
  p.add(new T.CylinderGeometry(R,.032,H,46,1,true),BODY,0,H*.5,0);
  p.add(new T.CylinderGeometry(R-.0013,.031,H,46,1,true),[0xd5c7af,.82],0,H*.5,0);
  p.drum(BODY,0,.001,0,.031,.032,.002);
  p.ring(BODY,0,H,0,R-.001,.0027,Math.PI/2,0,0,46);
  p.add(new T.CylinderGeometry(.045,.038,.063,46,1,true),PAPER,0,.086,0);
  p.ring([0xb28955,.66],0,.117,0,.044,.0010,Math.PI/2);
  p.ring([0xaf8855,.73],0,.056,0,.0385,.0011,Math.PI/2);
  p.ring([0xb39168,.78],0,.121,0,.0425,.0006,Math.PI/2);
  p.ring([0x97602e,.78],0,.109,0,.0415,.00083,Math.PI/2);
  p.finish(cup,material);
  const label=basicTexture(512,256,c=>{
    c.fillStyle='#492c1b';
    type(c,'FOG BANK',256,105,62,'#422d21',800);
    type(c,'C O F F E E    C O .',256,164,28,'#483321',600);
    type(c,'SAUSALITO    CA',256,208,19,'#483321',500);
    c.lineWidth=5;
    for(let j=0;j<2;j++){
      c.beginPath();for(let i=0;i<=100;i++)c.lineTo(206+i,34+j*12+4*Math.sin(i*.13));
      c.strokeStyle='#493321';c.stroke();
    }
  });
  mesh(cup,new T.CylinderGeometry(.0453,.0386,.057,27,1,true,-2.348,2.26),new T.MeshBasicMaterial({map:label,transparent:true,depthWrite:false}),0,.087,0);

  const liquid=new Parts('Free coffee surface');
  const NX=48,NY=8;
  liquid.add(grid(NX,NY,(u,v)=>[Math.cos(u*TAU)*v*.044,.085,Math.sin(u*TAU)*v*.044],false,true),COFFEE);
  const disk=liquid.finish(cup,material);
  disk.frustumCulled=false;
  const foam=new Parts('Crema');
  const foamPoints=[],rnd=rand(4532);
  for(let i=0;i<57;i++){
    const a=rnd()*TAU;
    const r0=.00042+rnd()**2*.00177;
    const r=.98-r0*24-rnd()**3*.32;
    const x=r*Math.cos(a),z=r*Math.sin(a);
    const begin=foam.p.length/3;
    foam.ball(i%5?FOAM:[0xdeb36b,.64],0,0,0,r0,.48*r0,r0,0,0,0,6);
    foamPoints.push([x,z,begin,foam.p.length/3]);
  }
  const bubbles=foam.finish(cup,material);
  bubbles.frustumCulled=false;
  const sphere=new T.SphereGeometry(1,7,5),perBurst=36;
  const finish=new T.MeshStandardMaterial({color:0x4d230b,roughness:.164,side:T.DoubleSide});
  const drops=new T.InstancedMesh(sphere,finish,burstLimit*perBurst);
  const flow=pouring(body,CX,Y,CZ,finish);
  drops.boundingSphere=new T.Sphere(V(.02,.853,-.24),.52);
  drops.name='Coffee spray';drops.count=0;body.add(drops);
  const m=new T.Matrix4(),rot=new T.Quaternion(),scale=V(),pos=V(),axis=V(0,1,0),dir=V();
  const r=rand(827);
  const splashes=Array.from({length:perBurst},()=>[r(),r(),r(),r(),r(),r()]);
  let lastLayout='';
  function update(state,t){
    const {tiltX,tiltZ,tiltY,sloshX,sloshZ,level,intercept=level,bursts}=state;
    flow(state,t);
    cup.rotation.z=-tiltX;cup.rotation.x=tiltZ;
    cup.position.y=Y-.019+tiltY;
    const attr=disk.geometry.attributes.position;
    function surface(x,z){
      const slope=sloshX*x+sloshZ*z;
      const reach=Math.hypot(x,z);
      const cutoff=slope<0?clamp((intercept-.0011)*reach/(-.031*slope),.001,1):1;
      const m=slope*cutoff;
      const h=clamp((intercept+.031*m)/(1-.09484*m),.001,H-.002);
      const rad=.03132+.09484*h;
      const ripple=(.00036+.0009*Math.min(1,Math.abs(slope)))*Math.sin(x*8+z*5+t*11)*Math.sin(z*7-t*13);
      const meniscus=.00119*ease(.86,1,reach)*cutoff;
      return [x*rad*cutoff,Math.min(H-.0015,h+ripple+meniscus),z*rad*cutoff];
    }
    for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){
      const a=i/NX*TAU,d=j/NY;
      attr.setXYZ(i+j*(NX+1),...surface(Math.cos(a)*d,Math.sin(a)*d));
    }
    attr.needsUpdate=true;disk.geometry.computeVertexNormals();
    const f=bubbles.geometry.attributes.position;
    for(const [x,z,start,end] of foamPoints){
      const [X,h,Z]=surface(x,z);
      for(let i=start;i<end;i++)f.setXYZ(i,foam.p[i*3]+X,foam.p[i*3+1]+h,foam.p[i*3+2]+Z);
    }
    f.needsUpdate=true;
    // Once a spot reaches the trim it can reuse its last instance matrix.
    // Keep the short ballistic phase live and update spots on the moving phone.
    const latest=bursts.at(-1);
    const settled=latest&&t-latest.time>.591;
    const layout=settled?[latest.time,bursts.length,state.x,state.z,state.turn,tiltY].join('/'):'';
    if(layout&&layout===lastLayout)return;
    lastLayout=layout;
    let count=0;
    for(const burst of bursts){
      const amount=Math.min(1,Math.sqrt(burst.volume*1e6/22));
      for(const [a,b,c,d,e,fraction] of splashes){
        if(fraction>.061+.939*amount)continue;
        const tau=t-burst.time-.103*a;
        if(tau<0)continue;
        const theta=burst.angle+(b-.5)*1.44;
        const v=.158+c*(.22+amount*.37),dy=.172+(.37+.66*amount)*d;
        const base=.136+burst.y;
        const stop=(dy+Math.sqrt(dy*dy+2*9.81*base))/9.81;
        const age=Math.min(tau,stop);
        const X=Math.cos(theta),Z=Math.sin(theta);
        let x=CX+burst.tx*.155+(.045+v*age)*X,z=CZ+burst.tz*.155+(.045+v*age)*Z;
        let h=base+dy*age-.5*9.81*age*age;
        const size=(.00073+e*e*.00198)*(.47+.64*amount);
        const landed=tau>=stop;
        if(landed){
          if(Math.abs(x)>.174||z<-.60||z>-.032||Math.hypot(x-CX,z-CZ)<.047)continue;
          h=Math.abs(x)>.134?.002:-.005;
          if(x>-.020&&z<-.052&&z>-.28)h=-.001;
          if(Math.hypot(x-CX,z-CZ)<.054||Math.hypot(x-CX,z-CZ-.104)<.053)h=.004;
          if(Math.hypot(x+.073,z+.200)<.038)h=.0355;
          if(x<-.02&&x>-.127&&z>-.128&&z<-.093)h=.0064;
          if(x<-.018&&x>-.133&&z<-.285&&z>-.478)h=.008;
          if(x>-.017&&x<.124&&z<-.33&&z>-.59)h=.005;
          if(burst.phone&&z<-.31){
            const [px,pz,yaw]=burst.phone,dx=x-.05-px,dz=z+.46-pz;
            const u=dx*Math.cos(yaw)-dz*Math.sin(yaw),w=dx*Math.sin(yaw)+dz*Math.cos(yaw);
            if(Math.abs(u)<.035&&Math.abs(w)<.073){
              x=.05+state.x+u*Math.cos(state.turn)+w*Math.sin(state.turn);
              z=-.46+state.z+w*Math.cos(state.turn)-u*Math.sin(state.turn);
              h=.019+tiltY*.55;
            }
          }
        }
        pos.set(x,Y+h,z);
        scale.set(size,landed?.00056:size*(1.+v*1.3),size);
        if(landed){
          scale.x*=3.28+1.43*c;scale.z*=2.26+d*1.39;
          rot.setFromAxisAngle(axis,theta);
        }else{
          dir.set(X*v,dy-9.81*age,Z*v).normalize();
          rot.setFromUnitVectors(axis,dir);
        }
        m.compose(pos,rot,scale);drops.setMatrixAt(count++,m);
      }
    }
    drops.count=count;drops.visible=count>0;drops.instanceMatrix.needsUpdate=count>0;
  }
  return update;
}

export function consoleProps(parent,trim){
  const material=trim.material;
  const body=group(parent);body.name='Console suite';
  consoleFrame(body,material);
  const selector=lettering(body),phone=telephone(body,trim),cup=coffee(body,material);
  let last=0,o=rest();
  function update({time:t,player:p}){
    if(p.contents){
      o=p.contents;last=t;
    }else if(t<last||t-last>1.0){
      o=rest();last=Math.max(0,t-.23);
    }
    const elapsed=t-last,steps=Math.ceil(elapsed*144);
    for(let j=0;j<steps;j++)integrate(o,p,elapsed/steps,last+elapsed*(j+1)/steps);
    last=t;
    selector(p.gear);phone(p,t,o);cup(o,t);
  }
  update.inspect=()=>({...o});
  return update;
}
