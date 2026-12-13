import * as T from 'three'
import {grainMap} from './common.js'

// Reflect a procedurally generated distant city in the curtain wall. The angle
// varies slightly over each panel to mimic pressure bow in double glazing.
export function curtainWall(sky) {
  return new T.ShaderMaterial({
    uniforms:{ ...sky, noiseMap:{value:grainMap(88)} },
    vertexShader:`
      varying vec3 world, norm, panel;
      varying vec2 vUv;
      void main(){
        vUv=uv;
        panel=instanceColor;
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        world=p.xyz;
        norm=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader:`
      varying vec3 world, norm, panel;
      varying vec2 vUv;
      uniform sampler2D noiseMap;
      uniform float night, amber, clockTime;
      uniform vec3 sunVec;
      float hash(float p){return fract(sin(mod(p,123.456)*137.73)*4318.353);}
      float rect(vec2 p, vec2 r) {
        vec2 e=smoothstep(r,r+.015,abs(p));
        return (1.-e.x)*(1.-e.y);
      }
      void main(){
        vec3 V=normalize(cameraPosition-world);
        vec3 side=vec3(norm.z,0.,-norm.x);
        vec2 uv=vUv;
        vec2 bow=sin((uv-.5)*5.)*(.35+.65*sin(uv.yx*3.14159));
        vec3 N=normalize(norm+side*(bow.x*.004+(panel.r-.5)*.008)
                            +vec3(0.,.005*bow.y+(panel.b-.5)*.012,0.));
        vec3 dir=reflect(-V,N);
        float fres=pow(1.-max(dot(V,norm),0.),3.);
        float u=atan(dir.x,dir.z)/6.2831853;
        float v=dir.y*.76+world.y*.0044+.135;
        vec3 R=normalize(vec3(dir.x,v,dir.z));
        float solar=max(dot(R,sunVec),0.);
        float warm=pow(max(dot(normalize(dir.xz),normalize(sunVec.xz)),0.),4.);
        vec3 horizon=mix(vec3(1.16,1.49,1.59),vec3(2.29,.87,.41),amber*(.46+.54*warm));
        vec3 sky=mix(horizon,vec3(.054,.21,.44),smoothstep(.02,.53,v));
        float cloud=texture2D(noiseMap,vec2(4.1*u+.037*clockTime,1.67*v)).r;
        sky+=smoothstep(.38,.93,cloud)*.86*vec3(1.,.945,.84);
        sky*=.41+.59*pow(.5+.5*dot(normalize(vec2(.39,1.)),normalize(dir.xz)),1.8);
        sky*=.86+.27*warm;
        sky=mix(sky,vec3(.018,.058,.134)*(.5+.55*cloud),night);
        sky+=(1.-night)*vec3(1.,.76,.56)*(pow(solar,19.)*1.48+pow(solar,590.)*18.);
        sky+=(1.-night)*amber*warm*vec3(1.1,.52,.23)*exp(-abs(v)*5.);
        // Layered silhouettes recede toward the vanishing line.
        for(int j=0;j<3;j++) {
          float k=float(j),a=u*(224.-52.*k)+27.*k;
          float b=floor(a);
          float id=hash(b+18.*k);
          float top=.035-.141*k+id*id*.34;
          if(v<top){
            vec2 p=vec2(fract(a)*11.,(v-top)*(88.-19.*k));
            vec2 q=fract(p);
            float window=step(.14,q.x)*step(.21,q.y);
            float lit=step(.76,hash(floor(p.x)+floor(p.y)*14.+id*77.));
            vec3 wall=mix(vec3(.062,.16,.221),vec3(.42,.60,.62),hash(b+2.))*(1.-.21*k);
            wall*=.76+.18*window+.25*step(.28,fract(a));
            sky=mix(wall*(1.-.92*night)+window*lit*night*vec3(.094,.066,.052),sky,.18);
          }
        }
        vec3 reflected=sky*vec3(.44,.69,.82)*(.49+.16*panel.r+.63*fres);
        // A shallow parallax room, with transom, blinds and a luminous ceiling.
        vec2 ray=vec2(dot(V,side),V.y)/max(.24,dot(V,norm));
        vec2 room=uv-ray*vec2(.66,.46);
        float depth=clamp(min(1.,uv.y/(.0001+max(ray.y,0.)*.46)),0.,1.);
        float bay=fract((uv.x+panel.g*3.-ray.x*.7*depth)*.32);
        float roomDivider=smoothstep(.018,.054,min(bay,1.-bay));
        float lamps=rect(vec2(fract(room.x)-.5,room.y-.78),vec2(.27,.046));
        float floorLine=floor(world.y/3.65);
        float occupancy=smoothstep(27.,51.,clockTime);
        float lampsOn=smoothstep(.12,.76,night+amber*.14+panel.b*.2);
        float powered=step(panel.b,.025+occupancy*(.13+.48*lampsOn)+.08*sin(1.9*clockTime+floorLine*3.7));
        float blinds=step(uv.y, .25+.70*panel.r);
        float shade=mix(.74,1.,blinds);
        vec3 lamp=mix(vec3(1.28,.69,.28),vec3(.70,.94,1.),smoothstep(.8,.98,panel.r));
        vec3 interior=lamp*(.15+.51*uv.y+.18*roomDivider+lamps*2.42)*(.29+.94*panel.r*panel.r);
        interior*=.32+.68*depth;
        float desks=step(.48,panel.r)*step(abs(bay-.5),.26)*step(uv.y,.21);
        interior*=1.-.71*desks;
        interior*=.73+.4*smoothstep(.48,.6,uv.y);
        interior*=.73+.42*hash(floorLine);
        if(floorLine<.1)interior*=1.6;
        interior*=mix(1.,.42,step(.65,panel.g)*step(.65,uv.x)*step(uv.y,.39));
        interior*=shade*mix(.71,1.,roomDivider);
        vec3 diffuse=mix(vec3(.004,.010,.013),interior,powered*(.1+.9*lampsOn)*occupancy);
        float spandrel=smoothstep(.02,.054,uv.y)*(1.-smoothstep(.771,.79,uv.y));
        vec3 result=mix(reflected*.44+vec3(.015,.027,.035)*(1.-night*.65),
                        reflected+diffuse*(1.-.55*fres),spandrel);
        result*=.90+.1*smoothstep(.81,.98,uv.y);
        gl_FragColor=vec4(result,1.);
      }
    `
  })
}
