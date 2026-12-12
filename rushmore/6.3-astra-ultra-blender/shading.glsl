// Interpolated RGB is scene-linear irradiance baked by Cycles.
float n(vec3 p){return texture(cloud,p/128.).r;}
float fb(vec3 p){return n(p)*.5+n(p*2.17)*.25+n(p*4.33)*.14+n(p*9.27)*.071+n(p*19.4)*.039;}
vec3 grade(vec3 c){
 c=max(c,vec3(0.));
 c*=.99+.04*c;
 c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
 return pow(c,vec3(.964));
}
float crack(vec3 p,vec3 v,float freq,float k,float px){
 float a=dot(p,v)*freq+k;
 float r=abs(fract(a)-.5)/freq;
 float width=.015+.042*smoothstep(.47,.71,n(p*.61+vec3(4.)));
 float f=smoothstep(.33,.64,n(p*.14+k));
 return (1.-smoothstep(.0,width+px,r))*width/(width+.38*px)*f;
}
void main(){
#ifdef SKY
 vec3 ray=normalize(pt);
 vec3 c=mix(vec3(1.45,.96,.546),vec3(.061,.152,.307),1.-exp(-7.1*max(ray.z+.023,0.)));
 vec3 pp=ray*vec3(2.6,3.1,3.4)/max(.065,ray.z+.03);
 float clouds=.69*fb(pp+vec3(.5,4.,1.1))+.31*fb(3.71*pp+fb(pp)*1.7);
 c=mix(c,vec3(1.33,1.07,.83),.63*smoothstep(.502,.756,clouds)*smoothstep(.01,.12,ray.z));
 c+=vec3(1,.54,.243)*pow(max(0.,dot(ray,normalize(vec3(-.8,-.59,.45)))),9.)*.83;
#else
 vec3 c=lit.rgb;
 vec3 ray=normalize(pt-eye);
 float dist=length(eye-pt);
#ifdef FOREST
 c*=.96+1.51*n(pt*3.);
#else
 float px=length(fwidth(pt))*.42;
 vec3 p=pt;
 vec3 st=vec3(p.x+.47*p.y-.23*p.z,p.y-.35*p.x,p.z+.22*p.x-.25*p.y);
 float pattern=fb(st*vec3(.31,.28,.109));
 float stripe=fb(st*vec3(.83,1.31,.123));
 float flake=n(st*5.1)*.53+n(st*13.14)*.31+n(st*25.3)*.16;
 float m=fb(st*1.43);
 float varnish=smoothstep(.48,.71,.36*pattern+.64*stripe);
 vec3 q=p+vec3(.39*(m-.5)+.93*(pattern-.5)+.082*(flake-.5));
 float joint=crack(q,vec3(.98,.4,-.22),.201,.1,px)+crack(q,vec3(.25,-.17,1.),.265,.55,px)+crack(q,vec3(.38,.91,-.10),.226,2.1,px);
 float grain=.5+(n(st*72.)*.6+n(st*122.)*.4-.5)*(1.-smoothstep(.004,.025,px));
 float macro=clamp(1.+1.1*(pattern-.5)+.76*(m-.5)+.96*(flake-.5)+.8*(grain-.5),.18,1.74);
 // Courses of individually struck, offset point-tool scars.
 vec3 block=floor(st*vec3(2.,1.,2.));
 float slope=n(block*5.3)-.5;
 vec2 face=vec2(st.x+.27*p.y,p.z+.2*p.x+.09*st.y);
 vec2 uv=vec2(face.x,face.y+n(p*1.41)*.089+(.18+.4*slope)*face.x);
 float row=floor(uv.y*27.);
 float shift=n(vec3(row*3.,.5,7.));
 vec2 t=fract(uv*vec2(13.,27.)+vec2(shift,.38*(n(p*9.)-.5)))-.5;
 float hollow=length(t+vec2(0.,slope*t.x));
 float cut=(smoothstep(.04,.37,hollow)-.76)*(.46-t.y);
 float tool=(cut*.82+.43*(n(p*vec3(17.,13.,81.))-.5))*(1.-smoothstep(.008,.031,px))*smoothstep(.33,.65,m);
 bool polished=lit.a>.5 && lit.a<1.5;
 float polish=polished?.38:1.;
 c*=mix(vec3(.99,1.,1.04),vec3(.385,.281,.225),varnish*polish);
 float fleck=(n(st*48.)-.5)*.53+(n(st*22.)-.5)*.35;
 float edge=fb(st*vec3(.56,.47,1.44)+pattern*.72);
 float bands=abs(.44-edge);
 float seam=1.-smoothstep(.0,.056,bands);
 float rock=mix(1.,.51+.59*edge+.18*seam+.32*stripe+fleck,polish);
 c*=rock;
 macro=mix(1.,macro,polished?.66:1.06);
 // Keep broken planes hard while the carved surfaces retain a softer finish.
 vec3 dpdx=dFdx(pt),dpdy=dFdy(pt);
 vec3 geom=normalize(cross(dpdx,dpdy));
 if(dot(ray,geom)>0.)geom=-geom;
 float raking=dot(geom,normalize(vec3(-.8,-.59,.45)));
 float direct=smoothstep(.10,.57,lit.r);
 float plane=.62+.66*max(0.,raking)+.18*geom.z;
 c*=polished?mix(.96,1.07,max(0.,raking)):mix(.95,plane,.7*direct+.29);
 c*=polished?1.:.81;
 // Variation in the quartz and feldspar grains along split planes.
 float vein=smoothstep(.464,.486,.5-abs(edge-.54));
 c+=.26*vein*c*vec3(1.,.954,.914)*smoothstep(.39,.67,pattern);

 if(lit.a>1.5){
    c*=vec3(.51,.59,.49)*(.23+1.32*stripe);
    c*=mix(vec3(.63,.81,.69),vec3(1.62,1.1,.88),smoothstep(.37,.68,pattern));
 }
 // Rust and lichen collect along flow lines in the uncut stone.
 if(!polished && lit.a<1.5) {
    float flow=fb(p*vec3(1.71,1.85,.231)+vec3(.17*m,.16*m,.04*pattern));
    float patchy=smoothstep(.553,.657,.34*stripe+.36*flow+.21*flake+.09*grain);
    float crust=smoothstep(.597,.686,.42*m+.33*flake+.25*pattern);
    c*=mix(vec3(1.),vec3(.308,.266,.24),patchy);
    c*=mix(vec3(1.),vec3(.49,.56,.351),crust);
    float lines=crack(q,vec3(.21,.16,1.),.857,4.53,px);
    c*=1.-.59*lines;
    c*=.73+.29*smoothstep(.31,.64,.42*pattern+.58*edge);
 }
 c*=vec3(1.02,.978,.97);

 c*=max(.14,macro+tool)*(1.-.79*min(joint,1.));
#endif
 vec3 mist=mix(vec3(.281,.372,.52),vec3(.73,.51,.332),pow(max(0.,dot(ray,normalize(vec3(-.8,-.59,.45)))),3.));
 c=mix(c,mist,1.-exp(-dist*(.000175+.00146*smoothstep(350.,1220.,dist))));
#endif
 fragColor=vec4(grade(c*.834),1.);
}
