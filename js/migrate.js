/* Move local practice state from the former public host to the private app. */
(function () {
  const key = 'uke-master-v1';
  const privateUrl = 'https://ukulele-master-two.vercel.app/';
  if (location.hostname === 'educrvz.github.io') {
    const saved = localStorage.getItem(key);
    location.replace(privateUrl + (saved ? '#uke-import=' + encodeURIComponent(saved) : ''));
    return;
  }
  if (location.hostname.endsWith('.vercel.app') && location.hash.startsWith('#uke-import=')) {
    try {
      const incoming = decodeURIComponent(location.hash.slice('#uke-import='.length));
      JSON.parse(incoming);
      const existing = localStorage.getItem(key);
      if (!existing || confirm('Replace this device’s app progress with your saved progress from the old address?\n\nSubstituir o progresso deste aparelho pelo progresso salvo no endereço antigo?')) localStorage.setItem(key, incoming);
    } catch { /* Keep the existing state if the transfer link is incomplete. */ }
    history.replaceState(null, '', location.pathname + location.search);
  }

  /* Hand-off from the Brave web-app to the native Mac app (2026-12-08). Brave's web-app window sticks to every
     desktop (Space); the Mac app does not. The Brave copy sends all learners' progress through
     ukulelemaster://import#<json>; the Mac app reloads this page with #uke-import-all=<json>. Runs before any
     script reads storage, so the learner's state is in place before the app starts. */
  const KEYS = /^(uke-master-v1(-[a-z0-9-]{1,24})?|uke-learners)$/;
  globalThis.UkeTransfer = {
    keys: () => Object.keys(localStorage).filter((k) => KEYS.test(k)),
    payload() {
      const stores = {};
      this.keys().forEach((k) => { stores[k] = localStorage.getItem(k); });
      return JSON.stringify({ v: 1, stores });
    },
    url() { return 'ukulelemaster://import#' + encodeURIComponent(this.payload()); },
    // Brave silently drops a ukulelemaster:// link that carries a large payload (seen 2026-12-09: nothing launched).
    // So the progress travels on the clipboard; the link only wakes the app, which reads and clears the clipboard.
    clip() { return this.MARK + this.payload(); },
    MARK: 'UKE-IMPORT-ALL:',
    inMacApp: () => /UkuleleMasterMac\//.test(navigator.userAgent),
  };
  // The Mac app injects the clipboard payload as window.__ukeImportAll (UkuleleMaster.swift); older builds use the hash.
  const injected = typeof globalThis.__ukeImportAll === 'string' ? globalThis.__ukeImportAll : null;
  if (injected || location.hash.startsWith('#uke-import-all=')) {
    try {
      const { stores } = JSON.parse(injected || decodeURIComponent(location.hash.slice('#uke-import-all='.length)));
      const incoming = Object.entries(stores || {}).filter(([k, v]) => KEYS.test(k) && typeof v === 'string' && JSON.parse(v));
      // A never-used learner (opened once, no song chosen) is not progress worth asking about.
      const blank = (s) => { try { const o = JSON.parse(s); return !o.onboarded && !o.goal && !(o.log || []).length; } catch { return false; } };
      const clash = incoming.some(([k, v]) => { const cur = localStorage.getItem(k); return cur && cur !== v && !blank(cur); });
      if (incoming.length && (!clash || confirm('Replace the progress already in this app with the progress you just sent?\n\nSubstituir o progresso que já está neste app pelo progresso que você acabou de enviar?'))) {
        incoming.forEach(([k, v]) => localStorage.setItem(k, v));
        sessionStorage.setItem('uke-transfer-done', String(incoming.length));
      }
    } catch { /* Incomplete hand-off: keep what is already here. */ }
    delete globalThis.__ukeImportAll;
    const q = new URLSearchParams(location.search); q.delete('import');
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
  }
})();
