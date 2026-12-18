"""Repack a CC0 Vitruvian head for the castle's sparse joint system.
Only the head, neutral expression and selected muscle deltas are needed.
The body, clothing, hair, animation and gaze all remain procedural.
"""
from pathlib import Path
import numpy as np
from PIL import Image
import gzip,struct,json,subprocess,sys

ROOT=Path(__file__).resolve().parents[1]
RAW=ROOT/'review/work/raw'
OUT=ROOT/'assets'
SOURCE='https://raw.githubusercontent.com/ibrews/VitruvianGodot/8b643c3e72f39cb2f775ddeeac1612f70a9e1606/godot_project/'

CHAR='https://raw.githubusercontent.com/Upliner/CharMorph-Vitruvian/c252d1fc7f00ba59d87b66b3d32fa3471fc6ee44/morphs/'
MORPHS=('L1/Default.npy','L2/Age_Old.npy',*('L2/'+item+'.npz' for item in (
 'Gender_Male','Gender_Female','Nose_BridgeProminence','Chin_Width',
 'Jaw_Width','Eyes_EyeBagsProminence','Jaw_Definition','Cheeks_BuccalFat',
 'Cheeks_BoneDefinition','Nose_NoseHeight','Face_FrontalBone_BrowRidge','Face_Puffy',
 'Nose_Tip_Potrusion','Chin_Portrusion','Mouth_Lips_Length','Mouth_Lips_Height')))
def fetch():
    RAW.mkdir(exist_ok=True,parents=True)
    for name in ('vitruvian_head.glb','vit_face_bc.png','vit_face_n.png','vit_face_rough.png','vit_iris.png','vit_mouth.png'):
        dst=RAW/name
        if not dst.exists():
            tmp=dst.with_suffix('.partial')
            subprocess.run(['curl','-fLsS','--retry','2',SOURCE+name,'-o',str(tmp)],check=True)
            tmp.replace(dst)
    def sculpt(name):
        dst=RAW/name.split('/')[-1]
        if dst.exists():return
        tmp=dst.with_suffix('.partial')
        subprocess.run(['curl','-fLsS','--retry','2',CHAR+name,'-o',str(tmp)],check=True)
        tmp.replace(dst)
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(sculpt,MORPHS))

class Head:
    def __init__(self):
        raw=(RAW/'vitruvian_head.glb').read_bytes()
        end=20+struct.unpack_from('<I',raw,12)[0]
        self.doc=json.loads(raw[20:end])
        self.meshes=self.doc['meshes']
        self.buf=raw[end+8:]
        self.face=self.meshes[6]['primitives'][0]
        self.mouth=self.meshes[6]['primitives'][1]
        self.names=self.meshes[6]['extras']['targetNames']
    def values(self,i):
        a=self.doc['accessors'][i]
        m={'VEC2':2,'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
        dtype={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]
        def read(src,dtype,length):
            b=self.doc['bufferViews'][src['bufferView']]
            start=b.get('byteOffset',0)+src.get('byteOffset',0)
            return np.frombuffer(self.buf,dtype,length,start)
        data=np.zeros((a['count'],m),dtype)
        if 'bufferView' in a:
            data[:]=read(a,dtype,a['count']*m).reshape((-1,m))
        if 'sparse' in a:
            s=a['sparse']
            ids=read(s['indices'],{5121:'u1',5123:'<u2',5125:'<u4'}[s['indices']['componentType']],s['count'])
            data[ids]=read(s['values'],dtype,s['count']*m).reshape((-1,m))
        return data
    def field(self,name,sub=None):
        part=sub or self.face
        return self.values(part['attributes'][name])
    def delta(self,name,sub=None,field='POSITION'):
        part=sub or self.face
        return self.values(part['targets'][self.names.index(name)][field])
    def indices(self,sub=None):
        return self.values((sub or self.face)['indices']).reshape((-1,3))


def smooth(x,a,b):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3.-2*t)

def unit(v):
    return v/np.maximum(1.e-10,np.linalg.norm(v,axis=1,keepdims=True))

