import * as THREE from 'three';
import {bell as mound, clamp as sat, rng as randomFrom, s as ramp} from './math.js';

// Height in metres, shared by the terrain, roots of the pines and the camera.
const nx = new Float32Array(65536);
const nz = new Float32Array(65536);
{
  const random = randomFrom(540712);
  for (let i=0; i<nx.length; i++) {
    const a = random() * Math.PI * 2;
    nx[i] = Math.cos(a);
    nz[i] = Math.sin(a);
  }
}
function noise(x, z) {
  const i=Math.floor(x), j=Math.floor(z);
  const a=(i&255) + ((j&255)<<8), b=((i+1)&255) + ((j&255)<<8);
  const c=(i&255) + (((j+1)&255)<<8), d=((i+1)&255) + (((j+1)&255)<<8);
  x -= i; z -= j;
  const u = x*x*(3-2*x), v = z*z*(3-2*z);
  return 1.66 * ((1-v)*((1-u)*(nx[a]*x + nz[a]*z) + u*(nx[b]*(x-1) + nz[b]*z))
           + v*((1-u)*(nx[c]*x + nz[c]*(z-1)) + u*(nx[d]*(x-1) + nz[d]*(z-1))));
}

function foothills(x, z) {
  const crest = 98 + (x+44)*.22 + 7*noise(x*.021, 5.3);
  const near = 37 * mound((x+44)/36, (z-crest)/28);
  const east = 32 * mound((x-94+.2*z)/28, (z-11)/82);
  const west = 27 * mound((x+98+.05*z)/30, (z+19)/87);
  const back = 23 * mound((x-2)/73, (z+118-.13*x)/29);
  const shoulder = 23 * mound((x-72)/52, (z-100-.17*x)/37);
  const weather = 8 * noise(x*.018-1.9, z*.018+8)
                + 3 * noise((x+.4*z)*.049, (z-.4*x)*.049)
                + 1.2 * noise(x*.12, z*.12)
                + .44 * noise((x-z)*.17, (z+x)*.17);
  return Math.min(-34, -79 + near + east + west + back + shoulder + weather);
}

function hills(x, z, r) {
  // Two scales of warped ridges give the distant divides a broken outline.
  const u = x + 138*noise(x*.0024+5.9, z*.0022);
  const v = z + 135*noise(x*.002, z*.0024-2.4);
  const divide = 1 - Math.abs(noise(.00135*u+.00054*v-6, .00095*v-.00046*u+4));
  const relief = ramp(175, 760, r);
  const high = ramp(820, 2300, r);
  const far = ramp(2300, 5200, r);
  const baseline = -104 - 28*relief + 92*high + 120*far;
  const large = (divide*divide - .44) * 156 + 170*noise(u*.00092-1, v*.0009+12);
  const mid = 53 * noise(u*.0038-5, v*.0038+1)
            + 34 * noise(x*.0061+z*.0032, z*.0061-x*.0032)
            + 16 * noise(x*.013, z*.013);
  const strata = 6 * noise((x-z)*.018, (z+x)*.018)
               + 3 * noise(x*.064, z*.064)
               + 1.5 * noise((x+.4*z)*.095,(z-.4*x)*.095);
  return baseline + large*(.16 + .6*relief + .31*high + .4*far)
       + mid*(.67+.33*relief) + strata;
}

export function ground(x, z) {
  const r=Math.sqrt(x*x+z*z);
  if (r <= 140) return foothills(x,z);
  if (r >= 260) return hills(x,z,r);
  const t = ramp(140,260,r);
  return (1-t)*foothills(x,z) + t*hills(x,z,r);
}

// Spend the samples at the edge of the central rock and in the foreground.
// Beyond the first line of pines, the width of a band grows with distance.
const COLUMNS = 448;
const ROWS = 258;
const TURN = Math.PI*2;
const ratio = 1.031;
const logRatio = Math.log(ratio);
const dr = 1.85;
const change = 40 + 96 * dr;
const extension = dr / (ratio - 1);
function radius(row) {
  if (row<8) return row*5;
  if (row<=104) return 40+(row-8)*dr;
  return change + extension * (Math.pow(ratio, row-104) - 1);
}
function rowOf(r) {
  if (r < 40) return r/5;
  if (r <= change) return 8+(r-40)/dr;
  return 104 + Math.log(1+(r-change)/extension)/logRatio;
}
function sample(field, x, z) {
  const r = Math.sqrt(x*x+z*z);
  const t = Math.min(ROWS-2, rowOf(r));
  const row = Math.floor(t), v=t-row;
  const a = (Math.atan2(z,x)/TURN+1)*COLUMNS;
  const i = Math.floor(a), u = a-i;
  const l = row*COLUMNS + i%COLUMNS, h = row*COLUMNS + (i+1)%COLUMNS;
  return (1-v)*((1-u)*field[l]+u*field[h]) + v*((1-u)*field[l+COLUMNS]+u*field[h+COLUMNS]);
}

