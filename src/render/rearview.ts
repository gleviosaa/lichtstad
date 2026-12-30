import * as THREE from 'three';
import { L_MAIN, L_MIRROR } from './globals';
import { rt } from './fullscreen';

/** What the inner mirror of the driven car shows: x and y of the middle of the glass in the car's own space, 1 while there is a picture. */
export const REAR = { tex: { value: null as THREE.Texture | null }, at: { value: new THREE.Vector3() } };

/** The street behind the car, drawn small and only every few pictures, and only while the driver looks out of the windscreen. */
export class RearView {
  private target = rt(384, 104, { depthBuffer: true }); private cam = new THREE.PerspectiveCamera(9, 384 / 104, 0.4, 900); private turn = 0; private q = new THREE.Vector3();
  /** draws every n-th picture; 0 leaves the glass plain */ every = 0;
  /** the car whose mirror it is, its own space with the front at -z; null when nobody looks into it */ car: { root: THREE.Object3D; own: THREE.Object3D; glass: THREE.Vector3 } | null = null;
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.PerspectiveCamera, hide: THREE.Object3D[], ground: { mesh: THREE.Object3D; shadow: THREE.Object3D }, before: () => void, after: () => void) {
    const c = this.car; if (!c || !this.every) { REAR.at.value.z = 0; return; }
    // out of sight, beside the picture or behind the driver: nothing to draw
    const q = this.q.copy(c.glass).applyMatrix4(c.own.matrixWorld).applyMatrix4(eye.matrixWorldInverse), h = Math.tan((eye.fov * Math.PI) / 360) * -q.z; if (q.z > -0.05 || Math.abs(q.x) > h * eye.aspect + 0.12 || Math.abs(q.y) > h + 0.05) { REAR.at.value.z = 0; return; } const fresh = !REAR.at.value.z; REAR.at.value.set(c.glass.x, c.glass.y, 1); /* at the edge, where the map lies over it, seldom */ const n = Math.abs(q.x) > h * eye.aspect * 0.78 ? this.every * 5 : this.every; if (this.turn++ % n && !fresh) return; REAR.tex.value = this.target.texture;
    const v = this.cam; v.position.copy(c.glass).applyMatrix4(c.own.matrixWorld); v.up.set(0, 1, 0).transformDirection(c.own.matrixWorld); v.lookAt(new THREE.Vector3(0, -0.02, 1).transformDirection(c.own.matrixWorld).add(v.position)); v.updateMatrixWorld(true);
    // its own ground: the picture ahead has only the pieces in front of it, the shadows have all around
    const off = [c.root, ground.mesh, ...hide].filter((o) => o.visible); for (const o of off) o.visible = false; ground.shadow.layers.enable(L_MAIN); v.layers.set(L_MAIN); v.layers.enable(L_MIRROR); before(); r.setRenderTarget(this.target); r.clear(); r.render(scene, v); after(); r.setRenderTarget(null); ground.shadow.layers.disable(L_MAIN); for (const o of off) o.visible = true;
  }
}