def brow_surface(pos,faces,labels,xy):
    """Trace fine roots through the actual moving triangles of the brow."""
    inside=faces[(labels[faces[:,0]]==41)]
    front=pos[inside]
    lo,hi=front.min(axis=1),front.max(axis=1)
    ok=((lo[:,1]<=xy[:,1].max())&(hi[:,1]>=xy[:,1].min())&
        (hi[:,2]>.0)&(hi[:,0]>=xy[:,0].min())&(lo[:,0]<=xy[:,0].max()))
    nn=np.empty((len(xy),3),dtype=int)
    weights=np.zeros((len(xy),3))
    depth=np.full(len(xy),-np.inf)
    for triangle in inside[ok]:
        a,b,c=pos[triangle].astype(float)
        u,v=b-a,c-a
        area=u[0]*v[1]-u[1]*v[0]
        if abs(area)<1.e-12:continue
        x,y=xy[:,0]-a[0],xy[:,1]-a[1]
        l=(x*v[1]-y*v[0])/area
        r=(u[0]*y-u[1]*x)/area
        z=a[2]+u[2]*l+v[2]*r
        k=np.nonzero((l>=-1.e-6)&(r>=-1.e-6)&(l+r<=1.000001)&(z>depth))[0]
        if len(k):
            depth[k]=z[k]
            nn[k]=triangle
            weights[k]=np.stack([1.-l[k]-r[k],l[k],r[k]],axis=-1)
    if not np.isfinite(depth).all():
        raise ValueError('Brow crosses the silhouette at '+str(xy[~np.isfinite(depth)][:3]))
    return nn,weights,depth


