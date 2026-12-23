import * as T from 'three';
import {GRID} from '../car/teams.js';
import {canvasTexture} from './kit.js';

const teams=GRID.filter(t=>!t.index);
export const roles=['official','marshal','radio','flag','photographer','camera','headset','crew','tyre','gun','jack'];
const flags={yellow:0xffd316,blue:0x1570ce,green:0x02aa5c,red:0xef2c16,checker:0xfefaf2,white:0xf8f6e7};
function color(row,i,c,v){
  new T.Color(c).toArray(row,i*4);row[i*4+3]=v;
}
export function uniform(a,actor){
  const {role,variant,row}=a,team=teams.find(t=>t.team===a.team)??teams[variant%teams.length];
  const kind=roles.indexOf(role);
  const white=a.white??variant%4===3;
  let main=white?0xf3ebd7:0xff5713,contrast=white?0xfb3516:0xefe7cf,trim=0xf6ebcf;
  let printing=1;
  if(kind===0){main=variant%2?0x28435a:0xf1ecdc;contrast=0x15263b;trim=0xd32d21;printing=0}
  if(kind===4){main=0xaf1021;contrast=0xfff6eb;trim=0x401f21;printing=2}
  if(kind===5){main=0x20272c;contrast=0xb3bdc6;trim=0xf25321;printing=3}
  if(kind>5){main=team.color;contrast=team.accent;trim=team.trim;printing=4+teams.indexOf(team)}
  color(row,248,a.tint??main,kind);color(row,249,contrast,actor.info.height);
  color(row,250,trim,printing);
  color(row,251,flags[a.flag]??flags.yellow,a.flag==='checker'?1:0);
  if(a.role==='tyre')color(row,251,[0xff373c,0xffd534,0xf9faf7][variant%3],0);
  color(row,253,variant%2===1?0x292b30:0xe9e4d6,a.phase);
}
export function prints(){
  // One print sheet for the front and reverse of four kinds of uniform plus
  // all eleven teams. Text is laid out once at startup, never during a lap.
  return canvasTexture(2048,2048,(c,w,h)=>{
    c.textAlign='center';c.textBaseline='middle';
    function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x-w*.5,y-h*.5,w,h)}
    function label(s,x,y,max,size,color='#fffef8',italic=false){
      c.font=(italic?'italic ':'')+'900 '+size+'px Arial, sans-serif';
      c.fillStyle=color;c.fillText(s,x,y,max);
    }
    for(let i=0;i<15;i++)for(let back=0;back<=1;back++){
      c.save();c.translate(i%4*512+256*back,Math.floor(i/4)*512);
      const team=teams[i-4];
      const ink='#142131',light='#fff8e9',red='#e0291a';
      const title=['OFFICIEL','COMMISSAIRE','PHOTO','TV'][i]??team.team;
      const t=team?.trim??red;
      if(back){
        box(128,179,226,90,team?ink:light);
        box(128,129,226,10,t);
        label(title,128,168,204,41,team?light:ink,true);
        label(team?'M O T O R S P O R T':'M O N A C O',128,204,196,16,team?t:red);
        if(i===2||i===3){
          label(i===2?'078':'TV',128,296,168,88);
          label('P I T   L A N E',128,373,152,18);
        }
        if(team){
          box(128,304,163,39,ink);
          label('ALTIO',128,305,151,32,light,true);
          box(128,391,184,41,ink);
          label('BELLUNO',128,391,154,29,light,true);
        }
      }else{
        box(71,147,83,51,ink);box(71,125,83,8,t);
        label(team?'GIRO':title,71,146,72,19,light,true);
        label('M O N A C O',71,163,66,8,light);
        box(183,133,61,22,red);box(183,155,61,22,light);
        if(team){
          box(128,260,201,65,ink);
          box(128,223,201,9,t);
          label(team.team,128,254,177,32,light,true);
          label('M O T O R S P O R T',128,282,164,13,t);
          box(128,383,156,32,ink);
          label('BELLUNO',128,383,142,23,light,true);
        }else{
          c.beginPath();c.moveTo(81,12);c.lineTo(128,228);c.lineTo(174,12);
          c.lineWidth=7;c.strokeStyle=ink;c.stroke();
          box(128,265,51,82,ink);box(128,268,43,66,light);
          box(128,243,43,18,red);label('GP',128,243,37,12,light,true);
          box(121,267,16,20,'#434950');
          for(let j=0;j<4;j++)box(139,261+j*6,12,2,ink);
          label('A C C È S',128,289,40,6,ink);
        }
      }
      c.restore();
    }
    c.save();c.translate(1536,1536);c.scale(.25,4.41);
    label('A P E X   ·   G P',304,52,524,89,undefined,true);
    label('18   ×   11',749,62,239,36);
    label('V O L T A',1329,52,525,89,undefined,true);
    label('GP    /    S L I C K',1822,61,325,41);
    for(const [x,w] of [[289,547],[745,260],[1322,561],[1829,342]])box(x,94,w,5,'#fff');
    c.restore();
  });
}

