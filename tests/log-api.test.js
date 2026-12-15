/* Contract checks for api/log.js (no network: Notion is a stub). Run: node tests/log-api.test.js */
const assert = require('assert');
const handler = require('../api/log.js');
const { toRow, parseBatch, takeRows, usage, DAILY_ROWS } = handler._test;

const now = new Date().toISOString();
const res = () => { const r = { code: 0, body: null, headers: {} }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.setHeader = (k, v) => { r.headers[k] = v; }; return r; };
const batch = (events, extra) => ({ profile: 'theo', name: 'Theo', kid: true, device: 'abc123', events, ...extra });

(async () => {
  // Shape checks
  assert.equal(parseBatch(null), null);
  assert.equal(parseBatch({ profile: '../x', events: [{}] }), null, 'profile must be a slug');
  assert.equal(parseBatch(batch(new Array(26).fill({}))), null, 'max 25 events');
  assert.equal(parseBatch(batch([{}], { name: '<b>T</b>' })).name, 'bT/b', 'markup stripped from names');

  // Row mapping
  const b = parseBatch(batch([{}]));
  const ci = toRow(b, { ev: 'checkin', t: now, v: '5.8.0', d: { song: 'One Love', step: 'hold', result: 'easy', evidence: 'mic' } });
  assert.equal(ci.Type.select.name, 'checkin');
  assert.equal(ci.Learner.select.name, 'Theo');
  assert.equal(ci.Result.select.name, 'easy');
  assert.equal(ci.Evidence.select.name, 'mic');
  assert.equal(ci.Song.rich_text[0].text.content, 'One Love');
  assert.ok(ci.Event.title[0].text.content.startsWith('Theo · checkin · hold easy'));
  const fb = toRow(b, { ev: 'feedback', t: now, d: { mood: 'down', note: 'tuner is confusing' } });
  assert.equal(fb.Result.select.name, 'down');
  assert.ok(fb.Details.rich_text[0].text.content.includes('tuner is confusing'));
  assert.equal(toRow(b, { ev: 'hack', t: now }), null, 'unknown event types are refused');
  assert.equal(toRow(b, { ev: 'open', t: '2020-01-01T00:00:00Z' }), null, 'very old events are refused');
  assert.equal(toRow(b, { ev: 'checkin', t: now, d: { result: 'pwned' } }).Result.select, null, 'unknown result values become empty');

  // Handler: not configured -> 503 (device keeps its queue)
  delete process.env.NOTION_LOG_TOKEN; delete process.env.NOTION_LOG_DB;
  let r = res(); await handler({ method: 'POST', body: batch([{ ev: 'open', t: now }]) }, r);
  assert.equal(r.code, 503);
  r = res(); await handler({ method: 'GET' }, r); assert.equal(r.code, 405);
  r = res(); await handler({ method: 'POST', body: '{bad' }, r); assert.equal(r.code, 400);

  // Configured: writes each event, 3 at a time
  process.env.NOTION_LOG_TOKEN = 'secret_test'; process.env.NOTION_LOG_DB = 'db123';
  const calls = [];
  const okFetch = async (url, opt) => { calls.push({ url, opt: { ...opt, body: JSON.parse(opt.body) } }); return { ok: true, status: 200 }; };
  r = res(); await handler({ method: 'POST', body: JSON.stringify(batch([{ ev: 'open', t: now }, { ev: 'checkin', t: now, d: { result: 'ok' } }, { ev: 'nope', t: now }])) }, r, okFetch);
  assert.equal(r.code, 202);
  assert.deepEqual(r.body, { stored: 2, dropped: 1 });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://api.notion.com/v1/pages');
  assert.equal(calls[0].opt.headers.Authorization, 'Bearer secret_test');
  assert.equal(calls[0].opt.body.parent.database_id, 'db123');

  // Notion failure -> 502 and the cap is given back, so the retry is not double-counted
  const before = usage.rows;
  r = res(); await handler({ method: 'POST', body: batch([{ ev: 'open', t: now }]) }, r, async () => ({ ok: false, status: 500 }));
  assert.equal(r.code, 502);
  assert.equal(usage.rows, before);

  // Daily cap: over the cap is accepted and dropped
  usage.rows = DAILY_ROWS - 1;
  calls.length = 0;
  r = res(); await handler({ method: 'POST', body: batch([{ ev: 'open', t: now }, { ev: 'open', t: now }]) }, r, okFetch);
  assert.deepEqual(r.body, { stored: 1, dropped: 1 });
  assert.equal(takeRows(5), 0);

  console.log('Log API contract checks passed.');
})().catch((e) => { console.error(e); process.exit(1); });
