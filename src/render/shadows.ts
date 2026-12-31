import { touchMode } from '../core/touch-mode';
import * as THREE from 'three';
import { SHADOW_CASCADES } from './glsl';
import { G, L_SHADOW } from './globals';

// Four stable cascades in one 4096 atlas. Near cascades refresh every frame, distant ones are time-sliced.
const RADII = [13, 46, 165, 640];
const RATE = [1, 2, 4, 9];


export class Shadows {
  rt!: THREE.WebGLRenderTarget;
  cams = RADII.map(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000));
  casters = new Set<THREE.Mesh>();
  frame = 0;
  force = 4; /** 2 = distant cascades refresh half as often */ lazy = 1;
  /** texels along one side of a cascade */ tile = 0;
  private swapped: THREE.Mesh[] = []; private mats: THREE.Material[] = []; // kept from frame to frame
  private fallback = new THREE.MeshDepthMaterial();
  constructor(private renderer: THREE.WebGLRenderer) {
    this.size(touchMode ? 512 : 2048);
    this.cams.forEach((c, i) => { c.layers.set(L_SHADOW); (c as any).userData.i = i; });
  }
  size(tile: number) {
    if (tile === this.tile) return; this.tile = tile; this.rt?.depthTexture?.dispose(); this.rt?.dispose();
    this.rt = new THREE.WebGLRenderTarget(tile * 2, tile * 2, { format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false });
    const d = new THREE.DepthTexture(tile * 2, tile * 2, THREE.UnsignedIntType);
    d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.rt.depthTexture = d; G.uShadowMap.value = d; G.uShadowTile.value.set(tile, 0.5 / tile); this.force = 4;
  }
  add(root: THREE.Object3D) {
    root.traverse((o: any) => { if (o.isMesh && o.castShadow) { o.layers.enable(L_SHADOW); this.casters.add(o); } });
  }
  remove(root: THREE.Object3D) { root.traverse((o: any) => this.casters.delete(o)); }

  private place(i: number, view: THREE.Camera, dir: THREE.Vector3) {
    const cam = this.cams[i], r = RADII[i];
    const fwd = new THREE.Vector3(); view.getWorldDirection(fwd);
    const c = new THREE.Vector3().setFromMatrixPosition(view.matrixWorld).addScaledVector(fwd, r * (i < 3 ? 0.78 : 0.6));
    const up = Math.abs(dir.y) > 0.98 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const m = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), up);
    const inv = m.clone().transpose();
    c.applyMatrix4(inv);
    const tx = (2 * r) / this.tile;
    c.x = Math.round(c.x / tx) * tx; c.y = Math.round(c.y / tx) * tx;
    c.applyMatrix4(m);
    const D = 300 + r * 1.3;
    cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 0; cam.far = D * 2;
    cam.position.copy(c).addScaledVector(dir, D);
    cam.quaternion.setFromRotationMatrix(m);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5 - (0.02 + tx * 0.6) / (D * 2), 0, 0, 0, 1);
    G.uShadowMat.value[i].copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    G.uShadowTexel.value.setComponent(i, tx);
  }

  render(scene: THREE.Scene, view: THREE.Camera, dir: THREE.Vector3) {
    const R = this.renderer;
    this.frame++; const TILE = this.tile;
    const todo = RATE.slice(0, SHADOW_CASCADES).map((r, i) => i).filter((i) => this.force > 0 || (this.frame + i) % (RATE[i] * (i ? this.lazy : 1)) === 0);
    if (this.force > 0) this.force--;
    for (const m of this.casters) {
      if (!m.visible) continue;
      this.swapped.push(m); this.mats.push(m.material as THREE.Material);
      m.material = (m as any).customShadow || (m.material as any).depthMat || this.fallback;
    }
    const bg = scene.background, env = scene.environment, fog = scene.fog;
    scene.background = null; scene.environment = null; scene.fog = null;
    const ac = R.autoClear; R.autoClear = false;
    for (const i of todo) {
      this.place(i, view, dir);
      const x = (i & 1) * TILE, y = (i >> 1) * TILE;
      this.rt.viewport.set(x, y, TILE, TILE); this.rt.scissor.set(x, y, TILE, TILE); this.rt.scissorTest = true;
      R.setRenderTarget(this.rt);
      R.clear(true, true, false);
      for (const m of this.swapped) if ((m as any).maxCascade !== undefined) (m as any)._v = m.visible, m.visible = i <= (m as any).maxCascade;
      R.render(scene, this.cams[i]);
      for (const m of this.swapped) if ((m as any).maxCascade !== undefined) m.visible = (m as any)._v;
    }
    R.autoClear = ac;
    scene.background = bg; scene.environment = env; scene.fog = fog;
    for (let i = 0; i < this.swapped.length; i++) this.swapped[i].material = this.mats[i];
    this.swapped.length = this.mats.length = 0;
    R.setRenderTarget(null);
  }
}
