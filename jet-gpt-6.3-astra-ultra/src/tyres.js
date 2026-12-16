// Elastic part of the combined suspension/tyre travel. Keep the pitch
// centre at the axle and put the flat spot in world space as the tread rolls.
export function squash(stroke,normalLoad,front){
 const nominal=front?.146:.854;
 const deflection=(front?.019:.031)*Math.min(1,Math.max(0,normalLoad/nominal))**.79;
 return Math.max(0,Math.min(.353*stroke,deflection));
}
export function loadedProfile(geometry,radius,front){
 const a=geometry.attributes.position;
 const ref=a.array.slice();
 let clean=true;
 return (angle,compression)=>{
   if(!compression&&clean)return;
   if(!compression){a.array.set(ref);a.needsUpdate=true;clean=true;return}
   clean=false;
   const c=Math.cos(angle),s=Math.sin(angle),floor=-radius+compression;
   for(let i=0;i<ref.length;i+=3){
     const x=ref[i],y=ref[i+1],z=ref[i+2];
     const d=x*s+y*c;
     const u=d-floor;
     // A three millimetre shoulder rolls smoothly onto the flat patch.
     const push=u>=.003?0:u<-.003?-u:(.003-u)**2/.012;
     const axis=front?Math.sign(z)*.117:0;
     const bulge=Math.max(0,1-(u+.02)/(.336*radius))**2;
     const side=(z-axis)/(front?.059:.124);
     a.array[i]=x+s*push;
     a.array[i+1]=y+c*push;
     a.array[i+2]=z+side*bulge*.49*compression;
   }
   a.needsUpdate=true;
 };
}
// Small sidewall marks and wet rubber break the perfect black circular edge.
// Angular detail is filtered over the shutter arc to prevent a strobe.
export function rubberShader(shader,front,sweep){
 shader.uniforms.rubberArc=sweep;
 shader.vertexShader='varying vec3 sidewall;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   sidewall=position;
 `);
 shader.fragmentShader='uniform float rubberArc; varying vec3 sidewall;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   float r=length(sidewall.xy)/${front?'.249':'.375'};
   float angle=atan(sidewall.y,sidewall.x);
   float edge=atan(sin(angle+.76),cos(angle+.76));
   float radial=abs(r-.773);
   float border=1.-smoothstep(.061,.077,radial);
   float z=abs(sidewall.z)-${front?'.117':'0.'};
   float groove=sin(r*167.3)+.515*sin(r*327.);
   float stripe=max(.0,1.-smoothstep(.0,.061+.5*rubberArc,abs(edge)));
   stripe*=.07/max(.07,rubberArc+.012);
   float narrow=abs(atan(sin(angle-2.31),cos(angle-2.31)));
   float label=(1.-smoothstep(.27,.32,narrow))*(.44+.26*sin(122.*angle)+.3*sin(148.*angle+4.421));
   float wear=.57+.29*sin(18.*angle+.37)+.14*cos(41.*angle-1.31);
   float contact=smoothstep(.94,.99,r);
   float falloff=1.-smoothstep(.023,.52,rubberArc);
   float luster=.47+.132*groove+.16*falloff*wear;
   diffuseColor.rgb*=1.19+.087*groove+.44*falloff*(wear-.5);
   diffuseColor.rgb+=vec3(.62,.367,.096)*stripe*border+.139*vec3(.84,.82,.77)*border*label*falloff;
   roughnessFactor=mix(.64+.042*groove,.25+.14*luster,contact);
   roughnessFactor-=.074*falloff*wear;
 `);
}
