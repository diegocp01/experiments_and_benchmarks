import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mesh,mat,canvasMap,rng} from '../util.js';

// Relief at material scale. Instance transforms are applied before projection
// so a wide seat, a small handle and a loose headrest share the same weave.
export function surfaces(mats){
  const loader=new T.TextureLoader(),pending=[];
  function image(filename){
    let resolve,reject;
    const p=new Promise((ok,no)=>{resolve=ok;reject=no});
    pending.push(p);
    const t=loader.load('./deck/'+filename+'_1k.jpg',resolve,undefined,reject);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;
    return t;
  }
  const vinyl=image('leather_white_nor_gl'),grip=image('leather_red_02_nor_gl');
  const wool=image('poly_wool_herringbone_nor_gl'),fabric=image('poly_wool_herringbone_diff');
  function embossed(id,normal,repeat,power,sheen,base=null){
    const m=mat(0xffffff,sheen,.078,{normalMap:normal,normalScale:new T.Vector2(power,power),map:base});
    m.name=id;
    m.customProgramCacheKey=()=>id;
    m.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec3 pos=position;
        #ifdef USE_INSTANCING
          pos=(instanceMatrix*vec4(position,1.)).xyz;
        #endif
        vNormalMapUv=(pos.xy+vec2(.225,.916)*pos.z)*${repeat.toFixed(4)};
        #ifdef USE_MAP
          vMapUv=vNormalMapUv;
        #endif`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        vec2 gLeather=texture2D(normalMap,vNormalMapUv).xy-vec2(${normal===vinyl?'.474,.497':'.501,.496'});
        float wrinkles=clamp(length(gLeather)*5.11,0.,1.);
        float roughnessFactor=clamp(roughness*(.845+.36*wrinkles),.16,1.);
        #ifdef USE_MAP
          diffuseColor.rgb*=2.27;
        #endif
        diffuseColor.rgb*=1.06-.32*wrinkles;`);
    };
    return m;
  }
  mats.vinyl=embossed('Glare shield · vinyl',vinyl,3.085,2.14,.468);
  mats.wrap=embossed('Leather · grips and cushions',grip,2.085,.83,.483);
  mats.wool=embossed('Herringbone · seat fabric',wool,3.7,1.05,.913,fabric);
  return Promise.all(pending);
}

// Use absolute bevel radii for large, close objects so the highlight has
// the same width around the ends and across the face of a panel.
export function rounded(parent,mats,key,color,x,y,z,w,h,d,r,rx=0,ry=0,rz=0){
  const m=mats[key].clone();
  m.onBeforeCompile=mats[key].onBeforeCompile;
  m.customProgramCacheKey=mats[key].customProgramCacheKey.bind(m);
  m.color.setHex(color);
  const o=mesh(parent,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z);
  o.rotation.set(rx,ry,rz,'YXZ');
  return o;
}
export function padCover(root,mats){
  const w=1.607,d=.428;
  const top=rounded(root,mats,'vinyl',0x2d3034,0,-.2385,-1.085,w,.032,d,.011);
  top.name='Padded glare shield';
  // The sun polishes the leading lip more than the sewn centre panel.
  rounded(root,mats,'wrap',0x222329,0,-.237,-.874,1.595,.033,.036,.014);
  const rand=rng(180);
  const tex=canvasMap(3072,816,(c,img)=>{
    const scale=img.width/w;
    c.fillStyle='#d3d2ce';c.fillRect(0,0,img.width,img.height);
    const rub=(x,y,rx,ry,tint)=>{
      c.save();c.translate((x+w/2)*scale,(y+d/2)*scale);c.scale(rx*scale,ry*scale);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,tint);g.addColorStop(1,'#63544500');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    };
    // Recessed duct surrounds, worn palm rests and dusty corners.
    for(const s of [-1,1]){
      rub(.417*s,-.103,.362,.074,'#211f1ccb');
      rub(.693*s,.058,.061,.084,'#080811b5');
      rub(.506*s,.15,.247,.053,'#f7eee4ae');
      for(const x of [.148,.716])rub(x*s,-.103,.033,.031,'#141516cb');
      for(let j=0;j<34;j++){
        const x=s*(.24+rand()*.49),y=.062+rand()*.112;
        rub(x,y,.023+rand()*.166,.006+rand()*.024,rand()>.5?'#fff3e01b':'#1d21241c');
      }
    }
    for(let k=0;k<72;k++){
      const start=rand()>.5;
      c.strokeStyle=rand()>.45?'#f9f6ea51':'#2120236f';
      c.lineWidth=.63+rand()**3*1.91;
      const x=img.width*rand(),y=img.height-(.037+rand()**3*.029)*scale;
      c.beginPath();c.moveTo(x,y);
      c.bezierCurveTo(x+13,y-.44,x+20,y+1,x+(start?1:-1)*(14+rand()**2*105),y-rand()*12);
      c.stroke();
    }
    for(let i=0;i<5800;i++){
      const x=rand()*img.width,y=rand()*img.height;
      c.fillStyle='rgba(8,9,10,'+(.33*rand())+')';
      c.fillRect(x,y,.38+rand()**3*2.39,.77+rand()**3*1.43);
    }
    for(let i=0;i<68;i++){
      const x=rand()*img.width,y=rand()*img.height,a=rand()*6.28,l=15+rand()*520;
      c.save();c.translate(x,y);c.rotate(a);
      for(let j=0;j<9;j++){
        c.strokeStyle='rgba(30,27,25,'+(.19*rand()**3)+')';c.lineWidth=rand()*.9;
        c.beginPath();c.moveTo(0,rand()*95);c.lineTo(l,40+rand()*13);c.stroke();
      }
      c.restore();
    }
    for(let j=0;j<2;j++){
      let y=img.height-(.028+.0046*j)*scale;
      c.strokeStyle='#29292c';c.lineWidth=.0017*scale;
      c.beginPath();c.moveTo(0,y);c.lineTo(img.width,y);c.stroke();
      c.strokeStyle='#d1c5a9';c.lineWidth=.0009*scale;c.setLineDash([8,4]);
      c.beginPath();c.moveTo(0,y+1);c.lineTo(img.width,y+1);c.stroke();c.setLineDash([]);
    }
  });
  const old=top.material.onBeforeCompile;
  top.material.onBeforeCompile=shader=>{
    old(shader);
    shader.uniforms.blemish={value:tex};
    shader.vertexShader='varying vec2 vCover;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vCover=position.xz/vec2(1.607,-.428)+.5;`);
    shader.fragmentShader='varying vec2 vCover;\nuniform sampler2D blemish;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 wear=texture2D(blemish,vCover).rgb;
        diffuseColor.rgb*=wear*1.47;`)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor*(1.35-.48*wear.r),.287,.71);`);
  };
  top.material.customProgramCacheKey=()=>'Stitched trim';
}
