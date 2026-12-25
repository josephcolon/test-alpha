/**
 * The art API: pure functions that return SVG markup strings.
 *
 * CONTRACT: other lanes import only from this file. Signatures, viewBoxes,
 * anchor points and class hooks are fixed; the drawings behind them belong to
 * the art lane.
 *
 * Conventions
 * - Characters: viewBox "0 0 120 100", facing right, standing on y = 92.
 *   Class hooks inside the markup: rh-body, rh-wheel, rh-lights, rh-beacon,
 *   rh-bed, rh-eyes-open, rh-eyes-closed, rh-mane, rh-tail, rh-horn, rh-crown,
 *   rh-sticker, rh-badge. State classes go on the element that holds the SVG:
 *   is-asleep, is-lit, is-shimmer, is-rolling (see art.css).
 * - Full-stage scenes: viewBox = STAGE_VIEWBOX (field units, bleed included).
 * - No filters, no masks. Gradient ids must come from uid().
 */
import './art.css';

export * from './palette';
export * from './characters';
export * from './fabrics';
export { garmentSvg } from './wear';
export * from './friends';
export { truckPartSvg } from './truck-parts';
export * from './board';
export { placeArt, placePictureSvg, PLACE_PICTURE } from './places';
export * from './arrival';
export * from './slots';
export * from './icons';
export * from './pictures';
export * from './keepsakes';
export * from './treehouse';
