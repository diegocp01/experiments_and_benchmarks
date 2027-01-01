import * as T from 'three';

// Adaptive strip for the section of ocean well ahead of the bow. Replaces
// only the sparse off-ship end of the existing grid. The shoreward row uses
// its exact x positions, extends to the same horizon and shares its shader.
export function refineSea(scene, ocean) {
  const base = ocean.geometry;
  const { widthSegments: nx } = base.parameters;
  const firstRow = 108;
  const join = base.attributes.position.getZ(firstRow * (nx + 1));
  let patch = null,
    refined = false,
    active = null;
  const u = ocean.material.uniforms;
  u.joinStation = { value: join };
  u.originShift = { value: new T.Vector2() };
  u.entry = { value: new T.Vector4(0, 0, -10, 0) };
  return (op) => {
    const enabled = !!op?.drop;
    if (enabled) {
      const { hit, impact, drop } = op;
      if (active !== drop) {
        active = drop;
        // Centre a vertex, including orbital displacement, on first contact.
        const { parameter: p } = drop;
        let nearX = 0;
        for (let i = 0; i <= nx; i++) {
          const x = base.attributes.position.getX(i);
          if (Math.abs(x - p.x) < Math.abs(nearX - p.x)) nearX = x;
        }
        u.originShift.value.set(p.x - nearX, p.z - hit.z);
      }
      u.entry.value.set(hit.x, hit.z + drop.drift * Math.max(0, impact), impact, drop.small ? 0.445 : 1);
    } else u.entry.value.set(0, 0, -10, 0);
    if (enabled === refined) return;
    if (enabled && !patch) {
      const n = 448,
        grid = new T.PlaneGeometry(2, 2, nx, n);
      grid.deleteAttribute('uv');
      grid.deleteAttribute('normal');
      const p = grid.attributes.position;
      for (let j = 0; j <= n; j++)
        for (let i = 0; i <= nx; i++)
          p.setXYZ(j * (nx + 1) + i, base.attributes.position.getX(i), -1, (2 * j) / n - 1);
      patch = new T.Mesh(grid, ocean.material);
      patch.name = 'Open-sea entry · refined swells';
      patch.frustumCulled = false;
      patch.renderOrder = ocean.renderOrder;
      scene.add(patch);
    }
    const start = enabled ? firstRow * nx * 6 : 0;
    base.setDrawRange(start, base.index.count - start);
    if (patch) patch.visible = enabled;
    refined = enabled;
  };
}

export const entryVertex = /*glsl*/ `
  uniform vec4 entry;
  uniform float joinStation;
  uniform vec2 originShift;
  vec3 openGrid(vec3 p){
    if(p.y>-.5)return p;
    float a=abs(p.z);
    float endZ=p.z>0.?joinStation:-30825.;
    float z=entry.y+26.*p.z+sign(p.z)*84.*pow(a,5.)+
      (endZ-entry.y-sign(p.z)*110.)*pow(a,p.z>0.?16.:28.);
    vec2 adjust=originShift*(1.-smoothstep(.41,.93,a));
    return vec3(p.x+adjust.x,0.,p.z==1.?joinStation:z+adjust.y);
  }
  // Surface cavity, collapsing rim and dispersing gravity-wave packet.
  // Return both height and its radial derivative for the reflection normal.
  vec3 entryWave(vec2 p){
    if(entry.w<.01||entry.z<0.||entry.z>4.4)return vec3(0.);
    float scale=entry.w;
    float t=entry.z/sqrt(scale);
    vec2 off=(p-entry.xy)/scale;
    off.y+=2.1*(1.-exp(-t*3.43));
    off.y*=.78;
    float r=length(off);
    if(r>25.)return vec3(0.);
    float pulse=smoothstep(0.,.034,t)*(1.-smoothstep(2.4,4.35,entry.z));
    float front=.46+3.02*t;
    float q=r-front;
    float decay=pulse*exp(-.64*t);
    float spread=.39+.321*t;
    float ring=.39*exp(-q*q/(spread*spread))*decay;
    float phase=5.5*q-(1.18/(1.+t))*q*q;
    float waves=.125*exp(-q*q/(4.+3.*t))*decay;
    float it=1./(.87+.643*t);
    float dip=-.39*exp(-r*r*it)*pulse*exp(-2.2*t)*cos(7.14*t);
    float h=ring+dip+waves*cos(phase);
    float dh= -2.*q*ring/(spread*spread)-2.*r*it*dip-
      waves*(sin(phase)*(5.5-(2.36/(1.+t))*q)+cos(phase)*2.*q/(4.+3.*t));
    return vec3(h*scale,dh*off/max(r,.068)*vec2(1.,.78));
  }
`;
export const entryFoam = /*glsl*/ `
  // Bubbles are shaded on the displaced surface, in the moving sea frame.
  if(entry.w>.01&&entry.z>=0.&&entry.z<4.4&&distance(p,entry.xy)<37.){
    float t=entry.z/sqrt(entry.w);
    vec2 d=(p-entry.xy)/entry.w;
    d.y+=2.14*(1.-exp(-3.51*t));
    vec2 flow=d*vec2(1.,.78);
    vec2 dir=flow/max(.1,length(flow));
    vec2 a=flow-dir*min(length(flow)*.48,t*2.26);
    vec4 ed=texture2D(foam,a*.138+time*.06);
    vec4 lac=texture2D(foam,a*.343+.24*ed.xy);
    vec4 grit=texture2D(foam,a*2.61+lac.xy*.31);
    float r=length(flow+(ed.xy-.5)*(.376+t*2.27)+(lac.xy-.5)*1.236);
    float age=1.-smoothstep(2.16,4.31,entry.z);
    float wall=exp(-pow(abs(r-.46-3.02*t)/(.49+.49*t),2.));
    float haze=exp(-r*r/(1.35+13.*t*t));
    float churn=exp(-r*r/(1.12+7.7*t));
    float ray=exp(-d.x*d.x/(.66+1.57*t)-pow(abs(d.y+min(4.3,6.*t)),2.)/7.);
    float laceMask=smoothstep(.27,.661,.313*lac.x+.46*lac.a+.46*grit.x);
    float strength=age*smoothstep(.0,.046,t)*exp(-.358*t);
    float bubbles=strength*(wall*.933+churn*.924+ray*.54+haze*.25);
    float inside=clamp(.6*bubbles,0.,1.);
    foamLight=mix(foamLight,.59+.54*grit.r+.28*ed.r,inside);
    froth+=bubbles*(.045+.769*laceMask);
    aeration=min(1.,aeration+strength*(.63*haze+.55*wall+churn*.629)*(.348+laceMask*.51+grit.g*.46));
    col*=1.-.33*inside;
  }
`;
