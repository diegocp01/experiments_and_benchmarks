struct Vert{
 @builtin(position) clip:vec4f,
 @location(0) world:vec3f,
 @location(1) normal:vec3f,
 @location(2) attr:vec4f
}
@vertex fn meshV(@location(0) p:vec3f,@location(1) n:vec3f,@location(2) a:vec4f)->Vert{
 return Vert(u.vp*vec4f(p,1.),p,n,a);
}
fn stoneField(q:vec3f,n:vec3f)->vec4f{
 let w=pow(abs(n),vec3f(4.));
 return (textureSample(field,linearWrap,q.yz)*w.x+textureSample(field,linearWrap,q.xz)*w.y+textureSample(field,linearWrap,q.xy)*w.z)/(w.x+w.y+w.z+.0001);
}
@group(0) @binding(6) var slopeMap:texture_2d<f32>;
fn slopeAt(uv:vec2f,level:f32,amount:f32,tool:f32)->vec2f{
 let raw=textureSampleLevel(slopeMap,linearWrap,uv,level)-vec4f(.50196);
 return (amount*raw.rg-tool*raw.ba*2.5)*.390625;
}
fn stoneSlope(p:vec3f,n:vec3f,freq:f32,footprint:f32,amount:f32,tool:f32)->vec3f{
 let ww=pow(abs(n),vec3f(4.));
 let w=ww/(ww.x+ww.y+ww.z+.0001);
 let size=max(1.,footprint*freq*2048.);
 let level=log2(size);
 let x=slopeAt(p.yz,level,amount,tool);
 let y=slopeAt(p.xz,level,amount,tool);
 let z=slopeAt(p.xy,level,amount,tool);
 return (vec3f(0.,x)*w.x+vec3f(y.x,0.,y.y)*w.y+vec3f(z,0.)*w.z)*(freq*2048./size);
}
@fragment fn meshF(v:Vert)->@location(0) vec4f{
 let p=v.world;
 let ng=normalize(v.normal);
 let carve=smoothstep(.32,.98,v.attr.x);
 let age=1.-carve;
 let ao=v.attr.y;
 let forest=v.attr.w;
 let eye=normalize(u.eye.xyz-p);
 let q=p+vec3f(.173*p.y,-.115*p.z-.103*p.x,.051*p.x);
 let plates=stoneField(q*.0213,ng);
 let chips=stoneField(q*.148+.341,ng);
 let flecks=stoneField(p*.83+.72,ng);
 let dust=stoneField(p*3.89+.138,ng);
 let runoff=stoneField((p+vec3f(p.y*.045,0.,0.))*vec3f(.044,.0051,.044),ng);
 let weather=clamp(2.3*(runoff.g-.43)+.81*(plates.g-.34),0.,1.);
 let joints=clamp(plates.b*(.64+.58*age)+chips.b*(.2+.68*age),0.,1.);
 let tooling=(flecks.a-.116)*carve;
 let px=length(p-u.eye.xyz)*length(u.up.xyz)*2./u.frame.y;
 let toolDepth=.0043*carve*(.19+1.34*chips.g);
 let gradient=stoneSlope(q*.0213,ng,.0213,px,.046+.29*age,0.)
    +stoneSlope(q*.148+.341,ng,.148,px,.016+.062*age,0.)
    +stoneSlope(p*.83+.72,ng,.83,px,.0046+.008*age,toolDepth)
    +stoneSlope(p*3.89+.138,ng,3.89,px,.00114,0.);
 let slope=gradient-ng*dot(ng,gradient);
 let n=normalize(ng-slope*min(1.,1.08/max(.001,length(slope))));
 let tint=clamp(.38+v.attr.z*.34+.93*(chips.g-.45)+.34*(plates.r-.5),0.,1.);
 let base=mix(vec3f(.282,.259,.247),vec3f(.454,.385,.326),tint);
 var c=mix(base,vec3f(.53,.493,.446),.76*carve);
 let stain=weather*weather*(.39+.45*age);
 c*=1.-vec3f(.79,.87,.96)*stain;
 c*=max(.27,1.+(.56+.52*age)*(plates.g-.5)+(.57+.5*age)*(chips.g-.5)
     +.84*(flecks.g-.5)+.82*(dust.g-.5)+v.attr.z*.19-.276*tooling);
 c*=1.-.86*joints;
 c=mix(c,vec3f(.042,.057,.026)*(.31+1.36*chips.g),forest);
 // Warm direct light, cool skylight, and a softer upward bounce from the apron.
 let l=u.sun.xyz;
 let visibility=shadowAt(p,ng);
 let sun=visibility*max(0.,dot(n,l))*(.58+.42*ao);
 let ambient=mix(vec3f(.067,.061,.057),vec3f(.147,.214,.323),clamp(.57+.48*n.y,0.,1.))*ao*ao;
 let bounce=vec3f(.051,.039,.024)*ao*(.94-.5*n.y);
 let spec=.031*pow(max(0.,dot(n,normalize(l+eye))),22.);
 let color=c*(ambient+bounce)+(c+spec)*vec3f(1.88,1.167,.609)*sun;
 return vec4f(atmosphere(p,color),1.);
}
struct Screen{@builtin(position) clip:vec4f,@location(0) xy:vec2f}
@vertex fn screenV(@builtin(vertex_index) i:u32)->Screen{
 let xy=vec2f(f32((i<<1u)&2u),f32(i&2u))*2.-1.;
 return Screen(vec4f(xy,1.,1.),xy);
}
// Wispy high cirrus and a lower bank of broken cloud. Both decks are
// anchored to the sky, with their shaded and illuminated edges facing the sun.
fn vapor(uv:vec2f)->f32{
 let a=textureSampleLevel(vaporMap,linearWrap,uv,.35);
 let b=textureSampleLevel(vaporMap,linearWrap,uv.yx*3.76+.41,.69);
 let flurry=textureSampleLevel(vaporMap,linearWrap,uv*11.73,.64);
 return dot(a,vec4f(.57,.205,.168,.085))+.092*b.z+.069*b.x+.032*flurry.a-.101;
}
fn clouds(d:vec3f)->vec3f{
 let h=max(d.y,.0);
 let base=skyColor(d);
 if(h<.001){return base;}
 let proj=d.xz/(h+.072);
 let q=proj*.071+vec2f(.473,.163);
 let wisps=vapor(proj*vec2f(.032,.157)+.734);
 let top=mix(base,vec3f(1.08,.854,.69),smoothstep(.52,.86,wisps)*.23);
 let phase=pow(max(0.,dot(u.sun.xyz,d)),7.);
 var sky=top;
 for(var i=0;i<8;i++){
  let t=f32(i)/7.;
  let uv=q+(.5-t)*(.006*proj+.004);
  let density=vapor(uv);
  let cover=smoothstep(.566,.748,density-.267*(t-.52)*(t-.52));
  let edge=vapor(uv+u.sun.xz*.006);
  let light=smoothstep(-.092,.12,density-edge+.064-.146*t);
  let cloud=mix(vec3f(.334,.342,.405),vec3f(1.63,1.18,.796),light);
  sky=mix(sky,cloud+.41*phase*vec3f(1.,.78,.42),cover*.37);
 }
 return mix(base,sky,smoothstep(.046,.28,h));
}
@fragment fn skyF(s:Screen)->@location(0) vec4f{
 let d=normalize(u.forward.xyz+u.right.xyz*s.xy.x+u.up.xyz*s.xy.y);
 return vec4f(clouds(d),1.);
}
@group(1) @binding(0) var hdr:texture_2d<f32>;
@group(1) @binding(1) var previous:texture_2d<f32>;
@group(1) @binding(2) var linearClamp:sampler;
@group(1) @binding(3) var depthMap:texture_depth_2d;
fn rangeAt(p:vec2i)->f32{
 let v=textureLoad(depthMap,clamp(p,vec2i(0),vec2i(u.frame.xy)-1),0);
 return .24/(1.-v*(1.-.24/6300.));
}
fn horizon(p:vec2i,range:f32,r:f32)->f32{
 let dz=range-rangeAt(p);
 return dz*inverseSqrt(dz*dz+r*r)*(1.-smoothstep(2.5,7.,abs(dz)));
}
// Integrate paired horizon angles. Opposite directions cancel on planar
// surfaces. A new sampling angle on each accumulation pass resolves corners.
fn contact(xy:vec2f,seed:f32)->f32{
 let pixel=vec2i(xy);
 let dist=rangeAt(pixel);
 if(dist>495.){return 1.;}
 let scale=dist*2.*length(u.up.xyz)/u.frame.y;
 let radius=clamp(2.6/scale,2.,48.);
 var occlusion=0.;
 var a=seed*3.14159;
 var ray=vec2f(cos(a),sin(a));
 let rot=mat2x2f(.36236,.93204,-.93204,.36236);
 for(var j=0;j<6;j++){
  let t=(f32(j)+.65)/6.;
  let offset=vec2i(round(ray*(1.48+t*t*radius)));
  let r=length(vec2f(offset))*scale;
  let h1=horizon(pixel+offset,dist,r);
  let h2=horizon(pixel-offset,dist,r);
  occlusion+=max(0.,h1+h2-.103);
  ray=rot*ray;
 }
 return 1.-min(.61,occlusion*.092)*(1.-smoothstep(150.,495.,dist));
}
struct Film{@location(0) display:vec4f,@location(1) history:vec4f}
@fragment fn filmF(s:Screen)->Film{
 let uv=s.xy*vec2f(.5,-.5)+.5;
 let px=1./u.frame.xy;
 let seed=fract(52.982*fract(dot(s.clip.xy,vec2f(.06711056,.00583715))));
 var c=textureSample(hdr,linearClamp,uv).rgb;
 let old=textureSample(previous,linearClamp,uv).rgb;
 let near=textureSample(hdr,linearClamp,uv+px*vec2f(.6,.6)).rgb
    +textureSample(hdr,linearClamp,uv+px*vec2f(-.6,.6)).rgb
    +textureSample(hdr,linearClamp,uv+px*vec2f(.6,-.6)).rgb
    +textureSample(hdr,linearClamp,uv-px*.6).rgb;
 c+=clamp((c-.25*near)*.29,-.23*c,.23*c);
 c*=contact(uv*u.frame.xy,fract(seed+.61803*u.frame.z));
 if(u.frame.z>0.){ c=mix(old,c,1./(u.frame.z+1.)); }
 let history=c;
 c*=1.06-.148*dot(s.xy,s.xy);
 c=mat3x3f(1.044,-.021,-.009,-.038,1.041,-.015,-.006,-.02,1.024)*c;
 c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),vec3f(0.),vec3f(1.));
 c=pow(c,vec3f(.454545));
 c=mix(vec3f(.019,.025,.037),vec3f(1.,.995,.983),c)+.008*(seed-.5);
 return Film(vec4f(c,1.),vec4f(history,1.));
}
