/**
 * Small hands: every way a child really moves a finger must get the work done,
 * on real stops of a real trip. Paths tremble, miss the middle and start
 * beside the thing. WebKit gets one real pointer (the mouse); real touches,
 * two at once and taken away by the system, go through CDP in Chromium.
 *
 * What each motion adds up to in numbers is tested in tests/unit/gesture.test.ts.
 */
import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { botRng, openGame, playTrip, readActivity, tap, tapWork, type BotRng } from './bot';
import { predictPlan, type TripCase } from './matrix';

interface Pt { x: number; y: number }
/** A finger: WebKit's real mouse, or a real touch in Chromium. */
interface Finger { down(p: Pt): Promise<void>; move(p: Pt): Promise<void>; up(): Promise<void>; cancel(): Promise<void> }

const STAGE = { width: 844, height: 390 };
const trip = (seed: number): TripCase => ({ name: '', seed, style: 'mixed', ...STAGE, mode: 'right' });
/** Seeds whose first star (or a later one) is this stop, as the planner says today. */
const seedsFor = (id: string, star = 0): number[] => Array.from({ length: 400 }, (_, i) => i + 1).filter((s) => predictPlan(trip(s)).stars[star].activityId === id);

async function openStop(page: Page, seed: number, id: string, star = 0): Promise<string[]> {
  const logs = await openGame(page, `?fresh=1&fast=1&seed=${seed}&style=mixed&day=weekday`);
  await playTrip(page, { mode: 'right', seed, stopWhen: (h) => h.phase === 'activity' && h.stars === String(star) });
  await page.waitForSelector(`[data-activity="${id}"] .act-root[data-step]`);
  return logs.errors;
}

const mouse = (page: Page): Finger => ({
  async down(p) {
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
  },
  move: (p) => page.mouse.move(p.x, p.y),
  up: () => page.mouse.up(),
  async cancel() {
    // The phone takes the finger away: the game hears of nothing else. (The test lets the button go later.)
    await page.evaluate(() => {
      window.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: (window as unknown as { __lastPointer: number }).__lastPointer, pointerType: 'mouse' }));
    });
  },
});
/** Real touches; `n` tells fingers apart. All that are down are sent together, as a phone does. */
function touches(cdp: CDPSession): (n: number) => Finger {
  const down = new Map<number, Pt>();
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel'): Promise<unknown> =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchCancel' ? [] : [...down].map(([id, p]) => ({ ...p, id, radiusX: 14, radiusY: 14, force: 0.5 })) });
  return (n) => ({
    async down(p) {
      down.set(n, p);
      await send('touchStart');
    },
    async move(p) {
      down.set(n, p);
      await send('touchMove');
    },
    async up() {
      // A touchEnd names the fingers that lift; the others stay down.
      const p = down.get(n);
      down.delete(n);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: p ? [{ ...p, id: n }] : [] });
    },
    async cancel() {
      down.clear();
      await send('touchCancel');
    },
  });
}

/** The first live element: where it is and how big (screen pixels). */
const find = (page: Page, selector: string): Promise<(Pt & { w: number; h: number; i: number }) | null> =>
  page.evaluate((sel) => {
    const all = [...document.querySelectorAll<HTMLElement>(sel)];
    const i = all.findIndex((e) => e.dataset.done !== 'true' && e.dataset.used !== 'true' && getComputedStyle(e).pointerEvents !== 'none' && e.getClientRects().length > 0);
    if (i < 0) return null;
    const r = all[i].getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, i };
  }, selector);

const isDone = (page: Page, selector: string, i: number): Promise<boolean> => page.evaluate(([s, k]) => {
  const e = document.querySelectorAll<HTMLElement>(s as string)[k as number];
  return !e || e.dataset.done === 'true';
}, [selector, i] as const);

/** Play on with plain taps until something matching `selector` can be worked on; false when the stop ends first. */
async function playTo(page: Page, id: string, selector: string, rng: BotRng): Promise<boolean> {
  const t0 = Date.now();
  while (Date.now() - t0 < 60_000) {
    const info = await readActivity(page);
    if (!info || info.id !== id || info.state === 'done') return false;
    if (info.state === 'play') {
      if (await find(page, selector)) return true;
      if (info.right > 0) await tap(page, `[data-activity="${id}"] [data-tap="choice"][data-correct="true"]`);
      else await tapWork(page, info, rng);
    }
    await page.waitForTimeout(60);
  }
  throw new Error(`${id} never got to ${selector}`);
}

