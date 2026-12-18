// Position deltas and their normal derivatives are applied in the rest
// pose. Hair, headdress and eyes all use the same joint space afterwards.
export const expressionVertex=`
#ifdef PORTRAIT
in vec4 traits;
uniform vec3 eye;
in vec3 eyeAim;
out vec3 restFace;
out vec3 orbital;
out vec4 localSight;
flat out vec4 persona;
uniform highp sampler2DArray sculpt;
void sculptHead(inout vec3 p,inout vec3 N,int id){
 float beat=time*.07853981634;
 float phase=float(id)*.96323;
 float fatigue=traits.y;
 float words=personData.w;
 float blink=sin(beat*float(15+id%11)+phase+.589*sin(beat*13.+phase));
 // A short fast close followed by a slower opening. When looking down
 // the upper eyelid rides over the iris even between blinks.
 float field=1.-step(0.,traits.w);
 float squint=.043+.052*fatigue+field*(.064+.052*eyeAim.z);
 float drop=squint+.144*smoothstep(.12,.71,eyeAim.y)-.062*smoothstep(.0,.45,-eyeAim.y);
 float shut=max(personData.z,mix(drop,1.,smoothstep(.988,.9994,blink)));
 float tense=.236+.353*eyeAim.z+.576*smoothstep(-.381,.876,cos(beat*9.+phase))+.269*fatigue;
 float brow=.058+.246*words+.187*smoothstep(-.31,.61,sin(beat*17.+phase));
 float weight[11]=float[11](
   traits.x,fatigue,.704*sin(float(id)*5.954),.716*cos(float(id)*6.712),
   .843*sin(float(id)*4.549),shut,words*.686,tense*(1.-shut),
   brow*(1.-shut),words*(.517+.325*cos(beat*123.+phase)),
   (.282+.361*fatigue+.158*sin(beat*12.+phase))*(1.-shut));
 ivec2 ij=ivec2(gl_VertexID%1024,gl_VertexID/1024);
 restFace=p;persona=traits;
 for(int layer=0;layer<11;layer++){
  float c=weight[layer];
  p+=texelFetch(sculpt,ivec3(ij,layer*2),0).xyz*c;
  N+=texelFetch(sculpt,ivec3(ij,layer*2+1),0).xyz*c;
 }
 orbital=(p-vec3(.03347015*sign(p.x),.12040835,.04675691))/.00622;
 localSight.w=shut;
 p=vec3(p.x*1.163,p.y*1.16,p.z*1.19+.037)*abs(traits.w)+vec3(0.,.013,0.);
 p.x*=1.+.051*sin(float(id)*16.341);
 p.z*=1.+.038*cos(float(id)*6.477);
 N=normalize(N);
}
#endif
`;

export const expressionVaryings=`
#ifdef PORTRAIT
in vec3 restFace;
in vec3 orbital;
in vec4 localSight;
flat in vec4 persona;
uniform highp sampler2DArray flesh;
#endif
`;

