import * as T from 'three';
import { Parts, fabricTexture } from './meshes.js';
import { printed } from './trim.js';

const V=(x,y,z)=>new T.Vector3(x,y,z);
const lead=0x242832,black=0x141519,silver=0xb6b3ad,navy=0x172339,brass=0xd6b16b;
function tube(p,m,tint,coordinates,radius,steps=16,sides=7) {
  const path=new T.CatmullRomCurve3(coordinates.map(v=>V(...v)));
  p.face(m,new T.TubeGeometry(path,steps,radius,sides,false),tint);
}
function finish(roughness,metalness=0,extra={}) {
  return new T.MeshStandardMaterial({roughness,metalness,side:T.DoubleSide,vertexColors:true,...extra});
}
function equipment(head,metal,plastic,cloth) {
  const p=new Parts();
  for(const d of [-1,1]) {
    const cup=(material,tint,profile)=>p.grid(material,tint,profile.map(([x,r,ao=1])=>Array.from({length:45},(_,i)=>{
      const a=i*Math.PI/22;
      const y=.0565*Math.cos(a)*r,z=.044*Math.sin(a)*r;
      return [d*(x-.056*y),.011+y-.137*z,z+.002,ao];
    })),d<0);
    cup(plastic,0x232327,[[.068,.44,.24],[.068,.7,.55],[.069,.87,.67],[.075,.98],[.084,1],[.092,.98],[.096,.91,.51],[.092,.58]]);
    cup(plastic,0x343438,[[.082,.994],[.083,1.012],[.084,.998]]);
    cup(metal,0x706c65,[[.094,.92,.58],[.096,.938],[.099,.92],[.099,.878]]);
    cup(plastic,0x2c3034,[[.098,.9,.7],[.101,.919],[.105,.89],[.113,.791],[.119,.56],[.119,.512,.4],[.12,.491],[.121,.23],[.12,.001]]);
    cup(metal,0x48494b,[[.118,.59],[.119,.62],[.118,.648]]);
    for(const sign of [-1,1]) {
      tube(p,metal,0x45464a,[[d*.104,.083,.002],[d*.112,.066,sign*.024],[d*.112,.043,sign*.036],[d*.107,.011,sign*.04]],.0031);
      p.face(metal,new T.CylinderGeometry(.006,.006,.012,14),0x494a4e,d*.108,.011,sign*.04,0,0,Math.PI/2);
      p.face(metal,new T.CylinderGeometry(.003,.003,.002,12),silver,d*.114,.011,sign*.04,0,0,Math.PI/2);
      p.box(plastic,black,d*.1152,.011,sign*.04,.0005,.00076,.004,0,.457);
    }
    for(let j=0;j<8;j++)p.box(plastic,black,d*.121,.02,.004*(j-3.5),.001,.006,.0013,.0004,.141);
    p.box(metal,0x797c80,.105*d,.087,.004,.006,.044,.024,.002,0,0,.13*d);
    p.box(plastic,0x232429,.103*d,.093,.004,.012,.021,.031,.004,0,0,.119*d);
    for(let j=0;j<3;j++)p.box(metal,0x37383a,d*(.1075+.00042*j),.078-j*.003,.004,.0007,.0013,.015,.0003,0,0,.155*d);
  }
  const arch=(rx,ry,z,ao=1)=>Array.from({length:51},(_,i)=>{
    const a=(.117+.766*i/50)*Math.PI;
    return [rx*Math.cos(a),.047+ry*Math.sin(a),z+.003,ao,i*.071,z*44];
  });
  p.grid(cloth,0x242528,[arch(.103,.105,-.014,.51),arch(.103,.105,.014),arch(.108,.116,.019),arch(.11,.12,.018),arch(.11,.12,-.018),arch(.106,.116,-.019),arch(.103,.105,-.014)]);
  p.grid(plastic,0x1c1f26,[arch(.108,.118,.016),arch(.111,.123,.015),arch(.112,.125,.01),arch(.112,.125,-.01),arch(.111,.123,-.015),arch(.108,.118,-.016)]);
  // Swivelling boom, gooseneck with a serrated strain relief, and foam
  // windscreen a little to the side of the mouth.
  p.face(plastic,new T.CylinderGeometry(.013,.014,.014,24),0x20252d,-.111,-.016,-.021,0,0,Math.PI/2);
  p.face(metal,new T.CylinderGeometry(.008,.008,.003,24),0x494949,-.119,-.016,-.021,0,0,Math.PI/2);
  tube(p,plastic,0x202226,[[-.114,-.017,-.024],[-.104,-.031,-.064],[-.084,-.048,-.116],[-.044,-.055,-.145]],.0031,24,10);
  tube(p,plastic,0x363537,[[-.114,-.017,-.024],[-.109,-.024,-.045],[-.102,-.031,-.063]],.00541,10);
  for(let i=0;i<7;i++)p.face(metal,new T.CylinderGeometry(.00579,.00579,.0008,14),0x232426,-.112+.00094*i,-.019-i*.00112,-.032-i*.00314,1.29,0,.247);
  p.box(plastic,black,-.056,-.054,-.139,.018,.012,.011,.004,.08,.51);
  p.face(cloth,new T.CapsuleGeometry(.0098,.017,7,16),0x21232a,-.035,-.056,-.148,.011,.315,1.642,1.6,2.6);
  p.add(head,null,true,'Flight headset · boom and ear seals');
}

