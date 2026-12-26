/* Checks for the private family view with made-up people only (no database, no network). Run: node tests/family-desk.test.js */
const assert = require('assert');
const { summarize, messages, render, demoData, deviceName, QUIET_DAYS } = require('../tools/family-desk-view.cjs');

const now = Date.parse('2027-01-10T15:00:00-03:00');
const by = (m, id) => m.families.find((f) => f.id === id);
const m = summarize(demoData(now), now);

// One status per situation, the ones that need Edu first.
assert.deepEqual(m.families.map((f) => [f.id, f.status]), [['b', 'problem'], ['c', 'quiet'], ['e', 'entered'], ['d', 'notin'], ['a', 'active']]);
assert.equal(by(m, 'a').people[0].days.length, 3, 'two exercises on one day are one practice day');
assert.equal(by(m, 'a').people[0].checkins, 4);
assert.equal(by(m, 'a').lastUse, '2027-01-10');
assert.equal(by(m, 'b').problems.length, 2, 'the same error three times is one line');
assert.equal(by(m, 'b').problems.find((p) => p.type === 'error').count, 3);
assert.equal(m.loose.length, 1, 'errors without a family are kept apart');

// Boundaries: quiet starts at QUIET_DAYS; old problems and files that did not load do not flag a family; dates in the future are ignored.
const one = (learner, extra) => {
  const d = { learners: [{ family_id: 'z', family: 'Z', id: 'z', name: 'Z', days: [], checkins: 0, stars: 0, opened: false, updated_at: '2026-12-20T12:00:00Z', ...learner }], logins: [], notes: [], opens: [], problems: [], eventsOn: true, ...extra };
  return summarize(d, now).families[0];
};
const day = (n) => new Date(now - n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
assert.equal(one({ days: [day(QUIET_DAYS)], checkins: 1 }).status, 'quiet');
assert.equal(one({ days: [day(QUIET_DAYS - 1)], checkins: 1 }).status, 'active');
assert.equal(one({ days: ['2027-06-01'], checkins: 1 }).lastUse, '');
const err = (extra) => ({ problems: [{ id: 'p', family_id: 'z', learner_id: 'z', event: 'error', kind: 'js', detail: 'x', happened_at: new Date(now - 864e5).toISOString(), ...extra }] });
assert.equal(one({}, err()).status, 'problem');
assert.equal(one({}, err({ kind: 'resource' })).status, 'notin');
assert.equal(one({}, err({ happened_at: new Date(now - 9 * 864e5).toISOString() })).status, 'notin');
// Our own checks opened every card before Christmas: such a sign-in is not use.
const login = (t) => ({ logins: [{ family_id: 'z', device: 'Mozilla/5.0 (iPhone; CPU', first_at: t, last_at: t, joins: 1 }] });
assert.equal(one({}, login('2026-12-24T20:00:00Z')).status, 'notin');
assert.equal(one({}, login('2026-12-25T13:00:00Z')).status, 'entered');
// Without the events table the rest still works.
assert.equal(one({ days: [day(1)], checkins: 1 }, { opens: undefined, problems: undefined, eventsOn: false }).status, 'active');

// Messages: Portuguese, no code, link or number in them, and they claim only what the data shows.
for (const f of m.families) {
  const msg = messages(f, now);
  assert.equal(msg.suggested, f.status === 'problem' ? 'problem' : 'checkin');
  for (const k of ['checkin', 'problem', 'update']) assert.ok(/^Oi! Tudo bem\?/.test(msg[k]) && !/https?:|UKE|\bundefined\b|\d{4,}/.test(msg[k]), `${f.id} ${k}: ${msg[k]}`);
}
assert.ok(messages(by(m, 'a'), now).checkin.includes('(Ana e Beto)'));
assert.ok(!messages(by(m, 'd'), now).checkin.includes('Vi que'), 'no claim about a family that has not used it');
assert.ok(messages(by(m, 'b'), now).problem.includes('Caio'));

// The page: two languages, everything escaped, no script, and Edu's own family and the test card get no message box.
const html = render(m, { demo: true });
assert.ok(html.includes('Dados inventados') && html.includes('Parou de usar') && !/<script|undefined|NaN|\[object/.test(html));
assert.ok(render(m, { en: true }).includes('Gone quiet'));
const nasty = demoData(now);
nasty.learners[0].name = '<img src=x onerror=1>'; nasty.notes[0].note = '"><script>1</script>'; nasty.problems[0].detail = '</textarea><b>';
nasty.learners.push({ ...nasty.learners[3], family_id: 'edu', family: 'Casa', id: 'q' }, { ...nasty.learners[3], family_id: 'test', family: 'Teste', id: 't' });
const nm = summarize(nasty, now), nh = render(nm);
assert.ok(!/<img|<script|<\/textarea><b>/.test(nh));
assert.equal(nh.split('<form').length - 1, 3 * 5, 'three messages for each of the five relatives’ families');
assert.ok(nm.sandbox && !by(nm, 'test'));
assert.ok(!nh.includes('ainda não chegam') && render({ ...nm, eventsOn: false }).includes('ainda não chegam'));

assert.deepEqual(['Mozilla/5.0 (iPhone; CPU', 'Mozilla/5.0 (Linux; Andr', 'Mozilla/5.0 (Macintosh; ', null].map((u) => deviceName(u)), ['iPhone', 'Android', 'Mac', 'outro aparelho']);
console.log('Family view checks passed.');
