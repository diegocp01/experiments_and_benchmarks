import {makeFoliage, random} from './pine-foliage.js';
import {makePineGeometry, variants, levels} from './pine-shapes.js';

const shader = /* wgsl */`
@group(1) @binding(0) var foliage: texture_2d_array<f32>;
@group(1) @binding(1) var pineFilter: sampler;
struct PinePoint {
    @builtin(position) clip:vec4f,
    @location(0) p:vec3f,
    @location(1) tex:vec2f,
    @location(2) @interpolate(flat) layer:i32,
    @location(3) normalAO:vec4f,
    @location(4) ecotype:vec3f,
}
@vertex fn pineVert(@location(0) p:vec3f, @location(1) tex:vec3f, @location(2) n:vec4f,
                    @location(3) base:vec4f, @location(4) turn:vec4f) -> PinePoint {
    let orient=mat2x2f(turn.xy,vec2f(-turn.y,turn.x));
    let xz=orient*p.xz*turn.z;
    let axis=orient*n.xz;
    let position=base.xyz+vec3f(xz.x,p.y,xz.y)*base.w;
    var v:PinePoint;
    v.p=position;
    v.clip=u.vp*vec4f(position,1.);
    v.tex=tex.xy;
    v.layer=i32(tex.z);
    v.normalAO=vec4f(axis.x,n.y,axis.y,n.w);
    v.ecotype=vec3f(turn.w,p.y,turn.z);
    return v;
}
@fragment fn pineShade(v:PinePoint)->@location(0) vec4f {
    let a=textureSample(foliage,pineFilter,v.tex,v.layer);
    let sight=v.p-u.eye.xyz;
    let dist=length(sight);
    if(a.w<.415 || dist<.45){discard;}
    let n=normalize(v.normalAO.xyz);
    let sun=u.sun.xyz;
    let light=clamp(v.normalAO.w,.05,1.);
    let wood=a.g;
    let warmth=clamp(.61*v.ecotype.x + .7*a.b - .16,0.,1.);
    let tint=mix(vec3f(.065,.117,.092),vec3f(.16,.18,.069),warmth);
    let pigment=mix(tint,vec3f(.20,.11,.06),wood);
    let value=.18+1.37*a.r;
    let altitude=clamp(v.ecotype.y,0.,1.);
    let skyAccess=light*(.58+.42*altitude);
    let ambient=vec3f(.178,.225,.279)*(.18+.82*skyAccess);
    let diffuse=clamp((dot(sun,n)+.23)/1.23,0.,1.);
    let back=pow(max(0.,dot(sight/dist,sun)),4.)*(1.-wood);
    let transmission=back*(.15+.58*(1.-a.a)+.25*a.r);
    let direct=vec3f(1.24,1.03,.68)*(diffuse+transmission);
    // Beyond the shadow volume, approximate self-shadowing by crown depth.
    let edge=max(abs(v.p.x),abs(v.p.z));
    let outside=smoothstep(65.,132.,edge);
    let visibility=shadowAt(v.p,n)*mix(1.,skyAccess*altitude,outside);
    let color=(ambient+direct*visibility*light)*pigment*value*mix(.36,1.,smoothstep(21.,85.,dist));
    return vec4f(atmosphere(v.p,color),1.);
}
@fragment fn pineShadow(v:PinePoint){
    let a=textureSample(foliage,pineFilter,v.tex,v.layer);
    if(a.a<.45){discard;}
}
`;

// Culling in homogeneous clip space. Expand each plane by the support of
// a vertical cylinder enclosing the tree, including the bent leader.
function frustum(m){
    const planes=[];
    for(const i of [0,1,2]) for(const s of [-1,1]){
        const a=m[3]+s*m[i], b=m[7]+s*m[i+4], c=m[11]+s*m[i+8], d=m[15]+s*m[i+12];
        planes.push(a,b,c,d,.45*Math.hypot(a,c)+Math.abs(b)*.61);
    }
    return planes;
}

