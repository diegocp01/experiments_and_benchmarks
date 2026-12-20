// The camera, left wing and a point on the shoreline move in three
// different coordinate frames. Share this correspondence between the
// motion integrator and the HDR temporal reconstruction pass.
export const correspondence=`
uniform mat4 previousWorld;
uniform mat4 previousHull;
uniform mat4 cameraToHull;
uniform float exterior;
uniform float altitude;
uniform vec3 cameraY;
vec4 previousClip(vec2 uv,float z){
  vec4 at=vec4((uv*2.-1.)*frustum*z,-z,1.);
  bool hull=z<31.;
  if(exterior>.5){
    vec3 p=(cameraToHull*at).xyz;
    float y=altitude+dot(at.xyz,cameraY);
    hull=y>.035&&p.y>-3.72&&p.y<9.91&&abs(p.x)<18.2&&p.z<21.5&&p.z>-20.;
  }
  return hull?previousHull*at:previousWorld*at;
}
`;

// Small zero-mean camera shifts. Opposing pairs cancel after every two
// frames. The phase only advances when another sample will be drawn.
export const samples=[[-.375,.188],[.375,-.188],[.0625,.4375],[-.0625,-.4375],
  [-.4375,-.063],[.4375,.063],[.1875,-.3125],[-.1875,.3125]];

