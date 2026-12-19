import {loseFooting} from './support.js';
import * as T from 'three';
import {batch,painted,panel} from './platforms.js';

// Street furniture sits just inside the parking lane, leaving the crosswalk
// and the sidewalk clear. All rigid hardware is submitted in two batches.
export function streetscape(scene){
  const group=new T.Group(),{box,cylinder,globe,commit}=batch(group);
  const steel=0x616673,iron=0x25282d,rubber=0x13161c,orange=0xff5921,white=0xfdf7ef;
  const half=Math.PI*.5;
  // Slim pedestrian wayfinding signs with a north-up street grid, a walking
  // radius, and route markers printed behind a second pane of glass.
  const guide=painted(512,1264,(c,w,h)=>{
    c.fillStyle='#12181c';c.fillRect(0,0,w,h);
    c.fillStyle='white';c.font='900 47px Arial';c.fillText('NYC',23,67);
    c.fillStyle='#ffd234';c.fillRect(22,89,468,7);
    c.fillStyle='#f7f6f2';c.font='bold 66px Arial';c.fillText('Times Square',20,175,467);
    c.font='32px Arial';c.fillText('Seventh Avenue',22,219);
    c.fillStyle='#dee2dd';c.fillRect(18,252,w-36,728);
    c.save();c.beginPath();c.rect(18,252,w-36,728);c.clip();
    c.translate(256,613);c.rotate(-.49);
    for(let i=-3;i<=3;i++){
      for(let j=-8;j<=8;j++){
        const x=i*177,y=j*63;
        c.fillStyle=(i+j)%3?'#b2b8b5':'#aab4bc';c.fillRect(x+10,y+7,157,50);
        c.fillStyle='#d1d7d9';c.fillRect(x+24,y+12,84,29);
        c.fillStyle='#414e57';c.font='12px Arial';c.fillText('W '+(45-j)+' St',x+28,y+5);
      }
    }
    c.lineWidth=16;c.strokeStyle='#fffce3';c.beginPath();c.moveTo(-135,580);c.lineTo(116,-500);c.stroke();
    for(const [color,x] of [['#c8203c',1],['#eaa318',11],['#416cc0',-177]]){
      c.lineWidth=4;c.strokeStyle=color;c.beginPath();c.moveTo(x,-560);c.lineTo(x,560);c.stroke();
      for(let j=-4;j<5;j++){
        c.fillStyle='#333e47';c.beginPath();c.arc(x,j*189,7,0,2*Math.PI);c.fill();
      }
    }
    c.restore();
    c.strokeStyle='#405466';c.lineWidth=2;c.beginPath();c.arc(256,613,209,0,2*Math.PI);c.stroke();
    c.strokeStyle='#000';c.fillStyle='#ffd238';c.lineWidth=5;c.beginPath();c.arc(256,613,17,0,2*Math.PI);c.fill();c.stroke();
    c.fillStyle='white';c.font='bold 32px Arial';
    for(const [i,name] of ['↑  Duffy Square','↓  Times Sq–42 St','→  Bryant Park'].entries())c.fillText(name,26,1044+i*68);
  });
  for(const [x,z] of [[-11.05,-8],[10.7,12],[-8.5,-56.6]]){
    box(x,1.305,z,.16,2.61,1.067,iron);
    for(const j of [-1,1]){
      cylinder(x,1.305,z+.532*j,.087,2.61,steel);
      panel(guide,.977,2.421,x+j*.086,1.316,z,group,j*half);
    }
    box(x,2.627,z,.173,.025,1.095,0xdbe5f9,true);
    box(x,.091,z,.245,.182,1.103,rubber);
  }
  // Continuous speckled granite protection along the west pedestrian plaza.
  // Breaks at the crossings and drainage slots give each length a real end.
  const grit=painted(512,128,(c,w,h)=>{
    const a=c.createImageData(w,h);
    let seed=12471;
    for(let i=0;i<a.data.length;i+=4){
      seed=Math.imul(1664525,seed)+1013904223>>>0;
      const v=120+82*(seed/4294967296-.5)+12*Math.sin(i*.109);
      a.data.set([v,v+1,v+4,255],i);
    }
    c.putImageData(a,0,0);
    const wash=c.createLinearGradient(0,0,0,h);
    for(const [f,k] of [[0,'#ffefd999'],[.05,'#82765e22'],[.64,'#40405a22'],[1,'#151931cc']])wash.addColorStop(f,k);
    c.fillStyle=wash;c.fillRect(0,0,w,h);
    for(let i=0;i<38;i++){
      c.fillStyle='#07121c1c';c.fillRect((i*29)%w,0,1+i%7,33+27*Math.sin(i*29));
    }
  });
  const granite=new T.MeshStandardMaterial({map:grit,roughness:.59,metalness:.13});
  const falls=[];
  for(const z of [-11.6,-7.48,-3.36,.76,4.88,9,13.12,17.24,21.36,25.48]){
    const block=new T.Group();
    scene.add(block);
    const {box,commit}=batch(block);
    block.add(new T.Mesh(new T.BoxGeometry(.519,.792,4.093).translate(9.91,.48,z),granite));
    box(9.91,.87,z,.503,.034,4.066,0x9a9691);
    box(9.91,.104,z,.471,.208,3.73,0x35333b);
    for(const j of [-1,1]){
      box(9.644,.636,z+j*1.92,.022,.092,.036,0xebdbc2,true);
      box(9.641,.367,z+j*1.416,.018,.084,.163,iron);
    }
    commit();
    falls.push(loseFooting(block,9.91,z,3.85,1.15,2.16));
  }
  // Low black planters and rain-dark ornamental grasses. The leaves are
  // small tapered blades in three clumps with independent bends.
  const leaves=[],hues=[];
  for(const [x,z] of [[10.83,-12.8],[10.83,.36],[10.83,15],[-10.8,4.29],[-11.1,-11.8],[-9.2,-44.35]]){
    cylinder(x,.326,z,.568,.633,iron,false,0,0,.406);
    cylinder(x,.641,z,.585,.06,steel);
    cylinder(x,.672,z,.542,.018,0x1a1617);
    for(let j=0;j<231;j++){
      const a=j*2.39996+z,r=.455*Math.sqrt(j/230),height=.71+.291*Math.sin(j*86)-r*.64;
      const dx=Math.sin(a),dz=Math.cos(a),reach=r*(1.19+.823*Math.sin(j*321));
      const leaf=new T.Color([0x4e643c,0x31574d,0x56a177,0x699062,0x42483a,0x82a458][j%6]);
      const base=[x+r*dx,.66,z+r*dz],end=[x+dx*(r+reach*.43),.69+height,z+dz*(r+reach*.43)];
      const mid=[x+(r+.14*reach)*dx,.69+height*.8,z+(r+.14*reach)*dz];
      const left=[mid[0]-.03*dz,mid[1],mid[2]+.03*dx],right=[mid[0]+.03*dz,mid[1],mid[2]-.03*dx];
      leaves.push(...base,...left,...right,...left,...end,...right);
      for(const lit of [.23,.61,.72,.61,1.28,.72])hues.push(leaf.r*lit,leaf.g*lit,leaf.b*lit);
    }
  }
  const blades=new T.BufferGeometry();
  blades.setAttribute('position',new T.Float32BufferAttribute(leaves,3));
  blades.setAttribute('color',new T.Float32BufferAttribute(hues,3));
  blades.computeVertexNormals();
  group.add(new T.Mesh(blades,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
  // Con Edison style steam riser, collar bands and a temporary work zone.
  for(const [x,z] of [[-9.76,-30.7],[-9.77,17.08]]){
    cylinder(x,.055,z,.57,.11,rubber);
    cylinder(x,.17,z,.384,.16,iron,false,0,0,.52);
    for(let i=0;i<9;i++){
      const y=.39+i*.34;
      cylinder(x,y,z,.326,.342,i%2?white:orange);
      if(i%3===0)cylinder(x,y-.156,z,.34,.032,steel);
    }
    cylinder(x,3.291,z,.338,.072,steel);
    cylinder(x,3.33,z,.296,.01,rubber);
    for(const side of [-1,1]){
      const Z=z+side*1.32;
      for(const k of [-1,1]){
        const X=x+k*.52;
        box(X,.05,Z,.19,.095,.58,rubber);
        box(X,.485,Z,.052,.86,.046,steel);
        cylinder(X,.982,Z,.132,.074,0xfb8a27,true,half);
        cylinder(X,.98,Z+.046,.091,.022,0xffcc40,true,half);
      }
      for(const Y of [.42,.76]){
        box(x,Y,Z,1.33,.21,.077,white);
        for(let i=-3;i<=3;i++)for(const s of [-1,1])
          box(x+.188*i,Y,Z+.043*s,.09,.236,.01,orange,false,.49);
      }
    }
    for(const k of [-2.18,2.38,3.64]){
      const X=x+.41*Math.sign(-x),Z=z+k;
      box(X,.031,Z,.361,.06,.361,rubber,false,0,0,k);
      cylinder(X,.367,Z,.033,.625,orange,false,0,0,.156);
      cylinder(X,.455,Z,.070,.098,white,false,0,0,.091);
      cylinder(X,.610,Z,.042,.062,white,false,0,0,.055);
    }
  }
  for(const side of [-1,1]){
    // Street lights and the junction boxes and conduits below them.
    for(const z of [-36.2,-9.83,5.51,21.49,-68.2,-81.76]){
      const X=side*11.01;
      cylinder(X,3.61,z,.068,7.34,steel,false,0,0,.121);
      for(let i=0;i<3;i++)cylinder(X,.22+i*.26,z,.199-i*.03,.25,iron);
      box(X,1.06,z+.16,.181,.455,.16,iron);
      for(let i=0;i<4;i++)box(X-side*.095,1.153-i*.029,z+.15,.015,.012,.11,steel);
      for(let i=0;i<5;i++){
        const a=half*(i+.5)/5;
        box(X-side*.68*(1-Math.cos(a)),7.16+.68*Math.sin(a),z,.101,.23,.101,steel,false,a*side);
      }
      cylinder(X-side*1.01,7.84,z,.055,.73,steel,false,0,half);
      box(X-side*1.65,7.835,z,.936,.107,.357,iron);
      box(X-side*1.65,7.77,z,.773,.027,.287,0xfff2d2,true);
      for(let j=0;j<7;j++)box(X-side*(1.35+j*.092),7.922,z,.032,.081,.31,steel);
      globe(X,7.02,z-.088,.11,iron);
    }
  }
  commit();scene.add(group);
  return (t,g)=>{
    for(const fall of falls)fall(t);
    group.visible=g.z>-97;

  }
}
