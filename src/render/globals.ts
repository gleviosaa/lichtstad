import * as THREE from 'three';
// Layers -----------------------------------------------------------------
export const L_MAIN = 0;      // opaque world
export const L_DETAIL = 1;    // grass, tiny props: skipped by reflections
export const L_MIRROR = 2;    // only exists in the water's reflection
export const L_TRANS = 3;     // drawn after the opaque resolve (water, particles, glass FX)
export const L_SHADOW = 4;    // shadow casters
export const L_ROOM = 6;      // throws shadows from the lamp inside a closed room
export const L_LATE = 7;     // particles and rain: drawn after the picture has been smoothed over time
export const L_NOREFLECT = 5; // opaque, main camera only

// The real city at 1:1. x = east, z = south, metres; y = NAP height minus YB.
// The map runs from x = -HX (behind the airport) to x = EX, and from z = -HZ to z = HZ: the origin is the middle of the city, not of the map.
export const WX = 12288, WZ = 6144, HX = 8192, EX = WX - HX, HZ = WZ / 2;
export const TILE = 256, NX = WX / TILE, NZ = WZ / TILE;
/** columns of tiles west of the city proper. The files of a tile carry its place in the city: -16_0 is the north-west corner */
export const WEST = (HX - EX) / TILE; export const tileName = (k: number) => `${(k % NX) - WEST}_${Math.floor(k / NX)}`;
export const YB = 16;
/** height map uv: samples sit on 2 m grid nodes */
export const WORLD_GLSL = `vec2 hUV(vec2 xz){return (xz*.5+vec2(${HX / 2}.5,${HZ / 2}.5))/vec2(${WX / 2 + 1}.,${WZ / 2 + 1}.);} vec2 wUV(vec2 xz){return (xz+vec2(${HX}.,${HZ}.))/vec2(${WX}.,${WZ}.);}`;

// Uniform objects shared by reference across every material in the game.
const u = <T>(value: T) => ({ value });
export const G = {
  uTime: u(0),
  uStrides:u(Array.from({length:6},()=>new THREE.Vector4(0,0,-100,0))),
  uSoles:u([new THREE.Vector4(0,0,0,0),new THREE.Vector4(0,0,0,0)]),
  /** weather, all 0..1: how wet surfaces are, how much stands in puddles, how hard it rains, snowless winter to full summer leaf */ uPuddle: u(0), uRain: u(0), uLeaf: u(1),
  uWind: u(new THREE.Vector4(0.8, 0.6, 1, 0)),
  uShadowMap: u<any>(null),
  uShadowMat: u([0, 1, 2, 3].map(() => new THREE.Matrix4())),
  uShadowTexel: u(new THREE.Vector4(1, 1, 1, 1)),
  uShadowOn: u(1), /** size of one cascade in texels, one atlas texel */ uShadowTile: u(new THREE.Vector2(2048, 1 / 4096)),
  uSunDir: u(new THREE.Vector3(0.5, 0.6, 0.4)),
  uSunCol: u(new THREE.Color(1, 1, 1)),
  uSkyLUT: u<any>(null),
  uFog: u(new THREE.Vector4(0.0012, 0.022, 0, 0.00022)),
  uFogTint: u(new THREE.Color(1, 1, 1)),
  uHeightMap: u<any>(null),
  uLampMap: u<any>(null), uAerial: u<any>(null), uGround: u<any>(null), uGroundIx: u<any>(null), uTileOn: u<any>(null),
  uLampI: u(0), /** share of the city's lights that burn */ uPower: u(1),
  uNight: u(0),
  uWeather: u<any>(null),
  uCloud: u(new THREE.Vector4(820, 1480, 0.60, 1)), // base, top, coverage, density
  uHoleA: u([new THREE.Vector4(1e6, 1e6, 1, 0), new THREE.Vector4(1e6, 1e6, 1, 0), new THREE.Vector4(1e6, 1e6, 1, 0)]), uHoleB: u([new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()]),
  uCloudOff: u(new THREE.Vector2(0, 0)), /** closed grey layer 0..1, darkness of the clouds, how much sun a cloud takes away, thin high cloud */ uCloudB: u(new THREE.Vector4(0, 0, 0.78, 0.3)), /** lightning: light it throws on everything */ uFlash: u(0),
  /** the lamps come back outward from a point: x, z, radius, what burns beyond it */ uWave: u(new THREE.Vector4(0, 0, 1e6, 1)),
  /** up to four movable lights outdoors: position + range, colour (glows.ts) */ uGlowP: u(Array.from({ length: 4 }, () => new THREE.Vector4(0, -1e4, 0, 1))), uGlowC: u(Array.from({ length: 4 }, () => new THREE.Vector3())), uGlowN: u(0),
  uTexA: u<any>(null),
  uTexB: u<any>(null),
  uNoise3: u<any>(null),
  uCam: u(new THREE.Vector3()),
  uPlayer: u(new THREE.Vector3(0, -100, 0)),
  /** where cars went through a hedge: x, z, radius */ uGap: u(Array.from({ length: 16 }, () => new THREE.Vector3(1e6, 1e6, 0))), uGapN: u(0),
  uWet: u(0),
  /** counts frames when the picture is built over time, else 0 */ uFrame: u(0), /** map of what stands overhead (overhead.ts): texture, and centre x, z, 1/extent, on */ uOverTex: u<any>(null), uOver: u(new THREE.Vector4(0, 0, 1 / 512, 0)), /** 0 low .. 3 ultra */ uShQ: u(2),
  uGlow: u(1),
  /** drifting mist: patches in fog, low layer over water and meadows, how far the wind has carried it (x, z); and where wet ground lies (32 m cells) */ uMist: u(new THREE.Vector4(0, 0, 0, 0)), uMistMap: u<any>(null), /** dipped headlights in the air: place, direction and strength */ uBeamP: u(Array.from({ length: 6 }, () => new THREE.Vector4())), uBeamD: u(Array.from({ length: 6 }, () => new THREE.Vector3())), uBeamN: u(0),
  /** how many of the finer effects are on: 0 none .. 3 all (quality.ts, lowered by the tuner) */ uFx: u(2), /** time of day in hours */ uHour: u(12), /** light out of shop windows (spill.ts): picture, and centre x, z, 1/extent, on */ uSpillTex: u<any>(null), uSpill: u(new THREE.Vector4(0, 0, 1 / 256, 0)),
  // closed rooms below the city: no sun, no sky, only their own lamps (the first one throws shadows)
  uIn: u(0), uInN: u(0), uInP: u(Array.from({ length: 14 }, () => new THREE.Vector4())), uInC: u(Array.from({ length: 14 }, () => new THREE.Vector3())), uInA: u(new THREE.Vector3()), uInCube: u<any>(null), uInK: u(new THREE.Vector4(20, 0, 0.012, 0)),
  uDepthTex: u<any>(null), uResV: u(new THREE.Vector2(1, 1)), uNFv: u(new THREE.Vector2(0.15, 5000)),
};
export type Globals = typeof G;
