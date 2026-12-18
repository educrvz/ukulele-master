/* Pure auth, token, email, audio-link signing, and offline-first state merge helpers. Zero DB dependencies. */
const crypto = require('crypto');

const SESSION_DAYS = 90;
const SESSION_MAX_AGE = SESSION_DAYS * 86400;
const OTP_TTL_MIN = 10;

function hashToken(raw) {
  return crypto.createHash('sha256').update(String(raw || '')).digest('hex');
}

function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

function deriveFamilyJoinToken(secret, familyId) {
  if (!secret) throw new Error('AUTH_SECRET required');
  return crypto
    .createHmac('sha256', String(secret))
    .update(`christmas-2026-v1:${String(familyId || '')}`)
    .digest('base64url')
    .slice(0, 24);
}

function normalizeJoinCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
}

function formatJoinCode(raw) {
  const clean = normalizeJoinCode(raw);
  if (!clean) return '';
  if (clean.endsWith('UKE') && clean.length > 3 && !clean.includes('-')) {
    return clean.slice(0, -3) + '-UKE';
  }
  return clean;
}

function normalizeEmail(raw) {
  const e = String(raw || '').trim().toLowerCase().slice(0, 160);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : '';
}

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function signAudioLink(id, secret) {
  if (!secret || !id) return '';
  return crypto
    .createHmac('sha256', String(secret))
    .update(`feedback-audio:${String(id)}`)
    .digest('base64url')
    .slice(0, 24);
}

function verifyAudioLink(id, sig, secret) {
  const expected = signAudioLink(id, secret);
  if (!expected || !sig || String(sig).length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(String(sig), 'utf8'), Buffer.from(expected, 'utf8'));
  } catch {
    return false;
  }
}

function slug(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
}

function cleanName(s, fallback = 'Learner') {
  const cleaned = String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, 24);
  return cleaned || String(fallback).slice(0, 24);
}

function isBlankState(st) {
  if (!st || typeof st !== 'object') return true;
  return Boolean(
    !st.onboarded &&
    !st.goal &&
    !(Array.isArray(st.log) && st.log.length) &&
    !Object.keys(st.v2?.mastery || {}).length &&
    !Object.keys(st.changes || {}).length
  );
}

