/**
 * Art sheet (development only; not part of the production build).
 * Open /road-home/dev/art.html while `npx vite` is running.
 *
 * With no parameters the page is one long scrolling sheet that shows
 * everything. `?view=` shows one view on the real stage, for screenshots:
 *
 *   ?view=chars                      the six characters, large
 *   ?view=char&who=dump|fire|tow|blossom|starlight|sunny   one character, very large
 *   ?view=tokens                     token size on a strip of road: awake, lit / shimmer, asleep
 *   ?view=truck-opts                 mud, shiny, load, photo badge, lit, asleep
 *   ?view=unicorn-opts               manes, crowns, stickers, no crown, photo badge, asleep
 *   ?view=board                      &start=school|park &mirrored=1 &f=0..1 &keeps=1 &zones=1 &decor=0
 *   ?view=arrival                    &step=0..5 &mirrored=1 &lights=0|1 &keeps=1 &zones=1
 *                                    &ride1=blossom|starlight|sunny &ride2=dump|fire|tow &crown=gold|flowers|stars
 *   ?view=bits                       stars, star stops, pads, crowns, rainbow, flag hill, door, blanket
 */
import '../src/styles/base.css';
import {
  ARRIVAL,
  roofStars,
  arrivalLightsSvg,
  arrivalSvg,
  BLANKET,
  blanketSvg,
  boardLightsSvg,
  boardSvg,
  CHAR,
  CROWN,
  crownSvg,
  FLAG_HILL,

  GARAGE_DOOR,
  garageDoorSvg,
  KEEPSAKE_SLOTS,
  keepsakeSvg,
  mirrorX,
  PAD,
  padSvg,
  paint,
  palette,
  RAINBOW,
  rainbowSvg,
  STAR_STOP,
  starStopSvg,
  starSvg,
  timeOfDay,
  todLayerSvg,
  truckSvg,
  unicornSvg,
  type TruckOpts,
  type UnicornOpts,
} from '../src/art';
import { madeHillSvg } from '../src/scenes/yard';
import { boot } from '../src/boot';
import { at, el, sprite, U } from '../src/core/dom';
import { stage } from '../src/core/stage';
import { placeOf } from '../src/world/places';
import { PLACE_IDS, type PlaceId } from '../src/core/types';
import type { CrownKind, KeepsakeKind, ManeColor, StickerKind, TruckKind, UnicornDecor, UnicornLook, Who } from '../src/core/types';
import { FIELD, spacePoint, TOKEN, ZONES, type Rect } from '../src/world/layout';

const q = new URLSearchParams(location.search);
const oneOf = <T extends string>(key: string, all: readonly T[], fallback: T): T => all.find((v) => v === q.get(key)) ?? fallback;
const flag = (key: string, fallback = false): boolean => (q.has(key) ? q.get(key) === '1' : fallback);

const TRUCKS: readonly TruckKind[] = ['dump', 'fire', 'tow'];
const LOOKS: readonly UnicornLook[] = ['blossom', 'starlight', 'sunny'];
const MANES: readonly ManeColor[] = ['pink', 'aqua', 'gold', 'violet', 'rainbow'];
const CROWNS: readonly CrownKind[] = ['gold', 'flowers', 'stars'];
const STICKERS: readonly StickerKind[] = ['heart', 'star', 'moon', 'flower'];
const OWNERS: readonly Who[] = ['p2', 'p1', 'p2', 'p1', 'both'];
const STAR_SPACES = [4, 9, 13, 18, 22];
const SPACES = 24;
const KINDS: readonly KeepsakeKind[] = ['flowerBox', 'flag', 'tireSwing', 'cone', 'lantern'];
const FOOT = CHAR.groundY / CHAR.h;

/** A stand-in photo: a generated colour swatch, never a real picture. */
function swatch(a: string, b: string): string {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g) return '';
  g.fillStyle = a;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = b;
  g.beginPath();
  g.arc(32, 26, 13, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(32, 62, 22, 0, Math.PI * 2);
  g.fill();
  return c.toDataURL('image/png');
}

const decorOf = (d: Partial<UnicornDecor>): UnicornDecor => ({ mane: null, crown: null, sticker: null, ...d });

