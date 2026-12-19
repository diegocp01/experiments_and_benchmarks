import * as THREE from 'three';
import {truckBounds} from './vehicle-bounds.js';

// One shared atlas for lamps, trim, medallions and the transit destination boards.
const rubber = 0x11131a;
const steel = 0x758291;
const windowTint = 0x071323;
const white = 0xffffff;
const tile = {
  brake:[1,1,510,126], head:[513,1,510,126], grille:[1,129,510,126],
  transit:[513,129,510,126],
  plain:[986,934,10,10], checker:[1,257,1022,62], taxi:[2,322,508,124],
  plate:[2,1026,124,60], door:[769,321,254,126], bus:[1,449,1022,106],
  rearGlass:[2,1346,1020,316], frontGlass:[2,1666,1020,316],
  busGlass:[514,322,252,124],
  rescue:[1,557,1022,114], fan:[1,673,318,318], halo:[321,673,318,318],
  ambulance:[641,673,318,318],
  radiator:[1026,2,1020,444], engine:[1026,450,1020,316], valve:[1026,770,508,252],
  fleet:[1538,770,252,124], caution:[1538,898,508,124], stop:[1794,770,252,124],
  emergency:[1026,1026,508,124], chevron:[1538,1026,508,124], medallion:[1026,1154,252,252],
  projector:[1282,1154,764,252], lens:[1026,1410,1020,252],
  wheel:[1026,1666,380,380], tread:[1410,1666,634,124], route:[1410,1794,634,250],
};
let materials;
const models = new Map();

