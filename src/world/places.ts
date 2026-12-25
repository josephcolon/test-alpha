/**
 * The five places a trip can go through. Pure data, no DOM: the engine, the
 * tests and the bots read this file; the drawings of a place live in
 * src/art/places/<id>.ts (contract: src/art/places/contract.ts).
 *
 * The same in every place: the start building at the far top left, the house
 * and its yard at the bottom, the two GO buttons, the HUD, and where a road
 * begins and ends (src/world/layout.ts). A place's own: how its road winds in
 * between, where its water and its landmark are, and everything drawn.
 *
 * Which stops are special to a place is not listed here: an activity says so
 * itself (`places` in its def), so adding a game never edits this file.
 */
import { PLACE_IDS, type PlaceId } from '../core/types';
import { makeRoad, VALLEY_ROAD, type Rect, type RoadShape } from './layout';

export interface Place {
  id: PlaceId;
  /** Its name on the map and on "play here again": an id in the voice lines, two or three words. */
  lineId: string;
  /** Finished trips before the clouds over it drift away. 0: open from the first day. */
  opensAfter: number;
  road: RoadShape;
  /** The middle of a piece of water at least 100 x 40 units: the bridge made at a stop stands over it. */
  water: { x: number; y: number };
  /** Where the hill of an earlier trip stands (bottom-centre, about 44 x 38 units). */
  hill: { x: number; y: number };
  /** Room kept for the place's landmark (a windmill, a lighthouse): clear of the road, the zones and the water. */
  landmark: Rect;
}

export const PLACES: Readonly<Record<PlaceId, Place>> = {
  valley: {
    id: 'valley',
    lineId: 'place_valley',
    opensAfter: 0,
    road: VALLEY_ROAD,
    water: { x: 392, y: 172 },
    hill: { x: 134, y: 199 },
    landmark: { x: 230, y: 130, w: 66, h: 66 },
  },
  // Rolling fields: both rows dip and rise.
  farm: {
    id: 'farm',
    lineId: 'place_farm',
    opensAfter: 0,
    road: makeRoad((pen) => pen.along(250).ease(22, 70).along(436).ease(-22, 70).along(604).bend(224).along(446).ease(16, 60).along(352).ease(-16, 60).along(232).bend(328)),
    water: { x: 552, y: 174 },
    hill: { x: 134, y: 199 },
    landmark: { x: 196, y: 134, w: 72, h: 72 },
  },
  // One long bay from end to end, and the way home along the beach.
  seaside: {
    id: 'seaside',
    lineId: 'place_seaside',
    opensAfter: 0,
    road: makeRoad((pen) => pen.along(206).swing(34, 210).along(604).bend(232).along(236).bend(328)),
    water: { x: 556, y: 176 },
    hill: { x: 134, y: 199 },
    landmark: { x: 204, y: 141, w: 58, h: 70 },
  },
  // Down the slope in two long slides.
  snow: {
    id: 'snow',
    lineId: 'place_snow',
    opensAfter: 1,
    road: makeRoad((pen) => pen.along(290).ease(30, 112).along(604).bend(230).along(474).ease(-18, 90).along(236).bend(328)),
    water: { x: 250, y: 166 },
    hill: { x: 84, y: 228 },
    landmark: { x: 134, y: 136, w: 60, h: 70 },
  },
  // Streets with corners, round a block.
  city: {
    id: 'city',
    lineId: 'place_city',
    opensAfter: 2,
    road: makeRoad((pen) => pen.along(630).bend(224, 26).along(516).ease(-34, 24).along(344).ease(34, 24).along(232).bend(328, 26)),
    water: { x: 552, y: 172 },
    hill: { x: 134, y: 199 },
    landmark: { x: 190, y: 138, w: 80, h: 66 },
  },
};

export const placeOf = (id: PlaceId | null | undefined): Place => PLACES[id ?? 'valley'] ?? PLACES.valley;
export const isPlaceId = (v: unknown): v is PlaceId => PLACE_IDS.includes(v as PlaceId);

/** Open on the map after this many finished trips. */
export const isOpen = (id: PlaceId, tripsCompleted: number): boolean => tripsCompleted >= PLACES[id].opensAfter;
export const openPlaces = (tripsCompleted: number): PlaceId[] => PLACE_IDS.filter((id) => isOpen(id, tripsCompleted));

/** The place whose clouds drifted away with the trip that has just ended, if any. */
export const justOpened = (tripsCompleted: number): PlaceId | null =>
  PLACE_IDS.find((id) => PLACES[id].opensAfter > 0 && PLACES[id].opensAfter === tripsCompleted) ?? null;

/**
 * The place that glows on the map: open, never been to if there is one (the
 * one that opened last comes first, so what was just shown can be visited),
 * else the one left out longest. `visited` is `Progress.places`.
 */
export function proposePlace(visited: readonly PlaceId[], tripsCompleted: number): PlaceId {
  const open = openPlaces(tripsCompleted);
  const fresh = open.filter((id) => !visited.includes(id));
  if (fresh.length > 0) return fresh.reduce((a, b) => (PLACES[b].opensAfter > PLACES[a].opensAfter ? b : a));
  return open.reduce((a, b) => (visited.lastIndexOf(b) < visited.lastIndexOf(a) ? b : a));
}

/** `visited` after setting off for `id`: each place once, most recent last. */
export const visit = (visited: readonly PlaceId[], id: PlaceId): PlaceId[] => [...visited.filter((p) => p !== id), id];
