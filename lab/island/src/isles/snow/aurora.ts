/**
 * Northern lights, painted by hand. In the evening the big button starts a ribbon of light: wherever
 * the hero runs, a curtain hangs in the air behind it, in the colour on its hooves or in one of its
 * own. When it is finished it floats up and stays over the isle for the night.
 */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, StreamDrawUsage } from 'three';
import { clamp01 } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import { shared } from '../../render/toy.ts';
import { ink } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { note } from '../../sound/sound.ts';
import { hubOf } from './hub.ts';

addIcon('aurora', '<rect x="4" y="6" width="56" height="52" rx="14" fill="#4d4a92"/><path d="M12 40c4-22 10-24 16-14s10 8 14-6 7-8 10-2v22c-4-6-8-2-12 4s-10 6-14-2-9-4-14 4z" fill="#7ff0c0"/><path d="M12 40c4-22 10-24 16-14s10 8 14-6 7-8 10-2v7c-4-6-7-4-10 6s-9 12-14 4-9-4-16 12z" fill="#ffb0e0"/><circle cx="16" cy="15" r="2.500" fill="#fff"/><circle cx="34" cy="13" r="2" fill="#fff"/>');

export interface Aurora {
  /** Finished ribbons, and how long they were in all. */
  painted: number;
  length: number;
  paint(w: Who): void;
  readonly ready: boolean;
}

/** Strokes kept in the sky, points in each. */
const STROKES = 6, POINTS = 96, STEP = 0.32, LONG = 8, HUES = [0x5ff0b0, 0x7fd0ff, 0xff9fe0, 0xb59bff, 0xffd98a, 0x8cf5e0] as const;