function atlas() {
  const canvas = document.createElement('canvas');
  canvas.width=2048;canvas.height=2048;
  const c = canvas.getContext('2d');
  function fill(col,x,y,w,h) {
    c.fillStyle = col;
    c.fillRect(x,y,w,h);
  }
  function label(str,col,size,x,y,w) {
    c.fillStyle = col;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 ' + size + 'px Arial, sans-serif';
    c.fillText(str,x,y,w);
  }
  fill('#fff',0,0,1024,1024);
  function gradient(y,h,...stops){
    const grad=c.createLinearGradient(0,y,0,y+h);
    stops.forEach((col,i)=>grad.addColorStop(i/(stops.length-1),col));
    return grad;
  }
  function dot(x,y,r,col){
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  fill(gradient(0,128,'#5a020a','#e60616','#880005','#fb1324','#520306'),0,0,512,128);
  for(let i=9;i<506;i+=10)fill('#38000955',i,3,3,121);
  for(let i=14;i<507;i+=14)for(let j=0;j<2;j++)dot(i,24+j*72,6,'#ff8b64');
  fill('#ff5041',12,35,488,7);
  fill('#ffddd3',12,38,486,2);
  fill('#e12920',12,83,488,5);
  fill(gradient(0,128,'#364760','#fcfffe','#6c8197','#e5e9e3','#1d2741'),512,0,512,128);
  for(let i=0;i<3;i++){
    const cx=612+i*156;
    for(const [r,col] of [[55,'#324060'],[49,'#d7e7ed'],[45,'#8096ba'],[39,'#fff']])dot(cx,62,r,col);
  }
  fill('#fffef0',526,102,482,12);
  fill('#090f17',0,128,512,128);
  for(let i=0;i<512;i+=14)for(let j=0;j<128;j+=9)fill('#38414e',i+(j%2)*7,128+j,12,2);
  fill(gradient(128,128,'#d4dde1','#fff','#9fb3be'),512,128,512,128);
  label('NYC TRANSIT','#19315c',55,768,175,425);
  label('New York City Bus','#252738',31,768,221,400);
  fill('#ffbf10',0,256,1024,64);
  for(let i=0;i<32;i++) fill('#171622',32*i,256+32*(i%2),32,32);
  fill(gradient(320,128,'#e5ad40','#fff2b1','#ffda7f'),0,320,512,128);
  for(const x of [6,414]) {
    fill('#25211b',x,326,92,116);
    label('NYC','#ffda71',32,x+46,365,76);
    label('TLC','#ffda71',30,x+46,407,70);
  }
  label('TAXI','#191a1c',109,256,392,290);
  for(let i=0;i<40;i++){
    const x=128*(i%8),y=1024+64*Math.floor(i/8);
    fill(gradient(y,64,'#fff2ad','#f8c543','#ed961f'),x,y,128,64);
    fill('#151f42',x,y,128,12);
    label('NEW YORK','#fff1ac',10,x+64,y+7,122);
    const code=(1+i*7%9)+String.fromCharCode(65+(13+9*i)%26)+(10+(33+23*i)%90);
    label(code,'#10152e',38,x+64,y+34,109);
    label(i<15?'TLC':'EMPIRE STATE','#10152e',8,x+64,y+57,112);
    for(const a of [10,118])dot(x+a,y+19,2.4,'#94836a');
  }
  // Shadowed headrests, door frames and heater elements behind tinted glass.
  // The window surface itself reflects the city through the environment probe.
  for(const [y,rear] of [[1344,true],[1664,false]]){
    fill(gradient(y,320,'#101621','#344763','#617088','#202d43'),0,y,1024,320);
    c.save();c.translate(0,y);
    fill('#1d2432',0,0,1024,47);
    fill('#1a2533',0,234,1024,86);
    for(let j=0;j<6;j++)fill('#d7bbaa88',j*163+6,51,93,6);
    // Other cars' unfocused tail lamps through the open cabin.
    for(let j=0;j<15;j++) {
      const px=43+j*66,py=176+Math.sin(j*10)*32;
      const spot=c.createRadialGradient(px,py,2,px,py,24);
      const tone=['#ff5a41','#ffc063','#c8e7fa'][j%3];
      spot.addColorStop(0,tone+'cf');spot.addColorStop(.37,tone+'6f');spot.addColorStop(1,tone+'00');
      fill(spot,px-24,py-24,48,48);
    }
    for(const x of [242,782]){
      fill('#2b3543',x-55,196,9,52);
      fill('#2b3543',x+44,196,9,52);
      for(const [y,w,h] of [[123,83,87],[222,143,94]]){
        c.fillStyle=gradient(y,h,'#697988','#1a2531','#0e1622','#121728');
        c.beginPath();c.moveTo(x-w,y+h);
        c.quadraticCurveTo(x-w-4,y+6,x-w+33,y+4);
        c.quadraticCurveTo(x,y-2,x+w-33,y+4);
        c.quadraticCurveTo(x+w+4,y+6,x+w,y+h);c.fill();
      }
    }
    if(rear){
      for(let i=0;i<10;i++)fill('#17151b99',0,24+i*29,1024,2);
      fill(gradient(0,320,'#ff351340','#1b243522','#34405b09'),0,0,1024,320);
    }else{
      fill('#0d131e',456,53,112,24);
      fill('#0d131e',502,26,20,36);
    }
    const glint=c.createLinearGradient(0,0,1024,0);
    glint.addColorStop(0,'#4774abc2');glint.addColorStop(.34,'#55d9ff13');
    glint.addColorStop(.66,'#ff483817');glint.addColorStop(1,'#af403aa3');
    fill(glint,0,0,1024,320);
    fill('#10161d',0,0,1024,18);
    fill('#10161d',0,299,1024,21);
    c.restore();
  }
  fill(gradient(320,128,'#132136','#414f61','#222c3a'),512,320,256,128);
  for(let j=0;j<4;j++){
    fill('#172631',513+j*64,377,3,70);
    dot(540+j*64,398,13,'#0d1622');
    fill('#101825',519+j*64,402,41,46);
    fill('#ffca8799',520+j*64,333,51,4);
    fill('#88909a77',514+j*64,335,2,58);
  }
  fill('#ffad07',768,320,256,128);
  dot(961,384,57,'#121315');
  label('NYC','#131315',61,837,387,126);
  label('T','#ffb700',96,961,392,89);
  fill('#0b141f',0,448,1024,108);
  label('M7   14 ST via 7 AV','#ffab25',103,512,506,965);
  for(let i=0;i<1024;i+=6) fill('#190f0b99',i,448,1,108);
  for(let i=448;i<556;i+=6) fill('#190f0b99',0,i,1024,1);
  fill('#cc1931',0,556,1024,116);
  label('F I R E    •    R E S C U E','#fff6da',89,512,620,965);
  fill('#515b78',0,672,320,320);
  c.save();
  c.translate(160,832);
  for(let i=0;i<15;i++) {
    c.beginPath();
    c.arc(0,0,145-i*9,0,2*Math.PI);
    c.lineWidth = 6;
    c.strokeStyle = '#0c1828';
    c.stroke();
  }
  for(let i=0;i<8;i++) {
    c.rotate(Math.PI/4);
    fill('#8594aa',-3,0,6,145);
  }
  c.restore();
  const halo = c.createRadialGradient(480,832,2,480,832,152);
  ['#fff','#bbb','#777','#3c3c3c','#111','#000'].forEach((s,i)=>halo.addColorStop(i/5,s));
  fill(halo,320,672,320,320);
  c.save();
  c.translate(800,832);
  for(let i=0;i<3;i++) {
    c.rotate(Math.PI/3);
    fill('#2652bb',-34,-142,68,284);
  }
  c.restore();
  // Recessed bus radiator. The fans sit in the dark behind the louvre blades.
  fill(gradient(0,448,'#3d434a','#171b23','#222428','#090e14'),1024,0,1024,448);
  for(const x of [1274,1798]){
    dot(x,212,199,'#080c0e');
    c.save();c.translate(x,212);
    for(let i=0;i<11;i++){
      c.rotate(Math.PI*2/11);
      c.fillStyle=gradient(0,176,'#1f2730','#566073','#222934');
      c.beginPath();c.moveTo(0,24);c.quadraticCurveTo(-58,63,-30,175);
      c.lineTo(34,171);c.lineTo(5,23);c.fill();
    }
    c.restore();
    dot(x,212,53,'#273340');dot(x,212,42,'#121a24');
  }
  for(let i=0;i<127;i++)fill('#0a0c0f97',1030+i*8,9,3,422);
  for(let i=0;i<24;i++){
    const y=12+i*17;
    fill(gradient(y,11,'#778088','#373e49','#151820','#07090e'),1030,y,1012,11);
    fill('#73808877',1041,y,576,1);
  }
  for(const x of [1030,1186,1531,1880,2024]){
    fill('#0a0c0f',x,6,15,432);
    fill('#36404a',x+3,6,4,432);
    for(let k=0;k<4;k++)dot(x+8,25+k*132,3,'#9da2a6');
  }
  // Riveted access panels and manufacturer markings.
  fill(gradient(448,320,'#939da4','#c2cbd0','#949ca2','#5a666f'),1024,448,1024,320);
  for(let j=0;j<2;j++){
    const x=1024+j*512;
    fill('#2f363e',x+5,455,502,303);
    fill(gradient(454,284,'#c4c9cd','#aab2bb','#9aa2a9'),x+9,459,494,294);
    for(let i=0;i<7;i++){
      fill('#191f23',x+36,493+i*32,441,19);
      fill(gradient(493+i*32,18,'#a6b1b8','#475261','#0e1723'),x+38,493+i*32,437,13);
    }
    for(const a of [21,489])for(const b of [470,736])dot(x+a,b,4,'#444a54');
  }
  fill(gradient(768,256,'#b4bec8','#77808d','#8996a4'),1024,768,512,256);
  for(let i=0;i<9;i++){
    fill('#0e1319',1040,779+i*26,480,17);
    fill('#c8cdd0',1040,799+i*26,480,3);
  }
  fill('#12151b',1536,768,256,128);
  label('7826','#f9fbff',87,1664,837,217);
  fill('#fff6cc',1792,768,256,128);
  label('CAUTION','#15171a',39,1920,801,230);
  label('WIDE TURNS','#921718',35,1920,859,219);
  fill('#f1c51b',1536,896,512,128);
  label('KEEP  CLEAR','#121523',52,1792,941,451);
  label('FREQUENT   STOPS','#181f25',30,1792,990,439);
  fill('#f6f4ed',1024,1024,512,128);
  label('AMBULANCE','#be1420',82,1280,1092,482);
  fill('#c5121b',1536,1024,512,128);
  c.save();
  c.beginPath();c.rect(1536,1024,512,128);c.clip();
  for(const s of [-1,1])for(let j=0;j<5;j++){
    const x=1792+s*78*j;
    c.fillStyle='#ffee87';
    c.beginPath();c.moveTo(x,1024);c.lineTo(x+35*s,1024);c.lineTo(x+137*s,1152);c.lineTo(x+102*s,1152);c.fill();
  }
  c.restore();
  fill('#101723',1024,1152,256,256);
  dot(1152,1280,116,gradient(1164,232,'#fff','#8fa8c6','#444e5e','#d8dfe4'));
  dot(1152,1280,101,'#103057');
  dot(1152,1280,86,'#041728');
  label('T','#d6e4f4',147,1152,1296,145);
  fill(gradient(1152,256,'#242735','#9da4a8','#202731','#9ea5ad','#303541'),1280,1152,768,256);
  for(let i=0;i<3;i++){
    const x=1404+247*i;
    for(const [r,col] of [[111,'#535f70'],[97,'#fcf9ea'],[85,'#1d2132'],[75,'#787d86'],[68,'#192c39'],[62,'#d6ecfe'],[45,'#fffef4']])dot(x,1280,r,col);
    dot(x-19,1252,18,'#fff');
    fill('#fff9cc',x-93,1372,187,7);
  }
  fill(gradient(1408,256,'#4b060c','#ff2110','#52101a','#f90908','#530a0c'),1024,1408,1024,256);
  for(let i=0;i<64;i++){
    fill('#49061399',1025+i*16,1411,5,245);
    for(const y of [1457,1597])dot(1032+i*16,y,5,'#ffcf73');
  }
  fill('#fffad3',1032,1450,1008,3);
  // The brake disc is a separate surface behind the alloy spokes.
  const mid=1216;
  fill('#101318',1024,1664,384,384);
  for(let i=0;i<42;i++)dot(mid,1856,185-i*3,i%2?'#555861':'#4a535b');
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    for(const r of [122,146])dot(mid+r*Math.sin(a),1856+r*Math.cos(a),4,'#1b1d1d');
  }
  dot(mid,1856,78,'#141920');
  fill('#1a1b1f',1408,1664,640,128);
  for(let i=0;i<35;i++){
    fill('#313136',1411+i*18,1665,10,126);
    for(let j=0;j<4;j++)fill('#07080b',1408,1675+j*35,640,4);
  }
  fill(gradient(1792,256,'#242d36','#182835','#1e2f3b'),1408,1792,640,256);
  label('NEW YORK CITY','#f5ecda',59,1728,1866,489);
  label('clean air bus','#83c1ba',66,1728,1961,500);
  // Faint weathering in textured metalwork breaks up perfectly uniform bands.
  let seed=168;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let j=0;j<4700;j++)fill(j%2?'#100c0a19':'#e5e9ea19',1024+rand()*1018,rand()*984,1+rand()*3,1+rand()*16);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// The same rain field repeats in vehicle space on the doors, glass and roof.
