/**
 * PLACEHOLDER art behind the fixed art API (see index.ts for the conventions).
 */
import type { Who } from '../core/types';

export const palette = {
  p1: '#b68ae8',
  p1Deep: '#8a5cc9',
  p1Soft: '#eadcfb',
  p2: '#52ace6',
  p2Deep: '#2c82c4',
  p2Soft: '#d5ebfb',
  gold: '#ffd166',
  goldDeep: '#f2b233',
  ink: '#4a4466',
  paper: '#fffaf0',
  sky: '#cfe9f5',
  meadow: '#bfe3b4',
  meadowDeep: '#a5d39a',
  road: '#f6e7c8',
  roadEdge: '#e6d2a4',
} as const;

export const ownerColor = (owner: Who): string =>
  owner === 'p1' ? palette.p1 : owner === 'p2' ? palette.p2 : palette.gold;

/** Named paint colours for the things players choose or match. */
export const paint: Record<string, string> = {
  red: '#f08a8a',
  blue: '#6fb4ee',
  yellow: '#ffd66b',
  green: '#8fd49a',
  orange: '#ffb070',
  purple: '#b99aee',
  pink: '#f7a8cf',
  aqua: '#7fd8d4',
  gold: '#ffd166',
  violet: '#b68ae8',
};

