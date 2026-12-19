import * as T from 'three';

const iron=0x262933, steel=0x585d64, rim=0x858d98, brass=0xc7903c;
const quarter=Math.PI/2, sides=[-1,1];
const landings=new Map();

function weather(c,w,h,seed=731){
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const data=c.getImageData(0,0,w,h),a=data.data;
  const pattern=Float32Array.from({length:128*128},rnd);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(x+y*w);
    const d=(rnd()-.5)*34+(pattern[((x>>3)&127)+((y>>3)&127)*128]-.5)*7;
    for(let k=0;k<3;k++)a[i+k]+=d;
  }
  c.putImageData(data,0,0);
  for(let i=0;i<w*h*.009;i++){
    c.fillStyle=rnd()>.3?'#15191f88':'#f6ebcc4d';
    c.fillRect(rnd()*w,rnd()*h,.8+5*rnd()**3,.7+1.9*rnd());
  }
}
function plaque(parent,map,w,h,x,y,z,angle=0){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
  mesh.position.set(x,y,z);mesh.rotation.y=angle;parent.add(mesh);
  return mesh;
}
function edging(painted){
  return painted(768,54,(c,w,h)=>{
    c.fillStyle='#1a1e22';c.fillRect(0,0,w,h);
    for(let i=-1;i<15;i++){
      c.fillStyle='#e9a434';
      const x=i*58;
      c.beginPath();c.moveTo(x,5);c.lineTo(x+28,5);c.lineTo(x+49,49);
      c.lineTo(x+21,49);c.fill();
    }
    c.fillStyle='#909397';c.fillRect(0,0,w,3);
    for(let x=21;x<w;x+=81){
      c.fillStyle='#080b11';c.beginPath();c.arc(x,28,5,0,Math.PI*2);c.fill();
      c.fillStyle='#87898b';c.beginPath();c.arc(x,26,3.5,0,Math.PI*2);c.fill();
    }
    weather(c,w,h);
  });
}

// Two mirrored prefabricated decks. The grate is open all the way through,
// so the light underneath shows between the load bars as you climb.
export function landing(p,batch,painted){
  const side=p.x>10?1:-1;
  if(landings.has(side))return landings.get(side).clone();
  const group=new T.Group(),{box,cylinder,commit}=batch(group);
  const w=p.w,d=p.d,x=side*(w/2-.077),reach=14.49-p.x+w/2;
  const stripe=edging(painted);
  for(let i=-16;i<=16;i++){
    const z=i*.092;
    box(0,-.043,z,w-.12,.087,.061,i%3?0x4e535c:0x59606b);
    box(0,-.008,z-.022,w-.12,.018,.012,rim);
  }
  for(let i=-8;i<=8;i++)box(i*.173,-.04,0,.024,.078,d-.1,iron);
  for(const s of sides){
    const a=s*(w*.5-.07),b=s*(d*.5-.054);
    box(a,-.10,0,.14,.22,d,iron);
    box(a,.013,0,.128,.017,d,brass);
    box(0,-.111,b,w,.215,.11,iron);
    box(0,-.008,b,w,.024,.121,rim);
    plaque(group,stripe,w-.018,.189,0,-.114,b+s*.058,s>0?0:Math.PI);
    // Cross bracing, the paired lips of each I-beam and wall anchors.
    const mid=reach/2-w/2;
    box(mid,-.345,s*1.27,reach,.19,.07,0x3c414c);
    for(const h of [-.237,-.46])box(mid,h,s*1.27,reach,.034,.17,steel);
    box(mid,-1.113,s*1.27,Math.hypot(reach,1.47),.109,.109,steel,false,-Math.atan2(1.47,reach));
    box(reach-w/2-.09,-1.13,s*1.27,.144,1.98,.22,iron);
    for(let i=-5;i<=5;i++)cylinder(a,.028,i*.283,.028,.018,rim);
    for(let k=-1;k<=1;k++)cylinder(a+k*.079,-.337,s*1.31,.023,.027,rim,false,quarter);
    for(let k=1;k<reach-.12;k+=.94){
      box(k-w/2,-.342,s*1.27,.027,.214,.155,steel);
      cylinder(k-w/2,-.342,s*1.354,.023,.035,rim,false,quarter);
    }
  }
  for(let i=-6;i<=6;i++){
    const z=i*.239;
    cylinder(x,.514,z,i%3?.016:.035,1.021,i%3?steel:iron);
    if(i%3===0){
      cylinder(x,.065,z,.072,.102,steel);
      cylinder(x,.955,z,.041,.103,brass);
    }
  }
  for(const h of [.24,.57,1.02]){
    cylinder(x,h,0,h===1.02?.048:.025,2.98,h===1.02?0xe5a236:steel,false,quarter);
    for(const s of sides)cylinder(x,h,s*1.438,.056,.069,iron,false,quarter);
  }
  commit();
  const metal=group.children.at(-1);
  const {position,color}=metal.geometry.attributes;
  // Soot gathers in the lower channels. Rust creeps out of the seams
  // under the yellow edge trim and between the treads and the rail.
  for(let k=0;k<position.count;k++){
    const x=position.getX(k),y=position.getY(k),z=position.getZ(k);
    const wet=.94+.087*Math.cos(z*49.8+3.6*x+8.5*y);
    const rust=Math.max(0,Math.sin(20*z+4.1*x)*.68+.18)*Math.max(0,.9-Math.abs(y)*2);
    color.setXYZ(k,color.getX(k)*wet+.045*rust,color.getY(k)*wet*(1-.44*rust),
      color.getZ(k)*wet*(1-.82*rust));
  }
  metal.material=new T.MeshPhongMaterial({vertexColors:true,specular:0x38383f,shininess:42});
  landings.set(side,group);
  return group.clone();
}

