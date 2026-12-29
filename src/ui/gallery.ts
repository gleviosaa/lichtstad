import * as THREE from 'three';

/** a picture taken in the game, small enough to keep: it hangs in a home and shows in the phone */
export interface Shot { id: string; w: number; h: number; t: number; place: string; blob: Blob }
const MAX = 60;

class Gallery {
  list: Shot[] = []; private db: IDBDatabase | null = null; private tex = new Map<string, Promise<THREE.Texture | null>>(); private urls = new Map<string, string>();
  /** resolves once the album has been read; without storage it simply stays empty */
  ready: Promise<void> = new Promise((done) => {
    try {
      const r = indexedDB.open('lichtstad-album', 1); r.onupgradeneeded = () => r.result.createObjectStore('shots', { keyPath: 'id' }); r.onerror = r.onblocked = () => done();
      r.onsuccess = () => { this.db = r.result; const q = this.db.transaction('shots').objectStore('shots').getAll(); q.onsuccess = () => { this.list = (q.result as Shot[]).filter((s) => s?.id && s.blob).sort((a, b) => b.t - a.t); done(); }; q.onerror = () => done(); };
    } catch { done(); }
  });
  has(id: string) { return this.list.some((s) => s.id === id); }
  ratio(id: string) { const s = this.list.find((q) => q.id === id); return s ? Math.min(2.2, Math.max(0.45, s.w / s.h)) : 1.5; }
  url(id: string) { let u = this.urls.get(id); if (!u) { const s = this.list.find((q) => q.id === id); if (!s) return ''; this.urls.set(id, (u = URL.createObjectURL(s.blob))); } return u; }
  texture(id: string) { let t = this.tex.get(id); if (!t) { const u = this.url(id); t = u ? new THREE.TextureLoader().loadAsync(u).then((x) => { x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x; }).catch(() => null) : Promise.resolve(null); this.tex.set(id, t); } return t; }
  /** keeps a smaller copy; the oldest leaves when the album is full */
  async add(from: HTMLCanvasElement, place: string) {
    await this.ready; const k = Math.min(1, 1280 / Math.max(from.width, from.height)), c = document.createElement('canvas'); c.width = Math.round(from.width * k); c.height = Math.round(from.height * k); const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.86)); if (!blob) return; const s: Shot = { id: Date.now().toString(36), w: c.width, h: c.height, t: Date.now(), place, blob }; this.list.unshift(s); this.put((o) => o.put(s)); while (this.list.length > MAX) this.remove(this.list[this.list.length - 1].id);
  }
  remove(id: string) { this.list = this.list.filter((s) => s.id !== id); this.put((o) => o.delete(id)); const u = this.urls.get(id); if (u) URL.revokeObjectURL(u); this.urls.delete(id); void this.tex.get(id)?.then((t) => t?.dispose()); this.tex.delete(id); }
  private put(f: (o: IDBObjectStore) => void) { try { if (this.db) f(this.db.transaction('shots', 'readwrite').objectStore('shots')); } catch { /* a full disk loses the picture, not the game */ } }
}
export const gallery = new Gallery();
