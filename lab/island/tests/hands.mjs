// What a test needs to play at a workshop door: used by work, crafts and whole. `await page.evaluate(hands)` makes window.W.
/** Runs in the page, so it may use nothing from outside. */
export function hands() {
  const I = window.__island, W = (window.W = {});
  const view = document.getElementById('view'), o = { x: 0, y: 0, z: 0 };
  W.n = 0;
  W.touch = (type, id, x, y, on = view) => on.dispatchEvent(new PointerEvent('pointer' + type, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, button: 0 }));
  /** Stand in front of a door. */
  W.stand = (id, who, away = 6.5) => {
    const s = I.toys.doors[id], { ground, heroes } = I.island, spot = { x: 0, z: 0 };
    ground.nearestOpen(s.x + Math.sin(s.facing) * away, s.z + Math.cos(s.facing) * away, 1, spot);
    heroes[who].put(spot.x, spot.z, s.facing + Math.PI);
    I.step(1.2);
  };
  /** Several projects behind one door: take the first picture, or the one that is asked for. */
  W.choose = (project = W.want) => {
    const many = I.shop.phase === 'choosing';
    for (let t = 0; many && t < 7 && I.shop.phase !== 'in'; t += 0.1) {
      const all = [...document.querySelectorAll('.bn-choice')];
      if (t > 0.8 && I.shop.phase === 'choosing' && all.length) W.touch('down', 40, 0, 0, all.find((e) => e.dataset.project === project) ?? all[0]);
      I.step(0.1);
    }
  };
  /** Lead the hero in with a finger that stays down. Seconds until the bench is open, or -1. */
  W.drive = (id, who, max = 12) => {
    const s = I.toys.doors[id], is = I.island, two = is.party.count === 2;
    let t = 0;
    // Alone the finger lies on the door; two children lead with little sticks, each in its own half.
    const cx = who === 'truck' ? 640 : 200;
    for (; t < max && I.shop.phase !== 'in' && I.shop.phase !== 'choosing'; t += 0.1) {
      const h = is.heroes[who].pos, dx = s.x + Math.sin(s.facing) * 0.4 - h.x, dz = s.z + Math.cos(s.facing) * 0.4 - h.z, d = Math.hypot(dx, dz) || 1;
      if (two && t === 0) W.touch('down', 1, cx, 200);
      is.camera.toScreen(s.x + Math.sin(s.facing) * 0.4, 1.2, s.z + Math.cos(s.facing) * 0.4, o);
      if (two) W.touch('move', 1, cx + (dx / d) * 50, 200 + (dz / d) * 50);
      else W.touch(t === 0 ? 'down' : 'move', 1, Math.min(835, Math.max(5, o.x)), Math.min(385, Math.max(5, o.y)));
      I.step(0.1);
    }
    W.touch('up', 1, 0, 0);
    W.choose();
    return I.shop.phase === 'in' ? +t.toFixed(1) : -1;
  };
  /** Work with taps only at whatever glows, `most` steps of the plan, or to the end. */
  W.work = (most = 99, sec = 500) => {
    const app = I.app;
    let t = 0;
    const from = app.shop.bench?.index ?? 0;
    for (; t < sec && app.shop.bench; t += 0.15) {
      const b = app.shop.bench;
      if (b.phase === 'work') {
        if (b.index - from >= most) return t;
        const tick = document.querySelectorAll('.bn-tick.on');
        for (const h of b.players === 2 ? [0, 1] : [0]) {
          const hint = {};
          if (b.phase === 'work' && b.step?.hint(h, hint)) {
            const root = document.querySelector('.bn');
            W.touch('down', 11 + h, hint.x, hint.y, root);
            I.step(0.05);
            W.touch('up', 11 + h, hint.x, hint.y, root);
          }
        }
        if (++W.n % 8 === 0) for (const e of tick) W.touch('down', 20, 0, 0, e);
      }
      I.step(0.15);
    }
    return t;
  };
  W.exit = () => { const e = document.querySelector('.bn-exit'); if (!e) return; W.touch('down', 30, 0, 0, e); W.touch('up', 30, 0, 0, e); };
  W.after = (id) => {
    I.step(3);
    const s = I.toys.doors[id], h = I.island.heroes, out = [];
    for (const w of ['truck', 'unicorn']) {
      const c = h[w], dx = c.pos.x - s.x, dz = c.pos.z - s.z;
      out.push({ w, out: +(dx * Math.sin(s.facing) + dz * Math.cos(s.facing)).toFixed(1), carried: c.carried, seen: c.rig.root.visible });
    }
    return { phase: I.shop.phase, heroes: out, busy: s.busy, buttons: document.getElementById('ui').classList.contains('sailing') ? 'hidden' : 'visible', input: I.app.input.on, layer: document.querySelectorAll('.bn').length };
  };
  W.fine = (r) => r.phase === 'out' && !r.busy && r.input && r.layer === 0 && r.buttons === 'visible' && r.heroes.every((h) => h.out > 3 && !h.carried && h.seen);
}
