import * as T from 'three';
import {Yard,PI,TAU,sin,cos,mix,shift,clamp} from '../../fleet/yard.js';
import {azur,black,carbon,decal,flash,frost,garnet,glass,green,headlamp,iron,lens,ocean,part,pearl,red,rubber,signal,silver,steel,trim} from './finish.js';
import {helicopterPosition,helicopterRoutes} from './routes.js';
import {sample} from '../../track.js';

// The rotor axis is the aircraft origin in plan, -Z is forward. Loft each
// station as a rounded rectangle with a varying exponent. The same surface
// parametrization keeps canopy seals and livery stripes attached to the shell.
const airframe=[
  [-3.159,-.261,.027,.036],[-3.108,-.245,.369,.187],[-2.963,-.216,.589,.343],
  [-2.718,-.124,.801,.549],[-2.437,-.021,.914,.719],[-2.038,.033,.982,.846],
  [-1.57,.051,1.026,.89],[-.986,.046,1.058,.911],[-.42,.054,1.086,.89],
  [.129,.071,1.028,.823],[.551,.083,.918,.732],[1.082,.113,.769,.617],
  [1.611,.156,.611,.483],[2.056,.183,.429,.352],[2.421,.204,.325,.304],
  [3.772,.277,.289,.264],[5.029,.347,.233,.218],[6.692,.456,.166,.166],
  [7.206,.487,.154,.157],[7.431,.523,.101,.113]
];
const shroud=[
  [-1.28,.779,.141,.046],[-1.069,.799,.449,.169],[-.721,.83,.634,.317],
  [-.271,.862,.676,.422],[.54,.872,.652,.419],[1.023,.83,.596,.398],
  [1.792,.702,.483,.348],[2.049,.646,.388,.274],[2.103,.627,.316,.227]
];
function spline(rows,z,k){
  let i=0;while(i<rows.length-2&&z>rows[i+1][0])i++;
  const a=rows[i],b=rows[i+1],p=rows[i-1]??a,n=rows[i+2]??b;
  const d=b[0]-a[0],u=clamp((z-a[0])/d);
  const s=d*(b[k]-p[k])/(b[0]-p[0]),t=d*(n[k]-a[k])/(n[0]-a[0]);
  return a[k]+u*u*(3-2*u)*(b[k]-a[k])+u*(1-u)*(s*(1-u)-t*u);
}
const curved=(v,k)=>Math.sign(v)*Math.abs(v)**k;
function skin(z,theta,r=0,rows=airframe){
  const k=rows===shroud?.792:1-.249*clamp((z+3.09)*1.7)*clamp((2.71-z)*.961);
  return [(spline(rows,z,2)+r)*curved(sin(theta),k),spline(rows,z,1)+(spline(rows,z,3)+r)*curved(cos(theta),k),z];
}
function stabilizer(b,pts,w,color){
  for(const s of [-1,1]){
    const [a,c,d,e]=pts.map(([y,z])=>[s*w*.5,y,z]);
    b.face(a,c,d,e,color);
    b.face(a,e,shift(e,-s*w,0,0),shift(a,-s*w,0,0),color);
  }
}
function cabin(index){
  const b=new Yard(3);
  const primary=index?ocean:pearl,trimColor=index?azur:signal,edge=index?frost:ocean;
  const skinFinish=[primary[0],primary[1],primary[2],6,index];
  b.patch(52,30,(u,v)=>skin(mix(-3.159,2.421,u),v*TAU),skinFinish);
  b.patch(16,16,(u,v)=>skin(mix(2.421,7.43,u),v*TAU),skinFinish);
  b.patch(18,14,(u,v)=>skin(mix(-1.28,2.103,u),v*TAU,0,shroud),primary);
  for(const s of [-1,1]){
    // The curved shell carries the window masks and pinstripes directly,
    // keeping their separation independent of the camera's depth precision.
    b.patch(5,3,(u,v)=>skin(mix(2.66,4.201,s>0?1-u:u),s*(1.632-.701*v),.046),decal(index?4:3));
    b.patch(7,3,(u,v)=>skin(mix(-.911,.131,s>0?1-u:u),s*(1.992-.231*v),.033),decal(index?0:13));
    b.patch(8,2,(u,v)=>skin(mix(.756,1.541,u),s*(.571+v*.817),.016,shroud),iron);
    for(let i=0;i<7;i++){
      const z=.791+i*.117;
      b.rod(skin(z,s*.611,.029,shroud),skin(z+.031,s*1.342,.029,shroud),.014,steel,4);
    }
    for(const z of [-1.978,-.966,.204]){
      const p=skin(z,s*1.886,.032);
      b.rod(p,shift(p,.005*s,0,.153),.022,steel,5);
      b.rod(skin(z,s*1.732,.017),skin(z,s*2.533,.017),.006,carbon,4);
    }
    // Port and starboard skid tubes with curved forward toes and crossbars.
    const foot=(z,y=-1.274)=>[s*1.038,y,z];
    b.rod(foot(-2.25),foot(1.519),.055,iron,9);
    b.rod(foot(-2.25),foot(-2.518,-1.185),.055,iron,8);
    b.rod(foot(-2.518,-1.185),foot(-2.659,-1.013),.054,iron,8,.027);
    for(const z of [-1.42,.473]){
      b.rod([s*.524,-.658,z],foot(z),.053,steel,7,.041);
      b.rod([0,-.784,z],foot(z),.043,iron,6);
      b.rod(foot(z-.105),foot(z+.105),.064,rubber,8);
    }
    b.rod([s*1.139,-.671,-1.817],[s*1.139,-.671,.319],.027,steel,5);
    b.rod([s*.683,-.523,-1.811],[s*1.139,-.671,-1.817],.027,steel,5);
    b.rod([s*.693,-.483,.316],[s*1.139,-.671,.319],.027,steel,5);
    // Tapering tail plane, warning stripe and counterweight at the tip.
    b.face([0,.355,5.28],[s*1.265,.375,5.404],[s*1.265,.411,5.951],[0,.406,6.032],primary);
    b.face([0,.302,5.28],[s*1.265,.323,5.404],[s*1.265,.375,5.404],[0,.355,5.28],trimColor);
    b.rod([s*1.255,.366,5.401],[s*1.255,.406,5.964],.039,trimColor,6);
    b.ball([s*1.274,.39,5.429],[.052,.05,.094],s>0?green:red,7,4);
    b.patch(3,2,(u,v)=>{
      const a=s>0?1-u:u;
      return [s*.075,mix(.829,1.022,v),mix(6.724,7.375,a)+v*.039];
    },decal(5));
    b.rod([s*.541,-.592,-2.241],[s*.606,-.762,-2.528],.013,carbon,4);
  }
  stabilizer(b,[[.418,6.416],[.526,7.401],[1.732,7.762],[1.659,6.963]],.139,trimColor);
  stabilizer(b,[[.354,6.689],[.411,7.381],[-.308,7.689],[-.354,7.054]],.138,primary);
  b.rod([0,1.689,7.01],[0,1.735,7.719],.071,edge,7);
  b.ball([0,1.826,7.589],[.062,.087,.072],flash,7,5);
  b.rod([0,.431,6.481],[0,1.693,6.976],.077,primary,8,.054);
  b.rod([0,-.235,7.362],[0,-.893,7.518],.032,steel,6);
  b.rod([0,-.893,7.518],[0,-.879,7.768],.026,steel,5);
  b.rod([-.177,.559,7.097],[.282,.559,7.097],.122,steel,8);
  b.rod([.227,.559,7.097],[.331,.559,7.097],.072,black,7);
  // Exhaust, aerials and mechanical rotor head.
  b.rod([0,.916,1.241],[0,1.039,1.891],.229,steel,12,.195);
  b.ball([0,1.043,1.899],[.177,.181,.033],black,10,5);
  b.rod([0,.913,1.019],[0,1.749,1.21],.019,trim,5);
  b.rod([0,.514,3.183],[0,.944,3.494],.017,iron,5);
  b.disc([0,1.341,0],.225,.183,iron,10,.128);
  b.disc([0,1.544,0],.092,.377,steel,12);
  b.disc([0,1.496,0],.317,.064,silver,12);
  b.disc([0,1.746,0],.237,.157,iron,11,.212);
  for(let j=0;j<3;j++){
    const a=TAU*j/3;
    b.rod([.337*sin(a),1.179,.337*cos(a)],[.212*sin(a),1.557,.212*cos(a)],.031,silver,6);
  }
  b.ball([0,-.435,-3.056],[.091,.089,.099],headlamp,7,5);
  if(!index){
    // Stabilized broadcast camera cradle below the nose.
    b.rod([.28,-.428,-2.391],[.283,-.761,-2.841],.052,steel,7);
    b.rod([.241,-.513,-2.988],[.283,-.761,-2.841],.048,steel,7);
    b.disc([.283,-.789,-2.841],.142,.094,trim,9);
  }
  return b;
}

