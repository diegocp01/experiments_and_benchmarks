import { bikeFlatHeight, bikePavementFaces } from './city.js';

const gravity = 9.81;
const limit = (v, low, high) => Math.max(low, Math.min(high, v));
function rollingProfile(tyre) {
  // Keep the outer hull of the measured tread. Recessed sidewall vertices
  // cannot be the first to meet a plane. Keep the centre of each band as well.
  const hull = [];
  for (const p of tyre.profile) {
    while (hull.length >= 2) {
      const a = hull[hull.length - 2], b = hull[hull.length - 1];
      if ((b[0]-a[0])*(p[1]-b[1]) > (p[0]-b[0])*(b[1]-a[1]) + 1e-9) break;
      hull.pop();
    }
    hull.push(p);
  }
  const rings = [];
  for (let i = 0; i < hull.length; i++) {
    const p = hull[i];
    rings.push(p);
    if (i && p[1] - hull[i - 1][1] > .02) {
      const a = hull[i - 1];
      rings.push([(p[0]+a[0])*.5, (p[1]+a[1])*.5]);
    }
  }
  return rings;
}

function wheelState(tyre) {
  return {
    rings: rollingProfile(tyre), radius: tyre.radius, footprint: Math.hypot(tyre.radius, tyre.halfWidth),
    bodyY: 0, velocity: 0, travel: 0, x: 0, y: 0, z: 0,
    floor: 0, contactX: 0, contactZ: 0, spin: 0, angularSpeed: 0,
  };
}

export function bikeDynamics(root) {
  const u = root.userData;
  return {
    rear: wheelState(u.tyres.rear), front: wheelState(u.tyres.front),
    pitch: 0, wheelbase: u.axles.front.x - u.axles.rear.x, rearPivot: u.pivot.position.y,
  };
}

// A point on a tread ring is (along, up) in the wheel's rolling plane.
// Its projection must lie in all three half-planes of the pavement triangle.
// The highest support for the hub is a linear function on the clipped disk:
// it is attained on the circumference, or on one of the triangle's edges.
const cuts = new Float64Array(9);
const faces = [];

function diskSupport(w, radius, baseX, baseZ, heading, bank, face, lateral) {
  const dx = baseX-face.x, dz = baseZ-face.z;
  const fX = heading.forwardX, fZ = heading.forwardZ;
  const tiltX = heading.sideX*bank.sin, tiltZ = heading.sideZ*bank.sin;
  // Barycentric coordinates, each of the form c + a*along + b*up.
  const u = face.ux*dx + face.uz*dz, v = face.vx*dx + face.vz*dz;
  const ua = face.ux*fX + face.uz*fZ, ub = face.ux*tiltX + face.uz*tiltZ;
  const va = face.vx*fX + face.vz*fZ, vb = face.vx*tiltX + face.vz*tiltZ;
  const base = face.y + face.by*u + face.cy*v + lateral*bank.sin;
  const alongSlope = face.by*ua + face.cy*va;
  const upSlope = face.by*ub + face.cy*vb - bank.cos;
  const slope = Math.hypot(alongSlope,upSlope);
  if (base + radius*slope <= w.floor) return;

  cuts[0]=u; cuts[1]=ua; cuts[2]=ub;
  cuts[3]=v; cuts[4]=va; cuts[5]=vb;
  cuts[6]=1-u-v; cuts[7]=-ua-va; cuts[8]=-ub-vb;
  const along = slope ? radius*alongSlope/slope : 0;
  const up = slope ? radius*upSlope/slope : 0;
  const record = (a,h) => {
    const height = base + alongSlope*a + upSlope*h;
    if (height <= w.floor) return;
    w.floor = height;
    w.contactX = baseX + fX*a + tiltX*h;
    w.contactZ = baseZ + fZ*a + tiltZ*h;
  };
  if (u+ua*along+ub*up >= 0 && v+va*along+vb*up >= 0 &&
      cuts[6]+cuts[7]*along+cuts[8]*up >= 0) {
    record(along,up);
    return;
  }
  for (let edge=0; edge<9; edge+=3) {
    const c=cuts[edge], a=cuts[edge+1], b=cuts[edge+2];
    const norm=Math.hypot(a,b);
    if (!norm || Math.abs(c) > radius*norm) continue;
    const distance = -c/norm, tx = -b/norm, ty = a/norm;
    const ax = distance*ty, ay = -distance*tx;
    let high = Math.sqrt(Math.max(0,radius*radius-distance*distance)), low = -high;
    for (let k=0; k<9; k+=3) {
      if (k===edge) continue;
      const start=cuts[k]+cuts[k+1]*ax+cuts[k+2]*ay, rate=cuts[k+1]*tx+cuts[k+2]*ty;
      if (rate > 1e-12) low = Math.max(low,-start/rate);
      else if (rate < -1e-12) high = Math.min(high,-start/rate);
      else if (start < -1e-10) { low=Infinity; break; }
    }
    if (low <= high) {
      const t = alongSlope*tx + upSlope*ty >= 0 ? high : low;
      record(ax + t*tx, ay + t*ty);
    }
  }
}

