/* Beta feedback endpoint: optional voice note (private Vercel Blob) + Notion event log row + Postgres record. */
const { put, get } = require('@vercel/blob');
const { randomToken, signAudioLink, verifyAudioLink } = require('../lib/auth-core');
const { ensureReady } = require('../lib/db');
const logHandler = require('./log');
const { resolveSession, ipHashOf } = require('./auth')._test;

const MAX_AUDIO_BYTES = 2 * 1024 * 1024;
/* Abuse caps (2026-12-23). A signed-in family's feedback is tied to its session and takes familyId from it.
   Local learners who never signed in (e.g. the Mac app's own profiles) can still send feedback, but those rows are
   stored with verified = false and family_id = NULL, and are capped per IP and in total, per rolling day. */
const DAILY_PER_SESSION = 30;
const DAILY_ANON_PER_IP = 10;
const DAILY_ANON_TOTAL = 60;
const MIME_EXT = {
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
};

const cleanStr = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

function getQueryParams(req) {
  if (req.query?.audio || req.query?.sig) {
    return { audio: String(req.query.audio || ''), sig: String(req.query.sig || '') };
  }
  try {
    const u = new URL(req.url, 'https://local.invalid');
    return { audio: u.searchParams.get('audio') || '', sig: u.searchParams.get('sig') || '' };
  } catch {
    return { audio: '', sig: '' };
  }
}

function originFromReq(req) {
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host || 'ukulele-master-two.vercel.app';
  const proto = req.headers?.['x-forwarded-proto'] || 'https';
  return `${proto}://${host}`;
}

