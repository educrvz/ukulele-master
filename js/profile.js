/* A profile is fixed for this page's lifetime, including pending async work.
   Edu keeps the original storage unchanged. Separate tabs can practice independently. */
(function () {
  const id = new URLSearchParams(location.search).get('profile') === 'theo' ? 'theo' : 'edu';
  window.UkeProfile = Object.freeze({
    id,
    name: id === 'theo' ? 'Theo' : 'Edu',
    key: id === 'theo' ? 'uke-master-v1-theo' : 'uke-master-v1',
    recordings: id === 'theo' ? 'uke-master-theo' : 'uke-master',
    url(next) {
      const url = new URL(location.href);
      if (next === 'theo') url.searchParams.set('profile', 'theo');
      else url.searchParams.delete('profile');
      url.searchParams.delete('view');
      url.hash = '';
      return url.href;
    },
  });
})();
