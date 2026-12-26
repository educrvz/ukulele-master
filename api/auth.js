/* Family authentication & session management: QR token join, Family Code, Email 6-digit OTP, and learner roster. */
const {
  SESSION_MAX_AGE,
  OTP_TTL_MIN,
  hashToken,
  randomToken,
  normalizeJoinCode,
  normalizeEmail,
  generateOtp,
  slug,
  cleanName,
} = require('../lib/auth-core');
const { ensureReady, resetSandbox, SANDBOX_ID } = require('../lib/db');

/* Join throttle (2026-12-23): wrong Family Codes / tokens are counted per hashed IP in Postgres. A valid QR token always
   works. A correct typed code works unless that same IP made JOIN_IP_MAX_FAILS wrong guesses in the window, or, while
   the whole app sees JOIN_GLOBAL_MAX_FAILS wrong guesses (a spread-out attack), unless that IP made any wrong guess in
   the window. Kill switch: env JOIN_THROTTLE=off. Any storage error fails open (never blocks a join). */
const JOIN_WINDOW_MIN = 15;
const JOIN_IP_MAX_FAILS = 10;
const JOIN_GLOBAL_MAX_FAILS = 200;
const OTP_MAX_PER_15MIN = 5;

const MODES = new Set(['mastery', 'kid-builder', 'kid-explorer', 'kid-toddler']);
const EMOJI = ['🐢', '🦊', '🐼', '🦄', '🐙', '🌈', '⭐', '🎈', '🐸', '🦁', '🌵', '🍉'];

function parseBody(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { return null; } }
  if (Buffer.isBuffer?.(b)) { try { b = JSON.parse(b.toString('utf8')); } catch { return null; } }
  return b && typeof b === 'object' ? b : {};
}

function extractToken(req) {
  const auth = req.headers?.authorization || req.headers?.Authorization || '';
  if (/^Bearer\s+/i.test(auth)) return auth.replace(/^Bearer\s+/i, '').trim();
  const cookieHeader = req.headers?.cookie || '';
  const m = cookieHeader.match(/(?:^|;\s*)uke_session=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

function setSessionCookie(res, token) {
  const secure = process.env.VERCEL || process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `uke_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_MAX_AGE}${secure}`
  );
}

function clearSessionCookie(res) {
  const secure = process.env.VERCEL || process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `uke_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`);
}

function serializeFamily(fam) {
  if (!fam) return null;
  return {
    id: fam.id,
    name: fam.name,
    joinCode: fam.join_code,
    defaultLang: fam.default_lang || 'pt',
    email: fam.email || '',
    extraEmails: Array.isArray(fam.extra_emails) ? fam.extra_emails : [],
  };
}

function serializeLearner(r) {
  return {
    id: r.id,
    name: r.name,
    role: r.role || (r.mode === 'mastery' ? 'adult' : 'kid'),
    age: r.age == null ? null : Number(r.age),
    mode: r.mode || 'mastery',
    kid: r.mode !== 'mastery',
    toddler: r.mode === 'kid-toddler',
    avatarUrl: r.avatar_url || '',
    emoji: r.emoji || '🎸',
    sortOrder: Number(r.sort_order) || 0,
    updatedAt: r.updated_at || null,
  };
}

