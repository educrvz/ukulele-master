/* Neon Postgres connection, idempotent schema creation, and 4 seeded families (3 Christmas + 1 isolated test sandbox; 16 learners). */
const { neon } = require('@neondatabase/serverless');
const { deriveFamilyJoinToken } = require('./auth-core');

let cachedUrl = '';
let cachedSql = null;
let readyPromise = null;

function getDbUrl() {
  return process.env.POSTGRES_URL || process.env.DATABASE_URL || '';
}

function getSql() {
  const url = getDbUrl();
  if (!url) return null;
  if (!cachedSql || cachedUrl !== url) {
    cachedUrl = url;
    cachedSql = neon(url);
  }
  return cachedSql;
}

function seedState({ lang, title, artist, minutes = 10, sessionMin = 0, kidArrange = '' }) {
  return {
    lang,
    onboarded: true,
    journeyVersion: 3,
    journeyStartedAt: Date.parse('2026-12-18T12:00:00Z'),
    theme: 'auto',
    ...(sessionMin ? { sessionMin } : {}),
    goal: {
      title,
      artist,
      date: '2027-03-31',
      minutes,
      ...(kidArrange ? { kidArrange } : {}),
      skill: { tune: false, strum: false, chords: [] },
      mastery: {},
      history: [],
      tunedOn: null,
    },
  };
}

