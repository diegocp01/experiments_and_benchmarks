// Graphics follow local body coordinates rather than projections in the world.
// Each livery has its own graphic language and coordinated trim and helmet.
export const livery = /*glsl*/`
  float carLine(float x,float w) {
    float a=max(.00034,fwidth(x)*.62);
    return 1.-smoothstep(w-a,w+a,abs(x));
  }
  vec3 racingPaint(vec3 base,float slot,vec3 p,vec2 uv){
    float x=abs(p.x),y=p.y,z=p.z,design=carPlace.w;
    vec3 dark=vec3(.006,.01,.018);
    vec3 rgb=base;
    if(slot<30.5){
      // Tapered nose. Keep the number field clear at all viewing angles.
      float width=.074+.153*smoothstep(-2.876,-1.01,z);
      float panel=x/(width+.001);
      float fall=1.-smoothstep(.51,.62,uv.y);
      float end=smoothstep(-2.755,-2.46,z);
      float stripe=panel-.853;
      if(design<.5){
        float cowl=smoothstep(-1.497,-.788,z);
        stripe+=.219*cowl;
        rgb=mix(rgb,dark,smoothstep(.909,.947,panel)*.84*end);
        rgb=mix(rgb,carAccent,carLine(stripe,.049+.038*cowl)*end);
        rgb=mix(rgb,carTrim,carLine(stripe+.088+.038*cowl,.012+.002*cowl)*end);
        rgb=mix(rgb,carAccent,carLine(stripe-.127,.013)*cowl);
      }else if(design<1.5){
        rgb=mix(rgb,carTrim,carLine(stripe,.115)*end);
        rgb=mix(rgb,carAccent,1.-smoothstep(-2.46,-2.17,z+panel*.26));
      }else if(design<2.5){
        rgb=mix(rgb,carAccent,smoothstep(.76,.99,panel-.16*cos(z*5.66))*.98);
        rgb=mix(rgb,carTrim,carLine(stripe+.19,.024));
      }else if(design<3.5){
        rgb=mix(rgb,carAccent,smoothstep(.78,.81,panel));
        rgb=mix(rgb,carTrim,carLine(stripe+.207,.073));
      }else{
        rgb=mix(rgb,carAccent,smoothstep(.639,.661,panel-z*.061)*end);
        rgb=mix(rgb,carTrim,carLine(panel-.479,.027)*end);
      }
      rgb=mix(rgb,dark,(1.-smoothstep(.12,.275,y))*fall*.54);
    }else if(slot<31.5){
      // Follow the sidepod's downwash towards the rear wheels.
      float edge=y+.177*z-.413;
      float shoulder=x+.115*z-.694;
      float taper=smoothstep(-.535,-.28,z);
      float under=1.-smoothstep(-.1,-.045,edge);
      if(design<.5){
        float flash=shoulder+.083*sin(3.31*z-.73);
        rgb=mix(rgb,dark,under*.81);
        rgb=mix(rgb,carAccent,carLine(flash+.196,.021)*smoothstep(.04,.128,edge));
        rgb=mix(rgb,carTrim,carLine(flash+.161,.003)*smoothstep(.04,.128,edge));
      }else if(design<1.5){
        float f=edge-.36*(z-.67)+.03*cos(8.*z);
        rgb=mix(rgb,carAccent,1.-smoothstep(-.03,.008,f));
        rgb=mix(rgb,carTrim,carLine(f-.035,.018));
      }else if(design<2.5){
        rgb=mix(rgb,carAccent,1.-smoothstep(-.084,-.056,edge+.057*sin(z*3.43)));
        rgb=mix(rgb,carTrim,carLine(edge-.129,.019));
      }else if(design<3.5){
        float f=edge+.111*cos(z*3.7);
        rgb=mix(rgb,carAccent,smoothstep(.085,.116,f)*.96);
        rgb=mix(rgb,carTrim,carLine(f-.062,.006));
        rgb=mix(rgb,dark,under*.52);
      }else{
        float f=shoulder+.183*z;
        rgb=mix(rgb,carAccent,1.-smoothstep(.014,.032,f));
        rgb=mix(rgb,carTrim,carLine(f-.053,.016));
      }
      // Leading-edge abrasion and shadow below the radiator lip.
      rgb*=mix(.67,1.,taper+(.98-taper)*smoothstep(.353,.513,y));
    }else if(slot<32.5){
      float ridge=y+.21*z-.71;
      rgb=mix(rgb,dark,.68*(1.-smoothstep(.155,.354,y)));
      rgb=mix(rgb,carTrim,carLine(ridge+.052,.004));
      if(design>1.5)rgb=mix(rgb,carAccent,smoothstep(.012,.031,ridge));
    }else{
      float edge=y+.268*z-.898;
      rgb=mix(rgb,carColor,1.-smoothstep(-.052,-.029,edge));
      rgb=mix(rgb,carTrim,carLine(edge+.026,.006));
      if(design>.5)rgb=mix(rgb,carColor,smoothstep(1.12,1.224,z+.087*cos(y*17.)));
    }
    return rgb;
  }
`;

export const tunnelBounce = /*glsl*/`
  if(carPlace.y>.001){
    vec3 n=inverseTransformDirection(normal,viewMatrix);
    vec3 origin=carBasis*(cameraPosition-carOrigin-inverseTransformDirection(normalize(vViewPosition),viewMatrix)*length(vViewPosition));
    vec3 ray=carBasis*reflect(normalize(inverseTransformDirection(-vViewPosition,viewMatrix)),n);
    float rough=roughnessFactor;
    vec2 hit=origin.xz+ray.xz*((5.26-origin.y)/max(.055,ray.y));
    float side=abs(carPlace.z+hit.x);
    float u=abs(mod(carPlace.x-hit.y+.55,4.)-2.);
    float spread=min(2.9,.038+rough*rough*5.5/max(.35,ray.y));
    float width=exp(-pow(abs(side-3.12)/(.12+spread),2.));
    float strip=1.-smoothstep(1.39-spread*.26,1.49+spread*.39,u);
    vec3 glow=vec3(1.,.754,.488)*carPlace.y;
    float fresnel=.04+.72*pow(1.-max(0.,dot(normal,normalize(vViewPosition))),4.);
    float shine=1.-smoothstep(.43,.86,rough);
    outgoingLight+=shine*glow*width*strip*smoothstep(.08,.22,ray.y)*(.24+fresnel+metalnessFactor*.45)/(1.+spread*3.);
    float bounce=.56+.44*cos((carPlace.x-origin.z)*1.5707963);
    outgoingLight+=glow*(.116+.16*bounce)*diffuseColor.rgb*max(0.,(carBasis*n).y);
  }
`;
