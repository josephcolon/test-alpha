/**
 * Touch input. Everything acts on pointer down, every finger counts
 * (multi-touch), and nothing ever needs a swipe, drag, double tap or long
 * press - except the shared breath and the grown-up lock, which are holds.
 * Dragging (`onDrag`) is only ever a second way to do what a tap does.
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

/**
 * Follow one finger that starts on `node`, wherever it goes, until it lifts.
 * Further fingers on the node are ignored while one is followed. An optional
 * extra: whatever a drag does must also happen on a tap.
 */
export function onDrag(node: Element, opts: DragOpts, scope: Scope): void {
  let id: number | null = null;
  const end = (ev: PointerEvent | null): void => {
    if (id === null) return;
    id = null;
    opts.onUp?.(ev);
  };
  scope.listen(node, 'pointerdown', (ev: PointerEvent) => {
    if (id !== null || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    id = ev.pointerId;
    try {
      (node as HTMLElement).setPointerCapture(ev.pointerId);
    } catch {
      /* synthetic events cannot be captured; the window listeners below follow them */
    }
    opts.onDown?.(ev);
  });
  scope.listen(window, 'pointermove', (ev: PointerEvent) => {
    if (ev.pointerId === id) opts.onMove(ev);
  });
  scope.listen(window, 'pointerup', (ev: PointerEvent) => {
    if (ev.pointerId === id) end(ev);
  });
  scope.listen(window, 'pointercancel', (ev: PointerEvent) => {
    if (ev.pointerId === id) end(ev);
  });
  // A finger that was down when the app went away never reports lifting.
  scope.listen(document, 'visibilitychange', () => {
    if (document.hidden) end(null);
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
