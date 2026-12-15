/* A profile is fixed for this page's lifetime, including pending async work.
   Edu keeps the original storage unchanged. Separate tabs can practice independently.
   Built-in learners are fixed here; extra learners (added in the app or by an invite link) live in the
   device-wide registry `uke-learners` and get their own `uke-master-v1-<id>` / `uke-master-<id>` stores. */
(function () {
  const BUILTIN = {
    edu: { id: 'edu', name: 'Edu', key: 'uke-master-v1', recordings: 'uke-master', mode: 'mastery', kid: false, emoji: '🎸' },
    theo: { id: 'theo', name: 'Theo', key: 'uke-master-v1-theo', recordings: 'uke-master-theo', mode: 'kid-builder', kid: true, emoji: '🦖' },
    nino: { id: 'nino', name: 'Nino', key: 'uke-master-v1-nino', recordings: 'uke-master-nino', mode: 'kid-explorer', kid: true, emoji: '🚀' },
    amanda: { id: 'amanda', name: 'Amanda', key: 'uke-master-v1-amanda', recordings: 'uke-master-amanda', mode: 'mastery', kid: false, emoji: '🌻' },
  };
  const REG = 'uke-learners';
  const MODES = ['mastery', 'kid-builder', 'kid-explorer'];
  const EMOJI = ['🐢', '🦊', '🐼', '🦄', '🐙', '🌈', '⭐', '🎈', '🐸', '🦁', '🌵', '🍉'];
  // Ids stay short lowercase slugs so they are safe in storage names and URLs.
  const slug = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
  const clean = (o) => {
    const id = slug(o && o.id);
    if (!id || BUILTIN[id]) return null;
    const mode = MODES.includes(o.mode) ? o.mode : (o.kid ? 'kid-explorer' : 'mastery');
    const name = String(o.name || '').replace(/[<>&"'\`]/g, '').trim().slice(0, 24) || id[0].toUpperCase() + id.slice(1);
    const emoji = EMOJI.includes(o.emoji) ? o.emoji : EMOJI[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % EMOJI.length];
    return { id, name, key: 'uke-master-v1-' + id, recordings: 'uke-master-' + id, mode, kid: mode !== 'mastery', emoji, custom: true };
  };
  const readReg = () => {
    try { return (JSON.parse(localStorage.getItem(REG) || '[]') || []).map(clean).filter(Boolean); } catch { return []; }
  };
  const writeReg = (list) => {
    try { localStorage.setItem(REG, JSON.stringify(list.map(({ id, name, mode, emoji }) => ({ id, name, mode, emoji })))); } catch { /* storage full or blocked */ }
  };
  const all = () => {
    const out = { ...BUILTIN };
    readReg().forEach((p) => { out[p.id] = p; });
    return out;
  };
  function add(o) {
    const p = clean(o);
    if (!p) return null;
    const list = readReg().filter((x) => x.id !== p.id);
    list.push(p); writeReg(list);
    return p;
  }

  const q = new URLSearchParams(location.search);
  const raw = q.get('profile');
  let profiles = all();
  // Invite link: ?profile=lucas&name=Lucas&kid=1 creates the learner on this device the first time it opens.
  if (raw && !profiles[slug(raw)] && slug(raw)) {
    const kid = q.get('kid');
    add({ id: raw, name: q.get('name') || '', mode: kid === '2' ? 'kid-builder' : kid === '1' ? 'kid-explorer' : 'mastery' });
    profiles = all();
  }
  const p = profiles[slug(raw)] || BUILTIN.edu;

  window.UkeProfile = Object.freeze({
    ...p,
    list: () => Object.values(all()),
    add,
    slug,
    // A link that opens this learner on any device and creates them there if needed.
    invite(id) {
      const x = all()[id];
      if (!x) return null;
      const url = new URL(location.origin + location.pathname);
      if (id !== 'edu') url.searchParams.set('profile', id);
      if (x.custom) {
        url.searchParams.set('name', x.name);
        if (x.kid) url.searchParams.set('kid', x.mode === 'kid-builder' ? '2' : '1');
      }
      return url.href;
    },
    url(next) {
      const url = new URL(location.href);
      if (all()[next] && next !== 'edu') url.searchParams.set('profile', next);
      else url.searchParams.delete('profile');
      ['view', 'name', 'kid'].forEach((k) => url.searchParams.delete(k));
      url.hash = '';
      return url.href;
    },
  });
})();