const FASTENER = '[data-activity] .act-fastener';
type Motion = (c: Pt & { w: number }, rng: BotRng) => Pt[];
const round = (c: Pt, r: number, from: number, to: number, n: number): Pt[] => Array.from({ length: n + 1 }, (_, i) => {
  const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
  return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
});
/** One go each: the finger comes down once and lifts once, and the fastener must be finished. */
const MOTIONS: Record<string, Motion> = {
  'a circle': (c) => round(c, c.w * 0.3, 20, 370, 22),
  'a circle the other way': (c) => round(c, c.w * 0.32, 200, -150, 22),
  'a small twist to and fro': (c) => [0, 1, 0, 1, 0].flatMap((k) => round(c, c.w * 0.36, k ? 30 : -30, k ? -30 : 30, 5)),
  'a straight swipe across the middle': (c) => Array.from({ length: 12 }, (_, i) => ({ x: c.x - c.w * 0.4 + i * c.w * 0.14, y: c.y + i })),
  'a scribble': (c, rng) => Array.from({ length: 9 }, () => ({ x: c.x + (rng.next() - 0.5) * c.w * 0.8, y: c.y + (rng.next() - 0.5) * c.w * 0.8 })),
  'starting beside it': (c) => round({ x: c.x, y: c.y + 6 }, c.w * 0.5 + 30, 80, 30, 6).concat(round(c, c.w * 0.4, 30, -120, 8)),
};
const shaky = (p: Pt, rng: BotRng): Pt => ({ x: p.x + (rng.next() - 0.5) * 5, y: p.y + (rng.next() - 0.5) * 5 });

test('bolts and screws turn with every motion a small hand makes', async ({ page }) => {
  const rng = botRng(4);
  const todo = [...Object.keys(MOTIONS), 'just holding it down'];
  const seen: string[] = [];
  for (const seed of seedsFor('fix-it-wheel').slice(0, 5)) {
    if (todo.length === 0) break;
    const errors = await openStop(page, seed, 'fix-it-wheel');
    while (todo.length > 0 && (await playTo(page, 'fix-it-wheel', FASTENER, rng))) {
      const c = await find(page, FASTENER);
      if (!c) continue;
      const name = todo.shift() as string;
      const finger = mouse(page);
      const path = (MOTIONS[name] ?? ((p: Pt) => [p]))(c, rng).map((p) => shaky(p, rng));
      await finger.down(path[0]);
      if (name === 'just holding it down') await page.waitForTimeout(700);
      for (const p of path.slice(1)) await finger.move(p);
      await finger.up();
      await expect.poll(() => isDone(page, FASTENER, c.i), { message: `${name} finishes the fastener`, timeout: 1500 }).toBe(true);
      seen.push(name);
    }
    expect(errors).toEqual([]);
  }
  expect(seen).toHaveLength(Object.keys(MOTIONS).length + 1);
});

