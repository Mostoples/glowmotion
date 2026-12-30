// "Next move" cards for Dance view: one pictogram per swing, sliding to the frame and arriving there on the beat.
// The position is a pure function of the beat, so seeking and frame-by-frame capture give the same picture.
export class Cards {
  constructor(root, coach) { this.root = root; this.lane = root.querySelector('.run'); this.frame = root.querySelector('.frame'); this.coach = coach; this.cache = {}; this.list = []; }
  svg(lanes, one) {
    const k = lanes.join('') + (one ? 'o' : '');
    return (this.cache[k] ||= this.coach.poseIcon(lanes, { size: 80, oneHand: one })).cloneNode(true);
  }
  /** notes of a session; the two notes of a double share one card */
  set(notes, oneHand) {
    const by = new Map(); for (const n of notes) { if (!by.has(n.beat)) by.set(n.beat, []); by.get(n.beat).push(n); }
    this.list = [...by].map(([beat, ns]) => { const el = document.createElement('div'); el.className = `card-m l${ns.length > 1 ? 'x' : ns[0].lane}`; el.append(this.svg(ns.map((n) => n.lane).sort(), oneHand)); el.style.display = 'none'; return { beat, ns, el, on: false }; });
    this.lane.replaceChildren(...this.list.map((c) => c.el));
  }
  update(beat, now, active) {
    this.root.classList.toggle('on', active); if (!active) return;
    const w = this.lane.clientWidth, card = this.frame.offsetWidth, x0 = this.frame.offsetLeft, step = card * 2.12; // eighth notes sit side by side
    for (const c of this.list) {
      const d = c.beat - beat, n = c.ns.find((q) => q.state !== 'pending') || c.ns[0], hit = n.state !== 'pending' && n.state !== 'miss' && n.state !== 'skipped', f = hit ? (now - n.at) / 0.3 : 0;
      const x = x0 + (hit ? 0 : d * step), vis = c.ns[0].state !== 'skipped' && x < w && x > -card && f < 1;
      if (vis !== c.on) { c.on = vis; c.el.style.display = vis ? '' : 'none'; } if (!vis) continue;
      const right = Math.min(1, (w - x) / (card * 0.8)), left = Math.min(1, (x + card) / x0); // soft ends
      c.el.style.transform = `translate3d(${x.toFixed(1)}px,${hit ? (-f * 14).toFixed(1) : 0}px,0) scale(${(hit ? 1 + 0.12 * f : 1).toFixed(3)})`;
      c.el.style.opacity = (hit ? 1 - f : (n.state === 'miss' ? 0.3 : 1) * Math.min(right, d < 0 ? left : 1)).toFixed(3);
    }
  }
}
