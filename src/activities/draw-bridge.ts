/** What can hang over the finished bridge. Pure SVG, for the stop and for the pond on the board. */
import { DYE, dyeDeep, palette } from '../art';
import { circle, ellipse, rect, soft, stroke, svg } from '../art/toy';

export type BridgeTop = 'flags' | 'lanterns' | 'flowers';
export const BRIDGE_TOPS: readonly BridgeTop[] = ['flags', 'lanterns', 'flowers'];

/** What hangs over the bridge, on a line from post to post: viewBox 0 0 240 60, the posts' feet at the bottom corners. */
export function bridgeTopSvg(top: BridgeTop): string {
  const at = (i: number): [number, number] => {
    const x = 34 + i * 34.4;
    return [x, 12 + 15 * (1 - ((x - 120) / 114) ** 2)];
  };
  const post = (x: number): string => rect(x - 4, 6, 8, 54, 4, palette.woodShade) + rect(x - 4, 6, 4, 54, 2, palette.wood) + circle(x, 7, 6, DYE.gold);
  const colours = ['pink', 'yellow', 'aqua', 'purple', 'orange', 'green'] as const;
  const item = (i: number): string => {
    const [x, y] = at(i);
    const c = colours[i % colours.length];
    if (top === 'flags') return soft(`M${x - 9} ${y}H${x + 9}L${x} ${y + 21}Z`, dyeDeep(c), 3, { transform: 'translate(0 1.4)' }) + soft(`M${x - 9} ${y}H${x + 9}L${x} ${y + 21}Z`, DYE[c], 3);
    if (top === 'lanterns') return rect(x - 1.5, y - 2, 3, 7, 1.5, palette.slate) + ellipse(x, y + 15, 11, 11.5, dyeDeep(c)) + ellipse(x, y + 14, 11, 11, DYE[c]) + ellipse(x, y + 14, 6, 8, '#fffbe2', { opacity: 0.75 });
    return [0, 72, 144, 216, 288].map((a) => circle(x + 6.4 * Math.sin((a * Math.PI) / 180), y + 6 - 6.4 * Math.cos((a * Math.PI) / 180), 5.4, DYE[c])).join('') + circle(x, y + 6, 4.6, DYE.gold);
  };
  const line = stroke('M6 12Q120 42 234 12', top === 'flowers' ? palette.leafShade : '#cdbff0', top === 'flowers' ? 5 : 3);
  return svg('0 0 240 60', post(6) + post(234) + line + [0, 1, 2, 3, 4, 5].map(item).join(''));
}

/** The same, close up, for a tile or a step picture: two of what hangs there. */
export const bridgeTopIcon = (top: BridgeTop): string =>
  svg('0 0 68 60', bridgeTopSvg(top).replace('viewBox="0 0 240 60"', 'x="0" y="6" width="68" height="50" viewBox="86 10 68 50" style="overflow:hidden"'));
