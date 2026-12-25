/**
 * Touch input. Everything acts on pointer down, every finger counts
 * (multi-touch), and nothing ever needs a swipe, drag, double tap or long
 * press - except the shared breath and the grown-up lock, which are holds.
 * Dragging (`onDrag`, `onFingers`) is only ever a second way to do what a tap does.
 */
import { idleMs, Scope } from './time';

/**
 * Stop the browser from zooming, selecting, scrolling or showing callouts.
 * Elements inside `[data-native]` (the grown-up panel) keep normal behaviour;
 * `[data-scroll]` containers may scroll.
 */
export function installGuards(): void {
  const stop = (e: Event): void => {
    const t = e.target as Element | null;
    if (t && typeof t.closest === 'function' && t.closest('[data-native]')) return;
    e.preventDefault();
  };
  const opts: AddEventListenerOptions = { passive: false };
  for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu', 'selectstart', 'dragstart', 'dblclick']) {
    document.addEventListener(type, stop, opts);
  }
  document.addEventListener('touchstart', stop, opts);
  document.addEventListener(
    'touchmove',
    (e) => {
      const t = e.target as Element | null;
      if (t && typeof t.closest === 'function' && t.closest('[data-scroll]')) return;
      e.preventDefault();
    },
    opts,
  );
}

export type TapHandler = (ev: PointerEvent) => void;

/**
 * Call fn on pointer down (any finger, primary mouse button). Also responds to
 * Enter / Space when the element has keyboard focus.
 */
export function onTap(node: Element, fn: TapHandler, scope?: Scope): () => void {
  const down = (ev: PointerEvent): void => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    ev.preventDefault();
    fn(ev);
  };
  const key = (ev: KeyboardEvent): void => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    ev.preventDefault();
    if (ev.repeat) return;
    fn(new PointerEvent('pointerdown', { pointerType: 'mouse', isPrimary: true }));
  };
  if (scope) {
    const a = scope.listen(node, 'pointerdown', down);
    const b = scope.listen(node, 'keydown', key);
    return () => {
      a();
      b();
    };
  }
  node.addEventListener('pointerdown', down as EventListener);
  node.addEventListener('keydown', key as EventListener);
  return () => {
    node.removeEventListener('pointerdown', down as EventListener);
    node.removeEventListener('keydown', key as EventListener);
  };
}

export interface DragOpts {
  /** The finger landed (at the same moment as `onTap` on the same element). */
  onDown?(ev: PointerEvent): void;
  /** The finger moved. Screen pixels. */
  onMove(ev: PointerEvent): void;
  /** The finger lifted, or was taken away (a call, the app going to the background). */
  onUp?(ev: PointerEvent | null): void;
}

export interface FingerOpts {
  /** A finger landed on the node (or inside it). Answer true to follow it. */
  down(ev: PointerEvent): boolean;
  /** A followed finger moved: every place it passed since the last time (screen pixels), the newest last. */
  move(ev: PointerEvent, path: ReadonlyArray<{ x: number; y: number }>): void;
  /**
   * A followed finger is gone: lifted, taken away by the system (a call, a
   * gesture of the phone), or never heard of again. `ev` is null for the last.
   */
  up?(id: number, ev: PointerEvent | null): void;
  /** A finger nobody here follows moves while down (it landed before we listened). Answer true to follow it from now on. */
  join?(ev: PointerEvent): boolean;
}

/** Where a finger has been since the last event: phones report several places at once. */
function pathOf(ev: PointerEvent): Array<{ x: number; y: number }> {
  const all = typeof ev.getCoalescedEvents === 'function' ? ev.getCoalescedEvents() : [];
  const path = all.map((e) => ({ x: e.clientX, y: e.clientY }));
  const end = path[path.length - 1];
  if (!end || end.x !== ev.clientX || end.y !== ev.clientY) path.push({ x: ev.clientX, y: ev.clientY });
  return path;
}

/**
 * Follow any number of fingers that land on `node`, wherever they go, until
 * each is gone. A followed finger always ends exactly once: on lifting, on
 * `pointercancel`, when the page is hidden, and also when the phone never said
 * that it lifted (which shows when a new touch is alone on the glass, or when the
 * last touch ends).
 */