function normSongKey(goal) {
  if (!goal) return '';
  return String(goal.title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function dedupeHistory(a, b, keyFn, limit) {
  const out = [];
  const seen = new Set();
  for (const item of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
    if (!item || typeof item !== 'object') continue;
    const k = keyFn(item);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return limit && out.length > limit ? out.slice(-limit) : out;
}

/* Merge cloudState and localState without losing practice history, mastery, or newer song switches. */
function mergeLearnerState(cloudState, localState) {
  const cloud = cloudState && typeof cloudState === 'object' ? cloudState : {};
  const local = localState && typeof localState === 'object' ? localState : {};
  const cloudBlank = isBlankState(cloud);
  const localBlank = isBlankState(local);
  if (cloudBlank && localBlank) {
    return { ...cloud, ...local };
  }
  if (cloudBlank) return { ...local, updatedAt: local.updatedAt || new Date().toISOString() };
  if (localBlank) return { ...cloud, updatedAt: cloud.updatedAt || new Date().toISOString() };

  const cTime = Date.parse(cloud.updatedAt || 0) || 0;
  const lTime = Date.parse(local.updatedAt || 0) || 0;
  const localNewer = lTime >= cTime;
  const newer = localNewer ? local : cloud;
  const older = localNewer ? cloud : local;

  const merged = { ...older, ...newer };
  merged.onboarded = Boolean(cloud.onboarded || local.onboarded);
  merged.appliedSetups = [...new Set([...(cloud.appliedSetups || []), ...(local.appliedSetups || [])])];

  // Merge goal: if both have the same active song (or one lacks a goal), combine mastery/history/skipped safely.
  if (newer.goal && older.goal && normSongKey(newer.goal) === normSongKey(older.goal)) {
    const gNew = newer.goal;
    const gOld = older.goal;
    const mastery = { ...(gOld.mastery || {}) };
    for (const [k, v] of Object.entries(gNew.mastery || {})) {
      mastery[k] = Math.max(Number(mastery[k]) || 0, Number(v) || 0);
    }
    const skipped = {};
    for (const k of new Set([...Object.keys(gOld.skipped || {}), ...Object.keys(gNew.skipped || {})])) {
      if ((mastery[k] || 0) < 2 && ((gNew.skipped && gNew.skipped[k]) || (gOld.skipped && gOld.skipped[k]))) {
        skipped[k] = true;
      }
    }
    const history = dedupeHistory(
      gOld.history,
      gNew.history,
      (h) => `${h.date || ''}|${h.id || ''}|${h.result || ''}|${h.evidence || ''}|${h.rec || ''}`,
      500
    );
    const tunedOn = [gOld.tunedOn, gNew.tunedOn].filter(Boolean).sort().pop() || null;
    const lastBonusDate = [gOld.lastBonusDate, gNew.lastBonusDate].filter(Boolean).sort().pop() || undefined;
    merged.goal = {
      ...gOld,
      ...gNew,
      mastery,
      skipped,
      history,
      tunedOn,
      ...(lastBonusDate ? { lastBonusDate } : {}),
    };
  } else {
    merged.goal = newer.goal || older.goal || null;
  }

  // Previous journeys archive: union by archivedAt + title.
  if (cloud.previousJourneys?.length || local.previousJourneys?.length) {
    merged.previousJourneys = dedupeHistory(
      cloud.previousJourneys,
      local.previousJourneys,
      (j) => `${j.archivedAt || ''}|${j.goal?.title || ''}`,
      50
    ).sort((x, y) => String(x.archivedAt || '').localeCompare(String(y.archivedAt || '')));
  }

  // V2 mastery skills + stickers + Note Hunter best score.
  if (cloud.v2 || local.v2) {
    const vc = cloud.v2 || {};
    const vl = local.v2 || {};
    const vMastery = { ...(vc.mastery || {}) };
    for (const [k, v] of Object.entries(vl.mastery || {})) {
      vMastery[k] = Math.max(Number(vMastery[k]) || 0, Number(v) || 0);
    }
    merged.v2 = {
      mastery: vMastery,
      stickersEarned: Math.max(Number(vc.stickersEarned) || 0, Number(vl.stickersEarned) || 0),
      hunterBest: Math.max(Number(vc.hunterBest) || 0, Number(vl.hunterBest) || 0),
      history: dedupeHistory(
        vc.history,
        vl.history,
        (h) => `${h.date || ''}|${h.id || ''}|${h.evidence || ''}`,
        300
      ),
    };
  }

  // One-minute chord change records.
  if (cloud.changes || local.changes) {
    const ch = { ...(older.changes || {}) };
    for (const [k, v] of Object.entries(newer.changes || {})) {
      const prev = ch[k];
      if (!prev) { ch[k] = v; continue; }
      const takeNew = String(v?.on || '') >= String(prev?.on || '');
      ch[k] = {
        ...(takeNew ? v : prev),
        best: Math.max(Number(prev.best) || 0, Number(v?.best) || 0),
      };
    }
    merged.changes = ch;
  }

  merged.updatedAt = new Date(Math.max(cTime, lTime, Date.now())).toISOString();
  return merged;
}

module.exports = {
  SESSION_DAYS,
  SESSION_MAX_AGE,
  OTP_TTL_MIN,
  hashToken,
  randomToken,
  deriveFamilyJoinToken,
  normalizeJoinCode,
  formatJoinCode,
  normalizeEmail,
  generateOtp,
  signAudioLink,
  verifyAudioLink,
  slug,
  cleanName,
  isBlankState,
  mergeLearnerState,
};
