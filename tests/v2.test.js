/* Node unit tests for Ukulele Master V2 pure engine: 1-finger auto-arranger, Family Jam harmonizer, Note Hunter, and 4-pillar mastery. */
const assert = require('assert');
const V2 = require('../js/v2-engine.js');

// 1. Generalized 1-finger auto-arranger: 2-chord Major I-V song -> Key of F (Fadd9 / C7)
const twoChordMajor = {
  title: 'Test Folk Song',
  key: 'G',
  tempo: 88,
  beats: 4,
  sections: [{ name: 'Verse', bars: [['G'], ['G'], ['D'], ['G']] }],
};
const adaptedTwo = V2.makeOneFingerArrangement(twoChordMajor, 'kid-explorer');
assert.strictEqual(adaptedTwo.key, 'F');
assert.deepStrictEqual(adaptedTwo.sections[0].bars, [['Fadd9'], ['Fadd9'], ['C7'], ['Fadd9']]);
assert(adaptedTwo.sections[0].bars.flat().every((c) => V2.isOneFingerChord(c)), 'Every bar must be 1-finger');

// 2. Generalized 1-finger auto-arranger: 3-chord Major song (Three Little Birds style)
const threeChord = {
  title: 'Three Little Birds',
  key: 'C',
  tempo: 76,
  beats: 4,
  sections: [{ name: 'Verse', bars: [['C'], ['G'], ['F'], ['C']] }],
};
const ninoAdapted = V2.makeOneFingerArrangement(threeChord, 'kid-explorer');
assert.strictEqual(ninoAdapted.key, 'F');
assert(ninoAdapted.sections[0].bars.flat().every((c) => V2.isOneFingerChord(c)), 'Nino version must stay strictly 1-finger');
const theoAdapted = V2.makeOneFingerArrangement(threeChord, 'kid-builder');
assert.strictEqual(theoAdapted.key, 'C');
assert.strictEqual(theoAdapted.sections[0].bars[0][0], 'C');
assert(theoAdapted.sections[0].bars.flat().includes('F'), 'Theo bridge allows 2-finger F (Blue + Green)');

// 3. Minor/Rock song stays Am / C
const rockSong = {
  title: 'Minor Rock',
  key: 'Em',
  tempo: 90,
  beats: 4,
  sections: [{ name: 'Chorus', bars: [['Em'], ['G'], ['Em'], ['G']] }],
};
const rockAdapted = V2.makeOneFingerArrangement(rockSong, 'kid-explorer');
assert.strictEqual(rockAdapted.key, 'Am');
assert.deepStrictEqual(rockAdapted.sections[0].bars, [['Am'], ['C'], ['Am'], ['C']]);

// 4. Same-key Family Jam harmonizer keeps Dad full chords and Boys 1-finger/open in the exact same key
const jam = V2.familyJamParts(threeChord);
assert.strictEqual(jam.key, 'C');
assert.strictEqual(jam.bars.length, 4);
assert.strictEqual(jam.bars[0].dad, 'C');
assert.strictEqual(jam.bars[0].kid, 'C');
assert.strictEqual(jam.bars[2].dad, 'F');
assert.strictEqual(jam.bars[2].kid, 'Fadd9');
assert(jam.bars.every((b) => V2.isOneFingerChord(b.kid)), 'Every Family Jam kid bar must be 1-finger or open C6');

// 5. Note Hunter positions on 12-fret neck (D = pc 2: G7, C2, E10, A5 -> wait: G(7)+7=14(2), C(0)+2=2, E(4)+10=14(2), A(9)+5=14(2))
const dSpots = V2.notePositions(2, 12);
assert(dSpots.some((s) => s.s === 0 && s.f === 7), 'G string fret 7 is D');
assert(dSpots.some((s) => s.s === 1 && s.f === 2), 'C string fret 2 is D');
assert(dSpots.some((s) => s.s === 2 && s.f === 10), 'E string fret 10 is D');
assert(dSpots.some((s) => s.s === 3 && s.f === 5), 'A string fret 5 is D');

// 6. 4 Pillars & Instrumental I1-I6 & Brazilian Grooves present
assert.strictEqual(V2.PILLARS.length, 4);
assert.strictEqual(V2.DRILLS.filter((d) => d.pillar === 'instrumental').length, 6);
assert(V2.GROOVES.island && V2.GROOVES.reggae && V2.GROOVES.chuck && V2.GROOVES.xote && V2.GROOVES.baiao);
const daily = V2.dailyDrill({ v2: { mastery: {} } }, '2026-12-07');
assert(daily && daily.id && daily.pillar);

console.log('All V2 engine checks passed.');