/* ---------- Small layout helpers (everything is in design units) ---------- */

type Box = HTMLDivElement;

/** A 694 x 390 field to draw one view into. */
const newField = (): Box => el('div', { class: 'art-field' });

function label(text: string, x: number, y: number, parent: HTMLElement, align: 'left' | 'center' = 'center'): void {
  const d = el('div', { class: 'art-label' }, [text]);
  d.style.left = U(x);
  d.style.top = U(y);
  if (align === 'center') d.style.transform = 'translateX(-50%)';
  parent.append(d);
}

function card(parent: HTMLElement, x: number, y: number, w: number, h: number, fill: string): HTMLDivElement {
  const d = el('div', { class: 'art-card' });
  d.style.left = U(x);
  d.style.top = U(y);
  d.style.width = U(w);
  d.style.height = U(h);
  d.style.background = fill;
  parent.append(d);
  return d;
}

/** Put a character (or any markup with a 120 x 100 box) at a bottom-centre anchor. */
function putChar(parent: HTMLElement, markup: string, x: number, y: number, width: number, cls = '', flip = false): HTMLDivElement {
  const s = sprite(markup, CHAR.w, CHAR.h, 0.5, FOOT);
  s.style.transformOrigin = `50% ${FOOT * 100}%`;
  s.style.transform = at(x, y, width / CHAR.w, flip);
  if (cls) s.className += ` ${cls}`;
  parent.append(s);
  return s;
}

function put(parent: HTMLElement, markup: string, w: number, h: number, x: number, y: number, scale = 1, ax = 0.5, ay = 1, cls = ''): HTMLDivElement {
  const s = sprite(markup, w, h, ax, ay);
  // Scale about the anchor, so (x, y) is where the anchor sits at any scale.
  s.style.transformOrigin = `${ax * 100}% ${ay * 100}%`;
  s.style.transform = at(x, y, scale);
  if (cls) s.className += ` ${cls}`;
  parent.append(s);
  return s;
}

function fill(parent: HTMLElement, markup: string, opacity = 1): HTMLDivElement {
  const d = el('div', { class: 'stage-fill' });
  d.innerHTML = markup;
  d.style.opacity = String(opacity);
  parent.append(d);
  return d;
}

function zones(parent: HTMLElement, rects: Array<[Rect, string]>): void {
  for (const [r, c] of rects) {
    const d = el('div', { class: 'art-zone' });
    d.style.left = U(r.x);
    d.style.top = U(r.y);
    d.style.width = U(r.w);
    d.style.height = U(r.h);
    d.style.borderColor = c;
    parent.append(d);
  }
}

const HUD_ZONES: Array<[Rect, string]> = [
  [ZONES.goLeft, palette.p1Deep],
  [ZONES.goRight, palette.p2Deep],
  [ZONES.bannerLeft, palette.inkSoft],
  [ZONES.bannerRight, palette.inkSoft],
  [ZONES.rail, palette.inkSoft],
  [{ x: ZONES.lock.x - 12, y: ZONES.lock.y - 12, w: 24, h: 24 }, palette.inkSoft],
];

const CARD_TINTS = ['#e2f0f8', '#e6f1e0', '#fdeede', '#e9f2df', '#fdf0dc', '#e2ebf8'];

/* ---------- Views ---------- */

function viewChars(): Box {
  const f = newField();
  f.style.background = palette.paper;
  const all: Array<[string, string]> = [
    ...TRUCKS.map((k): [string, string] => [k, truckSvg(k, { load: 'dirt' })]),
    ...LOOKS.map((k): [string, string] => [k, unicornSvg(k)]),
  ];
  all.forEach(([name, markup], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 12 + col * 226;
    const y = 8 + row * 190;
    card(f, x, y, 218, 182, CARD_TINTS[i] as string);
    putChar(f, markup, x + 109, y + 152, 180);
    label(name, x + 109, y + 158, f);
  });
  return f;
}

