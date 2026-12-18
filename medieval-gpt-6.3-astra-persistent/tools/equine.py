"""Fit a CC0 Arabian mesh to the pose writer's existing 16 equine joints."""
from pathlib import Path
import struct, json, io, gzip, sys, subprocess, hashlib
from PIL import Image, ImageDraw
import numpy as np
from scipy.spatial import cKDTree

root=Path(__file__).resolve().parents[1]
work=root/'review/work'
path=work/'raw/arabian.glb'
out=root/'assets'
url='https://cdn.mint.gg/owned-artifacts/be4495e0b7a6b6d7c6755249937c602dca43c3d67bdfb362cd455a489b399254'
def read():
    if '--fetch' in sys.argv and not path.exists():
        path.parent.mkdir(exist_ok=True,parents=True)
        subprocess.run(['curl','-fLsS','--retry','2',url,'-o',str(path)],check=True)
    raw=path.read_bytes()
    assert hashlib.sha256(raw).hexdigest()=='6df25f467227ab1fe5fd5815019cf9706cf4ca1a0040fa1986e3cbe331873e99'
    n=20+struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:n])
    def data(i):
        view=doc['bufferViews'][i]
        off=n+8+view.get('byteOffset',0)
        return raw[off:off+view['byteLength']]
    def field(i):
        acc=doc['accessors'][i]
        return np.frombuffer(data(i),'<f4' if i<3 else '<u4').reshape((-1,2 if i==2 else 3)).copy()
    return *map(field,range(4)),[Image.open(io.BytesIO(data(i))).convert('RGB') for i in [4,5,6]]
def diagram(pos,indices,uv,skin,filename='horse-reference.jpg',k=2,q=0,final=False):
    image=Image.new('RGB',(1164,955),(40,40,40));draw=ImageDraw.Draw(image)
    w=334 if final else 425
    startY=851 if final else 466
    A=pos[indices]
    depth=A[:,:,q].mean(1)
    triangles=np.stack([570+w*A[:,:,k],startY-w*A[:,:,1]],2)
    texcoords=uv[indices].mean(1)*skin.size
    colour=np.asarray(skin)[texcoords[:,1].astype(int),texcoords[:,0].astype(int)]
    norm=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0])
    factor=np.clip(.651+.273*(norm[:,q]+norm[:,1]*.59)/np.maximum(1.e-8,np.linalg.norm(norm,axis=1)),.25,1)
    rgb=(colour*factor[:,None]).astype(int)
    for i in np.argsort(depth):
        draw.polygon([tuple(p) for p in triangles[i]],fill=tuple(rgb[i]))
    for i in np.arange(-14,27,1):
        x=round(570+w*i*.1);y=round(startY-w*i*.1)
        col=(58,73,75) if i%5 else (116,77,52)
        if x>=0:
            for sy in range(0,955,4):draw.point((x,sy),col)
            draw.text((x,2),str(i),fill='#ccc')
        if y>=0:
            for sx in range(0,1164,4):draw.point((sx,y),col)
            draw.text((9,y),str(i),fill='#ccc')
    image.save(work/filename,quality=95)
if __name__=='__main__' and '--ref' in sys.argv:
    p,n,uv,idx,(base,orm,norm)=read()
    print(p.shape,uv.shape,base.size,orm.size,norm.size)
    diagram(p,idx,uv,base)
    diagram(p,idx,uv,base,'horse-ends.jpg',0,2)


def ramp(a,b,x):
    u=np.clip((x-a)/(b-a),0,1)
    return u*u*(3-2*u)
