/**
 * The hair salon (defs/hair-salon.ts): who sits in the chair, their hair in
 * all its styles, clips, tools and the bright little shop. Pure.
 *
 * The figure is 240 x 250 units, facing the front. Hair is three pieces, each
 * with a cloth of its own: the top, and a lock on either side that turns from
 * loose into a braid, a bun or curls in three steps.
 */
import { cloth, DYE, dyeDeep, dyeLight, palette } from '../art';
import { at, circle, ellipse, flipAbout, mix, path, rect, shadow, soft, sparkle, starPath, stroke, svg } from '../art/toy';
import { fabric } from '../core/creations';
import type { Rng } from '../core/rng';
import { shelf } from '../core/supplies';
import type { DyeColor, Fabric, FriendId, HomePiece, Level, ManeColor, PatternKind, TextureKind } from '../core/types';
import { STAGE_VIEWBOX } from '../world/layout';
import { mixUp } from './makeover-plan';
import type { Pt } from './place-free';

export const HEAD = { w: 240, h: 250 } as const;

/* ---------- What there is ---------- */

export type ClientId = 'unicorn' | FriendId | 'lion' | 'yeti';
export type StyleId = 'braid' | 'pigtail' | 'bun' | 'curls' | 'bubbles' | 'loops';
export type ClipId = 'bow' | 'flower' | 'star' | 'heart' | 'gem' | 'cherry' | 'shell' | 'feather';
/** Why somebody comes: what has to be done before the fun begins. */
export type CareId = 'wash' | 'brush' | 'leaves';

export const CLIENTS = shelf<ClientId>('client', [
  { id: 'unicorn' }, { id: 'royal' }, { id: 'garden' }, { id: 'moon' }, { id: 'sea' }, { id: 'lion', level: 2, trips: 3 }, { id: 'yeti', level: 4, trips: 6 },
]);
export const STYLES = shelf<StyleId>('hairstyle', [
  { id: 'braid' }, { id: 'pigtail' }, { id: 'bun' }, { id: 'curls', level: 2, trips: 3 }, { id: 'bubbles', level: 3, trips: 4 }, { id: 'loops', level: 4, trips: 6 },
]);
export const CLIPS = shelf<ClipId>('clip', [
  { id: 'bow' }, { id: 'flower' }, { id: 'star' }, { id: 'heart' }, { id: 'cherry', level: 2, trips: 3 }, { id: 'gem', level: 3, trips: 4 }, { id: 'shell', level: 4, trips: 6 }, { id: 'feather', level: 5, trips: 8 },
]);
export const CARES: readonly CareId[] = ['wash', 'brush', 'leaves'];
const ids = <T extends string>(s: { items: ReadonlyArray<{ id: T }> }): T[] => s.items.map((i) => i.id);

/* ---------- Rounds ---------- */

/** How many clips the hair wants, and how many it holds. */
export const CLIP_LEAST: Record<Level, number> = { 1: 2, 2: 3, 3: 3, 4: 4, 5: 4 };
export const CLIP_MOST = 7;
/** Spots to wash, brush or pick out. */
export const SPOTS_AT: Record<Level, number> = { 1: 4, 2: 5, 3: 5, 4: 6, 5: 6 };

/** Three to choose from: the unicorn is always one of them, and `first` is this visit's guest. */
export function planClients(rng: Rng, first: ClientId, all: readonly ClientId[]): ClientId[] {
  const others = rng.shuffle(all.filter((c) => c !== 'unicorn' && c !== first));
  return rng.shuffle(([...new Set<ClientId>(['unicorn', first]), ...others]).slice(0, 3));
}
/** What needs doing first. From level 3 there are two things, one after the other, the wash last. */
export function planCare(rng: Rng, first: CareId, level: Level): CareId[] {
  if (level < 3) return [first];
  const second = rng.pick(CARES.filter((c) => c !== first));
  return [first, second].sort((a, b) => (a === 'wash' ? 1 : 0) - (b === 'wash' ? 1 : 0));
}
/** Three ways to do the hair; the newest one in reach is always among them. */
export function planStyles(rng: Rng, first: StyleId, all: readonly StyleId[]): StyleId[] {
  const newest = all[all.length - 1];
  const must = [...new Set([first, newest])];
  return rng.shuffle([...must, ...rng.shuffle(all.filter((s) => !must.includes(s)))].slice(0, 3));
}

export type HairItem = { kind: 'dye'; color: DyeColor } | { kind: 'pattern'; pattern: PatternKind; accent: DyeColor } | { kind: 'texture'; texture: TextureKind };
/** The colour table: pots of dye first, then streaks and shimmer. Eight things at first, sixteen at the most. */
export function hairShelf(rng: Rng, from: { colours: readonly DyeColor[]; patterns: readonly PatternKind[] }, level: Level): HairItem[] {
  const dyes = mixUp(rng, from.colours.filter((c) => c !== 'brown')).map((color): HairItem => ({ kind: 'dye', color }));
  const patterns = rng.shuffle(from.patterns.filter((p) => ['stripes', 'dots', 'stars', 'hearts', 'zigzag', 'flowers', 'waves'].includes(p)));
  const fancy: HairItem[] = [
    { kind: 'pattern', pattern: 'stripes', accent: rng.pick(['yellow', 'white', 'aqua']) },
    { kind: 'texture', texture: 'sparkle' },
    ...patterns.filter((p) => p !== 'stripes').map((pattern): HairItem => ({ kind: 'pattern', pattern, accent: rng.pick(['yellow', 'white', 'pink']) })),
  ];
  const n = level <= 2 ? 8 : level <= 4 ? 12 : 16;
  const potions = fancy.slice(0, n / 4);
  // One fancy thing in every handful, always the last of the four.
  const out: HairItem[] = [];
  for (let page = 0; page < n / 4; page += 1) out.push(...Array.from({ length: 3 }, (_, i) => dyes[(page * 3 + i) % dyes.length]), potions[page % potions.length]);
  return out;
}
/** A dab on one piece of hair: a colour keeps the streaks, streaks keep the colour. */
export function dab(f: Fabric, item: HairItem): Fabric {
  if (item.kind === 'dye') return { ...f, color: item.color, accent: f.accent === item.color ? (item.color === 'white' ? 'pink' : 'white') : f.accent };
  if (item.kind === 'texture') return { ...f, texture: f.texture === item.texture ? 'cotton' : item.texture };
  // The same streaks again are washed out.
  if (f.pattern === item.pattern) return { ...f, pattern: 'plain' };
  return { ...f, pattern: item.pattern, accent: item.accent === f.color ? (f.color === 'white' ? 'pink' : 'white') : item.accent };
}
export const itemSvg = (i: HairItem, on: DyeColor): string => {
  if (i.kind === 'dye') return potionSvg(fabric(i.color));
  const base: DyeColor = on === 'white' || on === 'silver' ? 'purple' : on;
  return potionSvg(i.kind === 'pattern' ? fabric(base, { pattern: i.pattern, accent: i.accent === base ? 'white' : i.accent }) : fabric(base, { texture: i.texture }));
};

