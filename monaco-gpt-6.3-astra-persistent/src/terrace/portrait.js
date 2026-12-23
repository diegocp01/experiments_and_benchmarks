// Material coordinates fixed to each part of the photographer's anatomy.
// Distances are in metres in the unposed armature, so detail follows the
// skinning weights as he bends his wrist or presses the shutter.
import * as T from 'three';
import {V,smooth,batch,tone,tau,seeded} from './kit.js';

function armature(rest){
  const origin=rest.RightHand,elbow=rest.RightForeArm;
  const axis=origin.clone().sub(elbow).normalize();
  const advance=rest.RightHandMiddle1.clone().sub(origin).normalize();
  const edge=rest.RightHandIndex1.clone().sub(rest.RightHandPinky1).normalize();
  const out=V().crossVectors(advance,edge).normalize();
  const radial=V().crossVectors(out,advance);
  const back=V().crossVectors(axis,edge).normalize();
  const up=V().crossVectors(back,axis);
  return {origin,elbow,axis,advance,out,radial,back,up};
}

const nailDirection={
  Thumb:[.217,-.581,.784,.0313,.0064],
  Index:[.080,-.677,.731,.0286,.0059],
  Middle:[-.054,-.732,.679,.0276,.0059],
  Ring:[-.164,-.843,.513,.030,.0055],
  Pinky:[-.133,-.918,.374,.0223,.0046]
};

export function tailorHands(geometry,rest,info) {
  if(geometry.attributes.fingers)return;
  const {origin,axis,advance,out,radial}=armature(rest);
  const elbow=rest.RightForeArm;
  const upper=elbow.clone().sub(rest.RightArm).normalize();
  const outer=V().crossVectors(upper,V(0,0,1)).normalize();
  const front=V().crossVectors(outer,upper).normalize(),lowFront=V().crossVectors(outer,axis).normalize();
  const offset=V(),push=V();
  const {position,fabricID,skinIndex}=geometry.attributes;
  const fingers=new Float32Array(position.count*4),p=V(),delta=V();
  const hand=new Float32Array(position.count*3);
  const ends={};
  for(const [key,[x,y,z,length,width]] of Object.entries(nailDirection)){
    const dir=V(x,y,z).normalize();
    const face=(key==='Thumb'?radial:out).clone();
    face.addScaledVector(dir,-face.dot(dir)).normalize();
    const side=V().crossVectors(face,dir).normalize();
    ends[key]={start:rest['RightHand'+key+'3'],face,side,dir,length,width};
  }
  for(let i=0;i<position.count;i++){
    const kind=fabricID.getX(i),side=position.getX(i)>0?-1:1;
    // The scalp mesh was cut for straight short hair. Tuck its lower edge
    // closer to the skin so individual tapered wisps can finish the nape.
    if(kind===2){
      p.fromBufferAttribute(position,i);
      const nape=(1-smooth(1.641,1.678,p.y))*(1-smooth(.019,.061,p.z));
      p.x*=1-.068*nape;
      p.z+=.0072*nape;
      p.y-=nape*(.0032+.0031*Math.sin(p.x*186.)+.0019*Math.sin(p.x*351.));
      position.setXYZ(i,p.x,p.y,p.z);
    }
    if(kind>1)continue;
    p.fromBufferAttribute(position,i);p.x*=side;
    const v=p.clone().sub(origin);
    if(kind===1){
      // The linen is turned back twice to reveal the watch and the wrist.
      const d=v.dot(axis);
      const r=delta.copy(v).addScaledVector(axis,-d);
      if(d>-.255&&r.length()<.098){
        p.addScaledVector(axis,-.052*smooth(-.251,-.084,d));
        p.addScaledVector(r,-.078*smooth(-.19,-.085,d));
      }
      // A sleeve chart measured from the crook of the elbow. Its frame
      // turns with the slack in the fold where the arm changes direction.
      offset.subVectors(p,elbow);
      const hi=offset.dot(upper),lo=offset.dot(axis),joint=smooth(-.053,.053,(hi+lo)*.5);
      const at=hi+(lo-hi)*joint,edge=offset.dot(outer);
      const f=offset.dot(front)*(1-joint)+offset.dot(lowFront)*joint;
      const radius=Math.hypot(edge,f);
      const sleeve=smooth(.128,.218,-p.x)*smooth(1.112,1.222,p.y)*(1-smooth(.088,.116,radius));
      fingers.set([at,f,edge,sleeve],i*4);
      if(sleeve>.001&&radius>.012){
        const bulge=(d,w)=>Math.exp(-d*d/(w*w));
        let fold= .0058*bulge(at+.092+.017*Math.sin(f*31)+edge*.23,.018)
                 -.0023*bulge(at+.061-.16*f,.011)
                 +.0047*bulge(at+.178+f*.48,.029)
                 +.0051*bulge(at-.046+.132*edge-.393*f,.017)
                 -.0021*bulge(at-.073+.31*f,.009);
        push.copy(outer).multiplyScalar(edge).addScaledVector(front,(1-joint)*f).addScaledVector(lowFront,joint*f);
        p.addScaledVector(push,sleeve*fold/radius);
      }
      position.setXYZ(i,p.x*side,p.y,p.z);
      continue;
    }
    if(p.x>-.278)continue;
    hand.set([v.dot(advance),v.dot(radial),v.dot(out)],i*3);
    if(kind!==0)continue;
    const hit=info.bones[skinIndex.getX(i)].match(/Hand(Thumb|Index|Middle|Ring|Pinky)(\d)/);
    if(!hit)continue;
    const nail=ends[hit[1]];
    const q=delta.subVectors(p,nail.start);
    fingers.set([q.dot(nail.side)/nail.width,q.dot(nail.dir)/nail.length,
                 q.dot(nail.face)/nail.width,smooth(1,2,+hit[2])],i*4);
  }
  geometry.setAttribute('handChart',new T.BufferAttribute(hand,3));
  geometry.setAttribute('fingers',new T.BufferAttribute(fingers,4));
}

