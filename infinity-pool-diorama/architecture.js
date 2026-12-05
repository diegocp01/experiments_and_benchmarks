import * as THREE from 'three';

const bend = x => -.0028*x*x;
const datum = -3.0;
const towerHeight = 8.18-datum;
const V = (x,y,z) => new THREE.Vector3(x,y,z);
const mat = (color, roughness=.64, metalness=.12, extra={}) =>
  new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});

function geometryBuilder() {
  const pos=[], uv=[], index=[];
  return {
    quad(a,b,c,d, u=1,v=1, baseU=0, baseV=0) {
      const k=pos.length/3;
      for (const pt of [a,b,c,d]) pos.push(pt.x,pt.y,pt.z);
      uv.push(baseU,baseV,baseU+u,baseV,baseU+u,baseV+v,baseU,baseV+v);
      index.push(k,k+1,k+2,k,k+2,k+3);
    },
    mesh(parent,material,shadows=true) {
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      g.setIndex(index); g.computeVertexNormals();
      const m=new THREE.Mesh(g,material); m.castShadow=shadows; m.receiveShadow=true;
      parent.add(m); return m;
    }
  };
}

function makeFacade(dusk) {
  const m=mat('#93a8ad',.31,.43);
  m.onBeforeCompile=s=>{
    s.uniforms.uDusk=dusk;
    s.vertexShader='varying vec2 roomUV; varying vec3 roomPosition;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nroomUV=uv; roomPosition=position;');
    s.fragmentShader=`varying vec2 roomUV; varying vec3 roomPosition; uniform float uDusk;
    float roomHash(vec2 p){return fract(sin(dot(p,vec2(13.17,73.31)))*4375.213);}
    `+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 grid=roomUV/vec2(.47,.535), cell=floor(grid), unit=fract(grid);
      float seed=roomHash(cell), tone=roomHash(cell+31.);
      float backlight=smoothstep(.84-uDusk*.21,.90-uDusk*.21,seed);
      float aperture=smoothstep(.035,.085,unit.x)*(1.-smoothstep(.92,.97,unit.x))
        *smoothstep(.13,.20,unit.y)*(1.-smoothstep(.92,.98,unit.y));
      float curtains=step(unit.x,.10+tone*.29)+step(.93-tone*.14,unit.x);
      float fabric=.64+.25*cos(unit.x*67.+seed*2.);
      vec3 glass=mix(vec3(.061,.119,.160),vec3(.24,.32,.35),tone*.47+unit.y*.36);
      float streak=.5+.5*sin(roomPosition.x*.82+roomPosition.z*.31+sin(roomPosition.y*.37));
      glass+=vec3(.074,.056,.049)*pow(streak,4.);
      vec3 room=mix(vec3(.83,.47,.23),vec3(.95,.75,.50),tone);
      float lamp=(1.-smoothstep(.05,.45,abs(unit.x-.66)))*.28;
      vec3 panels=mix(glass,room*(.54+lamp+.16*unit.y),backlight);
      panels=mix(panels,mix(vec3(.15,.155,.15),room*.72,backlight)*fabric,clamp(curtains,0.,1.)*.70);
      diffuseColor.rgb=mix(vec3(.16,.175,.17),panels,aperture);
    `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=room*backlight*aperture*(.24+lamp*.7)*(1.-clamp(curtains,0.,1.)*.45);
      float footing=max(0.,roomPosition.y+2.82);
      float pierDist=abs(fract(roomUV.x/.95)-.5);
      float grazing=exp(-footing*.75-pierDist*pierDist/(.008+.014*footing));
      totalEmissiveRadiance+=vec3(.52,.23,.065)*grazing*(.55+.45*uDusk);
    `);
  };
  return m;
}

