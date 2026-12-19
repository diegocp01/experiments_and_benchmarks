import * as T from 'three';

// Ground floor stores. Horizontal distances run left to right as seen
// from the street; positive depth goes into the building behind the glass.
export function shops(scene,images){
  const at=document.createElement('canvas');
  at.width=at.height=2048;
  const c=at.getContext('2d');
  c.drawImage(images[12],0,0);
  const tile=(index,x,y,w,h,dx,dy,dw,dh)=>c.drawImage(images[index],x,y,w,h,dx,dy,dw,dh);
  // Individual display windows can use details of the same campaign as
  // the illuminated signs. Keep inset sampling to avoid mip bleeding.
  tile(5,485,912,580,107,0,1024,810,205);
  tile(1,1210,867,318,149,820,1024,414,205);
  tile(1,743,859,433,154,1240,1024,790,205);
  tile(0,13,846,307,37,0,1240,824,156);
  tile(5,41,824,420,78,830,1240,780,156);
  tile(1,1204,811,327,48,590,1400,935,134);
  tile(1,1220,70,299,672,1795,20,245,535);
  function lettering(y,h,bg,txt,col,font,width){
    const shade=c.createLinearGradient(0,y,0,y+h);
    shade.addColorStop(0,'#11141b');shade.addColorStop(.42,bg);shade.addColorStop(1,bg);
    c.fillStyle=shade;c.fillRect(0,y,2048,h);
    c.save();c.fillStyle=col;c.font=font;c.textBaseline='middle';c.textAlign='center';
    c.translate(1024,y+h*.54);c.scale(width/c.measureText(txt).width,1);
    c.shadowBlur=13;c.shadowColor=col+'58';c.fillText(txt,0,0);c.restore();
  }
  lettering(1750,145,'#100f15','S E P H O R A','#fffaff','bold 94px Arial',1470);
  lettering(1900,143,'#051731','GAP','#ffffff','125px Georgia',431);
  function sign(x,y,w,h,text,font){
    c.fillStyle='#141418';c.fillRect(x,y,w,h);
    c.fillStyle='#ffdfa2';c.font=font;c.textAlign='center';c.textBaseline='middle';
    c.fillText(text,x+w/2,y+h/2,w*.94);
  }
  sign(675,1540,825,95,'B R O A D W A Y   •   T I C K E T S','bold 53px Georgia');
  sign(675,1642,825,95,'I  ♥  N Y     S O U V E N I R S','bold 58px Arial');
  sign(1540,1410,475,85,'1535   BROADWAY','bold 43px Arial');
  sign(1540,1500,475,85,'1514   BROADWAY','bold 43px Arial');
  sign(1540,1590,475,85,'1530   BROADWAY','bold 43px Arial');
  const atlas=new T.CanvasTexture(at);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=8;
  const batches=Array.from({length:3},()=>({p:[],c:[],uv:[],i:[]}));
  const col=new T.Color();
  let side,z0;
  const v=(x,y,d)=>[side*(14.77+d),y,z0+side*x];
  function quad(batch,a,b,e,f,color,rect=[0,0,1,1],k=1){
    const m=batches[batch],n=m.p.length/3;
    col.set(color).multiplyScalar(k);
    for(const pt of [a,b,e,f]){
      m.p.push(...pt);m.c.push(col.r,col.g,col.b);
    }
    const [x,y,w,h]=rect,div=batch===1?2048:1;
    m.uv.push(x/div,1-(y+h)/div,(x+w)/div,1-(y+h)/div,
      (x+w)/div,1-y/div,x/div,1-y/div);
    m.i.push(n,n+1,n+2,n,n+2,n+3);
  }
  function box(x,y,d,w,h,l,color){
    const a=x-w/2,b=x+w/2,r=d-l/2,s=d+l/2,Y=y+h;
    const A=v(a,y,r),B=v(b,y,r),C=v(b,Y,r),D=v(a,Y,r);
    const E=v(a,y,s),F=v(b,y,s),G=v(b,Y,s),H=v(a,Y,s);
    quad(0,A,B,C,D,color);
    quad(0,A,D,H,E,color,undefined,.41);
    quad(0,B,F,G,C,color,undefined,.56);
    quad(0,D,C,G,H,color,undefined,1.36);
    quad(0,A,E,F,B,color,undefined,.28);
    quad(0,E,F,G,H,color,undefined,.69);
  }
  const black=0x13151d,steel=0x616374,chrome=0xc1cad5,white=0xffffff,bronze=0xb49262;
  const face=(x,y,d,w,h,rect,light=1,kind=1)=>quad(kind,
    v(x-w/2,y,d),v(x+w/2,y,d),v(x+w/2,y+h,d),v(x-w/2,y+h,d),white,rect,light);
  const leaves=[];
  const stores=[
    // side, start, end, sign crop, store interior, accent, street number
    [-1,-15.3,-1.1,[6,1904,2036,135],[118,260,1300,248],0x07172e,1500],
    [-1,-1.1,12.9,[678,1645,818,89],[4,1029,800,195],0x19232d],
    [-1,12.9,28.55,[835,1245,770,145],[6,773,1522,246],0xa81416,1590],
    [1,-17.9,-5.95,[5,1754,2036,137],[161,4,1210,247],0x14131b,1410],
    [1,-5.95,4.7,[34,1245,784,145],[213,516,1090,248],0x141520,1410],
    [1,4.7,18.25,[678,1543,818,88],[1246,1028,779,197],0x4b1b0e],
    [1,18.25,28.55,[596,1405,925,124],[824,1028,404,197],0x10234e]
  ];
  stores.forEach(([s,lo,hi,logo,room,bg,address],index)=>{
    side=s;z0=(lo+hi)/2;
    const w=hi-lo,h=s<0?5.37:5.96;
    const gap=index===0,beauty=index===3,watch=index===4,theatre=index===5;
    const base=3.5,top=h-.29,signH=top-base;
    const trim=theatre?bronze:steel;
    // Linings extend over three metres behind the sidewalk.
    box(0,.006,1.64,w,.083,3.75,0x504338);
    box(0,base,1.59,w,.16,3.56,0x292025);
    face(0,.085,3.35,w,base-.08,room,watch?.61:.79);
    for(const j of [-1,1]){
      box(j*(w/2-.074),0,1.44,.145,h,4.04,black);
      const X=j*(w/2-.15),[x,y,r,a]=room;
      quad(1,v(X,.09,0),v(X,.09,3.35),v(X,base,3.35),v(X,base,0),white,
        [x+(j>0?r*.73:0),y,r*.27,a],.32);
    }
    // Metal cassette carrying a backlit fascia and continuous underlighting.
    box(0,base,-.16,w-.04,h-base,.71,bg);
    const sw=gap?9.6:watch?10.1:beauty?11.25:w-.56;
    const margin=watch?.32:beauty?.23:gap?.12:.06;
    face(0,base+margin,-.52,sw,signH-2*margin,logo,theatre?1.4:1.03);
    for(const y of [base,top])box(0,y,-.53,w,.059,.15,trim);
    box(0,base-.13,-.12,w,.14,.84,black);
    box(0,base-.1,-.544,w-.22,.018,.032,0xe2b269);
    box(0,0,-.04,w,.15,.29,black);
    const n=Math.floor(w/.91);
    for(let i=0;i<n;i++){
      const x=(i+.5)*w/n-w/2;
      for(const d of [-.33,1.21,2.65]){
        box(x,base-.155,d,.18,.043,.18,0x554535);
        box(x,base-.169,d,.124,.035,.129,0xffe3b0);
      }
    }
    if(gap||beauty){
      // Blade signs stand perpendicular to the frontage, readable along the avenue.
      const x=(gap?1:-1)*(w*.5-.46);
      const Y=3.01,D=-1.012;
      for(const y of [Y+.28,Y+1.12])box(x,y,-.53,.073,.092,1.15,steel);
      box(x,Y,D,.16,1.42,1.42,black);
      const art=gap?[724,287,82,82]:[559,34,58,80];
      for(const dir of [-1,1]){
        const X=x+dir*.084;
        quad(1,v(X,Y+.07,D-dir*.64),v(X,Y+.07,D+dir*.64),
          v(X,Y+1.35,D+dir*.64),v(X,Y+1.35,D-dir*.64),white,art,1.15);
      }
      box(x,Y+.07,D-.711,.082,1.28,.012,0xffeed7);
    }
    if(theatre){
      for(let j=0;j<3;j++)for(let i=0;i<51;i++)
        box((i-25)*.255,base+.13*j,-.57,.083,.082,.07,0xffcf72);
    }
    // Inset paired doors, lit thresholds, fasteners, stainless pull handles.
    const door=1.31;
    box(0,.055,.08,door*2,.039,1.08,0x3b3940);
    box(0,2.71,.18,door*2,.126,.38,black);
    if(address)face(0,2.849,-.091,1.52,.28,[1546,address+5,462,73],1.18);
    for(const j of [-1,1]){
      const x=j*door*.5;
      const start=batches.map(m=>m.p.length);
      face(x,.108,.273,door,2.62,undefined,1,2);
      box(x,.102,.238,door,.116,.065,trim);
      box(j*.028,.11,.24,.045,2.61,.07,trim);
      box(j*.171,.69,.125,.042,1.12,.046,chrome);
      for(const y of [.78,1.703])box(j*.171,y,.179,.043,.043,.13,steel);
      for(let m=0;m<5;m++)box(x+.097*(m-2),1.295,.244,.047,.047,.008,0xd2d1c8);
      leaves.push({start,end:batches.map(m=>m.p.length),side,j,z0,
        pivot:v(j*door,0,.273),last:-1,angle:0});
      const span=w*.5-door,count=Math.ceil(span/1.83);
      for(let i=0;i<=count;i++){
        const X=j*(door+i*span/count),edge=i===0||i===count;
        box(X,.092,0,edge?.143:.05,base-.14,edge?.54:.11,black);
        box(X-.013,.115,edge?-.276:-.061,edge?.044:.012,base-.19,.016,trim);
        if(i<count)face(X+j*.5*span/count,.12,-.02,span/count,base-.21,undefined,1,2);
      }
      // Freestanding islands leave the doors and central aisle unobstructed.
      const cx=j*(door+span*.5),cw=span*.64;
      box(cx,.095,1.28,cw,.68,.86,black);
      box(cx,.73,1.28,cw+.07,.075,.98,trim);
      box(cx,.708,.837,cw,.021,.024,0xffd9a4);
      const crop=gap?(j<0?[10,279,159,174]:[1350,282,169,171]):
        beauty?[716,119,274,97]:watch?[670,671,213,83]:
        index===2?[518,807,318,58]:room;
      if(gap){
        for(let k=0;k<3;k++){
          const dx=cx+(k-1)*cw/3;
          face(dx,.805,.985,cw/3-.031,.78,k===1?[1048,301,141,131]:crop,.78);
          box(dx-cw/6,.805,.986,.02,.78,.096,bronze);
        }
      }else face(cx,.805,.985,cw,.78,crop,.86);
      for(const end of [-1,1])box(cx+end*cw/2,.795,.995,.039,.836,.045,trim);
      box(cx,1.589,1.052,cw+.05,.052,.19,black);
      box(cx,1.582,.955,cw,.018,.012,0xffebd6);
      if(watch||beauty||gap){
        const sx=j*(w*.5-.944);
        const art=gap?(j<0?[296,310,113,138]:[1194,309,122,129]):
          beauty?(j<0?[352,40,95,104]:[1798,36,235,395]):
          j<0?[232,567,114,154]:[1030,575,110,151];
        box(sx,1.35,.54,1.16,1.8,.078,black);
        face(sx,1.39,.495,1.08,1.72,art,.94);
        for(const dx of [-.46,.46])box(sx+dx,3.15,.54,.021,.35,.026,chrome);
      }
    }
    if(beauty)for(const j of [-1,1])for(let k=0;k<5;k++)box(j*(w/2-.167),.23+.68*k,-.323,.252,.275,.12,white);
  });
  const state={value:0};
  const glass=new T.ShaderMaterial({
    uniforms:{facades:{value:atlas},heat:state},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec3 wp;varying vec2 coord;
      void main(){wp=position;coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 wp;varying vec2 coord;uniform sampler2D facades;uniform float heat;
    void main(){
      vec3 p=normalize(wp-cameraPosition);
      float f=pow(1.-abs(p.x),3.);
      vec2 q=wp.zy+27.*p.zy/max(.15,abs(p.x));
      float seam=smoothstep(.46,.502,abs(coord.x-.5));
      vec2 st=fract(q*vec2(.031,.082)+seam*.012);
      vec3 refl=texture2D(facades,vec2(.02,.559)+st*vec2(.245,.056)).rgb;
      vec3 color=vec3(.023,.059,.078)+refl*.26+seam*vec3(.043,.106,.13);
      color+=vec3(.91,.128,.019)*heat*exp(-wp.y*.64);
      gl_FragColor=vec4(color,.166+.36*f+.11*seam);
      #include <colorspace_fragment>
    }`
  });
  const materials=[new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
    new T.MeshBasicMaterial({map:atlas,vertexColors:true,side:T.DoubleSide}),glass];
  batches.forEach(({p,c,uv,i},k)=>{
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    batches[k].positions=geo.attributes.position;
    geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(i);
    scene.add(new T.Mesh(geo,materials[k]));
  });
  return (t,g,arrivals)=>{
    state.value=g.heat;materials[1].color.setScalar(1-g.heat*.53);
    // Rotate the glass, rail and hardware around the same hinge. An
    // approaching runner opens both leaves before crossing the threshold.
    for(const leaf of leaves){
      const {side,z0,j,start,end,pivot}=leaf;
      if(!g.heat)leaf.last=-1;
      if(arrivals.some(p=>p.side===side&&Math.abs(p.exit-z0)<1.28)){
        if(leaf.last<0)leaf.first=t;
        leaf.last=t;
      }
      const angle=leaf.last<0?0:j*1.53*T.MathUtils.smoothstep(t-leaf.first,0,.39)
        *(1-T.MathUtils.smoothstep(t-leaf.last,.85,1.92));
      if(angle===leaf.angle)continue;
      leaf.angle=angle;
      for(const k of [0,2]){
        const {p,positions}=batches[k],s=Math.sin(angle),c=Math.cos(angle);
        for(let i=start[k];i<end[k];i+=3){
          const dx=p[i]-pivot[0],dz=p[i+2]-pivot[2];
          positions.array[i]=pivot[0]+dx*c-dz*s;
          positions.array[i+2]=pivot[2]+dz*c+dx*s;
        }
        positions.needsUpdate=true;
      }
    }
  };
}
