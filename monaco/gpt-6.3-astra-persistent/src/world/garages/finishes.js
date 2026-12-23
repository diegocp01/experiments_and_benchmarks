import * as T from 'three';
import {std} from '../mesh.js';

export function glazing(){
  // The district renderer handles street and moving vehicle reflections
  // for this material. The separate steel mullions stay non-reflective.
  const m=std({side:T.DoubleSide,roughness:.177,metalness:.32,envMapIntensity:.726});
  m.userData.window=true;
  return m;
}

export function pitAsphalt(maps){
  const m=std({map:maps.asphalt,normalMap:maps.normal,normalScale:new T.Vector2(.636,.636),roughness:.834});
  m.customProgramCacheKey=()=>'pit-asphalt';
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      diffuseColor.rgb+=vec3(.014,.015,.016);`);
  };
  return m;
}
