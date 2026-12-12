// Pine coverage is analytic in a local frame, shared by both shadow and camera.
// data.x selects ground (3), bark (4), branch (6), shoot (7) or distant tree (8).
inline float pineRand(float i) {
    i = fract(i*.1031);
    i *= i+19.19;
    return fract(i*(i+i));
}
bool forestClip(float3 p, float3 data) {
    float t = data.y, x = abs(data.z);
    float seed = fract(data.x*137.213) + step(0.,data.z)*.223;
    if (data.x >= 8.) {
        float top = t + x*(.091+seed*.06-t*t*.254);
        float row = top * 12.4 + seed;
        float h = pineRand(floor(row)+seed);
        float width = .59 + .51*h;
        float tuft = 1.-abs(fract(row)-.5)*.95;
        float spur = fract((top-x*.2)*53.2 + h);
        float crown = pow(saturate(1.-t),.72)*width*(tuft+.38*spur-.12);
        crown *= smoothstep(.18+.064*seed,.34,t);
        return x > max(.034*(1.-t),crown);
    }
    // Opposite sides of a shoot have independent phyllotaxis. The coarser
    // sprays represent whole boughs, the smaller ones sprigs of long needles.
    float coarse = step(data.x,7.);
    float phi = t - x*(.23+.085*seed);
    float row = phi * (6.2 + 5.*coarse) + seed;
    float h = pineRand(floor(row)+seed);
    float f = abs(fract(row) - .48);
    float a = (1.-max(0.,(t-.62)*1.61))*(.58+h*.42);
    float b = 1.-f*f*(4.17+coarse*.26);
    float needle = abs(fract(phi*49. - x*6.6 + h + seed)-.5);
    float limit = a * (b + .64*needle-.155);
    float stem = .019 * (1.-t);
    return x > max(stem,limit*smoothstep(-.12,.12,phi));
}
inline float4 forestNoise(texture3d<float> tex, float3 p) {
    constexpr sampler smp(coord::normalized,address::repeat,filter::linear);
    return tex.sample(smp,p*(1./64.),level(0.))-.5;
}
float3 forestLight(float3 p, float3 n, float3 data, float3 eye, float3 sun, float visibility, bool front, texture3d<float> noiseTex) {
    float3 warm = float3(1.36,1.02,.68);
    float3 sky = float3(.24,.30,.40);
    if (data.x < 4.) {
        // Understory and exposed, weathered ridges. Individual pines give way
        // to a textured canopy on the most distant Black Hills.
        float4 patch = forestNoise(noiseTex,p*.046);
        float4 fleck = forestNoise(noiseTex,p*.41);
        float4 grit = forestNoise(noiseTex,p*3.51);
        float moss = data.y + patch.x*.34 + fleck.x*.26 + grit.w*.32;
        float woods = smoothstep(.38,.86,moss) * smoothstep(.51,.93,n.y+fleck.y*.21);
        float3 rock = float3(.20,.176,.153) * (1.+fleck.x*.39+grit.z*.48);
        float3 duff = float3(.115,.087,.043) * (1.+patch.z*.43+fleck.y*.36);
        float3 base = mix(rock,duff,smoothstep(.57,.87,n.y+grit.x*.14));
        float mask = max(1.-smoothstep(.52,.77,n.y),saturate(2.*(data.x-3.25)));
        if (mask > 0.01 && length(p.xz)<360.) {
            Stone outcrop = stoneMaterial(p,n,float3(0.,1.,0.),eye,noiseTex);
            base = mix(base,outcrop.albedo*outcrop.ao,mask);
            n = mix(n,outcrop.normal,mask);
        }
        float3 conifer = float3(.035,.057,.034) + patch.z*float3(.018,.021,.013);
        float far = smoothstep(260.,1050.,length(p.xz));
        conifer *= 1.+patch.x*.46+fleck.x*.49+grit.x*.44;
        base = mix(base,conifer,woods*(.51+.49*far));
        n = normalize(n+(.12+woods*.27)*fleck.xyz + .13*grit.xyz);
        float ao = 1.-woods*(.30+.36*smoothstep(95.,183.,length(p.xz)));
        visibility = min(visibility,.12+.88*data.z);
        return base * (sky*(ao*(.22+.66*n.y)) + warm*saturate(dot(n,sun))*visibility*ao);
    }
    if (data.x < 6.) {
        // Long furrows split the ochre and red-brown plates of mature bark.
        float4 v = forestNoise(noiseTex,p*float3(13.,2.3,13.));
        float4 w = forestNoise(noiseTex,p*float3(58.,11.,58.)+v.xyz);
        float plate = smoothstep(.015,.107,abs(v.x+.16*w.y));
        float3 bark = mix(float3(.077,.036,.019),float3(.146,.080,.038),data.z);
        bark *= (1.+v.y*.52+w.x*.39)*(.48+.52*plate);
        n = normalize(n + v.yzw*.26 + w.xyz*.26);
        visibility *= 1.-.54*smoothstep(103.,164.,length(p.xz));
        return bark * (sky*data.y*.71 + warm*visibility*saturate(dot(n,sun)));
    }
    float4 grove = forestNoise(noiseTex,p*.14);
    float4 patch = forestNoise(noiseTex,p*2.67);
    float t = data.y, x = abs(data.z);
    float shade = fract(data.x);
    bool distant = data.x >= 8.;
    float height = distant ? t : shade;
    float tip = distant ? t : saturate(.56*t+.44*x);
    if (distant && x<.027 && t<.24) return float3(.030,.022,.014)*(.42+.58*visibility);
    // Needle clusters catch low light on the outer twigs only. A little
    // forward transmission warms their edges as the camera turns into the sun.
    float3 view = normalize(eye-p);
    float scatter = pow(saturate(dot(-view,sun)),4.);
    float3 color = mix(float3(.025,.049,.039),float3(.073,.092,.033),
                       saturate(.34+grove.y*.88+patch.z*.62+.43*(shade-.5)));
    color *= .78 + .28*tip + .43*grove.z + .48*patch.w;
    n = normalize(n + .94*patch.xyz + .47*grove.xyz);
    float d = saturate(.20+.80*dot(n,sun));
    float ao = .40 + .60*height;
    if (distant) ao *= .49+.47*t;
    float transmission = (.055+.57*scatter)*(.45+tip);
    float3 ambient = sky*(ao*(.35+.36*tip+.21*n.y));
    float3 direct = warm*visibility*(d*ao + transmission);
    return color*(ambient+direct);
}