function row(width,coords,offset=0) {
  return coords.map(([x,y,z,ao=1],i)=>[-1,1].map((d,k)=>[x+d*width/2,y,z+offset,ao,k*.4,i*.29]));
}
function harness(p,cloth,metal,plastic,sample) {
  const belt=0x595a5b,trim=0x313439;
  for(const d of [-1,1]) {
    const path=[[.127,.485,.014],[.122,.561,.003],[.113,.613,-.024],[.113,.637,-.053],
      [.111,.643,-.082],[.107,.622,-.124],[.106,.589,-.153],[.105,.536,-.182],[.101,.475,-.228],
      [.096,.428,-.244],[.088,.377,-.244],[.077,.326,-.245],[.059,.246,-.258],[.029,.168,-.265]];
    const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>V(d*x,y,z)));
    const pts=curve.getPoints(43).map(pt=>pt.toArray());
    // Keep the webbing taut across the chest. Wrap the edges back toward
    // the fabric at the ribs, where the sleeve curves off to each side.
    const warp=([x,y,z],u)=>{
      const px=x+.02175*u;
      if(y<.615&&z<-.08&&y>.304) {
        const depth=sample(px,y,true);
        const mix=T.MathUtils.smoothstep(y,.304,.37)*(1-T.MathUtils.smoothstep(y,.57,.615));
        if(Number.isFinite(depth)&&depth<-.112)z=T.MathUtils.lerp(z,depth-.007-.002*(1-u*u),mix);
      }
      return [px,y,z];
    };
    p.grid(cloth,belt,pts.map((pt,i)=>[-1,-.47,0,.47,1].map(u=>[...warp(pt,u),1,u*.21,i*.29])));
    for(const e of [-1,1]) {
      const path=pts.map(pt=>warp(pt,e*.95));
      tube(p,cloth,trim,path,.00108,42,5);
      const hems=path.map(([x,y,z])=>[x-e*.0028,y+.00032,z-.0006]);
      for(let k=13;k<hems.length-1;k++) {
        const a=hems[k],b=hems[k+1];
        for(let j=0;j<3;j++) {
          const stitch=t=>a.map((v,i)=>T.MathUtils.lerp(v,b[i],t));
          p.grid(cloth,0x96968f,row(.00077,[stitch(j/3),stitch((j+.53)/3)]));
        }
      }
    }
    // Brushed length-adjuster and return loop.
    p.box(metal,0x838485,d*.1,.421,-.244,.054,.027,.006,.003,.016,-d*.19,-d*.14);
    p.box(plastic,0x24272c,d*.1,.421,-.248,.046,.015,.003,.001,0,-d*.19,-d*.14);
    p.box(cloth,belt,d*.098,.393,-.25,.04,.055,.003,.001,0,-d*.19,-d*.146);
    p.box(metal,0xbcb8b2,d*.1,.424,-.25,.044,.004,.003,.001,0,-d*.19,-d*.14);
    const lap=new T.CatmullRomCurve3([[.22,.014,.015],[.212,.091,-.104],[.184,.143,-.21],[.136,.153,-.239],[.07,.154,-.257],[.01,.154,-.269]].map(([x,y,z])=>V(x*d,y,z)));
    p.grid(cloth,belt,lap.getPoints(29).map((pt,i)=>[-1,1].map((s,k)=>[pt.x,pt.y+.023*s,pt.z,1,i*.21,k*.43])));
    for(const s of [-1,1])tube(p,cloth,trim,lap.getPoints(18).map(v=>[v.x,v.y+s*.022,v.z]),.0013,18,5);
    p.box(metal,silver,d*.041,.158,-.266,.043,.031,.015,.004,0,d*.11);
    p.box(plastic,lead,d*.043,.158,-.273,.019,.016,.003,.001,0,d*.11);
  }
  for(const [r,z,c,m] of [[.035,-.274,0x9d9c97,metal],[.032,-.281,0x191d23,plastic],[.022,-.285,0x862c18,plastic]])
    p.face(m,new T.CylinderGeometry(r,r,.008,24),c,0,.157,z,Math.PI/2);
  p.box(metal,0xd6b79f,0,.157,-.29,.007,.032,.004,.002,0,0,.48);
}

