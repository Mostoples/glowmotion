/** Audio-time clock. Follows AudioContext.currentTime (smoothed, because it advances in blocks) and keeps running if audio is blocked. */
export class Clock {
  constructor(ctx) { this.ctx = ctx; this.shift = 0; this.off = null; this.pausedT = null; this.manual = null; this.silentBase = null; }
  perf() { return performance.now() / 1000; }
  get silent() { return !this.ctx || this.ctx.state !== 'running'; }
  now(p = this.perf()) {
    if (this.manual != null) return this.manual;
    if (this.pausedT != null) return this.pausedT;
    if (this.silent) {
      if (this.silentBase == null) this.silentBase = { p, t: this.lastT || 0 };
      return (this.lastT = this.silentBase.t + p - this.silentBase.p);
    }
    const raw = this.ctx.currentTime;
    if (this.silentBase != null) { this.shift = (this.lastT || 0) - raw; this.off = null; this.silentBase = null; }
    const o = raw - this.perf();
    if (this.off == null || Math.abs(o - this.off) > 0.08) this.off = o; else this.off += (o - this.off) * 0.04;
    return (this.lastT = p + this.off + this.shift);
  }
  toCtx(t) { return t - this.shift; }
  pause() { this.pausedT = this.now(); this.ctx?.suspend?.(); }
  async resume() {
    if (this.pausedT == null) return;
    try { await Promise.race([this.ctx?.resume?.(), new Promise((r) => setTimeout(r, 400))]); } catch { /* stays silent */ }
    this.lastT = this.pausedT; this.pausedT = null; this.off = null;
    if (this.silent) this.silentBase = { p: this.perf(), t: this.lastT };
    else { this.silentBase = null; this.shift = this.lastT - this.ctx.currentTime; }
  }
}

