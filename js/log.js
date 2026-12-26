/* Per-learner event and error log (2026-12-15).
   Keeps the last 200 events in localStorage `uke-log-<profile>` (included in the Diary backup) and sends unsent
   events in small batches to /api/log, which files them in Edu's Notion so he can see practice and errors
   without asking anyone for an export, and (since 2026-12-26) in the app's own database, where a repeated event is
   stored once. Offline or failed sends stay queued and retry on the next visit.
   Never logs lyrics, recordings or free text beyond short error messages and feedback notes. */
(function () {
  const profile = window.UkeProfile || { id: 'edu' };
  const KEY = 'uke-log-' + profile.id;
  const MAX = 200, BATCH = 25;
  // Until 2026-12-26 a send on closing the app counted as delivered even when the server refused it. A new round
  // makes each device offer its kept events once more; the server ignores the ones it already has.
  const ROUND = 2;
  const version = () => (window.__uke && window.__uke.version) || '';
  const device = (() => {
    try {
      let d = localStorage.getItem('uke-device');
      if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem('uke-device', d); }
      return d;
    } catch { return 'nostore'; }
  })();
  const read = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return { seq: o.seq || 0, sent: o.r === ROUND ? o.sent || 0 : 0, r: ROUND, ev: Array.isArray(o.ev) ? o.ev : [] }; } catch { return { seq: 0, sent: 0, r: ROUND, ev: [] }; } };
  const write = (st) => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* storage full: drop silently */ } };
  const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
  // Local test runs and ?nolog=1 never send anything.
  // (Tests set localStorage `uke-log-force` to exercise sending against a mocked /api/log.)
  const local = (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) && !localStorage.getItem('uke-log-force')) || new URLSearchParams(location.search).has('nolog');

  function log(ev, data) {
    const st = read();
    const entry = { n: ++st.seq, t: new Date().toISOString(), ev: clip(ev, 40), v: version() };
    if (data && typeof data === 'object') {
      const d = {};
      Object.keys(data).slice(0, 12).forEach((k) => { const x = data[k]; d[clip(k, 30)] = typeof x === 'number' || typeof x === 'boolean' ? x : clip(x, 300); });
      entry.d = d;
    }
    st.ev.push(entry);
    if (st.ev.length > MAX) st.ev = st.ev.slice(-MAX);
    write(st);
    schedule();
    return entry;
  }

  let errCount = 0;
  function error(kind, message, extra) {
    if (++errCount > 20) return; // one broken loop must not flood the log
    log('error', { kind, message: clip(message, 300), ...(extra || {}) });
  }
  addEventListener('error', (e) => {
    if (e.target && e.target !== window && e.target.tagName) { error('resource', e.target.src || e.target.href || e.target.tagName); return; }
    error('js', e.message, { at: `${clip((e.filename || '').split('/').pop(), 40)}:${e.lineno || 0}` });
  }, true);
  addEventListener('unhandledrejection', (e) => error('promise', e.reason && (e.reason.message || e.reason)));

  // iPhones can drop the session cookie, so the saved session goes along, as in js/sync.js.
  const bearer = () => { try { const t = JSON.parse(localStorage.getItem('uke-auth') || '{}').sessionToken; return t ? { Authorization: 'Bearer ' + t } : {}; } catch { return {}; } };

  let timer = null, busy = false;
  function schedule(ms) {
    if (local || timer) return;
    timer = setTimeout(() => { timer = null; flush(); }, ms ?? 4000);
  }
  async function flush(beacon) {
    if (local || busy || navigator.onLine === false) return;
    const st = read();
    const pending = st.ev.filter((x) => x.n > st.sent).slice(0, BATCH);
    if (!pending.length) return;
    const body = JSON.stringify({ profile: profile.id, name: profile.name, kid: !!profile.kid, device, events: pending });
    const upTo = pending[pending.length - 1].n;
    if (beacon && navigator.sendBeacon) {
      // A beacon has no answer, so the events stay queued and the next visit confirms them.
      navigator.sendBeacon('/api/log', new Blob([body], { type: 'application/json' }));
      return;
    }
    busy = true;
    try {
      const r = await fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json', ...bearer() }, body, keepalive: true });
      // 2xx = stored (or deliberately dropped by the server cap); anything else stays queued.
      if (r.ok) { const s = read(); s.sent = Math.max(s.sent, upTo); write(s); if (st.ev.some((x) => x.n > upTo)) schedule(1500); }
    } catch { /* offline or blocked: retry later */ } finally { busy = false; }
  }
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(true); });
  addEventListener('online', () => schedule(1000));

  window.UkeLog = Object.freeze({
    log,
    error,
    flush,
    all: () => read().ev,
    pending: () => { const st = read(); return st.ev.filter((x) => x.n > st.sent).length; },
    device,
  });
  addEventListener('load', () => log('open', { online: navigator.onLine !== false, standalone: matchMedia('(display-mode: standalone)').matches }));
})();
