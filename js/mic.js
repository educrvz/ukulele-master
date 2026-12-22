/* Microphone input, recording, and the listening checks that verify what was actually played. */
(function () {
  const U = window.UKE;

  const Mic = {
    stream: null, timer: null, rec: null, chunks: [], request: 0, opening: false,
    async start(onFrame, record) {
      if (this.stream) this.stop();
      const request = ++this.request;
      Snd.setSession?.('play-and-record');
      const ctx = Snd.ensure('play-and-record');
      this.opening = true;
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      } catch (err) {
        if (request === this.request) Snd.setSession?.('playback');
        if (request !== this.request) return;
        throw err;
      } finally {
        if (request === this.request) this.opening = false;
      }
      // Permission may arrive after Back, Stop or a second attempt.
      if (request !== this.request) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.stream = stream;
      if (ctx.state !== 'running') { try { await ctx.resume(); } catch (e) {} }
      try { this.listen(ctx, onFrame, record); }
      catch (err) { this.stop(); throw err; }
    },
    listen(ctx, onFrame, record) {
      const src = ctx.createMediaStreamSource(this.stream);
      const a1 = ctx.createAnalyser(); a1.fftSize = 2048; a1.smoothingTimeConstant = 0;
      const a2 = ctx.createAnalyser(); a2.fftSize = 8192; a2.smoothingTimeConstant = 0;
      src.connect(a1); src.connect(a2);
      this.src = src;
      const sr = ctx.sampleRate;
      const tbuf = new Float32Array(a1.fftSize), db1 = new Float32Array(a1.frequencyBinCount), mag1 = new Float32Array(a1.frequencyBinCount);
      const db2 = new Float32Array(a2.frequencyBinCount), mag2 = new Float32Array(a2.frequencyBinCount);
      const an = new DSP.FrameAnalyzer(sr, a1.fftSize);
      const t0 = performance.now();
      let readSpectrum = false;
      const chroma = (maxHz) => {
        if (!readSpectrum) {
          a2.getFloatFrequencyData(db2);
          for (let k = 0; k < mag2.length; k++) mag2[k] = Math.pow(10, db2[k] / 20);
          readSpectrum = true;
        }
        return DSP.chroma(maxHz ? mag2.subarray(0, Math.ceil(maxHz * a2.fftSize / sr)) : mag2, sr, a2.fftSize);
      };
      this.timer = setInterval(() => {
        readSpectrum = false;
        a1.getFloatTimeDomainData(tbuf);
        a1.getFloatFrequencyData(db1);
        for (let k = an.k0; k <= an.k1; k++) mag1[k] = Math.pow(10, db1[k] / 20);
        onFrame(an.frame(tbuf, mag1, performance.now() - t0, chroma));
      }, 30);
      const chunks = this.chunks = [];
      if (record && window.MediaRecorder) {
        try {
          this.rec = new MediaRecorder(this.stream);
          this.rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
          this.rec.start();
        } catch (e) { this.rec = null; }
      }
    },
    /* Stops listening; resolves with the recorded audio Blob (or null). */
    stop() {
      this.request++; this.opening = false;
      clearInterval(this.timer); this.timer = null;
      const { src, stream, rec, chunks } = this;
      this.src = this.stream = this.rec = null;
      this.chunks = [];
      if (src) { try { src.disconnect(); } catch (e) {} }
      // The recorder can finish after a new exercise starts. Release only this
      // session's tracks and assemble only this session's audio.
      const result = new Promise((res) => {
        if (rec && rec.state !== 'inactive') {
          rec.onstop = () => res(new Blob(chunks, { type: (chunks[0] && chunks[0].type) || rec.mimeType || 'audio/mp4' }));
          rec.stop();
        } else res(null);
      });
      if (stream) stream.getTracks().forEach((track) => track.stop());
      Snd.setSession?.('playback');
      if (Snd.ctx && Snd.ctx.state !== 'running') { try { Snd.ctx.resume().catch(() => {}); } catch (e) {} }
      return result;
    },
    get on() { return this.opening || !!this.timer; },
  };

  /* A frame counts as "a note is sounding" only if it has a clear pitch and stands out from the room's background. */
  const loud = (fr) => fr.rms > Math.max(0.006, 2.5 * (fr.floor || 0));
  const voiced = (fr) => fr.midi && fr.clarity > 0.8 && loud(fr);
  const CHORD_MIN = 0.78; // compressed-chroma cosine fit minimum for multi-chord identification
  const STRUM_CHORD_MIN = 0.72; // single-chord strum counter tolerance (e.g. strumming while counting softly)
  const CHORD_ENERGY_MIN = 0.45; // minimum linear chroma share inside a 3-note chord (rejects broadband speech)
  const CHORD4_ENERGY_MIN = 0.50; // minimum linear chroma share inside a 4-note chord (4/12 bins = 0.33 uniform)

  /* Shared chord matcher for StrumCheck, ChordsCheck, ChangesCheck, and KidChordCheck:
     uses log-compressed chroma so a quieter fretted string (like B♭4 on C7 or F4 on Fadd9/F) is not drowned out
     by open C4 body resonance, while linear chordEnergy still rejects broadband speech and room noise. */
  function matchChord(acc, cands, opts) {
    const comp = DSP.compressChroma(acc);
    let best = null, bs = -1, second = -1;
    for (const c of cands) {
      const s = DSP.cosine(comp, c.t);
      if (s > bs) { second = bs; bs = s; best = c; }
      else if (s > second) second = s;
    }
    if (!best) return null;
    const energy = DSP.chordEnergy(acc, best.midi);
    const pcs = new Set(best.midi.map(U.pc)).size;
    const minFit = (opts && opts.minFit) || CHORD_MIN;
    const minEnergy = (opts && opts.minEnergy) || (pcs >= 4 ? CHORD4_ENERGY_MIN : CHORD_ENERGY_MIN);
    return { id: best.id, fit: bs, energy, diff: second >= 0 ? bs - second : 1, ok: bs >= minFit && energy >= minEnergy };
  }

  /* Tuner: every open string must sit within ±10 cents for about a quarter of a second.
     A plucked string holds its pitch; a voice or a bump does not. So the needle only moves once the last few
     frames agree with each other to within a quarter of a semitone, and it shows their middle value. */
  function TuneCheck() {
    this.k = 'tune'; this.ok = [false, false, false, false]; this.hold = 0; this.cur = null; this.done = false; this.pass = false;
    this.recent = []; this.gap = 0;
  }
  TuneCheck.prototype.feed = function (fr) {
    if (!voiced(fr)) {
      this.hold = 0; this.recent = [];
      if (++this.gap > 12) this.cur = null; // keep the last reading on screen for a moment, then rest
      return;
    }
    this.gap = 0;
    const r = this.recent; r.push(fr.midi); if (r.length > 5) r.shift();
    if (r.length < 4 || Math.max(...r) - Math.min(...r) > 0.25) { this.hold = 0; return; }
    const midi = r.slice().sort((a, b) => a - b)[r.length >> 1];
    let s = 0, best = 99;
    U.OPEN.forEach((m, i) => { const d = Math.abs(midi - m); if (d < best) { best = d; s = i; } });
    if (best > 2.5) { this.cur = null; this.hold = 0; return; }
    const cents = (midi - U.OPEN[s]) * 100;
    this.cur = { s, cents };
    if (Math.abs(cents) <= 10) { if (++this.hold >= 6) this.ok[s] = true; } else this.hold = 0;
    if (this.ok.every(Boolean)) this.done = this.pass = true;
  };
  TuneCheck.prototype.progress = function () { return this.ok.filter(Boolean).length / 4; };

  /* A sequence of single notes (also used to hear each string of a held chord).
     Verifies exact octave & pitch (±35 cents), clean un-buzzy tone (clarity >= 0.84, tonal spectrum),
     steady ringing sustain (5 clean frames ~150 ms, spread <= 25 cents), and true separate re-plucks
     for repeated notes so one ringing string can never double-count and muted/buzzy thuds are rejected. */
  const NOTE_CLARITY_MIN = 0.84;
  const NOTE_FLAT_MAX = 0.55;
  const NOTE_CENTS_TOL = 0.35;
  const NOTE_STABLE_FRAMES = 5;
  const NOTE_SPREAD_MAX = 0.25;

  function NotesCheck(midis) {
    this.k = 'notes'; this.seq = midis; this.i = 0;
    this.recent = []; this.wrongRecent = [];
    this.sawRepluck = false; this.lastHitT = -1e9; this.minRms = Infinity; this.onsetT = -1e9; this.quietFrames = 0;
    this.attemptActive = false; this.attemptClean = false; this.attemptFrames = 0;
    this.heard = null; this.issue = null; this.cents = 0; this.rejected = 0;
    this.done = false; this.pass = false;
  }
  NotesCheck.prototype.feed = function (fr) {
    if (this.done) return;
    const tgt = this.seq[this.i];
    const repeat = this.i > 0 && this.seq[this.i - 1] === tgt;
    const isLoud = loud(fr);
    let freshAttack = false;

    if (this.i > 0 && fr.t - this.lastHitT >= 150) {
      if (fr.rms < this.minRms) this.minRms = fr.rms;
      if (!isLoud || !fr.midi || fr.clarity < 0.72) {
        if (++this.quietFrames >= 4) this.sawRepluck = true;
      } else {
        this.quietFrames = 0;
      }
      if (fr.onset) this.onsetT = fr.t;
      if (fr.t - this.onsetT <= 90 && fr.rms >= Math.max(0.010, this.minRms * 1.5)) {
        this.sawRepluck = true;
        freshAttack = true;
      }
    }

    if (repeat && !this.sawRepluck) {
      if (!isLoud) { this.attemptActive = false; this.attemptClean = false; this.attemptFrames = 0; }
      return;
    }

    if (freshAttack || (isLoud && !this.attemptActive)) {
      this.attemptActive = true;
      this.attemptClean = false;
      this.attemptFrames = 1;
    } else if (this.attemptActive) {
      if (isLoud) this.attemptFrames++;
      else {
        if (!this.attemptClean && this.attemptFrames >= 2) {
          this.issue = 'unclear';
          this.heard = null;
          this.cents = 0;
          this.rejected++;
        }
        this.attemptActive = false; this.attemptClean = false; this.attemptFrames = 0;
      }
    }

    const clean = Boolean(fr.midi && fr.clarity >= NOTE_CLARITY_MIN && isLoud && (fr.flat || 0) < NOTE_FLAT_MAX);
    if (!clean) {
      this.recent = [];
      this.wrongRecent = [];
      if (!isLoud && this.issue !== 'wrong') this.heard = null;
      return;
    }

    const diff = fr.midi - tgt;
    const absDiff = Math.abs(diff);
    this.heard = Math.round(fr.midi);

    if (absDiff <= NOTE_CENTS_TOL) {
      this.wrongRecent = [];
      this.recent.push(fr.midi);
      if (this.recent.length > NOTE_STABLE_FRAMES) this.recent.shift();
      if (this.recent.length >= NOTE_STABLE_FRAMES && (Math.max(...this.recent) - Math.min(...this.recent)) <= NOTE_SPREAD_MAX) {
        this.i++;
        this.recent = []; this.wrongRecent = [];
        this.sawRepluck = false; this.lastHitT = fr.t; this.minRms = fr.rms; this.onsetT = -1e9; this.quietFrames = 0;
        this.attemptClean = true;
        this.issue = 'good'; this.cents = 0;
        if (this.i >= this.seq.length) this.done = this.pass = true;
      }
    } else {
      this.recent = [];
      this.wrongRecent.push(fr.midi);
      if (this.wrongRecent.length > 4) this.wrongRecent.shift();
      if (this.wrongRecent.length >= 3 && (Math.max(...this.wrongRecent) - Math.min(...this.wrongRecent)) <= NOTE_SPREAD_MAX) {
        this.attemptClean = true;
        if (absDiff <= 0.85) {
          this.issue = 'tune';
          this.cents = Math.round(diff * 100);
        } else {
          this.issue = 'wrong';
          this.cents = 0;
          this.heard = Math.round(this.wrongRecent[this.wrongRecent.length - 1]);
        }
      }
    }
  };
  NotesCheck.prototype.progress = function () { return this.i / this.seq.length; };

  /* Counts strums; optionally requires an even pulse.
     A sudden sound is only a candidate. It counts as a strum once the next tenth of a second confirms it:
     the sound must keep ringing (a tap or a click dies at once) and, when the exercise names its chords,
     it must contain that chord's notes (talking, counting aloud and room noise do not). */
  // Compare the requested chord to its closest beginner alternatives. A good fit
  // against just one template can let all four open strings pass as a fretted chord.
  const beginnerChords = ['C6', 'Fadd9', 'C7', 'C', 'F', 'Am', 'G'];
  function StrumCheck(n, even, chords, target) {
    this.k = 'strum'; this.n = n; this.even = even; this.times = []; this.done = false; this.pass = false; this.stats = null;
    this.target = target; this.last = null;
    this.requireOpenG = target === 'C6' || target === 'Fadd9';
    this.frettedG = target === 'Am' || target === 'F';
    const ids = target ? [...new Set([target, ...beginnerChords, ...(chords || [])])] : (chords || []);
    // Chroma cannot distinguish two voicings of C. Do not compare the target
    // against an identical pitch-class set (that would force a permanent tie).
    const signature = (id) => [...new Set(U.CHORDS[id].midi.map(U.pc))].sort().join(',');
    this.cands = ids.filter((id) => !target || id === target || signature(id) !== signature(target))
      .map((id) => ({ id, t: DSP.chordTemplate(U.CHORDS[id].midi), midi: U.CHORDS[id].midi }));
    this.pending = null; this.rejected = 0;
    this.trace = []; // why each candidate was or was not counted; read by the tests and handy when calibrating
  }
  StrumCheck.prototype.settle = function () {
    const p = this.pending; this.pending = null;
    if (!p || p.n < 2) return;
    // Strings keep ringing after the attack. A tap or a click vanishes at once; a long swell is not a strum either.
    const after = p.rms / p.n / p.peak, rings = after >= 0.25 && after <= 2.5;
    // With named chords: must match both chord shape (cosine) and chord pitch-class energy (rejects speech formants).
    const hasOpenG = p.openG / p.n >= 0.035;
    const candidates = this.frettedG && !hasOpenG
      ? this.cands.filter((c) => c.id !== 'C6' && c.id !== 'Fadd9')
      : this.cands;
    const m = candidates.length ? matchChord(p.acc, candidates, candidates.length === 1 ? { minFit: STRUM_CHORD_MIN, minEnergy: 0.41 } : null) : null;
    this.last = m && m.ok ? m.id : null;
    const targetMatch = !this.target || (m.id === this.target && m.diff >= 0.006 &&
      (!this.requireOpenG || hasOpenG));
    // A loud A string can make open GCEA score closer to Am. Check the
    // fundamentals directly before discarding the stroke. This exception
    // applies only to open strums, never to fretted chords or single notes.
    const low = p.fundamentals;
    const openStroke = this.target === 'C6' && low &&
      low[7] >= .035*p.n && low[0] >= .008*p.n && low[4] >= .06*p.n && low[9] >= .065*p.n &&
      low[4] > low[5] && low[9] > low[10] &&
      low[7]+low[0]+low[4]+low[9] >= .55*p.n &&
      DSP.chordEnergy(p.acc, U.CHORDS.C6.midi) >= .50 &&
      DSP.cosine(DSP.compressChroma(p.acc), this.cands[0].t) >= .69;
    if (openStroke) this.last = 'C6';
    const match = m === null ? p.flat / p.n < 0.75 : (m.ok && targetMatch) || !!openStroke;
    this.trace.push({ t: Math.round(p.t), fit: m === null ? null : +m.fit.toFixed(2), energy: m === null ? null : +m.energy.toFixed(2), after: +after.toFixed(2), ok: rings && match });
    if (this.trace.length > 80) this.trace.shift();
    if (!rings || !match) { this.rejected++; return; }
    this.times.push(p.t);
    if (this.times.length >= this.n) {
      this.stats = DSP.pulseStats(this.times);
      this.done = true;
      this.pass = !this.even || this.stats.cv < 0.3;
    }
  };
  StrumCheck.prototype.feed = function (fr) {
    if (this.done) return;
    if (fr.onset) { this.settle(); if (!this.done) this.pending = { t: fr.t, peak: fr.rms, acc: new Float32Array(12), n: 0, rms: 0, flat: 0, openG: 0 }; return; }
    const p = this.pending;
    if (!p) return;
    if (fr.t - p.t < (this.target ? 75 : 45)) { p.peak = Math.max(p.peak, fr.rms); return; }
    // The C string's third harmonic (G5) can make Am sound like C6 or F like
    // Fadd9. Require some G4 in the fundamental band as well as the full fit.
    if (this.requireOpenG || this.frettedG) {
      const low = fr.chroma(510);
      p.openG += low[U.pc(U.OPEN[0])];
      if (this.target === 'C6') {
        p.fundamentals ||= new Float32Array(12);
        for (let i = 0; i < 12; i++) p.fundamentals[i] += low[i];
      }
    }
    const c = fr.chroma();
    for (let i = 0; i < 12; i++) p.acc[i] += c[i];
    p.rms += fr.rms; p.flat += fr.flat || 0;
    if (++p.n >= 4) this.settle();
  };
  StrumCheck.prototype.progress = function () { return Math.min(1, this.times.length / this.n); };

  /* A chord sequence. Requires `per` clean strums per box (default 1; 2 for two-strum chord-change drills).
     Checks ring, room floor, cosine fit, and chord-energy concentration so talking and taps never advance it. */
  function ChordsCheck(ids, per) {
    this.k = 'chords'; this.seq = ids; this.per = Math.max(1, Number(per) || 1);
    this.i = 0; this.hits = ids.map(() => 0); this.last = null; this.pending = null; this.rejected = 0; this.done = false; this.pass = false;
    this.cands = [...new Set(ids)].map((id) => ({ id, t: DSP.chordTemplate(U.CHORDS[id].midi), midi: U.CHORDS[id].midi }));
  }
  ChordsCheck.prototype.classify = function () {
    const p = this.pending; this.pending = null;
    if (!p || p.n < 4) return;
    const after = p.rms / p.n / p.peak, rings = after >= 0.16 && after <= 2.8;
    const m = matchChord(p.acc, this.cands);
    if (!rings || !m || !m.ok || (this.cands.length > 1 && m.diff < 0.012)) { this.rejected++; return; }
    const best = m.id;
    this.last = best;
    // A fresh attack after a full box can start the next box even if its chord repeats.
    if (best === this.seq[this.i + 1] && this.hits[this.i] >= this.per) { this.i++; this.hits[this.i] = 1; }
    else if (best === this.seq[this.i]) this.hits[this.i]++;
    else if (this.hits[this.i] < this.per) this.hits[this.i] = 0;
    if (this.i === this.seq.length - 1 && this.hits[this.i] >= this.per) this.done = this.pass = true;
  };
  ChordsCheck.prototype.feed = function (fr) {
    if (this.done) return;
    if (fr.onset) { this.classify(); if (!this.done) this.pending = { t: fr.t, peak: fr.rms, acc: new Float32Array(12), n: 0, rms: 0 }; return; }
    const p = this.pending;
    if (!p) return;
    if (fr.t - p.t < 90) { p.peak = Math.max(p.peak, fr.rms); return; }
    if (!loud(fr)) return;
    const c = fr.chroma();
    for (let i = 0; i < 12; i++) p.acc[i] += c[i];
    p.rms += fr.rms;
    if (++p.n >= 4) this.classify();
  };
  ChordsCheck.prototype.progress = function () {
    const done = this.hits.reduce((sum, h) => sum + Math.min(this.per, h), 0);
    return done / (this.seq.length * this.per);
  };

  /* Hands-free alternating chord-change counter for timed drills (30s bonus & 60s changes).
     Counts each clean switch A → B or B → A automatically; ignores repeated strums of the same chord,
     desk taps, room noise, talking, and unrelated chords. */
  function ChangesCheck(a, b) {
    this.k = 'changes'; this.pair = [a, b];
    this.count = 0; this.last = null; this.next = null; this.heard = null;
    this.rejected = 0; this.pending = null; this.done = false; this.pass = false;
    this.cands = [a, b].map((id) => ({ id, t: DSP.chordTemplate(U.CHORDS[id].midi), midi: U.CHORDS[id].midi }));
  }
  ChangesCheck.prototype.settle = function () {
    const p = this.pending; this.pending = null;
    if (!p || p.n < 2) return;
    const after = p.rms / p.n / p.peak, rings = after >= 0.2 && after <= 2.5;
    const m = matchChord(p.acc, this.cands);
    if (!rings || !m || !m.ok || m.diff < 0.015) { this.rejected++; return; }
    const best = m.id;
    this.heard = best;
    if (this.last === null) {
      this.last = best;
      this.next = best === this.pair[0] ? this.pair[1] : this.pair[0];
      return;
    }
    if (best !== this.last) {
      this.count++;
      this.last = best;
      this.next = best === this.pair[0] ? this.pair[1] : this.pair[0];
    }
  };
  ChangesCheck.prototype.feed = function (fr) {
    if (this.done) return;
    if (fr.onset) { this.settle(); this.pending = { t: fr.t, peak: fr.rms, acc: new Float32Array(12), n: 0, rms: 0 }; return; }
    const p = this.pending;
    if (!p) return;
    if (fr.t - p.t < 65) { p.peak = Math.max(p.peak, fr.rms); return; }
    if (!loud(fr)) return;
    const c = fr.chroma();
    for (let i = 0; i < 12; i++) p.acc[i] += c[i];
    p.rms += fr.rms;
    if (++p.n >= 4) this.settle();
  };
  ChangesCheck.prototype.flush = function () { this.settle(); };

  /* Single-round kid chord verifier: uses the same ring-decay, loud(fr), and matchChord() pipeline
     as ChordsCheck so talking, desk taps, room noise, and wrong chords never earn stars. */
  function KidChordCheck(chord, distractors) {
    this.k = 'kid-chord';
    this.reset(chord, distractors);
  }
  KidChordCheck.prototype.reset = function (chord, distractors) {
    this.target = chord;
    const ch = U.CHORDS[chord];
    const pool = [chord, ...(distractors || ['Fadd9', 'C7', 'Am', 'C', 'G']).filter((id) => id !== chord && U.CHORDS[id])];
    if (ch && ch.frets.some((f) => f > 0) && U.CHORDS.C6 && !pool.includes('C6')) pool.push('C6');
    this.cands = [...new Set(pool)].filter((id) => U.CHORDS[id]).map((id) => ({ id, t: DSP.chordTemplate(U.CHORDS[id].midi), midi: U.CHORDS[id].midi }));
    const fretted = ch ? ch.frets.map((f, i) => (f > 0 ? i : -1)).filter((i) => i >= 0) : [];
    this.singleMidi = fretted.length === 1 ? ch.midi[fretted[0]] : null;
    this.noteRecent = [];
    this.hits = 0; this.heard = null; this.rejected = 0; this.pending = null; this.done = false; this.pass = false;
  };
  KidChordCheck.prototype.classify = function () {
    const p = this.pending; this.pending = null;
    if (!p || p.n < 3) return;
    const after = p.rms / p.n / p.peak, rings = after >= 0.16 && after <= 2.8;
    const m = matchChord(p.acc, this.cands);
    const clear = m && m.ok && (this.cands.length <= 1 || m.diff >= 0.006);
    if (!rings || !clear) { this.heard = null; this.rejected++; return; }
    this.heard = m.id;
    if (m.id === this.target) {
      this.hits++;
      this.done = this.pass = true;
    } else {
      this.rejected++;
    }
  };
  KidChordCheck.prototype.feed = function (fr) {
    if (this.done) return;
    if (this.singleMidi && fr.midi && fr.clarity >= NOTE_CLARITY_MIN && loud(fr) && (fr.flat || 0) < NOTE_FLAT_MAX && Math.abs(fr.midi - this.singleMidi) <= 0.42) {
      this.noteRecent.push(fr.midi);
      if (this.noteRecent.length > NOTE_STABLE_FRAMES) this.noteRecent.shift();
      if (this.noteRecent.length >= NOTE_STABLE_FRAMES && (Math.max(...this.noteRecent) - Math.min(...this.noteRecent)) <= NOTE_SPREAD_MAX) {
        this.heard = this.target;
        this.hits++;
        this.done = this.pass = true;
        return;
      }
    } else if (!loud(fr) || (fr.midi && this.singleMidi && Math.abs(fr.midi - this.singleMidi) > 0.45)) {
      this.noteRecent = [];
    }
    if (fr.onset) { this.classify(); if (!this.done) this.pending = { t: fr.t, peak: fr.rms, acc: new Float32Array(12), n: 0, rms: 0 }; return; }
    const p = this.pending;
    if (!p) return;
    if (fr.t - p.t < 75) { p.peak = Math.max(p.peak, fr.rms); return; }
    if (!loud(fr)) return;
    const c = fr.chroma();
    for (let i = 0; i < 12; i++) p.acc[i] += c[i];
    p.rms += fr.rms;
    if (++p.n >= 4) this.classify();
  };
  KidChordCheck.prototype.progress = function () { return this.done ? 1 : 0; };

  // One event per audible attack. Rests and count-ins belong to the guide, never
  // to the score. Each attack gets a new detector so ringing strings cannot finish
  // the next event, especially the first pluck following a held chord.
  function JourneyCheck(events, even) {
    this.k = 'journey'; this.events = events.filter((e) => !e.rest); this.even = even;
    this.i = 0; this.times = []; this.stats = null; this.attempt = null;
    this.done = false; this.pass = false; this.rejected = 0; this.last = null;
  }
  JourneyCheck.prototype.feed = function (fr) {
    if (this.done || !this.events.length) return;
    const event = this.events[this.i];
    if (!event.note && !event.chord) return;
    if (fr.onset) {
      if (this.attempt) this.rejected++;
      this.start = fr.t;
      this.attempt = event.note
        ? new NotesCheck([U.OPEN[event.note[0]] + event.note[1]])
        : new StrumCheck(1, false, null, event.chord);
    }
    const a = this.attempt;
    if (!a) return;
    a.feed(fr);
    if (!a.pass && !a.rejected && fr.t - this.start < 450) return;
    this.attempt = null;
    this.last = event.note ? a.heard : a.last;
    if (!a.pass) { this.rejected++; return; }
    this.times.push(this.start);
    if (++this.i === this.events.length) {
      this.stats = DSP.pulseStats(this.times);
      this.done = true;
      this.pass = !this.even || this.times.length < 3 || this.stats.cv < 0.3;
    }
  };
  JourneyCheck.prototype.progress = function () { return this.events.length ? this.i / this.events.length : 0; };

  function makeCheck(spec) {
    if (spec.k === 'tune') return new TuneCheck();
    if (spec.k === 'strings') return new NotesCheck(U.CHORDS[spec.chord].midi);
    if (spec.k === 'notes') return new NotesCheck(spec.seq.map(([s, f]) => U.OPEN[s] + f));
    if (spec.k === 'strum') return new StrumCheck(spec.n, spec.even, spec.chords, spec.target);
    if (spec.k === 'journey') return new JourneyCheck(spec.events, spec.even);
    if (spec.k === 'changes') return new ChangesCheck(spec.pair[0], spec.pair[1]);
    if (spec.k === 'kid-chord') return new KidChordCheck(spec.chord, spec.distractors);
    return new ChordsCheck(spec.seq, spec.per);
  }

  /* Recordings live in IndexedDB on this device only. */
  const Store = {
    db() {
      return new Promise((res, rej) => {
        const r = indexedDB.open(window.UkeProfile?.recordings || 'uke-master', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('rec', { keyPath: 'id' });
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
    },
    async put(rec) { const d = await this.db(); return new Promise((res) => { const tx = d.transaction('rec', 'readwrite'); tx.objectStore('rec').put(rec); tx.oncomplete = res; tx.onerror = res; }); },
    async all() { const d = await this.db(); return new Promise((res) => { const q = d.transaction('rec').objectStore('rec').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); }); },
    async del(id) { const d = await this.db(); return new Promise((res) => { const tx = d.transaction('rec', 'readwrite'); tx.objectStore('rec').delete(id); tx.oncomplete = res; }); },
  };

  window.Mic = Mic;
  window.makeCheck = makeCheck;
  window.RecStore = Store;
})();