function makeDeckWood() {
  const m=mat('#986e4e',.64,.025);
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 plankP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplankP=position;');
    s.fragmentShader='varying vec3 plankP;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=plankP.xz; float row=floor(p.y/.14);
      vec2 xy=vec2(p.x/2.35+fract(row*.3891),p.y/.14);
      vec2 f=fract(xy); vec2 px=fwidth(xy);
      vec2 gap=smoothstep(vec2(.006,.028)-px*.5,vec2(.006,.028)+px*.5,min(f,1.-f));
      float variation=fract(sin(dot(floor(xy),vec2(13.91,57.34)))*2651.82);
      float knots=sin(p.x*2.4+row*37.)*.32+sin(p.x*4.4+row*3.)*.12;
      float curl=sin(p.y*177.+knots*5.+sin(p.y*59.+row)*.8);
      float grain=(.034*curl+.034*sin(p.y*343.+knots*8.))*(1.-smoothstep(.008,.045,fwidth(p.y)));
      grain+=.045*sin(row*26.14);
      diffuseColor.rgb*= (.82+.25*variation+grain)*(.67+.33*gap.x*gap.y);
    `);
  };
  return m;
}

export function buildHotel(scene) {
  const root=new THREE.Group(); root.name='Hotel towers and cantilevered SkyPark'; scene.add(root);
  const dusk={value:.45};
  const stone=mat('#b8ad98',.72,.08), champagne=mat('#d0bb96',.37,.58);
  const silver=mat('#b0aba1',.43,.50), bronze=mat('#6b5949',.51,.55);
  const wall=mat('#7e7972',.68,.20), dark=mat('#303a3c',.50,.3);
  const hull=mat('#a99c82',.52,.46), wood=makeDeckWood(), facade=makeFacade(dusk);
  const railGlass=mat('#8fb8b5',.13,.37,{transparent:true,opacity:.18,depthWrite:false,side:THREE.DoubleSide});
  const glow=mat('#ffe4aa',.32,.05,{emissive:0xffb25e,emissiveIntensity:1.5});
  const boxes=new Map(), beams=new Map(), tmp=new THREE.Object3D();
  function instance(bank,m,x,y,z,sx,sy,sz,q) {
    tmp.position.set(x,y,z);tmp.scale.set(sx,sy,sz);
    if(q)tmp.quaternion.copy(q);else tmp.quaternion.identity();
    tmp.updateMatrix(); if(!bank.has(m))bank.set(m,[]);
    bank.get(m).push(tmp.matrix.clone());
  }
  function box(x,y,z,sx,sy,sz,m) {instance(boxes,m,x,y,z,sx,sy,sz);}
  function beam(a,b,r,m) {
    const d=b.clone().sub(a), mid=a.clone().lerp(b,.5);
    const q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize());
    instance(beams,m,mid.x,mid.y,mid.z,r,d.length(),r,q);
  }
  function flush(bank,g) {for(const [m,ms] of bank) {
    const o=new THREE.InstancedMesh(g,m,ms.length); ms.forEach((matrix,i)=>o.setMatrixAt(i,matrix));
    o.castShadow=m!==glow; o.receiveShadow=true;root.add(o);
  }}
  const face=geometryBuilder(), trim=geometryBuilder(), floorEdges=geometryBuilder(), ceilings=geometryBuilder();
  const segments=24, floorH=.535;
  // The two leaves of each tower flare apart toward the waterfront promenade.
  function tower(cx,index) {
    const deckZ=bend(cx);
    function corner(t,leaf,i,size=0) {
      const s=1-t, centerX=cx+(index-1)*.21*s+.13*t;
      const depth=leaf ? 1.46+.28*s : 1.64+.24*s;
      const cz=deckZ+(leaf ? -2.14-.38*s*s : .79+1.53*s*s);
      const w= (leaf? 5.75:6.07)+.23*s+size*2;
      const d=depth+size*2, bevel=.19;
      const P=[[-w/2+bevel,d/2],[w/2-bevel,d/2],[w/2,d/2-bevel],[w/2,-d/2+bevel],[w/2-bevel,-d/2],[-w/2+bevel,-d/2],[-w/2,-d/2+bevel],[-w/2,d/2-bevel]][i%8];
      return V(centerX+P[0],datum+.21+towerHeight*t,cz+P[1]);
    }
    for(let leaf=0;leaf<2;leaf++) {
      for(let j=0;j<segments;j++){
        const t=j/segments, t2=(j+1)/segments;
        let arc=0;
        for(let k=0;k<8;k++){
          const a=corner(t,leaf,k), b=corner(t,leaf,k+1), c=corner(t2,leaf,k+1), d=corner(t2,leaf,k);
          const len=a.distanceTo(b);
          face.quad(a,b,c,d,len,(t2-t)*towerHeight,arc+index*23+leaf*9,t*towerHeight);
          arc+=len;
        }
      }
      const n=Math.floor((towerHeight-.06)/floorH);
      for(let j=0;j<=n;j++) {
        const t=(j*floorH)/towerHeight;
        for(let k=0;k<8;k++) {
          const thick=j%4===0?.064:.039;
          const a=corner(t,leaf,k,.054), b=corner(t,leaf,k+1,.054);
          floorEdges.quad(a,b,b.clone().add(V(0,thick,0)),a.clone().add(V(0,thick,0)));
          const innA=corner(t,leaf,k),innB=corner(t,leaf,k+1);
          ceilings.quad(a,innA,innB,b);
        }
      }
      // Exterior fins follow the bowed profile and cast a real shadow on every fourth room.
      for(let k of [0,4]) {
        const a=corner(1,leaf,k),b=corner(1,leaf,k+1);
        const n=k===0?10:8;
        for (let j=0;j<=n;j++) {
          const fraction=j/n, outer=j===0||j===n, width=outer?.115:(j%3===0?.055:.025);
          const proj=outer?.122:(j%3===0?.078:.035), normal=k===0?1:-1;
          let old;
          for(let s=0;s<=12;s++) {
            const t=s/12, p=corner(t,leaf,k).lerp(corner(t,leaf,k+1),fraction);
            const coords=[V(p.x-width,p.y,p.z+normal*.012),V(p.x-width,p.y,p.z+normal*proj),V(p.x+width,p.y,p.z+normal*proj),V(p.x+width,p.y,p.z+normal*.012)];
            if(old){for(let h=0;h<3;h++)trim.quad(old[h],old[h+1],coords[h+1],coords[h]);}
            old=coords;
          }
        }
      }
    }
    box(cx,4.15+datum/2,deckZ-.42,3.26,7.87-datum,2.54,dark);
    for(let j=0;j<18;j++) {
      const h=datum+.49+j*.59, t=(h-datum)/towerHeight;
      box(cx,h,deckZ-.42,4.03,.14,3.13-.65*t,stone);
      for(let sign of [-1,1])box(cx+sign*1.96,h+.15,deckZ-.47,.045,.22,2.3-.45*t,bronze);
    }
    // Bar-head capitals express the load transfer to the SkyPark.
    box(cx,7.97,deckZ-.65,6.50,.44,5.34,hull);
    box(cx,7.73,deckZ-.65,6.24,.12,5.05,bronze);
    box(cx,datum+.205,deckZ-.22,6.93,.25,6.67,stone);
  }
  [-11.9,-.65,10.48].forEach(tower);
  face.mesh(root,facade); trim.mesh(root,Object.assign(silver,{side:THREE.DoubleSide}));floorEdges.mesh(root,champagne);ceilings.mesh(root,wall);
  // Loft the SkyPark in horizontal sections. The roof is genuinely open where the pool sits.
  const lo=-20.1,hi=21.0;
  function outline(x) {
    let ratio=1, shift=0;
    if(x< -17.0)ratio=Math.sqrt(Math.max(.0001,1-((x+17.)/3.1)**2));
    if(x>15.1) {
      const a=(x-15.1)/5.9;ratio=Math.sqrt(Math.max(.0001,1-a*a))*(1-.23*a);
      shift=-.37*a;
    }
    const z=bend(x)-.76+shift;
    return [z-5.02*ratio,z+4.68*ratio];
  }
  // Lift the underside into a thin, upswept bow beyond the third tower.
  function skinY(x,y) {
    const end=x>14?(x-14)/7:Math.max(0,(-16-x)/4.10);
    return y+(10.20-y)*Math.pow(Math.min(1,end),1.8)*.84;
  }
  function section(x,level) {
    const [rear,front]=outline(x),mid=(front+rear)/2;
    const [y,scale]=level;
    return [V(x,skinY(x,y),mid+(rear-mid)*scale),V(x,skinY(x,y),mid+(front-mid)*scale)];
  }
  const xs=Array.from(new Set([lo,hi,-16,14,...Array.from({length:121},(_,i)=>lo+(hi-lo)*i/120)])).sort((a,b)=>a-b);
  function shell(bottom,top,material) {
    const geo=geometryBuilder();
    for(let i=0;i<xs.length-1;i++) {
      const a=section(xs[i],bottom), b=section(xs[i+1],bottom), c=section(xs[i+1],top), d=section(xs[i],top);
      geo.quad(a[1],b[1],c[1],d[1]);geo.quad(b[0],a[0],d[0],c[0]);
      if(i===0)geo.quad(a[0],a[1],d[1],d[0]);
      if(i===xs.length-2)geo.quad(b[1],b[0],c[0],c[1]);
    }
    geo.mesh(root,material);
  }
  function horizontal(y,scale,material) {
    const g=geometryBuilder();
    for(let i=0;i<xs.length-1;i++) {
      const a=section(xs[i],[y,scale]),b=section(xs[i+1],[y,scale]);
      g.quad(a[0],a[1],b[1],b[0]);
    }
    g.mesh(root,material);
  }
  shell([7.83,.67],[7.91,.73],bronze); shell([7.91,.73],[8.46,.994],hull);
  shell([8.46,.994],[8.52,1.003],champagne);shell([8.52,1.003],[8.60,1],dark);
  shell([8.60,1],[8.65,1],champagne);horizontal(8.65,1,wall);
  horizontal(7.83,.67,Object.assign(bronze,{side:THREE.DoubleSide}));
  for(let k=0;k<3;k++) {
    const y=7.99+.133*k, s=.73+(y-7.91)/.55*.264;
    shell([y,s+.006],[y+.015,s+.013],silver);
  }
  const upperWall=geometryBuilder(), top=geometryBuilder(), upperTrim=geometryBuilder(), upperBelt=geometryBuilder(), barrier=geometryBuilder();
  for(let i=0;i<xs.length-1;i++) {
    const xa=xs[i],xb=xs[i+1],a=outline(xa),b=outline(xb);
    const pool=xa>=-16 && xb<=14;
    const point=(x,z,y)=>V(x,skinY(x,y),z);
    const addWall=(za,zb,sgn)=>{
      const p=(u,y)=>point(u?xb:xa,(u?zb:za),y);
      const quad=(g,bottom,high)=>{if(sgn>0)g.quad(p(0,bottom),p(1,bottom),p(1,high),p(0,high));else g.quad(p(1,bottom),p(0,bottom),p(0,high),p(1,high));};
      quad(upperWall,8.64,10.16);quad(upperTrim,10.105,10.20);
      for(let j=0;j<4;j++) {
        const y=8.81+.30*j;
        const z=sgn*.012;
        let aa=p(0,y), bb=p(1,y);aa.z+=z;bb.z+=z;
        upperBelt.quad(aa,bb,bb.clone().add(V(0,.047,0)),aa.clone().add(V(0,.047,0)));
      }
    };
    addWall(a[0],b[0],-1);
    if(!pool)addWall(a[1],b[1],1);
    const af=pool?bend(xa)-.45:a[1], bf=pool?bend(xb)-.45:b[1];
    top.quad(V(xa,10.2,a[0]),V(xa,10.2,af),V(xb,10.2,bf),V(xb,10.2,b[0]));
    for(const side of (pool?[0]:[0,1])) {
      const sgn=side===0?1:-1;
      const aa=V(xa,10.24,a[side]+sgn*.13),bb=V(xb,10.24,b[side]+sgn*.13);
      const h=.59;
      barrier.quad(aa,bb,bb.clone().add(V(0,h,0)),aa.clone().add(V(0,h,0)));
      beam(aa.clone().add(V(0,h,0)),bb.clone().add(V(0,h,0)),.024,silver);
      if (i%3===0)beam(aa,aa.clone().add(V(0,h,0)),.025,champagne);
    }
  }
  for(const x of [-16,14]) {
    const [rear,front]=outline(x);
    upperWall.quad(V(x,8.65,bend(x)-.45),V(x,8.65,front),V(x,10.2,front),V(x,10.2,bend(x)-.45));
  }
  upperWall.mesh(root,Object.assign(wall,{side:THREE.DoubleSide}));
  upperBelt.mesh(root,bronze);upperTrim.mesh(root,champagne);top.mesh(root,wood);barrier.mesh(root,railGlass,false);
  // Inset terraces and the waterfront taxi canopy at the foot of the towers.
  box(-.5,datum+.045,-.66,33.0,.13,7.60,bronze);
  box(-.5,datum+.125,-.66,32.86,.11,7.44,stone);
  for(let j=0;j<3;j++)box(-.5,datum+.18-j*.06,3.11+j*.13,32.58-j*.34,.06,.21,stone);
  for(let c of [-11.9,-.65,10.48]) {
    const z=bend(c);
    box(c,datum+.64,z+2.90,4.22,.13,1.03,champagne);
    for(let i of [-1,1])beam(V(c+i*1.7,datum+.22,z+3.14),V(c+i*1.7,datum+.61,z+3.14),.041,bronze);
    for(let i=0;i<7;i++)box(c-1.7+i*.56,datum+.56,z+3.29,.26,.025,.07,glow);
  }
  // Glass-fronted lobbies join the ground-level tower entrances. Deep eaves,
  // a dark clerestory and fine mullions give the waterfront its human scale.
  const lobbyGlass=mat('#486263',.18,.46,{emissive:0x352315,emissiveIntensity:.46});
  const amberGlass=mat('#9d896c',.23,.32,{emissive:0x946038,emissiveIntensity:.55});
  const canopy=mat('#ab9a84',.62,.25);
  const skylights=geometryBuilder();
  const skylightGlass=mat('#72888b',.19,.51,{side:THREE.DoubleSide});
  for(let k=0;k<2;k++){
    const mid=k?4.94:-6.18,cz=bend(mid);
    box(mid,datum+.61,cz+.91,5.20,.73,2.10,lobbyGlass);
    box(mid,datum+.98,cz+1.20,5.65,.115,3.06,canopy);
    box(mid,datum+1.058,cz+1.17,5.52,.048,2.93,champagne);
    box(mid,datum+1.085,cz+.87,4.68,.042,1.92,dark);
    const skylightPoint=(x,t)=>V(x,datum+1.107+.227*Math.sin(Math.PI*t),cz+.87+(t-.5)*1.72);
    for(let i=0;i<8;i++) {
      const a=i/8,b=(i+1)/8;
      skylights.quad(skylightPoint(mid-2.25,a),skylightPoint(mid-2.25,b),skylightPoint(mid+2.25,b),skylightPoint(mid+2.25,a));
      for(let n=0;n<=12;n++) {
        const x=mid-2.25+4.5*n/12, lift=V(0,.013,0);
        beam(skylightPoint(x,a).add(lift),skylightPoint(x,b).add(lift),.015,silver);
      }
      if(i%2===0)beam(skylightPoint(mid-2.25,a),skylightPoint(mid+2.25,a),.015,bronze);
    }
    for(let j=0;j<10;j++){
      const x=mid-2.33+j*.519;
      box(x,datum+.605,cz+1.969,.416,.59,.035,j%4===0?amberGlass:lobbyGlass);
      box(x-.232,datum+.60,cz+2.03,.031,.68,.095,champagne);
      box(x,datum+.845,cz+2.035,.432,.014,.02,bronze);
      if(j%2===0)box(x,datum+.67,cz+2.047,.046,.164,.02,glow);
    }
    for(const j of [-2,-1,0,1,2]){
      const x=mid+j*1.04;
      beam(V(x,datum+.22,cz+2.42),V(x,datum+.95,cz+2.52),.039,champagne);
      box(x,datum+.913,cz+2.66,.38,.018,.04,glow);
    }
    for(let i=0;i<4;i++)box(mid,datum+.237+i*.034,cz+2.89-i*.13,5.48-i*.10,.053,.18,stone);
  }
  skylights.mesh(root,skylightGlass);
  // Perforated intake grilles and warm, recessed lighting are visible in the
  // hull soffit when the camera travels behind or below the waterline.
  for(let j=0;j<114;j++) {
    const x=-18.8+j*.335;
    const sec=section(x,[8.39,.96]);
    beam(sec[0],sec[0].clone().add(V(0,.08,-.018)),.017,bronze);
    if(j%3===0) {
      const a=section(x,[8.49,1.004])[1], b=section(x+.125,[8.49,1.004])[1];
      beam(a,b,.012,glow);
    }
  }
    flush(boxes,new THREE.BoxGeometry(1,1,1));flush(beams,new THREE.CylinderGeometry(1,1,1,7));
  return {update(t,twilight){dusk.value=twilight;}};
}