export function portraitVaryings(shader) {
  const vars='varying vec3 vHandChart; varying vec4 vFingers;\n';
  shader.vertexShader='attribute vec3 handChart; attribute vec4 fingers;\n'+vars+shader.vertexShader
    .replace('#include <begin_vertex>',`#include <begin_vertex>
    vHandChart=handChart;vFingers=fingers;`);
  shader.fragmentShader=vars+shader.fragmentShader.replace('#include <common>',`
    #include <common>
    float threadNoise(vec2 uv){
      vec2 i=floor(uv),f=fract(uv);
      f=f*f*(3.-2.*f);
      vec4 v=vec4(0.,1.,57.,58.)+i.x+i.y*57.;
      v=fract(v*.1031);
      v*=v+33.33;
      v=fract((v+v)*v);
      return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
    }
    float radialTint(vec2 at,vec2 scale){
      vec2 q=at*scale;
      return exp(-dot(q,q));
    }
    float gather(float x){
      return x*exp(-x*x);
    }
    float tuck(float x){
      return exp(-x*x);
    }
    // A sparse layer of fine arm hair. Filter the covered width rather
    // than turning subpixel hairs into high contrast points in motion.
    float vellus(vec2 p){
      vec2 cell=p*vec2(199.,301.);
      float density=threadNoise(floor(cell)+.21);
      float span=fwidth(cell.y);
      vec2 q=fract(cell)-.5;
      float line=q.y+.38*(density-.5)+q.x*(density-.39)+.53*q.x*q.x;
      float width=.017+.712*span;
      float taper=(1.-smoothstep(.29,.481,abs(q.x)))*(.61+.75*q.x);
      float weight=1.-smoothstep(.0,width,abs(line));
      return weight*taper*min(1.,.13/width)*smoothstep(.119,.634,density);
    }
  `);
}