def compile_head():
    from scipy.spatial import cKDTree
    h=Head()
    # Preserve the live mouth and teeth, discarding internal surfaces behind
    # the tongue. Truncate the neck under the costume's moving collar.
    points=[]
    normals=[]
    coords=[]
    indices=[]
    labels=[]
    count=0
    deltas=[]
    def add(p,n,u,idx,kind):
        nonlocal count
        points.append(p)
        normals.append(n)
        coords.append(u)
        indices.append(idx+count)
        labels.extend([kind]*len(p))
        count+=len(p)
    expressions=[
        {'Eyes_Closed_Max':1.},
        {'Mouth_Large_Opened':.36,'Jaw_Lower':.74,'aa_02':.3},
        {'Angry':.72,'Thinking':.19,'Eyes_Squint':.13},
        {'Sad':.36,'Eyebrows_Raised_Left':.65,'Eyebrows_Raised_Right':.38},
        {'Lips_Up_Funnel':.42,'ow_08':.35},
        {'Eyes_Squint':.53,'Eyebrows_Frown_Left':.31,'Eyebrows_Frown_Right':.37}
    ]
    for part,code in [(h.face,41),(h.mouth,42)]:
        p=h.field('POSITION',part)
        idx=h.indices(part)
        if code==41:
            mask=p[idx,1].max(axis=1)>1.482
        else:
            mask=(p[idx,2].max(axis=1)>.043)&(p[idx,1].max(axis=1)>1.554)
        keep,inv=np.unique(idx[mask].reshape(-1),return_inverse=True)
        uv=h.field('TEXCOORD_0',part)[keep]
        if code==42:uv[:,0]-=5.
        add(p[keep],h.field('NORMAL',part)[keep],uv,inv.reshape(-1,3),code)
        targets=[sum(h.delta(name,part)*k for name,k in e.items())[keep] for e in expressions]
        deltas.append(np.array(targets))
    # Solid eyeballs are slightly proud of the iris. UV units are radii,
    # which lets the shader slide the iris under the moving eyelids.
    for side in [-1,1]:
        centre=np.array([.033470146*side,1.63440835,.04675691])
        n=32
        rings=16
        a,b=np.meshgrid(np.arange(n+1)*np.pi*2/n,np.arange(rings+1)*1.93/rings)
        a=a.ravel();b=b.ravel()
        axis=np.stack([np.cos(a)*np.sin(b),np.sin(a)*np.sin(b),np.cos(b)],axis=1)
        eyes=centre+axis*np.array([.01462,.01459,.01537])
        uv=(eyes-centre)[:,:2]/.00622
        edges=[]
        for j in range(rings):
            for i in range(n):
                k=i+(n+1)*j
                edges.append([k,k+n+1,k+n+2])
                if j:edges.append([k,k+n+2,k+1])
        add(eyes,axis,uv,np.array(edges),43)
    pos=np.vstack(points)
    faces=np.vstack(indices)
    nrm=np.vstack(normals)
    st=np.vstack(coords)
    labels=np.array(labels)
    live=np.concatenate(deltas,axis=1)
    live=np.pad(live,((0,0),(0,count-live.shape[1]),(0,0)))
    def basis(v):
        return v[:,[0,2,1]]*[1.,1.,-1.]
    ref=basis(np.load(RAW/'Default.npy'))
    # The Blender and glTF cuts come from different revisions of the
    # neutral head. Transfer changes with a smooth local radial basis.
    dist,near=cKDTree(ref).query(pos,k=18)
    sigma=np.clip(.00125+dist[:,0]*.95,.002,.0065)
    weight=np.exp(-.5*(dist/sigma[:,None])**2)
    weight/=np.sum(weight,axis=1,keepdims=True)
    def change(name):
        if name=='Age_Old':delta=np.load(RAW/(name+'.npy'))
        else:
            delta=np.zeros_like(ref)
            src=np.load(RAW/(name+'.npz'))
            delta[src['idx']]=src['delta']
        return (weight[:,:,None]*basis(delta)[near]).sum(axis=1)
    x,y,z=pos.T
    lids=np.sqrt(((np.abs(x)-.0335)*.58)**2+(y-1.634)**2)
    # The eyes and their sockets must retain their shared radius.
    fixed=smooth(lids,.007,.022)*smooth(y,1.482,1.519)
    fixed[labels==43]=0
    sculpt=[
        change('Gender_Male')*1.27+change('Jaw_Width')*.83+change('Chin_Width')*.65+
        change('Face_FrontalBone_BrowRidge')*1.11+change('Jaw_Definition')*.58+
        change('Nose_BridgeProminence')*.584+change('Mouth_Lips_Height')*.43,
        change('Age_Old')*.89+change('Eyes_EyeBagsProminence')*.536+change('Chin_Portrusion')*.31,
        change('Face_Puffy')*.88+change('Cheeks_BuccalFat')*.83+change('Jaw_Width')*.65,
        change('Nose_NoseHeight')*.58+change('Nose_Tip_Potrusion')*.81+change('Nose_BridgeProminence')*.52,
        change('Chin_Width')*.51+change('Mouth_Lips_Length')*.73+change('Chin_Portrusion')*.61+
        change('Cheeks_BoneDefinition')*.67
    ]
    def normals_for(p):
        a,b,c=p[faces].transpose(1,0,2)
        flat=unit(np.cross(b-a,c-a))
        return unit(np.stack([np.bincount(faces.ravel(),weights=np.repeat(t,3),minlength=len(pos)) for t in flat.T],axis=1))
    default=normals_for(pos)
    shapes=[]
    for delta in [s*fixed[:,None] for s in sculpt]+list(live):
        dn=normals_for(pos+delta)-default
        shapes.append(np.stack([delta,dn],axis=1))
    # Groom the brows as individual tapered fibres on the actual frontal bone.
    # Each strand inherits the muscle movements of its neighbours.
    shapes=np.array(shapes)
    rng=np.random.default_rng(4188)
    hairs=[];tri=[];roles=[];hair_uv=[]
    strands=319
    for sign in [-1,1]:
        for i in range(strands):
            t=rng.random()
            root=.011+t*.046
            arch=1.650+.0068*np.sin(3.61*t-.039)-.0064*t**3
            spread=rng.random()-.548
            y0=arch+(.0062-.0037*t)*spread
            lam=rng.uniform(.47,1.21)
            # Near the glabella they grow almost straight up. Low and
            # high follicles gradually cross each other toward the tail.
            length=(.0015+.0048*np.sin(2.34*t))*lam
            w=rng.uniform(.000046,.000116)
            fuzz=rng.uniform(-1,1,8)
            raiseY=(.00312+.0039*np.exp(-t*9.)-.00566*t
                    -spread*(.0046-.002*t)+.00087*fuzz[0])*lam
            lift=.00071+.00065*fuzz[1]
            archZ=.00043+.00029*fuzz[2]
            speed=np.hypot(length,raiseY)
            segment=len(hairs)
            for j in range(4):
                f=j/3.
                height=y0+raiseY*f+lift*np.sin(f*np.pi)
                shift=(1.-.92*f)*w/speed
                for side in [-1.,1.]:
                    hairs.append([sign*(root+length*f-side*shift*raiseY),
                       height+side*shift*length,
                       -.000042+archZ*f+.000317*np.sin(f*np.pi)+.000027*fuzz[3+j]])
                    hair_uv.append([i/strands,f])
                    roles.append(44)
                if j:
                    k=segment+2*j
                    tri.extend([[k-2,k,k+1],[k-2,k+1,k-1]])
    a=np.array(hairs)
    # Use the triangle normal and deformation weights at each exact
    # point, including the far tips as they turn around the temples.
    nn,att,depth=brow_surface(pos,faces,labels,a[:,:2])
    avg=att[:,:,None]
    a[:,2]+=depth
    n=unit((nrm[nn]*avg).sum(axis=1))
    pos=np.vstack([pos,a])
    nrm=np.vstack([nrm,n])
    st=np.vstack([st,hair_uv])
    labels=np.concatenate([labels,np.array(roles)])
    idx=np.vstack([faces,np.array(tri)+count])
    brow_delta=(shapes[:,nn,:,:]*avg[None,:,:,None,:]).sum(axis=2)
    shapes=np.concatenate([shapes,brow_delta],axis=1)
    # Continuous edge loops on the upper and lower lids in this cut of
    # the head. Mirror by position rather than by index. The roots inherit
    # the two adjacent vertices' complete deformation weights, including
    # a blink. The tips rotate down as the upper lid sweeps the cornea.
    landmarks=([3129,2924,2948,2850,3100,2845,3141,2842,3010],
               [2844,3128,2841,3268,3034,3281,2843,3145])
    skin=np.where(labels==41)[0]
    nearby=cKDTree(pos[skin])
    L=[];directions=[];U=[];I=[];delta=[]
    for lid,loop in enumerate(landmarks):
        for sign in (-1,1):
            seeds=pos[loop]*np.array([sign,1.,1.])
            dist,k=nearby.query(seeds)
            ids=skin[k]
            line=pos[ids]
            assert dist.max()<.001 and np.all(np.diff(sign*line[:,0])>0)
            n=103 if lid==0 else 61
            for i in range(n):
                t=(i+rng.uniform(.04,.96))/n
                u=t*(len(line)-1)
                j=int(u);f=u-j
                base=line[j]*(1.-f)+line[j+1]*f
                blend=shapes[:,ids[j]]*(1.-f)+shapes[:,ids[j+1]]*f
                length=rng.uniform(.0029,.0069)*(.57+.51*np.sin(t*np.pi))*(.588 if lid else 1.)
                curl=rng.uniform(.293,.581)
                spread=sign*(.62*t-.203+rng.uniform(-.067,.078))
                radius=rng.uniform(.000049,.000111)*(.717 if lid else 1.)
                for j in range(4):
                    q=j/3
                    bend=q*(curl*q-.09) if not lid else -q*.773
                    for edge in [-1,1]:
                        tangent=length*q*spread+radius*edge*(1.-.917*q)
                        L.append(base+[tangent,length*bend,-.00015+length*q])
                        directions.append([0,.44 if lid else -.41,.912])
                        U.append([2.+t,q])
                        change=blend.copy()
                        if not lid:change[5,0]+=[0,-length*q*.82,-length*q*.53]
                        delta.append(change)
                    if j:
                        x=len(pos)+len(L)-4
                        I.extend([[x,x+2,x+3],[x,x+3,x+1]])
    idx=np.vstack([idx,I])
    shapes=np.concatenate([shapes,np.array(delta).transpose(1,0,2,3)],axis=1)
    pos=np.vstack([pos,L])
    nrm=np.vstack([nrm,directions])
    st=np.vstack([st,U])
    labels=np.concatenate([labels,np.full(len(L),44)])
    # Local regions are pre-scaled in the vertex shader, after blending.
    pos[:,1]-=1.514
    stride=1024
    rows=int(np.ceil(len(pos)/stride))
    stored=np.zeros((len(shapes),2,rows*stride,4),dtype='<f2')
    stored[:,:,:len(pos),:3]=shapes.transpose(0,2,1,3)
    assert len(pos)<65536
    vertices=np.column_stack([pos,nrm,st,labels]).astype('<f4')
    assert np.isfinite(vertices).all() and np.isfinite(stored).all()
    header=struct.pack('<4I',len(vertices),idx.size,len(stored),rows)
    data=header+vertices.tobytes()+idx.astype('<u2').tobytes()+stored.tobytes()
    (OUT/'head.bin.gz').write_bytes(gzip.compress(data,compresslevel=8,mtime=0))
    print('Portrait',len(vertices),'vertices,',len(idx),'triangles,',len(shapes),'shapes')
    if '--geometry-only' in sys.argv:return
    for suffix,tag,s in [('bc','skin',1536),('n','pores',1536),('rough','dermis',1536),('mouth','mouth',768),('iris','iris',512)]:
        file=RAW/('vit_face_'+suffix+'.png' if suffix not in ['mouth','iris'] else 'vit_'+suffix+'.png')
        im=Image.open(file).convert('RGB').resize((s,s),Image.Resampling.LANCZOS)
        im.save(OUT/(tag+'.jpg'),quality=95,subsampling=0)

if __name__=='__main__':
    if '--fetch' in sys.argv:fetch()
    compile_head()
