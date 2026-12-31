import { archMat } from '../world/geo';
import { Tables } from './tables';
import { Enigmas } from './enigma/world';
import { Tales } from './tales';
import { Days } from './days';
import { Season } from './season';
import { Hoops } from './hoop';
import { Hunt } from './hunt';
import { Signs } from './signs';
import { Company } from './company';
import { Air } from './air';
import { Doorsteps } from '../world/doorstep';
import { Poles } from './poles';
import { Radar } from './radar';
import { Police } from './police';
import { trainCabin } from '../world/cabin';
import { Warm } from '../render/warm';
import * as THREE from 'three';
import { G } from '../render/globals';
import { touchMode } from '../core/touch-mode';
import { sweep } from '../core/free';
import { borrowed, packed, park, unpackNear } from '../render/park';
import { QUALITY } from '../render/quality';
import { Loader } from '../world/loader';
import { Ground } from '../world/ground';
import { Shrubs } from '../world/foliage';
import { Forest } from '../world/forest';
import { LampMap } from '../world/props';
import { Atmosphere } from '../render/atmosphere';
import { bakeCloudNoise, bakeTextures } from '../render/textures';
import { Pipeline } from '../render/pipeline';
import { Heightfield } from '../world/heightfield';
import { Terrain } from '../world/terrain';
import { Grass } from '../world/grass';
import { Paint } from '../world/paint';
import { Water } from '../world/water';
import { City } from '../world/city';
import { placeLandmarks, type Placed } from '../world/landmarks';
import { Physics } from './physics';
import { Player } from './player';
import { CameraRig } from './camera';
import { Hero, VEIL, type HeroState } from './hero';
import { Bike } from './bike';
import { Garage } from './garage';
import { Outfit } from './outfit';
import { Cafe } from './cafe';
import { Scooters } from './scooters';
import { Drive } from './drive';
import { Trip } from './trip';
import { Boarding } from './boarding';
import { Input } from '../core/input';
import { railBanks } from '../world/bank';
import { lidMeshes } from '../world/lids';
import { quayWalls } from '../world/quays';
import { Traffic } from './traffic';
import { Friends } from './friends';
import { Night } from './night';
import { Wallet } from './wallet';
import { Life } from './life';
import { Homes } from './homes';
import { Sit } from './sit';
import { Work } from './work';
import { stands } from '../world/stands';
import { People } from './people';
import { Roads } from '../world/roads';
import { Route } from './route';
import { LampRun } from './lamprun';
import { Jobs } from './jobs';
import { Stunts } from './stunts';
import { Feats } from './feats';
import { Kickabout } from './kickabout';
import { Skids } from './skids';
import { P as PROP } from '../world/props';
import { carLods } from '../world/cars';
import { Touch } from './touch';
import { Wildlife } from '../world/wildlife';
import { apply as applyQuality } from '../render/quality';
import { FX } from './fx';
import { Quest } from './quest';
import { Rooms } from './rooms';
import { Story } from './story'; import { Tuner } from './tuner';
import type { Sound } from '../core/audio';
import { runBot } from './bot';
import { lean, send } from '../render/lean';
import { damp, sat, smooth } from '../core/noise';