const shared=`
  attribute float staffID;
  uniform highp sampler2D poseAtlas;
  varying vec4 mainKit;
  varying vec4 altKit;
  varying vec4 trimKit;
  vec4 field(int col){return texelFetch(poseAtlas,ivec2(col,int(staffID)),0);}
  mat4 frame(float bone){
    int a=int(bone)*4;
    return mat4(field(a),field(a+1),field(a+2),field(a+3));
  }
`;
const bodyVertex=`
  attribute vec4 skinWeight;
  attribute vec4 skinIndex;
  attribute float fabricID;
  attribute float cavity;
  attribute vec3 closing;
  attribute vec3 talking;
  varying vec2 vSurface;
  varying vec3 vLocal;
  mat4 skin(){
    mat4 move=frame(skinIndex.x)*skinWeight.x;
    if(skinWeight.y>0.)move+=frame(skinIndex.y)*skinWeight.y;
    if(skinWeight.z>0.)move+=frame(skinIndex.z)*skinWeight.z;
    if(skinWeight.w>0.)move+=frame(skinIndex.w)*skinWeight.w;
    return move;
  }
`;
const kitVertex=`
  attribute float socket;
  attribute float finish;
  varying vec2 vFlag;
  varying vec4 vSignal;
  varying float vFinish;
  varying vec3 vLens;
  mat4 skin(){return frame(socket);}
`;
const bodyLocals=`
  vSurface=vec2(cavity,fabricID);
  vLocal=position;
  transformed+=closing*expression.x+talking*expression.y;
  if(fabricID==2.)transformed.x+=.0014*sin(37.*position.y+2.51*expression.z);
  #ifdef CREW_DETAIL
  if(fabricID==1.){
    float y=position.y/altKit.w,x=abs(position.x);
    float joint=max(1.-smoothstep(.014,.093,abs(y-.317)),1.-smoothstep(.021,.108,abs(y-.611)));
    joint=max(joint,1.-smoothstep(.018,.086,abs(x-.368)));
    float gather=sin(103.*position.y+23.*x+37.*position.z)*cos(83.*x-31.*position.z);
    transformed+=normal*(.0011+.0036*joint)*gather;
  }
  #endif
`;
const kitLocals=`
  vFinish=finish;vSignal=field(251);vLens=field(253).rgb;
  vFlag=vec2(-position.x/.684,(position.y-.4855)/.461);
  if(finish==7.)vFlag=uv;
  if(finish==9.){
    vec3 anchor=(frame(55.)*vec4(0.,-.175,-.069,1.)).xyz;
    transformed+=smoothstep(.022,.242,position.y)*(anchor-vec3(-.073,.243,.414));
  }
  if(finish==3.){
    float u=vFlag.x,v=vFlag.y,t=expression.z;
    float furled=min(u,1.-expression.w);
    float free=max(0.,u-furled);
    float angle=33.7*furled;
    float radius=.014+.009*furled;
    float ripple=sin(8.67*t-10.*u+2.1*v)+.193*sin(15.83*t-19.*u+7.*v);
    transformed.z=radius*sin(angle)+free*(.162+.136*ripple);
    transformed.y+=free*(.102*sin(5.43*t-6.06*u)-.146+.04*ripple);
    transformed.x=-radius*cos(angle)-free*(.684-.051*abs(ripple));
  }
`;
const cloth=`
  uniform sampler2D staffPrint;
  varying vec2 vSurface;
  varying vec3 vLocal;
  float band(float d,float width){
    return 1.-smoothstep(width,width+.00051+.61*fwidth(d),abs(d));
  }
  vec3 uniformColor(){
    float role=mainKit.a,x=abs(vLocal.x),y=vLocal.y/altKit.a,z=vLocal.z;
    bool official=role<.5,marshal=role>.5&&role<3.5,media=role>3.5&&role<5.5,team=role>5.5;
    vec3 fabric=mainKit.rgb,contrast=altKit.rgb,trim=trimKit.rgb;
    vec3 black=vec3(.014,.017,.023),slate=vec3(.034,.042,.054);
    float trousers=1.-smoothstep(.577,.585,y);
    float sleeve=step(.228,x);
    float front=step(.024,z);
    float seam=band(y-.817+x*.104,.0127)*smoothstep(.061,.108,x);
    float cuff=smoothstep(.457,.475,x);
    float zipper=band(x,.0032)*front;
    if(!marshal)fabric=mix(fabric,role>4.5&&media?black:slate,trousers*.961);
    if(media){
      fabric=mix(fabric,black,smoothstep(.148,.222,x+.031*sin(7.44*y)));
      float strap=max(band(x-.125+.037*(y-.76),.013),band(y-.607,.013));
      fabric=mix(fabric,black,strap);
      fabric=mix(fabric,contrast,band(y-.813,.013)*step(x,.164));
      float flap=band(x-.087,.056)*band(y-.646,.052);
      fabric*=1.-.229*flap;
      fabric=mix(fabric,black,band(y-.672,.005)*flap);
    }
    if(marshal){
      float tape=max(band(y-.694,.016)*step(x,.239),band(y-.231,.018));
      tape=max(tape,band(x-.363,.026));
      tape=max(tape,band(y-.184,.0047));
      fabric=mix(fabric,contrast,.92*tape);
      fabric=mix(fabric,vec3(.67,.669,.58),max(band(y-.695,.004),band(y-.231,.0043)));
      fabric=mix(fabric,trim,seam);
      fabric=mix(fabric,black,band(x-.117,.010)*front*step(.72,y)*.89);
    }
    if(team||official){
      float panel=smoothstep(.114,.145,x+.027*sin(y*13.5))*step(x,.225)*smoothstep(.571,.597,y);
      fabric=mix(fabric,contrast,.924*panel);
      fabric=mix(fabric,contrast,max(seam,band(x-.328,.017)));
      fabric=mix(fabric,trim,max(band(x-.315,.004),band(y-.802+x*.108,.0032)));
      fabric=mix(fabric,trim,band(x-.107+.022*sin(y*13.5),.0044)*step(.578,y));
    }
    if(role>7.5){
      float stripe=smoothstep(.128,.147,x-.108*(.54-y))*trousers;
      fabric=mix(fabric,mainKit.rgb,.617*stripe);
      fabric=mix(fabric,black,band(y-.313,.068)*step(x,.222)*.74);
      fabric=mix(fabric,contrast,band(y-.365,.0067)*step(x,.222));
      fabric=mix(fabric,black,band(x-.361,.044)*.813);
    }
    fabric=mix(fabric,black,.91*max(max(band(y-.585,.013)*step(x,.209),cuff),zipper*.82));
    fabric=mix(fabric,vec3(.43,.429,.401),band(y-.585,.0093)*band(x,.025)*front);
    #ifdef CREW_DETAIL
    // Bias tape, sleeve hems and shifting folds around the bent joints.
    float fold=sin(187.*y+13.2*x+35.*z+sin(y*71.+z*42.))*.51+.49*cos(113.*x-164.*y+24.*z);
    float crease=max(band(y-.616,.038),max(band(y-.296,.047),band(x-.35,.052)));
    fabric*=.948+(.037+.107*crease)*fold;
    fabric*=1.-.061*band(fract(139.*x+9.*y)-.5,.058);
    fabric=mix(fabric,black,.85*band(y-.834,.021)*step(x,.079));
    fabric=mix(fabric,trim,.82*band(x-.444,.0051)*step(.553,y));
    float pocket=band(x-.134,.046)*band(y-.49,.048)*front;
    fabric*=1.-pocket*(.131+.31*band(y-.526,.006));
    fabric=mix(fabric,contrast,.812*band(y-.128,.0087)*step(.117,x));
    #endif
    vec2 st=vec2((front>.5?vLocal.x:-vLocal.x)/.341+.5,(y-.593)/.253);
    vec2 tile=vec2(mod(trimKit.w,4.),3.-floor(trimKit.w*.25));
    vec4 decal=texture2D(staffPrint,(tile+vec2(.5*(st.x+1.-front),st.y))*.25);
    if(st.x>.01&&st.x<.99&&st.y>.01&&st.y<.99)fabric=mix(fabric,decal.rgb,decal.a);
    return fabric;
  }
`;
const paint=`
  float part=floor(vSurface.y+.51);
  if(part==1.)diffuseColor.rgb*=uniformColor();
  else if(part==3.){
    diffuseColor.rgb=mix(vec3(.009,.012,.015),diffuseColor.rgb,.053);
    diffuseColor.rgb+=vec3(.066,.058,.045)*(1.-smoothstep(.011,.023,vLocal.y));
  }
  else if(part==4.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.068,.041,.026),.613);
  else if(part==0.){
    if(mainKit.a>7.5&&abs(vLocal.x)>.364)diffuseColor.rgb=vec3(.027,.029,.031);
    else diffuseColor.rgb*=vec3(.954,.844,.766);
  }
  diffuseColor.rgb*=.164+.836*clamp(vSurface.x,.06,1.);
`;
const equipment=`
  uniform sampler2D staffPrint;
  varying vec2 vFlag;
  varying vec4 vSignal;
  varying float vFinish;
  varying vec3 vLens;
`;
const finish=`
  if(vFinish==1.)diffuseColor.rgb*=mainKit.rgb;
  else if(vFinish==2.)diffuseColor.rgb*=trimKit.rgb;
  else if(vFinish==3.){
    diffuseColor.rgb=vSignal.rgb;
    vec2 tile=floor(vFlag*vec2(8.,6.));
    if(vSignal.w>.5&&mod(tile.x+tile.y,2.)>0.)diffuseColor.rgb=vec3(.006);
    if(min(min(vFlag.x,vFlag.y),min(1.-vFlag.x,1.-vFlag.y))<.018)diffuseColor.rgb*=.71;
  }
  else if(vFinish==4.)diffuseColor.rgb*=vLens;
  else if(vFinish==7.){
    vec4 tex=texture2D(staffPrint,vec2(.75+.25*vFlag.x,.25*vFlag.y));
    if(tex.a<.46)discard;
    diffuseColor.rgb=vSignal.rgb;
  }
  else if(vFinish==8.)diffuseColor.rgb=vSignal.rgb;
`;