export interface Clip {
  what: ClipId;
  color: DyeColor;
}
export function clipTray(rng: Rng, inReach: readonly ClipId[], colours: readonly DyeColor[]): Clip[] {
  const tints = mixUp(rng, colours.filter((c) => c !== 'brown' && c !== 'white'));
  const late = inReach.slice(4).reverse().slice(0, 2);
  const kinds = [...late, ...rng.shuffle(inReach.filter((c) => !late.includes(c)))];
  return Array.from({ length: Math.max(4, Math.ceil(kinds.length / 4) * 4) }, (_, i) => ({ what: kinds[i % kinds.length], color: tints[i % tints.length] }));
}

export interface PlacedClip {
  what: Clip;
  at: [number, number];
}
export interface HairLook {
  who: ClientId;
  style: StyleId;
  top: Fabric;
  left: Fabric;
  right: Fabric;
  clips: PlacedClip[];
  /** Painted on the left and the right cheek (from the fourth level). */
  cheeks?: [Clip, Clip];
}
const NATURAL: Record<ClientId, DyeColor> = { unicorn: 'pink', royal: 'brown', garden: 'orange', moon: 'purple', sea: 'brown', lion: 'orange', yeti: 'silver' };
export const plainHair = (who: ClientId, color: DyeColor = NATURAL[who]): HairLook => ({ who, style: 'braid', top: fabric(color), left: fabric(color), right: fabric(color), clips: [] });

/** A mane colour of the unicorn as a dye, and a finished head of hair as its mane. */
export const dyeOfMane = (m: ManeColor | null): DyeColor => (m === null ? 'pink' : m === 'violet' || m === 'rainbow' ? 'purple' : m);
export const maneOf = (h: HairLook): ManeColor => (new Set([h.top.color, h.left.color, h.right.color]).size > 2 ? 'rainbow' : h.top.color);

/** Where clips may go: over the hair, never on the face. Long styles have hair at the sides, the others keep to the top. */
export function clipArea(style: StyleId): Pt[] {
  const top: Pt[] = [[62, 92], [66, 58], [92, 34], [120, 28], [148, 34], [174, 58], [178, 92], [160, 74], [120, 62], [80, 74]];
  if (style === 'bun') return [[42, 74], [46, 40], [92, 30], [148, 30], [194, 40], [198, 74], [160, 74], [120, 62], [80, 74]];
  if (style === 'loops' || style === 'pigtail') return top;
  return [[40, 206], [44, 110], [66, 58], [92, 34], [120, 28], [148, 34], [174, 58], [196, 110], [200, 206], [176, 206], [172, 96], [160, 74], [120, 62], [80, 74], [68, 96], [64, 206]];
}
export const CLIP_NICE: readonly Pt[] = [[84, 50], [156, 50], [120, 40], [66, 74], [174, 74], [100, 44], [140, 44]];
export const CLIP_GAP = 23;

/* ---------- Saving ---------- */

export function hairPieces(h: HairLook): HomePiece[] {
  const p = (id: string, style: string, f: Fabric): HomePiece => ({ id: `hair-salon.${id}`, style, fabric: f, trim: { kind: 'none', color: 'white' }, by: 'p1' });
  return [
    p('left', 'lock', h.left), p('right', 'lock', h.right),
    ...h.clips.map((c, i) => p(`clip-${i + 1}`, `${c.what.what}.${Math.round(c.at[0])}.${Math.round(c.at[1])}`, fabric(c.what.color))),
    ...(h.cheeks ?? []).map((c, i) => p(`cheek-${i + 1}`, c.what, fabric(c.color))),
    p('photo', `${h.who}.${h.style}.${h.clips.length}${h.cheeks ? '.cheeks' : ''}`, h.top),
  ];
}
export function hairOf(all: readonly HomePiece[]): HairLook | null {
  const of = (id: string): HomePiece | undefined => all.find((q) => q.id === `hair-salon.${id}`);
  const main = of('photo');
  const [who, style, count, painted] = (main?.style ?? '').split('.');
  if (!main || !ids(CLIENTS).includes(who as ClientId) || !ids(STYLES).includes(style as StyleId)) return null;
  const clips = Array.from({ length: Math.min(CLIP_MOST, Number(count) || 0) }, (_, i): PlacedClip | null => {
    const q = of(`clip-${i + 1}`);
    const [what, x, y] = (q?.style ?? '').split('.');
    const spot: [number, number] = [Number(x), Number(y)];
    return q && ids(CLIPS).includes(what as ClipId) && spot.every((v) => v >= 0 && v <= 250) ? { what: { what: what as ClipId, color: q.fabric.color }, at: spot } : null;
  });
  const cheeks = [1, 2].map((i) => of(`cheek-${i}`)).flatMap((q) => (q && FACE_PAINTS.includes(q.style as ClipId) ? [{ what: q.style as ClipId, color: q.fabric.color }] : []));
  return { ...(painted && cheeks.length === 2 ? { cheeks: [cheeks[0], cheeks[1]] as [Clip, Clip] } : {}), who: who as ClientId, style: style as StyleId, top: main.fabric, left: of('left')?.fabric ?? main.fabric, right: of('right')?.fabric ?? main.fabric, clips: clips.filter((c): c is PlacedClip => c !== null) };
}
export function safeHair(v: unknown, clean: (f: unknown) => Fabric | null): HairLook | null {
  const o = (v ?? {}) as Partial<Record<keyof HairLook, unknown>>;
  const [top, left, right] = [clean(o.top), clean(o.left), clean(o.right)];
  if (!ids(CLIENTS).includes(o.who as ClientId) || !ids(STYLES).includes(o.style as StyleId) || !top || !left || !right) return null;
  const cheeks = (Array.isArray(o.cheeks) ? o.cheeks : []).filter((c): c is Clip => FACE_PAINTS.includes((c as Partial<Clip> | null)?.what as ClipId) && clean({ ...top, color: (c as Clip).color }) !== null);
  return { ...(cheeks.length === 2 ? { cheeks: [cheeks[0], cheeks[1]] as [Clip, Clip] } : {}), who: o.who as ClientId, style: o.style as StyleId, top, left, right, clips: [] };
}