export const skinShader=`
#ifdef PORTRAIT
 vec2 faceCoords=vec2(abs(restFace.x),restFace.y);
 vec2 dxF=dFdx(restFace.xy),dyF=dFdy(restFace.xy);
 float fineSkin=1.-smoothstep(.00049,.0037,length(dxF)+length(dyF));
 float age=persona.y;
 bool soldier=persona.w<0.;
 if(mat==41){
  vec3 melanin=textureGrad(flesh,vec3(tex,0.),tx,ty).rgb;
  vec4 details=textureGrad(flesh,vec3(tex,1.),tx,ty);
  float facing=smoothstep(.013,.062,restFace.z);
  vec2 q=faceCoords;
  vec2 socket=(q-vec2(.0335,.12))*vec2(.64,.96);
  float lidD=length(socket);
  float cavity=1.-smoothstep(.006,.021,lidD);
  float cheek=1.-smoothstep(.008,.031,length(q-vec2(.047,.09)));
  float sunburn=cheek+.831*(1.-smoothstep(.003,.018,length(q-vec2(.0,.081))));
  vec2 uv=restFace.xy+vec2(complexion*.349,-complexion*.668);
  vec4 bruise=textureGrad(relief,vec3(uv*12.791,9.),dxF*12.791,dyF*12.791);
  // A square random texel is conspicuous on a cheek in close focus.
  // Warp the pores with the surface and resolve a tapered, sloping hair
  // in each follicle. The spots and shaft vanish independently at distance.
  vec2 cell=(uv+vec2(2.94*restFace.x*abs(restFace.x),-.22*restFace.z))*962.+.47*(bruise.rg-.5);
  vec2 tile=floor(cell);
  float seed=hash21(tile);
  vec2 root=fract(cell)-(.215+.57*fract(seed*vec2(413.89,37.774)));
  float speck=(1.-smoothstep(.014,.139+.091*fract(seed*64.13),dot(root,root)));
  float spots=.5+(seed-.5)*speck*fineSkin;
  float stubble=persona.z*facing*(1.-smoothstep(.042,.065,q.y-.429*q.x+.009*bruise.r));
  stubble+=.638*persona.z*facing*(1.-smoothstep(.0,.011,abs(q.y-.067+.226*q.x)))*(1.-smoothstep(.013,.035,q.x));
  float mottling=(bruise.b-.5)*.229+.047*(spots-.5)*fineSkin;
  vec2 drift=normalize(vec2(sign(restFace.x)*(.33+bruise.g-.5)+.826*(fract(seed*81.32)-.5),-1.));
  float lengthHair=.107+.331*fract(seed*542.77);
  float edge=clamp((length(dxF)+length(dyF))*287.,.009,.419);
  float shaft=clamp(dot(root,drift),-.072,lengthHair);
  float widthHair=mix(.086,.024,smoothstep(-.071,lengthHair,shaft));
  float follicles=1.-smoothstep(widthHair-edge,widthHair+.047+edge,length(root-drift*shaft));
  follicles*=smoothstep(.103,.368,seed+.284*(bruise.g-.5))*fineSkin*(1.-.878*edge);
  follicles+=.16*speck*(.3+.7*seed)*fineSkin;
  rgb=melanin*mix(vec3(1.079,1.11,1.11),baseTint*vec3(1.408,1.68,1.95),.552);
  rgb*=1.+mottling;
  rgb+=vec3(.036,-.019,-.013)*sunburn*facing;
  rgb=mix(rgb,rgb*vec3(.636,.748,.812),stubble*(.903+.786*follicles));
  float forehead=1.-smoothstep(.017,.047,length((q-vec2(.0,.168))*vec2(.61,1.32)));
  float arch=q.y+.0024*cos(67.*q.x)+.0031*(bruise.r-.5)+.00094*sin(restFace.x*206.+q.y*77.);
  float fractured=smoothstep(.209,.761,bruise.g+.13*cos(73.*restFace.x+113.*q.y));
  float crease=pow(.5+.5*cos(693.*arch+.59*sin(q.y*146.+13.*restFace.x)),8.)*forehead*(.213+.694*fractured);
  float frown=abs(q.x-.004-.217*(q.y-.138)-.00184*sin(195.*q.y+1.23*bruise.b));
  crease+=(.46+.394*fractured)*(1.-smoothstep(.00032,.00238,frown))*(1.-smoothstep(.008,.026,abs(q.y-.141)));
  float smile=abs(q.x-.014-.546*(.079-q.y)-.003*bruise.r);
  crease+=(1.-smoothstep(.0006,.0028,smile))*(1.-smoothstep(.012,.019,abs(q.y-.061)));
  float bag=1.-smoothstep(.0003,.0022,abs(lidD-.0121));
  crease+=bag*(1.-smoothstep(.11,.12,q.y));
  // Fine broken folds extend laterally from the outer canthus.
  float canthus=q.y-.119;
  float crow=pow(.5+.5*cos((canthus-.0018*bruise.r)*1086.-114.*(q.x-.044)*sin(231.*canthus)),6.);
  crease+=crow*(1.-smoothstep(.0003,.013,abs(canthus)))*smoothstep(.04,.052,q.x);
  // Narrow lids, a pair of upper folds and tear troughs below the
  // orbital rim. Pigment and relief share the same mobile landmarks.
  float upper=q.y-.12-.0068+.0035*sq((q.x-.0335)/.015)+.0011*(bruise.b-.5);
  float sideMask=(1.-smoothstep(.013,.019,abs(q.x-.0335)))*facing;
  float lidFold=(1.-smoothstep(.00029,.00127,abs(upper)))*sideMask;
  float lower=q.y-.12+.0082-.0028*sq((q.x-.034)/.016);
  float rim=(1.-smoothstep(.00014,.00117,abs(lower)))*sideMask;
  float swell=(1.-smoothstep(.00027,.0025,abs(lower+.0033)))*sideMask;
  float ageMark=age*facing*fineSkin;
  // The exposed roll below the eye catches the side light. Beneath
  // it the tear trough deepens and loses a little red in the shadow.
  float fold=lower+.0042+.0021*bruise.g-.021*restFace.x;
  float pocket=(1.-smoothstep(.00035,.00166,abs(fold)))*sideMask;
  crease+=.486*pocket;
  float dark=(1.-smoothstep(.00028,.004,abs(fold-.0017)))*sideMask;
  rgb*=1.-ageMark*vec3(.117,.093,.052)*dark;
  grain=1.-min(.65,ageMark*crease*(.173+.121*bruise.r));
  grain*=1.-(.157*lidFold+.104*rim-.057*swell)*fineSkin;
  rgb+=vec3(.026,-.006,.002)*cavity*facing;
  rgb*=1.-vec3(.034,.068,.071)*cavity*facing;
  float damage=smoothstep(.27,.71,age)*sat(.71+.471*sunburn)*facing;
  vec4 grime=textureGrad(relief,vec3(uv*4.47,9.),dxF*4.47,dyF*4.47);
  float ash=smoothstep(.628,.943,.613*grime.g+.31*bruise.g+.142*spots);
  rgb=mix(rgb,rgb*vec3(.777,.729,.673),ash*damage);
  float flecks=smoothstep(.797,.943,seed)*speck;
  rgb*=1.-vec3(.18,.265,.31)*flecks*damage*fineSkin;
  // Dirt streaks and salt are stuck to the sculpture. Broken wisps
  // along the brow sit in the shade of the helmet. A different plane
  // cuts each cheek so the shoulders and badge can share a uniform.
  if(soldier){
   vec2 side=restFace.xy*vec2(1.,1.3)+vec2(.02*complexion,.078);
   vec2 angle=normalize(vec2(.57+.336*complexion,-.91+.53*complexion));
   vec2 slant=mat2(angle,vec2(-angle.y,angle.x))*side;
   vec4 grit=textureGrad(relief,vec3(slant*vec2(3.18,13.276),9.),dxF*9.,dyF*9.);
   float band=smoothstep(.01,.048,q.x)+.721*smoothstep(.103,.151,q.y);
   float smear=smoothstep(.388,.756,grime.b*.347+bruise.r*.189+grit.b*.41+.117*spots);
   float soot=sat(band*smear+.57*stubble)*facing;
   rgb=mix(rgb,rgb*vec3(.527,.571,.583),soot*(.413+.56*age));
   grain*=1.-.129*soot-.18*soot*follicles;
   grain*=1.-.247*smoothstep(.101,.148,q.y)*facing;
   // A faint, interrupted scar on the cheekbone under a film of ash.
   float cheekX=restFace.x*(step(.46,complexion)*2.-1.)-.046;
   float cut=q.y-.091+(.49+.613*complexion)*cheekX+.0013*(grit.g-.5)+.0007*sin(cheekX*541.);
   float lengthwise=(1.-smoothstep(.0061,.014,abs(cheekX)))*facing*sat(1.7*age);
   float ridge=(1.-smoothstep(.00046,.0029,abs(cut)))*lengthwise;
   float nick=(1.-smoothstep(.00021,.00097,abs(cut-.00021)))*lengthwise;
   rgb*=vec3(1.091,.879,.822)*ridge+vec3(1.-ridge);
   grain*=1.+.211*ridge-.452*nick;
   grain*=1.-.135*cheek*flecks;
  }
  float b=(q.x-.011)/.046;
  float line=.134+.0052*sin(3.61*b)-.0064*b*b*b+.002*b;
  float gap=abs(q.y-line-.0015+.0023*(bruise.b-.5));
  float brow=smoothstep(-.107,.016,b)*(1.-smoothstep(.83,1.17,b))*(1.-smoothstep(.0006,.0057-.002*clamp(b,0.,1.),gap));
  rgb=mix(rgb,rgb*vec3(.339,.287,.284),brow*facing*(.781-.146*age));
  // Broken, reddish vermilion border and a cooler shadow below the
  // lower lip. Mouth colour alone should not paint over the skin.
  float width=1.-smoothstep(.012,.029,q.x);
  float ridge=q.y-.0573-.0014*sin(q.x*231.)-.00073*(bruise.r-.5);
  float lips=(1.-smoothstep(.0034,.0091,abs(ridge)))*width*facing;
  float seam=(1.-smoothstep(.00024,.0025,abs(ridge)))*width*facing;
  float cupid=(1.-smoothstep(.0012,.0044,abs(ridge+.0092)))*width*facing;
  rgb*=mix(vec3(1.),vec3(1.078,.841,.849),lips);
  grain*=1.-.19*cupid-.27*seam-.051*cavity*facing;
  grain*=1.-.094*(1.-smoothstep(.066,.14,q.y));
  grain*=1.-.227*smoothstep(.146,.183,q.y);
  grain*=1.-.147*smoothstep(.045,.086,q.x)*smoothstep(.097,.13,q.y);
  grain*=1.-.163*stubble;
  rough=clamp(.299+.372*details.a+.088*(bruise.b-.5)-.08*sunburn+.072*stubble,.268,.683);
  rough=mix(rough,.323+.091*bruise.r,lips);
  // Resolve the slopes of the larger sculpted folds. A derivative of
  // the same crease mask keeps each trough attached during expression.
  vec2 bend=vec2(dFdx(crease),dFdy(crease));
  vec3 across=cross(dy,N),along=cross(N,dx);
  float det=dot(dx,across);
  vec3 slope=sign(det)*(bend.x*across+bend.y*along)/max(1.e-9,abs(det));
  n=perturb(N,(details.rg-.5)*vec2(4.141,-4.141),dx,dy,tx,ty);
  n=normalize(n+.000207*ageMark*slope);
  // The thin septum, lower lid, lip and outer nostril pick up a
  // trace of the red light carried through adjacent tissue.
  vec2 alar=vec2((q.x-.0091)*.64,q.y-.08);
  float nostril=(1.-smoothstep(.0007,.0036,length(alar)))*facing;
  grain*=1.-.389*nostril;
  float oil=(.337*rim+.245*lidFold+.308*nostril+.25*lips)*facing;
  rough=mix(rough,.214,oil);
  grain*=1.+.186*swell*fineSkin;
  rgb*=vec3(1.+.033*oil,1.,1.-.052*oil);
  if(soldier){
   float wet=smoothstep(.389,.758,grime.r+.25*bruise.g-.12);
   rough=mix(rough,.236+.221*details.a,wet*.763);
   n=normalize(n+vec3(bruise.rg-.5,bruise.b-.5)*.083*fineSkin);
  }
  microAO=mix(.478,1.,smoothstep(-.008,.041,restFace.y))*(1.-.17*cavity*facing);
  // Intersect the moving rim of the lower lid with the eye, instead of
  // drawing a horizontal stripe across the white. The narrowest part
  // of the tear film catches an interrupted reflection of the room.
  if(lidD<.014&&facing>.28){
   float sphere=length(orbital*vec3(1.0513,1.0535,1.))-2.471;
   float y=orbital.y+1.056-.106*orbital.x*orbital.x;
   float meniscus=(1.-smoothstep(.002,.089,abs(sphere-.017)))*
       (1.-smoothstep(.14,.43,abs(y)))*(1.-smoothstep(1.61,2.22,abs(orbital.x)));
   meniscus*=fineSkin*(1.-smoothstep(.54,1.,localSight.w));
   vec3 view=normalize(localSight.xyz);
   float arc=orbital.x-.5*view.x;
   float wick=exp(-sq(3.2*(arc+.47)))+.56*exp(-sq(7.*(arc+.026)));
   float window=exp(-sq(2.62*(arc-.89)));
   emit+=meniscus*(vec3(.011,.009,.009)+vec3(.084,.061,.039)*wick+vec3(.029,.036,.048)*window);
   rough=mix(rough,.226,meniscus*.68);
  }
 }else if(mat==42){
  rgb=textureGrad(flesh,vec3(tex,2.),tx,ty).rgb;
  // Dark oral cavity. Only the exposed cutting edge of the incisors
  // receives much light, and the lower arch sits behind the upper one.
  float depth=smoothstep(.056,.076,restFace.z);
  float lip=1.-smoothstep(.0014,.0137,abs(restFace.y-.0557));
  float show=depth*lip*(1.-smoothstep(.016,.028,faceCoords.x));
  grain=.154+.246*show;microAO=.187+.558*show;
  rgb*=vec3(.893,.853,.811);rough=.697;n=N;
 }else if(mat==43){
  // The pupil and the corneal apex rotate about the centre of the
  // globe. Follow a refracted sight ray back through its anterior
  // chamber to the plane of the iris. Units here are 6.22 mm.
  vec2 eye=orbital.xy;
  vec2 aim=eye-tex-vec2(0.,.129);
  vec3 pole=normalize(vec3(aim,sqrt(max(1.,5.532-dot(aim,aim)))));
  vec3 lateral=normalize(vec3(pole.z,0.,-pole.x));
  mat3 frame=mat3(lateral,cross(pole,lateral),pole);
  vec3 view=normalize(localSight.xyz)*frame;
  vec2 xy=(orbital*vec3(1.,1.,.953)*frame).xy;
  float r2=dot(xy,xy);
  vec3 convex=normalize(vec3(xy,sqrt(max(.21,1.712-r2))));
  vec3 ray=refract(-view,convex,.747);
  float chamber=max(0.,.459-.382*r2);
  vec2 look=(xy+ray.xy*(chamber/max(.288,-ray.z)))*.949;
  float r=length(look);
  float span=clamp(.369*(length(tx)+length(ty)),.02,.872);
  float cool=smoothstep(.29,.733,complexion);
  float angle=atan(look.y,look.x);
  float ring=.035*sin(angle*37.+.91*sin(12.*r+angle*16.))+
             .042*sin(83.*angle+2.93*cos(6.*r+11.*angle));
  vec3 iris=textureGrad(flesh,vec3(look*vec2(.5,-.5)+.5,3.),tx*.5,ty*.5).rgb;
  iris=mix(iris,iris.bgr*vec3(1.057,1.124,.912),cool);
  iris=mix(iris,vec3(dot(iris,vec3(.25,.66,.09))),.327);
  iris*=1.+ring*fineSkin+.28*(1.-smoothstep(-.29,.29,look.y));
  iris*=1.-.546*smoothstep(.66,.967,r);
  float pupil=.542-.117*flash+.025*sin(time*.706858347+complexion*27.);
  iris*=.063+.937*smoothstep(pupil-span*.53,pupil+.067+span*.53,r);
  float lid=eye.y+eye.x*eye.x*.127+1.26*(localSight.w-.159);
  float contact=smoothstep(-.283,.571,lid);
  float below=1.-smoothstep(.032,.228,abs(eye.y+1.033-.106*eye.x*eye.x));
  float corner=smoothstep(.897,2.016,abs(eye.x));
  float capillary=sin(eye.x*9.+2.03*sin(eye.y*11.72)+3.86*eye.y);
  vec3 white=vec3(.586,.561,.547)*mix(vec3(1.),vec3(.85,.522,.48),corner);
  white*=1.-vec3(.033,.171,.164)*sat(.79*corner+.088)*smoothstep(.64,.951,capillary);
  rgb=mix(iris*vec3(.981,1.009,1.023),white*.946,smoothstep(.904-span,.965+span,r));
  grain=1.028-.381*contact-.239*corner-.105*below;
  microAO*=.981-.353*contact-.169*corner;
  float crescent=exp(-sq((r-.76)*6.))*(1.-smoothstep(-.68,.29,look.y));
  rgb*=1.+.319*crescent-.22*below;
  rgb+=vec3(.08,-.024,-.035)*corner;
  n=N;rough=.119;
  // Window and wick reflections sit on the cornea, independent of
  // where the iris is looking. Their positions move with the observer.
  vec3 R=reflect(-V,N);
  float w=length((R-vec3(-.537,.571,.621))*vec3(1.442,.627,1.));
  float catchLight=1.-smoothstep(.036,.118+span*.327,w);
  float y=length((R-vec3(.646,.218,.731))*vec3(.813,.413,.796));
  float fill=1.-smoothstep(.012,.079+span*.182,y);
  // The glints shift over the iris as the viewer moves. They are
  // occluded independently by the upper lid and by the limbus.
  vec2 reflected=xy-view.xy*.647;
  vec2 line=(reflected-vec2(-.314,.076))*vec2(1.349,.867);
  float reflection=1.-smoothstep(.024,.127+span*.29,length(line));
  float candle=1.-smoothstep(.005,.048+span*.25,length((line-vec2(-.17,.027))*vec2(1.,.72)));
  vec2 windowDir=(reflected-vec2(.298,.217))*vec2(1.18,.94);
  float frameEdge=1.-smoothstep(.124,.41,length(windowDir));
  float bar=smoothstep(.018,.079+span*.32,abs(windowDir.x+.28*windowDir.y));
  float softbox=frameEdge*(.29+.69*bar)*smoothstep(-.28,.237,xy.y);
  float spark=1.-smoothstep(.0,.062+span*.137,length(windowDir-vec2(.112,.037)));
  float dome=1.-smoothstep(.702,1.068+span,r);
  float curved=.096+.904*dome;
  emit=(.002*below+(vec3(.97,.818,.583)*(reflection+.317*candle+.214*spark)+vec3(.314,.416,.571)*catchLight+
        vec3(.46,.295,.146)*fill+vec3(.093,.137,.151)*softbox)*curved)
        *(.945/(1.+3.21*span))*(1.-.648*contact);
 }else{
  n=dot(N,V)<0.?-N:N;grain=.728+.298*fract(tex.x*114.61);rough=.598;
  rgb=tex.x>1.8?vec3(.133,.087,.068):mix(rgb,vec3(.217,.149,.113),.457);
 }
#endif
`;

