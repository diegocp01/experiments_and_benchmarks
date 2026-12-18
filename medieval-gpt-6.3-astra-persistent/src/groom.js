import {M} from './mesh.js';
import {sin,cos,abs,max,min,PI,TAU,unit,cross,sub,add,mul,lerp3,random,tint,mix,smooth,clamp} from './math.js';

// Ribbon width and the depth of the part vary independently. A few coarse
// bands establish volume, short tufts cover the bands and single hairs
// carry the silhouette past the main mass of the hair.
export function strand(g,curve,axis,width,colour,seed,n=10,zone=M.wisp){
 if(g.groomRibbons)g.groomRibbons.push({first:g.indices.length,vertex:g.count,n,width,seed});
 // Carry the root's speech motion on each strand. Three quantized
 // millimetre offsets use the integer part of the strand coordinate.
 let step=0;
 if(g.jaw){
  const start=curve(0),hit=g.jaw(...start);
  if(hit){
   const normal=unit([start[0],0,start[2]-.024]);
   const offset=sub(sub(hit.point,mul(normal,.00138)),start);
   const free=curve;
   curve=t=>add(free(t),mul(offset,1.-smooth(0.,.48,t)));
   const [x,y,z]=hit.shift.map(k=>Math.round(k*1000));
   step=2*(1+clamp(x+3,0,7)+8*clamp(y+21,0,31)+256*clamp(z+12,0,15));
  }
 }
 let last=curve(0),p=last;
 const root=.742+.201*cos(seed*31);
 const shift=.249*cos(seed*21.934);
 // The integer part identifies the tuft and its physical width. Leave a
 // small guard interval at either end so the same id survives interpolation.
 const card=Math.round(Math.log2(1.+width*2900)*4)*64+(seed*17+7)%61;
 for(let i=0;i<=n;i++){
  const t=i/n,next=i<n?curve((i+1)/n):p;
  const down=unit(sub(next,last));
  const right=unit(cross(down,typeof axis==='function'?axis(t):axis));
  const out=unit(cross(right,down));
  const growth=step?.074+.926*smooth(-.043,.364,t):1.;
  const w=width*(root+.281*sin(4.031*t))*(1.-.967*Math.pow(t,3.5))*growth;
  for(let s of [-1,1]){
   const N=unit(add(out,mul(right,shift+s*.394)));
   const lock=add(p,mul(right,w*s));
   if(g.boundHair){
    const r=Math.hypot(lock[0]/.097,(lock[2]+.019)/.131);
    const f=mix(1,Math.min(1.,1./r),smooth(.044,.115,lock[1]));
    lock[0]*=f;lock[2]=f*(lock[2]+.019)-.019;
   }
   if(g.crownBand&&lock[1]>.142){
    const r=Math.hypot(lock[0]/.113,(lock[2]+.009)/.134);
    const f=mix(1.,Math.min(1.,1./r),smooth(.143,.187,lock[1]));
    lock[0]*=f;lock[2]=f*(lock[2]+.009)-.009;
   }
   const id=g.vertex(lock,N,[card+.5+.487*s,t+step],colour,zone);
   if(i&&s===1)g.indices.push(id-3,id-2,id,id-3,id,id-1);
  }
  last=p;p=next;
 }
}

function skull(g,colour,high,long){
 const p=(a,t)=>{
  const fall=smooth(.306,1.66,abs(a-PI));
  const line=high?.213:.222;
  const cut=mix(long?-.037:.031,line,fall)+.006*sin(7*a)+.005*sin(17*a+.457);
  const h=mix(.294,cut,t);
  const rad=Math.sqrt(max(.00003,1.-((max(h,.127)-.148)/.146)**2));
  const taper=1-.099*fall*smooth(.73,1.,t);
  return [sin(a)*(.104+.012*t)*rad*taper,h,cos(a)*(.147+.003*t)*rad*taper-.012-.018*t];
 };
 const rows=12,n=56;
 for(let i=0;i<=n;i++)for(let j=0;j<=rows;j++){
  const a=TAU*i/n,t=j/rows;
  const P=p(a,t);
  const N=unit([P[0],max(0,P[1]-.147),P[2]+.023]);
  let k=g.vertex(P,N,[i/n*.87,.283-P[1]],colour,M.fur);
  if(j&&i)g.indices.push(k-rows-2,k,k-1,k-rows-2,k-rows-1,k);
 }
}

