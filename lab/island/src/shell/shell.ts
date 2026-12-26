/**
 * Everything round the islands that belongs to grown-ups: settings and their page, the music box, the
 * evening limit, the sign that sound is still waiting. Made once by the app; see DESIGN section 7.
 */
import './shell.css';
import type { App } from '../app/app.ts';
import { Rng } from '../core/rng.ts';
import { ISLES } from '../isles/types.ts';
import { icon } from '../ui/icons.ts';
import { Hold } from './hold.ts';
import { MusicBox } from './music.ts';
import { Panel } from './panel.ts';
import { Rest } from './rest.ts';

/** The older game lies beside this one only on the real site: a build flag or a line in the page says so. */
function classic(): string | null {
  const flag = (import.meta.env as Record<string, unknown>).VITE_CLASSIC, meta = document.querySelector<HTMLMetaElement>('meta[name="classic"]')?.content;
  const to = typeof flag === 'string' && flag ? flag : meta;
  // Only ever a folder of the same site.
  return to && /^(\.\.?\/)?[\w-]+\/$/.test(to) ? to : null;
}

const installed = (): boolean => window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

export class Shell {
  readonly panel: Panel;
  readonly rest: Rest;
  readonly music: MusicBox;
  private readonly app: App;
  private readonly root: HTMLElement;
  private readonly hush: HTMLButtonElement;
  private readonly gates: Hold[];
  private silent = 0;

  constructor(app: App, root: HTMLElement) {
    this.app = app;
    this.root = root;
    const { settings, sound } = app;
    this.music = new MusicBox(sound, new Rng(app.seed + 41));
    this.panel = new Panel(root, settings, {
      freshIsle: () => app.fresh(),
      freshAll: () => this.freshAll(),
      classic: classic(),
      installed: installed(),
      closed: () => { if (!app.ui.choosing) app.ui.openMenu(false); },
    });
    const enter = (): void => { sound.play('pop'); this.panel.open(true); };
    // Two ways in: a small wheel in the corner of the title, and one in the menu.
    this.gates = [new Hold('gear', 'grown-ups, hold', '', 'gate', enter), new Hold('gear', 'grown-ups, hold in the menu', 'Grown-ups: hold', 'gate2', enter)];
    root.append(this.gates[0]!.el);
    root.querySelector('.panel')!.append(this.gates[1]!.el);
    this.rest = new Rest(app.book.global, settings, root, () => this.world());
    const h = (this.hush = document.createElement('button'));
    h.type = 'button';
    h.className = 'hush';
    h.dataset.tap = 'wake the sound';
    h.setAttribute('aria-label', 'wake the sound');
    h.innerHTML = icon('soundOff');
    h.addEventListener('pointerdown', (e) => { e.stopPropagation(); sound.unlock(); });
    root.append(h);
    settings.onChange((now) => {
      sound.setMuted(!now.sound);
      app.ui.setMuted(!now.sound);
      this.music.on = now.sound && now.music;
      app.input.left = now.left;
      root.classList.toggle('swapped', now.left === 'truck');
      this.calm();
      app.ui.measureAgain();
    });
  }

  /** Motion was switched off or on, here or by the phone. */
  calm(): void {
    this.root.classList.toggle('calm', this.app.reduced);
  }

  private world(): { playing: boolean; busy: boolean; asleep: boolean; dusk: () => void; sleep: (on: boolean) => void } {
    const { app } = this, { world } = app;
    return {
      playing: !app.paused && !app.ui.choosing,
      busy: app.shop.busy || app.trip.away || !world.ready || world.is.doors.busy,
      asleep: world.ready && (world.toys.find((t) => t.id === 'bedtime')?.state?.() as { asleep?: boolean } | undefined)?.asleep === true,
      dusk: () => { if (app.world.ready) app.world.is.day.to(1, app.reduced ? 5 : 14); },
      sleep: (on) => {
        app.input.on = !on && !app.paused;
        app.input.clear();
        if (on) app.book.flush();
        else if (app.world.ready) { app.session.play = 0; app.world.is.day.to(0, app.reduced ? 3 : 6); }
      },
    };
  }

  /** Every drawer but this one: what the grown-ups have set stays as it is. */
  private freshAll(): void {
    const { book, settings } = this.app, now = { ...settings.all };
    for (const id of ISLES) book.isle(id).clear();
    book.global.renew();
    settings.set(now);
    book.global.flush();
    location.reload();
  }

  tick(dt: number): void {
    const { app } = this, { sound } = app;
    for (const g of this.gates) g.tick(dt);
    this.panel.tick(dt);
    this.rest.tick(dt);
    this.music.tick(app.world.ready ? app.world.is.day.t : 0, app.paused && !app.ui.choosing);
    const waits = !sound.awake && !sound.muted && !app.paused;
    this.silent = waits ? this.silent + dt : 0;
    const show = this.silent > 1.5;
    if (show !== this.hush.classList.contains('on')) this.hush.classList.toggle('on', show);
  }
}
