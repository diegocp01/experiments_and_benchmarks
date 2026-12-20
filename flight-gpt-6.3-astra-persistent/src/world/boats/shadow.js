// Shadow coordinates are measured on the water, in the level boat frame.
// Project individual structures along the same sun vector as the bridge.
// The two canvas panels transmit more light than the hull or the steel mast.
export const projectedShade=`
float blocker(vec2 p,vec2 axis,float h,vec2 halfSize,float pen){
  float along=dot(p,axis),depth=length(localSun)*h;
  float perpendicular=dot(p,vec2(axis.y,-axis.x));
  vec2 r=vec2(length(abs(axis)*halfSize),length(abs(axis.yx)*halfSize));
  float z=along-clamp(along,0.,depth);
  vec2 point=vec2(z,perpendicular);
  float d=(length(point/max(r,vec2(.05)))-1.)*min(r.x,r.y);
  return 1.-smoothstep(-pen,pen,d);
}
float spar(vec2 p,vec2 a,vec2 b,float r,float pen){
  vec2 line=b-a;
  float f=clamp(dot(line,p-a)/max(.001,dot(line,line)),0.,1.);
  return (1.-smoothstep(r-pen,r+pen,length((p-a)-f*line)))*min(1.,r/pen);
}
vec2 castPoint(vec3 p,float unit){
  p.x*=motion.w;
  p*=unit;
  float c=cos(motion.x),s=sin(motion.x);
  p.xy=mat2(c,s,-s,c)*p.xy;
  c=cos(motion.y);s=sin(motion.y);
  p.yz=mat2(c,s,-s,c)*p.yz;
  return p.xz-localSun*(p.y+motion.z);
}
float sideOf(vec2 p,vec2 a,vec2 b){
  vec2 v=normalize(b-a);
  return dot(vec2(-v.y,v.x),p-a);
}
float panel(vec2 p,vec2 a,vec2 b,vec2 c,float pen){
  float d=sign(sideOf(c,a,b));
  float edge=min(d*sideOf(p,a,b),min(d*sideOf(p,b,c),d*sideOf(p,c,a)));
  return smoothstep(-pen,pen,edge);
}
float projectedOpacity(vec2 p,vec2 disturbance,float pixel){
  vec2 axis=normalize(-localSun);
  float dist=max(0.,dot(p,axis));
  float L=size.x,B=size.y,H=flow.w;
  // The projected disc of the sun broadens edges with distance. Small waves
  // shift the footprint and break it up, especially near the tip of the sail.
  float pen=.096+pixel*.51+dist*.0067;
  float localWave=bigWave(worldPoint.xz,time);
  p-=localSun*localWave*.65;
  p+=disturbance*(.63+.016*dist);
  float hull=blocker(p+vec2(0.,-.017*L),axis,.234*B,vec2(.46*B,.48*L),pen);
  float cabin=0.,fabric=0.,rig=0.;
  if(size.w>1.5&&size.w<2.5){
    float u=L/13.18;
    cabin=blocker(p,axis,1.58*u,vec2(1.18,3.12)*u,pen);
    vec2 head=castPoint(vec3(0.,16.88,-1.035),u);
    vec2 tack=castPoint(vec3(0.,2.59,-1.035),u);
    vec2 clew=castPoint(vec3(-.82,2.59,5.28),u);
    vec2 jib=castPoint(vec3(0.,15.8,-1.24),u);
    vec2 bow=castPoint(vec3(0.,1.95,-6.58),u);
    vec2 sheet=castPoint(vec3(-.57,2.52,-1.39),u);
    float mainSail=panel(p,head,tack,clew,pen);
    float foreSail=panel(p,jib,bow,sheet,pen);
    fabric=max(.52*mainSail,.44*foreSail);
    rig=max(spar(p,head,castPoint(vec3(0.,1.51,-1.13),u),.095*u,pen),
            spar(p,tack,clew,.09*u,pen));
  }else if(size.w>.5&&size.w<1.5){
    cabin=blocker(p,axis,.368*H,vec2(.512*B,.41*L),pen);
    cabin=max(cabin,blocker(p-vec2(0.,.047*L),axis,.57*H,vec2(.482*B,.29*L),pen));
    cabin=max(cabin,blocker(p+vec2(0.,.113*L),axis,.722*H,vec2(.433*B,.09*L),pen));
    vec2 offset=vec2(0.,-.079*L);
    rig=spar(p,offset,offset-localSun*H,.151,pen);
  }else if(size.w>2.5&&size.w<3.5){
    cabin=blocker(p+vec2(0.,.044*L),axis,.421*H,vec2(.398*B,.24*L),pen);
    cabin=max(cabin,blocker(p+vec2(0.,.067*L),axis,.66*H,vec2(.373*B,.2*L),pen));
    rig=spar(p,vec2(0.),-localSun*H,.16,pen);
  }else{
    cabin=blocker(p+vec2(0.,.013*L),axis,H*.548,vec2(B*.39,L*.245),pen);
    if(size.w<.5)cabin=max(cabin,blocker(p-vec2(0.,.065*L),axis,H*.707,vec2(.305*B,.126*L),pen));
    vec2 offset=vec2(0.,.089*L);
    rig=spar(p,offset,offset-localSun*H,.081,pen);
  }
  float opacity=max(max(hull,cabin),max(fabric,rig));
  return opacity*clamp(.88+.45*disturbance.x,.55,1.11)*(.306-.109*smoothstep(0.,149.,dist));
}
`;