function viewChar(): Box {
  const who = q.get('who') ?? 'blossom';
  const f = newField();
  f.style.background = '#e9f2df';
  const markup = (TRUCKS as readonly string[]).includes(who)
    ? truckSvg(who as TruckKind, { load: 'dirt' })
    : unicornSvg(oneOf('who', LOOKS, 'blossom'), { decor: q.get('crown') ? decorOf({ crown: oneOf('crown', CROWNS, 'gold') }) : null });
  putChar(f, markup, 347, 368, 440, flag('lit') ? 'is-lit' : flag('asleep') ? 'is-asleep' : '');
  return f;
}

function roadStrip(f: Box, y: number): void {
  const strip = el('div', { class: 'art-road' });
  strip.style.top = U(y - 17);
  f.append(strip);
}

function viewTokens(): Box {
  const f = newField();
  f.style.background = palette.meadowB;
  const rows: Array<[string, number, string]> = [
    ['on the road, 56 wide (far row)', 86, ''],
    ['lights on / shimmer and rolling, 62 wide', 196, 'is-lit is-shimmer is-rolling'],
    ['asleep, 68 wide (near row)', 316, 'is-asleep'],
  ];
  rows.forEach(([text, y, cls], r) => {
    roadStrip(f, y);
    label(text, 16, y - 74, f, 'left');
    const w = [56, 62, 68][r] as number;
    TRUCKS.forEach((k, i) => {
      put(f, padSvg(), PAD.w, PAD.h, 70 + i * 110, y, 1, 0.5, 0.5, r === 0 && i < 2 ? 'is-lit' : '');
      putChar(f, truckSvg(k, { load: r === 0 ? 'dirt' : 'none' }), 70 + i * 110, y, w, cls);
    });
    LOOKS.forEach((k, i) => {
      put(f, padSvg(), PAD.w, PAD.h, 410 + i * 104, y, 1, 0.5, 0.5);
      putChar(f, unicornSvg(k), 410 + i * 104, y, w, cls);
    });
  });
  return f;
}

function grid(f: Box, cells: Array<[string, string, string?]>, cols: number, cw: number, ch: number, charW: number): void {
  cells.forEach(([name, markup, cls], i) => {
    const x = 8 + (i % cols) * cw;
    const y = 6 + Math.floor(i / cols) * ch;
    card(f, x, y, cw - 6, ch - 6, CARD_TINTS[i % CARD_TINTS.length] as string);
    putChar(f, markup, x + (cw - 6) / 2, y + ch - 32, charW, cls ?? '');
    label(name, x + (cw - 6) / 2, y + ch - 28, f);
  });
}

function viewTruckOpts(): Box {
  const f = newField();
  f.style.background = palette.paper;
  const photo = swatch('#bfe3f6', '#f7c9b6');
  const opt = (k: TruckKind, o: TruckOpts): string => truckSvg(k, o);
  grid(
    f,
    [
      ['mud 0.5', opt('dump', { mud: 0.5 })],
      ['mud 1', opt('dump', { mud: 1 })],
      ['shiny', opt('dump', { shiny: true })],
      ['load: dirt', opt('dump', { load: 'dirt' })],
      ['mud 1', opt('fire', { mud: 1 })],
      ['shiny', opt('fire', { shiny: true })],
      ['photo badge', opt('fire', { photo })],
      ['lights on', opt('fire', {}), 'is-lit'],
      ['mud 1', opt('tow', { mud: 1 })],
      ['photo badge', opt('tow', { photo })],
      ['photo badge', opt('dump', { photo, load: 'dirt' })],
      ['asleep', opt('tow', { shiny: true }), 'is-asleep'],
    ],
    4,
    170,
    128,
    118,
  );
  return f;
}

function viewUnicornOpts(): Box {
  const f = newField();
  f.style.background = palette.paper;
  const photo = swatch('#eadcfb', '#ffd4b0');
  const opt = (k: UnicornLook, o: UnicornOpts): string => unicornSvg(k, o);
  const cells: Array<[string, string, string?]> = [
    ...MANES.map((m, i): [string, string] => [`mane ${m}`, opt(LOOKS[i % 3] as UnicornLook, { decor: decorOf({ mane: m }) })]),
    ...CROWNS.map((c, i): [string, string] => [`crown ${c}`, opt(LOOKS[i % 3] as UnicornLook, { decor: decorOf({ crown: c }) })]),
    ...STICKERS.map((s, i): [string, string] => [`sticker ${s}`, opt(LOOKS[i % 3] as UnicornLook, { decor: decorOf({ sticker: s }) })]),
    ['no crown', opt('blossom', { noCrown: true })],
    ['photo badge', opt('starlight', { photo })],
    ['asleep, all decor', opt('sunny', { decor: { mane: 'rainbow', crown: 'flowers', sticker: 'moon' } }), 'is-asleep'],
  ];
  grid(f, cells, 5, 136, 128, 112);
  return f;
}

