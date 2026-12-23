// Geometry, braking envelope and a lap clock sampled once for each circuit.
// The inverse curvature pass uses world-space chords so elevation and camber
// don't introduce fictitious lateral demand at the crests.
export const clamp = (x, lo, hi) => x < lo ? lo : x > hi ? hi : x;
export const sat = x => clamp(x,0,1);
export const lerp = (a,b,t) => a+(b-a)*t;
export const wrap = (x,L) => x - L*Math.floor(x/L);
export const signedDistance = (x,L) => x - L*Math.floor(x/L+.5);
export const G=9.81, MASS=784, WB=3.4, R=.35, W=.95;
const {sqrt,abs,atan2,min,max}=Math;
const paths = new WeakMap();

export function racingPath(track) {
  if(paths.has(track)) return paths.get(track);
  const centre=build(track);
  // Compute both passing lines before the first frame. Each has its own
  // smooth curvature and brake envelope, including on alternate-radius turns.
  const right=build(track,1,centre),left=build(track,-1,centre);
  centre.lane=side=>side>0?right:left;
  paths.set(track,centre);
  return centre;
}

function build(track,side=0,centre=null) {
  const L=track.length, n=Math.round(L), ds=L/n;
  const a=()=>new Float64Array(n), off=a(), lim=a(), low=a(), X=a(), Z=a(), error=a(), angle=a(),
    k=a(), curve=a(), segment=a(), cap=a(), limit=a(), pace=a(), time=a(), grade=a(), bank=a();
  const road=Array.from({length:n},(_,i)=>track.sample(i*ds));
  function sample(v,s) {
    const t=wrap(s,L)/ds, i=t|0;
    return lerp(v[i],v[i+1===n?0:i+1],t-i);
  }
  for(let i=0;i<n;i++) {
    const p=road[i];
    lim[i]=max(.25,min((p.half-1.38)*.72,3.25));
    low[i]=-lim[i];
    if(side){
      const wide=Math.max(1.3,p.half-1.68);
      low[i]=side>0?1.3:-wide;
      lim[i]=side>0?wide:-1.3;
    }
    off[i]=clamp(side?1.95*side+.31*centre.line(i*ds):track.line?.(i*ds)||0,low[i],lim[i]);
    grade[i]=p.grade||0; bank[i]=p.bank||0;
  }
  function project() {
    for(let i=0;i<n;i++){
      const p=road[i];
      X[i]=p.x+p.rx*off[i]; Z[i]=p.z+p.rz*off[i];
    }
  }
  // Minimise the change of heading at several spatial frequencies. Gradient
  // descent on the squared chord error moves the apex and both shoulders.
  for(const stride of [24,14,8,4,2,1]){
    if(stride>=n/3) continue;
    for(let pass=0;pass<40;pass++) {
      project();
      for(let i=0;i<n;i++){
        const l=(i+n-stride)%n,r=(i+stride)%n,p=road[i];
        error[i]=((X[l]+X[r]-2*X[i])*p.rx+(Z[l]+Z[r]-2*Z[i])*p.rz)*.5;
      }
      for(let i=0;i<n;i++){
        const l=(i+n-stride)%n,r=(i+stride)%n;
        const gradient=error[i]-.5*(error[l]+error[r]);
        off[i]=clamp(off[i]+gradient*.36-.012*(2*off[i]-off[l]-off[r]),low[i],lim[i]);
      }
    }
  }
  project();
  for(let i=0;i<n;i++) {
    const l=(i+n-2)%n,r=(i+2)%n,p=road[i],j=(i+1)%n;
    const x=X[r]-X[l], z=Z[r]-Z[l];
    angle[i]=atan2(x*p.rx+z*p.rz,x*p.tx+z*p.tz);
    const dx=X[j]-X[i],dz=Z[j]-Z[i];
    segment[i]=max(.2,sqrt(dx*dx+dz*dz));
    const ux=X[i]-X[l],uz=Z[i]-Z[l],vx=X[r]-X[i],vz=Z[r]-Z[i];
    k[i]=2*(ux*vz-uz*vx)/max(.1,sqrt((ux*ux+uz*uz)*(vx*vx+vz*vz)*(x*x+z*z)));
  }
  for(let i=0;i<n;i++) {
    let sum=0;
    for(let j=-3;j<=3;j++) sum+=k[(i+j+n)%n]*(4-abs(j));
    const c=curve[i]=sum/16;
    const mu=1.42;
    const effective=abs(c)-mu*2.35/MASS;
    limit[i]=cap[i]=effective<=0?95:clamp(sqrt(G*(mu-Math.sign(c)*bank[i])/effective),8,95);
  }
  // Backward integrate the distance needed to brake into each corner, leaving
  // longitudinal reserve for combined cornering, the shift cut and driver delay.
  for(let i=2*n-1;i>=0;i--){
    const j=i%n, next=(j+1)%n,v=cap[next],v2=v*v;
    const turn=sat(abs(curve[next])*v2/(16.8+.0052*v2));
    const decel=(14+.00365*v2)*sqrt(max(.15,1-turn*turn))+G*grade[j];
    cap[j]=min(cap[j],sqrt(v2+2*segment[j]*decel));
  }
  // Forward pass gives credible velocities for rolling starts throughout a lap.
  let v=30;
  for(let j=0;j<2*n;j++){
    const i=j%n;
    v=pace[i]=min(cap[i],v);
    const acc=min(11.5+.003*v*v,660000/(MASS*max(5,v)))-.00088*v*v-G*grade[i];
    v=sqrt(v*v+2*acc*segment[i]);
  }
  let lap=0;
  for(let i=0;i<n;i++){
    time[i]=lap; lap+=2*segment[i]/(pace[i]+pace[(i+1)%n]);
  }
  function clock(s) {
    const t=wrap(s,L)/ds,i=t|0;
    return Math.floor(s/L)*lap+lerp(time[i],i===n-1?lap:time[i+1],t-i);
  }
  function advance(s,seconds) {
    const t=clock(s)+seconds, target=wrap(t,lap);
    let start=0,end=n;
    while(end-start>1){
      const mid=(start+end)>>1;
      if(time[mid]<=target) start=mid; else end=mid;
    }
    return Math.floor(t/lap)*L+(start+(target-time[start])/((end===n?lap:time[end])-time[start]))*ds;
  }
  const path={lap,clock,advance,line:s=>sample(off,s),yaw:s=>sample(angle,s),
    k:s=>sample(curve,s),target:s=>sample(cap,s),pace:s=>sample(pace,s),
    limit:s=>sample(limit,s),span:s=>sample(segment,s),grade:s=>sample(grade,s)};

  return path;
}
