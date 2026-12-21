import {grade} from './grade.js';
import * as T from 'three';
import {texture, binary, air, output} from './air.js';
import lands from '../../public/world/lands.bin';
import closeURL from '../../public/world/bluffs.jpg';
import farURL from '../../public/world/county.jpg';
import cragURL from '../../public/world/chert.jpg';
import slabURL from '../../public/world/outcrop.jpg';
import coastURL from '../../public/world/shallows.jpg';
import shadeURL from '../../public/world/understory.jpg';
import islandURL from '../../public/world/island.webp';
import slopeURL from '../../public/world/slopes.jpg';
import waterfrontURL from '../../public/world/marina.webp';
import {vegetation} from './vegetation.js';

export function terrain(scene,shared,waiting){
  let quality=2,groundView=true;
  shared.bathymetry={value:texture(coastURL,waiting,false,1)};
  shared.island={value:texture(islandURL,waiting,false,2)};
  shared.marina={value:texture(waterfrontURL,waiting,false,3)};
  const uniforms={...shared,
    bluff:{value:texture(closeURL,waiting,false,4)},
    region:{value:texture(farURL,waiting,false,2)},
    occlusion:{value:texture(shadeURL,waiting,false,2)},
    slopes:{value:texture(slopeURL,waiting,false,2)},
    crag:{value:texture(cragURL,waiting,true,2)},
    slab:{value:texture(slabURL,waiting,true,2)}};
  const mat=new T.ShaderMaterial({uniforms,
    vertexShader:`
      attribute float sunlit;
      #ifdef STRATA
        attribute vec4 origin;
        attribute vec4 detail;
        attribute vec4 orientation;
        varying vec2 stratum;
      #endif
      varying vec3 groundPosition;
      varying vec3 up;
      varying float openSky;
      void main(){
        groundPosition=position;
        openSky=sunlit;
        up=normal;
        #ifdef STRATA
          vec3 n=orientation.xyz;
          vec3 h=normalize(vec3(n.z+.0001,0.,-n.x));
          vec3 v=cross(n,h);
          float twist=(detail.z-.39)*1.35;
          float s=sin(twist),c=cos(twist);
          vec3 local=position;
          local*=.812+.28*fract(sin(dot(local,vec3(11.72,8.23,2.61))+detail.w*61.)*583.31);
          local.x*=.51+detail.y*.47;
          local.y*=.53+detail.w*.84;
          local.z*=.43+detail.z*.62;
          local.z-=.115;
          local.x+=(.34-detail.y*.46)*local.y;
          local.z+=.157*local.x;
          local.xy=mat2(c,-s,s,c)*local.xy;
          groundPosition=origin.xyz+mat3(h,v,n)*local*origin.w;
          up=n;
          openSky=orientation.w;
          stratum=vec2(position.z,detail.z);
        #endif
        gl_Position=projectionMatrix*viewMatrix*vec4(groundPosition,1.);
      }`,
    fragmentShader:air+`
      uniform sampler2D bluff;
      uniform sampler2D region;
      uniform sampler2D crag;
      uniform sampler2D slab;
      uniform sampler2D occlusion;
      uniform sampler2D island;
      uniform sampler2D slopes;
      uniform sampler2D marina;
      #ifdef STRATA
        varying vec2 stratum;
      #endif
      varying vec3 groundPosition;
      varying vec3 up;
      varying float openSky;
      // The albedo and two tangent-plane derivatives are sampled in each
      // exposed plane. Tilt the strata across both upright faces, avoiding
      // the long stretched pixels of a horizontal map on near-vertical rock.
      vec4 outcrop(vec3 point,vec3 n,vec3 noise){
        vec3 w=n*n;w*=w;
        w/=max(.001,dot(w,vec3(1.)));
        vec3 p=point+noise.gbr*.83;
        float bed=.39*p.x-.28*p.z-.88*p.y;
        vec3 a=texture2D(crag,vec2(p.z+.26*p.y,bed)*.0625).rgb;
        vec3 b=texture2D(slab,p.xz*.079).rgb;
        vec3 c=texture2D(crag,vec2(p.x+.34*p.y,bed)*.059).rgb;
        vec3 d=texture2D(slab,vec2(p.x+.75*p.z,.36*p.z-p.y)*.136).rgb;
        vec3 slopeX=vec3(0.,a.b-.5,.5-a.g);
        vec3 slopeY=vec3(.5-b.g,0.,b.b-.5);
        vec3 slopeZ=vec3(.5-c.g,c.b-.5,0.);
        vec3 slope=w.x*slopeX+w.y*slopeY+w.z*slopeZ;
        slope+=.32*vec3(.5-d.g,d.b-.5,.5-d.g);
        return vec4(slope,dot(vec3(a.r,b.r,c.r),w)*.88+d.r*.31);
      }
      void main(){
        vec2 p=groundPosition.xz;
        vec3 n=normalize(up);
        vec3 face=normalize(cross(dFdx(groundPosition),dFdy(groundPosition)));
        #ifdef STRATA
          n=face;
        #endif
        float d=length(groundPosition-cameraPosition);
        vec2 uv=(p+vec2(9200.,6400.))/15360.;
        vec2 uvClose=(p+vec2(1344.,2816.))/vec2(2688.,4416.);
        vec2 fade=smoothstep(vec2(.41),vec2(.495),abs(uv-.5));
        vec2 overlay=smoothstep(vec2(.427),vec2(.49),abs(uvClose-.5));
        vec3 ortho=texture2D(bluff,uvClose,-.39).rgb;
        vec3 topo=texture2D(region,uv,-.34).rgb;
        vec3 detail=texture2D(front,p*.00077).rgb;
        vec3 base=vec3(.36,.353,.263)*(.65+.69*detail.g);
        base=mix(topo,base,max(fade.x,fade.y));
        base=mix(ortho,base,max(overlay.x,overlay.y));
        vec2 uvRock=(p+vec2(5140.,575.))/512.;
        if(max(abs(uvRock.x-.5),abs(uvRock.y-.5))<.5)
          base=texture2D(island,uvRock).rgb;
        // Preserve the open slips and the lagoon where a low-detail
        // triangle would bridge the waterfront. The quay and bank meshes
        // follow the boundary used to rasterize the alpha mask.
        vec2 uvPort=(p+vec2(4480.,3456.))/vec2(3072.,1536.);
        float urban=max(abs(uvPort.x-.5),abs(uvPort.y-.5));
        if(urban<.499){
          vec4 port=texture2D(marina,uvPort,-.41);
          if(port.a<.4)discard;
          base=mix(base,port.rgb,1.-smoothstep(.41,.498,urban));
        }
        // Match the high-exposure coastal ortho to a warm twilight grade.
        float luma=dot(base,vec3(.244,.67,.086));
        float pavement=smoothstep(.37,.65,luma)*smoothstep(1.8,9.,groundPosition.y);
        base*=1.-pavement*.396;
        vec2 aoPos=(p+vec2(1024.,2400.))/vec2(2048.,4544.);
        float occlude=1.;
        if(max(abs(aoPos.x-.5),abs(aoPos.y-.5))<.499){
          occlude=.409+.591*texture2D(occlusion,aoPos).r;
        }
        float nearLand=(1.-smoothstep(760.,1650.,d))*smoothstep(.362,.5,urban);
        float sun=openSky;
        float wet=smoothstep(-.32,2.55,groundPosition.y);
        #ifndef STRATA
          // Project the measured 3-metre relief back onto both distant
          // coastlines. This keeps the smaller ravines and ridge shadows
          // visible even when the distant geometry has been decimated.
          bool north=p.y> -730.;
          vec2 coord=(p+(north?vec2(1600.,774.):vec2(3456.,4544.)))/vec2(6144.,3072.);
          float margin=max(abs(coord.x-.5),abs(coord.y-.5));
          float weight=(1.-smoothstep(.448,.497,margin))*smoothstep(185.,774.,d)*smoothstep(1.2,9.,groundPosition.y);
          if(weight>.001){
            vec3 profile=texture2D(slopes,coord*vec2(1.,.5)+vec2(0.,north?0.:.5),-.52).rgb;
            vec2 dxz=profile.rg*2.-1.;
            vec3 measured=vec3(dxz.x,sqrt(max(.03,1.-dot(dxz,dxz))),dxz.y);
            n=normalize(mix(n,measured,.817*weight));
            sun=mix(sun,profile.b,.846*weight);
            // Shallow valleys shelter darker stands of brush. At this
            // distance the actual plant cutouts subtend less than a pixel.
            vec3 cover=texture2D(front,vec2(p.x+p.y*.29,p.y-.41*p.x)*.0143).rgb;
            vec3 rock=texture2D(crag,vec2(.74*p.x-.43*p.y,groundPosition.y+.29*p.y)*.00342).rgb;
            float ledge=smoothstep(.06,.34,1.-measured.y);
            float desert=smoothstep(.09,.26,base.r-.55*base.b);
            float patina=.31*cover.g+.36*cover.r+.33*cover.b;
            float shallow=1.-smoothstep(21.,82.,groundPosition.y);
            float mineral=sat(ledge+.23*shallow+.11*desert);
            vec3 cliffStone=mix(vec3(.234,.226,.192),vec3(.528,.401,.318),sat(rock.r*1.88-.31+.26*(cover.g-.5)));
            float extent=north?1.:1.-smoothstep(1640.,2700.,-p.x);
            float edge=extent*weight*smoothstep(660.,1740.,d);
            vec3 tinted=mix(base,cliffStone,min(.79,mineral*.86));
            float grass=smoothstep(.014,.062,base.g-base.b);
            tinted*=1.+(patina-.5)*.68+(rock.r-.429)*.56;
            tinted*=mix(vec3(1.017,.966,.943),vec3(.846,.894,.812),grass*(1.-ledge));
            base=mix(base,tinted,edge);
            n=normalize(n+vec3(rock.g-.5,.28*(cover.r-.5),rock.b-.464)*edge*(.48+.89*ledge));
          }
        #endif
        float cliff=1.-smoothstep(.38,.91,n.y);
        float ground=1.-smoothstep(1.6,5.2,groundPosition.y);
        if(nearLand>.001){
          vec3 noise=texture2D(front,vec2(p.x+p.y*.47,groundPosition.y+p.y*.32)*.013).rgb;
          // The source ortho is strongly oblique here: in plan view the
          // photographed bridge shadow and a strip of foam above the west
          // cliffs would otherwise be projected directly on the cliff top.
          float seam=(1.-smoothstep(51.,78.,abs(p.x-6.)))*(1.-smoothstep(49.,126.,abs(p.y+1763.)));
          seam=max(seam,(1.-smoothstep(27.,48.,abs(p.x)))*(1.-smoothstep(152.,212.,abs(p.y+2072.))));
          base=mix(base,vec3(.352,.327,.253)*(.52+noise.g*.87),seam*.93);
          vec4 rock=outcrop(groundPosition,n,noise);
          float ledge=sat((.88-n.y)*2.66+(.53-noise.b)*1.54+.79*ground);
          float use=max(ledge,.23*cliff)*nearLand;
          #ifdef STRATA
            use=1.;
            occlude=mix(.345,.92,smoothstep(-.48,.65,stratum.x))*(.68+stratum.y*.49);
          #endif
          float microlight=.59+noise.r*.79;
          // The two headlands share a bed of tilted ribbon chert and darker
          // greenstone. Dry grass covers the gentler, warmer upper slopes.
          vec3 stone=mix(vec3(.313,.323,.286),vec3(.525,.387,.284),sat(detail.g*1.63-.46+noise.b*.41));
          stone*=mix(.76,1.1,wet)*microlight;
          stone*=.28+1.26*rock.a;
          base=mix(base*(.76+rock.a*.54)*microlight,stone,use);
          n=normalize(mix(n,face,.42*use)+rock.xyz*(.38+1.4*use));
          // Cast the approach and tower shadow independently from the
          // small moving shadow camera used on the actual roadway.
          float ray=(69.-.000017*(p.y+640.)*(p.y+640.)-groundPosition.y)/sunVector.y;
          vec2 q=p+sunVector.xz*ray;
          float crossing=1.-smoothstep(12.4,18.,abs(q.x));
          float shadow=crossing*step(0.,ray)*step(-2130.,q.y)*step(q.y,700.);
          float legs=1.-smoothstep(4.,12.,abs(abs(p.x-p.y*sunVector.x/sunVector.z)-13.5));
          sun*=1.-.86*max(shadow,legs*step(0.,p.y)*step(-224.,p.x));
        }
        float diffuse=max(0.,dot(n,sunVector))*.95+.05;
        // A little reflected fill from the water reaches the downward
        // faces under the ledges, even in the bridge's own shadow.
        vec3 light=vec3(.422,.502,.625)*max(.17,.42+.58*n.y)+sun*diffuse*vec3(1.845,1.062,.556);
        vec3 color=pow(max(base,vec3(.028)),vec3(2.08))*light;
        color*=mix(.3,1.,wet)*(.88+detail.b*.2)*occlude;
        gl_FragColor=vec4(haze(color,groundPosition),1.);
        ${output}
      }`
  });
  const group=new T.Group();
  group.name='Bay Area • surveyed elevation and orthophotography';
  group.userData.attribution='USDA National Agriculture Imagery Program, NAIP 2022 60cm California, published by California Department of Fish and Wildlife. CC BY 4.0 • https://catalog.data.gov/dataset/naip-2022-60cm-california • https://creativecommons.org/licenses/by/4.0/ • Cropped, reprojected, recolored and combined with USGS elevation.';
  scene.add(group);
  waiting.push(binary(lands).then(buffer=>{
    const view=new DataView(buffer);
    let i=0;
    const uint=()=>{let v=view.getUint32(i,true);i+=4;return v};
    const format=uint(), count=format&255, stride=format>255?5:4;
    for(let k=0;k<count;k++){
      const sector=uint(), n=uint(), nt=uint(), scale=uint();
      const mid=format>=512?uint():0,coarse=format>=512?uint():0;
      const src=new Int16Array(buffer,i,n*stride);
      i+=n*stride*2;
      const positions=new Float32Array(n*3),light=new Uint8Array(n);
      const normal=new Float32Array(n*3);
      for(let v=0;v<n;v++){
        const k=v*stride;
        positions[v*3]=src[k]/scale;
        positions[v*3+1]=src[k+1]*.05;
        positions[v*3+2]=src[k+2]/scale;
        positions[v*3+1]+=grade(positions[v*3],positions[v*3+2]);
        light[v]=src[k+3];
        if(stride>4){
          const u=src[k+4]&255, w=(src[k+4]>>8)&255;
          const a=u/127-1,b=w/127-1,c=1-Math.abs(a)-Math.abs(b);
          const d=1/Math.sqrt(a*a+b*b+c*c);
          normal[v*3]=a*d;normal[v*3+1]=c*d;normal[v*3+2]=b*d;
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(positions,3));
      g.setAttribute('sunlit',new T.BufferAttribute(light,1,true));
      const length=nt+mid+coarse;
      g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,i,length*3),1));i+=length*6;
      if(stride>4)g.setAttribute('normal',new T.BufferAttribute(normal,3));
      else g.computeVertexNormals();
      const m=new T.Mesh(g,mat);
      m.name='Relief '+sector;
      m.matrixAutoUpdate=false;
      if(mid&&coarse){
        g.computeBoundingBox();
        const bounds=g.boundingBox;
        const span=sector===24?1270:sector<8?460:sector<16?1030:3150;
        m.onBeforeRender=(renderer,scene,camera)=>{
          const d=bounds.distanceToPoint(camera.position);
          const coverage=d/(span*Math.min(2.8,Math.abs(camera.projectionMatrix.elements[5])*.56));
          const mirror=camera.userData?.mirror;
          let lod=coverage>1.71?2:coverage>.65?1:0;
          // The cliff silhouette stays fixed during a head turn and only
          // coarsens when the vehicle is out on the open span.
          if(groundView&&camera.position.y>54&&sector<8&&camera.position.z< -60&&camera.position.z> -1380)lod=Math.max(1,lod);
          if(quality===0||mirror)lod=Math.max(mirror?2:1,lod);
          if(lod===2)g.setDrawRange((nt+mid)*3,coarse*3);
          else if(lod===1)g.setDrawRange(nt*3,mid*3);
          else g.setDrawRange(0,nt*3);
        };
      }
      group.add(m);
    }
  }));
  const plants=vegetation(scene,shared,waiting,mat,grade);
  return state=>{
    quality=state.quality??2;
    groundView=state.view==='driver'||state.view==='hood'||state.view==='chase';
    plants(state);
  };
}
