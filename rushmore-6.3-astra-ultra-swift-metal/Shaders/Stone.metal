// Granite, in metres. All four channels of the 64^3 noise volume are independent.
// Orient successive octaves differently so even freshly cut planes stay irregular.
inline float3 stoneRotate(float3 q) {
    return float3(dot(q, float3(0.36, -0.80, 0.48)),
                  dot(q, float3(0.48,  0.60, 0.64)),
                  dot(q, float3(-0.8,  0.00, 0.60)));
}

inline float4 stoneNoise(texture3d<float> t, float3 q) {
    constexpr sampler s(coord::normalized, address::repeat, filter::linear);
    return (t.sample(s, q * (1.0 / 64.0), level(0)) - 0.5) * 5.9;
}

// The slope of a random tetrahedral height lattice, in its local frame. Tiny
// broken facets keep sunlit granite angular where smooth noise would look cloudy.
inline float3 stoneFacet(texture3d<float> t, float3 q) {
    constexpr sampler s(coord::normalized, address::repeat, filter::nearest);
    float3 u = fract(q), base = floor(q)+.5;
    float3 rank = step(u.yzx,u);
    float3 a = min(rank,1.-rank.zxy), b = max(rank,1.-rank.zxy);
    float h0 = t.sample(s,base/64.,level(0)).x;
    float h1 = t.sample(s,(base+a)/64.,level(0)).x;
    float h2 = t.sample(s,(base+b)/64.,level(0)).x;
    float h3 = t.sample(s,(base+1.)/64.,level(0)).x;
    return a*(h1-h0)+(b-a)*(h2-h1)+(1.-b)*(h3-h2);
}

struct Stone {
    float3 albedo;
    float3 normal;
    float ao;
    float specular;
};

