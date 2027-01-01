"""Metric surface swatches. Run with CuPy on CUDA. No external textures or models."""

from pathlib import Path
import numpy as np
import cupy as c
from cupyx.scipy.ndimage import map_coordinates

out = Path("out")
out.mkdir(exist_ok=True)
c.random.seed(65065)
n = 4096
print(c.cuda.runtime.getDeviceProperties(0)["name"])


def norm(t):
    return (t - t.mean()) / (t.std() + 1.0e-7)


def sat(t):
    return c.clip(t, 0, 1)


def rand():
    return c.random.standard_normal((n, n), dtype=c.float32)


y, x = c.indices((n, n), dtype=c.float32)
fy = c.fft.fftfreq(n).astype("f")[:, None]
fx = c.fft.rfftfreq(n).astype("f")[None, :]


def field(s, t=None, r=None):
    if t is None:
        t = s
    return c.fft.irfft2(
        c.fft.rfft2(rand() if r is None else r)
        * c.exp(-19.73921 * ((s * fx) ** 2 + (t * fy) ** 2))
    )


def band(*args):
    return norm(field(*args))


def write(name, *layers):
    res = []
    for q in layers:
        assert c.isfinite(q).all()
        if q.shape == (n, n):
            q = q.reshape(n // 2, 2, n // 2, 2).mean((1, 3))
        res.append(c.rint(255 * sat(q)).astype("u1"))
    data = c.stack(res, -1)
    print(name, data.shape, c.asnumpy(data.mean((0, 1))), c.asnumpy(data.std((0, 1))))
    c.asnumpy(data).tofile(out / (name + ".raw"))


def shift(f, dx, dy):
    return map_coordinates(
        f, c.stack([y + dy, x + dx]), order=1, mode="grid-wrap", prefilter=False
    )


# Hard-edged islands of aggregate, and bubble rafts stretched by shear.
# Periodic jittered Voronoi lengths, with one random value per grain.
def cells(m, dx, dy):
    p = (x + dx) * (m / n)
    q = (y + dy) * (m / n)
    a = c.floor(p).astype("i")
    b = c.floor(q).astype("i")
    p = p - c.floor(p)
    q = q - c.floor(q)
    centers = c.random.uniform(0.04, 0.96, (3, m, m)).astype("f")
    d1 = c.full_like(p, 9)
    d2 = d1
    shade = p
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            rx, ry, k = centers[:, (b + j) % m, (a + i) % m]
            d = (p - i - rx) ** 2 + (q - j - ry) ** 2
            shade = c.where(d < d1, k, shade)
            d2 = c.minimum(d2, c.maximum(d, d1))
            d1 = c.minimum(d, d1)
    return c.sqrt(d1), c.sqrt(d2) - c.sqrt(d1), shade


def nonskid():
    # 1.28 m of textured epoxy, with angular particles in a rolled bed.
    rad, edge, key = cells(418, 0.61 * band(1.7), 0.66 * band(1.7))
    clusters = band(67, 137)
    blades = band(2.2, 28)
    crest = sat(
        (0.43 - 0.27 * rad + 0.37 * key + 0.057 * blades + 0.051 * clusters)
        * sat(5 * edge + 0.12)
    )
    scratches = band(1.65, 13)
    bed = sat(0.42 + 0.098 * blades + 0.077 * band(4.1, 11) + 0.064 * clusters)
    h = c.maximum(bed, crest) + 0.026 * rand()
    pits = sat(0.5 - 0.33 * band(5.2) - 0.19 * key - 0.45 * clusters)
    peel = sat(
        (
            0.4 * pits
            + 0.28 * band(17)
            + 0.25 * band(2.56)
            + 0.115 * scratches
            + 0.15 * clusters
            - 0.51
        )
        * 3.8
    )
    write(
        "epoxy",
        0.5 + 1.5 * (h - h.mean()),
        peel,
        0.49 + 0.14 * scratches + 0.112 * band(10, 72) + 0.082 * band(76, 277),
    )


def twill():
    # 16 cm. Diagonal 3/1 float, changes of tension, surface nap and dust.
    tension = band(63) + 0.13 * band(8)
    warp = x / 12.8 + 0.24 * tension + 0.039 * band(3)
    weft = y / 16 + 0.32 * band(76) + 0.057 * band(6)
    crossing = (c.floor(warp) - c.floor(weft)) % 4
    a = c.sin(c.pi * (warp % 1)) ** 0.65
    b = c.sin(c.pi * (weft % 1)) ** 0.68
    yarn = c.where(crossing < 1, b * (0.72 + 0.22 * a), a * (0.76 + 0.12 * b))
    loft = 0.59 * yarn + 0.10 * band(1.3, 6) + 0.051 * rand() + 0.03 * band(6, 1.11)
    fuzz = sat((band(1.1, 4) + 0.42 * band(7, 1.25) - 1.3) * 1.2)
    crease = band(66, 168) + 0.16 * band(19, 25)
    wrinkle = c.exp(-5.8 * (crease - 0.22) ** 2) - 1.5 * c.exp(-21 * crease**2)
    grime = band(29) + 0.51 * band(7) + 0.27 * band(2) + 0.87 * band(64, 241)
    write(
        "cotton",
        loft + 0.089 + fuzz * 0.28,
        0.5 + 0.178 * wrinkle + 0.063 * band(3, 42),
        0.5 + 0.129 * grime + 0.108 * fuzz,
    )


def steel():
    # A 6 x 10 m panel. Corrosion seeds and runoff move down the
    # sheet (positive raster Y) and deposit progressively less material.
    grain = band(1.31)
    patch = band(145, 186)
    pits = band(4, 5) + 0.47 * grain + 0.48 * band(13, 18) + 0.49 * patch
    oxide = sat((pits - 3.36) * 2.21)
    marks = sat((band(10, 6) + 0.41 * patch + 0.11 * grain - 2.815) * 2.5)
    drift = 0.37 * band(24, 172) + 0.139 * band(4, 17)
    source = marks + 0.72 * oxide
    runs = source
    for _ in range(122):
        runs = c.maximum(source, shift(runs, drift, -4) * 0.981)
    bleed = field(7, 27, runs)
    rivulet = sat(runs * 0.84 + bleed * 0.6 + 0.04 * grain)
    flake = sat((oxide + 0.4 * rivulet + 0.11 * grain + 0.13 * band(3) - 0.24) * 2.3)
    relief = band(1.1, 9) * 0.096 + 0.055 * grain + 0.065 * patch + 0.052 * band(16, 64)
    write("strake", 0.49 + relief - 0.34 * flake, rivulet, flake)


def alloy():
    # Abraded aircraft lacquer and elongated deposits trailing fasteners.
    fine = band(1.4)
    sand = band(4.2) + 0.46 * band(18, 24)
    haze = band(108) + 0.37 * band(22)
    primer = sat((sand + 0.75 * haze + 0.28 * fine - 2.84) * 2.4)
    splash = sat((band(6, 3) + 0.41 * band(29, 43) - 2.72) * 2.3)
    streak = splash
    bend = 0.42 * band(35, 152) + 0.09 * band(5, 25)
    for _ in range(98):
        streak = c.maximum(splash, 0.977 * shift(streak, bend, 5))
    rub = 0.117 * band(1.17, 29) + 0.048 * band(1.8, 4) + 0.053 * band(35, 94)
    mist = 0.5 + 0.119 * haze + 0.043 * sand
    write(
        "lacquer",
        0.5 + rub + 0.071 * fine - 0.285 * primer,
        mist - 0.36 * streak,
        0.68 * streak + 0.67 * primer,
    )


def spindrift():
    # Two scales of air pockets. Stretch and fold a foam patch with a
    # periodic divergence-free velocity field, then scatter smaller cells.
    stream = band(102) + 0.27 * band(36) + 0.059 * band(11.5)
    u = norm(c.roll(stream, -1, 0) - c.roll(stream, 1, 0))
    v = norm(c.roll(stream, 1, 1) - c.roll(stream, -1, 1))
    dx = c.zeros_like(x)
    dy = c.zeros_like(x)
    for j in range(20):
        dx, dy = dx + 1.75 * shift(u, dx, dy), dy + 3.41 * shift(v, dx, dy)
    r, e, k = cells(86, dx, dy)
    f, g, l = cells(312, dx * 0.51, dy * 0.51)
    small = sat((0.43 - f) * 7) * l
    void = sat((0.31 - e) * 6) * sat(1.41 - k - 0.38 * band(87))
    film = sat(1.0 - e * 5.9) * (0.38 + 0.62 * k)
    mesh = sat((film + 0.65 * small + 0.32 * void - 0.18) * 1.47)
    light = sat(0.63 + 0.25 * film - 0.39 * void + 0.26 * small + 0.075 * band(2.1))
    write("spume", mesh, light)


def rubber():
    # 24 x 160 m in coordinates relative to the angled centerline.
    # Paired wheels, slip on spin-up, intermittent transfer and taxi turns.
    w, h = 1536, 8192
    ox = c.arange(w, dtype="f")[None, :] / 64 - 12
    oz = c.arange(h, dtype="f")[:, None] * (160 / h) - 24
    gen = np.random.default_rng(6513)
    marks = c.zeros((h, w), dtype="f")
    for i in range(265):
        touchdown = gen.normal(96, 10)
        roll = gen.uniform(51, 92)
        start = gen.normal(0, 1.64)
        track = gen.uniform(1.31, 2.19)
        yaw = gen.normal(0, 0.013)
        age = gen.uniform(0.036, 0.154) if i > 26 else gen.uniform(0.22, 0.61)
        radius = gen.uniform(0.088, 0.165)
        d = touchdown - oz
        centre = (
            start
            + yaw * d
            + 0.012 * c.sin(0.928 * d + i)
            + gen.uniform(-0.0029, 0.0015) * c.maximum(d - 42, 0) ** 2
        )
        slip = c.exp(-c.maximum(0, d) / gen.uniform(2, 9))
        wear = (
            age
            * sat(d * 1.11)
            * sat((roll - d) * 0.15)
            * (0.179 + 0.821 * slip)
            * (0.87 + 0.13 * c.sin(d * 3 + i))
        )
        gap = c.abs(c.abs(ox - centre) - track) / radius
        marks += wear * sat((1.0 - gap) * 8) * (0.73 + 0.27 * c.cos(gap * 11.8))
    write("touchdown", 1.0 - c.exp(-2.8 * marks))


for job in (nonskid, twill, steel, alloy, spindrift, rubber):
    job()
    c.get_default_memory_pool().free_all_blocks()
