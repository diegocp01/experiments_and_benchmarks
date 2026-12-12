struct Quad { float4 p [[position]]; float2 uv; };
vertex Quad filmVS(uint id [[vertex_id]]) {
    float2 uv = float2(id==2?2.:0.,id==1?2.:0.);
    return {float4(uv*float2(2,-2)+float2(-1,1),0,1),uv};
}
float skyN(float3 p,texture3d<float> tex) {
    constexpr sampler ns(filter::linear,address::repeat);
    return tex.sample(ns,p*(1./64.),level(0)).x-.5;
}
float3 skyLight(float3 d, float3 sun, texture3d<float> tex) {
    float s = saturate(dot(d,sun));
    float h = saturate(d.y);
    float3 c = mix(float3(1.45,.865,.457),float3(.298,.492,.74),1.-exp(-h*10.));
    c = mix(c,float3(.028,.144,.362),smoothstep(.10,.615,h));
    float3 warm = float3(1.0,.58,.265);
    c += warm * (pow(s,5.)*.66+pow(s,90.)*1.27+pow(s,640.)*6.);
    c += float3(10,8.2,5.8)*smoothstep(.99992,.99998,s);
    // Sunlit cirrus in two sheared, receding layers.
    float3 p = float3(d.x*3.6,d.z*7.6,0.32)/max(.045,h+.032);
    p.x += p.y*.26;
    float t = skyN(p*.41,tex);
    p.y += 1.27*t;
    float r = skyN(p+27.8,tex) + .52*skyN(p*1.98,tex) + .28*skyN(p*4.3,tex);
    r += .14*skyN(p*8.24,tex) + .1*skyN(p*17.,tex);
    float a = smoothstep(.052,.62,r+.42*t) * smoothstep(.028,.19,h);
    c = mix(c,float3(1.1,.843,.644)+warm*s*.73,a*.64);
    return c;
}
float3 tonemap(float3 x) {
    x = max(float3(0),x);
    return saturate((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14));
}
fragment float4 filmFS(Quad q [[stage_in]], constant Params &a [[buffer(1)]],
                       texture2d<float> hdr [[texture(0)]],depth2d<float> z [[texture(1)]],texture3d<float> tex [[texture(2)]]) {
    constexpr sampler sm(filter::linear,address::clamp_to_edge);
    constexpr sampler sn(filter::nearest,address::clamp_to_edge);
    float2 nd = q.uv * float2(2,-2) + float2(-1,1);
    float4 w = a.inv * float4(nd,0.,1.);
    float3 d = normalize(w.xyz);
    float depth = z.sample(sn,q.uv);
    float3 c = hdr.sample(sm,q.uv).rgb;
    if(a.info.w>1.2){
        float2 o = .253*a.info.w/a.info.xy;
        c = .25*(hdr.sample(sm,q.uv+o).rgb + hdr.sample(sm,q.uv-o).rgb +
                 hdr.sample(sm,q.uv+float2(o.x,-o.y)).rgb + hdr.sample(sm,q.uv+float2(-o.x,o.y)).rgb);
    }
    float dist = .09/max(depth,1.e-7);
    if(depth==0.) {
        c = skyLight(d,a.sun.xyz,tex);
    } else {
        float intoSun = pow(saturate(dot(a.sun.xyz,d)),4.);
        float3 haze = mix(float3(.425,.506,.621),float3(1.28,.73,.37),intoSun*.87);
        float fog = (dist*.000196 + max(dist-265.,0.)*.00039);
        fog *= mix(1.08,.49,smoothstep(-30.,150.,a.eye.y+dist*d.y));
        c = mix(c,haze,1.-exp(-fog));
    }
    c = tonemap(c*1.165*(1.-.128*dot(nd,nd)));
    float l = dot(c,float3(.24,.65,.11));
    c = mix(float3(l),c,1.086);
    float grain = fract(52.982*fract(dot(q.p.xy,float2(.06711,.005837))))-.5;
    return float4(pow(saturate(c),float3(1./2.24)) + grain*.007,1);
}
