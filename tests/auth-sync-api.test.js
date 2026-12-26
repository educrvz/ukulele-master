/* Node unit & contract tests for auth-core, api/auth, api/sync, and api/feedback (no live DB required). */
const assert = require('assert');
const crypto = require('crypto');
const authCore = require('../lib/auth-core');
const dbMod = require('../lib/db');
const authHandler = require('../api/auth');
const syncHandler = require('../api/sync');
const feedbackHandler = require('../api/feedback');
const logHandler = require('../api/log');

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
  const joinFails = []; // { ip_hash, at }
  const sqlLog = [];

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
    sqlLog.push(q);
    if (sql._fail && sql._fail.test(q)) throw new Error('mock storage down');
    if (q.startsWith('SELECT count(*) FILTER (WHERE ip_hash = ?)::int AS ip, count(*)::int AS total FROM join_failures')) {
      const since = Date.now() - vals[1] * 60000;
      const recent = joinFails.filter((x) => x.at > since);
      return [{ ip: recent.filter((x) => x.ip_hash === vals[0]).length, total: recent.length }];
    }
    if (q.startsWith('INSERT INTO join_failures')) {
      joinFails.push({ ip_hash: vals[0], at: Date.now() });
      return [];
    }
    if (q.startsWith('DELETE FROM join_failures')) return [];
    if (q.startsWith('SELECT id FROM families WHERE id <> ?')) {
      const [fid, email, extraJson] = vals;
      const extra = JSON.parse(extraJson)[0];
      const hit = [...families.values()].find((f) => f.id !== fid && ((f.email || '').toLowerCase() === email || (f.extra_emails || []).includes(extra)));
      return hit ? [{ id: hit.id }] : [];
    }
    if (q.startsWith('SELECT count(*)::int AS mine, 0 AS total FROM feedback_entries')) {
      return [{ mine: feedbacks.filter((x) => x.session_hash === vals[0]).length, total: 0 }];
    }
    if (q.startsWith('SELECT count(*) FILTER (WHERE ip_hash = ?)::int AS mine')) {
      const anon = feedbacks.filter((x) => !x.verified);
      return [{ mine: anon.filter((x) => x.ip_hash === vals[0]).length, total: anon.length }];
    }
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
      sessions.set(vals[0], { token_hash: vals[0], family_id: vals[1], email: vals[2], device: vals[3], expires_at: vals[4], method: vals[5], session_method: vals[5] });
      return [];
    }
    if (q.startsWith('SELECT count(*)::int AS cnt FROM auth_codes')) {
      return [{ cnt: codes.filter((c) => c.email === vals[0]).length }];
    }
    if (q.startsWith('INSERT INTO auth_codes')) {
      codes.push({ id: codes.length + 1, email: vals[0], code_hash: vals[1], expires_at: vals[2], attempts: 0, used: false, purpose: vals[3] || 'login' });
      return [];
    }
    if (q.startsWith('SELECT id, code_hash, expires_at, attempts, used FROM auth_codes')) {
      const purpose = q.includes("purpose = 'login'") ? 'login' : vals[1];
      const hits = codes.filter((c) => c.email === vals[0] && !c.used && c.purpose === purpose);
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
      feedbacks.push({ id: vals[0], family_id: vals[1], audio_url: vals[8], audio_mime: vals[9], verified: vals[13], session_hash: vals[14], ip_hash: vals[15] });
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
  sql._sessions = sessions;
  sql._joinFails = joinFails;
  sql._codes = codes;
  sql._log = sqlLog;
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
  assert.ok(ran.some((x) => /UPDATE families SET .*email = NULL, extra_emails = '\[\]'::jsonb WHERE id = /.test(x.q)), 'sandbox reset clears linked emails');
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

  // 7. Join throttle: wrong codes are throttled per IP; valid QR tokens always work; correct codes keep working
  //    from other IPs; a spread-out attack only blocks IPs that guessed wrong; kill switch; storage errors fail open.
  const { JOIN_IP_MAX_FAILS, JOIN_GLOBAL_MAX_FAILS } = authHandler._test;
  const join = async (body, ip) => {
    const rr = mockRes();
    await authHandler({ method: 'POST', url: '/api/auth?action=join', headers: { 'x-forwarded-for': `${ip}, 10.0.0.1` }, body }, rr, { ensureReady });
    return rr.out;
  };
  for (let i = 0; i < JOIN_IP_MAX_FAILS; i++) {
    const o = await join({ code: `ZZZ-${i}` }, '203.0.113.7');
    assert.strictEqual(o.statusCode, 404, 'wrong code answers 404 until the limit');
  }
  let o = await join({ code: 'NOPE-UKE' }, '203.0.113.7');
  assert.strictEqual(o.statusCode, 429, 'wrong guesses past the limit are throttled');
  assert.strictEqual(o.body.error, 'too_many_attempts');
  o = await join({ code: 'DEIA-UKE' }, '203.0.113.7');
  assert.strictEqual(o.statusCode, 429, 'the throttled IP gets no answer, even for a right code');
  o = await join({ token: deiaTok }, '203.0.113.7');
  assert.strictEqual(o.statusCode, 200, 'a valid QR token always works, even from a throttled IP');
  assert.strictEqual(o.body.family.id, 'deia');
  o = await join({ code: 'DEIA-UKE' }, '198.51.100.20');
  assert.strictEqual(o.statusCode, 200, 'the printed code still works from another IP');
  o = await join({ code: 'TEST-UKE' }, '198.51.100.20');
  assert.strictEqual(o.statusCode, 200, 'sandbox code still works');
  o = await join({ token: 'x'.repeat(24) }, '198.51.100.30');
  assert.strictEqual(o.statusCode, 404, 'wrong token still answers 404');
  assert.strictEqual(sql._joinFails.filter((x) => x.ip_hash === authHandler._test.ipHashOf({ headers: { 'x-forwarded-for': '198.51.100.30' } })).length, 1, 'wrong tokens count as failures');
  // Raw IPs are never stored.
  assert.ok(sql._joinFails.every((x) => /^[0-9a-f]{64}$/.test(x.ip_hash)));
  // Spread-out attack: global failures over the threshold.
  while (sql._joinFails.length < JOIN_GLOBAL_MAX_FAILS) sql._joinFails.push({ ip_hash: `bot${sql._joinFails.length}`, at: Date.now() });
  await join({ code: 'TYPO-UKE' }, '192.0.2.50');
  o = await join({ code: 'FE-UKE' }, '192.0.2.50');
  assert.strictEqual(o.statusCode, 429, 'during a global attack an IP that guessed wrong is paused');
  o = await join({ code: 'FE-UKE' }, '192.0.2.51');
  assert.strictEqual(o.statusCode, 200, 'during a global attack a clean IP with the right code still joins');
  o = await join({ token: feTok }, '192.0.2.50');
  assert.strictEqual(o.statusCode, 200, 'during a global attack the QR token still joins');
  process.env.JOIN_THROTTLE = 'off';
  o = await join({ code: 'DEIA-UKE' }, '203.0.113.7');
  assert.strictEqual(o.statusCode, 200, 'JOIN_THROTTLE=off disables the throttle');
  delete process.env.JOIN_THROTTLE;
  sql._fail = /join_failures/;
  o = await join({ code: 'DEIA-UKE' }, '203.0.113.7');
  assert.strictEqual(o.statusCode, 200, 'throttle storage errors fail open');
  o = await join({ code: 'NOT-A-CODE' }, '203.0.113.7');
  assert.strictEqual(o.statusCode, 404, 'a failed failure-write never becomes a 500');
  sql._fail = null;
  sql._joinFails.length = 0;

  // Sessions remember how they were opened.
  const sessByTok = (t) => sql._sessions.get(authCore.hashToken(t));
  const codeSess = (await join({ code: 'FE-UKE' }, '198.51.100.21')).body.sessionToken;
  const qrSess = (await join({ token: feTok }, '198.51.100.21')).body.sessionToken;
  assert.strictEqual(sessByTok(codeSess).method, 'code');
  assert.strictEqual(sessByTok(qrSess).method, 'token');
  // Code-opened and QR-opened sessions both sync as before.
  for (const t of [codeSess, qrSess]) {
    const rr = mockRes();
    await syncHandler({ method: 'GET', url: '/api/sync', headers: { authorization: `Bearer ${t}` } }, rr, { ensureReady });
    assert.strictEqual(rr.out.statusCode, 200, 'code and QR sessions still sync');
  }
  // A session from before this change (no method) keeps working for sync.
  sessByTok(sessTok).method = null; sessByTok(sessTok).session_method = null;
  r = mockRes();
  await syncHandler({ method: 'GET', url: '/api/sync', headers: { authorization: `Bearer ${sessTok}` } }, r, { ensureReady });
  assert.strictEqual(r.out.statusCode, 200, 'legacy sessions still sync');

  // 8. link-email: only QR / email sessions, verified by a code sent to the new address, unique across families.
  const link = async (tok, body, fetchImpl) => {
    const rr = mockRes();
    await authHandler({ method: 'POST', url: '/api/auth?action=link-email', headers: { authorization: `Bearer ${tok}` }, body }, rr, { ensureReady, fetchImpl });
    return rr.out;
  };
  let mailed = [];
  const mailFetch = async (_url, opts) => { const b = JSON.parse(opts.body); mailed.push({ to: b.to[0], code: b.html.match(/>(\d{6})</)[1], subject: b.subject }); return { ok: true, status: 200 }; };
  o = await link(codeSess, { email: 'attacker@example.com' }, mailFetch);
  assert.strictEqual(o.statusCode, 403, 'a typed-code session cannot link an email');
  assert.strictEqual(o.body.error, 'link_needs_qr_or_email_session');
  o = await link(sessTok, { email: 'old@example.com' }, mailFetch);
  assert.strictEqual(o.statusCode, 403, 'a legacy session cannot link an email');
  o = await link('not-a-session', { email: 'x@example.com' }, mailFetch);
  assert.strictEqual(o.statusCode, 401);
  delete process.env.RESEND_API_KEY;
  o = await link(qrSess, { email: 'fe@example.com' }, mailFetch);
  assert.strictEqual(o.statusCode, 503, 'without Resend nothing can be verified, so nothing is linked');
  assert.strictEqual(o.body.error, 'email_not_configured');
  assert.strictEqual(sql._families.get('fe').email, null);
  process.env.RESEND_API_KEY = 'mock-resend';
  o = await link(qrSess, { email: 'Fe@Example.com' }, mailFetch);
  assert.strictEqual(o.statusCode, 200);
  assert.strictEqual(o.body.pending, true);
  assert.strictEqual(mailed.length, 1);
  assert.strictEqual(mailed[0].to, 'fe@example.com');
  assert.ok(/confirm this email/.test(mailed[0].subject));
  assert.strictEqual(sql._families.get('fe').email, null, 'nothing is saved before the code is confirmed');
  // The link code cannot be used to sign in.
  r = mockRes();
  await authHandler({ method: 'POST', url: '/api/auth?action=verify-code', body: { email: 'fe@example.com', code: mailed[0].code } }, r, { ensureReady });
  assert.strictEqual(r.out.statusCode, 401, 'a link code is not a login code');
  const wrong = mailed[0].code === '000000' ? '111111' : '000000';
  o = await link(qrSess, { email: 'fe@example.com', code: wrong }, mailFetch);
  assert.strictEqual(o.statusCode, 401);
  assert.strictEqual(o.body.error, 'wrong_code');
  o = await link(qrSess, { email: 'fe@example.com', code: mailed[0].code }, mailFetch);
  assert.strictEqual(o.statusCode, 200);
  assert.strictEqual(o.body.email, 'fe@example.com');
  assert.strictEqual(sql._families.get('fe').email, 'fe@example.com');
  o = await link(qrSess, { email: 'fe@example.com', code: mailed[0].code }, mailFetch);
  assert.strictEqual(o.statusCode, 401, 'a code works once');
  // Another family cannot claim the same address (from a QR session either).
  const deiaQr = (await join({ token: deiaTok }, '198.51.100.22')).body.sessionToken;
  o = await link(deiaQr, { email: 'fe@example.com' }, mailFetch);
  assert.strictEqual(o.statusCode, 409, 'an email belongs to one family only');
  o = await link(deiaQr, { email: 'cousin@example.com' }, mailFetch);
  assert.strictEqual(o.statusCode, 409, "the new email family's address is taken too");
  // An email-OTP session may link a second address for its own family.
  const cousinSess = sql._sessions.get([...sql._sessions.keys()].find((k) => sql._sessions.get(k).method === 'email'));
  assert.ok(cousinSess, 'email sign-in sessions are tagged');
  // Email login picks the family that owns the address.
  mailed = [];
  r = mockRes();
  await authHandler({ method: 'POST', url: '/api/auth?action=request-code', body: { email: 'fe@example.com' } }, r, { ensureReady, fetchImpl: mailFetch });
  assert.strictEqual(r.out.statusCode, 200);
  r = mockRes();
  await authHandler({ method: 'POST', url: '/api/auth?action=verify-code', body: { email: 'fe@example.com', code: mailed[0].code } }, r, { ensureReady });
  assert.strictEqual(r.out.statusCode, 200);
  assert.strictEqual(r.out.body.family.id, 'fe');
  assert.strictEqual(r.out.body.isNewFamily, false);

  // 9. Feedback: familyId comes from the session, never the body; anonymous feedback still works but is unverified;
  //    daily caps per session and for anonymous senders.
  const fb = async (headers, body) => {
    const rr = mockRes();
    await feedbackHandler({ method: 'POST', url: '/api/feedback', headers: { host: 'ukulele-master-two.vercel.app', ...headers }, body: { mood: 'up', ...body } }, rr, { ensureReady, put: async (path) => ({ url: `https://blob/${path}` }) });
    return rr.out;
  };
  const before = sql._feedbacks.length;
  o = await fb({ authorization: `Bearer ${deiaQr}` }, { familyId: 'edu', profile: 'julia', learner: 'Julia' });
  assert.strictEqual(o.statusCode, 202);
  assert.strictEqual(o.body.verified, true);
  let row = sql._feedbacks[sql._feedbacks.length - 1];
  assert.strictEqual(row.family_id, 'deia', 'familyId is taken from the session');
  assert.strictEqual(row.verified, true);
  o = await fb({ cookie: `uke_session=${encodeURIComponent(codeSess)}` }, { familyId: 'deia' });
  assert.strictEqual(sql._feedbacks[sql._feedbacks.length - 1].family_id, 'fe', 'cookie sessions work too');
  o = await fb({ 'x-real-ip': '203.0.113.99' }, { familyId: 'deia', profile: 'edu' });
  assert.strictEqual(o.statusCode, 202, 'anonymous feedback (local learners) still works');
  assert.strictEqual(o.body.verified, false);
  assert.strictEqual(o.body.savedDb, true);
  row = sql._feedbacks[sql._feedbacks.length - 1];
  assert.strictEqual(row.family_id, null, 'an anonymous sender cannot claim a family');
  assert.strictEqual(row.verified, false);
  assert.strictEqual(sql._feedbacks.length, before + 3);
  const { DAILY_PER_SESSION, DAILY_ANON_PER_IP, DAILY_ANON_TOTAL } = feedbackHandler._test;
  while (sql._feedbacks.filter((x) => x.session_hash === authCore.hashToken(deiaQr)).length < DAILY_PER_SESSION) {
    sql._feedbacks.push({ id: 'pad', session_hash: authCore.hashToken(deiaQr), verified: true });
  }
  let uploads = 0;
  const rr429 = mockRes();
  await feedbackHandler({ method: 'POST', url: '/api/feedback', headers: { authorization: `Bearer ${deiaQr}` }, body: { mood: 'up', audioBase64: fakeAudio, audioMime: 'audio/mp4' } }, rr429, { ensureReady, put: async () => { uploads++; return { url: 'x' }; } });
  assert.strictEqual(rr429.out.statusCode, 429, 'per-session daily cap');
  assert.strictEqual(uploads, 0, 'no upload happens once capped');
  const anonIp = authHandler._test.ipHashOf({ headers: { 'x-real-ip': '203.0.113.99' } });
  while (sql._feedbacks.filter((x) => !x.verified && x.ip_hash === anonIp).length < DAILY_ANON_PER_IP) sql._feedbacks.push({ id: 'pad', verified: false, ip_hash: anonIp });
  o = await fb({ 'x-real-ip': '203.0.113.99' }, {});
  assert.strictEqual(o.statusCode, 429, 'anonymous per-IP daily cap');
  o = await fb({ 'x-real-ip': '203.0.113.100' }, {});
  assert.strictEqual(o.statusCode, 202, 'another anonymous IP is not affected');
  while (sql._feedbacks.filter((x) => !x.verified).length < DAILY_ANON_TOTAL) sql._feedbacks.push({ id: 'pad', verified: false, ip_hash: 'other' });
  o = await fb({ 'x-real-ip': '203.0.113.101' }, {});
  assert.strictEqual(o.statusCode, 429, 'anonymous total daily cap');
  o = await fb({ authorization: `Bearer ${codeSess}` }, {});
  assert.strictEqual(o.statusCode, 202, 'signed-in families are not affected by the anonymous cap');

  // 10. /api/log rows say whether they came from a family session.
  process.env.NOTION_LOG_TOKEN = 'secret_test'; process.env.NOTION_LOG_DB = 'db123';
  const pages = [];
  const notionFetch = async (_u, opts) => { pages.push(JSON.parse(opts.body).properties); return { ok: true, status: 200 }; };
  const ev = { ev: 'open', t: new Date().toISOString() };
  r = mockRes();
  await logHandler({ method: 'POST', headers: { authorization: `Bearer ${deiaQr}` }, body: { profile: 'julia', name: 'Julia', events: [ev] } }, r, notionFetch, { ensureReady });
  assert.strictEqual(r.out.statusCode, 202);
  assert.ok(pages[0].Details.rich_text[0].text.content.startsWith('family: deia'), 'verified log rows carry the session family');
  r = mockRes();
  await logHandler({ method: 'POST', headers: {}, body: { profile: 'edu', name: 'Edu', events: [ev] } }, r, notionFetch, { ensureReady });
  assert.strictEqual(r.out.statusCode, 202, 'anonymous logging still works');
  assert.ok(pages[1].Details.rich_text[0].text.content.startsWith('unverified'), 'anonymous log rows are marked unverified');
  r = mockRes();
  await logHandler({ method: 'POST', headers: {}, body: { profile: 'edu', name: 'Edu', events: [ev] } }, r, notionFetch, { ensureReady: async () => { throw new Error('db down'); } });
  assert.strictEqual(r.out.statusCode, 202, 'logging never depends on the database');
  delete process.env.NOTION_LOG_TOKEN; delete process.env.NOTION_LOG_DB;

  console.log('All auth, sync & voice-feedback API tests passed.');
})().catch((e) => { console.error(e); process.exit(1); });