async function handler(req, res, deps = {}) {
  const blobPut = deps.put || put;
  const blobGet = deps.get || get;
  const getDb = deps.ensureReady || ensureReady;
  const fetchImpl = deps.fetchImpl || fetch;

  if (req.method === 'GET') {
    const { audio, sig } = getQueryParams(req);
    const id = cleanStr(audio, 64);
    const secret = process.env.AUTH_SECRET || '';
    if (!id || !verifyAudioLink(id, sig, secret)) return res.status(403).json({ error: 'forbidden' });
    let sql = null;
    try { sql = await getDb(); } catch { sql = null; }
    if (!sql) return res.status(503).json({ error: 'storage_unavailable' });
    const rows = await sql`SELECT audio_url, audio_mime FROM feedback_entries WHERE id = ${id} LIMIT 1`;
    const row = rows[0];
    if (!row?.audio_url) return res.status(404).json({ error: 'not_found' });
    const result = await blobGet(row.audio_url, { access: 'private' });
    if (!result?.stream) return res.status(404).json({ error: 'not_found' });
    const buf = Buffer.from(await new Response(result.stream).arrayBuffer());
    res.setHeader('Content-Type', row.audio_mime || result.blob?.contentType || 'audio/webm');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.status(200).send(buf);
  }

  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  if (Buffer.isBuffer?.(body)) { try { body = JSON.parse(body.toString('utf8')); } catch { body = null; } }
  if (!body || typeof body !== 'object') return res.status(400).json({ error: 'bad_body' });

  const mood = body.mood === 'up' || body.mood === 'down' ? body.mood : '';
  if (!mood) return res.status(400).json({ error: 'mood_required' });
  const note = cleanStr(body.note, 280);
  const screen = cleanStr(body.screen, 40);
  const song = cleanStr(body.song, 120);
  const profile = cleanStr(body.profile, 24).toLowerCase().replace(/[^a-z0-9-]/g, '') || 'edu';
  const learner = cleanStr(body.learner, 24).replace(/[<>&"'`]/g, '') || profile;
  const device = cleanStr(body.device, 16);
  const version = cleanStr(body.version, 12);
  const durationSec = Math.max(0, Math.min(60, Math.round(Number(body.durationSec) || 0)));

  // Who is sending: a valid session (cookie or Bearer) wins; the body's familyId is never trusted.
  let sql = null;
  try { sql = await getDb(); } catch { sql = null; }
  let sess = null;
  if (sql) { try { sess = await resolveSession(sql, req); } catch { sess = null; } }
  const verified = Boolean(sess);
  const familyId = sess ? sess.family_id : null;
  const sessionHash = sess ? sess.token_hash : null;
  const ipHash = ipHashOf(req);
  if (sql) {
    try {
      const rows = verified
        ? await sql`SELECT count(*)::int AS mine, 0 AS total FROM feedback_entries WHERE session_hash = ${sessionHash} AND created_at > now() - interval '1 day'`
        : await sql`SELECT count(*) FILTER (WHERE ip_hash = ${ipHash})::int AS mine, count(*)::int AS total FROM feedback_entries WHERE verified = false AND created_at > now() - interval '1 day'`;
      const mine = rows[0]?.mine || 0;
      const total = rows[0]?.total || 0;
      const over = verified ? mine >= DAILY_PER_SESSION : (mine >= DAILY_ANON_PER_IP || total >= DAILY_ANON_TOTAL);
      if (over) return res.status(429).json({ error: 'daily_limit' });
    } catch { /* counting is best-effort */ }
  }

  const id = `fb_${Date.now()}_${randomToken(6).replace(/[^a-z0-9]/gi, '').slice(0, 8)}`;
  let audioUrl = '';
  let signedAudioUrl = '';
  let audioMime = '';

  if (body.audioBase64) {
    const rawMime = String(body.audioMime || 'audio/webm').split(';')[0].trim().toLowerCase();
    const ext = MIME_EXT[rawMime];
    if (!ext) return res.status(400).json({ error: 'unsupported_audio_type' });
    const rawB64 = String(body.audioBase64).replace(/^data:[^,]+;base64,/, '');
    const buf = Buffer.from(rawB64, 'base64');
    if (!buf.length || buf.length > MAX_AUDIO_BYTES) return res.status(413).json({ error: 'audio_too_large' });
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const uploaded = await blobPut(`feedback/${id}.${ext}`, buf, {
        access: 'private',
        contentType: rawMime,
        addRandomSuffix: false,
      });
      audioUrl = uploaded.url;
      audioMime = rawMime;
      if (process.env.AUTH_SECRET) {
        const sig = signAudioLink(id, process.env.AUTH_SECRET);
        signedAudioUrl = `${originFromReq(req)}/api/feedback?audio=${encodeURIComponent(id)}&sig=${encodeURIComponent(sig)}`;
      }
    }
  }

  let savedDb = false;
  try {
    if (sql) {
      await sql`
        INSERT INTO feedback_entries (id, family_id, learner_id, learner_name, mood, note, screen, song, audio_url, audio_mime, duration_sec, device, version, verified, session_hash, ip_hash)
        VALUES (${id}, ${familyId}, ${profile}, ${learner}, ${mood}, ${note}, ${screen}, ${song}, ${audioUrl || null}, ${audioMime || null}, ${durationSec}, ${device}, ${version}, ${verified}, ${sessionHash}, ${ipHash})
      `;
      savedDb = true;
    }
  } catch { /* best-effort DB write; Notion log still runs below */ }

  let savedNotion = false;
  const notionToken = process.env.NOTION_LOG_TOKEN;
  const notionDb = process.env.NOTION_LOG_DB;
  if (notionToken && notionDb && logHandler._test?.toRow && logHandler._test?.createPage) {
    try {
      const ev = {
        ev: 'feedback',
        t: new Date().toISOString(),
        v: version,
        d: {
          mood,
          ...(note ? { note } : {}),
          ...(screen ? { screen } : {}),
          ...(song ? { song } : {}),
          ...(durationSec ? { duration: `${durationSec}s` } : {}),
          ...(signedAudioUrl ? { audio: signedAudioUrl } : {}),
        },
      };
      const props = logHandler._test.toRow({ profile, name: learner, device, verified, familyId }, ev);
      if (props) {
        await logHandler._test.createPage(notionToken, notionDb, props, fetchImpl);
        savedNotion = true;
      }
    } catch { /* non-fatal */ }
  }

  return res.status(202).json({ ok: true, id, hasAudio: Boolean(audioUrl), audioUrl: signedAudioUrl || null, savedDb, savedNotion, verified });
}

module.exports = handler;
module.exports._test = { MAX_AUDIO_BYTES, MIME_EXT, DAILY_PER_SESSION, DAILY_ANON_PER_IP, DAILY_ANON_TOTAL };
