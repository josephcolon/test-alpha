/**
 * Layout audit: every screen at the smallest, middle and largest phones and a
 * 1920x1080 screen, with and without simulated safe-area insets.
 *
 * Trips are played by the trip bot (bot.ts); on every new screen (phase,
 * scene, activity state, caption, picker or card) the page is measured once
 * it has stopped moving, and must pass:
 *   (a) child targets >= 80 design units, GO >= 104, gaps between distinct
 *       child targets >= 18 units; grown-up controls >= 44 CSS px;
 *   (b) no text overflow or clipping (scrollWidth, viewport, clipping
 *       ancestors) and captions of six words or fewer;
 *   (c) with ?safe=l,r,b every target clear of the insets and at least 24
 *       units above the bottom edge.
 * Design units are CSS px divided by the stage scale, which stage.ts writes as
 * the root font size (1rem = 10 units).
 *
 * The trips' seeds are picked here, with the planner, so that each size opens
 * every activity, and goes through every place.
 */
import { writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { PLACE_IDS, type PlaceId, type RideStyle } from '../../src/core/types';
import { hooks, openGame, openPlace, playTrip, tap, type Hooks } from './bot';
import { activityDefs, predictPlan, type TripCase } from './matrix';

/* ---------- Which trips ---------- */

interface Pick {
  seed: number;
  style: RideStyle;
  place: PlaceId;
  ids: string[];
}

/** A few trips that between them open every activity (greedy set cover over planner output). */
function coveringTrips(): Pick[] {
  const want = new Set(activityDefs().map((d) => d.id));
  const pool: Pick[] = [];
  for (const style of ['mixed', 'school', 'cozy'] as const) {
    for (let seed = 101; seed < 260; seed++) {
      const place = PLACE_IDS[seed % PLACE_IDS.length];
      const c: TripCase = { name: '', seed, style, place, width: 844, height: 390, mode: 'right' };
      pool.push({ seed, style, place, ids: predictPlan(c).stars.map((s) => s.activityId) });
    }
  }
  const out: Pick[] = [];
  // Every activity, and the road, the start and the way home of every place.
  const left = new Set([...want, ...PLACE_IDS]);
  while (left.size > 0) {
    let best: Pick | null = null;
    let gain = 0;
    for (const p of pool) {
      const g = new Set([...p.ids, p.place].filter((id) => left.has(id))).size;
      if (g > gain) [best, gain] = [p, g];
    }
    if (!best) throw new Error(`no seed opens ${[...left].join(', ')}`);
    out.push(best);
    for (const id of [...best.ids, best.place]) left.delete(id);
  }
  return out;
}

const TRIPS = coveringTrips();

interface Config {
  name: string;
  width: number;
  height: number;
  /** ?safe=left,right,bottom in CSS px. */
  safe?: [number, number, number];
}

const CONFIGS: Config[] = [
  { name: '667x375', width: 667, height: 375 },
  { name: '844x390', width: 844, height: 390 },
  { name: '932x430', width: 932, height: 430 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '844x390 safe 47,47,21', width: 844, height: 390, safe: [47, 47, 21] },
  { name: '932x430 safe 59,59,21', width: 932, height: 430, safe: [59, 59, 21] },
];

/* ---------- Measuring a screen in the page ---------- */

interface Measure {
  /** Rounded geometry of everything measured; equal twice in a row means the screen is still. */
  sig: string;
  /** A CSS transition is still running (a label sliding out, a mark fading in). */
  moving: boolean;
  issues: string[];
  taps: string[];
}

interface MeasureOpts {
  safe: [number, number, number] | null;
  /** 'game' checks child rules; 'panel' checks the grown-up panel; 'portrait' checks the sideways card. */
  mode: 'game' | 'panel' | 'portrait';
}

/** Runs in the page: measure targets and text, and list every rule broken. */
function measureInPage(o: MeasureOpts): Measure {
  const issues: string[] = [];
  const u = parseFloat(document.documentElement.style.fontSize) / 10 || 1;
  const W = innerWidth;
  const H = innerHeight;
  const r1 = (n: number): number => Math.round(n * 10) / 10;
  const panel = document.querySelector('.rhp-sheet');
  const inPanel = (e: Element): boolean => !!panel && panel.contains(e);
  const name = (e: Element): string => {
    const t = e.getAttribute('data-tap');
    const bits = [t ? `[data-tap=${t}]` : e.tagName.toLowerCase()];
    for (const a of ['data-player', 'data-side', 'data-state', 'data-correct']) if (e.getAttribute(a)) bits.push(`${a.slice(5)}=${e.getAttribute(a)}`);
    const cls = String(e.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)[0];
    if (cls) bits.push(`.${cls}`);
    const act = e.closest('[data-activity]')?.getAttribute('data-activity');
    if (act) bits.push(`in ${act}`);
    return bits.join(' ');
  };
  const shown = (e: Element): boolean => {
    if (!e.isConnected || e.getClientRects().length === 0) return false;
    for (let x: Element | null = e; x; x = x.parentElement) {
      const cs = getComputedStyle(x);
      if (cs.display === 'none' || Number(cs.opacity) < 0.05) return false;
      if (x === e && cs.visibility === 'hidden') return false;
    }
    return true;
  };
  const live = (e: Element): boolean => {
    if ((e as HTMLButtonElement).disabled || !shown(e)) return false;
    const cs = getComputedStyle(e);
    if (cs.pointerEvents === 'none') return false;
    const r = e.getBoundingClientRect();
    if (!(r.right > 0 && r.bottom > 0 && r.left < W && r.top < H)) return false;
    // A target hidden under something else (an activity over the sleeping buttons) is not one a finger can reach.
    for (const [fx, fy] of [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75], [0.5, 0.1], [0.5, 0.9], [0.1, 0.5], [0.9, 0.5]]) {
      const x = Math.min(W - 1, Math.max(0, r.left + r.width * fx));
      const y = Math.min(H - 1, Math.max(0, r.top + r.height * fy));
      const hit = document.elementFromPoint(x, y);
      if (hit && (hit === e || e.contains(hit))) return true;
    }
    return false;
  };
  const sig: string[] = [];
  const box = (r: DOMRect): string => `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`;

  /* (a) and (c): targets */
  const taps = [...document.querySelectorAll('[data-tap]')].filter((e) => live(e) && (o.mode === 'panel' ? inPanel(e) : !inPanel(e)));
  const seenTaps = [...new Set(taps.map((e) => e.getAttribute('data-tap') ?? ''))];
  if (o.mode === 'game') {
    const child = taps.filter((e) => {
      const t = e.getAttribute('data-tap');
      // The whole-screen way out of the menu lies behind everything, like a half.
      return t !== 'half' && t !== 'lock' && t !== 'menu-out';
    });
    for (const e of taps) {
      const r = e.getBoundingClientRect();
      sig.push(`${e.getAttribute('data-tap')}:${box(r)}`);
      const t = e.getAttribute('data-tap');
      if (t === 'half' || t === 'menu-out') continue;
      // The menu button is small on purpose, so that it is not a toy; its choices are full size.
      if (t === 'lock' || t === 'menu' || t === 'menu-lock') {
        if (Math.min(r.width, r.height) < 44 - 0.5) issues.push(`a: small ${name(e)} is ${r1(r.width)}x${r1(r.height)} px (< 44 px)`);
        continue;
      }
      const min = t === 'go' ? 104 : 80;
      const w = r.width / u;
      const h = r.height / u;
      if (Math.min(w, h) < min - 0.5) issues.push(`a: ${name(e)} is ${r1(w)}x${r1(h)} units (< ${min})`);
    }
    for (let i = 0; i < child.length; i++) {
      for (let j = i + 1; j < child.length; j++) {
        const a = child[i];
        const b = child[j];
        if (a.contains(b) || b.contains(a)) continue;
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        const dx = Math.max(0, rb.left - ra.right, ra.left - rb.right);
        const dy = Math.max(0, rb.top - ra.bottom, ra.top - rb.bottom);
        const gap = Math.max(dx, dy) / u;
        if (gap < 18 - 0.5) issues.push(`a: gap ${r1(gap)} units (< 18) between ${name(a)} and ${name(b)}`);
      }
    }
    // Every target inside the viewport, clear of the side insets, and clear of the bottom strip.
    const [sl, sr, sb] = o.safe ?? [0, 0, 0];
    const bottomLine = H - Math.max(sb, 24 * u);
    for (const e of taps) {
      const r = e.getBoundingClientRect();
      const t = e.getAttribute('data-tap');
      if (t !== 'menu-out' && (r.left < sl - 0.5 || r.right > W - sr + 0.5)) issues.push(`c: ${name(e)} [${box(r)}] reaches into the side insets (${sl}, ${sr}) of a ${W} px screen`);
      if (t !== 'half' && t !== 'menu-out' && r.bottom > bottomLine + 0.5) {
        issues.push(`c: ${name(e)} bottom ${r1(r.bottom)} px is below ${r1(bottomLine)} px (24 units = ${r1(24 * u)} px, safe ${sb} px)`);
      }
    }
  } else if (o.mode === 'panel') {
    const controls = [...panel!.querySelectorAll('button, input, select, textarea, label.rhp-file, [role="switch"]')].filter(shown);
    for (const e of controls) {
      if (e instanceof HTMLInputElement && (e.type === 'file' || e.type === 'hidden')) continue;
      const r = e.getBoundingClientRect();
      sig.push(box(r));
      if (Math.min(r.width, r.height) < 44 - 0.5) issues.push(`a: panel control ${name(e)} "${(e.textContent ?? '').trim().slice(0, 20)}" is ${r1(r.width)}x${r1(r.height)} px (< 44 px)`);
    }
  }

  /* (b): text */
  const scrollers = (e: Element): boolean => {
    const cs = getComputedStyle(e);
    return cs.overflowY === 'auto' || cs.overflowY === 'scroll';
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const checkedParents = new Set<Element>();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = (n.textContent ?? '').trim();
    if (!text) continue;
    const p = n.parentElement;
    if (!p || p.closest('script, style, title, defs, template')) continue;
    if (o.mode === 'panel' ? !inPanel(p) : inPanel(p)) continue;
    if (o.mode === 'portrait' && !p.closest('.rh-portrait')) continue;
    if (!shown(p)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
    if (rects.length === 0) continue;
    const label = `text "${text.slice(0, 30)}" in ${name(p)}`;
    const left = Math.min(...rects.map((r) => r.left));
    const right = Math.max(...rects.map((r) => r.right));
    // A text rect is the font's whole content area (Andika's is tall); glyphs sit inside the em box around its middle.
    const em = parseFloat(getComputedStyle(p).fontSize) || 0;
    const trim = (r: DOMRect): number => Math.max(0, (r.height - em) / 2);
    const top = Math.min(...rects.map((r) => r.top + trim(r)));
    const bottom = Math.max(...rects.map((r) => r.bottom - trim(r)));
    sig.push(`${Math.round(left)},${Math.round(top)},${Math.round(right)},${Math.round(bottom)}`);
    if (left < -1 || right > W + 1 || top < -1 || bottom > H + 1) {
      // Inside a scrolling sheet the text may be scrolled away; only its horizontal fit matters there.
      const scrolled = [...(function* () { for (let x = p.parentElement; x; x = x.parentElement) yield x; })()].some(scrollers);
      if (!scrolled || left < -1 || right > W + 1) issues.push(`b: ${label} [${Math.round(left)},${Math.round(top)}..${Math.round(right)},${Math.round(bottom)}] leaves the ${W}x${H} viewport`);
    }
    let pastScroller = false;
    for (let x: Element | null = p; x && x !== document.documentElement; x = x.parentElement) {
      const cs = getComputedStyle(x);
      const clipsX = cs.overflowX !== 'visible';
      // In or beyond a scrolling box, text may be scrolled out of sight vertically; that is not clipping.
      if (scrollers(x)) pastScroller = true;
      const clipsY = cs.overflowY !== 'visible' && !pastScroller;
      if (!clipsX && !clipsY) continue;
      const c = x.getBoundingClientRect();
      if (c.width < 1 || c.height < 1) continue;
      const outX = clipsX && (left < c.left - 1 || right > c.right + 1);
      const outY = clipsY && (top < c.top - 1 || bottom > c.bottom + 1);
      if (outX || outY) {
        issues.push(`b: ${label} [${Math.round(left)},${Math.round(top)}..${Math.round(right)},${Math.round(bottom)}] is clipped by ${name(x)} [${box(c)}]`);
        break;
      }
    }
    if (!checkedParents.has(p) && p instanceof HTMLElement) {
      checkedParents.add(p);
      const disp = getComputedStyle(p).display;
      if (disp !== 'inline' && p.clientWidth > 0 && p.scrollWidth > p.clientWidth + 1) {
        issues.push(`b: ${label} overflows its box (scrollWidth ${p.scrollWidth} > clientWidth ${p.clientWidth})`);
      }
    }
  }
  for (const c of document.querySelectorAll('.rh-caption')) {
    if (!shown(c) || inPanel(c)) continue;
    const words = (c.textContent ?? '').trim().split(/\s+/).filter(Boolean);
    if (words.length > 6) issues.push(`b: caption "${(c.textContent ?? '').trim()}" has ${words.length} words (> 6)`);
  }
  return { sig: `${W}x${H}@${u}|${sig.join(';')}`, moving: document.getAnimations().some((a) => a instanceof CSSTransition && a.playState === 'running'), issues, taps: seenTaps };
}

/* ---------- The audit around a page ---------- */

class Audit {
  readonly issues = new Map<string, string[]>();
  readonly screens: string[] = [];
  readonly taps = new Set<string>();
  readonly unsettled: string[] = [];
  private lastKey = '';
  private shots = 0;
  /** Where to save a screenshot of each screen that breaks a new rule (none by default). */
  shotDir: string | null = null;

  constructor(
    private readonly page: Page,
    private readonly opts: MeasureOpts,
  ) {}

  /** Measure until two readings 100 ms apart agree and nothing is in transition (or give up after ~1 s and use the last). */
  async check(screen: string, mode: MeasureOpts['mode'] = this.opts.mode): Promise<void> {
    const o = { ...this.opts, mode };
    let prev = await this.page.evaluate(measureInPage, o);
    let still = false;
    for (let i = 0; i < 10; i++) {
      await this.page.waitForTimeout(100);
      const next = await this.page.evaluate(measureInPage, o);
      if (next.sig === prev.sig && !next.moving) {
        still = true;
        prev = next;
        break;
      }
      prev = next;
    }
    if (!still) this.unsettled.push(screen);
    this.screens.push(screen);
    for (const t of prev.taps) this.taps.add(t);
    if (this.shotDir && prev.issues.some((i) => !this.issues.has(i))) {
      await this.page.screenshot({ path: `${this.shotDir}/issue-${String(++this.shots).padStart(2, '0')}.png` }).catch(() => undefined);
      prev.issues.forEach((i) => { if (!this.issues.has(i)) this.issues.set(i, []); this.issues.get(i)!.push(`${screen} (shot ${this.shots})`); });
    }
    for (const i of prev.issues) {
      const where = this.issues.get(i) ?? [];
      if (!where.some((w) => w.startsWith(screen))) where.push(screen);
      this.issues.set(i, where);
    }
  }

  /** The key that tells one screen from another. */
  async key(h: Hooks): Promise<string> {
    const extra = await this.page.evaluate(() => {
      const roots = [...document.querySelectorAll('[data-activity]')];
      const root = roots[roots.length - 1];
      const cap = [...document.querySelectorAll('.rh-caption')]
        .filter((c) => c.getClientRects().length && Number(getComputedStyle(c).opacity) > 0.05)
        .map((c) => (c.textContent ?? '').trim())
        .join('/');
      return [
        root ? `${root.getAttribute('data-activity')}:${root.getAttribute('data-state')}` : '',
        root ? `hint=${root.querySelectorAll('.is-hint, .rh-glow').length > 0}` : '',
        document.querySelector('[data-tap="ride-choice"]') ? 'picker' : '',
        `who=${document.documentElement.dataset.who}`,
        document.querySelector('[data-tap="place"]') ? 'map' : '',
        document.querySelector('.rh-menu')?.getAttribute('data-page') ? `menu:${document.querySelector('.rh-menu')?.getAttribute('data-page')}` : '',
        document.querySelector('[data-tap="continue"]') ? 'continue' : '',
        document.querySelector('[data-tap="play-again"]') ? 'again' : '',
        `cap=${cap}`,
      ]
        .filter(Boolean)
        .join(' ');
    });
    return `${h.phase}${h.resting === 'true' ? '(resting)' : ''} ${h.scene} ${extra}`;
  }

  /** A trip bot poll: measure whenever the screen is a new one. */
  readonly onPoll = async (h: Hooks): Promise<void> => {
    // The stars settling over the roof change the caption on their own; once is enough, so the building step is not missed.
    const k = h.phase === 'arriveStars' ? 'arriveStars ' : await this.key(h);
    if (k === this.lastKey) return;
    this.lastKey = k;
    await this.check(k);
  };

  report(): string[] {
    return [...this.issues].map(([i, where]) => `${i}\n      on ${where.length} screen(s), first: ${where[0]}`);
  }
}

const query = (seed: number, style: RideStyle, safe?: [number, number, number]): string =>
  `?fresh=1&fast=1&seed=${seed}&style=${style}&day=weekday${safe ? `&safe=${safe.join(',')}` : ''}`;

/* ---------- Tests ---------- */

test.describe.configure({ mode: 'parallel' });

for (const cfg of CONFIGS) {
  TRIPS.forEach((trip, i) => {
    test(`layout ${cfg.name}: trip ${i + 1}/${TRIPS.length} ${trip.style} ${trip.place} seed ${trip.seed} (${trip.ids.join(', ')})`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: cfg.width, height: cfg.height });
      const q = query(trip.seed, trip.style, cfg.safe);
      const logs = await openGame(page, q);
      const rests = i % 2 === 0;
      // Every other trip: one trip per sitting, so the rest is followed by the resting road.
      await page.evaluate((n) => localStorage.setItem('roadhome.v1.settings', JSON.stringify({ tripsPerSitting: n })), rests ? 1 : 0);
      await openPlace(page, trip.place);
      await openGame(page, q.replace('fresh=1&', ''), logs);
      const audit = new Audit(page, { safe: cfg.safe ?? null, mode: 'game' });
      if (process.env.RH_LAYOUT_SHOTS) audit.shotDir = testInfo.outputDir;
      let log: Awaited<ReturnType<typeof playTrip>> | null = null;
      try {
        log = await playTrip(page, { mode: i % 2 === 0 ? 'random' : 'wrong', place: trip.place, seed: trip.seed * 31 + cfg.width, testInfo, onPoll: audit.onPoll });

        const look = async (name: string): Promise<void> => {
          await page.waitForTimeout(300);
          await audit.check(`${name} ${await audit.key(await hooks(page))}`);
        };
        if (rests) {
          // After the rest the title shows the resting road.
          await page.waitForFunction(() => document.documentElement.dataset.resting === 'true', null, { timeout: 30_000 });
          await page.waitForTimeout(300);
          await audit.check(await audit.key(await hooks(page)));
        } else {
          // Play again, then the menu's two pages, then the title with a trip to go on with, then one belt.
          await page.waitForSelector('[data-tap="play-again"]', { timeout: 30_000 });
          await look('ENDS');
          await expect.poll(async () => { await tap(page, '[data-tap="play-again"]'); return (await hooks(page)).phase; }).toBe('announce');
          await page.waitForFunction(() => document.documentElement.dataset.phase === 'awaitGo', null, { timeout: 30_000 });
          // The button's GO slides in first; a slow big screen may still be drawing it.
          await page.waitForTimeout(900);
          expect((await tap(page, '[data-tap="menu"]')).ok).toBe(true);
          await look('MENU');
          expect((await tap(page, '[data-tap="menu-again"]')).ok).toBe(true);
          await look('SURE');
          expect((await tap(page, '[data-tap="menu-keep"]')).ok).toBe(true);
          await page.waitForSelector('.rh-menu', { state: 'detached' });
          expect((await tap(page, '[data-tap="menu"]')).ok).toBe(true);
          await page.waitForTimeout(700);
          expect((await tap(page, '[data-tap="menu-title"]')).ok).toBe(true);
          await page.waitForSelector('[data-tap="continue"]');
          await look('CONTINUE');
          await expect.poll(async () => { await tap(page, '[data-tap="who"][data-who="p1"]'); return (await hooks(page)).who; }).toBe('p1');
          await look('MAP');
          await expect.poll(async () => { await tap(page, '[data-tap="place"].rh-glow'); return (await hooks(page)).place; }).not.toBe('none');
          await look('ONE BELT');
        }
        if (i === 0) {
          // The grown-up panel, opened by the 3 second hold on the lock.
          expect((await tap(page, '[data-tap="lock"]', { up: false, pointerId: 7 })).ok, 'the lock can be held').toBe(true);
          await page.waitForSelector('.rhp-sheet', { timeout: 10_000 });
          await audit.check('grown-up panel', 'panel');
        }
      } finally {
        const body = JSON.stringify({ config: cfg, trip, activities: log?.activities, screens: audit.screens, unsettled: audit.unsettled, taps: [...audit.taps], issues: audit.report() }, null, 2);
        writeFileSync(testInfo.outputPath('layout.json'), body);
        await testInfo.attach('layout.json', { body, contentType: 'application/json' });
      }
      if (!log) return;
      expect(log.activities, 'the planned activities were played').toEqual(trip.ids);
      for (const p of ['title', 'announce', 'awaitGo', 'rolling', 'awaitHop', 'starAnnounce', 'activity', 'arriveGarage', 'arriveStable', 'arriveStars', 'keepsake', 'rest']) {
        expect(audit.screens.some((s) => s.startsWith(`${p} `)), `screen ${p} was measured`).toBe(true);
      }
      if (rests) expect(audit.screens.some((s) => s.startsWith('title(resting) ')), 'the resting road was measured').toBe(true);
      else for (const n of ['again', 'menu:main', 'menu:sure', 'continue']) expect(audit.screens.some((s) => s.includes(` ${n} `)), `${n} was measured`).toBe(true);
      if (i === 0) expect(audit.screens.some((s) => s.includes(' picker')), 'the ride picker was measured').toBe(true);
      expect(audit.screens.some((s) => s.includes(' map ')), 'the map was measured').toBe(true);
      expect(audit.report(), 'layout rules').toEqual([]);
      expect(logs.errors, 'no page or console errors').toEqual([]);
    });
  });
}

test('layout portrait 375x667: the turn-me-sideways card', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await openGame(page, '?fresh=1&fast=1&seed=1');
  await page.waitForSelector('.rh-portrait', { state: 'visible' });
  const audit = new Audit(page, { safe: null, mode: 'portrait' });
  await audit.check('portrait');
  const covered = await page.evaluate(() => {
    const out: string[] = [];
    for (const [fx, fy] of [[0.5, 0.5], [0.1, 0.1], [0.9, 0.9], [0.1, 0.9], [0.9, 0.1]]) {
      const hit = document.elementFromPoint(innerWidth * fx, innerHeight * fy);
      if (!hit?.closest('.rh-portrait')) out.push(`${fx},${fy}: ${hit?.tagName ?? 'nothing'}.${hit?.getAttribute('class') ?? ''}`);
    }
    return out;
  });
  expect(covered, 'the card covers the whole screen').toEqual([]);
  expect(audit.report(), 'layout rules').toEqual([]);
});