export function createPines(device,layout,common,trees){
    const geo=makePineGeometry();
    const groups=geo.groups;
    const tex=makeFoliage(device,geo);
    const sampler=device.createSampler({
        minFilter:'linear',magFilter:'linear',mipmapFilter:'linear',
        addressModeU:'repeat',addressModeV:'repeat',maxAnisotropy:2
    });
    const F=GPUShaderStage.FRAGMENT;
    const foliageLayout=device.createBindGroupLayout({entries:[
        {binding:0,visibility:F,texture:{viewDimension:'2d-array'}},
        {binding:1,visibility:F,sampler:{}}
    ]});
    const group=device.createBindGroup({layout:foliageLayout,entries:[
        {binding:0,resource:tex.createView({dimension:'2d-array'})},
        {binding:1,resource:sampler}
    ]});
    const pineLayout=device.createPipelineLayout({bindGroupLayouts:[layout,foliageLayout]});
    const module=device.createShaderModule({label:'Ponderosa pines',code:common+shader});
    const buffers=[{arrayStride:40,attributes:[
        {shaderLocation:0,offset:0,format:'float32x3'},
        {shaderLocation:1,offset:12,format:'float32x3'},
        {shaderLocation:2,offset:24,format:'float32x4'}
    ]},{arrayStride:32,stepMode:'instance',attributes:[
        {shaderLocation:3,offset:0,format:'float32x4'},
        {shaderLocation:4,offset:16,format:'float32x4'}
    ]}];
    function pipeline(shadow) {
        return device.createRenderPipeline({
            layout:pineLayout,
            vertex:{module,entryPoint:'pineVert',buffers},
            fragment:{module,entryPoint:shadow?'pineShadow':'pineShade',
                      targets:shadow?[]:[{format:'rgba16float'}]},
            depthStencil:{format:'depth32float',depthWriteEnabled:true,depthCompare:'less'}
        });
    }
    const main=pipeline(false), light=pipeline(true);

    function upload(array,usage){
        const b=device.createBuffer({size:array.byteLength,usage,mappedAtCreation:true});
        new array.constructor(b.getMappedRange()).set(array);
        b.unmap();
        return b;
    }
    const vertex=upload(geo.vertices,GPUBufferUsage.VERTEX);
    const index=upload(geo.indices,GPUBufferUsage.INDEX);
    const count=trees.length;
    const data=new Float32Array(count*8);
    const species=new Uint8Array(count);
    for(let i=0;i<count;i++){
        let {x,y,z,h,seed}=trees[i], rand=random(seed??i);
        let a=rand()*Math.PI*2;
        data.set([x,y,z,h,Math.cos(a),Math.sin(a),.87+.29*rand(),rand()],8*i);
        species[i]=Math.floor(variants*rand());
    }
    const packed=new Float32Array(data.length);
    const instance=device.createBuffer({
        size:Math.max(32,packed.byteLength),usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST
    });
    const first=new Int32Array(variants*levels),next=new Int32Array(count);

    function draw(pass,bindGroup,eye,shadow=false,vp){
        const planes=vp?frustum(vp):[];
        // A telephoto view can include thousands of faraway trees in the
        // continuation of its frustum behind the stone. Cap needle detail
        // by physical distance as well as the apparent size of the tree.
        const zoom=vp&&!shadow?Math.min(3.4,Math.max(.82,Math.hypot(vp[1],vp[5],vp[9])*.335)):1;
        first.fill(-1);
        scan: for(let i=0;i<count;i++){
            const o=i*8, h=data[o+3], x=data[o], y=data[o+1]+.48*h, z=data[o+2];
            if(shadow && x*x+z*z>40000)continue;
            for(let j=0;j<planes.length;j+=5){
                if(planes[j]*x+planes[j+1]*y+planes[j+2]*z+planes[j+3]+h*planes[j+4]<0) continue scan;
            }
            const rx=x-eye[0], ry=y-eye[1], rz=z-eye[2];
            const dist2=rx*rx+ry*ry+rz*rz;
            const d2=dist2/(h*h*zoom*zoom);
            // Hold the crowns in the opening composition at a fixed detail
            // level so the near silhouettes don't change on the way out.
            const foreground=x*x+z*z<12100 && y+.52*h>-28;
            const level=foreground ? 0 : shadow ? (x*x+z*z<11800?1:2) :
                d2<7.84?0:d2<74?1:d2<360?2:
                (d2<1024 || ry*ry>.42*dist2)?3:4;
            const bucket=variants*level+species[i];
            next[i]=first[bucket]; first[bucket]=i;
        }

        pass.setPipeline(shadow?light:main);
        pass.setBindGroup(0,bindGroup);
        pass.setBindGroup(1,group);
        pass.setVertexBuffer(0,vertex);
        pass.setVertexBuffer(1,instance);
        pass.setIndexBuffer(index,'uint32');
        let n=0;
        for(let k=0;k<first.length;k++){
            const base=n;
            for(let i=first[k];i!==-1;i=next[i]){
                const p=i*8;
                for(let j=0;j<8;j++)packed[n*8+j]=data[p+j];
                n++;
            }
            const g=groups[k];
            if(n>base)pass.drawIndexed(g.count,n-base,g.first,0,base);
        }
        if(n)device.queue.writeBuffer(instance,0,packed,0,n*8);
    }
    return {draw};
}