// A tiny texture supplies filtered normals so beads fade out with distance.
function rainMap(){
  const n=256, pixels=new Uint8Array(n*n*4);
  let state=41;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  for(let i=0;i<pixels.length;i+=4){
    pixels[i]=pixels[i+1]=128; pixels[i+2]=rand()*255; pixels[i+3]=0;
  }
  for(let i=0;i<1450;i++){
    const x=rand()*n,y=rand()*n,r=.5+rand()**3*2.4;
    for(let v=Math.floor(y-r);v<=y+r;v++)for(let u=Math.floor(x-r);u<=x+r;u++){
      const a=(u-x)/r,b=(v-y)/r,d=a*a+b*b;
      if(d>1)continue;
      const k=4*((u&255)+(v&255)*n);
      pixels[k]=128+120*a;pixels[k+1]=128+120*b;pixels[k+3]=255*(1-d);
    }
  }
  const map=new THREE.DataTexture(pixels,n,n);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

function makeMaterials(){
  const map = atlas();
  const rain=rainMap();
  const metal = new THREE.MeshStandardMaterial({
    map, vertexColors:true, roughness:.29, metalness:.08, envMapIntensity:1.86
  });
  // Keep rubber, lacquer, chrome and tinted glass in the same draw call.
  metal.onBeforeCompile = shader=>{
    shader.uniforms.beads={value:rain};
    shader.vertexShader = 'attribute float gloss; varying vec4 panel; varying vec3 axis,localEye;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        panel=vec4(position,gloss);axis=normal;
        localEye=(vec4(cameraPosition-(modelMatrix*vec4(position,1.)).xyz,0.)*modelMatrix).xyz;
      `);
    shader.fragmentShader = 'uniform sampler2D beads; varying vec4 panel; varying vec3 axis,localEye;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        vec2 sampleUV=vMapUv;
        if(panel.w>.73&&vMapUv.x<.5&&vMapUv.y<.344){
          // Move the cabin on a deeper plane behind the glass. The perimeter
          // stays fixed at the rubber gasket at grazing angles.
          vec2 room=vec2(vMapUv.x*2.,fract((vMapUv.y-.03125)*6.4));
          vec2 edge=smoothstep(vec2(.0),vec2(.14),min(room,1.-room));
          vec3 eye=normalize(localEye);
          sampleUV-=edge*vec2(sign(axis.z)*eye.x,eye.y-.23)*vec2(.071,.018);
        }
        diffuseColor*=texture2D(map,sampleUV);
      `).replace('#include <normal_fragment_maps>', `
        float shiny = panel.w;
        vec3 N = abs(axis);
        vec2 st = N.y>max(N.x,N.z) ? panel.xz : vec2(N.x>N.z?panel.z:panel.x,panel.y*.78);
        vec4 bead = texture2D(beads,st*1.18);
        float lacquer = smoothstep(.04,.18,shiny);
        float chrome = smoothstep(.30,.42,shiny)*(1.0-smoothstep(.6,.73,shiny));
        float glass = smoothstep(.64,.75,shiny);
        float streaks=texture2D(beads,st*vec2(.112,.029)).b;
        float muck=smoothstep(.74,1.82,-panel.y)*(.33+.48*streaks+.19*bead.b);
        roughnessFactor = mix(.64,.176,lacquer)-.104*shiny+.115*bead.a+.093*muck;
        metalnessFactor = chrome*.81+lacquer*.09;
        diffuseColor.rgb *= .918+.09*bead.b+.067*streaks-bead.a*.19-.215*muck;
        diffuseColor.rgb += vec3(.022,.018,.015)*muck*(streaks+.4*bead.a);
        // Very slight crowning breaks up the reflections on broad door panels.
        vec3 bend=vec3(0.);
        if(N.y>.9) bend=vec3(panel.x*.041,0.,panel.z*.026);
        else if(N.z>.7) bend=vec3(panel.x*.04,(panel.y+.46)*.148,0.);
        else bend=vec3(0.,(panel.y+.75)*.088,panel.z*.043);
        normal = normalize(normal+(viewMatrix*vec4(bend*lacquer,0.)).xyz+
                    vec3((bead.rg-vec2(.502))*.53*lacquer,0.));
      `).replace('#include <lights_physical_fragment>',`
        #include <lights_physical_fragment>
        material.specularColor += vec3((.053*lacquer+.216*glass)*(1.-chrome));
      `).replace('#include <aomap_fragment>',`
        reflectedLight.directSpecular*=1.-.75*glass;
        reflectedLight.indirectSpecular/=1.+glass*reflectedLight.indirectSpecular*.47;
        #include <aomap_fragment>
      `);
  };
  const lit = new THREE.MeshBasicMaterial({map,vertexColors:true});
  const glow = new THREE.MeshBasicMaterial({
    map,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,
    depthWrite:false,fog:false
  });
  return [metal,lit,glow];
}

