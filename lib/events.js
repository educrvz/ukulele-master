/* App events in our own Postgres (ADR 0009), so the operator view on the Mac can show who used the app and what went
   wrong. The table is created on first use. Every row has a stable id, so a device may send the same event twice. */
const { createHash } = require('node:crypto');

/* Rows accepted per rolling day. Senders with no family session get their own small share, so an open route cannot
   crowd out the families. Over the cap the event is accepted and dropped. */
const DAILY_FAMILY = 3000;
const DAILY_ANON = 300;
let ready = null;

const eventId = (device, profile, e) =>
  createHash('sha256').update([device, profile, Number.isInteger(e.n) ? e.n : e.ev, e.t].join('|')).digest('hex').slice(0, 32);

async function ensureEvents(sql) {
  if (!ready) {
    ready = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS app_events (
          id TEXT PRIMARY KEY,
          family_id TEXT,
          learner_id TEXT NOT NULL,
          learner_name TEXT,
          event TEXT NOT NULL,
          kind TEXT,
          song TEXT,
          result TEXT,
          detail TEXT,
          device TEXT,
          version TEXT,
          happened_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS app_events_created_idx ON app_events (created_at)`;
    })().catch((err) => { ready = null; throw err; });
  }
  return ready;
}

/* Stores the rows and returns the ids that were new. A repeat keeps the stored event and only fills in the family,
   when the first copy arrived without a session. */
async function storeEvents(sql, familyId, rows) {
  await ensureEvents(sql);
  const unique = [...new Map(rows.map((r) => [r.id, r])).values()];
  if (!unique.length) return new Set();
  const fam = familyId || null;
  const [{ cnt }] = await sql`
    SELECT count(*)::int AS cnt FROM app_events
    WHERE created_at > now() - interval '1 day' AND (family_id IS NULL) = ${fam === null}::boolean
  `;
  const room = Math.max(0, (fam ? DAILY_FAMILY : DAILY_ANON) - cnt);
  const todo = unique.slice(0, room);
  if (!todo.length) return new Set();
  const saved = await sql`
    INSERT INTO app_events (id, family_id, learner_id, learner_name, event, kind, song, result, detail, device, version, happened_at)
    SELECT x.id, ${fam}::text, x.learner_id, x.learner_name, x.event, x.kind, x.song, x.result, x.detail, x.device, x.version, x.happened_at
    FROM jsonb_to_recordset(${JSON.stringify(todo)}::jsonb)
      AS x(id text, learner_id text, learner_name text, event text, kind text, song text, result text, detail text, device text, version text, happened_at timestamptz)
    ON CONFLICT (id) DO UPDATE SET family_id = COALESCE(app_events.family_id, EXCLUDED.family_id)
    RETURNING id, (xmax = 0) AS fresh
  `;
  return new Set(saved.filter((r) => r.fresh).map((r) => r.id));
}

module.exports = { eventId, storeEvents, ensureEvents, DAILY_FAMILY, DAILY_ANON, _reset: () => { ready = null; } };
