/* Regression tests for the microphone listening checks. No browser, no microphone: synthetic sound is pushed
   through the app's real dsp.js and mic.js. Run:  node tests/listening.test.js

   The bug these guard against (2026-11-23): the strum counter reached 16/16 with nobody playing, because steady
   room noise and talking were counted as strums; the tuner needle moved for a voice. */
const H = require('./lib/audio-harness');
let fails = 0;
function check(name, ok, detail) { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || detail === undefined ? '' : ` — ${detail}`)); if (!ok) fails++; }

const every = (n, gap, start) => Array.from({ length: n }, (_, i) => (start || 2) + i * gap);
const gStrums = (n, gap, amp) => H.strums(4 + n * gap, every(n, gap).map((at) => ({ at, chord: 'G' })), amp);
const strumSpec = { k: 'strum', n: 16, even: true, chords: ['G'] };
const run = (spec, s) => { H.reseed(4242); return H.runCheck(spec, s); };
function needle(samples) { const c = H.makeCheck({ k: 'tune' }); let moved = 0; H.reseed(4242); H.feed(samples, (fr) => { c.feed(fr); if (c.cur) moved++; }); return { moved, ok: c.ok.filter(Boolean).length, pass: c.pass }; }

// ── nothing is playing: nothing may be counted
for (const [name, s] of [
  ['a quiet room', H.noise(20, 0.002)], ['a noisy room', H.noise(20, 0.010)], ['a loud fan', H.noise(20, 0.030)],
  ['mains hum', H.mix(H.hum(20, 0.02), H.noise(20, 0.003))],
  ['a room that gets louder', H.concat(H.noise(8, 0.004), H.noise(12, 0.02))],
  ['tapping on the desk', H.mix(H.taps(20, every(12, 1.2), 0.3), H.noise(20, 0.003))],
]) {
  const c = run(strumSpec, s);
  check(`strum counter stays at 0 in ${name}`, c.times.length === 0, `counted ${c.times.length}`);
  const t = needle(s);
  check(`tuner needle stays still in ${name}`, t.moved === 0 && t.ok === 0, `moved in ${t.moved} frames, ${t.ok} strings accepted`);
}

// ── talking: must not complete the exercise, must not tune a string
{
  const talk = H.mix(H.voice(20, 0.05), H.noise(20, 0.003));
  const c = run(strumSpec, talk);
  check('20 s of talking does not complete 16 strums', !c.done && c.times.length <= 3, `counted ${c.times.length}`);
  const t = needle(talk);
  check('talking does not move the tuner needle', t.moved === 0 && t.ok === 0, `moved in ${t.moved} frames`);
  const ch = run({ k: 'chords', seq: ['C', 'G', 'C', 'G'] }, talk);
  check('talking does not pass a chord-change check', !ch.pass);
}

