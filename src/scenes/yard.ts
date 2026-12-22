/**
 * What the stops leave behind, for the board, the title and home: things from
 * the workbench, the hill, the wooden toy, the bridge and a dressed friend.
 * Pure: saved home pieces in, drawings out. Each lane saves its pieces under
 * ids of its own; an unknown or missing piece is simply not drawn.
 *
 *   bench.<thing>              style: the thing            (workbench)
 *   hill, hill.1 .. hill.3     style: the form, a topper   (dump-it)
 *   toy                        style: the vehicle          (fix-truck)
 *   bridge.1 .. .3, bridge.top style: plank, the decoration (word-bridge)
 */
import { cloth, dyeDeep, friendSvg, palette } from '../art';
import { path, rect, shadow, svg } from '../art/toy';
import { BENCH_THINGS } from '../activities/bench-plan';
import { BRIDGE_TOPS, bridgeTopSvg, type BridgeTop } from '../activities/draw-bridge';
import { benchThingSvg, THING_BOX } from '../activities/draw-bench';
import { HILL_PLACES, hillSvg, topperSvg, toyColors, toySvg } from '../activities/draw-two';
import { HILL_FORMS, TOPPERS, TOY, VEHICLE_IDS, type HillForm, type Topper, type VehicleId } from '../activities/plan-two';
import type { Creations, Fabric, FriendId, HomePiece } from '../core/types';

const find = (pieces: readonly HomePiece[], id: string): HomePiece | undefined => pieces.find((p) => p.id === id);
const inside = (markup: string, x: number, y: number, w: number, h: number): string => markup.replace('<svg', `<svg x="${x}" y="${y}" width="${w}" height="${h}" overflow="visible"`);

/* ---------- From the workbench ---------- */

export interface Thing {
  key: string;
  svg: string;
}
export const THING_SIZE = THING_BOX;
/** The last few things built at the bench, the newest first. */
export function benchThings(pieces: readonly HomePiece[], most = 3): Thing[] {
  return pieces
    .filter((p) => p.id.startsWith('bench.') && (BENCH_THINGS as readonly string[]).includes(p.style))
    .slice(-most)
    .reverse()
    .map((p) => ({ key: p.style, svg: benchThingSvg(p.style, p.fabric, p.trim.color) }));
}

/* ---------- The hill ---------- */

export interface Hill {
  form: HillForm;
  toppers: Topper[];
}
export function hillOf(pieces: readonly HomePiece[]): Hill | null {
  const form = HILL_FORMS.find((f) => f === find(pieces, 'hill')?.style);
  if (!form) return null;
  const toppers = [1, 2, 3].flatMap((i) => TOPPERS.find((t) => t === find(pieces, `hill.${i}`)?.style) ?? []);
  return { form, toppers };
}
/** The order the toppers go up in: the very top first, then beside it. */
export const TOPPER_ORDER = [1, 0, 2] as const;
/** The hill just as it was made, standing on its bottom edge. */
export const HILL_BOX = { w: 200, h: 176 } as const;
export function madeHillSvg(h: Hill): string {
  const size = 58;
  const tops = h.toppers.map((t, i) => {
    const [x, y] = HILL_PLACES[h.form][TOPPER_ORDER[i]];
    return inside(topperSvg(t), x - size / 2, y + 4 - (size * 56) / 60, size, size);
  });
  return svg(`0 -50 ${HILL_BOX.w} ${HILL_BOX.h}`, inside(hillSvg(h.form), 0, 0, 200, 130) + tops.join(''), { className: 'rh-flag-hill' });
}

/* ---------- The wooden toy ---------- */

export const TOY_SIZE = { w: TOY.w, h: TOY.h } as const;
export function toyOf(pieces: readonly HomePiece[]): string | null {
  const p = find(pieces, 'toy');
  const id: VehicleId | undefined = VEHICLE_IDS.find((v) => v === p?.style);
  return p && id ? toySvg(id, { colors: toyColors([p.fabric.color, p.fabric.accent, p.trim.color]), missing: new Set(), nailed: true }) : null;
}

/* ---------- The bridge ---------- */

export interface MadeBridge {
  planks: Fabric[];
  top: BridgeTop | null;
}
export function bridgeOf(pieces: readonly HomePiece[]): MadeBridge | null {
  const planks = [1, 2, 3].flatMap((i) => find(pieces, `bridge.${i}`)?.fabric ?? []);
  if (planks.length < 3) return null;
  return { planks, top: BRIDGE_TOPS.find((t) => t === find(pieces, 'bridge.top')?.style) ?? null };
}
/** The whole bridge, small, for the pond on the board: viewBox 0 0 260 110, standing on y = 104. */
export const BRIDGE_BOX = { w: 260, h: 110 } as const;
export function madeBridgeSvg(b: MadeBridge): string {
  const y = [66, 58, 66];
  const tilt = [-7, 0, 7];
  const planks = b.planks
    .map((f, i) => {
      const x = 24 + i * 72;
      return `<g transform="rotate(${tilt[i]} ${x + 34} ${y[i] + 13})">${rect(x, y[i] + 5, 68, 24, 8, dyeDeep(f.color))}${cloth((fill) => rect(x, y[i], 68, 24, 8, fill), f, { scale: 1.6 })}${rect(x + 8, y[i] + 3, 52, 3.6, 1.8, '#ffffff', { opacity: 0.45 })}</g>`;
    })
    .join('');
  const legs = [30, 230].map((x) => rect(x - 7, 80, 14, 22, 5, palette.woodShade)).join('');
  return svg(
    `0 0 ${BRIDGE_BOX.w} ${BRIDGE_BOX.h}`,
    shadow(130, 104, 116, 5, 0.13) + legs + path('M24 100Q130 62 236 100L236 90Q130 50 24 90Z', palette.woodShade, { opacity: 0.55 }) + planks + (b.top ? inside(bridgeTopSvg(b.top), 10, 14, 240, 60) : ''),
  );
}

/* ---------- A dressed friend ---------- */

/** The friend who was dressed last, in what was made for them. */
export function lastFriend(c: Creations): { id: FriendId; svg: string } | null {
  const id = (Object.keys(c.wardrobe.friends) as FriendId[]).pop();
  const look = id ? c.wardrobe.friends[id] : undefined;
  return id && look ? { id, svg: friendSvg(id, look) } : null;
}
