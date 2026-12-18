"""Prepare the scattered table props, using Poly Haven's public glTF files."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json,hashlib,sys,subprocess
import numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation

ROOT=Path(__file__).resolve().parents[1]
RAW=ROOT/'review/work/raw/relics'
OUT=ROOT/'assets'
ITEMS='food_apple_01 food_pomegranate_01 food_pears_asian_01 brass_pot_01 brass_pot_02 wine_barrel_01 carved_wooden_plate wooden_spoon wicker_basket_01 jug_01 wooden_candlestick'.split()
def fetch():
    RAW.mkdir(exist_ok=True,parents=True)
    def get(url,path,digest=None):
        if path.exists() and (not digest or hashlib.md5(path.read_bytes()).hexdigest()==digest):return
        if not (url.startswith('https://dl.polyhaven.org/file/') or url.startswith('https://api.polyhaven.com/files/')):raise ValueError(url)
        path.parent.mkdir(exist_ok=True,parents=True)
        temp=path.with_suffix('.part'+path.suffix)
        subprocess.run(['curl','--remove-on-error','-A','VesperKeep/3.0 (film model preparation)','-fsSL','--retry','3',url,'-o',str(temp)],check=True)
        if digest and hashlib.md5(temp.read_bytes()).hexdigest()!=digest:raise ValueError(path)
        temp.replace(path)
    def download(tag):
        manifest=RAW/(tag+'.json')
        get('https://api.polyhaven.com/files/'+tag,manifest)
        data=json.loads(manifest.read_text())['gltf']['1k']['gltf']
        get(data['url'],RAW/(tag+'.gltf'),data['md5'])
        for path,entry in data.get('include',{}).items():
            local=RAW/path
            if not local.resolve().is_relative_to(RAW.resolve()):raise ValueError(path)
            get(entry['url'],local,entry['md5'])
        print('Prepared',tag,flush=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(download,ITEMS))

if __name__=='__main__' and '--fetch' in sys.argv:fetch()

import struct
# Keep three perfectly circular courses on the plate and near the lips of
# the pots. Fine relief comes from the tangent map at presentation time.
BUDGET=[638,774,342,1562,1280,2300,884,447,5272,1826,1170]
def accessor(d,raw,idx):
    a=d['accessors'][idx]
    b=d['bufferViews'][a['bufferView']]
    dtype={5123:'<u2',5121:'u1',5125:'<u4',5126:'<f4'}[a['componentType']]
    width={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
    stride=b.get('byteStride',np.dtype(dtype).itemsize*width)
    return np.ndarray((a['count'],width),dtype,raw[b['buffer']],offset=b.get('byteOffset',0)+a.get('byteOffset',0),strides=(stride,np.dtype(dtype).itemsize)).copy()
def prepare(i,tag,layers):
    d=json.loads((RAW/(tag+'.gltf')).read_text())
    raw=[(RAW/n['uri']).read_bytes()for n in d['buffers']]
    images={img['uri'].split('_')[-2]:img['uri'] for img in d['images']}
    material=d['materials'][0]['pbrMetallicRoughness']
    def read(j):
        name=d['images'][d['textures'][j]['source']]['uri']
        return np.asarray(Image.open(RAW/name).convert('RGB').resize((504,504),Image.Resampling.LANCZOS))
    colour=read(material['baseColorTexture']['index'])
    normal=read(d['materials'][0]['normalTexture']['index'])
    arm=read(material['metallicRoughnessTexture']['index'])
    metal=(arm[:,:,2]*material.get('metallicFactor',1)).astype('uint8')
    rough=(arm[:,:,1]*material.get('roughnessFactor',1)).astype('uint8')
    ao=arm[:,:,0] if any('_arm_' in s for s in images.values()) else np.full_like(rough,255)
    x=i%2*512;y=i%4//2*512
    for layer,data in zip(layers[i//4],[colour,np.dstack((normal[:,:,:2],metal)),np.dstack((rough,ao,rough))]):
        layer[y:y+512,x:x+512]=np.pad(data,((4,4),(4,4),(0,0)),mode='edge')
    prims=[]
    for node in d['nodes']:
        mesh=d['meshes'][node['mesh']]
        for part in mesh['primitives']:
            attrs=part['attributes']
            pos,norm,uv=[accessor(d,raw,attrs[k]) for k in ('POSITION','NORMAL','TEXCOORD_0')]
            ind=accessor(d,raw,part['indices']).astype('<u4').ravel()
            if i!=2 and 'rotation' in node:
                rotation=Rotation.from_quat(node['rotation'])
                pos=rotation.apply(pos);norm=rotation.apply(norm)
            if i!=2:pos=pos+np.array(node.get('translation',[0,0,0]))
            prims.append((pos,norm,uv,ind))
    if i==2:
        # Use a single fruit and vary the rotation in the scene.
        prims=[prims[-1]]
    off=0;indices=[]
    for p,_,_,ids in prims:
        indices.append(ids+off);off+=len(p)
    p,n,u=[np.concatenate([row[q]for row in prims]) for q in range(3)]
    p=p.astype('<f4');n=n.astype('<f4');u=u.astype('<f4')
    ids=np.concatenate(indices).astype('<u4')
    if u.max()>1.005 or u.min()<-.005:print(tag,'uv bounds',u.min(),u.max())
    source=struct.pack('<III',len(p),len(ids),BUDGET[i])+p.tobytes()+np.c_[n,u].tobytes()+ids.tobytes()
    result=subprocess.run(['node',str(ROOT/'tools/reduce.mjs')],input=source,stdout=subprocess.PIPE,check=True)
    pick,inds=np.unique(np.frombuffer(result.stdout,dtype='<u4'),return_inverse=True)
    p=p[pick];n=n[pick];u=np.clip(u[pick],.0001,.9999)
    if len(p)<30 or len(p)>65535:raise ValueError(tag)
    # Author origins on the tabletop, centred except for handles.
    if i not in (3,4,5,6,9,10):
        p-=.5*(p.min(axis=0)+p.max(axis=0))
    p[:,1]-=p[:,1].min()
    u=(u*504+[x+4,y+4])/1024.
    print('%-23s'%tag, len(p),len(inds)//3,'tris',(p.max(axis=0)-p.min(axis=0)).round(3).tolist())
    vertices=np.c_[p,n,u].astype('<f4')
    assert np.isfinite(vertices).all()
    return struct.pack('<II',len(p),len(inds))+vertices.tobytes()+inds.astype('<u2').tobytes()+bytes(2*(len(inds)%2))
if __name__=='__main__':
    layers=[[np.full((1024,1024,3),[104,91,61] if i==0 else [128,128,128],np.uint8)for i in range(3)]for j in range(3)]
    blob=struct.pack('<I',len(ITEMS))+b''.join(prepare(i,tag,layers)for i,tag in enumerate(ITEMS))
    for j,group in enumerate(layers):
        for a,channel in zip(group,'cnr'):
            Image.fromarray(a).save(OUT/f'wares{j}-{channel}.jpg',quality=94,subsampling=0,optimize=True)
    (OUT/'wares.bin').write_bytes(blob)
    print('Wrote',len(blob),'bytes')
