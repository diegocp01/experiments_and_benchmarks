import {random, bark, fascicles, speciesTips, firstForestLayer} from './pine-foliage.js';
import {sin, cos, PI, unit, sub, cross, add, dot, mix} from './math.js';

const tau = 2*PI;
export const variants = 10;
export const levels = 5;

// One growth history per variant, shared by all geometric resolutions.
function grow(species) {
    const r = random(6993 + species*73);
    const bare = [.32,.17,.22,.34,.39,.26,.255,.365,.30,.21][species];
    const girth = .0102+.0045*r();
    const spread = .164+.073*r();
    const bend = .045*(r()-.5), lean = .046*(r()-.5);
    function centre(t){
        return [lean*t+.008*t*sin(7.5*t+species)+.003*t*t*sin(36*t+species),
                t,bend*t+.005*t*sin(12*t+species)+.002*t*t*cos(42*t+species)];
    }
    const whorls = 17+Math.floor(7*r());
    const taper = .54+r()*.34;
    const weather=random(34801+species);
    const mature=weather(), wind=.55*weather()-.25;
    const asymmetry=t=>Math.cos(14*t+species)*.13+wind;
    const branches=[];
    let angle = 0;
    for(let j=0; j<=whorls; j++){
        const t = j/whorls, y = mix(bare,.944,t) + (.024*r()-.012);
        const count = 3+Math.floor(r()*4);
        angle += 2.4 + .71*r();
        const envelope = (.24+.76*Math.pow(1-t,taper)) * (1+.62*mature*t);
        const len = spread * envelope * (.76+.37*r());
        const rise = -.12 + t*(.43-.21*mature) + (r()-.5)*.39;
        for(let i=0;i<count;i++){
            if(i>1 && j>0 && r()<.13) continue;
            let a = angle + tau*(i+r()*.61)/count;
            const height = y+(r()-.5)*(.037-t*.021);
            const length = len*(.68+.51*r())*(r()<.1?.63:1)*(1+cos(a)*asymmetry(t));
            const slope = Math.min((.98-height)/length, rise + .57*(r()-.5));
            let branch = {
                p:centre(height), a, length, slope, height, t, j, i,
                curve:r()*.27-.135,
                sag:.045+.083*r(),
                radius:girth*(.16+.103*r())*(.4+.6*envelope),
                above:Math.floor(4*r()), side:4+Math.floor(3*r()),
                color:.80+.27*r(),
                twist:(r()-.5)*1.64, width:.58+.39*r(),
                extra:r()
            };
            branches.push(branch);
        }
    }
    const stubs = [];
    for(let i=0;i<24;i++){
        const t=bare*(.08+.96*r()), p=centre(t);
        const a=6.28*r(), length=.018+.051*r()**3;
        let q=add(p,[cos(a),-.51+r()*.81,sin(a)],length);
        stubs.push([p,q,girth*(.12+.21*r())]);
    }
    return {species,girth,centre,branches,stubs};
}

