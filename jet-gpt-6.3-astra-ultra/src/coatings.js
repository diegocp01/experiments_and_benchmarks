import {localLight,surroundings} from './reflections.js';
import {sunDir} from './atmosphere.js';
import {turbulence} from './haze.js';
// Local coordinates keep the fine metal finish and combustion source fixed
// to the mesh. The air immediately behind the lips is integrated in exhaust.js.
export function finishes(){
 const reflected=localLight();
 const clock={value:0},bays={value:1},flow={value:turbulence()},sun={value:sunDir};
 function position(s){
   Object.assign(s.uniforms,reflected.uniforms,{airClock:clock,doorState:bays,current:flow,keyLight:sun});
   s.vertexShader='varying vec3 relative;\n'+s.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       relative=position;
   `);
   s.fragmentShader=`
    ${surroundings}
    varying vec3 relative;
    uniform float airClock,doorState;
    uniform highp sampler3D current;
    uniform vec3 keyLight;
    float field(vec3 p){return texture(current,p).r;}
    `+s.fragmentShader;
 }
 function skin(s,hull){
    position(s);
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec3 point=relative;
      float drift=field(point*vec3(.116,.41,.36));
      float hand=field(point*vec3(.58,1.87,1.4));
      float pits=field(point*vec3(1.84,7.,6.2));
      float seam=clamp((.174-diffuseColor.g)*7.,0.,1.);
      float wear=clamp(.44*drift+.32*hand+.24*pits,0.,1.);
      roughnessFactor=clamp(roughnessFactor-.174+.325*wear+.103*seam,.18,.71);
      diffuseColor.rgb*=.774+.36*wear+.068*hand;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 Nw=inverseTransformDirection(normal,viewMatrix);
      vec3 Vw=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      float damp=smoothstep(.27,.93,Nw.y);
      float glint=pow(max(.0,dot(normalize(keyLight+Vw),Nw)),245.);
      float edge=pow(1.-clamp(dot(Nw,Vw),0.,1.),3.26);
      roughnessFactor-=.063*damp;
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=vec3(1.1,.547,.189)*glint*(.35+.47*wear+.35*damp);
      outgoingLight+=vec3(.035,.057,.091)*edge*(.65+.42*wear);
      vec3 grazing=reflect(-Vw,Nw);
      vec3 environment=incident(grazing,1.71+2.94*roughnessFactor);
      float ground=1.-smoothstep(-.15,.23,grazing.y);
      float fresnel=.033+.186*edge;
      float glossy=clamp(.78-.74*roughnessFactor,.1,1.);
      // Sky-only lighting previously treated the underside as open space.
      // The lower hemisphere receives reflected pavement and field light.
      outgoingLight*=1.-ground*(.11+.29*edge);
      outgoingLight+=glossy*fresnel*min(environment,vec3(3.1))*vec3(.95,.97,1.);
      outgoingLight+=.038*ground*min(vec3(.61),environment);
      ${hull?`
       // Recess and edge reveal underneath the animated wheel housings.
       float z=abs(point.z);
       vec2 f=abs(vec2(point.x-5.434,z))-vec2(.893,.233);
       vec2 a=abs(vec2(point.x-.63,z-1.718))-vec2(.927,.271);
       float line=min(max(f.x,f.y),max(a.x,a.y));
       float back=1.-smoothstep(1.76,1.93,point.y);
       float shadow=(1.-smoothstep(-.065,.024,line))*back;
       float lip=(1.-smoothstep(.0,.018,abs(line)))*back;
       outgoingLight*=1.-(.78*doorState+.056)*shadow-.13*lip;
       float soot=(1.-smoothstep(-5.5,-3.5,point.x))*(1.-smoothstep(1.72,2.94,point.y));
       outgoingLight*=1.-soot*(.12+.27*hand);
       float reflect=exp(-pow(abs(point.x+5.87)*.69,2.)-pow(abs(z-1.06)*.91,2.));
       outgoingLight+=vec3(.132,.034,.005)*reflect*(.34+.66*edge);
      `:''}
      #include <opaque_fragment>
    `);
 }
 function fire(s){
   position(s);
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 plane=vec2(relative.y-2.32,relative.z-1.08*sign(relative.z));
     vec3 flow=vec3(plane*vec2(.56,-.71),relative.x*.38);
     float roll=airClock*3.85+.331*sign(relative.z);
     float noise=.57*field(flow+vec3(.147,-.314,7.4)*roll)+
                 .33*field(flow*2.41+vec3(.2,.14,3.7)*roll)+.10*field(flow*7.7+vec3(-.1,0.,roll));
     float r=clamp(length(plane)/.555+.141*(noise-.5),.0,1.19);
     float n=sin(atan(plane.y,plane.x)*19.+.96*noise+6.*relative.x);
     float depth=smoothstep(.02,.397,relative.x+6.85);
     float blaze=(.59+noise*1.2)*(.228+.772*depth);
     blaze*=.91+.16*cos(airClock*165.61+relative.z)+.078*n;
     vec3 col=mix(vec3(7.2,4.01,1.57),vec3(4.79,1.38,.205),smoothstep(.06,.93,r));
     col=mix(col,vec3(3.1,.47,.049),smoothstep(.72,1.1,r));
     col+=vec3(1.38,.85,.62)*pow(max(0.,n),2.)*(.4+.6*noise);
     outgoingLight=col*blaze*(.256+.217*diffuseColor.r+.244*diffuseColor.g);
     #include <opaque_fragment>
   `);
 }
 function glass(s){
    position(s);
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 N=inverseTransformDirection(normal,viewMatrix);
     vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
     float fres=pow(1.-clamp(dot(N,V),0.,1.),2.9);
     vec3 r=reflect(-V,N);
     float sun=max(0.,dot(r,keyLight));
     float rim=exp(-abs(r.y-.099)*15.);
     float film=.5+.5*cos(dot(N,V)*8.8-3.*relative.z);
     vec3 reflected=incident(r,.27);
     float patches=field(relative*vec3(.43,2.5,1.7));
     float polish=.144+.32*fres+.57*rim+.07*(patches-.5);
     // Film tint varies with angle. Keep helmet and dark canopy rails
     // legible through a bright sky reflected in the curved outer pane.
     outgoingLight*=.612;
     outgoingLight+=min(reflected,vec3(5.3))*polish*mix(vec3(.74,.85,1.05),vec3(1.19,.888,.57),film);
     vec3 tint=mix(vec3(.036,.106,.163),vec3(.185,.078,.024),film);
     outgoingLight+=fres*mix(vec3(.57,.345,.093),vec3(.129,.233,.38),film);
     outgoingLight+=tint*(.057+.41*rim+.24*fres);
     outgoingLight+=vec3(4.01,2.03,.78)*pow(sun,314.)+vec3(.7,.36,.12)*pow(sun,56.);
     diffuseColor.a=clamp(.408+.45*fres+.113*rim+.225*pow(sun,66.),.36,.971);
     #include <opaque_fragment>
    `);
 }
 return {skin,fire,glass,capture:reflected.capture,step(t,closure){reflected.update(t);clock.value=t;bays.value=1-closure}};
}