test('a finger turns it smoothly and always the right way round, whichever way it goes', async ({ page }) => {
  const rng = botRng(5);
  const seed = seedsFor('fix-it-wheel')[0];
  await openStop(page, seed, 'fix-it-wheel');
  expect(await playTo(page, 'fix-it-wheel', FASTENER, rng)).toBe(true);
  const c = (await find(page, FASTENER)) as Pt & { w: number; i: number };
  // Watch the head on every frame.
  await page.evaluate((i) => {
    const head = document.querySelectorAll('[data-activity] .act-fastener')[i].querySelector<HTMLElement>('.act-flat > .act-layer') as HTMLElement;
    const w = window as unknown as { __turns: number[] };
    w.__turns = [];
    const look = (): void => {
      w.__turns.push(Number(/rotate\((-?[\d.]+)deg/.exec(head.style.transform)?.[1]));
      if (w.__turns.length < 200) requestAnimationFrame(look);
    };
    look();
  }, c.i);
  const finger = mouse(page);
  const path = MOTIONS['a small twist to and fro'](c, rng);
  await finger.down(path[0]);
  for (const p of path.slice(1)) {
    await finger.move(p);
    await page.waitForTimeout(16);
  }
  await finger.up();
  await expect.poll(() => isDone(page, FASTENER, c.i)).toBe(true);
  const turns = await page.evaluate(() => (window as unknown as { __turns: number[] }).__turns);
  const way = Math.sign(turns[turns.length - 1] - turns[0]);
  expect(Math.abs(turns[turns.length - 1] - turns[0])).toBeGreaterThan(200);
  turns.forEach((v, i) => i && expect((v - turns[i - 1]) * way, `frame ${i}`).toBeGreaterThanOrEqual(-0.01));
});

test('a part let go anywhere goes to its place: short, flicked, or taken away', async ({ page }) => {
  const rng = botRng(6);
  const PART = '[data-activity] [data-tap="part"]';
  const todo = ['dropped short', 'flicked', 'cancelled', 'dropped the wrong way'];
  await page.addInitScript(() => addEventListener('pointerdown', (e) => ((window as unknown as { __lastPointer: number }).__lastPointer = e.pointerId), true));
  for (const seed of seedsFor('fix-truck').slice(0, 5)) {
    if (todo.length === 0) break;
    const errors = await openStop(page, seed, 'fix-truck');
    while (todo.length > 0 && (await playTo(page, 'fix-truck', PART, rng))) {
      const c = await find(page, PART);
      if (!c) continue;
      const how = todo.shift() as string;
      const finger = mouse(page);
      await finger.down(c);
      if (how === 'flicked') await finger.move({ x: c.x + 24, y: c.y - 30 });
      else {
        const dir = how === 'dropped the wrong way' ? { x: 3, y: 1 } : { x: -2, y: -5 };
        for (let i = 1; i <= 8; i += 1) await finger.move(shaky({ x: c.x + dir.x * i, y: c.y + dir.y * i }, rng));
        await expect(page.locator(PART).nth(c.i)).toHaveClass(/is-carried/);
      }
      await (how === 'cancelled' ? finger.cancel() : finger.up());
      await expect.poll(() => isDone(page, PART, c.i), { message: `a part ${how} goes to its place`, timeout: 1500 }).toBe(true);
      await expect(page.locator('.is-lifted, .is-carried')).toHaveCount(0);
      if (how === 'cancelled') await finger.up();
    }
    expect(errors).toEqual([]);
  }
  expect(todo).toEqual([]);
});

test('one scribble from beside the work wipes everything clean', async ({ page }) => {
  const rng = botRng(7);
  const RUB = '[data-activity] .act-rub';
  const errors = await openStop(page, seedsFor('car-wash')[0], 'car-wash');
  expect(await playTo(page, 'car-wash', RUB, rng)).toBe(true);
  const c = (await find(page, RUB)) as Pt & { w: number; h: number; i: number };
  const finger = mouse(page);
  await finger.down({ x: c.x - c.w / 2 - 20, y: c.y });
  // Only ever in one half: the far spots must not have to be hunted for.
  for (let i = 0; i < 24 && !(await isDone(page, RUB, c.i)); i += 1) {
    await finger.move(shaky({ x: c.x - c.w * (i % 2 ? 0.4 : 0.05), y: c.y + (i % 3) * 8 - 8 }, rng));
    await page.waitForTimeout(16);
  }
  await finger.up();
  await expect.poll(() => isDone(page, RUB, c.i), { timeout: 1500 }).toBe(true);
  expect(errors).toEqual([]);
});

test('a colour carried part of the way is enough, and a sliding brush does the rest', async ({ page }) => {
  const rng = botRng(9);
  const PALE = '[data-activity] [data-tap="region"][data-filled="false"]';
  const errors = await openStop(page, seedsFor('car-wash')[0], 'car-wash');
  expect(await playTo(page, 'car-wash', PALE, rng)).toBe(true);
  const finger = mouse(page);
  const swatch = (await find(page, '[data-activity] [data-tap="swatch"]')) as Pt;
  const first = (await find(page, PALE)) as Pt & { h: number };
  const top = { x: first.x, y: first.y - first.h / 2 };
  const pale = await page.locator(PALE).count();
  await finger.down(swatch);
  for (let i = 1; i <= 8; i += 1) await finger.move(shaky({ x: swatch.x + ((top.x - swatch.x) * i) / 10, y: swatch.y + ((top.y - swatch.y) * i) / 10 }, rng));
  await expect(page.locator('.act-carry')).toHaveCount(1);
  await finger.up();
  await expect(page.locator(PALE)).toHaveCount(pale - 1);
  await expect(page.locator('.act-carry')).toHaveCount(0);
  // One stroke along the truck.
  await finger.down({ x: first.x, y: first.y + 20 });
  for (let i = 1; i <= 26; i += 1) await finger.move(shaky({ x: first.x + i * 10, y: first.y + 20 + (i % 4) * 6 }, rng));
  await finger.up();
  await expect(page.locator(PALE)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a colour let go over the other colours on its way still counts', async ({ page }) => {
  const rng = botRng(12);
  const PALE = '[data-activity] [data-tap="region"][data-filled="false"]';
  const errors = await openStop(page, seedsFor('outfit-studio', 1)[0], 'outfit-studio', 1);
  expect(await playTo(page, 'outfit-studio', PALE, rng)).toBe(true);
  const goal = (await find(page, PALE)) as Pt;
  const colours = await page.evaluate(() => [...document.querySelectorAll('[data-activity] [data-tap="swatch"][data-item]')].map((e) => {
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }));
  // The far one of the top row, let go on the near one.
  const row = colours.filter((c) => Math.abs(c.y - colours[0].y) < 5).sort((a, b) => Math.abs(b.x - goal.x) - Math.abs(a.x - goal.x));
  expect(row.length).toBeGreaterThan(1);
  const [from, to] = [row[0], row[row.length - 1]];
  const pale = await page.locator(PALE).count();
  const finger = mouse(page);
  await finger.down(from);
  for (let i = 1; i <= 8; i += 1) await finger.move(shaky({ x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 }, rng));
  await finger.up();
  await expect(page.locator(PALE)).toHaveCount(pale - 1);
  expect(errors).toEqual([]);
});

test('one finger may go from bolt to bolt, starting on a finished one', async ({ page }) => {
  const rng = botRng(11);
  const seed = seedsFor('fix-it-wheel')[0];
  const errors = await openStop(page, seed, 'fix-it-wheel');
  expect(await playTo(page, 'fix-it-wheel', FASTENER, rng)).toBe(true);
  expect(await page.locator(FASTENER).count()).toBeGreaterThan(1);
  const first = (await find(page, FASTENER)) as Pt & { w: number; i: number };
  const finger = mouse(page);
  await finger.down(first);
  for (const p of MOTIONS['a circle'](first, rng)) await finger.move(p);
  await finger.up();
  await expect.poll(() => isDone(page, FASTENER, first.i)).toBe(true);
  const next = (await find(page, FASTENER)) as Pt & { w: number; i: number };
  // Down on the finished one, and over to the next without letting go.
  await finger.down(first);
  for (let i = 1; i <= 8; i += 1) await finger.move(shaky({ x: first.x + ((next.x - first.x) * i) / 8, y: first.y + ((next.y - first.y) * i) / 8 }, rng));
  for (const p of MOTIONS['a circle'](next, rng)) await finger.move(p);
  await finger.up();
  await expect.poll(() => isDone(page, FASTENER, next.i), { timeout: 1500 }).toBe(true);
  expect(errors).toEqual([]);
});

test('two fingers twist together, a palm may rest, and a touch taken away loses nothing @chromium', async ({ page }) => {
  const rng = botRng(8);
  const cdp = await page.context().newCDPSession(page);
  const finger = touches(cdp);
  const todo = ['two fingers', 'taken away', 'a palm beside it'];
  for (const seed of seedsFor('fix-it-wheel').slice(0, 5)) {
    if (todo.length === 0) break;
    const errors = await openStop(page, seed, 'fix-it-wheel');
    while (todo.length > 0 && (await playTo(page, 'fix-it-wheel', FASTENER, rng))) {
      const c = await find(page, FASTENER);
      if (!c) continue;
      const how = todo.shift() as string;
      const [a, b] = [finger(1), finger(2)];
      const at = (deg: number): Pt => shaky(round(c, c.w * 0.36, deg, deg, 1)[0], rng);
      if (how === 'two fingers') {
        await a.down(at(200));
        await b.down(at(20));
        // A quarter turn between two fingers, and a little back.
        for (const d of [15, 30, 45, 60, 75, 90, 70, 50]) {
          await a.move(at(200 + d));
          await b.move(at(20 + d));
        }
        await a.up();
        await b.up();
      } else if (how === 'taken away') {
        await a.down(at(0));
        await a.move(at(20));
        const before = await page.evaluate(([s, i]) => Number(document.querySelectorAll<HTMLElement>(s as string)[i as number].dataset.count ?? 0), [FASTENER, c.i] as const);
        expect(before).toBeGreaterThanOrEqual(1);
        await a.cancel();
        await page.waitForTimeout(400);
        const after = await page.evaluate(([s, i]) => Number(document.querySelectorAll<HTMLElement>(s as string)[i as number].dataset.count ?? 0), [FASTENER, c.i] as const);
        expect(after, 'nothing is lost').toBeGreaterThanOrEqual(before);
        expect(after, 'and a finger that is gone does not go on turning').toBeLessThanOrEqual(before + 1);
        await a.down(at(0));
        for (const d of [30, 60, 90, 120, 150, 180]) await a.move(at(d));
        await a.up();
      } else {
        // The palm lies in the grass at the bottom edge, where there is nothing.
        await b.down({ x: STAGE.width / 2 - 30, y: STAGE.height - 4 });
        await a.down(at(90));
        for (const d of [60, 20, -30, 10, 60, 100, 140]) await a.move(at(d));
        await a.up();
        await b.up();
      }
      await expect.poll(() => isDone(page, FASTENER, c.i), { message: `${how}: the fastener is finished`, timeout: 1500 }).toBe(true);
    }
    expect(errors).toEqual([]);
  }
  expect(todo).toEqual([]);
});
