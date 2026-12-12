struct Globals{
 vp:mat4x4f,
 lightVP:mat4x4f,
 eye:vec4f,
 sun:vec4f,
 forward:vec4f,
 right:vec4f,
 up:vec4f,
 frame:vec4f,
}
@group(0) @binding(0) var<uniform> u:Globals;
@group(0) @binding(1) var sunlight:texture_depth_2d;
@group(0) @binding(2) var comparison:sampler_comparison;
@group(0) @binding(3) var field:texture_2d<f32>;
@group(0) @binding(4) var linearWrap:sampler;

@group(0) @binding(5) var vaporMap:texture_2d<f32>;

fn shadowAt(p:vec3f,n:vec3f)->f32{
 let pos=(u.lightVP*vec4f(p+n*.052,1.)).xyz;
 let uv=pos.xy*vec2f(.5,-.5)+.5;
 let edge=max(abs(pos.x),abs(pos.y));
 if(edge>=1.){return 1.;}
 var s=0.;
 for(var j=-1;j<=1;j++){for(var i=-1;i<=1;i++){
  s+=textureSampleCompareLevel(sunlight,comparison,uv+vec2f(f32(i),f32(j))/4096.,pos.z-.000085);
 }}
 return mix(s/9.,1.,smoothstep(.92,1.,edge));
}
fn skyColor(d:vec3f)->vec3f{
 let h=max(.0,d.y);
 let mu=max(0.,dot(d,u.sun.xyz));
 let horizon=mix(vec3f(1.27,.86,.53),vec3f(.52,.604,.695),smoothstep(.012,.19,h));
 let sky=mix(horizon,vec3f(.033,.141,.307),1.-exp(-5.8*h));
 return sky+vec3f(1.,.64,.31)*(.49*pow(mu,5.)+1.45*pow(mu,60.)+3.*pow(mu,480.)+68.*smoothstep(.99994,.999997,mu));
}
fn atmosphere(p:vec3f,c:vec3f)->vec3f{
 let r=p-u.eye.xyz;
 let d=length(r);
 let dir=r/d;
 let density=.00041*min(d,280.)+.00085*max(0.,d-280.);
 let haze=mix(vec3f(.307,.387,.519),skyColor(dir),smoothstep(155.,3450.,d));
 let glow=vec3f(1.,.58,.23)*.23*pow(max(dot(dir,u.sun.xyz),0.),4.);
 return mix(c,haze+glow,1.-exp(-density));
}