// Indexed quad batches keep the detailed silhouettes and graphics to three
// draws per vehicle, including the additive lamp haloes.
class Batch {
  constructor(){
    this.xyz=[]; this.uv=[]; this.rgb=[]; this.index=[]; this.gloss=[];
    this.normals=[];
  }
  face(a,b,c,d,col,shine=.14,rect=tile.plain) {
    const v = this.xyz.length/3;
    this.xyz.push(...a,...b,...c,...d);
    this.index.push(v,v+1,v+2,v,v+2,v+3);
    const [x,y,w,h] = rect;
    const l=x/2048,r=(x+w)/2048,t=1-y/2048,bot=1-(y+h)/2048;
    this.uv.push(l,bot,r,bot,r,t,l,t);
    const {r:red,g,b:blue} = new THREE.Color(col);
    for (let i=0;i<4;i++) {
      this.rgb.push(red,g,blue);
      this.gloss.push(shine);
    }
  }
  top(x,y,z,w,d,col,shine,tex) {
    const l=x-w/2,r=x+w/2,f=z-d/2,b=z+d/2;
    this.face([l,y,b],[r,y,b],[r,y,f],[l,y,f],col,shine,tex);
  }
  end(x,y,z,w,h,col,shine,tex) {
    const dx=Math.sign(z)*w/2,hi=y+h/2,lo=y-h/2;
    this.face([x-dx,lo,z],[x+dx,lo,z],[x+dx,hi,z],[x-dx,hi,z],col,shine,tex);
  }
  side(x,y,z,d,h,col,shine,tex) {
    const dz=Math.sign(x)*d/2,hi=y+h/2,lo=y-h/2;
    this.face([x,lo,z+dz],[x,lo,z-dz],[x,hi,z-dz],[x,hi,z+dz],col,shine,tex);
  }
  box(x,y,z,w,h,d,col,shine=.14) {
    const l=x-w/2,r=x+w/2,lo=y-h/2,hi=y+h/2,f=z-d/2,b=z+d/2;
    this.top(x,hi,z,w,d,col,shine);
    this.face([l,lo,b],[r,lo,b],[r,hi,b],[l,hi,b],col,shine);
    this.face([r,lo,f],[l,lo,f],[l,hi,f],[r,hi,f],col,shine);
    this.face([l,lo,f],[l,lo,b],[l,hi,b],[l,hi,f],col,shine);
    this.face([r,lo,b],[r,lo,f],[r,hi,f],[r,hi,b],col,shine);
    this.face([l,lo,f],[r,lo,f],[r,lo,b],[l,lo,b],col,shine);
  }
  // Rounded lofts. Each row stores half extents and an optional fore/aft offset.
  // Smooth corner normals keep the reflected signs continuous across the bends.
  shell(rows){
    let prev;
    for(const [y,x,z,r,col,shine=.14,offset=0] of rows){
      const ring=[],dirs=[];
      for (let i=0;i<4;i++) {
        const cx=(i===0||i===1?1:-1)*(x-r);
        const cz=(i===0||i===3?1:-1)*(z-r);
        for(let n=0;n<=5;n++){
          const a=Math.PI*(.5-i/2-n/10);
          ring.push([cx+Math.cos(a)*r,y,cz+Math.sin(a)*r+offset]);
          dirs.push([Math.cos(a)+Math.sign(cx)*.045,Math.sin(a)+Math.sign(cz)*.035]);
        }
      }
      if(!prev){
        for(let i=1;i<ring.length-1;i+=2)
          this.face(ring[0],ring[i+2],ring[i+1],ring[i],rubber,.01);
      }else{
        const smooth=dirs.map(([nx,nz],i)=>{
          const [px,py,pz]=prev[i];
          const ny=((px-ring[i][0])*nx+(pz-ring[i][2])*nz)/(y-py);
          const len=Math.hypot(nx,ny,nz);
          return [nx/len,ny/len,nz/len];
        });
        for(let i=0;i<ring.length;i++){
          const j=(i+1)%ring.length;
          this.normals.push([this.xyz.length/3,smooth[i],smooth[j]]);
          const glass=col===windowTint&&i%6===5;
          const surface=i===23?tile.rearGlass:i===11?tile.frontGlass:tile.busGlass;
          this.face(prev[i],prev[j],ring[j],ring[i],glass?0x88919a:col,shine,glass?surface:tile.plain);
        }
      }
      prev = ring;
    }
    const cap=rows.at(-1),center=[0,cap[0],cap[6]||0];
    for(let i=0;i<prev.length;i++) {
      this.normals.push([this.xyz.length/3,[0,1,0],[0,1,0]]);
      this.face(prev[i],prev[(i+1)%prev.length],center,center,cap[4],cap[5]);
    }
  }
  geometry(){
    const g = new THREE.BufferGeometry();
    g.setIndex(this.index);
    for (const [k,v,n] of [['position',this.xyz,3],['uv',this.uv,2],['color',this.rgb,3],['gloss',this.gloss,1]]) {
      g.setAttribute(k,new THREE.Float32BufferAttribute(v,n));
    }
    g.computeVertexNormals();
    const normal=g.attributes.normal;
    for(const [i,a,b] of this.normals){
      normal.setXYZ(i,...a);normal.setXYZ(i+1,...b);
      normal.setXYZ(i+2,...b);normal.setXYZ(i+3,...a);
    }
    g.computeBoundingSphere();
    return g;
  }
}