function buildSeedFamilies(secret) {
  return [
    {
      id: 'edu',
      name: 'Família Edu',
      joinCode: 'EDU-UKE',
      joinToken: deriveFamilyJoinToken(secret, 'edu'),
      defaultLang: 'en',
      learners: [
        { id: 'edu', name: 'Edu', role: 'adult', age: null, mode: 'mastery', avatarUrl: 'avatars/edu.svg', emoji: '🎸', sortOrder: 0, state: {} },
        { id: 'amanda', name: 'Amanda', role: 'adult', age: null, mode: 'mastery', avatarUrl: 'avatars/amanda.svg', emoji: '🌻', sortOrder: 1, state: {} },
        { id: 'theo', name: 'Theo', role: 'kid', age: 7, mode: 'kid-builder', avatarUrl: 'avatars/theo.svg', emoji: '🦖', sortOrder: 2, state: {} },
        { id: 'nino', name: 'Nino', role: 'kid', age: 5, mode: 'kid-explorer', avatarUrl: 'avatars/nino.svg', emoji: '🚀', sortOrder: 3, state: {} },
      ],
    },
    {
      id: 'fe',
      name: 'Família Fê',
      joinCode: 'FE-UKE',
      joinToken: deriveFamilyJoinToken(secret, 'fe'),
      defaultLang: 'pt',
      learners: [
        {
          id: 'fe', name: 'Fê', role: 'adult', age: null, mode: 'mastery', avatarUrl: 'avatars/fe.svg', emoji: '🌺', sortOrder: 0,
          state: seedState({ lang: 'pt', title: 'Ainda Bem', artist: 'Marisa Monte', minutes: 10 }),
        },
        {
          id: 'max', name: 'Max', role: 'adult', age: null, mode: 'mastery', avatarUrl: 'avatars/max.svg', emoji: '🎸', sortOrder: 1,
          state: seedState({ lang: 'pt', title: 'Three Little Birds', artist: 'Bob Marley & The Wailers', minutes: 10 }),
        },
        {
          id: 'elena', name: 'Elena', role: 'kid', age: 7, mode: 'kid-builder', avatarUrl: 'avatars/elena.svg', emoji: '🦄', sortOrder: 2,
          state: seedState({ lang: 'pt', title: 'Asa Branca (Baião)', artist: 'Luiz Gonzaga (Excerpt)', minutes: 5, sessionMin: 5, kidArrange: 'kid-builder' }),
        },
        {
          id: 'mathias', name: 'Mathias', role: 'kid', age: 5, mode: 'kid-explorer', avatarUrl: 'avatars/mathias.svg', emoji: '🦕', sortOrder: 3,
          state: seedState({ lang: 'pt', title: 'O Sapo Não Lava o Pé', artist: 'Tradicional (1 dedo)', minutes: 5, sessionMin: 5 }),
        },
      ],
    },
    {
      id: 'deia',
      name: 'Família Deia',
      joinCode: 'DEIA-UKE',
      joinToken: deriveFamilyJoinToken(secret, 'deia'),
      defaultLang: 'pt',
      learners: [
        {
          id: 'deia', name: 'Deia', role: 'adult', age: null, mode: 'mastery', avatarUrl: 'avatars/deia.svg', emoji: '🌼', sortOrder: 0,
          state: seedState({ lang: 'pt', title: 'Ainda Bem', artist: 'Marisa Monte', minutes: 10 }),
        },
        {
          id: 'augusto', name: 'Augusto', role: 'adult', age: null, mode: 'mastery', avatarUrl: 'avatars/augusto.svg', emoji: '🎸', sortOrder: 1,
          state: seedState({ lang: 'pt', title: 'Three Little Birds', artist: 'Bob Marley & The Wailers', minutes: 10 }),
        },
        {
          id: 'julia', name: 'Julia', role: 'kid', age: 8, mode: 'kid-builder', avatarUrl: 'avatars/julia.svg', emoji: '⭐', sortOrder: 2,
          state: seedState({ lang: 'pt', title: 'Asa Branca (Baião)', artist: 'Luiz Gonzaga (Excerpt)', minutes: 5, sessionMin: 5, kidArrange: 'kid-builder' }),
        },
        {
          id: 'lucas', name: 'Lucas', role: 'kid', age: 2, mode: 'kid-toddler', avatarUrl: 'avatars/lucas.svg', emoji: '🧸', sortOrder: 3,
          state: seedState({ lang: 'pt', title: 'O Sapo Não Lava o Pé', artist: 'Tradicional (1 dedo)', minutes: 5, sessionMin: 3 }),
        },
      ],
    },
    {
      id: 'test',
      name: 'Família Teste · Edu',
      joinCode: 'TEST-UKE',
      joinToken: deriveFamilyJoinToken(secret, 'test'),
      defaultLang: 'pt',
      learners: [
        {
          id: 'edu', name: 'Edu (Teste)', role: 'adult', age: null, mode: 'mastery', avatarUrl: 'avatars/edu.svg', emoji: '🎸', sortOrder: 0,
          state: seedState({ lang: 'pt', title: 'Ainda Bem', artist: 'Marisa Monte', minutes: 10 }),
        },
        {
          id: 'theo', name: 'Theo (Teste)', role: 'kid', age: 7, mode: 'kid-builder', avatarUrl: 'avatars/theo.svg', emoji: '🦖', sortOrder: 1,
          state: seedState({ lang: 'pt', title: 'Asa Branca (Baião)', artist: 'Luiz Gonzaga (Excerpt)', minutes: 5, sessionMin: 5, kidArrange: 'kid-builder' }),
        },
        {
          id: 'nino', name: 'Nino (Teste)', role: 'kid', age: 5, mode: 'kid-explorer', avatarUrl: 'avatars/nino.svg', emoji: '🚀', sortOrder: 2,
          state: seedState({ lang: 'pt', title: 'O Sapo Não Lava o Pé', artist: 'Tradicional (1 dedo)', minutes: 5, sessionMin: 5 }),
        },
        {
          id: 'lucas', name: 'Lucas (Teste)', role: 'kid', age: 2, mode: 'kid-toddler', avatarUrl: 'avatars/lucas.svg', emoji: '🧸', sortOrder: 3,
          state: seedState({ lang: 'pt', title: 'O Sapo Não Lava o Pé', artist: 'Tradicional (1 dedo)', minutes: 5, sessionMin: 3 }),
        },
      ],
    },
  ];
}