export const installAurora: InstallToy = (is) => {
  const hub = hubOf(is), verts = STROKES * POINTS * 3, pos = new Float32Array(verts * 3), col = new Float32Array(verts * 4), index: number[] = [];
  for (let s = 0; s < STROKES; s++) for (let i = 0; i < POINTS - 1; i++) for (let k = 0; k < 2; k++) { const a = (s * POINTS + i) * 3 + k, b = a + 3; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const geo = new BufferGeometry(), P = new BufferAttribute(pos, 3).setUsage(StreamDrawUsage), C = new BufferAttribute(col, 4).setUsage(StreamDrawUsage);
  geo.setAttribute('position', P);
  geo.setAttribute('tint', C);
  geo.setIndex(index);
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { uTime: shared.uTime, uNight: shared.uNight },
    vertexShader: `attribute vec4 tint; varying vec4 vTint; varying float vRay; uniform float uTime;
void main(){ vTint = tint; vec3 p = position; float w = uTime * 0.7 + p.x * 0.5 + p.z * 0.35;
p.x += sin(w) * 0.35; p.z += cos(w * 0.8) * 0.3; vRay = p.x * 3.1 + p.z * 2.3; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    // Fine upright rays wander along the curtain.
    fragmentShader: `varying vec4 vTint; varying float vRay; uniform float uTime; uniform float uNight;
void main(){ float ray = 0.72 + 0.28 * sin(vRay * 2.0 + uTime * 0.8) * sin(vRay * 0.7 - uTime * 0.5);
gl_FragColor = vec4(vTint.rgb * 1.12, vTint.a * ray * smoothstep(0.05, 0.5, uNight)); }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.name = 'aurora';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 5;
  is.scene.add(mesh);

  const strokes = Array.from({ length: STROKES }, () => ({ n: 0, who: null as Who | null, t: 0, rise: 0, hue: 0, last: 0, gone: 0, x: new Float32Array(POINTS), z: new Float32Array(POINTS), y: new Float32Array(POINTS) }));
  let next = 0, dirty = false, step = 0;
  const own: Record<Who, number> = { truck: -1, unicorn: -1 }, c = new Color(), d = new Color(), hsl = { h: 0, s: 0, l: 0 };
  const api: Aurora = {
    painted: 0, length: 0,
    get ready() { return is.day.night > 0.35; },
    paint(w) {
      if (own[w] >= 0 || !api.ready) return;
      const i = next, s = strokes[i]!;
      next = (next + 1) % STROKES;
      if (s.who) own[s.who] = -1;
      s.n = 0;
      s.who = w;
      s.t = s.rise = s.gone = 0;
      s.hue = ink[w].left > 0 ? ink[w].hex : HUES[(api.painted + (w === 'truck' ? 1 : 0)) % HUES.length]!;
      own[w] = i;
      is.sound.play('sparkle', { x: is.heroes[w].pos.x, z: is.heroes[w].pos.z });
      is.folk.stay(w, LONG + 1);
    },
  };
  hub.aurora = api;
  is.sound.define('aurora', (k, t, g) => { k.tone(t, 523.25 * g.pitch, 1.4, 0.035 * g.gain, 'sine'); k.tone(t + 0.05, 784 * g.pitch, 1.2, 0.02 * g.gain, 'sine'); });

  const finish = (s: (typeof strokes)[number]): void => {
    const w = s.who!;
    own[w] = -1;
    s.who = null;
    s.rise = 0.001;
    if (s.n < 4) { s.n = 0; return; }
    api.painted++;
    const h = is.heroes[w];
    h.cheer();
    is.sound.play('chime', { x: h.pos.x, z: h.pos.z });
    is.folk.friends.forEach((f) => { if (Math.hypot(f.x - h.pos.x, f.z - h.pos.z) < 14) f.joy(1.6); });
  };
  const grow = (s: (typeof strokes)[number], dt: number): void => {
    const w = s.who!, h = is.heroes[w], p = h.pos;
    s.t += dt;
    const n = s.n, x = p.x - h.fx * 0.6, z = p.z - h.fz * 0.6, far = n ? Math.hypot(x - s.x[n - 1]!, z - s.z[n - 1]!) : 9;
    if (far > STEP) {
      s.x[n] = x;
      s.z[n] = z;
      s.y[n] = p.y + 2.5;
      s.n++;
      if (n) api.length += far;
      dirty = true;
      if (n % 5 === 0) { is.sound.play('aurora', { x: p.x, z: p.z, pitch: note(step++ % 7) / 523.25 }); is.fx.burst('star', p.x, p.y + 3, p.z, { n: 2, color: [s.hue, 0xffffff], size: 0.2, out: 1, up: 1.2, fall: 0, life: 1.2 }); }
    }
    if (s.t > LONG || s.n >= POINTS) finish(s);
  };
  /** Both edges fade to nothing; the colour turns a little from the foot of the curtain to its top. */
  const write = (): void => {
    for (let k = 0; k < STROKES; k++) {
      const s = strokes[k]!;
      c.set(s.hue);
      c.getHSL(hsl);
      for (let i = 0; i < POINTS; i++) {
        const j = Math.min(i, Math.max(0, s.n - 1)), v = (k * POINTS + i) * 3, up = s.rise * 3.6, live = s.n > 1 && i < s.n;
        const end = live ? clamp01(i / 5) * clamp01((s.n - 1 - i) / (s.who ? 2 : 5)) * (1 - s.gone) : 0, wide = 2.6 + 1.1 * Math.sin(i * 0.23 + k) + s.rise * 1.2;
        for (let e = 0; e < 3; e++) {
          const a = (v + e) * 3, b = (v + e) * 4;
          pos[a] = s.x[j]!;
          pos[a + 1] = s.y[j]! + up + (e === 0 ? -0.5 : e === 1 ? 0.35 : wide);
          pos[a + 2] = s.z[j]! - s.rise * 1.4 * (e === 2 ? 1.15 : 1);
          d.setHSL((hsl.h + (e === 2 ? 0.16 : e === 1 ? 0.02 : -0.03) + Math.sin(i * 0.08) * 0.05 + 1) % 1, 0.85, 0.62);
          col[b] = d.r;
          col[b + 1] = d.g;
          col[b + 2] = d.b;
          col[b + 3] = e === 1 ? (0.8 - 0.25 * s.rise) * end : 0;
        }
      }
    }
    P.needsUpdate = C.needsUpdate = true;
  };
  for (const w of WHO) is.interact.addVerb({
    id: 'aurora', who: w, rank: 2.7, icon: 'aurora',
    can: () => api.ready && own[w] < 0 && !is.heroes[w].air && is.time - rested[w] > 5,
    run: () => { rested[w] = is.time + LONG; api.paint(w); },
  });
  /** Between two ribbons it is the turn of the paper lanterns. */
  const rested: Record<Who, number> = { truck: -9, unicorn: -9 };
  return {
    id: 'aurora',
    update(dt) {
      for (let i = 0; i < STROKES; i++) {
        const s = strokes[i]!;
        if (s.who) grow(s, dt);
        else if (s.n && s.rise < 1) { s.rise = Math.min(1, s.rise + dt * 0.16); dirty = true; }
        // Morning: they are gone, and the sky is free for new ones.
        if (s.n && !s.who && is.day.night < 0.04) s.n = 0;
      }
    },
    draw() {
      let any = false;
      for (let i = 0; i < STROKES; i++) if (strokes[i]!.n > 1) any = true;
      mesh.visible = any && is.day.night > 0.04;
      if (dirty && mesh.visible) { dirty = false; write(); }
    },
    state: () => ({ painted: api.painted, length: +api.length.toFixed(1), points: strokes.map((s) => s.n) }),
  };
};
