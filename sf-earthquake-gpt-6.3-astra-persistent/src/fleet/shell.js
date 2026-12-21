import {tailShape,rearLevels} from './rear.js';
import {noseProfile,noseLevels} from './front.js';
import {sideWindow} from './tempered.js';
import {playerSheet,frontGlass,cowl} from './player.js';
import { PI,TAU,S,J,clamp,mix,lerp3,seq,smooth,add,mul,sub,cross,unit,paint,black,rubber,graphite,steel,shadow,alum,tire,glass,darkGlass,red,rear,head,signal,running,inset } from './form.js';

// The sill, belt and DLO (window opening) are shared curves. Body, glass,
// door gaps and trim are sampled from the same curves at every detail level.
export function proportions(c,kind,style=0){
  const van=kind==='van',pickup=kind==='pickup',suv=kind==='suv',sedan=kind==='sedan',old=style===2;
  const W=c.w*.5,L=c.l*.5,H=c.h,bed=pickup,tall=van||pickup,full=style===0,player=suv&&style===3;
  const arch=c.r+(pickup?.098:suv?.075:.056),sill=pickup?.277:suv?.23:van?.24:.169;
  const beltH=sedan?.942:suv?1.109:pickup?1.217:1.236;
  const end=van?.17:tall?.175:.228;
  const Z=L-end;
  const [a,b,at,bt,roofW]=sedan?
    (old?[-1.087,1.446,-.469,.803,.798]:full?[-1.263,1.791,-.341,.754,.754]:[-1.185,1.573,-.389,.799,.762]):
    suv?(old?[-1.296,2.192,-.619,1.887,.824]:full?[-1.369,2.128,-.461,1.377,.764]:player?[-1.0114,2.098,-.496,1.644,.77/W]:[-1.348,2.15,-.493,1.722,.783]):
    pickup?[-1.322,1.205,-.687,1.14,.835]:
    [-2.172,Z,-1.549,Z,.919];
  const belt=z=>beltH+(van?.006:tall?.017:sedan?.053:.058)*(z/L)
    -(van?.138:tall?.052:sedan?.152:player?.158:.128)*smooth(-1.06,-Z,-1*Math.abs(Math.min(0,z)))
    -(player?.043:0)*smooth(-.064,-1.005,z)
    +(sedan?.068:suv?.042:0)*smooth(.98,Z,z);
  const flare=z=>Math.max(0,1-Math.abs(Math.abs(z)-c.base/2)/(.53+arch));
  const width=(z,u)=>{
    const taper=(van?.029:tall?.036:.049)*Math.pow(Math.abs(z/Z),4);
    const f=flare(z);
    const body=(van?.019:.033)*f*f+(tall?.967:.966)-taper;
    const shoulder= .018*Math.min(1,u*1.33) - .05*Math.pow(clamp((u-.84)/.16),1.5)
      - (tall?.088:.096)*Math.pow(clamp((.30-u)/.30),2)
      - .009*Math.pow(clamp(1-Math.abs(u-.748)/.048),2)*(1-f);
    // Two shallow swages run through the doors beneath the beltline.
    // Unlike the wheel opening, these creases do not follow the arch.
    const centre=1-smooth(.96,Z,Math.abs(z));
    const line=.684+.024*z;
    const bow=(.004+.005*Math.cos(1.78*z))*smooth(.318,.741,u)*(1-smooth(.806,1,u));
    const swage=.0043*Math.exp(-((u-line)**2)*683);
    return W*(body+shoulder+(tall?0:centre*(bow-swage)));
  };
  const side=(s,z,u,depth=0)=>[s*(width(z,u)+depth),mix(sill,belt(z),u),z];
  const panel=(s,u,v,depth=0)=>{
    const z=mix(mix(a,b,u), mix(at,bt,u),v)+(tall?.016:.073)*(u*2-1)*Math.sin(v*PI);
    const y0=belt(z), fall=(van?.026:pickup?.075:.147)*(u-.48)**2+(tall?.0:full?.078:.038)*u**4;
    const y=mix(y0,H-(van?.063:.07)-fall,v);
    const x=mix(width(z,1),roofW*W,v)+Math.sin(v*PI)*(tall?.026:.039);
    const q=[s*(x+depth),y,z];
    if(player&&u<.312){
      const start=frontGlass(s,v);
      start[0]+=s*depth;
      return lerp3(start,q,smooth(0,.312,u));
    }
    return q;
  };
  const windshield=(s,u,v,depth=0)=>{
    if(s<0&&player)return frontGlass(u,v,depth);
    const sp=panel(1,s===1?1:0,v);
    const c=1-u*u,curve=mix(tall?.061:.132,tall?.045:.09,v);
    return [u*sp[0],sp[1]+c*mix(.026,.064,v),sp[2]+s*(c*curve+depth)];
  };
  const roof=(u,v,depth=0)=>{
    const a=windshield(-1,u,1),b=windshield(1,u,1);
    return [u*roofW*W,panel(1,v,1)[1]+.064*(1-u*u)+depth,mix(a[2],b[2],v)];
  };
  const params={suv,sedan,width,Z,L,end,belt,sill,style,van,pickup};
  const sheet=player?playerSheet(params):null;
  const endShape=tailShape(params),frontShape=noseProfile(params);
  const face=(s,u,v,depth=0)=>{
    if(s<0){
      const q=frontShape(u,v,depth);
      if(sheet&&v>.712){
        const edge=sheet.bonnet(u,0),t=smooth(.712,1,v);
        q[1]+=(edge[1]-frontShape(u,1)[1])*t;
        q[2]=mix(q[2],edge[2]-depth,t);
      }
      return q;
    }
    if(s>0&&!tall)return endShape(u,v,depth);
    const abs=Math.abs(u);
    const chamfer=end*(.34*u*u+.66*Math.pow(abs,8));
    const bevel=(1-abs**4)*(
      .025+ .094*clamp(1-v*4)**2+ (s<0?.036:.029)*clamp((v-.83)/.17)**2
        -.024*clamp(1-Math.abs(v-.22)*12)
        + (s>0?.028:.013)*smooth(.34,.405,v)
    );
    return [u*width(s*Z,v),mix(sill,belt(s*Z),v)+.023*v*v*(1-u*u),s*(L-chamfer-bevel+depth)];
  };
  return {...c,van,pickup,suv,sedan,old,kind,style,W,L,H,arch,sill,end,Z,a,b,at,bt,belt,width,side,panel,windshield,roof,face,sheet};
}

