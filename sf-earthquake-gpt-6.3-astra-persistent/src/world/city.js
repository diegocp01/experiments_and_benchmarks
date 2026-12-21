import * as T from 'three';
import {air,output,binary} from './air.js';
import {Batch,painted,merged,yaw} from './material.js';
import records from '../../public/world/city.bin';

function neighborhoods(parent,shared,waiting){
  const material=new T.ShaderMaterial({
    uniforms:shared,
    vertexShader:`
      attribute vec4 site;
      attribute vec4 plan;
      attribute vec4 paint;
      attribute vec4 neighbors;
      varying vec3 world;
      varying vec3 n;
      varying vec4 tint;
      varying vec4 runs;
      void main(){
        vec3 q=position*vec3(plan.xy,site.w).xzy;
        mat2 rot=mat2(plan.z,-plan.w,plan.w,plan.z);
        world=site.xyz+vec3(rot*q.xz,q.y).xzy;
        n=vec3(rot*normal.xz,normal.y).xzy;
        tint=paint;
        // Street-level sun visibility varies across a single facade. The
        // four packed heights include the surrounding blocks and hills.
        vec2 edge=mix(neighbors.xz,neighbors.yw,position.x+.5);
        float shade=mix(edge.x,edge.y,position.z+.5)*1.5-.25;
        runs=vec4(q.x+q.z,q.y+.5*site.w,site.w,site.w*shade);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:air+`
      varying vec3 world;
      varying vec3 n;
      varying vec4 tint;
      varying vec4 runs;
      void main(){
        float seed=tint.a;
        vec3 paint=pow(max(tint.rgb,vec3(.03)),vec3(2.15));
        float tower=smoothstep(26.,61.,runs.z);
        float lit=smoothstep(-2.6,1.6,runs.y-runs.w);
        float light=sat(dot(n,sunVector))*lit;
        float land=sat(runs.y/runs.z);
        vec3 diffuse=vec3(.173,.221,.285)*(.16+.84*land);
        diffuse+=light*vec3(1.62,.906,.419)*(.29+.71*sqrt(land));
        vec3 stucco=mix(vec3(.213,.143,.092),vec3(.62,.568,.466),seed);
        vec3 office=mix(vec3(.091,.126,.164),vec3(.399,.39,.362),seed);
        vec3 base=mix(mix(stucco,office,tower),paint,.316);
        vec2 section=vec2(runs.x,runs.y-runs.z)*vec2(.377+.201*seed,.319-.047*tower);
        vec2 coverage=fwidth(section);
        vec2 windowSize=vec2(.227,.301)+vec2(.154,.087)*tower+vec2(.054,-.038)*seed;
        vec2 aa=clamp(coverage*.53,vec2(.013),vec2(.31));
        vec2 opening=1.-smoothstep(windowSize-aa,windowSize+aa,abs(fract(section)-.5));
        float avg=smoothstep(.29,.84,max(coverage.x,coverage.y));
        float windows=mix(opening.x*opening.y,windowSize.x*windowSize.y*4.,avg);
        float mullions=1.-smoothstep(.025,.08,min(fract(section.y),1.-fract(section.y)));
        base*=1.-mullions*(1.-avg)*(.141+.216*tower);
        vec3 v=normalize(cameraPosition-world);
        float flare=pow(sat(dot(n,normalize(v+sunVector))),71.);
        vec3 glass=vec3(.018,.034,.063)*(.38+tower)*(.54+.78*land);
        glass+=vec3(.041,.047,.052)*lit;
        float specular=.154+sq(fract(seed*5.37))*(.43+1.31*tower);
        glass+=vec3(1.,.577,.221)*flare*specular*lit;
        vec3 color=mix(base*diffuse,glass,windows);
        if(n.y>.45)color=paint*mix(vec3(.179,.21,.261),vec3(.682,.523,.414),lit);
        gl_FragColor=vec4(haze(color,world),1.);
        ${output}
      }`
  });
  let quality=2;
  waiting.push(binary(records).then(buf=>{
    const count=buf.byteLength/22,coords=new Int16Array(buf),bytes=new Uint8Array(buf);
    const groups=[[],[],[],[]];
    for(let j=0;j<count;j++){
      const x=coords[j*11]*.25;
      const h=(coords[j*11+3]-coords[j*11+2])*.1;
      const zone=x<-5100?0:x<-2250?1:x<-550?2:3;
      groups[zone].push([j,h]);
    }
    const unit=new T.BoxGeometry(1,1,1);
    unit.setIndex(Array.from(unit.index.array).filter((_,i)=>i<18||i>=24));
    groups.forEach((group,k)=>{
      group.sort((a,b)=>b[1]-a[1]);
      const N=group.length;
      const sites=new Float32Array(N*4),footprint=new Float32Array(N*4),tints=new Uint8Array(N*4),neighbors=new Uint8Array(N*4);
      const box=new T.Box3();
      const p=new T.Vector3();
      let tall=0;
      for(let i=0;i<N;i++){
        const [j,h]=group[i],b=j*11,r=i*4;
        const x=coords[b]*.25,z=coords[b+1]*.25,y=coords[b+2]*.1+h*.5;
        const ground=y-h*.5,top=y+h*.5;
        const angle=coords[b+6]/9700;
        sites[r]=x;sites[r+1]=y;sites[r+2]=z;sites[r+3]=h;
        footprint[r]=coords[b+4]*.1;footprint[r+1]=coords[b+5]*.1;
        footprint[r+2]=Math.cos(angle);footprint[r+3]=Math.sin(angle);
        tints.set(bytes.subarray(b*2+14,b*2+18),r);
        neighbors.set(bytes.subarray(b*2+18,b*2+22),r);
        box.expandByPoint(p.set(x,ground,z));box.expandByPoint(p.set(x,top,z));
        if(h>=23.)tall=i+1;
      }
      const g=new T.InstancedBufferGeometry();
      g.setIndex(unit.index);
      g.setAttribute('position',unit.attributes.position);
      g.setAttribute('normal',unit.attributes.normal);
      g.setAttribute('site',new T.InstancedBufferAttribute(sites,4));
      g.setAttribute('plan',new T.InstancedBufferAttribute(footprint,4));
      g.setAttribute('paint',new T.InstancedBufferAttribute(tints,4,true));
      g.setAttribute('neighbors',new T.InstancedBufferAttribute(neighbors,4,true));
      g.instanceCount=N;
      g.boundingSphere=box.expandByScalar(106).getBoundingSphere(new T.Sphere());
      const m=new T.Mesh(g,material);
      m.name=['Financial District','Marina and Russian Hill','Pacific Heights','Presidio and Richmond'][k];
      m.onBeforeRender=(renderer,scene,camera)=>{
        const d=box.distanceToPoint(camera.position);
        const outdoors=1-Math.min(1,d*.00029);
        const zoom=Math.max(0,camera.projectionMatrix.elements[5]-2);
        const fraction=Math.min(1,.48+.52*outdoors+zoom*.48);
        const reduction=camera.userData?.mirror ? .06 : [.29,.63,1][quality];
        g.instanceCount=Math.max(tall,Math.ceil(N*fraction*reduction));
      };
      parent.add(m);
    });
  }));
  return level=>{quality=level};
}
function californiaStreet(a){
  // The three podiums remain on their original DataSF parcels. Model the
  // upper stories separately where an oriented box loses the silhouette.
  const angle=.0676,c=Math.cos(angle),s=Math.sin(angle),q=yaw(angle);
  const point=(x,z)=>(u,y,v)=>[x+c*u+s*v,y,z-s*u+c*v];
  // 555 California, area 769. Carnelian stone fins run between angled
  // window bays on the four sides of the 52-storey shaft.
  const bank=point(-6236,-4296),granite=0x824f40,panes=[0x694a40,0x795849];
  a.box(...bank(0,127,0),65.8,232,38.1,granite,q);
  for(const side of [-1,1]){
    for(let i=0;i<=14;i++){
      const u=(i-7)*4.68;
      a.box(...bank(u,127,19.24*side),.64,232,1.89,granite,q);
      if(i<14)for(const e of [-1,1]){
        a.box(...bank(u+2.34+1.17*e,126.1,19.65*side),2.52,229,.43,panes[e>0?1:0],yaw(angle+.314*side*e));
      }
    }
    for(let i=0;i<8;i++){
      const v=(i-3.5)*4.67;
      a.box(...bank(33.1*side,126,v),1.16,228,4.13,panes[1],q);
      a.box(...bank(33.1*side,127,v-2.33),1.79,232,.71,granite,q);
    }
  }
  a.box(...bank(0,243,0),62.71,4.8,35.76,0x77483b,q);
  a.box(...bank(-4,246.5,0),37,3.35,17,0x785c50,q);
  // 345 California, area 518. Two hotel towers, their glazed skybridges
  // and the paired slender roof spires rise above the office block.
  const hotel=point(-6531,-4269),stone=0xada99d,glass=0x687b88;
  a.box(...hotel(0,89,0),63,124,38.6,stone,q);
  a.box(...hotel(0,90,0),53,126,41.3,glass,q);
  for(const e of [-1,1]){
    const U=e*17.8;
    a.box(...hotel(U,162.8,0),24,57.1,24,0xa7a49d,yaw(angle+Math.PI*.25));
    a.box(...hotel(U,163,0),23.48,58.7,23.48,glass,q);
    a.box(...hotel(U,192.72,0),17.9,3.4,17.9,stone,yaw(angle+Math.PI*.25));
    a.beam(...hotel(U,193.2,0),...hotel(U,215.8,0),1.54,1.54,stone,6);
    a.box(...hotel(e*31.6,89,0),3.1,125,22,0x958f85,q);
  }
  for(let j=0;j<11;j++)a.box(...hotel(0,152.3+j*3.47,0),12.37,2.68,8.8,0x8f9cac,q);
  // 101 California, area 392. The circular shaft occupies the southwest
  // edge of the footprint beside the low triangular street atrium.
  const center=point(-6755,-4257);
  a.beam(...center(0,24,0),...center(0,185.4,0),54.7,54.7,0x867b74,40);
  for(let i=0;i<41;i++){
    const phi=i*Math.PI*2/41;
    a.box(-6755+27.22*Math.cos(phi),105.3,-4257-27.22*Math.sin(phi),
      1.21,157.71,2.9,i%3?0x636d75:0x7b7470,yaw(phi+.294));
  }
  a.beam(...center(0,185.1,0),...center(0,188,0),45.6,45.6,0x847673,24);
  a.box(...center(2,189,-1),19.72,3.22,13.66,0x8a8580,q);
}
function downtown(scene,shared){
  const a=new Batch(),mat=painted(shared,{facades:true});
  const base=0x85969c,trim=0xb7bfc2;
  // Salesforce Tower has a swelling, radiused plan, a taper near its upper
  // floors and a luminous stainless-steel crown well above the top office.
  const x=-6806.6,z=-4610.5;
  for(const [h0,h1,r0,r1,c] of [[0,115,37,39,base],[115,232,39,33.2,0x8195a4],[232,298,33.2,26.5,0x768da1],[298,332,26.5,21.5,trim]]){
    a.add(new T.CylinderGeometry(r1,r0,h1-h0,20,1,true),x,(h0+h1)*.5,z,1,1,1,c);
  }
  a.beam(x,330,z,x,332,z,43,43,0xcbced3,20);
  // 181 Fremont and the diagonal bracing on its faceted north wall.
  const h=-6944,b=-4640;
  a.box(h,115,b,41,230,44,0x627b8b,yaw(.27));
  a.beam(h-18,195,b,h+4,249,b,23,29,trim);
  for(let i=0;i<4;i++)a.beam(h+(i%2?-15:15),62+i*42,b+23,h+(i%2?15:-15),104+i*42,b+23,2,2,trim);
  // Transamerica Pyramid, its projecting elevator shafts and beacon.
  a.add(new T.CylinderGeometry(1.4,45,258,4,1,true),-6249,138,-3957,1,1,1,0xe3d9c7,yaw(.649));
  for(const j of [-1,1])a.box(-6249+j*13,152,-3957,6,116,15,0xc6b499,yaw(.145));
  a.beam(-6249,248,-3957,-6249,269,-3957,3.1,3.1,0xe9d4b5,6);
  // Coit Tower and its colonnaded crown.
  a.add(new T.CylinderGeometry(6.3,8.7,60,14),-6161,113,-3142,1,1,1,0xeacfa6);
  a.beam(-6161,136,-3142,-6161,148,-3142,15,15,0xe3d3bd,14);
  a.beam(-6161,139,-3142,-6161,144,-3142,15.2,15.2,0x837766,14);
  californiaStreet(a);
  merged(scene,'Market Street and Telegraph Hill',a,mat);
  const mast=new Batch();
  const stations=[249,304,371,416,461,489,551];
  const stroke=0xb2b3ad,red=0xb9503b;
  const radial=(a,y,r)=>[-1562+Math.cos(a)*r,y,-7968+Math.sin(a)*r];
  for(let i=0;i<3;i++){
    const angle=i*2*Math.PI/3;
    for(let j=0;j<stations.length-1;j++){
      const a=stations[j],b=stations[j+1],r0=34-j*3,r1=j===5?r0:r0-3;
      mast.beam(...radial(angle,a,r0),...radial(angle,b,r1),j===5?3:6,j===5?3:6,j%2?red:stroke,5);
      if(j<5){
        mast.beam(...radial(angle,a,r0),...radial(angle+2*Math.PI/3,b,r1),1.65,1.65,stroke);
        mast.beam(...radial(angle,b,r1),...radial(angle+2*Math.PI/3,b,r1),4.2,4.2,red);
      }
    }
  }
  merged(scene,'Sutro Tower',mast,painted(shared));
}

function bayBridge(scene,shared){
  const a=new Batch(),steel=0x879298,concrete=0x9b968a,group=new T.Group();
  // Station zero is the double anchorage W4, located from the 2022 ortho.
  // HAER CA-32 gives two 2,310 ft main spans, each between 1,160 ft sides.
  group.position.set(-8568,0,-3803);
  group.rotation.y=-Math.atan2(.70076,-.713398);
  scene.add(group);
  const side=1160*.3048,main=2310*.3048,inner=29+side,outer=inner+main,end=outer+side;
  const deck=s=>69.43-.00000668*s*s;
  const zAxis=new T.Vector3(0,0,1);
  for(let s=-1920;s<1570;s+=92){
    const t=s+92,lo=deck(s),hi=deck(t),y=(lo+hi)*.5,x=s+46;
    const q=new T.Quaternion().setFromAxisAngle(zAxis,Math.atan2(hi-lo,92));
    a.box(x,y-1,0,92.45,2,27.7,steel,q);
    a.box(x,y-8.15,0,92.45,2.49,27.7,0x777d7e,q);
    a.box(x,y-4.63,0,92.45,6.31,21.74,0x4d5659,q);
    if(s< -end||s>end)a.box(s,lo*.5-5,0,9,lo,27.6,concrete);
  }
  a.box(0,41.7,0,58,96.6,40,concrete);
  a.box(0,7.4,0,63,14.9,44,0x767575);
  const crown=s=>s<790?165:151.6;
  for(const dir of [-1,1]){
    for(const dist of [inner,outer]){
      const s=dir*dist,top=crown(dist);
      a.box(s,3.1,0,21.9,17.55,39.3,concrete);
      a.box(s,1.2,0,28.9,3,43.6,0x71706a);
      for(const v of [-1,1])a.beam(s,11.2,16.3*v,s,top,13.9*v,8.6,6.23,steel);
      for(let j=0;j<5;j++){
        const y=13+(top-18)*j/5,h=(top-18)/5;
        a.box(s,y,0,6.5,4.1,30,steel);
        for(const v of [-1,1])a.beam(s,y,v*14.5,s,y+h,-v*14.5,2.94,2.45,steel);
      }
      a.box(s,top-3.8,0,7.3,5.4,31,steel);
    }
    const cable=s=>{
      if(s<inner)return 88.+(crown(inner)-88.)*((s-29)/side)**1.35;
      if(s>outer)return 73.+(crown(outer)-73.)*((end-s)/side)**1.24;
      const u=(s-inner)/main;
      return crown(inner)*(1-u)+crown(outer)*u-334*u*(1-u);
    };
    for(const [start,run,n] of [[29,side,8],[inner,main,20],[outer,side,8]]){
      for(let j=0;j<n;j++){
        const s=start+run*j/n,t=start+run*(j+1)/n;
        for(const v of [-13.7,13.7]){
          a.beam(dir*s,cable(s),v,dir*t,cable(t),v,1.76,1.76,steel);
          if(j)a.beam(dir*s,deck(s),v,dir*s,cable(s),v,.85,.85,0x687a85);
        }
      }
    }
  }
  merged(group,'Yerba Buena • Bay Bridge west crossing',a,painted(shared));
}

export function city(scene,shared,waiting){
  const update=neighborhoods(scene,shared,waiting);
  downtown(scene,shared);
  bayBridge(scene,shared);
  return update;
}
