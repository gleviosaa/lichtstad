import * as THREE from 'three';
import type { Rig } from '../world/rig';
import type { Hero } from './hero';
import { CARS } from '../world/cars';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), ONE = V(1, 1, 1);

/** sitting on something `h` high, or with the knees up on the ground; k = 0 standing, 1 seated */
export function sitting(h: number, k: number, breath: number): NonNullable<Hero['seat']> {
  const low = h < 0.2 ? k : 0, y = 0.92 + (h + 0.085 - 0.92) * k, hand = y + 0.12 + 0.2 * low, z = 0.12 + 0.2 * k + 0.06 * low;
  return { m: new THREE.Matrix4(), hip: V(0, y + breath, -0.02 * k), feet: [V(0.12, 0.085, 0.12 + 0.3 * k + 0.04 * low), V(-0.12, 0.085, 0.12 + 0.26 * k + 0.02 * low)], hands: [V(0.17, hand + breath, z), V(-0.17, hand + breath, z)], back: k };
}

/** the seats of a car: 0 at the wheel, 1 beside it, 2 and 3 in the back; how many there are */
export function seatsOf(kind: number) {
  const K = CARS[kind];
  return K.two || K.blank ? 2 : 4;
}

/** where the middle of a seat is, in the frame of the bodywork */
export function seatAt(rig: Rig, n: number) {
  const s = rig.seat.clone();
  if (n === 1 || n === 3) s.x = -s.x;
  if (n > 1) s.z -= 0.86;
  return s;
}

/** the pose of somebody in seat `n`; their own space stands at the car's origin and looks along `yaw` */
export function seated(rig: Rig, n: number, yaw: number): NonNullable<Hero['seat']> {
  const inv = new THREE.Matrix4().compose(rig.root.position, new THREE.Quaternion().setFromAxisAngle(UP, yaw), ONE).invert();
  const hip = seatAt(rig, n);
  hip.y -= 0.075;
  // further forward in the back, away from the tailgate
  hip.z += n > 1 ? 0.1 : 0.05;
  const reach = n > 1 ? 0.42 : 0.6;
  let hands = [V(hip.x + 0.1, hip.y + 0.05, hip.z + 0.36), V(hip.x - 0.1, hip.y + 0.05, hip.z + 0.36)];
  if (!n) {
    const own = rig.body.matrixWorld.clone().invert();
    hands = [1, -1].map((s) => V(s * 0.165, 0.03, 0.015).applyMatrix4(rig.steer.matrixWorld).applyMatrix4(own));
  }
  return { m: inv.multiply(rig.body.matrixWorld), hip, feet: [V(hip.x + 0.13, hip.y - 0.27, hip.z + reach), V(hip.x - 0.13, hip.y - 0.27, hip.z + reach + 0.03)], hands, back: 1 };
}