function support(w, x, z, heading, bank) {
  const level = bikeFlatHeight(x,z,w.footprint);
  w.floor = -Infinity;
  if (!Number.isFinite(level)) bikePavementFaces(x,z,w.footprint,faces);
  for (const [radius,lateral] of w.rings) {
    const baseX = x + heading.sideX*lateral*bank.cos;
    const baseZ = z + heading.sideZ*lateral*bank.cos;
    if (Number.isFinite(level)) {
      const height = level + lateral*bank.sin + radius*bank.cos;
      if (height > w.floor) {
        w.floor = height;
        w.contactX = baseX - heading.sideX*radius*bank.sin;
        w.contactZ = baseZ - heading.sideZ*radius*bank.sin;
      }
    } else {
      for (const face of faces) diskSupport(w,radius,baseX,baseZ,heading,bank,face,lateral);
    }
  }
}

// Each end carries a sprung mass. A wheel runs out of droop at full extension,
// leaves the ground and falls under gravity; upward travel absorbs the landing.
function spring(w, target, dt, snap) {
  if (snap) { w.bodyY = target; w.velocity = 0; return; }
  const omega = 17, damping = .77;
  const acceleration = Math.max(-gravity, omega*omega*(target-w.bodyY) - 2*damping*omega*w.velocity);
  w.bodyY += (w.velocity + acceleration*dt*.5)*dt;
  w.velocity += acceleration*dt;
}

function setTravel(w, range, verticalRatio) {
  const bumpStop = w.floor - range[1]*verticalRatio;
  if (w.bodyY < bumpStop) { w.bodyY = bumpStop; w.velocity = Math.max(0,w.velocity); }
  w.travel = limit((w.floor-w.bodyY)/verticalRatio, ...range);
  w.y = Math.max(w.floor, w.bodyY + w.travel*verticalRatio);
}

function rollWheel(w, lastX, lastY, lastZ, dt, speed, snap) {
  if (snap) { w.spin = 0; w.angularSpeed = speed/w.radius; return; }
  if (!dt) return;
  if (w.y - w.floor < .006) {
    const distance = Math.hypot(w.x-lastX, w.y-lastY, w.z-lastZ);
    w.angularSpeed = distance / (dt*w.radius);
  }
  w.spin -= w.angularSpeed*dt;
}

// Both ends of the interval have already been evaluated. Keep the feasible
// endpoint so an iteration limit can never leave a wheel inside a curb face.
function contactRoot(evaluate, low, lowGap, high, highGap) {
  for (let i = 0; i < 16; i++) {
    const fraction = limit(-lowGap / (highGap - lowGap), .12, .88);
    const trial = low + (high - low) * fraction;
    const gap = evaluate(trial);
    if (gap >= 0) {
      high = trial; highGap = gap;
      if (gap < .000005) return;
    } else {
      low = trial; lowGap = gap;
    }
    if (high - low < .000002) break;
  }
  evaluate(high);
}

