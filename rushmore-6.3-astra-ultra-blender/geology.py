from common import *


def ground(x, y):
    X = x*.81
    Y = y-14
    d = np.hypot(X, Y)
    r = noise(x/41, y/37, 0)
    r2 = noise(x/123, y/101, 3)
    land = -104+84*G(d/90)+16*r+28*r2+4*noise(x/12, y/12, 0)+.95*noise(x/3, y/3, 2) + \
        S(d, 235, 755)*(53+86*noise(x/254, y/276, 13)+39*noise(x/76, y/85, 1))

    talus = -8-.84*d+6*r+2*noise(x/6, y/6, 1)
    terrace = -72+28*G((x-43)/45)*G((y+116)/23)+7*r+1.2*noise(x/5, y/5, 1)
    return mx(land, mx(talus, mx(terrace-120*S(d, 138, 278), -68-1.2*mx(d-85, 0))))


def cleft(p, thin=.10):
    t = p-np.floor(p)
    return t-S(t, 1-thin, 1)-.48


def breakage(x, y, z):
    fl = noise(x*.16, y*.16, z*.17, 2, True)
    c = x+y*.37-z*.205+.7*fl
    h = z+.39*x-.21*y+fl*.7
    d = y-.41*x+.12*z+fl*.5
    joint = cleft(c/6.7)+.7*cleft(d/5.3)+.55*cleft(h/3.2)
    return joint*1.29+fl+noise(x*.42, y*.42, z*.51, 10, True)*.38+noise(x*1.2, y*1.2, z*1.5, 2, True)*.19+noise(x*3, y*3, z*4, 2, True)*.078


def massif(stone, m=880, n=320):
    a = np.arange(m)[None, :]*(2*pi/m)-pi
    u = np.linspace(0, 1, n)[:, None]
    # summit run, sloping pediment, saddle on the E flank
    x = 54*sin(a)
    y = 29-27*cos(a)
    front = S(cos(a), .16, .67)
    ztop = 6+3*noise(x/10, y/14, 0, 3)+4*noise(x/21, y/11, 4)+front * \
        (4*G((x+23)/17)-3*G((x-4)/16)) - 12*G((x-49)/11)
    z = -80+(ztop+80)*mn(1, u/.876)
    z += S(u, .876, 1)*(1+4*noise(x/13, y/13, 1))
    cut = S(u, .84, 1)*.97
    foot = S(z, -10, -70)
    x = x*(1+.94*foot-cut)
    y = 29+(y-29)*(1+1.46*foot-cut)
    y += front*P(x, -92, 0, -45, -6, -34, -15, -24, -14, -18, -
                 11, -8, -6, 7, -3, 23, -9, 33, -7, 56, 0)*(1-cut)
    y -= front*(3.8*G((x+21)/12)+3*G((x-19)/12))*S(z, -5, -18)
    x += .13*(z-7)+1.7*noise(x/11, y/10, z/12)
    q = breakage(x, y, z)+1.56*noise(x/7, y/7, z/19, 7, True)+2.5*noise(x/24, y/19, z/20, 8, True)
    x += sin(a)*q
    y -= cos(a)*q
    z += q*(.17+S(u, .82, .97))
    return mesh("Batholith", stack(x, y, z), grid(n, m, True, True), stone)


def crag(name, loc, size, stone, seed=1, m=54, n=82):
    X, Y, Z = loc
    sx, sy, sz = size
    a = np.arange(m)[None, :]*(2*pi/m)-pi
    u = np.linspace(0, 1, n)[:, None]
    z = Z+sz*(u*2-1)
    factor = 1-.18*u-.3*S(u, .932, 1)
    x = X+sx*factor*np.sign(sin(a))*abs(sin(a))**.69+.153*(z-Z)
    y = Y-sy*factor*np.sign(cos(a))*abs(cos(a))**.69-.049*(z-Z)
    r = mn(1, sx/7)*(1.74*breakage(x, y, z)+2.12*noise(x/4, y/4, z/8, seed, True))
    return mesh(name, stack(x+sin(a)*r, y-cos(a)*r, z+1.1*r-.37*(x-X)), grid(n, m, True, True), stone)


