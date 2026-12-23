/* Event and error sink (2026-12-15): devices POST small batches from js/log.js; each event becomes a row in
   the Notion database "Ukulele Master — app events". The site is public, so this route trusts nothing:
   strict shape checks, short strings, a fixed list of event types, and a per-instance daily row cap.
   Needs NOTION_LOG_TOKEN (an internal integration shared with that one database only) and NOTION_LOG_DB.
   Without them it answers 503 and devices keep the events queued locally.
   2026-12-23: the route stays open (local learners who never signed in log too), but each row now says whether it
   came from a signed-in family session: verified rows carry that family's id, the rest are marked "unverified". */
const { ensureReady } = require('../lib/db');
const { resolveSession } = require('./auth')._test;
const TYPES = new Set(['checkin', 'error', 'feedback', 'open', 'song-lookup-failed', 'song-search-failed', 'learner-added', 'session']);
const RESULTS = new Set(['easy', 'ok', 'hard', 'tuned', 'up', 'down']);
const DAILY_ROWS = 400; // per warm instance; a family produces a few dozen a day
const usage = { day: '', rows: 0 };
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const text = (v) => ({ rich_text: v ? [{ text: { content: v } }] : [] });
const select = (v) => ({ select: v ? { name: v.replace(/,/g, ' ') } : null });

function takeRows(n, now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  if (usage.day !== day) { usage.day = day; usage.rows = 0; }
  const allowed = Math.max(0, Math.min(n, DAILY_ROWS - usage.rows));
  usage.rows += allowed;
  return allowed;
}

/* Returns the Notion page properties for one event, or null if the event is not acceptable. */
function toRow(batch, e) {
  if (!e || typeof e !== 'object' || !TYPES.has(e.ev)) return null;
  const t = Date.parse(e.t);
  if (!Number.isFinite(t) || Math.abs(Date.now() - t) > 45 * 864e5) return null; // queued at most ~45 days
  const d = e.d && typeof e.d === 'object' ? e.d : {};
  const learner = batch.name;
  const song = str(d.song, 120);
  const result = RESULTS.has(d.result) ? d.result : RESULTS.has(d.mood) ? d.mood : '';
  const evidence = d.evidence === 'mic' || d.evidence === 'self' ? d.evidence : '';
  const origin = batch.verified ? `family: ${str(batch.familyId, 32)}` : 'unverified';
  const details = [origin, ...Object.entries(d).filter(([k]) => !['song', 'result', 'mood', 'evidence'].includes(k))
    .slice(0, 10).map(([k, v]) => `${str(k, 30)}: ${str(v, 300)}`)].join(' · ').slice(0, 1800);
  const label = { checkin: `${str(d.step, 40)} ${result}`, error: str(d.message, 80), feedback: `${result === 'up' ? '👍' : '👎'} ${str(d.note, 60)}`, open: 'opened the app', session: `${str(d.action, 20)} ${str(d.minutes, 3)} min` }[e.ev] || str(d.reason || d.query || d.id, 60);
  return {
    Event: { title: [{ text: { content: `${learner} · ${e.ev} · ${label}`.slice(0, 200) } }] },
    Type: select(e.ev),
    Learner: select(learner),
    When: { date: { start: new Date(t).toISOString() } },
    Song: text(song),
    Result: select(result),
    Evidence: select(evidence),
    Details: text(details),
    Device: text(str(batch.device, 16)),
    Version: text(str(e.v, 12)),
  };
}

function parseBatch(body) {
  if (!body || typeof body !== 'object') return null;
  const profile = str(body.profile, 24);
  if (!/^[a-z0-9-]{1,24}$/.test(profile) || !Array.isArray(body.events) || !body.events.length || body.events.length > 25) return null;
  const name = str(body.name, 24).replace(/[<>&"'`]/g, '') || profile;
  return { profile, name, device: str(body.device, 16), events: body.events };
}

async function createPage(token, db, properties, fetchImpl) {
  const r = await fetchImpl('https://api.notion.com/v1/pages', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
    body: JSON.stringify({ parent: { database_id: db }, properties }),
  });
  if (!r.ok) throw Object.assign(new Error(`notion ${r.status}`), { status: r.status });
}

async function sessionFamily(req, getDb) {
  try {
    const sql = await getDb();
    if (!sql) return null;
    const sess = await resolveSession(sql, req);
    return sess ? sess.family_id : null;
  } catch {
    return null;
  }
}

async function handler(req, res, fetchImpl = fetch, deps = {}) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  if (Buffer.isBuffer?.(body)) { try { body = JSON.parse(body.toString('utf8')); } catch { body = null; } }
  const batch = parseBatch(body);
  if (!batch) return res.status(400).json({ error: 'Bad batch' });
  const token = process.env.NOTION_LOG_TOKEN, db = process.env.NOTION_LOG_DB;
  if (!token || !db) return res.status(503).json({ error: 'Logging not configured' });
  const familyId = await sessionFamily(req, deps.ensureReady || ensureReady);
  batch.verified = Boolean(familyId);
  batch.familyId = familyId || '';
  const rows = batch.events.map((e) => toRow(batch, e)).filter(Boolean);
  const allowed = takeRows(rows.length);
  // Over the cap: accept and drop, so devices do not retry forever. Errors still stay in the device's own log.
  const todo = rows.slice(0, allowed);
  try {
    for (let i = 0; i < todo.length; i += 3) await Promise.all(todo.slice(i, i + 3).map((p) => createPage(token, db, p, fetchImpl)));
  } catch (err) {
    usage.rows -= allowed; // nothing is double-counted when the device retries
    return res.status(502).json({ error: 'Notion write failed' });
  }
  return res.status(202).json({ stored: todo.length, dropped: batch.events.length - todo.length });
}

module.exports = handler;
module.exports._test = { toRow, parseBatch, takeRows, usage, DAILY_ROWS, createPage };
