/**
 * The storybook friends who visit the outfit studio: four paper-doll children
 * in the soft toy look, each with a skin tone, a hair style and a way about
 * them of their own. `friendSvg(id, look)` draws one in whatever was made.
 *
 * One box for all of them: viewBox "0 -14 200 264", facing the front, standing
 * on y = 242 (the 14 above are for crowns and bows). A gown is three pieces (bodice, sleeves, skirt), each with its
 * own cloth and trim; `head` is what the hair wears.
 */
import { fabric, GOWNS, piece, type Gown } from '../core/creations';
import type { Fabric, FriendId, FriendLook, Piece, Trim } from '../core/types';
import { cloth, DYE, dyeDeep, dyeLight, trimAlong } from './fabrics';
import { palette } from './palette';
import { at, circle, ellipse, flipAbout, group, path, shadow, soft, sparkle, starPath, stroke, svg } from './toy';

export const FRIEND = { w: 200, h: 264, top: -14, groundY: 242 } as const;

interface Friend {
  skin: string;
  skinDeep: string;
  cheek: string;
  hair: string;
  hairLight: string;
  hairDeep: string;
  shoe: string;
  /** The plain clothes they arrive in. */
  base: Gown;
}
const FRIENDS: Record<FriendId, Friend> = {
  royal: { skin: '#9c6647', skinDeep: '#7f4f38', cheek: '#c9705f', hair: '#4f3a4c', hairLight: '#6d5268', hairDeep: '#3f2e40', shoe: '#f7c04a', base: 'ball' },
  garden: { skin: '#fbdcc4', skinDeep: '#efbfa2', cheek: '#f79a94', hair: '#ee9560', hairLight: '#f9b684', hairDeep: '#d67a48', shoe: '#8fd3a0', base: 'tiers' },
  moon: { skin: '#eec096', skinDeep: '#d9a274', cheek: '#ee8f80', hair: '#46446a', hairLight: '#65638f', hairDeep: '#383658', shoe: '#b99aee', base: 'twirl' },
  sea: { skin: '#c98f66', skinDeep: '#ad744e', cheek: '#df7f6a', hair: '#6b4638', hairLight: '#8a6050', hairDeep: '#55372d', shoe: '#6fb4ee', base: 'explorer' },
};

type Pts = Array<[number, number]>;
const both = (body: string): string => body + flipAbout(100, body);

/* ---------- The gown ---------- */

/** Pattern size on the friends' big clothes. */
const SCALE = 2.1;
const cover = (d: string, f: Fabric, scale = SCALE): string => cloth((fill) => path(d, fill), f, { scale });
/** One piece of cloth with its toy lip below. */
const patch = (d: string, f: Fabric, lip = 3, scale = SCALE): string => path(d, dyeDeep(f.color), { transform: `translate(0 ${lip})` }) + cover(d, f, scale);