// ── real playing must still be heard
{
  let c = run(strumSpec, H.mix(gStrums(16, 0.8), H.noise(18, 0.003)));
  check('16 even strums of G are counted and pass', c.pass && c.times.length === 16, `counted ${c.times.length}, pass ${c.pass}`);
  check('tempo is measured (about 75 per minute)', c.stats && Math.abs(c.stats.bpm - 75) < 3, c.stats && c.stats.bpm);

  c = run(strumSpec, H.mix(gStrums(16, 0.8, 0.05), H.noise(18, 0.010)));
  check('quiet strums in a noisy room are counted', c.times.length === 16, `counted ${c.times.length}`);

  c = run({ k: 'strum', n: 24, even: true, chords: ['C'] }, H.mix(H.strums(12, every(24, 0.3).map((at) => ({ at, chord: 'C' }))), H.noise(12, 0.003)));
  check('fast strums (0.3 s apart) are counted', c.times.length === 24, `counted ${c.times.length}`);

  // Counting "one, two, three, four" aloud, quietly, on the beat: every strum is still counted once.
  const beats = every(16, 0.8);
  const quietCount = H.mix(gStrums(16, 0.8), H.voice(18, 0.008, beats.map((b) => b + 0.02)), H.noise(18, 0.003));
  c = run({ k: 'strum', n: 40, chords: ['G'] }, quietCount);
  check('strumming while counting quietly on the beat: 16 strums, none extra', c.times.length === 16, `counted ${c.times.length}`);

  // Known limits, printed so they stay visible. A voice as loud as the ukulele, on top of the strum, blurs the
  // chord and hides some strums; non-stop talking over ringing strings can also add a few. The app therefore
  // asks the player to count in their head during a recorded strum check.
  c = run({ k: 'strum', n: 40, chords: ['G'] }, H.mix(gStrums(16, 0.8), H.voice(18, 0.03, beats.map((b) => b + 0.02)), H.noise(18, 0.003)));
  console.log(`INFO loud counting on the beat over 16 strums: counted ${c.times.length} (ideal 16)`);
  check('loud counting on the beat never adds strums', c.times.length <= 16, `counted ${c.times.length}`);
  c = run({ k: 'strum', n: 40, chords: ['G'] }, H.mix(gStrums(16, 0.8), H.voice(18, 0.03), H.noise(18, 0.003)));
  console.log(`INFO non-stop talking over 16 strums: counted ${c.times.length} (ideal 16)`);

  const uneven = [2, 2.5, 3.6, 4.0, 5.3, 5.8, 6.2, 7.5, 8.0, 9.4, 9.8, 10.3, 11.6, 12.0, 13.2, 13.7];
  c = run(strumSpec, H.mix(H.strums(18, uneven.map((at) => ({ at, chord: 'G' }))), H.noise(18, 0.003)));
  check('uneven strums are counted but do not pass the evenness test', c.done && !c.pass);

  c = run(strumSpec, H.mix(H.strums(18, every(16, 0.8).map((at) => ({ at, chord: 'Am' }))), H.noise(18, 0.003)));
  check('strumming the wrong chord (Am instead of G) does not complete it', !c.done, `counted ${c.times.length}`);
}

// ── every chord in the library is recognised as itself, so no lesson can become impossible
{
  const weak = [];
  for (const id of Object.keys(H.UKE.CHORDS)) {
    const c = run({ k: 'strum', n: 4, chords: [id] }, H.mix(H.strums(6, every(4, 0.8, 1.5).map((at) => ({ at, chord: id }))), H.noise(6, 0.003)));
    if (c.times.length !== 4) weak.push(`${id}:${c.times.length}`);
  }
  check('each of the 17 chords is counted when strummed', weak.length === 0, weak.join(' '));

  const bad = [];
  for (const d of H.UKE.DOSES) {
    if (!d.check || d.check.k !== 'chords') continue;
    const seq = d.check.seq, s = H.mix(H.strums(3 + seq.length * 1.2, seq.flatMap((ch, i) => [{ at: 1.5 + i * 1.2, chord: ch }, { at: 2.1 + i * 1.2, chord: ch }])), H.noise(3 + seq.length * 1.2, 0.003));
    if (!run(d.check, s).pass) bad.push(d.id);
  }
  check('every chord-sequence lesson passes when played correctly', bad.length === 0, 'doses ' + bad.join(' '));
  check('every strum lesson knows its chords', H.UKE.DOSES.filter((d) => d.check && d.check.k === 'strum').every((d) => d.check.chords && d.check.chords.length));

  // Regression: 2-strum-per-chord change lesson must NOT pass on 1 strum per chord, and MUST pass on 2 per chord.
  const oneEach = ['C', 'G', 'C', 'G'].map((chord, i) => ({ at: 1.5 + i * 1.4, chord }));
  const rOne = run({ k: 'chords', seq: ['C', 'G', 'C', 'G'], per: 2 }, H.mix(H.strums(8, oneEach), H.noise(8, 0.003)));
  check('2-strum chord-change check rejects playing only 1 strum per chord (C-G-C-G)', !rOne.pass && !rOne.done && rOne.i === 0 && rOne.hits[0] === 0, `i=${rOne.i} hits=${JSON.stringify(rOne.hits)} pass=${rOne.pass}`);

  const twoEach = ['C', 'C', 'G', 'G', 'C', 'C', 'G', 'G'].map((chord, i) => ({ at: 1.5 + i * 0.85, chord }));
  const rTwo = run({ k: 'chords', seq: ['C', 'G', 'C', 'G'], per: 2 }, H.mix(H.strums(10, twoEach), H.noise(10, 0.003)));
  check('2-strum chord-change check passes when 2 strums are played per chord', rTwo.pass && rTwo.done && rTwo.hits.every((h) => h >= 2), `i=${rTwo.i} hits=${JSON.stringify(rTwo.hits)} pass=${rTwo.pass}`);

  // Regression: talking must register 0 false chord hits in ChordsCheck (not even hits[0]=1)
  const talkLong = H.mix(H.voice(20, 0.05), H.noise(20, 0.003));
  const rTalkChords = run({ k: 'chords', seq: ['C', 'G', 'C', 'G'], per: 2 }, talkLong);
  check('20 s of talking registers 0 chord hits in ChordsCheck', !rTalkChords.pass && rTalkChords.hits.every((h) => h === 0) && rTalkChords.last === null, `hits=${JSON.stringify(rTalkChords.hits)} last=${rTalkChords.last}`);
}