function clientIp(req) {
  const h = req.headers || {};
  const real = String(h['x-real-ip'] || '').trim();
  if (real) return real.slice(0, 64);
  const fwd = String(h['x-forwarded-for'] || '').split(',')[0].trim();
  if (fwd) return fwd.slice(0, 64);
  return String(req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

const ipHashOf = (req) => hashToken(`ip:${clientIp(req)}`);

async function joinThrottled(sql, ipHash) {
  if (process.env.JOIN_THROTTLE === 'off') return false;
  try {
    const rows = await sql`
      SELECT count(*) FILTER (WHERE ip_hash = ${ipHash})::int AS ip, count(*)::int AS total
      FROM join_failures
      WHERE created_at > now() - make_interval(mins => ${JOIN_WINDOW_MIN})
    `;
    const ip = rows[0]?.ip || 0;
    const total = rows[0]?.total || 0;
    if (ip >= JOIN_IP_MAX_FAILS) return true;
    return total >= JOIN_GLOBAL_MAX_FAILS && ip > 0;
  } catch {
    return false;
  }
}

async function noteJoinFailure(sql, ipHash) {
  if (process.env.JOIN_THROTTLE === 'off') return;
  try {
    await sql`INSERT INTO join_failures (ip_hash) VALUES (${ipHash})`;
    await sql`DELETE FROM join_failures WHERE created_at < now() - interval '1 day'`;
  } catch { /* throttling is best-effort; never turn a 404 into a 500 */ }
}

/* Another family already uses this address (as primary or extra email)? */
async function emailTakenElsewhere(sql, email, familyId) {
  const rows = await sql`
    SELECT id FROM families
    WHERE id <> ${familyId} AND (LOWER(COALESCE(email, '')) = ${email} OR extra_emails @> ${JSON.stringify([email])}::jsonb)
    LIMIT 1
  `;
  return rows.length > 0;
}

async function resolveSession(sql, req) {
  const token = extractToken(req);
  if (!token) return null;
  const rows = await sql`
    SELECT s.token_hash, s.family_id, s.email AS session_email, s.expires_at, s.method AS session_method,
           f.id, f.name, f.email, f.extra_emails, f.join_code, f.default_lang
    FROM sessions s
    JOIN families f ON f.id = s.family_id
    WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > now()
    LIMIT 1
  `;
  return rows[0] || null;
}

async function listFamilyLearners(sql, familyId) {
  const rows = await sql`
    SELECT id, name, role, age, mode, avatar_url, emoji, sort_order, updated_at
    FROM learners
    WHERE family_id = ${familyId}
    ORDER BY sort_order ASC, id ASC
  `;
  return rows.map(serializeLearner);
}

async function issueSession(sql, familyId, email, device, method) {
  const raw = randomToken(32);
  const hash = hashToken(raw);
  const exp = new Date(Date.now() + SESSION_MAX_AGE * 1000).toISOString();
  await sql`
    INSERT INTO sessions (token_hash, family_id, email, device, expires_at, method)
    VALUES (${hash}, ${familyId}, ${email || null}, ${String(device || '').slice(0, 24) || null}, ${exp}, ${method || null})
  `;
  return raw;
}

async function sendOtpEmail(email, code, fetchImpl, purpose = 'login') {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, reason: 'email_not_configured' };
  const from = process.env.RESEND_FROM || 'Ukulele Master <onboarding@resend.dev>';
  const r = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [email],
      subject: purpose === 'link' ? `${code} — Ukulele Master: confirm this email` : `${code} — Ukulele Master login code`,
      html: `<p style="font-family:sans-serif;font-size:16px">${purpose === 'link' ? 'Confirme este e-mail no <b>Ukulele Master</b> / Confirm this email:' : 'Seu código do <b>Ukulele Master</b> / Your login code:'}</p><p style="font-family:monospace;font-size:32px;font-weight:bold;letter-spacing:4px">${code}</p><p style="color:#666;font-size:13px">Válido por ${OTP_TTL_MIN} minutos · Valid for ${OTP_TTL_MIN} minutes.</p>`,
    }),
  });
  return { ok: r.ok, status: r.status };
}

function getAction(req) {
  if (req.query?.action) return String(req.query.action);
  try {
    const u = new URL(req.url, 'https://local.invalid');
    return u.searchParams.get('action') || '';
  } catch {
    return '';
  }
}

