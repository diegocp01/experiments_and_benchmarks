import * as T from 'three';
import {tau,batch,canvasTexture,tone} from './kit.js';

// The shirt, chest and rear prints are projected in bind space, before the
// skeleton deforms the fabric. One mip chain contains both sides of the suit.
function printing({team,number,color,accent,trim,design}) {
  return canvasTexture(1024,1024,(c,w,h)=>{
    c.textAlign='center';c.textBaseline='middle';
    const ink=(color==='#edece6'||color==='#dadce0'||color==='#a7de10')?'#151b29':'#fffcf4';
    function text(copy,x,y,width,size,col=ink,style='italic 900') {
      c.save();c.translate(x,y);c.font=style+' '+size+'px Arial Black, Arial, sans-serif';
      c.scale(Math.min(1,width/Math.max(1,c.measureText(copy).width)),1);c.fillStyle=col;
      c.fillText(copy,0,0);c.restore();
    }
    function box(x,y,w,h,col){
      c.fillStyle=col;c.fillRect(x-w*.5,y-h*.5,w,h);
    }
    for(const side of [0,1]){
      const x=256+512*side;
      box(x,440,464,132,'#111821');box(x,369,464,7,trim);box(x,510,464,7,accent);
      text(team.split('').join(' '),x,430,420,80,'#ffffff');
      text('M O T O R S P O R T',x,489,355,22,trim,'bold');
      if(side===0) {
        box(x-120,182,134,82,'#131a26');box(x-120,146,134,12,trim);
        text('ALTIO',x-120,189,115,37,'#ffffff');
        box(x+121,182,126,122,'#111924');
        text(String(number),x+121,190,101,88,'#fffaf1');
        box(x-121,275,135,51,'#fffdf3');
        text('BELLUNO',x-121,277,124,25,'#1a222b','bold');
        box(x+121,281,128,48,'#17222f');
        text('GIRO',x+121,285,104,31,'#fffcf2');
        text('E Q U I N O X',x,632,286,40);
        text('P I L O T',x,714,227,30);
      }else{
        text(String(number),x,723,256,293);
        text('V O L T A',x,184,261,62);
      }
      box(x,952,319,56,'#182334');box(x-132,952,49,56,trim);
      text('G R A N D   P R I X',x+22,956,224,23,'#f6eee2','bold');
    }
  });
}