export function shell(g,p){
  const {W,L,H,Z,base,r,arch,sill,end,width,belt,side,face,panel,roof,windshield,a,b,at,bt,van,pickup,sedan,suv,old}=p;
  const h=g.hi,m=g.medium;
  const sample=h?[0,.075,.155,.246,.355,.47,.591,.649,.682,.704,.729,.749,.778,.834,.879,.928,.973,1]:
    m?[0,.235,.74,.856,1]:[0,.66,1];
  const axle=base/2;
  const arcN=h?14:m?8:2;
  const zList=[-Z,-axle-arch-.003,...seq(arcN,u=>-axle-Math.cos(PI*u)*arch),-axle+arch+.003,
    ...(h?seq(12,u=>mix(-axle+arch+.036,axle-arch-.036,u)):[0]),
    axle-arch-.003,...seq(arcN,u=>axle-Math.cos(PI*u)*arch),axle+arch+.003,Z].sort((a,b)=>a-b);
  const xs=h?[-1,-.982,-.931,-.841,-.722,-.552,-.301,0,.301,.552,.722,.841,.931,.982,1]:
    m?[-1,-.925,-.737,0,.737,.925,1]:[-1,-.76,.76,1];
  for(const s of [-1,1]){
    const sidePoint=(u,z)=>{
      const d=Math.abs(z)-axle;
      let bottom=Math.abs(d)<=arch+1e-6?r+Math.sqrt(Math.max(0,arch*arch-d*d)):sill;
      const v=(bottom-sill)/(belt(z)-sill);
      const join=Math.max(.643,v+.094);
      return side(s,z,h?(u>=join?u:mix(v,join,u/join)):mix(v,1,u));
    };
    const first=g.p.length/3;
    g.patch(sample,zList,paint,sidePoint,s<0);
    if(h){
      // A row of vertices rises over the wheel opening. Normals follow
      // the uncut body panel so reflected trim stays continuous at its ends.
      let i=first;
      for(const z of zList)for(let j=0;j<sample.length;j++,i++){
        const u=(g.p[3*i+1]-sill)/(belt(z)-sill);
        const du=sub(side(s,z,u+.003),side(s,z,u-.003));
        const dz=sub(side(s,z+.002,u),side(s,z-.002,u));
        g.normals.push(i,...unit(s>0?cross(du,dz):cross(dz,du)));
      }
    }
    if(m){
      // Arched reveals extend inward so even a fully drooped wheel cannot
      // expose an open shell. Their dark return also frames the rubber bead.
      for(const d of [-1,1]){
        const section=[d*axle-arch-.003,...seq(arcN,u=>d*axle-Math.cos(PI*u)*arch),d*axle+arch+.003];
        g.patch(1,section,shadow,(u,z)=>{
          const q=sidePoint(0,z);q[0]=mix(q[0],s*(W-.392),u);return q;
        },s>0);
        g.patch(1,section,inset,(u,z)=>[s*(W-.392),mix(sill,sidePoint(0,z)[1],u),z],s<0);
        const trim=pickup?.069:suv?.045:van?.03:.014;
        g.patch(h?3:1,section,suv||van||pickup?rubber:paint,(u,z)=>{
          const point=sidePoint(0,z);
          const outward=Math.hypot(z-d*axle,point[1]-r);
          const y=point[1]+Math.max(0,point[1]-r)*u*trim/outward;
          const zz=z+(z-d*axle)*u*trim/outward;
          const v=(y-sill)/(belt(zz)-sill);
          return [s*(width(zz,v)+.007+.012*Math.sin(u*PI)),y,zz];
        },s<0);
      }
      const sillLength=base-arch*2-.014;
      g.box([s*(W-.098),sill+.048,0],[.151,.102,sillLength],sedan?paint:rubber);
      if(h)g.tube([[s*(W-.054),sill+.112,-sillLength*.5],[s*(W-.055),sill+.112,sillLength*.5]],.008,old?steel:alum,4);
    }
    const stations=s<0?noseLevels(h,m):sedan||suv?rearLevels(h,m):sample;
    const skin=(u,v)=>face(s,u,v);
    if(m&&(s<0||sedan||suv)){
      const seam=stations.findIndex(v=>v>=(s<0?.375:.359));
      const lower=stations.slice(0,seam+1);
      g.patch(xs,lower,[S.BUMPER,0xffffff],skin,s<0);
      g.patch(xs,stations.slice(seam),s<0?[S.FASCIA,0xffffff]:paint,skin,s<0);
      if(h){
        g.patch(xs,lower,[S.BLOCK,0x141517],(u,v)=>{
          const point=face(s,u,v,s<0?-.168:-.098);point[0]*=.955;return point;
        },s<0);
      }
    }else g.patch(xs,stations,s<0?[S.FASCIA,0xffffff]:paint,skin,s<0);
    const edge=s<0?a:b, outer=s*Z;
    if(s<0||!van&&!pickup){
      // Ruled bonnet and deck lid meet curved windshield and bumper caps.
      const bonnet=s<0&&p.sheet?p.sheet.bonnet:(u,v)=>{
        const fp=face(s,u,1),wp=windshield(s,u,0);
        const z=mix(fp[2],wp[2],v);
        const sideZ=mix(outer,edge,v);
        const crease=s<0?.026*(smooth(.42,.68,Math.abs(u))-smooth(.68,.83,Math.abs(u))):.002;
        return [u*width(sideZ,1),belt(sideZ)+mix(.023,.026,v)*(1-u*u)+
          ((1-u*u)*(s<0?.032:.012)+crease)*Math.sin(v*PI),z];
      };
      if(s<0&&m){
        const rows=h?seq(p.sheet?39:24):[0,.23,.55,.85,1];
        const trim=[S.SHUT,0x191b1c],pad=[S.INSULATION,0x252628];
        // Hinged centre panel and fixed fender crowns. Each gets a return
        // underneath it so a buckled bonnet exposes a real dark edge.
        // Match the 6 cm creases in the cockpit bonnet. With only the
        // fascia stations a single triangle bridged both sides of a dent.
        const join=p.sheet?.join??.831;
        const middle=h?seq(p.sheet?56:32,u=>mix(-join,join,u)):[-join,...xs.filter(x=>Math.abs(x)<join),join];
        g.patch(middle,rows,[S.HOOD,0xffffff],bonnet,true);
        for(const k of [-1,1]){
          const curve=(u,v)=>bonnet(k*mix(join,1,u),v);
          g.patch(h?5:2,rows,paint,curve,k>0);
          if(h)g.patch(1,rows,trim,(u,v)=>{
            const q=bonnet(k*join,v);
            return [q[0],q[1]-.026*u,q[2],k*join,v];
          },k<0);
        }
        if(h){
          const lower=p.sheet?seq(34,t=>mix(-join,join,t)):middle;
          g.patch(lower,p.sheet?21:rows,pad,(u,v)=>add(bonnet(u,v),[0,-.027,0]));
          g.patch(middle,1,trim,(u,v)=>add(bonnet(u,0),[0,-.027*v,0]).concat(u,0));
          if(p.sheet)cowl(g,p.sheet);
        }
      }else g.patch(h?seq(26,t=>2*t-1):xs,h?10:m?3:1,paint,bonnet,s<0);
    }
    if(m&&s<0){
      for(const sign of [-1,1]){
        g.tube(seq(p.sheet?26:h?9:4,v=>{
          if(p.sheet)return add(p.sheet.bonnet(p.sheet.join*sign,v),[0,.001,0]);
          const u=.832*sign,fp=face(-1,u,1),wp=windshield(-1,u,0),z=mix(fp[2],wp[2],v);
          const sideZ=mix(outer,edge,v);
          return [u*width(sideZ,1),belt(sideZ)+mix(.023,.026,v)*(1-u*u)+
            ((1-u*u)*.032)*Math.sin(v*PI)+.0025,z];
        }),h?.0026:.0038,p.sheet?[S.SHUT,0x0a0c0e]:black,3);
      }
    }
    if(h){
      // Separate door perimeters, latch pockets, pull handles and lock trim.
      const family=suv&&p.style===1;
      const doorStart=Math.max(a+.108,-axle+arch+.047),split=family?.462:mix(a,b,van?.313:pickup?.504:sedan?.456:.428);
      const doorEnd=family?1.526:van?split+1.465:pickup?b-.07:axle-.139;
      const cuts=van?[doorStart,split,doorEnd]:[doorStart,split,doorEnd];
      for(const [i,z] of cuts.entries()){
        const u0=i===2&& !pickup&&!van?.145:.135;
        const doorZ=v=>i===0?z-.177*smooth(.68,1.,v)+.021*(1-v)**2:i===2&& !pickup&&!van?
          z-(arch-(family?-.082:.064))*smooth(.926,.31,v)-.026*(1-v):z+.018*(1-v);
        const seams=seq(14,v=>{
          const t=mix(u0,1,v);return side(s,doorZ(t),t,.002);
        });
        g.tube(seams,.0033,black,4);
      }
      for(const z of [split-.175,doorEnd-.205]){
        const v=.856,u=side(s,z,v),x=u[0],y=u[1];
        g.oval([x-.006*s,y,z],[.012,.035,.087],black,14,6);
        g.tube([0,.11,.32,.68,.89,1].map(t=>[x+s*(.032*Math.sin(t*PI)**.6+.006),y+.004*Math.sin(t*PI),z+(t-.5)*.203]),[.009,.016,.014,.014,.016,.008],old||pickup||family?steel:paint,7);
        g.tube([[x+.023*s,y+.012,z-.076],[x+.039*s,y+.014,z],[x+.022*s,y+.012,z+.076]],.004,steel,4);
        g.oval([x+s*.015,y,z+.087],[.018,.016,.027],paint,9,5);
        g.oval([x+s*.029,y,z+.089],[.003,.005,.005],black,7,4);
        g.tube([[x+s*.016,y-.012,z-.077],[x+s*.032,y-.011,z],[x+s*.022,y-.012,z+.066]],.0034,inset,4);
      }
      if(s===-1&&!van){
        const x=axle+.315;
        const fuel=seq(28,t=>{
          const a=t*TAU,z=x+.095*Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.48;
          return side(s,z,.788+.091*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.48,.001);
        });
        g.tube(fuel,.0027,inset,3);
      }
    }
  }
  // The frame rails and powertrain fit beneath these floor pans.
  if(m){
    g.box([0,sill+.094,0],[2*W-.757,.188,2*Z],shadow);
    for(const c of [-1,1]){
      g.box([0,sill+.079,c*(Z-.154)],[W*1.69,.157,.304],rubber);
    }
    g.box([0,sill+.073,0],[2*W-.22,.144,base-arch*2],inset);
  }
}

