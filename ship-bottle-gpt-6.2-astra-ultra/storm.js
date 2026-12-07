// A section of moving sea, cut against the bottle's actual inner wall.
const AXIS = 2.67;
const WATERLINE = 1.95;

const seaField = /* glsl */ `
  uniform float uPhase;
  uniform float uFlash;
  vec4 wavePhases(vec2 p){
    float a=3.10*p.x+2.30*p.y-3.0*uPhase+.58*sin(2.7*p.y+uPhase);
    float b=5.25*p.x-3.14*p.y-4.0*uPhase+.81*sin(1.8*p.x+2.85*p.y+uPhase)+.34*sin(a);
    float c=8.00*p.x+5.90*p.y-7.0*uPhase+.66*sin(4.3*p.y-2.0*uPhase)+.55*sin(2.1*p.x+1.7*p.y-uPhase);
    float d=-9.1*p.x+10.8*p.y-8.0*uPhase+.83*sin(3.0*p.x-4.3*p.y+uPhase)+.35*sin(b);
    return vec4(a-1.5708,b,c,d);
  }
  float swell(vec2 p) {
    vec4 q=wavePhases(p);
    // Compress the windward face and broaden the back of each wave.
    vec4 v=cos(q+.54*sin(q)+.26*cos(q)+.12*sin(2.*q+.5))+.25;
    float wind=.73+.27*sin(1.74*p.x-1.8*p.y+2.*uPhase);
    return .094*v.x+(.071+.017*sin(q.x))*v.y+.060*wind*v.z+.027*v.w
      +.013*cos(14.2*p.x+9.7*p.y-11.*uPhase+.83*sin(q.z));
  }
  // Closed-form slope of the continuous wave trains, interpolated independently of
  // the triangulated silhouette to keep close-up grazing reflections smooth.
  vec2 swellSlope(vec2 p){
    float a=3.10*p.x+2.30*p.y-3.0*uPhase+.58*sin(2.7*p.y+uPhase);
    float b=5.25*p.x-3.14*p.y-4.0*uPhase+.81*sin(1.8*p.x+2.85*p.y+uPhase)+.34*sin(a);
    vec2 da=vec2(3.10,2.30+.58*2.7*cos(2.7*p.y+uPhase));
    vec2 db=vec2(5.25,-3.14)+.81*cos(1.8*p.x+2.85*p.y+uPhase)*vec2(1.8,2.85)+.34*cos(a)*da;
    vec2 dc=vec2(8.,5.9)+.66*cos(4.3*p.y-2.*uPhase)*vec2(0.,4.3)
            +.55*cos(2.1*p.x+1.7*p.y-uPhase)*vec2(2.1,1.7);
    vec2 dd=vec2(-9.1,10.8)+.83*cos(3.*p.x-4.3*p.y+uPhase)*vec2(3.,-4.3)+.35*cos(b)*db;
    vec4 q=wavePhases(p);
    vec4 stretched=q+.54*sin(q)+.26*cos(q)+.12*sin(2.*q+.5);
    vec4 v=cos(stretched)+.25;
    vec4 dv=-sin(stretched)*(1.+.54*cos(q)-.26*sin(q)+.24*cos(2.*q+.5));
    float windPhase=1.74*p.x-1.8*p.y+2.*uPhase;
    float wind=.73+.27*sin(windPhase);
    float fine=14.2*p.x+9.7*p.y-11.*uPhase+.83*sin(q.z);
    return (.094*dv.x+.017*cos(q.x)*v.y)*da+(.071+.017*sin(q.x))*dv.y*db
      +.060*wind*dv.z*dc+.060*v.z*.27*cos(windPhase)*vec2(1.74,-1.8)+.027*dv.w*dd
      -.013*sin(fine)*(vec2(14.2,9.7)+.83*cos(q.z)*dc);
  }
`;

const noiseField = /* glsl */ `
  float hash21(vec2 a) {
    vec3 p = fract(vec3(a.xyx) * vec3(0.1031,0.1030,0.0973));
    p += dot(p,p.yzx + 33.33);
    return fract((p.x+p.y)*p.z);
  }
  float noise2(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.0-2.0*f);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
               mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);
  }
`;

function makeRng(seed) {
  return () => {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  };
}