async function ensureSchema(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS families (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT,
      extra_emails JSONB NOT NULL DEFAULT '[]'::jsonb,
      join_code TEXT UNIQUE NOT NULL,
      join_token TEXT UNIQUE NOT NULL,
      default_lang TEXT NOT NULL DEFAULT 'pt',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS learners (
      family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
      id TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'adult',
      age INTEGER,
      mode TEXT NOT NULL DEFAULT 'mastery',
      avatar_url TEXT,
      emoji TEXT NOT NULL DEFAULT '🎸',
      sort_order INTEGER NOT NULL DEFAULT 0,
      state JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (family_id, id)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS auth_codes (
      id BIGSERIAL PRIMARY KEY,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      used BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS auth_codes_email_idx ON auth_codes (email, created_at DESC)`;
  await sql`
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
      email TEXT,
      device TEXT,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS feedback_entries (
      id TEXT PRIMARY KEY,
      family_id TEXT,
      learner_id TEXT,
      learner_name TEXT,
      mood TEXT,
      note TEXT,
      screen TEXT,
      song TEXT,
      audio_url TEXT,
      audio_mime TEXT,
      duration_sec INTEGER,
      device TEXT,
      version TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  // Security additions (2026-12-23), all additive and idempotent: how each session was created (token | code | email;
  // NULL for sessions made before this), what each emailed code is for (login, or linking an email to one family),
  // failed join attempts for throttling (hashed IPs only), and whether a feedback row came from a signed-in session.
  await sql`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS method TEXT`;
  await sql`ALTER TABLE auth_codes ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'login'`;
  await sql`
    CREATE TABLE IF NOT EXISTS join_failures (
      id BIGSERIAL PRIMARY KEY,
      ip_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS join_failures_created_idx ON join_failures (created_at)`;
  await sql`ALTER TABLE feedback_entries ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE feedback_entries ADD COLUMN IF NOT EXISTS session_hash TEXT`;
  await sql`ALTER TABLE feedback_entries ADD COLUMN IF NOT EXISTS ip_hash TEXT`;
}

async function ensureSeedFamilies(sql, secret) {
  const families = buildSeedFamilies(secret);
  for (const fam of families) {
    await sql`
      INSERT INTO families (id, name, join_code, join_token, default_lang)
      VALUES (${fam.id}, ${fam.name}, ${fam.joinCode}, ${fam.joinToken}, ${fam.defaultLang})
      ON CONFLICT (id) DO UPDATE SET join_token = EXCLUDED.join_token
    `;
    // The sandbox wears another family's roster after a reset: a later cold start must not add its own seed people back.
    if (fam.id === SANDBOX_ID) {
      const have = await sql`SELECT 1 FROM learners WHERE family_id = ${fam.id} LIMIT 1`;
      if (have && have.length) continue;
    }
    for (const lr of fam.learners) {
      await sql`
        INSERT INTO learners (family_id, id, name, role, age, mode, avatar_url, emoji, sort_order, state)
        VALUES (${fam.id}, ${lr.id}, ${lr.name}, ${lr.role}, ${lr.age}, ${lr.mode}, ${lr.avatarUrl}, ${lr.emoji}, ${lr.sortOrder}, ${JSON.stringify(lr.state)}::jsonb)
        ON CONFLICT (family_id, id) DO NOTHING
      `;
    }
  }
}

/* The sandbox family (`TEST-UKE`) can be put back to a first-scan state on demand, wearing the roster of a real
   Christmas family, so Edu can walk the exact gift flow without touching that family's real account. */
const SANDBOX_ID = 'test';
const SANDBOX_TEMPLATES = ['deia', 'fe'];

async function resetSandbox(sql, secret, as) {
  const tplId = SANDBOX_TEMPLATES.includes(as) ? as : SANDBOX_TEMPLATES[0];
  const tpl = buildSeedFamilies(secret).find((f) => f.id === tplId);
  const name = `${tpl.name} (teste)`;
  await sql`DELETE FROM sessions WHERE family_id = ${SANDBOX_ID}`;
  await sql`DELETE FROM learners WHERE family_id = ${SANDBOX_ID}`;
  await sql`UPDATE families SET name = ${name}, default_lang = ${tpl.defaultLang}, email = NULL, extra_emails = '[]'::jsonb WHERE id = ${SANDBOX_ID}`;
  for (const lr of tpl.learners) {
    await sql`
      INSERT INTO learners (family_id, id, name, role, age, mode, avatar_url, emoji, sort_order, state)
      VALUES (${SANDBOX_ID}, ${lr.id}, ${lr.name}, ${lr.role}, ${lr.age}, ${lr.mode}, ${lr.avatarUrl}, ${lr.emoji}, ${lr.sortOrder}, ${JSON.stringify(lr.state)}::jsonb)
      ON CONFLICT (family_id, id) DO NOTHING
    `;
  }
  return name;
}

async function ensureReady() {
  const sql = getSql();
  const secret = process.env.AUTH_SECRET || '';
  if (!sql || !secret) return null;
  if (!readyPromise) {
    readyPromise = (async () => {
      await ensureSchema(sql);
      await ensureSeedFamilies(sql, secret);
      return sql;
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

module.exports = {
  getSql,
  ensureReady,
  ensureSchema,
  ensureSeedFamilies,
  buildSeedFamilies,
  resetSandbox,
  SANDBOX_ID,
  _resetReady: () => { readyPromise = null; cachedSql = null; cachedUrl = ''; },
};