const sides = [-1,1];
function wheel(parent,side,x,y,z,r) {
  const m=new Batch();
  (parent.axles??=[]).push({m,y,z,r});
  y=z=0;
  function circle(dx,f,i) {
    const theta=side*i*Math.PI/12;
    return [side*(x+dx),y+r*f*Math.cos(theta),z+r*f*Math.sin(theta)];
  }
  for(let i=0;i<24;i++){
    const j=i+1;
    function band(da,ra,db,rb,col,shine,tex){
      m.face(circle(da,ra,i),circle(da,ra,j),circle(db,rb,j),circle(db,rb,i),col,shine,tex);
    }
    // Rounded rubber shoulder, narrow moulding, polished rolled rim.
    band(.005,1.072,.011,.97,0x07070a,0);
    band(-.24,1,.025,1,white,.018,tile.tread);
    band(.025,1,.056,.935,0x202225,.09);
    band(.056,.935,.064,.855,0x2c2c2d,.06);
    band(.064,.855,.059,.681,0x191a1d,.025);
    band(.059,.681,.07,.644,0x92989d,.44);
    band(.07,.644,.078,.615,0xe7edf0,.53);
    band(.078,.615,.052,.586,0x45535b,.46);
    if(i%3===0){
      // Twin-spoke alloy and its shaded returns.
      for(const f of [-1,1]){
        const a=i+f*.873,b=i+f*.32;
        m.face(circle(.081,.612,a-.207),circle(.081,.612,a+.207),
          circle(.099,.209,b+.403),circle(.099,.209,b-.403),0xb9c1c7,.43);
        m.face(circle(.081,.612,a+.207),circle(.058,.602,a+.229),
          circle(.075,.205,b+.418),circle(.099,.209,b+.403),0x414855,.33);
      }
      m.face(circle(.099,.234,i),circle(.099,.234,i+3),circle(.113,.121,i+3),circle(.113,.121,i),steel,.48);
      m.face(circle(.113,.121,i),circle(.113,.121,i+3),circle(.113,.121,i+4.5),circle(.113,.0,i+4.5),0x21282d,.28);
    }
  }
  // The brake rotor sits far enough behind the alloy to show real parallax.
  m.side(side*(x+.042),y,z,r*1.22,r*1.22,white,.16,tile.wheel);
  m.side(side*(x+.048),y,z-.385*r,.211*r,.523*r,0x903623,.16);
  for(let i=0;i<6;i++){
    const angle=i*Math.PI/3;
    m.side(side*(x+.115),y+.176*r*Math.cos(angle),z+.176*r*Math.sin(angle),.019,.019,0x171719,.12);
  }
}

function fender(m,s,x,y,z,r,col){
  for(let i=-6;i<6;i++){
    const at=(j,k,lip)=>[s*(x+lip),y+r*k*Math.cos(j*.284),z+s*r*k*Math.sin(j*.284)];
    const j=i+1;
    m.face(at(i,1.188,.007),at(j,1.188,.007),at(j,1.131,.043),at(i,1.131,.043),col,.21);
    m.face(at(i,1.131,.043),at(j,1.131,.043),at(j,1.041,.039),at(i,1.041,.039),0x18191c,.083);
    m.face(at(i,1.041,.039),at(j,1.041,.039),at(j,1.008,-.064),at(i,1.008,-.064),0x07090b,.03);
  }
}

function oval(m,x,y,z,w,h,color,shine=.48,depth=.007){
  const s=Math.sign(z);
  for(let i=0;i<16;i++){
    function edge(j,r,lift){
      const a=j*Math.PI/8;
      return [x+w*r*Math.cos(a)*s,y+h*r*Math.sin(a),z+s*lift];
    }
    m.face(edge(i,1,0),edge(i+1,1,0),edge(i+1,.8,depth),edge(i,.8,depth),color,shine);
  }
}

function lamps(m,l,g,x,y,z,w,h,front=false) {
  const s=front?-1:1;
  m.end(x,y,s*z,w+.045,h+.04,rubber,.1);
  l.end(x,y,s*(z+.005),w,h,white,0,front?tile.head:tile.brake);
  g.end(x,y,s*(z+.034),w*2.45,h*5.6,front?0xc5ddff:0xff1709,0,tile.halo);
}