export function onFingers(node: Element, opts: FingerOpts, scope: Scope): void {
  /** Followed fingers and their kind of pointer. */
  const held = new Map<number, string>();
  const end = (id: number, ev: PointerEvent | null): void => {
    if (held.delete(id)) opts.up?.(id, ev);
  };
  const lost = (type?: string): void => {
    for (const [id, t] of [...held]) if (!type || t === type) end(id, null);
  };
  const follow = (ev: PointerEvent): void => {
    held.set(ev.pointerId, ev.pointerType);
    try {
      // Held by the node, which stays, and not by a piece on it that may be taken away.
      node.setPointerCapture(ev.pointerId);
    } catch {
      /* synthetic events cannot be captured; the window listeners below follow them */
    }
  };
  // The same finger cannot land twice without having lifted.
  let newest = -1;
  scope.listen(
    window,
    'pointerdown',
    (ev: PointerEvent) => {
      newest = ev.pointerId;
      end(ev.pointerId, null);
    },
    { capture: true },
  );
  // A touch that is alone on the glass means that every earlier one is gone.
  scope.listen(
    window,
    'touchstart',
    (ev: TouchEvent) => {
      if (ev.touches.length !== 1) return;
      for (const [id, t] of [...held]) if (t === 'touch' && id !== newest) end(id, null);
    },
    { capture: true },
  );
  scope.listen(node, 'pointerdown', (ev: PointerEvent) => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if (opts.down(ev)) follow(ev);
  });
  scope.listen(window, 'pointermove', (ev: PointerEvent) => {
    if (held.has(ev.pointerId)) opts.move(ev, pathOf(ev));
    else if (opts.join && ev.buttons & 1 && opts.join(ev)) follow(ev);
  });
  scope.listen(window, 'pointerup', (ev: PointerEvent) => end(ev.pointerId, ev));
  scope.listen(window, 'pointercancel', (ev: PointerEvent) => end(ev.pointerId, ev));
  for (const type of ['touchend', 'touchcancel']) {
    scope.listen(window, type, (ev: TouchEvent) => {
      if (ev.touches.length === 0) lost('touch');
    });
  }
  // A finger that was down when the app went away never reports lifting.
  scope.listen(document, 'visibilitychange', () => {
    if (document.hidden) lost();
  });
}

/**
 * Follow one finger that starts on `node`, wherever it goes, until it is gone.
 * Further fingers on the node are ignored while one is followed. An optional
 * extra: whatever a drag does must also happen on a tap.
 */
export function onDrag(node: Element, opts: DragOpts, scope: Scope): void {
  let busy = false;
  onFingers(
    node,
    {
      down(ev) {
        if (busy) return false;
        busy = true;
        opts.onDown?.(ev);
        return true;
      },
      move: (ev) => opts.onMove(ev),
      up(_, ev) {
        busy = false;
        opts.onUp?.(ev);
      },
    },
    scope,
  );
}

/** Enter or Space on a focused element (pointer taps on it are handled elsewhere). */
export function onKey(node: Element, fn: () => void, scope: Scope): void {
  scope.listen(node, 'keydown', (ev: KeyboardEvent) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    ev.preventDefault();
    if (!ev.repeat) fn();
  });
}

export interface HoldOpts {
  /** Design ms the finger must stay down. Scaled like idle timers. */
  duration: number;
  /** Called on every frame while held, with progress 0..1. */
  onProgress?: (fraction: number) => void;
  onStart?: () => void;
  /** Called once when the hold completes. */
  onDone: () => void;
  /** Called when the finger lifts early. */
  onCancel?: () => void;
}

/**
 * A press-and-hold. Tracks all fingers on the element: the hold lasts while at
 * least one of them stays down. Returns a function that reports whether the
 * element is currently held.
 */
export function onHold(node: Element, opts: HoldOpts, scope: Scope): { isDown(): boolean; cancel(): void } {
  const down = new Set<number>();
  let startedAt = 0;
  let raf = 0;
  let done = false;

  const tick = (): void => {
    if (down.size === 0 || done) return;
    const frac = Math.min(1, (performance.now() - startedAt) / Math.max(1, idleMs(opts.duration)));
    opts.onProgress?.(frac);
    if (frac >= 1) {
      done = true;
      opts.onDone();
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  const begin = (ev: PointerEvent): void => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    ev.preventDefault();
    try {
      (node as HTMLElement).setPointerCapture(ev.pointerId);
    } catch {
      /* synthetic events cannot be captured */
    }
    const first = down.size === 0;
    down.add(ev.pointerId);
    if (first) {
      done = false;
      startedAt = performance.now();
      opts.onStart?.();
      raf = requestAnimationFrame(tick);
    }
  };
  const end = (ev: PointerEvent): void => {
    if (!down.delete(ev.pointerId)) return;
    if (down.size === 0) {
      cancelAnimationFrame(raf);
      if (!done) {
        opts.onProgress?.(0);
        opts.onCancel?.();
      }
    }
  };
  scope.listen(node, 'pointerdown', begin);
  scope.listen(node, 'pointerup', end);
  scope.listen(node, 'pointercancel', end);
  scope.listen(node, 'lostpointercapture', end);
  scope.add(() => cancelAnimationFrame(raf));
  return {
    isDown: () => down.size > 0,
    cancel: () => {
      down.clear();
      cancelAnimationFrame(raf);
    },
  };
}