const SKIRTS: Record<Gown, (p: Piece) => string> = {
  ball(p) {
    const d = 'M80 124C52 134 24 178 14 224Q22 236 34 230Q46 242 60 233Q74 245 88 235Q100 246 112 235Q126 245 140 233Q154 242 166 230Q178 236 186 224C176 178 148 134 120 124Z';
    const deep = dyeDeep(p.fabric.color);
    return (
      patch(d, p.fabric, 4) +
      both(stroke('M88 134C76 160 62 196 58 224', deep, 2.6, { opacity: 0.45 }) + stroke('M80 136C62 156 42 190 34 218', dyeLight(p.fabric.color), 3, { opacity: 0.5 })) +
      trimAlong([[16, 222], [34, 229], [60, 232], [88, 234], [112, 234], [140, 232], [166, 229], [184, 222]], p.trim, 2.1)
    );
  },
  twirl(p) {
    const d = 'M80 124C64 138 44 164 34 192Q48 206 64 196Q80 209 100 198Q120 209 136 196Q152 206 166 192C156 164 136 138 120 124Z';
    const deep = dyeDeep(p.fabric.color);
    return (
      patch(d, p.fabric, 4) +
      both(stroke('M88 134C80 154 70 176 65 194', deep, 2.6, { opacity: 0.45 })) +
      stroke('M100 136V196', deep, 2.6, { opacity: 0.4 }) +
      trimAlong([[37, 192], [64, 196], [82, 200], [100, 198], [118, 200], [136, 196], [163, 192]], p.trim, 2.1)
    );
  },
  tiers(p) {
    const tier = (y: number, top: number, low: number, h: number): string =>
      `M${100 - top} ${y}Q100 ${y - 6} ${100 + top} ${y}L${100 + low} ${y + h}Q${100 + low * 0.75} ${y + h + 11} ${100 + low * 0.5} ${y + h + 2}Q${100 + low * 0.25} ${y + h + 13} 100 ${y + h + 3}Q${100 - low * 0.25} ${y + h + 13} ${100 - low * 0.5} ${y + h + 2}Q${100 - low * 0.75} ${y + h + 11} ${100 - low} ${y + h}Z`;
    const edge = (y: number, low: number): Pts => [[-low, y], [-low * 0.5, y + 4], [0, y + 5], [low * 0.5, y + 4], [low, y]].map(([x, v]) => [100 + x, v]);
    return (
      patch(tier(180, 50, 72, 44), p.fabric, 4) + trimAlong(edge(224, 70), p.trim, 2) +
      patch(tier(150, 36, 58, 36), p.fabric, 4) + trimAlong(edge(186, 56), p.trim, 2) +
      patch(tier(125, 20, 42, 30), p.fabric, 4) + trimAlong(edge(155, 40), p.trim, 1.8)
    );
  },
  explorer(p) {
    // Wide comfy trousers, gathered at the ankle.
    const leg = 'M79 122H101L100 156C104 186 102 210 90 222H62C46 206 62 160 79 122Z';
    return (
      both(patch(leg, p.fabric, 3) + stroke('M80 160C74 182 72 200 74 214', dyeDeep(p.fabric.color), 2.4, { opacity: 0.4 }) + soft('M62 220H91V227H62Z', dyeDeep(p.fabric.color), 4)) +
      both(trimAlong([[61, 222], [76, 225], [91, 222]], p.trim, 1.9))
    );
  },
};

const HANDS: Record<Gown, [number, number]> = { ball: [26, 134], twirl: [24, 130], tiers: [24, 136], explorer: [24, 134] };

function arm(f: Friend, g: Gown): string {
  const [x, y] = HANDS[g];
  return stroke(`M72 90Q52 104 ${x + 4} ${y - 2}`, f.skin, 12) + circle(x, y, 8.6, f.skin) + circle(x + 6, y - 7, 3.8, f.skin);
}

const SLEEVES: Record<Gown, (p: Piece) => string> = {
  ball(p) {
    const d = 'M82 78C70 68 46 72 40 88C34 104 44 118 58 114C68 116 80 106 84 96Z';
    return patch(d, p.fabric) + stroke('M62 82C54 88 50 98 52 108', dyeLight(p.fabric.color), 3, { opacity: 0.6 }) + stroke('M44 108Q50 119 62 115', dyeDeep(p.fabric.color), 5) + trimAlong([[43, 106], [48, 114], [54, 117], [63, 116]], p.trim, 1.5);
  },
  twirl(p) {
    const d = 'M83 78C68 72 48 84 40 104Q48 113 54 107Q61 114 67 107Q74 112 80 104Z';
    return patch(d, p.fabric) + stroke('M70 82Q58 92 54 104', dyeDeep(p.fabric.color), 2.2, { opacity: 0.4 }) + trimAlong([[42, 104], [54, 109], [67, 109], [79, 104]], p.trim, 1.6);
  },
  tiers(p) {
    const d = 'M82 78C64 78 40 98 18 118Q20 134 34 134Q38 146 52 138C62 124 76 112 85 100Z';
    return patch(d, p.fabric) + stroke('M68 86C54 96 40 110 32 124', dyeLight(p.fabric.color), 3, { opacity: 0.5 }) + trimAlong([[19, 120], [26, 130], [35, 135], [43, 140], [52, 137]], p.trim, 1.8);
  },
  explorer(p) {
    const d = 'M82 78C64 78 46 94 29 118L44 132C56 118 72 112 85 102Z';
    return patch(d, p.fabric) + stroke('M29 117L45 132', dyeLight(p.fabric.color), 7) + trimAlong([[31, 116], [38, 124], [46, 131]], p.trim, 1.6);
  },
};

