import * as T from 'three';
import {Batch,merged,yaw,rng} from './material.js';
import {air,output,binary} from './air.js';
import {alcatraz} from './island.js';
import {fortBaker} from './baker.js';
import {southern} from './southern.js';
import bakedGorge from '../../public/world/gorge.bin';

function gorgeLight(shared,waiting){
  const sunDepth=new T.DataTexture(null,1536,672,T.RGFormat);
  const ambient=new T.DataTexture(null,768,768,T.RGFormat);
  waiting.push(binary(bakedGorge).then(data=>{
    const length=1536*672*2;
    const d=new Uint8Array(data,0,length);
    // Horizontal differences compress the projected planes very well.
    let prior=0;
    for(let i=0;i<d.length;i+=2){
      prior=(prior+(d[i]<<8)+d[i+1])&65535;
      d[i]=prior>>8;d[i+1]=prior&255;
    }
    sunDepth.image.data=d;
    ambient.image.data=new Uint8Array(data,length);
    for(const map of [sunDepth,ambient]){
      map.minFilter=map.magFilter=T.LinearFilter;
      map.needsUpdate=true;
    }
  }));
  return masonry({...shared,sunDepth:{value:sunDepth},courtAO:{value:ambient}},true);
}

function masonry(shared,fort=false){
  return new T.ShaderMaterial({
    uniforms:shared,vertexColors:true,side:T.DoubleSide,
    defines:fort?{FORT_POINT:1}:{},
    vertexShader:`
      varying vec3 tint;
      varying vec3 world;
      varying vec3 face;
      void main(){
        world=position;
        tint=color;
        face=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:air+`
      varying vec3 tint;
      varying vec3 world;
      varying vec3 face;
      #ifdef FORT_POINT
        uniform sampler2D sunDepth;
        uniform sampler2D courtAO;
        float shadowTap(vec2 uv,float currentDepth){
          float d=dot(texture2D(sunDepth,uv).rg,vec2(1020.,3.984375));
          return smoothstep(.17,1.25,d-currentDepth);
        }
        float archShadow(vec3 worldPoint,vec3 n){
          vec3 p=worldPoint+n*.238;
          vec2 q=p.xy-sunVector.xy/sunVector.z*(p.z+1700.);
          vec2 uv=(q+vec2(128.,24.))/vec2(256.,112.);
          vec2 margin=abs(uv-.5);
          if(max(margin.x,margin.y)>.499)return 0.;
          float bias=-p.z-1560.;
          vec2 tap=vec2(.15,.095)/vec2(256.,112.);
          float shadow=shadowTap(uv+tap,bias)+shadowTap(uv-tap,bias);
          tap=vec2(-.095,.15)/vec2(256.,112.);
          shadow+=shadowTap(uv+tap,bias)+shadowTap(uv-tap,bias);
          return shadow*.25*(1.-smoothstep(.44,.498,max(margin.x,margin.y)));
        }
      #endif
      void main(){
        vec3 n=normalize(face)*(gl_FrontFacing?1.:-1.);
        vec2 wall=mix(vec2(world.x+world.z,world.y),world.xz,smoothstep(.6,.82,abs(n.y)));
        vec3 patina=texture2D(front,wall*vec2(.016,.007)).rgb;
        vec3 grain=texture2D(front,wall*vec2(.062,.086)).rgb;
        vec3 base=tint*(.67+patina.g*.35+grain.r*.31);
        bool brick=base.r>base.b*1.57&&base.g<.22&&abs(n.y)<.66;
        #ifdef FORT_POINT
          brick=brick&&world.z> -1710.&&world.y>4.14;
        #endif
        if(brick){
          vec2 q=wall*vec2(3.36,10.31);
          q.x+=.5*mod(floor(q.y),2.);
          float lod=1.-smoothstep(.18,1.6,fwidth(q.y));
          vec2 edge=abs(fract(q)-.5);
          float joint=smoothstep(.383,.477,max(edge.y,.92*edge.x));
          float offset=fract(sin(dot(floor(q),vec2(.073,1.167)))*171.06);
          base=base*(1.+(.43*offset-.23)*lod)+vec3(.078,.061,.043)*joint*lod;
        }
        float lambert=sat(dot(n,sunVector));
        float under=1.-smoothstep(10.,18.,abs(world.x+world.y*.12));
        float sky=.69+.31*smoothstep(2.,23.,world.y);
        float enclosure=smoothstep(1.8,4.3,world.y);
        vec3 ambient=mix(vec3(.196,.216,.264),vec3(.527,.595,.694),n.y*.5+.5)*sky;
        #ifdef FORT_POINT
          vec2 map=(world.xz+vec2(64.,1741.))/128.;
          vec2 margin=abs(map-.5);
          float inCourt=1.-smoothstep(.471,.499,max(margin.x,margin.y));
          float shadow=archShadow(world,n);
          lambert*=1.-.94*shadow;
          // Warm reflected rays from the sunlit bay give the shaded gorge
          // a softer fill than the upward-facing masonry platform.
          ambient+=vec3(.138,.092,.066)*shadow;
          vec2 openness=texture2D(courtAO,map).rg;
          vec2 level=1.-smoothstep(vec2(.12),vec2(.51),abs(vec2(world.y)-vec2(4.786,19.7)));
          float ao=dot(level,1.-openness)*inCourt*smoothstep(.3,.86,n.y);
          ambient*=1.-ao*.83;
          base*=1.-ao*.22;
          if(brick){
            float salt=texture2D(front,vec2(wall.x*.052,wall.y*.007)).r;
            float damp=1.-smoothstep(4.4,6.1+salt*2.33,world.y);
            base*=.66+salt*.59-.25*damp+.1*grain.g;
            base=mix(base,vec3(.261,.193,.144),smoothstep(.68,.88,patina.g)*.44);
          }
          if(n.y>.7&&world.y<5.03&&world.y>4.5){
            vec2 q=world.xz*vec2(.318,.339);
            vec2 seam=min(fract(q),1.-fract(q));
            float joint=1.-smoothstep(.003,.022+.5*fwidth(q.x),min(seam.x,seam.y));
            float salt=texture2D(front,world.xz*.31).r;
            base*=.69+salt*.47+.29*grain.r-.192*joint;
          }
        #endif
        vec3 color=base*(ambient*(1.-.25*under)+lambert*vec3(1.754,1.006,.531));
        color*=mix(.44,1.,enclosure);
        gl_FragColor=vec4(haze(color,world),1.);
        ${output}
      }`
  });
}

const wall=(batch,a,b)=>{
  const [x,z]=a,dx=b[0]-x,dz=b[1]-z,L=Math.hypot(dx,dz),u=dx/L,v=dz/L;
  const q=yaw(-Math.atan2(dz,dx));
  const origin=(s,y,d)=>[x+u*s-v*d,y,z+v*s+u*d];
  const box=(s,y,d,w,h,l,c)=>batch.box(...origin(s,y,d),w,h,l,c,q);
  const add=(geom,s,y,d,c)=>batch.add(geom,...origin(s,y,d),1,1,1,c,q);
  const center=origin(L*.5,0,0);
  const side=(center[0]-4)*-v+(center[2]+1668)*u>0?1:-1;
  return {box,L,side,origin,add};
};
const edgeLoop=(vertices,fn)=>vertices.forEach((a,i)=>fn(a,vertices[(i+1)%vertices.length],i));
const path=(poly,shape)=>{poly.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();return shape};
const extrude=(shape,depth)=>new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:4});
function slab(batch,outer,inside,y,h,color){
  const s=path(outer,new T.Shape());
  if(inside)s.holes.push(path(inside,new T.Path()));
  batch.add(extrude(s,h).rotateX(-Math.PI/2),0,y,0,1,1,1,color);
}
const steel=0x383734,cap=0x998677,brick=0x8d503d,glass=0x24282a;
function watchlight(batch,x,y,z){
  // The unlit skeleton tower of the 1864 light stands on the barbette.
  const barrel=new T.CylinderGeometry(.35,.38,1,10);
  const ring=new T.CylinderGeometry(1,1,1,12);
  const iron=0x2d3030;
  batch.add(barrel,x,y+2.9,z,1,5.8,1,iron);
  for(let j=0;j<8;j++){
    const a=Math.PI*j/4,u=Math.cos(a),v=Math.sin(a),xx=Math.cos(a+.785),zz=Math.sin(a+.785);
    if(!(j%2)){
      batch.beam(x+1.77*u,y,z+1.77*v,x+.97*u,y+5.4,z+.97*v,.102,.102,iron);
      batch.beam(x+1.77*u,y+.31,z+1.77*v,x-.97*v,y+5.3,z+.97*u,.062,.062,iron);
      batch.beam(x-.98*u,y+5.2,z-.98*v,x+1.77*v,y+.44,z-1.77*u,.057,.057,iron);
    }
    batch.beam(x+1.58*u,y+5.24,z+1.58*v,x+1.58*u,y+6.24,z+1.58*v,.049,.049,iron);
    batch.beam(x+1.58*u,y+6.24,z+1.58*v,x+1.58*xx,y+6.24,z+1.58*zz,.062,.062,iron);
    batch.beam(x+.986*u,y+5.54,z+.986*v,x+.986*u,y+7.51,z+.986*v,.087,.087,iron);
  }
  for(let j=0;j<22;j++){
    const a=j*.41;
    batch.box(x+.53*Math.cos(a),y+.17+.224*j,z-.53*Math.sin(a),1.01,.095,.254,0x514d49,yaw(a));
  }
  for(const [r,h,v,c] of [[1.8,.28,5.25,iron],[.94,.48,5.64,iron],[.95,1.52,6.63,0x687379],[1.14,.18,7.42,iron]]){
    batch.add(ring,x,y+v,z,r,h,r,c);
  }
  batch.add(new T.ConeGeometry(1.23,.87,10),x,y+7.9,z,1,1,1,iron);
  batch.box(x,y+8.52,z,.12,.54,.12,iron);
}

function fortPoint(scene,mat){
  const shell=new Batch(),detail=new Batch();
  // Projected outline of DataSF footprint 856. The masonry ring encloses a
  // five-sided open parade ground and a three-storey arcade. The actual
  // suspension bridge arch passes over the roof, clear of both parapets.
  const plan=[[-33.7,-1636.7],[-37.8,-1644],[-36.6,-1647.9],[-27.2,-1653.1],[-27,-1674.6],[35,-1708.1],[40,-1705.1],[39.2,-1665.9],[48.1,-1660.5],[48.9,-1656.5],[44.9,-1649.6],[40.8,-1648.7],[32.6,-1654.6],[-5.2,-1633.8],[-9.4,-1634.1],[-20.4,-1640.9],[-29.8,-1635.7]];
  const yard=[[-6.8,-1643.7],[18.1,-1657],[31.6,-1677.9],[24.6,-1686.3],[-17.4,-1663.3]];
  const inside=yard.map(([x,z])=>[6+(x-6)*1.158,-1664+(z+1664)*1.143]);
  const foot=4.72,floor=4.87,roof=foot+3*floor;
  slab(shell,plan,inside,2.2,roof-2.2,brick);
  slab(shell,inside,null,4.65,.22,0x726453);
  slab(shell,plan,yard,roof,.37,0x99877a);
  slab(shell,plan,inside,3.89,1.65,0x867367);
  const lintel=0x9c745b;
  edgeLoop(plan,(a,b,i)=>{
    const {L,side,box}=wall(shell,a,b);
    const veneer=wall(detail,a,b);
    box(L/2,roof+.79,0,L+.16,1.46,.94,brick);
    box(L/2,roof+1.62,0,L+.29,.224,1.1,cap);
    box(L/2,roof-.4,0,L+.22,.19,.41,0x784537);
    box(L/2,5.7,0,L+.17,.34,.49,cap);
    const barracks=i===4;
    const n=barracks?13:Math.floor((L-1.)/5.63);
    if(n<1)return;
    if(barracks){
      // The granite belt, cast coping, lintels and sills remain readable
      // from the high approach. The central sally port faces the bluff.
      for(const [y,d,t,c] of [[5.29,.22,.54,0x958576],[18.76,.24,.28,0x985841],
        [19.01,.31,.11,0xb19373],[19.18,.48,.19,0x8d5339],[19.39,.55,.11,0x9f7658]]){
        box(L/2,y,d*.5*side,L+.12,t,d+.08,c);
      }
      for(let j=1;j<n;j+=3){
        const r=j*L/n;
        veneer.box(r,12.12,.29*side,.162,13.65,.21,0x553f34);
        for(let k=0;k<3;k++)veneer.box(r,5.79+4.37*k,.29*side,.26,.091,.29,0x40342c);
      }
    }
    for(let j=0;j<n;j++){
      const r=(j+.5)*(L/n);
      for(let k=0;k<3;k++){
        const gate=barracks&&j===Math.floor(n/2)&&k===0;
        let y=foot+k*floor+2.25;
        let w=gate?3.76:barracks?1.25:1.52;
        let h=gate?4.25:barracks?2.23:1.19;
        box(r,y,.13*side,w+.57,h+.47,.27,lintel);
        box(r,y,.29*side,w,h,.15,glass);
        if(gate){
          for(const e of [-1,1]){
            veneer.box(r+e*2.04,y+.18,.356*side,.478,h+.64,.74,0x9b8d79);
            veneer.box(r+e*1.98,y+1.88,.343*side,.73,.36,.91,0xb4a58f);
            veneer.box(r+e*1.88,y-1.73,.31*side,.82,.84,1.23,0x827668);
            for(const a of [-1,1]){
              veneer.box(r+e*.97,y+a*1.09,.442*side,1.68,.175,.134,0x473a31);
            }
          }
          veneer.box(r,y+2.34,.33*side,4.81,.61,.88,0x9d8b73);
          veneer.box(r,y+2.77,.374*side,5.19,.29,1.07,0xae9a79);
          veneer.box(r,y,.401*side,.122,h,.138,0x584438);
          for(let i=-4;i<=4;i++)if(i)veneer.box(r+i*.411,y,.402*side,.036,h,.071,0x483c31);
          for(let i=0;i<3;i++)veneer.box(r,4.94-i*.08,(1.+i*.59)*side,4.38+i*.76,.19,1.,cap);
        }else if(barracks){
          veneer.box(r,y,.397*side,.071,h,.075,0x857c72);
          for(const t of [-.56,0,.56])veneer.box(r,y+t,.398*side,w,.077,.075,0x796b60);
          veneer.box(r,y+h*.5+.164,.354*side,w+.44,.31,.39,0xac9277);
          for(const e of [-1,1])veneer.box(r+e*.718,y,.358*side,.143,h+.21,.22,0x7b4d3c);
        }
        if(!gate)veneer.box(r,y-h*.5-.065,.41*side,w+.43,.18,.44,0x997e6e);
      }
      if(barracks&&j%3===1){
        box(r,roof+1.83,-1.34*side,1.39,3.21,1.24,brick);
        veneer.box(r,roof+3.12,-1.34*side,1.51,.21,1.39,0x974f39);
        veneer.box(r,roof+3.44,-1.34*side,1.65,.22,1.43,cap);
        veneer.box(r,roof+3.56,-1.34*side,1.13,.11,.91,0x2f2b27);
      }
      if(L>8&&i!==4){
        veneer.box(r,roof+.975,-1.2*side,1.05,1.16,1.66,0x50453f);
        veneer.box(r,roof+1.46,-.33*side,.48,.49,2.46,steel);
        // Remains of the traversing platforms on the upper gun tier.
        veneer.box(r,roof+.397,-2.38*side,2.42,.104,3.86,0x806d5c);
        for(const e of [-1,1])veneer.box(r+e*.72,roof+.524,-2.5*side,.148,.181,3.84,0x554a3d);
        veneer.box(r,roof+.738,-2.44*side,1.98,.41,.27,0x50463d);
      }
    }
  });
  edgeLoop(yard,(a,b)=>{
    const {box,add,L,side}=wall(shell,a,b);
    const n=Math.max(1,Math.round(L/5.37)),spacing=L/n;
    const strip=new T.Shape();
    strip.moveTo(0,0);strip.lineTo(L,0);strip.lineTo(L,floor);strip.lineTo(0,floor);strip.closePath();
    for(let j=0;j<n;j++){
      const x=(j+.5)*spacing,r=spacing*.36;
      const cut=new T.Path();
      cut.moveTo(x-r,.21);cut.lineTo(x-r,2.39);
      cut.absarc(x,2.39,r,Math.PI,0,true);
      cut.lineTo(x+r,.21);cut.closePath();
      strip.holes.push(cut);
    }
    const arcade=extrude(strip,.74);
    for(let j=0;j<3;j++){
      add(arcade,0,foot+floor*j,-.37,0x7d4234);
      box(L*.5,foot+.03+j*floor,side*1.18,L,.34,2.87,0x65564e);
      box(L*.5,foot+2.53+j*floor,side*2.08,L,4.45,.18,0x272523);
    }
    box(L*.5,roof+.76,0,L+.31,.85,.5,0x794335);
    box(L*.5,roof+1.24,0,L+.31,.18,.65,cap);
    const trim=wall(detail,a,b);
    for(let j=0;j<n;j++){
      const center=(j+.5)*spacing;
      for(let k=0;k<3;k++){
        const y=foot+floor*k;
        trim.box(center,y+.93,.41*side,spacing,.093,.094,steel);
        for(let e of [-1,0,1])trim.box(center+e*spacing*.212,y+.55,.418*side,.071,.89,.091,steel);
        trim.box(center+.5*spacing,y+2.52,.397*side,spacing*.363,.287,.36,0x9e5b46);
      }
      trim.box(center,roof+.402,-1.44*side,spacing-.141,.073,1.57,0x8c7a68);
    }
  });
  watchlight(shell,27,roof+.42,-1665.1);
  // Seawall with granite coping, a lower toe and breakwaters in the tidal
  // band. The apron encloses the lower abutment and the east parking cut.
  const breakwater=[[-62,-1744],[-60,-1704],[-52,-1660],[-40,-1640],[-8,-1622],[12,-1616],[48,-1618],[56,-1624],[52,-1654],[51,-1696],[58,-1728]];
  slab(shell,[...breakwater.slice(0,10),[30,-1707],[-40,-1707]],null,3.86,.865,0x736a5b);
  slab(shell,[[-58,-1731],[-54,-1666],[-24,-1651],[-9,-1700],[-42,-1728]],null,4.16,.546,0x66625b);
  for(let i=1;i<breakwater.length;i++){
    const {box,L}=wall(shell,breakwater[i-1],breakwater[i]);
    box(.5*L,1.36,0,L+.45,5.29,2.82,0x615748);
    box(.5*L,4.19,0,L+.54,.47,3.05,0x8f8270);
    box(.5*L,4.47,0,L+.45,.32,.34,0x887c6b);
    const t=wall(detail,breakwater[i-1],breakwater[i]);
    for(let j=.8;j<L;j+=3.37)t.box(j,4.61,0,.26,.93,.26,0x4a4840);
    t.box(L/2,5.11,0,L,.09,.1,0x423f36);
  }
  parking(detail);
  const main=merged(scene,'Fort Point • third-system fort and decommissioned light',shell,mat);
  const fittings=merged(scene,'Fort Point • embrasures, rails and parking court',detail,mat);
  return ({camera,quality})=>{
    if(!camera)return;
    const d=camera.position.distanceTo(main.geometry.boundingSphere.center);
    main.visible=d<3800;
    fittings.visible=d<(quality===0?540:1160);
  };
}

function parking(b){
  const random=rng(495321);
  const lot=[[-58.4,-1721],[-58.3,-1703],[-51,-1661],[-42,-1655],[-34,-1659],[-30,-1681],[-33,-1692],[-49,-1716],[-49,-1721]];
  slab(b,lot,null,4.43,.36,0x514e4b);
  const paint=[0x7a8585,0xc8c4bc,0xb7b9b8,0x36414d,0x242931,0x8c3d32,0x62666d,0xe6dbc6];
  const tyre=new T.CylinderGeometry(.328,.328,.23,8).rotateX(Math.PI/2);
  const hub=new T.CylinderGeometry(.184,.184,.25,7).rotateX(Math.PI/2);
  const profile=(points)=>{
    const g=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    return extrude(g,1).translate(0,0,-.5);
  };
  const shell=profile([[-2.17,.337],[-2.27,.58],[-2.14,.914],[-1.82,.997],
    [1.32,.92],[2.08,.78],[2.22,.56],[2.13,.36],[1.88,.282],[-1.89,.282]]);
  const sedan=profile([[-1.84,.897],[-1.09,1.42],[-.72,1.49],[.46,1.49],[1.38,.89]]);
  const wagon=profile([[-2.05,.879],[-1.92,1.61],[-1.77,1.72],[.52,1.72],[1.32,.89]]);
  const vehicle=(X,Z,angle)=>{
    const c=paint[Math.floor(random()*paint.length)];
    const truck=random()<.38;
    const scale=.94+random()*.129,s=Math.sin(angle),t=Math.cos(angle),q=yaw(angle);
    const at=(x,y,z)=>[X+(t*x+s*z)*scale,4.8+y*scale,Z+(t*z-s*x)*scale];
    const box=(x,y,z,w,h,d,color)=>b.box(...at(x,y,z),w*scale,h*scale,d*scale,color,q);
    const mesh=(geo,x,y,z,d,color)=>b.add(geo,...at(x,y,z),scale,scale,d*scale,color,q);
    mesh(shell,0,0,0,1.79,c);
    mesh(truck?wagon:sedan,0,0,0,1.671,0x293139);
    box(truck?-.67:-.263,truck?1.696:1.465,0,truck?2.48:1.39,.096,1.67,c);
    box(-.14,truck?1.31:1.18,0,.105,truck?.74:.56,1.69,c);
    box(-.034,.269,0,3.94,.134,1.69,0x232222);
    for(const e of [-1,1]){
      for(const k of [-1,1]){
        const x=1.36*k;
        mesh(tyre,x,.315,e*.825,1.,0x1a191a);
        mesh(hub,x,.315,e*.834,1.,0x77746e);
      }
      box(-2.197,.761,e*.61,.1,.181,.461,0x9e2d1b);
      box(2.12,.713,e*.61,.084,.142,.431,0xc5c0a7);
      box(.677,1.017,e*.893,.236,.106,.163,c);
    }
    box(-2.26,.531,0,.057,.174,.364,0xcfcab8);
    box(2.172,.58,0,.085,.202,.613,0x454446);
  };
  const row=(x,z,dx,dz,n,a)=>{
    for(let i=0;i<=n;i++){
      const X=x+dx*i,Z=z+dz*i,q=yaw(a);
      b.box(X,4.818,Z,5.31,.041,.108,0xadaaa3,q);
      if(i===n)break;
      const flip=x< -50?-1:1;
      b.box(X+dx*.5+flip*2.23,4.89,Z+dz*.5-flip*.45,.224,.193,1.67,0xa5a08e,q);
      if(random()>.744)continue;
      vehicle(X+dx*.5+random()*.35-.18,Z+dz*.5+random()*.24-.13,a+.08*random()-.046+(random()<.61?Math.PI:0));
    }
  };
  row(-54.13,-1714.23,.51,2.812,9,.18);
  row(-44.38,-1687,.61,2.836,9,.212);
  for(let i=0;i<12;i++)b.box(-57.52+i*.641,4.876,-1716.79,.306,.042,1.87,0x98968f);
  for(let i=0;i<15;i++){
    const x=-31.3-.77*i,z=-1682-1.85*i;
    b.box(x,5.13,z,.32,.891,.32,0x95846a);
    b.box(x,5.48,z,.36,.142,.36,0xcdad67);
  }
  // Broad stone walk in front of the barracks. Expansion joints are in
  // local façade coordinates, independent of the seawall parking pitches.
  const porch=wall(b,[-27,-1674.6],[35,-1708.1]);
  const s=porch.side;
  for(let i=0;i<19;i++){
    const pitch=porch.L/19;
    porch.box((i+.5)*pitch,4.712,s*1.925,pitch-.045,.244,3.91,0x857967);
    porch.box((i+.5)*pitch,4.779,s*3.991,pitch-.063,.29,.29,0x9c8e77);
  }
  for(const edge of [[-35.14,-1698.44],[-26.1,-1695.58],[-24.26,-1690.3]]){
    const [x,z]=edge;
    b.box(x,5.26,z,.73,1.126,.79,0x504b40);
    b.box(x,5.87,z,.82,.209,.84,0x726457);
  }
  // Low retaining wall follows the toe of the bluff, between the sally
  // port and the turn in Marine Drive. Keep the access road clear.
  const toe=[[-14.1,-1705.6],[-23,-1709.2],[-35.1,-1719.6],[-41.4,-1733.2],[-45.7,-1753.1],[-49,-1774]];
  slab(b,[...toe.slice(0,4),[-44.1,-1745],[-48.67,-1744],[-48.67,-1719.2],[-39.73,-1704.23],
    [-31.4,-1699.4],[-15.6,-1700.3]],null,4.26,.856,0x827868);
  const rubble=[0x786b58,0x907e67,0x756754,0x7f7865,0x736b59];
  for(let i=1;i<toe.length;i++){
    const {L,box}=wall(b,toe[i-1],toe[i]);
    const courses=i===1?5:i===2?4:i===3?3:4;
    box(L/2,4.46,0,L+.18,2.08,.69,0x5a5144);
    for(let k=0;k<courses;k++){
      let offset=0;
      while(offset<L-.04){
        const d=Math.min(L-offset,.78+1.13*random());
        const c=rubble[Math.floor(random()*rubble.length)];
        box(offset+d*.5,4.91+.369*k,.049*k,d-.029,.355,.947-.073*k+.086*random(),c);
        offset+=d;
      }
    }
    box(L/2,4.83+courses*.369,.148,L+.18,.196,.921,0x9e907e);
  }
}

function limePoint(scene,mat){
  const b=new Batch();
  const white=0xc8bfb0,shale=0x635950;
  const q=yaw(.078);
  b.box(-34.96,1.07,3.73,11.71,4.68,33.21,0x70665a,q);
  b.box(-34.96,3.34,3.73,12.26,.44,33.64,0x938775,q);
  b.box(-35.64,5.47,-4.35,8.9,4.14,12.32,white,q);
  b.box(-35.64,7.56,-4.35,9.33,.32,12.8,shale,q);
  b.box(-34.25,5.07,7.5,7.1,3.34,10.82,0xb5ac9e,q);
  b.box(-34.25,6.83,7.5,7.53,.29,11.14,shale,q);
  b.box(-37.1,8.74,-9.12,2.08,3.5,2.19,0xc8c0ae,q);
  b.box(-37.1,10.55,-9.12,2.45,.2,2.56,steel,q);
  b.add(new T.CylinderGeometry(.36,.49,.86,10),-37.1,11.08,-9.12,1,1,1,0xbec9bd);
  b.box(-35.66,5.1,-10.63,2.74,2.85,.54,0x5c5145,q);
  for(let i=0;i<4;i++){
    let z=-8.81+2.63*i;
    b.box(-40.08+(z+4.35)*.078,5.7,z,.33,1.57,1.28,0x404341,q);
    b.box(-40.09+(z+4.35)*.078,5.71,z,.47,.11,1.33,white,q);
  }
  for(const x of [-35.97,-34.26]){
    const horn=new T.CylinderGeometry(.42,.19,.91,10);
    horn.rotateX(-Math.PI/2);
    b.add(horn,x,7.08,-10.97,1,1,1,0x393b3a,q);
  }
  const walk=[[-34,3.98,15],[-32.52,4.15,27],[-26.74,5.11,38],[-25,5.18,59],[-24.79,5.38,92],[-23.77,5.85,111],[-13.33,5.94,130],[-12,6.15,160]];
  for(let i=1;i<walk.length;i++){
    const a=walk[i-1],c=walk[i];
    b.beam(...a,...c,2.27,.33,0x796f5f);
    b.beam(a[0]-1,a[1]+1.16,a[2],c[0]-1,c[1]+1.16,c[2],.082,.082,steel);
    const n=Math.ceil(Math.hypot(a[0]-c[0],a[2]-c[2])/3.1);
    for(let j=0;j<n;j++){
      const x=a[0]+(c[0]-a[0])*j/n,y=a[1]+(c[1]-a[1])*j/n,z=a[2]+(c[2]-a[2])*j/n;
      b.box(x-1,y+.52,z,.091,1.32,.091,steel);
      if(!(j%2))b.box(x,y*.46,z,.38,y*1.06,.41,0x6a5e54);
    }
  }
  return merged(scene,'Lime Point • fog signal house, horn pair and service walk',b,mat);
}

export function landmarks(scene,shared,waiting){
  const mat=masonry(shared);
  const stone=waiting?gorgeLight(shared,waiting):mat;
  const fort=fortPoint(scene,stone);
  const bluffs=southern(scene,stone,shared);
  const prison=alcatraz(scene,mat);
  const baker=fortBaker(scene,mat,shared);
  const fogSignal=limePoint(scene,mat);
  return state=>{
    fort(state);
    bluffs(state);
    if(state.camera)prison(state.camera);
    if(state.camera)baker(state.camera);
    if(state.camera)fogSignal.visible=state.camera.position.distanceTo(fogSignal.geometry.boundingSphere.center)<1210;
  };
}