/* ---------- Face paint ---------- */

/** What can be painted on a cheek. */
export const FACE_PAINTS: readonly ClipId[] = ['star', 'heart', 'flower'];
/** Eight little pots: every picture in several colours, none twice. */
export const planPaints = (rng: Rng, colours: readonly DyeColor[]): Clip[] => {
  const tints = rng.sample(colours.filter((c) => c !== 'brown' && c !== 'silver' && c !== 'white'), 8);
  return tints.map((color, i) => ({ what: FACE_PAINTS[i % FACE_PAINTS.length], color }));
};
/** Where they go, and the brush to paint them with. */
export const CHEEK_AT = [90, 150] as const;
export const cheeksLayer = (c: ReadonlyArray<Clip | null>): string => c.map((p, i) => (p ? at(CHEEK_AT[i], 116, clipMark(p), 0.8) : '')).join('');
export const paintPotSvg = (c: Clip): string => svg('0 0 60 60', ellipse(30, 48, 23, 8, '#cbbbe4') + rect(7, 22, 46, 27, 9, '#e9def7') + ellipse(30, 23, 23, 8, '#fffaff') + ellipse(30, 23, 19, 6, DYE[c.color]) + at(30, 40, clipMark(c), 0.86));

/* ---------- Hair ---------- */

/** Three steps make every style. */
export const STEPS_PER_SIDE = 3;
type XY = [number, number];
/** The middle of a lock, from the ear (t = 0) to its tip (t = 1), left side. */
const along = (t: number): XY => [72 - 18 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62), 88 + 118 * t];

/** Brown hair is a deep chestnut, not the light brown of the paint box. */
const BROWN = { main: '#8d6654', deep: '#704e42', light: '#b08873' } as const;
const chestnut = (f: Fabric): boolean => f.color === 'brown' && f.pattern === 'plain' && f.texture === 'cotton';
const deepOf = (f: Fabric): string => (f.color === 'brown' ? BROWN.deep : dyeDeep(f.color));
const lightOf = (f: Fabric): string => (f.color === 'brown' ? BROWN.light : dyeLight(f.color));

/** A shape in its cloth with a darker lip under it. */
const inCloth = (f: Fabric, d: (fill: string) => string, lip = 2.6): string => `<g transform="translate(0 ${lip})">${d(deepOf(f))}</g>` + (chestnut(f) ? d(BROWN.main) : cloth(d, f, { scale: 1.9 }));

/** What still hangs loose, from `t` down: a soft wavy lock. */
function loose(f: Fabric, t: number): string {
  if (t >= 1) return '';
  const [x0, y0] = along(t);
  const h = 206 - y0;
  const w = 17 + 7 * (1 - t);
  const d = `M${x0 - 10} ${y0 - 8}C${x0 - w - 10} ${y0 + h * 0.25} ${x0 - w - 4} ${y0 + h * 0.6} ${50 - w} ${y0 + h * 0.8}C${50 - w - 2} ${y0 + h * 1.04} ${50 + w * 0.7} ${y0 + h * 1.08} ${52 + w} ${y0 + h * 0.84}C${56 + w} ${y0 + h * 0.6} ${x0 + w - 2} ${y0 + h * 0.4} ${x0 + 13} ${y0 - 8}Z`;
  return (
    inCloth(f, (fill) => path(d, fill), 3) +
    stroke(`M${x0 - 8} ${y0 + 4}C${x0 - w} ${y0 + h * 0.4} ${46 - w * 0.4} ${y0 + h * 0.6} ${48 - w * 0.5} ${y0 + h * 0.84}`, lightOf(f), 4, { opacity: 0.6 }) +
    stroke(`M${x0 + 4} ${y0 + 6}C${x0 - 2} ${y0 + h * 0.4} ${52} ${y0 + h * 0.6} ${54} ${y0 + h * 0.86}`, deepOf(f), 2.6, { opacity: 0.45 })
  );
}
/** What is left hanging from the ear while the rest is being wound up: shorter each time. */
const shorter = (f: Fabric, k: number): string => at(72, 84, at(-72, -84, loose(f, 0)), k === 1 ? 0.84 : 0.6);
/** One plait: two strands crossing. */
const plait = (f: Fabric, x: number, y: number, s = 1): string =>
  inCloth(f, (fill) => ellipse(x - 7 * s, y, 12 * s, 9.4 * s, fill, { transform: `rotate(34 ${x - 7 * s} ${y})` }) + ellipse(x + 7 * s, y, 12 * s, 9.4 * s, fill, { transform: `rotate(-34 ${x + 7 * s} ${y})` })) +
  stroke(`M${x - 11 * s} ${y - 3 * s}Q${x - 5 * s} ${y + 1 * s} ${x - 1 * s} ${y + 5 * s}`, lightOf(f), 2.4 * s, { opacity: 0.6 });
const band = (f: Fabric, x: number, y: number, r = 8): string => {
  const c = f.color === 'yellow' || f.color === 'gold' ? 'purple' : 'yellow';
  return rect(x - r, y - 3.4, r * 2, 8, 4, dyeDeep(c)) + rect(x - r, y - 4.4, r * 2, 7.6, 3.8, DYE[c]);
};

