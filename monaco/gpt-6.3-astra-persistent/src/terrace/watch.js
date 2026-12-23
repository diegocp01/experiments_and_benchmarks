import * as T from 'three';
import {batch,canvasTexture,tau,seeded} from './kit.js';

// Off-white sunburst dial. All engraving, grooves and lettering share one
// mip chain so they converge on an enamel finish at normal viewing distance.
function dialArtwork(){
  return canvasTexture(512,512,c=>{
    const random=seeded(1167);
    c.translate(256,256);
    function disc(x,y,r,paint){
      c.fillStyle=paint;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
    }
    const silver=c.createRadialGradient(-56,15,0,0,0,254);
    for(const [t,ink] of [[0,'#fffef1'],[.61,'#e4dece'],[.84,'#d3d3cd'],[.93,'#b2af9e'],[.98,'#747263'],[1,'#3a4146']])silver.addColorStop(t,ink);
    disc(0,0,378,silver);
    for(let i=0;i<1440;i++){
      c.rotate(tau/1440);c.fillStyle=random()<.4?'#ffffff24':'#665e4b12';c.fillRect(-.54,-252,.87,251);
    }
    c.fillStyle='#26323d';
    for(let i=0;i<300;i++){
      const w=i%25?i%5?1.15:2.8:4.7,len=i%25?i%5?5:10:14.2;
      c.fillRect(-w/2,-237,w,len);c.rotate(tau/300);
    }
    for(let i=0;i<12;i++){
      c.fillRect(-6.6,-219,13.2,40);
      if(i===0)c.fillRect(-18,-215,36,8);
      c.rotate(tau/12);
    }
    c.textAlign='center';c.font='bold 20px Georgia';c.fillText('B E L L E C O U R',0,-97);
    c.font='13px Arial';c.fillText('GENÈVE',0,-78);
    c.font='italic 16px Georgia';c.fillText('Automatique',0,75);
    c.font='10px Arial';c.fillText('CHRONOMÈTRE',0,90);
    c.fillStyle='#625e51';c.fillRect(119,-18,48,36);c.fillStyle='#faf7e8';c.fillRect(122,-15,42,30);
    c.fillStyle='#212837';c.font='bold 24px Georgia';c.fillText('26',143,8);
    c.font='10px Arial';c.fillText('SWISS',-34,215);c.fillText('MADE',34,215);
    for(let i=0;i<14;i++){
      c.strokeStyle='#ffffff2c';c.beginPath();c.arc(-23,-17,56+random()*171,1.9,2+random());c.stroke();
    }
  });
}

