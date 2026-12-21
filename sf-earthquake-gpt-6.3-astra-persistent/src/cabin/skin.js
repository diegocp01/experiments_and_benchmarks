// Submillimetric structures are mapped over the dorsal hand. The creases are
// tied to the joint locations of the distance-field sculpt, in millimetres.
import * as T from 'three';
import {rand,TAU,clamp} from './shapes.js';
import {radius,roll,grip} from './grip.js';
export function skinMap(){
  const r=rand(78436),canvas=document.createElement('canvas');
  const scale=6.5;
  canvas.width=128*scale;canvas.height=208*scale;
  const c=canvas.getContext('2d',{alpha:false});
  c.fillStyle='#000';c.fillRect(0,0,canvas.width,canvas.height);
  c.setTransform(scale,0,0,scale,60*scale,144*scale);c.globalCompositeOperation='lighter';
  function spot(x,y,rad,ink,alpha,aspect=1,angle=0) {
    c.save();c.translate(x,y);c.rotate(angle);c.scale(1,aspect);
    const g=c.createRadialGradient(0,0,0,0,0,rad);
    g.addColorStop(0,ink);g.addColorStop(.58,ink+'65');g.addColorStop(1,'#00000000');
    c.fillStyle=g;c.globalAlpha=alpha;c.fillRect(-rad,-rad,2*rad,2*rad);c.restore();
  }
  function line(points,width,color,alpha) {
    c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.strokeStyle=color;c.globalAlpha=alpha;c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);c.stroke();
  }
  function fold(x,y,angle,length,curve,w,strength) {
    const points=[];
    for(let i=0;i<=13;i++) {
      const d=i/13-.5,off=curve*d*d+(r()-.5)*w*.34;
      points.push([x+Math.cos(angle)*d*length-Math.sin(angle)*off,y+Math.sin(angle)*d*length+Math.cos(angle)*off]);
    }
    line(points,w*2.8,'#ff0000',strength*.24);
    line(points.slice(1,-1),w*1.4,'#ff0000',strength*.40);
    line(points.slice(2,-2),w,'#ff0000',strength*.53);
  }
  // Project the joint crests into the dorsal chart used by handMesh.
  const dorsal=(x,y,z)=>[x+.09*z,y-.255*z];
  // A separate chart in the unused right margin follows the bent thumb.
  // The transverse folds wrap over the IP joint, clear of the first web.
  for(const [x,y,angle,length,turn] of [[55,-116,.04,14,4.7],[54,-113,-.08,12,3.1],[55,-102,.18,13,4.2],[53,-92,.31,15,4.8]]){
    spot(x,y,10,'#00ff00',.26,.79,.13);
    for(let j=0;j<5;j++)fold(x+r()-.5,y+j*.86-1.7,angle+(r()-.5)*.25,length*(.68+r()*.53),turn+r(),.13+r()*.17,.17+.21*r());
  }
  fold(54.8,-116.1,.027,18,5.1,.335,.57);
  fold(54.2,-114.7,-.017,16,4.7,.228,.45);
  fold(54.6,-113.4,.012,13.8,5.6,.19,.27);
  fold(54.9,-118.6,.036,13.2,2.3,.146,.25);
  // Backs of the four raised knuckles and finger joints.
  for(const [u,v,z] of [[4,36,52],[16,18,54],[23,-1,51],[24,-21,45],[31,33,23],[37,12,18],[38,-8,17],[34,-28,17]]){
    const [x,y]=dorsal(u,v,z);
    spot(x,y,10.8,'#00ff00',.39,.96,.02);
    spot(x,y,5.1,'#00ff00',.1,.77,.48);
    const a=1.36+.17*Math.sin(u);
    for(let j=0;j<7;j++)fold(x+j*.89-2.4,y+(r()-.5)*2.9,a+.12*(r()-.5),5.3+6.4*r(),2.4+r()*2.8,.155+r()*.102,.15+r()*.18);
    for(let j=0;j<9;j++)fold(x+(r()-.5)*8,y+(r()-.5)*8,.57+.79*r(),2.1+4.1*r(),1.8-r()*3,.13+r()*.097,.12+r()*.16);
  }
  // Short converging wrinkles where the knuckle folds into the palm.
  for(const [x,y] of [[-19,4],[-16,8],[-24,-4],[-22,-17]]){
    for(let j=0;j<7;j++)fold(x+j*.68,y-j*.27,.57+r()*.65,3.1+6.4*r(),3.6,.145+.13*r(),.22+.13*r());
  }
  // Faint bluish venules and the curved bases of the extensor tendons.
  for(const [x,y,ex,ey] of [[3,17,6,-68],[16,-3,14,-75],[25,-16,21,-79],[23,-36,18,-91]]){
    const pts=[];
    for(let i=0;i<=19;i++){
      const t=i/19;
      pts.push([x+(ex-x)*t+Math.cos(t*6+x)*1.2+.45*r(),y+(ey-y)*t]);
    }
    line(pts,3.5,'#0000ff',.10);
    line(pts,1.42,'#0000ff',.12);
  }
  for(const [x,y,radius] of [[9,-67,9],[19,-84,14],[1,-49,15],[35,-23,12],[22,-65,9]]){
    for(let i=0;i<13;i++)fold(x+(r()-.5)*radius,y+(r()-.5)*radius,.5+r()*.31,.67+5.5*r(),.85-r(),.11,.10+r()*.18);
  }
  // Darker pores and hair follicles.
  for(let i=0;i<1153;i++){
    const x=r()*94-40,y=40-r()*165;
    const size=.22+r()**5*.88;
    spot(x,y,size,'#0000ff',.19+r()*.64,.68+r()*.6);
  }
  // Fine hairs bend toward the wrist. Their shadow sits slightly beside
  // the shaft, independent of the darker relief map of the joint folds.
  for(let i=0;i<714;i++){
    const x=r()*57-11,y=15-r()*128;
    const length=.9+r()*4.7,angle=1.9+Math.sin(y*.048)*.52+(r()-.5)*.77;
    const dx=length*Math.cos(angle),dy=length*Math.sin(angle),curl=(r()-.45)*.55;
    const width=.071+r()*.061,strength=.20+r()*.38;
    const shaft=(offset,w,opacity)=>{
      c.strokeStyle='#0000ff';c.globalAlpha=opacity;c.lineWidth=w;
      c.beginPath();c.moveTo(x+offset,y);
      c.quadraticCurveTo(x+.47*dx+curl*dy+offset,y+.47*dy-curl*dx,x+dx+offset,y+dy);
      c.stroke();
    };
    shaft(.13,width*1.7,strength*.19);shaft(0,width,strength);
    spot(x,y,width*3.3,'#0000ff',.18);
  }
  const t=new T.CanvasTexture(canvas);t.flipY=false;t.anisotropy=4;
  return t;
}