/** The left lock after `n` of the three steps. */
export function lockSvg(style: StyleId, f: Fabric, n: number): string {
  const k = Math.min(STEPS_PER_SIDE, Math.max(0, n));
  if (k === 0) return loose(f, 0);
  const done = k === STEPS_PER_SIDE;
  switch (style) {
    case 'braid': {
      let out = done ? inCloth(f, (fill) => path('M46 188Q36 210 52 214Q70 210 62 188Z', fill)) + band(f, 54, 190) : loose(f, k / 3);
      for (let i = k * 2 - 1; i >= 0; i -= 1) {
        const [x, y] = along((i + 0.3) / 6.4);
        out += plait(f, x, y, 1.12 - i * 0.03);
      }
      return out;
    }
    case 'bubbles': {
      let out = done ? inCloth(f, (fill) => path('M42 186Q32 212 52 216Q72 212 62 186Z', fill)) : loose(f, k / 3);
      for (let i = k - 1; i >= 0; i -= 1) {
        const [x, y] = along((i + 0.38) / 3.2);
        out += inCloth(f, (fill) => ellipse(x, y, 19.5 - i, 19, fill)) + ellipse(x - 6, y - 7, 5, 4, '#ffffff', { opacity: 0.4 });
        const [bx, by] = along((i + 0.9) / 3.2);
        out += band(f, bx, by, 9);
      }
      return out;
    }
    case 'curls': {
      let out = done ? '' : loose(f, k / 3);
      const rings = [2, 4, 6][k - 1];
      for (const [dx, extra] of [[-12, 0], [12, -1], [0, 0]] as const) {
        for (let i = rings + extra; i >= 0; i -= 1) {
          const [x, y] = along(i / 7.2);
          const cx = x + dx * (0.6 + i * 0.08);
          out += inCloth(f, (fill) => ellipse(cx, y + 2, 12.4, 8.6, fill, { transform: `rotate(-16 ${cx} ${y + 2})` }), 2.2) + stroke(`M${cx - 7} ${y}Q${cx} ${y - 4} ${cx + 7} ${y - 3}`, lightOf(f), 2.4, { opacity: 0.65 });
        }
      }
      return out;
    }
    case 'bun': {
      const r = 13 + k * 5;
      const spiral = `M66 52Q58 44 50 52Q46 62 58 66Q74 64 72 48Q66 34 50 38`;
      return (
        (done ? inCloth(f, (fill) => path('M70 90Q60 104 66 120Q76 110 78 92Z', fill), 2) : shorter(f, k)) +
        inCloth(f, (fill) => circle(58, 50, r, fill), 3) +
        `<g transform="translate(58 50) scale(${r / 28}) translate(-60 -50)">${stroke(spiral, deepOf(f), 4, { opacity: 0.5 })}${stroke('M44 38Q50 28 62 27', lightOf(f), 5, { opacity: 0.7 })}</g>` +
        (done ? band(f, 72, 74, 9) : '')
      );
    }
    case 'pigtail': {
      // Gathered higher and higher, and fuller each time.
      const lift = [0, 14, 26, 38][k];
      const w = 1 + k * 0.1;
      const d = 'M72 70C40 62 14 84 12 122C10 158 22 176 34 190C36 176 42 170 50 178C62 162 76 128 78 84Z';
      return `<g transform="rotate(${lift - 26} 74 78) translate(74 78) scale(${w}) translate(-74 -78)">${inCloth(f, (fill) => path(d, fill), 3)}${stroke('M58 80C34 88 26 112 28 146', lightOf(f), 5, { opacity: 0.6 })}${stroke('M66 88C52 104 44 130 46 158', deepOf(f), 3, { opacity: 0.45 })}</g>` + (done ? band(f, 70, 76, 11) : '');
    }
    case 'loops': {
      const count = [4, 7, 11][k - 1];
      let out = done ? '' : shorter(f, k);
      for (let i = count - 1; i >= 0; i -= 1) {
        const a = (-52 - i * 30) * (Math.PI / 180);
        out += plait(f, 52 + 23 * Math.cos(a), 124 + 32 * -Math.sin(-a), 0.78);
      }
      return out + (done ? band(f, 66, 100, 9) : '');
    }
  }
}

/* ---------- Faces ---------- */

interface Face {
  skin: string;
  deep: string;
  cheek: string;
}
const FACES: Record<ClientId, Face> = {
  royal: { skin: '#9c6647', deep: '#7f4f38', cheek: '#c9705f' },
  garden: { skin: '#fbdcc4', deep: '#efbfa2', cheek: '#f79a94' },
  moon: { skin: '#eec096', deep: '#d9a274', cheek: '#ee8f80' },
  sea: { skin: '#c98f66', deep: '#ad744e', cheek: '#df7f6a' },
  unicorn: { skin: '#fff7ec', deep: '#f0ddcf', cheek: '#ff9db5' },
  lion: { skin: '#fbd48c', deep: '#eebb68', cheek: '#f3957b' },
  yeti: { skin: '#cfe5f6', deep: '#abcbe6', cheek: '#f5a9c0' },
};
const both = (b: string): string => b + flipAbout(120, b);

