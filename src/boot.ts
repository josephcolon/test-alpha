import './styles/base.css';
import './ui/ui.css';
import { motion } from './core/anim';
import { flags } from './core/flags';
import { installGuards } from './core/input';
import { stage } from './core/stage';
import { clock } from './core/time';
import { onStateChange, state } from './state';

function applyMotionPreference(): void {
  const os = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  motion.reduced = os || state.settings.reduceMotion;
  document.documentElement.classList.toggle('reduce-motion', motion.reduced);
}

/** Everything before the first scene: guards, stage, clock, motion preference, fonts. Dev harness pages call this too. */
export async function boot(): Promise<void> {
  const app = document.getElementById('app') as HTMLElement;
  clock.setFast(flags.fast);
  installGuards();
  stage.mount(app);

  applyMotionPreference();
  onStateChange(applyMotionPreference);
  if (typeof matchMedia === 'function') {
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', applyMotionPreference);
  }

  // Everything pauses while the page is hidden or the phone is upright.
  const syncPause = (): void => {
    if (document.hidden) clock.pause('hidden');
    else clock.resume('hidden');
    if (stage.isPortrait()) clock.pause('portrait');
    else clock.resume('portrait');
  };
  document.addEventListener('visibilitychange', syncPause);
  stage.onResize(syncPause);
  syncPause();

  // Wait for the schoolbook font so the first frame never shows fallback letterforms.
  try {
    await Promise.race([
      Promise.all([document.fonts.load('400 1rem Andika'), document.fonts.load('700 1rem Andika')]),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
  } catch {
    /* fonts API unavailable: carry on */
  }
}
