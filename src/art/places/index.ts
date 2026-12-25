/** The drawings of the five places. Contract: ./contract.ts. */
import type { PlaceId } from '../../core/types';
import { svg } from '../toy';
import { art as city } from './city';
import type { PlaceArt } from './contract';
import { art as farm } from './farm';
import { art as seaside } from './seaside';
import { art as snow } from './snow';
import { art as valley } from './valley';

const ART: Readonly<Record<PlaceId, PlaceArt>> = { valley, farm, seaside, snow, city };
export const placeArt = (id: PlaceId): PlaceArt => ART[id];

export const PLACE_PICTURE = { w: 180, h: 120 } as const;
/** A place on the map. Put it in a frame with rounded corners and `overflow: hidden`. */
export const placePictureSvg = (id: PlaceId): string => svg(`0 0 ${PLACE_PICTURE.w} ${PLACE_PICTURE.h}`, ART[id].picture(), { className: `rh-place-picture rh-place-${id}`, fit: 'slice' });
