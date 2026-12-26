/* Ukulele Master v4 — single-screen focus stage + slide-over drawer. Progress stays in this browser only. */
(function () {
  const U = window.UKE, { CHORDS } = U;
  const { icon, toast } = window.UI;
  const VERSION = '6.1.5';
  const profile = window.UkeProfile;
  const KEY = profile.key; // Edu's original key and saved state stay in place.
  const $ = (q, el) => (el || document).querySelector(q);
  const $$ = (q, el) => [...(el || document).querySelectorAll(q)];

  function hydrateGoalSong(st) {
    if (!st || !st.goal || !st.goal.title || st.goal.song || !window.SONG_CATALOG || !window.SongGoal) return;
    const norm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const tgt = norm(st.goal.title);
    const raw = window.SONG_CATALOG.find((x) => norm(x.title) === tgt);
    if (!raw) return;
    let song = SongGoal.parseSong(raw);
    if ((st.goal.kidArrange === 'kid-builder' || st.goal.kidArrange === 'kid-explorer') && window.V2?.makeOneFingerArrangement) {
      song = V2.makeOneFingerArrangement(song, st.goal.kidArrange) || song;
    }
    st.goal.song = song;
  }

  let S = { lang: null, onboarded: false, doses: {}, log: [], xp: 0, newOn: null, changes: {}, theme: 'auto' };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  hydrateGoalSong(S);
  const save = (skipStamp) => {
    if (!skipStamp) S.updatedAt = new Date().toISOString();
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    if (!skipStamp) window.UkeSync?.queuePush?.(profile.id, S);
  };
  function migrateJourney() {
    if (S.journeyVersion === 3) return;
    if (S.onboarded || S.goal || S.log.length || Object.keys(S.doses).length) {
      (S.previousJourneys ||= []).push({ archivedAt: new Date().toISOString(), goal: S.goal || null, doses: S.doses, log: S.log, xp: S.xp, changes: S.changes });
    }
    S.goal = null; S.onboarded = false; S.doses = {}; S.log = []; S.xp = 0; S.changes = {}; S.newOn = null;
    S.journeyVersion = 3; S.journeyStartedAt = Date.now(); save();
  }
  migrateJourney();

  // Restore Theo's Bob Marley "One Love" goal (2026-12-07): recover his archived One Love progress
  // if the earlier one-finger restart archived it, otherwise start fresh on One Love.
  // Apply once; later reloads and learner edits must not reset the journey.
  const theoSetup = 'theo-restore-one-love-2026-12-07';
  if (profile.id === 'theo' && !S.appliedSetups?.includes(theoSetup)) {
    const alreadyOneLove = S.goal?.title?.toLowerCase() === 'one love';
    if (!alreadyOneLove) {
      const prevList = S.previousJourneys || [];
      let foundIdx = -1;
      for (let i = prevList.length - 1; i >= 0; i--) {
        if (prevList[i]?.goal?.title?.toLowerCase() === 'one love') { foundIdx = i; break; }
      }
      const prevTuned = S.goal?.tunedOn || null;
      if (S.goal) (S.previousJourneys ||= []).push({ archivedAt: new Date().toISOString(), goal: S.goal });
      if (foundIdx >= 0) {
        const restored = prevList.splice(foundIdx, 1)[0].goal;
        if (!restored.song) restored.song = SongGoal.parseSong(SONG_CATALOG.find((s) => s.title === 'One Love'));
        if (prevTuned && (!restored.tunedOn || prevTuned > restored.tunedOn)) restored.tunedOn = prevTuned;
        S.goal = restored;
      } else {
        const source = SONG_CATALOG.find((s) => s.title === 'One Love');
        const song = SongGoal.parseSong(source);
        S.goal = { title: song.title, artist: song.artist, date: '2026-12-31', minutes: 5,
          skill: { tune: false, strum: false, chords: [] }, song,
          mastery: {}, history: [], tunedOn: prevTuned };
      }
    }
    S.lang = S.lang || 'en'; S.onboarded = true;
    (S.appliedSetups ||= []).push(theoSetup);
    save();
  }

  // Edu's request (2026-12-08): G (Sol maior) needs 3 fingers, too hard for Theo. Swap it for the 2-finger G6
  // (0202) in his One Love. Keep mastery/history (step ids for sections, playthrough etc. are unchanged).
  // If his goal holds the kid-bridge arrangement, start from the full song it was made from. Apply once.
  const theoTwoFinger = 'theo-one-love-2-finger-2026-12-08';
  if (profile.id === 'theo' && !S.appliedSetups?.includes(theoTwoFinger)) {
    const g = S.goal;
    if (g?.title?.toLowerCase() === 'one love' && g.song?.sections) {
      const base = g.fullSong || g.song;
      g.song = { ...base, arrangement: 'kid-2-finger', sections: base.sections.map((sec) => ({
        ...sec, bars: sec.bars.map((bar) => bar.map((c) => (c === 'G' || c === 'G7' ? 'G6' : c))),
      })) };
      delete g.fullSong;
      if (g.skill?.chords) g.skill.chords = g.skill.chords.filter((c) => c !== 'G');
    }
    (S.appliedSetups ||= []).push(theoTwoFinger);
    save();
  }

  // Edu's requested song for Nino (2026-12-07): Queen "We Are the Champions" arranged for 1-finger stickers (Fadd9 & C7 in Key F).
  // Apply once, never on Edu's or Theo's key.
  const ninoSetup = 'we-are-the-champions-2026-12-07';
  if (profile.id === 'nino' && !S.appliedSetups?.includes(ninoSetup)) {
    const rawChamp = SONG_CATALOG.find((s) => s.title === 'We Are the Champions' && s.artist === 'Queen');
    const fullChamp = SongGoal.parseSong(rawChamp);
    const easyChamp = window.V2 ? V2.makeOneFingerArrangement(fullChamp, 'kid-explorer') : fullChamp;
    const sameSong = S.goal?.title?.toLowerCase() === 'we are the champions' && /queen/i.test(S.goal?.artist || '');
    if (!sameSong) {
      const prevTuned = S.goal?.tunedOn || null;
      if (S.goal) (S.previousJourneys ||= []).push({ archivedAt: new Date().toISOString(), goal: S.goal });
      S.goal = { title: easyChamp.title, artist: easyChamp.artist, date: '2026-12-31', minutes: 5,
        skill: { tune: false, strum: false, chords: [] }, song: easyChamp, fullSong: fullChamp,
        mastery: {}, history: [], tunedOn: prevTuned };
    } else if (!S.goal.song) {
      S.goal.song = easyChamp; S.goal.fullSong = fullChamp;
    }
    S.goal.date = '2026-12-31';
    S.lang = S.lang || 'en'; S.onboarded = true;
    (S.appliedSetups ||= []).push(ninoSetup);
    save();
  }

  // Edu's request (2026-12-09): new learner Amanda, an adult absolute beginner. Her song is Marisa Monte's
  // "Ainda Bem" (ukulele chart in Am: Am, F, G, E7, Dm). Start her on it in Portuguese. Apply once.
  const amandaSetup = 'amanda-ainda-bem-2026-12-09';
  if (profile.id === 'amanda' && !S.appliedSetups?.includes(amandaSetup)) {
    if (!S.goal) {
      const song = SongGoal.parseSong(SONG_CATALOG.find((s) => s.title === 'Ainda Bem' && s.artist === 'Marisa Monte'));
      S.goal = { title: song.title, artist: song.artist, date: '2027-03-31', minutes: 10,
        skill: { tune: false, strum: false, chords: [] }, song, mastery: {}, history: [], tunedOn: null };
    }
    S.lang = S.lang || 'pt'; S.onboarded = true;
    (S.appliedSetups ||= []).push(amandaSetup);
    save();
  }

  const T = (en, pt) => (S.lang === 'pt' ? pt : en);
  const L = (o) => (o ? o[S.lang === 'pt' ? 'pt' : 'en'] : '');
  const setLang = (l) => {
    if (S.ptOnly) l = 'pt'; // Portuguese-only learner (js/solfege.js): no English, no letter note names.
    U.lang = l;
    document.documentElement.lang = l === 'pt' ? 'pt-BR' : 'en';
    if (S.lang !== l) { S.lang = l; save(); }
  };
  U.lang = S.lang || 'en';
  if (S.ptOnly) setLang('pt');
  UI.theme(S.theme);

  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const forced = new URLSearchParams(location.search).get('date');
  const today = () => forced || iso(new Date());
  const locale = () => (S.lang === 'pt' ? 'pt-BR' : 'en-GB');
  const niceDate = (s) => new Date(s + 'T12:00').toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
  const escapeHTML = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const FINGERS = () => T('1 index · 2 middle · 3 ring · 4 little. Numbers inside dots are fingers, not frets.', '1 indicador · 2 médio · 3 anelar · 4 mínimo. Os números nas bolinhas são dedos, não casas.');

  /* Microphone level bar helper shared between stage and drawer tools. */
  const levelBar = (id) => `<div class="lvl" aria-hidden="true"><i id="${id || 'lvl'}"></i><b id="${id ? id + 'floor' : 'lvlfloor'}"></b><span>${T('microphone level', 'nível do microfone')}</span></div>`;
  const dbPct = (x) => Math.max(0, Math.min(100, ((20 * Math.log10(Math.max(x, 1e-5)) + 66) / 60) * 100));
  function showLevel(fr, id) {
    const barId = id || 'lvl';
    const bar = $('#' + barId), fl = $('#' + barId + 'floor');
    if (!bar) return;
    bar.style.width = (fr ? dbPct(fr.rms) : 0) + '%';
    bar.classList.toggle('hot', !!fr && fr.rms > Math.max(0.006, 2.5 * (fr.floor || 0)));
    if (fl) fl.style.left = (fr ? dbPct(fr.floor || 0) : 0) + '%';
  }
  function chime() {
    try {
      Snd.load().then(() => {
        const t = Snd.ensure().currentTime;
        [72, 76, 79, 84].forEach((m, i) => Snd.pluck(m, t + 0.05 + i * 0.08, 0.22, 0.9));
      });
    } catch (e) {}
  }

  let activeTab = 'song'; // 'song' | 'plan' | 'skills' | 'jam' | 'tools' | 'diary'
  let activePillar = null; // null | 'hands' | 'neck' | 'groove' | 'instrumental'
  let V = { chord: 'G', cgA: 'C', cgB: 'G' };
  let chk = null, bpm = 60, frameN = 0, cg = null;

  const goalAPI = SongGoal.init({
    state: () => S,
    save,
    render: () => render(),
    today,
    lang: () => S.lang,
    diagrams: DG,
    showLevel,
    chime,
    openSheet: (tab) => goTab(tab === 'song' ? 'plan' : tab),
    goTab: (tab) => goTab(tab),
  });

  function selectCatalogSong(title, artist) {
    const raw = (window.SONG_CATALOG || []).find((s) => s.title === title && (!artist || s.artist === artist));
    if (!raw) return;
    stopAll();
    const song = SongGoal.parseSong(raw);
    if (S.goal) (S.previousJourneys ||= []).push({ archivedAt: new Date().toISOString(), goal: S.goal });
    S.goal = {
      title: song.title,
      artist: song.artist,
      date: S.goal?.date || '2026-12-31',
      minutes: profile.kid ? 5 : (S.goal?.minutes || 15),
      skill: { tune: false, strum: false, chords: [] },
      song,
      mastery: {},
      history: [],
      tunedOn: S.goal?.tunedOn || null,
    };
    S.onboarded = true;
    activeTab = 'song';
    save(); render();
    toast(T(`Switched to ${song.title}!`, `Música trocada para ${song.title}!`));
  }

  const v2API = window.V2UI ? V2UI.init({
    state: () => S,
    save,
    render: () => render(),
    today,
    lang: () => S.lang,
    profile,
    diagrams: DG,
    showLevel,
    chime,
    closeSheet: () => { goalAPI.stop(); stopTools(); },
    onCloseStage: () => { if (activeTab === 'jam') activeTab = 'song'; },
    selectCatalogSong,
  }) : null;

  function stopTools() {
    Player.stop();
    if (Mic.on) Mic.stop();
    chk = null;
    if (cg) { clearInterval(cg.int); cg = null; }
  }
  function stopAll() {
    goalAPI.stop();
    if (v2API) v2API.stop();
    stopTools();
  }

  function chordCard(id) {
    const ch = CHORDS[id];
    return `<article class="card chord-card compact-card"><header><h3>${ch.label}${ch.tag ? ` <small>${L(ch.tag)}</small>` : ''}</h3>
      <button type="button" class="btn ghost sm" data-act="hear" data-id="${id}">${icon('play')} ${T('Hear', 'Ouvir')}</button></header>
      <div class="pair compact-pair"><figure>${DG.chordChart(ch)}</figure><figure>${DG.chordNeck(ch)}</figure></div>
      <p class="sound compact-sound">${DG.soundLine(ch)}</p></article>`;
  }
  const minis = (ids) => `<div class="mini-row">${ids.map((c) => `<button type="button" class="mini" data-act="peek" data-id="${c}" aria-label="${CHORDS[c].label}">${DG.chordChart(CHORDS[c])}<span>${CHORDS[c].label}</span></button>`).join('')}</div>`;

  function tunerHTML(c) {
    const cur = c.cur, cents = cur ? Math.max(-50, Math.min(50, cur.cents)) : 0;
    const off = cur ? Math.abs(cur.cents) : 0, good = Boolean(cur && off <= 10);
    const dirCls = !cur ? '' : good ? ' ok' : cur.cents < 0 ? ' up' : ' down';
    const read = !cur
      ? T('Pluck one string at a time…', 'Toque uma corda por vez…')
      : good
        ? `<span class="tune-dir ok">✓ ${U.STR[cur.s]} (${U.notePt(U.OPEN[cur.s])}) · ${T('In tune!', 'Afinada!')}</span>`
        : cur.cents < 0
          ? `<span class="tune-dir up">▲ ${U.STR[cur.s]} (${U.notePt(U.OPEN[cur.s])}) · ${T('Too low — TIGHTEN peg', 'Baixa — APERTE a tarraxa')}</span>`
          : `<span class="tune-dir down">▼ ${U.STR[cur.s]} (${U.notePt(U.OPEN[cur.s])}) · ${T('Too high — LOOSEN peg', 'Alta — SOLTE a tarraxa')}</span>`;
    return `<div class="tuner">${DG.tunerHeadstock ? DG.tunerHeadstock(cur, c.ok) : ''}<div class="strs">${U.OPEN.map((m, i) => `<span class="${c.ok[i] ? 'ok' : ''}${cur && cur.s === i ? ' act' : ''}">${U.noteName(m)}${c.ok[i] ? ' ✓' : ''}</span>`).join('')}</div>
      <div class="gauge${good ? ' good' : ''}"><span class="kg-lbl lo">▼ ${T('LOW', 'GRAVE')}</span><i class="zone"></i><i class="needle${cur ? '' : ' idle'}" style="left:${50 + cents}%"></i><span class="kg-lbl hi">${T('HIGH', 'AGUDO')} ▲</span></div>
      <p class="read tuner-read${dirCls}">${read}</p></div>`;
  }

  function learnerSub(x) {
    if (x.id === 'edu') return T('Mastery', 'Maestria');
    if (x.mode === 'kid-toddler') return T('1–3 yrs · Open', '1–3 anos · Soltas');
    if (x.mode === 'kid-builder') return T('1→2 Fingers', '1→2 Dedos');
    if (x.mode === 'kid-explorer') return T('1 Finger', '1 Dedo');
    return T('Adult · Chords', 'Adulto · Acordes');
  }

  // The add-learner form lives in the shared dialog; the new learner opens in this tab and starts onboarding.
  function addLearnerDialog() {
    stopAll();
    const dlg = $('#peek');
    dlg.innerHTML = `<form id="learner-add" class="learner-add">
        <h3>${T('Add a learner', 'Novo aluno')}</h3>
        <p class="hint">${profile.signedIn ? T('Saves to your family cloud account across all devices.', 'Salva na conta da família em todos os aparelhos.') : T('Each learner has their own song, progress and recordings on this device.', 'Cada aluno tem sua música, progresso e gravações neste aparelho.')}</p>
        <label class="fld"><span>${T('Name', 'Nome')}</span><input class="field" name="name" required maxlength="24" autocomplete="off"></label>
        <fieldset class="fld"><legend>${T('Who is learning?', 'Quem vai aprender?')}</legend>
          <label class="opt"><input type="radio" name="mode" value="mastery" checked> <span><b>${T('Adult or teen', 'Adulto ou adolescente')}</b><small>${T('Song path with full chords', 'Caminho da música com acordes completos')}</small></span></label>
          <label class="opt"><input type="radio" name="mode" value="kid-builder"> <span><b>${T('Older kid (6–9)', 'Criança maior (6–9)')}</b><small>${T('Starts with 1 finger, moves to 2', 'Começa com 1 dedo e passa para 2')}</small></span></label>
          <label class="opt"><input type="radio" name="mode" value="kid-explorer"> <span><b>${T('Young kid (4–5)', 'Criança pequena (4–5)')}</b><small>${T('1-finger chords and stickers', 'Acordes de 1 dedo e adesivos')}</small></span></label>
          <label class="opt"><input type="radio" name="mode" value="kid-toddler"> <span><b>${T('Toddler (1–3)', 'Bebê (1–3 anos)')}</b><small>${T('Big open strings & sparkles', 'Cordas gigantes e sons mágicos')}</small></span></label>
        </fieldset>
        <div class="row wrap">
          <button type="submit" class="btn big">${T('Add and start', 'Adicionar e começar')}</button>
          <button type="button" class="btn big ghost" data-act="closepeek">${T('Cancel', 'Cancelar')}</button>
        </div>
      </form>`;
    dlg.showModal();
    $('#learner-add input[name="name"]').focus();
  }

  async function submitLearner(form) {
    const name = form.elements.name.value.trim();
    if (!name) return;
    const mode = form.elements.mode.value;
    if (window.UkeSync?.isSignedIn()) {
      const btn = form.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        const res = await UkeSync.addLearner(name, mode);
        const lid = res?.learner?.id;
        if (lid) {
          profile.remember(lid);
          if (window.UkeLog) UkeLog.log('learner-added', { id: lid, mode });
          $('#peek').close();
          location.assign(profile.url(lid));
          return;
        }
      } catch (err) {
        if (btn) btn.disabled = false;
        toast(T('Could not add online. Check connection.', 'Sem conexão para salvar na nuvem.'));
        return;
      }
    }
    let id = profile.slug(name);
    if (!id) { toast(T('Use letters or numbers in the name.', 'Use letras ou números no nome.')); return; }
    const taken = new Set(profile.list().map((x) => x.id));
    if (taken.has(id)) { let n = 2; while (taken.has(`${id}-${n}`)) n++; id = `${id}-${n}`; }
    const p = profile.add({ id, name, mode });
    if (!p) return;
    if (window.UkeLog) UkeLog.log('learner-added', { id: p.id, mode: p.mode });
    $('#peek').close();
    location.assign(profile.url(p.id));
  }

  let fbAudio = null, fbRec = null, fbTake = 0, fbTimer = null;
  function stopFbRec(keepAudio) {
    if (fbTimer) { clearInterval(fbTimer); fbTimer = null; }
    if (fbRec && fbRec.state !== 'inactive') {
      try { fbRec.stop(); } catch {}
    }
    fbRec = null;
    if (!keepAudio) {
      fbTake++;
      if (fbAudio?.url) { try { URL.revokeObjectURL(fbAudio.url); } catch {} }
      fbAudio = null;
    }
  }

  function syncBadgeText() {
    if (!window.UkeSync?.isSignedIn()) return T('This device only · Log in to sync', 'Só neste aparelho · Entrar para sincronizar');
    const st = UkeSync.status().sync;
    if (st.state === 'syncing') return T('Syncing…', 'Sincronizando…');
    if (st.state === 'offline') return T('Offline · Will sync automatically', 'Offline · Sincroniza ao voltar');
    return T('Cloud synced ✓', 'Salvo na nuvem ✓');
  }

  function renderPickerBtn() {
    const btn = $('#top-picker');
    if (!btn) return;
    const syncCls = window.UkeSync?.isSignedIn() ? ' online' : '';
    btn.innerHTML = `${profile.avatarHTML(profile, 44)}<span class="top-av-dot${syncCls}" aria-hidden="true"></span>`;
    btn.title = profile.family ? `${profile.family.name} · ${profile.name}` : profile.name;
  }

  /* One-time sticker setup for the kids' ukulele. Kept per device and family, outside the saved progress. */
  const STICKER_FLAG = 'uke-stickers-' + (profile.familyId || 'edu');
  let stickerThenPicker = false;
  const stickersDone = () => { try { return localStorage.getItem(STICKER_FLAG) === 'done'; } catch { return false; } };
  const familyUsesStickers = () => profile.list().some((m) => m.kid && !m.toddler);
  const STRING_SPOT = [
    ['the top string, nearest your chin', 'a corda de cima, perto do queixo'],
    ['the 2nd string from the top', 'a 2ª corda de cima para baixo'],
    ['the 3rd string from the top', 'a 3ª corda de cima para baixo'],
    ['the bottom string, nearest the floor', 'a corda de baixo, perto do chão'],
  ];
  const stickerLine = (st, n) => `<li><i class="st-num" style="--st:${st.hex}">${n}</i><span><b>${T(st.en, st.pt)}</b> · ${T('string', 'corda')} ${U.STR[st.s]} (${U.notePt(U.OPEN[st.s])}) · ${T('fret', 'casa')} ${st.f}</span></li>`;

  function openStickerSetup(step, thenPicker) {
    stopAll();
    if (thenPicker !== undefined) stickerThenPicker = !!thenPicker;
    const dlg = $('#peek');
    const order = DG.STICKER_ORDER.map((id) => U.STICKERS[id]);
    const n = Math.max(0, Math.min(5, Number(step) || 0));
    let body;
    if (n === 0) {
      body = `<h3>🎨 ${T('Before playing: stick the 4 stickers', 'Antes de tocar: cole os 4 adesivos')}</h3>
        <p>${T('A grown-up does this once, on the <b>kids’ ukulele</b> (the small one). It takes 2 minutes. The app then shows each chord as a colour to press.', 'Um adulto faz isso uma vez só, no <b>ukulele das crianças</b> (o pequeno). Leva 2 minutos. Depois o app mostra cada acorde como uma cor para apertar.')}</p>
        <div class="sticker-guide-svg">${DG.stickerSetup(0)}</div>
        <ul class="st-need">
          <li>${T('You need 4 small round stickers (8–12 mm): green, yellow, blue and red.', 'Você precisa de 4 bolinhas adesivas pequenas (8 a 12 mm): verde, amarela, azul e vermelha.')}</li>
          <li>${T('No stickers? Cut small pieces of coloured tape, or colour white labels with a marker.', 'Sem adesivo? Corte pedacinhos de fita colorida ou pinte etiquetas brancas com canetinha.')}</li>
          <li>${T('Hold the ukulele as if you were going to play and look down at the neck: the picture shows exactly what you see.', 'Segure o ukulele como quem vai tocar e olhe o braço de cima: o desenho mostra exatamente o que você vê.')}</li>
        </ul>
        <div class="st-actions">
          <button type="button" class="btn big" data-act="sticker-step" data-step="1">${T('Start · sticker 1', 'Começar · adesivo 1')}</button>
          <div class="row wrap">
            <button type="button" class="btn sm ghost" data-act="sticker-done">✓ ${T('Already on', 'Já estão colados')}</button>
            <button type="button" class="btn sm ghost" data-act="closepeek">${T('Later', 'Depois')}</button>
          </div>
        </div>`;
    } else if (n <= 4) {
      const st = order[n - 1];
      body = `<p class="st-count">${T('Sticker', 'Adesivo')} ${n} ${T('of', 'de')} 4</p>
        <h3><i class="st-num" style="--st:${st.hex}">${n}</i> ${T(st.en, st.pt)}</h3>
        <div class="sticker-guide-svg">${DG.stickerSetup(n)}</div>
        <ul class="st-need">
          <li><b>${T('String', 'Corda')} ${U.STR[st.s]} (${U.notePt(U.OPEN[st.s])})</b>: ${T(STRING_SPOT[st.s][0], STRING_SPOT[st.s][1])}.</li>
          <li><b>${T('Fret', 'Casa')} ${st.f}</b>: ${st.f === 1
            ? T('the space between the nut (the white bar at the top of the neck) and the 1st metal bar', 'o espaço entre a pestana (a barra branca no começo do braço) e o 1º traste de metal')
            : T(`the space between metal bars ${st.f - 1} and ${st.f}`, `o espaço entre o ${st.f - 1}º e o ${st.f}º traste de metal`)}.</li>
          <li>${T('Stick it on the wood, under the string, in the middle of that space.', 'Cole na madeira, embaixo da corda, no meio desse espaço.')}</li>
        </ul>
        <div class="st-actions">
          <button type="button" class="btn big" data-act="sticker-step" data-step="${n + 1}">✓ ${n < 4 ? T('Done · next sticker', 'Colei · próximo adesivo') : T('Done · check all 4', 'Colei · conferir os 4')}</button>
          <div class="row wrap">
            <button type="button" class="btn sm ghost" data-act="sticker-step" data-step="${n - 1}">← ${T('Back', 'Voltar')}</button>
          </div>
        </div>`;
    } else {
      body = `<h3>🎉 ${T('All 4 stickers on', 'Os 4 adesivos colados')}</h3>
        <p>${T('Check the neck against the picture. If one is off, peel it and move it.', 'Confira o braço com o desenho. Se algum ficou fora do lugar, descole e ajuste.')}</p>
        <div class="sticker-guide-svg">${DG.stickerSetup(5)}</div>
        <ol class="st-list">${order.map((st, i) => stickerLine(st, i + 1)).join('')}</ol>
        <div class="st-actions">
          <button type="button" class="btn big" data-act="sticker-done">${stickerThenPicker ? T('All good · choose who plays', 'Tudo certo · escolher quem vai tocar') : T('All good', 'Tudo certo')}</button>
          <div class="row wrap">
            <button type="button" class="btn sm ghost" data-act="sticker-step" data-step="4">← ${T('Back', 'Voltar')}</button>
          </div>
        </div>`;
    }
    dlg.innerHTML = `<div class="sticker-setup-dlg" data-step="${n}">${body}</div>`;
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }

  function openPickerDialog() {
    stopAll();
    const dlg = $('#peek');
    const members = profile.list();
    const fam = profile.family;
    dlg.innerHTML = `<div class="picker-dlg">
      <div class="picker-head">
        <h3>${fam ? `${escapeHTML(fam.name)} · ` : ''}${T('Who’s playing?', 'Quem vai tocar?')}</h3>
        <p class="hint">${escapeHTML(syncBadgeText())}</p>
      </div>
      <div class="picker-grid">${members.map((x) => `
        <button type="button" class="picker-card${x.id === profile.id ? ' on' : ''}" data-act="pick-learner" data-profile="${escapeHTML(x.id)}">
          ${profile.avatarHTML(x, 56)}
          <b>${escapeHTML(x.name)}</b>
          <small>${escapeHTML(learnerSub(x))}</small>
          ${x.id === profile.id ? '<span class="picker-cur">✓</span>' : ''}
        </button>`).join('')}
      </div>
      ${familyUsesStickers() ? `<button type="button" class="picker-stickers${stickersDone() ? ' done' : ''}" data-act="sticker-step" data-step="0">
        <span class="ps-dots" aria-hidden="true">${DG.STICKER_ORDER.map((id) => `<i style="background:${U.STICKERS[id].hex}"></i>`).join('')}</span>
        <span><b>${stickersDone() ? T('Sticker map', 'Mapa dos adesivos') : T('First time? Stick the 4 stickers', 'Primeira vez? Cole os 4 adesivos')}</b>
        <small>${stickersDone() ? T('Where each colour goes on the kids’ ukulele', 'Onde fica cada cor no ukulele das crianças') : T('2 minutes, on the kids’ ukulele', '2 minutos, no ukulele das crianças')}</small></span>
      </button>` : ''}
      <div class="row wrap" style="margin-top:12px">
        <button type="button" class="btn sm ghost" data-act="add-learner">＋ ${T('Add learner', 'Novo aluno')}</button>
        <button type="button" class="btn sm ghost" data-act="open-account">☁️ ${fam ? T('Family Account', 'Conta da Família') : T('Log in / Sync', 'Entrar / Sincronizar')}</button>
        <button type="button" class="btn sm ghost" data-act="closepeek">${T('Close', 'Fechar')}</button>
      </div>
    </div>`;
    dlg.showModal();
  }

  function openAccountDialog() {
    stopAll();
    const dlg = $('#peek');
    const st = window.UkeSync ? UkeSync.status() : { signedIn: false, emailOtpReady: false };
    if (!st.signedIn) {
      dlg.innerHTML = `<div class="account-dlg">
        <h3>☁️ ${T('Log in & sync devices', 'Entrar e sincronizar')}</h3>
        <p class="hint">${T('Keep every family member’s songs and progress synced between phones, tablets and computers.', 'Sincronize músicas e progresso da família entre celular, tablet e computador.')}</p>
        <form id="acc-code-form" class="acc-box">
          <h4>1. ${T('Family Code (from Christmas card)', 'Código da Família (do cartão)')}</h4>
          <div class="acc-inline">
            <input class="field" name="code" placeholder="${T('e.g. FE-UKE or DEIA-UKE', 'ex: FE-UKE ou DEIA-UKE')}" autocomplete="off" style="text-transform:uppercase" required>
            <button type="submit" class="btn sm">${T('Enter', 'Entrar')}</button>
          </div>
          <p id="acc-code-msg" class="hint"></p>
        </form>
        <form id="acc-email-form" class="acc-box">
          <h4>2. ${T('Or sign in with 6-digit email code', 'Ou entrar com código de 6 dígitos no e-mail')}</h4>
          <div class="acc-inline">
            <input class="field" type="email" name="email" placeholder="parent@email.com" required>
            <button type="submit" class="btn sm ghost">${T('Send code', 'Enviar código')}</button>
          </div>
          <div id="acc-otp-step" hidden style="margin-top:8px">
            <div class="acc-inline">
              <input class="field" name="otp" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="123456">
              <input class="field" name="familyName" placeholder="${T('Family name (if new)', 'Nome da família (se nova)')}">
              <button type="button" class="btn sm" data-act="acc-verify-otp">${T('Verify', 'Confirmar')}</button>
            </div>
          </div>
          <p id="acc-email-msg" class="hint"></p>
        </form>
        <div class="row wrap" style="margin-top:10px">
          <button type="button" class="btn sm ghost" data-act="closepeek">${T('Close', 'Fechar')}</button>
        </div>
      </div>`;
      dlg.showModal();
      return;
    }
    const fam = st.family;
    const emails = [fam.email, ...(fam.extraEmails || [])].filter(Boolean);
    dlg.innerHTML = `<div class="account-dlg">
      <h3>☁️ ${escapeHTML(fam.name)}</h3>
      <p class="hint">${T('Remembered on this device', 'Conectado neste aparelho')} · ${T('Family Code', 'Código')}: <b>${escapeHTML(fam.joinCode)}</b> · ${escapeHTML(syncBadgeText())}</p>
      <div class="row wrap" style="margin:10px 0">
        <button type="button" class="btn sm" data-act="open-picker">👥 ${T('Switch player', 'Trocar aluno')}</button>
        <button type="button" class="btn sm ghost" data-act="sync-now">🔄 ${T('Sync now', 'Sincronizar')}</button>
      </div>
      <form id="acc-link-email-form" class="acc-box">
        <h4>${T('Parent recovery email', 'E-mail dos pais (recuperação)')}</h4>
        ${emails.length ? `<p class="hint">${T('Linked:', 'Vinculado:')} ${emails.map(escapeHTML).join(', ')}</p>` : ''}
        <div class="acc-inline">
          <input class="field" type="email" name="email" placeholder="email@exemplo.com" required>
          <button type="submit" class="btn sm ghost">${T('Link email', 'Vincular')}</button>
        </div>
        <div id="acc-link-otp" class="acc-inline" hidden style="margin-top:8px">
          <input class="field" name="otp" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="123456" aria-label="${T('6-digit code', 'Código de 6 dígitos')}">
          <button type="submit" class="btn sm">${T('Confirm', 'Confirmar')}</button>
        </div>
        <p id="acc-link-msg" class="hint"></p>
      </form>
      <div class="row wrap" style="margin-top:12px">
        <button type="button" class="btn sm danger-ghost" data-act="logout">${T('Log out of this device', 'Sair deste aparelho')}</button>
        <button type="button" class="btn sm ghost" data-act="closepeek">${T('Close', 'Fechar')}</button>
      </div>
      <p class="hint" style="margin-top:6px">${T('Logging out stays safe — all family progress remains in the cloud.', 'Ao sair, todo o progresso continua salvo na nuvem.')}</p>
    </div>`;
    dlg.showModal();
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) {}
      ta.remove(); return ok;
    }
  }

  function renderNav() {
    const nav = $('#app-nav');
    if (!nav) return;
    const isKid = profile.kid;
    const cur = v2API?.isOpen()
      ? (v2API.mode() === 'jam' ? 'jam' : 'skills')
      : (activeTab === 'plan' ? 'song' : activeTab);
    const items = [
      ['song', icon('note'), T('Song', 'Música')],
      ['skills', isKid ? icon('star') : icon('bolt'), isKid ? T('Games', 'Jogos') : T('Skills', 'Maestria')],
      ['jam', icon('play'), T('Jam', 'Família')],
      ['tools', icon('drum'), T('Tools', 'Treino')],
      ['diary', icon('book'), T('Diary', 'Diário')],
    ];
    const shortPillar = (p) => ({
      hands: T('Hands & Frets', 'Mãos e Casas'),
      neck: T('Neck & Notes', 'Braço e Notas'),
      groove: T('Strum & Groove', 'Batidas e Ritmo'),
      instrumental: T('Instrumental', 'Instrumental'),
    }[p.id] || L(p.name));
    let subListHTML = '';
    if (window.V2) {
      if (!isKid) {
        const sums = V2.pillarSummary(S.v2 || {});
        subListHTML = `<div class="nav-sublist" role="group" aria-label="${T('Skill pillars', 'Pilares de maestria')}">${sums.map((p) => {
          const isCur = cur === 'skills' && !v2API?.isOpen() && activePillar === p.id;
          return `<button type="button" class="nav-pill-item${isCur ? ' on' : ''}" data-act="nav-pillar" data-pillar="${p.id}" aria-current="${isCur ? 'page' : 'false'}">
            <span class="nav-pi-em" aria-hidden="true">${p.emoji}</span>
            <span class="nav-pi-nm">${shortPillar(p)}</span>
            <span class="nav-pi-lvl${p.done > 0 ? ' has' : ''}">${p.done}/${p.total}</span>
          </button>`;
        }).join('')}</div>`;
      }
    }
    nav.innerHTML = `<a class="nav-brand" href="${profile.url(profile.id)}"><img src="icons/icon.svg" alt="" width="28" height="28"><span>Ukulele Master</span></a>
      <div class="nav-items">${items.map(([k, ic, lbl]) => `
        <button type="button" class="nav-btn${cur === k && !(k === 'skills' && activePillar) ? ' on' : ''}" data-act="nav" data-tab="${k}" aria-current="${cur === k && !(k === 'skills' && activePillar) ? 'page' : 'false'}">
          ${ic}<span>${lbl}</span>
        </button>${k === 'skills' ? subListHTML : ''}`).join('')}
      </div>
      <div class="nav-foot">
        <div class="nav-users" role="group" aria-label="${T('Switch learner', 'Trocar aluno')}">
          <button type="button" class="nav-user on" data-act="open-picker" data-profile="${profile.id}" aria-haspopup="dialog">
            ${profile.avatarHTML(profile, 40)}
            <span class="nav-u-txt"><b>${escapeHTML(profile.name)}</b><small>${T('Change or add learner', 'Trocar ou adicionar aluno')}</small></span>
            ${icon('down')}
          </button>
        </div>
        <button type="button" class="nav-sub${activeTab === 'plan' ? ' on' : ''}" data-act="nav" data-tab="plan">${icon('target')}<span>${T('Song Plan & Grooves', 'Plano e Batidas')}</span></button>
      </div>`;
  }

  function goTab(tab, pillar) {
    const next = ['song', 'plan', 'skills', 'jam', 'tools', 'diary'].includes(tab) ? tab : 'song';
    stopAll();
    if (next === 'jam' && v2API) {
      activeTab = 'jam';
      activePillar = null;
      v2API.openJam();
      return;
    }
    if (v2API && v2API.isOpen()) v2API.clear();
    activeTab = next;
    activePillar = next === 'skills' ? (pillar || null) : null;
    render();
    const viewEl = $('#view');
    if (viewEl) viewEl.scrollTop = 0;
  }

  // ───────── Main responsive render (no hidden modal drawer!)
  function render() {
    const sel = $('#profile');
    sel.innerHTML = profile.list().map((x) => `<option value="${x.id}">${escapeHTML(x.name)}</option>`).join('')
      + `<option value="__add">＋ ${T('Add learner', 'Novo aluno')}</option>`;
    sel.value = profile.id;
    renderPickerBtn();
    $('#profile').setAttribute('aria-label', T('Learner', 'Aluno'));
    $('#top-brand').href = profile.url(profile.id);
    const hasGoal = Boolean(S.onboarded && S.goal);
    UI.wake(hasGoal);
    $('#lang').textContent = S.lang === 'pt' ? 'EN' : 'PT';
    $('#lang').hidden = Boolean(S.ptOnly);
    window.UkeSolfege?.set(Boolean(S.ptOnly));
    const meta = hasGoal ? goalAPI.headerMeta() : null;
    $('#top-brand').hidden = hasGoal;
    $('#top-song').hidden = !hasGoal;
    const home = $('#top-home');
    home.hidden = !hasGoal;
    home.dataset.tab = profile.kid ? 'skills' : 'plan';
    home.innerHTML = icon('home') + T('Home', 'Início');
    $('#top-tune').hidden = !(meta && meta.showTuneBtn);
    const nav = $('#app-nav');
    if (nav) nav.hidden = !hasGoal;
    document.body.classList.toggle('has-nav', hasGoal);
    if (hasGoal) renderNav();
    if (meta) {
      $('#top-song-title').textContent = meta.title;
      $('#top-song-days').textContent = meta.days;
    }

    const el = $('#view');
    const isScrollPage = hasGoal && !v2API?.isOpen() && ['plan', 'skills', 'tools', 'diary'].includes(activeTab);
    el.classList.toggle('page-scroll', isScrollPage);
    if (!S.lang) {
      el.innerHTML = onboardingLang();
    } else if (!hasGoal) {
      activeTab = 'song';
      if (v2API?.isOpen()) v2API.clear();
      el.innerHTML = goalAPI.view();
    } else if (v2API?.isOpen()) {
      el.innerHTML = v2API.view();
    } else if (activeTab === 'plan') {
      el.innerHTML = `<section class="page-wrap"><div class="page-head"><button type="button" class="link-btn" data-act="nav" data-tab="song">← ${T('Back to lesson', 'Voltar à aula')}</button><span class="eyebrow" style="margin:0">${T('Song Plan & Grooves', 'Plano e Batidas')}</span></div>${goalAPI.planSheet()}</section>`;
    } else if (activeTab === 'skills' && v2API) {
      el.innerHTML = `<section class="page-wrap">${v2API.skillsSheet(activePillar)}</section>`;
    } else if (activeTab === 'tools') {
      el.innerHTML = `<section class="page-wrap tools-grid-wrap">${toolsSheet()}</section>`;
    } else if (activeTab === 'diary') {
      el.innerHTML = `<section class="page-wrap">${diarySheet()}</section>`;
      loadRecs();
    } else {
      el.innerHTML = goalAPI.view();
    }
  }

  function onboardingLang() {
    return `<section class="onb">
      <div class="g-welcome" aria-hidden="true"><img class="logo" src="icons/icon.svg" alt=""></div>
      <h1>Ukulele Master</h1>
      <p class="lead">Choose your language · Escolha o idioma</p>
      <div class="col">
        <button type="button" class="btn big" data-act="lang" data-l="en">English</button>
        <button type="button" class="btn big sea" data-act="lang" data-l="pt">Português</button>
        <button type="button" class="btn big ghost" data-act="open-account">🎄 Código da Família · Family Code</button>
      </div>
    </section>`;
  }

  // Kept as an alias so shortcuts & tests cleanly route to the full-page tabs.
  function openSheet(tab) {
    goTab(tab === 'song' ? 'plan' : tab);
  }
  function renderSheet() {
    render();
  }

  function cgReadout(a, b) {
    if (!cg) return T(`Press Start, then switch between ${CHORDS[a].sym} and ${CHORDS[b].sym} — the mic counts automatically.`, `Toque em Começar e alterne entre ${CHORDS[a].sym} e ${CHORDS[b].sym} — o mic conta sozinho.`);
    if (cg.manual) return T('Tap +1 after each clean change (manual mode).', 'Toque em +1 a cada troca limpa (modo manual).');
    if (!cg.check?.last) return T(`Listening… play ${CHORDS[a].sym} or ${CHORDS[b].sym} to start`, `Ouvindo… toque ${CHORDS[a].sym} ou ${CHORDS[b].sym} para começar`);
    return T(`Heard ${CHORDS[cg.check.last].sym} ✓ · now play ${CHORDS[cg.check.next].sym}`, `Ouvi ${CHORDS[cg.check.last].sym} ✓ · agora toque ${CHORDS[cg.check.next].sym}`);
  }

  function toolsSheet() {
    const sel = V.chord || 'G';
    const known = Object.keys(CHORDS);
    const a = V.cgA || 'C', b = V.cgB || 'G', rec = (S.changes || {})[[a, b].sort().join(':')];
    const opts = (cur) => known.filter((id) => id !== 'Chi').map((id) => `<option value="${id}"${id === cur ? ' selected' : ''}>${CHORDS[id].label}</option>`).join('');
    const cgOn = Boolean(cg);
    const cgLast = cg?.check?.last || null, cgNext = cg?.check?.next || null;
    return `<article class="card compact-card">
        <h3>${icon('mic')} ${T('Tuner', 'Afinador')}</h3>
        <div id="live">${tunerHTML(makeCheck({ k: 'tune' }))}</div>
        ${levelBar('lvl')}
        <p style="margin-top:10px"><button type="button" class="btn sea sm" data-act="tuner" id="tunerb">${icon('mic')} ${T('Start tuner', 'Ligar afinador')}</button></p>
      </article>
      <article class="card compact-card">
        <h3>${icon('drum')} ${T('Metronome', 'Metrônomo')}</h3>
        <div class="tools"><i class="beat" id="beat"></i>
          <button type="button" class="pbtn play" data-act="metro" id="metro" data-full="1">${icon('play')} ${T('Start', 'Ligar')}</button>
          <span class="bpm"><button type="button" data-act="bpm" data-d="-5" aria-label="${T('Slower', 'Mais lento')}">−</button><b><span id="bpm">${bpm}</span><small>BPM</small></b><button type="button" data-act="bpm" data-d="5" aria-label="${T('Faster', 'Mais rápido')}">+</button></span>
        </div>
      </article>
      <article class="card compact-card">
        <h3>${icon('swap')} ${T('One-minute changes', 'Trocas em um minuto')}</h3>
        <p class="hint">${T('Keep both hands on the ukulele — the microphone hears each clean switch and counts for 60 s.', 'Fique com as duas mãos no ukulele — o microfone ouve cada troca limpa e conta por 60 s.')}</p>
        <div class="cg-pick"><select id="cgA"${cgOn ? ' disabled' : ''} aria-label="${T('First chord', 'Primeiro acorde')}">${opts(a)}</select><span>${icon('swap')}</span><select id="cgB"${cgOn ? ' disabled' : ''} aria-label="${T('Second chord', 'Segundo acorde')}">${opts(b)}</select></div>
        <div class="mini-row">${[a, b].map((c) => `<button type="button" class="mini${cgLast === c ? ' heard' : cgNext === c ? ' target' : ''}" data-cg-chord="${c}" data-act="peek" data-id="${c}" aria-label="${CHORDS[c].label}">${DG.chordChart(CHORDS[c])}<span>${CHORDS[c].label}</span></button>`).join('')}</div>
        <div class="chg-board${cgOn ? ' run' : ''}" id="cgboard">
          <span class="left" id="cgleft">${cg ? cg.left : 60} s</span>
          <b id="cgn">${cg ? cg.n : 0}</b>
          <small id="cglbl">${cgReadout(a, b)}</small>
        </div>
        ${!(cg && cg.manual) ? `<div class="lvl-wrap${cgOn ? ' on' : ''}">${levelBar('cglvl')}</div>` : ''}
        <div class="cg-actions">
          ${cg && cg.manual
            ? `<button type="button" class="btn big" data-act="cgmanualtap">${T('+1 Clean switch', '+1 Troca limpa')}</button>`
            : `<button type="button" class="btn big${cgOn ? ' listening' : ''}" data-act="cgstart" id="cgstart">
                ${cgOn ? `${icon('stop')} ${T('Finish & save', 'Encerrar e salvar')}` : `${icon('mic')} ${T('Start listening (60 s)', 'Começar a ouvir (60 s)')}`}
              </button>`}
          ${!cgOn ? `<button type="button" class="link-btn" data-act="cgmanual">${T('No mic? Count manually', 'Sem mic? Contar na mão')}</button>` : ''}
        </div>
        <p class="hint" id="cgmsg" style="margin-top:6px">${rec ? `${T('Best', 'Recorde')}: <b>${rec.best}</b>${rec.evidence === 'mic' ? ' 🎤' : ''} · ${T('Last', 'Última')}: ${rec.last} (${niceDate(rec.on)})` : T('No record yet for this pair.', 'Ainda sem recorde para este par.')}</p>
      </article>
      <h4 class="sub">${T('Chord library', 'Biblioteca de acordes')}</h4>
      <div class="chips">${known.map((id) => `<button type="button" class="chip${id === sel ? ' on' : ''}" data-act="pick" data-id="${id}">${CHORDS[id].sym}${CHORDS[id].tag ? '↑' : ''}</button>`).join('')}</div>
      ${chordCard(sel)}
      <p class="legend">${FINGERS()}</p>`;
  }

  function diarySheet() {
    const history = S.goal?.history || [];
    const archived = S.previousJourneys || [];
    const steps = S.goal ? SongGoal.songSteps(S.goal) : [];
    const rows = history.slice().reverse().map((h) => {
      const title = h.id === 'tuning' ? T('Tune GCEA', 'Afinar GCEA') : L(steps.find((s) => s.id === h.id)) || h.title;
      const res = h.result === 'tuned' ? T('Tuned', 'Afinado') : T(({ easy: 'Clear', ok: 'Needs work', hard: 'Still hard' })[h.result] || h.result, ({ easy: 'Limpo', ok: 'Quase lá', hard: 'Difícil' })[h.result] || h.result);
      const ev = h.evidence === 'mic' ? T('Mic', 'Mic') : T('Self', 'Auto');
      return `<li><span>${niceDate(h.date)}</span><b>${escapeHTML(title)}</b><span>${escapeHTML(res)}</span><span class="ev${h.evidence === 'mic' ? ' mic' : ''}">${ev}</span></li>`;
    }).join('');
    return `<article class="card compact-card">
        <h3>${T('Song check-ins', 'Retornos da música')}</h3>
        <ul class="log">${rows || `<li>${T('No check-ins yet.', 'Ainda sem retornos.')}</li>`}</ul>
      </article>
      <article class="card compact-card">
        <h3>${T('Recordings from this journey', 'Gravações desta jornada')}</h3>
        <div id="recs"><p class="hint">…</p></div>
      </article>
      ${archived.length ? `<details class="card compact-card"><summary>${T('Previous journeys', 'Jornadas anteriores')} (${archived.length})</summary>
        <p class="hint">${T('Old progress is preserved on this device and included in your backup.', 'O progresso antigo fica guardado neste aparelho e na cópia.')}</p>
        ${archived.slice().reverse().map((a) => `<details><summary>${escapeHTML(a.goal?.title || T('Original lessons', 'Aulas originais'))} · ${escapeHTML(a.archivedAt.slice(0, 10))}</summary><ol>${(a.goal?.history || a.log || []).slice(-20).reverse().map((h) => `<li>${escapeHTML(h.date || h.d)} · ${escapeHTML(h.title || h.id)} · ${escapeHTML(h.evidence || h.level || 'self')}</li>`).join('') || `<li>${T('No entries', 'Sem registros')}</li>`}</ol></details>`).join('')}
        <div id="old-recs"></div></details>` : ''}
      <article class="card compact-card account-card">
        <div class="row between" style="align-items:center">
          <div>
            <h3>☁️ ${profile.family ? escapeHTML(profile.family.name) : T('Cloud Sync & Login', 'Conta e Sincronização')}</h3>
            <p class="hint">${escapeHTML(syncBadgeText())}${profile.family ? ` · ${T('Code', 'Código')}: <b>${escapeHTML(profile.family.joinCode)}</b>` : ''}</p>
          </div>
          <div class="row wrap">
            <button type="button" class="btn sm ghost" data-act="open-picker">${T('Switch player', 'Trocar aluno')}</button>
            ${profile.signedIn
              ? `<button type="button" class="btn sm ghost" data-act="sync-now">🔄 ${T('Sync', 'Sincronizar')}</button><button type="button" class="btn sm ghost" data-act="open-account">${T('Account', 'Conta')}</button>`
              : `<button type="button" class="btn sm" data-act="open-account">${T('Log in', 'Entrar')}</button>`}
          </div>
        </div>
      </article>
      <article class="card compact-card">
        <h3>${profile.name} · ${T('Back up & report', 'Cópia e relatório')}</h3>
        <p class="hint">${T('Progress and backups belong to the selected learner and stay in this browser. Export each learner’s backup to keep it or move devices.', 'O progresso e as cópias pertencem ao aluno selecionado e ficam neste navegador. Exporte a cópia de cada aluno para guardar ou trocar de aparelho.')}</p>
        <div class="row wrap">
          <button type="button" class="btn sm ghost" data-act="export">${icon('download')} ${T('Export backup', 'Exportar cópia')}</button>
          <label class="btn sm ghost">${T('Import backup', 'Importar cópia')}<input type="file" id="imp" accept="application/json" hidden></label>
          <button type="button" class="btn sm ghost" data-act="report">${T('Copy report', 'Copiar relatório')}</button>
          <button type="button" class="btn sm ghost" data-act="invite">${T(`Copy ${escapeHTML(profile.name)}’s link`, `Copiar link de ${escapeHTML(profile.name)}`)}</button>
        </div>
        <div id="shmsg"></div>
      </article>
      ${/Macintosh/.test(navigator.userAgent) && window.UkeTransfer && !UkeTransfer.inMacApp() ? `<article class="card compact-card" id="mac-move">
        <h3>${T('Move to the Mac app', 'Mudar para o app do Mac')}</h3>
        <p class="hint">${T('The Mac app stays on one desktop. This sends every learner’s progress to it in one step. Voice recordings stay here.', 'O app do Mac fica em uma só mesa. Isto envia o progresso de todos os alunos de uma vez. As gravações de voz ficam aqui.')}</p>
        <button type="button" class="btn sm" data-act="movemac">${T('Move my progress to the Mac app', 'Levar meu progresso para o app do Mac')}</button>
      </article>` : ''}
      <article class="card compact-card">
        <h3>${T('Appearance & app', 'Aparência e app')}</h3>
        <div class="seg3">${[['auto', T('Auto', 'Auto')], ['light', T('Light', 'Claro')], ['dark', T('Dark', 'Escuro')]].map(([k, l]) => `<button type="button" data-act="theme" data-t="${k}" class="${S.theme === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        ${window.PWA ? PWA.card(T) : ''}
        <p class="hint" style="margin-top:8px">Ukulele Master ${VERSION}</p>
      </article>`;
  }

  async function loadRecs() {
    let recs = [], old = [];
    try {
      const all = (await RecStore.all()).sort((a, b) => b.id - a.id);
      recs = all.filter((r) => r.id >= (S.journeyStartedAt || 0));
      old = all.filter((r) => r.id < (S.journeyStartedAt || 0));
    } catch (e) {}
    const el = $('#recs');
    if (!el) return;
    el.innerHTML = recs.length
      ? recs.map((r) => `<div class="rec"><div><b>${escapeHTML(L(r.title) || r.dose)}</b><small>${niceDate(r.d)}</small></div><audio controls preload="none" src="${URL.createObjectURL(r.blob)}"></audio></div>`).join('')
      : `<p class="hint">${T('Microphone-verified recordings appear here.', 'Gravações verificadas pelo microfone aparecem aqui.')}</p>`;
    const oldEl = $('#old-recs');
    if (oldEl && old.length) {
      oldEl.innerHTML = `<h4>${T('Earlier recordings', 'Gravações anteriores')}</h4>` + old.map((r) => `<div class="rec"><div><b>${escapeHTML(L(r.title) || r.dose)}</b><small>${niceDate(r.d)}</small></div><audio controls preload="none" src="${URL.createObjectURL(r.blob)}"></audio></div>`).join('');
    }
  }

  async function cgStart() {
    if (cg) { await cgEnd(); return; }
    Player.stop();
    if (Mic.on) { await Mic.stop(); chk = null; }
    const a = V.cgA || 'C', b = V.cgB || 'G';
    const check = makeCheck({ k: 'changes', pair: [a, b] });
    cg = { n: 0, left: 60, a, b, manual: false, check, int: null };
    renderSheet();
    let prevCount = 0;
    try {
      await Mic.start((fr) => {
        if (!cg?.check) return;
        cg.check.feed(fr);
        showLevel(fr, 'cglvl');
        if (cg.check.count !== prevCount) {
          prevCount = cg.check.count;
          cg.n = prevCount;
          UI.buzz(10);
          const cnt = $('#cgn');
          if (cnt) { cnt.textContent = prevCount; cnt.classList.remove('pop-num'); void cnt.offsetWidth; cnt.classList.add('pop-num'); }
        }
        const lbl = $('#cglbl');
        if (lbl) lbl.textContent = cgReadout(a, b);
        $$('[data-cg-chord]').forEach((el) => {
          el.classList.toggle('heard', cg.check.last === el.dataset.cgChord);
          el.classList.toggle('target', cg.check.next === el.dataset.cgChord);
        });
      }, false);
      cg.int = setInterval(() => {
        if (!cg) return;
        cg.left--;
        const l = $('#cgleft'); if (!l) { clearInterval(cg.int); cg = null; return; }
        l.textContent = cg.left + ' s';
        if (cg.left <= 0) cgEnd();
      }, 1000);
    } catch {
      cg = null;
      render();
      const msg = $('#cgmsg');
      if (msg) msg.textContent = T('Microphone blocked. Allow mic access or use "Count manually".', 'Microfone bloqueado. Permita o microfone ou use "Contar na mão".');
    }
  }

  function cgManualStart() {
    stopTools();
    const a = V.cgA || 'C', b = V.cgB || 'G';
    cg = { n: 0, left: 60, a, b, manual: true, check: null, int: null };
    render();
    cg.int = setInterval(() => {
      if (!cg) return;
      cg.left--;
      const l = $('#cgleft'); if (!l) { clearInterval(cg.int); cg = null; return; }
      l.textContent = cg.left + ' s';
      if (cg.left <= 0) cgEnd();
    }, 1000);
  }

  function cgManualTap() {
    if (!cg?.manual) return;
    UI.buzz(8);
    cg.n++;
    const cnt = $('#cgn');
    if (cnt) cnt.textContent = cg.n;
  }

  async function cgEnd() {
    if (!cg) return;
    if (cg.int) clearInterval(cg.int);
    if (cg.check) cg.check.flush();
    const n = cg.check ? cg.check.count : cg.n;
    const evidence = cg.manual ? 'self' : 'mic';
    const { a, b } = cg, key = [a, b].sort().join(':'), old = (S.changes || {})[key];
    cg = null;
    if (Mic.on) await Mic.stop();
    const best = Math.max(n, old ? old.best : 0), isBest = n > 0 && (!old || n > old.best);
    if (n > 0) {
      S.changes ||= {};
      S.changes[key] = { best, last: n, on: today(), evidence };
      save();
    }
    Snd.click(0, true); UI.buzz([30, 60, 30]);
    if (isBest) UI.confetti();
    renderSheet();
    toast(n
      ? (isBest ? T(`New record: ${n} changes!`, `Novo recorde: ${n} trocas!`) : T(`${n} changes. Best: ${best}.`, `${n} trocas. Recorde: ${best}.`))
      : T('No changes heard.', 'Nenhuma troca ouvida.'));
  }

  function syncMetro(on) {
    const m = $('#metro');
    if (m) {
      m.classList.toggle('on', on);
      m.innerHTML = on ? `${icon('stop')} ${T('Stop', 'Parar')}` : `${icon('play')} ${T('Start', 'Ligar')}`;
    }
    if (!on) { const b = $('#beat'); if (b) b.classList.remove('tick'); }
  }

  // ───────── Actions
  const A = {
    lang(b) { setLang(b.dataset.l); render(); },
    nav(b) { goTab(b.dataset.tab || 'song'); },
    'nav-pillar'(b) { goTab('skills', b.dataset.pillar || null); },
    'add-learner'() { addLearnerDialog(); },
    'set-session'(b) {
      const m = Number(b.dataset.min) || 0;
      S.sessionMin = [1, 3, 5, 10].includes(m) ? m : 0;
      sessionStart = null; delete S.sessionDone; save(); sessionBar();
      if (window.UkeLog) UkeLog.log('session', { action: 'set', minutes: S.sessionMin });
      render();
      toast(S.sessionMin ? T(`Sessions stop after ${S.sessionMin} min.`, `As sessões param depois de ${S.sessionMin} min.`) : T('No session limit.', 'Sem limite de sessão.'));
    },
    'session-done'() {
      if (window.UkeLog) UkeLog.log('session', { action: 'offscreen-done', minutes: S.sessionMin });
      const box = $('#session-end .se-body');
      if (box) box.innerHTML = `<p class="se-big" aria-hidden="true">👋</p><h2>${T('See you tomorrow!', 'Até amanhã!')}</h2>`;
    },
    feedback() {
      stopAll();
      stopFbRec(false);
      const dlg = $('#peek');
      dlg.innerHTML = `<form id="feedback-form" class="learner-add">
          <h3>${T('How is it going?', 'Como está indo?')}</h3>
          <p class="hint">${T(`Goes straight to Edu, with ${escapeHTML(profile.name)}’s name and this screen.`, `Vai direto para o Edu, com o nome de ${escapeHTML(profile.name)} e esta tela.`)}</p>
          <div class="fb-thumbs" role="radiogroup" aria-label="${T('Rating', 'Nota')}">
            <label class="fb-thumb"><input type="radio" name="mood" value="up" required><span aria-hidden="true">👍</span><b>${T('Good', 'Bom')}</b></label>
            <label class="fb-thumb"><input type="radio" name="mood" value="down"><span aria-hidden="true">👎</span><b>${T('Problem', 'Problema')}</b></label>
          </div>
          <label class="fld"><span>${T('Anything to add? (optional)', 'Quer contar mais? (opcional)')}</span><textarea class="field" name="note" rows="2" maxlength="280"></textarea></label>
          <div class="fb-voice">
            <div class="fb-voice-row">
              <button type="button" class="btn sm ghost" id="fb-rec-btn" data-act="fb-rec">🎙️ ${T('Record voice note (up to 30s)', 'Gravar áudio (até 30s)')}</button>
              <span class="fb-rec-time" id="fb-rec-time"></span>
            </div>
            <p id="fb-status" role="alert" class="hint"></p>
            <div id="fb-voice-preview" class="fb-voice-preview" hidden></div>
          </div>
          <div class="row wrap">
            <button type="submit" class="btn big">${T('Send', 'Enviar')}</button>
            <button type="button" class="btn big ghost" data-act="closepeek">${T('Cancel', 'Cancelar')}</button>
          </div>
        </form>`;
      dlg.showModal();
    },
    async 'fb-rec'() {
      const btn = $('#fb-rec-btn'), tm = $('#fb-rec-time'), prev = $('#fb-voice-preview');
      if (fbRec && fbRec.state === 'recording') {
        stopFbRec(true);
        if (btn) { btn.classList.remove('listening'); btn.textContent = '🎙️ ' + T('Re-record voice note', 'Regravar áudio'); }
        return;
      }
      stopFbRec(false);
      if (prev) { prev.hidden = true; prev.innerHTML = ''; }
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        if (tm) tm.textContent = T('Voice note unsupported here.', 'Gravação indisponível aqui.');
        return;
      }
      const take = fbTake;
      const send = $('#feedback-form button[type="submit"]');
      let stream;
      const failed = () => {
        if (take !== fbTake) return;
        stopFbRec(false);
        window.Snd?.setSession?.('playback');
        send.disabled = btn.disabled = false;
        btn.classList.remove('listening');
        btn.textContent = T('Record again', 'Gravar novamente');
        tm.textContent = T('No audio. Try again or type a note.', 'Sem áudio. Tente de novo ou escreva.');
      };
      try {
        send.disabled = btn.disabled = true;
        window.Snd?.setSession?.('play-and-record');
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (take !== fbTake) { stream.getTracks().forEach(t => t.stop()); window.Snd?.setSession?.('playback'); return; }
        btn.disabled = false;
        const pickMime = () => {
          if (typeof MediaRecorder.isTypeSupported !== 'function') return '';
          const list = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4;codecs=mp4a.40.2'];
          return list.find((m) => { try { return MediaRecorder.isTypeSupported(m); } catch { return false; } }) || '';
        };
        const picked = pickMime();
        const fbChunks = [];
        let mr;
        try {
          mr = picked ? new MediaRecorder(stream, { mimeType: picked, audioBitsPerSecond: 32000 }) : new MediaRecorder(stream);
        } catch {
          mr = picked ? new MediaRecorder(stream, { mimeType: picked }) : new MediaRecorder(stream);
        }
        fbRec = mr;
        const started = Date.now();
        if (btn) { btn.classList.add('listening'); btn.textContent = '⏹ ' + T('Stop recording', 'Parar gravação'); }
        if (tm) tm.textContent = '0:00 / 0:30';
        fbTimer = setInterval(() => {
          const sec = Math.floor((Date.now() - started) / 1000);
          if (tm) tm.textContent = `0:${String(Math.min(30, sec)).padStart(2, '0')} / 0:30`;
          if (sec >= 30) {
            stopFbRec(true);
            if (btn) { btn.classList.remove('listening'); btn.textContent = '🎙️ ' + T('Re-record voice note', 'Regravar áudio'); }
          }
        }, 250);
        mr.ondataavailable = (ev) => { if (ev.data && ev.data.size) fbChunks.push(ev.data); };
        mr.onerror = failed;
        mr.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          window.Snd?.setSession?.('playback');
          if (take !== fbTake) return;
          if (fbTimer) { clearInterval(fbTimer); fbTimer = null; }
          btn.disabled = true;
          let cleanMime = String(fbChunks[0]?.type || mr.mimeType || picked || 'audio/mp4').split(';')[0].trim().toLowerCase() || 'audio/mp4';
          if (cleanMime === 'video/mp4') cleanMime = 'audio/mp4';
          const blob = new Blob(fbChunks, { type: cleanMime });
          const secs = Math.max(1, Math.min(30, Math.round((Date.now() - started) / 1000)));
          const reader = new FileReader();
          if (!blob.size) return failed();
          reader.onerror = failed;
          reader.onload = () => {
            if (take !== fbTake) return;
            send.disabled = btn.disabled = false;
            const url = URL.createObjectURL(blob);
            fbAudio = { base64: String(reader.result || ''), mime: cleanMime, durationSec: secs, url };
            if (tm) tm.textContent = `${secs}s`;
            if (prev) {
              prev.hidden = false;
              prev.innerHTML = `<audio controls src="${url}"></audio><button type="button" class="link-btn" data-act="fb-rec-clear">🗑️ ${T('Remove', 'Apagar')}</button>`;
            }
          };
          reader.readAsDataURL(blob);
        };
        mr.start();
      } catch {
        stream?.getTracks().forEach(t => t.stop());
        failed();
      }
    },
    'fb-rec-clear'() {
      stopFbRec(false);
      const prev = $('#fb-voice-preview'), tm = $('#fb-rec-time'), btn = $('#fb-rec-btn');
      if (prev) { prev.hidden = true; prev.innerHTML = ''; }
      if (tm) tm.textContent = '';
      if (btn) { btn.classList.remove('listening'); btn.textContent = '🎙️ ' + T('Record voice note (up to 30s)', 'Gravar áudio (até 30s)'); }
    },
    'sticker-step'(b) {
      // Opened from the picker: go back to the picker when the guide closes.
      const fromPicker = !!b.closest('.picker-dlg');
      openStickerSetup(Number(b.dataset.step) || 0, fromPicker ? true : undefined);
    },
    'sticker-done'() {
      try { localStorage.setItem(STICKER_FLAG, 'done'); } catch { /* ignore */ }
      $('#peek').close();
    },
    'open-picker': () => openPickerDialog(),
    'open-account': () => openAccountDialog(),
    'pick-learner'(b) {
      const next = b.dataset.profile;
      if (!next) return;
      profile.remember?.(next);
      stopAll();
      $('#peek').close();
      if (next === profile.id) return;
      location.assign(profile.url(next));
    },
    async 'sync-now'() {
      if (!window.UkeSync?.isSignedIn()) return;
      const res = await UkeSync.pullAll({ quiet: true });
      renderPickerBtn();
      if (activeTab === 'diary') render();
      toast(res.ok ? T('Cloud synced ✓', 'Sincronizado ✓') : T('Offline — will retry.', 'Sem conexão — tenta depois.'));
    },
    async 'acc-verify-otp'() {
      const f = $('#acc-email-form');
      if (!f) return;
      const email = f.elements.email.value.trim();
      const otp = f.elements.otp.value.trim();
      const famName = f.elements.familyName.value.trim();
      const msg = $('#acc-email-msg');
      if (!email || !otp) { if (msg) msg.textContent = T('Enter email and 6-digit code.', 'Informe e-mail e código de 6 dígitos.'); return; }
      try {
        await UkeSync.verifyEmailOtp(email, otp, famName);
        sessionStorage.setItem('uke-show-picker', '1');
        location.assign('./');
      } catch (err) {
        if (msg) msg.textContent = err.message === 'wrong_code' ? T('Wrong code — try again.', 'Código incorreto — tente de novo.') : T('Expired or invalid code.', 'Código expirado ou inválido.');
      }
    },
    async logout() {
      stopAll();
      if (window.UkeSync) await UkeSync.logout();
      $('#peek').close();
      location.assign('./');
    },
    async invite() {
      const link = profile.invite(profile.id);
      if (await copyText(link)) toast(T(`Link for ${profile.name} copied. Opening it on another phone sets up ${profile.name} there.`, `Link de ${profile.name} copiado. Abrir em outro celular prepara ${profile.name} lá.`));
      else { const el = $('#shmsg'); if (el) el.innerHTML = `<textarea rows="2" readonly>${escapeHTML(link)}</textarea>`; }
    },
    'switch-profile'(b) {
      const next = b.dataset.profile;
      if (!next || next === profile.id) return;
      profile.remember?.(next);
      stopAll();
      location.assign(profile.url(next));
    },
    sheet(b) { goTab(b.dataset.tab === 'song' ? 'plan' : (b.dataset.tab || 'plan')); },
    sheettab(b) { goTab(b.dataset.tab === 'song' ? 'plan' : (b.dataset.tab || 'plan')); },
    closesheet() { goTab('song'); },
    hear(b) {
      if (goalAPI.muteMic) goalAPI.muteMic(3600);
      const card = b.closest('.card, .goal-diagram'), delays = Snd.chord(b.dataset.id);
      delays.forEach((ms, i) => setTimeout(() => { const p = $(`[data-pill="${i}"]`, card); if (p) { p.classList.add('ping'); setTimeout(() => p.classList.remove('ping'), 450); } }, ms));
    },
    peek(b) {
      const dlg = $('#peek');
      dlg.innerHTML = chordCard(b.dataset.id) + `<p class="legend">${FINGERS()}</p><button type="button" class="btn big ghost" data-act="closepeek">${T('Close', 'Fechar')}</button>`;
      dlg.showModal();
    },
    closepeek() { $('#peek').close(); },
    metro() {
      if (Player.on) { Player.stop(); syncMetro(false); return; }
      Player.start({ pat: 'D.D.D.D.', seq: null }, bpm, {
        click: true,
        sound: false,
        onSlot: (s) => {
          const beat = $('#beat');
          if (beat && s % 2 === 0) { beat.classList.add('tick'); setTimeout(() => beat.classList.remove('tick'), 110); }
        },
      });
      syncMetro(true);
    },
    bpm(b) {
      bpm = Math.max(40, Math.min(140, bpm + +b.dataset.d));
      const el = $('#bpm'); if (el) el.textContent = bpm;
      if (Player.on) { Player.stop(); syncMetro(false); }
    },
    pick(b) { V.chord = b.dataset.id; stopTools(); render(); },
    cgstart: cgStart,
    cgmanual: cgManualStart,
    cgmanualtap: cgManualTap,
    async tuner() {
      const b = $('#tunerb');
      const lab = (on) => (on ? `${icon('stop')} ${T('Stop', 'Parar')}` : `${icon('mic')} ${T('Start tuner', 'Ligar afinador')}`);
      if (Mic.on) { await Mic.stop(); chk = null; if (b) b.innerHTML = lab(false); return; }
      chk = makeCheck({ k: 'tune' });
      try {
        await Mic.start((fr) => {
          if (!chk) return;
          chk.feed(fr); showLevel(fr); chk.done = false;
          if (++frameN % 3 === 0) { const l = $('#live'); if (l) l.innerHTML = tunerHTML(chk); }
        }, false);
        if (b) b.innerHTML = lab(true);
      } catch (e) {
        chk = null;
        toast(T('The microphone is blocked. Allow it in the browser settings.', 'O microfone está bloqueado. Permita nas configurações do navegador.'));
      }
    },
    theme(b) { S.theme = b.dataset.t; UI.theme(S.theme); save(); render(); },
    install() { if (window.PWA) PWA.install(T); },
    dismissinstall() { if (window.PWA) PWA.dismiss(); render(); },
    async report() {
      const errs = window.UkeLog ? UkeLog.all().filter((x) => x.ev === 'error') : [];
      const txt = `Ukulele Master — ${profile.name} — ${T('progress report', 'relatório de progresso')} (${today()})\n\n${goalAPI.report()}${errs.length ? `\n\n${T('App errors on this device', 'Erros do app neste aparelho')}: ${errs.length} (${T('latest', 'último')}: ${errs[errs.length - 1].d?.message || ''})` : ''}`;
      try { await navigator.clipboard.writeText(txt); toast(T('Report copied.', 'Relatório copiado.')); }
      catch (e) { const el = $('#shmsg'); if (el) el.innerHTML = `<textarea rows="6" readonly>${escapeHTML(txt)}</textarea>`; }
    },
    async movemac() {
      save(true);
      const text = UkeTransfer.clip();
      let copied = false;
      try { await navigator.clipboard.writeText(text); copied = true; } catch (e) {
        const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
        try { copied = document.execCommand('copy'); } catch (e2) {}
        ta.remove();
      }
      if (!copied) { toast(T('Could not copy your progress. Use Export backup instead.', 'Não consegui copiar seu progresso. Use Exportar cópia.')); return; }
      location.href = 'ukulelemaster://import';
      toast(T('Progress copied. Now open Ukulele Master from Applications or the Dock: it picks it up by itself.', 'Progresso copiado. Agora abra o Ukulele Master pelos Aplicativos ou pelo Dock: ele pega o progresso sozinho.'), { label: 'OK', run() {}, sticky: true });
    },
    export() {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...S, learnerProfile: profile.id, eventLog: window.UkeLog ? UkeLog.all() : [] })], { type: 'application/json' }));
      a.download = `ukulele-master-${profile.id}-${today()}.json`;
      a.click();
    },
  };

  document.addEventListener('click', (e) => {
    const peek = $('#peek');
    if (e.target === peek) { A.closepeek(); return; }
    const vb = e.target.closest('[data-v2-act]');
    if (vb && v2API) { v2API.action(vb); return; }
    const gb = e.target.closest('[data-goal-act]');
    if (gb) { goalAPI.action(gb); return; }
    const b = e.target.closest('[data-act]');
    if (b && A[b.dataset.act]) A[b.dataset.act](b);
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('.ap-node')) {
      e.preventDefault();
      e.target.closest('.ap-node').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'song-search') goalAPI.searchInput(e.target); });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'jam-song' && v2API) { v2API.changeJamSong(e.target.value); return; }
    if (e.target.id === 'profile') {
      if (e.target.value === '__add') { e.target.value = profile.id; addLearnerDialog(); return; }
      if (e.target.value !== profile.id) { stopAll(); location.assign(profile.url(e.target.value)); }
      return;
    }
    if (e.target.id === 'cgA' || e.target.id === 'cgB') {
      V.cgA = $('#cgA').value; V.cgB = $('#cgB').value;
      if (V.cgA === V.cgB) {
        const other = Object.keys(CHORDS).find((c) => c !== V.cgA && c !== 'Chi');
        if (e.target.id === 'cgA') V.cgB = other; else V.cgA = other;
      }
      render(); return;
    }
    if (e.target.id !== 'imp' || !e.target.files[0]) return;
    e.target.files[0].text().then((t) => {
      try {
        const o = JSON.parse(t);
        if (!o || (!o.doses && !o.goal)) throw Error('shape');
        if (o.learnerProfile && o.learnerProfile !== profile.id) {
          toast(T('Switch to the learner named in this backup before importing.', 'Troque para o aluno indicado nesta cópia antes de importar.'));
          return;
        }
        if (!confirm(T(`Replace ${profile.name}’s progress with this backup? Other learners are unaffected.`, `Substituir o progresso de ${profile.name} por esta cópia? Os outros alunos não serão afetados.`))) return;
        stopAll();
        delete o.eventLog;
        S = Object.assign(S, o); migrateJourney(); save(); setLang(S.lang || 'en'); UI.theme(S.theme); render();
        toast(T('Backup imported.', 'Cópia importada.'));
      } catch (err) { toast(T('That file is not a backup.', 'Esse arquivo não é uma cópia.')); }
    });
  });
  document.addEventListener('submit', async (e) => {
    if (e.target.id === 'goal-setup') { e.preventDefault(); goalAPI.submit(e.target); }
    if (e.target.id === 'goal-edit') { e.preventDefault(); goalAPI.edit(e.target); }
    if (e.target.id === 'learner-add') { e.preventDefault(); submitLearner(e.target); }
    if (e.target.id === 'acc-code-form') {
      e.preventDefault();
      const code = e.target.elements.code.value.trim();
      const msg = $('#acc-code-msg');
      try {
        await UkeSync.loginWithCode(code);
        sessionStorage.setItem('uke-show-picker', '1');
        location.assign('./');
      } catch (err) {
        if (msg) msg.textContent = err && err.status === 429
          ? T('Too many tries. Wait 15 minutes, or scan the QR code on the card.', 'Muitas tentativas. Espere 15 minutos ou leia o QR code do cartão.')
          : T('Family code not found. Check FE-UKE, DEIA-UKE or EDU-UKE.', 'Código não encontrado. Confira FE-UKE, DEIA-UKE ou EDU-UKE.');
      }
      return;
    }
    if (e.target.id === 'acc-email-form') {
      e.preventDefault();
      const email = e.target.elements.email.value.trim();
      const msg = $('#acc-email-msg');
      try {
        await UkeSync.requestEmailOtp(email);
        const step = $('#acc-otp-step');
        if (step) step.hidden = false;
        if (msg) msg.textContent = T('Code sent! Check your inbox.', 'Código enviado! Confira seu e-mail.');
      } catch (err) {
        if (msg) msg.textContent = err.message === 'email_not_configured'
          ? T('Email login needs RESEND_API_KEY on Vercel. Use your Family Code or Christmas QR above!', 'O login por e-mail depende de RESEND_API_KEY. Use seu Código da Família ou QR de Natal acima!')
          : T('Could not send code right now.', 'Não foi possível enviar o código agora.');
      }
      return;
    }
    if (e.target.id === 'acc-link-email-form') {
      e.preventDefault();
      const email = e.target.elements.email.value.trim();
      const otpBox = $('#acc-link-otp');
      const otp = otpBox && !otpBox.hidden ? e.target.elements.otp.value.trim() : '';
      const msg = $('#acc-link-msg');
      try {
        const res = await UkeSync.linkEmail(email, otp);
        if (res && res.pending) {
          if (otpBox) otpBox.hidden = false;
          if (msg) msg.textContent = T('We sent a 6-digit code to that email. Type it here.', 'Enviamos um código de 6 dígitos para esse e-mail. Digite aqui.');
        } else if (msg) {
          if (otpBox) otpBox.hidden = true;
          msg.textContent = T('Email linked ✓', 'E-mail vinculado ✓');
        }
      } catch (err) {
        const why = err && err.message;
        if (msg) msg.textContent = ({
          email_not_configured: T('Linking an email is not available yet.', 'Vincular e-mail ainda não está disponível.'),
          link_needs_qr_or_email_session: T('To link an email, open the app from the QR code on your card.', 'Para vincular um e-mail, abra o app pelo QR code do cartão.'),
          email_in_use: T('This email is already linked to another family.', 'Este e-mail já está vinculado a outra família.'),
          wrong_code: T('Wrong code. Try again.', 'Código errado. Tente de novo.'),
          code_expired: T('That code expired. Tap Link email to get a new one.', 'Esse código expirou. Toque em Vincular para receber outro.'),
          too_many_requests: T('Too many codes. Wait 15 minutes.', 'Muitos códigos. Espere 15 minutos.'),
        })[why] || T('Valid email required.', 'Informe um e-mail válido.');
      }
      return;
    }
    if (e.target.id === 'feedback-form') {
      e.preventDefault();
      const f = e.target.elements;
      const mood = f.mood.value;
      const note = f.note.value.trim();
      const screen = v2API?.isOpen() ? 'v2:' + v2API.mode() : activeTab;
      const song = S.goal?.title || '';
      const form = e.target;
      const btn = form.querySelector('button[type="submit"]');
      if (btn.disabled || fbRec) return;
      const status = form.querySelector('#fb-status');
      status.textContent = '';
      const payload = {
        mood, note, screen, song,
        learner: profile.name,
        profile: profile.id,
        familyId: profile.familyId,
        device: /iPhone|iPad|Android/i.test(navigator.userAgent) ? 'phone' : 'desktop',
        version: VERSION,
        ...(fbAudio ? { audioBase64: fbAudio.base64, audioMime: fbAudio.mime, durationSec: fbAudio.durationSec } : {})
      };
      const controls = [...form.querySelectorAll('button, input, textarea')];
      controls.forEach(el => { el.disabled = true; });
      btn.textContent = T('Sending…', 'Enviando…');
      let fbAbort = null, fbAbortTimer = null;
      try {
        fbAbort = new AbortController();
        fbAbortTimer = setTimeout(() => fbAbort.abort(), 30000);
        const fbTok = window.UkeSync?.readAuth?.()?.sessionToken;
        const res = await fetch('/api/feedback', {
          method: 'POST', headers: { 'Content-Type': 'application/json', ...(fbTok ? { Authorization: 'Bearer ' + fbTok } : {}) },
          body: JSON.stringify(payload), signal: fbAbort.signal
        });
        const receipt = await res.json();
        if (!res.ok || !receipt.ok || !receipt.savedDb || (payload.audioBase64 && !receipt.hasAudio)) throw Error('unconfirmed');
        if (!form.isConnected || !$('#peek').open) return;
        window.UkeLog?.log('feedback', { mood, note, screen, song, hasAudio: !!payload.audioBase64 });
        $('#peek').close();
        toast(T('Thanks! Edu received your feedback.', 'Obrigado! Seu retorno chegou ao Edu.'));
      } catch {
        controls.forEach(el => { el.disabled = false; });
        btn.textContent = T('Try again', 'Tentar novamente');
        status.textContent = T('Delivery unconfirmed. Your draft is still here. Try again or ask an adult to contact Edu.', 'Não conseguimos confirmar o envio. Seu rascunho continua aqui. Tente de novo ou peça a um adulto para falar com o Edu.');
      } finally {
        if (fbAbortTimer) clearTimeout(fbAbortTimer);
      }
    }
  });
  $('#peek')?.addEventListener('close', () => stopFbRec(false));
  $('#peek')?.addEventListener('close', () => {
    if (!stickerThenPicker) return;
    stickerThenPicker = false;
    setTimeout(openPickerDialog, 0);
  });
  $('#lang').addEventListener('click', () => { setLang(S.lang === 'pt' ? 'en' : 'pt'); stopAll(); render(); });

  const net = () => document.body.classList.toggle('is-offline', !navigator.onLine);
  addEventListener('online', net); addEventListener('offline', net); net();
  document.addEventListener('pwa-change', () => { if (activeTab === 'diary') render(); });

  if (S.lang) setLang(S.lang);
  render();
  if (sessionStorage.getItem('uke-show-picker') === '1') {
    sessionStorage.removeItem('uke-show-picker');
    // Just joined a family: a grown-up sets up the kids' ukulele first, then picks who plays.
    if (profile.signedIn && familyUsesStickers() && !stickersDone()) openStickerSetup(0, true);
    else openPickerDialog();
  } else if (profile.signedIn && profile.kid && !profile.toddler && !stickersDone() && !sessionStorage.getItem('uke-stickers-asked')
    && !(S.goal?.history?.length || S.v2?.history?.length)) {
    // A kid who has never played on this device: ask once per visit whether the stickers are on.
    try { sessionStorage.setItem('uke-stickers-asked', '1'); } catch { /* ignore */ }
    openStickerSetup(0, false);
  }
  if (window.UkeSync) {
    UkeSync.initSession().then((res) => {
      if (res && res.joined) {
        location.assign('./');
        return;
      }
      if (!profile.signedIn && res && res.auth && res.auth.family && UkeSync.readAuth()?.family?.id) {
        try { sessionStorage.setItem('uke-show-picker', '1'); } catch {}
        location.assign('./');
        return;
      }
      renderPickerBtn();
      if (activeTab === 'diary') render();
    }).catch(() => {});
    UkeSync.subscribe(() => renderPickerBtn());
    window.addEventListener('uke-sync-updated', () => {
      try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return;
        const next = JSON.parse(raw);
        if (next && typeof next === 'object') {
          hydrateGoalSong(next);
          S = next;
          if (S.lang) document.documentElement.lang = S.lang === 'pt' ? 'pt-BR' : 'en';
          render();
        }
      } catch {}
    });
  }
  const moved = sessionStorage.getItem('uke-transfer-done');
  if (moved) {
    sessionStorage.removeItem('uke-transfer-done');
    toast(T(`Progress moved here (${moved} learners). You can delete the Brave copy.`, `Progresso trazido para cá (${moved} alunos). Pode apagar a cópia do Brave.`));
  }

  // Home-screen shortcuts open the matching tab directly: ./?view=practice
  const startView = new URLSearchParams(location.search).get('view');
  if (S.onboarded && S.goal && ['goal', 'practice', 'diary', 'skills', 'jam'].includes(startView)) {
    goTab(startView === 'practice' ? 'tools' : startView === 'goal' ? 'plan' : startView);
  }

  // ───────── Session length (hard stop + practice away from the screen). Per learner: S.sessionMin, S.sessionDone.
  let sessionStart = null, sessionTimer = null;
  const OFFSCREEN = [
    ['🙈', 'Put the screen away. Play your song 3 times without looking at it.', 'Guarde a tela. Toque sua música 3 vezes sem olhar.'],
    ['🎤', 'Sing your song while you strum, no screen.', 'Cante sua música enquanto toca, sem tela.'],
    ['👨‍👩‍👦', 'Play your song for someone at home.', 'Toque sua música para alguém de casa.'],
    ['🤫', 'Close your eyes and switch between your 2 chords 5 times.', 'Feche os olhos e troque entre seus 2 acordes 5 vezes.'],
  ];
  function sessionBar() {
    let bar = $('#session-bar');
    if (!S.sessionMin || !sessionStart) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'session-bar'; bar.setAttribute('aria-hidden', 'true'); bar.innerHTML = '<i></i>'; document.body.appendChild(bar); }
    const left = Math.max(0, 1 - (Date.now() - sessionStart) / (S.sessionMin * 60000));
    bar.firstChild.style.width = (left * 100).toFixed(1) + '%';
    bar.classList.toggle('low', left < 0.2);
  }
  function sessionEnd(fromReload) {
    clearInterval(sessionTimer); sessionTimer = null; sessionStart = null; sessionBar();
    stopAll();
    if (!fromReload) {
      S.sessionDone = today(); save();
      if (window.UkeLog) UkeLog.log('session', { action: 'end', minutes: S.sessionMin });
    }
    if ($('#session-end')) return;
    const [em, en, pt] = OFFSCREEN[new Date().getDate() % OFFSCREEN.length];
    const el = document.createElement('div');
    el.id = 'session-end'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="se-card"><div class="se-body">
        <p class="se-big" aria-hidden="true">🎉</p>
        <h2>${T('Time’s up! Great practice.', 'Acabou o tempo! Ótimo treino.')}</h2>
        <p class="se-task"><span aria-hidden="true">${em}</span> ${T(en, pt)}</p>
        <button type="button" class="btn big" data-act="session-done">✓ ${T('I did it', 'Eu fiz')}</button>
      </div>
      <button type="button" class="se-adult" id="se-adult">${T('Grown-up: hold to keep playing', 'Adulto: segure para continuar')}<i></i></button></div>`;
    document.body.appendChild(el);
    el.querySelector('.btn').focus();
  }
  // Press-and-hold 2 s so a quick tap by a kid does not lift the stop.
  let holdTimer = null;
  const holdStop = () => { clearTimeout(holdTimer); holdTimer = null; const b = $('#se-adult'); if (b) b.classList.remove('holding'); };
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest?.('#se-adult')) {
      const b = $('#se-adult'); b.classList.add('holding');
      holdTimer = setTimeout(() => {
        holdStop(); delete S.sessionDone; save();
        if (window.UkeLog) UkeLog.log('session', { action: 'adult-extend', minutes: S.sessionMin });
        $('#session-end')?.remove();
      }, 2000);
      return;
    }
    // The clock starts at the first tap of a visit, not when the app was left open. Only a stop from today
    // keeps it off: a stop left over from an earlier day must not switch the limit off.
    if (S.sessionMin && !sessionStart && S.sessionDone !== today() && !$('#session-end')) {
      sessionStart = Date.now();
      if (window.UkeLog) UkeLog.log('session', { action: 'start', minutes: S.sessionMin });
      sessionTimer = setInterval(() => {
        if (!S.sessionMin) { clearInterval(sessionTimer); sessionTimer = null; sessionStart = null; sessionBar(); return; }
        if (Date.now() - sessionStart >= S.sessionMin * 60000) sessionEnd(false); else sessionBar();
      }, 1000);
      sessionBar();
    }
  }, true);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => document.addEventListener(t, holdStop, true));
  if (S.sessionMin && S.sessionDone === today()) sessionEnd(true);

  window.__uke = { S: () => S, session: { end: () => sessionEnd(false), startedAt: () => sessionStart }, openSheet, goTab, activeTab: () => activeTab, openTuner: () => goalAPI.openTuner(), v2: v2API, version: VERSION };
})();