function faceSvg(id: ClientId, happy: boolean): string {
  const f = FACES[id];
  const INK = palette.eye;
  const eye = happy ? stroke('M95 105Q103 95 111 105', INK, 4) : ellipse(103, 102, 6.4, 7.6, INK) + circle(105.4, 99, 2.5, '#ffffff') + circle(101, 105.4, 1.2, '#ffffff', { opacity: 0.8 });
  const cheeks = both(ellipse(88, 116, 7.6, 5, f.cheek, { opacity: 0.55 }));
  const animal = id === 'unicorn' || id === 'lion';
  let extra = '';
  let mouth = stroke(happy ? 'M108 117Q120 130 132 117' : 'M111 119Q120 126 129 119', mix(f.deep, '#8f3f46', 0.6), 3.4);
  if (id === 'unicorn') {
    extra = ellipse(120, 125, 29, 19, f.deep) + ellipse(120, 123, 29, 19, '#ffffff') + both(ellipse(110, 119, 2.8, 3.6, '#e9a5b9'));
    mouth = stroke(happy ? 'M108 127Q120 138 132 127' : 'M111 129Q120 135 129 129', '#d98aa0', 3.2);
  } else if (id === 'lion') {
    extra = both(ellipse(111, 124, 12, 10, '#fff3dc')) + soft('M113 112H127L120 120Z', '#c4705c', 4);
    mouth = stroke('M120 121V125M108 126Q114 133 120 126Q126 133 132 126', '#b0604e', 2.8);
  } else if (id === 'yeti') {
    extra = ellipse(120, 114, 7, 5, '#8fb2d8') + ellipse(118, 112.6, 2.6, 1.6, '#ffffff', { opacity: 0.7 });
    mouth = stroke(happy ? 'M107 121Q120 135 133 121' : 'M110 122Q120 130 130 122', '#7a86b8', 3.2);
  }
  const freckles = id === 'garden' ? both([[90, 110], [95, 113]].map(([x, y]) => circle(x, y, 1.4, f.deep)).join('')) : '';
  const brows = animal || id === 'yeti' ? '' : both(stroke('M95 88Q102 84 109 87', mix(f.deep, '#4a3a4a', 0.5), 2.6, { opacity: 0.7 }));
  return cheeks + freckles + extra + both(eye) + brows + mouth;
}

/** Everything but the hair: chair, cape, neck, ears, head. */
export function bodyLayer(id: ClientId, happy = false): string {
  const f = FACES[id];
  const ears =
    id === 'unicorn' ? '' : id === 'lion' ? '' : both(circle(74, 104, 8.6, f.deep) + circle(74, 103, 8, f.skin));
  return (
    // the chair's back, and the cape with its little collar
    rect(56, 128, 128, 116, 34, '#d98aa8') + rect(56, 124, 128, 116, 34, '#f2a8c1') +
    path('M120 142C160 142 200 168 208 236Q208 250 194 250H46Q32 250 32 236C40 168 80 142 120 142Z', '#a88fd6', { transform: 'translate(0 3)' }) +
    path('M120 140C160 140 200 166 208 234Q208 248 194 248H46Q32 248 32 234C40 166 80 140 120 140Z', '#c9b4f0') +
    stroke('M84 166Q72 200 72 244M156 166Q168 200 168 244', '#b49be2', 4, { opacity: 0.7 }) + [[104, 190], [136, 206], [108, 226], [150, 236], [88, 214]].map(([x, y]) => soft(starPath(x, y, 5), '#e4d8fb', 1.6)).join('') +
    stroke('M120 128V146', f.deep, 24) + ellipse(120, 148, 25, 9, '#e4d8fb') + ellipse(120, 146, 21, 7, f.skin) +
    ears + ellipse(120, 103, 47, 45, f.deep) + ellipse(120, 101, 47, 45, f.skin) + faceSvg(id, happy)
  );
}
/** Hair behind the head. */
export function backLayer(id: ClientId, f: Fabric): string {
  const deep = deepOf(f);
  if (id === 'lion') return ([[74, 60, 24], [96, 40, 24], [120, 34, 25], [144, 40, 24], [166, 60, 24], [64, 88, 24], [176, 88, 24], [66, 118, 22], [174, 118, 22]] as const).map(([x, y, r]) => circle(x, y, r, deep)).join('');
  return path('M64 112C52 44 90 22 120 22C150 22 188 44 176 112Q172 138 150 142H90Q68 138 64 112Z', deep);
}
const FRINGE: Record<'part' | 'straight' | 'puff' | 'tuft', string> = {
  part: 'M66 104C56 46 90 24 120 24C150 24 184 46 174 104C172 82 158 66 124 48C104 74 80 80 66 104Z',
  straight: 'M66 104C54 44 90 24 120 24C150 24 186 44 174 104Q168 84 162 78Q152 86 141 77Q131 86 120 77Q109 86 99 77Q88 86 78 78Q72 84 66 104Z',
  puff: 'M64 102Q52 88 62 76Q54 58 72 52Q74 34 94 36Q104 20 120 26Q136 20 146 36Q166 34 168 52Q186 58 178 76Q188 88 176 102Q174 86 162 82Q154 70 142 74Q132 62 120 70Q108 62 98 74Q86 70 78 82Q66 86 64 102Z',
  tuft: 'M74 82C62 44 92 24 120 24C148 24 178 44 166 82C160 66 150 58 138 56C142 68 136 82 124 86C126 76 122 70 114 68C108 78 98 80 90 78C94 70 92 64 90 62Q78 68 74 82Z',
};
const FRINGE_OF: Record<ClientId, keyof typeof FRINGE> = { royal: 'puff', garden: 'part', moon: 'straight', sea: 'part', unicorn: 'tuft', lion: 'puff', yeti: 'tuft' };
const CURLS = [[80, 60], [98, 48], [120, 40], [142, 48], [160, 60], [108, 60], [132, 60], [74, 80], [166, 80]] as const;
export function topLayer(id: ClientId, f: Fabric): string {
  const d = FRINGE[FRINGE_OF[id]];
  const horn =
    id === 'unicorn'
      ? soft('M108 44L120 -4L132 44Z', '#f2c65c', 5) + soft('M108 44L120 -4L122 44Z', '#ffe9ae', 5) + stroke('M112 30Q121 30 129 24M115 16Q121 16 126 11', '#f79ac0', 4)
      : '';
  const ears =
    id === 'unicorn'
      ? both(soft('M72 58Q60 34 68 18Q88 26 92 46Z', FACES.unicorn.deep, 6) + soft('M72 56Q61 34 68 18Q88 26 91 44Z', FACES.unicorn.skin, 5) + soft('M75 48Q69 36 72 27Q82 32 85 43Z', '#f9bcd3', 3))
      : id === 'lion'
        ? both(circle(70, 48, 15, FACES.lion.deep) + circle(70, 46, 14, FACES.lion.skin) + circle(71, 48, 7.6, '#f3a98a'))
        : id === 'yeti'
          ? both(stroke('M82 34Q70 26 70 12', '#a9b8d8', 13) + stroke('M82 32Q70 24 70 11', '#f6efff', 10))
          : '';
  return (
    (id === 'unicorn' ? '' : ears) + inCloth(f, (fill) => path(d, fill), 3) +
    stroke('M82 56Q92 38 110 34', lightOf(f), 6, { opacity: 0.65 }) + stroke('M150 40Q164 50 168 68', deepOf(f), 3.4, { opacity: 0.4 }) + (FRINGE_OF[id] === 'puff' ? CURLS.map(([x, y]) => stroke(`M${x - 7} ${y + 3}Q${x - 5} ${y - 6} ${x + 3} ${y - 4}Q${x + 9} ${y - 1} ${x + 4} ${y + 4}`, deepOf(f), 2.8, { opacity: 0.45 })).join('') : '') +
    (id === 'unicorn' ? ears : '') + horn
  );
}
export const clipsLayer = (clips: readonly PlacedClip[]): string => clips.map((c) => at(c.at[0], c.at[1], clipMark(c.what), 1.05)).join('');
export const layerSvg = (body: string): string => svg(`0 0 ${HEAD.w} ${HEAD.h}`, body);