export function raceSuit(g,team) {
  const material=g.mesh.material;
  const compile=material.onBeforeCompile;
  const logo=printing(team);
  const colors=new T.Matrix3();
  new T.Color(team.color).toArray(colors.elements,0);
  new T.Color(team.accent).toArray(colors.elements,3);
  new T.Color(team.trim).toArray(colors.elements,6);
  material.customProgramCacheKey=()=>'salon-overall-2';
  material.onBeforeCompile=(shader,renderer)=>{
    compile.call(material,shader,renderer);
    Object.assign(shader.uniforms,{signage:{value:logo},palette:{value:colors},heightM:{value:g.info.height}});
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
      #include <common>
      uniform mat3 palette;
      uniform sampler2D signage;
      uniform float heightM;
      float piping(float d,float width){
        return 1.-smoothstep(width,width+.63*fwidth(d)+.00026,abs(d));
      }
    `).replace('roughnessFactor=.85;',`
      roughnessFactor=.724;
      float x=abs(vLocal.x),y=vLocal.y/heightM,z=vLocal.z;
      vec3 mainColor=palette[0],contrast=palette[1],trimColor=palette[2];
      vec3 pattern=mainColor;
      float belt=piping(y-.598,.0185)*(1.-step(.211,x));
      float outer=x-.163+.047*(.73-y);
      float legBand=step(y,.508)*smoothstep(.164,.182,x-.084*(.46-y));
      float panel=smoothstep(.518,.533,y)*smoothstep(.119,.154,x-.038*sin(21.*y));
      float cuff=smoothstep(.445,.451,x);
      float shoulder=piping(y-.831+.13*x,.016)*smoothstep(.041,.093,x);
      float zipper=piping(x,.0028)*smoothstep(.546,.618,y)*(1.-smoothstep(.858,.88,y));
      float arm=piping(x-.328,.016)*smoothstep(.595,.66,y);
      float knee=piping(y-.301,.017)*step(x,.248);
      float kneeEdge=piping(y-.364-.15*z,.0021)*step(x,.248);
      pattern=mix(pattern,pattern*.68,.79*knee);
      pattern=mix(pattern,trimColor,kneeEdge);
      pattern=mix(pattern,contrast,.86*max(legBand,panel));
      pattern=mix(pattern,mainColor,.97*smoothstep(.251,.302,x));
      pattern=mix(pattern,contrast,max(shoulder,arm)*.955);
      float pipingA=piping(y-.809+.13*x,.0021)*smoothstep(.041,.093,x);
      float pipingB=piping(outer+.012,.0031)*smoothstep(.61,.65,y)*(1.-smoothstep(.76,.79,y));
      pattern=mix(pattern,trimColor,max(pipingA,pipingB));
      pattern=mix(pattern,vec3(.008,.011,.017),max(belt,cuff)*.87);
      pattern=mix(pattern,trimColor,piping(x-.443,.0035));
      pattern=mix(pattern,vec3(.038,.044,.058),zipper*.72);
      float stitch=piping(fract(y*38.+z*.49)-.5,.023)*.224;
      stitch+=piping(fract(vLocal.x*17.+z*.31)-.5,.017)*.192;
      float rim=piping(y-.598,.016)*step(x,.214);
      stitch+=.21*rim*piping(fract(x*132.)-.5,.081);
      float strip=piping(y-.789,.0039)*step(.21,x);
      pattern=mix(pattern,trimColor,strip);
      pattern=mix(pattern,contrast,piping(y-.785,.0115)*step(.21,x));
      vec2 st=vec2((z>.02?vLocal.x:-vLocal.x)/.352+.5,(y-.589)/.249);
      vec4 logos=texture2D(signage,vec2(.5*st.x+(z>.02?0.:.5),st.y));
      if(st.x>0.&&st.x<1.&&st.y>0.&&st.y<1.){
        pattern=mix(pattern,logos.rgb,logos.a);
      }
      diffuseColor.rgb=pattern*diffuseColor.rgb*(1.17-stitch);
    `).replace('else if(id==4.)roughnessFactor=.235;',`
      else if(id==3.){
        float y=vLocal.y;
        diffuseColor.rgb=mix(vec3(.024,.03,.04),palette[0],smoothstep(.024,.062,y));
        diffuseColor.rgb=mix(diffuseColor.rgb,palette[1],piping(y-.033,.0036));
        roughnessFactor=.53;
      }else if(id==4.)roughnessFactor=.235;
    `);
  };
}

export function peak(num=28) {
  const p=[],uv=[],ix=[];
  for(let i=0;i<=num;i++){
    const t=2*i/num-1,a=t*1.161;
    for(let j=0;j<=5;j++){
      const u=j/5,r=.088+.016*u;
      const x=r*Math.sin(a),z=(.101+.091*u*(1-.61*t*t))*Math.cos(a),y=-.006-.019*t*t-.006*u*u;
      p.push(x,y,z);uv.push(i/num,u);
      if(i<num&&j<5){
        const k=i*6+j;ix.push(k,k+1,k+6,k+1,k+7,k+6);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(ix);geo.computeVertexNormals();return geo;
}

export function raceCap(g,mats,team) {
  const e=g.rest.RightEye.clone().sub(g.rest.Head);
  const label=canvasTexture(320,128,c=>{
    c.fillStyle='#101923';c.fillRect(6,8,308,113);
    c.fillStyle=team.trim;c.fillRect(6,8,308,8);
    c.fillStyle='#fff';c.font='italic 900 56px Arial';c.textAlign='center';c.fillText(team.team,160,76,281);
    c.font='bold 20px Arial';c.fillStyle=team.accent;c.fillText('G R A N D   P R I X',160,104,260);
  });
  const emblem=new T.MeshStandardMaterial({map:label,alphaTest:.33,vertexColors:true,roughness:.64});
  const b=batch('Team cap · '+team.team,{...mats,emblem});
  b.at(0,e.y+.042,e.z-.089,[-.052,0,0],()=>{
    const rx=.0934,ry=.093,rz=.1178;
    const crown=new T.SphereGeometry(1,34,13,0,tau,0,Math.PI*.548);
    b.add(crown,'fabric',team.color,0,0,0,rx,ry,rz);
    const shell=new T.SphereGeometry(1,14,6,Math.PI*.5-.66,1.32,1.004,.591);
    b.add(shell,'emblem',0xffffff,0,0,0,rx+.0015,ry+.0015,rz+.0015);
    const bill=peak();
    b.add(bill,'fabric',team.color);
    const underside=bill.clone(),ix=underside.index.array,p=bill.attributes.position;
    for(let i=0;i<ix.length;i+=3){
      const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t;
    }
    underside.computeVertexNormals();
    b.add(underside,'paint',0x181d27,0,-.004,0);
    const edge=[];
    for(let i=5;i<p.count;i+=6)edge.push([p.getX(i),p.getY(i)-.0018,p.getZ(i)]);
    b.tube('paint',team.trim,edge,.0026,34,5);
    for(let k=0;k<6;k++){
      const a=tau*(k+.5)/6;
      const line=[];
      for(let i=0;i<=7;i++){
        const t=i*Math.PI*.524/7;
        line.push([(rx+.001)*Math.sin(a)*Math.sin(t),(ry+.001)*Math.cos(t),(rz+.001)*Math.cos(a)*Math.sin(t)]);
      }
      b.tube('fabric',tone(team.color,.61),line,.0014,8,4);
    }
    b.ball('paint',team.trim,0,ry,0,.007,.004,.007);
    for(const d of [-1,1]){
      b.box('paint',team.accent,d*.093,.017,.003,.002,.012,.056);
      b.box('paint',team.trim,d*.093,.031,.003,.002,.005,.056);
    }
  });
  return b.finish(g.bones.Head);
}