export const skinShader=`
  // The thumb, folded fingers and back of the hand each need their own
  // projection. Blending the fields by normal prevents stretched pores
  // along the curved sides of the fingers.
  vec3 q=vTrim*1000.;
  float g=q.x<0.?${grip(-1)}:${grip(1)};
  mat2 grasp=mat2(cos(g),-sin(g),sin(g),cos(g));
  mat2 rotateHand=mat2(${Math.cos(roll)},${Math.sin(roll)},${-Math.sin(roll)},${Math.cos(roll)});
  vec3 gripN=normalize(vTrimNormal)*vec3(sign(q.x),1.,1.);
  gripN.xy=grasp*gripN.xy;gripN.xz=rotateHand*gripN.xz;
  q.xy=grasp*vec2(abs(q.x),q.y)-vec2(${(radius*1000).toFixed(2)},0.);
  q.xz=rotateHand*q.xz;
  vec3 weight=gripN*gripN;
  weight*=weight;weight/=max(.001,dot(weight,vec3(1.)));
  vec2 palmUV=vLocalUV*vec2(.128,.208);
  vec4 cutis=weight.z*texture2D(cabinGrain,palmUV*8.98)
    +weight.x*texture2D(cabinGrain,q.yz*.0091)+weight.y*texture2D(cabinGrain,q.xz*.00897);
  vec4 pores=weight.z*texture2D(cabinGrain,palmUV*3.41)
    +weight.x*texture2D(cabinGrain,q.yz*.00356)+weight.y*texture2D(cabinGrain,q.xz*.00347);
  vec4 fleck=texture2D(cabinGrain,palmUV*.94);
  vec3 distal=normalize(vec3(4.5,9.,-21.));
  vec3 across=normalize(cross(distal,vec3(-.87,.4,.3)));
  vec3 outward=cross(across,distal);
  vec3 nailBase=q-vec3(-34.2,21.,12.5);
  vec2 thumbUV=vec2(dot(nailBase,across),-dot(nailBase,distal));
  vec3 detail=texture2D(cabinSkin,vLocalUV).rgb;
  vec2 thumbChart=(thumbUV+vec2(115.,14.))/vec2(128.,208.);
  vec3 bends=texture2D(cabinSkin,clamp(thumbChart,.001,.999)).rgb;
  float web=(1.-smoothstep(8.6,12.2,abs(thumbUV.x)))*(1.-smoothstep(31.,41.,thumbUV.y));
  web*=smoothstep(-.12,.51,dot(gripN,outward))*smoothstep(1.,6.,dot(nailBase,outward));
  detail.rg=mix(detail.rg,bends.rg,web);
  float crease=detail.r;
  float warm=detail.g;
  float spot=detail.b;
  float hue=(fleck.r-.5)*.22+(pores.r-.5)*.17;
  vec3 blush=vec3(.23,.018,.006)*hue + vec3(.13,-.3,-.25)*warm;
  diffuseColor.rgb*=(.745+.235*cutis.g+.189*pores.r+.14*fleck.g-.69*crease)+blush-vec3(.695,.544,.48)*spot;
  diffuseColor.rgb*=mix(.21,1.,vFinish.w);
  roughnessFactor+=.19*(cutis.g-.5)-.098*warm;
  bump=(cutis.r-.5)*.000131+(pores.r-.5)*.000192-.000235*crease-.000036*spot;
  // Blanching over the metacarpal heads and thumb pad as grip tightens.
  float mcpX=23.5-7.*smoothstep(-5.,16.,q.y)-13.*smoothstep(16.,34.,q.y);
  vec3 knuckle=vec3((q.x-mcpX)*.070,(mod(q.y+12.5,19.)-9.5)*.109,(q.z-46.)*.081);
  vec3 pad=(q-vec3(-40.,13.,33.))*vec3(.077,.059,.071);
  float stress=gripPressure*(exp(-dot(knuckle,knuckle))*(1.-smoothstep(32.,48.,abs(q.y)))+.87*exp(-dot(pad,pad)));
  diffuseColor.rgb*=vec3(1.)+stress*vec3(.094,.318,.445);
  roughnessFactor-=stress*.062;
  // The nail follows the distal phalanx. Its local width spans the
  // curved tip and its bed faces the dorsal surface on either hand.
  vec2 nail=thumbUV/vec2(6.49,7.64);
  nail.x*=1.+.078*nail.y+.027*nail.y*nail.y;
  nail.y+=.036*nail.x-.065*nail.x*nail.x;
  float d=pow(dot(pow(abs(nail),vec2(1.65)),pow(abs(nail),vec2(1.65))),1./3.3);
  float edge=clamp(fwidth(d)*.67,.022,.17);
  float root=smoothstep(3.4,5.7,dot(nailBase,outward))*smoothstep(.06,.38,dot(gripN,outward));
  float plate=root*(1.-smoothstep(.962-edge,.962+edge,d));
  float cut=root*exp(-pow(abs(d-1.018)*12.2,2.))*(.49+.51*smoothstep(-.93,-.37,nail.y));
  float fold=root*exp(-pow(abs(d-1.144)*9.1,2.))*smoothstep(-.86,-.48,nail.y);
  float lunula=smoothstep(.53,.75,nail.y-.40*nail.x*nail.x);
  float tip=1.-smoothstep(-.91,-.757,nail.y-.214*nail.x*nail.x);
  vec3 nailColor=mix(vec3(.485,.253,.215),vec3(.66,.477,.415),.17+.56*lunula+.64*tip);
  float striae=sin(nail.x*68.+1.2*nail.y)*(1.-smoothstep(.015,.048,fwidth(nail.x)));
  nailColor+=.026*(fleck.g-.5)+.006*striae-.085*max(0.,d-.77);
  nailColor*=vec3(.982,.932,.917)+vec3(.023,.076,.085)*tip;
  diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.53*cut+.158*fold),nailColor,plate);
  roughnessFactor=mix(roughnessFactor,.327+.061*cutis.r+.068*tip,plate);
  bump=mix(bump,.000241-.000119*min(1.,d)+.000006*striae,plate)-.000175*cut+.000117*fold;
`;