/** The whole head of hair at once: for cards and the photograph. */
export function headMarkup(h: HairLook, n: number = STEPS_PER_SIDE, happy = false): string {
  return backLayer(h.who, h.top) + bodyLayer(h.who, happy) + (h.cheeks ? cheeksLayer(h.cheeks) : '') + lockSvg(h.style, h.left, n) + flipAbout(120, lockSvg(h.style, h.right, n)) + topLayer(h.who, h.top) + clipsLayer(h.clips);
}
export const headSvg = (h: HairLook, n?: number, happy?: boolean): string => svg(h.style === 'pigtail' && n !== 0 ? '-24 -10 288 260' : '8 -6 224 236', headMarkup(h, n, happy));

/* ---------- Clips, about 28 round (0, 0) ---------- */

export function clipMark({ what, color }: Clip): string {
  const c = DYE[color];
  const d = dyeDeep(color);
  const l = dyeLight(color);
  switch (what) {
    case 'bow': {
      const half = path('M0 0C-5 -11 -18 -12 -18 -2C-18 9 -6 9 0 0Z', d, { transform: 'translate(0 2)' }) + path('M0 0C-5 -11 -18 -12 -18 -2C-18 9 -6 9 0 0Z', c) + stroke('M-5 -1Q-10 -6 -13.5 -4', l, 2.2);
      return half + `<g transform="scale(-1 1)">${half}</g>` + circle(0, 1, 4.8, d) + circle(0, 0, 4.4, l);
    }
    case 'flower':
      return [0, 72, 144, 216, 288].map((a) => circle(7 * Math.sin((a * Math.PI) / 180), 1.4 - 7 * Math.cos((a * Math.PI) / 180), 6, d)).join('') + [0, 72, 144, 216, 288].map((a) => circle(7 * Math.sin((a * Math.PI) / 180), -7 * Math.cos((a * Math.PI) / 180), 6, c)).join('') + circle(0, 0, 4.8, color === 'yellow' || color === 'gold' ? '#fffaf2' : palette.gold);
    case 'star':
      return soft(starPath(0, 2, 11), d, 4) + soft(starPath(0, 0, 11), c, 4) + ellipse(-3, -4, 3, 2, '#ffffff', { opacity: 0.6 });
    case 'heart':
      return path('M0 12C-19 0 -14 -13 -6 -12Q-2 -11 0 -6Q2 -11 6 -12C14 -13 19 0 0 12Z', d, { transform: 'translate(0 2)' }) + path('M0 12C-19 0 -14 -13 -6 -12Q-2 -11 0 -6Q2 -11 6 -12C14 -13 19 0 0 12Z', c) + ellipse(-6, -6, 3, 2.2, '#ffffff', { opacity: 0.6 });
    case 'gem':
      return soft('M0 14L-13 -2L-7 -10H7L13 -2Z', d, 3) + soft('M0 12L-13 -2L-7 -10H7L13 -2Z', c, 3) + soft('M-7 -9H7L4 -2H-4Z', l, 2) + sparkle(9, -10, 5, '#ffffff');
    case 'cherry':
      return stroke('M-7 6Q-4 -8 5 -13Q7 -4 7 7', '#7cbf86', 3) + ellipse(9, -11, 6, 3.4, '#8fd3a0', { transform: 'rotate(-20 9 -11)' }) + circle(-7, 9, 7.4, d) + circle(-7, 8, 7.2, c) + circle(8, 11, 7.4, d) + circle(8, 10, 7.2, c) + circle(-9.4, 5.6, 2, '#ffffff', { opacity: 0.75 }) + circle(5.6, 7.6, 2, '#ffffff', { opacity: 0.75 });
    case 'shell':
      return soft('M0 12L-13 -1Q-11 -12 0 -12Q11 -12 13 -1Z', d, 4) + soft('M0 10L-13 -2Q-11 -13 0 -13Q11 -13 13 -2Z', c, 4) + stroke('M0 8V-9M-3 7L-8 -7M3 7L8 -7', l, 2.4);
    case 'feather':
      return path('M-12 14C-18 -4 -4 -18 13 -16C14 0 4 14 -12 14Z', d, { transform: 'translate(0 2)' }) + path('M-12 14C-18 -4 -4 -18 13 -16C14 0 4 14 -12 14Z', c) + stroke('M-14 17Q-4 2 8 -11', '#ffffff', 2.4) + stroke('M-6 7L-10 0M-1 1L-3 -8', l, 2);
  }
}
export const clipSvg = (c: Clip): string => svg('-21 -20 42 42', clipMark(c));

/* ---------- Tools and what they do ---------- */

