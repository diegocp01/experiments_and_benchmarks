import * as T from 'three';
import {Batch,merged,painted,yaw,rng} from './material.js';
import {parkway,marineDrive,waldoGrade} from './routepoints.js';
import {air,output} from './air.js';

// Centreline and shoulders share the same survey spline with the cut/fill
// pass used on the terrain. The north tip matches the in-game lane centres,
// sidewalk and divider where the physically simulated span finishes.
function route(points){
  const chain=[];
  let d=0;
  for(let i=0;i<points.length;i++){
    const [x,y,z]=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(i+1,points.length-1)];
    const dx=b[0]-a[0],dz=b[2]-a[2],n=Math.hypot(dx,dz);
    d+=Math.hypot(x-a[0],z-a[2]);
    const u=-dz/n,v=dx/n;
    chain.push({x,y,z,u,v,d,q:yaw(Math.atan2(-v,u)),at:(l,h)=>[x+l*u,y+h,z+l*v]});
  }
  return chain;
}
function pavement(chain,highway){
  const pos=[],uv=[],indices=[];
  const bands=highway?[
    [-13.18,-1.39],[-13.18,1.31],[-12.96,1.31],[-12.96,.079],[-9.6,.079],[-9.59,.51],[-9.40,.51],[-9.4,0],
    [-.151,0],[-.151,.68],[.151,.68],[.151,0],
    [9.4,0],[9.4,.51],[9.59,.51],[9.6,.079],[12.96,.079],[12.96,1.31],[13.18,1.31],[13.18,-1.39],[-13.18,-1.39]
  ]:[[-4.64,-1.91],[-4.64,.11],[-4.1,.11],[-4.1,0],[4.1,0],[4.1,.19],[4.67,.19],[4.67,-1.91],[-4.64,-1.91]];
  const cols=bands.length;
  for(let i=0;i<chain.length;i++){
    const p=chain[i];
    for(let j=0;j<cols;j++){
      const [u,h]=bands[j];
      pos.push(...p.at(u,h));
      uv.push(u,p.d+2133.333,h);
      if(i&&j){
        const id=i*cols+j;
        indices.push(id-cols-1,id-cols,id,id-cols-1,id,id-1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('station',new T.Float32BufferAttribute(uv,3));
  g.setIndex(indices);
  return g;
}
function asphalt(shared,wide){
  return new T.ShaderMaterial({
    uniforms:shared,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 station;
      varying vec3 crossfall;
      varying vec3 world;
      void main(){
        crossfall=station;
        world=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:air+`
      varying vec3 crossfall;
      varying vec3 world;
      void main(){
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        float x=abs(crossfall.x),s=crossfall.y;
        vec3 tint=texture2D(front,crossfall.xy*vec2(.03,.007)).rgb;
        vec3 grain=texture2D(front,crossfall.xy*vec2(.215,.156)).rgb;
        vec3 color=vec3(.071,.071,.072)*(.64+.45*tint.r+.28*grain.g);
        float aa=max(.014,.51*fwidth(x));
        float boundary=${wide?'9.097':'3.85'};
        float side=1.-smoothstep(.04,.11+aa,abs(x-boundary));
        float dash=1.-smoothstep(.14,.66,abs(mod(s+2.1,12.)-6.)-1.47);
        float center=1.-smoothstep(.055,.094+aa,abs(x-${wide?'.35':'.13'}));
        float stripe=1.-smoothstep(.05,.098+aa,abs(fract(x/3.16+.5)-.5)*3.16);
        float lines=max(side,${wide?'dash*stripe':'0.'});
        color=mix(color,vec3(.547,.536,.489),lines);
        color=mix(color,vec3(.76,.474,.119),center);
        if(abs(crossfall.z)>.001){
          color=vec3(.267,.235,.203)*(.72+tint.g*.49);
          if(x>12.65&&crossfall.z>.18&&s<2194.)color=vec3(.32,.061,.025);
        }
        float shade=.72+.28*smoothstep(.04,.67,abs(x-boundary));
        vec3 light=mix(vec3(.171,.189,.246),vec3(.548,.582,.678),n.y*.5+.5);
        light+=vec3(1.51,.86,.472)*sat(dot(n,sunVector));
        gl_FragColor=vec4(haze(color*light*shade,world),1.);
        ${output}
      }`
  });
}

function highwayDetails(chain,b){
  const steel=0x6e716d;
  for(let i=1;i<chain.length;i++){
    const p=chain[i];
    if(i%7===2&&p.x< -389&&p.x> -1012){
      for(let side of [-1,1]){
        const [x,y,z]=p.at(side*7.2,-1.32);
        b.box(x,y/2,z,2.48,y+1,3.72,0x8e877e,p.q);
        b.box(x,y-1.04,z,8.86,2.37,3.95,0x9f9789,p.q);
      }
    }
    if(i%8===0&&p.x> -973){
      for(let e of [-1,1]){
        const base=p.at(12.5*e,.14),tip=p.at(12.5*e,10.21);
        b.beam(...base,...tip,.143,.143,steel);
        b.beam(...tip,...p.at(10.4*e,10.93),.128,.128,steel);
        b.box(...p.at(10.1*e,10.91),1.13,.27,.47,0xc4c1b4,p.q);
      }
    }
  }
  // Northern portal of the tunnel under the Presidio. The road continues
  // through the DEM cut behind the opening.
  const p=chain.find(a=>a.x< -990);
  b.box(...p.at(0,6.81),31.1,1.53,15.62,0xa39a88,p.q);
  b.box(...p.at(0,6.17),28.3,.71,16.21,0x68625c,p.q);
  for(const e of [-1,0,1]){
    b.box(...p.at(e*13.72,3.34),1.34,7.23,15.71,0x93897e,p.q);
  }
}
function waterfront(chain,b){
  const timber=0x615244;
  for(let i=1;i<chain.length;i++){
    const a=chain[i-1],p=chain[i];
    if(i<6)continue;
    b.beam(...a.at(-4.39,.92),...p.at(-4.39,.92),.095,.14,0x665e54);
    b.box(...a.at(-4.39,.59),.12,.89,.12,0x594839,a.q);
  }
  // Torpedo Wharf and the timber breakwater off the west end of Crissy Field.
  const walkway=(x,z,X,Z,width)=>{
    const u=X-x,v=Z-z,L=Math.hypot(u,v),dx=u/L,dz=v/L;
    const q=yaw(-Math.atan2(v,u));
    const point=(s,y,t)=>[x+s*dx-dz*t,y,z+s*dz+dx*t];
    b.box(...point(L/2,3.39,0),L,.67,width,0x8e7d63,q);
    for(let e of [-1,1]){
      b.box(...point(L*.5,4.71,e*width*.48),L,.11,.12,0x827764,q);
      for(let s=1;s<L;s+=5.25)b.box(...point(s,1.94,e*width*.46),.4,5.61,.4,timber,q);
    }
  };
  walkway(-542,-1951,-609,-1860,10.65);
  walkway(-605,-1859,-647,-1876,17.4);
}

function northDetails(chain,details){
  const post=0x72736b,concrete=0xa09b90;
  for(let i=6;i<chain.length-10;i+=10){
    const p=chain[i];
    for(const side of [-1,1]){
      details.beam(...p.at(12.51*side,.1),...p.at(12.51*side,9.16),.16,.16,post);
      details.beam(...p.at(12.51*side,9.16),...p.at(10.3*side,9.63),.14,.14,post);
      details.box(...p.at(10.08*side,9.61),1.12,.31,.47,0xcac2b4,p.q);
    }
  }
  // Twin bores at the top of Waldo Grade. The color bands on their south
  // faces are a familiar landmark to drivers emerging from San Francisco.
  const p=chain.find(a=>a.z>1988);
  const offset=(side,h,len)=>{
    const point=p.at(side,h+.059*len);
    point[0]+=p.v*len;
    point[2]-=p.u*len;
    return point;
  };
  const lining=new T.CylinderGeometry(1,1,1,26,1,true,Math.PI/2,Math.PI).rotateX(Math.PI/2);
  const back=new T.CircleGeometry(1,24,0,Math.PI);
  const bands=[0x7e5984,0x52789e,0x6e924d,0xf3ba4c,0xd77137,0xb74b42];
  for(const s of [-1,1]){
    const x=s*6.62;
    details.add(lining,...offset(x,2.24,18),6.1,5.79,36,0x262726,p.q);
    details.add(lining,...offset(x,2.24,9.14),7.54,7.16,18.26,concrete,p.q);
    details.add(back,...offset(x,2.24,14.3),6.21,5.91,1,0x111417,p.q);
    details.box(...offset(x,.84,14.3),12.4,3.03,.46,0x111417,p.q);
    for(let k=0;k<3;k++){
      const h=3.86,u=x+s*5.63;
      details.box(...offset(u,h,2.44+k*4.2),.32,.21,1.42,0xffc278,p.q);
    }
    for(let j=0;j<bands.length;j++){
      const radius=6.06+j*.244;
      const strip=new T.RingGeometry(radius,radius+.25,28,1,0,Math.PI);
      const attr=strip.attributes.position;
      // Both painted arches terminate on the same narrow central pier.
      for(let i=0;i<attr.count;i++)attr.setX(i,s*Math.max(-6.602,s*attr.getX(i)));
      details.add(strip,...offset(x,2.24,-.027),1,.95,1,bands[j],p.q);
    }
    details.box(...offset(12.86*s,1.16,7.4),.31,2.55,14.6,0x353535,p.q);
    details.box(...offset(.433*s,1.04,7.4),.19,2.56,14.6,0x363534,p.q);
    for(let j=0;j<5;j++){
      details.box(...offset(14.64*s,.12+.535*j,-.03),2.354,.029,.033,0x7c756f,p.q);
    }
    details.box(...offset(13.25*s,.68,13),1.07,3.52,26,concrete,p.q);
    details.box(...offset(14.72*s,.83,3),2.44,8.1,6,concrete,p.q);
  }
  details.box(...offset(0,1.52,13),1.04,5.6,26,concrete,p.q);
}

function taxiMesh(){
  // Distant traffic and foreground traffic share a lane, paint and braking
  // record. Switch only the index range when a free camera approaches.
  const z=[-2.24,-2.11,-1.36,-.81,.82,1.6,2.07,2.23];
  const h=[.72,.91,.97,1.47,1.49,1.05,.95,.72];
  const pos=[],ix=[],trim=[];
  for(let i=0;i<z.length;i++){
    const wide=i===0||i===7?.87:.976;
    for(const [x,y] of [[-wide,.17],[-wide,.81],[-wide*.84,h[i]],[wide*.84,h[i]],[wide,.81],[wide,.17]])pos.push(x,y,z[i]);
    if(i)for(let j=0;j<5;j++){
      const k=i*6+j;
      ix.push(k,k+1,k-6,k-6,k+1,k-5);
    }
  }
  for(let e of [0,42])ix.push(e,e+1,e+4,e,e+4,e+5);
  const count=ix.length;
  const levels=[
    [-2.27,.661,.714],[-2.194,.809,.84],[-2.065,.876,.918],
    [-1.59,.894,.936],[-1.328,.945,.938],[-.714,1.41,.932],
    [-.441,1.469,.934],[.324,1.488,.946],[.793,1.426,.948],
    [1.431,1.019,.957],[1.693,.941,.951],[2.073,.922,.918],
    [2.229,.835,.843],[2.276,.686,.783]
  ];
  const first=pos.length/3;
  let stride=0;
  for(const [depth,roof,w] of levels){
    const belt=Math.min(.831,roof-.098);
    const profile=[[.858*w,.173],[.995*w,.331],[w,belt-.109],[.967*w,belt],
      [.817*w,roof-.068],[.677*w,roof-.021]];
    const cross=profile.map(([x,y])=>[-x,y]).concat([[0,roof]],profile.slice().reverse());
    stride=cross.length;
    for(const [x,y] of cross)pos.push(x,y,depth);
    const base=pos.length/3-stride;
    if(base>first)for(let j=0;j<stride;j++){
      const a=j+base,b=(j+1)%stride+base;
      ix.push(a,b,a-stride,a-stride,b,b-stride);
    }
  }
  for(const cap of [first,pos.length/3-stride]){
    for(let j=1;j<stride-1;j++)ix.push(cap,cap+j,cap+j+1);
  }
  trim.push(...new Array(pos.length/3).fill(0));
  const attach=(geom,part)=>{
    const base=pos.length/3;
    pos.push(...geom.attributes.position.array);
    trim.push(...new Array(geom.attributes.position.count).fill(part));
    for(const k of geom.index.array)ix.push(base+k);
  };
  for(const side of [-1,1]){
    for(const axle of [-1.412,1.42]){
      const wheel=new T.CylinderGeometry(.324,.324,.233,11).rotateZ(Math.PI*.5);
      attach(wheel.translate(.843*side,.327,axle),1);
    }
    const stalk=new T.BoxGeometry(.254,.115,.178).translate(.967*side,.936,-.761);
    attach(stalk,2);
  }
  attach(new T.PlaneGeometry(2.178,4.809).rotateX(-Math.PI*.5).translate(0,.044,0),3);
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('trim',new T.Uint8BufferAttribute(trim,1));
  g.setIndex(ix);
  g.userData={count,close:ix.length-count};
  return g;
}
function roadUsers(scene,shared,chains,north=false){
  const lane=[],color=[],rnd=rng(73208);
  const n=chains[0].length;
  const table=new Float32Array(n*chains.length*4);
  const bounds=new T.Box3(),point=new T.Vector3();
  const paint=[0x8e9698,0x394458,0x928684,0xc2c1bc,0xb7b4a9,0xd2d1c9,0x812f28,0x465970,0x252a31,0x4e4c45];
  for(let k=0;k<chains.length;k++){
    const chain=chains[k];
    for(let j=0;j<chain.length;j++){
      const p=chain[j],b=(k*n+j)*4;
      table.set([p.x,p.y,p.z,0],b);
      bounds.expandByPoint(point.set(p.x,p.y,p.z));
    }
    const length=chain.at(-1).d;
    for(let e of [1,-1])for(let l=0;l<(k?1:3);l++){
      const speed=k?6.56:10.92+l*1.29;
      const available=length-(north?21:k?24:38);
      const spacing=k?32:19.2+l*2.3;
      for(let d=27+rnd()*17;d<available;d+=spacing){
        const slot=d+rnd()*4.3;
        // Progressively compress spacing at the unseen queue ahead. No
        // endpoint wrapping or spawning is necessary in the camera's view.
        const v=Math.min(speed,(length-slot)*.0184);
        lane.push(e*(k?1.85:1.58+3.16*l),e>0?slot:length-slot,k,v*e);
        const c=new T.Color(paint[Math.floor(rnd()*paint.length)]);
        color.push(c.r,c.g,c.b,rnd());
      }
    }
  }
  const lanes=new T.DataTexture(table,n,chains.length,T.RGBAFormat,T.FloatType);
  lanes.needsUpdate=true;
  const g=taxiMesh();
  g.setAttribute('lane',new T.InstancedBufferAttribute(new Float32Array(lane),4));
  g.setAttribute('lacquer',new T.InstancedBufferAttribute(new Float32Array(color),4));
  g.instanceCount=lane.length/4;
  g.boundingSphere=bounds.expandByScalar(19).getBoundingSphere(new T.Sphere());
  const scale=chains.map(chain=>(chain.length-1)/chain.at(-1).d);
  const material=new T.ShaderMaterial({
    uniforms:{...shared,lineMap:{value:lanes}},side:T.DoubleSide,
    vertexShader:`
      attribute vec4 lane;
      attribute vec4 lacquer;
      attribute float trim;
      uniform float hour;
      uniform sampler2D lineMap;
      varying vec3 local;
      varying vec3 world;
      varying vec3 paint;
      varying float brakes;
      varying vec2 finish;
      vec3 at(int i){return texelFetch(lineMap,ivec2(i,int(lane.z)),0).rgb;}
      void main(){
        float start=21.2+.14*lacquer.a+min(lane.y*.0018,2.9);
        float stop=2.77+.29*lacquer.b;
        float elapsed=clamp(hour-start,0.,stop);
        float integrated=min(hour,start)+elapsed*(1.-.5*elapsed/stop);
        brakes=smoothstep(0.,.19,hour-start);
        float s=lane.y+integrated*lane.w;
        float t=s*mix(${scale[0]},${scale[1]??scale[0]},lane.z);
        int j=int(floor(t));
        vec3 a=at(j),b=at(j+1);
        vec3 along=normalize(b-a);
        vec3 side=normalize(vec3(-along.z,0.,along.x));
        local=position;
        paint=lacquer.rgb;
        finish=vec2(trim,lacquer.a);
        vec3 shape=position;
        // The longer rear roofline belongs to a wagon. Keep the wheelbase
        // and contact patch independent of the greenhouse height.
        shape.z+=smoothstep(.54,.87,lacquer.a)*smoothstep(.93,1.44,position.y)*smoothstep(.03,.79,position.z)*.694;
        shape*=vec3(.931+lacquer.a*.101,.992+.147*lacquer.a,.913+.161*lacquer.a);
        world=mix(a,b,fract(t))+side*lane.x+sign(lane.w)*(side*shape.x-along*shape.z);
        world.y+=shape.y;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:air+`
      varying vec3 local;
      varying vec3 world;
      varying vec3 paint;
      varying float brakes;
      varying vec2 finish;
      void main(){
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        float x=abs(local.x),y=local.y,z=local.z,w=abs(z);
        vec3 view=normalize(cameraPosition-world);
        vec3 halfDir=normalize(view+sunVector);
        float tunnel=smoothstep(1984.,1996.,world.z);
        float sun=sat(dot(n,sunVector))*(1.-tunnel);
        float reflectance=pow(1.-sat(dot(n,view)),4.);
        float spec=pow(sat(dot(n,halfDir)),95.);
        float angle=reflect(-view,n).y;
        vec3 tint=paint;
        float glass=0.;
        vec3 lamps=vec3(0.);
        vec2 radial=vec2(w-1.416,y-.327);
        float r=length(radial);
        if(finish.x<.5){
          bool side=x>.741;
          if(y<.281||(r<.367&&side))tint=vec3(.012,.013,.016);
          if(y>.928&&y<1.416&&w<1.477){
            bool post=side&&(abs(z-.05)<.066||abs(z-.846)<.057||abs(z+.921)<.059);
            post=post||(x>.706&&w>.748);
            tint=post?vec3(.008):vec3(.018,.029,.043);
            glass=post?.04:1.;
          }
          if(side&&abs(z-.067)<.012&&y>.302&&y<.91)tint*=.45;
          if(side&&y>.764&&y<.798&&(abs(z+.101)<.081||abs(z-.793)<.082))tint*=.443;
          if(w>2.115){
            float tail=step(0.,z);
            float wing=y+.103*x;
            if(wing<.783&&wing>.584&&x>.496&&x<.875){
              tint=tail>.5?vec3(.224,.009,.004):vec3(.079,.103,.119);
              float led=1.-smoothstep(.015,.051,abs(wing-.681));
              lamps=mix(vec3(1.,.811,.57)*(1.64+.86*tunnel),vec3(1.,.031,.009)*(.318+4.3*brakes),tail)*(.24+.76*led);
            }else if(tail<.5&&x<.521&&y>.24&&y<.57){
              tint=vec3(.012+.027*step(.84,fract(y*31.)));
            }
            if(x<.203&&abs(y-mix(.367,.542,tail))<.073){
              tint=vec3(.597,.574,.535);
              if(x<.17&&abs(y-mix(.367,.542,tail))<.03)tint*=.24+.61*step(.54,fract(x*29.));
            }
          }
        }else if(finish.x<1.5){
          tint=vec3(.012,.013,.015);
          if(r<.218&&x>.942){
            float spoke=abs(sin(5.*atan(radial.y,radial.x)));
            float alloy=max(step(.186,r),step(spoke,.691));
            tint=mix(vec3(.022,.026,.032),vec3(.384,.381,.378),alloy);
          }
        }else if(finish.x<2.5){
          if(z>-.72)tint=vec3(.029,.041,.048);
        }
        vec3 light=vec3(.341,.392,.485)+sun*vec3(1.624,.939,.497);
        light*=1.-.72*tunnel;
        vec3 col=tint*light*mix(.43,1.,smoothstep(.095,.74,y));
        vec3 reflected=mix(vec3(.017,.022,.031),vec3(.164,.196,.269),smoothstep(-.1,.78,angle));
        float cloudy=.73+.177*finish.y+.16*sat((y-.92)*2.);
        col+=reflected*(glass*.38*cloudy+.33*reflectance+.062);
        col+=vec3(1.,.671,.372)*spec*(.325+glass*1.33)*(1.-tunnel)+lamps;
        if(finish.x>2.5){
          float reach=max(x*.919,w*.415);
          col=mix(vec3(.004,.005,.007),vec3(.058,.044,.037),smoothstep(.699,1.,reach));
        }
        gl_FragColor=vec4(haze(col,world),1.);
        ${output}
      }`
  });
  const fleet=new T.Mesh(g,material);
  fleet.name=north?'Waldo Grade • braking traffic':'Presidio and Marine Drive • braking traffic';
  fleet.onBeforeRender=(_renderer,_scene,camera)=>{
    const close=!camera.userData?.mirror&&bounds.distanceToPoint(camera.position)<272;
    const {count,close:high}=g.userData;
    g.setDrawRange(close?count:0,close?high:count);
  };
  scene.add(fleet);
}

export function coastalRoads(scene,shared){
  const chains=[route(parkway),route(marineDrive)];
  const details=new Batch();
  for(let i=0;i<chains.length;i++){
    const main=i===0;
    const m=new T.Mesh(pavement(chains[i],main),asphalt(shared,main));
    m.name=main?'Presidio Parkway • US 101':'Marine Drive';
    scene.add(m);
  }
  highwayDetails(chains[0],details);
  waterfront(chains[1],details);
  merged(scene,'Presidio • viaduct supports, tunnel and timber wharf',details,painted(shared));
  roadUsers(scene,shared,chains);
  const highway=route(waldoGrade),north=new Batch();
  const road=new T.Mesh(pavement(highway,true),asphalt(shared,true));
  road.name='US 101 • Waldo Grade';
  scene.add(road);
  northDetails(highway,north);
  merged(scene,'Marin • Robin Williams Tunnel',north,painted(shared));
  roadUsers(scene,shared,[highway],true);
}
