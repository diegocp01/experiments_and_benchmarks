from common import *

people = [('Washington', -22, -13, 4.4, 18, -2), ('Jefferson', -7, -3.6, 2, 19, 8),
          ('Roosevelt', 7, .7, -1.7, 14, -4), ('Lincoln', 22, -5.1, .5, -6, 2)]


def portrait(i, m, n, stone):
    name, X, Y, Z, yaw, pitch = people[i]
    w, j, t, l = [int(i == k) for k in range(4)]
    # Use latitude cross sections. Most of the angular samples go to the face.
    u = np.linspace(-1, 1, m, endpoint=False)[None, :]
    angle = 1.88*u+(pi-1.88)*u**5
    z = np.linspace(-16.5, 9.96, n)[:, None]
    width = H(z, -16.5, 6.3, -12, 5.4, -10, 5.2, -9.2, 5.4, -7.7, 5.75, -5, 5.94, -2,
              6.43, 0, 6.35, 2.2, 6.5, 5, 6.45, 7.4, 5.65, 8.9, 4, 9.6, 2.5, 10, .68)
    width *= 1+.056*t-.093*l-.039*j+.055*w
    width += S(z, -5, -8)*(.81*t-.4*j-.15*l)
    x = width*sin(angle)
    # Chin and mandibular angle
    a = abs(x)
    h = cos(angle)
    jaw = -9.35+1.7*(a/6)**1.8+.25*t-.46*l
    chin = S(z, jaw-1.4, jaw+.15)
    depth = H(z, -16.5, 2, -12, 2.6, -10, 3.15, -9, 3.42, -8, 3.50, -6, 3, -
              2, 2.55, 1, 2.42, 4, 2.2, 7, 1.85, 8.6, 1.0, 9.5, -.8, 10, -3)
    base = H(z, -16.5, 5, -10, 5.8, -7, 6.2, -3, 7, 0, 7.6, 4.5, 7.9, 7, 6.65, 9, 4.1, 10, 1)
    r = base*h
    r += S(h, .02, .85)*depth*(chin-1)
    # Plane of the cheeks and forehead
    r += S(h, .08, .85)*(.44*G((z-3.6)/2.9)+.32*G((z+1.9)/1.32))
    z = z+.10*sin(.55*x+.9*i)*G(z/6)
    eyeD = [2.47, 2.4, 2.49, 2.34][i]
    b = a-eyeD
    def g(cx, cz, sx, sz): return G((a-cx)/sx)*G((z-cz)/sz)
    f = -1.51*g(2.65, 0, 2.04, 1.17)-.48*g(5.4, 1.4, 1.12, 1.86)
    f += .8*g(4, -1.56, 1.57, 1.06)-(.54+.65*l)*g(4.6, -3.95, 1.43, 1.65)
    f += .58*g(0, -4.95, 3.15, 1.87)+.45*g(2.03, -4.0, 1.22, 1.43)
    # Supraorbital ledges
    brow = .76+.19*j+(.43+.17*j)*G((a-3.28)/1.76)-.16*G((a-1.2)/.78)
    f += (1.02+.2*l+.22*w)*G((z-brow)/.63)*G((a-2.3)/2.62)
    f += .41*g(0, 1.1, .91, 1.36)-.097*g(.48, 1.96, .15, .62)
    f -= .13*G((z-brow+.47)/.13)*G((a-2.4)/1.72)
    # palpebral opening, orbital rim, cut pupils with proud glint
    ez = z+.05+.18*t+.09*l+.055*b-.06*j
    q = b/(1.44-.1*t)
    arc = mx(0, 1-q*q)
    top = (.467+.09*j-.05*t)*arc+.032-.06*q
    low = -(.30-.04*t)*arc+.035-.06*q
    rim = S(abs(q), 1.16, .84)
    f += .57*G(b/1.49)*G((ez+.08)/.86)
    f -= .34*G((ez-top-.23)/.145)*rim
    f += .29*G((ez-top-.04)/.122)*rim+.22*G((ez-low+.103)/.122)*rim
    f -= .32*G((ez-top+.091)/.087)*rim+.178*G((ez-low-.033)/.073)*rim
    f -= .23*G((ez-low+.49+.12*G(b))/.123)*G(b/1.54)
    f += .24*G((ez-low+.7)/.28)*G(b/1.77)
    iris = sqrt((b+.08-.10*np.sign(x))**2+(ez-.085)**2)
    f += (-.866*S(iris, .445, .327)+.64*G((b+.13)/.12)*S(ez, -.08, .08)) * \
        S(ez, low-.05, low+.08)*S(ez, top+.045, top-.083)
    # bridge, lateral cartilage and septum
    tip = -3.46+.28*t-.28*l
    v = z-tip
    d = H(v, -1, 0, -.56, .06, -.23, 1, .02, 2.69, .39, 2.97, .96,
          2.66, 2, 2, 3.25, 1.16, 4.46, .45, 5.2, 0, 6, 0)
    nw = P(v, -.54, .26, 0, .75, .54, .93, 1.92, .75, 3.2, .65, 4.9, 1)+.07*t-.065*l
    f += d*(1.11+.1*w+.06*l-.1*t)*(.50*G(a/nw)+.50*S(a/nw, 1.64, .4))
    f += 1.36*G((a-1.10-.13*t)/.595)*G((v-.44)/.54)
    f -= .28*G((a-1.67-.1*t+.16*v)/.125)*G((v-.34)/.49)
    f -= .68*G((a-.99-.1*t)/.401)*G((v-.047-.205*(a-1))/.166)
    f += .51*G(a/.34)*G((v+.18)/.39)
    # philtrum and nasolabial folds
    f += .235*G((a-.42+.11*(v+.44))/.22)*G((v+.88)/.67)
    crease = a-2.06+.62*v+.11*v*v
    f -= (.235+.12*l)*G(crease/.155)*G((v+1.48)/1.92)
    f += .29*G((crease-.39)/.43)*G((v+1.38)/1.63)
    line = -5.77-.14*l+.29*t-.26*w*(a/2.6)**2+.09*j*a-.10*G(a/.39)-.07*sin(x*.94)
    p = z-line
    span = [2.53, 2.48, 2.76, 2.68][i]
    edge = S(a, span+.24, span-.86)
    f += edge*(.47*G((p-.245)/.254)+.535*G((p+.34)/.36)-.453*G(p/.096)-.286*G((p+.901)/.206))
    f -= .27*G((a-span+.18)/.24)*G((p+.09)/.34)
    f += (1.22+.32*w+.1*j)*g(0, -8.01, 2.83, 1.16)+.4*g(1.1, -8.0, 1.24, 1.16)
    f -= .05*g(0, -8.34, .35, .46)
    if t:
        ring = sqrt((b/1.98)**2+((ez+.22)/1.68)**2)
        f += .54*G((ring-1)/.078)+.43*g(0, .39, 1.19, .19)-.16*G((ring-.889)/.046)
        f += .17*G((ez-.31)/.117)*S(a, 4, 4.5)
        must = z+4.36+.119*a**1.87
        f += S(a, 3.46, 2.75)*(1.14*G(must/.743)+.4*G((must+.38)/.42)+.062*sin(12*a+4*z+sin(3*a))*G(must/.77))
        f -= .23*G((must+.78)/.118)*S(a, 3.48, 2.76)
    if l:
        beard = S(z, -6.23+.108*a**2, -7.39+.108*a**2)*chin
        f += beard*(.91+.1*cos(a*5+sin(z*2.1))+.045*cos(a*12+sin(z*2.8)*1.83))
        f += .56*g(5.09, -4.63, .69, 2.65)
        f -= .19*g(2.22, -2.47, .26, 1.26)
    r += f*S(h, .06, .52)
    # swept masses of hair
    hairline = 6.32+.86*j-.77*l-.83*t-.076*a*a-.43*cos(x*1.1+i)+(.165*w-.086*j-.26*l)*x
    hair = mx(S(z, hairline-.24, hairline+.34), S(h, .53, .19)*S(z, -5.1, -2.2))
    wave = .72*sin(1.04*x+.42*z+i)+.32*sin(z*1.74-x*.93)
    curl = sin(2.7*(z+wave+i)+x*.63)
    flow = sin(1.96*x+z+wave*3)
    relief = (1-.64*t)*(.84+(.27*j+.16*l)*wave+.24*curl+.176*flow+.077*sin(11*z+5*wave+x))*hair
    # Broken locks and planar tool cuts
    relief += hair*(.28*noise(x*.67, r*.67, z*.78, i+1, True)+.14*noise(x*1.3, r*1.3, z*1.47, 3, True))
    relief += hair*(.21*j+.14*l)*sin(angle*21+sin(z*2))
    # Taper the swept cuts into a weathered, solid crown without a pole seam.
    crown = S(z, 7.8, 9.98)
    relief *= 1-.92*crown
    relief += hair*S(h, .51, .05)*(.39*noise(r*.64, x*.37, z*.64, i+22, True)-.183*curl)
    relief *= 1-.56*crown
    r += relief*h
    x = x+relief*sin(angle)
    z = z+S(z, 6, 10)*relief*.58
    # upper neck runs back into country rock
    r += S(z, -10, -16)*1.42
    x = x*(1+S(z, -9, -16)*.44)
    r += S(z, -9.25, -14)*(.31*sin(.81*x+.39*z)+.12*cos(1.51*x-z)+.04*sin(12*x+3*z))
    r += S(h, .32, -.58)*(-3.75)*(1-.82*crown)
    if w:
        r += S(z, -8.6, -15)*(.85+1.72*G((x+3.7)/.94)+1.32*G((x-3)/.95))
    if j:
        r += .35*G((a-4.7)/1.39)*G((z+5.2)/1.87)
    # Increase the mass of rock behind the ears and break up the silhouette.
    side = S(h, .5, -.18)*S(z, -8, -5)
    irregular = (.68*noise(x/2, r/2, z/2, i, True)+.24*noise(x, r, z, 8, True)+.19 *
                 noise(x*2, r*2, z*2, 7, True))*mx(side, hair*.68)
    irregular *= 1-.85*crown
    # shallow helix cut, partly buried where the hair meets the natural cliff
    e = sqrt(((r+.42)/.86)**2+((z+1.99)/1.72)**2)
    irregular += S(h, .57, .12)*(.419*G((e-.85)/.22)-.15*G(e/.51))
    x += sin(angle)*irregular
    r += h*irregular
    r += .019*noise(x*2.1, r*2.1, z*2.1, 6, True)+.007*noise(x*7, r*7, z*7, 8, True)
    z = z*(1+.04*w+.06*l-.065*t)
    r -= S(z, -12.1, -16.5)*8.2
    yaw, pitch = np.radians([yaw, pitch])
    rr = r*cos(pitch)-z*sin(pitch)
    return mesh(name, stack(X+x*cos(yaw)+rr*sin(yaw), Y+x*sin(yaw)-rr*cos(yaw), Z+z*cos(pitch)+r*sin(pitch)), grid(n, m, True, True), stone, True)
