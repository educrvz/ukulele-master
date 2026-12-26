/* js/log.js sending rules in a tiny fake browser: resend round, beacons, session header. Run: node tests/event-queue.test.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const code = fs.readFileSync(path.join(__dirname, '../js/log.js'), 'utf8');

function phone(stored) {
  const store = new Map(Object.entries(stored)), posts = [], beacons = [], on = {};
  const net = { ok: true };
  const w = {
    UkeProfile: { id: 'ana', name: 'Ana' }, location: { hostname: 'app.example', search: '' }, document: { visibilityState: 'visible' },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    navigator: { onLine: true, sendBeacon: (u, b) => { beacons.push(b.parts[0]); return true; } }, Blob: class { constructor(p) { this.parts = p; } },
    addEventListener: (k, f) => { on[k] = f; }, matchMedia: () => ({ matches: false }), URLSearchParams, setTimeout: () => 1,
    fetch: async (u, o) => { posts.push({ headers: o.headers, body: JSON.parse(o.body) }); return { ok: net.ok }; },
  };
  w.window = w;
  vm.runInNewContext(code, w);
  return { log: w.UkeLog, posts, beacons, on, net, w, saved: () => JSON.parse(store.get('uke-log-ana')) };
}
const ev = (n) => ({ n, t: '2026-12-25T12:00:00Z', ev: 'error', d: { message: 'm' + n } });

(async () => {
  // A phone from before this version: everything was marked as sent although the server had refused it.
  let p = phone({ 'uke-log-ana': JSON.stringify({ seq: 30, sent: 30, ev: Array.from({ length: 30 }, (_, i) => ev(i + 1)) }), 'uke-auth': JSON.stringify({ sessionToken: 'tok' }) });
  assert.equal(p.log.pending(), 30, 'old events are offered once more');
  p.net.ok = false; await p.log.flush(); assert.equal(p.log.pending(), 30, 'a refusal keeps them');
  p.net.ok = true; await p.log.flush(); assert.equal(p.log.pending(), 5);
  await p.log.flush(); assert.equal(p.log.pending(), 0);
  assert.equal(p.posts[0].headers.Authorization, 'Bearer tok');
  assert.equal(p.posts[0].body.events[0].n, 1);
  // Only once: the next visit has nothing old to send.
  const again = phone({ 'uke-log-ana': JSON.stringify(p.saved()) });
  assert.equal(again.log.pending(), 0);

  // Closing the app sends a beacon but does not count it as delivered.
  p = phone({}); p.log.log('open', {});
  p.w.document.visibilityState = 'hidden'; p.on.visibilitychange();
  assert.equal(p.beacons.length, 1); assert.equal(p.log.pending(), 1);
  await p.log.flush(); assert.equal(p.log.pending(), 0);
  assert.equal(p.posts[0].headers.Authorization, undefined, 'no session, no header');
  assert.equal(p.log.log('open').n, 2, 'numbers keep growing');
  console.log('Event queue checks passed.');
})().catch((e) => { console.error(e); process.exit(1); });