const BODICES: Record<Gown, (p: Piece) => string> = {
  ball(p) {
    const d = 'M78 78Q90 88 100 88Q110 88 122 78L126 94L121 128Q100 136 79 128L74 94Z';
    return patch(d, p.fabric, 2) + stroke('M88 90L85 126M112 90L115 126', dyeDeep(p.fabric.color), 2, { opacity: 0.4 }) + trimAlong([[77, 79], [88, 86], [100, 89], [112, 86], [123, 79]], p.trim, 1.7) + belt(p);
  },
  twirl(p) {
    const d = 'M77 79Q88 76 90 78Q100 94 110 78Q112 76 123 79L125 96L121 128Q100 136 79 128L75 96Z';
    return patch(d, p.fabric, 2) + trimAlong([[88, 78], [94, 86], [100, 89], [106, 86], [112, 78]], p.trim, 1.6) + belt(p);
  },
  tiers(p) {
    const d = 'M80 77Q100 84 120 77L126 96L121 128Q100 136 79 128L74 96Z';
    return patch(d, p.fabric, 2) + trimAlong([[80, 79], [90, 83], [100, 84], [110, 83], [120, 79]], p.trim, 1.7) + belt(p);
  },
  explorer(p) {
    // A long tunic, buttoned down the front.
    const d = 'M80 77Q100 86 120 77L126 96L122 124L134 158Q100 172 66 158L78 124L74 96Z';
    return (
      patch(d, p.fabric, 3) + stroke('M100 84V162', dyeDeep(p.fabric.color), 2.2, { opacity: 0.45 }) +
      [96, 110].map((y) => circle(105, y, 2.8, dyeDeep(p.fabric.color)) + circle(105, y - 0.7, 2.4, p.trim.kind === 'none' ? DYE.gold : DYE[p.trim.color])).join('') +
      trimAlong([[68, 158], [84, 163], [100, 165], [116, 163], [132, 158]], p.trim, 1.7) + belt(p)
    );
  },
};
/** A soft sash with a little knot, so every gown has a waist. */
const belt = (p: Piece): string => {
  const c = p.trim.kind === 'none' ? dyeLight(p.fabric.color) : DYE[p.trim.color];
  const d = p.trim.kind === 'none' ? dyeDeep(p.fabric.color) : dyeDeep(p.trim.color);
  return stroke('M79 126Q100 134 121 126', d, 8) + stroke('M79 125Q100 133 121 125', c, 6) + circle(100, 129.6, 5, d) + circle(100, 128.8, 4, c);
};

/* ---------- Heads ---------- */

const EYE = '#4a4466';
function face(f: Friend, id: FriendId): string {
  const eye = (x: number): string => ellipse(x, 47, 4.3, 5, EYE) + circle(x + 1.5, 45, 1.6, '#ffffff') + circle(x - 1.3, 49.2, 0.8, '#ffffff', { opacity: 0.8 });
  const freckles = id === 'garden' ? [[82, 53], [86, 55.4], [114, 55.4], [118, 53]].map(([x, y]) => circle(x, y, 1, f.skinDeep)).join('') : '';
  return (
    ellipse(80, 55, 5.4, 3.6, f.cheek, { opacity: 0.55 }) + ellipse(120, 55, 5.4, 3.6, f.cheek, { opacity: 0.55 }) + freckles +
    eye(88.6) + eye(111.4) +
    stroke('M84 38.6Q88.6 36 93 38M107 38Q111.4 36 116 38.6', f.hairDeep, 2, { opacity: 0.7 }) +
    stroke('M94 58Q100 63.6 106 58', '#a8504e', 2.6)
  );
}