export function watchSurfaces(){
  const dial=new T.MeshStandardMaterial({map:dialArtwork(),color:0xc0bdb3,roughness:.41,metalness:.21});
  const sapphire=new T.MeshStandardMaterial({
    vertexColors:true,roughness:.072,metalness:.39,transparent:true,depthWrite:false
  });
  sapphire.userData={order:4};
  sapphire.customProgramCacheKey=()=>'wrist-sapphire-v2';
  sapphire.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 sky=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float edge=pow(1.-max(0.,dot(eye,normal)),3.);
      float skyline=smoothstep(-.016,.025,sky.y);
      float zenith=1.-smoothstep(.064,.19,abs(sky.y-.62));
      diffuseColor.a=.082+.627*edge+.059*skyline;
      outgoingLight=.8*outgoingLight+mix(vec3(.116,.085,.072),vec3(.275,.47,.83),skyline)+zenith*vec3(.84,.99,1.15);
      #include <opaque_fragment>
    `);
  };
  return {dial,sapphire};
}

export function watch(mats) {
  const b=batch('Mécanique · 36 mm',mats);
  // Local +Z points toward the hand, +X is the dial normal. Individual links
  // follow the elliptical wrist with the posts resolving as bright edge dots.
  for(let i=3;i<=19;i++){
    const a=tau*i/22,c=Math.cos(a),s=Math.sin(a);
    const rx=.0263,ry=.0287,len=Math.hypot(rx*s,ry*c)*tau/22;
    const tilt=Math.atan2(rx*s,ry*c);
    b.at(.001+rx*c,-.00049+ry*s,0,[0,0,tilt],()=>{
      b.round('inox',0x928d88,.00031,0,0,.0035,len*.968,.01776,.00083);
      b.round('inox',0xb7b2ac,.00127,-.419*len,0,.0031,len*.947,.00746,.00098);
      for(const d of [-1,1]){
        b.cyl('inox',0x777779,0,-.183*len,.008914*d,.00064,.00013,.00064,[Math.PI/2,0,0],7);
        b.box('inox',0x363536,.00192,0,.00405*d,.00035,len*.967,.00031);
      }
    });
  }
  b.at(.028,0,0,[0,0,-Math.PI/2],()=>{
    // Dial +X now points toward the winding crown.
    b.at(0,0,0,-Math.PI/2,()=>{
      b.lathe('inox',0xdedbd6,0,0,0,[
        [.00001,-.0038],[.014,-.0038],[.0166,-.0031],[.018,-.00182],
        [.0179,.0024],[.0172,.0029],[.0177,.00349],[.01614,.00431],
        [.01552,.004372],[.01552,.00286],[.00001,.00286]
      ],40);
      for(const d of [-1,1]){
        for(const l of [-1,1]){
          b.round('inox',0xd5d2ca,d*.00859,-.00398,l*.01571,.00387,.00557,.01151,.00131,[.68*l,0,0]);
        }
        b.round('inox',0x8b8780,0,-.006,d*.01769,.01595,.00426,.00831,.00121,[d*.611,0,0]);
      }
      b.torus('inox',0xf1eade,0,.00419,0,.0159,.000387,undefined,48,6);
      b.torus('inox',0x8b8681,0,.00262,0,.01756,.00031,undefined,40);
      b.add(new T.CircleGeometry(.01562,48),'dial',0xffffff,0,.00316,0,1,1,1,[-Math.PI/2,0,0]);
      for(let i=0;i<12;i++)b.at(0,0,0,tau*i/12,()=>{
        b.box('inox',0x454b51,0,.003339,-.01208,.00071,.000218,.00236);
        b.box('inox',0xe5e0c4,-.00014,.003519,-.01208,.000366,.0002,.00241,[0,0,.391]);
      });
      for(const [theta,len,width,y] of [[-1.066,.0096,.00086,.003633],[.914,.01312,.000691,.003925]]){
        b.at(0,y,0,-theta,()=>{
          b.rod('inox',0x26303e,[0,0,.0016],[0,0,-len],width,.000087,4);
          b.box('inox',0xaca286,-width*.29,.000338,-len*.25,width*.58,.00015,len*.42);
        });
      }
      b.cyl('gold',0x957452,0,.004233,0,.00091,.00048,.00082,0,12);
      b.cyl('inox',0xd4cfc5,.0186,0,0,.00216,.00282,.00216,[0,0,Math.PI/2],22);
      for(let i=0;i<18;i++)b.at(.01879,0,0,[i*tau/18,0,0],()=>{
        b.box('inox',0x989995,0,.002115,0,.00223,.000289,.000251);
      });
      // Shallow domed sapphire. The dial remains readable away from grazing angles.
      b.add(new T.SphereGeometry(1,32,6,0,tau,0,1.562),'sapphire',0xd1dadf,0,.004425,0,.01562,.00077,.01562);
    });
  });
  const clock=b.finish(),seconds=batch('Seconds',mats);
  seconds.rod('paint',0xa73023,[0,0,-.0039],[0,0,.01324],.000142,.000081,5);
  const needle=seconds.finish(clock);needle.position.x=.032311;
  clock.userData.tick=t=>{needle.rotation.x=.272-Math.floor(t*8)*tau/480};
  for(const piece of clock.children){
    if(piece.isMesh&&piece.castShadow){piece.castShadow=false;piece.userData.closeCaster=true}
  }
  return clock;
}