/** A round bottle of colour; what is inside is a cloth like any other. */
export function potionSvg(f: Fabric): string {
  return svg('0 0 60 60', rect(22, 3, 16, 12, 4, '#d9a877') + rect(22, 2, 16, 9, 4, '#efc697') + rect(20, 11, 20, 9, 4, '#e6ddf4') + circle(30, 37, 21, '#cdbfe6') + circle(30, 35.6, 21, '#f3ecfc') + circle(30, 37, 17, dyeDeep(f.color)) + cloth((fill) => circle(30, 36, 17, fill), f, { scale: 1.4 }) + ellipse(22, 27, 5, 3.4, '#ffffff', { opacity: 0.7, transform: 'rotate(-36 22 27)' }));
}
export const foamSvg = (i: number): string =>
  svg('-30 -30 60 60', ([[-12, 6, 14], [10, 8, 15], [-2, -10, 16], [14, -8, 10], [-17, -7, 9]] as const).map(([x, y, r]) => circle(x, y + 2, r, '#c9dcf2')).join('') + ([[-12, 6, 14], [10, 8, 15], [-2, -10, 16], [14, -8, 10], [-17, -7, 9]] as const).map(([x, y, r]) => circle(x, y, r, '#ffffff')).join('') + circle(-6 + (i % 3) * 5, -8, 5, '#dff1fb') + circle(9, 4, 3.6, '#fbe3f0') + circle(-12, 8, 3.4, '#e6defa'));
/** A little knot in the hair's own colours. */
export const tangleSvg = (c: DyeColor, i: number): string =>
  svg('-26 -26 52 52', `<g transform="rotate(${i * 67})">${stroke('M-18 6C-24 -14 4 -24 12 -8C18 6 -8 16 -10 0C-10 -12 16 -14 18 4C18 18 -4 20 -14 14', c === 'brown' ? BROWN.deep : dyeDeep(c), 8)}${stroke('M-18 4C-24 -16 4 -26 12 -10C18 4 -8 14 -10 -2C-10 -14 16 -16 18 2C18 16 -4 18 -14 12', c === 'brown' ? BROWN.light : dyeLight(c), 4.4)}</g>`);
const LEAVES = [['#f0a35e', '#d98545'], ['#8fd3a0', '#6fbf8c'], ['#f4c95d', '#dfab3c'], ['#e98b7c', '#cf6f63']] as const;
export const leafSvg = (i: number): string => {
  const [c, d] = LEAVES[i % LEAVES.length];
  return svg('-20 -20 40 40', `<g transform="rotate(${(i * 83) % 360})">${path('M-14 14C-18 -6 -4 -17 16 -15C17 4 6 18 -14 14Z', d, { transform: 'translate(0 2)' })}${path('M-14 14C-18 -6 -4 -17 16 -15C17 4 6 18 -14 14Z', c)}${stroke('M-17 17L8 -8', d, 2.6)}</g>`);
};
export const TOOLS = {
  /** A bath sponge full of soap. */
  soap: (): string => svg('0 0 60 60', rect(8, 20, 44, 32, 14, '#efb63c') + rect(8, 16, 44, 32, 14, '#ffe08a') + [[20, 26, 3], [34, 24, 2.4], [42, 34, 3], [26, 38, 2.4], [16, 36, 2]].map(([x, y, r]) => circle(x, y, r, '#f4c95d')).join('') + circle(14, 16, 9, '#ffffff') + circle(26, 11, 10, '#ffffff') + circle(39, 15, 8, '#ffffff') + circle(26, 9, 3.4, '#dff1fb')),
  shower: (): string => svg('0 0 60 60', stroke('M34 14Q50 6 56 -8', palette.slate, 8) + soft('M12 20L36 8L42 20L20 32Z', palette.slateLight, 7) + stroke('M14 24L38 12', '#ffffff', 3, { opacity: 0.7 }) + ([[18, 40], [27, 36], [36, 32], [16, 52], [26, 49], [36, 45], [25, 60], [35, 57]] as const).map(([x, y]) => path(`M${x} ${y - 6}Q${x + 5} ${y + 1} ${x} ${y + 4}Q${x - 5} ${y + 1} ${x} ${y - 6}Z`, '#8fd0f2')).join('')),
  brush: (): string => svg('0 0 60 60', stroke('M34 42L50 62', '#e4749f', 11) + stroke('M33 40L49 60', '#f79ac0', 8) + ellipse(24, 24, 17, 23, '#e4749f', { transform: 'rotate(-38 24 24)' }) + ellipse(23, 22, 17, 23, '#f79ac0', { transform: 'rotate(-38 23 22)' }) + ellipse(22, 21, 11, 16, '#fde1ec', { transform: 'rotate(-38 22 21)' }) + [[14, 14], [22, 12], [16, 22], [24, 20], [20, 30], [28, 28]].map(([x, y]) => circle(x, y, 1.8, '#c98fc0')).join('')),
  /** Careful fingers: a soft mitten. */
  mitt: (): string => svg('0 0 60 60', soft('M16 50V26Q16 12 29 12Q42 12 42 26V32Q48 24 53 30Q55 40 42 50Z', '#4fb3b6', 5) + soft('M16 47V24Q16 10 29 10Q42 10 42 24V30Q48 22 53 28Q55 38 42 47Z', '#7fd8d6', 5) + rect(11, 46, 36, 11, 5.5, '#fffaf2')),
  comb: (): string => svg('0 0 60 60', [12, 20, 28, 36, 44].map((x) => rect(x, 24, 5, 28, 2.5, '#5a9fda')).join('') + rect(6, 12, 48, 17, 8.5, '#5a9fda') + rect(6, 10, 48, 16, 8, '#86c4f2') + rect(12, 13, 30, 4, 2, '#ffffff', { opacity: 0.6 })),
} as const;
export const CARE_ICON: Record<CareId, () => string> = { wash: TOOLS.soap, brush: TOOLS.brush, leaves: () => leafSvg(0) };
export const styleIcon = (): string => svg('24 78 66 144', lockSvg('braid', fabric('orange'), 3));

/** Where the spots lie on the hair (the figure's own units): top, both sides, never on the face. */
export const HAIR_SPOTS: ReadonlyArray<{ x: number; y: number }> = [{ x: 96, y: 48 }, { x: 56, y: 118 }, { x: 184, y: 118 }, { x: 52, y: 172 }, { x: 148, y: 48 }, { x: 188, y: 172 }];

