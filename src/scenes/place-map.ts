/**
 * "Where shall we go?" A picture map with the five places, three across the
 * top and two below. The one left out longest glows, so one tap is enough. A
 * place that is not open yet is a soft cloud: nothing says closed, and one
 * day the clouds are gone (`cloudsDrift`, at the end of a trip).
 *
 * Presentational: it reports the tap and never changes any state.
 */
import './place-map.css';
import { placePictureSvg } from '../art';
import { circle, ellipse, rect, sparkle, svg } from '../art/toy';
import { audio } from '../audio';
import { line } from '../content/lines';
import { animate, EASE, motion } from '../core/anim';
import { el, U } from '../core/dom';
import { onTap } from '../core/input';
import { stage } from '../core/stage';
import type { Scope } from '../core/time';
import { PLACE_IDS, type PlaceId } from '../core/types';
import { popIn, popOut, press, wobble } from '../ui/fx';
import { isOpen, placeOf } from '../world/places';
import { place as put, type Box } from './flow-tile';

export interface PlaceMap {
  /** Field points for the demo hand, the offered place first. */
  points(): Array<{ x: number; y: number }>;
  close(): void;
}

const PIC = { w: 168, h: 112 } as const;
const ROWS = [124, 254] as const;
/** The sheet the pictures lie on. */
const SHEET: Box = { x: 14, y: 110, w: 666, h: 268 };
/** Where each place lies; the way back to the three pictures stands between the lower two. */
export const MAP_SPOTS: Readonly<Record<PlaceId, { x: number; y: number }>> = {
  farm: { x: 66, y: ROWS[0] },
  valley: { x: 263, y: ROWS[0] },
  seaside: { x: 460, y: ROWS[0] },
  snow: { x: 66, y: ROWS[1] },
  city: { x: 460, y: ROWS[1] },
};
export const MAP_BACK: Box = { x: 266, y: 272, w: 162, h: 88 };

/** The land under the pictures: paper, a few soft hills and a dotted way from one place to the next. */
function sheetSvg(): string {
  const dots = (x1: number, y1: number, x2: number, y2: number): string => {
    const count = Math.round(Math.hypot(x2 - x1, y2 - y1) / 11);
    return Array.from({ length: count + 1 }, (_, i) => circle(x1 + ((x2 - x1) * i) / count, y1 + ((y2 - y1) * i) / count, 2.6, '#cdbbe6')).join('');
  };
  return svg(
    `0 0 ${SHEET.w} ${SHEET.h}`,
    rect(0, 5, SHEET.w, SHEET.h - 5, 30, '#dccfb4') +
      rect(0, 0, SHEET.w, SHEET.h - 5, 30, '#fdf6e6') +
      ellipse(118, 136, 150, 40, '#e4f1d0') +
      ellipse(560, 140, 130, 38, '#dcf0f5') +
      ellipse(333, 134, 120, 34, '#ecf4d8') +
      ellipse(136, 230, 118, 26, '#e6eefb') +
      ellipse(530, 230, 118, 26, '#eee7f7') +
      dots(224, 72, 246, 72) + dots(421, 72, 443, 72) + dots(136, 128, 136, 142) + dots(530, 128, 530, 142),
  );
}

/** A bank of cloud that covers a picture. */
function cloudBankSvg(): string {
  const puffs = [[44, 42, 32], [86, 38, 34], [36, 76, 30], [76, 80, 34], [106, 68, 30]] as const;
  const under = puffs.map(([x, y, r]) => circle(x, y + 4, r, '#dbe6f4')).join('');
  const over = puffs.map(([x, y, r]) => circle(x, y, r, '#f7faff')).join('') + circle(60, 34, 14, '#ffffff') + circle(34, 66, 11, '#ffffff');
  const other = (body: string): string => `<g transform="translate(180 0) scale(-1 1)">${body}</g>`;
  return svg('0 0 180 120', under + other(under) + over + other(over));
}
/** One loose cloud of the bank, 100 x 70. */
const looseCloudSvg = (): string =>
  svg(
    '0 0 100 70',
    [[26, 42, 22], [50, 30, 26], [76, 42, 21], [50, 48, 20]].map(([x, y, r]) => circle(x as number, (y as number) + 4, r as number, '#dbe6f4')).join('') +
      [[26, 42, 22], [50, 30, 26], [76, 42, 21], [50, 48, 20]].map(([x, y, r]) => circle(x as number, y as number, r as number, '#f7faff')).join('') +
      circle(42, 24, 11, '#ffffff'),
  );

/** The picture of a place in its paper frame, `w` units wide. */
export function placePicture(id: PlaceId, w: number): HTMLElement {
  const node = el('span', { class: 'rh-place', 'data-place': id });
  node.style.width = U(w);
  node.style.height = U((w * PIC.h) / PIC.w);
  node.innerHTML = placePictureSvg(id);
  return node;
}

