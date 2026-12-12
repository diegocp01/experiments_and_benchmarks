// A botanical "brush" for each bough. Draw the woody rachis, secondaries,
// annual shoots and needle bundles in that order, entirely in memory.
// Channels carry lightness, wood fraction, twig variation and coverage.
export const size = 512, bark = 7, fascicles = 8, speciesTips=6;
export const firstForestLayer = fascicles + speciesTips;

export function random(seed) {
    let s = Math.imul(seed ^ 0x2741ba3, 0x9e3779b1);
    return () => {
        s = (s + 0x6d2b79f5) | 0;
        let a = Math.imul(s ^ (s >>> 15), s | 1);
        a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
        return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
    };
}

const clamp = x => Math.min(Math.max(x, 0), 1);

function spray(layer) {
    const rand = random(4027 + layer * 985);
    const data = new Uint8ClampedArray(size * size * 4);
    const side = layer >= 4;

    // Rasterize a tapered stroke. Step along its longer axis.
    function ink(x,y,x2,y2,w,r,g,b) {
        x = 256+(x-256)*.90; x2 = 256+(x2-256)*.90;
        y *= .966; y2 *= .966;
        let dx = x2 - x, dy = y2 - y;
        const vertical = Math.abs(dy) > Math.abs(dx);
        const dist = Math.max(Math.abs(dx),Math.abs(dy),1);
        let start = vertical ? y : x, end = vertical ? y2 : x2;
        let direction = Math.sign(end - start);
        const steps = Math.round(dist);
        const width = w * Math.hypot(dx,dy) / dist;
        let s = Math.round(start);
        let centre = (vertical ? x : y);
        let step = (vertical ? dx : dy)/dist;
        let thick = width + 0.5;
        let taper = width * (g > 0 ? .38 : .82) / dist;
        for (let i=0;i<=steps;i++,s+=direction,centre+=step,thick-=taper) {
            if (s<1 || s>=size-1) continue;
            const last = Math.min(size-2,Math.floor(centre+thick));
            for(let t=Math.max(1,Math.ceil(centre-thick));t<=last;t++) {
                const j = 4*(vertical ? s * size + t : t * size + s);
                const alpha = Math.min(1,thick-Math.abs(t-centre));
                const old = (1-alpha) * data[j+3]/255;
                const f = alpha / (alpha + old + .00001);
                data[j]   += f * (r-data[j]);
                data[j+1] += f * (g-data[j+1]);
                data[j+2] += f * (b-data[j+2]);
                data[j+3] = (alpha + old)*255;
            }
        }
    }

    const twigs = [], tufts = [];
    function stem(x,y,u,v,w) {
        const k = 50 + 70*rand();
        ink(x,y,u,v,w,k,255,78 + 145*rand());
        if(w>1.5) ink(x+w*.12,y,u+w*.12,v,w*.32,k+50,255,160);
    }
    if(layer>=fascicles) {
        // Short sprays for the tips of individual 3D twigs. A bundle has
        // long needles at its base and tighter, younger growth at the tip.
        const lean=50*(rand()-.5), tint=70+rand()*128;
        const top=343+rand()*43, base=72+rand()*48;
        stem(256,0,256+lean*.35,base,6.9);
        stem(256+lean*.35,base,256+lean,top,4.5);
        const clusters=layer%3===0 ? 2:3;
        for(let j=0;j<clusters;j++) {
            const sign=(layer%2===0?1:-1)*(j===1?-1:1);
            const leader=j===clusters-1;
            const length=leader ? top-base : 123+rand()*68;
            const angle=leader?lean*.006:sign*(.48+rand()*.44);
            const dy=Math.cos(angle)*length, dx=Math.sin(angle)*length;
            const x=256+lean*.35, y=base+(leader?0:rand()*27-11);
            const k=rand()*.28;
            const intensity=.75+rand()*.27;
            const needles=leader?205:124;
            stem(x,y,x+dx,y+dy,leader?4.5:3.6);
            for(let i=0;i<needles;i++){
                const f=.18+rand()*.82;
                const a=angle+(rand()-.5)*(3.61-f*1.68)+k;
                const sy=y+dy*f, sx=x+dx*f;
                const d=(83+rand()*76)*(1-f*.22)*(leader?1:.78);
                let tipX=sx+d*Math.sin(a), tipY=sy+d*Math.cos(a);
                const mx=(sx+tipX)*.5+6*(rand()-.5), my=(sy+tipY)*.5+8*rand();
                const brightness=intensity*(64+rand()*106+67*f);
                const w=1.24+2.15*rand();
                ink(sx,sy,mx,my,w,brightness*.76,0,tint);
                ink(mx,my,tipX,tipY,w*.83,brightness,0,tint+44);
            }
        }
        return data;
    }
    // The offsets leave open gaps between sprays where the trunk shows.
    let rootX=256, rootY=0;
    const branches = side ? 11 : 14;
    const baseW = 7.7;
    const bias = .09 + .15*rand();
    const tip = 443;
    for (let i = 1; i<=branches; i++) {
        let t = i/branches;
        let u = 256 + Math.sin(4.8*t) * 12 + rand()*10-5;
        let v = t * tip;
        stem(rootX,rootY,u,v,baseW*(1.0-.84*t));
        rootX=u; rootY=v;
        if(i===branches) {
            tufts.push([u,v,0,1,48,1]); break;
        }
        if(i===1 && layer%2===0) continue;
        if(i<10 && rand()<.11)continue;
        const sign = (i%2) ? 1 : -1;
        const factor = Math.pow(1-t,.65);
        const spread = 205*(.51+.58*rand())*factor;
        const advance = 155 * factor*(.42+.65*rand());
        let dir = sign;
        if(side && dir<0 && rand()<.56)dir=.3*rand();
        const a = u + dir*spread + (side?bias*spread:0);
        const b = v + advance;
        const mx = (u + a)*.5 - sign * rand()*16, my = .5*(v+b)-rand()*10;
        stem(u,v,mx,my,3.3*(1-.58*t));
        stem(mx,my,a,b,2.4*(1-.58*t));
        const density = .62+.27*rand() + .1*t;
        twigs.push([a,b, a-mx,b-my, density]);
        const forks=3+Math.floor(rand()*3);
        for(let k=0;k<forks;k++){
            const f=k/forks;
            const s = f * 1.5 - .56;
            const px = mx + (s > 0 ? a-mx : mx-u)*s;
            const py = my + (s > 0 ? b-my : my-v)*s;
            const turn=(k%2?-1:1)*(.35+.8*rand());
            const angle=Math.atan2(a-mx,b-my) + turn;
            const len=55*(1-.61*t)*(.45+rand());
            const dx=Math.sin(angle)*len, dy=Math.cos(angle)*len;
            const ex=px+dx, ey=py+dy;
            stem(px,py,ex,ey,1.55-.56*t);
            twigs.push([ex,ey,dx,dy,density*(.6+.47*rand())]);
        }
        if(t>.4 || rand()<.26)
            twigs.push([u,v,9*(rand()-.5),18,.42+.29*rand()]);
    }
    for(const [x,y,dx,dy,val] of twigs) {
        let a = Math.atan2(dx,dy);
        const n = 2+Math.floor(rand()*3);
        const scale = 44 * (.6+.53*rand());
        for(let i=0;i<n;i++){
            let d = a + (i - .5*(n-1)) * (.44+rand()*.48) + rand()*.31;
            let len = scale*(.16+.43*rand());
            let ax=Math.sin(d), ay=Math.cos(d);
            stem(x,y,x+len*ax,y+len*ay,1.11);
            tufts.push([x+len*ax,y+len*ay,ax,ay,scale,val*(.71+.38*rand())]);
        }
    }
    for(const [x,y,dx,dy,len,value] of tufts) {
        const n = 54;
        const tint = 65 + rand()*168;
        const dir = Math.atan2(dx,dy);
        for(let i=0;i<n;i++) {
            let t = i/n, k = (.35-t)*len*.51;
            let x1=x-k*dx,y1=y-k*dy;
            let a=dir + (rand()-.5)*(3.5-1.9*t);
            let d=len*(.25+.61*rand());
            let light = value * (.22+.52*rand() + .4*t);
            ink(x1,y1,x1+d*Math.sin(a),y1+d*Math.cos(a),.94,255*light,0,tint);
        }
    }
    return data;
}