interface BoardViewOpts {
  place: PlaceId;
  start: 'school' | 'park';
  mirrored: boolean;
  f: number;
  keeps: boolean;
  zones: boolean;
  decor: boolean;
}

function viewBoard(o: BoardViewOpts): Box {
  const f = newField();
  const pos = Math.round(o.f * SPACES);
  const tod = timeOfDay(o.f);
  fill(f, boardSvg(o));
  fill(f, todLayerSvg('golden', o.place), tod.golden);
  fill(f, todLayerSvg('dusk', o.place), tod.dusk);
  fill(f, boardLightsSvg(o), tod.lights);
  for (let i = 0; i < SPACES; i += 1) {
    const p = spacePoint(i, SPACES, placeOf(o.place).road);
    put(f, padSvg(), PAD.w, PAD.h, p.x, p.y, p.scale, 0.5, 0.5, i <= pos ? 'is-lit' : '');
  }
  if (o.decor) {
    const fh = spacePoint(6, SPACES, placeOf(o.place).road);
    put(f, madeHillSvg({ form: 'round', toppers: ['flag', 'tree', 'windmill'] }), FLAG_HILL.w, FLAG_HILL.h, fh.x + 20, fh.y + 44, fh.scale);
    const rb = spacePoint(16, SPACES, placeOf(o.place).road);
    put(f, rainbowSvg([paint.red, paint.orange, paint.yellow, paint.green, paint.blue, paint.purple] as string[]), RAINBOW.w, RAINBOW.h, rb.x, rb.y + 14, rb.scale * 0.8);
  }
  if (o.keeps) {
    for (const kind of KINDS) {
      for (const slot of KEEPSAKE_SLOTS.board[kind]) put(f, keepsakeSvg(kind), 60, 60, slot.x, slot.y, slot.scale);
    }
  }
  STAR_SPACES.forEach((space, i) => {
    if (space <= pos && space !== pos) return;
    const p = spacePoint(space, SPACES, placeOf(o.place).road);
    put(f, starStopSvg(OWNERS[i] as Who), STAR_STOP.w, STAR_STOP.h, p.x, p.y + 2 * p.scale, p.scale);
  });
  // The convoy: leader on `pos`, follower one space behind. The truck leads on even positions.
  const lead = spacePoint(pos, SPACES, placeOf(o.place).road);
  const follow = spacePoint(pos - 1, SPACES, placeOf(o.place).road);
  const truckLeads = pos % 2 === 0;
  const late = o.f >= 0.7;
  const truck = truckSvg(oneOf('ride2', TRUCKS, 'dump'), { load: 'dirt' });
  const uni = unicornSvg(oneOf('ride1', LOOKS, 'blossom'));
  const a = truckLeads ? lead : follow;
  const b = truckLeads ? follow : lead;
  const order: Array<[string, typeof a, string]> = [
    [truck, a, late ? 'is-lit' : ''],
    [uni, b, ''],
  ];
  order.sort((m, k) => m[1].y - k[1].y);
  for (const [markup, p, cls] of order) putChar(f, markup, p.x, p.y, TOKEN.w * p.scale, cls, p.dir < 0);
  if (o.zones) zones(f, [...HUD_ZONES, [ZONES.start, '#d98aa0'], [ZONES.house, '#d98aa0'], [ZONES.yard, '#6fbf8c']]);
  return f;
}

interface ArrivalViewOpts {
  step: number;
  mirrored: boolean;
  lights: boolean;
  keeps: boolean;
  zones: boolean;
}

/**
 * The arrival scene with every sprite at its anchor.
 * step 0: both wait outside. 1: truck parked. 2: door down, blanket on, truck asleep.
 * 3: unicorn in the stable. 4: crown on its hook. 5: stars over the roof, lights on, both asleep.
 */