export function groom(g,actor,portrait){
 const {role}=actor,king=role==='king',old=role==='bishop',monk=role==='monk';
 const woman=['villager','maid','cook'].includes(role);
 const captive=actor.style==='plead';
 const asleep=role==='page'&&actor.style==='sleep';
 const portraitCut=captive||asleep||role==='monk'||role==='minstrel'||role==='runner'&&actor.lamp||actor.style==='tend'||role==='smith'||
  role==='porter'&&!actor.treads;
 const full=captive||asleep;
 const long=king||role==='minstrel'||role==='noble';
 const headwear=long||old||monk||woman;
 const r=random(2302+actor.id*21717);
 const silver=king?.217:role==='noble'?.131:role==='smith'?.067:monk?.294:.012;
 function tinting(k,grey=0,mode=2){
  if(grey&&r()<grey){g.mark(2);return tint(old?0x8d8176:0x978575,r(.617,1))}
  g.mark(2,mode);return tint(0xffffff,k);
 }
 // The nape and the sides start below the top of a fitted headdress.
 g.mark(2,2);
 if(!woman)skull(g,0xb3b1ad,headwear,long);
 else {
  g.ball(0,.151,-.071,.098,.129,.095,0xdacdbc,M.fur,16,12);
  g.ball(0,.219,-.005,.095,.065,.113,0xc6bdb1,M.fur,15,9);
 }
 if(portraitCut&&portrait?.jaw)g.jaw=portrait.jaw(actor,true);
 const degrees=woman?1.14:long?.792:king?.862:.927;
 g.crownBand=king||role==='noble'||monk;
 g.boundHair=woman;
 const lower=long?-.019:monk?.071:woman?.06:.036;
 for(let j=0;j<3;j++){
  const count=woman?[16,49,101][j]:portraitCut?[75,full?271:155,full?1391:576][j]:[62,175,king?837:long?362:191][j];
  for(let i=0;i<count;i++){
   const side=i%2?-1:1;
   const q=woman?1.+r(-.29,.39):mix(degrees,PI,(i+r(-.42,.42))/count);
   const a=side*q;
   const phase=4.39*a+.15*sin(27.432*a)+r(-.67,.667);
   const stop=lower+r(-.033,.037)+.026*cos(a)+(woman?r(-.047,.031):0.)-j*.002;
   const wave=r(.57,1.32),reach=r(.84,1.21);
   const width=woman?[.0049,.00126,.00041][j]:portraitCut?[.00567,.00132,.000272][j]:[.0143,.00356,.000595][j];
   const w=width*r(.433,1.33);
   const of=j*.005+r(-.008,.013);
   const flake=r(-1.,1.);
   const swing=u=>a+side*(.088*sin(7.54*u+phase)*wave+.067*sin(13.1*u+phase)+.04*flake*u+.171*u*u);
   const rootY=woman?.168+.018*cos(a):portraitCut?.231+r(-.019,.021):.255+r(-.015,.017);
   strand(g,t=>{
    const b=swing(t);
    const diameter=(woman?.084:portraitCut?.073:.079)+((woman?.029:.038)+.007*wave)*sin(t*2.49+.27)+of;
    const radius=diameter+.005*wave*cos(11.47*t+phase)+.008*t*t*flake;
    return [Math.sin(b)*radius,mix(rootY,stop,t),Math.cos(b)*(radius+.029)-.012-.027*t*t*reach];
   },t=>[sin(swing(t)),.297*(1.-t),cos(swing(t))],w,
   tinting(r(.672,1),j?silver:0),1+i+j*117,portraitCut?17:long||woman?13:9);
  }
 }
 if(headwear&&!woman&&!monk&&role!=='noble'){
  for(let i=0;i<126;i++){
   const a=r(-.934,.934),d=.155*Math.sign(a);
   const rise=.201+.009*sin(7*a)+r(king?-.001:-.006,.009);
   const radius=.145+r(-.005,.004);
   const width=i<29?.0056:r(.00042,.00122);
   strand(g,t=>{
    const q=a+t*d+.021*sin(t*8.38+i*2.366);
    const h=rise+.045*t+.017*sin(PI*t);
    const rad=radius-.022*t+.006*sin(PI*t);
    return [(rad-.036)*sin(q),h,rad*cos(q)-.022];
   },[sin(a),.36,cos(a)],width,tinting(r(.596,.951),silver),i,6);
  }
 }
 if(!headwear){
  // Roots follow the whole hairline. Travel over the scalp in a local
  // meridian, with a small lateral drift from the side part and a few
  // loose curls at the back. Straight chords would cut through the skull.
  const part=role==='smith'?-.41:.37*cos(actor.id*17.344);
  for(let i=0;i<(portraitCut?full?1173:683:365);i++){
   const layer=i<78?0:i<(portraitCut?293:214)?1:2;
   const a=r(-1.708,1.754),s=Math.sign(a-part);
   const phi=(portraitCut?1.158:1.083)+.168*a*a+.037*cos(7.71*a)+r(-.086,.036);
   const roll=(2.23-.413*abs(a))+r(-.396,.684);
   const sweep=portraitCut?s*r(-.064,.128):s*r(.051,.174);
   const amp=r(.0011,.0052),seed=7*a+r(-.36,.36);
   const raise=layer*.0037+r(-.0032,.0024);
   const wave=r(.567,1.86),loose=r(.002,.018);
   const x=sin(phi)*sin(a),y=cos(phi),z=sin(phi)*cos(a);
   const normal=t=>{
    const k=roll*t,stroke=sin(PI*t);
    const drift=sweep*stroke+.028*sin(10.43*t+seed)*stroke+loose*6.*t*t*s;
    return unit([x+drift,y*cos(k)+z*sin(k)+.021*stroke*sin(k*2.28+seed),z*cos(k)-y*sin(k)]);
   };
   const width=r(.69,1.37)*(portraitCut?[.0048,.00147,.000289]:[.0088,.00321,.000673])[layer];
   strand(g,t=>{
    const [u,v,w]=normal(t);
    const bulge=sin(PI*t);
    const off=.0041+raise+.005*bulge+amp*sin(11*t+seed)+.013*loose*wave*sin(27*t);
    const tip=smooth(.78,1,t);
    return [u*(.112+off)+.003*bulge*sin(19.1*t+seed),
     .146+v*(.15+off)-.045*tip,
     -.014+w*(.149+off)-.015*t*t+tip*loose*sin(21*t+seed)];
   },normal,width,tinting(r(.567,.993),layer?silver:0),i+61,portraitCut?21:15);
  }
  // Short roots curve down towards the widow's peak and are combed back
  // around the two temples. A few hang slightly over the forehead.
  const edge=random(actor.id*233+27612);
  for(let i=0;i<(portraitCut?full?897:541:215);i++){
   const a=edge(-1.186,1.186),s=Math.sign(a-part);
   const y0=(asleep?.199:.194)+.012*sin(3.14*Math.abs(a))+.006*sin(11.23*a)+edge(-.007,.005);
   const falloff=smooth(.824,1.243,abs(a));
   const x0=.108*sin(a),z0=.137*cos(a)-.025;
   const h=portraitCut?edge(.034,.073):edge(.027,.071),swing=s*(portraitCut?edge(.012,.038):edge(.004,.019)),curl=edge(0,TAU);
   const colour=tint(0xffffff,edge(.429,.967));
   g.mark(2,2);
   strand(g,t=>{
    const x=x0+swing*t+.0024*sin(curl+6*t);
    const y=y0+t*h-(portraitCut?.034:0)*falloff;
    const z=z0+.008*sin(3.67*t)-t*t*.017-.018*t*Math.abs(a)+.0015*sin(8*t+curl);
    return [x,y,z];
   },[sin(a),.159,cos(a)],portraitCut?edge(.000088,.000538):edge(.000218,.00107),colour,i+177,portraitCut?11:6);
  }
  if(portraitCut){
   // Wind has freed some short filaments. Keep their first tangent
   // close to the skull, then let the curl hang forward over the part.
   const knots=full?10:6;
   for(let j=0;j<knots;j++){
    const u=j===0?part:edge(-1.156,1.141),side=u<part?-1:1;
    const fall=smooth(.23,1.315,abs(u));
    const length=(asleep?.052:captive?.076:.045)*edge(.312,1.15);
    const slope=(.062+.117*fall)*side;
    const rise=edge(.001,.018),phase=edge(.2,TAU);
    const depth=edge(.004,.011);
    const count=full?34:23;
    for(let k=0;k<count;k++){
     const a=u+edge(-.088,.088);
     const s=slope+edge(-.114,.081),roll=phase+edge(-.769,.769);
     const drop=length*edge(.613,1.183),h=.208+edge(-.0068,.0114)-fall*.019;
     const height=rise+edge(-.003,.002),curl=edge(.002,.008);
     const root=[.089*sin(a),h,.121*cos(a)-.011];
     const outer=g.jaw?.(...root);
     if(!outer)continue;
     const P=outer.point;
     g.mark(2,2);
     strand(g,t=>{
      const f=Math.sin(t*PI),w=(1.-cos(PI*t))*.5;
      const drift=s*(w+.239*f)+.074*t*sin(4.21*t+roll);
      const r=depth*f+t*(.067*drop+.008)+curl*f*sin(7.*t+roll);
      const d=h+height*sin(4.03*t)-drop*w;
      // Follow the frontal bone out as it approaches the brow.
      const bridge=(1.-fall)*(.48-.16*abs(u))*Math.max(h-d,0);
      return [P[0]+.094*drift*cos(a)+sin(a)*r,d,
       P[2]+cos(a)*r-.109*drift*sin(a)+bridge];
     },[sin(a),.23,cos(a)],edge(.000109,.00031),tint(0xffffff,edge(.418,.884)),j*count+k+81,13);
    }
   }
  }
  // A broken, finer edge hanging on the temples.
  for(let i=0;i<87;i++){
   const s=i%2?-1:1,phase=r(0,5.),a=r(.86,1.6)*s,l=r(.046,.108);
   const X=.111*sin(a),Y=.238+r(-.025,.016),Z=.123*cos(a)-.016;
   strand(g,t=>[X+s*(.013*sin(2.39*t)+.008*sin(7.73*t+phase)),
    Y-l*t,Z+.006*sin(7*t+phase)+.016*sin(t*3.64)-.008*t],
    [s,.237,.55],r(.00021,.00108),tinting(r(.539,.974),silver),i+1,9);
  }
 }
 delete g.jaw;
 g.crownBand=false;g.boundHair=false;
 if(!['noble','smith','king','prisoner','bishop','groom','monk','porter'].includes(role))return;
 const bottom=king?-.047:old?-.07:role==='smith'?.008:role==='noble'?-.012:monk?-.035:.004;
 const grey=king?.261:old?.194:captive?.112:silver;
 if((king||captive)&&portrait?.jaw)g.jaw=portrait.jaw(actor);
 // Set follicles on the lower lip and along the actual jaw. The end of
 // the beard is narrower than its root and split into irregular curls.
 for(let layer=0;layer<3;layer++){
  const count=captive?[121,341,1673][layer]:[103,206,king?1731:old?468:259][layer];
  for(let i=0;i<count;i++){
   const s=i%2?1:-1,u=(i+r(.064,.873))/count,root=layer===0?.0026:0;
   const a=u*1.503,x=.0881*sin(a);
   const y=mix(.041,.101,Math.pow(u,2.073))-.002*sin(PI*u)+r(-.013,.005);
   const z=.024+.104*cos(a);
   const baseY=y+root+.005*layer;
   // Keep the large wave coherent within a lock while the tips
   // fan out and curl back with different lengths along either jaw.
   const part=cos(24.53*u+s*2.1)+.46*cos(49.303*u-s*1.634);
   const cut=.0061*part+.0042*sin(7.862*u+s*.431)+.0037*u*s;
   const end=mix(bottom,.043,Math.pow(u,2.014))+r(-.014,.012)+cut-
    (king?.012:0.)*(1.-u)*cos(11.33*u+s*.426);
   const lateral=r(-1.,1.),round=r(.71,1.14);
   const amp=[.0158,.0196,.0244][layer]*round+smooth(.56,.8,u)*.007;
   const width=r(.62,1.44)*(captive?[.00413,.00128,.00028]:king?[.00626,.00178,.000267]:[.00626,.00217,.000467])[layer];
   const shimmy=22.513*u+4*s+r(-1.267,1.);
   const pitch=10.47+3.773*part+r(-2.22,2.7);
   const turn=r(-1,1)*.0076;
   const greyBand=king?grey*(1.198+.618*sin(12.43*u+s*.318)+.24*cos(3.31*shimmy)):grey;
   const out=[sin(a)*s,-.184,cos(a)];
   const hue=tinting(r(.66,1.),layer===2?greyBand:layer===1?greyBand*.46:0);
   strand(g,t=>{
    const curl=.004*sin(pitch*t+shimmy)*t+.0019*cos(23*t+shimmy)
      +t*t*(.0051*part+turn*sin(t*8.87+shimmy));
    const rise=amp*sin(2.33*t)-.002*(1.-t)+curl+.00281*lateral+.0029*sin(6.49*t+2.04*shimmy)*t*t;
    const X=x*(1.-.343*t*t)+rise*sin(a)+(.00291*sin(t*pitch+shimmy)+lateral*.011*t+turn*t*t);
    const Z=z+rise*cos(a)-.021*t*t+.027*u*t+.016*sin(a)*t+.0031*t*cos(shimmy*1.76+t*pitch);
    return [s*X,mix(baseY,end,t)+turn*t*sin(t*pitch+shimmy),Z];
   },out,width,hue,1+(i%143),king||captive?14:10);
  }
 }
 // Short, vertical hairs below the nostrils turn into a longer outward
 // sweep near the corners of the mouth. Stagger the edge of the part
 // so the two sides interleave as the upper lip moves.
 for(let side of [-1,1])for(let i=0;i<(king||captive?273:149);i++){
  const layers=i<14?0:i<52?1:2;
  const f=r(),start=-.00043+.02463*f,end=.0106+.0554*f+r(-.007,.011);
  const y=.0789+.0026*sin(PI*f)+r(-.003,.0034)+.00096*side;
  const d=r(.007,.017),wave=r(-.0035,.0035);
  const length=r(.0064,.0147)+smooth(.097,.674,f)*r(.014,.026);
  const band=10.63*f+side*2.37+r(-1.7,1.2);
  const curl=r(.0003,.00337);
  const color=tinting(r(.663,.994),layers===2?.66*grey:0);
  strand(g,t=>{
   const x=mix(start,end,t)+(.0031+.006*f)*sin(PI*t)+curl*sin(band+7.26*t);
   const h=y+.0032*sin(PI*t)*f-t*length-.005*f*t+wave*t+curl*t*sin(8.63*t+band);
   const z=.136-8.46*x*x+d*sin(1.976*t)+.0039*f*t+wave;
   return [side*x,h,z+curl*t*cos(band+7.63*t)];
    },[.36*side,-.11,1.],[.00333,.00112,.000201][layers]*r(.49,1.44),color,i+1,king?12:9);
 }
 delete g.jaw;
}