// Long, offset islands of warm bark in a darker network of fissures.
// Periodic on both axes so it can be wrapped around tapering logs.
function barkSkin() {
    const pixels = new Uint8ClampedArray(4 * size * size);
    const r = random(842);
    const nx = 18, ny = 7;
    const sites = Array.from({length: nx*ny}, () => [r(),r(),r()]);
    const noise = Float32Array.from({length:65536}, () => r()-.5);
    function f(x,y,scale) {
        let tx = x/scale, ty=y/scale, ix=tx|0, iy=ty|0;
        let a = tx-ix, b=ty-iy;
        const mask = size/scale-1;
        const ii = ix & mask, jj = (iy & mask)*256;
        const k = (ix+1)&mask, l = ((iy+1)&mask)*256;
        return (noise[ii+jj]*(1-a)+noise[k+jj]*a)*(1-b) + (noise[ii+l]*(1-a)+noise[k+l]*a)*b;
    }
    for(let y=0;y<size;y++) for(let x=0;x<size;x++){
        const grain = f(x,y,2);
        const ridges = f(x,y,8);
        let a = x/size*nx + f(x,y,32)*.29+ridges*.20+grain*.1;
        let b = y/size*ny + f(x,y,16)*.21 + grain*.09;
        let min=10, next=10, variation=.5;
        for(let i=Math.floor(a)-1;i<=Math.floor(a)+1;i++) {
            for(let j=Math.floor(b)-1;j<=Math.floor(b)+1;j++) {
                const s = sites[(nx+i)%nx + ((ny+j)%ny)*nx];
                const dx=a-i-s[0], dy=b-j-s[1];
                const dist = dx*dx+dy*dy;
                if (dist<min) { next=min; min=dist; variation=s[2]; }
                else if(dist<next) next=dist;
            }
        }
        const crease = clamp((Math.sqrt(next)-Math.sqrt(min)) * 8);
        const v = (.41+.52*variation+ridges*.22+grain*.25+r()*.09)*(.24+.76*crease);
        let idx=(x+y*size)*4;
        pixels[idx]=255*v;
        pixels[idx+1]=255;
        pixels[idx+2]=80+110*variation;
        pixels[idx+3]=255;
    }
    return pixels;
}

