/* A profile is fixed for this page's lifetime, including pending async work.
   Edu keeps the original storage unchanged. Separate tabs can practice independently. */
(function () {
  const PROFILES = {
    edu: { id: 'edu', name: 'Edu', key: 'uke-master-v1', recordings: 'uke-master', mode: 'mastery', kid: false },
    theo: { id: 'theo', name: 'Theo', key: 'uke-master-v1-theo', recordings: 'uke-master-theo', mode: 'kid-builder', kid: true },
    nino: { id: 'nino', name: 'Nino', key: 'uke-master-v1-nino', recordings: 'uke-master-nino', mode: 'kid-explorer', kid: true },
    amanda: { id: 'amanda', name: 'Amanda', key: 'uke-master-v1-amanda', recordings: 'uke-master-amanda', mode: 'mastery', kid: false },
  };
  const raw = new URLSearchParams(location.search).get('profile');
  const p = PROFILES[raw] || PROFILES.edu;
  window.UkeProfile = Object.freeze({
    ...p,
    url(next) {
      const url = new URL(location.href);
      if (PROFILES[next] && next !== 'edu') url.searchParams.set('profile', next);
      else url.searchParams.delete('profile');
      url.searchParams.delete('view');
      url.hash = '';
      return url.href;
    },
  });
})();
