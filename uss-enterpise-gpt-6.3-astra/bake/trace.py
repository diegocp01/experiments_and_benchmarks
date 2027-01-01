"""Skylight transfer for the Enterprise geometry. Units are metres."""
import sys, time, json, gzip, pathlib, subprocess
import numpy as np
import warp as wp

# A shared low-discrepancy sequence keeps neighboring rays coherent.
@wp.func
def cosine_dir(i:int, n:int):
    r=wp.sqrt((float(i)+0.5)/float(n))
    a=float(i)*2.39996323
    return wp.vec3(r*wp.cos(a),wp.sqrt(wp.max(0.0,1.0-r*r)),r*wp.sin(a))

@wp.func
def cover(mesh:wp.uint64,origin:wp.vec3,d:wp.vec3,reach:float):
    q=wp.mesh_query_ray(mesh,origin,d,reach)
    obscured=float(0.0)
    if q.result:
        t=q.t/reach
        obscured=(1.0-t)*(1.0-t)/(1.0+1.8*t)
    return obscured

@wp.kernel
def surface(mesh:wp.uint64, result:wp.array(dtype=float), width:int, height:int, samples:int, bay:int):
    i=wp.tid()
    u=(float(i%width)+0.5)/float(width)
    v=(float(i//width)+0.5)/float(height)
    origin=wp.vec3((u-0.5)*84.0-6.0,19.61,(v-0.5)*336.0-4.0)
    reach=float(22.0)
    if bay==2:
        origin=wp.vec3((u-0.5)*30.0,0.01,(v-0.5)*30.0)
        reach=16.0
    if bay==1:
        origin=wp.vec3((u-0.5)*19.19,0.019,(v-0.5)*20.49+10.46)
        reach=6.0
    occ=float(0.0)
    for j in range(samples):
        occ+=cover(mesh,origin,cosine_dir(j,samples),reach)
    loss=occ/float(samples)
    if bay==1:
        # Soft fluorescent banks inside the four elevator openings.
        e=float(0.0)
        for j in range(128):
            row=j//32
            z=4.0+float(row)*5.0
            if row==3:
                z=18.19
            lamp=wp.vec3(float((j//4)%8)*2.0-7.0+0.32*(float(j%4)-1.5),6.27,z)
            delta=lamp-origin
            d2=wp.dot(delta,delta)
            ray=wp.mesh_query_ray(mesh,origin,wp.normalize(delta),wp.sqrt(d2))
            if not ray.result:
                e+=39.0/(d2*d2)
        loss=0.64*loss+0.36*(1.0-wp.min(1.0,e*0.91))
    result[i]=loss

@wp.kernel
def shell(mesh:wp.uint64, result:wp.array(dtype=float), plate:wp.uint64, width:int, height:int,samples:int):
    i=wp.tid()
    u=(float(i%width)+0.5)/float(width)
    v=(float((i//width)%height)+0.5)/float(height)
    side=1.0-2.0*float(i//(width*height))
    probe=wp.vec3(32.0*side,v*21.0-2.0,u*344.0-176.0)
    inward=wp.vec3(-side,0.0,0.0)
    hit=wp.mesh_query_ray(plate,probe,inward,32.0)
    if hit.result:
        normal=wp.normalize(hit.normal)
        if normal[0]*side<0.0:
            normal=-normal
        x=wp.normalize(wp.cross(wp.vec3(0.0,1.0,0.0),normal))
        z=wp.cross(normal,x)
        origin=probe+inward*hit.t+normal*0.023
        occ=float(0.0)
        for j in range(samples):
            a=cosine_dir(j,samples)
            d=a[0]*x+a[1]*normal+a[2]*z
            occ+=cover(mesh,origin,d,34.0)*(1.0+0.52*d[1])
        result[i]=occ/float(samples)

@wp.kernel
def probes(mesh:wp.uint64,result:wp.array(dtype=float),w:int,h:int,samples:int):
    i=wp.tid()
    origin=wp.vec3(float(i%w)+0.5,float((i//w)%h)+0.5,float(i//(w*h))+0.5)*0.175+wp.vec3(7.8,19.25,38.2)
    occ=float(0.0)
    for j in range(samples):
        y=(float(j)+0.5)*2.0/float(samples)-1.0
        r=wp.sqrt(1.0-y*y)
        a=float(j)*2.39996323
        d=wp.vec3(r*wp.cos(a),y,r*wp.sin(a))
        occ+=cover(mesh,origin,d,7.0)*(1.0+0.47*y)
    result[i]=occ/float(samples)

@wp.kernel
def skin(mesh:wp.uint64,xyz:wp.array(dtype=wp.vec3),norm:wp.array(dtype=wp.vec3),
         offset:int,samples:int,result:wp.array(dtype=float)):
    i=wp.tid()
    p=xyz[i+offset]
    n=wp.normalize(norm[i+offset])
    axis=wp.vec3(0.0,1.0,0.0)
    if wp.abs(n[1])>0.91:
        axis=wp.vec3(1.0,0.0,0.0)
    x=wp.normalize(wp.cross(axis,n))
    z=wp.cross(n,x)
    front=float(0.0)
    back=float(0.0)
    # The mirrored lofts have opposite winding. Use the exposed hemisphere.
    for j in range(samples):
        a=cosine_dir(j,samples)
        d=a[0]*x+a[1]*n+a[2]*z
        # Resolve the underside of sill rails, torque links and nozzle
        # hardware before widening the bias for the main airframe.
        bias=n*0.0016+d*0.00095
        front+=cover(mesh,p+bias,d,1.67)
        back+=cover(mesh,p-bias,-d,1.67)
    result[i]=wp.min(front,back)/float(samples)

def launch(kernel, n, args, dest=1):
    out=wp.zeros(n,dtype=float,device=device)
    wp.launch(kernel,dim=n,inputs=args[:dest]+[out]+args[dest:],device=device)
    return out.numpy()

def soften(im,axes):
    for axis in axes:
        a=np.roll(im,1,axis)
        b=np.roll(im,-1,axis)
        im=im*.5+.25*(a+b)
    return im

def pack(name,data,levels):
    assert np.isfinite(data).all()
    raw=np.rint(np.clip(data,0,1)*levels).astype('uint8')
    if levels==15:
        flat=raw.ravel()
        if flat.size%2: flat=np.append(flat,np.uint8(0))
        raw=flat[0::2]+(flat[1::2]<<4)
    dest=folder/(name+'.gz')
    dest.write_bytes(gzip.compress(raw.tobytes(),compresslevel=4,mtime=0))
    log[name]=[data.size,levels,round(float(data.mean()),5),dest.stat().st_size]

def bake(job):
    if job['kind']=='air' and all(key in reused for key,_,_ in job['targets']): return
    path=pathlib.Path('meshes',job['id'])
    kind=job['kind']
    n=job['count']
    with path.open('rb') as f:
        points=wp.array(np.fromfile(f,dtype='<f4',count=n*3).reshape((-1,3)),dtype=wp.vec3,device=device)
        if kind=='air':
            normals=wp.array(np.fromfile(f,dtype='<f4',count=n*3).reshape((-1,3)),dtype=wp.vec3,device=device)
        indices=wp.array(np.fromfile(f,dtype='<i4',count=job['faces']),dtype=int,device=device)
    mesh=wp.Mesh(points=points,indices=indices)
    if kind=='plate':
        return mesh
    if kind=='side':
        w,h=6144,384
        pixels=launch(shell,w*h*2,[mesh.id,plating.id,w,h,768]).reshape(2,h,w)
        pack(job['id'],.7*soften(pixels,(1,2))+.3*pixels,127)
    elif kind=='ground':
        w=384
        pixels=launch(surface,w*w,[mesh.id,w,w,512,2]).reshape(w,w)
        pack(job['id'],.6*soften(pixels,(0,1))+.4*pixels,63)
    elif kind=='air':
        for key,start,count in job['targets']:
            if key in log or key in reused:continue
            occ=launch(skin,count,[mesh.id,points,normals,start,256],5)
            pack(key,occ,15)
    elif kind=='tower':
        w,h=176,272
        field=launch(probes,w*h*w,[mesh.id,w,h,192]).reshape(w,h,w)
        # Quantise low gradients to avoid storing Monte Carlo noise in empty air.
        field=soften(field,(0,1,2))
        pack(job['id'],np.maximum(0,field-.085)*1.55,31)
    else:
        w,h,rays=(1024,4096,512) if kind=='deck' else (512,512,256)
        field=launch(surface,w*h,[mesh.id,w,h,rays,int(kind=='bay')]).reshape(h,w)
        sm=soften(field,(0,1))
        pack(job['id'],.7*sm+.3*field,127)
    print('Baked',job['id'],round(time.time()-begin,2),'s',flush=True)

if __name__=='__main__':
    begin=time.time()
    wp.init()
    if '--test' in sys.argv:
        device='cpu'
        pts=wp.array([[0.,1.,0.],[0.,1.,2.],[2.,1.,0.]],dtype=wp.vec3,device=device)
        ids=wp.array([0,1,2],dtype=int,device=device)
        mesh=wp.Mesh(points=pts,indices=ids)
        print(launch(shell,256,[mesh.id,mesh.id,16,8,16]).mean())
        print(launch(surface,256,[mesh.id,16,16,16,1]).mean())
        print(launch(probes,16,[mesh.id,4,4,16]).mean())
        print(launch(skin,3,[mesh.id,pts,pts,0,16],5))
        sys.exit()
    assert wp.is_cuda_available()
    device='cuda:0'
    folder=pathlib.Path('out')
    folder.mkdir(exist_ok=True)
    log={}
    reuse=pathlib.Path('reuse.json')
    reused=set(json.loads(reuse.read_text())) if reuse.exists() else set()
    subprocess.run(['node','--max-old-space-size=12000','geometry.mjs']+sys.argv[1:],check=True)
    for job in json.load(open('meshes/jobs.json')):
        if job['kind']=='plate':
            plating=bake(job)
        else:
            bake(job)
    (folder/'summary.json').write_text(json.dumps(log,indent=1))
    print(len(log),'maps,',sum(v[-1] for v in log.values()),'compressed bytes')
