#pragma once
// The Los Angeles basin is built in the same metre-space as the hill sets.
// In the distance a street lamp represents the luminous area around the fixture.
void suburbia(Mesh&m,Stand&house,Stand&tree){
 RNG r(215);
 house.model.box({0,.5,0},{1,1,1},0xffffff,17);
 m.quad({-46000,54,-2500},{46000,54,-2500},{46000,54,47000},{-46000,54,47000},0x746e68,18);
 auto warm=[&]()->unsigned{
  float u=r.f();return u<.10f?0xadbfdc:u<.24f?0xffecd0:u<.59f?0xffb360:u<.82f?0xe38b48:0xf5cc9b;
 };
 // The flatland. Arterials are brighter than local streets. District-scale
 // differences in density, lamp spacing and temperature survive the long lens.
 for(int i=-144;i<=144;i++)for(int j=0;j<163;j++){
  float x=i*158.f,z=2380+167*j;
  float density=fractal(x*.00054f,z*.00054f,4);
  float occupied=fractal(.00026f*x-52,.00026f*z+78,4);
  float bright=.51f+.91f*occupied+.24f*density;
  float radius=hypotf(x,z);
  float edge=1-smooth(17700,29700,radius+r.f(-930,930));
  if(edge<=0||r.f()>1.08f*edge)continue;
  float base=z<3550?ground(x+66,z+66):54;
  if(base>92)continue;
  base=std::max(base,54.f);
  bool highwayEW=j%7==2||j==3;
  bool highwayNS=i%6==0||i%11==4;
  int n=radius<9000?14:radius<16500?4:radius<22400?1:0;
  if(density<-.28f)n/=2;
  float skew=.048f*sinf(2.73f*i+1.73f*j);
  unsigned palette=occupied>.21f?0xc8c1b8:density>.06f?0xbfb7af:0xb89877;
  for(int l=0;l<n;l++){
   float u=x+17+((l%4)+r.f(.09,.9))*31,v=z+11+(l/4+r.f(.06,.97))*36;
   float width=r.f(10,23),depth=r.f(11,27),height=r.f(3.25,9.5);
   if(n<=4){width*=1.36f;depth*=2.2f;v+=r.f(12,87);}
   if(r.f()<.025f+.083f*density+(highwayEW||highwayNS?.062f:0)){height*=r.f(1.8,5);width*=1.41f;}
   unsigned c=tint((l+j)%7==0?0xab7157:palette,r.f(.47,1.17));
   house.trees.push_back({{u,base-.84f,v},c,{width,height,depth},skew+r.f(-.037,.037)});
   if(n>5&&r.f()<.37)tree.trees.push_back({{u+14,base-.55f,v},0x48502f,{4,9,4},r.f(0,6)});
  }
  float occupancy=smooth(-.51,.32,occupied+.4f*density);
  float lightLevel=clamp(.82f+.56f*bright,.42f,1.28f)*edge;
  bool commercial=density>.23f;
  for(int dir=0;dir<2;dir++){
   bool arterial=dir?highwayNS:highwayEW;
   if(!arterial&&r.f()>.29f+.66f*occupancy)continue;
   int count=arterial?5:2+(r.f()<.38f);
   unsigned hsv=arterial?(r.f()<.22f?0xcce3ff:0xffb263):warm();
   for(int k=0;k<count;k++){
    float along=(k+r.f(.17,.85))/count;
    float across=r.f(-5,6);
    V p(x+(dir?across:along*158),base+r.f(6.2,10.5),z+(dir?along*167:across));
    float lum=(arterial?r.f(1.73,2.93):r.f(.74,1.82))*lightLevel;
    m.light(p,tint(hsv,r.f(.79,1.1)),lum);
   }
  }
  int count=int(1+occupancy*r.f(1,6)+(commercial?2:0));
  for(int k=0;k<count;k++){
   V v(x+r.f(13,142),base+r.f(4,13),z+r.f(14,147));
   m.light(v,tint(warm(),r.f(.63,1.15)),r.f(.48,1.93)*lightLevel);
   if(commercial&&r.f()<.31f)m.light(v+V(7,2,-4),r.f()>.5?0xb9e1ff:0xe86049,r.f(.66,1.41)*edge);
  }
 }
 // Local roads thread the ravines. The road, front doors, pool, windows and
 // street lamps are all placed on the actual sampled height field.
 auto clear=[&](float x,float z){
  return z<520 || (abs(x)<270&&abs(z-950)<140) ||
   (abs(x-2500)<226&&abs(z-1950)<214) ||
   (abs(x+500)<210&&z<760);
 };
 for(int j=0;j<253;j++){
  float X=r.f(-5100,5450),Z=r.f(760,2800),amp=r.f(34,106),freq=r.f(.006,.012);
  bool vertical=j%4==1;
  if(j<59){X=r.f(-1340,1870);Z=r.f(760,2180);}
  if(j<10){X=-1650+395*j;Z=1510+650*sinf(j*2.27f);}
  auto plan=[&](float t){
   float x=t,z=amp*sinf(t*freq+1.71f*j)+28*sinf(t*.022f+j);
   return vertical?V(X+z,0,Z+x):V(X+x,0,Z+z);
  };
  auto at=[&](V v){v.y=ground(v.x,v.z);return v;};
  int count=44+int(r.f(0,45));unsigned asphalt=tint(0x514d48,r.f(.83f,1.22f));
  for(int i=0;i<count;i++){
   float t=8*(i-count*.5f); V a=plan(t),b=plan(t+8);
   if(clear(a.x,a.z))continue;
   a=at(a);b=at(b);
   if(a.y<61||a.y>396)continue;
   V axis=norm(V(b.x-a.x,0,b.z-a.z)),side=cross(axis,{0,1,0});
   float slope=abs(b.y-a.y)/len(b-a);if(slope>.54f)continue;
   V l=side*3.47f,h(0,1.11,0);
   m.quad(at(a+l)+h,at(a-l)+h,at(b-l)+h,at(b+l)+h,asphalt,6);
   if(i%4!=0)continue;
   float out=r.f()>.5f?1:-1;
   V verge=at(a+side*(out*3.1f));
   float strength=mix(.42f,1.14f,smooth(400,2700,a.z));
   if(r.f()<.84f)m.light(verge+V(0,5.7f,0),warm(),strength*r.f(.72,1.22));
   if(slope>.38f||r.f()<.19f)continue;
   auto lot=[&](float d){
    V q=at(a+side*d);
    if(abs(q.y-a.y)>9.5f)return;
    float yaw=atan2f(axis.z,axis.x);
    float w=r.f(11.5f,23.7f),depth=r.f(8.6f,16.4f),height=r.f(3.4f,7.6f);
    unsigned c=tint(r.f()<.28?0xb68a71:0xd0c3b6,r.f(.65,1.13));
    // Retaining foundation, a mixture of terracotta hipped roofs and flat
    // modern pavilions. The roof terrace is projected toward the valley.
    m.box(q-V(0,7.06f,0),{w+.16f,13.97f,depth+.16f},tint(c,.63f),12,yaw);
    house.trees.push_back({q-V(0,.25f,0),c,{w,height+.25f,depth},yaw});
    bool red=r.f()<.32;
    V top=q+V(0,height+.13f,0),A=axis*(w*.5f+.52f),B=side*(depth*.5f+.57f);
    m.box(top,{w+1.12f,.36f,depth+1.18f},red?0x633d2e:0xbfb8ab,12,yaw);
    if(red){
     V ridge=top+V(0,2.35f,0),tip=A*.51f;
     unsigned tile=tint(0xa76444,r.f(.68f,1.04f));
     for(int k:{-1,1}){
      m.quad(top-A+B*k,top+A+B*k,ridge+tip,ridge-tip,tile,12);
      m.tri(top+A*k-B,top+A*k+B,ridge+tip*k,tile,12);
     }
    }else if(r.f()<.52f){
     V upper=top+axis*(w*.19f);
     house.trees.push_back({upper,c,{w*.54f,3.24f,depth*.77f},yaw});
     m.box(upper+V(0,3.39f,0),{w*.59f,.30f,depth*.84f},0xb8afa5,12,yaw);
    }
    if(r.f()<.41f){
     V shrub=at(q+axis*(w*.68f));
     tree.trees.push_back({shrub,0x596039,{r.f(2,4),r.f(3,7),r.f(2,4)},yaw});
    }
    V door=q-side*(copysignf(depth*.5f+.18f,d))+V(0,height-1.52f,0);
    V window=q+axis*(w*.24f)+V(0,height-1.6f,0)-side*(depth*.5f+.27f);
    if(r.f()<.66f)m.light(door,warm(),r.f(.18,.68)*strength);
    if(r.f()<.76f){
     m.light(window,warm(),r.f(.32,.83)*strength);
     if(r.f()<.64f)m.light(window-axis*3.57f,0xe2ac77,r.f(.23,.52)*strength);
    }
    if(r.f()<.19f){
     V b=q+side*(depth*.5f+3.2f)+V(0,.79f,0);
     float dy=at(b).y-b.y;
     if(dy<.1f&&dy>-9){
      m.box(b-V(0,4.2f,0),{10,8.39,5.6f},0xa9a497,12,yaw);
      m.box(b,{9.48f,.16f,5.08f},0x23808b,3,yaw);
      m.light(b+V(0,.29f,0),0x49bbdc,.64f*strength);
     }
    }
   };
   lot(out*r.f(12.5f,18.7f));
   if(r.f()<.62f)lot(-out*r.f(12.5f,18.7f));
  }
 }
 // The Bunker Hill cluster. Coordinates are specified across and along the
 // line of sight so the distinct crowns remain separate from Mount Lee.
 const V center(5640,54,8120),across(.821f,0,-.571f),away(.571f,0,.821f);
 auto dt=[&](float x,float z){return center+across*x+away*z;};
 auto block=[&](V p,float w,float h,float d,unsigned col,float yaw,bool feature){
  m.box(p+V(0,h*.5f,0),{w,h,d},col,19,yaw);
  m.box(p+V(0,h-1.4f,0),{w+.7f,2.9f,d+.67f},0x9b9794,5,yaw);
  m.box(p+V(0,h+3,0),{w*.66f,6.1f,d*.64f},0x72747a,19,yaw);
  if(h>91)m.light(p+V(0,h+6.8f,0),0xff3b20,feature?2.6f:1.39f);
  if(!feature)return;
  V X(cosf(yaw),0,sinf(yaw)),Z(-sinf(yaw),0,cosf(yaw));
  for(int k:{-1,1}){
   V q=p-X*(w*.5f+.1f)+Z*(k*(d*.5f-1));
   m.box(q+V(0,h*.5f,0),{2.3f,h,2.39f},0xbfc0c1,5,yaw);
   m.box(q+V(0,h-8.3f,0),{2.65f,17.1f,2.71f},0xf2d597,11,yaw);
  }
  for(int j=0;j<7;j++){
   float y=(.11f+.13f*j)*h;
   m.box(p+V(0,y,0),{w+1.1f,1.86f,d+1.1f},0x4f5155,5,yaw);
   for(int k=0;k<6;k++)if(r.f()<.46f){
    V q=p-X*(w*.5f+.8f)+Z*((k-2.5f)*d*.16f);
    m.light(q+V(0,y+7,0),r.f()<.3f?0xbfd8f5:0xffdd98,r.f(1.3f,2.7f));
   }
  }
 };
 for(int i=0;i<430;i++){
  float x=r.f(-1740,1740),z=r.f(-1420,1240);
  if(abs(x)<660&&abs(z)<390)continue;
  float h=13+falloff(x/1310,z/1060)*r.f(25,166);
  block(dt(x,z),r.f(26,72),h,r.f(27,73),tint(0x7f8c96,r.f(.61,1.4)),.51f,false);
 }
 for(int i=-8;i<=8;i++){
  if(i==0||i==3)continue;
  float h=48+falloff(i*.122f,0)*r.f(73,169);
  block(dt(90*i,r.f(-225,270)),r.f(49,82),h,r.f(47,79),tint(0x8b999f,r.f(.68,1.22)),.51f,true);
 }
 // US Bank Tower's faceted, receding drum and cylindrical lantern.
 V bank=dt(0,0);
 for(int i=0;i<6;i++){
  float bottom[]={0,168,212,252,278,294},top[]={168,212,252,278,294,311};
  float rad[]={48,43,39,33,29,23};
  m.beam(bank+V(0,bottom[i],0),bank+V(0,top[i],0),rad[i],0xabb1b4,19,16);
  m.beam(bank+V(0,top[i]-3.8f,0),bank+V(0,top[i],0),rad[i]+.82f,i>=4?0xffd59a:0xb3b8be,i>=4?11:5,16);
  for(int k=0;k<16;k++){
   float a=k*PI/8;V v=bank+V(cosf(a),0,sinf(a))*(rad[i]+.7f);
   m.beam(v+V(0,bottom[i],0),v+V(0,top[i],0),1.08f,0xddd5c3,12,5);
   if(i>2&&k%3==0)m.light(v+V(0,top[i]+.4f,0),0xffdcad,1.79);
  }
 }
 m.light(bank+V(0,312,0),0xff4930,2.69f);
 // Wilshire Grand, the glass sail and illuminated spire.
 V wilshire=dt(271,-150);
 block(wilshire,69,263,58,0x4b626e,.51f,true);
 for(int j=0;j<10;j++){
  float s=1-j*.089f;
  m.box(wilshire+V(0,264+j*3.14f,0)+across*(j*2.23f),{53*s,3.43f,49*s},j>7?0xdff2ff:0x86aec9,11,-.61f);
 }
 V apex=wilshire+across*21;
 m.beam(apex+V(0,288,0),apex+V(0,335,0),1.56f,0xdef3ff,11,6);
 m.light(apex+V(0,336,0),0xff4226,2.72f);
 block(dt(-236,-235),62,262,55,0x4b5057,.51f,true);
 block(dt(-488,72),74,212,65,0x9d9692,.51f,true);
 block(dt(-566,161),77,181,60,0x908a87,.51f,true);
 // A few separate commercial districts, with stepped offices and cylindrical
 // apartment buildings set back from the larger intersections.
 for(int j=0;j<25;j++){
  const V districts[]={{-3850,54,5320},{-1650,54,3820},{670,54,6120},{2120,54,3920},{3610,54,5340}};
  V o=districts[j%5]+V(r.f(-506,478),0,r.f(-480,630));
  float w=r.f(20,52),d=r.f(28,56),h=19+92*powf(r.f(),2.1f);
  float yaw=(j%4==0?.32f:r.f(-.051f,.032f));
  unsigned finish=tint(j%2?0x858d93:0xb3a899,r.f(.71f,1.05f));
  if(j%6==0){
   m.beam(o,o+V(0,h,0),w*.54f,finish,19,16);
   m.beam(o+V(0,h,0),o+V(0,h+3,0),w*.56f,0xa4a198,12,16);
   m.beam(o+V(0,h+3,0),o+V(0,h+11,0),w*.32f,finish,19,12);
  }else{
   block(o,w,h,d,finish,yaw,false);
   float wing=r.f(.48f,.73f);
   V off=V(cosf(yaw),0,sinf(yaw))*(w*.57f);
   if(j%3==0){
    block(o-off,w*.57f,h*wing,d*.77f,tint(finish,.78f),yaw,false);
    m.box(o+V(0,h+6.9f,0)+off*.22f,{w*.42f,8,d*.66f},finish,19,yaw);
   }else{
    m.box(o+V(0,6,0),{w*1.38f,12.2f,d*1.36f},tint(finish,.87f),17,yaw);
   }
  }
 }
 // Freeways carry opposing streams with independent lane speeds. Within each
 // lane a repeated platoon crosses each segment at matched boundary phases.
 // At phase wrap the next segment takes over exactly at the shared lane point.
 for(int j=0;j<9;j++){
  bool east=j<4;
  const float eastZ[]={3990,7240,10900,14800};
  const float northX[]={-5890,-3370,805,3810,7990};
  auto route=[&](float u){
   float bend=340*sinf(u*.00068f+j)+75*sinf(u*.00189f+3*j);
   if(east){
    float z=eastZ[j]+bend+.102f*u;
    if(j==0)z+=432*sinf(.00042f*u-.2f);
    return V(u,68+j*3,z);
   }
   float x=northX[j-4]+bend+.074f*(u-4500);
   if(j==6)x=.315f*u+(407-215*smooth(5700,10200,u))*sinf(.00122f*(u-598))+.211f*u*smooth(2700,9000,u)
       +155*value(u*.00057f,9.3f)+132*sinf(u*.00048f);
   if(j==7)x+=1600*smooth(3900,8100,u);
   return V(x,82+(j-4)*3,u);
  };
  auto normal=[&](float u){return norm(cross(norm(route(u+3)-route(u-3)),V(0,1,0)));};
  struct Lane{float offset,period;int count;float phase[6],size[6];unsigned warm[6];};
  Lane lane[6];
  constexpr float segment=126.f;
  for(int k=0;k<6;k++){
   int pos=k%3;
   Lane& l=lane[k];
   l.offset=(2.41f+pos*4.16f)*(k<3?1:-1);
   l.period=segment/(r.f(21,27)-pos*2.85f);
   l.count=(j==6||j==0?4:2)+int(r.f(0,2.98f));
   for(int q=0;q<l.count;q++){
    l.phase[q]=(q+r.f(.07,.93))/l.count;
    l.size[q]=r.f(.83f,1.17f);
    l.warm[q]=r.f()<.36f?0xffdfaa:0xd3ecff;
   }
  }
  for(int i=east?-201:-12;i<(east?201:226);i++){
   float u=i*segment;
   V a=route(u),b=route(u+segment),na=normal(u),nb=normal(u+segment);
   V dir=norm(b-a);
   float fade=1-smooth(15500,26000,hypotf(a.x,a.z));if(!east)fade*=smooth(1930,3250,a.z);
   if(fade<=0)continue;
   V down(0,-3,0);
   m.quad(a-na*14,a+na*14,b+nb*14,b-nb*14,0x474442,6);
   for(int k:{-1,1}){
    V p=a+na*(k*14),q=b+nb*(k*14);
    m.quad(p+down,q+down,q+V(0,.68f,0),p+V(0,.68f,0),0x8f8d86,12);
   }
   if(a.z>2350&&hypotf(a.x,a.z)<9800){
    for(int k=0;k<2;k++)m.box(mix(a,b,k*.5f)+V(0,-20,0),{5.1f,37.5f,15},0x90918c,12,atan2f(dir.z,dir.x));
   }
   if(r.f()<.91f)m.light(a+V(0,8.74,0),0xffad54,1.55f*fade);
   for(int k=0;k<6;k++){
    Lane& l=lane[k];V p=a+na*l.offset+V(0,1.2,0),q=b+nb*l.offset+V(0,1.2,0);
    if(k>=3)std::swap(p,q);
    bool headlights=dot(q-p,p)<0;
    for(int n=0;n<l.count;n++){
     float rad=(headlights?2.18f:2.03f)*l.size[n]*fade*(j==6?1.05f:1.f);
     m.lights.push_back({p,headlights?l.warm[n]:0xff2411u,rad,q-p,l.period,l.phase[n]});
    }
   }
  }
 }
 // Aircraft trajectories cross the basin independently of the observing camera.
 for(int i=0;i<19;i++)m.lights.push_back({{r.f(-16600,17200),r.f(820,2040),r.f(7900,20700)},i%3?0xff5940u:0xe3f1ffu,3.4f,{r.f(-144,117),r.f(-6,6),41},-1,r.f(0,1)});
}