export const fingersAndSkin=`
  float X=abs(vLocal.x),Y=vLocal.y,Z=vLocal.z;
  // Blunt stubble along the jaw, with an irregular edge towards the ear.
  vec2 skinUV=vec2(Z+X*.38,Y+.16*Z);
  float mottling=threadNoise(skinUV*132.);
  float freckles=threadNoise(vec2(Z-X*.52,Y-X*.31)*489.);
  float grainMask=1.-smoothstep(.00053,.002,length(fwidth(vLocal)));
  float cheek=1.622+smoothstep(.019,.065,X)*.055+.018*(1.-smoothstep(.071,.12,Z));
  float hairline=cheek+.009*(mottling-.5);
  float jaw=smoothstep(1.563,1.601,Y)*smoothstep(.045,.075,Z)*(1.-smoothstep(hairline-.011,hairline+.008,Y));
  float lip=1.-smoothstep(.81,1.16,length(vec2(X/.031,(Y-1.631)/.012)));
  float moustache=(1.-smoothstep(.019,.034,X))*(1.-smoothstep(.005,.009,abs(Y-1.643)))*smoothstep(.143,.162,Z);
  float sideburn=radialTint(vec2(Y-1.68,Z-.081),vec2(27.,68.))*smoothstep(.058,.069,X);
  float beard=clamp(jaw+moustache*.72+.84*sideburn,0.,1.)*(1.-lip);
  float stubble=threadNoise(vec2(Z+X*.48,Y-.73*Z)*vec2(881.,418.));
  float husk=.36*(stubble-.5)+.163*(mottling-.5);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.325,.362,.411)*(1.+husk),beard);
  float nape=1.-smoothstep(.029,.059,Z);
  float shortHair=threadNoise(vec2((X+.716*Z-.23*Y)*763.,Y*271.));
  float trimEdge=1.609+.013*smoothstep(.036,.068,X)+.006*(shortHair-.5)+.012*(mottling-.5);
  nape*=smoothstep(trimEdge,trimEdge+.053,Y);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.086,.079,.073)*(1.+husk),nape);
  diffuseColor.rgb*=1.+nape*.514*(shortHair-.5);
  diffuseColor.rgb*=1.+(.049*(mottling-.5)+.08*(freckles-.5)*grainMask);
  diffuseColor.rgb*=mix(vec3(.744,.696,.638),vec3(.704,.571,.47),smoothstep(.14,.325,X));
  // Warmer ear rim and nose, fine wrinkles just behind the eye.
  vec2 lobe=vec2(Y-1.685,Z-.047);
  float ear=radialTint(lobe,vec2(30.,44.))*smoothstep(.064,.074,X);
  float canal=radialTint(lobe-vec2(.001,.004),vec2(97.,164.));
  diffuseColor.rgb*=1.+ear*vec3(.26,-.013,-.04)-ear*canal*vec3(.41,.64,.68);
  diffuseColor.rgb*=1.+vec3(.08,-.032,-.045)*smoothstep(.161,.177,Z);
  float laugh=smoothstep(.055,.063,X)*radialTint(vec2(Y-1.704,Z-.108),vec2(90.,68.));
  float crease=sin((Y+.27*Z+.047*X)*1730.+mottling*.76);
  diffuseColor.rgb*=1.-laugh*(.11+.13*crease*grainMask);
  roughnessFactor=.54+.106*beard+.056*(mottling-.5)-.077*ear;
  float arm=smoothstep(.279,.351,X);
  if(arm>0.){
    vec3 h=vHandChart;
    float back=smoothstep(-.004,.012,h.z);
    float knuckle=radialTint(h.xy-vec2(.116,.029),vec2(77.,95.))
      +radialTint(h.xy-vec2(.115,0.),vec2(77.,95.))
      +radialTint(h.xy-vec2(.108,-.022),vec2(77.,95.))
      +radialTint(h.xy-vec2(.097,-.043),vec2(77.,95.));
    float sinew=sin(h.y*(226.-1040.*h.x)+.73*threadNoise(h.xy*32.));
    float ridge=(1.-smoothstep(.093,.128,h.x))*smoothstep(-.014,.029,h.x);
    float micro=threadNoise(h.xy*vec2(290.,399.));
    float vessel=h.y-.014+.007*sin(h.x*64.)+.0013*sin(h.x*177.)+.00037*micro;
    float vein=radialTint(vec2(h.x-.029,vessel),vec2(17.,486.));
    vein+=.82*radialTint(vec2(h.x-.044,h.y+.028-.019*sin(h.x*28.71)),vec2(27.,522.));
    vein+=.61*radialTint(vec2(h.x+.072,h.y+.007*sin(h.x*118.)-.01),vec2(39.,463.));
    float tendon=tuck((h.y-.012-.117*h.x)*212.)+.81*tuck((h.y+.264*h.x)*187.)+
                 .76*tuck((h.y+.021+.01*sin(h.x*36.))*197.);
    float wrist=smoothstep(-.012,.015,h.x)*(1.-smoothstep(.092,.119,h.x));
    float vellusMask=(1.-smoothstep(-.026,.052,h.x))*smoothstep(-.006,.012,h.z+.42*h.y);
    vec2 skinPoint=vec2(h.x,.029*atan(h.z+.00001,h.y+.00001));
    float hairs=vellusMask*(vellus(skinPoint)+vellus(skinPoint*1.36+.041));
    float tan=threadNoise(skinPoint*vec2(121.,177.));
    float spots=threadNoise(skinPoint*vec2(277.,366.));
    vec3 skin=vec3(.807,.754,.728)*(1.+.146*(tan-.5)+.096*(spots-.5));
    skin*=1.-vec3(.134,.183,.211)*smoothstep(.806,.976,spots);
    skin*=1.+.078*back*ridge*sinew;
    skin*=1.+knuckle*vec3(.02,-.18,-.238);
    skin*=1.-vein*back*vec3(.194,.105,.078);
    skin*=1.-vec3(.73,.789,.818)*hairs;
    float watch=step(vLocal.x,0.)*tuck((h.x+.047)*67.);
    float cuff=tuck((h.x+.111)*73.);
    skin*=1.-.51*watch-.48*cuff;
    float chord=h.x+.01*cos(66.*h.y)+.023*h.y+.00045*micro;
    float life=exp(-abs(chord-.076)*980.)+.61*exp(-abs(chord-.087)*1121.);
    life+=.64*exp(-abs(h.x-.004+.18*h.y+.002*sin(98.*h.y))*1109.);
    skin*=1.-.31*life*(1.-.79*back);
    skin*=1.+.118*(micro-.5)*grainMask;
    float bend=vFingers.y+.073*vFingers.x*vFingers.x;
    float joint=exp(-abs(bend)*6.7);
    float lines=.126*sin(41.*bend)+.208*sin(82.*bend+.773*micro);
    skin*=1.-vFingers.w*joint*(.177+lines*grainMask);
    vec2 rim=abs(vec2(vFingers.x,(vFingers.y-.558)/.329));
    float cuticle=pow(pow(rim.x,3.)+pow(rim.y,3.),1./3.);
    float cover=smoothstep(.32,.82,vFingers.z)*smoothstep(.76,1.,vFingers.w);
    float fingerNail=cover*(1.-smoothstep(.846,1.04,cuticle));
    float shine=smoothstep(.733,.79,vFingers.y);
    skin*=1.-.25*cover*exp(-abs(cuticle-1.047)*15.);
    skin=mix(skin,vec3(1.088,.975,1.033)+shine*vec3(.246,.478,.381),fingerNail);
    roughnessFactor=mix(.681+.082*(tan-.5),.253,fingerNail);
    tactileHeight=arm*(back*(.000387*vein+.000489*wrist*tendon+.000913*knuckle)
                  -.000147*life+.000068*(tan+micro-1.)+.000217*fingerNail
                  -.000148*vFingers.w*joint*(1.+lines));
    diffuseColor.rgb*=mix(vec3(1.),skin,arm);
  }
`;

