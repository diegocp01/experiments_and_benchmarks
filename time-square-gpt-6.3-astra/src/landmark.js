import * as T from 'three';

// The distant skyline is composited at world depth. A slight blue haze
// separates the far offices from the sharper observation deck in front.
export function skyline(scene,image){
  const map=new T.Texture(image);
  map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
  const tower=new T.Mesh(new T.PlaneGeometry(43,92),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,fog:false,color:0xe6e7ff
  }));
  tower.material.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb+=vec3(.026,.043,.081)*(1.-.88*smoothstep(.18,.89,vMapUv.y));
      diffuseColor.a*=smoothstep(.0,.18,vMapUv.y);
    `);
  };
  tower.position.set(-21.8,64.7,-211);
  scene.add(tower);
}

// The mast carries the sphere above a steel roof deck. Keep the crystal
// circles in local space so the lighting flows while the armature stays fixed.
export function rig(scene,solid,neon,light){
  const steel=0x657389,dark=0x162132,silver=0xacbbce;
  const z=-160,base=57.2;
  solid.box(0,base,-166,15.2,.42,16,dark,steel);
  solid.box(0,base+.42,-165,8,1,8,steel,dark);
  for(const side of [-1,1]){
    for(let k=0;k<13;k++){
      const y=base+.42+k*1.44;
      solid.box(.48*side,y,z,.16,1.46,.52,steel,silver);
      solid.box(0,y,z,1.14,.11,.52,dark,silver);
      const a=.42*side;
      solid.quad([a,y,z+.18],[a+.1,y,z+.18],[-a+.1,y+1.44,z+.18],[-a,y+1.44,z+.18],steel,silver);
    }
    for(let j=0;j<=8;j++)solid.box(side*(.35+j*.84),base+.42,-158.1,.055,1.3,.065,silver);
    for(const h of [.56,1.02,1.68])solid.box(0,base+h,-158.12,14.7,.055,.056,silver);
    for(let k=0;k<3;k++){
      const x=side*(3.75+k*1.48);
      solid.box(x,base+.42,-161,.93,.75,.85,dark,steel);
      neon.box(x,base+.97,-160.51,.69,.16,.12,0xffd8a4);
    }
    solid.box(side*5.4,base+.45,-161,.17,4.2,.22,steel);
    neon.box(side*5.4,base+4.65,-161,.15,.21,.15,0xff4827);
  }
  solid.box(0,base+19.1,z,1.32,.31,.92,steel,silver);
  neon.box(0,base+19.41,z,.21,.35,.29,0xff2c17);
  // A suspended glass rail on the north side of the rooftop. Illuminate
  // the year as individual bulbs behind a galvanized metal outline.
  const board=document.createElement('canvas');
  board.width=960;board.height=276;
  const ink=board.getContext('2d');
  ink.font='900 271px Arial';ink.textAlign='center';
  ink.scale(1.48,1);
  ink.lineWidth=6;ink.strokeStyle='#937c61';ink.strokeText('2026',324,230);
  ink.fillStyle='#4d494b';ink.fillText('2026',324,230);
  ink.scale(1/1.48,1);
  ink.globalCompositeOperation='source-atop';
  ink.fillStyle='#fff8c1';
  for(let i=4;i<960;i+=10)for(let j=4;j<276;j+=10){
    ink.beginPath();ink.arc(i,j,3.84,0,Math.PI*2);ink.fill();
  }
  const numbers=new T.CanvasTexture(board);
  numbers.colorSpace=T.SRGBColorSpace;
  const year=new T.Mesh(new T.PlaneGeometry(10.57,3.04),new T.MeshBasicMaterial({
    map:numbers,alphaTest:.24,fog:false,color:new T.Color(1.35,1.41,1.6)
  }));
  year.position.set(0,base+2.4,-157.93);
  scene.add(year);
  for(let j=0;j<4;j++)solid.box(-3.85+2.56*j,base,-158.32,.12,3.48,.14,steel,silver);
  const ball=new T.Group();
  const core=new T.Mesh(new T.SphereGeometry(1.88,48,32),new T.MeshBasicMaterial({color:0x204c78,fog:false}));
  ball.add(core);
  const seconds={value:0};
  const gems=new T.InstancedMesh(new T.CircleGeometry(.047,8),new T.ShaderMaterial({
    uniforms:{seconds},
    vertexShader:`
      varying vec3 unit;
      varying vec2 local;
      void main(){
        local=uv-.5;
        unit=normalize(instanceMatrix[3].xyz);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float seconds;
      varying vec3 unit;
      varying vec2 local;
      void main(){
        float a=sin(9.*unit.y+3.*unit.x+seconds*1.85);
        vec3 c=mix(vec3(.06,.16,1.),vec3(.16,1.22,1.7),.5+.5*a);
        float shine=pow(max(0.,cos(17.*unit.x+seconds*1.7)*sin(13.*unit.y-seconds*2.)),6.);
        c+=vec3(2.3,1.6,1.1)*shine;
        c*=.64+.81*unit.z*unit.z+.37*cos(17.*length(local));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }),5280);
  const obj=new T.Object3D(),v=new T.Vector3(),axis=new T.Vector3(0,0,1);
  for(let i=0;i<gems.count;i++){
    const y=1-(i+.5)*2/gems.count,r=Math.sqrt(1-y*y),a=2.39996323*i;
    v.set(r*Math.cos(a),y,r*Math.sin(a));
    obj.position.copy(v).multiplyScalar(1.905);
    obj.quaternion.setFromUnitVectors(axis,v);
    obj.updateMatrix();gems.setMatrixAt(i,obj.matrix);
  }
  ball.add(gems);
  const flare=new T.Sprite(new T.SpriteMaterial({map:light,color:0x82cfff,
    transparent:true,blending:T.AdditiveBlending,opacity:.29,depthWrite:false,fog:false}));
  flare.position.z=2.04;ball.add(flare);scene.add(ball);
  return (t,rise)=>{
    seconds.value=t;
    ball.position.set(0,base+9.4+rise*7,z);
    flare.scale.setScalar(8.4+.48*Math.sin(t*2.5)+rise*3);
  };
}
