/**
 * Ready wishes with something to learn in them, for any friend on any isle. Each needs only a friend
 * and a little open ground near by, brings its own things, and returns null when there is no room:
 *
 *   is.folk.wish(goose, { id: 'eggs', ...haul(is, goose)! });
 *
 * lessons.ts offers all of them as endless wishes everywhere, so an isle need not do anything.
 */
import { other, type Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import { thanks, type Ask } from '../life/asks.ts';
import type { Friend } from '../life/friends.ts';
import { PAL } from '../render/palette.ts';
import { Builder } from '../render/toy.ts';
import { addIcon } from '../ui/icons.ts';
import { COLOURS } from './curriculum.ts';
import { Job, clearing, row, type Cargo } from './job.ts';
import type { Label } from './labels.ts';
import { hexOf, numberIcon } from './pictures.ts';

addIcon('mailbox', '<rect x="28" y="38" width="8" height="22" rx="3" fill="#c4925f"/><path d="M8 40V22c0-8 6-13 14-13h22c8 0 13 5 13 13v18z" fill="#ff8a7a"/><path d="M8 40V22c0-16 25-16 25 0v18z" fill="#ff9f92"/><rect x="13" y="23" width="15" height="5" rx="2.500" fill="#4a4060"/><path d="M47 24V6h10v7h-6v11z" fill="#ffc94d"/>');
addIcon('bunting', '<path d="M3 12c18 10 40 10 58 0" stroke="#c4925f" stroke-width="4" fill="none"/><path d="m5 15 14 6-9 18z" fill="#ff7466"/><path d="m23 21 17 0-8 20z" fill="#58b4f2"/><path d="m45 21 14-6-5 24z" fill="#ff7466"/><path d="M32 47v11M26 52l6 7 6-7" stroke="#6fcb70" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>');
addIcon('shapes', '<circle cx="18" cy="18" r="13" fill="#ff7466"/><rect x="35" y="6" width="24" height="24" rx="4" fill="#58b4f2"/><path d="M32 34 48 60H16z" fill="#ffcf3f" stroke="#ffcf3f" stroke-width="3" stroke-linejoin="round"/>');
addIcon('plate', '<rect x="3" y="18" width="58" height="30" rx="8" fill="#ffc94d"/><rect x="8" y="23" width="48" height="20" rx="4" fill="#fff8ea"/><rect x="12" y="27" width="10" height="12" rx="3" fill="#ff8a7a"/><rect x="27" y="27" width="10" height="12" rx="3" fill="#7cc8ee"/><rect x="42" y="27" width="10" height="12" rx="3" fill="#8fdcb4"/>');

const CUBE = { kind: 'box', w: 0.82, h: 0.82, d: 0.82 } as const;
const BOARD = { kind: 'box', w: 1.15, h: 1.15, d: 0.12 } as const;
const PAPERS = ['#ffd3e0', '#c2e4fb', '#ffeaa8', '#c9efd2'];

/** Whose learning it is: the one who plays alone, or the one it was made for. */
const learner = (is: Island, made: Who): Who => (is.party.count === 1 ? is.party.lead : made);

/** What all of them have in common: picture, end, help, thanks. */
function ask(is: Island, f: Friend, icon: string, job: Job, want: (c: Cargo) => boolean, note: (clean: boolean) => void): Ask {
  is.learn.jobs.push(job);
  let asked = 0;
  return {
    icon, by: f, at: is.folk.over(f),
    done: () => job.done,
    goal: (w, o) => { asked++; job.goal(w, o, want); },
    help: () => job.help(want),
    grant: (again) => {
      note(job.clean && asked < 4);
      thanks(is, f)(again);
      f.goTo(job.posts[0]!.x + 1.6, job.posts[0]!.z + 2.2);
      is.heroes[other(job.by)].gaze(job.posts[0]!.x, job.posts[0]!.z);
    },
  };
}

/** Everything at the place hops once, from left to right, with a rising tune. */
function parade(is: Island, job: Job): void {
  job.cargo.filter((c) => c.state === 'home').forEach((c, i) => is.tasks.after(0.35 + i * 0.22, () => {
    const o = c.piece, y = o.y;
    is.sound.play('boop', { pitch: 1 + i * 0.16 });
    is.fx.burst('star', o.x, y + 0.6, o.z, { n: 5, color: [0xffe28a, 0xff9fc4, 0x9fd6ff], size: 0.2, out: 1.6, up: 2.4, fall: 0.2, life: 1 });
    is.tasks.tween(0.5, (k) => o.put(o.x, y + Math.sin(k * Math.PI) * 0.55, o.z, o.yaw));
  }));
}

/** Somebody needs exactly this many: a numeral, its dots, and a place for each. */
export function haul(is: Island, f: Friend, icon: string | null = null): Ask | null {
  const who = learner(is, 'truck'), n = is.learn.count(who), at = clearing(is, f.x, f.z, 1, { near: 3.6, r: 1.9 })[0];
  if (!at) return null;
  const spots = clearing(is, at.x, at.z, n, { near: 5, far: 15, gap: 2, keep: [at] });
  if (spots.length < n) return null;
  const b = new Builder(), what = icon ?? is.rng.pick(['w:apple', 'w:carrot', 'w:pear', 'w:fish', 'w:banana']);
  for (let i = 0; i < 4; i++) b.box(3.1, 0.14, 0.36, 0.05, i % 2 ? PAL.wood : 0xeac596, { at: [0, 0.22, -0.55 + i * 0.44] });
  for (const x of [-1.2, 0, 1.2]) b.box(0.2, 0.18, 1.7, 0.05, PAL.woodDark, { at: [x, 0.09, 0.1] });
  for (const x of [-0.45, 0.45]) b.tube(0.07, 0.08, 2.3, PAL.woodDark, { at: [x, 1.15, -0.95], seg: 7 });
  b.box(1.4, 1.4, 0.1, 0.1, PAL.coral, { at: [0, 2.45, -0.95] });
  const job = new Job(is, who, at, b, spots.map((s) => ({ form: CUBE, cell: 0, at: s, low: 0.41, height: 0.82 })), [{ form: BOARD, cell: 1 }]);
  const y = is.ground.height(at.x, at.z), label = (full: number): Label => ({ kind: 'number', n, full }), sign = job.signs[0]!;
  let home = 0, placed = 0;
  job.pieces.labels.set(0, { kind: 'icon', icon: what, back: is.rng.pick(PAPERS) });
  job.pieces.labels.set(1, label(0));
  sign.put(at.x, y + 2.45, at.z - 0.84, 0, -0.12);
  job.post({
    x: at.x, z: at.z,
    fits: () => true,
    // Three below, the others on top of them, like bricks.
    place: (_c, o) => {
      const i = placed++, top = i > 2;
      o.x = at.x + (top ? (i - 3.5) * 0.92 : (i - 1) * 0.92);
      o.y = y + 0.72 + (top ? 0.82 : 0);
      o.z = at.z + 0.1;
      o.yaw = 0;
      o.tilt = 0;
      o.size = 1;
    },
    got: () => {
      job.pieces.labels.set(1, label(++home));
      is.sound.play('boop', { x: at.x, z: at.z, pitch: 0.9 + home * 0.14 });
      if (home >= n) { job.finish(); parade(is, job); }
    },
  }, { size: 1.6, reach: 3.4 });
  return ask(is, f, numberIcon(n), job, () => true, (clean) => is.learn.note('count', who, clean));
}

/** A letter box: a post, a round roof, a flag. `x` is measured from the middle of the row. */
function letterBox(b: Builder, x: number, color: number): void {
  b.tube(0.1, 0.13, 0.9, PAL.woodDark, { at: [x, 0.45, 0], seg: 7 });
  b.box(1.36, 1.3, 1.05, 0.16, color, { at: [x, 1.45, 0] }).tube(0.68, 0.68, 1.05, color, { at: [x, 2.02, 0], rot: [Math.PI / 2, 0, 0], seg: 16, scale: [1, 1, 0.72] });
  b.box(0.1, 0.72, 0.1, 0.03, PAL.sun, { at: [x + 0.76, 2.2, 0.1] }).box(0.1, 0.3, 0.42, 0.03, PAL.sun, { at: [x + 0.76, 2.42, 0.28] });
}

/** The parcel belongs into the box whose picture begins with the same sound. */
export function sameSound(is: Island, f: Friend): Ask | null {
  const who = learner(is, 'unicorn'), { letter, word, twin } = is.learn.letter(who), many = is.learn.level(who, 'letter') > 1 ? 3 : 2, step = 2.9;
  const places = twin ? row(is, f.x, f.z, many, step) : null, start = places && clearing(is, f.x, f.z, 1, { near: 2.6, keep: places })[0];
  if (!twin || !places || !start) return null;
  const right = is.rng.int(0, many - 1), wrong = is.learn.others(letter, many - 1), mid = places[many >> 1]!, base = { x: (places[0]!.x + places[many - 1]!.x) / 2, z: mid.z };
  const b = new Builder();
  places.forEach((p, i) => letterBox(b, p.x - base.x, [PAL.coral, PAL.sky, PAL.mint][i]!));
  const job = new Job(is, who, base, b, [{ form: { kind: 'box', w: 1.05, h: 0.95, d: 0.95 }, cell: 0, at: start, low: 0.48, height: 0.95 }], places.map((_p, i) => ({ form: BOARD, cell: i + 1 })));
  job.pieces.labels.set(0, { kind: 'sound', letter, icon: 'w:' + word });
  const y = is.ground.height(base.x, base.z);
  places.forEach((p, i) => {
    const picture = i === right ? twin : wrong.pop()!;
    job.pieces.labels.set(i + 1, { kind: 'icon', icon: 'w:' + picture });
    const sign = job.signs[i]!;
    sign.put(p.x, y + 1.5, p.z + 0.56);
    job.post({
      x: p.x, z: p.z,
      fits: () => i === right,
      place: (_c, o) => { o.x = p.x; o.y = y + 1.5; o.z = p.z; o.yaw = 0; o.tilt = 0; o.size = 0.1; },
      got: () => {
        // The box swallows it, and says thank you.
        is.tasks.tween(0.6, (k) => sign.put(p.x, y + 1.5, p.z + 0.56, 0, 0, 1 + Math.sin(k * Math.PI) * 0.3));
        for (let k = 0; k < 3; k++) is.tasks.after(k * 0.3, () => is.fx.burst(k % 2 ? 'heart' : 'star', p.x, y + 2.8, p.z, { n: 10, color: [0xff9fc4, 0xffe28a, 0x9fd6ff], size: 0.24, out: 2.2, up: 3.4, fall: 0.4, life: 1.3 }));
        job.finish();
      },
      wrong: () => {
        is.tasks.tween(0.5, (k) => sign.put(p.x + Math.sin(k * Math.PI * 4) * 0.09, y + 1.5, p.z + 0.56));
        // The right one makes itself known.
        const q = places[right]!, s = job.signs[right]!;
        is.tasks.after(0.8, () => {
          is.tasks.tween(0.9, (k) => s.put(q.x, y + 1.5, q.z + 0.56, 0, 0, 1 + Math.sin(k * Math.PI) * 0.35));
          is.fx.burst('star', q.x, y + 2.9, q.z, { n: 8, color: 0xffe28a, size: 0.2, out: 1.6, up: 1.8, fall: 0.2, life: 1.1 });
        });
      },
    }, { y: 1.4, size: 1.05, reach: 3, r: 0.5 });
  });
  return ask(is, f, `w:${word}|mailbox`, job, () => true, (clean) => is.learn.note('letter', who, clean));
}

/** Two loads on one cart: three and two, and the sign says five. */
export function twoLoads(is: Island, f: Friend): Ask | null {
  const who = learner(is, 'unicorn'), sum = is.learn.sum(who), at = clearing(is, f.x, f.z, 1, { near: 3.6, r: 1.8 })[0];
  if (!at) return null;
  const spots = clearing(is, at.x, at.z, 2, { near: 5, far: 13, gap: 5, keep: [at] });
  if (spots.length < 2) return null;
  const b = new Builder();
  b.box(2.7, 0.2, 1.5, 0.08, PAL.wood, { at: [0, 0.62, 0] });
  for (const z of [-0.72, 0.72]) b.box(2.7, 0.3, 0.1, 0.04, PAL.mint, { at: [0, 0.84, z] });
  for (const x of [-0.85, 0.85]) for (const z of [-0.78, 0.78]) b.tube(0.4, 0.4, 0.18, PAL.sun, { at: [x, 0.4, z], rot: [Math.PI / 2, 0, 0], seg: 14 }).tube(0.13, 0.13, 0.22, PAL.cream, { at: [x, 0.4, z], rot: [Math.PI / 2, 0, 0], seg: 8 });
  for (const x of [-0.45, 0.45]) b.tube(0.06, 0.06, 1.8, PAL.woodDark, { at: [x, 1.6, -0.76], seg: 7 });
  b.box(1.4, 1.4, 0.1, 0.1, PAL.mint, { at: [0, 2.85, -0.78] });
  const crate = { kind: 'box', w: 1.12, h: 1, d: 0.95 } as const;
  const job = new Job(is, who, at, b, [{ form: crate, cell: 0, at: spots[0]!, low: 0.5, height: 1, tag: 'a' }, { form: crate, cell: 1, at: spots[1]!, low: 0.5, height: 1, tag: 'b' }], [{ form: BOARD, cell: 2 }]);
  const y = is.ground.height(at.x, at.z), sign = job.signs[0]!, { labels } = job.pieces;
  labels.set(0, { kind: 'number', n: sum.a, full: sum.a, back: PAPERS[0]! });
  labels.set(1, { kind: 'number', n: sum.b, full: sum.b, split: 0, back: PAPERS[1]! });
  labels.set(2, { kind: 'plain' });
  sign.put(at.x, y + 2.85, at.z - 0.67, 0, -0.12);
  let here = '';
  job.post({
    x: at.x, z: at.z,
    fits: () => true,
    place: (c, o) => { o.x = at.x + (c.tag === 'a' ? -0.62 : 0.62); o.y = y + 1.22; o.z = at.z; o.yaw = 0; o.tilt = 0; o.size = 1; },
    got: (c) => {
      here += c.tag;
      const both = here.length > 1, n = both ? sum.total : c.tag === 'a' ? sum.a : sum.b;
      labels.set(2, { kind: 'number', n, full: n, split: both ? sum.a : c.tag === 'a' ? n : 0 });
      is.tasks.tween(0.5, (k) => sign.put(at.x, y + 2.85, at.z - 0.67, 0, -0.12, 1 + Math.sin(k * Math.PI) * 0.3));
      // Count them out loud, without a word.
      for (let i = 0; i < n; i++) is.tasks.after(0.3 + i * 0.2, () => is.sound.play('boop', { x: at.x, z: at.z, pitch: 0.9 + i * 0.12 }));
      if (both) { job.finish(); is.tasks.after(0.3 + n * 0.2, () => parade(is, job)); }
    },
  }, { size: 1.7, reach: 3.4 });
  return ask(is, f, `${numberIcon(sum.a)}|${numberIcon(sum.b)}`, job, () => true, (clean) => is.learn.note('sum', who, clean));
}

/** Two flags are missing on the string. Which ones? The pattern knows. */
export function bunting(is: Island, f: Friend): Ask | null {
  const who = learner(is, 'unicorn'), { unit } = is.learn.pattern(who), total = 8, wide = 6.4, all = Array.from({ length: total }, (_v, i) => unit[i % unit.length]!);
  const at = clearing(is, f.x, f.z, 1, { near: 4, far: 15, r: 3.2 })[0], spots = at && clearing(is, at.x, at.z + 2, 3, { near: 4.2, far: 13, gap: 2, keep: [at] });
  if (!at || !spots || spots.length < 3) return null;
  const last = [all[total - 2]!, all[total - 1]!], spare = COLOURS.find((c) => !last.some((v) => v.id === c.id) && (unit.length < 3 || unit.some((v) => v.id === c.id))) ?? COLOURS[3];
  const kinds = [...new Map([...unit, spare].map((c) => [c.id, c])).values()], cell = (id: string): number => kinds.findIndex((c) => c.id === id), pale = kinds.length;
  const b = new Builder();
  for (const s of [-1, 1]) b.tube(0.1, 0.14, 3.6, PAL.wood, { at: [s * wide / 2, 1.8, 0], seg: 8 }).ball(0.22, PAL.sun, { at: [s * wide / 2, 3.7, 0], seg: 10 });
  const sag = (x: number): number => 3.42 - 0.55 * (1 - (x / (wide / 2)) ** 2);
  for (let i = 0; i < 12; i++) {
    const x0 = -wide / 2 + (i / 12) * wide, x1 = x0 + wide / 12, y0 = sag(x0), y1 = sag(x1);
    b.tube(0.035, 0.035, Math.hypot(x1 - x0, y1 - y0) + 0.02, PAL.cream, { at: [(x0 + x1) / 2, (y0 + y1) / 2, 0], rot: [0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2], seg: 5 });
  }
  const flag = { kind: 'flag', w: 0.7, h: 0.95 } as const, offers = is.rng.pick([[0, 1, 2], [2, 0, 1], [1, 2, 0]]).map((i) => [last[0]!, last[1]!, spare][i]!);
  const job = new Job(is, who, at, b, offers.map((c, i) => ({ form: flag, cell: cell(c.id), at: spots[i]!, low: 1.02, height: 0.4, tag: c.id })), all.map((c, i) => ({ form: flag, cell: i < total - 2 ? cell(c.id) : pale })));
  kinds.forEach((c, i) => job.pieces.labels.set(i, { kind: 'plain', back: hexOf(c.hex) }));
  job.pieces.labels.set(pale, { kind: 'plain', back: '#fffaf0' });
  const y = is.ground.height(at.x, at.z), hang = (i: number): number => -wide / 2 + ((i + 0.5) / total) * wide, open = [total - 2, total - 1];
  job.signs.forEach((s, i) => s.put(at.x + hang(i), y + sag(hang(i)), at.z, 0, 0, i < total - 2 ? 1 : 0.45));
  job.post({
    x: at.x + wide * 0.3, z: at.z,
    fits: (c) => open.some((i) => all[i]!.id === c.tag),
    place: (c, o) => {
      const k = open.findIndex((i) => all[i]!.id === c.tag), i = open.splice(k, 1)[0]!;
      job.signs[i]!.put(at.x + hang(i), y + sag(hang(i)), at.z - 0.02, 0, 0, 0.01);
      o.x = at.x + hang(i); o.y = y + sag(hang(i)); o.z = at.z; o.yaw = 0; o.tilt = 0; o.size = 1;
    },
    got: () => {
      if (open.length || job.cargo.filter((c) => c.state === 'home').length < 2) return;
      job.finish();
      // The whole string waves, one flag after the other: now the pattern can be heard as well.
      const flags = [...job.signs.slice(0, total - 2), ...job.cargo.filter((c) => c.state === 'home').map((c) => c.piece).sort((p, q) => p.x - q.x)];
      flags.forEach((p, i) => is.tasks.after(0.2 + i * 0.16, () => {
        is.sound.play('boop', { pitch: 0.9 + unit.findIndex((u) => u.id === all[i]!.id) * 0.25 });
        is.tasks.tween(0.5, (k) => p.put(p.x, p.y, p.z, 0, Math.sin(k * Math.PI) * -0.7));
      }));
    },
  }, { y: 2.4, size: 1.9, reach: 3.6 });
  const wanted = (c: Cargo): boolean => c.tag !== spare.id;
  return ask(is, f, 'bunting', job, wanted, (clean) => is.learn.note('pattern', who, clean));
}

/** Every block has one box it fits into. */
export function matching(is: Island, f: Friend): Ask | null {
  const who = learner(is, 'truck'), shapes = is.learn.shapes(who), n = shapes.length, places = row(is, f.x, f.z, n, 2.7);
  if (!places) return null;
  const base = { x: (places[0]!.x + places[n - 1]!.x) / 2, z: places[0]!.z }, spots = clearing(is, base.x, base.z + 2, n, { near: 4, far: 13, gap: 2.1, keep: places });
  if (spots.length < n) return null;
  const b = new Builder(), order = [...shapes.slice(1), shapes[0]!];
  places.forEach((p, i) => {
    b.box(1.5, 1.7, 1.2, 0.18, [PAL.lilac, PAL.mint, PAL.sky, PAL.pink][i]!, { at: [p.x - base.x, 0.85, 0] });
    b.box(1.66, 0.2, 1.36, 0.08, PAL.cream, { at: [p.x - base.x, 1.74, 0] });
  });
  const job = new Job(is, who, base, b, order.map((s, i) => ({ form: CUBE, cell: i, at: spots[i]!, low: 0.41, height: 0.82, tag: s })), shapes.map((_s, i) => ({ form: BOARD, cell: n + i })));
  const y = is.ground.height(base.x, base.z);
  let home = 0;
  order.forEach((s, i) => job.pieces.labels.set(i, { kind: 'shape', shape: s, color: COLOURS[i]!.hex }));
  places.forEach((p, i) => {
    const mine = shapes[i]!, sign = job.signs[i]!;
    job.pieces.labels.set(n + i, { kind: 'shape', shape: mine, color: 0, hole: true });
    sign.put(p.x, y + 0.92, p.z + 0.58);
    job.post({
      x: p.x, z: p.z,
      fits: (c) => c.tag === mine,
      place: (_c, o) => { o.x = p.x; o.y = y + 1.1; o.z = p.z + 0.2; o.yaw = 0; o.tilt = 0; o.size = 0.1; },
      got: (c) => {
        // The hole is filled with its colour.
        job.pieces.labels.set(n + i, { kind: 'shape', shape: mine, color: COLOURS[order.indexOf(mine)]!.hex });
        is.sound.play('pop', { pitch: 0.9 + home * 0.2 });
        c.piece.put(p.x, y - 3, p.z);
        is.tasks.tween(0.5, (k) => sign.put(p.x, y + 0.92, p.z + 0.58, 0, 0, 1 + Math.sin(k * Math.PI) * 0.25));
        if (++home < n) return;
        job.finish();
        places.forEach((q, k) => is.tasks.after(0.3 + k * 0.3, () => is.fx.burst('star', q.x, y + 2.2, q.z, { n: 9, color: [COLOURS[order.indexOf(shapes[k]!)]!.hex, 0xffffff], size: 0.24, out: 2, up: 3.2, fall: 0.4, life: 1.2 })));
      },
      wrong: () => { is.tasks.tween(0.5, (k) => sign.put(p.x + Math.sin(k * Math.PI * 4) * 0.09, y + 0.92, p.z + 0.58)); },
    }, { y: 0.9, size: 1.05, reach: 2.9, r: 0.62 });
  });
  return ask(is, f, 'shapes', job, () => true, (clean) => is.learn.note('shape', who, clean));
}
