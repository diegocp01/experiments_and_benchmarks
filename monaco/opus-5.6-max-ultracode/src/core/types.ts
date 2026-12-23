import type * as THREE from 'three/webgpu';
import type { Sim } from '../sim/Sim.ts';
import type { Track } from '../track/Track.ts';
import type { Bus } from './bus.ts';
import type { Assets } from './assets.ts';

/** loading -> spectator (18 s on the balcony) -> transition (one unbroken move) -> race -> finish -> podium; replay and free can be entered from race on. */
export type Phase = 'loading' | 'spectator' | 'transition' | 'race' | 'finish' | 'podium' | 'replay' | 'free';

export interface Quality {
  /** 0 low, 1 medium, 2 high (default on Apple Silicon), 3 ultra (captures) */ tier: 0 | 1 | 2 | 3;
  /** internal render scale, adapted at run time */ scale: number;
  /** multiplies crowd counts and draw distances */ density: number;
  shadows: number; reflections: boolean; motionBlur: boolean;
}
/** Sun and sky as plain values, for modules that light things themselves (water, foliage, glass). */
export interface LightInfo {
  /** unit vector pointing AT the sun */ sunDir: THREE.Vector3; sunColor: THREE.Color; sunIntensity: number;
  /** image based light of the sky, also set as scene.environment */ env: THREE.Texture | null;
  /** average upper / horizon / ground radiance */ zenith: THREE.Color; horizon: THREE.Color; ground: THREE.Color;
}
export interface GameState {
  phase: Phase;
  /** seconds since the world became visible; the balcony lasts from 0 to 18 */ t: number;
  /** simulation seconds and rate (slow motion, pause) */ simTime: number; rate: number; paused: boolean;
  /** 0 = outside, 1 = the camera is the driver's eye */ inHelmet: number;
  /** car index the camera is with, -1 none; the player's car index */ focus: number; player: number;
  /** 0..1 darkness of the tunnel at the camera */ tunnel: number;
  /** 0..1 crowd excitement, rises on battles and on the last lap */ excitement: number; /** the guests celebrate a podium */ celebrate?: boolean; replaying?: boolean;
  hud: boolean; muted: boolean; lapsLeft: number;
}
export interface Ctx {
  renderer: THREE.WebGPURenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  sim: Sim; track: Track; assets: Assets; bus: Bus; quality: Quality; light: LightInfo; state: GameState;
  /** real seconds since start, frame delta, frame counter */ time: number; dt: number; frame: number;
  /** other modules by name, e.g. ctx.modules.people */ modules: Record<string, any>;
}
/**
 * One part of the world. Build everything in init() (await it), add your root group to ctx.scene, keep update() cheap.
 * Mark roots that never move with root.userData.static = true (they go into the cached sun shadow map and the light probes),
 * and individual meshes with castShadow / receiveShadow. Moving things: leave userData.static unset.
 */
export interface GameModule { name: string; init(ctx: Ctx): Promise<void>; update?(ctx: Ctx, dt: number): void; lateUpdate?(ctx: Ctx, dt: number): void; dispose?(): void }

/** Render layers. 0 = world. */
export const LAYER = { WORLD: 0, FIRST_PERSON: 5, HERO_EXTERIOR: 2, SHADOW_ONLY: 3, /** fine parts only the main camera draws: mirrors and the reflection probe skip them */ DETAIL: 9 } as const;