async function handler(req, res, deps = {}) {
  res.setHeader('Cache-Control', 'no-store');
  const getDb = deps.ensureReady || ensureReady;
  const fetchImpl = deps.fetchImpl || fetch;
  const action = getAction(req);
  const emailOtpReady = Boolean(process.env.RESEND_API_KEY);

  let sql;
  try {
    sql = await getDb();
  } catch (err) {
    return res.status(503).json({ error: 'sync_unavailable', emailOtpReady });
  }
  if (!sql) {
    if (req.method === 'GET' && action === 'me') {
      return res.status(200).json({ authenticated: false, syncConfigured: false, emailOtpReady });
    }
    return res.status(503).json({ error: 'sync_not_configured', emailOtpReady });
  }

  try {
    if (req.method === 'GET' && action === 'me') {
      const sess = await resolveSession(sql, req);
      if (!sess) return res.status(200).json({ authenticated: false, syncConfigured: true, emailOtpReady });
      const learners = await listFamilyLearners(sql, sess.family_id);
      return res.status(200).json({
        authenticated: true,
        syncConfigured: true,
        emailOtpReady,
        family: serializeFamily(sess),
        learners,
      });
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const body = parseBody(req);
    if (!body) return res.status(400).json({ error: 'Invalid JSON' });

    if (action === 'join') {
      const token = String(body.token || '').trim().slice(0, 64);
      const code = normalizeJoinCode(body.code || '');
      if (!token && !code) return res.status(400).json({ error: 'token_or_code_required' });
      const ipHash = ipHashOf(req);
      // A typed code is checked against the throttle first (no answer while throttled). A QR token never is.
      if (!token && await joinThrottled(sql, ipHash)) {
        res.setHeader('Retry-After', String(JOIN_WINDOW_MIN * 60));
        return res.status(429).json({ error: 'too_many_attempts', retryAfterMin: JOIN_WINDOW_MIN });
      }
      const rows = token
        ? await sql`SELECT * FROM families WHERE join_token = ${token} LIMIT 1`
        : await sql`SELECT * FROM families WHERE REPLACE(UPPER(join_code), '-', '') = ${code} LIMIT 1`;
      const fam = rows[0];
      if (!fam) {
        await noteJoinFailure(sql, ipHash);
        return res.status(404).json({ error: 'family_not_found' });
      }
      // Sandbox only: `fresh` puts the test family back to a first-scan state (never reachable for a real family).
      if (fam.id === SANDBOX_ID && body.fresh) {
        fam.name = await (deps.resetSandbox || resetSandbox)(sql, process.env.AUTH_SECRET || '', String(body.as || ''));
      }
      const sessionToken = await issueSession(sql, fam.id, null, body.device, token ? 'token' : 'code');
      const learners = await listFamilyLearners(sql, fam.id);
      setSessionCookie(res, sessionToken);
      return res.status(200).json({ family: serializeFamily(fam), learners, sessionToken });
    }

    if (action === 'request-code') {
      const email = normalizeEmail(body.email);
      if (!email) return res.status(400).json({ error: 'invalid_email' });
      if (!process.env.RESEND_API_KEY) return res.status(503).json({ error: 'email_not_configured' });
      const recent = await sql`
        SELECT count(*)::int AS cnt FROM auth_codes
        WHERE email = ${email} AND created_at > now() - interval '15 minutes'
      `;
      if ((recent[0]?.cnt || 0) >= OTP_MAX_PER_15MIN) return res.status(429).json({ error: 'too_many_requests' });
      const otp = generateOtp();
      const codeHash = hashToken(`${email}:${otp}`);
      const exp = new Date(Date.now() + OTP_TTL_MIN * 60000).toISOString();
      await sql`
        INSERT INTO auth_codes (email, code_hash, expires_at)
        VALUES (${email}, ${codeHash}, ${exp})
      `;
      const sent = await sendOtpEmail(email, otp, fetchImpl);
      if (!sent.ok) return res.status(502).json({ error: 'email_send_failed' });
      return res.status(200).json({ ok: true });
    }

    if (action === 'verify-code') {
      const email = normalizeEmail(body.email);
      const code = String(body.code || '').replace(/\D/g, '').slice(0, 6);
      if (!email || code.length !== 6) return res.status(400).json({ error: 'invalid_code' });
      const pending = await sql`
        SELECT id, code_hash, expires_at, attempts, used
        FROM auth_codes
        WHERE email = ${email} AND used = false AND purpose = 'login'
        ORDER BY created_at DESC
        LIMIT 1
      `;
      const rec = pending[0];
      if (!rec || Date.parse(rec.expires_at) < Date.now() || rec.attempts >= 5) {
        return res.status(401).json({ error: 'code_expired' });
      }
      if (rec.code_hash !== hashToken(`${email}:${code}`)) {
        await sql`UPDATE auth_codes SET attempts = attempts + 1 WHERE id = ${rec.id}`;
        return res.status(401).json({ error: 'wrong_code' });
      }
      await sql`UPDATE auth_codes SET used = true WHERE id = ${rec.id}`;

      const found = await sql`
        SELECT * FROM families
        WHERE LOWER(COALESCE(email, '')) = ${email} OR extra_emails @> ${JSON.stringify([email])}::jsonb
        ORDER BY (LOWER(COALESCE(email, '')) = ${email}) DESC, created_at ASC
        LIMIT 1
      `;
      let fam = found[0];
      let isNewFamily = false;
      if (!fam) {
        isNewFamily = true;
        const base = slug(email.split('@')[0]) || 'fam';
        const famId = `fam-${base}-${randomToken(3).replace(/[^a-z0-9]/gi, '').toLowerCase()}`.slice(0, 28);
        const fName = cleanName(body.familyName || email.split('@')[0], 'My Family');
        const joinCode = `${base.slice(0, 6).toUpperCase()}-${randomToken(3).replace(/[^A-Z0-9]/gi, '').slice(0, 3).toUpperCase() || '123'}`;
        const joinToken = randomToken(18);
        const lang = body.lang === 'en' ? 'en' : 'pt';
        const inserted = await sql`
          INSERT INTO families (id, name, email, join_code, join_token, default_lang)
          VALUES (${famId}, ${fName}, ${email}, ${joinCode}, ${joinToken}, ${lang})
          RETURNING *
        `;
        fam = inserted[0];
        const lrName = cleanName(email.split('@')[0], 'Player');
        const lrId = slug(lrName) || 'player';
        await sql`
          INSERT INTO learners (family_id, id, name, role, mode, emoji, sort_order, state)
          VALUES (${fam.id}, ${lrId}, ${lrName}, 'adult', 'mastery', '🎸', 0, '{}'::jsonb)
          ON CONFLICT (family_id, id) DO NOTHING
        `;
      }
      const sessionToken = await issueSession(sql, fam.id, email, body.device, 'email');
      const learners = await listFamilyLearners(sql, fam.id);
      setSessionCookie(res, sessionToken);
      return res.status(200).json({ family: serializeFamily(fam), learners, sessionToken, isNewFamily });
    }

    if (action === 'link-email') {
      // Two steps: {email} e-mails a 6-digit code to that address; {email, code} saves it. Only sessions opened by the
      // printed QR token or by email sign-in may link an address (a typed Family Code is printed on the cards and in
      // this public repo), and an address can belong to only one family. Without RESEND_API_KEY nothing can be
      // verified, so nothing is saved.
      const sess = await resolveSession(sql, req);
      if (!sess) return res.status(401).json({ error: 'unauthorized' });
      if (sess.session_method !== 'token' && sess.session_method !== 'email') {
        return res.status(403).json({ error: 'link_needs_qr_or_email_session' });
      }
      if (!process.env.RESEND_API_KEY) return res.status(503).json({ error: 'email_not_configured' });
      const email = normalizeEmail(body.email);
      if (!email) return res.status(400).json({ error: 'invalid_email' });
      if (await emailTakenElsewhere(sql, email, sess.family_id)) return res.status(409).json({ error: 'email_in_use' });
      const purpose = `link:${sess.family_id}`;
      const otpInput = String(body.code || '').replace(/\D/g, '').slice(0, 6);

      if (!otpInput) {
        const recent = await sql`
          SELECT count(*)::int AS cnt FROM auth_codes
          WHERE email = ${email} AND created_at > now() - interval '15 minutes'
        `;
        if ((recent[0]?.cnt || 0) >= OTP_MAX_PER_15MIN) return res.status(429).json({ error: 'too_many_requests' });
        const otp = generateOtp();
        const exp = new Date(Date.now() + OTP_TTL_MIN * 60000).toISOString();
        await sql`
          INSERT INTO auth_codes (email, code_hash, expires_at, purpose)
          VALUES (${email}, ${hashToken(`${purpose}:${email}:${otp}`)}, ${exp}, ${purpose})
        `;
        const sent = await sendOtpEmail(email, otp, fetchImpl, 'link');
        if (!sent.ok) return res.status(502).json({ error: 'email_send_failed' });
        return res.status(200).json({ ok: true, pending: true });
      }

      if (otpInput.length !== 6) return res.status(400).json({ error: 'invalid_code' });
      const pendingCodes = await sql`
        SELECT id, code_hash, expires_at, attempts, used
        FROM auth_codes
        WHERE email = ${email} AND used = false AND purpose = ${purpose}
        ORDER BY created_at DESC
        LIMIT 1
      `;
      const rec = pendingCodes[0];
      if (!rec || Date.parse(rec.expires_at) < Date.now() || rec.attempts >= 5) {
        return res.status(401).json({ error: 'code_expired' });
      }
      if (rec.code_hash !== hashToken(`${purpose}:${email}:${otpInput}`)) {
        await sql`UPDATE auth_codes SET attempts = attempts + 1 WHERE id = ${rec.id}`;
        return res.status(401).json({ error: 'wrong_code' });
      }
      await sql`UPDATE auth_codes SET used = true WHERE id = ${rec.id}`;
      const curExtra = Array.isArray(sess.extra_emails) ? sess.extra_emails : [];
      const nextExtra = [...new Set([...curExtra, email])];
      const nextPrimary = sess.email || email;
      await sql`
        UPDATE families SET email = ${nextPrimary}, extra_emails = ${JSON.stringify(nextExtra)}::jsonb
        WHERE id = ${sess.family_id}
      `;
      return res.status(200).json({ ok: true, email: nextPrimary, extraEmails: nextExtra });
    }

    if (action === 'add-learner') {
      const sess = await resolveSession(sql, req);
      if (!sess) return res.status(401).json({ error: 'unauthorized' });
      const name = cleanName(body.name, '');
      const baseId = slug(name);
      if (!name || !baseId) return res.status(400).json({ error: 'invalid_name' });
      const existing = await listFamilyLearners(sql, sess.family_id);
      if (existing.length >= 16) return res.status(400).json({ error: 'max_learners' });
      const taken = new Set(existing.map((x) => x.id));
      let id = baseId;
      let n = 2;
      while (taken.has(id)) id = `${baseId}-${n++}`.slice(0, 24);
      const mode = MODES.has(body.mode) ? body.mode : 'mastery';
      const role = mode === 'mastery' ? 'adult' : 'kid';
      const age = body.age != null && Number.isFinite(Number(body.age)) ? Math.max(1, Math.min(99, Math.round(Number(body.age)))) : null;
      const emoji = EMOJI[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % EMOJI.length];
      await sql`
        INSERT INTO learners (family_id, id, name, role, age, mode, emoji, sort_order, state)
        VALUES (${sess.family_id}, ${id}, ${name}, ${role}, ${age}, ${mode}, ${emoji}, ${existing.length}, '{}'::jsonb)
      `;
      const learners = await listFamilyLearners(sql, sess.family_id);
      return res.status(201).json({ ok: true, learner: learners.find((x) => x.id === id), learners });
    }

    if (action === 'logout') {
      const token = extractToken(req);
      if (token) await sql`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
      clearSessionCookie(res);
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'unknown_action' });
  } catch (err) {
    return res.status(500).json({ error: 'auth_failed' });
  }
}

module.exports = handler;
module.exports._test = {
  extractToken, resolveSession, parseBody, clientIp, ipHashOf, joinThrottled,
  JOIN_WINDOW_MIN, JOIN_IP_MAX_FAILS, JOIN_GLOBAL_MAX_FAILS,
};
