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

/** Where a child has touched: `on` asks whether a ball in the world lies under the finger, (x, z) is the ground there. */
export interface Touch { on(x: number, y: number, z: number, r: number): boolean; readonly x: number; readonly z: number }
/** Another thing that serves as well as the one under the arrow: how it is done there. False: no longer, back to the arrow's own. */
export type Choice = (out: Goal) => boolean;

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
  /**
   * What else looks like the picture on the card: the crane itself and not only the pad before it, any drum, any part
   * of the river. Asked when something is touched that is not under the arrow. True: it means this step. A Choice: this
   * one then, and the arrow goes there too. Children press what the picture shows, not what we have chosen for them.
   */
  also?: (who: Who, at: Touch) => boolean | Choice;
  /** Id of a Thing or a Verb whose own act the button does instead of `out.then` (it can be held then). */
  button?: string;
  /** The way itself is what is done, in a machine: no button on the way, and a touch on the card drives on without hopping off. */
  drive?: boolean;
  /** How near the button appears. 4 units when left out; less where the way itself is what is learnt; a function when it is not the same for both (whoever sits at the controls is there already: 99). */
  near?: number | ((who: Who) => number | undefined);
  /**
   * The first place is only a means (fetch the cloud, fill the tank): once it is done, and `action` says another
   * picture, the hero goes on to the second one without another touch. One touch on the thing is enough.
   */
  onward?: boolean;
  /** It goes on by itself just now (the sled flies, the wheel turns): nothing points and nothing asks to be pressed, though a press still does something. */
  rides?: () => boolean;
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
