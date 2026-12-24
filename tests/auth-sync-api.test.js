/* Node unit & contract tests for auth-core, api/auth, api/sync, and api/feedback (no live DB required). */
const assert = require('assert');
const crypto = require('crypto');
const authCore = require('../lib/auth-core');
const dbMod = require('../lib/db');
const authHandler = require('../api/auth');
const syncHandler = require('../api/sync');
const feedbackHandler = require('../api/feedback');

function mockRes() {
  const out = { statusCode: 200, headers: {}, body: null };
  return {
    out,
    setHeader(k, v) { out.headers[k.toLowerCase()] = v; },
    status(code) { out.statusCode = code; return this; },
    json(obj) { out.body = obj; return out; },
    send(buf) { out.body = buf; return out; },
  };
}

function makeMockSql(seedSecret) {
  const families = new Map();
  const learners = new Map(); // key `${fid}:${lid}`
  const sessions = new Map();
  const codes = [];
  const feedbacks = [];

  for (const f of dbMod.buildSeedFamilies(seedSecret)) {
    families.set(f.id, {
      id: f.id, name: f.name, email: null, extra_emails: [],
      join_code: f.joinCode, join_token: f.joinToken, default_lang: f.defaultLang,
    });
    for (const l of f.learners) {
      learners.set(`${f.id}:${l.id}`, {
        family_id: f.id, id: l.id, name: l.name, role: l.role, age: l.age,
        mode: l.mode, avatar_url: l.avatarUrl, emoji: l.emoji, sort_order: l.sortOrder,
        state: l.state || {}, updated_at: new Date().toISOString(),
      });
    }
  }

  async function sql(strings, ...vals) {
    const q = strings.join('?').replace(/\s+/g, ' ').trim();
    if (q.startsWith('SELECT s.token_hash, s.family_id')) {
      const s = sessions.get(vals[0]);
      if (!s || Date.parse(s.expires_at) <= Date.now()) return [];
      const f = families.get(s.family_id);
      return [{ ...s, ...f }];
    }
    if (q.startsWith('SELECT * FROM families WHERE join_token')) {
      const hit = [...families.values()].find((f) => f.join_token === vals[0]);
      return hit ? [hit] : [];
    }
    if (q.startsWith('SELECT * FROM families WHERE REPLACE')) {
      const hit = [...families.values()].find((f) => f.join_code.replace(/-/g, '').toUpperCase() === vals[0]);
      return hit ? [hit] : [];
    }
    if (q.startsWith('SELECT id, name, role, age, mode, avatar_url')) {
      return [...learners.values()]
        .filter((l) => l.family_id === vals[0])
        .sort((a, b) => a.sort_order - b.sort_order);
    }
    if (q.startsWith('INSERT INTO sessions')) {
      sessions.set(vals[0], { token_hash: vals[0], family_id: vals[1], email: vals[2], device: vals[3], expires_at: vals[4] });
      return [];
    }
    if (q.startsWith('SELECT count(*)::int AS cnt FROM auth_codes')) {
      return [{ cnt: codes.filter((c) => c.email === vals[0]).length }];
    }
    if (q.startsWith('INSERT INTO auth_codes')) {
      codes.push({ id: codes.length + 1, email: vals[0], code_hash: vals[1], expires_at: vals[2], attempts: 0, used: false });
      return [];
    }
    if (q.startsWith('SELECT id, code_hash, expires_at, attempts, used FROM auth_codes')) {
      const hits = codes.filter((c) => c.email === vals[0] && !c.used);
      return hits.length ? [hits[hits.length - 1]] : [];
    }
    if (q.startsWith('UPDATE auth_codes SET attempts')) {
      const c = codes.find((x) => x.id === vals[0]);
      if (c) c.attempts++;
      return [];
    }
    if (q.startsWith('UPDATE auth_codes SET used = true')) {
      const c = codes.find((x) => x.id === vals[0]);
      if (c) c.used = true;
      return [];
    }
    if (q.startsWith('SELECT * FROM families WHERE LOWER')) {
      const email = vals[0];
      const extraArr = JSON.parse(vals[1]);
      const hit = [...families.values()].find((f) => f.email === email || (f.extra_emails || []).includes(extraArr[0]));
      return hit ? [hit] : [];
    }
    if (q.startsWith('INSERT INTO families')) {
      const fam = { id: vals[0], name: vals[1], email: vals[2], extra_emails: [], join_code: vals[3], join_token: vals[4], default_lang: vals[5] };
      families.set(fam.id, fam);
      return [fam];
    }
    if (q.startsWith('INSERT INTO learners')) {
      const key = `${vals[0]}:${vals[1]}`;
      if (vals.length === 3) {
        learners.set(key, { family_id: vals[0], id: vals[1], name: vals[2], role: 'adult', age: null, mode: 'mastery', emoji: '🎸', sort_order: 0, state: {}, updated_at: new Date().toISOString() });
      } else {
        learners.set(key, { family_id: vals[0], id: vals[1], name: vals[2], role: vals[3], age: vals[4], mode: vals[5], emoji: vals[6], sort_order: vals[7], state: {}, updated_at: new Date().toISOString() });
      }
      return [];
    }
    if (q.startsWith('UPDATE families SET email')) {
      const f = families.get(vals[2]);
      if (f) { f.email = vals[0]; f.extra_emails = JSON.parse(vals[1]); }
      return [];
    }
    if (q.startsWith('DELETE FROM sessions')) {
      sessions.delete(vals[0]);
      return [];
    }
    if (q.startsWith('SELECT id, name, role, age, mode, avatar_url, emoji, state, updated_at FROM learners WHERE family_id = ? AND id')) {
      const hit = learners.get(`${vals[0]}:${vals[1]}`);
      return hit ? [hit] : [];
    }
    if (q.startsWith('SELECT id, name, role, age, mode, avatar_url, emoji, state, updated_at FROM learners WHERE family_id')) {
      return [...learners.values()].filter((l) => l.family_id === vals[0]);
    }
    if (q.startsWith('SELECT state, updated_at FROM learners')) {
      const hit = learners.get(`${vals[1]}:${vals[0]}`) || learners.get(`${vals[0]}:${vals[1]}`);
      return hit ? [hit] : [];
    }
    if (q.startsWith('UPDATE learners SET state')) {
      const hit = learners.get(`${vals[1]}:${vals[2]}`);
      if (!hit) return [];
      hit.state = JSON.parse(vals[0]);
      hit.updated_at = new Date().toISOString();
      return [{ updated_at: hit.updated_at }];
    }
    if (q.startsWith('INSERT INTO feedback_entries')) {
      feedbacks.push({ id: vals[0], family_id: vals[1], audio_url: vals[8], audio_mime: vals[9] });
      return [];
    }
    if (q.startsWith('SELECT audio_url, audio_mime FROM feedback_entries')) {
      const hit = feedbacks.find((x) => x.id === vals[0]);
      return hit ? [hit] : [];
    }
    throw new Error('Unhandled mock SQL: ' + q);
  }
  sql._families = families;
  sql._learners = learners;
  sql._feedbacks = feedbacks;
  return sql;
}

