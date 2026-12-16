import {leaves} from './litter.js';
import {kit} from './turnout.js';
import {meadow} from './meadow.js';
import {ribbon,windsock,fenceRope} from './fabric.js';
import {propagation,pressureAt,texturePressure,gustAt} from './response.js';
import * as T from 'three';
import {rng,mesh,canvasMap,v3,placements} from './math.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export function airfield(scene,cast,contacts){
 const rand=rng(6625),r=(a,b)=>a+(b-a)*rand();
 const root=new T.Group();scene.add(root);
 const arrays=new Map(),motions=[];
 const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.27});
 const lamps=new T.MeshBasicMaterial({vertexColors:true});
 function add(g,x,y,z,col,mat=paint,rot=0){
   if(!arrays.has(mat))arrays.set(mat,[]);
   g.rotateY(rot);g.translate(x,y,z);
   const a=new Float32Array(g.attributes.position.count*3),c=new T.Color(col);
   for(let i=0;i<a.length;i+=3)c.toArray(a,i);
   g.setAttribute('color',new T.BufferAttribute(a,3));arrays.get(mat).push(g);
 }
 function box(x,y,z,w,h,d,c,mat,rot){add(new T.BoxGeometry(w,h,d),x,y,z,c,mat,rot)}
 function post(x,z,y,h,rad,col,mat){add(new T.CylinderGeometry(rad,rad,h,9),x,y+h/2,z,col,mat)}
 const dots=[],colors=[],sizes=[];
 function glow(x,y,z,c,size){
   dots.push(x,y,z);colors.push(...c);sizes.push(size)
 }
 for(let s of [-1,1]){
  for(let x=-1025;x<46;x+=22){
   const z=s*20.69;
   post(x,z,0,.065,.21,0x181a1e);post(x,z,.055,.235,.059,0xe99c1c);
   post(x,z,.259,.04,.124,0x444543);post(x,z,.30,.1,.09,new T.Color(9,5,1.5),lamps);
   glow(x,.37,z,[3.25,1.69,.65],1.98);
  }
  for(let x=-880;x<900;x+=18){
   post(x,-80+s*13,0,.18,.077,new T.Color(.12,2.1,3.75),lamps);
   glow(x,.27,-80+s*13,[.035,.45,1.76],2.03);
  }
 }
 for(let x=-995;x<40;x+=11){
   post(x,0,0,.018,.128,new T.Color(3.7,2.4,1.7),lamps);glow(x,.033,0,[3.8,1.95,.86],1.12)
 }
 for(let z=-20;z<=20;z+=2.5){post(44,z,0,.12,.085,new T.Color(5,.032,.003),lamps);glow(44,.2,z,[3.5,.062,.016],1.116)}
 const geo=new T.BufferGeometry();
 for(const [k,a,n] of [['position',dots,3],['tint',colors,3],['radius',sizes,1]])geo.setAttribute(k,new T.Float32BufferAttribute(a,n));
 const light=new T.Points(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`attribute vec3 tint;attribute float radius;varying vec3 c;
 void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
 float size=radius*590.*projectionMatrix[1][1]/max(.05,-mv.z);
 gl_PointSize=clamp(size*.68,4.,130.);c=tint*min(.46,size/29.);}`,
 fragmentShader:`varying vec3 c; void main(){vec2 q=gl_PointCoord-.5;float r=length(q);
 float f=.48*exp(-r*10.)+1.3*exp(-r*49.)+.066*exp(-length(q*vec2(.65,12.))*7.);
 gl_FragColor=vec4(c*f*(1.-smoothstep(.35,.5,r)),1.);}`}));
 light.frustumCulled=false;root.add(light);
 // Short galvanized viewing rail with expansion joints and reflectors.
 const rail=0x79797a;
 for(let x=-32;x<=32;x+=2){
    post(x,33,.0,.88,.036,rail);post(x,33,.0,.079,.08,0x404047);
    for(let side of [-1,1]){
      post(x+.052*side,33,.06,.026,.009,0x524c47);
    }
    post(x,33,.861,.041,.042,0x414143);post(x,33,.9,.012,.043,0xaaa293);
    if(x===32)break;
    for(let y of [.47,.88])add(new T.CylinderGeometry(.031,.031,2,9).rotateZ(Math.PI/2),x+1,y,33,rail);
    post(x,33,.79,.065,.041,0xdec695);
    for(let y of [.24,.68])box(x+1,y,33,2,.009,.009,0x373940);
    box(x+1,.085,32.9,1.98,.17,.39,0x6c6966);
    if(x%4===0)box(x+.25,.11,33.1,.38,.068,.018,0xc3af83);
 }
 for(let x of [-26,-16,12,26]){
   const z=33.06;
   const brace=new T.Group();brace.position.set(x+.95,.586,z);root.add(brace);
   mesh(new T.BoxGeometry(1.12,.405,.038),new T.MeshStandardMaterial({color:0x30353c}),brace);
   let point=propagation(x+.95,.586,z);
   motions.push(t=>{
     const thud=pressureAt(t,point)*texturePressure(t-point.sound,point);
     brace.rotation.x=.017*thud+.021*gustAt(t,point)*Math.sin(t*43.13+x);
     brace.rotation.z=.009*thud+.005*gustAt(t,point)*Math.sin(51.61*t);
   });
   const map=canvasMap(512,192,c=>{
     c.fillStyle='#f3ede4';c.fillRect(0,0,512,192);c.fillStyle='#c44222';c.fillRect(8,8,496,76);c.fillStyle='#fff';c.font='bold 46px sans-serif';c.fillText('立入禁止',158,64);
     c.fillStyle='#303238';c.font='bold 37px sans-serif';c.fillText('RESTRICTED AREA',79,145);
   });
   mesh(new T.PlaneGeometry(1.09,.386),new T.MeshLambertMaterial({map}),brace,0,0,.021);
 }
 // Distance boards, direction indicators and windsock.
 for(let [x,z,a,b] of [[-46,-26,'B3','09 – 27'],[23,25.1,'A2','27 →'],[-115,24.5,'A1','← 09'],[55,-30,'C','RWY 09'],[-18,27.5,'A','27 →']]){
   let w=b.length>5?3.42:2.6;
   for(let sign of [-1,1])post(x+sign*w*.36,z,0,.55,.05,0x68675e);
   box(x,.65,z,w,.779,.25,0x202124);
   const map=canvasMap(768,208,c=>{
     c.fillStyle='#121218';c.fillRect(0,0,768,208);c.strokeStyle='#f7af20';c.lineWidth=8;c.strokeRect(13,12,223,184);
     c.textAlign='center';c.fillStyle='#f4ad28';c.font='bold 138px Arial';c.fillText(a,122,155);
     c.fillStyle=b.includes('–')?'#a72118':'#ffb51f';c.fillRect(244,7,517,194);
     c.fillStyle=b.includes('–')?'#ffedde':'#1b1914';c.fillText(b,505,155,480);
   });
   for(let s of [1,-1])mesh(new T.PlaneGeometry(w*.991,.74),new T.MeshBasicMaterial({map}),root,x,.65,z+s*.129).rotation.y=s<0?Math.PI:0;
 }

 for(let [x,z] of [[-32,-40],[74,-44],[-188,28],[94,38]]){
   post(x,z,0,6.7,.061,0xc1bbad);
   for(let i=0;i<6;i++)post(x,z,i+.6,.5,.068,0xb3341b);
   glow(x,6.83,z,[3.2,.12,.023],.9);
   motions.push(windsock(root,x,6.55,z));
 }
 for(const x of [-23,-12,-5.44,1.69,8.78,18.13,27.78]){
   motions.push(ribbon(root,x,.866,33.028,r(.21,.34),x%2?0x9d5137:0xd8b874));
 }
 // Posts at the edge of the photographer turnout, joined by sagging cord.
 for(const s of [-1,1]){
   const x=96.5;
   const cableColor=new T.Color(0x614a34),cable=new T.MeshLambertMaterial({color:cableColor});
   for(let j=0;j<6;j++){
     const z=(3.2+j*3.084)*s;
     post(x,z,-.04,.81,.048,0x685446);
     post(x,z,.59,.153,.049,0xc4b292);
     post(x,z,.62,.078,.051,0x854e3a);
     motions.push(ribbon(root,x,.643,z,r(.24,.46),j%3?0xc3a167:0xac4127));
     if(!j)continue;
     motions.push(fenceRope(root,x,.655,z,-s*3.084,cable));
   }
 }
 // Small civil works at the margins. The grating, dark slot and
 // short edge stakes follow the two drainage cuts in the ground material.
 for(const side of [-1,1]){
   for(let x=-434;x<45;x+=33.6){
     if(side<0&&Math.min(Math.abs(x+55),Math.abs(x+378))<12)continue;
     const z=side*28.16;
     box(x,.017,z,1.51,.083,.889,0x8b887a);
     box(x,.061,z,1.28,.017,.709,0x24282a);
     for(let k=-6;k<=6;k++)box(x+.098*k,.076,z,.035,.031,.681,0x555653);
     box(x,.079,z,1.26,.025,.06,0x606060);
     if(x>27||x<-27){
        post(x+.94,z+.44*side,-.02,.39,.027,0xbbb9ac);
        post(x+.94,z+.44*side,.26,.07,.028,0xbe5435);
     }
   }
   for(let x=-300;x<46;x+=22){
     const z=side*23.39;
     box(x,.013,z,.751,.054,.661,0x848279);
     post(x,z,.046,.024,.227,0x464847);
   }
 }
 // Broken aggregate along the unpaved end of the strip.
 const chips=new T.IcosahedronGeometry(1);
 const rocks=new T.InstancedMesh(chips,new T.MeshStandardMaterial({roughness:.96,flatShading:true}),4430);
 const transform=new T.Object3D();
 for(let i=0;i<rocks.count;i++){
    const h=.005+rand()**4*.043;
    transform.position.set(r(93,111),-.0015,r(-10,10));
    transform.scale.set(h*r(.62,1.7),h*r(.38,.78),h*r(.58,1.56));
    transform.rotation.set(r(-.35,.35),r(0,6.28),r(-.47,.47));
    transform.updateMatrix();rocks.setMatrixAt(i,transform.matrix);
    rocks.setColorAt(i,new T.Color(rand()<.53?0xab9177:0x807870).multiplyScalar(r(.19,.89)));
 }
 rocks.castShadow=rocks.receiveShadow=true;root.add(rocks);
 for(const [m,geos] of arrays){
   const o=mesh(mergeGeometries(geos),m,root);o.castShadow=o.receiveShadow=m===paint;
   geos.forEach(g=>g.dispose());
 }
 arrays.clear();
 const grass=meadow(root,cast);motions.push(kit(root),leaves(root,contacts));
 return {root,update(t,impact,wall=t){
   grass(t,wall);
   for(let fn of motions)fn(t,wall);
 }};
}