function paintPad(painted){
  return painted(1024,1024,(c,w,h)=>{
    c.fillStyle='#333942';c.fillRect(0,0,w,h);
    for(let j=0;j<8;j++)for(let i=0;i<8;i++){
      const x=i*128,y=j*128;
      const g=c.createLinearGradient(x,y,x+85,y+128);
      g.addColorStop(0,'#606875');g.addColorStop(1,'#3d444e');
      c.globalAlpha=.44+.22*Math.cos(i+j*24);
      c.fillStyle=g;c.fillRect(x,y,128,128);
    }
    c.globalAlpha=1;
    c.translate(512,512);
    function circle(r,width,color){
      c.strokeStyle=color;c.lineWidth=width;
      c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
    }
    circle(364,25,'#242936');circle(364,17,'#f9e5b2');
    circle(341,3,'#e5a534');
    c.setLineDash([40,14]);circle(415,6,'#d1d2c4');c.setLineDash([]);
    c.fillStyle='#eab349';
    for(const x of [-162,88])c.fillRect(x,-193,74,386);
    c.fillRect(-109,-35,223,70);
    for(let j=0;j<4;j++){
      for(let i=-13;i<=13;i++){
        const x=i*33;
        c.fillStyle=i%2?'#292a2e':'#f0a936';c.fillRect(x-16,-471,33,22);
      }
      c.rotate(quarter);
    }
    c.fillStyle='#cfceb9';c.textAlign='center';c.font='bold 28px Arial';
    c.fillText('N Y C   •   0 7',0,272);
    c.translate(-512,-512);
    for(let k=0;k<=8;k++){
      c.fillStyle='#0b0d15a0';c.fillRect(128*k,0,2,1024);c.fillRect(0,128*k,1024,2);
      c.fillStyle='#c9c9bb30';c.fillRect(128*k+2,0,1,1024);c.fillRect(0,128*k+2,1024,1);
    }
    for(let j=0;j<8;j++)for(let i=0;i<8;i++)for(const s of sides)for(const t of sides){
      const x=i*128+64+s*55,y=j*128+64+t*55;
      c.fillStyle='#11161a';c.beginPath();c.arc(x,y,3.35,0,Math.PI*2);c.fill();
      c.fillStyle='#899094';c.fillRect(x-2,y-2,4,3);
    }
    weather(c,w,h);
  });
}

export function helipad(group,batch,painted){
  const {box,cylinder,commit}=batch(group);
  box(10,-10.5,0,28,21,8,iron);
  box(10,-.17,0,28,.32,8,steel);
  const paint=paintPad(painted);
  const pad=plaque(group,paint,8,8,0,.007,0);
  pad.rotation.x=-quarter;
  for(const s of sides){
    box(s*3.97,-.124,0,.086,.29,8,iron);
    box(0,-.149,s*4,8,.286,.095,iron);
    for(let i=-3;i<=3;i++){
      box(s*3.92,.035,i,.083,.052,.76,0x51f9db,true);
      box(i,-.145,s*4.063,.78,.074,.025,0xffb53a,true);
    }
    for(const t of sides){
      const x=s*3.72,z=t*3.73;
      cylinder(x,.061,z,.152,.107,steel);
      cylinder(x,.161,z,.093,.157,iron);
      cylinder(x,.275,z,.085,.126,0xff1731,true);
      cylinder(x,.349,z,.1,.022,steel);
      for(const a of sides)box(x+a*.081,.27,z,.016,.135,.016,iron);
    }
  }
  commit();
}