/** Hair that hangs behind the shoulders. */
function hairBack(f: Friend, id: FriendId): string {
  switch (id) {
    case 'royal':
      // Two big soft puffs.
      return both([[64, 22, 17], [56, 30, 12], [70, 12, 12], [60, 14, 11]].map(([x, y, r]) => circle(x, y + 2, r, f.hairDeep)).join('') + [[64, 22, 16], [56, 30, 11], [70, 12, 11], [60, 14, 10]].map(([x, y, r]) => circle(x, y, r, f.hair)).join('') + circle(59, 16, 6, f.hairLight, { opacity: 0.7 }));
    case 'garden':
      return path('M68 34Q66 8 100 8Q134 8 132 34L134 66Q100 84 66 66Z', f.hairDeep);
    case 'moon':
      return path('M66 40Q62 6 100 6Q138 6 134 40L137 76Q138 84 128 82Q100 90 72 82Q62 84 63 76Z', f.hairDeep) + path('M66 40Q62 6 100 6Q138 6 134 40L136 70Q100 84 64 70Z', f.hair);
    default:
      return [[72, 26, 14], [84, 13, 14], [100, 9, 14], [116, 13, 14], [128, 26, 14], [70, 42, 10], [130, 42, 10]].map(([x, y, r]) => circle(x, y, r, f.hairDeep)).join('');
  }
}
/** Hair over the forehead, and the garden friend's plaits in front of the shoulders. */
function hairFront(f: Friend, id: FriendId): string {
  switch (id) {
    case 'royal':
      return path('M71 42C68 20 82 9 100 9C118 9 132 20 129 42C126 30 116 23 100 23C84 23 74 30 71 42Z', f.hair) + stroke('M84 14Q80 18 77 25M100 11V21M116 14Q120 18 123 25', f.hairLight, 2, { opacity: 0.7 });
    case 'garden': {
      const plait = [[70, 66, 8], [66, 78, 8.6], [64, 91, 8.4], [65, 103, 7.4]].map(([x, y, r]) => circle(x, y + 1.6, r, f.hairDeep) + circle(x, y, r, f.hair) + stroke(`M${x - 4} ${y - 2}Q${x} ${y + 2.4} ${x + 4} ${y - 2}`, f.hairLight, 2)).join('') + path('M60 112Q66 126 70 112Z', f.hairDeep) + stroke('M60 110H70', DYE.aqua, 5);
      return path('M70 46C64 18 80 7 100 7C120 7 136 18 130 46C128 34 118 26 100 20C82 26 72 34 70 46Z', f.hair) + stroke('M100 9V19', f.hairDeep, 2) + stroke('M82 15Q75 22 74 32M118 15Q125 22 126 32', f.hairLight, 2.6, { opacity: 0.8 }) + both(plait);
    }
    case 'moon':
      // A straight fringe.
      return path('M69 40C66 16 80 7 100 7C120 7 134 16 131 40Q122 34 116 36Q108 31 100 35Q92 31 84 36Q78 34 69 40Z', f.hair) + stroke('M79 17Q90 10 104 12', f.hairLight, 4, { opacity: 0.7 }) + both(path('M69 34Q63 52 67 72Q72 74 74 68Q70 52 73 38Z', f.hair));
    default:
      return [[74, 27, 10], [84, 18, 11], [98, 15, 12], [113, 17, 11], [125, 27, 10]].map(([x, y, r]) => circle(x, y, r, f.hair)).join('') + [[82, 14], [97, 10], [112, 13]].map(([x, y]) => stroke(`M${x - 4} ${y + 3}Q${x} ${y - 3} ${x + 5} ${y + 2}`, f.hairLight, 2.4, { opacity: 0.8 })).join('');
  }
}

