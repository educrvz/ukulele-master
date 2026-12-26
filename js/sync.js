/* Cloud session, family roster, cross-device progress sync, and OTP auth. */
(function () {
  const AUTH_KEY = 'uke-auth';
  const PENDING_KEY = 'uke-sync-pending';
  let pushTimer = null;
  let lastSyncStatus = { state: 'idle', at: 0, error: '' };
  let listeners = [];

  function readAuth() {
    try {
      const raw = localStorage.getItem(AUTH_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function writeAuth(data) {
    try {
      if (!data) {
        localStorage.removeItem(AUTH_KEY);
      } else {
        localStorage.setItem(AUTH_KEY, JSON.stringify({
          sessionToken: data.sessionToken || readAuth()?.sessionToken || '',
          family: data.family || null,
          learners: Array.isArray(data.learners) ? data.learners : [],
          emailOtpReady: Boolean(data.emailOtpReady),
          syncConfigured: data.syncConfigured !== false,
          updatedAt: new Date().toISOString()
        }));
      }
    } catch { /* storage full */ }
    notify();
  }

  function notify() {
    for (const fn of listeners) {
      try { fn(status()); } catch { /* ignore */ }
    }
  }

  function authHeaders(extra) {
    const h = Object.assign({ 'Content-Type': 'application/json' }, extra || {});
    const tok = readAuth()?.sessionToken;
    if (tok) h['Authorization'] = 'Bearer ' + tok;
    return h;
  }

  async function api(path, opts) {
    const res = await fetch(path, Object.assign({
      credentials: 'same-origin',
      headers: authHeaders(opts && opts.headers)
    }, opts || {}));
    const text = await res.text();
    let json = {};
    try { json = text ? JSON.parse(text) : {}; } catch { json = { error: text }; }
    if (!res.ok) {
      const err = new Error(json.error || ('HTTP ' + res.status));
      err.status = res.status;
      err.data = json;
      throw err;
    }
    return json;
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
    const list = [].concat(Array.isArray(a) ? a : [], Array.isArray(b) ? b : []);
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const k = keyFn(item);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(item);
    }
    return limit && out.length > limit ? out.slice(-limit) : out;
  }

  /* Mirrors lib/auth-core.js mergeLearnerState so offline and cloud state merge cleanly. */
  function mergeState(localState, cloudState) {
    const cloud = cloudState && typeof cloudState === 'object' ? cloudState : {};
    const local = localState && typeof localState === 'object' ? localState : {};
    const cloudBlank = isBlankState(cloud);
    const localBlank = isBlankState(local);
    if (cloudBlank && localBlank) {
      return Object.assign({}, cloud, local);
    }
    if (cloudBlank) return Object.assign({}, local, { updatedAt: local.updatedAt || new Date().toISOString() });
    if (localBlank) return Object.assign({}, cloud, { updatedAt: cloud.updatedAt || new Date().toISOString() });

    const cTime = Date.parse(cloud.updatedAt || 0) || 0;
    const lTime = Date.parse(local.updatedAt || 0) || 0;
    const localNewer = lTime >= cTime;
    const newer = localNewer ? local : cloud;
    const older = localNewer ? cloud : local;

    const merged = Object.assign({}, older, newer);
    merged.onboarded = Boolean(cloud.onboarded || local.onboarded);
    merged.appliedSetups = Array.from(new Set([].concat(cloud.appliedSetups || [], local.appliedSetups || [])));

    if (newer.goal && older.goal && normSongKey(newer.goal) === normSongKey(older.goal)) {
      const gNew = newer.goal;
      const gOld = older.goal;
      const mastery = Object.assign({}, gOld.mastery || {});
      for (const [k, v] of Object.entries(gNew.mastery || {})) {
        mastery[k] = Math.max(Number(mastery[k]) || 0, Number(v) || 0);
      }
      const skipped = {};
      const skipKeys = new Set([].concat(Object.keys(gOld.skipped || {}), Object.keys(gNew.skipped || {})));
      for (const k of skipKeys) {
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
      merged.goal = Object.assign({}, gOld, gNew, { mastery, skipped, history, tunedOn });
      if (lastBonusDate) merged.goal.lastBonusDate = lastBonusDate;
    } else {
      merged.goal = newer.goal || older.goal || null;
    }

    if ((cloud.previousJourneys && cloud.previousJourneys.length) || (local.previousJourneys && local.previousJourneys.length)) {
      merged.previousJourneys = dedupeHistory(
        cloud.previousJourneys,
        local.previousJourneys,
        (j) => `${j.archivedAt || ''}|${(j.goal && j.goal.title) || ''}`,
        50
      ).sort((x, y) => String(x.archivedAt || '').localeCompare(String(y.archivedAt || '')));
    }

    if (cloud.v2 || local.v2) {
      const vc = cloud.v2 || {};
      const vl = local.v2 || {};
      const vMastery = Object.assign({}, vc.mastery || {});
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
        )
      };
    }

    if (cloud.changes || local.changes) {
      const ch = Object.assign({}, older.changes || {});
      for (const [k, v] of Object.entries(newer.changes || {})) {
        const prev = ch[k];
        if (!prev) { ch[k] = v; continue; }
        const takeNew = String((v && v.on) || '') >= String((prev && prev.on) || '');
        ch[k] = Object.assign({}, takeNew ? v : prev, {
          best: Math.max(Number(prev.best) || 0, Number((v && v.best) || 0))
        });
      }
      merged.changes = ch;
    }

    merged.updatedAt = new Date(Math.max(cTime, lTime, Date.now())).toISOString();
    return merged;
  }

  function storageKeyForLearner(family, learnerId) {
    if (window.UkeProfile && typeof window.UkeProfile.keyFor === 'function') {
      return window.UkeProfile.keyFor(learnerId, family);
    }
    if (family && family.id === 'edu' && ['edu', 'theo', 'nino', 'amanda'].includes(learnerId)) {
      return learnerId === 'edu' ? 'uke-master-v1' : 'uke-master-v1-' + learnerId;
    }
    return family ? 'uke-master-v1-' + family.id + '-' + learnerId : 'uke-master-v1';
  }

  function isSignedIn() {
    const a = readAuth();
    return Boolean(a && a.family && a.family.id);
  }

  function applyAuthResponse(res, opts) {
    if (!res || !res.family) return null;
    const prev = readAuth();
    const next = {
      sessionToken: res.sessionToken || (prev && prev.sessionToken) || '',
      family: res.family,
      learners: Array.isArray(res.learners) ? res.learners : [],
      emailOtpReady: Boolean(res.emailOtpReady),
      syncConfigured: res.syncConfigured !== false
    };
    writeAuth(next);
    if (opts && opts.showPicker) {
      try { sessionStorage.setItem('uke-show-picker', '1'); } catch { /* ignore */ }
    }
    return next;
  }

  async function exchangeJoin(payload) {
    const res = await api('/api/auth?action=join', {
      method: 'POST',
      body: JSON.stringify(Object.assign({
        device: (navigator.userAgent || '').slice(0, 80)
      }, payload))
    });
    const next = applyAuthResponse(res, { showPicker: true });
    if (payload && payload.fresh && next && next.family) wipeLocalFamily(next.family.id);
    await pullAll({ quiet: true });
    return next;
  }

  /* Sandbox "first scan" reset: forget everything this device kept for that family (never called for a real family). */
  function wipeLocalFamily(familyId) {
    if (familyId !== 'test') return;
    try {
      const drop = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('uke-master-v1-' + familyId + '-') || k === 'uke-last-learner-' + familyId || k === 'uke-stickers-' + familyId)) drop.push(k);
      }
      drop.forEach((k) => localStorage.removeItem(k));
      localStorage.removeItem(PENDING_KEY);
    } catch { /* ignore */ }
    try {
      indexedDB.databases?.().then((dbs) => dbs.forEach((d) => {
        if (d.name && d.name.startsWith('uke-master-' + familyId + '-')) indexedDB.deleteDatabase(d.name);
      })).catch(() => {});
    } catch { /* ignore */ }
  }

  async function loginWithCode(code) {
    return exchangeJoin({ code: String(code || '').trim() });
  }

  async function requestEmailOtp(email) {
    return api('/api/auth?action=request-code', {
      method: 'POST',
      body: JSON.stringify({ email: String(email || '').trim() })
    });
  }

  async function verifyEmailOtp(email, code, familyName) {
    const res = await api('/api/auth?action=verify-code', {
      method: 'POST',
      body: JSON.stringify({
        email: String(email || '').trim(),
        code: String(code || '').trim(),
        familyName: familyName ? String(familyName).trim() : undefined,
        lang: (localStorage.getItem('uke-lang') || 'pt'),
        device: (navigator.userAgent || '').slice(0, 80)
      })
    });
    const next = applyAuthResponse(res, { showPicker: true });
    await pullAll({ quiet: true });
    return next;
  }

  /* Step 1 (no code): the server e-mails a 6-digit code and answers { pending: true }. Step 2 (code): saves the email. */
  async function linkEmail(email, code) {
    const res = await api('/api/auth?action=link-email', {
      method: 'POST',
      body: JSON.stringify(Object.assign({ email: String(email || '').trim() }, code ? { code: String(code).trim() } : {}))
    });
    if (res.pending) return res;
    const cur = readAuth();
    if (cur && cur.family) {
      cur.family.email = res.email || cur.family.email;
      cur.family.extraEmails = res.extraEmails || cur.family.extraEmails;
      writeAuth(cur);
    }
    return res;
  }

  async function addLearner(name, mode, age) {
    const res = await api('/api/auth?action=add-learner', {
      method: 'POST',
      body: JSON.stringify({ name, mode, age })
    });
    const cur = readAuth();
    if (cur && Array.isArray(res.learners)) {
      cur.learners = res.learners;
      writeAuth(cur);
    }
    return res;
  }

  async function logout() {
    try { await api('/api/auth?action=logout', { method: 'POST', body: '{}' }); } catch { /* offline */ }
    writeAuth(null);
    try { localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
    lastSyncStatus = { state: 'signed_out', at: Date.now(), error: '' };
    notify();
  }

  async function pullAll(opts) {
    const auth = readAuth();
    if (!auth || !auth.family) return { ok: false, skipped: true };
    lastSyncStatus = { state: 'syncing', at: Date.now(), error: '' };
    notify();
    try {
      const data = await api('/api/sync', { method: 'GET' });
      const remoteLearners = Array.isArray(data.learners) ? data.learners : [];
      const toPush = [];
      let updatedAny = false;
      for (const rl of remoteLearners) {
        const key = storageKeyForLearner(auth.family, rl.id);
        let raw = null;
        let local = null;
        try {
          raw = localStorage.getItem(key);
          local = raw ? JSON.parse(raw) : null;
        } catch { local = null; }
        const remote = rl.state && Object.keys(rl.state).length ? rl.state : null;
        if (!remote && local && !isBlankState(local)) {
          toPush.push({ learnerId: rl.id, state: local });
        } else if (remote || local) {
          const merged = mergeState(local, remote);
          const mergedJson = JSON.stringify(merged);
          if (mergedJson !== raw) {
            try { localStorage.setItem(key, mergedJson); updatedAny = true; } catch { /* ignore */ }
          }
          const lTime = Date.parse((local && local.updatedAt) || 0) || 0;
          const rTime = Date.parse((remote && remote.updatedAt) || 0) || 0;
          if (local && !isBlankState(local) && (lTime > rTime || (!remote && !isBlankState(merged)))) {
            toPush.push({ learnerId: rl.id, state: merged });
          }
        }
      }
      if (remoteLearners.length) {
        const cur = readAuth();
        if (cur) {
          cur.learners = remoteLearners.map((r) => ({
            id: r.id,
            name: r.name,
            role: r.role,
            age: r.age,
            mode: r.mode,
            kid: r.mode === 'kid-builder' || r.mode === 'kid-explorer' || r.mode === 'kid-toddler',
            toddler: r.mode === 'kid-toddler',
            avatarUrl: r.avatar_url || r.avatarUrl || '',
            emoji: r.emoji || '',
            sortOrder: r.sort_order ?? r.sortOrder ?? 0
          }));
          writeAuth(cur);
        }
      }
      for (const item of toPush) {
        await pushLearner(item.learnerId, item.state);
      }
      lastSyncStatus = { state: 'synced', at: Date.now(), error: '' };
      notify();
      if (updatedAny) {
        try { window.dispatchEvent(new CustomEvent('uke-sync-updated')); } catch { /* ignore */ }
        if (opts && typeof opts.onUpdate === 'function') opts.onUpdate();
      }
      return { ok: true, merged: remoteLearners.length, updatedAny };
    } catch (err) {
      lastSyncStatus = { state: 'offline', at: Date.now(), error: String((err && err.message) || err) };
      notify();
      if (!(opts && opts.quiet)) throw err;
      return { ok: false, error: lastSyncStatus.error };
    }
  }

  async function pushLearner(learnerId, stateObj) {
    const auth = readAuth();
    if (!auth || !auth.family) return false;
    const payload = Object.assign({}, stateObj || {}, {
      updatedAt: (stateObj && stateObj.updatedAt) || new Date().toISOString()
    });
    try {
      lastSyncStatus = { state: 'syncing', at: Date.now(), error: '' };
      notify();
      const res = await api('/api/sync', {
        method: 'POST',
        body: JSON.stringify({ learnerId, state: payload })
      });
      if (res && res.state) {
        const key = storageKeyForLearner(auth.family, learnerId);
        try { localStorage.setItem(key, JSON.stringify(res.state)); } catch { /* ignore */ }
      }
      try { localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
      lastSyncStatus = { state: 'synced', at: Date.now(), error: '' };
      notify();
      return true;
    } catch (err) {
      try { localStorage.setItem(PENDING_KEY, learnerId); } catch { /* ignore */ }
      lastSyncStatus = { state: 'offline', at: Date.now(), error: String((err && err.message) || err) };
      notify();
      return false;
    }
  }

  function queuePush(learnerId, stateObj) {
    if (!isSignedIn()) return;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushTimer = null;
      pushLearner(learnerId, stateObj);
    }, 1200);
  }

  async function flushPending() {
    if (!isSignedIn()) return;
    let pendingId = '';
    try { pendingId = localStorage.getItem(PENDING_KEY) || ''; } catch { pendingId = ''; }
    if (!pendingId) return;
    const auth = readAuth();
    const key = storageKeyForLearner(auth.family, pendingId);
    try {
      const raw = localStorage.getItem(key);
      if (raw) await pushLearner(pendingId, JSON.parse(raw));
    } catch { /* retry later */ }
  }

  async function initSession() {
    const params = new URLSearchParams(location.search || '');
    const joinToken = params.get('join');
    const joinCode = params.get('code');
    const sandboxCode = joinCode && joinCode.trim().toUpperCase() === 'TEST-UKE' ? 'TEST-UKE' : '';
    if (joinToken || sandboxCode) {
      try {
        const fresh = sandboxCode && params.get('fresh') === '1';
        await exchangeJoin(joinToken ? { token: joinToken } : (fresh ? { code: sandboxCode, fresh: true, as: params.get('as') || '' } : { code: sandboxCode }));
        params.delete('join');
        params.delete('code');
        params.delete('fresh');
        params.delete('as');
        const nextUrl = location.pathname + (params.toString() ? '?' + params.toString() : '') + (location.hash || '');
        history.replaceState(null, '', nextUrl);
        return { joined: true, auth: readAuth() };
      } catch (err) {
        lastSyncStatus = { state: 'error', at: Date.now(), error: String((err && err.message) || err) };
        notify();
        return { joined: false, error: lastSyncStatus.error };
      }
    }

    const auth = readAuth();
    try {
      const me = await api('/api/auth?action=me', { method: 'GET' });
      if (me && me.authenticated && me.family) {
        applyAuthResponse(me);
        await pullAll({ quiet: true });
        return { joined: false, auth: readAuth() };
      }
      if (me && !me.authenticated && auth && auth.family) {
        const cur = readAuth();
        if (cur) {
          cur.emailOtpReady = Boolean(me.emailOtpReady);
          cur.syncConfigured = Boolean(me.syncConfigured);
          writeAuth(cur);
        }
      }
    } catch { /* offline */ }
    flushPending();
    return { joined: false, auth: readAuth() };
  }

  function status() {
    const auth = readAuth();
    return {
      signedIn: Boolean(auth && auth.family),
      family: auth ? auth.family : null,
      learners: auth ? auth.learners : [],
      emailOtpReady: Boolean(auth && auth.emailOtpReady),
      syncConfigured: auth ? auth.syncConfigured !== false : true,
      sync: lastSyncStatus
    };
  }

  function subscribe(fn) {
    listeners.push(fn);
    return () => { listeners = listeners.filter((x) => x !== fn); };
  }

  window.addEventListener('online', () => { flushPending(); if (isSignedIn()) pullAll({ quiet: true }); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && isSignedIn()) flushPending();
  });

  window.UkeSync = {
    readAuth,
    isSignedIn,
    status,
    subscribe,
    initSession,
    loginWithCode,
    exchangeJoin,
    requestEmailOtp,
    verifyEmailOtp,
    linkEmail,
    addLearner,
    logout,
    pullAll,
    pushLearner,
    queuePush,
    mergeState
  };
})();