function viewArrival(o: ArrivalViewOpts): Box {
  const f = newField();
  const mx = (x: number): number => mirrorX(x, o.mirrored);
  const crown = q.get('crown') ? oneOf('crown', CROWNS, 'gold') : null;
  fill(f, arrivalSvg(o));
  fill(f, arrivalLightsSvg(o), o.lights ? 1 : 0);
  const front: HTMLDivElement[] = [];
  if (o.keeps) {
    for (const kind of KINDS) {
      for (const slot of KEEPSAKE_SLOTS.arrival[kind]) {
        const s = put(f, keepsakeSvg(kind), 60, 60, mx(slot.x), slot.y, slot.scale);
        if (slot.y > ARRIVAL.groundY) front.push(s);
      }
    }
  }
  const t = o.step >= 1 ? ARRIVAL.truck.parked : ARRIVAL.truck.from;
  putChar(f, truckSvg(oneOf('ride2', TRUCKS, 'dump')), mx(t.x), t.y, CHAR.w * ARRIVAL.truck.scale, o.step >= 2 ? 'is-asleep' : o.step === 0 ? 'is-lit' : '', !o.mirrored);
  // The door slides inside a window the size of the opening.
  const g = ARRIVAL.garage;
  const win = el('div', { class: 'art-garage' });
  win.style.left = U(o.mirrored ? FIELD.w - g.x - g.w : g.x);
  win.style.top = U(g.y);
  win.style.width = U(g.w);
  win.style.height = U(g.h);
  const door = el('div', { class: 'art-door' });
  door.style.width = U(GARAGE_DOOR.w);
  door.style.height = U(GARAGE_DOOR.h);
  door.innerHTML = garageDoorSvg();
  door.style.transform = `translateY(${U(-2 * g.h + (o.step >= 2 ? ARRIVAL.doorDrop : q.has('door') ? Number(q.get('door')) : 0))})`;
  win.append(door);
  f.append(win);
  if (o.step >= 2) put(f, blanketSvg(), BLANKET.w, BLANKET.h, mx(ARRIVAL.blanket.to.x), ARRIVAL.blanket.to.y, 1, 0.5, 0.5);
  const u = o.step >= 3 ? ARRIVAL.unicorn.stable : ARRIVAL.unicorn.from;
  const look = oneOf('ride1', LOOKS, 'blossom');
  putChar(
    f,
    unicornSvg(look, { decor: decorOf({ crown }), noCrown: o.step >= 4 }),
    mx(u.x),
    u.y,
    CHAR.w * ARRIVAL.unicorn.scale,
    o.step >= 5 ? 'is-asleep' : '',
    o.mirrored,
  );
  if (o.step >= 4) put(f, crownSvg(crown ?? 'default', look), CROWN.w, CROWN.h, mx(ARRIVAL.crownHook.x), ARRIVAL.crownHook.y, 0.62 * ARRIVAL.unicorn.scale, 0.5, 0.5);
  for (const s of front) f.append(s);
  if (o.step >= 5) {
    const pts = roofStars(6).map((p) => ({ x: mx(p.x), y: p.y })).sort((m, k) => m.x - k.x);
    pts.forEach((p, i) => put(f, starSvg(OWNERS[i] as Who, true), 40, 40, p.x, p.y, 0.8, 0.5, 0.5));
  }
  if (o.zones) {
    zones(f, HUD_ZONES);
    const c = el('div', { class: 'art-dot' });
    c.style.transform = at(ARRIVAL.caption.x, ARRIVAL.caption.y);
    f.append(c);
  }
  return f;
}

