/**
 * Colours for the "soft toy" look. The interface colours match the CSS tokens
 * in src/styles/base.css; everything else is chosen to sit calmly beside them.
 */
import type { Who } from '../core/types';

export const palette = {
  /* Interface colours (shared with the stylesheet tokens). */
  p1: '#b68ae8',
  p1Deep: '#8a5cc9',
  p1Soft: '#eadcfb',
  p2: '#52ace6',
  p2Deep: '#2c82c4',
  p2Soft: '#d5ebfb',
  gold: '#ffd166',
  goldDeep: '#f2b233',
  goldSoft: '#fff1c9',
  ink: '#4a4466',
  inkSoft: '#7a7494',
  paper: '#fffaf0',
  paperShade: '#e9dfcc',

  /* Broad scene colours (short names kept for other lanes). */
  sky: '#cfe9f5',
  meadow: '#bfe3a6',
  meadowDeep: '#a3d188',
  road: '#bbb4e2',
  roadEdge: '#f3effa',

  /* Sky. */
  skyTop: '#bfe3f6',
  skyLow: '#e6f5f4',
  cloud: '#ffffff',
  cloudShade: '#e3eef8',
  mountain: '#cdd0f0',
  mountainLight: '#e1e2f8',
  mountainCap: '#fbf9ff',

  /* Meadow terraces, far to near. */
  hillFar: '#c3e6cf',
  hillFarLight: '#d6efdb',
  meadowA: '#cdeab6',
  meadowALight: '#dcf2c6',
  meadowB: '#bfe3a6',
  meadowBLight: '#d0ecb8',
  meadowC: '#b0db96',
  meadowCLight: '#c3e6aa',
  lawn: '#c9e9ad',
  lawnShade: '#a3d188',

  /* Road and stepping pads. */
  roadLight: '#cdc7ee',
  roadLip: '#9990c8',
  kerb: '#f3effa',
  pad: '#f8f5fd',
  padLip: '#a9a0d0',
  padLit: '#ffd972',
  padLitLight: '#fff0b3',
  padLitLip: '#f0ae3c',
  glow: '#ffe89a',

  /* Scenery. */
  leaf: '#8fd3a0',
  leafLight: '#b5e6b6',
  leafShade: '#6fbf8c',
  leafTeal: '#8fd6c6',
  leafTealLight: '#b9ebdc',
  leafTealShade: '#6cc2b4',
  blossomTree: '#f8bfd3',
  blossomTreeLight: '#fcdbe6',
  blossomTreeShade: '#ee9dbb',
  trunk: '#cfa184',
  trunkShade: '#b98a70',
  water: '#a9def5',
  waterLight: '#d4f0fb',
  waterShade: '#8ccbeb',
  shore: '#e2f3c9',
  fence: '#fff7e8',
  fenceShade: '#ecdcc4',
  petalPink: '#f8a8c6',
  petalWhite: '#fffdf6',
  petalGold: '#ffd972',
  petalLilac: '#cdb7f2',

  /* Buildings. */
  wall: '#fff4df',
  wallShade: '#f2dfc2',
  wallLight: '#fffbf0',
  roofCoral: '#f4a391',
  roofCoralLight: '#f9c0b1',
  roofCoralShade: '#e58474',
  roofOrchid: '#c2a3ee',
  roofOrchidLight: '#d9c4f6',
  roofOrchidShade: '#a685dc',
  roofTeal: '#86cdd0',
  roofTealLight: '#aee1e0',
  roofTealShade: '#63b5bd',
  door: '#ffcf6b',
  doorShade: '#f0ae3c',
  garageDoor: '#9fd0f1',
  garageDoorLight: '#c1e2f8',
  garageDoorShade: '#77b7e6',
  glass: '#d9eefa',
  glassLight: '#f2fafe',
  glassShade: '#b9dcf1',
  windowLit: '#fff0b0',
  windowLitCore: '#fffbe2',
  brick: '#f7c9b6',
  brickShade: '#eaae99',
  brickLight: '#fbdccd',
  wood: '#e3bd98',
  woodShade: '#cfa17c',

  /* Vehicle parts shared by every truck. */
  tyre: '#625d80',
  tyreLight: '#7d7899',
  rim: '#f7f2e8',
  rimShade: '#e3dccf',
  slate: '#9892b6',
  slateLight: '#d4cfe5',
  slateDeep: '#7e789f',
  eye: '#4a4466',
  eyeShine: '#ffffff',
  lamp: '#fff6cf',
  lampGlow: '#fff0a8',
  dirt: '#cba283',
  dirtLight: '#deb99c',
  dirtShade: '#b78c6e',
  mud: '#b08a6c',
  mudLight: '#c5a184',

  /* Soft plum used for every shadow, always semi-transparent. */
  shadow: '#4a4466',
} as const;

/** The colour that says whose star this is: orchid for player one, blue for player two, gold for both. */
export const ownerColor = (owner: Who): string =>
  owner === 'p1' ? palette.p1 : owner === 'p2' ? palette.p2 : palette.gold;

/** Main, deep and soft tones for an owner. */
export const ownerTones = (owner: Who): [string, string, string] =>
  owner === 'p1'
    ? [palette.p1, palette.p1Deep, palette.p1Soft]
    : owner === 'p2'
      ? [palette.p2, palette.p2Deep, palette.p2Soft]
      : [palette.gold, palette.goldDeep, palette.goldSoft];

/** Named paint colours for the things players choose or match. */
export const paint: Record<string, string> = {
  red: '#f1837e',
  blue: '#6fb4ee',
  yellow: '#ffd65e',
  green: '#8fd3a0',
  orange: '#ffb070',
  purple: '#b99aee',
  pink: '#f79ac0',
  aqua: '#7fd8d6',
  gold: '#ffd166',
  violet: '#b68ae8',
};
