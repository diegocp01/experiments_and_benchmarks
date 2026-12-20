import * as T from 'three';

// The four independent irradiance and visibility channels are compressed
// separately. Fit all 720 longitudinal slices on WebGL2 implementations
// that expose only 256 samples per axis. Duplicated ends across the six
// bricks preserve trilinear sampling, including the boundaries between seats.
export async function indirect(){
  const r=await fetch('./cabin/cabinLight.bin.gz');
  if(!r.ok)throw new Error('Missing cabin irradiance');
  const field=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const nx=96,ny=60,nz=720,n=nx*ny*nz;
  if(field.length!==n*4)throw new Error('Cabin volume size');
  const target=new Uint8Array(192*180*122*4);
  for(let slab=0;slab<6;slab++){
    const x0=slab%2*nx,y0=Math.floor(slab*.5)*ny;
    for(let z=0;z<122;z++){
      const source=Math.min(nz-1,Math.max(0,slab*120+z-1))*nx*ny;
      for(let y=0;y<ny;y++){
        let out=4*(x0+(y0+y+180*z)*192);
        for(let i=source+y*nx,end=i+nx;i<end;i++){
          target[out++]=field[i];
          target[out++]=field[i+n];
          target[out++]=field[i+n*2];
          target[out++]=field[i+n*3];
        }
      }
    }
  }
  const tex=new T.Data3DTexture(target,192,180,122);
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.format=T.RGBAFormat;tex.type=T.UnsignedByteType;
  tex.unpackAlignment=1;tex.needsUpdate=true;
  return {value:tex};
}

export const indirectGLSL=`
 {
  vec3 atGrid=clamp((cabinP+cabinN*.044+vec3(1.92,.60,13.44))/.04,vec3(.501),vec3(95.499,59.499,719.499));
  float slab=floor(atGrid.z/120.);
  vec3 patchGrid=(atGrid+vec3(mod(slab,2.)*96.,floor(slab*.5)*60.,1.-120.*slab))/vec3(192.,180.,122.);
  vec4 probe=texture(cabinVolume,patchGrid);
  probe*=probe;
  float escape=smoothstep(.092,.838,probe.a);
  float openness=.21+.79*escape;
  float litSky=sqrt(probe.r)*(.76+.24*cabinN.y);
  float windowGlow=sqrt(probe.g)*(.77-.23*cabinN.x);
  // The nearest passenger and the observer intercept the light from a
  // window. Estimate the fraction still visible from each diffuse point
  // before applying the much narrower direct-light shadow map.
  vec3 viewerCentre=cabView[3].xyz+.087*cabView[2].xyz-vec3(.0,.012,.0);
  vec3 delta=viewerCentre-cabinP;
  float intercept=clamp(dot(delta,port)/max(.001,dot(port,port)),.0,1.);
  float breadth=.109+intercept*.181;
  float chord=length((delta-port*intercept)*vec3(1.,.77,1.));
  float observer=(1.-smoothstep(.019,breadth,chord))*smoothstep(.062,.21,intercept);
  float caught=observer*(1.-smoothstep(1.36,2.64,length(port)));
  windowGlow*=1.-caught*.74;
  float strips=sqrt(probe.b)*(.613+.387*max(.0,cabinN.y));
  vec3 indirect=vec3(.62,.79,1.)*(.23+litSky*1.7)+vec3(1.,.598,.286)*windowGlow*1.084;
  indirect+=vec3(1.,.655,.393)*(.126+.697*strips);
  vec3 balance=indirect*mix(.354,1.,openness);
  balance*=vec3(1.)-vec3(.473,.406,.329)*caught;
  vec3 coveRadiance=vec3(1.,.548,.237)*strips*strips;
  vec3 windowRadiance=vec3(1.,.589,.292)*probe.g+vec3(.483,.699,1.)*probe.r;
  vec3 extra=coveRadiance*.224+windowRadiance*.216;
  float softGloss=1.-roughnessFactor;
  // A broad reflected patch follows the lower acrylic reveal as the
  // head turns. The windows above the opposite aisle are cooler.
  float reach=(1.864-sign(localR.x)*cabinP.x)/max(.022,abs(localR.x));
  vec2 panelPosition=cabinP.yz+localR.yz*reach;
  vec2 inPanel=vec2(panelPosition.x-.65,mod(panelPosition.y+6.4+.3205,.641)-.3205);
  float width=.058+.253*roughnessFactor*max(.067,reach);
  float panegloss=1.-smoothstep(-width,width,length(inPanel*vec2(.79,1.))-.151);
  panegloss*=smoothstep(.01,.19,reach)*(1.-smoothstep(.51,3.8,reach));
  vec3 reflectedWindow=mix(vec3(1.,.613,.278),vec3(.376,.617,.962),step(.0,localR.x));
  float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
  float fresnel=(.021+.12*grazing)*(.231+1.58*softGloss*softGloss);
  vec3 sheenLight=reflectedWindow*fresnel*panegloss*(.635+1.54*litSky);
  reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*balance+diffuseColor.rgb*extra*openness;
  reflectedLight.indirectSpecular=reflectedLight.indirectSpecular*min(1.18,openness*(.49+litSky*1.48))+sheenLight*openness;
 }
`;
