import * as T from 'three';
import {rng} from './math.js';

function lattice(){
  const random=rng(235756);
  const data=Uint8Array.from({length:64*64*64*4},()=>random()*256);
  const tex=new T.Data3DTexture(data,64,64,64);
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}
export function granite(opt){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{...opt.shadowUniforms,sun:{value:opt.sun},grain:{value:lattice()}},
    vertexShader:`
      attribute vec3 stone;
      varying vec3 P,N,S;
      void main(){P=position;N=normal;S=stone;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
    varying vec3 P,N,S;
    uniform vec3 sun;
    uniform highp sampler3D grain;
    ${opt.haze}
    ${opt.shadow}
    vec4 rockNoise(vec3 p){return texture(grain,p/64.)-.5;}
    // A surface gradient gives a continuous, world-anchored bump across seams.
    vec3 perturb(vec3 n,float h,vec3 dx,vec3 dy) {
      vec3 x=cross(dy,n), y=cross(n,dx);
      float d=dot(dx,x);
      vec3 slope=(x*dFdx(h)+y*dFdy(h))*sign(d)/max(1.e-10,abs(d));
      return normalize(n-slope*inversesqrt(1.+dot(slope,slope)*.49));
    }
    vec3 cut(vec3 plane,vec3 spacing){
      return abs(fract(plane/spacing+.5)-.5)*spacing;
    }
    float nearLine(float d,float width,float px) {
      return (1.-smoothstep(0.,width+px,d))*width/(width+px*.58);
    }
    void main(){
      vec3 dx=dFdx(P),dy=dFdy(P);
      float px=min(length(dx),length(dy));
      vec3 facet=normalize(cross(dx,dy));
      vec3 smoothN=normalize(N)*(gl_FrontFacing?1.:-1.);
      float finish=clamp(S.x,0.,1.);
      float wild=1.-finish;
      vec3 n=normalize(mix(smoothN,facet,.06+.58*wild));
      vec3 p=P;
      vec4 continent=rockNoise(p*.123);
      vec4 body=rockNoise(p*.38+continent.xyz*.53);
      vec4 mass=rockNoise(p*.92+body.zxy*.49);
      vec4 crust=rockNoise(p*2.53);
      vec4 chip=rockNoise(p*6.7+mass.xyz*.72);
      vec4 fleck=rockNoise((p+.23*p.yzx)*17.);
      vec4 grit=rockNoise((p.yzx-.37*p)*42.);
      vec4 crystal=rockNoise((p.zxy+.24*p)*143.);
      vec3 warp=continent.xyz*1.35+body.xyz*.39+mass.wzy*.18+crust.xyz*.078+chip.xyz*.034+fleck.xyz*.015;
      vec3 strike=vec3(dot(p,vec3(.98,-.24,.51)),dot(p,vec3(.21,1.,-.25)),dot(p,vec3(-.66,.41,1.)));
      // Different fracture sets die out at different depths. Changes in
      // mineral composition displace and fragment the joins.
      vec3 interruptions=rockNoise(p*.06+continent.xyz*.13).xyz;
      vec3 planes=strike+warp+wild*(2.33*interruptions+warp*.47);
      planes+=vec3(.097,.08,.095)*sign(mass.xyz)*sqrt(abs(mass.xyz));
      vec3 cracks=cut(planes+vec3(.4,1.,-1.3),vec3(7.7,6.3,9.7));
      vec3 fissure=cut(strike+warp*1.18+body.yww*.54,vec3(2.57,1.86,3.3));
      vec3 breakoff=smoothstep(vec3(-.24),vec3(.17),interruptions+body.yxz*.52+mass.yzx*.22+crust.xzw*.13);
      cracks+=wild*vec3(.45,.88,.54)*breakoff;
      float joint=min(min(cracks.x,cracks.y),cracks.z);
      float thin=min(min(fissure.x,fissure.y),fissure.z);
      float mask=smoothstep(-.24,.21,continent.w+.49*body.x+.27*mass.y);
      float width=.021+.113*wild*(.84+mass.y+body.w+.4*crust.z);
      float split=nearLine(joint,max(.005,width),px)*(.45+.54*mask);
      float seam=nearLine(thin,.007+.046*wild,px)*smoothstep(.027,.32,body.w+.54*mass.z+.23*crust.z);
      float quartz=nearLine(abs(planes.y+.54*strike.x+2.8+body.x*.64+crust.z*.13),.14,px);
      float flake=smoothstep(.074,.33,mass.z+.57*chip.x+crust.z*.82+.34*fleck.y);
      // Faceted spalls by the joints. Short point and tooth chisel furrows on
      // the carved faces run in slightly different directions on each patch.
      vec3 grainDir=p+vec3(.24*p.y+.12*p.z,.08*p.z,.33*p.x);
      float tooth=grainDir.x+.21*p.z+.113*mass.w+.031*crust.w+.008*chip.y;
      float line=abs(fract(tooth*21.)-.5);
      float chisel=(1.-smoothstep(.04,.38,line))*smoothstep(-.12,.25,chip.x+.55*fleck.z);
      chisel*=1.-smoothstep(.009,.031,px);
      float grooves=abs(fract((p.x+.052*p.y+.13*p.z+.008*crust.x)*2.63)-.5);
      float drill=(1.-smoothstep(.019,.148,grooves))*wild*smoothstep(-21.,-14.,p.y)
                *smoothstep(-5.,0.,p.z)*smoothstep(.04,.24,continent.z+.26*mass.y)*smoothstep(.7,.9,n.z);
      vec4 tool=rockNoise(grainDir*vec3(23.,5.4,18.));
      vec4 runoff=rockNoise(vec3(p.x+.08*warp.x,p.y*.125,p.z-.12*warp.z)*1.8);
      vec4 vein=rockNoise(vec3(p.x*.4,p.y*.14,p.z*.4)+warp*.13);
      float stain=smoothstep(-.22,.34,vein.y+runoff.x*.54+crust.z*.27+chip.w*.22);
      float spall=abs(mass.x+.19*body.y)-.22*abs(crust.w);
      float rough=spall*.11+crust.x*.067+chip.y*.02;
      float height=wild*(rough-.12*split-.027*seam+.138*body.z+.014*flake-.037*drill)
        +finish*(.009*mass.x+.005*crust.z+.002*chip.y+.002*tool.w-.0032*chisel-.009*split-.002*seam);
      vec3 etched=perturb(n,height,dx,dy);
      vec3 grainBump=(.118+.12*wild)*grit.xyz+(.043+.23*wild)*fleck.zxy+.198*crystal.yzx;
      vec3 normal=normalize(etched+grainBump-dot(grainBump,n)*n);
      // Quartz, feldspar, small black mica flecks and weathered iron stains.
      float iron=smoothstep(-.18,.24,continent.y*.7+body.z*.46+crust.y*.34+vein.x*.35);
      vec3 granite=mix(vec3(.37,.37,.38),vec3(.478,.409,.37),iron);
      vec3 albedo=mix(granite,vec3(.604,.591,.563),finish*.87);
      float lichen=smoothstep(.12,.54,continent.z+body.w*.45+mass.y*.45+chip.x*.34+normal.y*.11);
      albedo=mix(albedo,vec3(.162,.156,.114),lichen*wild*.87);
      float mica=smoothstep(.23,.46,crystal.y+grit.x*.57+fleck.z*.19);
      float pigment=1.+(.53*continent.x+.41*mass.w+.52*chip.z+.32*crust.x+.22*body.y)*(.53+.58*wild)
                  +.42*fleck.x+.65*grit.x+.83*crystal.x-.69*mica;
      pigment*=1.-(.22+.23*wild)*stain;
      pigment*=(1.-.83*split-.56*seam-.18*chisel-.38*drill+.24*quartz*(.23+wild));
      pigment*=1.+wild*(.28*flake-.18-.34*smoothstep(-.06,.4,runoff.z*.7+vein.w));
      albedo*=max(.07,pigment)*(.99+.39*S.z);
      float vis=sunVisibility(p,n);
      float occl=clamp(S.y,0.,1.);
      vec3 sky=vec3(.148,.191,.263)+normal.y*vec3(.092,.122,.177);
      vec3 bounce=vec3(.111,.071,.044)*(.62-.49*normal.y);
      vec3 ambient=sky*(occl*occl*.64+.36*occl)+bounce*occl;
      float illumination=max(0.,dot(sun,normal));
      illumination*=smoothstep(-.23,.19,dot(n,sun));
      vec3 direct=vec3(1.67,1.084,.582)*vis*illumination*(.62+.38*occl);
      vec3 col=albedo*(ambient+direct);
      gl_FragColor=vec4(haze(col,P),1.);
      #include <colorspace_fragment>
    }`
  })
}