export const linen=`
  float x=abs(vLocal.x),y=vLocal.y,z=vLocal.z;
  float along=vFingers.x,front=vFingers.y,outer=vFingers.z,sleeve=vFingers.w;
  vec2 tailor=vec2(.65*x-.764*y+.027*z,.51*x+.426*y+.87*z);
  vec2 twill=tailor*263.;
  float flax=fibre(twill.x)*.087+fibre(twill.y)*.068+.038*fibre(twill.x*2.115);
  float slub=threadNoise(twill*vec2(.93,.117));
  float warp=threadNoise(twill*vec2(.079,.81));
  float knot=threadNoise(twill*vec2(.119,.21));
  float fold=threadNoise(vec2(29.*(y-.32*z),19.*x));
  vec2 bands=vec2(fibre(twill.x*.13),fibre(twill.y*.184));
  float stripe=dot(bands,bands)-.94;
  float coverage=1.-smoothstep(.36,1.78,length(fwidth(twill)));
  float weaveNoise=.183*(slub+warp-1.)*coverage+.143*(fold-.5)+.057*stripe+.097*(knot-.5);
  float shirt=smoothstep(.87,1.102,vLocal.y);
  float collar=smoothstep(1.491,1.545,y)*(1.-smoothstep(.094,.158,x));
  diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.377,.338,.304),vec3(.72,.673,.62),collar)
      *(1.+flax+weaveNoise),shirt);
  // Diagonal tension folds on the deltoid. The opposite, compressed side
  // of the elbow buckles into several shorter gathered pleats.
  float d=along+.0019*(knot-.5);
  float seam=d+.247+.208*outer+.083*front;
  float foldA=(d+.087+.017*sin(front*31.)+.23*outer)*61.;
  float foldB=(d+.166+.49*front+.07*outer)*79.;
  float foldC=(d-.049+.132*outer-.393*front)*87.;
  float elbow=tuck((d+.011)*17.)*smoothstep(-.061,.03,front);
  float wrinkle=.0063*gather(foldA)-.0034*gather((d+.103+.381*front)*153.)
     +.0047*gather(foldB)+.0026*gather((d+.19+.64*front)*123.)
     +.0041*gather(foldC)-.0028*gather((d-.078+.278*front)*102.)
     +.00216*elbow*sin(212.*d-19.*outer+.779*sin(82.*front))
     +.00147*tuck(seam*287.)-.00086*tuck((seam-.0051)*573.);
  float slack=(x-.222)+.37*(y-1.316)-.43*(z+.094)+.003*fold;
  float tension=radialTint(vec2(y-1.327,x-.227),vec2(8.,9.));
  wrinkle=wrinkle*sleeve+.0051*tension*(gather(slack*47.)-.7*gather((slack-.031)*73.));
  float hem=tuck((seam-.0065)*738.)*sleeve;
  float seamShadow=sleeve*(.092*tuck(seam*221.)+.276*hem);
  diffuseColor.rgb*=1.+clamp(36.*wrinkle,-.261,.145)-seamShadow;
  tactileHeight=shirt*(wrinkle+.000963*flax+.000398*weaveNoise);
`;

