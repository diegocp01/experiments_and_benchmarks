import * as THREE from 'three';

// Every rigid part has its own pivot, but all its cloth, trim and details share one mesh.
const TAU = Math.PI * 2, { sin, cos, max, min, sqrt, acos, atan2 } = Math;
const mix = (a,b,t) => a+(b-a)*t;
const sat = t => max(0,min(1,t));
const smooth = t => (t = sat(t), t*t*(3-2*t));
const scarlet=0xe52626, poppy=0xff4330, red=0xcb1320, ox=0x6a0c1b;
const black=0x10131c, navy=0x202937, grey=0x384352, ice=0xeceee6, orange=0xff6823;
const steel=0x8798a1, visor=0x091629, rubber=0x0c0e15, trim=0x313640;

// Periodic ripstop nylon, with raised warp threads and small rain beads.
// Filtering the height derivatives as a texture avoids sparkling at a distance.
function weave(){
  const n=256,bytes=new Uint8Array(n*n*4),height=new Float32Array(n*n);
  let seed=43059;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const at=(x,y)=>(x&255)+n*(y&255);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=at(x,y);
    const grid=x%16<2||y%16<2, thread=((x>>1)^(y>>1))&1;
    const h=.12*thread+.15*grid+.25*rand();
    height[k]=h;
    bytes[4*k+2]=66+182*h+19*sin((x+y)*TAU/32)*cos(y*TAU/64);
  }
  for(let i=0;i<285;i++){
    const a=rand()*n|0,b=rand()*n|0,r=1.3+rand()**2*4;
    for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++){
      const d=(x*x+ .76*y*y)/(r*r);
      if(d>1)continue;
      const k=at(a+x,b+y);
      height[k]+=2.4*(1-d);
      bytes[4*k+3]=255*sqrt(1-d);
    }
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=at(x,y)*4;
    bytes[k]=255*sat(.5+.29*(height[at(x+1,y)]-height[at(x-1,y)]));
    bytes[k+1]=255*sat(.5+.29*(height[at(x,y+1)]-height[at(x,y-1)]));
  }
  const tex=new THREE.DataTexture(bytes,n,n);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

