/**
 * Where the things of the garden go. Friends eat what they are given and wear a flower on the head;
 * the window boxes of the house bloom in the colour of the flowers that are put into them; pumpkins
 * by the door get a smile and shine in the evening; and in the pavilion a table waits for a feast.
 */
import type { Who } from '../../core/types.ts';
import type { InstallToy, Island } from '../../island.ts';
import type { Friend } from '../../life/friends.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import { FOOD, handsOf, type Held } from './hands.ts';
import { PLACES } from './land.ts';
import { plants, type PlantId } from './plants.ts';
import { poolOf, shapeOf, type Shape, type Slot } from './pool.ts';

declare module '../../core/events.ts' {
  interface IslandEvents {
    /** A friend got something from the garden. */
    given: { kind: string; to: Friend; who: Who };
    /** Something new on the house; something on the table; the feast begins. */
    decked: { what: 'window' | 'pumpkin'; who: Who };
    feast: { dishes: number; on: boolean };
  }
}
addIcon('windowbox', '<rect x="14" y="4" width="36" height="34" rx="7" fill="#fffaf0"/><rect x="19" y="9" width="26" height="24" rx="4" fill="#bfe6f7"/><rect x="8" y="42" width="48" height="15" rx="6" fill="#ff9fc4"/><g fill="#ffc94d"><circle cx="17" cy="39" r="6"/><circle cx="47" cy="39" r="6"/></g><circle cx="32" cy="38" r="7" fill="#ff8a7a"/>');
addIcon('table', '<rect x="4" y="32" width="56" height="9" rx="4.500" fill="#e0b583"/><path d="M14 41v17M50 41v17" stroke="#c4925f" stroke-width="6" stroke-linecap="round"/><circle cx="20" cy="23" r="9" fill="#ff5f5a"/><circle cx="41" cy="21" r="11" fill="#ffab57"/>');

const FLOWERS = ['tulip', 'sunflower'];
const isFlower = (o: Held): boolean => FLOWERS.includes(o.kind);
const DISHES = 1;

export function windowFlowers(): Shape {
  const b = new Builder();
  b.box(0.98, 0.18, 0.28, 0.06, PAL.pink, { at: [0, 0, 0] });
  for (let i = 0; i < 4; i++) b.ball(0.15, i % 2 ? 0x6fbf68 : 0x8fd07a, { at: [-0.36 + i * 0.24, 0.13, 0.03], seg: 5, rings: 3 });
  b.part('dye');
  for (let i = 0; i < 4; i++) b.ball(0.12, 0xffffff, { at: [-0.33 + i * 0.22, 0.27 + (i % 2) * 0.05, 0.08], scale: [1, 0.9, 0.8], seg: 6, rings: 4 });
  b.part('middle');
  for (let i = 0; i < 4; i++) b.ball(0.045, 0xffe58a, { at: [-0.33 + i * 0.22, 0.29 + (i % 2) * 0.05, 0.18], seg: 4, rings: 3 });
  return shapeOf(b.build());
}
/** A pumpkin with a smile that lights up at dusk. */
export function lantern(): Shape {
  const b = new Builder();
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; b.ball(0.28, i % 2 ? 0xff9a3f : 0xffab57, { at: [Math.sin(a) * 0.19, 0.36, Math.cos(a) * 0.19], scale: [1, 1.22, 1], seg: 6, rings: 5 }); }
  b.tube(0.05, 0.07, 0.2, 0x4fa65e, { at: [0, 0.76, 0], rot: [0.2, 0, 0.2], seg: 5 });
  for (const s of [-1, 1]) b.ball(0.07, 0xffe9a8, { at: [s * 0.15, 0.44, 0.44], scale: [1, 1.2, 0.5], seg: 6, rings: 4, pat: 'glow', color2: 0xffc24f });
  for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 1.7; b.ball(0.045, 0xffe9a8, { at: [Math.sin(a) * 0.17, 0.36 - Math.cos(a) * 0.12, 0.45], seg: 5, rings: 3, pat: 'glow', color2: 0xffc24f }); }
  return shapeOf(b.build());
}