// Separate patient box and cab leave room for a raked windshield, a short
// hood, a proper toe step and paired access doors below the landing surface.
function makeRescue(m,l,g,w,d){
  const x=w/2+.072,z=d/2+.14,bottom=-2.52;
  const enamel=0xd7dbe1, red=0xb80d1e, chrome=0x98a6ad;
  const seam=-.88, mid=(seam+z)*.5, reach=(z-seam)*.5;
  m.shell([
    [bottom+.265,x-.087,reach-.054,.104,rubber,.05,mid],
    [bottom+.33,x,reach,.111,chrome,.44,mid],
    [bottom+.91,x,reach,.111,enamel,.15,mid],
    [bottom+.945,x,reach,.111,red,.17,mid],
    [bottom+1.258,x,reach,.111,red,.21,mid],
    [bottom+1.298,x,reach,.111,0xffb136,.25,mid],
    [-.192,x,reach,.111,enamel,.13,mid],
    [-.108,x,reach,.111,red,.19,mid],
    [-.052,x-.039,reach-.043,.107,chrome,.47,mid],
    [0,x-.087,reach-.102,.092,enamel,.17,mid]
  ]);
  // Cab sections use their actual fore and aft extents.
  const cab=x-.163,end=-.73;
  const section=(h,a,front,r,c=red,shine=.16)=>[h,a,(front+end)/2,r,c,shine,(end-front)/2];
  m.shell([
    section(-2.302,cab-.101,z-.035,.132,rubber),
    section(-2.242,cab-.052,z,.173,chrome,.43),
    section(-2.134,cab,z,.189,rubber),
    section(-2.055,cab,z,.183,chrome,.44),
    section(-1.58,cab,z,.186),
    section(-1.511,cab-.008,z-.009,.192,enamel),
    section(-1.465,cab-.017,z-.036,.2,red,.21),
    section(-1.361,cab-.046,z-.461,.168),
    section(-1.317,cab-.048,z-.485,.171,rubber,.07),
    section(-.516,cab-.153,z-.921,.14,windowTint,.77),
    section(-.454,cab-.164,z-.946,.137,rubber,.09),
    section(-.363,cab-.216,z-1.013,.123,enamel,.18),
    section(-.309,cab-.314,z-1.077,.126,enamel,.19)
  ]);
  // Headlamps, hood badge, grille and centre bumper.
  m.end(0,-1.823,-z-.019,1.316,.455,chrome,.41);
  m.end(0,-1.823,-z-.032,1.274,.408,white,.13,tile.grille);
  for(let i=0;i<7;i++)m.end(0,-1.98+i*.054,-z-.045,1.242,.012,steel,.44);
  oval(m,0,-1.818,-z-.048,.14,.064,chrome);
  m.end(0,-1.82,-z-.064,.217,.084,0x141726,.14);
  m.end(0,-2.164,-z-.022,.556,.248,rubber);
  l.end(0,-2.164,-z-.04,.412,.198,white,0,tile.plate);
  m.end(0,-.248,seam-.016,1.965,.228,white,.14,tile.emergency);
  m.box(0,-.233,-1.344,2.163,.121,.247,rubber,.08);
  m.box(0,-.145,-1.344,2.112,.086,.218,chrome,.41);
  for(const side of sides){
    const camera=side*(cab+.061);
    wheel(m,side,cab,-2.105,-1.724,.415);fender(m,side,cab,-2.105,-1.724,.415,red);
    wheel(m,side,x,-2.105,1.542,.415);fender(m,side,x,-2.105,1.542,.415,enamel);
    lamps(m,l,g,.928*side,-1.737,z+.021,.442,.19,true);
    l.end(side*.928,-1.919,-z-.026,.422,.051,0xff8512);
    m.box(camera,-1.068,-1.223,.194,.412,.165,rubber,.06);
    m.side(side*(cab+.037),-1.169,-1.23,.148,.073,chrome,.44);
    m.side(side*(cab+.009),-1.416,-1.13,.194,.041,0x23262a,.11);
    m.box(side*(cab-.119),-2.194,-1.062,.364,.084,.448,steel,.41);
    const marker=side<0?0xff1b19:0x336bff;
    l.box(side*.622,-.171,-1.347,.778,.135,.253,marker);
    g.top(side*.622,-.106,-1.346,1.279,.757,marker,0,tile.halo);
    // Corner seals, utility lockers, fuel filler and side flood lamps.
    for(const q of [seam+.09,z-.09])m.box(side*x,-1.123,q,.052,2.077,.065,chrome,.38);
    m.side(side*(x+.01),-1.415,mid,2.634,.277,white,.079,tile.rescue);
    m.side(side*(x+.014),-.747,mid,.755,.755,white,.095,tile.ambulance);
    for(const q of [-.379,.426]){
      m.side(side*(x+.017),-1.881,q,.764,.479,steel,.14);
      m.side(side*(x+.022),-1.881,q,.729,.448,enamel,.17);
      m.side(side*(x+.029),-1.799,q,.129,.044,rubber,.09);
      m.side(side*(x+.033),-1.785,q,.117,.016,chrome,.43);
    }
    for(const q of [seam+.324,z-.348]){
      m.side(side*(x+.029),-.31,q,.473,.2,rubber,.07);
      l.side(side*(x+.038),-.31,q,.42,.155,white,0,tile.brake);
      g.side(side*(x+.054),-.31,q,.952,.429,0xff1e14,0,tile.halo);
    }
    // Rear double doors with two independently gasketed, recessed windows.
    const centre=.446*side;
    m.box(centre,-1.201,z+.023,.883,1.78,.033,rubber,.073);
    m.end(centre,-1.201,z+.046,.859,1.754,enamel,.17);
    m.end(centre,-.898,z+.053,.596,.61,0x13191c,.08);
    m.end(centre,-.896,z+.058,.524,.539,windowTint,.811);
    m.end(centre,-1.415,z+.058,.853,.322,red,.14);
    m.end(centre,-1.862,z+.063,.82,.389,white,.18,tile.chevron);
    m.box(side*.104,-1.387,z+.071,.111,.138,.052,rubber);
    m.end(side*.104,-1.38,z+.099,.084,.076,chrome,.43);
    for(const h of [-.578,-1.276,-1.918])m.box(side*.897,h,z+.059,.104,.084,.081,steel,.37);
    m.box(side*1.196,-1.571,z+.046,.333,.793,.069,steel,.33);
    for(let i=0;i<4;i++){
      const h=-1.301-i*.181;
      l.end(side*1.196,h,z+.089,.278,.144,white,0,i===2?tile.head:tile.brake);
    }
    g.end(side*1.196,-1.364,z+.12,.872,.954,0xff1008,0,tile.halo);
    m.top(side*(x-.22),.007,mid,.097,2*reach-.31,red,.18);
    for(let j=0;j<4;j++)m.top(side*(.53+j*.174),.011,mid,.042,2*reach-.48,chrome,.32);
  }
  m.end(0,-.449,z+.062,1.147,.209,white,.1,tile.emergency);
  m.box(0,-2.185,z+.095,2.605,.133,.241,steel,.37);
  m.end(0,-2.144,z+.228,.438,.201,rubber);
  l.end(0,-2.144,z+.235,.39,.172,white,0,tile.plate);
  m.top(0,.005,d/2-.676,.802,.802,white,.085,tile.ambulance);
}