// ── tuner and single notes
{
  const open = H.UKE.OPEN;
  let t = needle(H.mix(H.pluckedNotes(14, open.map((midi, i) => ({ at: 1.5 + i * 3, midi, ring: 2.8 }))), H.noise(14, 0.003)));
  check('four in-tune open strings pass the tuner', t.pass, `${t.ok} strings accepted`);
  t = needle(H.mix(H.pluckedNotes(14, open.map((midi, i) => ({ at: 1.5 + i * 3, midi: midi - 0.4, ring: 2.8 }))), H.noise(14, 0.003)));
  check('strings 40 cents flat move the needle but are not accepted', t.moved > 20 && t.ok === 0, `moved ${t.moved}, accepted ${t.ok}`);
  t = needle(H.mix(H.pluckedNotes(14, open.map((midi, i) => ({ at: 1.5 + i * 3, midi, ring: 2.8 })), 0.06), H.noise(14, 0.010)));
  check('the tuner still works in a noisy room', t.pass, `${t.ok} strings accepted`);

  const g = H.UKE.CHORDS.G.midi;
  let c = run({ k: 'strings', chord: 'G' }, H.mix(H.pluckedNotes(10, g.map((midi, i) => ({ at: 1.5 + i * 1.5, midi }))), H.noise(10, 0.003)));
  check('plucking the four strings of G in order passes', c.pass, `reached ${c.i}/4`);
  c = run({ k: 'strings', chord: 'G' }, H.mix(H.voice(15, 0.05), H.noise(15, 0.003)));
  check('talking does not pass a single-note check', !c.pass, `reached ${c.i}/4`);
}

// ── hands-free alternating chord-change counter (30s bonus & 60s changes)
{
  const altCG = ['C', 'G', 'C', 'G', 'C', 'G', 'C'].map((chord, i) => ({ at: 1.5 + i * 0.9, chord }));
  let c = run({ k: 'changes', pair: ['C', 'G'] }, H.mix(H.strums(9, altCG), H.noise(9, 0.003)));
  c.flush();
  check('alternating C and G counts 6 switches automatically', c.count === 6 && c.last === 'C' && c.next === 'G', `counted ${c.count}`);

  const repeats = ['C', 'C', 'C', 'G', 'G', 'C', 'C'].map((chord, i) => ({ at: 1.5 + i * 0.85, chord }));
  c = run({ k: 'changes', pair: ['C', 'G'] }, H.mix(H.strums(9, repeats), H.noise(9, 0.003)));
  c.flush();
  check('repeated strums on the same chord only count actual switches (2)', c.count === 2, `counted ${c.count}`);

  const fastCF = ['C', 'F', 'C', 'F', 'C', 'F', 'C', 'F', 'C'].map((chord, i) => ({ at: 1.5 + i * 0.55, chord }));
  c = run({ k: 'changes', pair: ['C', 'F'] }, H.mix(H.strums(8, fastCF), H.noise(8, 0.003)));
  c.flush();
  check('fast alternating C and F (0.55 s apart) counts 8 switches', c.count === 8, `counted ${c.count}`);

  const closePair = ['Am', 'F', 'Am', 'F', 'Am'].map((chord, i) => ({ at: 1.5 + i * 0.9, chord }));
  c = run({ k: 'changes', pair: ['Am', 'F'] }, H.mix(H.strums(7, closePair), H.noise(7, 0.003)));
  c.flush();
  check('close chord pair Am and F counts 4 switches', c.count === 4, `counted ${c.count}`);

  c = run({ k: 'changes', pair: ['C', 'G'] }, H.mix(H.voice(15, 0.05), H.noise(15, 0.003)));
  c.flush();
  check('talking does not rack up chord changes', c.count <= 1, `counted ${c.count}`);

  c = run({ k: 'changes', pair: ['C', 'G'] }, H.mix(H.taps(12, every(10, 0.9), 0.3), H.noise(12, 0.003)));
  c.flush();
  check('desk taps count 0 chord changes', c.count === 0, `counted ${c.count}`);

  const wrong = ['Dm', 'Bb', 'Dm', 'Bb'].map((chord, i) => ({ at: 1.5 + i * 0.9, chord }));
  c = run({ k: 'changes', pair: ['C', 'G'] }, H.mix(H.strums(6, wrong), H.noise(6, 0.003)));
  c.flush();
  check('unrelated chords (Dm/Bb) do not count as C/G changes', c.count === 0, `counted ${c.count}`);
}

