// World-space reflection centres. The first ten follow the inhabited
// chambers. The remaining ones follow outdoor light changes at the gate,
// high parapet, market, bridge, fires, battery, pass and rear curtain.
export const stations=[
 ['Council',-4.33,14.46,14.487],
 ['Feast',7.528,14.381,15.188],
 ['Kitchen',-5.691,8.808,12.869],
 ['Smithy',4.079,8.965,16.077],
 ['Stable',10.8,9.3,16.44],
 ['Cells',3.67,3.02,16.23],
 ['Steps',-11.73,17.94,17.332],
 ['Bedroom',-5.312,21.868,-1.667],
 ['Chapel',3.345,22.912,-4.535],
 ['Passage',.369,-4.29,28.89],
 ['Gate',25.669,9.012,13.36],
 ['Tower',27.05,21.448,10.662],
 ['Street',1.19,9.002,5.732],
 ['Bridge',30.152,8.561,20.112],
 ['Burning camp',34.834,4.653,33.317],
 ['Mortars',-40.588,4.92,30.332],
 ['Meadow',-44.036,4.731,8.83],
 ['North slope',-.171,5.01,-38.2]
];
export const probeSize=128,lobes=5;

// Box project nearby walls then convolve between neighbouring microfacet
// roughness levels. The extra texel around the octahedron reflects over
// its fold. This avoids an edge seam as the camera circles the subject.
const centres=stations.map(([,x,y,z])=>'vec3('+[x,y,z].map(a=>a.toFixed(4)).join(',')+')').join(',');
export const reflectionMap=`
// Keep the vertex and fragment passes together within sixteen units.
vec3 reflectionTile(vec2 st,int k){
 ivec2 cell=ivec2(k%4,(k/4)%4);
 vec3 q=vec3((st+vec2(cell))*.25,float(16+k/16));
 return textureLod(relief,q,0.).rgb;
}
uniform float useGlints;
const vec3 stations[${stations.length}]=vec3[](${centres});
vec3 radianceAt(vec3 p,vec3 r,float rough,int id){
 vec3 offset=p-stations[id];
 vec3 box=id<=9?vec3(4.8,2.5,4.6):id==10?vec3(4.2,3.7,3.4):id==11?vec3(5.4,3.7,5.4):vec3(12.,6.,12.);
 offset=clamp(offset,-.881*box,.881*box);
 vec3 reach=(box-sign(r)*offset)/max(abs(r),vec3(.0001));
 float depth=min(reach.x,min(reach.y,reach.z));
 vec3 lookup=r*depth+offset;
 vec2 oct=octWrap(lookup)*(1./192.);
 vec2 uv=(1.+oct*float(${probeSize-2}))/float(${probeSize});
 float level=clamp((rough-.105)/.15,0.,${lobes-1}.0);
 int a=int(floor(level)),base=id*${lobes};
 vec3 c=reflectionTile(uv,base+a);
 vec3 d=reflectionTile(uv,base+min(a+1,${lobes-1}));
 return (exp2(10.*mix(c,d,fract(level)))-1.)*(1./96.);
}
vec3 polished(vec3 p,vec3 r,float rough){
 if(p.y<-.271)return radianceAt(p,r,rough,9);
 if(p.z>9.71&&p.z<19.84&&p.x> -14.34&&p.x<14.17&&p.y<19.71){
  int id=p.x< -9.61?6:p.y<7.38?5:p.y<12.65?(p.x<1.06?2:p.x<7.49?3:4):(p.x<1.06?0:1);
  return radianceAt(p,r,rough,id);
 }
 if(p.y>20.31&&p.y<28.37&&p.x> -7.64&&p.x<7.82&&p.z> -6.48&&p.z<.98)
   return radianceAt(p,r,rough,p.x< -1.268?7:8);
 if(p.y>14.9)return radianceAt(p,r,rough,11);
 vec2 d=p.xz*vec2(.782,1.);
 float outer=length(d);
 if(outer<22.6&&p.y>6.378){
  float k=smoothstep(5.7,10.2,length(p.xz-stations[10].xz));
  return mix(radianceAt(p,r,rough,10),radianceAt(p,r,rough,12),k);
 }
 if(p.y>6.378&&outer<33.6){
  float k=smoothstep(2.71,7.568,length(p.xz-stations[10].xz));
  return mix(radianceAt(p,r,rough,10),radianceAt(p,r,rough,13),k);
 }
 int id=p.z< -20.?17:p.z<17.?16:p.x>0.?14:15;
 return radianceAt(p,r,rough,id);
}
`;

export const addReflections=`
 float finish=0.;
 if(useGlints>.5&&simple<.5&&(metal>.249||mat==43||mat==92||mat==83||mat==84)){
  float local=1.-smoothstep(12.,29.,eyeD);
  if(local>.001){
   bool cornea=mat==43||mat==92;
   float gloss=cornea?.112:mat==47?.129:max(.126,rough*.821);
   vec3 environment=polished(p,R,gloss);
   float flicker=.91+.062*sin(93.*cycle+p.z)+.041*cos(171.*cycle+p.x);
   environment*=mix(1.,flicker,smoothstep(.09,.44,environment.r-environment.b));
   finish=local*(1.-smoothstep(.497,.779,rough));
   vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-viewDot,5.);
   float reflectedStrength=mat==47?1.38:mat==10?.886:mat==9?1.434:1.;
   if(cornea){
    float tear=.117+.26*pow(1.-viewDot,4.);
    light+=min(environment,vec3(.84))*tear*local;
   }else{
    float scale=.627+.373*microAO;
    light+=environment*F*finish*reflectedStrength*scale;
    env*=1.-finish*.441;
   }
  }
 }
`;


// Share the existing relief array on devices with 16 texture units.
// Store sixteen maps per layer. Bilinear reads stay in their tile
// because the filter writes the extra texel around the outer fold.
export function packProbes(maps,target,layer,N,n=probeSize){
 if(N!==4*n||target.length-layer*N*N*4<maps.length||maps.length%(4*n*n))throw Error('Invalid probe layout');
 for(let i=0;i<maps.length/(4*n*n);i++)for(let j=0;j<n;j++){
  const x=(i%4)*n,y=(Math.floor(i/4)%4)*n+j,z=layer+Math.floor(i/16);
  const first=(i*n+j)*4*n;
  target.set(maps.subarray(first,first+4*n),4*(x+N*(y+z*N)));
 }
}