// The older sentry keeps his beard short enough to fit inside the mail.
// Grey whiskers concentrate on the chin, at the lip and by the straps.
export function cropped(g,actor,portrait){
 const surface=portrait.jaw?.(actor);
 if(!surface)return;
 const r=random(43741+actor.id),brown=0x38251e;
 g.mark(2);g.jaw=surface;
 for(let j=0;j<3448;j++){
  const lip=j>2710,s=j%2?1:-1,f=r(),a=(lip?.266:1.157)*f;
  const h=lip?.0767+.00107*sin(f*PI)-.0047*f*f+r(-.00143,.00149):
      mix(.042,.092,Math.pow(f,1.75))-r()*(.028+.011*f)-.013*sin(PI*f);
  const normal=[s*sin(a),-.086,cos(a)];
  const root=surface(.088*normal[0],h,.024+.104*normal[2]);
  if(!root)continue;
  const salt=lip?.076+.147*f:.091+.245*cos(4.19*f+.097*s)**4;
  const pale=r()<salt;
  const colour=tint(pale?r()>.6?0x998b76:0x765f50:brown,r(.52,1.21));
  const w=r(.000083,.000238)*(j%9===0?3.48:1.);
  const d=lip?r(.005,.011)+.006*f:r(.003,.015)*(.81+.383*cos(2.616*f));
  const lift=r(.00285,.00623)+(lip?.00221:0);
  const wave=r(-.0017,.0017),sweep=s*(lip?(.006*f+r(-.0017,.0021)):r(-.0032,.0023));
  const curve=t=>{
   const lateral=t*(sweep+wave*sin(7.23*t+17.*f));
   return [root.point[0]+lateral+t*lift*normal[0],
           root.point[1]-d*t+wave*t*t,
           root.point[2]+lift*normal[2]*sin(1.773*t)-lateral*s*sin(a)*.46];
  };
  strand(g,curve,normal,w,colour,j+13,4);
 }
 delete g.jaw;
}