export function stepBike(bike, path, yaw, lift, speed, dt, snap) {
  const { root, dynamics: d } = bike, u = root.userData, { rear, front } = d;
  const oldRX = rear.x, oldRY = rear.y, oldRZ = rear.z;
  const oldFX = front.x, oldFY = front.y, oldFZ = front.z;
  const heading = { forwardX: Math.cos(yaw), forwardZ: -Math.sin(yaw), sideX: Math.sin(yaw), sideZ: Math.cos(yaw) };
  const bank = { sin: Math.sin(bike.roll), cos: Math.cos(bike.roll) };
  const offset = bank.sin * d.rearPivot;
  rear.x = path.x + heading.sideX*offset;
  rear.z = path.z + heading.sideZ*offset;
  support(rear, rear.x, rear.z, heading, bank);
  spring(rear, rear.floor, dt, snap);
  const verticalRatio = bank.cos * Math.cos(d.pitch);
  setTravel(rear, u.suspensionRange.rear, verticalRatio);

  // A raked fork retracts rearwards under load. Solve travel and ground
  // contact together, since a few millimetres of axle movement can carry a
  // knob from the street onto the curb lip on the same physics tick.
  function projectFront(axles) {
    const dx = axles.front.x - axles.rear.x, dy = axles.front.y - axles.rear.y;
    const forward = dx*Math.cos(d.pitch) - dy*Math.sin(d.pitch);
    const up = dx*Math.sin(d.pitch) + dy*Math.cos(d.pitch);
    front.x = rear.x + heading.forwardX*forward + heading.sideX*bank.sin*up;
    front.z = rear.z + heading.forwardZ*forward + heading.sideZ*bank.sin*up;
    support(front, front.x, front.z, heading, bank);
  }
  projectFront(u.setSuspension(front.travel, rear.travel));
  spring(front, front.floor + d.wheelbase*Math.sin(lift)*bank.cos, dt, snap);
  function tryTravel(travel) {
    const axles = u.setSuspension(travel, rear.travel);
    const dx = axles.front.x - axles.rear.x, dy = axles.front.y - axles.rear.y;
    front.travel = travel;
    front.y = front.bodyY + travel*verticalRatio;
    const angle = (front.y - rear.y) / (bank.cos*Math.hypot(dx,dy));
    d.pitch = Math.asin(limit(angle, -.98, .98)) - Math.atan2(dy,dx);
    projectFront(axles);
    return front.y - front.floor;
  }
  const [extension, compression] = u.suspensionRange.front;
  const estimate = limit((front.floor - front.bodyY)/verticalRatio, extension, compression);
  const gap = tryTravel(estimate);
  if (gap < -.000002) {
    const atStop = tryTravel(compression);
    if (atStop >= 0) {
      contactRoot(tryTravel, estimate, gap, compression, atStop);
    } else {
      // With the fork on its bump stop, the remaining impulse raises the frame.
      const initial = front.bodyY;
      const raiseBody = height => { front.bodyY = height; return tryTravel(compression); };
      const upper = Math.max(initial-atStop, rear.y) + front.footprint;
      const upperGap = raiseBody(upper);
      contactRoot(raiseBody, initial, atStop, upper, upperGap);
      front.velocity = Math.max(0, front.velocity);
    }
  } else if (gap > .000002 && estimate > extension) {
    const atExtension = tryTravel(extension);
    if (atExtension < 0) contactRoot(tryTravel, extension, atExtension, estimate, gap);
  }
  const { rear: rearAxle } = u.axles;
  const rx = rearAxle.x, ry = rearAxle.y - d.rearPivot;
  const forward = rx*Math.cos(d.pitch) - ry*Math.sin(d.pitch);
  const up = d.rearPivot + rx*Math.sin(d.pitch) + ry*Math.cos(d.pitch);
  root.position.set(rear.x-heading.forwardX*forward-heading.sideX*bank.sin*up,
    rear.y-bank.cos*up, rear.z-heading.forwardZ*forward-heading.sideZ*bank.sin*up);
  root.rotation.set(bike.roll,yaw,0,'YXZ');
  u.wheelie(d.pitch);
  rollWheel(rear, oldRX, oldRY, oldRZ, dt, speed, snap);
  rollWheel(front, oldFX, oldFY, oldFZ, dt, speed, snap);
}
