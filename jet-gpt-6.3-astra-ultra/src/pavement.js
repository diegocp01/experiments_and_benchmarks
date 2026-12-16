import {filmResponse,wetResponse} from './puddles.js';
import {filmGLSL} from './rain.js';
import {aerialGLSL} from './atmosphere.js';
import orchard from '../assets/orchards.jpg';
import * as T from 'three';
import {mesh,v3,glNoise} from './math.js';
import asphalt from '../assets/asphalt_floor.jpg';
import earth from '../assets/gravelly_sand.jpg';
import roadPhoto from '../assets/aerial_asphalt_01_diff_2k.jpg';
import roadNormal from '../assets/asphalt_floor_nor_gl_1k.jpg';
import pathPhoto from '../assets/grass_path_3_diff_2k.jpg';
import pathNormal from '../assets/grass_path_3_nor_gl_1k.jpg';
import {contact} from './contact.js';
import {windTexture,breeze} from './field.js';
import {sunDir} from './sky.js';
export function pavement(scene,people,landMask){
 const shade=contact(scene,people);
 const wheels=[v3(),v3(),v3()];
 const ready=[];
 function map(url){
   const t=new T.TextureLoader();let resolve;ready.push(new Promise(r=>resolve=r));
   const a=t.load(url,resolve);a.wrapS=a.wrapT=T.RepeatWrapping;a.anisotropy=8;
   return a;
 }
 const mirror=new T.WebGLRenderTarget(850,480,{type:T.HalfFloatType,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
 const eye=new T.PerspectiveCamera(), vp=new T.Matrix4();
 const jet=new T.Vector3(),mat=new T.MeshLambertMaterial();
 mat.fog=false;
 const uniforms={
   farmTex:{value:map(orchard)},landMask:{value:landMask},
   wheelContact:{value:wheels},simTime:{value:0},airTime:{value:0},sunDir:{value:sunDir},
   poolHistory:{value:filmResponse()},flowField:{value:windTexture()},contactBottle:{value:shade.contactBottle},footMask:{value:shade.ao},feet:{value:shade.steps},humanShadow:{value:shade.texture},
   areaMap:{value:map(roadPhoto)},grainNormal:{value:map(roadNormal)},
   pathMap:{value:map(pathPhoto)},pathNormal:{value:map(pathNormal)},
   roadTex:{value:map(asphalt)},dirtTex:{value:map(earth)},mirrorVP:{value:vp},mirrorTex:{value:mirror.texture},planePos:{value:jet}};
 mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,uniforms);
   s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;');
   s.fragmentShader=`
   varying vec3 wp;
   uniform vec4 feet[4];
   uniform vec4 contactBottle;uniform vec3 planePos,wheelContact[3],sunDir;
   uniform sampler2D farmTex,landMask;
   uniform sampler2D footMask,humanShadow,areaMap,grainNormal,pathMap,pathNormal;
   ${breeze}
   uniform sampler2D roadTex,dirtTex,mirrorTex;
   uniform mat4 mirrorVP;
   ${glNoise}
   ${filmGLSL}
   ${wetResponse}
   ${aerialGLSL}
   float stroke(float a,float w){
     float px=max(.00001,fwidth(a)*.55);
     return 1.-smoothstep(w-px,w+px,abs(a));
   }
   float edgeLine(vec2 p,vec2 a,vec2 b,float w){
     vec2 e=b-a;
     vec2 v=p-a;
     return stroke(length(v-e*clamp(dot(v,e)/dot(e,e),0.,1.)),w);
   }
   float stencil(vec2 p){
     vec2 q=vec2(-p.y,p.x+12.4);
     if(abs(q.y)>11.||abs(q.x)>9.1)return 0.;
     // Viewed from the threshold, two twenty-metre numerals.
     vec2 a=q-vec2(-4.54,0.);
     vec2 b=q-vec2(4.54,0.);
     float two=max(stroke(a.y+9.,.84)*stroke(a.x,3.28),stroke(a.x-2.44,.84)*stroke(a.y+5.2,4.48));
     two=max(two,edgeLine(a,vec2(2.33,-1.41),vec2(-2.43,3.87),.91));
     two=max(two,stroke(a.x+2.44,.84)*stroke(a.y-6.63,3.02));
     two=max(two,stroke(a.y-9.,.84)*stroke(a.x,3.28));
     float seven=max(stroke(b.y+9.,.84)*stroke(b.x,3.28),edgeLine(b,vec2(2.48,-9.),vec2(-1.7,9.),.87));
     return max(two,seven);
   }
   `+s.fragmentShader.replace('#include <map_fragment>',`
   vec2 p=wp.xz;
   vec3 view=normalize(cameraPosition-wp);
   float distanceXZ=length(cameraPosition-wp);
   vec3 t=texture2D(roadTex,p*.26).rgb;
   vec3 d=texture2D(dirtTex,p*.14).rgb;
   vec3 road=texture2D(areaMap,vec2(p.x*.039,p.y*.052)).rgb;
   vec2 vergeUV=vec2(p.x*.265+p.y*.067,p.y*.252-p.x*.067);
   vec3 weeds=texture2D(pathMap,vergeUV).rgb;
   vec2 distant=mat2(.84,-.57,.57,.84)*p;
   vec3 meadow=texture2D(pathMap,distant*.022).rgb;
   float turf=fbm(distant*.030);
   vec3 farm=mix(vec3(.29,.28,.205),vec3(.57,.481,.311),turf);
   weeds=mix(weeds,farm*(.67+.66*meadow)*(.78+.56*noise(distant*.135)),smoothstep(21.,107.,distanceXZ));
   vec2 gravelN=texture2D(pathNormal,vergeUV).xy-.503;
   vec2 microN=texture2D(grainNormal,p*.26).xy-.503;
   float grain=dot(t,vec3(.46,.34,.2));
   float g2=texture2D(roadTex,p*.729).g;
   float patches=fbm(p*vec2(.21,.36));
   float fine=fbm(p*1.63);
   float noiseVal=patches+.221*(fine-.5)+.163*(grain-.48)+.24*(road.g-.388);
   float macro=fbm(.038*p);
   vec3 breeze=localWind(p);
   float z=abs(p.y);
   vec2 fieldUV=p/vec2(2560.,1645.7143)+.5;
   vec2 shadeTex=vec2(1.);
   if(max(abs(fieldUV.x-.5),abs(fieldUV.y-.5))<.495){
     vec2 nearMask=texture2D(landMask,fieldUV).rg;
     vec2 farMask=textureLod(landMask,fieldUV,2.).rg;
     shadeTex=mix(nearMask,farMask,vec2(.22,.52));
   }
   float runway=(1.-smoothstep(22.,22.55,z+noiseVal*.9))*(1.-smoothstep(49.,50.,p.x+noiseVal))*smoothstep(-1131.,-1129.,p.x);
   float lane=smoothstep(64.,65.,-p.y)*(1.-smoothstep(341.,343.,-p.y))*(1.-smoothstep(891.,893.,abs(p.x)));
   float eastExit=abs(p.x+55.);
   float neck=min(min(eastExit,abs(p.x+378.)),min(abs(p.x+736.),abs(p.x+849.)));
   float corner=1.-smoothstep(7.,15.,min(abs(p.y+65.),abs(p.y+21.)));
   float exitMask=stroke(neck,10.57+10.*corner*corner+.36*noiseVal)*stroke(p.y+42.,23.);
   float gallery=smoothstep(31.65,31.8,p.y)*(1.-smoothstep(49.,49.5,abs(p.x)))*(1.-smoothstep(61.3,62.5,p.y));
   float service=max(stroke(abs(p.x)-887.,3.8)*stroke(p.y+193.,153.),stroke(p.y+336.,4.1)*stroke(p.x,891.));
   float paved=max(max(runway,exitMask),max(lane,max(service,gallery)));
   float seam=stroke(mod(p.x+5.,8.)-4.+.02*fine,.017)+stroke(mod(p.y+2.4,5.)-2.5,.013);
   float streak=fbm(vec2(p.x*.031,p.y*7.4))+.2*noise(p*vec2(.8,29.));
   float rubber=exp(-pow(abs(z-1.85)*.71,2.))*.74+.25*exp(-z*z*2.);
   vec3 base=vec3(.115,.128,.153)*pow(max(.1,grain*1.87),2.3)*(.56+g2*.76)*(.83+.25*patches);
   base*=1.-.47*min(seam,1.)-.24*(1.-smoothstep(.0,.04,abs(noise(p*vec2(.3,.57)+.06*fine)-.52)))*(1.-smoothstep(22.,98.,distanceXZ));
   base*=mix(1.,.9-.48*rubber*streak+.1*streak,runway);
   float traffic=pow(smoothstep(.56,.81,streak),1.68);
   float paired=exp(-pow(abs(z-1.85)*1.53,2.))+.52*exp(-pow(abs(z-4.7)*1.12,2.));
   float tireLine=fbm(vec2(p.x*.035,z*35.2+sin(p.x*.077)*.3));
   float wear=paired*traffic*.43+rubber*.38*smoothstep(.39,.66,tireLine);
   base*=max(vec3(.16),pow(road*2.58,vec3(1.69)))*(.81+.31*macro)*(1.-wear*.86);
   float white=max(stroke(z-20.,.215)*(1.-exitMask),stroke(z,.28)*stroke(mod(p.x+24.,44.)-22.,12.5)*(1.-step(-31.,p.x)));
   white=max(white,stencil(p));
   float td=stroke(p.x+278.,20.)*stroke(z-9.65,2.94);
   td=max(td,stroke(p.x+138.,10.6)*stroke(z-8.,2.99)*stroke(mod(z,2.)-1.,.64));
   td=max(td,stroke(p.x+424.,10.6)*stroke(z-8.,2.)*stroke(mod(z,2.)-1.,.63));
   white=max(white,td);
   // Lighter replacement slabs, worn-out service paint, wheel scuffs
   // and drain covers break up the large concrete ramp behind the jet.
   vec2 slabIndex=floor((p+vec2(1.,7.))/vec2(7.5,6.67));
   vec2 slabXY=abs(fract((p+vec2(1.,7.))/vec2(7.5,6.67))-.5);
   float drain=stroke(abs(p.y+102.1)-.20,.087)+stroke(p.y+224.6,.165);
   float pour=hash21(slabIndex);
   float joinSlab=max(stroke(.5-slabXY.x,.0042),stroke(.5-slabXY.y,.0048));
   float zone=lane*smoothstep(93.,103.,-p.y);
   float patched=mix(.818,1.13,pour)+.231*smoothstep(.916,.931,pour);
   vec3 apron=base*vec3(1.042,.97,.921)*(1.237+.37*patches)*patched;
   apron*=1.-.249*joinSlab-.25*drain;
   base=mix(base,apron,zone*.796);
   float servicePaint=stroke(p.y+114.,.116)*stroke(mod(p.x,9.)-4.5,2.85);
   servicePaint=max(servicePaint,stroke(abs(p.y+114.)-5.5,.118));
   servicePaint=max(servicePaint,stroke(abs(p.y+337.)-2.75,.108));
   servicePaint=max(servicePaint,stroke(p.y+337.,.105)*stroke(mod(p.x,9.)-4.5,2.5));
   white=max(white,stroke(p.x-41.,1.1)*stroke(z,20.));
   white=max(white,stroke(p.x-18.,8.8)*stroke(mod(z+.6,2.9)-1.45,.94)*stroke(z-10.5,7.65));
   float paint=(.37+.42*fine+.15*g2)*smoothstep(.194,.395,grain+road.g-.387)*(1.-.64*wear);
   base=mix(base,vec3(.65,.655,.63),max(white*runway,servicePaint*lane)*paint);
   float yellow=max(stroke(z-21.35,.057),stroke(z-21.57,.057))*runway;
   yellow=max(yellow,stroke(p.y-33.84,.05)*stroke(p.x,48.));
   yellow=max(yellow,stroke(p.y+80.,.122)*lane);
   float turn=stroke(length(vec2(neck-21.,p.y+59.))-21.,.146)*step(neck,21.)*step(p.y,-59.);
   yellow=max(yellow,turn*lane);
   yellow=max(yellow,stroke(neck,.133)*stroke(p.y+40.,19.4));
   yellow=max(yellow,stroke(abs(p.y+37.)-.77,.14)*stroke(neck,10.)*exitMask);
   yellow=max(yellow,stroke(abs(p.y+80.)-14.2,.116)*lane*(1.-step(neck,17.)));
   yellow=max(yellow,stroke(abs(p.y+80.)-14.65,.116)*lane*(1.-step(neck,17.)));
   base=mix(base,vec3(.91,.54,.085),yellow*paint);
   float bay=stroke(p.x+54.,118.)*stroke(p.y+151.,23.);
   float col=abs(mod(p.x+10.,39.)-19.5);
   float safety=stroke(col-17.48,.114)*bay;
   safety=max(safety,stroke(p.y+128.,.152)*stroke(p.x+54.,118.));
   float pad=stroke(p.y+136.8,4.61)*stroke(col-13.,3.1);
   float hatch=stroke(mod(p.x+p.y,1.615)-.82,.192)*pad;
   base=mix(base,vec3(.85,.17,.05),min(1.,safety+hatch*.76*bay)*paint);
   float stand=stroke(p.y+142.6,.157)*stroke(p.x+51.,119.)*stroke(col,3.9);
   base=mix(base,vec3(.83,.683,.408),stand*.817*paint);
   float dry=clamp(2.4*patches-.7+.65*(d.r-.56),0.,1.);
   vec3 gravel=mix(vec3(.174,.111,.067),vec3(.13,.136,.056),dry)*pow(d.r*1.65,2.6)*(.65+.65*fine);
   gravel*=mix(.84,1.6,smoothstep(48.,53.,p.x));
   float compaction=smoothstep(46.,60.,p.x)*(1.-smoothstep(.4,6.2,z+3.2*(patches-.52)));
   compaction+=.32*smoothstep(85.,94.,p.x)*(1.-smoothstep(2.,6.5,abs(p.x-102.8)));
   vec3 grit=pow(weeds,vec3(1.98))*vec3(.841,.875,.82);
   grit*=.68+.52*macro+.3*(fine-.5);
   gravel=mix(grit,gravel*.81,clamp(.18+.52*compaction+.28*(dry-.5),0.,1.)*(1.-.85*smoothstep(35.,171.,distanceXZ)));
   vec2 fieldST=vec2(.466,.427)+vec2(p.x*.000358,-p.y*.000333);
   vec3 crop=pow(texture2D(farmTex,fieldST).rgb,vec3(2.17));
   crop*=vec3(.7,.685,.679)*(.75+.44*macro+.14*turf);
   float fields=max(max(smoothstep(924.,1028.,p.x),smoothstep(1118.,1205.,-p.x)),max(smoothstep(224.,266.,p.y),smoothstep(331.,364.,-p.y)));
   float allotment=smoothstep(87.,99.,p.y)*(1.-smoothstep(245.,277.,p.y));
   float estate=smoothstep(160.,194.,p.x)*(1.-smoothstep(910.,1025.,p.x));
   vec2 acres=vec2(.041,.822)+vec2(p.x*.000313,-p.y*.00024);
   vec3 pasture=pow(texture2D(farmTex,acres).rgb,vec3(2.1))*vec3(.731,.679,.518);
   float block=floor((p.x+34.)/83.);
   float rows=abs(mod(p.x+34.,83.)-41.5);
   float divide=(1.-smoothstep(.4,3.,41.5-rows+patches))+.43*(1.-smoothstep(.3,2.8,abs(p.y+21.)));
   float stripe=.043*sin(p.y*3.43+noise(p*.023))*(1.-smoothstep(152.,585.,distanceXZ));
   float hedges=hash21(vec2(9.,block));
   pasture=mix(pasture,pasture.g*vec3(1.33,1.056,.638),hedges*.51)*(.79+.27*hedges+.17*macro+stripe);
   gravel=mix(gravel,pasture*(1.-.39*divide),estate*(1.-.63*allotment));
   float loopLane=stroke(abs(p.x-560.)-402.,3.8)*stroke(p.y,63.);
   loopLane=max(loopLane,stroke(p.y+46.,3.83)*stroke(p.x-560.,405.8));
   float edgePaint=stroke(abs(p.y+46.)-3.41,.07)*stroke(p.x-560.,400.);
   gravel=mix(gravel,base*(.545+.205*noiseVal)+vec3(.32)*edgePaint,loopLane);
   float turnOff=stroke(p.x-105.,1.56)*stroke(p.y-33.,28.4);
   gravel=mix(gravel,vec3(.097,.073,.045)*(.51+1.23*fine),.4*turnOff);
   float tintField=clamp((fields+.54*allotment)*(1.-paved)*(1.-loopLane),0.,1.);
   gravel=mix(gravel,crop*vec3(1.02,.97,1.03),tintField*.93);
   // Mower passes line up with the runway verge. The swale parallels
   // the lights and absorbs runoff. Ruts bend around the sightline.
   float shoulder=1.-smoothstep(119.,164.,p.x);
   shoulder*=1.-smoothstep(58.,75.,z);
   float verge=smoothstep(21.67,22.66,z+.48*(noiseVal-.5));
   float strip=max(verge,smoothstep(49.,53.,p.x))*shoulder*(1.-exitMask);
   float lightPatch=stroke(z-24.31,.64)*stroke(mod(p.x+1003.,22.)-11.,1.14);
   float edgeClamp=1.-smoothstep(22.13,24.34,z+.63*(fine-.49));
   float randomCut=.086*(noiseVal-.48)+.169*sin(.033*p.x)+.41*sin(p.x*.016)+.27*macro;
   float runout=smoothstep(19.,49.,p.x);
   float uTurn=abs(max(p.x-45.,0.));
   float distanceToEdge=mix(z,length(vec2(uTurn,z)),runout);
   float mownCoord=(distanceToEdge+randomCut)*.724;
   float swath=smoothstep(-.52,.54,sin(mownCoord));
   float stubble=noise(vec2(p.x*.069,.95*mownCoord))+.528*noise(vec2(p.x*.77,19.2*mownCoord));
   float furrow=1.-smoothstep(.015,.117,abs(fract(mownCoord*.31831+.5)-.5));
   float roughness=.711+.201*swath+.21*stubble-.083*furrow;
   float antialias=1.-smoothstep(.58,1.6,fwidth(distanceToEdge));
   float mowing=mix(1.,roughness,antialias*(1.-.49*runout));
   float darkDry=smoothstep(.22,.82,macro+.49*(stubble-.72));
   vec3 lea=mix(vec3(.054,.081,.028),vec3(.223,.175,.061),darkDry);
   lea*=mowing*pow(max(.037,1.85*meadow.g),1.25)*(.61+.83*fine+.32*(turf-.5));
   gravel=mix(gravel,lea,strip*.795*smoothstep(17.,77.,distanceXZ));
   float shoulderGrime=max(edgeClamp,.5*lightPatch)*verge*(1.-runout);
   gravel=mix(gravel,vec3(.251,.183,.103)*(.4+fine+.32*g2),shoulderGrime);
   float channel=distanceToEdge-28.16+.16*randomCut;
   float sideLawn=(1.-smoothstep(40.,52.,p.x))*(1.-exitMask)*verge;
   float ditch=stroke(channel,.42+.23*(patches-.5))*sideLawn;
   float edgeGrass=exp(-.42*channel*channel)*sideLawn;
   gravel*=1.-.51*edgeGrass-.23*ditch;
   gravel=mix(gravel,vec3(.046,.058,.043)*(.26+2.1*macro),.63*ditch*smoothstep(.27,.59,patches));
   float laneDir=45.3+.75*sin(p.x*.024)+1.29*sin(p.x*.007)+.33*(fine-.52);
   float arc=smoothstep(23.,62.,p.x)*(1.-smoothstep(96.,135.,p.x));
   laneDir=mix(laneDir,laneDir-5.14*arc,step(.0,p.y));
   float pathDist=abs(z-laneDir);
   float wheels=stroke(abs(pathDist-.836),.173+.134*(fine-.5));
   float farmPath=(.456*stroke(pathDist,1.32+.251*patches)+.52*wheels)*verge*shoulder*(1.-exitMask);
   gravel=mix(gravel,vec3(.152,.101,.06)*(.29+1.28*fine)*(.91-.393*wheels),farmPath);
   float turns=abs(length(vec2((p.x-89.3)*.872,p.y+17.13))-26.8);
   float fork=smoothstep(86.,98.,p.x)*(1.-smoothstep(-26.,-9.,p.y));
   gravel*=1.-.32*stroke(abs(turns-.8),.241)*fork;
   float mown=sin(.855*p.y+.373)*.41+.5;
   gravel*=1.-.083*mown*smoothstep(27.,123.,distanceXZ)*(1.-fields);
   float turnout=smoothstep(63.,85.,p.x)*(1.-smoothstep(112.,137.,p.x));
   float trackShift=.396*sin(.24*p.x)+.052*sin(.725*p.x)+.11*(patches-.5);
   float ruts=abs(abs(p.y+trackShift)-.91);
   float tread=(1.-smoothstep(.04,.437,ruts+.158*(noiseVal-.51)))*turnout;
   float track=(1.-smoothstep(.95,2.96,abs(p.y+trackShift)+.75*(macro-.43)+.38*(noiseVal-.5)))*turnout;
   float cracks=smoothstep(.68,.785,fine*.49+.51*d.g);
   vec3 dustColour=vec3(.186,.112,.056)*pow(max(.12,d.r*1.66),2.81)*(.45+.65*patches+.29*fine);
   gravel=mix(gravel,gravel*vec3(.57,.72,.53),turnout*(.45+.35*macro));
   gravel=mix(gravel,dustColour,.51*track+.14*turnout+.15*tread);
   gravel*=1.-.073*tread*(.28+.75*g2)+.087*cracks;
   float pooled=noiseVal+.021*streak+seam*.034-.089*wear+(.5-macro)*.18;
   float trackZone=exp(-pow(abs(z-1.82)*1.31,2.))+.77*exp(-z*z*2.6);
   pooled+=.213*(waterFilm(p)-.437)*runway*(.54+.46*trackZone);
   // At grazing distances unresolved patches of water converge towards
   // their average area instead of turning into bright, isolated blobs.
   float unresolved=smoothstep(.051,.561,max(fwidth(p.x),fwidth(p.y)));
   float water=smoothstep(.54-.126*unresolved,.614+.116*unresolved,pooled);
   float puddles=smoothstep(.534-.119*unresolved,.569+.1*unresolved,pooled)*smoothstep(.34,.58,fine);
   water=mix(water,max(water,.66*puddles),.68);
   float footprint=max(.00046,fwidth(p.y));
   float sharp=1.-smoothstep(.075,.329,footprint);
   vec3 print=stamped(p,sharp,.583*footprint);
   water=clamp(water*(1.-.76*print.x)+.219*print.y*smoothstep(.16,.7,pooled),0.,1.);
   base*=1.-.108*print.x;
   float damp=clamp(.132+.77*water+.09*(patches-.5)+.043*tireLine,0.,1.);
   float wheelShadow=0.;
   float ao=(.24+.76*shadeTex.x)*(.61+.39*shadeTex.y);
   vec2 delta=(p-planePos.xz-vec2(1.85,0.))/vec2(8.,3.6);
   ao-=.59*exp(-dot(delta,delta)*1.7)*exp(-planePos.y*.26);
   for(int k=0;k<3;k++){
     vec2 w=(p-wheelContact[k].xz)*vec2(2.75,4.2);
     float e=exp(-max(0.,wheelContact[k].y)*3.45);
     wheelShadow=max(wheelShadow,exp(-dot(w,w)*1.4)*e);
     ao*=1.-(.83*exp(-dot(w,w)*1.5)+.15*exp(-dot(w,w)*.18))*e;
   }
   vec2 contactUV=p.x>65.?vec2((p.x-101.)/26.+.5,p.y/84.+.75):vec2(p.x/46.+.5,(p.y-40.)/54.+.25);
   float bounds=abs(contactUV.y-(p.x>65.?.75:.25));
   float penumbra=0.;
   if(abs(contactUV.x-.5)<.49&&bounds<.249){
     float feet=texture2D(footMask,contactUV).r;
     penumbra=.56*textureLod(humanShadow,contactUV,1.75).r+.44*textureLod(humanShadow,contactUV,2.9).r;
     ao*=(1.-.91*feet)*(1.-.47*penumbra);
   }
   if(abs(p.x-100.)<4.&&abs(p.y)<8.){
     vec2 bottle=(p-contactBottle.xy)/contactBottle.zw;
     ao*=1.-.896*exp(-dot(bottle,bottle));
     for(int j=0;j<4;j++){
        vec4 f=feet[j];
        vec2 v=p-f.xy;
        float c=cos(f.z),s=sin(f.z);
        vec2 d=mat2(c,s,-s,c)*v;
        vec2 a=d/vec2(.069,.163),b=d/vec2(.11,.22);
        ao*=(1.-.99*f.w*exp(-dot(a,a)))*(1.-.71*f.w*exp(-dot(b,b)));
     }
   }
   float lineShadow=exp(-abs(p.y-33.)*4.13)*(1.-smoothstep(31.,33.,abs(p.x)));
   ao*=1.-.48*lineShadow;
   diffuseColor.rgb=mix(gravel,base*(.883-.57*damp),paved)*ao;
   `).replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   vec2 surface=mix(gravelN*1.69,microN*.672*(1.-damp*.92),paved);
   vec3 worldN=normalize(vec3(surface.x,1.,-surface.y));
   normal=normalize(mat3(viewMatrix)*worldN);
   `).replace('#include <opaque_fragment>',`
   if(paved>.001){
   vec4 refl=mirrorVP*vec4(wp,1.);
   vec2 st=refl.xy/refl.w*.5+.5;
   float camFade=1.-smoothstep(52.,184.,distanceXZ);
   float jetWash=exp(-abs(p.y-planePos.z)*.19-max(0.,planePos.y)*.18)
        *smoothstep(3.,17.,planePos.x-p.x)*(1.-smoothstep(25.,126.,planePos.x-p.x));
   vec3 amp=resonate(p,water*camFade*sharp);
   float action=.94*breeze.z+jetWash+amp.z*.43;
   vec2 downwind=normalize(breeze.xy);
   float dx=dot(p,downwind),dz=dot(p,vec2(-downwind.y,downwind.x));
   vec2 ripple=vec2(sin(41.*dx+8.2*airTime+2.1*dz),cos(25.*dx+10.1*airTime-4.5*dz));
   ripple+=vec2(noise(p*12.6-downwind*airTime*5.4),noise(p*18.-downwind*airTime*7.9))-.5;
   vec2 chop=vec2(noise(p*3.1),noise(p*1.81+10.))-.5;
   vec2 warp=(chop+microN*1.74+vec2(g2-.52,grain-.51)*1.22)*vec2(.016,.073)*mix(1.,.118,water);
   warp+=ripple*vec2(.004,.014)*(.029+action*.72)*water;
   // Oscillatory surface slopes break the reflection as the sound peak
   // passes. The slower displacement by wind reaches the verges later.
   vec2 vibration=vec2(sin(86.*p.x+47.*p.y+grain*2.14),cos(51.*p.y-32.*p.x+fine*4.37));
   warp+=vibration*vec2(.0034,.0106)*(.371*amp.x+.86*amp.y);
   warp+=vec2(grain-.5,.81+microN.x)*(.014*print.z+.006*print.y)*water;
   warp*=.27+.73*camFade;
   float lod=mix(3.61,.67,water)+smoothstep(60.,272.,distanceXZ)+action*.55;
   vec2 uv=clamp(st+warp,.001,.999);
   vec3 reflected=textureLod(mirrorTex,uv,lod).rgb;
   vec2 vertical=vec2(.00073,.0067)*(1.-water*.84);
   reflected=mix(reflected,.5*(textureLod(mirrorTex,uv+vertical,lod).rgb+textureLod(mirrorTex,uv-vertical,lod).rgb),.46);
   float fresnel=.035+.92*pow(1.-clamp(view.y,0.,1.),4.8);
   float gloss=clamp((.106+.85*damp+.11*(grain-.46))*fresnel*paved,0.,.89);
   outgoingLight=mix(outgoingLight,reflected*vec3(.94,.969,1.),gloss*ao);
   }
   vec3 halfVec=normalize(view+sunDir);
   float facing=max(0.,dot(halfVec,worldN));
   float glint=pow(facing,149.)*(.067+.4*damp)+pow(facing,1170.)*.75*damp;
   outgoingLight+=vec3(1.,.61,.345)*glint*ao*(.12+.88*paved)*(1.-.76*water);
   float engine=length((p-planePos.xz+vec2(8.7,0.))*vec2(.47,.92));
   outgoingLight+=vec3(.9,.22,.044)*exp(-engine*.72-planePos.y*.69);
   outgoingLight*=1.-.85*wheelShadow;
   float apronLight=exp(-.0041*pow(abs(mod(p.x+71.,127.)-63.5),2.)-.00157*pow(abs(p.y+126.),2.));
   outgoingLight+=vec3(.068,.038,.018)*apronLight*lane*ao;
   outgoingLight=aerial(outgoingLight,wp,sunDir);
   #include <opaque_fragment>
   `);
 };
 const ground=mesh(new T.PlaneGeometry(4900,4200).rotateX(-Math.PI/2),mat,scene);
 ground.receiveShadow=true;ground.renderOrder=-4;
 const dir=v3(),up=v3(),at=v3();
 return {cast:shade.texture,ready:Promise.all(ready),resize(w,h){mirror.setSize(Math.round(w*.686),Math.round(h*.686))},
 render(renderer,cam,f,t,wall,direction){
   jet.copy(f.pos);
   const tyre=(i,x,z,y,r)=>{wheels[i].set(x,y+r,z).applyQuaternion(f.orientation).add(f.pos);wheels[i].y-=r};
   tyre(0,0,-1.82,f.main,.375);tyre(1,0,1.82,f.main,.375);tyre(2,6.04,0,f.nose,.249);
   uniforms.simTime.value=t;uniforms.airTime.value=wall;
   shade.draw(renderer,t,cam);
   // A low camera pitched upward has no ground in the full view cone.
   cam.getWorldDirection(dir);
   if(dir.y>.02+Math.cos(.5*Math.PI-Math.atan(Math.hypot(
     1/cam.projectionMatrix.elements[0],1/cam.projectionMatrix.elements[5]))))return;
   // From the dry end there is no reflective surface between the camera
   // and the crowd. Cull the observer strip in the reciprocal view.
   eye.layers.set(direction===1?5:0);
   eye.projectionMatrix.copy(cam.projectionMatrix);
   eye.position.copy(cam.position);eye.position.y*=-1;
   dir.y*=-1;
   up.set(0,1,0).applyQuaternion(cam.quaternion);up.y*=-1;
   eye.up.copy(up).negate();eye.lookAt(at.copy(eye.position).add(dir));eye.updateMatrixWorld();
   vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
   ground.visible=false;
   renderer.setRenderTarget(mirror);renderer.render(scene,eye);
   ground.visible=true;
 }};
}
