/**
 * HUD harness (development only; not part of the production build).
 * Open /road-home/dev/hud.html while `npx vite` is running.
 *
 *   ?preset=title | go | go1 | roll3 | p1roll | p1rolldone | p1plain | star | starboth |
 *           card | cardstar | cardboth | caption | rail | home | solo | hidden
 *   &swap=1        player one sits on the right (in memory only)
 *   &names=long    long display names (in memory only)
 *   &decor=1       trip decor on the portraits
 *   &play=1        roll presets play the reveal instead of showing the finished face
 *   &hops=n        hops already made in a roll preset
 *   &guides=1      outline the reserved zones and every tap target
 *
 * Nothing here is saved: names and sides are changed in memory.
 * `window.__hud` is the mounted HUD, for poking from the console.
 */
import { boardSvg } from '../src/art';
import { boot } from '../src/boot';
import { el, U } from '../src/core/dom';
import { stage } from '../src/core/stage';
import { Scope } from '../src/core/time';
import type { PlayerId, Roll, TripDecor } from '../src/core/types';
import { mountHud, type Hud } from '../src/hud';
import { sideOf, state } from '../src/state';
import { ZONES } from '../src/world/layout';

const q = new URLSearchParams(location.search);
const preset = q.get('preset') ?? 'title';

const ROLLS: Record<string, { roll: Roll; plainDots: boolean; done: number }> = {
  roll1: { roll: { player: 'p2', value: 1 }, plainDots: false, done: 0 },
  roll2: { roll: { player: 'p2', value: 2 }, plainDots: false, done: 0 },
  roll3: { roll: { player: 'p2', value: 3 }, plainDots: false, done: 1 },
  p1roll: { roll: { player: 'p1', value: 3, parts: [2, 1] }, plainDots: false, done: 2 },
  p1rolldone: { roll: { player: 'p1', value: 3, parts: [2, 1] }, plainDots: false, done: 3 },
  p1roll4: { roll: { player: 'p1', value: 4, parts: [3, 1] }, plainDots: false, done: 4 },
  p1roll22: { roll: { player: 'p1', value: 4, parts: [2, 2] }, plainDots: false, done: 1 },
  p1roll2: { roll: { player: 'p1', value: 2, parts: [1, 1] }, plainDots: false, done: 0 },
  p1plain: { roll: { player: 'p1', value: 4, parts: [3, 1] }, plainDots: true, done: 2 },
};

const DECOR: TripDecor = {
  unicorn: { mane: 'aqua', crown: 'stars', sticker: 'heart' },
  rainbow: null,
  rainbowAt: null,
  flagHillAt: null,
  truckShiny: true,
};

function guides(): void {
  const box = (x: number, y: number, w: number, h: number, colour: string): void => {
    const d = el('div');
    d.style.cssText = `position:absolute;left:${U(x)};top:${U(y)};width:${U(w)};height:${U(h)};outline:1px dashed ${colour};pointer-events:none;z-index:99;`;
    stage.field.append(d);
  };
  for (const z of [ZONES.goLeft, ZONES.goRight, ZONES.bannerLeft, ZONES.bannerRight, ZONES.rail]) box(z.x, z.y, z.w, z.h, '#e2557a');
  box(0, 0, 694, 390, '#e2557a');
  box(0, 366, 694, 24, '#e2557a');
  for (const b of stage.field.querySelectorAll<HTMLElement>('button[data-tap]')) {
    if (b.dataset.tap === 'half') continue;
    const r = b.getBoundingClientRect();
    const p = stage.toField(r.left, r.top);
    box(p.x, p.y, r.width / stage.u, r.height / stage.u, '#2c82c4');
  }
}

