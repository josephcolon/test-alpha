/**
 * The sea. One table of Gerstner waves drives both the water shader and
 * everything that floats, so a duck always sits exactly on the wave you see.
 */
interface Wave { dx: number; dz: number; k: number; w: number; a: number; q: number }
const make = (deg: number, len: number, amp: number, steep: number): Wave => {
  const k = (Math.PI * 2) / len, r = (deg * Math.PI) / 180;
  return { dx: Math.cos(r), dz: Math.sin(r), k, w: Math.sqrt(9.8 * k) * 0.62, a: amp, q: steep };
};
export const WAVES: readonly Wave[] = [make(100, 12, 0.17, 0.9), make(62, 7.4, 0.1, 0.9), make(140, 4.7, 0.055, 0.8), make(20, 3.1, 0.03, 0.7)];
/** How much of the waves is left over ground at height h (0 = sea level): calm at the shore. */
export const WAVE_CALM = 0.16;
export function waveStrength(ground: number): number {
  const t = Math.min(1, Math.max(0, -ground / 2.6));
  return ground >= 0 ? WAVE_CALM : WAVE_CALM + (1 - WAVE_CALM) * t * t * (3 - 2 * t);
}
/** Height of the surface above the point x,z at time t. The sideways shove of each wave is undone in two steps. */
export function waveHeight(x: number, z: number, t: number, strength: number): number {
  let gx = x, gz = z, y = 0;
  for (let it = 0; it < 3; it++) {
    let ox = 0, oz = 0;
    y = 0;
    for (let i = 0; i < WAVES.length; i++) {
      const w = WAVES[i]!, p = w.k * (w.dx * gx + w.dz * gz) - w.w * t, c = Math.cos(p) * w.a * w.q * strength;
      y += Math.sin(p) * w.a * strength; ox += w.dx * c; oz += w.dz * c;
    }
    gx = x - ox; gz = z - oz;
  }
  return y;
}
const f = (n: number): string => { const s = n.toFixed(6); return n < 0 ? `(${s})` : s; };
/** GLSL twin: vec3 seaWave(vec2 p, float t, float strength, out vec3 normal) */
export const WAVE_GLSL = /* glsl */ `
float seaStrength(float g){ float t = clamp(-g / 2.6, 0.0, 1.0); return ${f(WAVE_CALM)} + ${f(1 - WAVE_CALM)} * t * t * (3.0 - 2.0 * t); }
vec3 seaWave(vec2 p, float t, float s, out vec3 n){
  vec3 o = vec3(0.0); vec2 d = vec2(0.0); float a;
${WAVES.map((w) => `  a = ${f(w.k)} * dot(vec2(${f(w.dx)}, ${f(w.dz)}), p) - ${f(w.w)} * t; o += vec3(${f(w.dx * w.a * w.q)} * cos(a), ${f(w.a)} * sin(a), ${f(w.dz * w.a * w.q)} * cos(a)) * s; d += vec2(${f(w.dx)}, ${f(w.dz)}) * ${f(w.k * w.a)} * cos(a) * s;`).join('\n')}
  n = normalize(vec3(-d.x, 1.0, -d.y));
  return o;
}`;
