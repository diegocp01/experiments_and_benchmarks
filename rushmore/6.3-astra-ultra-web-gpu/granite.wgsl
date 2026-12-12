// Periodic stone field, built in memory at start-up. R is a height field,
// G is mineral concentration, B is the joint network, A is the fine tooling.
@group(0) @binding(0) var targetMap:texture_storage_2d<rgba8unorm,write>;
@group(0) @binding(1) var sourceMap:texture_2d<f32>;
fn hash2(c:vec2i,period:i32)->vec2f{
 let k=vec2u((c+period*4)%period);
 var v=k.x*1597334677u+k.y*3812015801u;
 v=(v^(v>>16u))*2246822519u;
 v=(v^(v>>13u))*3266489917u;
 v=v^(v>>16u);
 return vec2f(f32(v&65535u),f32(v>>16u))/65535.;
}
fn value(q:vec2f,p:i32)->f32{
 let u=q*f32(p);
 let c=vec2i(floor(u));
 let f=fract(u);
 let t=f*f*(3.-2.*f);
 return mix(mix(hash2(c,p).x,hash2(c+vec2i(1,0),p).x,t.x),
   mix(hash2(c+vec2i(0,1),p).x,hash2(c+vec2i(1,1),p).x,t.x),t.y)-.5;
}
fn octave(q:vec2f,p:i32)->f32{
 var f=0.;
 var a=.78;
 var w=p;
 for(var i=0;i<6;i++){
  f+=a*value(q,w);w*=2;a*=.603;
 }
 return f;
}
fn joints(uv:vec2f,p:i32)->vec3f{
 let u=uv*f32(p);
 let c=vec2i(floor(u));
 var d1=9.;var d2=9.;var v=0.;
 for(var i=-1;i<=1;i++){for(var j=-1;j<=1;j++){
   let k=c+vec2i(i,j);let r=hash2(k,p);
   let d=distance(vec2f(k)+r,u);
   if(d<d1){d2=d1;d1=d;v=r.y;}
   else if(d<d2){d2=d;}
 }}
 return vec3f(d2-d1,d1,v);
}
@compute @workgroup_size(8,8)
fn granite(@builtin(global_invocation_id) idx:vec3u){
 let uv=vec2f(idx.xy)/vec2f(textureDimensions(targetMap));
 let grain=hash2(vec2i(idx.xy),2048);
 let mass=octave(uv,6);
 let rift=octave(uv+.428,18);
 let vein=octave(uv-.31,37);
 let flake=octave(uv+.112,63);
 let warp=uv+.012*vec2f(rift+vein*.31,octave(uv+.3,19)+flake*.29)+.00037*grain;
 let j=joints(warp,7);
 let k=joints(warp+.359,22);
 let mineral=joints(uv,178);
 let crack=1.-smoothstep(.001,.014+.011*max(0.,mass+.2),j.x);
 let fissure=1.-smoothstep(.001,.028,k.x);
 let seam=clamp(crack*(.86+.46*rift)+fissure*smoothstep(.07,.27,vein),0.,1.);
 let fracture=pow(1.-smoothstep(0.,.14,j.x),2.);
 let grit=grain.x-.5;
 let h=.462+.36*mass+.16*rift+.146*vein+.092*flake+.131*j.z+.12*k.z
   -.16*fracture-.22*seam+.045*grit+.052*(mineral.z-.5)-.102*(1.-smoothstep(.0,.075,k.x));
 let feldspar=smoothstep(.27,.48,flake+.38*grit)+smoothstep(.40,.5,vein);
 let mica=(1.-smoothstep(-.49,-.26,flake+.38*grit))+.48*(1.-smoothstep(.12,.14,mineral.z));
 let color=.497+.29*mass+.21*rift+.25*vein+.134*flake+.18*grit+.16*feldspar-.27*mica-.137*fracture;
 // Short overlapping drill furrows with irregular heading and spacing.
 let block=vec2f(8.,7.);
 let center=uv*block+vec2f(.54*mass+.2*rift,.51*value(uv,4)+.36*rift);
 let tile=floor(center);
 let pick=hash2(vec2i(tile),9);
 let rough=center-tile;
 let groove=fract((rough.x+(rough.y-.5)*(.74*pick.x-.37)+.076*vein)*mix(3.2,6.53,pick.y));
 let stamp=smoothstep(.012,.16,rough.x)*smoothstep(.019,.18,1.-rough.x)*smoothstep(.023,.16,rough.y)*smoothstep(.032,.23,1.-rough.y);
 let worn=smoothstep(-.29,.24,vein*.65+mass*.47+rift*.43+.22*flake+.18*pick.x);
 let tool=stamp*(smoothstep(.23,.43,groove)-smoothstep(.44,.91,groove))*(.22+.65*worn);
 textureStore(targetMap,vec2i(idx.xy),vec4f(h,color,seam,tool));
}
@compute @workgroup_size(8,8)
fn reduce(@builtin(global_invocation_id) idx:vec3u){
 let p=vec2i(idx.xy)*2;
 if(any(idx.xy>=textureDimensions(targetMap))){return;}
 let avg=textureLoad(sourceMap,p,0)+textureLoad(sourceMap,p+vec2i(1,0),0)+textureLoad(sourceMap,p+vec2i(0,1),0)+textureLoad(sourceMap,p+vec2i(1,1),0);
 textureStore(targetMap,vec2i(idx.xy),.25*avg);
}

// Uncorrelated density fields for the sky. A separate low frequency channel
// breaks up the cloud deck, while two fine channels drive the wispy edges.
@compute @workgroup_size(8,8)
fn wisps(@builtin(global_invocation_id) idx:vec3u){
 let uv=vec2f(idx.xy)/vec2f(textureDimensions(targetMap));
 let a=octave(uv,5);
 let b=octave(uv+.44,9);
 let c=octave(uv+.164,31);
 let d=octave(uv+.24,43);
 let q=uv+vec2f(a,b)*.026+vec2f(c,d)*.004;
 let low=octave(q-.63,7)+.41*a+.109*d;
 let high=octave(q+.85,15)+.21*c+.31*octave(uv,4);
 textureStore(targetMap,vec2i(idx.xy),vec4f(.5+.55*low,.5+.58*high,.5+.65*c,.5+.71*d));
}

// Central differences in material space, built independently at each level.
// The filtering footprint can change during a drag without exposing 2x2
// fragment derivative blocks in the stone.
@compute @workgroup_size(8,8)
fn gradients(@builtin(global_invocation_id) idx:vec3u){
 let p=vec2i(idx.xy);
 let size=vec2i(textureDimensions(targetMap));
 if(any(p>=size)){return;}
 let l=textureLoad(sourceMap,(p+size-vec2i(1,0))%size,0);
 let r=textureLoad(sourceMap,(p+vec2i(1,0))%size,0);
 let d=textureLoad(sourceMap,(p+size-vec2i(0,1))%size,0);
 let u=textureLoad(sourceMap,(p+vec2i(0,1))%size,0);
 let dx=r-l;
 let dy=u-d;
 let v=vec4f(dx.r,dy.r,dx.a*.4,dy.a*.4);
 textureStore(targetMap,p,clamp(.5+v*1.28,vec4f(0.),vec4f(1.)));
}
