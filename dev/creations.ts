/**
 * Contact sheet of everything a child can make (development only): every
 * pattern, texture, trim, garment and truck part, on every ride, large and at
 * board size. Open /road-home/dev/creations.html.
 *   ?part=cloth|garments|unicorns|parts|trucks   one section
 */
import '../src/styles/base.css';
import '../src/ui/ui.css';
import { clothSampleSvg, dyeSvg, garmentSvg, swatchSvg, truckPartSvg, truckSvg, unicornSvg } from '../src/art';
import { DYES, fabric, OUTFIT_SLOTS, OUTFIT_STYLES, PATTERNS, piece, TEXTURES, TRIMS, TRUCK_SLOTS, TRUCK_STYLES, randomFabric } from '../src/core/creations';
import { makeRng } from '../src/core/rng';
import type { Outfit, TruckBuild } from '../src/core/types';

const sheet = document.getElementById('sheet') as HTMLElement;
const only = new URLSearchParams(location.search).get('part');
const section = (id: string, title: string, items: Array<[string, string, number, number]>): void => {
  if (only && only !== id) return;
  sheet.insertAdjacentHTML('beforeend', `<h2>${title}</h2><div class="row">${items.map(([label, svg, w, h]) => `<figure><div style="width:${w}px;height:${h}px">${svg}</div>${label}</figure>`).join('')}</div>`);
};
const rng = makeRng(5);

section('cloth', 'Dyes', DYES.map((c) => [c, dyeSvg(c), 60, 60]));
section('cloth', 'Patterns', PATTERNS.map((p, i) => [p, swatchSvg(fabric(DYES[i % 8], { pattern: p })), 84, 84]));
section('cloth', 'Textures (plain, then with stars)', [
  ...TEXTURES.map((t): [string, string, number, number] => [t, clothSampleSvg(fabric('purple', { texture: t })), 84, 84]),
  ...TEXTURES.map((t): [string, string, number, number] => [t, clothSampleSvg(fabric('aqua', { texture: t, pattern: 'stars' })), 84, 84]),
]);
section('cloth', 'Trims', TRIMS.map((t) => [t, garmentSvg('cape', piece('blanket', fabric('blue'), { kind: t, color: 'yellow' })), 110, 92]));

section('garments', 'Garments', OUTFIT_SLOTS.flatMap((s) => OUTFIT_STYLES[s].map((st, i): [string, string, number, number] => [`${s}: ${st}`, garmentSvg(s, piece(st, fabric(DYES[(i * 3) % 8], { pattern: PATTERNS[(i * 2 + 1) % 10] }), { kind: TRIMS[(i % 5) + 1], color: 'yellow' })), 110, 84])));

const looks: Outfit[] = [0, 1, 2, 3, 4, 5].map((i) => ({
  cape: piece(OUTFIT_STYLES.cape[i % 3], randomFabric(rng), { kind: TRIMS[i % 6], color: 'yellow' }),
  saddle: i % 2 ? piece(OUTFIT_STYLES.saddle[(i >> 1) % 2], randomFabric(rng), { kind: TRIMS[(i + 2) % 6], color: 'white' }) : null,
  boots: piece(OUTFIT_STYLES.boots[i % 2], randomFabric(rng), { kind: TRIMS[(i + 1) % 6], color: 'pink' }),
  neck: i % 3 ? piece(OUTFIT_STYLES.neck[i % 2], randomFabric(rng)) : null,
  hat: piece(OUTFIT_STYLES.hat[i % 5], randomFabric(rng), { kind: TRIMS[(i + 3) % 6], color: 'white' }),
}));
const KIND = ['blossom', 'starlight', 'sunny'] as const;
section('unicorns', 'Outfits, large', looks.map((o, i) => [KIND[i % 3], unicornSvg(KIND[i % 3], { outfit: o }), 250, 208]));
section('unicorns', 'At board size', looks.map((o, i) => ['', unicornSvg(KIND[i % 3], { outfit: o }), 62, 52]));
section('unicorns', 'Hats alone, with a sticker', [
  ...OUTFIT_STYLES.hat.map((h, i): [string, string, number, number] => [h, unicornSvg(KIND[i % 3], { outfit: { hat: piece(h, fabric(DYES[i + 2], { pattern: PATTERNS[i + 1] })) } }), 150, 125]),
  ['sticker', unicornSvg('blossom', { decor: { mane: 'aqua', crown: null, sticker: 'heart' }, outfit: { cape: piece('blanket', fabric('yellow')) } }), 150, 125],
]);

section('parts', 'Truck parts', TRUCK_SLOTS.flatMap((s) => TRUCK_STYLES[s].map((st, i): [string, string, number, number] => [`${s}: ${st}`, truckPartSvg(s, piece(st, fabric(DYES[(i * 2) % 8], { pattern: s === 'flag' || s === 'stripe' ? PATTERNS[i + 1] : 'plain' }))), 84, s === 'stripe' ? 34 : 84])));
const TK = ['dump', 'fire', 'tow'] as const;
const builds: TruckBuild[] = [0, 1, 2, 3, 4, 5].map((i) => ({
  body: i > 2 ? piece('paint', fabric(DYES[(i * 2) % 8], { pattern: i === 5 ? 'dots' : 'plain' })) : null,
  stripe: piece(TRUCK_STYLES.stripe[i % 5], fabric(DYES[(i + 5) % 9])),
  wheels: piece(TRUCK_STYLES.wheels[i % 4], fabric(DYES[(i + 3) % 8])),
  bumper: piece(TRUCK_STYLES.bumper[i % 3], fabric(DYES[(i * 3 + 1) % 8])),
  light: piece(TRUCK_STYLES.light[i % 3], fabric(DYES[(i + 1) % 8])),
  horn: piece(TRUCK_STYLES.horn[i % 3], fabric('gold')),
  flag: piece(TRUCK_STYLES.flag[i % 3], randomFabric(rng)),
}));
section('trucks', 'Builds, large', builds.map((b, i) => [TK[i % 3], truckSvg(TK[i % 3], { build: b }), 250, 208]));
section('trucks', 'At board size', builds.map((b, i) => ['', truckSvg(TK[i % 3], { build: b }), 62, 52]));
section('trucks', 'Not touched yet', TK.map((k) => [k, truckSvg(k), 150, 125]));
document.documentElement.dataset.ready = 'true';
