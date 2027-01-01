"""Trace local cavities on articulated garments and cranials at sub-mm bias."""
import pathlib,subprocess,json,gzip,sys
import numpy as np
import warp as wp
from trace import cosine_dir

@wp.func
def gather(mesh:wp.uint64,p:wp.vec3,d:wp.vec3):
    ray=wp.mesh_query_ray(mesh,p,d,0.235)
    value=float(0.0)
    if ray.result:
        t=ray.t/0.235
        value=(1.0-t)*(1.0-t)/(1.0+1.3*t)
    return value

@wp.kernel
def cavity(mesh:wp.uint64,xyz:wp.array(dtype=wp.vec3),norm:wp.array(dtype=wp.vec3),
           start:int, samples:int, out:wp.array(dtype=float)):
    i=wp.tid()
    p=xyz[i+start]
    n=wp.normalize(norm[i+start])
    ref=wp.vec3(0.0,1.0,0.0)
    if wp.abs(n[1])>0.92:
        ref=wp.vec3(1.0,0.0,0.0)
    x=wp.normalize(wp.cross(ref,n))
    z=wp.cross(n,x)
    a=float(0.0)
    b=float(0.0)
    for j in range(samples):
        q=cosine_dir(j,samples)
        d=q[0]*x+q[1]*n+q[2]*z
        bias=n*0.00046+d*0.00024
        a+=gather(mesh,p+bias,d)
        b+=gather(mesh,p-bias,-d)
    out[i]=wp.min(a,b)/float(samples)

if __name__=='__main__':
    wp.init()
    test='--test' in sys.argv
    device='cpu' if test else 'cuda:0'
    subprocess.run(['node','geometry.mjs','meshes','--crew'],check=True,stdout=subprocess.DEVNULL)
    folder=pathlib.Path('out')
    folder.mkdir(exist_ok=True)
    log={}
    for job in json.loads(pathlib.Path('meshes/jobs.json').read_text()):
        n=job['count']
        with pathlib.Path('meshes',job['id']).open('rb') as f:
            def vectors():
                src=np.fromfile(f,dtype='<f4',count=n*3).reshape((-1,3))
                return wp.array(src,dtype=wp.vec3,device=device)
            points,normals=vectors(),vectors()
            indices=wp.array(np.fromfile(f,dtype='<i4',count=job['faces']),dtype=int,device=device)
        mesh=wp.Mesh(points=points,indices=indices)
        for key,start,count in job['targets']:
            out=wp.zeros(count,dtype=float,device=device)
            wp.launch(cavity,dim=count,inputs=[mesh.id,points,normals,start,4 if test else 768,out],device=device)
            data=out.numpy()
            assert np.isfinite(data).all()
            raw=np.rint(np.clip(data,0,1)*31).astype('uint8')
            log[key]=[count,round(float(data.mean()),4)]
            if not test:(folder/(key+'.gz')).write_bytes(gzip.compress(raw.tobytes(),mtime=0))
        if test:break
    print('Garment fields',len(log),'vertices',sum(v[0] for v in log.values()))
    if not test:(folder/'summary.json').write_text(json.dumps(log))