export const installGifts: InstallToy = (is) => {
  const pool = poolOf(is), hands = handsOf(is), { sound, fx, folk } = is, kinds = plants();
  let given = 0;

  // ---- Friends ----
  const crowns: { slot: Slot; f: Friend | null }[] = Array.from({ length: 4 }, () => ({ slot: pool.slot(420), f: null }));
  let known = 0, turn = 0;
  const welcome = (f: Friend): void => {
    hands.places.push({
      id: 'friend:' + f.kind, at: f, reach: 3.1, icon: 'gift', on: () => !f.on && f.swim === null,
      fits: (o) => isFlower(o) || FOOD.includes(o.kind),
      got: (o, w) => {
        const top = f.y + f.look.neck + f.look.crown;
        hands.fly(o, f.x, isFlower(o) ? top : f.y + 1, f.z, 0.45, () => {
          given++;
          f.joy(2.4);
          fx.burst('heart', f.x, top + 0.5, f.z, { n: 4, color: [0xff9fc4, 0xffc3d8], size: 0.2, up: 1.6, out: 0.8, fall: 0.1, life: 1.1 });
          if (isFlower(o)) {
            const c = crowns.find((q) => q.f === f) ?? crowns.find((q) => !q.f) ?? crowns[turn++ % crowns.length]!;
            c.f = f;
            c.slot.wear(kinds[o.kind as PlantId].fruit, (o.tag as { c?: number } | null)?.c ?? kinds[o.kind as PlantId].color);
            sound.play('sparkle', { x: f.x, z: f.z });
          } else for (let i = 0; i < 3; i++) is.tasks.after(i * 0.22, () => sound.play('knock', { x: f.x, z: f.z, gain: 0.45, pitch: 1.6 + i * 0.2 }));
          hands.release(o);
          is.events.emit('given', { kind: o.kind, to: f, who: w });
        }, 0.45);
      },
    });
  };

  // ---- The house ----
  const H = PLACES.house, hy = is.ground.height(H.x, H.z) - 0.02, box = windowFlowers(), glow = lantern();
  const kept = is.save.record<unknown>('house'), windows: { slot: Slot; hex: number }[] = [], heads: Slot[] = [];
  const WINDOWS = [[-0.85, 0.52], [-0.85, 1.98], [0.85, 1.98]] as const;
  let nextWindow = 0, pumpkins = 0;
  for (const [x, y] of WINDOWS) {
    const slot = pool.slot(660, true);
    slot.put(H.x + x, hy + y, H.z + 1.68, 0, 1);
    windows.push({ slot, hex: 0 });
  }
  for (const x of [1.75, -1.9]) { const s = pool.slot(640, true); s.put(H.x + x, is.ground.height(H.x + x, H.z + 2.2), H.z + 2.2, x > 0 ? -0.2 : 0.25, 1.25); heads.push(s); }
  const plantWindow = (i: number, hex: number): void => { windows[i]!.hex = hex; windows[i]!.slot.wear(box, hex); };
  const old = Array.isArray(kept.windows) ? (kept.windows as unknown[]) : [];
  windows.forEach((_, i) => { if (Number.isFinite(old[i]) && (old[i] as number) > 0) { plantWindow(i, old[i] as number); nextWindow = (i + 1) % windows.length; } });
  pumpkins = Math.min(2, Math.max(0, Number(kept.pumpkins) || 0));
  for (let i = 0; i < pumpkins; i++) heads[i]!.wear(glow);
  const keep = (): void => { kept.windows = windows.map((w) => w.hex); kept.pumpkins = pumpkins; is.save.set('house', kept); };
  const front = { x: H.x, z: H.z + 3.4 };
  hands.places.push({
    id: 'house', at: front, reach: 3.2, icon: 'windowbox', rank: 0.6,
    fits: (o) => isFlower(o) || (o.kind === 'pumpkin' && pumpkins < 2),
    got: (o, w) => {
      const lamp = o.kind === 'pumpkin', i = nextWindow, s = lamp ? heads[pumpkins]! : windows[i]!.slot;
      if (lamp) pumpkins++; else nextWindow = (i + 1) % windows.length;
      hands.fly(o, s.x, s.y + 0.2, s.z, 0.7, () => {
        if (lamp) s.wear(glow); else plantWindow(i, (o.tag as { c?: number } | null)?.c ?? 0xff9fc4);
        hands.release(o);
        const big = s.size;
        is.tasks.tween(0.5, (k) => s.put(s.x, s.y, s.z, s.yaw, big, 1 + Math.sin(k * Math.PI * 3) * (1 - k) * 0.3));
        sound.play(lamp ? 'boing' : 'sparkle', { x: s.x, z: s.z });
        fx.burst(lamp ? 'star' : 'petal', s.x, s.y + 0.5, s.z + 0.3, { n: 10, color: [0xffe28a, 0xff9fc4, 0xffffff], size: 0.17, out: 1.4, up: 1.8, fall: 0.2, life: 1.1 });
        keep();
        is.events.emit('decked', { what: lamp ? 'pumpkin' : 'window', who: w });
      }, lamp ? 1 : 0.5);
    },
  });

  // ---- The table ----
  const dishes: Slot[] = Array.from({ length: 5 }, () => pool.slot(420));
  let table: { x: number; y: number; z: number } | null = null, laid = 0, party = 0, feasts = 0;
  const feast = (): void => {
    if (!table) return;
    const { x, z } = table;
    feasts++;
    party = 9;
    sound.play('chime');
    is.events.emit('feast', { dishes: laid, on: true });
    // The heroes bring the first dish, and the friends all the others: four trips to the garden were too long for one picture.
    for (let i = laid; i < dishes.length; i++) is.tasks.after(1.2 + i * 0.35, () => { if (party > 0) dish(i, FOOD[i % FOOD.length] as PlantId); });
    laid = dishes.length;
    let n = 0;
    for (const f of folk.friends) {
      if (f.on || f.swim !== null || n >= 7) continue;
      const a = (n++ / 7) * Math.PI * 2 + 0.4;
      f.goTo(x + Math.sin(a) * 3.9, z + Math.cos(a) * 3.9, () => { f.heading = Math.atan2(x - f.x, z - f.z); f.joy(5); });
    }
    for (let i = 0; i < 7; i++) is.tasks.after(1.5 + i, () => {
      if (!table) return;
      fx.burst(i % 2 ? 'star' : 'heart', x, table.y + 1.6, z, { n: 10, color: [0xffe28a, 0xff9fc4, 0x9fd6ff, 0xffffff], size: 0.22, out: 2.6, up: 3, fall: 0.2, life: 1.4 });
      sound.play('sparkle', { x, z, pitch: 0.8 + (i % 4) * 0.12, gain: 0.6 });
    });
  };
  /** Where the dish `i` stands on the table. */
  const spot = (i: number): { x: number; y: number; z: number; a: number } => { const a = i * 1.26; return { x: table!.x + Math.sin(a) * 0.62, y: table!.y, z: table!.z + Math.cos(a) * 0.62, a }; };
  const dish = (i: number, kind: PlantId): void => {
    const s = dishes[i]!, p = spot(i);
    s.wear(kinds[kind].fruit, 0xffffff);
    s.put(p.x, p.y + 0.08, p.z, p.a, 0.85, 1, 0, 0);
    sound.play('boop', { x: p.x, z: p.z, pitch: 1 + i * 0.12 });
  };
  const serve = (o: Held, w: Who): void => {
    if (!table || laid >= dishes.length) { hands.release(o); is.heroes[w].cheer(); return; }
    const i = laid++, { x, y, z } = spot(i);
    hands.fly(o, x, y, z, 0.5, () => {
      dish(i, o.kind as PlantId);
      hands.release(o);
      is.events.emit('feast', { dishes: laid, on: false });
      if (laid >= DISHES && party <= 0) is.tasks.after(0.8, feast);
    });
  };

  gifts.set(is, {
    get given() { return given; },
    get feasts() { return feasts; },
    get laid() { return laid; },
    front,
    windows: () => windows.filter((w) => w.hex > 0).length,
    pumpkins: () => pumpkins,
    table: (x, z) => {
      const y = is.ground.height(x, z), t = new Builder(), s = pool.slot(420);
      t.tube(1.25, 1.25, 0.16, PAL.wood, { at: [0, 0.86, 0], seg: 18 }).tube(0.2, 0.4, 0.8, PAL.woodDark, { at: [0, 0.42, 0], seg: 9 }).tube(0.98, 0.98, 0.05, PAL.cream, { at: [0, 0.96, 0], seg: 18 });
      s.wear(shapeOf(t.build()));
      s.put(x, y, z, 0, 1);
      table = { x, y: y + 0.99, z };
      is.ground.addCollider({ id: 'table', x, z, r: 1.15, top: 1 });
      is.ground.collidersChanged();
      hands.places.push({ id: 'table', at: { x, z }, reach: 4, icon: 'table', rank: 1.5, all: true, on: () => party <= 0 && laid < dishes.length, fits: (o) => FOOD.includes(o.kind), got: serve });
    },
  });

  return {
    id: 'gifts',
    update(dt) {
      while (known < folk.friends.length) welcome(folk.friends[known++]!);
      if (party > 0 && (party -= dt) <= 0) {
        // Eaten up; the next feast may come.
        for (const s of dishes) { s.wear(null); s.put(0, -50, 0); }
        laid = 0;
      }
    },
    draw() {
      for (let i = 0; i < crowns.length; i++) {
        const { f, slot } = crowns[i]!;
        if (!f) continue;
        const r = f.root.position;
        slot.put(r.x + Math.cos(f.heading) * 0.28, r.y + f.look.neck + f.look.crown - 0.12, r.z - Math.sin(f.heading) * 0.28, f.heading, 0.55, 1, 0, -0.3);
      }
    },
    state: () => ({ given, windows: windows.map((w) => w.hex), pumpkins, laid, feasts }),
  };
};

export interface GiftsApi {
  readonly given: number;
  readonly feasts: number;
  readonly laid: number;
  readonly front: { x: number; z: number };
  windows(): number;
  pumpkins(): number;
  /** Set the table for feasts. */
  table(x: number, z: number): void;
}
const gifts = new WeakMap<Island, GiftsApi>();
export const giftsOf = (is: Island): GiftsApi => gifts.get(is)!;
