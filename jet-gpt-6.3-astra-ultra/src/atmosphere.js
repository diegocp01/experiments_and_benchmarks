import {Vector3} from 'three';
// Keep the colour of the intervening air continuous across the meadow,
// individual buildings, the woodland and the much larger mountain mesh.
export const sunDir=new Vector3(-.379,.165,-.925).normalize();
export const aerialGLSL=`
vec3 aerial(vec3 col,vec3 p,vec3 sun){
 vec3 path=p-cameraPosition;
 float len=length(path);
 vec3 ray=path/max(.001,len);
 float peak=max(0.,dot(sun,ray));
 float slope=max(0.,(p.y+cameraPosition.y)*.5);
 float surface=exp(-slope*.0062);
 float air=1.-exp(-max(0.,len-36.)*(.000171+.000414*surface));
 vec3 hue=mix(vec3(.091,.151,.287),vec3(.162,.186,.251),surface*.77);
 float forward=pow(peak,4.);
 hue=mix(hue,vec3(.521,.244,.166),forward*.84);
 hue+=vec3(.489,.197,.066)*pow(peak,27.)*(.7+.3*surface);
 vec3 c=mix(col,hue,air);
 return c+vec3(.026,.022,.016)*surface*smoothstep(150.,1470.,len);
}`;
export function mist(mat,vertexExtra='',fragmentExtra=''){
 mat.fog=false;
 const before=mat.onBeforeCompile;
 mat.onBeforeCompile=function(s,r){
   before.call(this,s,r);
   s.uniforms.rakingSun={value:sunDir};
   s.vertexShader='varying vec3 sceneryPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
    ${vertexExtra}
    #include <project_vertex>
    sceneryPos=(modelMatrix*vec4(transformed,1.)).xyz;
   `);
   s.fragmentShader=`varying vec3 sceneryPos;uniform vec3 rakingSun;\n${aerialGLSL}\n`+s.fragmentShader.replace('#include <fog_fragment>',`
     ${fragmentExtra}
     gl_FragColor.rgb=aerial(gl_FragColor.rgb,sceneryPos,rakingSun);
   `);
 };
 mat.customProgramCacheKey=()=>('atmo'+vertexExtra+fragmentExtra+before.toString());
 return mat;
}