export function staffMaterials(poses,labels,bodyMap,far) {
  const person=!!bodyMap;
  function patch(m,depth){
    if(!far)m.defines={...m.defines,CREW_DETAIL:1};
    m.customProgramCacheKey=()=>'track-personnel-'+[person,depth,far].join('-');
    m.onBeforeCompile=s=>{
      s.uniforms.poseAtlas={value:poses};s.uniforms.staffPrint={value:labels};
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+shared+(person?bodyVertex:kitVertex))
        .replace('#include <uv_vertex>',`
          #include <uv_vertex>
          mat4 pose=skin();
          vec4 expression=field(252);
          mainKit=field(248);altKit=field(249);trimKit=field(250);
        `).replace('#include <beginnormal_vertex>',`
          #include <beginnormal_vertex>
          objectNormal=mat3(pose)*objectNormal;
        `).replace('#include <begin_vertex>',`
          #include <begin_vertex>
          ${person?bodyLocals:kitLocals}
          transformed=(pose*vec4(transformed,1.)).xyz;
        `);
      if(depth)return;
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`
        #include <common>
        varying vec4 mainKit,altKit,trimKit;
        ${person?cloth:equipment}
      `).replace('#include <alphatest_fragment>',`
        #include <alphatest_fragment>
        ${person?paint:finish}
      `);
      if(!far&&!person)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        if(vFinish==5.||vFinish==6.){
          vec3 v=normalize(vViewPosition);
          vec3 r=reflect(-v,normal);
          float edge=1.-max(0.,dot(v,normal));
          float sky=smoothstep(-.188,.531,r.y);
          float trench=1.-smoothstep(.01,.057,abs(r.y-.087-.088*r.x));
          float gleam=pow(max(0.,dot(r,normalize(vec3(.42,.648,.73)))),54.);
          outgoingLight+=vec3(.044,.078,.117)*(.48+sky+.47*edge)+vec3(.167,.148,.119)*trench+.818*gleam;
        }
        #include <opaque_fragment>
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        if(vFinish==5.||vFinish==6.)roughnessFactor=.103;
      `).replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        if(vFinish==5.||vFinish==6.)metalnessFactor=.631;
      `);
    };
    return m;
  }
  const alpha={map:bodyMap??null,alphaTest:person?.318:0,side:T.DoubleSide};
  const flags={...alpha,vertexColors:!person};
  const mat=far?new T.MeshLambertMaterial(flags):new T.MeshStandardMaterial({...flags,roughness:person?.75:.544});
  const depth=new T.MeshDepthMaterial({...alpha,depthPacking:T.RGBADepthPacking});
  return {mat:patch(mat,false),depth:patch(depth,true)};
}