export function turnedSleeves(actor,mats) {
  const {origin,elbow,axis,up,back}=armature(actor.rest),rnd=seeded(3844);
  for(const sign of [-1,1]){
    const mirror=v=>v.clone().multiply(V(sign,1,1));
    const pos=mirror(origin.clone().sub(elbow));
    const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(
      mirror(up).multiplyScalar(-sign),mirror(axis),mirror(back)));
    const b=batch('Cambric · turned cuff',mats),linen=0xa78e75;
    b.at(pos.x,pos.y,pos.z,q,()=>{
      const hem=[
        [.042,-.17],[.046,-.166],[.047,-.163],[.0477,-.157],[.047,-.153],
        [.0458,-.15],[.047,-.147],[.045,-.125],[.0438,-.11],[.0431,-.107],
        [.0421,-.1055],[.0391,-.105],[.0356,-.1064],[.034,-.108],[.034,-.127]
      ];
      const geo=new T.LatheGeometry(hem.map(a=>new T.Vector2(...a)),34);
      const p=geo.attributes.position,color=[];
      for(let i=0;i<p.count;i++){
        const angle=Math.atan2(p.getX(i),p.getZ(i)),y=p.getY(i);
        const ripple=1+.016*Math.cos(6.7*angle+y*17)+.008*Math.sin(11.7*angle);
        p.setXYZ(i,ripple*p.getX(i),y+.0015*Math.sin(2*angle),ripple*p.getZ(i));
        const level=.994-.153*Math.exp(-Math.abs(y+.15)*830)-.46*(i%hem.length>10);
        color.push(level,level,level);
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
      geo.computeVertexNormals();
      b.add(geo,'fabric',linen,0,0,0,1,1,1,0,'cloth');
      b.torus('fabric',0xa38b70,0,-.158,0,.0476,.00062,undefined,44,4);
      const ring=(a,d,r)=>[Math.sin(a)*r,d,Math.cos(a)*r];
      for(const d of [-.144,-.113]){
        const base=.044+(d<-.12?.00286:0);
        for(let i=0;i<51;i++){
          const a=i*tau/51,bias=.0015*Math.sin(2*a);
          const r=base*(1+.016*Math.cos(6.7*a+d*17)+.008*Math.sin(11.7*a));
          b.rod('paint',tone(0xf8e4c8,.83+rnd()*.22),ring(a,d+bias,r),ring(a+.074,d+bias,r),.00032,.00029,4);
        }
      }
      const which=sign===1?-1:1;
      const pin=-1.351*which;
      b.at(...ring(pin,-.127,.0458),pin,()=>{
        b.cyl('paint',0x765638,0,0,0,.0061,.0016,.006,[Math.PI/2,0,0],12);
        b.cyl('ceramic',0xf3ebe1,0,0,.001,.0054,.0017,.0053,[Math.PI/2,0,0],16);
        b.torus('ceramic',0xfff6e8,0,0,.0019,.0049,.0006,[0,0,0],16,4);
        for(const x of [-.0014,.0014])for(const y of [-.0014,.0014])b.ball('paint',0x916e5d,x,y,.0019,.00066,.00064,.0003,0,5);
        for(const x of [-.0014,.0014])b.rod('paint',0xc1a286,[x,-.0014,.002],[x,.0014,.002],.00032);
      });
      if(sign===1){
        // A small hand-sewn monogram on the exposed fold.
        const letters=[
          [[-8,3.4],[-6,4.1],[-4.3,3],[-4.7,-3.9],[-6,-5.3],[-7.3,-4.9],[-6,-4],[-.45,-4.4],[.41,-3]],
          [[1.3,-4.5],[3,4.2],[.43,3.8],[2.3,5.1],[5.2,4.9],[6.9,3.7],[7.3,1.7],[5.83,.06],[2.2,-.13]]
        ];
        for(const row of letters){
          const path=row.map(([x,y])=>ring(-.588+x*.022,-.131+y*.001,.04597-y*.00009));
          b.tube('paint',0x313a4b,path,.00045,19,4);
          b.tube('paint',0x788093,path.map(([x,y,z])=>[x-.00026,y+.00009,z+.00024]),.000163,19,3);
        }
      }
    });
    b.finish(actor.bones[sign===1?'RightForeArm':'LeftForeArm']);
  }
}
