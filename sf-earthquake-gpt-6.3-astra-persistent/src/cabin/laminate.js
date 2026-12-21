// Two texture fields shared across the bent windscreen. The first captures years
// of grit and wiper wear. The second is rebuilt only when a new impact occurs.
import * as T from 'three';
import {TAU,mix,clamp,rand,grid,V} from './shapes.js';
import {windshield,windshieldUV} from './shell.js';
const W=2048,H=1024;
const R='red',G='lime',B='blue';
function atlas(w=W,h=H){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const texture=new T.CanvasTexture(canvas);
  texture.anisotropy=4;
  return {texture,c:canvas.getContext('2d',{alpha:false})};
}
function dot(c,x,y,r,ink,a){
  c.globalAlpha=a;c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
function streak(c,points,ink,w,a,xOff=0,yOff=0){
  c.lineWidth=w;c.strokeStyle=ink;c.globalAlpha=a;c.beginPath();
  for(const [x,y] of points)c.lineTo(x+xOff,y+yOff);c.stroke();
}
function haze(c,x,y,r,ink,a,aspect=1,turn=0) {
  c.save();c.translate(x,y);c.rotate(turn);c.scale(1,aspect);
  const fill=c.createRadialGradient(0,0,0,0,0,r);
  fill.addColorStop(0,ink);fill.addColorStop(1,'#00000000');
  c.globalAlpha=a;c.fillStyle=fill;c.fillRect(-r,-r,r*2,r*2);c.restore();
}
function blank(c){
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  c.fillStyle='#000';c.fillRect(0,0,W,H);
  c.globalCompositeOperation='lighter';c.lineJoin='round';c.lineCap='round';
}
export function grimeTexture() {
  const {texture,c}=atlas(),r=rand(702);
  blank(c);
  // A few radial smears and water spots outside the blade overlap.
  for(let i=0;i<88;i++){
    const x=r()*W,y=r()*H;
    haze(c,x,y,24+r()*95,G,.025+r()*.093,.27+r()*.57,r()*TAU);
    if(i%6===0)for(let j=0;j<12;j++){
      const a=r()*TAU,dist=r()*52;
      haze(c,x+dist*Math.cos(a),y+dist*Math.sin(a),6+r()*13,G,.08);
    }
  }
  for(let k=0;k<2;k++){
    const x0=k?1740:783,y0=1173;
    for(let j=0;j<208;j++){
      const start=-2.95+r()*.5;
      c.strokeStyle=G;c.lineWidth=.5+r()**4*3.2;c.globalAlpha=.012+r()*.036;
      c.beginPath();c.arc(x0,y0,212+r()*896,start,start+.15+r()*1.42);c.stroke();
    }
    for(let j=0;j<8;j++){
      c.strokeStyle=G;c.lineWidth=.61+r()*1.1;c.globalAlpha=.06+r()*.045;
      c.beginPath();c.arc(x0,y0,1050+j*3.8,-2.55,-1.31);c.stroke();
    }
  }
  for(let i=0;i<5200;i++){
    const x=r()*W,y=r()*H,rad=.19+Math.pow(r(),4.6)*1.33;
    const k=Math.min(1,.45+.55*r());
    dot(c,x,y,rad,R,k);
    if(i%44===0){
      haze(c,x,y,rad*6+1.2,R,.27,.61+r()*.39,r()*TAU);
      dot(c,x+1,y-1,rad*.63,R,.78);
    }
    if(i%123===0){
      const dx=r()*5,dy=r()*5;
      streak(c,[[x,y],[x+dx,y+dy],[x+dx*3,y+dy*2]],G,.74,.27);
    }
  }
  for(let i=0;i<592;i++){
    const x=r()*W,y=r()*H,rad=1+r()**4*4;
    haze(c,x,y,rad*1.8,B,.45+r()*.51,.4+r(),r()*TAU);
    if(i%9===0){
      const angle=r()*TAU;
      for(let j=0;j<8;j++){
        const u=angle+r()*.7;
        dot(c,x+Math.cos(u)*r()*6,y+Math.sin(u)*r()*6,r()*1.5,B,.2+r()*.54);
      }
    }
  }
  c.globalAlpha=1;return texture;
}

// Draw radial stress paths followed by cross fractures between adjacent spokes.
// Red and blue are paired fracture lips. Green contains the shattered core and
// tilted facets that bend a sample of the actual road behind the pane.
function star(c,x,y,power,seed){
  const r=rand(seed),count=6+Math.floor(power*8),angle=TAU*r();
  const radius=64+260*power,spokes=[];
  const rr=5+power*11;
  const opacity=.58+.28*power;
  function split(points,w,gain){
    streak(c,points,B,w+.81,.87*gain,1,1);
    streak(c,points,R,w,gain*opacity);
  }
  const segment=(p,q,steps,spread)=>{
    const [sx,sy]=p,[ex,ey]=q,pts=[p];
    for(let j=1;j<steps;j++){
      const k=j/steps;
      pts.push([mix(sx,ex,k)+(r()-.5)*spread,mix(sy,ey,k)+(r()-.5)*spread]);
    }
    pts.push(q);return pts;
  };
  for(let i=0;i<count;i++) {
    let a=angle+(i+.35*r())*TAU/count;
    const length=radius*(.21+r()**1.68*.97);
    const segments=9+Math.round(length/13);
    let X=x,Y=y;
    const pts=[[x,y]];
    for(let j=1;j<=segments;j++){
      a+=(r()-.5)*.42;
      const d=length/segments*(.55+r()*.8);
      X+=Math.cos(a)*d;Y+=Math.sin(a)*d;
      pts.push([X,Y]);
      if(j<segments*.69&&r()>.69) {
        const b=a+(r()<.5?1:-1)*(.31+r()*.63),bLen=length*(.12+.28*r());
        split(segment([X,Y],[X+bLen*Math.cos(b),Y+bLen*Math.sin(b)],4+r()*3|0,2.2),.51+r()*.41,.77);
      }
    }
    const cutoff=Math.ceil(segments*.48);
    split(pts.slice(0,cutoff+1),.97+r()*.78,1);
    split(pts.slice(cutoff),.41+r()*.43,.78);
    spokes.push(pts);
  }
  for(let i=0;i<count;i++){
    const p=spokes[i],q=spokes[(i+1)%count];
    const at=(pts,d)=>pts.find(([X,Y])=>Math.hypot(X-x,Y-y)>=d);
    for(let j=0;j<8;j++){
      const d=rr*(.39+.58*j+.14*r());
      const a=at(p,d),b=at(q,d*(.7+.46*r()));
      if(!a||!b||r()<.067*j)continue;
      split(segment(a,b,2+Math.floor(r()*3),.7+d*.065),.45+r()*.7,.88);
      if(j<4&&r()>.28) {
        c.globalAlpha=(.06+r()*.35)*(1-j*.19);c.fillStyle=G;c.beginPath();
        c.moveTo(x,y);c.lineTo(...a);c.lineTo(...b);c.closePath();c.fill();
      }
    }
  }
  haze(c,x,y,rr*2.3,G,.63);
  for(let i=0;i<42+power*66;i++) {
    const a=TAU*r(),d=r()**2*rr*2.3;
    const sx=x+Math.cos(a)*d,sy=y+Math.sin(a)*d;
    const q=.26+r()*1.7;
    dot(c,sx+q,sy,q*1.3,B,.57);dot(c,sx,sy,q,R,.62+r()*.37);
  }
  for(let i=0;i<52;i++) {
    const a=r()*TAU,d=rr+radius*.76*r()**2;
    const sx=x+Math.cos(a)*d,sy=y+Math.sin(a)*d;
    const rad=.18+r();
    dot(c,sx,sy,rad,G,.28+r()*.6);
  }
  c.globalAlpha=1;
}
// Flex cracks run in from the bonded rim. The random stream depends on the
// fracture index alone so an extra hit never moves an existing fracture.
function edgeCrack(c,u,v,angle,length,width,seed){
  const r=rand(seed);
  const start=[u*W,v*H];
  const draw=(path,w,amount)=>{
    streak(c,path,B,w+.94,.74*amount,1,1.5);
    streak(c,path,R,w,.75*amount);
    if(w>1.3)streak(c,path,G,w*1.32,.14*amount,-1,0);
  };
  const line=(origin,a,len,w,depth)=>{
    let [x,y]=origin;
    const count=4+Math.ceil(len/(depth?11:17));
    let dir=a,points=[origin];
    for(let j=1;j<=count;j++){
      dir+=.17*(a-dir)+(r()-.5)*(j%4?.35:.96);
      const distance=len/count*(.51+.93*r());
      x+=Math.cos(dir)*distance;y+=Math.sin(dir)*distance;
      const joint=[x,y];
      points.push(joint);
      if(depth<2&&r()<(depth===0?.154:.079)){
        line(joint,dir+(r()>.5?1:-1)*(.47+.72*r()),len*(.06+r()*.28),w*.55,depth+1);
      }
      if((j%5===0||j===count)&&points.length>1){
        draw(points,w*(1.17-.68*j/count),depth?.8:1);points=[joint];
      }
    }
  };
  line(start,angle,length,width,0);
}

const stresses=[
  [.20,.996,.809,-2.21,498,1.68],
  [.33,.049,.988,-.73,375,2.05],
  [.49,.341,.009,1.24,228,1.89],
  [.60,.873,.998,-2.13,649,2.41],
  [.71,.009,.647,-.45,393,2.03],
  [.77,.827,.008,2.62,584,2.28],
  [.89,.149,.018,.76,494,2.48],
  [.93,.473,.992,-1.19,687,2.31]
];
export function wingTexture(){
  const {texture,c}=atlas(512,512);
  blank(c);star(c,256,256,.91,551072);
  return texture;
}
function strikes(p,t){
  const hits=(p.shards||[]).filter(a=>a.time==null||a.time<=t).slice(-9);
  if(!hits.length&&p.glass>.045) {
    const sign=p.hitX<0?-1:1;
    hits.push({x:.671*sign,y:1.155,power:.21,time:p.lastHit>0?p.lastHit:0});
  }
  return hits.map(a=>{
    const [u,v]=windshieldUV(a.x,a.y);
    return {u,v,power:clamp(a.power||.29,.08,1),time:a.time||0};
  });
}
export function impactField() {
  const {texture,c}=atlas();
  let previous='';
  const last=new T.Vector4(.5,.5,-1,0),point=V();
  blank(c);
  function update(p,t){
    const list=strikes(p,t);
    const stage=stresses.reduce((n,a)=>n+Number((p.glass||0)>=a[0]),0);
    const key=stage+'/'+list.map(a=>[a.u.toFixed(3),a.v.toFixed(3),a.power.toFixed(2),a.time.toFixed(2)]).join('/');
    if(previous!==key) {
      blank(c);
      list.forEach(({u,v,power})=>star(c,W*u,H*(1-v),power,928+Math.round(u*3401+v*917)));
      for(let i=0;i<stage;i++){
        const [,u,v,a,length,width]=stresses[i];
        edgeCrack(c,u,v,a,length,width,2846+139*i);
        if(i%2===1)star(c,W*u,H*v,.18+i*.067,1782+383*i);
      }
      if(list.length){
        const a=list[list.length-1];
        last.set(a.u,a.v,a.time,a.power);
        point.set(...windshield(a.u,a.v));
      }else last.set(.5,.5,-1,0);
      previous=key;texture.needsUpdate=true;
    }
    return list.length;
  }
  return {texture,update,last,point};
}

// A small, bounded read of the opaque buffer behind the latest wound. Sampling
// an attached render target directly would create a WebGL feedback loop.
export function refractionTile() {
  const texture=new T.FramebufferTexture(320,240);
  texture.minFilter=texture.magFilter=T.LinearFilter;
  const dimensions=new T.Vector2(),start=new T.Vector2(),screen=V();
  const rect=new T.Vector4(0,0,0,0);
  const info={copies:0,mode:'none'};
  function copy(renderer,camera,object,localPoint,quality){
    rect.set(0,0,0,0);info.mode='off';
    const current=renderer.getRenderTarget();
    if(quality===0||current?.textures?.length>1)return;
    if(current)dimensions.set(current.width,current.height);else renderer.getDrawingBufferSize(dimensions);
    const {x:w,y:h}=dimensions;
    if(w<320||h<240)return;
    screen.copy(localPoint).applyMatrix4(object.matrixWorld).project(camera);
    if(screen.z<0||screen.z>1||Math.abs(screen.x)>1.19||Math.abs(screen.y)>1.21)return;
    const type=current?.texture?.type||T.UnsignedByteType;
    if(type!==T.UnsignedByteType&&type!==T.HalfFloatType&&type!==T.FloatType)return;
    if(texture.type!==type){texture.dispose();texture.type=type;texture.needsUpdate=true;}
    const x=clamp(Math.floor(w*(screen.x*.5+.5))-160,0,w-320);
    const y=clamp(Math.floor(h*(screen.y*.5+.5))-120,0,h-240);
    start.set(x,y);
    if(current?.samples>0){
      // r180 normally resolves MSAA at the end of the whole frame. Resolve
      // only the impact rectangle while the road is still visible, then
      // restore both bindings before Three draws the transparent windscreen.
      const props=renderer.properties.get(current);
      const source=props?.__webglMultisampledFramebuffer;
      const resolved=props?.__webglFramebuffer;
      if(!source||!resolved||Array.isArray(resolved))return;
      const gl=renderer.getContext(),state=renderer.state;
      try{
        state.bindFramebuffer(gl.READ_FRAMEBUFFER,source);
        state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,resolved);
        gl.blitFramebuffer(x,y,x+320,y+240,x,y,x+320,y+240,gl.COLOR_BUFFER_BIT,gl.NEAREST);
        state.bindFramebuffer(gl.READ_FRAMEBUFFER,resolved);
        renderer.copyFramebufferToTexture(texture,start);
        info.mode='msaa';
      }finally{
        state.bindFramebuffer(gl.READ_FRAMEBUFFER,source);
        state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,source);
      }
    }else{
      renderer.copyFramebufferToTexture(texture,start);
      info.mode='single';
    }
    info.copies++;
    rect.set(x,y,1/320,1/240);
  }
  return {texture,rect,copy,info};
}