// Filter only the covered colours. A slight coverage boost lets the finest
// needles survive alpha testing at a distance without a solid outline.
function downsample(src, width,weight) {
    let w=width>>1, dst=new Uint8ClampedArray(w*w*4);
    for (let y=0;y<w;y++) for (let x=0;x<w;x++) {
        let i=(y*w+x)*4;
        let a=(y*width+x)*8, b=a+4, c=a+width*4, d=c+4;
        let aa=src[a+3], ab=src[b+3], ac=src[c+3], ad=src[d+3];
        let total=aa+ab+ac+ad;
        if(total===0) continue;
        for(let k=0;k<3;k++)dst[i+k]=(src[a+k]*aa+src[b+k]*ab+src[c+k]*ac+src[d+k]*ad)/total;
        dst[i+3]=total*weight;
    }
    return dst;
}

// Beyond the nearest ridges, a tree often occupies fewer than 30 pixels.
// Project the actual branch meshes along two orthogonal directions into a
// small pair of cutouts. Keep their material channels for live lighting.
function forestLayer(geometry,mips,sheet) {
    const {vertices:v,indices,groups,variants}=geometry;
    const dest=new Uint8ClampedArray(4*size*size);
    const depth=new Float32Array(128*256);
    for(let i=0;i<8;i++){
        const species=sheet*4+(i>>1);
        if(species>=variants) break;
        const range=groups[2*variants+species];
        depth.fill(-1);
        const col=(i%4)*128, row=(i>>2)*256;
        function project(idx) {
            const k=idx*10, side=i%2;
            return [64+v[k+2*side]*(128/.71), (v[k+1]+.125)*(256/1.19),
                    v[k+2-2*side], v[k+3], v[k+4], v[k+5]];
        }
        for(let j=range.first;j<range.first+range.count;j+=3){
            const a=project(indices[j]),b=project(indices[j+1]),c=project(indices[j+2]);
            const ex=b[0]-a[0],ey=b[1]-a[1],fx=c[0]-a[0],fy=c[1]-a[1];
            const det=ex*fy-fx*ey;
            if(Math.abs(det)<.0001)continue;
            const s=b[3]-a[3],t=b[4]-a[4],u=c[3]-a[3],vDiff=c[4]-a[4];
            const area=Math.abs((s*vDiff-u*t)/det);
            const mip=Math.min(6,Math.max(0,Math.floor(Math.log2(size*Math.sqrt(area)))));
            const pixels=mips[a[5]][mip], w=size>>mip;
            const x0=Math.max(3,Math.floor(Math.min(a[0],b[0],c[0])));
            const x1=Math.min(125,Math.ceil(Math.max(a[0],b[0],c[0])));
            const y0=Math.max(3,Math.floor(Math.min(a[1],b[1],c[1])));
            const y1=Math.min(253,Math.ceil(Math.max(a[1],b[1],c[1])));
            for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
                const dx=x+.5-a[0],dy=y+.5-a[1];
                const m=(fy*dx-fx*dy)/det,n=(ex*dy-ey*dx)/det;
                if(m<0||n<0||m+n>1)continue;
                const z=a[2]*(1-m-n)+b[2]*m+c[2]*n;
                if(z<=depth[y*128+x])continue;
                const tx=Math.floor((a[3]+s*m+u*n)*w)&(w-1);
                const ty=Math.floor((a[4]+t*m+vDiff*n)*w)&(w-1);
                const src=(ty*w+tx)*4;
                if(pixels[src+3]<106)continue;
                depth[y*128+x]=z;
                const k=((y+row)*size+col+x)*4;
                dest[k]=pixels[src]; dest[k+1]=pixels[src+1];
                dest[k+2]=pixels[src+2]; dest[k+3]=255;
            }
        }
    }
    return dest;
}

export function makeFoliage(device,geometry) {
    const layers = firstForestLayer+Math.ceil(geometry.variants/4);
    const materials=[];
    const mips = 7;
    const texture = device.createTexture({
        label:'Ponderosa sprays and bark',
        size:[size,size,layers], format:'rgba8unorm', mipLevelCount:mips,
        usage:GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING
    });
    for(let i=0;i<layers;i++){
        let data = i>=firstForestLayer ? forestLayer(geometry,materials,i-firstForestLayer)
                                       : i===bark ? barkSkin() : spray(i);
        if(i<fascicles)materials[i]=[];
        for(let m=0;m<mips;m++){
            let w = size >> m;
            device.queue.writeTexture({texture,mipLevel:m,origin:[0,0,i]},data,{bytesPerRow:w*4},[w,w,1]);
            if(i<fascicles)materials[i].push(data);
            if(m<mips-1)data = downsample(data,w,i>=fascicles ? .26 : .287);
        }
    }
    return texture;
}
