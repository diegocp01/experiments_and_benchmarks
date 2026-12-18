"""Bake the moat. Store the waterline and trajectories, not a screen-space effect."""
import argparse
import gzip
import os
import struct
import subprocess
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi

root = Path(__file__).resolve().parents[1]
folder = root / "review/work/water"
folder.mkdir(parents=True, exist_ok=True)
raw = folder / "impact.raw"
destination = root / "assets/water.bin.gz"
N, frames, radius = 112, 101, 1.86
step = radius * 2 / N
dtype = np.dtype([("id", "<u4"), ("p", "<f4", (3,)), ("v", "<f4", (3,))])


def compute():
    exe = str(folder / "basin")
    subprocess.run([os.environ.get("CXX", "c++"), "-O3", "-ffp-contract=off", "-std=c++17",
                    str(root / "tools/water.cpp"), "-o", exe], check=True)
    subprocess.run([exe, str(raw)], check=True)


def surface(p, v):
    # Deposit water mass in a thin slab parallel to the surface. Find the
    # FIRST air pocket, excluding flying beads that would make false crests.
    x, y, z = p.T
    grid = np.floor((p + [radius, 3*step, radius])/step).astype(np.int32)
    k, rows = grid[:, 1], 15
    valid = (k >= 0) & (k < rows) & (np.max(np.abs(p[:, [0, 2]]), axis=1) < radius)
    j = grid[valid].clip(0, N-1)
    flat = (j[:, 1] * N + j[:, 2])*N + j[:, 0]
    mass = np.bincount(flat, minlength=rows*N*N).astype(np.float32).reshape(rows, N, N) * .25
    q = ndi.gaussian_filter(mass, (.69, 1.13, 1.13))
    inside = np.minimum.accumulate(np.clip((q-.24)*1.89, 0, 1), axis=0)
    h = (inside.sum(axis=0)-3)*step
    churn = np.bincount(flat, weights=np.linalg.norm(v[valid], axis=1), minlength=rows*N*N)
    churn = churn.reshape(rows, N, N)[1:].sum(axis=0)*.029
    foam = np.clip(ndi.gaussian_filter(churn, 1.72), 0, 1)
    return h, foam