export class Game {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(62, 1, 0.18, 9000);
  atmo!: Atmosphere; pipe!: Pipeline; hf = new Heightfield(); terrain!: Terrain; grass!: Grass; paint!: Paint; water!: Water; city!: City; ld!: Loader; ground!: Ground; shrubs!: Shrubs; private lmUpdate: (c: THREE.Vector3, dt?: number) => void = () => {}; forest!: Forest; lampMap!: LampMap; spawn = new THREE.Vector3(255, 0, 35); ph!: Physics; player!: Player; rig!: CameraRig; hero = new Hero(); input: Input;
  outfit = new Outfit(this); cafe = new Cafe(this); bike = new Bike(); drive = new Drive(this); trip = new Trip(this); boarding = new Boarding(this); route!: Route; lampRun!: LampRun; jobs!: Jobs; stunts = new Stunts(this); feats = new Feats(this); kickabout = new Kickabout(this); skids = new Skids(); traffic!: Traffic; people = new People(this); night!:Night; wallet = new Wallet(this); life = new Life(this); garage = new Garage(this); scooters = new Scooters(this); homes!: Homes; sit = new Sit(this); work!:Work; friends!:Friends; wildlife = new Wildlife(); touch!: Touch; get glows() { return this.fx.glows; } fx!: FX; quest!: Quest; rooms!: Rooms; lmGroup!: THREE.Object3D; story = new Story(this); tuner = new Tuner(this); snd: Sound | null = null; bot = (id: string, max?: number, from?: number) => runBot(this, this.quest.list.find((p) => p.id === id)!, max, from); lm: Record<string, Placed> = {}; clock = 0; ready = false; ui: { update(dt: number): void; busy?: boolean } | null = null; /** pinned here while the surroundings stream in */ hold: THREE.Vector3 | null = null; manual = false; params = new URLSearchParams(location.search); hpos = new THREE.Vector3(); fly = false; hs: HeroState = { anim: 'ground', speed: 0, vy: 0, yawRate: 0, t: 0, dt: 0.016, grounded: true, slope: 0, wind: new THREE.Vector3(1, 0, 0.6), vel: new THREE.Vector3(), bank: 0, pitch: 0 };
  constructor(public canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false, alpha: false });
    // Metal takes flat values from a triangle's first corner, WebGL from its last. Left alone, Safari rewrites the index list of every such draw
    // into a buffer of its own and keeps them. Ours are equal on all three corners, so the order does not matter.
    { const gl = this.r.getContext(), first = gl.getExtension('WEBGL_provoking_vertex') as { provokingVertexWEBGL(m: number): void; FIRST_VERTEX_CONVENTION_WEBGL: number } | null; first?.provokingVertexWEBGL(first.FIRST_VERTEX_CONVENTION_WEBGL); }
    this.r.autoClear = true; this.r.info.autoReset = false; this.r.setClearColor(0, 1); this.r.shadowMap.enabled = false; this.r.toneMapping = THREE.NoToneMapping; this.r.sortObjects = true; this.input = new Input(canvas);
  }
  async start(prog: (t: number, s: string) => void = () => {}) {
    const t0 = performance.now(); const log = (s: string) => console.log(`[boot] ${s} ${(performance.now() - t0).toFixed(0)}ms`); const tick = () => { sweep(0.25); return new Promise((r) => setTimeout(r, 0)); };
    prog(0.02, 'Weaving clouds'); await tick(); bakeCloudNoise(this.r); const b = bakeTextures(this.r, touchMode ? 256 : 1024); for (let i = 0; i < b.steps; i++) { b.step(i); if (i % 4 === 3) { prog(0.02 + 0.13 * (i / b.steps), 'Firing bricks'); await tick(); } } b.finish(); log('textures');
    const L = (this.ld = new Loader(touchMode ? 1 : undefined)); this.ground = new Ground(L); this.ph = new Physics(this.hf); this.city = new City(L, this.ph);
    const heroP = this.hero.load(import.meta.env.BASE_URL), folkP = this.people.load(import.meta.env.BASE_URL); const aer = new THREE.TextureLoader().loadAsync(L.base + (touchMode ? 'world/aerial-mobile.jpg' : 'world/aerial.jpg')); const water = L.run({ k: 'raw', url: 'world/water.bin' }), trees = L.run({ k: 'raw', url: 'world/trees.bin' }), lamps = L.run({ k: 'raw', url: 'world/lamps.bin' }), paint = L.run({ k: 'raw', url: 'world/paint.bin' }), roads = L.run({ k: 'raw', url: 'world/roads.bin' });
    prog(0.16, 'Surveying Eindhoven'); { const S = touchMode ? new Loader(1) : L; await this.hf.load(S); if (S !== L) S.close(); } if (touchMode) this.r.initTexture(this.hf.tex); /* frees its staging copy before the city arrives */ log('terrain'); this.spawn.y = this.hf.at(this.spawn.x, this.spawn.z); this.ground.update(this.spawn.x, this.spawn.z); const cityP = this.city.init();
    this.atmo = new Atmosphere(this.r, this.scene); const at = await aer; at.flipY = false; at.wrapS = at.wrapT = THREE.MirroredRepeatWrapping; at.anisotropy = 8; at.colorSpace = THREE.NoColorSpace; at.needsUpdate = true; G.uAerial.value = at;
    prog(0.3, 'Laying klinkers'); await tick(); this.terrain = new Terrain(this.hf); this.scene.add(this.terrain.group); this.grass = new Grass(this.hf); this.scene.add(this.grass.group); this.water = new Water(this.r, this.hf, (await water).b); this.scene.add(this.water.mesh); this.paint = new Paint((await paint).b); this.scene.add(this.paint.group); log('ground');
    prog(0.42, 'Planting 189 000 trees'); await tick(); this.forest = new Forest(this.r, this.hf, (await trees).b); this.scene.add(this.forest.group); this.shrubs = new Shrubs(this.hf); this.scene.add(this.shrubs.group); log('trees'); prog(0.55, 'Hanging 37 212 street lamps'); await tick(); this.lampMap = new LampMap(); this.lampMap.lamps((await lamps).b); const lm = placeLandmarks(this.hf, this.ph, this.lampMap); for (const st of lm.steps) { st(); lean(this.r, lm.group); await tick(); await packed(); } this.lm = lm.at; this.lmGroup = lm.group; this.lmUpdate = lm.update; this.scene.add(lm.group); log('landmarks'); this.scene.add(this.lampMap.glow); log('lamps');
    prog(0.62, 'Raising 102 101 buildings'); await cityP; this.scene.add(this.city.group); log('city');
    prog(0.88, 'Waking the lamplighter'); await heroP; this.hero.root.add(this.bike.group); this.scene.add(this.hero.root, this.hero.scarf.mesh); if (this.hero.lantern && !this.hero.lantern.parent) this.scene.add(this.hero.lantern);
    this.player = new Player(this.ph); this.player.eject = () => { this.drive.drop(); this.trip.drop(); if (this.lampRun) this.lampRun.n = 0; }; this.fx = new FX(); this.scene.add(this.fx.group, this.skids.mesh); this.touch = new Touch(this); this.scene.add(this.touch.group); this.rooms = new Rooms(this); this.quest = new Quest(this); for (const p of this.quest.build()) { lean(this.r, p.group); lean(this.r, this.quest.outdoors); await tick(); await packed(); } this.quest.outdoors.add(stands(this.hf, this.ph, this.lampMap)); lean(this.r, this.quest.outdoors); this.lampMap.bake(); log('puzzles');
    prog(0.90, 'Opening the roads'); await tick();
    this.traffic = new Traffic(this, new Roads((await roads).b), carLods); this.radar.build(); this.route = new Route(this, this.traffic.roads); this.lampRun = new LampRun(this); this.jobs = new Jobs(this); this.scene.add(this.traffic.group);
    prog(0.91, 'Preparing the stations'); await tick();
    this.scene.add(await railBanks(import.meta.env.BASE_URL, (q) => this.ph.addStatic(q, 'bank'))); this.scene.add(quayWalls((q) => this.ph.addStatic(q, 'quay')), lidMeshes(this.terrain.lid, (q) => this.ph.addStatic(q, 'lid'))); this.scene.add(this.people.group, this.wildlife.group); lean(this.r, this.traffic.rail.wires.group); await folkP; this.people.place('nel', 300, 30, Math.atan2(309 - 300, 27 - 30)); this.night=new Night(this);this.homes=new Homes(this);this.work=new Work(this);this.friends=new Friends(this); log('traffic');
    prog(0.92, 'Arriving at the square'); await tick();
    this.rig = new CameraRig(this.cam, this.ph); this.pipe = new Pipeline(this.r, this.scene, this.cam, this.atmo, this.water); this.city.shadows = this.pipe.shadows; this.city.spill = this.pipe.spill; this.city.steps = this.steps = new Doorsteps(this.hf, archMat()); this.scene.add(this.steps.group); this.pipe.shadows.add(this.scene); applyQuality(this);
    this.player.teleport(this.spawn.clone().add(new THREE.Vector3(0, 0.2, 0)), Math.PI); this.rig.yaw = 0; this.cam.position.copy(this.spawn).add(new THREE.Vector3(0, 3, 6)); this.resize(); addEventListener('resize', () => this.resize()); await this.settle(this.spawn); log('world');
    prog(0.93, 'Lighting the streets'); await tick();
    if (touchMode) await this.easeIn(prog); { this.show(0, true); await tick(); this.show(0, true); /* the sky's light exists after the first picture */ if (!touchMode) { const w = new Warm(this.r, this.scene, this.cam, this.pipe.shadows, this.pipe); const away = this.traffic.sample(), cb = trainCabin(0); this.scene.add(cb); const n = await w.run((f) => prog(0.93 + 0.07 * f, 'Polishing the lenses')); away(); cb.removeFromParent(); log('materials ' + n.join('/')); } this.pipe.shadows.force = 4; }
    this.ready = true; prog(1, 'Ready'); if (!this.manual) this.raf = requestAnimationFrame(this.loop);
  }
  private warmQ: Promise<unknown> = Promise.resolve();
  /** Builds what is needed to draw something new before it is put into the city, side by side with the game, so that no frame has to wait for the driver. */
  warm(root: THREE.Object3D) { return (this.warmQ = this.warmQ.then(async () => { const w = new Warm(this.r, this.scene, this.cam, this.pipe.shadows, this.pipe); w.root = root; root.updateMatrixWorld(true); await w.run(() => {}, true, 30000); w.free(); }).catch(() => {})); }
  /** The first picture needs some sixty shaders and most textures of the city. On a phone they are built one after another, with a breath in between. */
  private async easeIn(prog: (p: number, s: string) => void) {
    /* rooms and quays; whatever dents, dyes or flutters keeps its data */ this.scene.traverse((o) => { if (/^(puzzle-|banks$|season$)/.test(o.name)) lean(this.r, o); }); this.cam.updateMatrixWorld(true); this.scene.updateMatrixWorld(true); borrowed(this.scene); await unpackNear(this.cam.position, send(this.r));
    // An empty city goes through once: it makes the sky's light, the shadow map and the pictures the shaders read from.
    const off = this.scene.children.filter((o) => o.visible && !(o as THREE.Light).isLight && o !== this.atmo.dome); for (const o of off) o.visible = false; this.show(0, true); for (const o of off) o.visible = true; await new Promise((r) => setTimeout(r, 0));
    const w = new Warm(this.r, this.scene, this.cam, this.pipe.shadows, this.pipe), at = new THREE.Sphere();
    w.wants = (m) => {
      for (let o: THREE.Object3D | null = m; o; o = o.parent) if (!o.visible) return false;
      if ((m as THREE.InstancedMesh).isInstancedMesh && !(m as THREE.InstancedMesh).count) return false;
      const s = m.frustumCulled && m.geometry.boundingSphere; return !s || at.copy(s).applyMatrix4(m.matrixWorld).distanceToPoint(this.cam.position) < 160;
    };
    let last = ''; const n = await w.run((f) => { const s = Math.round(f * 100) + '%'; if (s !== last) prog(0.93 + 0.06 * f, 'Lighting the streets ' + (last = s)); }, true);
    console.log('[boot] warmed ' + n.join('/'));
  }
  /** wait until the streamer has filled the surroundings of a place */
  async settle(p: THREE.Vector3, max = 15000) { const t = performance.now(); const c = this.cam.clone(); c.position.copy(p); do { this.city.update(c, p); this.ground.update(p.x, p.z); sweep(0.3); await new Promise((r) => setTimeout(r, 30)); } while ((!this.city.ready(p) || !this.ground.ready) && performance.now() - t < max); if (touchMode && this.ready) await unpackNear(p, send(this.r)); this.pipe.shadows.force = 4; }
  /** k: pixels per point, for a picture larger than the window */
  resize(k = 0) { const w = innerWidth, h = innerHeight; const inner = k || Math.min(devicePixelRatio, touchMode ? 1 : 1.25), dpr = k || (touchMode || !this.pipe.taa ? inner : Math.min(devicePixelRatio, this.pipe.sharp)); this.r.setPixelRatio(1); this.r.setSize(Math.round(w * dpr), Math.round(h * dpr), false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.pipe.setSize(w, h, dpr, inner); }
  /** far buildings leave the graphics card of a phone */ private parkT = 0; private put: ((g: THREE.BufferGeometry) => void) | null = null;
  private last = 0; private lastPost = new THREE.Vector3(1e9, 0, 0);
  private away = 0;
  /** a window nobody looks at must not keep the graphics card busy: 4 frames a second without focus, 30 behind a menu */
  private rest(t: number) { if (/headless/.test(location.search)) return 0; if (document.hasFocus()) { this.away = 0; return this.calm ? 32 : QUALITY.fps ? 1000 / QUALITY.fps - 1.5 : 0; } this.away ||= t; return t - this.away > 2500 ? 250 : 0; }
  /** the camera looks where a sliding car goes, not where it points */ private slide = 0; calm = false; /** photo mode: the world waits, only the camera moves */ still = false; private raf = 0; again() { cancelAnimationFrame(this.raf); this.last = performance.now(); this.raf = requestAnimationFrame(this.loop); }
  signs = new Signs(this); tables = new Tables(this); enigmas = new Enigmas(this); tales = new Tales(this); /** three small goals a day */ days = new Days(this); /** what the time of year brings */ season = new Season(this); hoops = new Hoops(this); hunt = new Hunt(this); company = new Company(this); poles = new Poles(this); radar = new Radar(this); police = new Police(this);
  /** wants the next finished frame, while the canvas still holds it */ grab: (() => void) | null = null;
  loop = (t: number) => { if (!this.manual) this.raf = requestAnimationFrame(this.loop); const gap = this.rest(t); if (gap && t - this.last < gap) return; const dt = Math.min(0.05, (t - this.last) / 1000 || 0.016); if (this.ui) this.tuner.tick((t - this.last) / 1000, (!gap || (touchMode && !this.calm && QUALITY.fps === 30)) && !this.away && !this.ui.busy); this.last = t; this.frame(dt); const f = this.grab; if (f) { this.grab = null; f(); } };
  /** pots, bins and hedges beside the front doors */ steps!: Doorsteps; /** leaves, dust, breath, steam, spray */ air = new Air(this);
  /** the prize of the starry night course: a tail of light behind a running lamplighter */
  private cometT = 0;
  private comet(dt: number) {
    if (G.uNight.value < 0.4 || !this.story.has('comet') || this.fly) return; const P = this.player, v = Math.hypot(P.vel.x, P.vel.z); if (v < 2.5) return; this.cometT += dt * Math.min(70, v * 7);
    while (this.cometT > 1) { this.cometT--; const r = () => Math.random() - 0.5; this.fx.add({ x: this.hpos.x + r() * 0.3, y: this.hpos.y + 0.75 + r() * 0.8, z: this.hpos.z + r() * 0.3, vx: r() * 0.35, vy: 0.12 + r() * 0.3, vz: r() * 0.35, life: 1.5 + Math.random() * 1.1, s0: 0.075, s1: 0.01, col: Math.random() < 0.3 ? 0xffe2a0 : 0x8fd4ff, i: 7 }); }
  }
  /** the prize of the hidden places: five moths that light your way in the dark */
  private moths(dt: number) {
    if (this.fly || !this.story.has('moths') || (G.uNight.value < 0.35 && !this.rooms.inside)) return; for (let i = 0; i < 5; i++) { if (Math.random() > dt * 34) continue; const t = this.clock * (0.7 + i * 0.13) + i * 1.9, r = 0.75 + 0.3 * Math.sin(t * 1.7 + i); this.fx.add({ x: this.hpos.x + Math.cos(t) * r, y: this.hpos.y + 1.25 + 0.45 * Math.sin(t * 2.3 + i * 2), z: this.hpos.z + Math.sin(t) * r, vx: 0, vy: 0.02, vz: 0, life: 0.34, s0: 0.05, s1: 0.012, col: 0xffe6a8, i: 6 }); }
  }
  private line: THREE.Mesh | null = null;
  /** the rope of light between the hand and the place it pulls to */
  private ropeLine() {
    const a = this.player.moves.aim; if (!a) { if (this.line) this.line.visible = false; return; } if (!this.line) { const c = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0); this.line = new THREE.Mesh(c, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd28a).multiplyScalar(7), toneMapped: false })); this.line.frustumCulled = false; this.scene.add(this.line); }
    (this.line.material as THREE.MeshBasicMaterial).color.copy(this.hero.tone).multiplyScalar(7); const h = this.hero.boneWorld('hand.R'), d = a.clone().sub(h), l = d.length(); this.line.visible = l > 0.2; this.line.position.copy(h); this.line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); this.line.scale.set(0.014, l, 0.014); if (Math.random() < 0.8) { const u = Math.random() * l; this.fx.add({ x: h.x + d.x * u, y: h.y + d.y * u, z: h.z + d.z * u, vy: -0.4, life: 0.5, s0: 0.05, s1: 0.01, col: 0xffd28a, i: 6 }); }
  }
  /** what a head needs from the game; `light` for others on a phone */
  heads(light = false) { return { light, strands: () => this.people.strands, warm: (m: THREE.Object3D) => this.warm(m), cast: (m: THREE.Object3D, on: boolean) => { if (on) this.pipe.shadows.add(m); else this.pipe.shadows.remove(m); } }; }
  /** the character page: the walker is always there, whatever the lens did before */ studio = false;
  /** on or off the own bicycle */
  ride() { if (this.scooters.riding) { this.scooters.end(); return; } const L = this.life.bike; if (!this.player.biking) { this.bike.use(L.style, L.paint); this.player.rideK = this.bike.style.k; } this.player.mount(); }
  frame(dt: number) { if (touchMode && (this.parkT -= dt) < 0) { this.parkT = 0.25; sweep(4); park(this.cam.position, this.put ??= send(this.r)); }
    if (this.still) { this.r.info.reset(); this.input.poll(); this.ui?.update(dt); this.input.end(); this.show(0, !this.rooms.inside); return; }
    this.clock += dt; G.uTime.value = this.clock; this.r.info.reset(); const P = this.player, inp = this.input; inp.poll();
    if (this.hold) { P.pos.copy(this.hold); P.prev.copy(this.hold); P.vel.set(0, 0, 0); } else { P.update(dt, inp, this.rig.yaw); if (this.drive.in) this.drive.update(dt); } for (const m of this.ph.movers) if (m.center.distanceToSquared(this.cam.position) < 1.4e6) m.sync(); P.render(this.hpos); G.uPlayer.value.copy(this.hpos);
    const s = this.hs; s.anim = P.anim; s.speed = P.speed(); s.vy = P.vel.y; s.yawRate = P.yawRate; s.t = this.clock; s.dt = dt; s.grounded = P.grounded; s.vel.copy(P.vel); s.bank = P.gliding ? -P.yawRate * 0.42 : 0; s.pitch = P.gliding ? sat(-P.vel.y / 14) : 0; s.side = P.moves.hang?.side ?? 0; s.aim = P.moves.aim; { const c = P.climb, on = !!c?.out && !c.mover; s.vault = on ? c!.t : -1; if (on) { const q = Math.cos(P.yaw), w = Math.sin(P.yaw); (s.hand ??= new THREE.Vector3()).set(c!.to.x + q * 0.34 - w * 0.06, c!.to.y - 0.02, c!.to.z - w * 0.34 - q * 0.06); } } this.lampRun.update(dt); this.jobs.update(dt); this.work.update(dt); this.stunts.update(dt); this.feats.update(dt); this.ropeLine();
    this.rooms.update(dt); const out = !this.rooms.inside; this.quest.update(dt); this.comet(dt); this.moths(dt); this.air.update(dt); if (out) this.steps.update(this.hpos); else this.steps.group.visible = false; this.touch.update(dt); this.friends?.step(dt); if (out) { this.traffic.update(dt); this.trip.update(dt); this.scooters.update(dt); this.police.update(dt); this.boarding.update(dt); this.people.update(dt); this.kickabout.update(dt); this.radar.update(dt); this.wildlife.update(dt, this); } else { this.night.inside(dt); this.homes.update(dt); } this.fx.update(dt, G.uWind.value);
    this.hero.root.position.copy(this.hpos); this.hero.root.rotation.y = P.yaw; if (inp.enabled && !this.rooms.inside && inp.hit('KeyB')) this.ride(); if (!P.driving) this.bike.update(dt, P, this.hero); else this.bike.group.visible = false; this.sit.update(dt); this.cafe.update(dt); this.life.update(dt); this.outfit.update();this.trip.lift.pose();this.trip.cab.sit();this.signs.update(dt,s);this.company.update(dt);this.tables.update(dt);this.enigmas.update();this.tales.update(dt);this.days.update(dt);this.season.update(dt);this.hoops.update(dt);this.hunt.update(dt);this.hero.update(s);this.friends?.update(s);
    for(let i=0;i<2;i++){
      const b=this.hero.boneWorld(i?'foot.L':'foot.R'),sole=G.uSoles.value[i];
      sole.set(b.x+.055*Math.sin(P.yaw),b.z+.055*Math.cos(P.yaw),P.yaw,
        out&&P.grounded&&!P.biking&&!P.driving&&!P.mover?Math.max(.15,1-Math.max(0,b.y-P.pos.y-.105)*4.5):0);
    }
    { const v = this.studio || !(this.rig.inside || this.rig.close || this.rig.tight || (this.trip.riding && !((this.trip.lift.who || this.trip.cab.in) && !this.trip.view))) || !!this.work?.shift; this.hero.root.visible = v; VEIL.value = this.studio ? 0 : this.rig.veil; this.hero.scarf.mesh.visible = v && !((this.hero.seat?.back ?? 0) > 0.5); }
    if (!this.fly) this.rig.update(dt, this.drive.driving ? this.drive.pos : this.trip.riding ? this.trip.pos : this.hpos, inp, { speed: s.speed, vy: s.vy, air: !P.grounded, glide: P.gliding, bike: P.biking, yaw: P.yaw + (this.drive.driving && this.drive.v > 0 ? this.slide = damp(this.slide, this.drive.drift * 0.62 * smooth(4, 9, this.drive.pace), 7, dt) : 0), car: this.drive.driving ? { L: this.drive.rig!.car.L, v: this.drive.v, far: this.drive.view === 1 } : this.trip.riding && !this.trip.view ? { L: this.trip.cab.in ? this.trip.cab.length : this.trip.lift.who ? this.trip.lift.length : this.trip.bus.a ? 13 : 24, v: this.trip.speed, far: !this.trip.lift.who && !this.trip.cab.in, free: !!this.trip.train, own: true } : undefined }); this.ui?.update(dt); inp.end();
    this.show(dt, out);
  }
  /** everything that follows from where the camera stands, and the picture itself */
  private show(dt: number, out: boolean) {
    const P = this.player; if (this.rig.jumped) { this.rig.jumped = false; this.pipe.cut(); } this.cam.updateMatrixWorld(true); this.atmo.update(dt, this.cam.position); G.uCam.value.copy(this.cam.position); if (out) { this.ground.update(this.cam.position.x, this.cam.position.z); this.city.update(this.cam, this.hpos); this.forest.rear = !!this.pipe.rear.car && this.pipe.rear.every > 0; this.forest.update(this.cam); this.shrubs.update(this.cam); this.lmUpdate(this.cam.position, dt); if (this.lastPost.distanceToSquared(this.hpos) > 16) { this.lastPost.copy(this.hpos); this.forest.near(this.hpos.x, this.hpos.z, P.driving ? 18 : 9, this.ph.posts); this.poles.fill(this.hpos.x, this.hpos.z, P.driving ? 22 : 9, this.ph.posts); this.steps.fill(this.hpos.x, this.hpos.z, P.driving ? 22 : 9, this.ph.posts); if (!P.driving) this.poles.bulk(this.hpos.x, this.hpos.z, 9, this.ph.posts); this.radar.fill(this.hpos.x, this.hpos.z, 22, this.ph.posts); } this.poles.update(dt); this.terrain.update(this.cam); this.grass.update(this.cam); this.paint.update(this.cam.position); } this.radar.snap(); this.pipe.focus.k = this.rig.focus.k; this.pipe.focus.d = this.rig.focus.d; this.pipe.render(dt || 0.05 /* the eye goes on adapting while the world stands still */);
  }
}