def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1.e-8)
def rig(original,tri):
    x,y,z=original.T
    side=np.sign(x)
    # Adapt a neutral stance, including the bend of each leg, to the rest
    # length of the three segments used by the existing terrain contact IK.
    tail=(z<-.771)&(y<.178)
    front=z>-.205
    limb=(~tail)&(y<.073)&((z>.101)|(z<-.356))
    shoulder=ramp(.081,-.205,y)*ramp(.031,.129,abs(x))*np.where(front,ramp(.068,.209,z),ramp(-.309,-.47,z))
    shoulder[~limb]=0
    shoulder=np.where((y<-.229)&(~tail),1.,shoulder)
    neck=ramp(.127,.503,y)*ramp(-.056,.299,z+y*.394-.22)
    head=ramp(.391,.546,y)*ramp(.404,.617,z+.41*(y-.644))
    neck=np.maximum(neck,head)
    root=1.19
    X=x*1.356
    Y=np.interp(y,[-.946,-.75,-.43,-.209,.028,.327,.389,.67,.946],[0,.236,.672,.831,1.18,1.558,1.664,2.004,2.338])
    Z=(z+.20)*1.305
    # Make room for the rider's heel and place the bearing faces of the
    # hooves at their targets. The front knee and rear hock bend oppositely.
    Z+=shoulder*np.where(front,.042,-.011)*np.exp(-((y+.437)/.141)**2)
    # Align each cannon with a nearly straight tendon when at rest.
    align=shoulder*ramp(-.31,-.435,y)*ramp(-.857,-.743,y)
    stride=np.clip((-y-.432)/.338,0,1)
    desired=np.where(front,.616-.034*stride,-.653+.08*stride)
    center=np.where(front,.571-.006*stride,-.648+.052*stride)
    Z+=align*(desired-center)
    y0=np.where(front,-.433,-.428)
    X+=(side*.203-np.where(front,side*.139,side*.141)*1.356)*shoulder
    bottom=ramp(-.755,-.938,y)*shoulder
    Z+=np.where(front,-.003,-.009)*bottom
    Y=np.where((y<-.941)&limb,0,Y)
    jointZ=.792
    pitch=.304
    scale=1.339
    hz=jointZ+.047+scale*((z-.611)*np.cos(pitch)+(y-.679)*np.sin(pitch))
    hy=root+.805+scale*((y-.679)*np.cos(pitch)-(z-.611)*np.sin(pitch))
    headForm=ramp(.287,.567,y)*ramp(.068,.597,z+.17*(y-.65))
    # Blend near the throat. A compressed neck avoids stretching the poll
    # or changing the muzzle proportions as the head nods.
    Z=Z*(1-headForm)+hz*headForm
    Y=Y*(1-headForm)+hy*headForm
    X*=1-.036*headForm
    Z-=.067*neck*(1.-headForm)
    tailW=ramp(.213,.04,y)*ramp(-.756,-.82,z)
    f=np.clip((.194-y)/.876,0,1)
    # Only retain a short tapered dock. The long hairs are free to
    # separate below it without leaving a second solid tail underneath.
    dock=ramp(.152,-.006,y)*ramp(-.745,-.794,z)
    Z=Z*(1.-dock)+(-.844-.268*f+.194*(z+.874))*dock
    Y=Y*(1.-dock)+(1.398-.438*f)*dock
    X*=1-.74*dock
    # Weld weights across UV islands. Regions of soft tissue adjacent to
    # joints keep contributions from their neighbours, including the brisket.
    w=np.zeros((len(original),16),dtype=float)
    w[:,15]=tailW
    w[:,2]=head
    w[:,1]=np.maximum(0,neck-head)
    lower=ramp(y0+.048,y0-.056,y)
    sole=ramp(-.688,-.818,y)
    for k in range(4):
        region=((x>0)==(k%2==1))&(front==(k<2))
        move=region*shoulder
        w[:,k+3]=move*(1-lower)
        w[:,k+7]=move*(lower-sole)
        w[:,k+11]=move*sole
    w[:,0]=np.clip(1-w.sum(axis=1),0,1)
    weld,unique=np.unique(original.round(5),axis=0,return_inverse=True)
    unique=unique.ravel()
    idx=unique[tri]
    v=np.column_stack([X,Y,Z])
    avg=np.bincount(unique)
    def field(v):return np.stack([np.bincount(unique,weights=u)/avg for u in v.T],axis=1)
    from scipy.sparse import coo_matrix
    src=idx.ravel(); dst=idx[:,[1,2,0]].ravel()
    mat=coo_matrix((np.ones(len(src)),(src,dst)),(len(avg),len(avg))).tocsr()
    mat=mat+mat.T
    norm=1./np.maximum(1.,mat.sum(axis=1).A.ravel())
    def blur(v):return (mat@v)*norm[:,None]
    pos=field(v)
    weights=field(w)
    # Laplacian pass with a negative step to preserve volume and remove
    # the little ridges introduced by the piecewise stifle fit.
    for i in range(5):
        weights=.438*blur(weights)+.562*weights
        for rate in [.53,-.461]:
            pos+=rate*(blur(pos)-pos)
    pos[:,1]=np.maximum(0,pos[:,1])
    ids=np.argsort(-weights,axis=1)[:,:4]
    value=np.take_along_axis(weights,ids,axis=1)
    value=value/np.maximum(1.e-8,value.sum(axis=1,keepdims=True))
    value=np.rint(value*255).astype(np.int32)
    value[:,0]+=255-value.sum(axis=1)
    a,b,c=pos[idx].transpose(1,0,2)
    facenormal=unit(np.cross(b-a,c-a))
    normal=np.stack([np.bincount(src,weights=np.repeat(t,3),minlength=len(avg)) for t in facenormal.T],axis=1)
    normal=unit(normal)
    normal=unit(.667*normal+.333*blur(normal))
    return pos[unique],normal[unique],ids[unique],value[unique]

def write():
    p,n,uv,idx,(base,orm,norm)=read()
    pos,normal,ids,value=rig(p,idx)
    assert np.isfinite(pos).all() and np.isfinite(normal).all() and len(p)<65536
    assert value.min()>=0 and (value.sum(axis=1)==255).all()
    verts=np.column_stack([pos,normal,uv]).astype('<f4')
    bones=np.column_stack([ids,value]).astype('u1')
    header=struct.pack('<2I',len(verts),idx.size)
    pack=header+verts.tobytes()+bones.tobytes()+idx.astype('<u2').tobytes()
    (out/'steed.bin.gz').write_bytes(gzip.compress(pack,compresslevel=8,mtime=0))
    for im,name in [(base,'coat'),(norm,'hide'),(orm,'sheen')]:
        im.resize((1024,1024),Image.Resampling.LANCZOS).save(out/(name+'.jpg'),quality=96,subsampling=0)
    if '--ref' in sys.argv:diagram(pos,idx,uv,base,'equine.jpg',final=True)
    print('Deformable steed',len(verts),'vertices,',len(idx),'faces,',len(np.unique(ids)),'bones')
if __name__=='__main__':write()