export function makePineGeometry() {
    const verts=[], indices=[], groups=[];
    const vert=(p,u,v,layer,n,ao)=>{
        const i=verts.length/10;
        verts.push(...p,u,v,layer,...n,ao);
        return i;
    };
    function bridge(a,b,c,d){indices.push(a,b,c,c,b,d)}

    function wood(points,radii,sides,light,scale=1) {
        const tangent=unit(sub(points.at(-1),points[0]));
        const across = unit(cross(tangent,Math.abs(tangent[2])<.95?[0,0,1]:[1,0,0]));
        const along = unit(cross(tangent,across));
        let dist=0;
        for(let j=0;j<points.length;j++){
            if(j)dist+=Math.sqrt(dot(sub(points[j],points[j-1]),sub(points[j],points[j-1])));
            const ring = points[j];
            let ao=light * (.6+.4*Math.max(0,ring[1]));
            for(let i=0;i<=sides;i++){
                let a=tau*i/sides;
                let n=across.map((v,k)=>v*cos(a)+along[k]*sin(a));
                let radius=radii[j]*(1+(.09*sin(3*a+ring[1]*7)+.045*cos(5*a-ring[1]*16)));
                const k=vert(add(ring,n,radius),i/sides,dist*scale,bark,n,ao);
                if(i && j)bridge(k-sides-2,k-sides-1,k-1,k);
            }
        }
    }

    function build(tree,level) {
        if(level===4){
            // Fixed in the world, so traversing the horizon never causes
            // individual trees to turn towards the camera.
            for(let side=0;side<2;side++){
                const id=tree.species*2+side, k=verts.length/10;
                for(let j of [0,1])for(let sign of [-1,1]) {
                    const t=j*1.19-.125;
                    const axis=side?[0,0,sign]:[sign,0,0];
                    vert(add([0,t,0],axis,.372),((id%4)+.5+.5*sign)/4,(((id>>2)%2)+j)/2,
                         firstForestLayer+(id>>3),unit(add(axis,[0,1,0],.35+.58*j)),.31+.72*j);
                }
                bridge(k,k+1,k+2,k+3);
            }
            return;
        }
        const {girth, centre, branches, stubs}=tree;
        const r=random(309111+tree.species);
        const rings = [
            [-.077,0,.024,.072,.14,.24,.37,.5,.61,.68,.75,.81,.865,.92,.953,.973],
            [-.077,0,.12,.39,.65,.84,.964],
            [-.077,.14,.55,.948],
            [-.077,.48,.943]
        ][level];
        const radius = t=>girth*((1-t)**.96+.032+.56*Math.exp(-Math.max(0,t)*42));
        wood(rings.map(centre),rings.map(radius),[10,5,3,3][level],.85,9.3);
        function attachment(h) {
            let i=1;
            while(i<rings.length-1 && rings[i]<h) i++;
            const a=centre(rings[i-1]), b=centre(rings[i]);
            return add(a,sub(b,a),(h-a[1])/(b[1]-a[1]));
        }
        if(level===0) for(const [p,q,radius] of stubs){
            const mid=add(p,sub(q,p),.61);
            mid[1]-=.004;
            wood([p,mid,q],[radius,radius*.7,.00071],4,.68,25);
            if(dot(sub(q,p),sub(q,p))>.0018){
                const twig=add(mid,[p[2]-q[2],q[1]-p[1]+.01,q[0]-p[0]],.22);
                wood([mid,twig],[radius*.46,.0004],3,.62,25);
            }
        }

        function shoot(p,axis,len,ao) {
            const up=unit(axis), right=unit(cross(up,Math.abs(up[2])<.9?[0,0,1]:[1,0,0]));
            const side=cross(up,right);
            const a=r()*tau, width=len*(.44+.22*r());
            const wing=add(right.map(x=>x*cos(a)),side,sin(a));
            const norm=unit(add(up,[0,1,0],.22));
            const tip=add(p,up,len);
            const k=verts.length/10, layer=fascicles+Math.floor(r()*speciesTips);
            for(const q of [p,tip])for(let sign of [-1,1]){
                vert(add(q,wing,sign*width),.5+.5*sign,q===p?0:1,layer,
                     unit(add(norm,wing,sign*.52)),ao*(q===p?.56:1));
            }
            bridge(k,k+1,k+2,k+3);
        }
        for(const b of branches) {
            if(level===3 && b.i>2) continue;
            const {a,length,slope,curve,sag,radius,color,t,twist}=b;
            const p=attachment(b.height);
            const f=[cos(a),slope,sin(a)], lateral=[-sin(a),0,cos(a)];
            const up=unit(cross(lateral,f));
            function path(s) {
                const q = add(add(p,f,s*length),lateral,curve*s*s*length);
                q[1]-= 4*s*(1-s)*sag*length;
                return q;
            }
            if(level===0){
                const joints=[p];
                for(let j=1;j<=5;j++){
                    const q=add(path(.18*j),lateral,(r()-.5)*length*.14);
                    q[1]+=length*(r()-.5)*.067;
                    joints.push(q);
                }
                wood(joints,[radius,radius*.76,radius*.61,radius*.48,radius*.31,radius*.14],4,.61,27);
                function collar(s) {
                    const m=Math.min(4,s*5|0);
                    return add(joints[m],sub(joints[m+1],joints[m]),s*5-m);
                }
                // Alternate lateral branches, keeping irregular gaps between
                // clusters. Each of the long needle bundles has its own axis.
                const count=Math.floor(5+4*r());
                const size=.012+.148*length;
                for(let i=0;i<count;i++){
                    if(i<2 && r()<.29)continue;
                    const progress=i/(count-1);
                    const s=.217+.64*progress+.08*(r()-.5);
                    const sign=i%2===0?1:-1;
                    const theta=.41+r()*.75;
                    const span=length*(.34-.25*progress)*(.62+.58*r());
                    const dir=unit(add(add(f,up,twist*sign*.64+r()*.4),
                                        lateral,sign*Math.tan(theta)));
                    const from=collar(s), to=add(from,dir,span);
                    const light=color*(.55+.18*t+.31*progress);
                    wood([from,to],[radius*.32,radius*.073],3,.49,30);
                    const axis=add(dir,up,.24+.47*r());
                    const scale=size*(.67+.49*r());
                    shoot(to,axis,scale,light);
                    shoot(to,add(axis,lateral,-.36*sign),scale*.91,light*.89);
                    const forks=2+(r()<.44?1:0);
                    for(let j=0;j<forks;j++) {
                        const q=add(from,dir,span*(.24+.65*(j+r()*.53)/forks));
                        const side=sign*(j%2 ? 1 : -1);
                        const aim=add(add(dir,lateral,side*(.52+r())),up,r()*.93-.23);
                        shoot(q,aim,scale*(.64+.56*r()),light*(.62+.29*r()));
                    }
                }
                for(let i=0;i<4;i++) {
                    const aim=add(add(f,up,r()*.99-.22),lateral,r()*2-1);
                    shoot(collar(.18+.73*r()),aim,size*(.29+.48*r()),color*.67);
                }
                for(let s of [-1,0,1])shoot(joints[5],add(add(f,up,.29+r()*.4),lateral,.55*s),
                                            size*.86,color);
                continue;
            }
            function card(start,end,n,width,layer,roll,light) {
                const lateralAxis = add(lateral.map(x=>x*cos(roll)),up,sin(roll));
                let prev;
                for(let i=0;i<=n;i++){
                    const u=i/n, s=mix(start,end,u), q=path(s);
                    const w=length*width*.5;
                    const occlusion=light*(.24+.38*t+.53*s);
                    for(let sign=-1;sign<=1;sign+=2) {
                        const normal = unit(add([f[0],.4+t*.49,f[2]],lateralAxis,sign*.86));
                        const idx=vert(add(q,lateralAxis,sign*w),.5+.5*sign,u,layer,normal,occlusion);
                        if(i && sign===1)bridge(prev-1,prev,idx-1,idx);
                        if(sign===1)prev=idx;
                    }
                }
            }
            if(level===1) {
                card(0,1.03,2,b.width,b.above,twist*.68,color);
                card(0,.988,1,b.width*.70,b.side,1.55+twist*.55,color*.92);
            } else {
                card(0,1.03,1,b.width*(level===3?1.29:1.10),b.above,
                    (b.i%2 ? 1.1 : -.93)+twist,color);
            }
        }
        // The leading shoot.
        if(level===0) {
            const base=centre(.973),bud=centre(.991);
            wood([base,bud],[.00085,.00046],4,.67,30);
            for(let i=0;i<56;i++) {
                const a=i*2.39, h=.898+i*.00169;
                const aim=unit([cos(a),.34+r()*1.27,sin(a)]);
                const q=h<=.973?attachment(h):add(base,sub(bud,base),(h-.973)/.018);
                const end=add(q,aim,(1-i/56)*(.002+.016*r()));
                wood([q,end],[.00053,.00017],3,.55,30);
                shoot(end,aim,.011+.013*r(),.91);
                shoot(q,[.57*cos(a),1,.57*sin(a)],.014+.008*r(),1);
            }
            for(let i=0;i<4;i++)shoot(bud,[.29*cos(i*1.57),1,.29*sin(i*1.57)],.014,.94);
            return;
        }
        for(let i=0;i<3;i++){
            let a=i*2.09;
            let axis=[cos(a),0,sin(a)];
            let k=verts.length/10;
            for(let h of [.931,1.002-i*.003])for(let s of [-1,1]){
                vert(add(centre(h),axis,s*.031),s*.5+.5,h>.94?1:0,i,
                     unit([s*axis[0],1.2,s*axis[2]]),h);
            }
            bridge(k,k+1,k+2,k+3);
        }
    }
    let shapes=Array.from({length:variants},(_,i)=>grow(i));
    for(let level=0;level<levels;level++)for(let tree of shapes){
        let first=indices.length;
        build(tree,level);
        groups.push({first,count:indices.length-first});
    }
    return {vertices:new Float32Array(verts),indices:new Uint32Array(indices),groups,variants};
}
