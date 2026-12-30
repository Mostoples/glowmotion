// Look-ahead peak limiter, stereo linked. Ceiling -2.9 dBFS sample peak, about -1 dBTP. ~5 ms delay.
registerProcessor('gm-limiter', class extends AudioWorkletProcessor {
  constructor() { super(); this.n = Math.round(sampleRate * 0.005); this.d = [new Float32Array(this.n), new Float32Array(this.n)]; this.w = 0; this.q = new Float32Array(this.n + 1); this.g = 1; this.c = 0.72; this.rel = 1 - Math.exp(-1 / (sampleRate * 0.09)); this.hold = 0; this.t = 1; }
  process([inp], [out]) {
    if (!inp.length) return true; const L = inp[0], R = inp[1] || L, oL = out[0], oR = out[1] || oL, n = this.n;
    for (let i = 0; i < L.length; i++) {
      const p = Math.max(Math.abs(L[i]), Math.abs(R[i])), need = p > this.c ? this.c / p : 1;
      if (need <= this.t) { this.t = need; this.hold = n; } else if (this.hold > 0) this.hold--; else this.t += (1 - this.t) * this.rel;
      this.g += this.t < this.g ? (this.t - this.g) * 0.022 : (this.t - this.g) * 0.01;
      const a = this.d[0][this.w], b = this.d[1][this.w]; this.d[0][this.w] = L[i]; this.d[1][this.w] = R[i]; this.w = (this.w + 1) % n;
      const k = Math.min(this.g, this.c / Math.max(this.c, Math.abs(a), Math.abs(b))); oL[i] = a * k; oR[i] = b * k;
    }
    return true;
  }
});