export function windows(g,gPane,p){
  const {W,H,L,Z,side,face,panel,roof,windshield,a,b,at,bt,van,pickup,sedan,suv,old}=p;
  const m=g.medium,h=g.hi;
  const ns=h?9:m?4:1,nv=h?6:m?2:1;
  const gl=m?gPane:g;
  for(const s of [-1,1]){
    const wr=(i,j,d=0)=>windshield(s,i*2-1,j,d);
    const front=s<0;
    if(!front&&van){
      g.patch(ns,nv,paint,(u,v)=>wr(u,v));
    }else{
      const max=van?.716:pickup&&!front?.938:.917;
      // Full panes sit between separate enamelled frit bands and pillars.
      gl.patch(h?17:ns,h?10:nv,front?glass:[S.LAMINATE,0x10171c],(u,v)=>wr(mix(.036,.964,u),mix(.047,max,v)),front);
      for(const k of [0,1]){
        g.patch(ns,1,van&&k?paint:black,(u,v)=>wr(u,k?mix(max,1,v):v*.047,.001),front);
        g.patch(h?2:1,nv,black,(u,v)=>wr(k?mix(.964,1,u):u*.036,v,.001),front);
      }
      if(h){
        if(van)g.tube(seq(11,t=>wr(t,max,.007)),.016,black,5);
        g.tube(seq(11,t=>wr(t,.047,.004)),.008,black,5);
        if(!front){
          if(suv)g.tube([wr(.455,.102,.024),wr(.42,.157,.023),wr(.746,.141,.018)],.011,black,5);
        }else if(!p.sheet)for(let k=0;k<2;k++){
          const f=.08+k*.395;
          g.tube([wr(f+.055,.014,.017),wr(f+.168,.075,.018),wr(f+.376,.08,.012)],.008,rubber,4);
        }
      }
    }
    const cuts=van?[.026,.324,.35,.903]:pickup?[.038,.508,.554,.94]:
      sedan?[.044,.451,.503,.867]:[.047,.414,.46,.72,.746,.918];
    const family=suv&&p.style===1;
    const section=(z,v)=>(z-mix(a,at,v))/mix(b-a,bt-at,v);
    const left=(v,i)=>i===0?cuts[0]+.02*(1-v):family?
      section(i===1?.514+.028*v:1.614-.055*v,v):i===1?cuts[2]+.004*v:cuts[4];
    const right=(v,i)=>family&&i<2?section(i===0?.404+.028*v:1.534-.058*v,v):
      i===0?cuts[1]+.003*v:i===1?cuts[3]-(sedan?.041:suv?.023:0)*v:
      family?.921+.046*v:cuts[5]-.041*v;
    const pane=(u,v,depth=0)=>panel(s,u,v,depth);
    const top=van?.683:.89;
    const count=van?1:suv?3:2;
    for(let i=0;i<count;i++){
      const sidePane=(u,v,d=0)=>pane(mix(left(v,i),right(v,i),u),v,d);
      if(m)sideWindow(gl,s,(u,v)=>sidePane(u,mix(.065,top,v)),i===0);
      else g.patch(1,1,i===0?glass:darkGlass,(u,v)=>sidePane(u,v),s>0);
      if(m){
        for(let k=0;k<2;k++){
          g.patch(h?5:2,1,van&&k?paint:black,(u,v)=>sidePane(u,k?mix(top,1,v):v*.065,.0018),s>0);
          if(h)g.tube(seq(7,u=>sidePane(u,k?top+.006:.062,.005)),van?.012:.0069,inset,4);
        }
      }
      if(i<count-1){
        g.patch(1,nv,black,(u,v)=>pane(mix(right(v,i),left(v,i+1),u),v,.003),s>0);
        if(h&&i===0){
          const joint=(v,u,depth)=>pane(mix(right(v,0),left(v,1),u),v,depth);
          g.tube(seq(9,v=>joint(v,.531,.006)),.0042,shadow,4);
          g.tube(seq(9,v=>joint(v,.566,.007)),.0015,alum,4);
        }
      }
    }
    for(let k=0;k<2;k++){
      const end=k?1:0;
      g.patch(h?4:m?2:1,nv,paint,(u,v)=>{
        const limit=k?right(v,count-1):left(v,0);
        const t=mix(end,limit,u);
        return pane(t,v,(k&&van?.002:.01)*Math.sin(u*PI));
      },k?s<0:s>0);
    }
    if(m){
      const limit=right(.025,count-1);
      g.tube(seq(h?15:5,u=>pane(mix(left(0,0),limit,u),.017,.008)),.012,old||pickup?black:steel,4);
      if(h){
        const lip=van?.696:.963;
        const trim=seq(7,v=>pane(left(v*lip,0),v*lip,.004));
        trim.push(...seq(10,t=>pane(mix(left(lip,0),right(lip,count-1),t),lip,.006)).slice(1));
        trim.push(...seq(7,t=>pane(right(lip*(1-t),count-1),lip*(1-t),.005)).slice(1));
        g.tube(trim,.011,old||van?black:steel,5);
        g.tube(seq(7,v=>pane(0,v,.001)),.012,paint,5);
      }
      // External mirror pod, stalk, indicator repeater and recessed mirror.
      const mirror=panel(s,van?.063:.095,.18);
      const x=s*(W+.086),y=mirror[1],z=mirror[2]-.057;
      g.rig(J.DOOR);
      g.tube([[mirror[0]-.034*s,y-.067,z+.039],[s*(W+.034),y-.027,z+.02],[x,y,z]],[.038,.026,.04],black,h?7:4);
      g.oval([x,y,z],[.112,.071,.09],pickup||van?rubber:[S.MIRROR,0xffffff],h?12:6,h?6:3);
      if(h){
        g.oval([x,y-.029,z+.008],[.113,.047,.085],black,10,4);
        g.oval([x,y,z+.058],[.099,.06,.027],black,12,5);
        g.oval([x,y,z+.071],[.093,.053,.017],[S.CHROME,0x748287],12,5);
        g.tube([[x+s*.109,y-.004,z+.018],[x+s*.103,y-.005,z-.032],[x+s*.061,y-.008,z-.073],[x,y-.013,z-.091]],.006,signal,4);
      }
      g.rig();
    }
  }
  g.patch(ns,nv,paint,(u,v)=>roof(2*u-1,v),true);
  if(p.sheet)g.patch(19,3,paint,(u,v)=>lerp3(frontGlass(2*u-1,1),roof(2*u-1,0),v),true);
  if(h&&!van){
    g.patch(10,6,black,(u,v)=>roof(mix(-.802,.802,u),mix(.116,.733,v),.003),true);
    g.patch(10,6,[S.GLOSS,0x161c21],(u,v)=>roof(mix(-.778,.778,u),mix(.139,.709,v),.005),true);
  }
  if(m&&suv){
    for(const s of [-1,1]){
      const rail=(u,d=0)=>roof(.883*s,mix(.039,.927,u),.002+.048*Math.sin(PI*u)**.37+d);
      const points=seq(h?19:5,u=>rail(u));
      g.tube(points,.024,old?black:alum,h?7:4);
      if(h){
        g.tube(seq(18,u=>add(rail(u,.015),[s*.011,0,0])),.007,old?black:steel,5);
        for(const t of [.056,.925]){
          g.oval(rail(t,-.019),[.032,.022,.13],black,10,5);
          g.oval(rail(t,-.009),[.027,.021,.114],alum,10,5);
        }
      }
    }
  }
  if(h&&!van){
    const [x,y,z]=roof(0,.886);
    g.tube([[0,y,z-.086],[0,y+.021,z],[0,y+.072,z+.071]],[.018,.034,.008],black,9,true);
  }
  if(m&&suv){
    const y=roof(0,1)[1]-.054,z=bt+.092;
    g.box([0,y-.019,z],[W*1.51,.048,.231],black,h?.018:0);
    g.patch(h?16:6,h?4:1,paint,(u,v)=>{
      const t=u*2-1;const q=roof(t,1);
      return [q[0]+t*.043*v,q[1]+.007-.031*v*v,q[2]-.071+v*(.215+.054*(1-t*t))];
    },true);
    g.box([0,y-.008,z+.124],[.518,.021,.014],[S.BRAKE,0x8c0c14]);
  }else if(!van){
    const w=windshield(1,0,.824,.014);
    g.box(w,[.424,.026,.023],[S.BRAKE,0x710912]);
  }
}