function makeBus(m,l,g,w,d){
  const a=w/2,b=d/2,{width,rear:z}=truckBounds(w,d),x=width/2;
  const tone=0x164286;
  const enamel=0xbac8d9;
  const bottom=-3.15, radius=.47;
  const belt=-1.61;
  m.shell([
    [bottom+.20,x-.10,z-.08,.19],
    [bottom+.28,x,z,.16,rubber],
    [bottom+.45,x,z,.16,steel,.46],
    [bottom+.52,x,z,.16,rubber],
    [belt-.42,x,z,.16,enamel,.16],
    [belt-.37,x,z,.16,tone],
    [belt-.16,x,z,.16,tone],
    [belt-.10,x,z,.16,0xffb326],
    [belt,x,z,.16,enamel],
    [-.39,x,z,.16,windowTint,.77],
    [-.28,x,z,.16,rubber,.06],
    [-.15,x,z,.16,enamel],
    [-.07,a+.05,b+.05,.16,tone],
    [0,a,b,.16,enamel,.18]
  ]);
  for(const s of sides){
    for(const t of sides){
      wheel(m,s,x,bottom+radius,t*(b-1.0),radius);
      fender(m,s,x,bottom+radius,t*(b-1.0),radius,enamel);
    }
    for(const t of sides) {
      const h=-belt-.31;
      m.side(s*(x+.005),belt+h/2,t*(z-.22),.17,h,enamel);
      if(t<0)lamps(m,l,g,s*(x-.41),belt-.40,z+.01,.4,.16,true);
      l.end(s*(x-.38),-.228,t*(z+.013),.285,.074,t>0?0xff3d16:0xffae42);
    }
    {
      const count=Math.round(d/1.26);
      for(let i=1;i<count;i++) {
        const p=(i/count-.5)*d;
        m.side(s*(x+.006),-.957,p,.08,1.28,rubber);
        m.side(s*(x+.006),-2.4,p,.016,.61,steel);
      }
      m.side(s*(x+.01),-1.476,0,d,.062,0x364363,.22);
      l.side(s*(x+.018),-1.91,0,d*.91,.044,0x49a6ff);
      m.side(s*(x+.01),-2.36,b-2.37,1.44,.36,white,.14,tile.transit);
      for(const zz of [-b+.69, .54]){
        m.side(s*(x+.022),-1.63,zz,1.17,2.33,rubber,.08);
        for(const j of [-1,1]){
          m.side(s*(x+.027),-1.61,zz+.269*j,.455,2.12,windowTint,.8);
          m.side(s*(x+.036),-1.79,zz+.269*j,.455,.065,0xb4bdc7,.51);
          m.side(s*(x+.041),-2.699,zz+.269*j,.455,.036,0xe8a725,.24);
        }
      }
    }
    m.box(s*(x+.073),-.95,-b+.12,.18,.52,.26,rubber);
    m.face([s*(x+.073)-.08,-1.18,-b+.253],[s*(x+.073)+.08,-1.18,-b+.253],
      [s*(x+.073)+.08,-.72,-b+.253],[s*(x+.073)-.08,-.72,-b+.253],0x7284a6,.71);
    m.box(s*(a-.092),.032,0,.074,.064,d-.4,steel,.29);
    m.top(s*(a-.22),.005,0,.099,d-.10,tone);
    for(let i=-1;i<=1;i++){
      m.box(s*(a-.096),.077,i*(b-.58),.13,.048,.412,rubber);
      l.top(s*(a-.096),.104,i*(b-.58),.113,.386,0xffbf37);
    }
  }
  m.end(0,bottom+.85,z+.006,1.19,.31,rubber);
  for (const s of sides) {
    m.end(0,-.59,s*(z+.006),2.31,.45,rubber);
    l.end(0,-.59,s*(z+.012),2.22,.306,white,0,tile.bus);
    for(let i=-1;i<=1;i++) l.end(i*.28,-.229,s*(z+.008),.14,.052,0xffb32c);
  }
  {
    // Rear-engine city bus. Individual fasteners and hinges sit above the
    // screened cooling package, so the wet highlights move as the eye passes.
    m.box(0,-1.187,z+.021,2.87,.841,.046,0x13171e,.15);
    m.end(0,-1.184,z+.046,2.766,.738,white,.085,tile.radiator);
    m.box(0,-1.181,z+.064,.038,.789,.044,0x171e28,.19);
    m.box(0,-1.574,z+.066,2.845,.044,.055,steel,.46);
    m.box(0,-.791,z+.062,2.848,.025,.048,0x111925,.14);
    for(let j=1;j<8;j++){
      m.end(0,-.807-j*.091,z+.051,2.728,.012,0x455565,.29);
    }
    m.end(0,-2.282,z+.014,1.857,.512,white,.087,tile.engine);
    m.box(0,-2.239,z+.029,.597,.333,.051,0x12191d,.21);
    l.end(0,-2.24,z+.058,.49,.226,white,0,tile.plate);
    m.end(-.891,-1.822,z+.055,.486,.125,white,.07,tile.caution);
    m.end(.891,-1.823,z+.055,.409,.201,white,.07,tile.stop);
    l.end(-1.241,-.584,z+.054,.348,.161,white,.0,tile.fleet);
    m.end(1.241,-.584,z+.054,.339,.156,white,.15,tile.transit);
    for(const s of sides){
      m.end(s*1.432,-1.18,z+.059,.033,.799,steel,.46);
      for(const h of [-.953,-1.424]){
        m.box(s*1.387,h,z+.07,.092,.078,.076,0x343b45,.29);
        m.box(s*1.399,h,z+.116,.033,.078,.024,0x8193a3,.46);
      }
      m.box(1.507*s,-1.246,z+.022,.116,.465,.068,0x101218,.13);
      l.end(1.507*s,-1.253,z+.062,.071,.381,white,.01,tile.lens);
      g.end(1.507*s,-1.261,z+.103,.507,.947,0xfc150c,0,tile.halo);
      m.box(s*1.31,-2.24,z+.046,.475,.716,.114,0x1e252d,.14);
      m.end(s*1.31,-2.24,z+.107,.438,.692,0x0a0d12,.08);
      for(let k=0;k<3;k++){
        const h=-2.039-k*.194;
        l.end(s*1.31,h,z+.125,.382,.124,k===2?0xffd59a:white,.01,k===2?tile.head:tile.brake);
        m.end(s*1.31,h-.079,z+.121,.396,.012,steel,.38);
        if(k===0)g.end(s*1.31,h,z+.156,.918,.486,0xff1305,0,tile.halo);
      }
      m.end(s*1.237,-2.658,z+.028,.202,.072,0x111621,.08);
      m.side(s*(x+.011),-1.036,b-.81,1.292,.784,white,.1,tile.valve);
      m.side(s*(x+.011),-2.347,-b+2.067,1.526,.601,white,.114,tile.route);
      m.side(s*(x+.022),-.591,-b+2.028,1.457,.165,white,.05,tile.bus);
      m.side(s*(x+.013),-.511,b-1.973,.331,.151,white,.1,tile.fleet);
      // Windshield panel remains flush to the front, behind its parked blades.
      // Bus windshield gaskets, inspection stickers and parked wipers.
      m.end(s*1.476,-1.01,-z-.013,.097,1.168,rubber,.07);
      m.end(s*.74,-1.563,-z-.016,1.401,.044,rubber);
      m.box(s*.713,-1.397,-z-.02,1.012,.024,.017,rubber,.09);
      const ax=.714*s;
      m.face([ax-.31,-1.559,-z-.043],[ax-.333,-1.547,-z-.043],
        [ax+.086,-1.358,-z-.043],[ax+.098,-1.374,-z-.043],rubber,.07);
      m.end(s*1.385,-1.422,-z-.029,.109,.128,0xe9d9a1);
      m.end(s*1.472,-.5,z+.018,.146,.031,steel,.37);
      m.box(s*1.415,-2.72,z+.034,.29,.126,.115,rubber,.06);
      m.end(s*1.415,-2.71,z+.099,.218,.027,0xfcc446);
      m.end(s*.97,-2.41,-z-.021,.473,.089,rubber);
      l.end(s*.97,-2.405,-z-.028,.286,.022,0xffde91);
    }
    m.end(0,-1.83,z+.016,1.159,.287,white,.09,tile.transit);
    m.end(0,-1.202,-z-.005,.042,.78,rubber);
    m.end(0,-2.18,-z-.008,1.21,.267,0x65899d,.14,tile.grille);
    m.end(0,-1.804,-z-.015,1.183,.212,white,.15,tile.transit);
    m.end(0,-2.402,-z-.018,.463,.237,rubber,.14);
    l.end(0,-2.402,-z-.023,.425,.208,white,0,tile.plate);
    m.end(0,-2.658,z+.013,1.871,.147,rubber,.07);
    for(let i=0;i<3;i++)m.end(0,-2.61-i*.043,z+.017,1.788,.017,steel,.36);
    m.box(0,-2.828,z+.055,3.21,.149,.117,0x242931,.12);
    m.end(0,-2.797,z+.117,3.14,.018,steel,.41);
    for(const s of sides){
      m.box(s*1.373,-2.806,z+.127,.456,.192,.124,0x0b1118,.06);
      l.end(s*1.373,-2.791,z+.193,.337,.022,0xff680b);
    }
    for(let i=0;i<3;i++){
      const zz=(i-1)*d*.273;
      m.top(0,.005,zz,w-.68,.035,steel);
    }
    // Low-profile cooling fans keep the center line clear.
    for (const s of sides) {
      m.box(.708*s,.029,-b+.813,.82,.058,1.215,steel);
      m.top(.708*s,.060,-b+.81,.764,.764,white,.1,tile.fan);
      for(let j=0;j<5;j++) m.top(.708*s,.006,b-.65+j*.082,.82,.038,steel);
    }
  }
}

