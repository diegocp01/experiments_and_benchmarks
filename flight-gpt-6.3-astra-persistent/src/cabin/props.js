import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Parts } from './meshes.js';

function cover(group,width,height,depth,r,color) {
  const body=new T.Mesh(new RoundedBoxGeometry(width,height,depth,3,r),new T.MeshStandardMaterial({color,metalness:.46,roughness:.36}));
  body.castShadow=true;body.receiveShadow=true;group.add(body);return body;
}

function print(w,h,draw) {
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');
  draw(c,w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
export function makePhone(index) {
  const root=new T.Group();
  const focus=root.userData.gazePoint=new T.Vector3();
  root.position.set(0,.37,-.424);root.rotation.x=-.56;root.name='Phone';
  cover(root,.076,.149,.009,.004,0x272931);
  const p=new Parts();
  const metal=new T.MeshStandardMaterial({metalness:.68,roughness:.29,vertexColors:true});
  for(const side of [-1,1]) {
    const z=side<0?.019:.01;
    p.box(metal,0x776f65,side*.0381,.014,0,.0012,z,.0031,.00058);
    p.box(metal,0x24272e,side*.0381,.045,0,.0012,.009,.0029,.00057);
  }
  p.box(metal,0x2d323a,-.017,.051,-.0053,.034,.037,.003,.0014);
  for(const [x,y] of [[-.024,.061],[-.024,.044],[-.009,.052]]) {
    p.face(metal,new T.CylinderGeometry(.007,.007,.002,20),0x6a6661,x,y,-.0075,Math.PI/2);
    p.face(metal,new T.CylinderGeometry(.0059,.0059,.002,20),0x0c1829,x,y,-.0078,Math.PI/2);
  }
  p.add(root,null,false,'Phone hardware');
  const main=index===0;
  const name=main?'Maya':index===5?'Dan':'Alex';
  const lines=main?['Nearly there?','I can see the bay.','I’m by arrivals.','See you soon','I’ll be outside.']:
    ['Free for dinner?','After seven?','Perfect.','Will call you','Great!'];
  const reply=lines[3];
  const keys=['QWERTYUIOP','ASDFGHJKL','ZXCVBNM'];
  const pulses={left:0,right:0,targets:[new T.Vector3(),new T.Vector3()]};
  let lastState=-1;
  // Keep one emissive map per handset and only upload it when a character
  // is typed or a new message arrives. The thumb motion uses the same clock.
  const map=print(320,640,()=>{});
  const c=map.image.getContext('2d');
  const box=(x,y,w,h,r,color)=>{
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  };
  const text=(x,y,color,font,line,align='left')=>{
    c.fillStyle=color;c.font=font;c.textAlign=align;c.fillText(line,x,y);
  };
  const paint=(count,sent,received,arrived,active)=>{
    const status='#e6ebf2',sub='#97a4b5',key='#4b5464';
    const boundary='#1e2734';
    c.fillStyle='#0f151e';c.fillRect(0,0,320,640);
    c.fillStyle=boundary;c.fillRect(0,0,320,94);
    text(22,19,status,'bold 12px Arial','5:34');
    box(120,6,80,16,8,'#06090d');
    box(275,10,19,8,2,status);box(295,12,2,4,1,sub);
    for(let j=0;j<3;j++){
      c.strokeStyle=status;c.lineWidth=1.7;c.beginPath();c.arc(261,19,2+4*j,Math.PI*1.22,Math.PI*1.78);c.stroke();
    }
    box(141,30,38,38,19,main?'#70554c':'#465272');
    text(160,56,status,'bold 19px Arial',name[0],'center');
    text(160,86,status,'bold 14px Arial',name,'center');
    text(15,74,'#68abfa','30px Arial','‹');
    text(160,117,sub,'bold 11px Arial','Today   5:31 PM','center');
    const limit=arrived?5:sent?4:received?3:2;
    for(let i=0;i<limit;i++) {
      c.font='16px Arial';
      const line=lines[i],width=c.measureText(line).width+30;
      const x=i%2?307-width:13,y=133+i*42;
      box(x,y,width,34,16,i%2?'#2872ce':'#343f4f');
      text(x+14,y+23,'#f6f8fa','16px Arial',line);
    }
    if(sent&&!arrived)text(300,326,sub,'11px Arial','Delivered','right');
    box(10,370,300,38,19,'#293442');
    text(24,395,count&&!sent?status:sub,'15px Arial',count&&!sent?reply.slice(0,count):'Message');
    if(count&&!sent) {
      box(276,375,28,28,14,'#216dcb');text(290,396,status,'bold 20px Arial','↑','center');
    }
    c.fillStyle=boundary;c.fillRect(0,419,320,221);
    for(let j=0;j<3;j++) {
      const row=keys[j],start=(320-row.length*31)/2;
      for(let i=0;i<row.length;i++) {
        const x=start+i*31,y=428+j*45;
        box(x,y,27,38,5,row[i]===active?'#869bb6':key);
        text(x+13.5,y+25,status,'17px Arial',row[i],'center');
      }
    }
    box(8,563,62,37,6,'#37404d');box(76,563,166,37,6,active===' '?'#869bb6':key);box(248,563,64,37,6,'#37404d');
    text(38,586,status,'14px Arial','123','center');
    text(159,586,status,'13px Arial','space','center');
    text(280,586,status,'13px Arial','return','center');
    box(98,626,124,5,3,status);
    map.needsUpdate=true;
  };
  const lcd=new T.Mesh(new T.PlaneGeometry(.069,.14),new T.MeshBasicMaterial({map,color:0xf4f6ff}));
  lcd.position.z=.0048;root.add(lcd);
  const onset=main?5.6:1.4+index*.83;
  const taps=Array.from(reply,(_,i)=>onset+i*.316+.045*Math.sin(i*12.37)+.093*Math.sin(i*.97));
  taps.push(taps.at(-1)+.57);
  // Map actual key centres into the handset's local coordinate system.
  const strokes=root.userData.strokes=taps.map((at,i)=>{
    const letter=reply[i]?.toUpperCase()||'';
    const row=letter?keys.findIndex(r=>r.includes(letter)):-1;
    const x=row>=0?(320-keys[row].length*31)/2+31*keys[row].indexOf(letter)+13.5:letter?209:290;
    const y=row>=0?447+45*row:letter?581:389;
    const finger=x<160?0:1;
    return {at,letter,finger,pad:new T.Vector3((x/320-.5)*.069,(.5-y/640)*.14,.0048)};
  });
  function update(t) {
    const count=taps.filter(at=>t>=at).length;
    pulses.left=pulses.right=0;
    let active='';
    for(const [i,v] of pulses.targets.entries())v.set(i?.013:-.013,-.032,.0093);
    strokes.forEach(({at,letter,finger,pad})=>{
      const d=t-at;
      const pulse=Math.exp(-(d*d)/.0039);
      const side=finger?'right':'left';
      pulses[side]=Math.max(pulses[side],pulse);
      const ease=T.MathUtils.smoothstep(d,-.194,-.051)-T.MathUtils.smoothstep(d,.051,.195);
      const target=pulses.targets[finger];
      if(ease>0) {
        target.x=T.MathUtils.lerp(target.x,pad.x,ease);
        target.y=T.MathUtils.lerp(target.y,pad.y,ease);
        target.z=.0093-.0045*pulse+.0028*Math.sin(Math.PI*ease);
      }
      if(pulse>.47)active=letter;
    });
    const sent=count===taps.length,received=t>onset-2.7,arrived=t>taps.at(-1)+3.4;
    // Reading line, keyboard and reply are separate physical targets.
    const keying=T.MathUtils.smoothstep(t,onset-.31,onset-.16)-T.MathUtils.smoothstep(t,taps.at(-1)-.16,taps.at(-1)+.02);
    const read=arrived?318:sent?276:received?235:191;
    const pixel=T.MathUtils.lerp(read,455+28*Math.sin(t*2.22),keying);
    focus.set((received&&!sent||arrived?-.011:.011)+Math.sin(2.23*t)*.004,(.5-pixel/640)*.14,.0048);
    const state=count*1024+received*256+arrived*512+(active.charCodeAt(0)||0);
    if(state!==lastState){paint(count,sent,received,arrived,active);lastState=state}
    return pulses;
  }
  update(0);
  return {root,update};
}

// Original text printed on the two sides of the loose leaf, and the pages
// underneath it. Running heads and page numbers alternate across the gutter.
const paragraphs=[
  'The first boat crossed at six, in the hour when the light rested on the water before finding its way up the hill. From the garden we could see the smoke about her little stack and hear the bells over the harbour.',
  'My brother put his hands in his pockets. At the end of the narrow road, where the trees gave way to grass, the old bench was still there. We sat down and watched the morning come ashore.',
  'Beyond the headland a row of white houses looked out to sea. We had known all their names once, and the names of the lanes between them. He could still tell me which gardens had the best apples.',
  'We came to a stand of pines. Through the branches I could see the long coast stretching to the south, and a pale line where the rain was moving out over the water.',
  '“We have time,” he said, taking a folded map from inside his coat. He let it open across his knees and held it there with one hand. “There’s a path here that goes all the way round.”',
  'The light had reached the windows of the little station. For a few moments its glass held a second sea above our heads, deep blue and utterly still. Then the door swung open and the reflection broke.',
  'At the far end of the platform the woman in the red scarf was waiting. I recognised her by the way she stood with one foot on the old leather case and her head turned, listening.',
  'On the back of the photograph someone had written a date in pencil. The year was difficult to make out. The day and the month, though, were as clear as if the words had been written yesterday.'
];
const pageMaps=new Map();
function bookPage(n) {
  if(pageMaps.has(n))return pageMaps.get(n);
  const map=print(512,704,(c,w,h)=>{
    const gradient=c.createLinearGradient(n%2?0:w,0,n%2?w:0,0);
    gradient.addColorStop(0,'#b09977');gradient.addColorStop(.09,'#e7d9bb');
    gradient.addColorStop(.24,'#f6eed9');gradient.addColorStop(1,'#f4e9ce');
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    c.fillStyle='#4c3e32';c.textAlign='center';c.font='15px Georgia';
    c.fillText(n%2?'T H E   L O N G   C O A S T':'C H A P T E R   S E V E N',w/2,39);
    c.font='17px Georgia';c.fillText(n,w/2,672);
    c.textAlign='left';c.font='18px Georgia';c.fillStyle='#352e25';
    let y=84;
    for(let j=0;j<5;j++) {
      const words=paragraphs[(n*3+j)%paragraphs.length].split(' ');
      let x=73,line='';
      for(const word of words) {
        if(c.measureText(line+word).width>457-x) {
          if(y<634)c.fillText(line,x,y);
          x=53;y+=23;line='';
        }
        line+=word+' ';
      }
      if(y<634)c.fillText(line,x,y);
      y+=23;
    }
  });
  pageMaps.set(n,map);
  return map;
}

export function makeBook(index) {
  const root=new T.Group(),bindings=new Parts();
  const focus=root.userData.gazePoint=new T.Vector3();
  root.position.set(0,.313,-.445);root.rotation.x=-.69;
  root.name='Hardback · The Long Coast';
  const page=index===2?82:106,angle=.125;
  const jacket=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,side:T.DoubleSide});
  const coverTint=index===2?0x753e2d:0x375965;
  for(const s of [-1,1]) {
    bindings.box(jacket,coverTint,.065*s,0,-.001,.131,.188,.004,.002,0,-s*angle);
    bindings.box(jacket,0xe4d7bc,.0635*s,0,.008,.127,.179,.015,.001,0,-s*angle);
    for(let k=0;k<7;k++) {
      const shade=k%2?0xd3c3a5:0xbda880;
      bindings.box(jacket,shade,s*(.1269-k*.00021),0,.0106+k*.00184,.0003,.178,.00041,0,0,-s*angle);
    }
    const paper=new T.Mesh(new T.PlaneGeometry(.127,.179),new T.MeshStandardMaterial({map:bookPage(page+(s>0?3:0)),roughness:.84}));
    paper.position.set(s*.063,0,.01592);paper.rotation.y=-s*angle;paper.receiveShadow=true;root.add(paper);
  }
  bindings.box(jacket,coverTint,0,0,-.004,.018,.188,.016,.007);
  bindings.add(root,null,true,'Cloth binding');
  const cols=24,rows=8,sheet=new T.PlaneGeometry(.1266,.1785,cols,rows);
  const back=bookPage(page+2).clone();back.repeat.x=-1;back.offset.x=1;
  for(const side of [T.FrontSide,T.BackSide]) {
    const mat=new T.MeshStandardMaterial({map:side===T.FrontSide?bookPage(page+1):back,side,roughness:.81});
    const leaf=new T.Mesh(sheet,mat);leaf.receiveShadow=true;leaf.castShadow=side===T.FrontSide;
    leaf.name='Turning page';root.add(leaf);
  }
  sheet.boundingSphere=new T.Sphere(new T.Vector3(0,0,.02),.17);
  sheet.attributes.position.setUsage(T.DynamicDrawUsage);
  let last=-1;
  return {root,update(t) {
    // The sheet turns edge-on at 7.8 s, in sync with the rustle behind 8A.
    const turn=T.MathUtils.smoothstep(t,index===2?7.42:12.71,index===2?8.18:13.47);
    focus.set(.046*(1.-2*turn),.029*Math.cos(.73*t),.021);
    if(turn===last)return;
    last=turn;
    const bend=Math.sin(turn*Math.PI);
    for(let j=0;j<=rows;j++) {
      const v=j/rows-.5;
      let x=0,z=.00852;
      for(let i=0;i<=cols;i++) {
        const u=i/cols;
        if(i) {
          // Integrate the tangent instead of stretching a flat page. The
          // upper edge trails the thumb by a fraction of the stroke.
          const a=angle+(Math.PI-2*angle)*turn+bend*(.56-.98*u+.31*v);
          x+=Math.cos(a)*.1266/cols;z+=Math.sin(a)*.1266/cols;
        }
        sheet.attributes.position.setXYZ(j*(cols+1)+i,x,-.1785*v,z);
      }
    }
    sheet.attributes.position.needsUpdate=true;sheet.computeVertexNormals();
  }};
}
