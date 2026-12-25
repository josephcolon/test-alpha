/**
 * Every line of text in the game: the shared ones in voice-lines.json, then
 * one file per lane in voice/<lane>.json (same shape), in file-name order.
 * To add a line, put it in your own lane's file; ids start with the lane's or
 * the game's name, so two lanes can never collide. scripts/vo-script.mjs
 * reads the same files for the narrator's script.
 */
import type { VoiceLine } from '../core/types';
import core from './voice-lines.json';

const lanes = import.meta.glob<VoiceLine[]>('./voice/*.json', { eager: true, import: 'default' });

export const LINES: readonly VoiceLine[] = [
  ...(core as VoiceLine[]),
  ...Object.keys(lanes).sort().flatMap((file) => lanes[file]),
];