(async () => {
  const secret = 'unit-test-secret-0123456789abcdef';
  process.env.AUTH_SECRET = secret;
  process.env.BLOB_READ_WRITE_TOKEN = 'mock-blob-token';
  process.env.RESEND_API_KEY = 'mock-resend';

  // 1. Token derivation & audio link verification
  const feTok = authCore.deriveFamilyJoinToken(secret, 'fe');
  const deiaTok = authCore.deriveFamilyJoinToken(secret, 'deia');
  assert.strictEqual(feTok.length, 24);
  assert.notStrictEqual(feTok, deiaTok);
  const sig = authCore.signAudioLink('fb_123', secret);
  assert.strictEqual(authCore.verifyAudioLink('fb_123', sig, secret), true);
  assert.strictEqual(authCore.verifyAudioLink('fb_999', sig, secret), false);

  // 2. State merge preserves history and highest mastery
  const merged = authCore.mergeLearnerState(
    { onboarded: true, updatedAt: '2026-12-18T10:00:00Z', goal: { title: 'One Love', mastery: { hold: 2, 'chord:C': 1 }, history: [{ date: '2026-12-18', id: 'hold', result: 'easy', evidence: 'self' }] } },
    { onboarded: true, updatedAt: '2026-12-18T12:00:00Z', goal: { title: 'One Love', mastery: { hold: 2, 'chord:C': 2, 'bridge:F': 2 }, history: [{ date: '2026-12-18', id: 'chord:C', result: 'easy', evidence: 'mic' }] } }
  );
  assert.strictEqual(merged.goal.mastery['chord:C'], 2);
  assert.strictEqual(merged.goal.mastery['bridge:F'], 2);
  assert.strictEqual(merged.goal.history.length, 2);

  const sql = makeMockSql(secret);
  const ensureReady = async () => sql;

  // 3. Seed roster covers all 4 families (3 Christmas + 1 isolated test sandbox = 16 learners) + toddler mode
  const seeds = dbMod.buildSeedFamilies(secret);
  assert.strictEqual(seeds.reduce((n, f) => n + f.learners.length, 0), 16);
  const lucas = seeds.find((f) => f.id === 'deia').learners.find((l) => l.id === 'lucas');
  assert.strictEqual(lucas.mode, 'kid-toddler');
  assert.strictEqual(lucas.avatarUrl, 'avatars/lucas.svg');
  const testFam = seeds.find((f) => f.id === 'test');
  assert.ok(testFam && testFam.joinCode === 'TEST-UKE');
  assert.deepStrictEqual(
    testFam.learners.map((l) => l.mode).sort(),
    ['kid-builder', 'kid-explorer', 'kid-toddler', 'mastery']
  );
  assert.strictEqual(
    testFam.learners.find((l) => l.id === 'nino').state.goal.title,
    'O Sapo Não Lava o Pé'
  );

  // 4. Join by code (case-insensitive without hyphen) + scoped sync + add learner
  let r = mockRes();
  await authHandler({ method: 'POST', url: '/api/auth?action=join', body: { code: 'deiauke', device: 'iphone' } }, r, { ensureReady });
  assert.strictEqual(r.out.statusCode, 200);
  assert.strictEqual(r.out.body.family.id, 'deia');
  assert.strictEqual(r.out.body.learners.length, 4);
  assert.strictEqual(r.out.body.learners.find((x) => x.id === 'lucas').toddler, true);
  const sessTok = r.out.body.sessionToken;

  // Sandbox "start from zero": only TEST-UKE + fresh resets, and a real family can never be reset this way.
  const resets = [];
  const resetSandbox = async (_sql, _secret, as) => { resets.push(as); return 'Família Deia (teste)'; };
  r = mockRes();
  await authHandler({ method: 'POST', url: '/api/auth?action=join', body: { code: 'DEIA-UKE', fresh: true, as: 'deia' } }, r, { ensureReady, resetSandbox });
  assert.strictEqual(r.out.statusCode, 200);
  assert.deepStrictEqual(resets, []);
  r = mockRes();
  await authHandler({ method: 'POST', url: '/api/auth?action=join', body: { code: 'TEST-UKE' } }, r, { ensureReady, resetSandbox });
  assert.deepStrictEqual(resets, []);
  r = mockRes();
  await authHandler({ method: 'POST', url: '/api/auth?action=join', body: { code: 'TEST-UKE', fresh: true, as: 'deia' } }, r, { ensureReady, resetSandbox });
  assert.strictEqual(r.out.statusCode, 200);
  assert.deepStrictEqual(resets, ['deia']);
  assert.strictEqual(r.out.body.family.name, 'Família Deia (teste)');
  // The real reset copies the chosen family's roster and seeds, and never names another family in its queries.
  const ran = [];
  const recSql = async (strings, ...vals) => { ran.push({ q: strings.join('?'), vals }); return []; };
  assert.strictEqual(await dbMod.resetSandbox(recSql, secret, 'nope'), 'Família Deia (teste)');
  assert.ok(ran.every((x) => x.vals.includes('test')));
  const inserted = ran.filter((x) => /INSERT INTO learners/.test(x.q));
  assert.deepStrictEqual(inserted.map((x) => x.vals[1]), ['deia', 'augusto', 'julia', 'lucas']);
  assert.strictEqual(JSON.parse(inserted[2].vals[9]).goal.title, 'Asa Branca (Baião)');
  ran.length = 0;
  assert.strictEqual(await dbMod.resetSandbox(recSql, secret, 'fe'), 'Família Fê (teste)');
  assert.deepStrictEqual(ran.filter((x) => /INSERT INTO learners/.test(x.q)).map((x) => x.vals[1]), ['fe', 'max', 'elena', 'mathias']);

  // A cold start after a reset must not add the sandbox's own seed people back next to the borrowed roster.
  const seedRun = async (sandboxHasPeople) => {
    const got = [];
    const sql = async (strings, ...vals) => {
      const q = strings.join('?');
      if (/SELECT 1 FROM learners/.test(q)) return sandboxHasPeople ? [{ '?column?': 1 }] : [];
      if (/INSERT INTO learners/.test(q)) got.push(vals[0] + '/' + vals[1]);
      return [];
    };
    await dbMod.ensureSeedFamilies(sql, secret);
    return got;
  };
  const afterReset = await seedRun(true);
  assert.ok(!afterReset.some((x) => x.startsWith('test/')), 'sandbox roster left alone once it has people');
  assert.ok(afterReset.includes('fe/elena') && afterReset.includes('deia/julia'), 'real families still seeded');
  assert.ok((await seedRun(false)).includes('test/edu'), 'empty sandbox still gets its seed roster');

  // Unauth sync denied
  r = mockRes();
  await syncHandler({ method: 'GET', url: '/api/sync', headers: {} }, r, { ensureReady });
  assert.strictEqual(r.out.statusCode, 401);

  // Scoped sync POST on Julia updates & merges
  r = mockRes();
  await syncHandler({
    method: 'POST',
    url: '/api/sync',
    headers: { authorization: `Bearer ${sessTok}` },
    body: { learnerId: 'julia', state: { onboarded: true, updatedAt: new Date().toISOString(), goal: { title: 'Asa Branca (Baião)', mastery: { hold: 2 }, history: [] } } },
  }, r, { ensureReady });
  assert.strictEqual(r.out.statusCode, 200);
  assert.strictEqual(r.out.body.state.goal.mastery.hold, 2);

  // Cross-family isolation: Deia session cannot read/write Edu or Theo!
  r = mockRes();
  await syncHandler({
    method: 'POST',
    url: '/api/sync',
    headers: { authorization: `Bearer ${sessTok}` },
    body: { learnerId: 'theo', state: { hacked: true } },
  }, r, { ensureReady });
  assert.strictEqual(r.out.statusCode, 404);

  // 5. Email 6-digit OTP flow creates/loads a family
  let capturedHtml = '';
  const mockFetch = async (_url, opts) => {
    capturedHtml = JSON.parse(opts.body).html;
    return { ok: true, status: 200 };
  };
  r = mockRes();
  await authHandler({ method: 'POST', url: '/api/auth?action=request-code', body: { email: 'cousin@example.com' } }, r, { ensureReady, fetchImpl: mockFetch });
  assert.strictEqual(r.out.statusCode, 200);
  const otp = capturedHtml.match(/>(\d{6})</)[1];
  r = mockRes();
  await authHandler({ method: 'POST', url: '/api/auth?action=verify-code', body: { email: 'cousin@example.com', code: otp, familyName: 'Prima Bia' } }, r, { ensureReady });
  assert.strictEqual(r.out.statusCode, 200);
  assert.strictEqual(r.out.body.isNewFamily, true);
  assert.strictEqual(r.out.body.family.name, 'Prima Bia');

  // 6. Voice note feedback upload & HMAC-signed Blob playback
  const fakeAudio = 'data:audio/mp4;codecs=mp4a.40.2;base64,' + Buffer.from('FAKE_M4A_BYTES').toString('base64');
  const blobStore = new Map();
  r = mockRes();
  await feedbackHandler(
    {
      method: 'POST',
      url: '/api/feedback',
      headers: { host: 'ukulele-master-two.vercel.app' },
      body: { mood: 'up', note: 'Worked nicely', screen: 'song', learner: 'Julia', profile: 'julia', familyId: 'deia', audioBase64: fakeAudio, audioMime: 'audio/mp4', durationSec: 4 },
    },
    r,
    {
      ensureReady,
      put: async (path, buf, opts) => { blobStore.set(`https://blob/${path}`, { buf, opts }); return { url: `https://blob/${path}` }; },
    }
  );
  assert.strictEqual(r.out.statusCode, 202);
  assert.strictEqual(r.out.body.hasAudio, true);
  const signedUrl = new URL(r.out.body.audioUrl);
  const audioId = signedUrl.searchParams.get('audio');
  const audioSig = signedUrl.searchParams.get('sig');

  // Valid signature returns audio bytes; bad signature returns 403
  const badRes = mockRes();
  await feedbackHandler({ method: 'GET', url: `/api/feedback?audio=${audioId}&sig=wrong` }, badRes, { ensureReady });
  assert.strictEqual(badRes.out.statusCode, 403);

  const okRes = mockRes();
  await feedbackHandler(
    { method: 'GET', url: `/api/feedback?audio=${audioId}&sig=${audioSig}` },
    okRes,
    {
      ensureReady,
      get: async (url) => {
        const entry = blobStore.get(url);
        return {
          blob: { contentType: entry.opts.contentType },
          stream: new ReadableStream({
            start(ctrl) { ctrl.enqueue(entry.buf); ctrl.close(); },
          }),
        };
      },
    }
  );
  assert.strictEqual(okRes.out.statusCode, 200);
  assert.strictEqual(Buffer.from(okRes.out.body).toString('utf8'), 'FAKE_M4A_BYTES');

  console.log('All auth, sync & voice-feedback API tests passed.');
})();