export function vehicle(kind,w,d,seed=0) {
  materials ??= makeMaterials();
  const key=kind+'-'+w+'-'+d;
  if(!models.has(key)) {
    const batches=materials.map(()=>new Batch());
    if(kind==='bus') makeBus(...batches,w,d);
    else makeRescue(...batches,w,d);
    models.set(key,{
      body:batches.map(batch=>batch.geometry()),
      axles:batches[0].axles.map(({m,y,z,r})=>({geometry:m.geometry(),y,z,r}))
    });
  }
  const group=new THREE.Group();
  group.name = kind+' '+seed;
  group.userData={...truckBounds(w,d),moving:false,
    base:kind==='bus'?3.15:2.52};
  const model=models.get(key);
  Object.assign(group.userData,{axles:[],tails:[],track:kind==='bus'?3.17:2.7,wheelbase:kind==='bus'?6.4:3.266});
  for(const {geometry,y,z,r} of model.axles){
    const tire=new THREE.Mesh(geometry,materials[0]);
    tire.position.set(0,y,z);tire.userData.radius=r;
    group.add(tire);group.userData.axles.push(tire);
  }
  model.body.forEach((geometry,i)=>{
    // Share the large body and lamp meshes. Only the tiny placard UV buffer
    // varies per car, giving parked traffic distinct New York registrations.
    if(i===1){
      const slot=seed>=101?seed-101+15:seed;
      geometry=geometry.clone();
      const uv=geometry.attributes.uv;
      for(let n=0;n<uv.count;n++){
        const u=uv.getX(n),v=uv.getY(n);
        if(v<.5&&v>.46875&&u<.0625)uv.setXY(n,u+(slot%8)/16,v-Math.floor(slot/8)/32);
      }
    }
    const mesh = new THREE.Mesh(geometry,materials[i]);
    mesh.receiveShadow = i===0;
    group.add(mesh);
  });
  return group;
}