/* ---------- The shop ---------- */

/** A bright little salon in the city: tiles, a round mirror, bottles on shelves, a checked floor. */
export function salonSvg(mirrored = false): string {
  const L = -80;
  const W = 860;
  let tiles = '';
  for (let y = 0; y < 250; y += 36) for (let x = L + ((y / 36) % 2) * 24; x < L + W; x += 48) tiles += rect(x + 2, y + 2, 44, 32, 7, (x + y) % 3 === 0 ? '#e2f4f1' : '#dbf0ee');
  let floor = '';
  for (let r = 0; r < 5; r += 1) for (let i = 0; i < 20; i += 1) if ((i + r) % 2 === 0) floor += rect(L + i * 44, 276 + r * 24, 44, 24, 0, '#f3e4ee');
  const bottle = (x: number, y: number, c: string, d: string, h: number): string => rect(x, y - h, 16, h, 6, d) + rect(x, y - h, 13, h, 5, c) + rect(x + 3.4, y - h - 8, 7, 9, 3, '#fffaf2') + rect(x + 2.6, y - h * 0.62, 9, h * 0.3, 2, '#ffffff', { opacity: 0.6 });
  const plank = (x: number, y: number, w: number): string => rect(x, y + 3, w, 7, 3.5, '#d9b996') + rect(x, y, w, 7, 3.5, '#eed3b8');
  const shelfAt = (x: number): string => bottle(x + 8, 168, '#f9b8cf', '#ea94b3', 30) + bottle(x + 30, 168, '#a9dcf4', '#82c0e2', 22) + bottle(x + 52, 168, '#d3c0f5', '#b49be2', 34) + bottle(x + 76, 168, '#fbe0a0', '#ecc568', 25) + plank(x, 168, 100) + bottle(x + 18, 226, '#b5e5c1', '#8ccca0', 28) + bottle(x + 42, 226, '#fbc3a6', '#ee9f7e', 21) + circle(x + 78, 212, 13, '#ea94b3') + circle(x + 78, 210, 13, '#f9b8cf') + plank(x, 226, 100);
  const cx = 252;
  const body =
    rect(L, 0, W, 396, 0, '#cfe9e7') + tiles +
    // bulbs along the top
    stroke(`M${L} 34Q80 74 240 50T560 50T${L + W} 34`, '#a9cfd0', 2.4) + [-40, 10, 60, 112, 566, 620, 672, 726].map((x, i) => circle(x, (i < 4 ? 47 + i * 4 : 60 - (i - 4) * 4), 7, i % 2 ? '#ffe9a8' : '#ffd6e4')).join('') +
    // the big mirror behind the chair
    circle(cx, 216, 140, '#b89ae0') + circle(cx, 213, 140, '#d5c0f3') + circle(cx, 213, 128, '#eef9fd') + path(`M${cx - 104} 190Q${cx - 86} 124 ${cx - 20} 104L${cx - 78} 262Q${cx - 104} 236 ${cx - 104} 190Z`, '#ffffff', { opacity: 0.75 }) +
    `<g opacity="0.8">${shelfAt(-72)}${shelfAt(664)}</g>` +
    rect(L, 262, W, 12, 0, '#ffffff') + rect(L, 272, W, 124, 0, '#fbf2f7') + floor;
  return svg(STAGE_VIEWBOX, mirrored ? flipAbout(347, body) : body, { fit: 'slice' });
}

/* ---------- The photograph ---------- */

const FRAME_COLOURS = ['#ffd166', '#f2b233', '#fff1c9'] as const;
/** The frame that comes round the picture at the end (278 high, the hole 14 in from its edges); wider for a hairstyle that stands out. */
export const frameSvg = (wide = 268): string => {
  const w = wide;
  return svg(
    `0 0 ${w} 278`,
    path(`M22 4H${w - 22}Q${w - 4} 4 ${w - 4} 22V260Q${w - 4} 278 ${w - 22} 278H22Q4 278 4 260V22Q4 4 22 4ZM30 18Q18 18 18 30V250Q18 262 30 262H${w - 30}Q${w - 18} 262 ${w - 18} 250V30Q${w - 18} 18 ${w - 30} 18Z`, FRAME_COLOURS[1], { 'fill-rule': 'evenodd', transform: 'translate(0 4)' }) +
      path(`M22 0H${w - 22}Q${w} 0 ${w} 22V256Q${w} 278 ${w - 22} 278H22Q0 278 0 256V22Q0 0 22 0ZM30 14Q16 14 16 28V250Q16 262 30 262H${w - 30}Q${w - 16} 262 ${w - 16} 250V28Q${w - 16} 14 ${w - 30} 14Z`, FRAME_COLOURS[0], { 'fill-rule': 'evenodd' }) +
      stroke('M14 60V24Q14 10 28 10H90', FRAME_COLOURS[2], 4) +
      ([[10, 10], [w - 10, 10], [10, 268], [w - 10, 268]] as const).map(([x, y]) => soft(starPath(x, y, 9), '#f79ac0', 3)).join(''),
  );
};
/** The photograph on an easel for the lawn (340 x 226, on y = 216). */
export function photoOnLawnSvg(h: HairLook): string {
  const k = 0.68;
  return svg(
    '0 0 340 226',
    shadow(170, 216, 78, 5, 0.14) + stroke('M130 20L104 214M210 20L236 214', palette.woodShade, 9) + stroke('M129 18L103 211M209 18L235 211', palette.wood, 6) + rect(96, 190, 148, 11, 5.5, palette.woodShade) + rect(96, 188, 148, 9, 4.5, palette.wood) +
      rect(80, 4, 180, 188, 16, FRAME_COLOURS[1]) + rect(80, 0, 180, 188, 16, FRAME_COLOURS[0]) + rect(90, 10, 160, 168, 10, '#dff3f1') +
      `<svg x="90" y="10" width="160" height="168" viewBox="0 0 ${160 / k} ${168 / k}" overflow="hidden"><g transform="translate(${(160 / k - 240) / 2} 6)">${headMarkup(h, STEPS_PER_SIDE, true)}</g></svg>`,
  );
}