def pillars(stone):
    rng = np.random.default_rng(861)
    for i in range(102):
        a = rng.uniform(0, 2*pi)
        x = 58*sin(a)
        y = 27-34*cos(a)
        if y < 12 and abs(x) < 38:
            continue
        x += rng.uniform(-9, 9)
        y += rng.uniform(-9, 8)
        top = 10-abs(x)*.38+rng.uniform(-17, 6)+8*G((x+39)/8)
        s = rng.uniform(3, 14)
        crag("Jointed spine", (x, y, (top-95)*.5), (s, s*rng.uniform(.63, 1.52), (top+95)*.5), stone, i)
    for X, Y, Z, sx, sy in [(-40, -5, 5, 10, 8), (-46, -3, 2, 7, 9), (-36, -12, 1, 6, 6), (-31, -14, -2, 6, 6), (31, -3, 5, 5, 6), (36, 0, 3, 9, 8), (41, -4, 0, 7, 6), (43, 4, 3, 6, 8), (-17, 29, 15, 14, 11), (-28, 27, 14, 10, 9), (13, 32, 12, 10, 10)]:
        crag("Outcrop", (X-3., Y, (Z-66)/2), (sx, sy, (Z+66)/2), stone, 42+X, 96, 144)
    for i in range(38):
        x = rng.uniform(-48, 46)
        y = -12+min(x, 0)*.31+rng.uniform(-7, 2)
        top = -13+rng.uniform(-17, 1)-.12*x
        if abs(x+23) < 8:
            top -= 8
        s = rng.uniform(2.4, 8.1)
        crag("Footwall", (x, y, (top-78)/2), (s, s*.86, (top+78)/2), stone, i+170)


def terrain(mat):
    s = np.linspace(-1, 1, 641)
    s = 188*s+1800*s**5
    x, y = np.meshgrid(s, s)
    return mesh("Black Hills", stack(x, y, ground(x, y)), grid(len(s), len(s)), mat, True)


def apron(stone):
    # Slabs that continue below the cuts. Ridgeline follows the four jaw heights.
    m, n = 560, 148
    a = np.linspace(-pi, pi, m, endpoint=False)[None, :]
    u = np.linspace(0, 1, n)[:, None]
    x = 42*sin(a)
    ztop = P(x, -42, -10, -32, -7, -22, -9, -15, -7, -8, -8, 1, -6, 9, -12, 15, -9, 22, -10, 32, -4, 42, -12)
    z = ztop-40*(1-u)+noise(x/3, a*3, u, 23)*1.6
    x = x*(1+.36*(1-u))+.11*(z+12)
    front = S(cos(a), .18, .62)
    lip = P(x, -60, -9, -38, -14, -30, -21, -22, -23, -17, -22, -12, -
            14, -3, -10, 6, -6, 14, -8, 21, -13, 26, -14, 35, -11, 55, -6)
    y = 8-12*cos(a)+front*(lip+4-19*(1-u)**1.28+6*S(u, .91, 1))
    q = breakage(x, y, z)*1.7+1.7*noise(x/6, y/9, z/10, 32, True)
    return mesh('Pediment', stack(x+.45*q, y-q, z+.41*q), grid(n, m, True, True), stone)


def talus(stone):
    # Angular slabs on the scree fan and ledges
    rng = np.random.default_rng(3392)
    R = rng.uniform
    count = 14100
    a = R(-pi, pi, count)
    d = R(34, 99, count)
    x = 1.05*d*sin(a)
    y = 12-d*cos(a)
    z = ground(x, y)
    size = R(.37, 1.10, count)**3*(.82+1.30*G((d-49)/21))
    h = R(.54, 1.42, count)
    start = np.arange(count)*12
    b = R(0, 2*pi, count)
    ca, sa = cos(b), sin(b)
    v = []
    f = []
    tilt = R(-.85, .85, count)
    for layer in range(3):
        for q in range(4):
            k = q+layer*4
            u = (1 if q in (0, 1) else -1)*size*R(.63, 1.24, count)
            w = (1 if q in (1, 2) else -1)*size*R(.45, .91, count)
            if layer == 2:
                u *= R(.41, .86, count)
                w *= R(.45, .87, count)
            v.append(stack(x+u*ca-w*sa, y+u*sa+w*ca, z+size*h *
                     [-1, .32, .68][layer]*R(.65, 1.29, count)+u*tilt+w*.22))
            j = start+k
            if layer < 2:
                p = j+(1 if q != 3 else -3)
                f.append(stack(j, p, p+4, j+4))
    f.extend([stack(start+3, start+2, start+1, start), stack(start+8, start+9, start+10, start+11)])
    o = mesh('Fallen blocks', np.stack(v, 1), np.stack(f, 1).reshape(-1, 4), stone)
    o.data.polygons.foreach_set('use_smooth', np.zeros(len(o.data.polygons), bool))
