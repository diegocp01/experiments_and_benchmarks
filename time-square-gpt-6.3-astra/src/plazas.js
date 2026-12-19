import {loseFooting} from './support.js';
import {ruptureAt,sinkingDepth} from './lava.js';
import {STILL,REVEAL} from './game.js';
import * as T from 'three';
import {batch,painted,panel} from './platforms.js';

// Looking south from Seventh Avenue, Broadway diverges toward camera left.
// The path past the red steps runs north in the opposite direction.
export function plazas(scene){
  const group=new T.Group();
  scene.add(group);
  const {box,cylinder,commit}=batch(group);
  const chrome=0xb6c7d9, graphite=0x283544,red=0xd31630,stone=0x71717c;
  const x=5.5,run=13/27,rise=4.8/27;
  const glass=new T.MeshPhysicalMaterial({color:0x91cdf3,roughness:.17,metalness:.35,transparent:true,opacity:.25,depthWrite:false});
  for(let i=0;i<27;i++){
    const z=35+(i+.5)*run,h=(i+1)*rise,w=9;
    box(x,h/2,z,w,h,run+.01,0x981124);
    box(x,h-rise*.47,z-run*.5-.012,w,rise*.84,.044,i%3?0xff0615:0xec001c,true);
    box(x,h,z,w,.046,run,0xc0001a,true);
    box(x,h+.017,z-.205,w,.022,.038,0xff5c62,true);
    for(let j=-3;j<=3;j++)box(x+1.13*j,h-.075,z-.266,.018,rise,.024,0x441122);
    for(const side of [-1,1]){
      const edge=x+4.55*side;
      box(edge,h/2,z,.105,h,run,graphite);
      if(i%3===0){
        box(edge,h+.52,z,.058,1.21,.064,chrome);
        box(x+side*.28,h+.45,z,.055,.92,.055,chrome);
      }
    }
  }
  const angle=-Math.atan2(4.8,13);
  for(const side of [-1,1]){
    for(const dx of [.28,4.55]){
      const x0=x+side*dx,h=dx>1?3.51:3.34;
      box(x0,h,41.5,.066,.064,13.95,chrome,false,0,angle);
      box(x0,h-.035,41.5,.025,.021,13.95,0xffecd7,true,0,angle);
    }
    const g=new T.Mesh(new T.BoxGeometry(.037,1.12,13.8),glass);
    g.rotation.x=angle;g.position.set(x+side*4.55,3,41.5);group.add(g);
    box(x+side*4.63,2.47,41.5,.09,.13,13.9,0xff1831,true,0,angle);
  }
  box(x,2.4,48.72,9,4.8,1.6,0x601226);
  for(let j=-5;j<=5;j++)box(x+j*.87,5.37,49.4,.044,1.14,.044,chrome);
  box(x,5.93,49.4,9,.051,.06,chrome);
  const tkts=painted(512,192,c=>{
    c.fillStyle='#e20a1b';c.fillRect(0,0,512,192);
    c.font='900 181px Arial';c.fillStyle='white';c.textAlign='center';c.fillText('tkts',256,151,466);
  });
  box(x,6.57,49.47,4.02,1.55,.16,graphite);
  panel(tkts,4,1.5,x,6.57,49.36,group,Math.PI);
  for(let s=0;s<2;s++)for(let j=0;j<12;j++){
    const X=.37+10.32*s,Z=34.1+1.34*j;
    cylinder(X,.47,Z,.105,.94,chrome);
    cylinder(X,.83,Z,.11,.063,0xfff4e1,true);
  }
  commit();
  const anchored=new T.Group();
  scene.add(anchored);
  const curb=batch(anchored);
  const falls=[];
  // Granite benches, steel security bollards and movable café seating.
  for(let i=0;i<49;i++){
    const {box,cylinder}=curb;
    const z=-30-i*2.34;
    if(z< -78&&z> -96)continue;
    const x=-10.48+Math.max(0,-z-29)*.096;
    cylinder(x,.49,z,.106,.98,chrome);
    cylinder(x,.86,z,.108,.074,0xebe6dd,true);
    cylinder(x,.055,z,.16,.11,graphite);
    if(i%6===0){
      box(x-.91,.24,z,.72,.48,4.35,stone,false,0,0,-.096);
      box(x-.91,.49,z,.75,.034,4.38,chrome,false,0,0,-.096);
    }
  }
  curb.commit();
  for(const [cx,cz] of [[-10.63,-52],[-10.4,-66],[-9.7,-72],[-8,-97],[-5.2,-107],[-6,-114],[-4,-122],[7,34.02],[3.7,34.02],[10.93,-5.9],[10.92,-9.4],[10.92,8.75],[10.91,18.97],[10.91,22.91]]){
    const seats=new T.Group();
    scene.add(seats);
    const {box,cylinder,commit}=batch(seats);
    if(cz===-5.9||cz===8.75||cz===18.97||cz===-52||cz===-72||cz===-107){
      // Eight sewn gores with drooping edges, dark undersides, alloy stays
      // and a vented rain cap. Remove a half panel of symmetry at each table.
      const vertices=[],colors=[];
      const pt=(r,a,h)=>[cx+r*Math.sin(a),h,cz+r*Math.cos(a)];
      const triangle=(a,b,c,col)=>{
        vertices.push(...a,...b,...c);
        const tint=new T.Color(col);
        for(let j=0;j<3;j++)colors.push(tint.r,tint.g,tint.b);
      };
      cylinder(cx,1.574,cz,.022,2.09,chrome);
      cylinder(cx,2.63,cz,.042,.144,graphite);
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4+cz,b=a+Math.PI/4,m=(a+b)/2;
        const peak=pt(0,0,2.56),l=pt(1.09,a,2.108),r=pt(1.09,b,2.108),mid=pt(.99,m,2.04);
        triangle(peak,l,mid,j%2?0xc01c33:0xe1293b);triangle(peak,mid,r,0xad0d24);
        triangle(l,pt(1.09,a,2.022),mid,0x9c1325);
        triangle(mid,pt(1.09,b,2.022),r,0x8e111b);
        triangle(pt(.25,a,2.493),pt(0,0,2.64),pt(.25,b,2.493),0xdc1633);
        box(cx+.542*Math.sin(a),2.319,cz+.542*Math.cos(a),.012,.016,1.184,graphite,false,0,.391,a);
      }
      const canopy=new T.BufferGeometry();
      canopy.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      canopy.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      canopy.computeVertexNormals();
      seats.add(new T.Mesh(canopy,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
    }
    cylinder(cx,.745,cz,.45,.047,red);
    cylinder(cx,.36,cz,.043,.72,graphite);
    cylinder(cx,.035,cz,.3,.063,graphite);
    for(const s of [-1,1]){
      const z=cz+.85*s;
      box(cx,.45,z,.48,.042,.43,red);
      for(const j of [-1,1]){
        box(cx+j*.217,.22,z,.032,.53,.028,graphite,false,0,.58);
        box(cx+j*.217,.22,z,.032,.53,.028,graphite,false,0,-.58);
        box(cx+j*.217,.665,z+s*.206,.023,.465,.024,graphite);
      }
      for(const dy of [.734,.82,.901])box(cx,dy,z+s*.215,.461,.064,.037,red);
    }
    commit();
    falls.push(loseFooting(seats,cx,cz,1.36,2.72));
  }
  // The deep TKTS foundation holds while the street separates from it.
  const onset=STILL+ruptureAt(x,35)*REVEAL;
  return (t,g)=>{
    for(const fall of falls)fall(t);
    group.position.y=-Math.min(.36,sinkingDepth(t-onset,.21));
    group.visible=g.z>-52;
    anchored.position.y=-sinkingDepth(t-STILL-.34,1.62);
    anchored.visible=anchored.position.y>-1.54;
  };
}
