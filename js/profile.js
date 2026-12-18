/* Per-tab active learner profile + family roster support.
   Fixed per page load so separate tabs or switch-overs never cross-write storage. */
(function () {
  const BUILTIN = [
    { id: 'edu', name: 'Edu', mode: 'mastery', age: null, avatarUrl: 'avatars/edu.svg', emoji: '🎸' },
    { id: 'theo', name: 'Theo', mode: 'kid-builder', age: 7, avatarUrl: 'avatars/theo.svg', emoji: '⚡' },
    { id: 'nino', name: 'Nino', mode: 'kid-explorer', age: 5, avatarUrl: 'avatars/nino.svg', emoji: '🦖' },
    { id: 'amanda', name: 'Amanda', mode: 'mastery', age: null, avatarUrl: 'avatars/amanda.svg', emoji: '🌻' }
  ];
  const REG_KEY = 'uke-learners';
  const AUTH_KEY = 'uke-auth';
  const RESERVED = new Set(BUILTIN.map((x) => x.id));
  const VALID_MODES = new Set(['mastery', 'kid-builder', 'kid-explorer', 'kid-toddler']);

  function slug(name) {
    return String(name || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      .slice(0, 24) || 'learner';
  }

  function cleanName(name) {
    return String(name || '').replace(/[<>"'&`]/g, '').trim().slice(0, 24);
  }

  function readAuth() {
    try {
      const raw = localStorage.getItem(AUTH_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && parsed.family && Array.isArray(parsed.learners) ? parsed : null;
    } catch {
      return null;
    }
  }

  function readExtra() {
    try {
      const raw = JSON.parse(localStorage.getItem(REG_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter((x) => x && x.id && x.name && !RESERVED.has(x.id)) : [];
    } catch {
      return [];
    }
  }

  function writeExtra(list) {
    try { localStorage.setItem(REG_KEY, JSON.stringify(list)); } catch { /* ignore */ }
  }

  function normalizeLearner(raw) {
    const id = slug(raw.id || raw.name);
    const mode = VALID_MODES.has(raw.mode) ? raw.mode : 'mastery';
    return {
      id,
      name: cleanName(raw.name) || id,
      role: raw.role || (mode === 'mastery' ? 'adult' : 'kid'),
      age: raw.age != null ? Number(raw.age) : null,
      mode,
      kid: mode === 'kid-builder' || mode === 'kid-explorer' || mode === 'kid-toddler',
      builder: mode === 'kid-builder',
      toddler: mode === 'kid-toddler',
      avatarUrl: raw.avatarUrl || raw.avatar_url || (RESERVED.has(id) ? ('avatars/' + id + '.svg') : ''),
      emoji: raw.emoji || (mode === 'kid-toddler' ? '🧸' : mode === 'kid-explorer' ? '🦖' : mode === 'kid-builder' ? '⚡' : '🎸')
    };
  }

  const auth = readAuth();
  const params = new URLSearchParams(location.search);
  const reqRaw = params.get('profile');
  const reqId = reqRaw ? slug(reqRaw) : '';

  /* Unauthenticated invite links (?profile=<id>&name=<Name>&kid=1|2) only auto-register when not inside another family session. */
  if (!auth && reqRaw && !RESERVED.has(reqId)) {
    const cur = readExtra();
    if (!cur.some((x) => x.id === reqId)) {
      const invName = cleanName(params.get('name')) || reqRaw.replace(/[^a-zA-Z0-9\s-]/g, '').trim() || reqId;
      const kidP = params.get('kid');
      const mode = kidP === '3' ? 'kid-toddler' : (kidP === '2' ? 'kid-builder' : (kidP === '1' ? 'kid-explorer' : 'mastery'));
      cur.push({
        id: reqId,
        name: invName.slice(0, 24),
        mode,
        emoji: mode === 'kid-toddler' ? '🧸' : (mode === 'kid-explorer' ? '🐣' : (mode === 'kid-builder' ? '⭐' : '🎵'))
      });
      writeExtra(cur);
    }
  }

  function list() {
    const curAuth = readAuth();
    if (curAuth && curAuth.learners.length) {
      return curAuth.learners.map(normalizeLearner);
    }
    return BUILTIN.map(normalizeLearner).concat(readExtra().map(normalizeLearner));
  }

  function byId(id) {
    return list().find((x) => x.id === id) || list()[0];
  }

  function keyFor(id, fam) {
    const targetFam = fam !== undefined ? fam : (auth ? auth.family : null);
    if (!targetFam || targetFam.id === 'edu') {
      if (['edu', 'theo', 'nino', 'amanda'].includes(id) || !targetFam) {
        return id === 'edu' ? 'uke-master-v1' : ('uke-master-v1-' + id);
      }
      return 'uke-master-v1-' + id;
    }
    return 'uke-master-v1-' + targetFam.id + '-' + id;
  }

  function recordingsFor(id, fam) {
    const targetFam = fam !== undefined ? fam : (auth ? auth.family : null);
    if (!targetFam || targetFam.id === 'edu') {
      if (['edu', 'theo', 'nino', 'amanda'].includes(id) || !targetFam) {
        return id === 'edu' ? 'uke-master' : ('uke-master-' + id);
      }
      return 'uke-master-' + id;
    }
    return 'uke-master-' + targetFam.id + '-' + id;
  }

  /* Resolve initial learner for this tab load:
     1) explicit ?profile=<id>
     2) remembered last learner on this device (when signed into a family)
     3) first member in active family / Edu */
  let initialId = reqId;
  if (!initialId && auth && auth.family) {
    try { initialId = localStorage.getItem('uke-last-learner-' + auth.family.id) || ''; } catch { initialId = ''; }
  }
  const active = (initialId && list().find((x) => x.id === initialId)) || list()[0];

  if (auth && auth.family && active) {
    try { localStorage.setItem('uke-last-learner-' + auth.family.id, active.id); } catch { /* ignore */ }
  }

  function remember(id) {
    const curAuth = readAuth();
    if (curAuth && curAuth.family && id) {
      try { localStorage.setItem('uke-last-learner-' + curAuth.family.id, id); } catch { /* ignore */ }
    }
  }

  function add(opts) {
    const id = slug(opts && (opts.id || opts.name));
    const name = cleanName(opts && opts.name);
    if (!id || !name || RESERVED.has(id)) return null;
    const mode = VALID_MODES.has(opts && opts.mode) ? opts.mode : 'mastery';
    const cur = readExtra();
    if (cur.some((x) => x.id === id)) return null;
    const item = {
      id,
      name,
      mode,
      emoji: (opts && opts.emoji) || (mode === 'kid-toddler' ? '🧸' : (mode === 'kid-explorer' ? '🐣' : (mode === 'kid-builder' ? '⭐' : '🎵')))
    };
    cur.push(item);
    writeExtra(cur);
    return normalizeLearner(item);
  }

  function url(id) {
    const u = new URL(location.href);
    u.searchParams.delete('join');
    u.searchParams.delete('name');
    u.searchParams.delete('kid');
    if (id === 'edu' && !auth) {
      u.searchParams.delete('profile');
      return u.searchParams.toString() ? ('./?' + u.searchParams.toString()) : './';
    }
    u.searchParams.set('profile', id);
    return '?' + u.searchParams.toString();
  }

  function invite(id) {
    const p = byId(id) || active;
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    u.searchParams.set('profile', p.id);
    if (!RESERVED.has(p.id)) {
      u.searchParams.set('name', p.name);
      if (p.mode === 'kid-toddler') u.searchParams.set('kid', '3');
      else if (p.mode === 'kid-builder') u.searchParams.set('kid', '2');
      else if (p.mode === 'kid-explorer') u.searchParams.set('kid', '1');
    }
    return u.toString();
  }

  function escAttr(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function avatarHTML(item, size) {
    const p = item || active;
    const px = Number(size) || 28;
    const initials = escAttr((p.name || '?').slice(0, 1).toUpperCase());
    if (p.avatarUrl && p.avatarUrl.startsWith('avatars/')) {
      return `<span class="av-wrap" style="width:${px}px;height:${px}px"><img class="av-img" src="${escAttr(p.avatarUrl)}" alt="" width="${px}" height="${px}" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="av-fb" style="display:none">${escAttr(p.emoji || initials)}</span></span>`;
    }
    return `<span class="av-wrap av-emoji" style="width:${px}px;height:${px}px">${escAttr(p.emoji || initials)}</span>`;
  }

  function familyMembers() {
    const members = list();
    const adults = members.filter((m) => !m.kid);
    const kids = members.filter((m) => m.kid && !m.toddler);
    const toddlers = members.filter((m) => m.toddler);
    return { all: members, adults, kids, toddlers };
  }

  window.UkeProfile = Object.freeze({
    id: active.id,
    name: active.name,
    mode: active.mode,
    kid: active.kid,
    builder: active.builder,
    toddler: active.toddler,
    avatarUrl: active.avatarUrl,
    emoji: active.emoji,
    signedIn: Boolean(auth),
    family: auth ? auth.family : null,
    familyId: auth && auth.family ? auth.family.id : 'edu',
    key: keyFor(active.id),
    recordings: recordingsFor(active.id),
    extra: !RESERVED.has(active.id),
    keyFor,
    recordingsFor,
    list,
    byId,
    slug,
    add,
    url,
    invite,
    remember,
    avatarHTML,
    familyMembers
  });
})();
