import * as T from 'three';

// One wide, camera-facing view of the live deck. Evaluate the mirror ray
// separately at each glass pixel, with parallax correction at deck height.
export const mirror = {
  liveDeck: { value: null },
  glassVP: { value: new T.Matrix4() },
  glassEye: { value: new T.Vector3() },
  glassReach: { value: 0 },
  flightY: { value: 0 },
};
export const glassGLSL = /*glsl*/ `
uniform sampler2D liveDeck;
uniform mat4 glassVP;
uniform vec3 glassEye;
uniform float glassReach,flightY;
vec4 reflectedDeck(vec3 origin,vec3 ray){
  float dist=length(origin-glassEye);
  if(dist>=glassReach)return vec4(0.);
  float strike=clamp((origin.y-flightY)/max(.025,-ray.y),1.,39.);
  vec4 q=glassVP*vec4(origin+strike*ray,1.);
  if(q.w<=0.)return vec4(0.);
  vec2 d=q.xy/q.w;
  float fade=(1.-smoothstep(.72,1.,max(abs(d.x),abs(d.y))))*(1.-smoothstep(.64,1.,dist/glassReach));
  vec4 color=textureLod(liveDeck,.5+.5*d,0.);
  return vec4(color.rgb,fade*color.a);
}`;
export function deckMirror(renderer, deckHeight) {
  const target = new T.WebGLRenderTarget(512, 448, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
  });
  const camera = new T.PerspectiveCamera(122, 512 / 448, 0.31, 95);
  const point = new T.Vector3(),
    dir = new T.Vector3(),
    aim = new T.Vector3();
  let last = -1,
    previous,
    hood;
  mirror.flightY.value = deckHeight;
  return function reflect(world, sea, jet, eye, focus, time, watch) {
    mirror.glassReach.value = 0;
    const visor = watch && eye.position.distanceTo(focus) < 2.7;
    if (visor) point.copy(focus);
    else {
      if (!jet.visible || jet.position.y > deckHeight + 8 || eye.position.distanceTo(jet.position) > 24) return;
      if (previous !== jet || !hood) hood = jet.getObjectByName('Canopy');
      if (!hood) return;
      if (!hood.geometry.boundingBox) hood.geometry.computeBoundingBox();
      hood.geometry.boundingBox.getCenter(point);
      hood.localToWorld(point);
      if (point.distanceTo(eye.position) > 16) return;
    }
    dir.copy(eye.position).sub(point).normalize();
    dir.y = Math.min(0.26, dir.y) - 0.26;
    dir.normalize();
    const key = visor ? world : jet;
    if (
      previous !== key ||
      time - last > 0.108 ||
      point.distanceToSquared(camera.position) > 0.06 ||
      dir.dot(aim) < 0.965
    ) {
      last = time;
      previous = key;
      aim.copy(dir);
      camera.position.copy(point);
      camera.lookAt(dir.add(point));
      camera.updateMatrixWorld();
      const old = renderer.getRenderTarget(),
        alpha = renderer.getClearAlpha(),
        shadow = renderer.shadowMap.needsUpdate;
      const hidden = [sea.dome, sea.spray, sea.ocean];
      if (!visor) hidden.push(jet);
      const visible = hidden.map((o) => o.visible);
      // Other canopies share the material. Disconnect the texture while
      // writing it so even a parked row cannot sample its own render target.
      mirror.liveDeck.value = null;
      try {
        hidden.forEach((o) => (o.visible = false));
        renderer.shadowMap.needsUpdate = false;
        renderer.setClearAlpha(0);
        renderer.setRenderTarget(target);
        renderer.render(world, camera);
        mirror.glassVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        mirror.glassEye.value.copy(point);
      } finally {
        renderer.setRenderTarget(old);
        renderer.setClearAlpha(alpha);
        renderer.shadowMap.needsUpdate = shadow;
        hidden.forEach((o, i) => (o.visible = visible[i]));
      }
      mirror.liveDeck.value = target.texture;
    }
    mirror.glassReach.value = visor ? 0.68 : 4.8;
  };
}