// Project the trim onto the actual folded shirt, including sleeve seams.
// Restrict the ray test to the upper shirt during assembly, once at load.
function garmentSampler(geometry) {
  const {position,uv}=geometry.attributes;
  const indices=geometry.index.array,faces=[],points=new Map();
  const vertex=i=>{
    if(!points.has(i))points.set(i,new T.Vector3().fromBufferAttribute(position,i));
    return points.get(i);
  };
  for(let i=0;i<indices.length;i+=3) {
    const k=indices[i];
    if(uv.getX(k)<.5||uv.getY(k)<.5||position.getY(k)<.287)continue;
    const a=vertex(k),b=vertex(indices[i+1]),c=vertex(indices[i+2]);
    faces.push({a,b,c,min:Math.min(a.x,b.x,c.x),max:Math.max(a.x,b.x,c.x)});
  }
  const ray=new T.Ray(),hit=new T.Vector3();
  return function sample(x,s,front=false) {
    if(front){ray.origin.set(x,s,-.383);ray.direction.set(0,0,1)}
    else {ray.origin.set(x,.812,s);ray.direction.set(0,-1,0)}
    let height=-Infinity;
    for(const {a,b,c,min,max} of faces)if(min<=x&&max>=x&&ray.intersectTriangle(a,b,c,false,hit))
      height=Math.max(height,front?-hit.z:hit.y);
    return front?-height:height;
  };
}
function collar(p,cloth,d) {
  // From the knot, around the neck to the nape. The lower edge enters
  // the original shirt on all sides, so the collar stays closed in profile.
  const stand=[
    [[0,619,-157],[19,623,-153],[42,631,-141],[56,640,-126],[63,649,-109],[64,653,-85],[55,652,-66],[33,652,-58],[0,650,-56]],
    [[0,621,-170],[19,625,-165],[42,636,-153],[59,645,-135],[69,654,-114],[72,659,-85],[62,659,-58],[39,658,-42],[0,657,-38]],
    [[0,608,-170],[19,612,-166],[46,622,-155],[66,633,-139],[79,643,-117],[83,649,-81],[72,649,-49],[45,647,-36],[0,646,-35]],
    [[0,588,-171],[24,591,-167],[49,600,-156],[73,616,-139],[87,629,-116],[92,637,-82],[77,636,-48],[45,628,-33],[0,623,-33]],
    [[0,553,-171],[24,562,-166],[53,581,-151],[76,595,-134],[93,612,-113],[103,628,-82],[85,617,-54],[45,582,-42],[0,577,-41]]
  ];
  const curve=points=>new T.CatmullRomCurve3(points.map(([x,y,z])=>V(d*x/1000,y/1000,z/1000)));
  p.grid(cloth,0xdedfdc,stand.map((r,i)=>curve(r).getPoints(30)
    .map((p,j)=>[p.x,p.y,p.z,[.51,.94,.92,.85,.74][i],j*.063,i*.145])),d<0);
  const tip=[
    [[16,622,-175],[41,637,-157],[65,648,-128],[78,655,-102],[79,654,-69],[59,652,-48]],
    [[21,611,-181],[45,622,-164],[72,634,-144],[84,646,-112],[86,646,-73],[70,645,-47]],
    [[28,596,-180],[54,607,-166],[76,621,-145],[91,634,-119],[95,639,-79],[78,635,-45]],
    [[47,547,-181],[62,579,-163],[83,608,-142],[97,624,-118],[103,632,-81],[85,622,-43]]
  ];
  const rows=tip.map((r,i)=>curve(r).getPoints(24)
    .map((p,j)=>[p.x,p.y,p.z,[.96,1,.948,.88][i],j*.071,i*.176]));
  p.grid(cloth,0xe4e3dd,rows,d<0);
  const seam=rows.map(r=>r[0]).concat(rows[3].slice(1)).map(pt=>pt.slice(0,3));
  tube(p,cloth,0xdbdbd6,seam,.00082,42,6);
}
function jacket(p,cloth,metal,plastic,sample) {
  const profile=[[.621,.021,-.171],[.608,.023,-.172],[.585,.013,-.174],[.555,.014,-.181],
    [.516,.016,-.198],[.474,.02,-.219],[.424,.024,-.238],[.401,.026,-.241],[.344,.027,-.244],[.241,.032,-.248],[.21,.0008,-.249]];
  p.grid(cloth,navy,profile.map(([y,w,z],j)=>[-1,-.46,0,.39,1].map((u,i)=>[u*w,y,z-.003*(1-u*u),.88+.13*(i%2),u*.41,j*.59])));
  p.grid(cloth,0x1a273f,[[.625,.024,-.173],[.611,.026,-.182],[.585,.014,-.186]].map(([y,w,z],j)=>[-1,-.5,0,.5,1].map(u=>[u*w,y,z-.005*(1-u*u),1,u*.5,j*.16])));
  p.box(metal,0xc7b483,0,.412,-.244,.051,.004,.002,.00073);
  for(const d of [-1,1]) {
    collar(p,cloth,d);
    // Sewn boards follow the drop of each shoulder. Three paired rows of
    // gold braid and a recessed snap identify the right-seat officer.
    const board=(x,v,lift=0)=>{
      const z=-.094+v*.028;
      const top=sample(x*d,z);
      const y=Number.isFinite(top)?top:.642-.348*(x-.106)-3.95*(x-.106)**2;
      return [x*d,y+.0026+lift,z,1,x*12,v*.21];
    };
    const widths=[-1,-.8,-.6,-.4,-.2,0,.2,.4,.6,.8,1];
    p.grid(cloth,0x0d1726,Array.from({length:28},(_,i)=>widths.map(v=>board(.112+.004*i,v))));
    for(const v of [-1,1])tube(p,cloth,0x222734,Array.from({length:13},(_,i)=>board(.112+i*.009,v).slice(0,3)),.00145,21,5);
    for(const x of [.165,.182,.199]) {
      const line=(a,b,tint)=>p.grid(metal,tint,[a,b].map(dx=>widths.map(v=>board(x+dx,v,.00138))));
      line(-.005,.005,0xd6a34f);line(-.004,-.0027,0xf1c773);line(.0028,.004,0xae8043);
    }
    const [x,y,z]=board(.132,0,.002);
    p.face(metal,new T.CylinderGeometry(.007,.007,.0031,18),brass,x,y,z,0,0,-d*.41);
    p.box(plastic,0x6a5e4c,x,y+.0019,z,.0012,.0005,.006);
  }
  // Stitched breast pocket and pair of metal wings with an enamel shield.
  const face=(x,y,lift=.0016)=>{
    const depth=sample(x,y,true);
    return [x,y,(Number.isFinite(depth)?depth:-.219)-lift,1,x*6.2,y*6.2];
  };
  const patch=(mat,tint,x,y,w,h,lift,dx=0,text=false)=>{
    const count=h>.04?16:4;
    p.grid(mat,tint,Array.from({length:count+1},(_,k)=>Array.from({length:13},(_,j)=>{
      const pt=face(x+(j-6)/12*w,y+(k/count-.5)*h+(j-6)*dx/12,lift);
      if(text){pt[4]=1-j/12;pt[5]=k/count}
      return pt;
    })),true);
  };
  patch(cloth,0xd7d8d8,-.138,.392,.047,.074,.0031);
  patch(cloth,0xf1f1ea,-.138,.418,.049,.023,.0047);
  for(const d of [-1,1])for(let k=0;k<4;k++)
    patch(metal,k%2?0xb9873b:brass,-.137+d*(.013-.0017*k),.46-.003*k,.021-.0032*k,.00255,.0052,d*.0048);
  patch(metal,brass,-.137,.455,.01,.013,.0061);
  patch(plastic,navy,-.137,.455,.006,.008,.0071);
  const pin=printed(480,112,c=>{
    c.fillStyle='#1a2636';c.fillRect(0,0,480,112);
    c.fillStyle='#e6ce8e';c.font='bold 54px Arial';c.textAlign='center';c.fillText('M. PARKER',240,76);
  });
  patch(metal,brass,-.138,.419,.039,.011,.0063);
  patch(pin,0xffffff,-.138,.419,.038,.009,.0072,0,true);
}
function checklist(parent,plastic) {
  const pad=new Parts();
  const face=printed(960,624,c=>{
    c.fillStyle='#deded8';c.fillRect(0,0,960,624);
    c.fillStyle='#202c40';c.fillRect(0,0,960,77);
    c.fillStyle='#eef0f3';c.font='bold 31px Arial';c.fillText('PACIFIC    /    PX-8',34,49);
    c.font='bold 25px Arial';c.fillText('APPROACH   •   28R',658,49);
    for(const [i,s] of ['Approach briefing','Landing data','Airport elevation','Cabin report','Runway confirmed','Visual references','Landing checklist','Missed approach'].entries()){
      const y=114+i*61;
      c.fillStyle=i%2?'#cbcece':'#e6e5dc';c.fillRect(33,y-20,894,58);
      c.fillStyle='#20283a';c.font='bold 25px Arial';c.fillText(s,108,y+14);
      c.fillStyle='#576277';c.font='21px monospace';c.fillText('• '.repeat(20),497,y+12);
      c.strokeStyle='#252d3c';c.lineWidth=2;c.strokeRect(53,y-7,22,22);
      if(i<5) {
        c.strokeStyle='#32467c';c.lineWidth=5;c.beginPath();c.moveTo(56,y-2);c.lineTo(65,y+12);c.lineTo(84,y-15);c.stroke();
      }
    }
  });
  pad.box(plastic,0x323a4a,0,0,-.002,.216,.149,.003,.0012);
  pad.box(plastic,0xe3e1d5,0,0,.00061,.211,.145,.0023,.0011);
  pad.face(face,new T.PlaneGeometry(.21,.144),0xffffff,0,0,.00188);
  pad.box(plastic,0x777c82,0,.071,.002,.062,.009,.003,.001);
  const group=new T.Group();group.position.set(0,.538,-.347);group.rotation.x=-.657;
  group.name='Checklist';
  parent.add(group);
  pad.add(group,null,true,'Flight deck · approach notes');
  return group;
}

export function uniform(bones,geometry) {
  const metal=finish(.344,.63),plastic=finish(.534,.072);
  const weave=fabricTexture('fabric');
  const cloth=finish(.857,0,{map:weave,bumpMap:weave,bumpScale:.00035});
  const chest=new T.Group();bones.back.add(chest);
  chest.position.copy(bones.back.position).negate();
  equipment(bones.head,metal,plastic,cloth);
  const p=new Parts();
  const surface=garmentSampler(geometry);
  jacket(p,cloth,metal,plastic,surface);
  harness(p,cloth,metal,plastic,surface);
  p.add(chest,null,true,'First officer · uniform and restraints');
  return checklist(chest,plastic);
}
