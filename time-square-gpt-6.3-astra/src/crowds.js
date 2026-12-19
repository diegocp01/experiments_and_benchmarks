import * as T from 'three';
import {painted} from './platforms.js';

// Standing spectators occupy pockets by store windows and theatre entrances.
// Keep the separate groups at different depths so they parallax with the
// pillars, railings, and pedestrians in front of the shops.
export function crowds(scene,images){
  const audience=new T.Group();
  scene.add(audience);
  const materials=images.slice(3,5).map(image=>{
    const map=new T.Texture(image);
    map.colorSpace=T.SRGBColorSpace;
    map.needsUpdate=true;
    map.anisotropy=8;
    return new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.43,vertexColors:true});
  });
  const shadow=new T.MeshBasicMaterial({map:painted(128,64,c=>{
    c.scale(2,1);
    const fade=c.createRadialGradient(32,32,0,32,32,32);
    fade.addColorStop(0,'#030308ed');fade.addColorStop(.63,'#02030a96');fade.addColorStop(1,'#01030700');
    c.fillStyle=fade;c.fillRect(0,0,64,64);
  }),transparent:true,depthWrite:false});
  let groups=0;
  // Camera-facing relief follows the actual people in each photo, with
  // varying depths across backs, shoulders, shopping bags and umbrellas.
  // Separate patches can take different angles at the corners of the block.
  const profiles=[
    [79,192,310,401,494,588,718,867,1044,1150,1243,1374,1513,1650,1742,1848,1950,2087],
    [148,349,454,596],[876,1058,1208],[1507,1656,1739,1910,2057]
  ];
  const offsets=[[-.07,.01,.07,-.07,-.02,.09,0,.04,-.05,0,.06,-.04,.03,.07,-.05,.01,.05,-.04],
    [.01,.075,-.088,0],[-.035,.09,-.042],[-.02,.08,-.064,.01,.073]];
  const tints=[0xfff8ef,0xffede8,0xecefff,0xdcecff,0xffe7dc,0xe0e7ff];
  function add(x,z,angle,type,scale=1,reverse=false,base=0){
    // Pixel coordinates delimit separated groups in the second atlas.
    const [l,r]=[[0,2172],[12,740],[742,1375],[1377,2171],[0,680],[733,1332],[1340,2170]][type];
    const queue=type===0||type>=4;
    const foot=queue?44:17;
    const h=scale*(queue?2.42:2.04),w=h*(r-l)/(724-foot);
    const plane=new T.PlaneGeometry(w,h,type?44:156,12);
    const tint=new T.Color(tints[groups++%tints.length]);
    const color=[];
    const centers=profiles[queue?0:type];
    const levels=offsets[queue?0:type];
    const uv=plane.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const u=reverse?1-uv.getX(i):uv.getX(i);
      const pixel=l+u*(r-l),v=uv.getY(i);
      let depth=0,total=0;
      const radius=type===2?121:85;
      for(let j=0;j<centers.length;j++){
        const t=(pixel-centers[j])/radius,k=Math.exp(-t*t*1.27);
        depth+=levels[j]*k;
        total+=k;
      }
      depth=depth/Math.max(total,.001)+Math.min(.075,.057*total)*Math.sin(v*Math.PI);
      plane.attributes.position.setZ(i,depth);
      color.push(tint.r*(.91+.1*v),tint.g*(.91+.12*v),tint.b*(.91+.18*v));
      uv.setXY(i,pixel/2172,(foot+v*(724-foot))/724);
    }
    plane.setAttribute('color',new T.Float32BufferAttribute(color,3));
    const group=new T.Group();
    const people=new T.Mesh(plane,materials[+!queue]);
    people.position.y=h/2-.012;
    group.add(people);
    const contact=new T.Mesh(new T.PlaneGeometry(w*1.17,.84),shadow);
    contact.rotation.x=-Math.PI/2;contact.position.y=.021;
    group.add(contact);
    group.position.set(x,base,z);group.rotation.y=angle;audience.add(group);
  }
  // Keep waiting groups behind the display glass. Every person out
  // on these sidewalks is an articulated walker with an escape path.
  add(-16.62,-5.62,1.48,1,.96,false,.05);
  add(-16.83,1.3,1.56,2,.96,true,.05);
  add(-16.63,18.4,1.6,3,.96,false,.05);
  add(16.72,-8.6,-1.57,2,.99,false,.05);
  add(16.58,-3.27,-1.54,3,.99,true,.05);
  add(16.65,14.54,-1.59,1,.98,true,.05);
  // Duffy Square's stairs face down Broadway, each row standing on a
  // separate tread instead of a single wall of spectators.
  for(const [row,lane,type,size] of [[0,-2.8,2,.98],[1,1.45,5,.97],[2,3,3,1],
    [3,-1.8,1,.94],[5,-2.55,6,.96],[6,1.85,2,.99],[8,-2.08,4,.95],[8,2.55,5,.98],
    [10,-2.8,1,1],[11,1.66,6,.93]]){
    const tread=Math.floor(row*2.25);
    const distance=(tread+.5)*13/27;
    add(5.5+lane,35+distance,Math.PI+.058*Math.sin(row*3.7),type,size,row%2===1,(tread+1)*4.8/27+.031);
  }
  return g=>{audience.visible=g.z> -90};
}

// Each short streak projects in world space, so a look up into the rain
// reveals the different speeds and directions of the near and far drops.
export function rain(scene){
  let seed=169;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const positions=[],ends=[];
  for(let i=0;i<8300;i++){
    const x=random()*38-19,y=random()*24,z=random()*62;
    positions.push(x,y,z,x,y,z);ends.push(0,1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('tip',new T.Float32BufferAttribute(ends,1));
  const clock={value:0},strength={value:0};
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock,strength},
    vertexShader:`
      uniform float clock,strength;
      attribute float tip;
      varying vec4 tint;
      void main(){
        float a=fract(position.z*3.56+position.x*4.51);
        vec3 p=position;
        p.z=cameraPosition.z+31.-mod(p.z+cameraPosition.z,62.);
        p.y=mod(p.y-(10.+a*4.)*clock,24.)+.14*tip;
        p.x+=.115*(12.-p.y)+.51*sin(position.y);
        vec4 v=modelViewMatrix*vec4(p,1.);
        float d=-v.z;
        float visibility=smoothstep(1.1,4.,d)*(1.-smoothstep(12.,28.,d));
        tint=vec4(mix(vec3(.74,.3,.21),vec3(.36,.66,.95),smoothstep(-7.,5.,p.x)),
          strength*visibility*(.025+.064*a)*(1.-tip*.95));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:'varying vec4 tint; void main(){gl_FragColor=tint;}'
  });
  const drops=new T.LineSegments(geo,material);drops.frustumCulled=false;
  scene.add(drops);
  return (t,g)=>{
    clock.value=t;strength.value=1-T.MathUtils.smoothstep(g.heat,0,.67);
    drops.visible=strength.value>0;
  };
}