// ── kid mini-games (Wake-Up, Red Light/Green Light, Blue+Green, Echo Bell)
// Regression (2026-12-07): kid-mic previously checked raw `fr.onset && loud`, counting any voice syllable,
// desk tap, or wrong chord as a correct star. KidChordCheck must require a real ringing target ukulele chord.
{
  const kidTalk = H.mix(H.voice(15, 0.05), H.noise(15, 0.003));
  const kidTaps = H.mix(H.taps(12, every(10, 1.0), 0.3), H.noise(12, 0.003));
  const kidNoise = H.noise(12, 0.015);
  const wrongG = H.mix(H.strums(8, every(4, 1.2, 1.5).map((at) => ({ at, chord: 'G' }))), H.noise(8, 0.003));

  for (const [chord, distractors] of [
    ['Fadd9', ['C7', 'Am', 'C', 'G']],
    ['C7', ['Fadd9', 'Am', 'C', 'G']],
    ['Am', ['F', 'C', 'G']],
    ['C', ['Fadd9', 'C7', 'Am', 'G']],
    ['F', ['Am', 'C', 'G']],
  ]) {
    const spec = { k: 'kid-chord', chord, distractors };
    const rTalk = run(spec, kidTalk);
    check(`kid-chord(${chord}) rejects 15 s of talking`, !rTalk.pass && rTalk.hits === 0, `hits=${rTalk.hits}`);
    const rTaps = run(spec, kidTaps);
    check(`kid-chord(${chord}) rejects desk taps`, !rTaps.pass && rTaps.hits === 0, `hits=${rTaps.hits}`);
    const rNoise = run(spec, kidNoise);
    check(`kid-chord(${chord}) rejects room noise`, !rNoise.pass && rNoise.hits === 0, `hits=${rNoise.hits}`);
    const rWrong = run(spec, wrongG);
    check(`kid-chord(${chord}) rejects wrong chord G`, !rWrong.pass && rWrong.hits === 0, `hits=${rWrong.hits} heard=${rWrong.heard}`);
    const okSig = H.mix(H.strums(6, every(2, 1.2, 1.5).map((at) => ({ at, chord }))), H.noise(6, 0.003));
    const rOk = run(spec, okSig);
    check(`kid-chord(${chord}) passes when real ${chord} is strummed`, rOk.pass && rOk.hits >= 1, `hits=${rOk.hits} rejected=${rOk.rejected}`);
  }

  // Echo Bell (open strings G-C-E-A) rejects talking and passes real open plucks
  const rEchoTalk = run({ k: 'notes', seq: [[0, 0], [1, 0], [2, 0], [3, 0]] }, kidTalk);
  check('kid echo-bell rejects 15 s of talking', !rEchoTalk.pass && rEchoTalk.i === 0, `reached ${rEchoTalk.i}/4`);
  const okEcho = H.mix(H.pluckedNotes(10, H.UKE.OPEN.map((midi, i) => ({ at: 1.5 + i * 1.8, midi }))), H.noise(10, 0.003));
  const rEchoOk = run({ k: 'notes', seq: [[0, 0], [1, 0], [2, 0], [3, 0]] }, okEcho);
  check('kid echo-bell passes when G-C-E-A open strings are plucked', rEchoOk.pass && rEchoOk.i === 4, `reached ${rEchoOk.i}/4`);

  // Regression (2026-12-12): single-note lesson check requires 4 separate clean plucks & verifies sound quality
  const a4x4 = { k: 'notes', seq: [[3, 0], [3, 0], [3, 0], [3, 0]] };
  const oneLongA = H.mix(H.pluckedNotes(6, [{ at: 1.5, midi: 69, ring: 3.5 }]), H.noise(6, 0.003));
  const rOneA = run(a4x4, oneLongA);
  check('1 long ringing A4 pluck counts only 1/4 (never completes 4x check)', !rOneA.done && !rOneA.pass && rOneA.i === 1, `i=${rOneA.i} done=${rOneA.done}`);

  const fourCleanA = H.mix(H.pluckedNotes(7, [1.2, 2.1, 3.0, 3.9].map((at) => ({ at, midi: 69, ring: 1.0 }))), H.noise(7, 0.003));
  const rFourA = run(a4x4, fourCleanA);
  check('4 clean separate plucks of A4 pass 4/4', rFourA.pass && rFourA.done && rFourA.i === 4, `i=${rFourA.i} pass=${rFourA.pass}`);

  const deadMutedA = H.mix(H.pluckedNotes(6, [1.2, 2.2, 3.2, 4.2].map((at) => ({ at, midi: 69, ring: 0.06 }))), H.noise(6, 0.003));
  const rMutedA = run(a4x4, deadMutedA);
  check('muted dead thumps (60 ms) do not pass and report unclear sound', !rMutedA.pass && rMutedA.i === 0 && rMutedA.issue === 'unclear', `i=${rMutedA.i} issue=${rMutedA.issue}`);

  const wrongStrE = H.mix(H.pluckedNotes(6, [1.2, 2.2, 3.2, 4.2].map((at) => ({ at, midi: 64, ring: 1.0 }))), H.noise(6, 0.003));
  const rWrongE = run(a4x4, wrongStrE);
  check('wrong string E4 does not pass A4 check and flags wrong note', !rWrongE.pass && rWrongE.i === 0 && rWrongE.issue === 'wrong' && rWrongE.heard === 64, `i=${rWrongE.i} issue=${rWrongE.issue} heard=${rWrongE.heard}`);

  const wrongOctA3 = H.mix(H.pluckedNotes(6, [1.2, 2.2, 3.2, 4.2].map((at) => ({ at, midi: 57, ring: 1.0 }))), H.noise(6, 0.003));
  const rOctA3 = run(a4x4, wrongOctA3);
  check('octave-low A3 (220 Hz voice range) does not pass A4 check', !rOctA3.pass && rOctA3.i === 0, `i=${rOctA3.i} issue=${rOctA3.issue}`);

  const flatA = H.mix(H.pluckedNotes(6, [1.2, 2.2, 3.2, 4.2].map((at) => ({ at, midi: 68.5, ring: 1.0 }))), H.noise(6, 0.003));
  const rFlatA = run(a4x4, flatA);
  check('out-of-tune A4 (50 cents flat) does not pass and flags tuning', !rFlatA.pass && rFlatA.i === 0 && rFlatA.issue === 'tune' && rFlatA.cents < 0, `i=${rFlatA.i} issue=${rFlatA.issue} cents=${rFlatA.cents}`);

  const rNoteTalk = run(a4x4, kidTalk);
  check('talking registers 0 hits on 4x single-note check', !rNoteTalk.pass && rNoteTalk.i === 0, `i=${rNoteTalk.i}`);
}

