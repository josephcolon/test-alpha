/**
 * What an adventure is: three to five steps with a reason, a friend and something lovely at the end.
 * Isles write these as plain data (src/isles/home/adventures.ts is the model); guide.ts shows the
 * way through them, one step at a time.
 */
import type { Who } from '../core/types.ts';
import type { Friend } from '../life/friends.ts';
import type { Goal, Wish } from '../life/wishes.ts';

/** A `done` for two children that also knows who has done its part already (steps.ts, each). */
export type Each = (() => boolean) & { has: (who: Who) => boolean };

export interface StepSpec {
  /** Big picture: the thing it is about (a name from ui/icons.ts). */
  picture: string;
  /** Small picture beside it, and on the big button: what to do there. A function when it changes on the way. */
  action: string | ((who: Who) => string);
  /** Three words or fewer. */
  caption: string;
  /**
   * Where this hero goes now, and in `out.then` what the big button does there (build it with is.folk.to,
   * face, digAt, paintAt). Without a `then` it is enough to be there, and the button says hello. Asked for several times a second, so it may lead from one place to the next.
   */
  target: (who: Who, out: Goal) => void;
  /** Id of a Thing or a Verb whose own act the button does instead of `out.then` (it can be held then). */
  button?: string;
  /** The way itself is what is done, in a machine: no button on the way, and a touch on the card drives on without hopping off. */
  drive?: boolean;
  /** How near the button appears. 4 units when left out; less where the way itself is what is learnt. */
  near?: number;
  /** Looked at five times a second. True already when the step begins: it is ticked and skipped. */
  done: () => boolean;
  /** Do it for them, in plain sight. Called when nothing has helped. */
  help?: (who: Who) => void;
  /** Only a child decides this: nobody does it for them. */
  own?: boolean;
  /** This step begins, or is over (also when something else came first). */
  begin?: () => void;
  end?: () => void;
  /** Done from the boat or the machine they sit in: its picture is on the big button all the way there. */
  aboard?: boolean;
  /** 0..1 how far it is, for a step that takes several presses: a ring fills round the big button. A press that moves nothing on is seen by this too, and help comes sooner. */
  progress?: () => number;
  /** False: not possible just now, go on with the next one. */
  can?: () => boolean;
  /** The wish behind it, if there is one: its picture and its friend belong to this step. */
  wish?: () => Wish | null;
}

export interface AdventureSpec {
  /** Kept in the save: never rename it. */
  id: string;
  /** Whom it is for. That friend is glad at the end. */
  friend?: () => Friend | null;
  /** The last step wins the lantern of this isle. */
  lantern?: boolean;
  /** The hero it suits best: they take turns, so that both get their own. */
  suits?: Who;
  /** Smaller comes first when nothing else decides. 0 when left out. */
  order?: number;
  steps: readonly StepSpec[];
  /** What everybody sees at the end, beside the hearts and the hops. */
  payoff?: () => void;
  /** May it begin now? */
  when?: () => boolean;
}