// The 8 x 3 photo is an elevation. Project the original onto masonry,
// then give its sills, lintels, downspouts and AC units real depth.
function elevation(image,batch){
  const unit=new T.Group(), {box,cylinder,commit}=batch(unit);
  const tex=new T.Texture(image);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;tex.needsUpdate=true;
  const wall=plaque(unit,tex,16,10.5,0,5.25,0);
  wall.material.color.setRGB(.79,.78,.84);
  for(let j=0;j<3;j++)for(let i=0;i<8;i++){
    const x=-6.613+1.89*i,y=6.986-j*3.425;
    box(x,y+.03,.067,1.52,.097,.177,0x65554c);
    box(x,y+.082,.067,1.57,.037,.195,0x897a6d);
    box(x,y+2.943,.044,1.54,.081,.125,0x63554d);
    box(x,y+1.504,.029,.029,2.38,.048,iron);
    if((j!==1&&(i===0||i===6))||(j===1&&i===3)){
      const h=y+.492;
      box(x,h,.177,.826,.518,.408,0xa09a94);
      box(x,h,.391,.74,.414,.031,0x141820);
      for(let k=-4;k<=4;k++)box(x,h+k*.043,.412,.712,.013,.042,steel);
      for(const s of sides){
        box(x+.297*s,h-.317,.147,.046,.053,.415,iron);
        for(let k=-2;k<=2;k++)box(x+.416*s,h+.058*k,.196,.015,.022,.212,steel);
      }
      box(x+.196,h-.181,.422,.151,.038,.011,brass);
    }
  }
  for(const x of [-5.615,3.813]){
    cylinder(x,5.25,.104,.074,10.5,0x453533);
    for(let k=0;k<8;k++){
      const y=.597+k*1.301;
      cylinder(x,y,.104,.103,.074,steel);
      box(x,y,.048,.29,.089,.09,iron);
    }
  }
  box(0,10.455,.06,16,.091,.132,iron);
  commit();
  return unit;
}

