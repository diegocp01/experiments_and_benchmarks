import {M} from './mesh.js';
import {TAU,sin,cos,unit} from './math.js';

// Metres in the rider's forearm and the horse's head respectively.
// Mirror X on the left. These are also the two meshes' attachment points.
export const reinGrip=[-.018,-.346,-.043];
export const reinBit=[.097,-.279,.317];
export const reinLength=.946,reinSteps=28;

// A rounded belt, in cross-section. The two narrower faces are burnished
// edges. Store the station itself, not a weight inferred from a vertex's
// Z coordinate: the whole final ring must arrive at the moving bit.
export function rein(g,side,coarse=false){
 const n=coarse?6:12,steps=coarse?12:reinSteps;
 g.room((n+1)*(steps+1));
 for(let i=0;i<=steps;i++)for(let j=0;j<=n;j++){
  const t=i/steps,a=TAU*j/n,c=cos(a),s=sin(a);
  const x=Math.sign(c)*Math.pow(Math.abs(c),.57),y=Math.sign(s)*Math.pow(Math.abs(s),.57);
  const N=unit([x*x*x/.0032,y*y*y/.009,0]);
  const k=g.vertex([side*.149+.0032*x,.508+.009*y,.413+.713*t],N,[j/n,t],
    Math.abs(y)>.89?0x79482c:0x47291c,M.rein);
  if(i&&j){
   const h=k-n-2;
   g.indices.push(h,h+1,k,h,k,k-1);
  }
 }
}
const location=xyz=>'vec4(side*'+xyz.join(',')+',1.)';
export const bendRein=`
  if(fabric==36){
   float side=sign(p.x),t=uv.y;
   int hand=side>0.?6:5;
   vec3 palm=${location(reinGrip)}*pose(id+1,hand);
   vec3 buckle=${location(reinBit)}*pose(id,2);
   vec3 chord=buckle-palm;
   float d=max(.001,length(chord));
   vec3 axis=chord/d;
   vec3 right=vec4(1.,0.,0.,0.)*b;
   // Invert the arc-length series for a half sine. The two ends keep
   // their exact position while the excess leather sags over the neck.
   float slack=max(.0,${reinLength}/d-1.);
   float h=.63661977*d*sqrt(slack*max(0.,1.+slack*(.75-.125*slack)));
   float drop=.293+3.173*slack;
   vec3 sway=side*right-vec3(0.,drop,0.);
   vec3 arc=h*normalize(sway-dot(axis,sway)*axis);
   float phi=3.14159265*t;
   vec3 tangent=normalize(chord+3.14159265*cos(phi)*arc);
   vec3 up=normalize(cross(tangent,right));
   vec3 outwards=cross(up,tangent);
   vec2 offset=p.xy-vec2(side*.149,.508);
   p=mix(palm,buckle,t)+arc*sin(phi)+outwards*offset.x+up*offset.y;
   // The main vertex stage multiplies the stored normal by this frame.
   for(int k=0;k<3;k++)b[k]=vec4(outwards[k],up[k],tangent[k],0.);
  }`;

