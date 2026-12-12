vertex Vary landVS(const device Vertex *verts [[buffer(0)]], uint id [[vertex_id]], constant Params &a [[buffer(1)]]) {
    Vertex v = verts[id];
    return {a.vp*float4(v.p,1),v.p,v.n,v.data};
}
vertex Vary sunVS(const device Vertex *verts [[buffer(0)]], uint id [[vertex_id]], constant Params &a [[buffer(1)]]) {
    Vertex v = verts[id];
    return {a.light*float4(v.p,1),v.p,v.n,v.data};
}
fragment void sunFS(Vary v [[stage_in]]) {
    if(v.data.x >= 6 && forestClip(v.p,v.data)) discard_fragment();
}
float lightMap(float3 p, float3 n, constant Params &a, depth2d<float> shadow) {
    constexpr sampler ss(coord::normalized,filter::linear,address::clamp_to_edge,compare_func::greater_equal);
    float3 q = (a.light * float4(p + n*0.035,1)).xyz;
    float edge = max(abs(q.x),abs(q.y));
    if(edge>=1.0 || abs(q.z-0.5)>0.495) return 1;
    float2 st = q.xy*float2(.5,-.5)+.5;
    float s = 0;
    float bias = 0.000064 + 0.000075*(1-abs(dot(n,a.sun.xyz)));
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++)
        s+=shadow.sample_compare(ss,st+float2(i,j)*.000125,q.z+bias);
    return mix(s*(1./9.),1.,smoothstep(.94,1.,edge));
}
fragment half4 landFS(Vary v [[stage_in]], bool front [[front_facing]], constant Params &a [[buffer(1)]],
                      depth2d<float> shadow [[texture(0)]],texture3d<float> noiseTex [[texture(1)]]) {
    if (v.data.x >= 6 && forestClip(v.p,v.data)) discard_fragment();
    if(v.data.x>=4 && distance(a.eye.xyz,v.p)<7.5) {
        float fade = smoothstep(3.,7.5,distance(a.eye.xyz,v.p));
        if(fade<fract(52.982*fract(dot(v.pos.xy,float2(.06711,.005837))))) discard_fragment();
    }
    float3 n = normalize(v.n);
    float3 eye = a.eye.xyz, sun = a.sun.xyz;
    float vis = lightMap(v.p,n,a,shadow);
    if(v.data.x>=3) return half4(half3(forestLight(v.p,n,v.data,eye,sun,vis,front,noiseTex)),1);
    Stone s = stoneMaterial(v.p,n,v.data,eye,noiseTex);
    float3 V = normalize(eye-v.p);
    float3 N = s.normal;
    float diffuse = saturate(dot(N,sun));
    float ao = s.ao*v.data.y;
    float3 sky = mix(float3(.126,.115,.11),float3(.208,.284,.393),saturate(N.y*.65+.48));
    float3 ambient = sky * (ao * (.86+.14*dot(N,V)));
    float3 light = float3(1.59,1.024,.566)*vis;
    float3 H = normalize(V+sun);
    float spec = pow(saturate(dot(H,N)),24.)*.056*s.specular;
    float3 c = s.albedo * (ambient + light*diffuse*mix(.52,1.,ao)) + light*spec*diffuse;
    return half4(half3(c),1);
}
