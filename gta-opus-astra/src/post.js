// Post chain: scene -> GTAO (ambient occlusion) -> bloom -> ACES output -> SMAA -> lens/grade
import * as THREE from 'three';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(0.5, 1.2) }, uSunVis: { value: 0 }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uOn: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform vec2 uSun, uRes; uniform float uSunVis, uTime, uOn; varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv, dc = uv - 0.5;
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (uOn < 0.5) { gl_FragColor = vec4(c, 1.0); return; }
      vec3 col = c;
      // screen-space light shafts: march toward the sun, gathering bright sky through gaps in the structure
      if (uSunVis > 0.01) {
        vec2 st = (uSun - uv) / 48.0, p = uv; float decay = 1.0; vec3 acc = vec3(0.0);
        for (int i = 0; i < 48; i++) { p += st; vec2 q = clamp(p, 0.0, 1.0); vec3 s = texture2D(tDiffuse, q).rgb; acc += s * smoothstep(0.8, 0.97, lum(s)) * decay; decay *= 0.965; }
        col += acc * 0.05 * uSunVis * vec3(1.0, 0.88, 0.7);
      }
      float l = lum(col);
      col *= mix(vec3(0.98, 0.995, 1.025), vec3(1.015, 1.004, 0.982), smoothstep(0.09, 0.82, l));
      col = mix(vec3(lum(col)), col, 0.94);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.09);
      col = col * 0.966 + vec3(0.018, 0.019, 0.020);
      col *= 1.0 - 0.13 * pow(length(dc * vec2(1.0, 0.82)) * 1.32, 2.6);
      col += (hash(uv * uRes + fract(uTime * 7.13) * 91.0) - 0.5) * 0.005;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createPost(renderer, scene, camera, fullQuality) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(size.x, size.y);
  composer.addPass(new RenderPass(scene, camera));
  function makeAO() {
    const gtao = new GTAOPass(scene, camera, size.x, size.y);
    gtao.blendIntensity = 0.82;
    gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.15, samples: 16, distanceFallOff: 1.0 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    gtao.overrideVisibility = function () { // alpha-tested cards / thin overlays must not occlude in the AO pre-pass
      const cache = this._visibilityCache;
      this.scene.traverse(o => { cache.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO) o.visible = false; });
    };
    return gtao;
  }
  function makeBloom() {
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.17, 0.46, 1.48);
    { // firefly guard: a few sun glints on tiny glossy parts (eyes, shades, chrome) are 1000x brighter than the
      // rest of the frame; the bloom mip chain smears them into glowing squares, so clamp what feeds the bloom
      const hp = bloom.materialHighPassFilter;
      hp.fragmentShader = hp.fragmentShader.replace(/vec4 texel = texture2D\( tDiffuse, vUv \);/,
        'vec4 texel = texture2D( tDiffuse, vUv ); texel.rgb = clamp( texel.rgb, 0.0, 6.0 ); if ( texel.r != texel.r || texel.g != texel.g || texel.b != texel.b ) texel.rgb = vec3( 0.0 );');
      if (!hp.fragmentShader.includes('firefly') && !hp.fragmentShader.includes('clamp( texel.rgb')) console.warn('bloom clamp not applied');
      hp.needsUpdate = true;
    }
    return bloom;
  }
  let ao, bloom;
  function setAO(on) {
    if (on && !ao) { ao = makeAO(); composer.insertPass(ao, 1); }
    if (!on && ao) { composer.removePass(ao); ao.dispose(); ao = null; }
  }
  function setBloom(on) {
    if (on && !bloom) { bloom = makeBloom(); composer.insertPass(bloom, ao ? 2 : 1); }
    if (!on && bloom) { composer.removePass(bloom); bloom.dispose(); bloom = null; }
  }
  setAO(fullQuality); setBloom(fullQuality);
  composer.addPass(new OutputPass());
  const pr = renderer.getPixelRatio();
  const aa = fullQuality ? new SMAAPass(size.x * pr, size.y * pr) : new ShaderPass(FXAAShader);
  composer.addPass(aa);
  const grade = new ShaderPass(GradeShader);
  renderer.getDrawingBufferSize(grade.uniforms.uRes.value);
  composer.addPass(grade);
  function setSamplingSize() {
    if (!fullQuality) aa.uniforms.resolution.value.set(
      1 / grade.uniforms.uRes.value.x, 1 / grade.uniforms.uRes.value.y);
  }
  setSamplingSize();
  let pixelRatio = pr;
  function resize() {
    renderer.getSize(size);
    const nextRatio = renderer.getPixelRatio();
    // Shrink whichever dimension is going down before allocating the larger one.
    if (nextRatio < pixelRatio) composer.setPixelRatio(nextRatio);
    composer.setSize(size.x, size.y);
    if (nextRatio > pixelRatio) composer.setPixelRatio(nextRatio);
    pixelRatio = nextRatio;
    renderer.getDrawingBufferSize(grade.uniforms.uRes.value); setSamplingSize();
  }
  return { composer, grade, resize, setAO, setBloom };
}
