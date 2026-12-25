/**
 * What the children did stays done. One JSON blob in localStorage, always in a
 * try/catch: inside a sandboxed frame storage may throw, and then the island
 * simply lives for this visit only.
 */
const KEY = 'road-home-island-1';
export class Save {
  private data: Record<string, unknown> = {};
  private writers: (() => void)[] = [];
  private dirty = false;
  private wait = 0;
  private closed = false;
  readonly works: boolean;
  constructor(use = true) {
    let ok = false;
    if (use) try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const v = JSON.parse(raw) as unknown; if (v && typeof v === 'object' && !Array.isArray(v)) this.data = v as Record<string, unknown>; }
      ok = true;
    } catch { /* no storage here, or a damaged save: start fresh */ }
    this.works = ok;
  }
  get hasAny(): boolean { return Object.keys(this.data).length > 0; }
  /** Your own saved object. Read it when installing; `fallback` when there is none. */
  get<T>(slot: string, fallback: T): T { const v = this.data[slot]; return v === undefined || v === null ? fallback : (v as T); }
  /** Store plain JSON. Written to disk a moment later and when the page is hidden. */
  set(slot: string, value: unknown): void { this.data[slot] = value; this.dirty = true; }
  /** For big things (sand, ground colour): called just before writing, to call set(). */
  onWrite(fn: () => void): void { this.writers.push(fn); }
  touch(): void { this.dirty = true; }
  update(dt: number): void { this.wait += dt; if (this.dirty && this.wait > 3) this.flush(); }
  flush(): void {
    this.wait = 0;
    if (!this.dirty || !this.works || this.closed) return;
    this.dirty = false;
    try { for (const w of this.writers) w(); localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* full or refused: keep playing */ }
    this.dirty = false;
  }
  /** Forget everything. The caller then rebuilds the page. */
  clear(): void { this.closed = true; this.data = {}; try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ } }
}
export function packBytes(a: Uint8Array): string {
  let s = '';
  for (let i = 0; i < a.length; i += 4096) s += String.fromCharCode(...a.subarray(i, i + 4096));
  return btoa(s);
}
export function unpackBytes(s: unknown, length: number): Uint8Array | null {
  if (typeof s !== 'string') return null;
  try {
    const b = atob(s);
    if (b.length !== length) return null;
    const out = new Uint8Array(length);
    for (let i = 0; i < length; i++) out[i] = b.charCodeAt(i);
    return out;
  } catch { return null; }
}