/** What the hair wears: the trim's kind made into something for the head. */
export function headpieceMarkup(t: Trim): string {
  const c = DYE[t.color];
  const deep = dyeDeep(t.color);
  switch (t.kind) {
    case 'ribbon': {
      const loop = 'M0 0C-7 -14 -24 -14 -24 -3C-24 9 -9 10 0 0Z';
      const half = path(loop, deep, { transform: 'translate(0 2.4)' }) + path(loop, c) + stroke('M-5 -1Q-13 -7 -18 -5', dyeLight(t.color), 2.4, { opacity: 0.8 });
      return at(100, 11, half + `<g transform="scale(-1 1)">${half}</g>` + circle(0, 1, 6, deep) + circle(0, 0, 5.4, c));
    }
    case 'lace':
      // A ring of little flowers.
      return ([[74, 24], [84, 16.4], [95, 12.6], [106, 12.6], [117, 16.4], [127, 24]] as Pts)
        .map(([x, y], i) => at(x, y, [0, 72, 144, 216, 288].map((a) => circle(4 * Math.cos((a * Math.PI) / 180), 4 * Math.sin((a * Math.PI) / 180), 3.3, i % 2 ? '#fffdf6' : c)).join('') + circle(0, 0, 2.6, t.color === 'yellow' || t.color === 'gold' ? '#ef8f7a' : palette.gold)))
        .join('');
    case 'pompoms':
      return (
        stroke('M70 32Q74 9 100 9Q126 9 130 32', deep, 5) + stroke('M70 31Q74 8 100 8Q126 8 130 31', c, 3.6) +
        both(circle(78, 8, 10.4, deep) + circle(78, 6.6, 9.8, c) + circle(74.6, 3, 2.8, '#ffffff', { opacity: 0.75 }))
      );
    case 'stars':
      return stroke('M72 28Q80 13 100 13Q120 13 128 28', dyeDeep('gold'), 3.4) + ([[76, 20, 5.4], [87, 12.6, 6.4], [100, 7, 9], [113, 12.6, 6.4], [124, 20, 5.4]] as Array<[number, number, number]>).map(([x, y, r]) => soft(starPath(x, y + 1.4, r), deep, 2.4) + soft(starPath(x, y, r), c, 2.4)).join('');
    case 'gems': {
      const d = 'M76 24L72 3L86 12L100 -5L114 12L128 3L124 24Q100 16 76 24Z';
      return (
        soft(d, dyeDeep('gold'), 4, { transform: 'translate(0 2.4)' }) + soft(d, DYE.gold, 4) +
        ([[72, 1, 3.6], [100, -7, 4.4], [128, 1, 3.6]] as Array<[number, number, number]>).map(([x, y, r]) => circle(x, y, r, c)).join('') +
        soft('M100 5L106 12L100 18L94 12Z', c, 2) + circle(98.4, 10, 1.6, '#ffffff', { opacity: 0.9 }) + circle(84, 17, 2.8, c) + circle(116, 17, 2.8, c)
      );
    }
    default:
      return '';
  }
}

/* ---------- The whole friend ---------- */

/** The plain cream clothes a friend arrives in before anything is painted. */
export function plainLook(gown: Gown): FriendLook {
  const p = (): Piece => piece(gown, fabric('white', { accent: 'silver' }));
  return { bodice: p(), sleeves: p(), skirt: p(), head: { kind: 'none', color: 'pink' } };
}
export const baseGown = (id: FriendId): Gown => FRIENDS[id].base;

const gown = (style: string): Gown => ((GOWNS as readonly string[]).includes(style) ? (style as Gown) : 'ball');

export function friendSvg(id: FriendId, look: FriendLook | null = null, opts: { twinkle?: boolean } = {}): string {
  const f = FRIENDS[id];
  const l = look ?? plainLook(f.base);
  const skirt = gown(l.skirt.style);
  const sleeves = gown(l.sleeves.style);
  const legs = both(stroke('M88 186V228', f.skin, 13) + path('M80 226H96Q99 226 99 234V240Q99 243 95 243H77Q72 243 73 237Q74 230 80 226Z', f.shoe) + path('M73.4 239H99V240Q99 243 95 243H77Q73 243 73.4 239Z', palette.shadow, { opacity: 0.16 }));
  const head =
    ellipse(100, 44, 30.6, 28.6, f.skin) + both(circle(70, 48, 5.4, f.skin)) + path('M74 58Q100 82 126 58Q120 72.6 100 72.6T74 58Z', f.skinDeep, { opacity: 0.28 });
  return svg(
    '0 -14 200 264',
    shadow(100, 243, skirt === 'ball' ? 78 : 56, 6) +
      group('rh-friend-body', hairBack(f, id) + legs + both(arm(f, sleeves)) +
        stroke('M100 66V82', f.skinDeep, 15) + ellipse(100, 82, 20, 8, f.skin) +
        SKIRTS[skirt](l.skirt) + both(SLEEVES[sleeves](l.sleeves)) + BODICES[gown(l.bodice.style)](l.bodice) +
        head + face(f, id) + hairFront(f, id) + headpieceMarkup(l.head) +
        (opts.twinkle ? sparkle(30, 60, 7, palette.gold) + sparkle(172, 72, 6, '#ffffff') : '')),
    { className: 'rh-friend' },
  );
}
