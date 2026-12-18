/* Pure signal-processing helpers (no browser APIs) so they can be tested in Node. */
(function (root) {
  const DSP = {};

  DSP.rms = function (buf) {
    let s = 0;
    for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
    return Math.sqrt(s / buf.length);
  };

  DSP.freqToMidi = (f) => 69 + 12 * Math.log2(f / 440);
  DSP.midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

  /* McLeod-style pitch detection (normalised square difference). Range ~180–1200 Hz. */
  DSP.detectPitch = function (buf, sr) {
    const n = buf.length;
    const rms = DSP.rms(buf);
    if (rms < 0.003) return { freq: 0, clarity: 0, rms };
    const minLag = Math.max(2, Math.floor(sr / 1200));
    const maxLag = Math.min(Math.floor(sr / 180), (n >> 1) - 1);
    const nsdf = new Float32Array(maxLag + 2);
    for (let lag = minLag - 1; lag <= maxLag + 1; lag++) {
      let acf = 0, m = 0;
      for (let i = 0; i < n - lag; i++) {
        const a = buf[i], b = buf[i + lag];
        acf += a * b;
        m += a * a + b * b;
      }
      nsdf[lag] = m > 0 ? (2 * acf) / m : 0;
    }
    const peaks = [];
    let best = 0;
    for (let lag = minLag; lag <= maxLag; lag++) {
      const v = nsdf[lag];
      if (v > 0 && v > nsdf[lag - 1] && v >= nsdf[lag + 1]) {
        peaks.push(lag);
        if (v > best) best = v;
      }
    }
    if (!peaks.length) return { freq: 0, clarity: 0, rms };
    const thr = best * 0.9;
    let lag = peaks[0];
    for (const p of peaks) if (nsdf[p] >= thr) { lag = p; break; }
    const a = nsdf[lag - 1], b = nsdf[lag], c = nsdf[lag + 1];
    const den = a - 2 * b + c;
    const shift = den !== 0 ? (0.5 * (a - c)) / den : 0;
    return { freq: sr / (lag + shift), clarity: b, rms };
  };

  /* 12-bin chroma from a linear magnitude spectrum. Focuses on ukulele chord fundamentals + 2nd harmonics
     (220–1150 Hz) so 3rd/5th non-chord overtones above 1150 Hz do not pollute close chords (e.g. C7 vs C, Fadd9 vs C6). */
  DSP.chroma = function (mag, sr, fftSize) {
    const c = new Float32Array(12);
    const binHz = sr / fftSize;
    const k0 = Math.ceil(220 / binHz), k1 = Math.min(mag.length - 1, Math.floor(1150 / binHz));
    for (let k = k0; k <= k1; k++) {
      const hz = k * binHz;
      const midi = DSP.freqToMidi(hz);
      const r = Math.round(midi);
      const d = Math.abs(midi - r);
      if (d < 0.42) {
        const wHz = hz <= 980 ? 1 : Math.max(0.2, 1 - (hz - 980) / 210);
        const wTone = d < 0.25 ? 1 : 1 - (d - 0.25) / 0.25;
        c[((r % 12) + 12) % 12] += mag[k] * wHz * wTone;
      }
    }
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += c[i];
    if (sum > 0) for (let i = 0; i < 12; i++) c[i] /= sum;
    return c;
  };

  /* Log-compressed chroma (MIR standard): lifts quieter fretted strings (e.g. B♭4 in C7, F4 in Fadd9/F)
     so natural ukulele C4 body resonance cannot drown them out in cosine matching. */
  DSP.compressChroma = function (acc, gamma) {
    const g = gamma || 16;
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += acc[i];
    const out = new Float32Array(12);
    if (!sum) return out;
    for (let i = 0; i < 12; i++) out[i] = Math.log1p(g * (acc[i] / sum));
    return out;
  };

  /* Expected compressed chroma for a chord's unique pitch classes (+ light fifth overtone). */
  DSP.chordTemplate = function (midis) {
    const t = new Float32Array(12);
    const seen = {};
    for (const m of midis) {
      const pc = ((m % 12) + 12) % 12;
      if (!seen[pc]) { seen[pc] = 1; t[pc] = 1.0; }
      t[(pc + 7) % 12] += 0.05;
    }
    return DSP.compressChroma(t, 16);
  };

  DSP.cosine = function (a, b) {
    let ab = 0, aa = 0, bb = 0;
    for (let i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
    return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
  };

  /* Share of total 12-bin chroma energy landing on a chord's pitch classes (0..1).
     Ukulele strums concentrate >= 0.48–0.88 of their energy in the chord; broadband speech stays ~0.25–0.42. */
  DSP.chordEnergy = function (chroma, midis) {
    let tot = 0, hit = 0;
    const seen = {};
    for (let i = 0; i < 12; i++) tot += chroma[i];
    if (!tot) return 0;
    for (const m of midis) {
      const pc = ((m % 12) + 12) % 12;
      if (!seen[pc]) { seen[pc] = 1; hit += chroma[pc]; }
    }
    return hit / tot;
  };

  /* Onset (strum / pluck) detector based on spectral flux of successive magnitude frames. */
  /* The flux of steady noise is not zero: frame to frame, random bins rise by about a quarter of the total, all the
     time. A fixed threshold therefore fires on any room that is not silent. So the threshold adapts: an onset must
     stand well above the flux this room has been producing over the last second, and above its background level. */
  DSP.OnsetDetector = function (opts) {
    this.prev = null;
    this.lastT = -1e9;
    this.ratio = (opts && opts.ratio) || 0.35;      // minimum rise, as a share of the previous frame's energy
    this.factor = (opts && opts.factor) || 2.2;     // …and this many times the recent typical rise
    this.refractory = (opts && opts.refractory) || 120;
    this.gate = (opts && opts.gate) || 0.004;       // absolute loudness below which nothing counts
    this.hist = [];                                 // recent flux ratios, about one second
    this.floor = 0;                                 // background loudness of this room
  };
  DSP.OnsetDetector.prototype.track = function (rms) {
    // Follows the quietest level heard: drops quickly, creeps up slowly (doubles in about 40 s) if the room gets louder.
    if (!this.floor) this.floor = Math.max(rms, 1e-4);
    else this.floor = rms < this.floor ? Math.max(1e-4, 0.7 * this.floor + 0.3 * rms) : this.floor * 1.0005;
    return this.floor;
  };
  DSP.OnsetDetector.prototype.process = function (mag, rms, tMs, k0, k1) {
    let flux = 0, prevE = 0;
    if (this.prev) {
      for (let k = k0; k <= k1; k++) {
        const d = mag[k] - this.prev[k];
        if (d > 0) flux += d;
        prevE += this.prev[k];
      }
    } else {
      this.prev = new Float32Array(mag.length);
    }
    this.prev.set(mag);
    const floor = this.track(rms);
    const r = prevE > 0 ? flux / prevE : 0;
    const h = this.hist, sorted = h.slice().sort((a, b) => a - b);
    const typical = sorted.length ? sorted[sorted.length >> 1] : 0;
    h.push(r); if (h.length > 33) h.shift();
    this.last = { ratio: r, typical };
    if (sorted.length < 8) return false;            // first quarter second: still learning the room
    if (rms < this.gate || rms < 1.6 * floor) return false;
    if (tMs - this.lastT < this.refractory) return false;
    if (r > Math.max(this.ratio, this.factor * typical + 0.1)) { this.lastT = tMs; return true; }
    return false;
  };

  /* 0 = a few clear tones (strings), 1 = hiss. Geometric mean over arithmetic mean of the spectrum. */
  DSP.flatness = function (mag, k0, k1) {
    let ls = 0, s = 0;
    for (let k = k0; k <= k1; k++) { const m = mag[k] + 1e-9; ls += Math.log(m); s += m; }
    const n = k1 - k0 + 1;
    return s > 0 ? Math.exp(ls / n) / (s / n) : 1;
  };

  /* Turns raw microphone data into one "frame" for the listening checks. Shared by js/mic.js (live) and the
     Node tests (offline), so both hear exactly the same thing. mag is a linear magnitude spectrum of tbuf. */
  DSP.FrameAnalyzer = function (sr, fftSize) {
    this.sr = sr;
    const binHz = sr / fftSize;
    this.k0 = Math.ceil(150 / binHz);
    this.k1 = Math.floor(5000 / binHz);
    this.onset = new DSP.OnsetDetector();
  };
  DSP.FrameAnalyzer.prototype.frame = function (tbuf, mag, tMs, chroma) {
    const p = DSP.detectPitch(tbuf, this.sr);
    const onset = this.onset.process(mag, p.rms, tMs, this.k0, this.k1);
    return {
      t: tMs, rms: p.rms, clarity: p.clarity, freq: p.freq, midi: p.freq ? DSP.freqToMidi(p.freq) : 0,
      onset, floor: this.onset.floor, flat: DSP.flatness(mag, this.k0, this.k1),
      chroma,
    };
  };

  /* Evenness of a list of onset times (ms): returns {bpm, cv}. */
  DSP.pulseStats = function (times) {
    if (times.length < 3) return { bpm: 0, cv: 1 };
    const iv = [];
    for (let i = 1; i < times.length; i++) iv.push(times[i] - times[i - 1]);
    const mean = iv.reduce((a, b) => a + b, 0) / iv.length;
    const sd = Math.sqrt(iv.reduce((a, b) => a + (b - mean) * (b - mean), 0) / iv.length);
    return { bpm: 60000 / mean, cv: sd / mean };
  };

  root.DSP = DSP;
  if (typeof module !== 'undefined') module.exports = DSP;
})(typeof window !== 'undefined' ? window : globalThis);