def spray(p, v, h):
    # Integrate the continuous column between the large parcels. Multiple
    # sub-frame splats keep neighbouring density fields in contact where
    # the velocity exceeds one cell per tick of the cache.
    n = 72
    k = np.clip(np.floor(p[:,[2, 0]]/step+N/2).astype(np.int32), 0, N-1)
    base = np.maximum(.026,h[k[:,0],k[:,1]]-.021)
    mask = (p[:,1] > base) & (np.abs(p[:,0]-.22) < 1.83) & (np.abs(p[:,2]) < 1.83)
    water = np.zeros(n**3, dtype=np.float32)
    p = (p[mask] + [1.58, .087, 1.8]) * 20 - .5
    v = v[mask]*.5
    for t in (-.418,-.213,0,.213,.418):
        q = p+t*v
        loc = np.floor(q).astype(np.int32)
        part = q-loc
        for j in range(8):
            bits = np.array([j%2, (j//2)%2, j//4])
            x,y,z = (loc+bits).clip(0,n-1).T
            weight = np.prod(1.-np.abs(part-bits),axis=1)
            water += np.bincount(x+n*(y+n*z),weight,minlength=n**3)*.2
    cloud = ndi.gaussian_filter(water.reshape(n,n,n),.68,truncate=2.68)
    # Encode the square root of occupancy so that aerated water retains
    # precise gradations even just below the detached droplets.
    return np.clip(89.*np.sqrt(cloud)-2.,0.,255.).astype(np.uint8)


def pack(file):
    tracking = []
    vapour = np.zeros((288,360,360),dtype=np.uint8)
    fields = []
    with file.open("rb") as f:
        for i in range(frames):
            count, = struct.unpack("<I", f.read(4))
            marker = np.fromfile(f, dtype, count)
            assert marker.size == count and np.isfinite(marker["p"]).all()
            p, v = marker["p"], marker["v"]
            h, foam = surface(p, v)
            if i < 100:
                xx,yy,zz = (i%5)*72, (i//5%5)*72, (i//25)*72
                vapour[zz:zz+72,yy:yy+72,xx:xx+72] = spray(p,v,h)
            fields.append(np.stack([h, foam], -1))
            # Dissolve the lower part of each sheet back into the surface.
            ids = marker["id"]
            y, r = p[:, 1], np.linalg.norm(p[:, [0, 2]], axis=1)
            k = np.clip(np.floor(p[:, [2, 0]]/step+N/2).astype(np.int32), 0, N-1)
            clear = y - np.maximum(0, h[k[:, 0], k[:, 1]] - .016)
            luminous = (clear > -.023) & (y > .012) & (y > .154*(r-1.3)) & (r < 5)
            p, ids, clear = p[luminous], ids[luminous], clear[luminous]
            # Mass, and a broader measure of occlusion by the surrounding
            # spray. Both travel with the fluid through the shutter interval.
            k = np.floor((p + [3.2, 0, 3.2])/.055).astype(np.int32).clip(0, [117, 67, 117])
            linear = (k[:, 1]*118+k[:, 2])*118+k[:, 0]
            rho = np.bincount(linear, minlength=118*118*68).reshape(68,118,118).astype('f')
            neighbours = ndi.gaussian_filter(rho, .78, truncate=2.58).ravel()[linear]
            shade = ndi.gaussian_filter(ndi.gaussian_filter(rho,1.2,truncate=2.4)[::2,::2,::2],
                                       1.67,truncate=2.6)[k[:,1]//2,k[:,2]//2,k[:,0]//2]
            # Stable per-track decimation removes excess overdraw in dense
            # fronts. Retain the tenuous, curling edges at full resolution.
            population = ((ids*2654435761) & 65535) * (1/65535.)
            keep = (population < .296) | ((population < .591) & (p[:,1]>.08)) | ((p[:,1]>.11)&(neighbours<1.047))
            p, ids, clear = p[keep], ids[keep], clear[keep]
            opacity = np.clip((clear+.019)*15.7,0,1) * np.clip((p[:,1]-.014)*21,0,1)
            packed = np.column_stack((ids, np.full(len(ids),i), np.round(p*2048),
                      np.rint(31*(1.-np.exp(-.57*neighbours[keep]))),
                      np.rint(31*(1.-np.exp(-.951*shade[keep]))),np.rint(31*opacity)))
            tracking.append(packed.astype(np.int32))
    # The packed atlas is 112 x 112 x 101 RG8, with a true zero for rest.
    fields = ndi.gaussian_filter1d(np.stack(fields), .652, 0)
    fields[:,:,:,0] -= np.median(fields[0,:,:,0])
    fields[:,:,:,0] = fields[:,:,:,0]*352 + 128
    fields[:,:,:,1] *= 255.
    atlas = np.clip(np.rint(fields),0,255).astype(np.uint8)
    tracks = np.concatenate(tracking)
    tracks = tracks[np.lexsort((tracks[:,1],tracks[:,0]))]
    cuts = np.flatnonzero((np.diff(tracks[:,0])!=0) | (np.diff(tracks[:,1])!=1))+1
    starts = np.r_[0,cuts]
    lengths = np.diff(np.r_[starts,len(tracks)])
    useful = lengths>=2
    # One header per curve. Second differences quantize in 1/2048 metre
    # units. Most falling droplets accelerate by just a few of those units.
    starts, lengths = starts[useful], lengths[useful]
    data = tracks[:,2:5].copy()
    data[1:] -= data[:-1].copy()
    data[2:] -= data[1:-1].copy()
    data[starts] = tracks[starts,2:5]
    data[starts+1] = tracks[starts+1,2:5]-tracks[starts,2:5]
    values = np.column_stack([data,tracks[:,5]+32*tracks[:,6]+1024*tracks[:,7]]).astype("<i2")
    out = bytearray(struct.pack("<4I",N,frames,len(lengths),int((lengths-1).sum())))
    out.extend(atlas.tobytes())
    for a, n in zip(starts,lengths):
        out.extend(struct.pack("<BBH",int(tracks[a,1]),int(n),(int(tracks[a,0])*10657)&65535))
        out.extend(values[a:a+n].tobytes())
    packed = gzip.compress(bytes(out),compresslevel=7,mtime=0)
    print(f"{len(lengths):,} wet tracks, {(lengths-1).sum():,} steps, {len(packed)/1048576:.2f} MiB")
    destination.write_bytes(packed)
    data = gzip.compress(vapour.tobytes(),compresslevel=7,mtime=0)
    print(f"{len(data)/1048576:.2f} MiB liquid volume")
    (destination.parent / "spume.bin.gz").write_bytes(data)


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--pack", type=Path, help="use the supplied raw water simulation")
    opts = args.parse_args()
    if not opts.pack:
        compute()
    pack(opts.pack or raw)