// ── real-ukulele acoustic imbalance & close-chord discrimination (2026-12-18)
// On a real soprano/concert ukulele, open C4 resonates louder (~1.8x) while a fretted fret-1 string decays faster,
// sits quieter (~0.45x), and can pull +20c sharp. Close chords (C7 vs C, Fadd9 vs C6, F vs Am) must still pass,
// while open strings (C6) and wrong close chords must still be rejected.
{
  function weightedChord(sec, events, gains, detuneCents, decays) {
    const out = H.silence(sec);
    for (const ev of events) {
      const ch = H.UKE.CHORDS[ev.chord];
      const cut = Math.round(ev.at * H.SR);
      out.fill(0, cut);
      ch.midi.forEach((m, i) => {
        const g = gains ? gains[i] : 1;
        if (!g) return;
        const det = detuneCents ? detuneCents[i] : 0;
        const dec = decays ? decays[i] : 1;
        const f = H.DSP.midiToFreq(m + det / 100);
        const start = Math.round((ev.at + i * 0.015) * H.SR);
        const n = Math.min(out.length - start, Math.round(1.1 * H.SR));
        for (let j = 0; j < n; j++) {
          const t = j / H.SR;
          let v = 0;
          for (let h = 1; h <= 5; h++) v += (Math.sin(2 * Math.PI * f * h * t) / (h * h)) * Math.exp(-t * (1.5 + 0.9 * h) * dec);
          out[start + j] += v * 0.14 * g * Math.min(1, j / 96);
        }
      });
    }
    return H.mix(out, H.noise(sec, 0.004));
  }

  const dist = ['Fadd9', 'C7', 'Am', 'C', 'G'];
  const openEvents = [1, 1.65, 2.5, 3.2, 4.6, 5.3].map(at => ({ at, chord: 'C6' }));
  const openAudio = weightedChord(7, openEvents, [.45, .34, .8, 2.1]);
  const openCheck = run({ k: 'journey', events: openEvents, even: false }, openAudio);
  check('first strums accepts six open strokes with a loud A at learner pace', openCheck.pass && openCheck.i === 6, 'counted '+openCheck.i);
  const c7Natural = weightedChord(5.5, [{ at: 1.2, chord: 'C7' }, { at: 2.6, chord: 'C7' }, { at: 4.0, chord: 'C7' }], [1.0, 1.8, 1.05, 0.45], [0, 0, 0, 20], [1, 1, 1, 1.8]);
  const rC7 = run({ k: 'kid-chord', chord: 'C7', distractors: dist }, c7Natural);
  check('real-uke imbalanced C7 (loud C4, soft/sharp/decaying A1) passes kid-chord', rC7.pass && rC7.heard === 'C7', `heard=${rC7.heard} rej=${rC7.rejected}`);

  const f9Natural = weightedChord(5.5, [{ at: 1.2, chord: 'Fadd9' }, { at: 2.6, chord: 'Fadd9' }, { at: 4.0, chord: 'Fadd9' }], [1.0, 1.8, 0.45, 0.9], [0, 0, 18, 0], [1, 1, 1.8, 1]);
  const rF9 = run({ k: 'kid-chord', chord: 'Fadd9', distractors: dist }, f9Natural);
  check('real-uke imbalanced Fadd9 passes kid-chord', rF9.pass && rF9.heard === 'Fadd9', `heard=${rF9.heard} rej=${rF9.rejected}`);

  for (const [chord, samples] of [['C7', c7Natural], ['Fadd9', f9Natural]]) {
    const c = run({ k: 'journey', events: Array(3).fill({ chord }) }, samples);
    check(`journey hears all three imbalanced ${chord} strums`, c.pass && c.i === 3, `counted ${c.i}`);
  }

  const fNatural = weightedChord(5.5, [{ at: 1.2, chord: 'F' }, { at: 2.6, chord: 'F' }, { at: 4.0, chord: 'F' }], [0.55, 1.8, 0.55, 0.9], [15, 0, 15, 0], [1.6, 1, 1.6, 1]);
  const rF = run({ k: 'kid-chord', chord: 'F', distractors: dist }, fNatural);
  check('real-uke imbalanced F (2 fretted strings) passes kid-chord', rF.pass && rF.heard === 'F', `heard=${rF.heard} rej=${rF.rejected}`);

  const cc7Seq = ['C', 'C', 'C7', 'C7', 'C', 'C', 'C7', 'C7'].map((chord, i) => ({ at: 1.0 + i * 0.9, chord }));
  const rCC7 = run({ k: 'chords', seq: ['C', 'C7', 'C', 'C7'], per: 2 }, weightedChord(9.5, cc7Seq, [1.0, 1.8, 1.05, 0.55], [0, 0, 0, 15], [1, 1, 1, 1.6]));
  check('real-uke C / C7 chord-change sequence (per:2) passes', rCC7.pass && rCC7.done, `i=${rCC7.i} hits=${JSON.stringify(rCC7.hits)}`);

  // Single-note fretted pluck accepted for 1-finger chords; wrong open strings rejected
  const rBb4 = run({ k: 'kid-chord', chord: 'C7', distractors: dist }, H.mix(H.pluckedNotes(4, [{ at: 1.2, midi: 70, ring: 1.2 }]), H.noise(4, 0.003)));
  check('single fretted Bb4 pluck passes kid-chord(C7)', rBb4.pass && rBb4.heard === 'C7', `heard=${rBb4.heard}`);
  const rF4 = run({ k: 'kid-chord', chord: 'Fadd9', distractors: dist }, H.mix(H.pluckedNotes(4, [{ at: 1.2, midi: 65, ring: 1.2 }]), H.noise(4, 0.003)));
  check('single fretted F4 pluck passes kid-chord(Fadd9)', rF4.pass && rF4.heard === 'Fadd9', `heard=${rF4.heard}`);
  const rOpenA = run({ k: 'kid-chord', chord: 'C7', distractors: dist }, H.mix(H.pluckedNotes(4, [{ at: 1.2, midi: 69, ring: 1.2 }]), H.noise(4, 0.003)));
  check('single open A4 pluck is rejected by kid-chord(C7)', !rOpenA.pass, `heard=${rOpenA.heard}`);
  const rOpenE = run({ k: 'kid-chord', chord: 'Fadd9', distractors: dist }, H.mix(H.pluckedNotes(4, [{ at: 1.2, midi: 64, ring: 1.2 }]), H.noise(4, 0.003)));
  check('single open E4 pluck is rejected by kid-chord(Fadd9)', !rOpenE.pass, `heard=${rOpenE.heard}`);

  // Close wrong chords & open strings (C6) must be strictly rejected
  const cPlain = weightedChord(5.0, [{ at: 1.2, chord: 'C' }, { at: 2.6, chord: 'C' }]);
  const rWrongC = run({ k: 'kid-chord', chord: 'C7', distractors: dist }, cPlain);
  check('wrong chord C is rejected by kid-chord(C7) as C', !rWrongC.pass && rWrongC.heard === 'C', `heard=${rWrongC.heard}`);
  const c7Plain = weightedChord(5.0, [{ at: 1.2, chord: 'C7' }, { at: 2.6, chord: 'C7' }]);
  const rWrongC7 = run({ k: 'kid-chord', chord: 'C', distractors: dist }, c7Plain);
  check('wrong chord C7 is rejected by kid-chord(C) as C7', !rWrongC7.pass && rWrongC7.heard === 'C7', `heard=${rWrongC7.heard}`);
  const c6Open = weightedChord(5.0, [{ at: 1.2, chord: 'C6' }, { at: 2.6, chord: 'C6' }]);
  for (const tgt of ['C7', 'Fadd9', 'Am', 'C', 'F']) {
    const rOpen = run({ k: 'kid-chord', chord: tgt, distractors: dist }, c6Open);
    check(`open strings C6 rejected by kid-chord(${tgt})`, !rOpen.pass && rOpen.heard === 'C6', `heard=${rOpen.heard}`);
  }
  const rAmOnF = run({ k: 'kid-chord', chord: 'F', distractors: dist }, weightedChord(5.0, [{ at: 1.2, chord: 'Am' }, { at: 2.6, chord: 'Am' }]));
  check('wrong chord Am rejected by kid-chord(F)', !rAmOnF.pass, `heard=${rAmOnF.heard}`);
  const rF9OnF = run({ k: 'kid-chord', chord: 'F', distractors: dist }, weightedChord(5.0, [{ at: 1.2, chord: 'Fadd9' }, { at: 2.6, chord: 'Fadd9' }]));
  check('wrong chord Fadd9 rejected by kid-chord(F)', !rF9OnF.pass, `heard=${rF9OnF.heard}`);
}

