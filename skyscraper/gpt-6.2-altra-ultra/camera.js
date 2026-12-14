import * as THREE from './vendor/three.module.js';
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));

export function createView(canvas) {
  const camera=new THREE.OrthographicCamera(-20,20,20,-20,.1,280);
  let bearing=.68, elevation=.49, zoom=1, auto=true, idleUntil=0;
  let previousT=-1, framingTop=0, framingWidth=31, framingDepth=5.8;
  const pointers=new Map();
  const interact=()=>{idleUntil=performance.now()+3500;};
  const measurements=()=>{
    const [a,b]=[...pointers.values()];
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,gap:Math.hypot(a.x-b.x,a.y-b.y)}:{...a,gap:0};
  };
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    canvas.classList.add('drag');interact();
  });
  canvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    const before=measurements();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const after=measurements();
    bearing-=(after.x-before.x)*.007;
    elevation=clamp(elevation+(after.y-before.y)*.004,.13,1.13);
    if(before.gap>1&&after.gap>1)zoom=clamp(zoom*after.gap/before.gap,.65,3.4);
    interact();
  });
  const end=e=>{if(!pointers.delete(e.pointerId))return;if(!pointers.size)canvas.classList.remove('drag');interact();};
  ['pointerup','pointercancel','lostpointercapture'].forEach(k=>canvas.addEventListener(k,end));
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();const scale=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;
    zoom=clamp(zoom*Math.exp(-clamp(e.deltaY*scale,-350,350)*.0015),.65,3.4);interact();
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    switch(e.key){
      case 'ArrowLeft':bearing-=.1;break;case 'ArrowRight':bearing+=.1;break;
      case 'ArrowUp':elevation=clamp(elevation+.065,.13,1.13);break;
      case 'ArrowDown':elevation=clamp(elevation-.065,.13,1.13);break;
      case '+':case '=':zoom=clamp(zoom*1.12,.65,3.4);break;
      case '-':zoom=clamp(zoom/1.12,.65,3.4);break;default:return;
    }
    e.preventDefault();interact();
  });
  return {camera,toggleAuto(){auto=!auto;idleUntil=0;return auto;},update(dt,t,high,cranes){
    const sinceInput=performance.now()-idleUntil;
    if(auto&&pointers.size===0&&sinceInput>0)bearing+=dt*.049*clamp(sinceInput/900,0,1);
    const blend=(previousT<0||Math.abs(t-previousT)>.045)?1:1-Math.exp(-dt*5.3);
    framingTop+=(high-framingTop)*blend;
    framingWidth+=((cranes?37:31)-framingWidth)*blend;
    framingDepth+=((cranes?9:5.8)-framingDepth)*blend;
    previousT=t;
    const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/h;
    const sn=Math.sin(bearing),cs=Math.cos(bearing),se=Math.sin(elevation),ce=Math.cos(elevation);
    const baseProj=11.5*Math.abs(sn)+9.5*Math.abs(cs);
    const low=-4.85*ce-baseProj*se;
    const upper=Math.max(baseProj*se,framingTop*ce+framingDepth*se);
    const mobile=w<700&&w<h;
    const availH=mobile?Math.max(.49,1-160/h):.90;
    const physicalWidth=framingWidth;
    const viewHeight=Math.max((upper-low)/availH,physicalWidth/(aspect*(mobile?.91:.81)))/zoom;
    const center=(upper+low)/2;
    const padY=mobile?-20/h:0;
    const y=center/ce-padY*viewHeight/ce;
    const rightBias=mobile?0:.035;
    const cx=-cs*viewHeight*aspect*rightBias,cz=sn*viewHeight*aspect*rightBias;
    camera.position.set(cx+sn*ce*100,y+se*100,cz+cs*ce*100);
    camera.lookAt(cx,y,cz);
    camera.left=-viewHeight*aspect/2;camera.right=-camera.left;
    camera.top=viewHeight/2;camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
  }};
}