export function theatre(scene,image,{batch,painted,flare}){
  const structure=new T.Group();
  structure.name='Broadway stage house';
  scene.add(structure);
  const {box,cylinder,globe,commit}=batch(structure);
  box(24,10.45,-115,19,20.9,56,iron);
  const wall=elevation(image,batch);
  const modules=[];
  for(const [x,z,theta,w] of [
    [14.479,-95,-quarter,16],[14.479,-111,-quarter,16],[14.479,-127,-quarter,16],
    [24,-86.974,0,19],[14,-135.018,0,14],[28,-135.018,0,14],
    [6.983,-139.05,-quarter,8],[14,-143.068,Math.PI,14],[28,-143.068,Math.PI,14]
  ])for(const y of [0,10.5]){
    modules.push(new T.Matrix4().makeRotationY(theta)
      .scale(new T.Vector3(w/16,1,1)).setPosition(x,y,z));
  }
  // Keep the repeated photo and all dimensional fittings to two draws.
  for(const part of wall.children){
    part.updateMatrix();
    const instances=new T.InstancedMesh(part.geometry,part.material,modules.length);
    modules.forEach((transform,i)=>instances.setMatrixAt(i,new T.Matrix4().multiplyMatrices(transform,part.matrix)));
    structure.add(instances);
  }
  // Stone cornices, service conduit and paired roof drain risers.
  for(const y of [3.55,10.52,20.73]){
    box(14.36,y,-111,.28,.187,48,0x5a5453);
    box(14.34,y+.121,-111,.375,.066,48,rim);
    box(10.78,y,-134.942,7.57,.187,.216,0x5a5453);
    box(10.78,y+.121,-134.917,7.57,.055,.274,rim);
  }
  for(const z of [-91.5,-107.1,-122.93,-134.4]){
    for(const s of sides){
      cylinder(14.19,10.36,z+.125*s,.043,20.72,0x895738);
      for(let i=0;i<7;i++)cylinder(14.19,2+2.79*i,z+.125*s,.064,.1,rim);
    }
    box(14.095,10.4,z,.073,20.8,.083,0x3a393e);
  }
  for(let i=0;i<11;i++){
    const z=-107.05-i*2.67,y=5.66+i*1.48;
    box(14.135,y,z,.332,.237,.922,iron);
    box(13.951,y,z,.07,.119,.817,0xffc483,true);
    for(const s of sides)box(13.973,y+.099*s,z,.164,.045,.931,steel);
    for(let k=-3;k<=3;k++)box(13.912,y,z+.11*k,.013,.185,.012,iron);
    if(i%2===0)flare(13.82,y,z,0xff8538,2.31);
  }
  // A caged service ladder and a riser cabinet beside the pad. Keep all
  // rungs and pipes beyond the jump corridor and below the approach.
  for(const x of [7.54,8.19]){
    cylinder(x,10.348,-134.666,.037,20.63,iron);
    for(let i=0;i<11;i++)box(x,1.13+1.79*i,-134.815,.055,.088,.381,steel);
  }
  for(let i=0;i<62;i++)cylinder(7.865,.36+.327*i,-134.667,.021,.686,
    i>57?brass:steel,false,0,quarter);
  for(let i=0;i<9;i++){
    const theta=(i+.5)*Math.PI/9;
    for(const y of [9.23,11.47,13.71,15.95,18.19,20.43]){
      box(7.865+.523*Math.cos(theta),y,-134.65+.523*Math.sin(theta),
        .191,.046,.028,iron,false,0,0,quarter-theta);
    }
    if(i%2===0)cylinder(7.865+.523*Math.cos(theta),14.83,-134.65+.523*Math.sin(theta),.016,11.19,steel);
  }
  box(14.061,18.01,-130.427,.462,1.061,.662,steel);
  box(13.823,18.01,-130.427,.028,.981,.577,iron);
  for(const s of sides)cylinder(13.987,16.632,-130.427+.18*s,.037,1.741,steel);
  cylinder(13.763,18.303,-130.427,.041,.087,0x59ffba,true,0,quarter);
  const marquee=painted(256,1536,(c,w,h)=>{
    c.fillStyle='#180b13';c.fillRect(0,0,w,h);
    c.strokeStyle='#f8301e';c.lineWidth=5;c.strokeRect(27,18,w-54,h-36);
    c.fillStyle='#fff2ca';c.textAlign='center';c.font='900 179px Arial';
    c.shadowBlur=16;c.shadowColor='#ff5516';
    [...'THEATRE'].forEach((letter,i)=>c.fillText(letter,128,187+216*i));
  });
  box(14.05,11,-96.8,2.43,13.38,.53,iron);
  plaque(structure,marquee,2.35,13.2,14.05,11,-96.512);
  for(const x of [12.968,15.131])for(let i=0;i<49;i++)
    globe(x,4.57+i*.267,-96.474,.045,0xffdc9b,true);
  // Condensers set back from the marked rescue area. Low duct runs,
  // condenser fins, circular fan guards, isolator feet and service panels.
  for(let j=0;j<5;j++){
    const x=16.88+j*3.04,z=-140.31;
    box(x,21.744,z,2.22,1.26,1.891,0x727784);
    for(const s of sides){
      box(x+s*.862,21.076,z,.178,.171,1.768,iron);
      box(x,21.724,z+.963*s,2.023,.952,.045,iron);
      for(let k=-5;k<=5;k++)box(x,21.724+k*.08,z+.989*s,2.014,.037,.064,steel,false,0,.213);
      box(x+1.134*s,21.71,z,.052,.925,1.31,steel);
      cylinder(x+.722*s,21.142,-138.32,.066,2.32,0x966141,false,quarter);
    }
    cylinder(x,22.391,z,.871,.092,iron);
    for(let k=0;k<8;k++){
      const a=k*Math.PI*.25;
      box(x+.42*Math.cos(a),22.449,z-.42*Math.sin(a),.678,.042,.213,steel,false,0,.15,a+.32);
    }
    for(let k=-5;k<=5;k++)box(x+k*.156,22.509,z,.017,.021,2*Math.sqrt(.732-.024336*k*k),rim);
    cylinder(x,22.511,z,.138,.102,rim);
  }
  box(22.74,21.234,-137.014,14.34,.484,.637,steel);
  for(const x of [7.28,14.72])for(const z of [-135.32,-142.78])flare(x,21.29,z,0xff2248,1.367);
  commit();
}