export function openPlaceMap(scope: Scope, opts: { offered: PlaceId; tripsCompleted: number; onPick(place: PlaceId): void }): PlaceMap {
  const root = el('div', { class: 'rh-map', 'data-scene': 'map' });
  const sheet = el('div', { class: 'rh-map__sheet' });
  put(sheet, SHEET);
  sheet.innerHTML = sheetSvg();
  root.append(sheet);

  let open = true;
  const nodes: HTMLElement[] = [sheet];
  for (const id of PLACE_IDS) {
    const box: Box = { ...MAP_SPOTS[id], w: PIC.w, h: PIC.h };
    if (isOpen(id, opts.tripsCompleted)) {
      const node = el('button', { class: 'rh-map__place', type: 'button', 'data-tap': 'place', 'data-place': id, 'aria-label': line(placeOf(id).lineId) }, [placePicture(id, PIC.w)]);
      if (id === opts.offered) node.classList.add('rh-glow');
      put(node, box);
      onTap(
        node,
        () => {
          if (!open) return;
          audio.sfx('places.go');
          void audio.say(placeOf(id).lineId);
          void press(node, scope);
          opts.onPick(id);
        },
        scope,
      );
      nodes.push(node);
    } else {
      // Only clouds. They bob when they are touched, and that is all there is to them.
      const node = el('button', { class: 'rh-map__cloud', type: 'button', 'data-tap': 'cloud', 'aria-hidden': 'true', tabindex: '-1' });
      node.innerHTML = cloudBankSvg();
      put(node, box);
      onTap(node, () => void wobble(node, scope), scope);
      nodes.push(node);
    }
  }
  root.append(...nodes);
  stage.field.append(root);
  scope.add(() => root.remove());
  for (const node of nodes) void popIn(node, scope);

  return {
    points() {
      const rest = PLACE_IDS.filter((id) => id !== opts.offered && isOpen(id, opts.tripsCompleted));
      return [opts.offered, ...rest].map((id) => ({ x: MAP_SPOTS[id].x + PIC.w * 0.5, y: MAP_SPOTS[id].y + PIC.h * 0.62 }));
    },
    close() {
      if (!open) return;
      open = false;
      root.classList.add('is-leaving');
      void popOut(root, scope).then(() => root.remove());
    },
  };
}

const DRIFT_MS = 2600;
const DRIFT_STEP_MS = 160;
/** The clouds over a new place, in units of its picture (300 x 200): middle, width, and how far each drifts. Far ones first. */
const LOOSE = [
  { x: 150, y: 40, w: 200, dx: -150, dy: -34 },
  { x: 250, y: 52, w: 194, dx: 190, dy: -16 },
  { x: 50, y: 56, w: 194, dx: -200, dy: -6 },
  { x: 172, y: 110, w: 190, dx: 210, dy: 6 },
  { x: 252, y: 150, w: 170, dx: 170, dy: 18 },
  { x: 54, y: 154, w: 180, dx: -180, dy: 14 },
  { x: 142, y: 164, w: 180, dx: -230, dy: 20 },
] as const;
/** Where a few sparkles show once the sky is clear. */
const SPARKLES = [[-6, 30], [40, -10], [262, -12], [308, 44], [304, 168], [-8, 150]] as const;

/**
 * One place, large, under clouds that slowly drift apart, the near ones
 * first; it stays for a moment and goes. Settles when it has gone.
 */
export async function cloudsDrift(scope: Scope, id: PlaceId): Promise<void> {
  const w = 300;
  const h = (w * PIC.h) / PIC.w;
  const root = el('div', { class: 'rh-map rh-map--opens', 'data-scene': 'opens' });
  const picture = placePicture(id, w);
  const frame = el('div', { class: 'rh-map__opens' }, [picture]);
  put(frame, { x: (694 - w) / 2, y: 78, w, h });
  const clouds = LOOSE.map((c) => {
    const node = el('div', { class: 'rh-map__loose' });
    put(node, { x: c.x - c.w / 2, y: c.y - c.w * 0.35, w: c.w, h: c.w * 0.7 });
    node.innerHTML = looseCloudSvg();
    frame.append(node);
    return { ...c, node };
  });
  const sparkles = SPARKLES.map(([x, y], i) => {
    const size = i % 2 ? 26 : 34;
    const node = el('div', { class: 'rh-map__sparkle' });
    put(node, { x: x - size / 2, y: y - size / 2, w: size, h: size });
    node.innerHTML = svg('0 0 24 24', sparkle(12, 12, 11, i % 2 ? '#ffffff' : '#ffd166'));
    frame.append(node);
    return node;
  });
  root.append(frame);
  stage.field.append(root);
  scope.add(() => root.remove());
  await popIn(frame, scope, 600);
  await scope.wait(500);
  audio.sfx('places.clouds');
  const still = motion.reduced;
  await Promise.all(
    clouds.map(async ({ node, dx, dy }, i) => {
      if (!still) await scope.wait((clouds.length - 1 - i) * DRIFT_STEP_MS);
      const away = `translate(${U(dx)}, ${U(dy)})`;
      const near = `translate(${U(dx * 0.55)}, ${U(dy * 0.55)})`;
      await animate(
        node,
        still
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [
              { transform: 'translate(0, 0)', opacity: 1 },
              { transform: near, opacity: 1, offset: 0.55 },
              { transform: away, opacity: 0 },
            ],
        { duration: still ? 600 : DRIFT_MS, easing: EASE },
        scope,
      );
    }),
  );
  sparkles.forEach((node, i) => {
    void animate(
      node,
      still ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'scale(0.3)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.5 }, { transform: 'scale(0.8)', opacity: 0 }],
      { duration: 1200, delay: still ? 0 : i * 130, easing: EASE },
      scope,
    );
  });
  await scope.wait(2000);
  await popOut(frame, scope, 500);
  root.remove();
}
