import { touchMode } from './touch-mode';
export class Input {
  stick = { x: 0, y: 0, run: false };
  keys = new Set<string>(); pressed = new Set<string>(); mx = 0; my = 0; wheel = 0; locked = false; private rmb = false; pad: Gamepad | null = null; padPrev: boolean[] = []; enabled = true; sens = 1; invertY = false; usingPad = false; virtual: { x: number; y: number; jump: boolean; sprint: boolean } | null = null;
  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => { if (e.metaKey || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'AltLeft'].includes(e.code)) e.preventDefault(); if (!e.repeat) this.pressed.add(e.code); this.keys.add(e.code); this.usingPad = false; });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.rmb = false; });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; if (this.locked && !this.want) { /* asked for, but no longer needed when it came */ document.exitPointerLock(); return; } this.onLock?.(this.locked); });
    addEventListener('mousemove', (e) => { if (this.locked || this.rmb) { this.mx += e.movementX; this.my += e.movementY; } });
    el.addEventListener('mousedown', (e) => { if (e.button === 0) this.pressed.add('Mouse0'); this.rmb = true; }); addEventListener('mouseup', () => (this.rmb = false)); el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 60); }, { passive: true });
  }
  onLock: ((l: boolean) => void) | null = null;
  private want = false;
  lock() { this.want = true; if (!touchMode && !this.locked) { try { const p: any = this.el.requestPointerLock(); p?.catch?.(() => {}); } catch {} } } unlock() { this.want = false; if (this.locked) document.exitPointerLock(); }
  down(...c: string[]) { return this.enabled && c.some((k) => this.keys.has(k)); } hit(...c: string[]) { return c.some((k) => this.pressed.has(k)); }
  poll() { const p = navigator.getGamepads?.().find((g) => g && g.connected && g.mapping === 'standard') || null; this.pad = p; if (p) { const map: Record<number, string> = { 0: 'Space', 1: 'KeyC', 2: 'KeyE', 3: 'KeyF', 8: 'KeyM', 9: 'Escape', 12: 'KeyR' }; p.buttons.forEach((b, i) => { if (b.pressed && !this.padPrev[i] && map[i]) { this.pressed.add(map[i]); this.usingPad = true; } this.padPrev[i] = b.pressed; }); if (Math.hypot(p.axes[0], p.axes[1]) > 0.3) this.usingPad = true; } }
  axis(): { x: number; y: number } { if (this.virtual) return { x: this.virtual.x, y: this.virtual.y }; if (!this.enabled) return { x: 0, y: 0 }; let {x,y} = this.stick; if (this.down('KeyW', 'ArrowUp')) y += 1; if (this.down('KeyS', 'ArrowDown')) y -= 1; if (this.down('KeyA')) x -= 1; if (this.down('KeyD')) x += 1; const p = this.pad; if (p && Math.hypot(p.axes[0], p.axes[1]) > 0.18) { x += p.axes[0]; y -= p.axes[1]; } const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x, y }; }
  look(dt: number) { let x = this.mx * 0.0023 * this.sens, y = this.my * 0.0023 * this.sens; this.mx = this.my = 0; if (this.down('ArrowLeft')) x -= 2.2 * dt; if (this.down('ArrowRight')) x += 2.2 * dt; const p = this.pad; if (p) { const f = (v: number) => (Math.abs(v) < 0.14 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.14) / 0.86) ** 1.6); x += f(p.axes[2]) * 3.1 * dt * this.sens; y += f(p.axes[3]) * 2.2 * dt * this.sens; } if (this.invertY) y = -y; return { x, y }; }
  jumpHeld() { return this.virtual ? this.virtual.jump : this.down('Space') || !!this.pad?.buttons[0]?.pressed; } sprint() { return this.virtual ? this.virtual.sprint : this.stick.run || this.down('ShiftLeft', 'ShiftRight') || !!this.pad?.buttons[10]?.pressed || (this.pad?.buttons[7]?.value ?? 0) > 0.4; }
  end() { this.pressed.clear(); this.wheel = 0; }
}