// ── Borboletinha: one event per new attack, with truthful note vs chord evidence
{
  const score = (events, samples, even = false) => run({ k: 'journey', events, even }, samples);
  const chordEvents = (ids) => ids.map((chord) => ({ chord }));
  const strums = (ids) => H.strums(3 + ids.length, ids.map((chord, i) => ({ at: 1 + i, chord })));
  const pair = ['Fadd9', 'C7'];
  const shapes = ['C6', ...pair];
  for (const played of shapes) {
    H.reseed(4242);
    const samples = strums(Array(4).fill(played));
    for (const target of shapes) {
      const c = score(chordEvents(Array(4).fill(target)), samples, true);
      check(`journey ${target} correctly scores ${played}`, played === target
        ? c.pass && c.i === 4 && c.progress() === 1 && c.stats.cv < 0.1
        : !c.done && c.i === 0 && c.rejected === 4 && c.last === played, `counted ${c.i} last ${c.last}`);
    }
    const pulse = run({ k: 'strum', n: 4, chords: pair, target: 'Fadd9' }, samples);
    check(`pulse locks to Fadd9 when hearing ${played}`, pulse.times.length === (played === 'Fadd9' ? 4 : 0));
  }
  for (const [target, played] of [['Fadd9', 'F'], ['C6', 'Am']]) {
    H.reseed(4242);
    const c = score([{ chord: target }], strums(Array(8).fill(played)));
    check(`G5 overtone of ${played} does not substitute for open G4 in ${target}`, c.i === 0);
  }
  for (const chord of pair) {
    const shape = H.UKE.CHORDS[chord];
    const plucks = shape.frets.map((fret, s) => ({ note: [s, fret] }));
    const events = [{ chord }, { chord }, ...plucks, { chord }, { chord }];
    const notes = H.pluckedNotes(9, shape.midi.map((midi, i) => ({ at: 2.5 + i * 0.75, midi })));
    const brushes = H.strums(9, [1, 1.75, 5.5, 6.25].map((at) => ({ at, chord })));
    const c = score(events, H.mix(brushes, notes, H.noise(9, 0.002)));
    check(`journey ${chord} two strums, four plucks, two strums`, c.pass && c.i === 8 && c.times.length === 8, `counted ${c.i}`);
    check(`journey ${chord} individual strings never satisfy the strum`, score(events, notes).i === 0);
    check(`journey ${chord} strums cannot substitute for the plucks`, score(events, brushes).i === 2);
    const alone = H.pluckedNotes(4, [{ at: 1, midi: shape.midi[0], ring: 2 }]);
    check('one long pluck cannot double count', score([plucks[0], plucks[0]], alone).i === 1);
  }

  for (const target of ['F', 'Am', 'Chi']) {
    H.reseed(4242);
    const c = run({ k: 'strum', target, chords: shapes, n: 4 }, strums(Array(4).fill(target)));
    check(`targeted pulse can still identify ${target}`, c.pass);
  }
  const withRest = score([{ chord: 'Fadd9' }, { rest: true }, { chord: 'C7' }], strums(pair));
  check('switch cues do not generate phantom attack targets', withRest.pass && withRest.i === 2);

  const seq = ['Fadd9', 'Fadd9', 'C7'];
  const bars = strums(seq.flatMap((id) => [id, id]));
  const repeated = run({ k: 'chords', seq, per: 2 }, bars);
  check('adjacent identical boxes advance only after two fresh attacks each', repeated.pass && repeated.hits.join() === '2,2,2');
  const short = run({ k: 'chords', seq, per: 2 }, strums(['Fadd9', 'Fadd9', 'Fadd9', 'C7', 'C7']));
  check('repeated boxes cannot be skipped by an early switch', !short.done);
  const repair = score(chordEvents(seq), strums(['Fadd9', 'C7', 'Fadd9', 'C7']));
  check('wrong chord retries the current event without deleting earlier progress', repair.pass && repair.rejected === 1);
  const uneven = H.strums(7, [1, 1.55, 3.4, 4].map((at) => ({ at, chord: 'C6' })));
  const attempt = score(Array(4).fill({ chord: 'C6' }), uneven, true);
  check('uneven open strums finish without passing the rhythm requirement', attempt.done && !attempt.pass);
  const room = H.concat(H.silence(1), H.taps(4, [1, 2, 3]), H.voice(6, 0.04));
  for (const chord of shapes) check(`room, taps and speech earn no ${chord} credit`, score([{ chord }], room).i === 0);
}

// Simulate Back while the permission prompt is unanswered.
// A late grant must close its tracks without attaching a source or a recorder.
async function latePermission() {
  let grant, stopped = 0;
  globalThis.Snd = { ensure: () => ({}) };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    mediaDevices: { getUserMedia: () => new Promise((resolve) => { grant = resolve; }) },
  } });
  const started = Mic.start(() => {}, false);
  check('pending mic request is visible to navigation guards', Mic.on);
  await Mic.stop();
  grant({ getTracks: () => [{ stop: () => stopped++ }] });
  await started;
  check('late mic grant closes tracks and never starts listening', stopped === 1 && !Mic.on && !Mic.stream && !Mic.rec);
}

latePermission().then(() => {
  console.log(fails ? `\n${fails} failure(s)` : '\nAll listening checks passed.');
  process.exitCode = fails ? 1 : 0;
}).catch((err) => { console.error(err); process.exitCode = 1; });
