/**
 * On-device storage (localStorage) with an in-memory fallback. Nothing ever
 * leaves the device: there are no network calls anywhere in the game.
 */
const PREFIX = 'roadhome.v1.';
const memory = new Map<string, string>();

function ls(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = ls()?.getItem(PREFIX + key) ?? memory.get(key) ?? null;
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  try {
    ls()?.setItem(PREFIX + key, raw);
  } catch {
    /* storage full or blocked: the in-memory copy keeps this session going */
  }
}

export function remove(key: string): void {
  memory.delete(key);
  try {
    ls()?.removeItem(PREFIX + key);
  } catch {
    /* ignore */
  }
}

/** Remove everything this game has stored. */
export function clearAll(): void {
  memory.clear();
  try {
    const s = ls();
    if (!s) return;
    const keys: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k && k.startsWith(PREFIX)) keys.push(k);
    }
    for (const k of keys) s.removeItem(k);
  } catch {
    /* ignore */
  }
}