function makeTopography(sun) {
  const positions = new Float32Array(3*COLUMNS*ROWS);
  const heights = new Float32Array(COLUMNS*ROWS);
  const light = new Float32Array(COLUMNS*ROWS);
  const colors = new Float32Array(3*COLUMNS*ROWS);
  const index = new Uint32Array(6*COLUMNS*(ROWS-1));
  const random = randomFrom(35279);
  let k = 0;
  for (let row=0; row<ROWS; row++) {
    const r = radius(row);
    const step = radius(row+1)-r;
    for (let col=0; col<COLUMNS; col++) {
      const i = row*COLUMNS+col;
      const a = TURN * (col + (random()-.5)*.39) / COLUMNS;
      const d = row===0 ? 0 : r + step*(random()-.5)*.38*ramp(24,60,r);
      const x = d*Math.cos(a), z = d*Math.sin(a);
      const y = ground(x,z);
      const boughs = ramp(267, 440, r)*(5+random()*4);
      positions[i*3] = x;
      positions[i*3+1] = y+boughs;
      positions[i*3+2] = z;
      heights[i] = y;
      if (row) {
        const j = row*COLUMNS + (col+1)%COLUMNS;
        const a = i-COLUMNS, b = j-COLUMNS;
        if (random() > .5) {
          index[k++] = a; index[k++] = b; index[k++] = i;
          index[k++] = b; index[k++] = j; index[k++] = i;
        } else {
          index[k++] = a; index[k++] = b; index[k++] = j;
          index[k++] = a; index[k++] = j; index[k++] = i;
        }
      }
    }
  }
  // The real shadow map covers the monument. Bake the silhouette of distant
  // hills into the remaining terrain, using coarser taps toward the horizon.
  const inv = 1/Math.hypot(sun.x,sun.z);
  const ux=sun.x*inv, uz=sun.z*inv, altitude=sun.y*inv;
  for (let row=0; row<ROWS; row++) {
    const r = radius(row);
    const step = Math.max(6, (radius(row+1)-r)*1.45);
    for (let col=0; col<COLUMNS; col++) {
      const i=row*COLUMNS+col;
      const x=positions[i*3], z=positions[i*3+2], y=heights[i];
      let above = -.5;
      for (let d=step; d<810; d*=1.54) {
        const ridge = sample(heights,x+d*ux,z+d*uz);
        above = Math.max(above, (ridge-y-1.45)/d - altitude);
      }
      light[i] = 1-ramp(-.052,.079,above);
      const a = row*COLUMNS+(col+COLUMNS-1)%COLUMNS, b = row*COLUMNS+(col+1)%COLUMNS;
      const diff = y-.25*(heights[a]+heights[b]+heights[Math.max(0,i-COLUMNS)]+heights[Math.min(i+COLUMNS,heights.length-1)]);
      colors[3*i] = light[i];
      colors[3*i+1] = .65+.35*sat(.68+diff*1.32/step);
      colors[3*i+2] = noise((x+z*.21)*.0127, (z-x*.21)*.0127);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('hill', new THREE.BufferAttribute(colors,3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeVertexNormals();
  return {geometry, heights, light};
}

// At distance the ground resolves into the tops of stands. Generate a periodic
// crown height field, then light it from the same azimuth as the stone.
function canopyTile(sun) {
  const size = 512, scale = size/160;
  const data = new Uint8Array(size*size*4);
  const height = new Float32Array(size*size);
  const random = randomFrom(227010);
  const at = (x,z) => (x&511)+((z&511)<<9);
  for (let i=0; i<1410; i++) {
    const x = random()*size, z = random()*size;
    const h = 10+random()*10;
    const w = (.115*h + .75 + random()) * scale;
    const d = Math.ceil(w);
    for (let u=-d; u<=d; u++) for (let v=-d; v<=d; v++) {
      const t=(u*u+v*v)/(w*w);
      if (t>1) continue;
      const p = at(x+u+size,z+v+size);
      const surface = h*(1-.65*Math.sqrt(t)) + 3*(random()-.5);
      height[p] = Math.max(height[p],surface);
    }
  }
  const inv = 1/Math.hypot(sun.x,sun.z);
  const ray=[];
  for (let d=.68; d<38; d*=1.32) {
    ray.push([Math.round(d*scale*sun.x*inv), Math.round(d*scale*sun.z*inv), d*sun.y*inv]);
  }
  for (let z=0; z<size; z++) for (let x=0; x<size; x++) {
    const p=at(x,z), h=height[p];
    let shadow=0;
    for (let k=0; k<ray.length; k++) {
      const v=ray[k];
      shadow=Math.max(shadow,height[at(x+v[0],z+v[1])]-h-v[2]);
    }
    const dx=height[at(x-2,z)]-height[at(x+2,z)];
    const dz=height[at(x,z-2)]-height[at(x,z+2)];
    const cos=(dx*sun.x+1.25*sun.y+dz*sun.z)/Math.sqrt(dx*dx+dz*dz+1.5625);
    data[p*4] = 255*sat(.10+h*.046);
    data[p*4+1] = 255*sat((.28+.72*cos)*(1-ramp(.05,2.85,shadow)));
    data[p*4+2] = 255*sat(.27+.03*h+.37*(random()-.5));
    data[p*4+3] = random()*256;
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipMapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function hillsMaterial(options) {
  return new THREE.ShaderMaterial({
    uniforms:{...options.shadowUniforms, sun:{value:options.sun}, canopy:{value:canopyTile(options.sun)}},
    vertexShader: /* glsl */ `
      attribute vec3 hill;
      varying vec3 P, N, H;
      void main() {
        P = position;
        H = hill;
        N = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 sun;
      uniform sampler2D canopy;
      varying vec3 P, N, H;
      ${options.shadow}
      ${options.haze}
      float grit(vec2 q) {
        return texture2D(canopy, q*(1./512.)).a-.5;
      }
      void main() {
        vec3 n = normalize(N);
        vec2 q = P.xz;
        float r = length(q);
        float shadow = H.x * mix(sunVisibility(P,n),1.,smoothstep(150.,210.,r));
        float incidence = dot(n,sun);
        vec3 sky = vec3(.15,.17,.21) + n.y * vec3(.09,.13,.18);
        vec3 light = vec3(1.26,.88,.55) * shadow;
        float band = grit(q*.011) + .65*grit(q*.034);
        float patchy = grit(q*.143) + .45*grit(q*.28) + .35*grit(q*1.22);
        float litter = grit(q*3.7) + .8*grit(q*16.7);
        float exposure = n.y - .23*H.z - .17*patchy + .16*band;
        float bare = 1.-smoothstep(.46,.74,exposure);
        float glade = smoothstep(.24,.57,band+.27*patchy+.12*H.z);

        vec3 ground = mix(vec3(.077,.076,.035),vec3(.23,.16,.068),
                          clamp(glade + .34*patchy+.18*H.z,0.,1.));
        ground = mix(ground,vec3(.29,.26,.235),bare);
        ground *= max(.20,1.+.68*patchy+.55*litter+.42*grit(q*49.));
        vec3 col = ground * (sky*H.y + light*max(incidence,0.));

        // Tree cover on more distant hills, with an irregular timberline
        // interrupted by glades and areas of exposed granite.
        vec2 warp = vec2(grit(q*.03),grit(q*.03+37.4));
        vec3 pine = texture2D(canopy, (q+9.*warp)*(1./160.)).rgb;
        float openHills = smoothstep(271.,441.,r+62.*H.z);
        float cover = smoothstep(162.,241.,r) * (1.-.77*glade*openHills) * (1.-.85*bare*openHills);
        float slope = smoothstep(-.11,.52,incidence);
        float warmth = clamp(.52 + .83*band + .26*H.z + .44*patchy,0.,1.);
        vec3 leaves = mix(vec3(.036,.068,.037),vec3(.088,.113,.050),warmth);
        vec3 wood = leaves * (sky * H.y * (.45+.55*pine.r)
                         + light * ((.28+.52*pine.g)*slope+.35*pine.g));
        wood *= .45+.75*pine.b+.27*patchy;
        wood *= .29+.71*smoothstep(245.,532.,r+120.*band+48.*H.z);
        col = mix(col,wood,cover);
        gl_FragColor = vec4(haze(col,P),1.);
        #include <colorspace_fragment>
      }`
  });
}

// A final tier of small spires breaks the silhouettes of the receding ridges.
// Their feet overlap the individual 3D pines in the nearer forest.
function skylinePines(options, terrain) {
  const count = 70000, random = randomFrom(743671);
  const centers = new Float32Array(9*count);
  const traits = new Float32Array(12*count);
  const uv = new Float32Array(6*count);
  let i = 0;
  function plant(x,y,z,h,occlusion) {
    const width = (.235+random()*.16)*h;
    const seed = 5+random()*328;
    for (let j=0; j<3; j++) {
      const p = (3*i+j);
      centers[3*p] = x;
      centers[3*p+1] = y - 1;
      centers[3*p+2] = z;
      traits[4*p] = h;
      traits[4*p+1] = width;
      traits[4*p+2] = seed;
      traits[4*p+3] = occlusion;
      uv[2*p] = j===2 ? 0 : (2*j-1)*1.4;
      uv[2*p+1] = j===2 ? 1.18 : 0;
    }
    i++;
  }
  while (i<48500) {
    const a = random()*TURN, r = 204+Math.pow(random(),1.09)*690;
    const x = r*Math.cos(a), z = r*Math.sin(a);
    const y = sample(terrain.heights,x,z);
    const occlusion = sample(terrain.light,x,z);
    const thick = ramp(-.67,.22,noise(x*.018,z*.018));
    const t = ramp(204,255,r)*ramp(895,699,r);
    const h = (10+11*random())*(.72+.34*thick)*(.5+.5*t) + 3;
    plant(x,y,z,h,occlusion);
  }

  // Beyond the middle distance model individual trees only on crest lines.
  // Interpolation along the mesh edges keeps every crown on the ground.
  const h = terrain.heights, p = terrain.geometry.attributes.position.array;
  for (let row=1; row<ROWS-1; row++) {
    const r = radius(row);
    if (r<790 || r>2820) continue;
    const n = Math.ceil(r*TURN/COLUMNS/5);
    for (let col=0; col<COLUMNS; col++) {
      const a = row*COLUMNS+col, b = row*COLUMNS+(col+1)%COLUMNS;
      if (h[a]+h[b]<h[a-COLUMNS]+h[b-COLUMNS] || h[a]+h[b]<h[a+COLUMNS]+h[b+COLUMNS]) continue;
      for (let j=0; j<n && i<count; j++) {
        const t = (j+random())/n;
        const x = p[3*a]*(1-t)+p[3*b]*t;
        const y = p[3*a+1]*(1-t)+p[3*b+1]*t;
        const z = p[3*a+2]*(1-t)+p[3*b+2]*t;
        plant(x,y-6,z,10+random()*10,terrain.light[a]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setDrawRange(0,i*3);
  geometry.setAttribute('position',new THREE.BufferAttribute(centers,3));
  geometry.setAttribute('traits',new THREE.BufferAttribute(traits,4));
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  const material = new THREE.ShaderMaterial({
    uniforms: {sun:{value:options.sun},crown:{value:options.crown}},
    alphaToCoverage:true,
    blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.ZeroFactor,
    blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneFactor,
    vertexShader: /* glsl */ `
      uniform vec3 sun;
      attribute vec4 traits;
      varying vec3 P, F;
      varying vec2 v;
      void main(){
        vec2 view = normalize(cameraPosition.xz-position.xz);
        vec2 right = vec2(view.y,-view.x);
        v = uv;
        P = position;
        P.xz += right * v.x * traits.y;
        P.y += (v.y-.10)*1.25 * traits.x;
        float lit = dot(sun.xz,view)*.50 + .48 + dot(sun.xz,right)*v.x*1.7;
        F = vec3(traits.z,lit*traits.w,traits.w);
        gl_Position = projectionMatrix * viewMatrix * vec4(P,1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D crown;
      varying vec3 P, F;
      varying vec2 v;
      ${options.haze}
      void main() {
        // Reuse the two elevations of each tree baked by addForest.
        vec2 tile = vec2(mod(floor(F.x),8.),mod(floor(F.x*.125),2.));
        vec2 uv = vec2(.5+.685*v.x,v.y);
        vec4 tree = texture2D(crown, (tile+uv)*vec2(.125,2.25/5.5));
        if (abs(v.x)>.71 || v.y>.958 || tree.a<.152) discard;
        float sunlit = clamp(F.y+v.y*.60-.44,0.,1.)*F.z;
        float shade = clamp(tree.r/max(tree.a,.22),.18,1.);
        vec3 leaf = mix(vec3(.036,.068,.037),vec3(.088,.113,.050),fract(F.x));
        vec3 color = leaf * (vec3(.22,.28,.31)+vec3(1.26,.88,.55)*(.21+.53*sunlit)*F.z);
        color *= (.58+v.y*.51) * shade;
        gl_FragColor=vec4(haze(color,P),smoothstep(.12,.49,tree.a));
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Mesh(geometry,material);
  mesh.name = 'Pines on distant skylines';
  return mesh;
}

export function addHighlands(scene, options) {
  const topography = makeTopography(options.sun);
  const land = new THREE.Mesh(topography.geometry, hillsMaterial(options));
  land.name = 'Black Hills';
  scene.add(land);
  if (options.crown) scene.add(skylinePines(options,topography));
}
