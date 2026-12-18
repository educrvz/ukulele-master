/* Authenticated cloud progress sync (scoped strictly to the caller's family_id). */
const { mergeLearnerState, slug } = require('../lib/auth-core');
const { ensureReady } = require('../lib/db');
const { resolveSession, parseBody } = require('./auth')._test;

function getQueryLearner(req) {
  if (req.query?.learner) return slug(req.query.learner);
  try {
    const u = new URL(req.url, 'https://local.invalid');
    return slug(u.searchParams.get('learner') || '');
  } catch {
    return '';
  }
}

async function handler(req, res, deps = {}) {
  res.setHeader('Cache-Control', 'no-store');
  const getDb = deps.ensureReady || ensureReady;
  let sql;
  try {
    sql = await getDb();
  } catch {
    return res.status(503).json({ error: 'sync_unavailable' });
  }
  if (!sql) return res.status(503).json({ error: 'sync_not_configured' });

  try {
    const sess = await resolveSession(sql, req);
    if (!sess) return res.status(401).json({ error: 'unauthorized' });

    if (req.method === 'GET') {
      const lid = getQueryLearner(req);
      if (lid) {
        const rows = await sql`
          SELECT id, name, role, age, mode, avatar_url, emoji, state, updated_at
          FROM learners
          WHERE family_id = ${sess.family_id} AND id = ${lid}
          LIMIT 1
        `;
        if (!rows[0]) return res.status(404).json({ error: 'learner_not_found' });
        return res.status(200).json({ learner: rows[0] });
      }
      const rows = await sql`
        SELECT id, name, role, age, mode, avatar_url, emoji, state, updated_at
        FROM learners
        WHERE family_id = ${sess.family_id}
        ORDER BY sort_order ASC, id ASC
      `;
      return res.status(200).json({ familyId: sess.family_id, learners: rows });
    }

    if (req.method === 'POST') {
      const body = parseBody(req);
      const learnerId = slug(body?.learnerId);
      const state = body?.state;
      if (!learnerId || !state || typeof state !== 'object') return res.status(400).json({ error: 'bad_sync_payload' });
      const rawBytes = Buffer.byteLength(JSON.stringify(state), 'utf8');
      if (rawBytes > 262144) return res.status(413).json({ error: 'state_too_large' });

      const rows = await sql`
        SELECT state, updated_at FROM learners
        WHERE family_id = ${sess.family_id} AND id = ${learnerId}
        LIMIT 1
      `;
      if (!rows[0]) return res.status(404).json({ error: 'learner_not_found' });

      const merged = mergeLearnerState(rows[0].state, state);
      const updated = await sql`
        UPDATE learners
        SET state = ${JSON.stringify(merged)}::jsonb, updated_at = now()
        WHERE family_id = ${sess.family_id} AND id = ${learnerId}
        RETURNING updated_at
      `;
      return res.status(200).json({ ok: true, state: merged, updatedAt: updated[0]?.updated_at || merged.updatedAt });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch {
    return res.status(500).json({ error: 'sync_failed' });
  }
}

module.exports = handler;