function atelier(environment) {
  const mat = new THREE.MeshPhongMaterial({vertexColors:true,specular:0x232128,shininess:29});
  const weaveMap=weave();
  mat.onBeforeCompile = shader => {
    shader.uniforms.weave={value:weaveMap};
    shader.uniforms.cityLight={value:environment??null};
    const vary='varying vec3 tailoring, restPoint, clothNormal;\n';
    shader.vertexShader=vary+'attribute vec3 surfaceKind;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        tailoring=surfaceKind;
        restPoint=position;
        clothNormal=normal;
      `);
    shader.fragmentShader=vary+'uniform sampler2D weave;uniform samplerCube cityLight;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        vec3 q=restPoint*3.7;
        vec3 weight=clothNormal*clothNormal;
        weight/=max(dot(weight,vec3(1.)),.00001);
        vec4 fibers=texture2D(weave,q.xy)*weight.z+
             texture2D(weave,q.zy)*weight.x+texture2D(weave,q.xz)*weight.y;
        float hard=tailoring.x,tape=tailoring.y,lens=tailoring.z;
        normal=normalize(normal+vec3((fibers.rg-.5)*(.17+.42*fibers.a)*(1.-lens),0.));
        diffuseColor.rgb*=1.+(fibers.b-.46)*(.61-.48*hard);
        specularStrength=.45+hard*1.6+fibers.a*1.6;
      `)
      .replace('#include <opaque_fragment>', `
      vec3 eye=normalize(vViewPosition);
      float rim=1.-max(0.,dot(normal,eye));
      float edge=rim*rim*rim;
      vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      vec3 sky=textureCube(cityLight,ray,2.9*(1.-lens)).rgb;
      vec3 glint=mix(vec3(.98,.126,.035),vec3(.23,.54,.96),smoothstep(-.25,.5,ray.y));
      outgoingLight+=diffuseColor.rgb*vec3(.165,.164,.17);
      outgoingLight+=edge*glint*(.122+.131*hard);
      outgoingLight+=sky*(.014+.22*hard+.39*lens+edge*.15);
      outgoingLight+=tape*vec3(.35,.39,.42)*pow(1.-rim,3.);
      // Preserve saturation and microcontrast through the street bloom pass.
      float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
      outgoingLight/=1.+max(0.,peak-.57)*.77;
      #include <opaque_fragment>`);
  };
  const p=[], c=[], indices=[], kinds=[];
  const color=new THREE.Color();
  function point(x,y,z,tint,shade=1){
    color.setHex(tint);
    color.multiplyScalar(shade);
    p.push(x,y,z); c.push(color.r,color.g,color.b);
    const hard=tint===visor?1:tint===steel?.82:tint===rubber?.23:tint===ice?.36:0;
    kinds.push(hard,+(tint===ice),+(tint===visor));
    return p.length/3-1;
  }
  // Cross-sections of each panel are described from the hem upwards.
  // row = [height, half-width, half-depth, center Z, center X, tint, slant].
  function loft(tint, rows, n=14, power=1,fold=0) {
    const start = p.length/3;
    let row=0;
    for (const [y,w,d,z=0,x=0,dye=tint,slope=0,ao=1] of rows){
      const amount=fold*sin(Math.PI*row++/(rows.length-1));
      for (let j=0;j<n;j++){
        const a=j*TAU/n, sx=sin(a), sz=cos(a);
        const dx=Math.sign(sx)*Math.pow(Math.abs(sx),power);
        const dz=Math.sign(sz)*Math.pow(Math.abs(sz),power);
        const crease=sin(y*92+2*a+.82*sin(a*3+y*21));
        const shift=amount*(.64*crease+.52*sin(5*a+y*39)+.2*sin(9*a-y*30));
        const shade=ao*(.95+.042*sz+.035*sx+shift*13);
        point(x+(w+shift)*dx,y+sx*slope+amount*.58*cos(a*4+y*39),
          z+(d+shift)*dz,dye,shade);
      }
    }
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
      const a=start+i*n+j, b=start+i*n+(j+1)%n;
      indices.push(a,b,a+n, b,b+n,a+n);
    }
    // Separate the end caps from the side walls so the taper, cuff and
    // belt edges have the right normals even on very thin panels.
    for(const end of [0,rows.length-1]){
      const base=p.length/3;
      for(let j=0;j<n;j++){
        const k=(start+end*n+j)*3;
        p.push(p[k],p[k+1],p[k+2]);c.push(c[k],c[k+1],c[k+2]);
        kinds.push(kinds[k],kinds[k+1],kinds[k+2]);
      }
      for(let j=1;j<n-1;j++)end?indices.push(base,base+j,base+j+1):
        indices.push(base,base+j+1,base+j);
    }
  }
  function piping(tint,rad,...points) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(v=>new THREE.Vector3(...v))), points.length*2,rad,6,false);
    const base = p.length/3, a=g.attributes.position.array;
    for(let i=0;i<a.length;i+=3) point(a[i],a[i+1],a[i+2],tint);
    for(const i of g.index.array) indices.push(i+base);
    g.dispose();
  }
  function piece(parent,x=0,y=0,z=0){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
    g.setAttribute('surfaceKind',new THREE.Float32BufferAttribute(kinds,3));
    g.setIndex(indices.slice()); g.computeVertexNormals();
    const joint=new THREE.Mesh(g,mat);
    joint.position.set(x,y,z); parent.add(joint);
    p.length=0; c.length=0; indices.length=0;kinds.length=0;
    return joint;
  }
  function strap(tint,width,path){
    const first=p.length/3;
    for(const [x,y,z] of path){
      const a=point(x-width*.5,y,z,tint,.83);
      point(x+width*.5,y,z,tint);
      if(a!==first)indices.push(a-2,a-1,a,a-1,a+1,a);
    }
  }
  // Narrow lockstitch laid along a folded seam. Each stitch is two faces.
  function stitch(tint,path,spacing=.012){
    for(let i=1;i<path.length;i++){
      const [x,y,z]=path[i-1],[u,v,w]=path[i];
      const count=max(1,Math.round(Math.hypot(u-x,v-y,w-z)/spacing));
      for(let j=0;j<count;j++){
        const q=j/count,r=(j+.52)/count;
        strap(tint,.0019,[[mix(x,u,q),mix(y,v,q),mix(z,w,q)],
          [mix(x,u,r),mix(y,v,r),mix(z,w,r)]]);
      }
    }
  }
  function patch(tint,x,y,z,w,h,d){
    loft(tint,[[y-h*.5,w*.5,d*.5,z,x],[y+h*.5,w*.5,d*.5,z,x]],8,.31);
  }
  return {loft,piping,piece,strap,stitch,patch};
}