function viewBits(): Box {
  const f = newField();
  f.style.background = palette.meadowB;
  const who: Who[] = ['p1', 'p2', 'both'];
  label('star stops', 12, 4, f, 'left');
  who.forEach((w, i) => put(f, starStopSvg(w), STAR_STOP.w, STAR_STOP.h, 40 + i * 62, 78, 1.1));
  who.forEach((w, i) => put(f, starStopSvg(w), STAR_STOP.w, STAR_STOP.h, 236 + i * 44, 76, 0.9));
  label('rail stars: empty, won', 12, 86, f, 'left');
  const paper = card(f, 10, 106, 300, 48, 'rgba(255,250,240,0.95)');
  paper.style.borderRadius = U(24);
  who.forEach((w, i) => put(f, starSvg(w, false), 40, 40, 40 + i * 40, 130, 0.7, 0.5, 0.5));
  who.forEach((w, i) => put(f, starSvg(w, true), 40, 40, 180 + i * 40, 130, 0.7, 0.5, 0.5));
  who.forEach((w, i) => put(f, starSvg(w, false), 40, 40, 40 + i * 60, 190, 1.2, 0.5, 0.5));
  who.forEach((w, i) => put(f, starSvg(w, true), 40, 40, 220 + i * 60, 190, 1.2, 0.5, 0.5));
  label('pads: plain, lit (on the road)', 12, 222, f, 'left');
  roadStrip(f, 262);
  [0, 1, 2, 3, 4, 5].forEach((i) => put(f, padSvg(), PAD.w, PAD.h, 40 + i * 46, 262, i % 3 === 0 ? 0.9 : i % 3 === 1 ? 1 : 1.1, 0.5, 0.5, i >= 3 ? 'is-lit' : ''));
  label('crowns: own (three looks), gold, flowers, stars', 330, 4, f, 'left');
  LOOKS.forEach((l, i) => put(f, crownSvg('default', l), CROWN.w, CROWN.h, 356 + i * 52, 60, 1, 0.5, 1));
  CROWNS.forEach((c, i) => put(f, crownSvg(c, 'blossom'), CROWN.w, CROWN.h, 520 + i * 54, 60, 1, 0.5, 1));
  label('rainbow (7, 4 and 1 colours), flag hill', 330, 70, f, 'left');
  put(f, rainbowSvg([paint.red, paint.orange, paint.yellow, paint.green, paint.aqua, paint.blue, paint.purple] as string[]), RAINBOW.w, RAINBOW.h, 396, 160);
  put(f, rainbowSvg([paint.pink, paint.gold, paint.aqua, paint.violet] as string[]), RAINBOW.w, RAINBOW.h, 520, 160);
  put(f, rainbowSvg([paint.pink as string]), RAINBOW.w, RAINBOW.h, 636, 160, 0.8);
  put(f, madeHillSvg({ form: 'round', toppers: ['flag', 'tree', 'windmill'] }), FLAG_HILL.w, FLAG_HILL.h, 370, 232, 1.2);
  label('garage door, blanket', 440, 168, f, 'left');
  put(f, garageDoorSvg(), GARAGE_DOOR.w, GARAGE_DOOR.h, 520, 300, 1);
  put(f, blanketSvg(), BLANKET.w, BLANKET.h, 644, 250, 1.3);
  label('keepsakes (drawn by the pictures lane)', 12, 300, f, 'left');
  KINDS.forEach((k, i) => put(f, keepsakeSvg(k), 60, 60, 44 + i * 66, 384, 1));
  return f;
}

/* ---------- Page ---------- */

const boardOpts = (over: Partial<BoardViewOpts> = {}): BoardViewOpts => ({
  place: oneOf('place', PLACE_IDS, 'valley'),
  start: oneOf('start', ['school', 'park'] as const, 'school'),
  mirrored: flag('mirrored'),
  f: q.has('f') ? Number(q.get('f')) : 0,
  keeps: flag('keeps'),
  zones: flag('zones'),
  decor: flag('decor', true),
  ...over,
});
const arrivalOpts = (over: Partial<ArrivalViewOpts> = {}): ArrivalViewOpts => {
  const step = over.step ?? (q.has('step') ? Number(q.get('step')) : 5);
  return { step, mirrored: flag('mirrored'), lights: flag('lights', step >= 5), keeps: flag('keeps'), zones: flag('zones'), ...over };
};

const VIEWS: Record<string, () => Box> = {
  chars: viewChars,
  char: viewChar,
  tokens: viewTokens,
  'truck-opts': viewTruckOpts,
  'unicorn-opts': viewUnicornOpts,
  board: () => viewBoard(boardOpts()),
  arrival: () => viewArrival(arrivalOpts()),
  bits: viewBits,
};