function fallbackRadius(x) {
  const knots = [[-3.60,0],[-3.57,.64],[-3.49,1.20],[-3.37,1.48],[-3.17,1.65],
    [-2.88,1.715],[-2.45,1.73],[.95,1.73],[1.48,1.69],[1.82,1.61],[2.10,1.47],
    [2.34,1.24],[2.62,.96],[2.83,.73],[3.06,.585],[3.30,.535],[4.34,.535]];
  for (let i=1;i<knots.length;i++) {
    const a=knots[i-1], b=knots[i];
    if (x <= b[0]) return Math.max(0, a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])-.05);
  }
  return .485;
}

function installSea(T, scene, radiusAtX, uniforms) {
  // End the sea at each exact intersection of the resting water plane and the vessel.
  const depth = AXIS - WATERLINE;
  function endAt(a,b) {
    for (let i=0;i<30;i++) {
      const m=(a+b)*.5;
      if ((radiusAtX(m) >= depth) === (radiusAtX(a) >= depth)) a=m;
      else b=m;
    }
    return (a+b)*.5;
  }
  const x0=endAt(-3.61,-2.88), x1=endAt(1.48,3.3);
  function sheet(isWall) {
    const nx=192, nz=isWall ? 42 : 86;
    const xyz=[], indices=[];
    for (let i=0;i<=nx;i++) {
      const x=x0+(x1-x0)*(0.5-.5*Math.cos(Math.PI*i/nx));
      const r=Math.max(depth, radiusAtX(x)-.009);
      for(let j=0;j<=nz;j++) {
        xyz.push(x,r,j/nz*2-1);
        if(i<nx && j<nz) {
          const a=i*(nz+1)+j, b=a+nz+1;
          indices.push(a,a+1,b,b,a+1,b+1);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setIndex(indices);
    const vertexShader = seaField + /* glsl */ `
      varying vec3 vWorld;
      varying float vCross;
      varying float vEdge;
      varying vec2 vSlope;
      float level(float x,float z,float r) {
        return 1.95 + swell(vec2(x,z))*smoothstep(.72,1.12,r);
      }
      float surfaceEdge(float x,float signZ,float r) {
        float z=signZ*sqrt(max(0.0,r*r-.72*.72));
        for(int i=0;i<3;i++) {
          float h=2.67-level(x,z,r);
          z=signZ*sqrt(max(0.0,r*r-h*h));
        }
        return z;
      }
      void main() {
        float x=position.x, r=position.y, crossZ=position.z;
        float edge=surfaceEdge(x,sign(crossZ),r);
        float z=abs(crossZ)*edge;
        float y=level(x,z,r);
        ` + (isWall ? /* glsl */ `
          float angle=abs(crossZ)*asin(clamp(edge/r,-1.0,1.0));
          z=r*sin(angle);
          y=2.67-r*cos(angle);
        ` : '') + /* glsl */ `
        vSlope=` + (isWall ? 'vec2(0.)' : 'swellSlope(vec2(x,z))*smoothstep(.72,1.12,r)') + `;
        vCross=crossZ;
        vEdge=r;
        vWorld=vec3(x,y,z);
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.0);
      }
    `;
    const surfaceColor = /* glsl */ `
      vec2 p = vWorld.xz;
      float t=uPhase;
      vec2 drift=vec2(cos(t),sin(t))*.65;
      float h=vWorld.y-1.95;
      vec3 N=normalize(vec3(-vSlope.x,1.,-vSlope.y));
      float ripple=.66*sin(43.*p.x+31.*p.y-22.*t+3.*noise2(p*9.+drift))
                 +.35*sin(75.*p.x-36.*p.y+31.*t+4.*noise2(p*15.-drift))
                 +.42*noise2(p*vec2(43.,66.)+drift);
      // Screen derivatives give sub-pixel wavelets a smooth specular footprint.
      vec3 qa=dFdx(vWorld), qb=dFdy(vWorld);
      vec3 ra=cross(qb,N), rb=cross(N,qa);
      float det=dot(qa,ra);
      if(abs(det)>.000000001)
        N=normalize(N-sign(det)*(.0021*dFdx(ripple)*ra+.0021*dFdy(ripple)*rb)/abs(det));
      vec3 V=normalize(cameraPosition-vWorld);
      vec3 R=reflect(-V,N);
      float fres=.021+.72*pow(1.0-max(dot(N,V),0.0),4.0);
      float sky=clamp(.5+.5*R.y,0.,1.);
      vec3 ambient=mix(vec3(.007,.015,.026),vec3(.123,.191,.26),sky);
      vec3 moon=normalize(vec3(-3.,5.,-3.5));
      float light=max(0.,dot(N,moon));
      float glint=pow(max(dot(R,moon),0.),21.);
      float glintHot=pow(max(dot(R,moon),0.),132.);
      vec3 candle=normalize(vec3(5.62,3.88,-1.65)-vWorld);
      float gold=pow(max(0.,dot(R,candle)),42.);
      vec3 stormLight=normalize(mix(vec3(1.53,3.79,-.40),vec3(-2.36,3.82,-.32),step(0.,sin(t)))-vWorld);
      float flashGlint=pow(max(dot(R,stormLight),0.),12.);
      float hullShadow=1.0-.68*exp(-pow((p.x+.55)/1.65,4.)-pow((p.y+.02)/.51,2.));
      vec3 deep=mix(vec3(.0024,.011,.016),vec3(.011,.054,.067),
        clamp(.36+1.9*h+.26*light,0.,1.));
      vec3 water=(deep*(.64+.62*light)+fres*ambient)*hullShadow;
      water+=vec3(.20,.29,.36)*glint*.56+vec3(.48,.61,.69)*glintHot;
      water+=vec3(.95,.37,.075)*gold*.73;
      water+=uFlash*vec3(.16,.23,.34)*(.055+.12*light+flashGlint*.62);

      // White water follows an interrupted crest lip, with lacy remnant streaks swept leeward.
      vec2 q=p+vec2(.026*sin(6.*p.y+t),.025*sin(8.*p.x-2.*t));
      float coarse=noise2(q*vec2(5.,6.)+drift*.4);
      float curl=noise2(q*vec2(17.,24.)-.4*drift);
      vec2 windUV=vec2(q.x*.75+q.y*.66,-q.x*.66+q.y*.75);
      float fine=noise2(windUV*vec2(42.,18.)+vec2(2.2*curl,2.*coarse)+drift*.65);
      float grain=noise2(windUV*vec2(85.,52.)-drift);
      vec4 phases=wavePhases(p);
      vec4 breaks=cos(phases+vec4(.40,.53,.37,.68)+.68*(curl-.5));
      float crest=max(.91*breaks.x,max(breaks.y,.93*breaks.z));
      float raised=smoothstep(.005,.119,h+.049*(coarse-.4));
      float shelf=smoothstep(.59,.97,crest)*raised;
      float crestLip=smoothstep(.89,.985,crest+(.08*coarse-.04))*raised;
      vec2 warp=windUV*vec2(19.,27.)+vec2(coarse*2.+curl*.7,1.55*curl)+.4*drift;
      // Warped noise contours cut pockets of open water through the foam.
      float contour=abs(noise2(warp)-.49);
      float lace=1.-smoothstep(.033,.093,contour);
      float fragments=smoothstep(.42,.74,fine*.67+coarse*.21+grain*.12);
      float whitecap=shelf*(.48*lace+.48*fragments)+crestLip*(.18+.29*fragments);
      float rim=smoothstep(.108,.178,h+.034*(coarse-.5))*(1.-smoothstep(.25,1.15,length(vSlope)));
      whitecap+=rim*(.135+.23*lace);
      float wisp=noise2(windUV*vec2(10.,57.)+vec2(2.1*coarse,1.65*curl)+drift*.5);
      whitecap+=smoothstep(.69,.87,wisp)*(.028+.16*raised)*smoothstep(.29,.62,coarse);
      float shipT=clamp((p.x+2.08)/3.2,0.,1.);
      float beam=.445*(1.-.42*exp(-shipT*14.))*pow(max(0.,1.-pow(shipT,3.4)),.79);
      float hullEdge=abs(p.y-.02*sin(t*2.+.64)*(p.x+.5))-.91*beam;
      float hullRange=smoothstep(-2.15,-2.02,p.x)*(1.-smoothstep(1.04,1.17,p.x));
      float contact=exp(-abs(hullEdge)*21.)*hullRange;
      float tail=1.12-p.x;
      float wing=abs(p.y)-(.05+tail*.48);
      float wake=exp(-abs(wing)*17.)*smoothstep(-.04,.14,tail)*(1.-smoothstep(.51,1.75,tail));
      whitecap+=contact*(.16+.26*lace+.32*fragments)+wake*(lace*.37+fragments*.41);
      whitecap+=smoothstep(.985,1.,abs(vCross))*(.025+.07*coarse);
      vec3 foam=mix(vec3(.14,.20,.22),vec3(.70,.77,.79),fine*.48+light*.52);
      foam*=.76+.39*uFlash;
      gl_FragColor=vec4(mix(water,foam,clamp(whitecap,0.,.98)),1.);
    `;
    const wallColor = /* glsl */ `
      vec3 V=normalize(cameraPosition-vWorld);
      vec3 N=normalize(vec3(-.12*sign(vWorld.x),vWorld.y-2.67,vWorld.z));
      float t=uPhase;
      float depthBelow=max(0.,1.95+swell(vWorld.xz)*smoothstep(.72,1.12,vEdge)-vWorld.y);
      float shallow=exp(-3.65*depthBelow);
      vec2 q=vec2(vWorld.x,vWorld.y*.84)+vec2(.12*vWorld.z,0.);
      float flow=noise2(q*vec2(2.2,5.)+vec2(.17*cos(t),.16*sin(t)));
      vec3 color=mix(vec3(.0016,.006,.010),vec3(.009,.036,.043),shallow*(.65+.35*flow));
      // The first few millimeters of water collect pale light at the water/air boundary.
      float meniscus=(1.-smoothstep(.002,.018,depthBelow))*(.27+.45*flow);
      color+=vec3(.045,.078,.085)*meniscus;
      float silver=pow(1.-abs(dot(V,N)),4.);
      color+=vec3(.006,.013,.018)*silver;
      color*=1.+uFlash*.5;
      gl_FragColor=vec4(color,1.);
    `;
    const mat=new T.ShaderMaterial({
      uniforms, vertexShader, side:T.DoubleSide,
      fragmentShader:seaField+noiseField+`
      varying vec3 vWorld;
      varying float vCross;
      varying float vEdge;
      varying vec2 vSlope;
      void main(){`+(isWall ? wallColor : surfaceColor)+`
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    });
    const mesh=new T.Mesh(geo,mat);
    mesh.frustumCulled=false;
    mesh.name=isWall?'Water against the glass':'Wind-driven sea and crest foam';
    scene.add(mesh);
  }
  sheet(true);
  sheet(false);
}

function installClouds(T, scene, radiusAtX, uniforms) {
  const min = new T.Vector3(-3.25,3.32,-1.11);
  const max = new T.Vector3(2.25,4.32,.64);
  const dims = [153,37,54];
  const [nx,ny,nz]=dims;
  const rng=makeRng(684);
  const nGrid=32, lattice=new Float32Array(nGrid*nGrid*nGrid);
  for(let i=0;i<lattice.length;i++) lattice[i]=rng();
  function noise(x,y,z) {
    let ix=Math.floor(x), iy=Math.floor(y), iz=Math.floor(z);
    let fx=x-ix, fy=y-iy, fz=z-iz;
    fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy); fz=fz*fz*(3-2*fz);
    const at=(i,j,k)=>lattice[(i&31)+32*((j&31)+32*(k&31))];
    const mix=(a,b,t)=>a+(b-a)*t;
    const lower=mix(mix(at(ix,iy,iz),at(ix+1,iy,iz),fx),mix(at(ix,iy+1,iz),at(ix+1,iy+1,iz),fx),fy);
    const upper=mix(mix(at(ix,iy,iz+1),at(ix+1,iy,iz+1),fx),mix(at(ix,iy+1,iz+1),at(ix+1,iy+1,iz+1),fx),fy);
    return mix(lower,upper,fz);
  }
  // Layer two low, broken banks around an opening above the mainmast.
  const knots=[
    [-2.70,3.80,-.33,.47,.24,.37],[-2.46,3.82,-.21,.50,.32,.46],
    [-2.07,3.93,-.42,.60,.28,.47],[-1.69,4.03,-.48,.51,.26,.32],
    [-1.25,4.13,-.30,.57,.17,.30],[-.96,4.07,-.55,.34,.14,.26],
    [-.34,4.21,-.35,.33,.075,.15],[.34,4.17,-.48,.31,.11,.19],
    [.66,4.12,-.58,.41,.16,.26],[.98,4.03,-.48,.63,.22,.38],
    [1.40,3.92,-.42,.57,.29,.40],[1.75,3.82,-.36,.40,.20,.30],
    [1.97,3.82,-.44,.19,.14,.16],
    [-2.72,3.59,-.53,.28,.10,.20],[-2.56,3.53,-.47,.21,.075,.12],
    [-2.42,3.70,.04,.26,.19,.18],[-2.06,3.77,-.15,.32,.17,.21],
    [-1.74,3.83,-.59,.34,.11,.23],[-1.48,3.90,-.50,.21,.09,.13],
    [-1.39,4.04,-.07,.32,.08,.18],[.54,3.99,-.64,.26,.09,.17],
    [.92,3.92,-.22,.34,.12,.23],[1.21,3.80,-.48,.35,.17,.26],
    [1.55,3.72,-.38,.32,.15,.23],[1.79,3.65,-.51,.26,.075,.20],
    [1.67,3.83,-.11,.21,.14,.23]
  ];
  const total=nx*ny*nz;
  const density=new Float32Array(total);
  for(let k=0;k<nz;k++) for(let j=0;j<ny;j++) for(let i=0;i<nx;i++) {
    const x=min.x+(max.x-min.x)*i/(nx-1), y=min.y+(max.y-min.y)*j/(ny-1), z=min.z+(max.z-min.z)*k/(nz-1);
    const w=noise(3.9*x,4.0*y,3.9*z);
    const dx=x+.16*(w-.5),dy=y+.12*(noise(4.1*x+4,5*y,5*z)-.5),dz=z+.15*(noise(4.3*x,5*y+3,5*z)-.5);
    let form=-3;
    for(const [cx,cy,cz,rx,ry,rz] of knots) {
      if (Math.abs(x-cx)>rx*1.28) continue;
      form=Math.max(form,1-Math.hypot((dx-cx)/rx,(dy-cy)/ry,(dz-cz)/rz));
    }
    if(form<-.36) continue;
    const a=noise(8.5*x+1.1*w,7*y,8.5*z), b=noise(17*x,19*y+.5*a,17*z), c=noise(36*x,34*y,36*z);
    const turb=.56*w+.27*a+.13*b+.04*c;
    const clearance=radiusAtX(x)-Math.hypot(y-AXIS,z);
    const d=Math.min(1,Math.max(0,(form+(turb-.53)*1.85)*3.35))*Math.min(1,Math.max(0,(clearance-.045)*14));
    density[i+nx*(j+ny*k)]=d;
  }
  const data=new Uint8Array(total*4);
  for(let k=0;k<nz;k++) for(let j=0;j<ny;j++) for(let i=0;i<nx;i++) {
    const idx=i+nx*(j+ny*k);
    let absorb=0, front=0;
    for(let s=1;s<9;s++) {
      const si=i-Math.round(s*.66),sj=j+s,sk=k-Math.round(s*.82);
      if(si>=0&&sj<ny&&sk>=0) absorb+=density[si+nx*(sj+ny*sk)];
      const ri=i+Math.round(s*.35),rj=j+Math.round(s*.25),rk=k+s;
      if(ri<nx&&rj<ny&&rk<nz) front+=density[ri+nx*(rj+ny*rk)];
    }
    data[idx*4]=Math.round(density[idx]*255);
    data[idx*4+1]=Math.round(255*Math.exp(-.52*absorb));
    data[idx*4+2]=Math.round(255*Math.exp(-.44*front));
    data[idx*4+3]=255;
  }
  const tex=new T.Data3DTexture(data,nx,ny,nz);
  tex.format=T.RGBAFormat;
  tex.type=T.UnsignedByteType;
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.unpackAlignment=1;
  tex.needsUpdate=true;
  const box=new T.BoxGeometry(max.x-min.x,max.y-min.y,max.z-min.z);
  const mesh=new T.Mesh(box,new T.ShaderMaterial({
    uniforms:{...uniforms,uCloud:{value:tex},uMin:{value:min},uMax:{value:max}},
    vertexShader:`
      varying vec3 vWorld;
      void main() {
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      }`,
    fragmentShader:`
      precision highp sampler3D;
      varying vec3 vWorld;
      uniform sampler3D uCloud;
      uniform vec3 uMin,uMax;
      uniform float uPhase,uFlash;
      void main() {
        vec3 dir=normalize(vWorld-cameraPosition);
        vec3 inv=1./(dir+vec3(.000001));
        vec3 a=(uMin-cameraPosition)*inv,b=(uMax-cameraPosition)*inv;
        vec3 lo=min(a,b),hi=max(a,b);
        float begin=max(max(lo.x,lo.y),max(0.,lo.z));
        float end=min(min(hi.x,hi.y),hi.z);
        if(end<=begin) discard;
        // Front-to-back integration through a procedurally generated, self-shadowed volume.
        int count=int(clamp(ceil((end-begin)/.045),8.,64.));
        float stepLen=(end-begin)/float(count);
        vec3 col=vec3(0.);
        float trans=1.;
        for(int i=0;i<64;i++) {
          if(i>=count||trans<.026) break;
          vec3 p=cameraPosition+dir*(begin+(float(i)+.5)*stepLen);
          vec3 uv=(p-uMin)/(uMax-uMin);
          uv+=vec3(.004*sin(2.*uPhase+p.x*3.+p.y*2.),.014*sin(uPhase+p.x*4.+p.z*2.),.009*cos(uPhase+p.x*3.));
          vec3 vol=texture(uCloud,uv).rgb;
          float opacity=1.-exp(-vol.r*9.7*stepLen);
          float rim=pow(vol.g,1.4)*(.64+.36*vol.b);
          vec3 lit=vec3(.008,.012,.020)
                  +vec3(.161,.192,.218)*rim
                  +vec3(.018,.025,.037)*vol.b;
          vec3 source=sin(uPhase)>0. ? vec3(-2.36,3.80,-.32) : vec3(1.53,3.79,-.40);
          float glow=exp(-3.15*length((p-source)*vec3(.82,1.5,1.6)));
          lit+=uFlash*(.025+1.43*glow)*vec3(.59,.72,.94)*(.45+.37*vol.g+.18*vol.b);
          col+=trans*opacity*lit;
          trans*=1.-opacity;
        }
        float opacity=1.-trans;
        if(opacity<.009) discard;
        gl_FragColor=vec4(col/max(.0001,opacity),opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent:true,side:T.BackSide,depthWrite:false
  }));
  mesh.position.addVectors(min,max).multiplyScalar(.5);
  mesh.name='Broken scud under the crown of the bottle';
  mesh.renderOrder=1;
  scene.add(mesh);
}

function installWeather(T, scene, radiusAtX, uniforms) {
  const rng=makeRng(4218);
  const starts=[],ends=[],infos=[], tips=[];
  for(let i=0;i<235;i++) {
    const x=-3.15+5.24*rng(), z=(rng()-.5)*2.32;
    const slant=.16+.24*rng();
    const r=Math.min(radiusAtX(x),radiusAtX(x+slant))-.10;
    const arc=Math.sqrt(Math.max(0,r*r-z*z));
    const top=AXIS+arc-.07, bottom=Math.max(AXIS-arc+.055,2.04);
    if(top-bottom<.39) continue;
    const phase=rng(), speed=10+Math.floor(rng()*11), len=.062+.086*rng();
    for(const tip of [0,1]) {
      starts.push(x,top,z); ends.push(x+slant,bottom,z+.07);
      infos.push(phase,speed,len);
      tips.push(tip);
    }
  }
  const rainGeo=new T.BufferGeometry();
  rainGeo.setAttribute('position',new T.Float32BufferAttribute(starts,3));
  rainGeo.setAttribute('destination',new T.Float32BufferAttribute(ends,3));
  rainGeo.setAttribute('parameters',new T.Float32BufferAttribute(infos,3));
  rainGeo.setAttribute('tip',new T.Float32BufferAttribute(tips,1));
  const rain=new T.LineSegments(rainGeo,new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader:`
      uniform float uPhase, uFlash;
      attribute vec3 destination, parameters;
      attribute float tip;
      varying float vAlpha;
      void main() {
        float f=fract(parameters.x + parameters.y*uPhase/6.283185307);
        vec3 p=mix(position,destination,f);
        p-=tip*normalize(destination-position)*parameters.z;
        vAlpha=(.065+.105*parameters.x+.25*uFlash)*smoothstep(.0,.12,f)*(1.-smoothstep(.90,1.,f));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float vAlpha;
      void main() {gl_FragColor=vec4(.51,.57,.62,vAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  rain.name='Slanting lines of miniature rain';
  rain.frustumCulled=false;
  rain.renderOrder=2;
  scene.add(rain);

  const centers=[],speeds=[];
  for(let i=0;i<510;i++) {
    const atBow=i<174;
    const x=atBow ? .55+.65*rng() : -3.11+5.32*rng();
    const maxZ=Math.sqrt(Math.max(0,Math.pow(radiusAtX(x)-.18,2)-.87*.87));
    const bowWidth=.11+(1.15-x)*.43;
    const z=atBow ? (rng()<.5?-1:1)*bowWidth*(.78+.65*rng()) : (rng()-.5)*2*maxZ;
    centers.push(x,0,z);
    speeds.push(rng(),3+Math.floor(rng()*6),.28+.7*rng());
  }
  const sprayGeo=new T.BufferGeometry();
  sprayGeo.setAttribute('position',new T.Float32BufferAttribute(centers,3));
  sprayGeo.setAttribute('parameters',new T.Float32BufferAttribute(speeds,3));
  const spray=new T.Points(sprayGeo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:seaField+`
      attribute vec3 parameters;
      uniform float uRasterHeight;
      varying float vAlpha;
      void main() {
        float age=fract(parameters.x+parameters.y*uPhase/6.2831853);
        float nearBow=1.-smoothstep(.29,.81,abs(position.x-.89));
        vec2 p=position.xz+mix(vec2(.22,-.05),vec2(-.13,sign(position.z)*.23),nearBow)*age;
        float wave=swell(p);
        float bow=nearBow*(1.-smoothstep(.45,.68,abs(p.y)));
        float emitted=max(smoothstep(.018,.139,wave),bow*.83);
        float y=1.95+wave+.016+(.73+.28*nearBow)*parameters.z*age*(1.-age);
        vec4 vp=viewMatrix*vec4(p.x,y,p.y,1.);
        gl_Position=projectionMatrix*vp;
        gl_PointSize=clamp(uRasterHeight*.0047*parameters.z*projectionMatrix[1][1]/(-vp.z),.7,3.5);
        vAlpha=(.46+.36*uFlash)*emitted*sin(3.1415926*age);
      }`,
    fragmentShader:`
      varying float vAlpha;
      void main() {
        float d=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(.59,.77,.82,vAlpha*(1.-smoothstep(.2,1.,d)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  spray.name='Spindrift and bow spray';
  spray.frustumCulled=false;
  spray.renderOrder=3;
  scene.add(spray);

  // Wind shears the falling combs into short, translucent veils.
  const strips=[],uv=[],origins=[],variation=[];
  const corners=[[0,0],[1,0],[0,1],[1,0],[1,1],[0,1]];
  for(let i=0;i<105;i++) {
    const atBow=i<25;
    const x=atBow ? .60+.53*rng() : -3.06+5.14*rng();
    const maxZ=Math.sqrt(Math.max(0,(radiusAtX(x)-.25)**2-.87**2));
    const z=atBow ? (rng()<.5?-1:1)*(.10+(1.18-x)*.36) : (rng()-.5)*2*maxZ;
    const seed=rng(),frequency=3+Math.floor(rng()*6);
    for(const [cx,cy] of corners){
      strips.push(cx,cy,0);uv.push(cx,cy);origins.push(x,atBow?1:0,z);
      variation.push(seed,frequency);
    }
  }
  const veils=new T.BufferGeometry();
  veils.setAttribute('position',new T.Float32BufferAttribute(strips,3));
  veils.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  veils.setAttribute('origin',new T.Float32BufferAttribute(origins,3));
  veils.setAttribute('variation',new T.Float32BufferAttribute(variation,2));
  const mist=new T.Mesh(veils,new T.ShaderMaterial({
    uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:seaField+`
      attribute vec3 origin;
      attribute vec2 variation;
      varying vec2 vUv;
      varying float vAlpha,vSeed;
      void main(){
        float age=fract(variation.x+variation.y*uPhase/6.2831853);
        vec2 flow=mix(vec2(.15,-.07),vec2(-.11,sign(origin.z)*.19),origin.y);
        vec2 base=origin.xz+flow*age;
        float wave=swell(base);
        float x=base.x+(uv.x-.5)*(.072+.17*variation.x)+flow.x*uv.y*.59;
        float z=base.y+flow.y*uv.y*.65+(uv.x-.5)*.08;
        float height=(.07+.145*variation.x)*(.44+.56*sin(age*3.14159));
        float y=1.95+wave+.014+height*uv.y;
        vAlpha=sin(3.14159*age)*max(smoothstep(.040,.14,wave),origin.y*.64);
        vUv=uv;vSeed=variation.x;
        gl_Position=projectionMatrix*viewMatrix*vec4(x,y,z,1.);
      }`,
    fragmentShader:noiseField+`
      uniform float uFlash;
      varying vec2 vUv;
      varying float vAlpha,vSeed;
      void main(){
        vec2 q=vec2(vUv.x*4.8,vUv.y*3.)+vSeed*97.;
        float shred=noise2(q)+.29*noise2(q*2.9+2.1);
        float plume=smoothstep(.35,.82,shred-vUv.y*.31);
        float edges=sin(3.1415926*vUv.x)*(1.-smoothstep(.36,1.,vUv.y))*smoothstep(0.,.16,vUv.y);
        float opacity=edges*plume*vAlpha*(.27+.12*uFlash);
        gl_FragColor=vec4(.44,.51,.55,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  mist.frustumCulled=false;
  mist.name='Wind-shredded lips of breaking waves';
  mist.renderOrder=3;
  scene.add(mist);
}

function installForks(T,scene) {
  const rng=makeRng(106);
  function fork(x,y,z,length,direction) {
    const vertices=[], strengths=[];
    function strike(start,delta,n,amplitude,width) {
      const points=[start];
      function subdivide(a,b,levels){
        if(!levels){points.push(b);return;}
        const mid=a.clone().lerp(b,.44+.12*rng());
        const scale=amplitude*Math.pow(a.distanceTo(b)/delta.length(),.76);
        mid.x+=scale*(rng()-.5)*2;
        mid.z+=scale*(rng()-.5);
        subdivide(a,mid,levels-1);subdivide(mid,b,levels-1);
      }
      subdivide(start,start.clone().add(delta),Math.round(Math.log2(n)));
      n=points.length-1;
      let prev=start;
      for(let i=1;i<=n;i++) {
        const f=i/n;
        const end=points[i];
        const axis=end.clone().sub(prev).normalize();
        const basis=axis.clone().cross(new T.Vector3(0,0,1)).normalize();
        const other=axis.clone().cross(basis);
        const radius=width*(1-.64*f);
        const abc=[],def=[];
        for(let j=0;j<4;j++) {
          let a=j*Math.PI*.5;
          const radial=basis.clone().multiplyScalar(Math.cos(a)*radius).addScaledVector(other,Math.sin(a)*radius);
          abc.push(prev.clone().add(radial));def.push(end.clone().add(radial));
        }
        for(let j=0;j<4;j++) {
          const h=(j+1)%4;
          for(const p of [abc[j],abc[h],def[j],abc[h],def[h],def[j]]) {
            vertices.push(p.x,p.y,p.z);strengths.push(.50+.5*(1-f));
          }
        }
        prev=end;
      }
      return points;
    }
    const main=strike(new T.Vector3(x,y,z),new T.Vector3(direction*.28,-length,.08),16,.195,.0055);
    for(const [index,dx,dy] of [[4,-.22,-.25],[7,.24,-.32],[11,-.13,-.21]]) {
      strike(main[index],new T.Vector3(direction*dx,dy,.035),8,.057,.0028);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('strength',new T.Float32BufferAttribute(strengths,1));
    const mat=new T.ShaderMaterial({
      uniforms:{uPower:{value:0}},vertexShader:`attribute float strength; varying float vStrength;
        void main(){vStrength=strength;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float uPower;varying float vStrength;
        void main(){gl_FragColor=vec4(vec3(1.40,1.70,2.10),uPower*vStrength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,side:T.DoubleSide,depthWrite:false,transparent:true
    });
    const mesh=new T.Mesh(geo,mat);
    mesh.renderOrder=2;
    mesh.name='Forked discharge inside the cloud';
    scene.add(mesh);
    return mesh;
  }
  const west=fork(-2.36,3.82,-.32,.93,-1),east=fork(1.53,3.79,-.40,.69,1);
  return (phase,flash) => {
    const western=Math.sin(phase)>0;
    west.material.uniforms.uPower.value=flash*.90;
    east.material.uniforms.uPower.value=flash*.81;
    west.visible=western&&flash>.065;
    east.visible=!western&&flash>.065;
  };
}

export function createStorm(THREE, scene, radiusAtX=fallbackRadius) {
  const uniforms={uPhase:{value:0},uFlash:{value:0},uRasterHeight:{value:800}};
  installSea(THREE,scene,radiusAtX,uniforms);
  installClouds(THREE,scene,radiusAtX,uniforms);
  installWeather(THREE,scene,radiusAtX,uniforms);
  const forks=installForks(THREE,scene);
  return function update(phase,flash) {
    uniforms.uPhase.value=phase;
    uniforms.uFlash.value=flash;
    uniforms.uRasterHeight.value=globalThis.innerHeight || 800;
    forks(phase,flash);
  };
}