function cameraSphere(){
  const b=new Yard(2);
  b.ball([0,0,0],[.298,.291,.298],iron,17,9);
  b.rod([0,0,-.184],[0,0,-.294],.211,black,16,.186);
  b.ball([0,0,-.295],[.172,.172,.026],lens,14,8);
  for(const s of [-1,1]){
    b.rod([s*.254,0,0],[s*.314,0,0],.106,steel,7);
    b.rod([s*.314,0,0],[s*.147,.303,0],.036,carbon,6);
  }
  return b;
}

// Integrate each blade's angular coverage over a short shutter interval.
// This preserves rapid motion at the real angular rate without turning the
// rotor into an opaque disc or aliasing a 390-rpm head to reverse motion.
function rotor(radius,count,chord,rate){
  const b=new Yard(2);
  b.patch(72,3,(u,v)=>{
    const r=mix(.109,1,v),a=TAU*u;
    return [r*radius*cos(a),v*v*radius*.032,r*radius*sin(a),r*cos(a),r*sin(a)];
  },carbon,true);
  const material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
    uniforms:{spacing:{value:TAU/count},chord:{value:chord/radius},sweep:{value:Math.abs(rate)/108}},
    vertexShader:`
      varying vec2 local;
      void main(){
        local=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform float spacing,chord,sweep;
      varying vec2 local;
      void main(){
        float r=length(local);
        float offset=abs(mod(atan(local.y,local.x)+.5*spacing,spacing)-.5*spacing);
        float len=chord/max(.131,r);
        float span=max(sweep,min(.968,fwidth(offset)));
        float area=clamp((.5*(len+span)-offset)/span,0.,min(1.,len/span));
        float opacity=clamp(area*1.38+.013,0.,.933)*smoothstep(.105,.132,r);
        vec3 paint=r>.963?vec3(.63,.635,.633):r>.913?vec3(.49,.093,.049):vec3(.032,.041,.052);
        gl_FragColor=vec4(paint,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const blades=new T.Mesh(b.geometry(),material);
  blades.name=count===3?'Main rotor • three blades':'Tail rotor • two blades';
  return blades;
}

const mainRate=390*TAU/60,tailRate=mainRate*5.136;
const routePoint=[0,0,0],toward=new T.Vector3(),q=new T.Quaternion(),forward=new T.Vector3(0,0,-1);
export function helicopter(root,material,index){
  const g=new T.Group(),r=helicopterRoutes[index];
  g.name=index?'Offshore helicopter':'Race broadcast helicopter';root.add(g);
  const frame=part(g,'Airframe • '+(index+1),cabin(index),material);
  const head=rotor(5.345,3,.328,mainRate);
  head.position.y=1.792;
  const tail=rotor(.93,2,.174,tailRate);
  tail.position.set(.302,.559,7.097);tail.rotation.z=-PI*.5;
  g.add(head,tail);
  const hubYard=new Yard(2);
  for(let i=0;i<3;i++){
    const a=TAU*i/3;
    hubYard.rod([.119*cos(a),0,.119*sin(a)],[.683*cos(a),0,.683*sin(a)],.067,steel,6,.051);
    hubYard.rod([.675*cos(a),0,.675*sin(a)],[.902*cos(a),0,.902*sin(a)],.043,black,6,.052);
  }
  const hub=part(g,'Rotor head • linkages',hubYard,material);
  hub.position.y=head.position.y;
  const pod=index?null:part(g,'Broadcast camera • gimbal',cameraSphere(),material);
  if(pod)pod.position.set(.283,-1.052,-2.841);
  const period=TAU/Math.abs(r.rate);
  function update(time,sim){
    const p=helicopterPosition(time,index,routePoint);
    g.position.fromArray(p);
    const a=r.phase+time*r.rate;
    const dx=r.radius*r.rate*cos(a),dz=-r.radius*r.rate*sin(a);
    const dy=(r.amplitude*cos(a)-2*sin(2*a))*r.rate+.126*cos(.573*time+index);
    const speed=Math.abs(r.rate*r.radius);
    const bank=Math.atan(r.rate*speed/9.81);
    g.rotation.set(-.051+.12*Math.atan2(dy,speed)+.007*sin(.713*time),Math.atan2(-dx,-dz),bank+.011*sin(.621*time+index),'YXZ');
    head.rotation.y=hub.rotation.y=-mainRate*time;
    tail.rotation.y=tailRate*time;
    if(pod){
      const p=sample(sim?.player?.s??-150);
      toward.set(p.x,p.y+.411,p.z).sub(g.position).applyQuaternion(q.copy(g.quaternion).invert()).sub(pod.position).normalize();
      pod.quaternion.setFromUnitVectors(forward,toward);
    }
  }
  return {root:g,head,hub,tail,frame,pod,period,update};
}