async function start(): Promise<void> {
  await boot();
  if (q.get('swap') === '1') state.settings = { ...state.settings, p1Side: 'right' };
  if (q.get('names') === 'long') state.settings = { ...state.settings, names: { p1: 'Maximilian', p2: 'Bartholomew' } };

  const board = el('div', { class: 'stage-fill' });
  board.innerHTML = boardSvg({ start: 'school', mirrored: sideOf('p1') === 'right' });
  stage.field.append(board);

  const scope = new Scope();
  const log = (...a: unknown[]): void => console.info('[hud]', ...a);
  const hud: Hud = mountHud(scope, { onLock: () => (document.documentElement.dataset.locked = 'open') });
  (window as unknown as { __hud: Hud }).__hud = hud;
  hud.refresh(q.get('decor') === '1' ? DECOR : null);

  for (const p of ['p1', 'p2'] as PlayerId[]) {
    hud.go[p].onPress(() => {
      log('go', p, hud.go[p].state);
      if (hud.go[p].state === 'asleep') hud.go[p].wobble();
      else hud.go[p].press();
    });
  }
  hud.halves.onPress((side, pt) => {
    log('half', side, Math.round(pt.x), Math.round(pt.y));
    hud.countPop(2, pt.x, pt.y, side === sideOf('p1') ? 'p1' : 'p2');
  });
  hud.banner.onRide((p) => log('ride', p));

  const rollPreset = ROLLS[preset];
  if (rollPreset) {
    const { roll, plainDots, done } = rollPreset;
    const me = roll.player;
    const them: PlayerId = me === 'p1' ? 'p2' : 'p1';
    hud.go[them].setState('asleep');
    hud.banner.show(me, 'turn');
    hud.rail.setEarned(1);
    const hops = q.has('hops') ? Number(q.get('hops')) : done;
    if (q.get('play') === '1') {
      hud.go[me].setState('go');
      void scope.wait(600).then(async () => {
        await hud.go[me].showRoll(roll, { plainDots });
        document.documentElement.dataset.revealed = 'true';
        hud.go[me].markHops(hops);
      });
    } else {
      hud.go[me].setRoll(roll, hops, { plainDots });
    }
    hud.caption.show('tap_to_hop', { say: false });
  } else {
    switch (preset) {
      case 'go':
      case 'go1': {
        const me: PlayerId = preset === 'go' ? 'p2' : 'p1';
        const them: PlayerId = me === 'p1' ? 'p2' : 'p1';
        hud.go[me].setState('go');
        hud.go[them].setState('asleep');
        hud.banner.show(me, 'turn');
        hud.rail.setEarned(2);
        hud.caption.show(`turn_${me}`, { say: false });
        break;
      }
      case 'solo':
        hud.go.p1.setState('buckled', { soloReady: true });
        hud.go.p2.setState('buckle');
        hud.banner.set('p1', 'title');
        hud.banner.set('p2', 'title');
        hud.caption.show('ride_alone', { say: false });
        break;
      case 'home':
        hud.go.p2.setState('home');
        hud.go.p1.setState('asleep');
        hud.banner.show('p2', 'turn');
        hud.rail.setEarned(5);
        hud.caption.show('park_p2', { say: false });
        break;
      case 'star':
      case 'starboth':
        hud.go.p1.setState('asleep');
        hud.go.p2.setState('asleep');
        hud.banner.show(preset === 'star' ? 'p1' : 'both', 'star');
        hud.rail.setEarned(1);
        hud.caption.show(preset === 'star' ? 'star_p1' : 'star_both', { say: false });
        break;
      case 'card':
      case 'cardstar':
      case 'cardboth': {
        hud.go.p1.setState('asleep');
        hud.go.p2.setState('asleep');
        hud.rail.setEarned(2);
        const holdMs = 600000;
        if (preset === 'card') void hud.card.show({ lineId: 'starts_p2', portrait: 'p2', holdMs, say: false });
        else if (preset === 'cardstar') void hud.card.show({ lineId: 'star_p1', star: 'p1', holdMs, say: false });
        else void hud.card.show({ lineId: 'star_both', portrait: 'both', star: 'both', holdMs, say: false });
        break;
      }
      case 'caption':
        hud.go.p1.setState('asleep');
        hud.go.p2.setState('asleep');
        hud.caption.show('next_p1', { say: false });
        break;
      case 'rail':
        hud.go.p1.setState('go');
        hud.go.p2.setState('asleep');
        hud.banner.show('p1', 'turn');
        hud.rail.setEarned(3);
        if (q.get('play') === '1') {
          void scope.wait(600).then(async () => {
            const to = hud.rail.slotPoint(3);
            await hud.flyStar('p1', { x: 420, y: 200, size: 44 }, { ...to, size: 30 });
            hud.rail.land(3);
          });
        }
        break;
      case 'hidden':
        hud.rail.setVisible(false);
        break;
      default:
        hud.go.p1.setState('buckle');
        hud.go.p2.setState(q.get('one') === '1' ? 'buckled' : 'buckle');
        hud.banner.set('p1', 'title');
        hud.banner.set('p2', 'title');
        hud.caption.show('buckle_up', { say: false });
    }
  }
  if (q.get('guides') === '1') requestAnimationFrame(guides);
  document.documentElement.dataset.ready = 'true';
}

void start();