export const temporal=correspondence+`
uniform sampler2D history;
uniform sampler2D hdr;
uniform float accumulation;
uniform float sampling;
uniform float crispness;

// Working in YCoCg compressed by luminance prevents intense solar glints,
// flames or an isolated landing light from painting a long HDR trail.
vec3 encodeColor(vec3 c){
  vec3 d=vec3(dot(c,vec3(.25,.5,.25)),(c.r-c.b)*.5,dot(c,vec3(-.25,.5,-.25)));
  return d/(1.+d.x);
}
vec3 decodeColor(vec3 d){
  return max(vec3(0.),vec3(d.x+d.y-d.z,d.x+d.z,d.x-d.y-d.z)/max(.00047,1.-d.x));
}
vec3 here(vec2 shift){
  vec3 c=texture2D(hdr,vUv+shift*invSize).rgb;
  if(any(isinf(c))||any(isnan(c)))return vec3(.1);
  return encodeColor(clamp(c,vec3(0.),vec3(2048.)));
}
// Five bilinear samples approximate a bicubic Catmull-Rom reconstruction.
// Exclude the four corners and divide by the remaining area.
vec4 previous(vec2 uv){
  vec2 px=uv/invSize;
  vec2 center=floor(px-.5)+.5;
  vec2 t=px-center,s=1.-t;
  vec2 a=-.5*t*s*s, d=-.5*s*t*t;
  vec2 m=1.-a-d;
  vec2 high=t*(.5+t*(2.-1.5*t));
  vec2 mid=(center+high/m)*invSize;
  vec2 lo=(center-1.)*invSize,hi=(center+2.)*invSize;
  vec4 core=texture2D(history,mid);
  vec3 c=core.rgb*(m.x*m.y);
  c+=(texture2D(history,vec2(lo.x,mid.y)).rgb*a.x+
      texture2D(history,vec2(hi.x,mid.y)).rgb*d.x)*m.y;
  c+=(texture2D(history,vec2(mid.x,lo.y)).rgb*a.y+
      texture2D(history,vec2(mid.x,hi.y)).rgb*d.y)*m.x;
  c/=1.-(a.x+d.x)*(a.y+d.y);
  return vec4(clamp(c,vec3(0.),vec3(2048.)),core.a);
}

void main(){
  float z=dist(vUv);
  float depthValue=log2(max(.0001,z));
  vec3 centre=here(vec2(0.));
  // In a still exposure all samples have the very same shutter time and
  // pixel footprint. Retain the true weighted contribution of thin hairs
  // or a landing light instead of clipping them to the final sample.
  if(sampling>.5 && accumulation>0.){
    vec3 previousColor=encodeColor(texture2D(history,vUv).rgb);
    gl_FragColor=vec4(decodeColor(mix(centre,previousColor,accumulation)),depthValue);
    return;
  }
  vec4 clip=previousClip(vUv,z);
  vec2 uv=clip.xy/max(.014,clip.w)*.5+.5;
  if(clip.w<=.014 || any(greaterThan(abs(uv-.5),vec2(.4999))) || accumulation<=.0){
    gl_FragColor=vec4(decodeColor(centre),depthValue);
    return;
  }
  vec2 velocity=(uv-vUv)/invSize;
  float speed=length(velocity);
  vec4 old=previous(uv);
  vec3 hist=encodeColor(old.rgb);

  // Bound the previous frame by the local colour distribution of the
  // new one. A booting display or a blinking passenger can change even
  // without any motion in the two rigid frames of reference.
  vec3 a=here(vec2(1.,0.)), b=here(vec2(-1.,0.));
  vec3 c=here(vec2(0.,1.)), d=here(vec2(0.,-1.));
  vec3 e=here(vec2(1.,1.)), f=here(vec2(-1.,1.));
  vec3 g=here(vec2(1.,-1.)), h=here(vec2(-1.,-1.));
  vec3 lo=min(min(a,b),min(c,d)),hi=max(max(a,b),max(c,d));
  vec3 outerLo=min(min(e,f),min(g,h)),outerHi=max(max(e,f),max(g,h));
  lo=min(centre,mix(lo,min(lo,outerLo),.62));
  hi=max(centre,mix(hi,max(hi,outerHi),.62));
  vec3 mean=(a+b+c+d+centre+e+f+g+h)/9.;
  vec3 sigma=sqrt(max(vec3(0.),(a*a+b*b+c*c+d*d+e*e+f*f+g*g+h*h+centre*centre)/9.-mean*mean));
  vec3 range=sigma*mix(1.61,1.08,smoothstep(3.,19.,speed));
  lo=max(lo,mean-range)-vec3(.0016,.0007,.0007);
  hi=min(hi,mean+range)+vec3(.0016,.0007,.0007);
  // Clip toward the centre of the box rather than clamping the colour
  // components independently. This keeps thin red indicators saturated.
  vec3 mid=(lo+hi)*.5;
  vec3 span=max(vec3(.0002),hi-mid);
  vec3 delta=hist-mid,fraction=abs(delta)/span;
  float excursion=max(fraction.x,max(fraction.y,fraction.z));
  vec3 clipped=mid+delta/max(1.,excursion);

  float mismatch=abs(log2(clip.w)-old.w);
  float valid=1.-smoothstep(.012,.111,mismatch);
  if(valid<.52){
    // At a depth discontinuity the bilinear depth belongs to neither
    // surface. Look for the projected point in its four original texels.
    ivec2 dims=textureSize(history,0)-1;
    ivec2 loc=clamp(ivec2(uv/invSize-.5),ivec2(0),dims-1);
    vec4 bounds=vec4(texelFetch(history,loc,0).w,texelFetch(history,loc+ivec2(1,0),0).w,
                     texelFetch(history,loc+ivec2(0,1),0).w,texelFetch(history,loc+ivec2(1),0).w);
    vec4 diff=abs(bounds-log2(clip.w));
    float match=min(min(diff.x,diff.y),min(diff.z,diff.w));
    valid=max(valid,.91*(1.-smoothstep(.018,.093,match)));
  }
  // Sky depth is clamped at the far plane, irrespective of rotation.
  if(z>104000.&&old.w>16.63)valid=1.;
  float reaction=smoothstep(.041,.31,abs(hist.x-centre.x));
  float relit=smoothstep(.014,.14,length(hist-clipped));
  float weight=accumulation*(.137+.863*valid)*(1.-.385*reaction)*(1.-.74*relit);
  weight*=1.-.6*smoothstep(8.,48.,speed);
  vec3 detail=centre-(a+b+c+d)*.25;
  vec3 crisp=centre+clamp(detail,vec3(-.036),vec3(.036))*crispness;
  vec3 resolved=mix(crisp,clipped,weight);
  // Avoid invalid values on a perfectly specular edge.
  resolved=clamp(resolved,min(centre,lo),max(centre,hi));
  gl_FragColor=vec4(decodeColor(resolved),depthValue);
}
`;