// Normalized foot trajectory through stance, push-off, recovery, then strike.
// Cubic interpolation keeps ankle velocity continuous across each contact.
const footKeys=[
  [0,-.413,.088,.09],[.15,0,.086,0],[.30,.405,.106,-.28],
  [.435,.548,.384,-1.04],[.53,.38,.515,-1.27],
  [.65,.033,.452,-.86],[.745,-.241,.291,-.42],[.90,-.515,.14,.12],
  [1,-.413,.088,.09]
];
function sample(t, channel) {
  let j=1;
  while(footKeys[j][0]<t) j++;
  const a=footKeys[j-1],b=footKeys[j], l=footKeys[j-2]||footKeys[7],r=footKeys[j+1]||footKeys[1];
  const d=b[0]-a[0], f=(t-a[0])/d;
  const v0=(b[channel]-l[channel])*d / (b[0]-l[0]+(j===1?1:0));
  const v1=(r[channel]-a[channel])*d / (r[0]-a[0]+(j===8?1:0));
  return mix(a[channel],b[channel],smooth(f)) + f*(1-f)*((1-f)*v0-f*v1);
}

export function runner(environment) {
  const {loft,piping,piece,strap,stitch,patch} = atelier(environment);
  const model=new THREE.Group(), root=new THREE.Group();
  model.add(root);
  loft(navy,[[-.098,.103,.083,.016],[-.054,.165,.106,.008],[.012,.167,.108],[.102,.136,.084]],16,.84);
  loft(black,[[-.012,.179,.123],[.036,.178,.121]],20,.82);
  for(const s of [-1,1]){
    patch(trim,s*.115,.005,.099,.054,.05,.031);
    patch(steel,s*.116,.002,.116,.027,.022,.009);
    patch(rubber,s*.116,.002,.121,.016,.012,.006);
  }
  patch(black,0,.009,-.119,.094,.05,.021);
  patch(steel,0,.009,-.133,.057,.034,.009);
  patch(rubber,0,.009,-.137,.039,.019,.007);
  const hips=piece(root);
  loft(black,[[.023,.146,.103],[.065,.168,.111]],16,.8);
  loft(red,[
    [.043,.166,.111,0,0,ox],[.061,.173,.117,0,0,red,.005],
    [.078,.18,.12,0,0,scarlet,.008],[.092,.171,.115,0,0,red,.004],
    [.11,.163,.113,.001,0,ox,-.008],[.124,.171,.118,0,0,red,-.006],
    [.145,.17,.118,0,0,scarlet,.004],[.163,.163,.113,0,0,red,.008],
    [.187,.159,.111,0,0,red,.001],[.212,.164,.117,0,0,scarlet,-.008],
    [.23,.166,.118,0,0,red,-.004],[.258,.177,.119],
    [.301,.19,.124,0,0,scarlet],[.349,.203,.133,-.004,0,scarlet],
    [.388,.207,.13,-.004,0,red],[.423,.211,.126,-.003,0,scarlet],
    [.45,.202,.112,-.003,0,scarlet],[.468,.179,.101,-.001,0,poppy],
    [.487,.131,.086,-.007,0,red]
  ],32,.91,.006);
  // Taped zipper and two storm pockets on the front.
  const zip=[[0,.477,-.117],[0,.403,-.14],[0,.35,-.147],[0,.271,-.134],
    [0,.196,-.122],[0,.129,-.127],[0,.069,-.129]];
  strap(black,.023,zip);
  piping(steel,.002,...zip.map(([x,y,z])=>[x,y,z-.002]));
  stitch(steel,zip.map(([x,y,z])=>[x-.007,y,z-.002]));
  patch(steel,0,.439,-.137,.015,.025,.01);
  patch(orange,0,.414,-.143,.008,.036,.007);
  for(const s of [-1,1]){
    const pocket=[[s*.137,.207,-.084],[s*.106,.157,-.109],[s*.064,.092,-.122]];
    strap(ox,.027,pocket);piping(black,.004,...pocket.map(([x,y,z])=>[x,y,z-.005]));
    patch(rubber,s*.132,.204,-.091,.012,.025,.013);
    // A continuous webbing loop passes over each shoulder and under
    // the carrier. Keep the edges stitched clear of the shell itself.
    const loop=[[.129,.111,.101],[.13,.17,.098],[.124,.226,.106],
      [.119,.295,.117],[.124,.377,.115],[.138,.433,.107],
      [.143,.476,.066],[.144,.493,.012],[.143,.48,-.06],
      [.135,.442,-.105],[.118,.394,-.126],[.108,.328,-.129],
      [.112,.25,-.119],[.136,.208,-.09]].map(([x,y,z])=>[s*x,y,z]);
    strap(black,.04,loop);
    for(const e of [-1,1]){
      const edge=loop.map(([x,y,z])=>[x+e*.018,y,z]);
      piping(trim,.0028,...edge);
      stitch(steel,edge.map(([x,y,z])=>[x-e*.005,y+.001,z+Math.sign(z)*.003]));
    }
    patch(black,s*.132,.403,.118,.052,.052,.014);
    patch(steel,s*.132,.405,.129,.037,.024,.009);
    patch(black,s*.132,.405,.135,.026,.012,.005);
    patch(orange,s*.132,.378,.127,.014,.016,.008);
    patch(trim,s*.112,.349,-.135,.049,.057,.02);
    for(let i=0;i<3;i++)patch(steel,s*.112,.337+i*.012,-.146,.036,.003,.005);
    piping(ox,.0037,[s*.153,.137,.058],[s*.168,.252,.042],[s*.193,.363,.045]);
  }
  // Tapered hydration pack with two raised, retroreflective chevrons.
  loft(black,[[.113,.057,.019,.122],[.139,.095,.036,.126],
    [.198,.104,.044,.13],[.329,.109,.047,.136],[.387,.105,.042,.128],
    [.415,.081,.024,.119]],16,.54);
  loft(scarlet,[[.142,.043,.008,.154,0,ox],[.169,.071,.016,.158,0,red],
    [.258,.087,.021,.17],[.327,.086,.022,.171],[.375,.081,.016,.159,0,red],
    [.388,.066,.013,.156,0,ox]],16,.66);
  for(const s of [-1,1]){
    piping(grey,.0038,[s*.055,.137,.152],[s*.086,.195,.165],[s*.095,.318,.169],
      [s*.093,.369,.159],[s*.069,.399,.151]);
    piping(ox,.003,[s*.032,.164,.174],[s*.066,.23,.181],[s*.075,.324,.185]);
    patch(orange,s*.093,.234,.175,.009,.033,.01);
    patch(trim,s*.092,.256,.174,.012,.014,.012);
  }
  for(const y of [.255,.317]){
    const z=y>.3?.196:.194;
    piping(ice,.012,[-.061,y-.01,z-.005],[-.048,y,z-.002],
      [0,y+.034,z],[.048,y,z-.002],[.061,y-.01,z-.005]);
  }
  patch(black,0,.19,.178,.078,.024,.008);
  patch(steel,0,.19,.184,.049,.007,.003);
  patch(black,0,.31,-.145,.209,.024,.01);
  patch(trim,.027,.31,-.155,.055,.038,.019);
  patch(orange,.027,.31,-.166,.023,.018,.008);
  loft(ox,[[.427,.128,.113],[.443,.146,.135,0,0,ox,-.009],
    [.471,.142,.136,0,0,red,.012],[.482,.131,.124,0,0,ox,-.013],
    [.501,.139,.131,0,0,red,.007],[.53,.104,.106,-.013,0,black]],24,.96,.005);
  const chest=piece(root);
  // A fitted hood over a hard shell, with a gathered nape and two
  // reinforced seams running all the way up to the brim.
  loft(scarlet,[
    [-.056,.079,.087,.011,0,black],[-.015,.096,.105,.016,0,ox,-.01],
    [.008,.115,.12,.009,0,ox,.009],[.033,.118,.11,-.011,0,red,.015],
    [.044,.11,.122,-.005,0,red,-.002],[.061,.11,.12,-.003,0,ox,-.016],
    [.083,.105,.117,-.005,0,red,.008],[.104,.109,.124,.003],
    [.13,.117,.138,.006,0,red],[.186,.122,.15,.001],
    [.227,.117,.146,-.002],[.254,.106,.134,-.008,0,scarlet],
    [.277,.088,.117,-.012],[.292,.071,.098,-.013,0,poppy],
    [.304,.049,.069,-.014],[.311,.024,.04,-.015],[.313,.01,.019,-.015]
  ],32,.95,.003);
  for(const s of [-1,1]){
    const crown=[[.061,.073,.096],[.059,.121,.122],[.055,.19,.137],
      [.05,.245,.124],[.041,.28,.095],[.034,.303,.045],
      [.031,.312,-.028],[.035,.294,-.101],[.05,.264,-.139]]
      .map(([x,y,z])=>[s*x,y,z]);
    piping(ox,.0032,...crown);
    stitch(poppy,crown.map(([x,y,z])=>[x-s*.005,y+.001,z+.002]),.01);
    piping(ox,.0035,[s*.096,.088,.06],[s*.079,.099,.092],
      [s*.045,.107,.122],[0,.103,.127]);
    piping(ice,.0045,[s*.079,.202,.122],[s*.097,.212,.096],[s*.11,.217,.064]);
  }
  // Elastic goggle band and an optical lens with a rubber surround.
  loft(black,[[.145,.126,.157,.002],[.185,.126,.158,.002]],28,.94);
  loft(trim,[[.148,.127,.159,.002],[.154,.127,.159,.002]],28,.94);
  patch(trim,0,.166,.161,.062,.044,.014);
  patch(steel,0,.166,.17,.05,.015,.008);
  patch(rubber,0,.166,.175,.035,.009,.006);
  loft(black,[[.03,.053,.038,-.108],[.054,.081,.052,-.112],
    [.085,.095,.068,-.11],[.144,.115,.067,-.108],
    [.206,.107,.068,-.107],[.239,.096,.064,-.103]],20,.76);
  loft(rubber,[[.119,.06,.044,-.134],[.142,.096,.059,-.128],
    [.172,.115,.068,-.127],[.209,.114,.067,-.125],[.233,.092,.053,-.13]],24,.83);
  loft(visor,[[.136,.042,.054,-.128],[.148,.086,.062,-.13],
    [.166,.106,.069,-.13],[.194,.111,.068,-.13],[.217,.103,.063,-.128],
    [.222,.085,.055,-.13]],28,.82);
  loft(ox,[[.223,.105,.056,-.127],[.237,.11,.064,-.122],
    [.248,.099,.054,-.107,0,red],[.259,.084,.047,-.094,0,scarlet]],22,.87);
  for(const s of [-1,1]){
    patch(trim,s*.12,.17,-.057,.017,.051,.07);
    patch(orange,s*.131,.171,-.064,.009,.025,.023);
    piping(black,.004,[s*.096,.154,-.15],[s*.104,.078,-.104],
      [s*.079,.031,-.115],[s*.066,-.031,-.071]);
    for(let j=0;j<3;j++)piping(grey,.0025,[s*.017,.071+j*.014,-.18],
      [s*.047,.078+j*.014,-.175],[s*.07,.089+j*.014,-.162]);
  }
  const head=piece(chest,0,.506,-.034);
  head.scale.z=.91;
  const limbs=[];
  for(const s of [-1,1]){
    loft(navy,[
      [-.466,.057,.061,.001,0,black],[-.425,.067,.074,-.006,0,navy,s*.008],
      [-.403,.073,.078,-.002,0,grey,s*.006],[-.384,.068,.071,.001,0,black,-s*.012],
      [-.372,.069,.073,.006,0,navy,-s*.015],[-.345,.077,.086,.005,0,grey,s*.009],
      [-.332,.074,.079,.005,0,navy,s*.008],[-.313,.08,.087,.002,0,grey,s*.013],
      [-.266,.076,.082,.004],[-.218,.081,.091,.002],[-.178,.088,.1,.005],
      [-.112,.093,.105,.007,0,navy,-.009],[-.091,.089,.099,.005,0,black,.004],
      [-.067,.09,.102,.001],[-.008,.083,.092,.004,0,black],[.039,.056,.068]
    ],20,.91,.0048);
    loft(black,[[-.262,.086,.096],[-.233,.087,.1]],20,.8);
    loft(trim,[[-.257,.087,.097],[-.252,.088,.099]],20,.8);
    loft(grey,[[-.28,.023,.063,.006,s*.083,black],[-.26,.033,.069,.005,s*.085],
      [-.189,.027,.068,.003,s*.086,navy],[-.141,.031,.074,.003,s*.086],
      [-.133,.021,.062,.005,s*.087]],12,.54);
    loft(black,[[-.185,.036,.072,.003,s*.089],[-.135,.037,.075,.003,s*.086]],12,.5);
    patch(trim,s*.12,-.159,.007,.016,.052,.051);
    patch(steel,s*.13,-.16,.007,.006,.02,.029);
    patch(rubber,s*.134,-.161,.007,.004,.012,.018);
    patch(s<0?orange:grey,s*.109,-.204,.06,.014,.046,.016);
    piping(black,.003,[s*.081,-.112,.066],[s*.096,-.185,.079],
      [s*.094,-.246,.078],[s*.065,-.309,.067]);
    piping(trim,.005,[s*.067,-.378,.047],[s*.047,-.387,.068],[0,-.382,.078]);
    const thigh=piece(hips,s*.086,0,0);
    loft(navy,[
      [-.391,.047,.052],[-.371,.057,.06,0,0,grey,-.009*s],
      [-.338,.05,.059,0,0,black,.012*s],[-.302,.061,.062,.008,0,navy,-.013*s],
      [-.23,.056,.066,.009],[-.134,.072,.083,.016,0,grey],
      [-.084,.074,.071,.005,0,navy,.011*s],[-.047,.07,.07,.01,0,black,-.015*s],
      [.003,.07,.075],[.033,.061,.06]
    ],18,.97,.005);
    loft(black,[[-.117,.033,.008,-.062],[-.077,.056,.02,-.061],
      [-.038,.057,.023,-.064],[.019,.056,.021,-.064],[.043,.04,.013,-.054]],14,.7);
    for(let j=0;j<3;j++)patch(trim,0,-.052+j*.024,-.086,.071,.012,.009);
    piping(black,.004,[s*.052,-.082,.055],[s*.046,-.16,.081],
      [s*.034,-.246,.064],[s*.049,-.323,.044]);
    loft(black,[[-.429,.047,.048],[-.381,.051,.056]]);
    loft(scarlet,[[-.395,.054,.061],[-.37,.059,.064]]);
    loft(s>0?ice:trim,[[-.34,.057,.065],[-.326,.06,.066]]);
    patch(steel,s*.023,-.298,.069,.014,.034,.007);
    const shin=piece(thigh,0,-.427,0);
    // High-tops. The soles remain parallel to the surface during stance.
    loft(rubber,[[-.082,.058,.128,-.059],[-.071,.065,.143,-.063]],20,.71);
    for(let k=0;k<8;k++)for(const e of [-1,1]){
      const z=.046-.031*k;
      patch(k<2||k===6?red:trim,e*.027,-.084,z+.004*e,.045,.009,.019);
    }
    loft(ice,[[-.074,.065,.145,-.063],[-.064,.069,.147,-.063],
      [-.055,.066,.151,-.062,0,steel],[-.042,.068,.15,-.061]],20,.71);
    loft(navy,[[-.044,.066,.147,-.062],[-.031,.065,.144,-.062,0,black],
      [-.011,.063,.127,-.056],[.014,.061,.1,-.031],[.051,.054,.059,.002]],18,.75);
    loft(scarlet,[[-.048,.054,.047,.038,0,ox],[-.023,.067,.052,.034],
      [.008,.061,.033,.051],[.019,.053,.033,.043,0,red]],16,.71);
    loft(black,[[.009,.058,.079,-.007],[.03,.059,.076,-.006],[.044,.055,.067,-.004]]);
    patch(ice,0,-.014,.087,.061,.011,.006);
    patch(rubber,0,.025,.079,.025,.062,.012);
    patch(orange,0,.046,.088,.013,.019,.007);
    for(const e of [-1,1]){
      piping(ice,.006,[e*.058,-.032,.022],[e*.07,-.017,-.041],[e*.061,-.014,-.113]);
      piping(red,.004,[e*.059,-.024,-.114],[e*.042,-.02,-.17],[0,-.026,-.2]);
    }
    loft(black,[[.008,.03,.014,-.114],[.023,.03,.014,-.09],
      [.039,.027,.014,-.066],[.052,.027,.014,-.052,0,ox]],12,.57);
    for(let k=0;k<4;k++){
      const z=-.124+k*.019,y=.019+.0105*k;
      piping(steel,.0034,[-.036,y-.006,z],[.002,y+.007,z+.008],[.036,y,z+.014]);
      piping(ice,.0028,[.036,y-.006,z],[0,y+.009,z+.009],[-.036,y,z+.014]);
    }
    const shoe=piece(shin,0,-.413,0);

    // Raglan sleeves, segmented reflective bands, reinforced elbows.
    loft(red,[[-.33,.048,.049,0,0,ox],[-.296,.057,.057,.004,0,red,-s*.012],
      [-.272,.064,.062,.004,0,red,s*.007],[-.259,.063,.061,0,0,ox,s*.002],
      [-.242,.07,.071,.002,0,scarlet,s*.009],[-.227,.064,.066,.005,0,red,s*.004],
      [-.211,.06,.067,.003,0,ox,-s*.013],[-.198,.068,.071,0,0,red,-s*.008],
      [-.18,.071,.073,.006,0,scarlet],[-.141,.071,.072,.005,0,red],
      [-.11,.07,.074,.003,0,red,s*.005],[-.085,.073,.077,0,0,scarlet,-s*.01],
      [-.064,.076,.079,0,0,scarlet,-s*.007],[-.033,.078,.083],
      [.008,.072,.08,0,0,scarlet],[.032,.064,.068,0,-s*.006,poppy],
      [.056,.044,.051,0,-s*.017,red],[.069,.024,.03,0,-s*.026,red]],22,.96,.0058);
    loft(ox,[[-.165,.075,.081,.004,0,ox,.016*s],[-.11,.075,.081,.002,0,ox,.016*s]],20);
    loft(ice,[[-.142,.076,.083,.003,0,ice,.016*s],[-.119,.076,.083,.003,0,ice,.016*s]],20);
    loft(black,[[-.166,.077,.084,.004,0,black,.016*s],[-.153,.077,.083,.004,0,black,.016*s]],20);
    piping(ox,.003,[s*.044,.026,.058],[s*.034,-.033,.081],
      [s*.018,-.101,.079],[s*.018,-.14,.079]);
    patch(black,s*.074,-.048,.004,.009,.064,.061);
    patch(ice,s*.08,-.038,.003,.005,.011,.031);
    patch(orange,s*.08,-.055,.003,.005,.009,.03);
    const arm=piece(chest,s*.193,.414,0);
    loft(scarlet,[[-.262,.042,.042,0,0,ox],[-.236,.049,.052,0,0,red,s*.007],
      [-.218,.056,.055,0,0,scarlet,s*.009],[-.204,.05,.053,0,0,red,.003*s],
      [-.189,.048,.049,0,0,ox,-s*.011],[-.176,.054,.055,0,0,red,-s*.009],
      [-.155,.058,.056,0,0,scarlet,.003*s],[-.137,.054,.058,0,0,red,.008*s],
      [-.115,.059,.062,.003,0,scarlet,s*.01],[-.084,.062,.069,.004,0,red],
      [-.051,.066,.067,.006,0,red,-s*.009],[-.024,.064,.06,.006,0,ox,-s*.014],
      [.001,.059,.057,.004,0,red],[.044,.051,.05]],18,.94,.005);
    loft(black,[[-.099,.025,.012,.064],[-.062,.042,.016,.062],[0,.048,.023,.054],
      [.033,.039,.019,.048]],14,.71);
    loft(black,[[-.284,.039,.039],[-.251,.042,.043],[-.23,.053,.051]]);
    loft(trim,[[-.26,.048,.049],[-.237,.053,.053]]);
    loft(orange,[[-.241,.054,.054],[-.237,.054,.054]]);
    if(s<0){
      patch(rubber,s*.05,-.238,.001,.02,.059,.046);
      patch(steel,s*.062,-.237,.002,.005,.049,.041);
      patch(visor,s*.066,-.237,.002,.005,.041,.034);
    }
    const forearm=piece(arm,0,-.305,0);
    // Glove palm and individual bent fingers, with the thumb across them.
    loft(black,[[-.091,.021,.034,-.004],[-.08,.031,.047,-.004,0,rubber],
      [-.055,.033,.046,-.003,0,trim],[-.018,.029,.039],[.021,.033,.035]],14,.78);
    patch(trim,s*.029,-.054,-.001,.011,.034,.06);
    for(let j=0;j<4;j++){
      const z=(j-1.5)*.022-.006,drop=[0,.009,.006,-.005][j];
      loft(rubber,[[-.132-drop,.009,.008,z,-s*.005],[-.123-drop,.02,.01,z,s*.004],
        [-.105,.02,.011,z,s*.013,black],[-.095,.016,.011,z,s*.019,navy],
        [-.081,.016,.011,z,s*.019,trim],[-.065,.013,.009,z,s*.014,black]],8,.9);
    }
    loft(black,[[-.107,.012,.014,-.018,-.022*s],[-.092,.018,.017,-.031,-.029*s],
      [-.065,.018,.021,-.039,-.025*s,trim],[-.029,.015,.018,-.022,-.018*s]]);
    const hand=piece(forearm,0,-.278,0);
    limbs.push({s,thigh,shin,shoe,arm,forearm,hand});
  }
  // A short orange safety streamer is sewn into the left side of the collar.
  const ribbon=new THREE.PlaneGeometry(1,1,3,18);
  const colors=[];
  for(let i=0;i<=18;i++)for(let j=0;j<4;j++) {
    const col=new THREE.Color(i===15||i===16?ice:(j===0||j===3?red:orange));
    colors.push(col.r,col.g,col.b);
  }
  ribbon.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  ribbon.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const scarf=new THREE.Mesh(ribbon,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  scarf.material.forceSinglePass=true;
  scarf.frustumCulled=false;
  chest.add(scarf);

  let phase=0, run=0, air=0, lead=1, previousTime=-1;
  function pose(t,dt,speed,vy,grounded,land,winTime) {
    const won=winTime>=0;
    if(t<previousTime||dt===0) { phase=0; run=0; air=0; }
    previousTime=t;
    const pace=won?0:sat(speed/5.55);
    run=mix(run,sqrt(pace),1-Math.exp(-dt*17));
    if(!grounded && air<.01) lead=(phase>.45?1:-1);
    air=grounded ? max(0,air-dt*12) : min(1,air+dt*9);
    const fly=smooth(air);
    const impact=land*(1-fly);
    const stride=run*(1-fly)*(1-.72*impact);
    // During stance the foot moves back 0.818 m over 30% of a stride.
    // Match that to forward speed so the planted foot doesn't skate.
    phase=(phase+dt*(.72+1.31*pace)*run*(1-fly))%1;
    const beat=cos(TAU*(phase-.34)), bob=cos(2*TAU*(phase-.15));
    const breath=sin(t*2.95), glide=smooth((vy+9)/18);
    const apex=4*glide*(1-glide);
    const cheer=won?smooth((winTime-.12)/.55):0;
    const reach=cheer*(1-smooth((winTime-2.45)/1.1));
    const hop=won?max(0,sin(sat((winTime-.31)/.48)*Math.PI))*.18:0;
    const hipY=.909+.004*breath-stride*(.064+.047*bob)-impact*.185;
    root.position.set(.014*stride*cos(TAU*(phase-.15))+.008*sin(t*1.7),hipY+hop,0);
    const lean=-.088-.19*stride-.39*impact-(.064+.133*glide)*fly+.126*cheer;
    const twist=.207*stride*beat-(.104+.026*sin(1.82*t))*(1-stride)*(1-fly)+
      .232*fly*lead*(.55+.45*glide)+.12*reach;
    hips.rotation.y=-twist*.33;
    chest.rotation.set(lean+.017*breath,twist,.06*stride*beat+.08*fly*lead,'YXZ');
    head.rotation.set(-lean*.7+.018*breath+.14*cheer-.065*glide*fly,
      -twist*.66+.066*sin(t*1.1)*(1-run),-.04*beat*stride);
    for (const {s,thigh,shin,shoe,arm,forearm,hand} of limbs) {
      const p=(phase+(s===1?0:.5))%1, forward=s===lead;
      const swing=beat*s;
      let z=mix(-s*(.109+.08*impact),sample(p,1),stride);
      let y=mix(.086,sample(p,2),stride);
      let foot=mix(0,sample(p,3),stride);
      z=mix(z,forward?-.235-.205*glide-.09*apex:.24+.30*glide,fly);
      y=mix(y,forward?.11+.33*glide+.162*apex:.17+.22*glide+.19*apex,fly);
      foot=mix(foot,forward?-.075-.255*glide:-.47-.56*glide-.28*apex,fly);
      // Toe clearance as the heel lifts off the platform, including during landings.
      y=max(y,.087*cos(foot)+(foot>0?.066:-.186)*sin(foot));
      // Two-link IK, solved in the sagittal plane.
      const h=hipY-y, length=min(.839,sqrt(z*z+h*h)), a=.427,b=.413;
      const hip=atan2(-z,h)+acos((a*a+length*length-b*b)/(2*a*length));
      const bend=acos((a*a+b*b-length*length)/(2*a*b))-Math.PI;
      thigh.rotation.set(hip, -s*(.105-.075*stride),s*(.075+.08*impact+.065*fly-.055*stride),'YZX');
      shin.rotation.x=bend;
      shoe.rotation.set(foot-hip-bend,-s*.029,-s*.045);
      const pump=mix(-.143-.102*s+.023*sin(1.79*t+s),-.19+.88*swing,stride);
      const flare=fly*(forward?-.81:.96)*(.28+.72*glide);
      const lift=s===1?reach:.65*reach;
      arm.rotation.set(mix(pump*(1-fly)+flare-.46*impact,.32,lift),
        s*(.10+.12*stride),s*(.175+.017*breath+.091*stride+(.36+.48*apex)*fly+.33*impact+2.44*lift),'ZXY');
      forearm.rotation.set(.405+.055*s+.027*breath+stride*(.842+.29*swing)+
        fly*(forward?.11:.75*glide)+impact*.32+.08*lift,0,-s*.127);
      hand.rotation.set(.041+.086*run,s*.095,s*.017);
    }
    const verts=ribbon.attributes.position,wind=.21+.58*run+.16*fly;
    for(let i=0;i<=18;i++) {
      const u=i/18, wave=sin(12*u-7*t);
      const x=-.096-u*(.143+.13*run)-.037*u*sin(9*u-4*t);
      const y=.477-u*(.424-.418*wind+.09*fly*(2*glide-1))+
        (.013+.033*wind)*u*wave+.018*sin(u*10-t*6)*u;
      const z=.087+(.113+.206*wind)*u+.079*(1-Math.exp(-12*u));
      const tilt=.64+.61*sin(u*8-5*t)*u;
      for(let j=0;j<4;j++) {
        const width=(j/3-.5)*(.061-.022*u);
        verts.setXYZ(4*i+j,x+width*cos(tilt),y-width*sin(tilt),z+width*.37+.003*sin(j*Math.PI/3));
      }
    }
    verts.needsUpdate=true;ribbon.computeVertexNormals();
  }
  pose(0,0,0,0,true,0,-1);
  return {model,pose};
}
