/**
 * Things the games leave on the lawn: on the board, on the title and at home.
 * CONTRACT: one file per lane beside this one, `<lane>.ts`, exporting
 * `made: Made[]`. They are found by themselves; nothing else needs an edit.
 *
 * A game saves a home piece (`creations: { home: [{ id, style, fabric, trim, by }] }`)
 * and names here the piece that stands for it. The newest of every game stands
 * there, older ones by turns (lawnThings in ../yard.ts).
 */
import type { HomePiece } from '../../core/types';

export interface Made {
  /** The id of the piece that stands for the thing, or a beginning that ends in a dot ('kite.' is every kite). */
  id: string;
  /**
   * The thing as an <svg>, in the box of the workbench's things (THING_SIZE in
   * ../yard.ts), standing on its bottom edge. `all` holds every saved piece,
   * for things made of several. null when this save cannot be drawn.
   */
  svg(piece: HomePiece, all: readonly HomePiece[]): string | null;
}