const CSS = `
.art-field { position: absolute; left: 0; top: 0; width: 69.4rem; height: 39rem; }
.art-label { position: absolute; font-size: 1.3rem; line-height: 1.6; color: ${palette.ink}; white-space: nowrap; opacity: 0.85; z-index: 5; }
.art-card { position: absolute; border-radius: 2rem; }
.art-road { position: absolute; left: -8rem; right: -8rem; height: 3.4rem; background: ${palette.road}; box-shadow: 0 0.44rem 0 ${palette.roadLip}, 0 -0.25rem 0 ${palette.kerb}; }
.art-zone { position: absolute; border: 0.15rem dashed; border-radius: 1rem; z-index: 6; }
.art-dot { position: absolute; left: -0.4rem; top: -0.4rem; width: 0.8rem; height: 0.8rem; border-radius: 50%; background: ${palette.ink}; z-index: 6; }
.art-garage { position: absolute; overflow: hidden; }
.art-door { position: absolute; left: 0; top: 100%; transform-origin: 0 0; }
.art-door > svg { display: block; width: 100%; height: 100%; }
html.art-sheet { font-size: 10px; height: auto; overflow: auto; background: #f4ead8; }
html.art-sheet body { position: static; height: auto; overflow: visible; padding: 24px; touch-action: auto; }
html.art-sheet #app { position: static; overflow: visible; }
.art-sheet h2 { font: 700 18px/1.4 Andika, sans-serif; margin: 28px 0 8px; color: ${palette.ink}; }
.art-sheet h1 { font: 700 26px/1.3 Andika, sans-serif; margin: 0 0 4px; color: ${palette.ink}; }
.art-sheet p { font: 400 15px/1.5 Andika, sans-serif; margin: 0 0 8px; color: ${palette.inkSoft}; }
.art-frame { position: relative; width: 84.5rem; height: 39rem; overflow: hidden; border-radius: 1.6rem; background: ${palette.paper}; margin-bottom: 12px; }
.art-frame > .art-field { left: 7.55rem; }
`;

function sheet(): void {
  document.documentElement.classList.add('art-sheet');
  const app = document.getElementById('app') as HTMLElement;
  const add = (title: string, box: Box): void => {
    const h = el('h2', {}, [title]);
    const frame = el('div', { class: 'art-frame' }, [box]);
    app.append(h, frame);
  };
  app.append(el('h1', {}, ['Road Home: art sheet']), el('p', {}, ['Everything behind src/art. Add ?view=chars, tokens, truck-opts, unicorn-opts, board, arrival or bits to see one view on the real stage.']));
  add('The six characters', viewChars());
  add('Token size and states', viewTokens());
  add('Truck options', viewTruckOpts());
  add('Unicorn options', viewUnicornOpts());
  add('Stars, pads, crowns and small sprites', viewBits());
  for (const start of ['school', 'park'] as const) {
    for (const mirrored of [false, true]) {
      add(`Board: ${start}${mirrored ? ', mirrored' : ''}, start of the trip`, viewBoard(boardOpts({ start, mirrored, f: 0, keeps: mirrored })));
    }
  }
  for (const f of [0.5, 0.85, 1]) add(`Board: time of day at f = ${f}`, viewBoard(boardOpts({ start: 'school', mirrored: false, f })));
  add('Board: zones', viewBoard(boardOpts({ start: 'park', mirrored: false, f: 0.25, zones: true, keeps: true })));
  const names = ['both wait outside', 'truck parked', 'door down, blanket on', 'unicorn in the stable', 'crown on its hook', 'stars over the roof, lights on'];
  names.forEach((name, step) => add(`Arrival step ${step}: ${name}`, viewArrival(arrivalOpts({ step, mirrored: false, lights: step >= 5 }))));
  add('Arrival: mirrored, with keepsakes and zones', viewArrival(arrivalOpts({ step: 5, mirrored: true, lights: true, keeps: true, zones: true })));
}

async function start(): Promise<void> {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const view = q.get('view');
  if (!view || !VIEWS[view]) {
    sheet();
    return;
  }
  await boot();
  const box = (VIEWS[view] as () => Box)();
  stage.field.append(box);
}

void start();