inline Stone stoneMaterial(float3 p, float3 n, float3 data, float3 eye, texture3d<float> noiseTex) {
    float3 dx = dfdx(p), dy = dfdy(p);
    float pix = sqrt(max(1.e-11, 0.5*(dot(dx,dx) + dot(dy,dy))));
    float cut = saturate(data.x);
    float loose = step(1.5, data.x);
    cut *= 1.0-loose;
    float wild = 1.0-cut;
    float3 q = stoneRotate(p), r = stoneRotate(q);
    float4 region = stoneNoise(noiseTex, q*0.078);
    float4 slab = stoneNoise(noiseTex, r*0.29 + 10. + region.xyz*0.14);
    float4 flake = stoneNoise(noiseTex, q*1.1 + 23. + slab.xyz*0.18);
    float4 plate = stoneNoise(noiseTex, r*3.4 + 48. + flake.xyz*0.21);
    float4 chip = stoneNoise(noiseTex, q*10.6 + 15. + plate.xyz*0.13);
    float4 grit = stoneNoise(noiseTex, r*36.5 + 35. + chip.xyz*0.12);

    // Filter grains as they shrink below a pixel. The largest ones are individual
    // contrasting crystals in the pegmatite, the finest become a diffuse aggregate.
    float4 fade = 1. - smoothstep(float4(.112,.031,.009,.0025), float4(.4,.136,.043,.011),
                                 float4(pix));
    plate *= fade.x;
    chip *= fade.y;
    grit *= fade.z;

    // Two populations of rain stains. Their axes follow gravity even when the
    // direction of crystal growth or the direction of the cutting tool changes.
    float3 runoffP = p + .045*slab.xyz + .016*flake.xyz + .011*plate.xyz;
    float4 runoff = stoneNoise(noiseTex, runoffP*float3(.79,.065,.79) + 14.);
    float4 drip = stoneNoise(noiseTex, runoffP*float3(5.4,.32,5.4) + 45.) * fade.x;
    float wet = smoothstep(-.31,1.9,runoff.x + .62*drip.x + .35*slab.w - .25*flake.w);
    wet *= 1. - .82*abs(n.y);
    float stain = smoothstep(-.2,1.7,.6*slab.y + .65*region.y + .51*runoff.y + .14*drip.y);
    float dark = smoothstep(.0,1.9,region.z + .7*slab.z + .37*flake.z);

    // Joint sets cut through the entire volume. Offset and weather each plane
    // separately. A small displacement at a primary break shears the next set.
    const float3 j0 = float3(.855, -.263, .448);
    const float3 j1 = float3(.113, .861, -.502);
    const float3 j2 = float3(-.749, .326, .579);
    const float3 spacing = float3(9.07,6.68,5.95);
    float3 d = float3(dot(j0,p),dot(j1,p),dot(j2,p)) / spacing + float3(.18,.63,.31);
    float3 band = floor(d);
    float3 h = fract((band + 11.79)*float3(.1277,.1493,.1313));
    float3 shift = fract(h*(h+17.043)*31.549);
    d = (d - band - .25 - .5*shift)*spacing;
    d += (.34*region.wxy + .139*slab.yzx + .061*flake.yzx + .025*plate.yzx +
          .010*chip.yzx + .003*grit.yzx)*float3(1.,.91,.72);
    float3 strength = smoothstep(float3(-1.08),float3(.50),slab.xwy*.64 + region.yxw*.59 +
                                 flake.xwy*.24 + (shift-.5) - cut*.59);
    float slip = smoothstep(-.023,.023,d.x) * (1.-smoothstep(.33,1.64,d.x));
    d.yz += slip * float2(.105,.041) * strength.x;
    float3 width = float3(.052,.028,.014)*mix(1., .152,cut) *
                   clamp(1. + .33*flake.wxy + .23*plate.wxy + .15*chip.wxy, .25, 2.);
    width *= (.12+.88*strength);
    // A plane almost parallel to an exposed face would spread a narrow seam
    // over an entire patch. Keep its footprint close to the actual crack width.
    float3 alignment = abs(float3(dot(n,j0),dot(n,j1),dot(n,j2)));
    width *= 1.-.73*smoothstep(float3(.80),float3(.999),alignment);
    float3 dist = abs(d);
    float3 aa = max(float3(.00035),.49*(abs(float3(dot(j0,dx),dot(j1,dx),dot(j2,dx)))+
                                         abs(float3(dot(j0,dy),dot(j1,dy),dot(j2,dy)))) + pix*.15);
    float3 core = (1.-smoothstep(width-aa,width+aa,dist)) * min(1.,1.75*width/aa);
    float3 edge = saturate(1.-abs(dist - width*1.2)/(width*2.4+aa)) * min(1.,2.*width/aa);
    float3 erode = saturate(1.-dist/(width*7.3+aa));
    float3 weight = strength * float3(1.,.91,.77) * (1.-loose) * (1.-.18*cut);
    weight *= 1.-.58*smoothstep(float3(.89),float3(1.),alignment);
    weight *= mix(float3(.16),float3(1.),smoothstep(float3(-.92),float3(.17),
        slab.zwy + region.yzw*.74 + flake.yzw*.36));
    float fissure = saturate(dot(weight,core));
    float halo = saturate(dot(weight,erode*erode));
    float3 slope = sign(d) * edge * weight;
    float3 grad = (j0*slope.x + j1*slope.y + j2*slope.z)*.89;

    // Irregular concentrations of feldspar and quartz along mineral bands.
    float veinD = dot(float3(.62,.57,-.538),p)+.52*region.w+.25*slab.y+
                  .105*flake.x+.04*plate.z+.017*chip.x+.005*grit.w;
    float vein = abs(fract(veinD*.325+.06)-.5)*(1./.325);
    float whitener = (1.-smoothstep(.023,.127+pix,vein))*smoothstep(-.2,1.5,slab.w+.6*region.x+.53*flake.w);
    whitener *= 1.-smoothstep(.085,.4,pix);

    float3 base = mix(float3(.270,.251,.235), float3(.443,.426,.397),cut);
    base *= 1. + (.09*region.x+.11*slab.x+.093*flake.x+.062*plate.x+
                  .069*chip.x+.096*grit.x)*mix(1.,.49,cut);
    base *= 1.-dark*mix(.24,.10,cut);
    base *= 1.-wet*mix(.41,.125,cut);
    base *= mix(float3(1.),float3(1.071,.916,.718),stain*mix(1.,.53,cut));
    base += float3(.164,.166,.162)*whitener*mix(1.,.52,cut);
    base *= 1.+(.033*plate.y+.041*chip.z+.068*grit.w);
    float ao = (1.-.77*fissure)*(1.-.42*halo);

    // Add a correlated slope at each scale. Using vector noise for the largest
    // spalls avoids differencing almost equal filtered samples at close range.
    float pit = smoothstep(.96,2.06,grit.z+.4*chip.w)*fade.z;
    float3 axis = cross(j0,j1);
    float3 cells = float3(dot(j0,p),dot(j1,p),dot(axis,p))*float3(3.16,2.71,3.87);
    float3 facet = stoneFacet(noiseTex, cells + .36*flake.xyz + .19*plate.zxy + .087*chip.yzx);
    float3 bevel = facet.x*j0 + facet.y*j1*.92 + facet.z*axis;
    grad += (flake.wzx*.044 + plate.yzw*.065 + chip.ywx*.075 + grit.zyw*.073 +
             bevel*.195*(1.-smoothstep(.04,.17,pix))) * mix(1.,.208,cut);
    base *= 1.+dot(facet,float3(.06,.086,.057))*wild*fade.x;
    // On a few of the abandoned cuts the last closely spaced channels
    // survive in the rock, interrupted by coarser spalls and mineral seams.
    float run = p.x + .104*p.y - .12*p.z + .007*chip.x + .022*slab.z;
    float row = fract(run*4.9)-.5;
    float channel = data.z * .66 * (1.-smoothstep(-12.,-9.,p.y))*smoothstep(.13,.91,.52*slab.z+.36*runoff.z+.23*flake.x+.27)
                    * (1.-smoothstep(.037,.118,pix));
    grad += float3(.48,.05,-.061)*sign(row)*channel*(1.-smoothstep(.03,.33,abs(row)));
    ao *= 1.-.32*channel*(1.-smoothstep(.03,.24,abs(row)));
    float specular = mix(.67,.97,cut);
    if (pix < .043) {
        // Slightly misaligned courses from a toothed tool. Long, softer runs
        // survive around the boundary where carving gave way to raw stone.
        float tool = 4.*cut*wild;
        const float3 teethAxis = float3(.944,.328,-.237);
        float2 work = float2(dot(p,teethAxis),.944*p.y-.328*p.x+.107*p.z);
        work += .025*flake.yz+.009*plate.xy+.0012*chip.xw;
        float4 brush = stoneNoise(noiseTex, float3(work*float2(8.8,4.1),q.z*3.1)+17.);
        float stroke = smoothstep(.08,1.24,brush.x+.46*plate.w+.137*grit.z+.34*flake.y);
        float toolFade = (1.-smoothstep(.0041,.0185,pix)) * (.28+.72*smoothstep(.54,.98,data.y));
        float phase = 118.*work.x + .10*grit.y + .61*brush.z;
        float tooth = saturate(.43 + .57*cos(phase));
        float hammer = stroke * tooth * toolFade;
        grad += (.45*cut + .61*tool) * hammer * sin(phase) * teethAxis;
        ao *= 1.-(.175*cut+.22*tool)*hammer*tooth;
        float secondary = smoothstep(.58,1.63,brush.y-.53*plate.w+.16*grit.x+.29*flake.y);
        float phase2 = 111.*work.x - 97.*work.y + 1.24*brush.y + .11*grit.z;
        float tooth2 = saturate(.43+.57*cos(phase2));
        float hammer2 = secondary*tooth2*toolFade;
        grad += (.34*cut+.47*tool) * hammer2 * sin(phase2) * float3(.908,-.362,-.247);
        ao *= 1.-(.14*cut+.18*tool)*hammer2*tooth2;
        float dash = saturate(.41+.59*cos(51.*work.x+.4*brush.w));
        float drill = tool * smoothstep(.14,1.21, .78*flake.z+.63*plate.z) * dash*fade.z;
        grad += .73 * drill * sin(51.*work.x+.4*brush.w) * teethAxis;
        ao *= 1.-.31*drill*dash;
        float4 crystal = stoneNoise(noiseTex,q*133. + 21. + grit.xyz*.17)*fade.w;
        float mica = smoothstep(.78,1.92,crystal.y + .37*grit.x + .31*chip.x)*fade.w;
        float quartz = smoothstep(.16,1.62,crystal.z + .51*grit.y)*fade.w;
        base *= (1.-.57*mica)*(1.+.23*quartz+.072*crystal.w);
        grad += .061*crystal.xzy + grit.zxy*pit*.098;
        specular += 1.25*quartz;
        if (pix < .005) {
            float4 sand = stoneNoise(noiseTex,r*401. + crystal.xyz*.21) * (1.-smoothstep(.0007,.005,pix));
            base *= 1.+.142*sand.y;
            grad += sand.xzw*.072;
        }
    }
    grad -= n*dot(n,grad);
    grad *= rsqrt(1.+.64*dot(grad,grad));
    return Stone{clamp(base,.018,.89),normalize(n-grad),ao*(1.-.27*pit),specular};
}
