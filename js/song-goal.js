/* Song Goal Mode v4 — single-screen focus: daily GCEA tuner → one-screen lesson → quiet gamification. */
(function () {
  const catalog = window.SONG_CATALOG || [];
  const U = window.UKE;
  const CHORDS = U.CHORDS;
  const WEEKLY_TARGET = 4;
  const NOTE_REPS = 4;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00') - Date.parse(a + 'T12:00:00')) / 86400000);
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const validUrl = (s) => {
    const candidate = String(s || '').replace(/\\([:()])/g, '$1').match(/https:\/\/[^\s\])]+/i)?.[0];
    try { const u = new URL(candidate); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; }
  };
  const editDistance = (a, b) => {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let prev = row[0]; row[0] = i;
      for (let k = 1; k <= b.length; k++) { const old = row[k]; row[k] = Math.min(row[k] + 1, row[k - 1] + 1, prev + (a[i - 1] === b[k - 1] ? 0 : 1)); prev = old; }
    }
    return row[b.length];
  };
  const squash = (s) => norm(s).replace(/[^a-z0-9]/g, '');
  const sameTitle = (a, b) => { const x = squash(a); return !!x && x === squash(b); };
  // Lookup result vs what the learner typed: same title despite accents, case, one typo per ~10 letters,
  // or the artist typed next to the title ("Aquarela Toquinho"). Never a merely similar title.
  const closeTitle = (found, artist, typed) => {
    const t = squash(found), a = squash(artist), q = squash(typed);
    if (!t || !q) return false;
    if (q === t || (a && (q === t + a || q === a + t))) return true;
    return Math.abs(q.length - t.length) <= 1 && editDistance(q, t) <= Math.floor(Math.max(q.length, t.length) / 10);
  };

  function parseSong(raw) {
    if (!raw || typeof raw !== 'object') throw Error('song');
    const title = String(raw.title || '').trim().slice(0, 120);
    if (!title) throw Error('title');
    const inputSections = Array.isArray(raw.sections) ? raw.sections : [];
    let truncated = Boolean(raw.truncated) || inputSections.length > 12;
    const sections = inputSections.slice(0, 12).map((s) => {
      if ((s.bars || s.chords || []).length > 64) truncated = true;
      const bars = (s.bars || s.chords?.map((c) => [c]) || []).slice(0, 64).map((bar) => {
        const names = (Array.isArray(bar) ? bar : [bar]).filter(Boolean).map((x) => String(x).replace(/♭/g, 'b').trim());
        if (!names.length || names.some((c) => !CHORDS[c])) throw Error('chord');
        return names.slice(0, 8);
      });
      if (!bars.length) throw Error('section');
      return { name: String(s.name || 'Section').trim().slice(0, 40), repeats: Math.max(1, Math.min(4, Number(s.repeats) || 1)), bars };
    });
    if (!sections.length) throw Error('sections');
    return {
      title,
      artist: String(raw.artist || '').trim().slice(0, 100),
      source: validUrl(raw.source),
      key: String(raw.key || '').slice(0, 12),
      originalKey: String(raw.originalKey || '').slice(0, 12),
      tempo: Math.max(40, Math.min(200, Number(raw.tempo) || 72)),
      beats: Number(raw.beats) === 3 ? 3 : 4,
      strum: String(raw.strum || '').slice(0, 40),
      groove: String(raw.groove || '').slice(0, 20),
      tier: String(raw.tier || '').slice(0, 20),
      kidPack: Boolean(raw.kidPack),
      coverage: raw.coverage === 'full' && !truncated ? 'full' : 'excerpt',
      truncated,
      sections,
    };
  }

  const KID_MILESTONES = [
    { id: 'start', emoji: '🎸', en: 'Hold & First Sound', pt: 'Segurar e Primeiro Som' },
    { id: 'notes', emoji: '☝️', en: 'One-Finger Notes', pt: 'Notas com 1 Dedo' },
    { id: 'chords1', emoji: '✨', en: '1-Finger Chords', pt: 'Acordes de 1 Dedo' },
    { id: 'chords2', emoji: '✌️', en: 'Two-Finger Power', pt: 'Poder de 2 Dedos' },
    { id: 'northstar', emoji: '🌟', en: 'North Star Song', pt: 'Música Estrela-Guia' },
  ];

  function chordFingerCount(id) {
    const f = CHORDS[id]?.fingers;
    return f ? new Set(f.filter((x) => x > 0)).size : 0;
  }

  function songSteps(goal, opts) {
    const isToddler = opts && typeof opts.toddler === 'boolean' ? opts.toddler : Boolean(window.UkeProfile?.toddler);
    const isKid = opts && typeof opts.kid === 'boolean' ? opts.kid : Boolean(window.UkeProfile?.kid);
    if (!isToddler && window.Garden?.matches(goal)) return Garden.steps;
    if (isToddler) {
      return [
        { id: 'toddler-play', kind: 'toddler', milestone: 'start', en: 'Tap & Strum the 4 Magic Strings!', pt: 'Toque e Rasgue as 4 Cordas Mágicas!', cost: 2 },
      ];
    }
    if (isKid) {
      const steps = [
        { id: 'hold', kind: 'hold', milestone: 'start', en: 'Hold your ukulele', pt: 'Segure seu ukulele', cost: 2 },
        { id: 'pluck-one', kind: 'note', milestone: 'start', string: 3, fret: 0, finger: 0, en: 'Pluck 1 string: A (Lá)', pt: 'Toque 1 corda: A (Lá)', cost: 2 },
        { id: 'open', kind: 'open', milestone: 'start', en: 'Meet all 4 strings: G · C · E · A', pt: 'Conheça as 4 cordas: G · C · E · A', cost: 3 },
        { id: 'press-how', kind: 'press', milestone: 'notes', en: 'How to press 1 note', pt: 'Como apertar 1 nota', cost: 2 },
        { id: 'note:e1', kind: 'note', milestone: 'notes', string: 2, fret: 1, finger: 1, sticker: 'green', en: '1-Finger Note: F (Fá) · Green', pt: 'Nota com 1 Dedo: F (Fá) · Verde', cost: 3 },
        { id: 'note:a3', kind: 'note', milestone: 'notes', string: 3, fret: 3, finger: 3, sticker: 'red', en: '1-Finger Note: C (Dó) · Red', pt: 'Nota com 1 Dedo: C (Dó) · Vermelho', cost: 3 },
        { id: 'note:g2', kind: 'note', milestone: 'notes', string: 0, fret: 2, finger: 2, sticker: 'blue', en: '1-Finger Note: A (Lá) · Blue', pt: 'Nota com 1 Dedo: A (Lá) · Azul', cost: 3 },
        { id: 'melody:1f', kind: 'melody', milestone: 'notes', notes: [[3, 0], [3, 2], [3, 3]], en: 'Play a 3-note tune!', pt: 'Toque uma melodia de 3 notas!', cost: 4 },
        { id: 'downstrum', kind: 'downstrum', milestone: 'chords1', en: 'Make a gentle downstrum', pt: 'Fazer uma batida suave para baixo', cost: 4 },
      ];
      if (!goal.song) return steps;
      const song = goal.song;
      const seq = song.sections.flatMap((s) => s.bars.flatMap((bar) => bar.filter((c, i) => i === 0 || c !== bar[i - 1])));
      const unique = [...new Set(seq)].filter((c) => CHORDS[c] && !goal.skill?.chords?.includes(c));
      const oneF = unique.filter((c) => chordFingerCount(c) <= 1);
      const multiF = unique
        .filter((c) => chordFingerCount(c) >= 2)
        .sort((a, b) => chordFingerCount(a) - chordFingerCount(b) || (a === 'F' ? -1 : b === 'F' ? 1 : 0) || (U.chordStickers?.(b)?.length || 0) - (U.chordStickers?.(a)?.length || 0));

      oneF.forEach((c) => {
        steps.push({ id: `chord:${c}`, kind: 'chord', milestone: 'chords1', chord: c, en: `1-Finger Chord: ${CHORDS[c].label}`, pt: `Acorde de 1 Dedo: ${CHORDS[c].label}`, cost: 6 });
      });

      const allTransitions = [];
      for (let i = 1; i < seq.length; i++) {
        const pair = `${seq[i - 1]}:${seq[i]}`;
        if (seq[i] !== seq[i - 1] && !allTransitions.includes(pair)) allTransitions.push(pair);
      }
      const oneFTrans = allTransitions.filter((pair) => {
        const [a, b] = pair.split(':');
        return chordFingerCount(a) <= 1 && chordFingerCount(b) <= 1;
      });
      if (!oneFTrans.length && oneF.length >= 2) oneFTrans.push(`${oneF[0]}:${oneF[1]}`);
      oneFTrans.slice(0, 3).forEach((pair) => {
        const [a, b] = pair.split(':');
        steps.push({ id: `change:${pair}`, kind: 'change', milestone: 'chords1', chords: [a, b], en: `Switch: ${CHORDS[a].sym} ↔ ${CHORDS[b].sym}`, pt: `Troca: ${CHORDS[a].sym} ↔ ${CHORDS[b].sym}`, cost: 6 });
      });

      const multiFTrans = allTransitions
        .filter((pair) => !oneFTrans.includes(pair))
        .sort((p1, p2) => {
          const [a1, b1] = p1.split(':'), [a2, b2] = p2.split(':');
          const m1 = Math.max(chordFingerCount(a1), chordFingerCount(b1));
          const m2 = Math.max(chordFingerCount(a2), chordFingerCount(b2));
          return m1 - m2 || (chordFingerCount(a1) + chordFingerCount(b1)) - (chordFingerCount(a2) + chordFingerCount(b2));
        })
        .slice(0, 5);

      const hasMulti = multiF.length > 0 || multiFTrans.length > 0;
      multiF.forEach((c) => {
        if (chordFingerCount(c) === 2) {
          steps.push({ id: `bridge:${c}`, kind: 'bridge', milestone: 'chords2', chord: c, en: `1+1 Finger Bridge: ${CHORDS[c].label}`, pt: `Ponte 1+1 Dedos: ${CHORDS[c].label}`, cost: 5 });
        }
        steps.push({ id: `chord:${c}`, kind: 'chord', milestone: 'chords2', chord: c, en: `${CHORDS[c].label} clearly`, pt: `${CHORDS[c].label} com som limpo`, cost: 8 });
      });
      multiFTrans.forEach((pair) => {
        const [a, b] = pair.split(':');
        steps.push({ id: `change:${pair}`, kind: 'change', milestone: 'chords2', chords: [a, b], en: `${CHORDS[a].label} to ${CHORDS[b].label}`, pt: `${CHORDS[a].label} para ${CHORDS[b].label}`, cost: 8 });
      });
      steps.push({ id: 'pulse', kind: 'pulse', milestone: hasMulti ? 'chords2' : 'chords1', en: 'Keep a steady pulse', pt: 'Manter o pulso firme', cost: 6 });
      song.sections.forEach((s, i) => steps.push({ id: `section:${i}`, kind: 'section', milestone: 'northstar', section: i, en: `Play ${s.name}`, pt: `Tocar ${s.name}`, cost: 10 }));
      steps.push({
        id: 'playthrough',
        kind: 'playthrough',
        milestone: 'northstar',
        en: song.coverage === 'full' ? `North Star: Play ${song.title}!` : `North Star: Play ${song.title}!`,
        pt: song.coverage === 'full' ? `Estrela-Guia: Tocar ${song.title}!` : `Estrela-Guia: Tocar ${song.title}!`,
        cost: 15,
      });
      return steps;
    }

    const steps = [
      { id: 'hold', kind: 'hold', en: 'Hold the ukulele comfortably', pt: 'Segurar o ukulele com conforto', cost: 5 },
      { id: 'open', kind: 'open', en: 'Hear and play the open strings', pt: 'Ouvir e tocar as cordas soltas', cost: 5 },
      { id: 'downstrum', kind: 'downstrum', en: 'Make a gentle downstrum', pt: 'Fazer uma batida suave para baixo', cost: 5 },
    ];
    if (!goal.song) return steps;
    const song = goal.song;
    const seq = song.sections.flatMap((s) => s.bars.flatMap((bar) => bar.filter((c, i) => i === 0 || c !== bar[i - 1])));
    const unique = [...new Set(seq)];
    const transitions = [];
    for (let i = 1; i < seq.length; i++) {
      const pair = `${seq[i - 1]}:${seq[i]}`;
      if (seq[i] !== seq[i - 1] && !transitions.includes(pair)) transitions.push(pair);
    }
    unique.forEach((c) => {
      if (!goal.skill?.chords?.includes(c)) steps.push({ id: `chord:${c}`, kind: 'chord', chord: c, en: `${CHORDS[c].label} clearly`, pt: `${CHORDS[c].label} com som limpo`, cost: 10 });
    });
    transitions.slice(0, 8).forEach((pair) => {
      const [a, b] = pair.split(':');
      steps.push({ id: `change:${pair}`, kind: 'change', chords: [a, b], en: `${CHORDS[a].label} to ${CHORDS[b].label}`, pt: `${CHORDS[a].label} para ${CHORDS[b].label}`, cost: 10 });
    });
    steps.push({ id: 'pulse', kind: 'pulse', en: 'Keep a steady pulse', pt: 'Manter o pulso firme', cost: 8 });
    song.sections.forEach((s, i) => steps.push({ id: `section:${i}`, kind: 'section', section: i, en: `Play ${s.name}`, pt: `Tocar ${s.name}`, cost: 15 }));
    steps.push({
      id: 'playthrough',
      kind: 'playthrough',
      en: song.coverage === 'full' ? 'Play the song from start to finish' : 'Play the beginner excerpt from start to finish',
      pt: song.coverage === 'full' ? 'Tocar a música do início ao fim' : 'Tocar o trecho iniciante do início ao fim',
      cost: 20,
    });
    return steps;
  }

  function plan(goal, now, opts) {
    const isKid = opts && typeof opts.kid === 'boolean' ? opts.kid : Boolean(window.UkeProfile?.kid);
    const steps = songSteps(goal, { kid: isKid });
    const unmastered = steps.filter((s) => (goal.mastery[s.id] || 0) < 2);
    const skippedMap = goal.skipped || {};
    const unskipped = unmastered.filter((s) => !skippedMap[s.id]);
    const pending = unskipped.length ? unskipped : unmastered;
    const remaining = Math.round(unmastered.reduce((n, s) => n + s.cost * (2 - (goal.mastery[s.id] || 0)) / 2, 0));
    const days = Math.max(0, daysBetween(now, goal.date) + 1);
    const workDays = days ? Math.max(1, Math.ceil(days * 0.7)) : 0;
    const capacity = workDays * goal.minutes;
    const requiredDays = Math.ceil(remaining / goal.minutes);
    const schedule = pending.map((s, i) => ({ ...s, date: addDays(now, Math.min(Math.max(0, workDays - 1), Math.floor(i * workDays / Math.max(1, pending.length)))) }));
    const doneCount = steps.length - unmastered.length;
    const milestones = isKid
      ? KID_MILESTONES.map((m) => {
          const ms = steps.filter((s) => s.milestone === m.id);
          if (!ms.length) return null;
          const done = ms.filter((s) => (goal.mastery[s.id] || 0) >= 2).length;
          return { ...m, steps: ms, done, total: ms.length, complete: done >= ms.length };
        }).filter(Boolean)
      : [];
    return {
      steps,
      pending,
      unmastered,
      doneCount,
      level: Math.min(steps.length, doneCount + 1),
      milestones,
      remaining,
      days,
      capacity,
      requiredDays,
      schedule,
      next: pending[0] || { id: 'rehearse', kind: 'rehearse', en: 'Rehearse the whole song', pt: 'Ensaiar a música inteira', cost: goal.minutes },
    };
  }

  /* Split a step's bars into visible groups (at most 8 bars per group) so every bar in every section is shown and playable. */
  function sectionBarGroups(song, step) {
    if (!song?.sections?.length) return [];
    const sourceSections = step.kind === 'section' && song.sections[step.section]
      ? [song.sections[step.section]]
      : song.sections;
    const groups = [];
    let globalBar = 0;
    sourceSections.forEach((sec) => {
      const bars = sec.bars || [];
      if (bars.length <= 8) {
        groups.push({
          name: sec.name,
          bars: bars.map((bar) => ({ bar, chord: bar[0], bi: globalBar++ })),
        });
        return;
      }
      for (let start = 0; start < bars.length; start += 8) {
        const slice = bars.slice(start, start + 8);
        const end = start + slice.length;
        const range = slice.length === 1 ? `${start + 1}` : `${start + 1}–${end}`;
        groups.push({
          name: `${sec.name} (${range})`,
          bars: slice.map((bar) => ({ bar, chord: bar[0], bi: globalBar++ })),
        });
      }
    });
    return groups;
  }

  /* Deterministic play-along spec matching each step's written instruction. */
  function playSpec(goal, step) {
    const song = goal?.song;
    const beats = song?.beats === 3 ? 3 : 4;
    const basePat = beats === 3 ? 'D.D.D.' : 'D.D.D.D.';
    const tempo = song?.tempo || 72;
    const firstChord = song?.sections?.[0]?.bars?.[0]?.[0] || 'C';
    if (step.kind === 'open') return { notes: [[0, 0], [1, 0], [2, 0], [3, 0]], bpm: 68, click: false };
    if (step.kind === 'note') return { notes: Array.from({ length: NOTE_REPS }, () => [step.string, step.fret]), bpm: 64, click: false };
    if (step.kind === 'melody') return { notes: step.notes || [[3, 0], [3, 2], [3, 3]], bpm: 62, click: false };
    if (step.kind === 'change') return { seq: step.chords, pat: beats === 3 ? 'D.D...' : 'D.D.....', bpm: Math.min(68, tempo), click: true };
    if (step.kind === 'bridge') return { seq: [step.chord], pat: 'D...', bpm: 60, click: true };
    if (step.kind === 'chord') return { seq: [step.chord], pat: 'D.D.D.D.', bpm: Math.min(72, tempo), click: true };
    if (step.kind === 'downstrum') return { seq: [firstChord], pat: basePat, bpm: Math.min(76, tempo), click: true };
    if (step.kind === 'pulse') return { seq: [firstChord], pat: basePat, bpm: Math.min(82, tempo), click: true };
    const groups = sectionBarGroups(song, step);
    const entries = groups.flatMap((grp, gi) => grp.bars.map((b) => ({ chord: b.chord, groupIdx: gi, bi: b.bi })));
    const grooveOv = goal?.grooveOverride && window.V2?.GROOVES?.[goal.grooveOverride];
    return {
      seq: entries.length ? entries.map((e) => e.chord) : ['C'],
      entries,
      groups,
      pat: grooveOv ? grooveOv.pat : basePat,
      bpm: Math.min(86, tempo),
      click: true,
      byBar: true,
    };
  }

  /* Healthy weekly rhythm (ADR 0004): distinct non-tuning practice days in Mon–Sun weeks vs WEEKLY_TARGET. */
  function computeWeeklyMomentum(history, nowIso) {
    const days = new Set((history || []).filter((h) => h.id !== 'tuning' && h.date).map((h) => h.date));
    const now = new Date(nowIso + 'T12:00:00');
    const mon = new Date(now);
    mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const weekDays = [];
    let daysThisWeek = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(mon);
      d.setDate(mon.getDate() + i);
      const k = iso(d);
      const on = days.has(k);
      if (on) daysThisWeek++;
      weekDays.push({ date: k, on, isToday: k === nowIso, future: k > nowIso, dow: d });
    }
    let weeksInRhythm = daysThisWeek >= WEEKLY_TARGET ? 1 : 0;
    const cursor = new Date(mon);
    for (let w = 0; w < 52; w++) {
      cursor.setDate(cursor.getDate() - 7);
      let count = 0;
      for (let i = 0; i < 7; i++) {
        const d = new Date(cursor);
        d.setDate(cursor.getDate() + i);
        if (days.has(iso(d))) count++;
      }
      if (count >= WEEKLY_TARGET) weeksInRhythm++;
      else break;
    }
    return { daysThisWeek, target: WEEKLY_TARGET, weeksInRhythm, weekDays };
  }

  function init(ctx) {
    const { state, save, render, today, lang, diagrams, showLevel, chime, openSheet, goTab } = ctx;
    const T = (en, pt) => (lang() === 'pt' ? pt : en);
    const locale = () => (lang() === 'pt' ? 'pt-BR' : 'en-GB');
    const name = (c) => CHORDS[c]?.label || c;
    const dateLabel = (s) => new Date(s + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
    const goal = () => state().goal;
    const icon = (n, cls) => (window.UI ? UI.icon(n, cls) : '');

    let listening = false;
    let liveCheck = null;
    let liveKind = null;
    let micMuteUntil = 0;
    let frameN = 0;
    let lookupStarted = false;
    let lookupBusy = false;
    let lookupError = '';
    let searchTimer = null;
    let searchController = null;
    let forceTuner = false;
    let checkinOpen = false;
    let previewStepId = null;
    let sectionChord = null;
    let sectionGroup = 0;
    let sectionStepId = null;
    let rewardState = null;
    let restMode = false;
    let bonus = null;
    let playingString = -1;

    let showChordDemo = false;
    let bridgeStep = 0, bridgeQuietUntil = 0;
    let toddlerRings = 0;
    const garden = window.Garden?.create(ctx);
    const inGarden = () => !window.UkeProfile?.toddler && window.Garden?.matches(goal());

    const onlineLookup = (location.protocol === 'https:' && location.hostname !== 'educrvz.github.io') || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    const isTunedToday = (g) => Boolean(g && g.tunedOn === today());
    const needsTuning = (g) => Boolean(g && !window.UkeProfile?.toddler && (!isTunedToday(g) || forceTuner));

    function activeStep(g, p) {
      if (previewStepId) {
        const found = p.steps.find((s) => s.id === previewStepId);
        if (found) return found;
        previewStepId = null;
      }
      return p.next;
    }

    function songChordList(g) {
      if (!g?.song) return [];
      const seq = g.song.sections.flatMap((s) => s.bars.flat());
      return [...new Set(seq)].filter((c) => CHORDS[c]);
    }

    function pickBonusPair(g, step) {
      if (step.kind === 'change' && step.chords?.length === 2) return step.chords;
      const chords = songChordList(g);
      if (chords.length < 2) return null;
      if (step.chord && chords.includes(step.chord)) {
        const other = chords.find((c) => c !== step.chord);
        return [step.chord, other];
      }
      return [chords[0], chords[1]];
    }

    function stopAudioAndMic() {
      bridgeStep = 0;
      garden?.stop();
      stopVoice();
      if (listening) { listening = false; Mic.stop(); }
      liveCheck = null;
      liveKind = null;
      if (bonus?.int) { clearInterval(bonus.int); bonus.int = null; }
      if (bonus) { bonus.running = false; bonus.check = null; }
      Player.stop();
    }

    /* ───────── Song Search & Setup (1-screen picker) */
    function selectSong(title, artist, button) {
      const form = document.querySelector('#goal-setup');
      if (!form) return;
      form.elements.title.value = title;
      form.elements.artist.value = artist;
      form.elements.query.value = artist ? `${title} — ${artist}` : title;
      const sel = form.querySelector('#song-selected');
      if (sel) sel.textContent = T(`Selected: ${title}${artist ? ' — ' + artist : ''}`, `Selecionada: ${title}${artist ? ' — ' + artist : ''}`);
      const res = form.querySelector('#song-results');
      if (res) res.replaceChildren();
      form.querySelector('button[type="submit"]').disabled = false;
      form.querySelectorAll('[data-goal-act="pick-song"]').forEach((x) => x.classList.toggle('on', x === button));
      clearTimeout(searchTimer); searchController?.abort();
    }

    function searchInput(input) {
      const form = input.closest('#goal-setup');
      if (!form) return;
      clearTimeout(searchTimer); searchController?.abort();
      form.elements.title.value = ''; form.elements.artist.value = '';
      form.querySelector('button[type="submit"]').disabled = true;
      const sel = form.querySelector('#song-selected');
      if (sel) sel.textContent = '';
      form.querySelectorAll('[data-goal-act="pick-song"]').forEach((x) => x.classList.remove('on'));
      const results = form.querySelector('#song-results');
      const query = input.value.trim();
      if (query.length < 2) { results.textContent = ''; return; }
      // Bundled songs remain discoverable even when the external index misses
      // an artist, or the learner searches for title and artist together/offline.
      const words = norm(query).split(' ');
      const local = catalog.filter((song) => words.every((word) => norm(`${song.title} ${song.artist}`).includes(word)));
      // Always offer the typed name itself: the server checks the chord index, then searches the web.
      const web = query.length >= 3 && onlineLookup ? `<button type="button" class="song-result web" data-goal-act="pick-song" data-title="${esc(query)}" data-artist=""><b>${T(`Find “${esc(query)}” on the web`, `Buscar “${esc(query)}” na internet`)}</b><small>${T('Searches chord sites and converts to ukulele', 'Procura em sites de cifras e converte para ukulele')}</small></button>` : '';
      const show = (songs, extra = '') => {
        results.innerHTML = songs.slice(0, 5).map((song) => `<button type="button" class="song-result" data-goal-act="pick-song" data-title="${esc(song.title)}" data-artist="${esc(song.artist)}"><b>${esc(song.title)}</b><small>${esc(song.artist)}</small></button>`).join('') + extra;
      };
      if (local.length) show(local);
      else results.textContent = T('Searching…', 'Buscando…');
      searchTimer = setTimeout(async () => {
        const controller = new AbortController(); searchController = controller;
        try {
          const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
          if (!response.ok) throw Error('search');
          const data = await response.json();
          if (controller.signal.aborted || !form.isConnected || input.value.trim() !== query) return;
          const remote = Array.isArray(data.songs) ? data.songs : [];
          const songs = [...local, ...remote.filter((s) => !local.some((l) => sameTitle(l.title, s.title) && norm(l.artist).includes(norm(s.artist))))];
          if (songs.length) show(songs, web);
          else results.innerHTML = `<p class="hint">${T('Not in the chord index. Search the web instead:', 'Não está no índice de cifras. Busque na internet:')}</p>${web}`;
        } catch (err) {
          if (controller.signal.aborted || !form.isConnected || input.value.trim() !== query) return;
          if (window.UkeLog && navigator.onLine !== false) UkeLog.log('song-search-failed', { query, reason: err && err.message });
          if (navigator.onLine === false || !web) {
            if (!local.length) results.innerHTML = `<p class="hint">${T('Search unavailable offline. Pick a starter song below.', 'Busca indisponível sem internet. Escolha uma música abaixo.')}</p>`;
          } else if (local.length) show(local, web);
          else results.innerHTML = `<p class="hint">${T('Chord index unavailable. Search the web instead:', 'Índice de cifras indisponível. Busque na internet:')}</p>${web}`;
        }
      }, 320);
    }

    function setup() {
      return `<section class="stage stage-setup">
        <div class="stage-head">
          <p class="eyebrow">${T('Song goal', 'Meta musical')}</p>
          <h1>${T('Pick one song & a date', 'Escolha uma música e uma data')}</h1>
        </div>
        ${!window.UkeProfile?.signedIn ? `<div style="text-align:center"><button type="button" class="btn sm ghost" data-act="open-account">🎄 ${T('Have a Family Code? Sign in →', 'Tem um Código da Família? Entrar →')}</button></div>` : ''}
        ${window.UkeProfile?.toddler ? '' : `<section class="g-library">
          <h2>${T('One finger, six songs','Um dedo, seis cantigas')}</h2>
          <p>${T('Six lessons each · Sing and play','Seis aulas por música · Cante e toque')}</p>
          <div>${window.SongBook.map((s,i)=>{
            const past=state().previousJourneys?.findLast(j=>j.goal?.song?.title===s.title && Garden.matches(j.goal));
            const done=past ? Garden.steps.filter(step=>past.goal.mastery[step.id]>=2).length : 0;
            return `<button type="button" class="course-tile ${i===0?'g-feature':''}" data-goal-act="start-garden" data-course="${s.id}" style="--cover:url(../art/${s.art}.webp)">
              <span><b>${s.title}</b><small>${done ? T('Resume','Continuar')+' · '+done+'/6' : s.meter+'/4 · '+s.tempo[1]+' BPM'}</small></span></button>`;
          }).join('')}</div></section>`}
        <form id="goal-setup" class="card goal-form">
          <label>${T('Song or artist', 'Música ou artista')}
            <input name="query" id="song-search" maxlength="120" placeholder="${T('Search song or artist…', 'Busque música ou artista…')}" autocomplete="off">
          </label>
          <div id="song-results" class="song-results" role="status"></div>
          <p id="song-selected" class="hint sel-ok" role="status"></p>
          <input name="title" type="hidden"><input name="artist" type="hidden">
          <div class="starter-box">
            <span class="hint">${T('Or start offline right away', 'Ou comece sem internet agora')}</span>
            <div class="chips">${(window.UkeProfile?.kid ? catalog.filter((s) => s.kidPack).slice(0, 6) : catalog.slice(0, 6)).map((s) => `<button type="button" class="chip" data-goal-act="pick-song" data-title="${esc(s.title)}" data-artist="${esc(s.artist || '')}">${esc(s.title)}</button>`).join('')}</div>
          </div>
          <div class="goal-fields compact-fields">
            <label>${T('Play it by', 'Tocar até')}<input name="date" type="date" min="${today()}" value="${addDays(today(), 21)}" required></label>
            <label>${T('Min / day', 'Min / dia')}<select name="minutes"><option value="5">5</option><option value="10">10</option><option value="15" selected>15</option><option value="20">20</option></select></label>
          </div>
          <button class="btn big" type="submit" disabled>${T('Start learning', 'Começar')}</button>
        </form>
      </section>`;
    }

    async function lookup(g) {
      if (!onlineLookup || lookupBusy || g !== goal()) return;
      lookupBusy = true; lookupError = ''; render();
      try {
        const response = await fetch('/api/song', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: g.title, artist: g.artist }) });
        const data = await response.json();
        if (!response.ok) throw Error(response.status === 404 ? 'not found' : response.status === 429 ? 'limit' : 'lookup');
        const song = parseSong(data.song);
        if (!closeTitle(song.title, song.artist, g.title)) throw Error('different title');
        if (!song.source) throw Error('source');
        if (g !== goal()) return;
        g.title = song.title; g.artist = song.artist; g.song = song; save();
      } catch (error) {
        if (window.UkeLog) UkeLog.log('song-lookup-failed', { song: g.title, artist: g.artist || '', reason: error.message });
        lookupError = error.message === 'different title'
          ? T('Source named a different song. Pick another result.', 'A fonte indicou outra música. Escolha outro resultado.')
          : error.message === 'not found'
            ? T('No reliable chord chart found on the web. Try adding the artist.', 'Nenhuma cifra confiável encontrada na internet. Tente incluir o artista.')
            : error.message === 'limit'
              ? T('Daily song search limit reached. Try again tomorrow.', 'Limite diário de buscas atingido. Tente amanhã.')
              : T('Could not verify chords right now. Try again.', 'Não consegui verificar os acordes agora. Tente de novo.');
      } finally { lookupBusy = false; render(); }
    }

    /* ───────── Shared Song Map strip (Endowed Progress + Zeigarnik; Kid Mode shows Mini-Goal + Level + North Star) */
    function songMapStrip(g, p, currentId) {
      const isKid = Boolean(window.UkeProfile?.kid);
      if (isKid && p.milestones?.length) {
        const curStep = p.steps.find((s) => s.id === currentId) || p.next;
        const ms = p.milestones.find((m) => m.id === curStep?.milestone) || p.milestones.find((m) => !m.complete) || p.milestones[p.milestones.length - 1];
        const segs = (ms?.steps || []).map((s) => {
          const m = g.mastery[s.id] || 0;
          const skipped = Boolean(g.skipped?.[s.id] && m < 2);
          const cls = m >= 2 ? 'done' : s.id === currentId ? 'cur' : skipped ? 'skip' : m === 1 ? 'part' : '';
          return `<i class="${cls}" title="${esc(T(s.en, s.pt))}"></i>`;
        }).join('');
        const nsTitle = g.song?.title || g.title;
        return `<button type="button" class="song-map kid-map" data-act="sheet" data-tab="song" aria-label="${T('Open adventure map', 'Abrir mapa de aventuras')}">
          <span class="km-goal">${ms.emoji} <b>${esc(T(ms.en, ms.pt))}</b> <small>${ms.done}/${ms.total}</small></span>
          <span class="map-track">${segs}</span>
          <span class="map-meta"><span class="km-lv">⭐ ${T('Lv', 'Nv')} ${p.level}</span><span class="km-ns" title="${T('North Star Song', 'Música Estrela-Guia')}">🌟 ${esc(nsTitle)}</span></span>
        </button>`;
      }
      const tuned = isTunedToday(g);
      const mom = computeWeeklyMomentum(g.history, today());
      const doneSteps = p.steps.filter((s) => (g.mastery[s.id] || 0) >= 2).length;
      const total = p.steps.length + 1;
      const endowed = doneSteps + (tuned ? 1 : 0);
      const segs = [
        `<i class="${tuned ? 'done' : currentId === 'tuning' ? 'cur' : ''}" title="${T('Tune GCEA', 'Afinar GCEA')}"></i>`,
        ...p.steps.map((s) => {
          const m = g.mastery[s.id] || 0;
          const skipped = Boolean(g.skipped?.[s.id] && m < 2);
          const cls = m >= 2 ? 'done' : s.id === currentId ? 'cur' : skipped ? 'skip' : m === 1 ? 'part' : '';
          return `<i class="${cls}" title="${esc(T(s.en, s.pt))}"></i>`;
        }),
      ].join('');
      const meta = (endowed > 0 || mom.daysThisWeek > 0)
        ? `<span class="map-meta">${endowed > 0 ? `<b>${endowed}/${total}</b>` : ''}${mom.daysThisWeek > 0 ? `<span class="map-wk" title="${T('Days this week', 'Dias na semana')}">${mom.daysThisWeek}/${mom.target}${T('w', 's')}</span>` : ''}</span>`
        : '';
      return `<button type="button" class="song-map" data-act="sheet" data-tab="song" aria-label="${T('Open song plan', 'Abrir plano da música')}">
        <span class="map-track">${segs}</span>${meta}
      </button>`;
    }

    /* ───────── State 1: Real Visual Daily Tuner (Zero Scroll) */
    let voice = null, speaking = null, quietUntil = 0, lastCue = 0;
    function stopVoice() {
      if (speaking) { speaking = null; speechSynthesis.cancel(); }
      quietUntil = 0;
    }
    function tuneCue(c, locked) {
      const now = performance.now();
      if (!voice || !c.cur || c.done || speaking || (!locked && (now-lastCue < 3100 || c.recent.length < 5 || Math.abs(c.cur.cents) <= 10))) return;
      const words = locked ? 'Afinou!' : c.cur.cents < 0 ? 'Aperte um pouco' : 'Solte um pouco';
      const cue = new SpeechSynthesisUtterance(words);
      cue.voice = voice; cue.lang = 'pt-BR';
      lastCue = now; speaking = cue;
      cue.onend = cue.onerror = () => {
        if (speaking === cue) { speaking = null; quietUntil = performance.now() + 350; }
      };
      c.recent = []; c.hold = 0;
      speechSynthesis.speak(cue);
    }

    function tunerLiveMarkup(c) {
      const cur = c?.cur || null;
      const ok = c?.ok || [false, false, false, false];
      const cents = cur ? Math.max(-50, Math.min(50, cur.cents)) : 0;
      const selectedIdx = playingString >= 0 ? playingString : undefined;
      const pads = U.OPEN.map((midi, i) => {
        const cls = [
          'tpad',
          ok[i] ? 'ok' : '',
          cur && cur.s === i ? 'act' : '',
          playingString === i ? 'ring' : '',
        ].filter(Boolean).join(' ');
        return `<button type="button" class="${cls}" data-goal-act="tune-string" data-s="${i}" aria-label="${U.STR[i]} (${U.notePt(midi)})">
          <span class="tpad-badge">${ok[i] ? '✓' : icon('vol')}</span>
          <b>${U.STR[i]}</b>
          <small>${U.notePt(midi)}</small>
        </button>`;
      }).join('');
      const off = cur ? Math.abs(cur.cents) : 0;
      const good = Boolean(cur && off <= 10);
      const dirCls = !cur ? '' : good ? ' ok' : cur.cents < 0 ? ' up' : ' down';
      const readout = cur
        ? (good
          ? `<span class="tune-dir ok">✓ ${U.STR[cur.s]} (${U.notePt(U.OPEN[cur.s])}) · ${T('In tune!', 'Afinada!')}</span>`
          : cur.cents < 0
            ? `<span class="tune-dir up">▲ ${U.STR[cur.s]} (${U.notePt(U.OPEN[cur.s])}) · ${T('Too low — TIGHTEN peg', 'Baixa — APERTE a tarraxa')}</span>`
            : `<span class="tune-dir down">▼ ${U.STR[cur.s]} (${U.notePt(U.OPEN[cur.s])}) · ${T('Too high — LOOSEN peg', 'Alta — SOLTE a tarraxa')}</span>`)
        : (listening ? T('Pluck one string at a time…', 'Toque uma corda por vez…') : T('Tap a peg string to hear it, or start the mic', 'Toque numa corda para ouvir ou ligue o microfone'));
      const headstock = diagrams.tunerHeadstock ? diagrams.tunerHeadstock(cur, ok, selectedIdx) : '';
      return `${headstock}
        <div class="tuner-pads">${pads}</div>
        <div class="gauge${good ? ' good' : ''}" role="img" aria-label="${T('Pitch meter', 'Medidor de afinação')}"><span class="kg-lbl lo">▼ ${T('LOW', 'GRAVE')}</span><i class="zone"></i><i class="needle${cur ? '' : ' idle'}" style="left:${50 + cents}%"></i><span class="kg-lbl hi">${T('HIGH', 'AGUDO')} ▲</span></div>
        <p class="read tuner-read${dirCls}">${readout}</p>`;
    }

    function tunerStage(g, p) {
      const pendingChip = !g.song ? pendingBanner(g) : '';
      const activeMic = listening && liveKind === 'tune';
      if (inGarden()) window.speechSynthesis?.getVoices();
      return `<section class="stage stage-tune${inGarden() ? ' garden-tuning' : ''}">
        ${songMapStrip(g, p, 'tuning')}
        ${pendingChip}
        <div class="stage-body center-stage">
          <div class="stage-head">
            <p class="eyebrow">${T('Daily tune-up', 'Afinação do dia')}</p>
            <h1>${T('Tune G · C · E · A', 'Afine G · C · E · A')}</h1>
            <p class="cue">${T('Face to floor: G (Sol) · C (Dó) · E (Mi) · A (Lá)', 'Do rosto ao chão: G (Sol) · C (Dó) · E (Mi) · A (Lá)')}</p>
          </div>
          ${inGarden() && window.speechSynthesis ? `<button class="garden-voice" data-goal-act="tune-voice" aria-pressed="${!!voice}">${icon('play')} ${T('Portuguese voice tips','Dicas de voz em português')} · ${voice ? T('On','Sim') : T('Off','Não')}</button>` : ''}
          <div id="tuner-live" class="tuner-live">${tunerLiveMarkup(liveKind === 'tune' ? liveCheck : null)}</div>
          <div class="lvl-wrap${activeMic ? ' on' : ''}">
            <div class="lvl" aria-hidden="true"><i id="lvl"></i><b id="lvlfloor"></b><span>${T('microphone level', 'nível do microfone')}</span></div>
          </div>
          <p id="goal-audio-msg" class="hint stage-msg" role="status"></p>
        </div>
        <footer class="stage-dock">
          <button type="button" class="btn big${activeMic ? ' listening' : ''}" data-goal-act="tune-verify" id="tune-mic-btn">
            ${activeMic ? `${icon('stop')} ${T('Stop microphone', 'Parar microfone')}` : `${icon('mic')} ${T('Tune with microphone', 'Afinar com microfone')}`}
          </button>
          <div class="dock-links">
            <button type="button" class="link-btn" data-goal-act="tune-play" id="tune-play-btn">${icon('play')} ${T('Hear all 4', 'Ouvir as 4')}</button>
            <span class="dot-sep" aria-hidden="true">·</span>
            <button type="button" class="link-btn strong" data-goal-act="tune-self">${T('Already in tune →', 'Já está afinado →')}</button>
          </div>
        </footer>
      </section>`;
    }

    /* ───────── State 2: Single-Screen Lesson */
    function pendingBanner(g) {
      if (onlineLookup && !lookupStarted) { lookupStarted = true; queueMicrotask(() => lookup(g)); }
      if (lookupBusy) return `<div class="pending-chip" role="status">${T('Finding song chords…', 'Buscando acordes da música…')}</div>`;
      if (lookupError) return `<div class="pending-chip warn" role="status"><span>${esc(lookupError)}</span>${onlineLookup ? `<button type="button" class="chip-btn" data-goal-act="lookup">${T('Retry', 'Tentar')}</button>` : ''}</div>`;
      return '';
    }

    function chordDemoSteps(id) {
      const ch = CHORDS[id];
      if (!ch) return [];
      const sts = U.chordStickers ? (U.chordStickers(id) || []) : [];
      const out = [];
      ch.frets.forEach((f, s) => {
        if (f > 0) {
          const st = sts.find((x) => x.s === s);
          out.push({ s, f, finger: ch.fingers[s] || 1, sticker: st ? st.id : undefined });
        }
      });
      return out.sort((a, b) => a.finger - b.finger || a.s - b.s);
    }

    function compactChordVisual(id, highlightable, showDemoToggle) {
      const ch = CHORDS[id];
      const sts = window.UkeProfile?.kid && U.chordStickers ? U.chordStickers(id) : null;
      const stBadge = sts
        ? (sts.length
          ? `<span class="st-inline">${sts.map((st) => `<span class="st-pill xs" style="--st:${st.hex}"><i class="st-dot-sm"></i>${T(st.en, st.pt)}</span>`).join('+')}</span>`
          : `<span class="st-pill xs open-pill">○ ${T('Open', 'Solta')}</span>`)
        : '';
      const hasFrets = ch.frets.some((f) => f > 0);
      const handChord = id === 'Fadd9' || id === 'C7' ? id : null;
      const handBtn = handChord
        ? `<button type="button" class="btn sm ghost fd-toggle" data-goal-act="hand-modal" data-hand-chord="${handChord}">🤚 ${T('Hand view', 'Ver mão')}</button>`
        : '';
      const demoBtn = showDemoToggle && hasFrets && diagrams.fingerDemo
        ? `<button type="button" class="btn sm ghost fd-toggle${showChordDemo ? ' on' : ''}" data-goal-act="toggle-demo" aria-pressed="${showChordDemo ? 'true' : 'false'}">👆 ${showChordDemo ? T('Diagrams', 'Diagramas') : T('Watch fingers', 'Ver dedos')}</button>`
        : '';
      const body = showDemoToggle && showChordDemo && hasFrets && diagrams.fingerDemo
        ? `<div class="pair fd-wrap">${diagrams.fingerDemo({ steps: chordDemoSteps(id), chordId: id })}</div>`
        : `<div class="pair compact-pair"><figure>${diagrams.chordChart(ch)}</figure><figure>${diagrams.chordNeck(ch)}</figure></div>`;
      return `<div class="goal-diagram compact" ${highlightable ? `data-chord="${id}"` : ''}>
        <div class="dg-head">
          <h4>${esc(ch.label)} ${stBadge}</h4>
          <div class="dg-head-acts">${handBtn}${demoBtn}<button type="button" class="hear-mini" data-act="hear" data-id="${id}" aria-label="${T('Hear', 'Ouvir')} ${esc(ch.label)}">${icon('vol')}</button></div>
        </div>
        ${body}
        <p class="sound compact-sound">${diagrams.soundLine(ch)}</p>
      </div>`;
    }

    function lessonCue(s, song) {
      if (s.kind === 'toddler') return T('Tap any bright string — no wrong notes! Count your sparkles.', 'Toque qualquer corda colorida — não existe nota errada! Conte seus brilhos.');
      if (s.kind === 'hold') return T('Rest the body on your chest, support the neck lightly, shoulders relaxed.', 'Apoie o corpo no peito, segure o braço leve e relaxe os ombros.');
      if (s.kind === 'press') return T('Put your thumb behind the neck, curl 1 fingertip, and press right behind the metal fret bar.', 'Coloque o polegar atrás do braço, curve 1 pontinha de dedo e aperte logo atrás do ferro da casa.');
      if (s.kind === 'bridge') return T('Dots show your fingers. Count frets from the thick line on the left.', 'As bolinhas mostram os dedos. Conte as casas a partir da linha grossa à esquerda.');
      if (s.kind === 'note') {
        const midi = U.OPEN[s.string] + s.fret;
        if (s.fret === 0) return T(`No left hand needed! Pluck the ${U.STR[s.string]} (${U.notePt(U.OPEN[s.string])}) string nearest the floor ${NOTE_REPS} clean times — let each note ring.`, `Sem mão esquerda! Toque a corda ${U.STR[s.string]} (${U.notePt(U.OPEN[s.string])}), a mais perto do chão, ${NOTE_REPS} vezes com som limpo — deixe cada nota soar.`);
        const st = s.sticker && U.STICKERS?.[s.sticker];
        const stTxt = st ? T(` on the ${st.en} sticker`, ` no adesivo ${st.pt}`) : '';
        return T(`Press 1 finger on string ${U.STR[s.string]} (${U.notePt(U.OPEN[s.string])}), fret ${s.fret}${stTxt}, and pluck ${U.noteName(midi)} ${NOTE_REPS} clean times — clear ring, no buzz!`, `Aperte 1 dedo na corda ${U.STR[s.string]} (${U.notePt(U.OPEN[s.string])}), casa ${s.fret}${stTxt}, e toque ${U.noteName(midi)} ${NOTE_REPS} vezes com som limpo — sem trastejar!`);
      }
      if (s.kind === 'melody') return T('Play 3 notes one at a time on the bottom A (Lá) string: open, fret 2, then fret 3!', 'Toque 3 notas uma por vez na corda de baixo A (Lá): solta, casa 2 e depois casa 3!');
      if (s.kind === 'open') return T('Pluck from face to floor: G (Sol), C (Dó), E (Mi), A (Lá) — no fingers on frets.', 'Toque do rosto ao chão: G (Sol), C (Dó), E (Mi), A (Lá) — sem apertar casas.');
      if (s.kind === 'downstrum') return T('Rest the soft side of your thumb on G (Sol) and brush gently down to A (Lá).', 'Apoie a polpa do polegar na corda G (Sol) e deslize com leveza até A (Lá).');
      if (s.kind === 'chord') return T(`Form ${name(s.chord)}. Pluck each string to check clarity, then four slow downstrums.`, `Monte ${name(s.chord)}. Toque cada corda para conferir o som e faça quatro batidas lentas.`);
      if (s.kind === 'change') return song?.beats === 3
        ? T(`Strum beats 1–2 on ${name(s.chords[0])}, switch on beat 3, then beats 1–2 on ${name(s.chords[1])}.`, `Toque nos tempos 1–2 em ${name(s.chords[0])}, troque no tempo 3, depois 1–2 em ${name(s.chords[1])}.`)
        : T(`Strum beats 1–2 on ${name(s.chords[0])}, use beats 3–4 to switch, then beats 1–2 on ${name(s.chords[1])}.`, `Toque nos tempos 1–2 em ${name(s.chords[0])}, use os tempos 3–4 para trocar, depois 1–2 em ${name(s.chords[1])}.`);
      if (s.kind === 'pulse') return T(`Count 1–${song?.beats || 4} steadily. One gentle downstrum on each beat.`, `Conte 1–${song?.beats || 4} firme. Uma batida suave para baixo em cada tempo.`);
      if (s.kind === 'section') return T('One slow downstrum per beat. Pause at chord changes, then connect them.', 'Uma batida lenta por tempo. Pause nas trocas e depois conecte.');
      if (s.kind === 'rehearse') return T('All lessons done! Play every section below, or pick a new song in the menu.', 'Todas as aulas concluídas! Toque todas as partes abaixo ou escolha outra música no menu.');
      return T('Play from start to finish at your own steady pace. Note the trickiest change.', 'Toque do início ao fim no seu ritmo. Observe a troca mais difícil.');
    }

    function lessonLiveMarkup(s, c) {
      if (!c) return '';
      if (c.k === 'notes') {
        const seq = s.kind === 'open' ? [[0, 0], [1, 0], [2, 0], [3, 0]]
          : s.kind === 'note' ? Array.from({ length: NOTE_REPS }, () => [s.string, s.fret])
            : s.kind === 'melody' ? (s.notes || [[3, 0], [3, 2], [3, 3]])
              : CHORDS[s.chord].frets.map((f, i) => [i, f]);
        const tgtMidi = c.seq[Math.min(c.i, c.seq.length - 1)];
        const tgtName = U.noteName(tgtMidi);
        const isFretted = (s.kind === 'note' && s.fret > 0) || s.kind === 'chord' || s.kind === 'melody';
        let readHtml;
        if (c.issue === 'good' && c.i > 0) {
          readHtml = s.kind === 'note'
            ? `<span class="ok-txt">✓ ${T(`Clean ${tgtName}! (${c.i}/${c.seq.length}) — pluck again`, `Som limpo de ${tgtName}! (${c.i}/${c.seq.length}) — toque de novo`)}</span>`
            : `<span class="ok-txt">✓ ${T(`Clean! (${c.i}/${c.seq.length}) — next: ${tgtName}`, `Limpo! (${c.i}/${c.seq.length}) — próxima: ${tgtName}`)}</span>`;
        } else if (c.issue === 'wrong' && c.heard != null) {
          readHtml = `<span class="warn-txt">${T(`Heard ${U.noteName(c.heard)} — play ${tgtName}`, `Ouvi ${U.noteName(c.heard)} — toque ${tgtName}`)}</span>`;
        } else if (c.issue === 'tune') {
          const dir = c.cents < 0 ? T('a little low', 'um pouco baixa') : T('a little high', 'um pouco alta');
          readHtml = `<span class="warn-txt">${T(`Almost ${tgtName} (${dir}) — check tuning or fret`, `Quase ${tgtName} (${dir}) — confira a casa ou afinação`)}</span>`;
        } else if (c.issue === 'unclear') {
          readHtml = isFretted
            ? `<span class="warn-txt">${T('Muted or buzzy — press firmer behind the fret and let it ring', 'Som abafado ou trastejando — aperte firme atrás da casa e deixe soar')}</span>`
            : `<span class="warn-txt">${T('Sound wasn’t clear — pluck gently and let the string ring', 'Som abafado — toque de leve e deixe a corda soar')}</span>`;
        } else {
          readHtml = s.kind === 'note'
            ? T(`Pluck ${tgtName} cleanly ${c.seq.length} times (${c.i}/${c.seq.length})…`, `Toque ${tgtName} limpo ${c.seq.length} vezes (${c.i}/${c.seq.length})…`)
            : T(`Pluck ${tgtName} clearly (${c.i}/${c.seq.length})…`, `Toque ${tgtName} com som limpo (${c.i}/${c.seq.length})…`);
        }
        return `<div class="live-strip"><div class="pills live">${seq.map((p, i) => {
          const midi = U.OPEN[p[0]] + p[1];
          const sub = i < c.i ? '✓' : s.kind === 'note' ? `#${i + 1}` : U.STR[p[0]];
          return `<span class="pill${i < c.i ? ' hit' : i === c.i ? ' next' : ''}" style="--c:${diagrams.pcColor(midi)}"><b>${U.noteName(midi)}</b><small>${sub}</small></span>`;
        }).join('')}</div><p class="read">${readHtml}</p></div>`;
      }
      if (c.k === 'strum') {
        return `<div class="live-strip"><div class="count-big compact-count"><b>${c.times.length}</b> / ${c.n}</div>
          <div class="dots">${Array.from({ length: c.n }, (_, i) => `<i class="${i < c.times.length ? 'on' : ''}"></i>`).join('')}</div></div>`;
      }
      if (c.k === 'chords') {
        const per = c.per || 1;
        const activeIdx = c.hits[c.i] >= per && c.i + 1 < c.seq.length ? c.i + 1 : c.i;
        const targetId = c.seq[activeIdx];
        const need = per - Math.min(per, c.hits[activeIdx] || 0);
        const readTxt = !c.last
          ? T(`Play ${per}× ${CHORDS[targetId].label}…`, `Toque ${per}× ${CHORDS[targetId].label}…`)
          : c.hits[c.i] >= per && c.i + 1 < c.seq.length
            ? T(`${CHORDS[c.seq[c.i]].sym} ✓ · now ${per}× ${CHORDS[targetId].label}`, `${CHORDS[c.seq[c.i]].sym} ✓ · agora ${per}× ${CHORDS[targetId].label}`)
            : c.last === targetId
              ? T(`Heard ${CHORDS[c.last].sym} · ${need} more`, `Ouvi ${CHORDS[c.last].sym} · falta ${need}`)
              : T(`Heard ${CHORDS[c.last].sym} — need ${need} more ${CHORDS[targetId].sym}`, `Ouvi ${CHORDS[c.last].sym} — falta ${need} de ${CHORDS[targetId].sym}`);
        return `<div class="live-strip"><div class="seq live">${c.seq.map((id, i) => {
          const hit = i < c.i || c.hits[i] >= per;
          const isNext = !hit && i === activeIdx;
          const cnt = Math.min(per, c.hits[i] || 0);
          return `<div class="box compact-box${hit ? ' hit' : isNext ? ' next' : ''}"><b>${CHORDS[id].sym}</b><small>${CHORDS[id].pt}</small>${per > 1 ? `<i>${hit ? '✓' : `${cnt}/${per}`}</i>` : ''}</div>`;
        }).join('')}</div><p class="read">${readTxt}</p></div>`;
      }
      return '';
    }

    function renderGroupBars(grp, activeChord, activeBi) {
      return (grp?.bars || []).map(({ bar, chord, bi }) => {
        const label = bar.filter((c, i) => i === 0 || c !== bar[i - 1]).map((c) => CHORDS[c]?.sym || c).join('·');
        const cls = activeBi != null
          ? (bi === activeBi ? ' active-play' : '')
          : (chord === activeChord ? ' on' : '');
        return `<button type="button" class="bar-chip${cls}" data-goal-act="section-chord" data-chord="${chord}" data-bi="${bi}">${esc(label)}</button>`;
      }).join('');
    }

    function sectionMetaHTML(grp, gi, totalGroups, totalBars) {
      const barsTxt = `${totalBars} ${T('bars', 'compassos')}`;
      return totalGroups > 1
        ? `<b>${esc(grp?.name || '')}</b> <small>${gi + 1}/${totalGroups} · ${barsTxt}</small>`
        : `<b>${esc(grp?.name || '')}</b> <small>${barsTxt}</small>`;
    }

    function bridgeCard(id) {
      const ch = CHORDS[id], dots = chordDemoSteps(id);
      // A barre is one placement, even when it holds several strings.
      const steps = dots.filter((d,i) => !i || d.finger !== dots[i-1].finger);
      const checking = listening && liveKind === 'lesson';
      const phase = checking || Player.on ? 2 : bridgeStep;
      const current = steps[phase], target = checking ? liveCheck.i : current?.s;
      const fingers = T(['', 'Index', 'Middle', 'Ring', 'Little'], ['', 'Indicador', 'Médio', 'Anelar', 'Mínimo']);
      const labels = steps.map(d => fingers[d.finger]).concat(T('Strum', 'Batida'));
      const string = U.noteName(U.OPEN[target ?? 0]);
      let cue = checking
        ? T(`Hold both fingers down. Pluck only the ${string} string.`, `Segure os dois dedos. Toque só a corda ${string}.`)
        : T('Hold both fingers down. Brush down across all four strings.', 'Segure os dois dedos. Toque as quatro cordas de cima para baixo.');
      if (current) {
        const prefix = phase ? T('Keep your index down. ', 'Segure o indicador. ') : '';
        const finger = labels[phase].toLowerCase();
        cue = prefix + T(`Press the ${string} string at fret ${current.f} with your ${finger} finger. Pluck just that string.`,
          `Aperte a corda ${string} na casa ${current.f} com o ${finger}. Toque só essa corda.`);
        if (!phase && ch.barre) {
          const last = U.noteName(U.OPEN[ch.barre.to]);
          cue = T(`Lay your index across ${string} through ${last} at fret ${current.f}. Pluck only ${string}.`,
            `Faça uma pestana com o indicador de ${string} até ${last} na casa ${current.f}. Toque só ${string}.`);
        }
      }
      const y = i => 34 + i * 28;
      return `<div class="goal-diagram bridge-card" data-chord="${id}">
        ${checking || Player.on ? '' : `<div class="bridge-steps">${labels.map((l,i)=>`<button type="button" data-goal-act="bridge-step" data-i="${i}" aria-pressed="${i===phase}">${i+1} · ${l}</button>`).join('')}</div>`}
        <p class="bridge-cue" aria-live="polite">${cue}</p>
        <svg class="finger-demo fd-seq" viewBox="0 0 360 138" role="img" aria-label="${esc(cue)}">
          <rect x="67" y="21" width="213" height="110" fill="var(--board)"/>
          ${[0,1,2,3].map(i=>`<path d="M${67+i*71} 21v110" stroke="${i?'var(--fretwire)':'var(--ink)'}" stroke-width="${i?2:5}"/>
            ${i?`<text x="${31+i*71}" y="15">${i}</text>`:''}`).join('')}
          ${U.OPEN.map((m,i)=>`<g class="${target===i || target==null?'bridge-lit':''}">
            <text x="31" y="${y(i)+5}">${U.noteName(m)}</text>
            <line class="dg-line" x1="67" x2="280" y1="${y(i)}" y2="${y(i)}"/>
            <text x="320" y="${y(i)+5}">${U.noteName(phase===0 && ch.fingers[i]!==current.finger ? m : ch.midi[i])}</text></g>`).join('')}
          ${dots.filter(d=>phase || d.finger===current.finger).map(d=>`<g transform="translate(${67+d.f*71-17} ${y(d.s)})">
            <circle r="12" fill="${d.finger===current?.finger?'var(--coral-d)':'var(--sea-d)'}"/><text class="bridge-number" y="5">${d.finger}</text></g>`).join('')}
        </svg>
        <div class="bridge-key">${T('↑ Face · ↓ Floor', '↑ Rosto · ↓ Chão')}<span>${T('Sounding notes ↑','Notas que soam ↑')}</span></div>
        ${checking || Player.on ? '' : `<div class="bridge-tools"><button class="btn sm ghost" data-goal-act="bridge-hear">${icon('vol')} ${T('Hear','Ouvir')} ${current?U.noteName(ch.midi[target]):ch.sym}</button>
          <button class="btn sm" data-goal-act="bridge-step" data-i="${(phase+1)%3}">${[T('Add finger','Juntar dedo'),T('Strum','Batida'),T('Start over','Recomeçar')][phase]} →</button></div>`}
      </div>`;
    }

    function lessonVisual(g, s) {
      const song = g.song;
      if (s.kind === 'toddler') {
        const colors = ['#1ca858', '#f59f00', '#2e6ef5', '#e04f3e'];
        return `<div class="toddler-stage">
          <div class="toddler-stars" aria-live="polite">✨ <b>${toddlerRings}</b> ${T('happy rings!', 'sons mágicos!')}</div>
          <div class="toddler-strings">${U.OPEN.map((midi, i) => `
            <button type="button" class="toddler-pad" style="--tp:${colors[i]}" data-goal-act="toddler-pluck" data-s="${i}">
              <b>${U.STR[i]}</b>
              <small>${U.notePt(midi)}</small>
            </button>`).join('')}
          </div>
        </div>`;
      }
      if (s.kind === 'hold') {
        return `<figure class="hold-hand-card">
          <img src="art/left-hand-hold.webp" alt="${T('Two views of the left hand holding the ukulele neck: player view looking down with thumb behind and four fingers arched, and side C-shape cross-section', 'Duas vistas da mão esquerda segurando o braço do ukulele: visão de cima com polegar atrás e quatro dedos curvados, e corte lateral em C')}">
          <figcaption>${T('Thumb behind the neck, 4 fingers arched in a relaxed C shape.', 'Polegar atrás do braço, 4 dedos curvados num C relaxado.')}</figcaption>
        </figure>
        <div class="posture-grid hold-compact">
          <div class="posture-item"><b>1</b><span>${T('Body rests gently against your chest', 'Corpo apoiado com leveza no peito')}</span></div>
          <div class="posture-item"><b>2</b><span>${T('Left hand supports the neck lightly', 'Mão esquerda apoia o braço sem apertar')}</span></div>
          <div class="posture-item"><b>3</b><span>${T('Shoulders down, right forearm over the body', 'Ombros soltos, antebraço direito sobre o corpo')}</span></div>
        </div>`;
      }
      if (s.kind === 'press') {
        const demo = showChordDemo
          ? `<figure class="hold-hand-card press-hand-card"><img class="press-hand-img" src="art/hand-f9.webp" alt="${T('Player view looking down at the left hand holding F9: ONLY index finger pressed on the E string at fret 1 on the green sticker, other three fingers lifted clear', 'Visão de cima da mão esquerda em F9: SÓ o indicador aperta a corda Mi (E), casa 1, no adesivo verde, com os outros três dedos levantados')}"><figcaption>${T('ONLY finger 1 (index) presses E (Mi), fret 1 (Green). Other 3 fingers stay lifted.', 'SÓ o dedo 1 (indicador) aperta Mi (E), casa 1 (Verde). Os outros 3 dedos ficam levantados.')}</figcaption></figure>`
          : (diagrams.fingerDemo
            ? diagrams.fingerDemo({ steps: [{ s: 2, f: 1, finger: 1, sticker: 'green' }], cls: 'press-guide' })
            : (diagrams.pressTipGuide ? diagrams.pressTipGuide() : ''));
        return `<div class="goal-diagram compact strum-card press-card">
            <div class="dg-head-acts press-toggle-row"><button type="button" class="btn sm ghost fd-toggle${showChordDemo ? ' on' : ''}" data-goal-act="toggle-demo" aria-pressed="${showChordDemo ? 'true' : 'false'}">${showChordDemo ? `👆 ${T('Finger map', 'Mapa do dedo')}` : `🤚 ${T('Hand view', 'Ver mão')}`}</button></div>
            ${demo}
          </div>
          <div class="posture-grid hold-compact">
            <div class="posture-item"><b>1</b><span>${T('Thumb rests gently on the back of the neck', 'Polegar apoiado leve atrás do braço')}</span></div>
            <div class="posture-item"><b>2</b><span>${T('Curl 1 fingertip like a little bridge (not flat)', 'Curve 1 pontinha de dedo como uma ponte')}</span></div>
            <div class="posture-item"><b>3</b><span>${T('Press right behind the metal bar — clear bell sound!', 'Aperte logo atrás do ferro — som limpo de sino!')}</span></div>
          </div>`;
      }
      if (s.kind === 'bridge') {
        return `${bridgeCard(s.chord)}
        <div class="bridge-escape"><button type="button" class="link-btn" data-goal-act="stay-onefinger">${T('Not ready for 2 fingers? Stay with 1-finger songs →', 'Difícil com 2 dedos? Ficar só com 1 dedo por enquanto →')}</button></div>`;
      }
      if (s.kind === 'note') {
        const midi = U.OPEN[s.string] + s.fret;
        const st = s.sticker && U.STICKERS?.[s.sticker];
        const fill = st ? st.hex : diagrams.pcColor(midi);
        const dot = s.fret === 0
          ? { s: s.string, f: 0, open: true, on: true, idx: 0 }
          : { s: s.string, f: s.fret, fill, text: String(s.finger || 1), on: true, idx: 0 };
        const stPill = st
          ? `<span class="st-pill xs" style="--st:${st.hex}"><i class="st-dot-sm"></i>${T(st.en, st.pt)}</span>`
          : `<span class="st-pill xs open-pill">○ ${T('Open', 'Solta')}</span>`;
        const neckSvg = s.fret > 0 && showChordDemo && diagrams.fingerDemo
          ? diagrams.fingerDemo({ steps: [{ s: s.string, f: s.fret, finger: s.finger || 1, sticker: s.sticker }] })
          : diagrams.neck({ frets: 5, dots: [dot], label: U.noteName(midi) });
        const noteHandChord = s.string === 2 && s.fret === 1 ? 'Fadd9' : (s.string === 3 && s.fret === 1 ? 'C7' : null);
        const noteHandBtn = noteHandChord
          ? `<button type="button" class="btn sm ghost fd-toggle" data-goal-act="hand-modal" data-hand-chord="${noteHandChord}">🤚 ${T('Hand view', 'Ver mão')}</button>`
          : '';
        const demoBtn = s.fret > 0 && diagrams.fingerDemo
          ? `<button type="button" class="btn sm ghost fd-toggle${showChordDemo ? ' on' : ''}" data-goal-act="toggle-demo">👆 ${showChordDemo ? T('Neck map', 'Mapa') : T('Watch finger', 'Ver dedo')}</button>`
          : '';
        return `<div class="goal-diagram compact note-card">
          <div class="dg-head">
            <h4>${esc(U.noteName(midi))} ${stPill}</h4>
            <div class="dg-head-acts">${noteHandBtn}${demoBtn}<button type="button" class="hear-mini" data-goal-act="hear-note" data-s="${s.string}" data-f="${s.fret}" aria-label="${T('Hear note', 'Ouvir nota')}">${icon('vol')}</button></div>
          </div>
          <figure class="open-neck stepper">${neckSvg}</figure>
          <p class="sound compact-sound">${s.fret === 0
            ? T(`String <b>${U.STR[s.string]} (${U.notePt(U.OPEN[s.string])})</b> · open (no fingers!) · tap 🔊 to hear it`, `Corda <b>${U.STR[s.string]} (${U.notePt(U.OPEN[s.string])})</b> · solta (sem dedos!) · toque 🔊 para ouvir`)
            : T(`String <b>${U.STR[s.string]} (${U.notePt(U.OPEN[s.string])})</b> · Fret <b>${s.fret}</b> · 1 finger only`, `Corda <b>${U.STR[s.string]} (${U.notePt(U.OPEN[s.string])})</b> · Casa <b>${s.fret}</b> · só 1 dedo`)}</p>
        </div>`;
      }
      if (s.kind === 'melody') {
        const notes = s.notes || [[3, 0], [3, 2], [3, 3]];
        const dots = notes.map(([si, f], i) => {
          const midi = U.OPEN[si] + f;
          return f === 0
            ? { s: si, f: 0, open: true, idx: i, on: i === 0, order: i + 1 }
            : { s: si, f, fill: diagrams.pcColor(midi), text: String(f), idx: i, on: i === 0, order: i + 1 };
        });
        const neckSvg = diagrams.neck({ frets: 5, dots, label: T('3-note tune', 'Melodia de 3 notas') });
        return `<div class="goal-diagram compact note-card">
          <figure class="open-neck stepper">${neckSvg}</figure>
          <div class="melody-pills">${notes.map(([si, f], i) => {
            const midi = U.OPEN[si] + f;
            return `<button type="button" class="mel-pill${i === 0 ? ' on' : ''}" data-goal-act="hear-note" data-s="${si}" data-f="${f}" data-tab-idx="${i}">
              <span class="mel-n">${i + 1}</span>
              <b>${U.noteName(midi)}</b>
              <small>${f === 0 ? T('open', 'solta') : T(`fret ${f}`, `casa ${f}`)}</small>
            </button>`;
          }).join('')}</div>
          <p class="sound compact-sound">${T('Tap each note to hear it, then play 1 → 2 → 3 on the bottom A (Lá) string!', 'Toque cada nota para ouvir e depois toque 1 → 2 → 3 na corda de baixo A (Lá)!')}</p>
        </div>`;
      }
      if (s.kind === 'open') {
        const neckSvg = diagrams.chordNeck({ frets: [0, 0, 0, 0], fingers: [0, 0, 0, 0], midi: U.OPEN, label: 'GCEA' });
        return `<div class="goal-diagram compact"><figure class="open-neck">${neckSvg}</figure>
          <p class="sound compact-sound">${T('G (Sol) is thin and sounds higher than the C (Dó) next to it.', 'G (Sol) é fina e soa mais aguda que C (Dó) ao lado.')}</p></div>`;
      }
      if (s.kind === 'downstrum') {
        const beats = song?.beats || 4;
        const pat = beats === 3 ? 'D.D.D.' : 'D.D.D.D.';
        return `<div class="goal-diagram compact strum-card">
            ${diagrams.downstrumGuide()}
            <div class="strum-tips">
              <span><b>1</b> ${T('Relax your wrist — let your thumb pad brush G→A', 'Pulso solto — a polpa do polegar desliza de G→A')}</span>
              <span><b>2</b> ${T('Strum where the neck meets the body (not over the hole)', 'Toque onde o braço encontra o corpo (não sobre a boca)')}</span>
            </div>
          </div>
          <div class="goal-diagram compact">${diagrams.strum(pat, beats)}
            <p class="sound compact-sound"><b>${T('How to practice:', 'Como praticar:')}</b> ${T('Tap Play along, count 1–2–3–4 aloud, brush down on each number and lift back silently on “&”.', 'Toque em Tocar junto, conte 1–2–3–4 em voz alta, desça em cada número e volte sem tocar no “e”.')}</p>
          </div>`;
      }
      if (s.kind === 'chord') {
        const showStay = window.UkeProfile?.kid && chordFingerCount(s.chord) >= 2 && window.V2?.arrangeSongForKid;
        return compactChordVisual(s.chord, true, true)
          + (showStay ? `<div class="bridge-escape"><button type="button" class="link-btn" data-goal-act="stay-onefinger">${T('Switch song to 1 finger →', 'Trocar para 1 dedo →')}</button></div>` : '')
          + `<p class="legend compact-legend">${T('Dots = fingers: 1 index · 2 mid · 3 ring · 4 little', 'Bolinhas = dedos: 1 ind · 2 méd · 3 anel · 4 mín')}</p>`;
      }
      if (s.kind === 'change') {
        return `<div class="pair-stack">${s.chords.map((c) => compactChordVisual(c, true)).join('')}</div>`;
      }
      if (s.kind === 'pulse') {
        const beats = song?.beats || 4;
        const pat = beats === 3 ? 'D.D.D.' : 'D.D.D.D.';
        const firstChord = songChordList(g)[0] || 'C';
        return `<div class="goal-diagram compact">${diagrams.strum(pat, beats)}</div>${compactChordVisual(firstChord, true)}`;
      }
      // section, playthrough, rehearse
      if (s.id !== sectionStepId) { sectionStepId = s.id; sectionGroup = 0; sectionChord = null; }
      const groups = sectionBarGroups(song, s);
      sectionGroup = Math.max(0, Math.min(sectionGroup, Math.max(0, groups.length - 1)));
      const grp = groups[sectionGroup] || { name: '', bars: [] };
      const totalBars = groups.reduce((n, gr) => n + gr.bars.length, 0);
      const uniq = [...new Set(groups.flatMap((gr) => gr.bars.flatMap((b) => b.bar)))].filter((c) => CHORDS[c]);
      const shownChord = uniq.includes(sectionChord) ? sectionChord : (grp.bars[0]?.chord || uniq[0]);
      const navHTML = groups.length > 1
        ? `<div class="sec-nav" id="section-nav">
            <button type="button" class="sec-arrow" data-goal-act="section-nav" data-dir="-1" aria-label="${T('Previous part', 'Parte anterior')}">‹</button>
            <span class="sec-meta" id="section-label">${sectionMetaHTML(grp, sectionGroup, groups.length, totalBars)}</span>
            <button type="button" class="sec-arrow" data-goal-act="section-nav" data-dir="1" aria-label="${T('Next part', 'Próxima parte')}">›</button>
          </div>`
        : grp.name
          ? `<div class="sec-nav single" id="section-nav"><span class="sec-meta" id="section-label">${sectionMetaHTML(grp, 0, 1, totalBars)}</span></div>`
          : '';
      return `${navHTML}
      <div class="goal-bars compact-bars" id="section-bars">${renderGroupBars(grp, shownChord, null)}</div>
      ${uniq.length > 1 ? `<div class="chips compact-chips" id="section-chords">${uniq.map((c) => `<button type="button" class="chip sm${c === shownChord ? ' on' : ''}" data-goal-act="section-chord" data-chord="${c}">${esc(CHORDS[c].label)}</button>`).join('')}</div>` : ''}
      <div id="section-chord-box">${shownChord ? compactChordVisual(shownChord, true) : ''}</div>`;
    }

    function lessonStage(g, p) {
      const s = activeStep(g, p);
      if (!g.song && p.pending.length === 0) {
        return `<section class="stage stage-lesson">
          ${songMapStrip(g, p, 'pending')}
          <div class="stage-body center-stage">
            <article class="card">
              <h3>${T('Chords still needed', 'Ainda buscando os acordes')}</h3>
              <p class="hint">${esc(lookupError || T('You finished the foundations. Connect to fetch your song chords or choose a starter song.', 'Você concluiu as bases. Conecte-se para buscar os acordes ou escolha uma música pronta.'))}</p>
              <div class="row wrap" style="margin-top:12px">
                ${onlineLookup ? `<button type="button" class="btn sea" data-goal-act="lookup" ${lookupBusy ? 'disabled' : ''}>${T('Try again', 'Tentar de novo')}</button>` : ''}
                <button type="button" class="btn ghost" data-act="sheet" data-tab="song">${T('Song options', 'Opções da música')}</button>
              </div>
            </article>
          </div>
        </section>`;
      }
      const isKid = Boolean(window.UkeProfile?.kid);
      const stepIdx = p.steps.findIndex((x) => x.id === s.id);
      const stepBadge = stepIdx >= 0
        ? (isKid ? `⭐ ${T('Lv', 'Nv')} ${stepIdx + 1}/${p.steps.length}` : `${T('Step', 'Passo')} ${stepIdx + 1}/${p.steps.length}`)
        : T('Rehearsal', 'Ensaio');
      const canPlay = s.kind !== 'hold' && s.kind !== 'press' && s.kind !== 'toddler';
      const canMic = ['open', 'note', 'melody', 'bridge', 'chord', 'change', 'pulse'].includes(s.kind);
      const micOn = listening && liveKind === 'lesson';
      const pendingChip = !g.song ? pendingBanner(g) : '';
      const isPeeking = Boolean(previewStepId && previewStepId !== p.next.id);
      const canPrev = stepIdx > 0 || (stepIdx < 0 && p.steps.length > 0);
      const canNext = stepIdx >= 0 && stepIdx < p.steps.length - 1;
      const isMastered = (g.mastery[s.id] || 0) >= 2;
      const canSkip = canNext && !isMastered;

      const kidActionBtn = s.kind === 'toddler'
        ? `<button type="button" class="btn big kid-go" data-goal-act="toddler-strum">🎉 ${T('All 4 Strings!', 'Tocar Todas!')}</button>`
        : s.kind === 'hold'
          ? `<button type="button" class="btn big kid-go" data-goal-act="next-hold">⭐ ${T('I’m holding it! · Level Up!', 'Estou segurando! · Subir Nível!')}</button>`
          : s.kind === 'press'
            ? `<button type="button" class="btn big kid-go" data-goal-act="kid-complete">⭐ ${T('Got it! · Level Up!', 'Entendi! · Subir Nível!')}</button>`
            : `<button type="button" class="btn big kid-go" data-goal-act="kid-complete">⭐ ${T('I did it! · Level Up!', 'Consegui! · Subir Nível!')}</button>`;

      return `<section class="stage stage-lesson">
        ${songMapStrip(g, p, s.id)}
        ${pendingChip}
        <div class="stage-body">
          <div class="stage-head compact-head">
            <div class="step-ctrl-bar">
              <button type="button" class="step-ctrl-btn" data-goal-act="step-prev" ${canPrev ? '' : 'disabled'} aria-label="${T('Easier step', 'Passo mais fácil')}">‹ ${T('Easier', 'Fácil')}</button>
              <span class="step-ctrl-mid">
                <b class="eyebrow" style="margin:0">${stepBadge}</b>
                ${isPeeking ? `<button type="button" class="inline-reset" data-goal-act="back-next">↩ ${T('Current', 'Atual')}</button>` : ''}
                ${!isKid && (g.mastery[s.id] || 0) === 1 ? `<span class="grad-pill">■ □ 1/2</span>` : ''}
                ${isMastered ? `<span class="grad-pill ok">✓</span>` : ''}
              </span>
              <span class="step-ctrl-right">
                ${canSkip ? `<button type="button" class="step-ctrl-btn skip" data-goal-act="step-skip" aria-label="${T('Skip this exercise', 'Pular este exercício')}">${T('Skip', 'Pular')}</button>` : ''}
                <button type="button" class="step-ctrl-btn" data-goal-act="step-next" ${canNext ? '' : 'disabled'} aria-label="${T('Harder step', 'Passo mais difícil')}">${T('Harder', 'Difícil')} ›</button>
              </span>
            </div>
            <h2 class="lesson-title">${esc(T(s.en, s.pt))}</h2>
            <p class="cue">${esc(lessonCue(s, g.song))}</p>
          </div>
          <div id="lesson-live">${micOn ? lessonLiveMarkup(s, liveCheck) : ''}</div>
          ${micOn ? `<div class="lvl-wrap on"><div class="lvl" aria-hidden="true"><i id="lvl"></i><b id="lvlfloor"></b><span>${T('microphone level', 'nível do microfone')}</span></div></div>` : ''}
          <div class="lesson-visual${micOn ? ' dim-vis' : ''}">${lessonVisual(g, s)}</div>
          <p id="goal-audio-msg" class="hint stage-msg" role="status"></p>
        </div>
        <footer class="stage-dock">
          ${(canPlay || canMic) ? `<div class="dock-tools">
            ${canPlay ? `<button type="button" class="btn sm ghost${Player.on ? ' sea' : ''}" data-goal-act="play" id="goal-play-btn">${Player.on ? `${icon('stop')} ${T('Stop', 'Parar')}` : `${icon('play')} ${T('Play along', 'Tocar junto')}`}</button>` : ''}
            ${canMic ? `<button type="button" class="btn sm ghost${micOn ? ' listening' : ''}" data-goal-act="verify" id="goal-mic-btn">${micOn ? `${icon('stop')} ${T('Stop mic', 'Parar mic')}` : `${icon('mic')} ${T('Check mic', 'Ouvir mic')}`}</button>` : ''}
          </div>` : ''}
          ${isKid
            ? kidActionBtn
            : s.kind === 'hold'
              ? `<button type="button" class="btn big" data-goal-act="next-hold">${T('Next →', 'Próximo →')}</button>`
              : checkinOpen
                ? `<div class="checkin-reveal">
                    <div class="checkin-row">
                      <button type="button" class="btn sm" data-goal-act="check" data-result="easy">${T('Clear', 'Limpo')}</button>
                      <button type="button" class="btn sm ghost" data-goal-act="check" data-result="ok">${T('Needs work', 'Quase lá')}</button>
                      <button type="button" class="btn sm ghost" data-goal-act="check" data-result="hard">${T('Still hard', 'Difícil')}</button>
                    </div>
                    <p class="checkin-cap">${T('Self-reported check-in · honest rating adapts your plan', 'Retorno autodeclarado · resposta sincera ajusta seu plano')}</p>
                  </div>`
                : `<button type="button" class="btn big" data-goal-act="reveal-checkin">${T('I played it', 'Toquei')}</button>`}
        </footer>
      </section>`;
    }

    /* ───────── State 3: Quiet Post-Check-in Reward (ADR 0004) */
    function weekRhythmMarkup(mom) {
      const cells = mom.weekDays.map((w) => {
        const lbl = w.dow.toLocaleDateString(locale(), { weekday: 'narrow' });
        const cls = [w.on ? 'on' : '', w.isToday ? 'today' : '', w.future ? 'fut' : ''].filter(Boolean).join(' ');
        return `<div class="${cls}"><span>${lbl}</span><i>${w.on ? icon('check') : ''}</i></div>`;
      }).join('');
      const rhythmLine = mom.weeksInRhythm > 0
        ? T(`${mom.daysThisWeek}/${mom.target} days this week · ${mom.weeksInRhythm} wk in rhythm`, `${mom.daysThisWeek}/${mom.target} dias na semana · ${mom.weeksInRhythm} sem no ritmo`)
        : T(`${mom.daysThisWeek}/${mom.target} days this week`, `${mom.daysThisWeek}/${mom.target} dias esta semana`);
      return `<div class="rhythm-card">
        <div class="rhythm-head"><b>${rhythmLine}</b></div>
        <div class="week compact-week" role="img" aria-label="${esc(rhythmLine)}">${cells}</div>
      </div>`;
    }

    function rewardStage(g, p) {
      const r = rewardState;
      const isKid = Boolean(window.UkeProfile?.kid);
      const mom = computeWeeklyMomentum(g.history, today());
      const evLabel = r.evidence === 'mic'
        ? `<span class="ev mic">${icon('mic')} ${T('Mic verified', 'Verificado por mic')}</span>`
        : `<span class="ev">${T('Self-reported', 'Autodeclarado')}</span>`;

      if (isKid) {
        const finished = p.doneCount === p.steps.length;
        const unlocked = r.unlockedMilestone;
        const curMs = p.milestones?.find((m) => m.id === p.next?.milestone) || p.milestones?.find((m) => !m.complete) || p.milestones?.[p.milestones.length - 1];
        const lvUp = r.levelAfter > r.levelBefore;
        const burst = unlocked ? '🏆' : lvUp ? '⭐' : '🎉';
        const heading = unlocked
          ? T(`Mini-Goal Unlocked: ${unlocked.en}!`, `Mini-Meta Concluída: ${unlocked.pt}!`)
          : lvUp
            ? T(`LEVEL UP! Level ${r.levelAfter}`, `SUBIU DE NÍVEL! Nível ${r.levelAfter}`)
            : T('Awesome practice!', 'Ótimo treino!');
        const msBar = curMs ? `<div class="kid-ms-card">
            <div class="kid-ms-head"><span>${curMs.emoji} <b>${esc(T(curMs.en, curMs.pt))}</b></span><small>${curMs.done}/${curMs.total}</small></div>
            <div class="kid-ms-track"><i style="width:${Math.round(100 * curMs.done / Math.max(1, curMs.total))}%"></i></div>
            <p class="kid-ns-foot">🌟 ${T('North Star', 'Estrela-Guia')}: <b>${esc(g.song?.title || g.title)}</b> (${p.doneCount}/${p.steps.length})</p>
          </div>` : '';
        return `<section class="stage stage-reward stage-kid-reward">
          ${songMapStrip(g, p, p.next.id)}
          <div class="stage-body center-stage reward-body">
            <div class="reward-burst kid-burst">${burst}</div>
            ${evLabel}
            <h2 class="reward-title kid-lv-title">${esc(heading)}</h2>
            <p class="grad-line">${esc(T(r.step.en, r.step.pt))} ✓</p>
            ${msBar}
            <div class="next-mm">
              <small>${finished ? T('Song complete', 'Música concluída') : T('Next quick level', 'Próximo nível rápido')}</small>
              <b>${esc(finished ? g.title : T(p.next.en, p.next.pt))}</b>
            </div>
            ${window.V2 && !finished ? `<button type="button" class="btn ghost island-invite" data-goal-act="island">🏝️ ${T('Play on Ukulele Island', 'Jogar na Ilha do Ukulele')} →</button>` : ''}
          </div>
          <footer class="stage-dock">
            <div class="kid-reward-dock">
              <button type="button" class="btn sm ghost" data-goal-act="retry-step">← ${T('Again', 'Repetir')}</button>
              <button type="button" class="btn big kid-go" data-goal-act="${finished ? 'island' : 'continue'}">${finished ? T('Back to the island →', 'Voltar à ilha →') : T('Next Level →', 'Próximo Nível →')}</button>
            </div>
          </footer>
        </section>`;
      }

      const badge = r.result === 'hard' ? '🌱' : r.evidence === 'mic' ? '🎤' : '🌺';
      const grad = r.masteryAfter >= 2
        ? { pips: '■ ■', txt: T('Locked in!', 'Dominado!') }
        : r.masteryAfter === 1
          ? { pips: '■ □', txt: T('1 more clean play to lock it in', 'Mais 1 treino limpo para dominar') }
          : { pips: '□ □', txt: T('Saved to repeat — consolidation is progress', 'Fica para repetir — consolidar é progresso') };
      const bonusDone = r.bonusScore != null;
      const showSafari = r.showSafariHint && window.PWA && !matchMedia('(display-mode: standalone)').matches && navigator.standalone !== true;

      return `<section class="stage stage-reward">
        ${songMapStrip(g, p, p.next.id)}
        <div class="stage-body center-stage reward-body">
          <div class="reward-burst">${badge}</div>
          ${evLabel}
          <h2 class="reward-title">${esc(T(r.step.en, r.step.pt))}</h2>
          <p class="grad-line"><span class="grad-pips">${grad.pips}</span> ${grad.txt}</p>
          <div class="next-mm">
            <small>${T('Up next', 'Próximo passo')}</small>
            <b>${esc(T(p.next.en, p.next.pt))}</b>
          </div>
          ${weekRhythmMarkup(mom)}
          ${bonusDone
            ? `<div class="bonus-done">⚡ ${T(`Bonus done: ${r.bonusScore} switches`, `Bônus feito: ${r.bonusScore} trocas`)}${r.bonusEvidence === 'mic' ? ' · ' + T('Mic verified', 'Verificado por mic') : ''}${r.bonusBest ? ' · ' + T('New best!', 'Novo recorde!') : ''}</div>`
            : r.showBonus && r.bonusPair
              ? `<button type="button" class="bonus-card" data-goal-act="start-bonus">
                  <span class="bonus-ic">${icon('bolt')}</span>
                  <span class="bonus-txt"><b>${T('30s Bonus Jam', 'Desafio Relâmpago · 30s')}</b><small>${esc(CHORDS[r.bonusPair[0]].sym)} ⇄ ${esc(CHORDS[r.bonusPair[1]].sym)} · ${T('hands-free mic counter', 'contagem automática no mic')}</small></span>
                  <span class="bonus-go">→</span>
                </button>`
              : window.V2
                ? `<div class="v2-nudge"><button type="button" class="link-btn" data-v2-act="open-drill" data-id="${V2.dailyDrill(state(), today()).id}">⚡ ${T('2-min Skill Boost', 'Treino Rápido · 2 min')}</button><span class="dot-sep">·</span><button type="button" class="link-btn" data-v2-act="open-jam">🎸 ${T('Family Jam', 'Em Família')}</button></div>`
                : ''}
          ${showSafari ? `<button type="button" class="safari-tip" data-act="sheet" data-tab="diary">${T('Tip: keep progress safe — export backup or add to Home Screen →', 'Dica: proteja seu progresso — exporte cópia ou adicione à Tela de Início →')}</button>` : ''}
        </div>
        <footer class="stage-dock">
          <div class="reward-dock">
            <button type="button" class="btn sm ghost" data-goal-act="retry-step">← ${T('Again', 'Repetir')}</button>
            <button type="button" class="btn" data-goal-act="done-today">${T('Done for today', 'Fim por hoje')}</button>
            <button type="button" class="btn sm ghost" data-goal-act="continue">${T('Next', 'Próximo')} →</button>
          </div>
        </footer>
      </section>`;
    }

    /* ───────── State 4: Inline 30s Hands-Free Bonus Chord-Change Jam */
    function bonusReadout(b) {
      const [a, c] = b.pair;
      if (!b.running) return T(`Press Start, then switch between ${CHORDS[a].sym} and ${CHORDS[c].sym} — the mic counts automatically.`, `Toque em Começar e alterne entre ${CHORDS[a].sym} e ${CHORDS[c].sym} — o microfone conta sozinho.`);
      if (b.manual) return T('Tap the counter after each clean switch (manual mode).', 'Toque no contador a cada troca limpa (modo manual).');
      const chk = b.check;
      if (!chk?.last) return T(`Listening… strum ${CHORDS[a].sym} or ${CHORDS[c].sym} to start`, `Ouvindo… toque ${CHORDS[a].sym} ou ${CHORDS[c].sym} para começar`);
      return T(`Heard ${CHORDS[chk.last].sym} ✓ · now play ${CHORDS[chk.next].sym}`, `Ouvi ${CHORDS[chk.last].sym} ✓ · agora toque ${CHORDS[chk.next].sym}`);
    }

    function bonusStage(g, p) {
      const [a, b] = bonus.pair;
      const key = [a, b].sort().join(':');
      const rec = (state().changes || {})[key];
      const last = bonus.check?.last || null;
      const next = bonus.check?.next || null;
      return `<section class="stage stage-bonus">
        ${songMapStrip(g, p, p.next.id)}
        <div class="stage-body center-stage">
          <div class="stage-head">
            <p class="eyebrow">⚡ ${T('30s Bonus Jam', 'Desafio Relâmpago · 30s')}</p>
            <h2>${esc(CHORDS[a].label)} ⇄ ${esc(CHORDS[b].label)}</h2>
            <p class="cue">${T('Hands on the ukulele — the microphone counts every clean switch.', 'Mãos no ukulele — o microfone conta cada troca limpa.')}</p>
          </div>
          <div class="mini-row bonus-minis">${[a, b].map((c) => `<button type="button" class="mini${last === c ? ' heard' : next === c ? ' target' : ''}" data-bonus-chord="${c}" data-act="peek" data-id="${c}">${diagrams.chordChart(CHORDS[c])}<span>${CHORDS[c].label}</span></button>`).join('')}</div>
          <div class="chg-board${bonus.running ? ' run' : ''}" id="bonus-board"${bonus.manual && bonus.running ? ' data-goal-act="bonus-manual-tap" role="button" tabindex="0"' : ''}>
            <span class="left" id="bonus-left">${bonus.left} s</span>
            <b id="bonus-n">${bonus.n}</b>
            <small id="bonus-lbl">${bonusReadout(bonus)}</small>
          </div>
          ${!bonus.manual ? `<div class="lvl-wrap${bonus.running ? ' on' : ''}"><div class="lvl" aria-hidden="true"><i id="lvl"></i><b id="lvlfloor"></b><span>${T('microphone level', 'nível do microfone')}</span></div></div>` : ''}
          <p class="hint" id="bonus-msg" role="status">${bonus.error || (rec ? `${T('Best', 'Recorde')}: <b>${rec.best}</b>${rec.evidence === 'mic' ? ' 🎤' : ''}` : T('No record yet for this pair.', 'Sem recorde ainda para este par.'))}</p>
        </div>
        <footer class="stage-dock">
          ${bonus.manual && bonus.running
            ? `<button type="button" class="btn big" data-goal-act="bonus-manual-tap">${T('+1 Clean switch', '+1 Troca limpa')}</button>`
            : `<button type="button" class="btn big${bonus.running ? ' listening' : ''}" data-goal-act="bonus-start">
                ${bonus.running ? `${icon('stop')} ${T('Finish now', 'Encerrar agora')}` : `${icon('mic')} ${T('Start listening (30 s)', 'Começar a ouvir (30 s)')}`}
              </button>`}
          <div class="dock-links">
            ${!bonus.running && !bonus.manual ? `<button type="button" class="link-btn" data-goal-act="bonus-manual">${T('No mic? Count manually', 'Sem mic? Contar na mão')}</button><span class="dot-sep" aria-hidden="true">·</span>` : ''}
            <button type="button" class="link-btn" data-goal-act="skip-bonus">${T('Back to summary', 'Voltar ao resumo')}</button>
          </div>
        </footer>
      </section>`;
    }

    /* ───────── State 5: Peaceful Done-for-Today Screen */
    function restStage(g, p) {
      const mom = computeWeeklyMomentum(g.history, today());
      return `<section class="stage stage-rest">
        ${songMapStrip(g, p, p.next.id)}
        <div class="stage-body center-stage reward-body">
          <div class="reward-burst rest-burst">🌴</div>
          <p class="eyebrow">${T('Session complete', 'Sessão concluída')}</p>
          <h2 class="reward-title">${T('Good work today.', 'Bom treino hoje.')}</h2>
          <p class="cue">${T('Short daily sessions beat cramming. See you next time.', 'Sessões curtas vencem maratonas. Até a próxima.')}</p>
          <div class="next-mm">
            <small>${T('Up next', 'Próximo passo')}</small>
            <b>${esc(T(p.next.en, p.next.pt))}</b>
          </div>
          ${weekRhythmMarkup(mom)}
        </div>
        <footer class="stage-dock">
          <button type="button" class="btn ghost big" data-goal-act="continue">${T('Practice one more step', 'Praticar mais um passo')}</button>
        </footer>
      </section>`;
    }

    /* ───────── Drawer Tab: Full Song Plan, Roadmap & Settings (tucked away!) */
    function planSheet() {
      const g = goal();
      if (!g) return `<p class="hint">${T('No active song yet.', 'Nenhuma música ativa ainda.')}</p>`;
      const p = plan(g, today());
      const total = p.steps.length * 2, earned = p.steps.reduce((n, s) => n + Math.min(2, g.mastery[s.id] || 0), 0);
      const percent = total ? Math.round(100 * earned / total) : 0;
      const forecast = !g.song ? T('Chords pending', 'Buscando acordes')
        : p.days === 0 ? T('Target date passed — pick a new date', 'A data passou — escolha outra')
          : p.remaining === 0 ? T('Ready for rehearsal', 'Pronto para ensaiar')
            : p.remaining <= p.capacity ? T('Beginner version is feasible', 'Versão iniciante é viável')
              : T(`Tight date — needs ~${p.requiredDays} days at ${g.minutes} min/day`, `Data apertada — precisa de ~${p.requiredDays} dias com ${g.minutes} min/dia`);
      const src = g.song?.source ? `<a href="${esc(g.song.source)}" target="_blank" rel="noopener noreferrer">${T('Chord source', 'Fonte dos acordes')}</a>` : T('Source pending', 'Fonte pendente');
      const curStep = activeStep(g, p);

      const isKid = Boolean(window.UkeProfile?.kid);
      const doneSteps = p.steps.filter((s) => (g.mastery[s.id] || 0) >= 2).length;
      const shortStep = (s) => {
        if (s.kind === 'hold') return T('Hold', 'Postura');
        if (s.kind === 'press') return T('Press 1', '1 Dedo');
        if (s.kind === 'note') return s.fret === 0 ? `${U.STR[s.string]}0` : `${U.STR[s.string]}${s.fret}`;
        if (s.kind === 'melody') return T('3 Notes', '3 Notas');
        if (s.kind === 'open') return T('Strings', 'Cordas');
        if (s.kind === 'strum' || s.kind === 'downstrum') return T('Strum', 'Batida');
        if (s.kind === 'chord') return s.chord === 'Fadd9' ? 'F9' : s.chord;
        if (s.kind === 'change') return (s.chords || []).map((c) => c === 'Fadd9' ? 'F9' : c).join('↔');
        if (s.kind === 'section') return String(g.song?.sections?.[s.section]?.name || T('Part', 'Parte')).slice(0, 10);
        if (s.kind === 'playthrough') return T('Full Song', 'Completa');
        return String(T(s.en, s.pt)).slice(0, 10);
      };
      const pathNodes = p.steps.map((s) => {
        const m = g.mastery[s.id] || 0;
        const st = s.id === curStep.id ? 'current' : m >= 2 ? 'mastered' : m === 1 ? 'done' : 'todo';
        const stColor = (s.sticker && U.STICKERS?.[s.sticker]?.hex) || (s.chord && U.chordStickers?.(s.chord)?.[0]?.hex);
        return {
          label: T(s.en, s.pt),
          short: shortStep(s),
          status: st,
          color: stColor || '',
          attrs: `data-goal-act="jump-step" data-step="${esc(s.id)}"`,
        };
      });
      const adventureHTML = diagrams.adventurePath ? diagrams.adventurePath({
        theme: 'island',
        profileId: window.UkeProfile?.id || 'edu',
        goalText: doneSteps >= p.steps.length ? '🏆 ' + T('Ready to perform the whole song!', 'Pronto para tocar a música inteira!') : '🎯 ' + T(curStep.en, curStep.pt),
        progressText: isKid ? `⭐ ${T('Lv', 'Nv')} ${p.level}/${p.steps.length}` : `${doneSteps}/${p.steps.length}`,
        nodes: pathNodes,
        allDone: doneSteps >= p.steps.length,
      }) : '';

      const milestonesHTML = isKid && p.milestones?.length ? `<article class="card compact-card">
        <h4>🏆 ${T('Easy Mini-Goals', 'Mini-Metas Fáceis')} <small>${T('tap any goal to jump in', 'toque em qualquer meta')}</small></h4>
        <div class="ms-grid">${p.milestones.map((m) => {
          const firstTodo = m.steps.find((st) => (g.mastery[st.id] || 0) < 2) || m.steps[0];
          const activeMs = curStep?.milestone === m.id;
          return `<button type="button" class="ms-card${m.complete ? ' done' : activeMs ? ' cur' : ''}" data-goal-act="jump-step" data-step="${esc(firstTodo.id)}">
            <span class="ms-em">${m.complete ? '🏆' : m.emoji}</span>
            <span class="ms-body">
              <b>${esc(T(m.en, m.pt))}</b>
              <span class="ms-bar"><i style="width:${Math.round(100 * m.done / Math.max(1, m.total))}%"></i></span>
            </span>
            <span class="ms-cnt">${m.done}/${m.total}</span>
          </button>`;
        }).join('')}</div>
      </article>` : '';

      return `${inGarden() ? garden.map(g, true) : `<div class="sheet-song-hero${isKid ? ' kid-hero' : ''}">
        <p class="eyebrow">${isKid ? '🌟 ' + T('North Star Song (Ultimate Goal)', 'Música Estrela-Guia (Meta Final)') : T('Active song goal', 'Meta musical ativa')}</p>
        <h3>${esc(g.song?.title || g.title)}</h3>
        ${g.song?.artist || g.artist ? `<p class="hint">${esc(g.song?.artist || g.artist)}</p>` : ''}
        <div class="sheet-stats">
          ${isKid
            ? `<span>⭐ <b>${T('Level', 'Nível')} ${p.level}</b> / ${p.steps.length}</span>
               <span>🏆 <b>${p.milestones.filter((m) => m.complete).length}/${p.milestones.length}</b> ${T('mini-goals', 'mini-metas')}</span>
               <span><b>${percent}%</b></span>`
            : `<span><b>${p.days}</b> ${T('days left', 'dias')} (${dateLabel(g.date)})</span>
               <span><b>${g.minutes}</b> ${T('min/day', 'min/dia')}</span>
               <span><b>${percent}%</b></span>`}
        </div>
        <p class="forecast-line">${isKid ? T('Start with easy 1-finger levels below — every star brings you closer!', 'Comece pelos níveis fáceis de 1 dedo abaixo — cada estrela aproxima você!') : forecast}</p>
      </div>
      ${milestonesHTML}
      <article class="card compact-card">
        <h4>🗺️ ${isKid ? T('Level Adventure Path', 'Trilha de Níveis') : T('Song Adventure Path', 'Trilha da Música')} <small>${T('tap any stone to jump in', 'toque em qualquer pedra')}</small></h4>
        ${adventureHTML}
        <details class="ap-list-toggle">
          <summary>${T('All steps list', 'Lista de todos os passos')} (${p.steps.length})</summary>
          <ol class="roadmap-list">${p.steps.map((s, idx) => {
            const m = g.mastery[s.id] || 0;
            const skipped = Boolean(g.skipped?.[s.id] && m < 2);
            const badge = m >= 2 ? '✓' : skipped ? '↷' : m === 1 ? '◐' : s.id === curStep.id ? '●' : '○';
            return `<li><button type="button" class="roadmap-btn${m >= 2 ? ' done' : ''}${s.id === curStep.id ? ' cur' : ''}" data-goal-act="jump-step" data-step="${esc(s.id)}"><i>${badge}</i><span>${isKid ? `<small class="rm-lv">${T('Lv', 'Nv')} ${idx + 1}</small> ` : ''}${esc(T(s.en, s.pt))}${skipped ? ` <small class="rm-skip">(${T('skipped', 'pulado')})</small>` : ''}</span></button></li>`;
          }).join('')}</ol>
        </details>
      </article>`}
      ${g.song ? `<article class="card compact-card">
        <div class="goal-facts">
          <span>${src}</span>
          <span>${T('Key', 'Tom')}: ${esc(g.song.key || '—')}${g.song.originalKey && g.song.originalKey !== g.song.key ? ` (${T('from', 'de')} ${esc(g.song.originalKey)})` : ''}</span>
          <span>${inGarden() ? Garden.course(g).meter+'/4 · '+Garden.course(g).tempo.join(' / ')+' BPM' : `${g.song.beats}/4 · ${g.song.tempo} BPM`}</span>
          ${g.song.strum ? `<span>${esc(g.song.strum)}</span>` : ''}
        </div>
        ${g.song.coverage !== 'full' ? `<p class="goal-alert">${T('Sourced beginner excerpt. Full recording may have more sections.', 'Trecho iniciante com fonte. A gravação completa pode ter mais partes.')}</p>` : ''}
        <p class="hint" style="margin:6px 0 0">${T('Remaining practice', 'Treino restante')}: <b>${p.remaining} min</b></p>
        ${window.V2 ? `<div class="tier-box">
          <small class="tier-lbl">${T('Song Groove / Tier', 'Nível e Batida da Música')}</small>
          <div class="chips sm-chips">${[['', T('Basic Down', 'Básico Baixo')], ['island', T('Island', 'Ilha')], ['reggae', 'Reggae'], ['chuck', T('Chuck', 'Abafado')], ['xote', 'Xote'], ['baiao', 'Baião']].map(([gid, lbl]) => `<button type="button" class="chip${(g.grooveOverride || '') === gid ? ' on' : ''}" data-goal-act="set-groove" data-g="${gid}">${lbl}</button>`).join('')}</div>
          <div class="row wrap" style="margin-top:8px">
            <button type="button" class="btn sm ghost" data-goal-act="toggle-onefinger">${g.fullSong ? T('Restore full chords', 'Voltar acordes completos') : '☝️ ' + T('1-Finger Kid Version', 'Versão 1 Dedo (Crianças)')}</button>
            <button type="button" class="btn sm sea" data-v2-act="open-jam">🎸 ${T('Family Jam', 'Tocar em Família')}</button>
          </div>
        </div>` : ''}
      </article>` : ''}
      <details class="card compact-card goal-edit">
        <summary>${T('Change date or minutes', 'Alterar data ou minutos')}</summary>
        <form id="goal-edit">
          <div class="goal-fields compact-fields">
            <label>${T('Play it by', 'Tocar até')}<input name="date" type="date" min="${today()}" value="${esc(g.date)}" required></label>
            <label>${T('Min / day', 'Min / dia')}<select name="minutes">${[5, 10, 15, 20].map((m) => `<option value="${m}"${m === g.minutes ? ' selected' : ''}>${m}</option>`).join('')}</select></label>
          </div>
          <button class="btn sea sm" type="submit">${T('Save and replan', 'Salvar e replanejar')}</button>
        </form>
      </details>
      <article class="card compact-card session-box">
        <small class="tier-lbl">${T('Session length (hard stop)', 'Duração da sessão (para sozinho)')}</small>
        <div class="chips sm-chips">${[[0, T('Off', 'Sem limite')], [1, '1 min'], [3, '3 min'], [5, '5 min'], [10, '10 min']].map(([m, lbl]) => `<button type="button" class="chip${(state().sessionMin || 0) === m ? ' on' : ''}" data-act="set-session" data-min="${m}">${lbl}</button>`).join('')}</div>
        <p class="hint">${T('When time is up, the app stops and asks for a little practice away from the screen.', 'Quando o tempo acaba, o app para e pede um pouco de treino longe da tela.')}</p>
      </article>
      <div class="row wrap goal-tools">
        <button type="button" class="btn sm ghost danger" data-goal-act="remove">${T('Switch song', 'Trocar de música')}</button>
      </div>`;
    }

    function headerMeta() {
      const g = goal();
      if (!g) return null;
      const p = plan(g, today());
      const isKid = Boolean(window.UkeProfile?.kid);
      return {
        title: isKid && !inGarden() ? `🌟 ${g.song?.title || g.title}` : (g.song?.title || g.title),
        days: inGarden() ? `${p.doneCount}/${p.steps.length}` : isKid ? `${T('Lv', 'Nv')} ${p.level}/${p.steps.length}` : `${p.days}${T('d', 'd')}`,
        tuned: isTunedToday(g),
        showTuneBtn: !needsTuning(g),
      };
    }

    function view() {
      const g = goal();
      if (!g) return setup();
      const p = plan(g, today());
      if (needsTuning(g)) return tunerStage(g, p);
      if (inGarden()) return garden.view(g);
      if (bonus) return bonusStage(g, p);
      if (rewardState) return rewardStage(g, p);
      if (restMode) return restStage(g, p);
      return lessonStage(g, p);
    }

    function submit(form) {
      const fd = new FormData(form), title = String(fd.get('title') || '').trim(), date = String(fd.get('date') || '');
      if (!title || daysBetween(today(), date) < 0) return;
      const artist = String(fd.get('artist') || '').trim();
      const found = catalog.find((s) => sameTitle(s.title, title) && (!artist || norm(s.artist).includes(norm(artist))));
      lookupStarted = false; lookupError = '';
      forceTuner = false; checkinOpen = false; previewStepId = null; rewardState = null; restMode = false; bonus = null; sectionChord = null;
      state().goal = {
        title,
        artist: String(fd.get('artist') || '').trim(),
        date,
        minutes: Math.max(5, Math.min(20, Number(fd.get('minutes')) || 15)),
        skill: { tune: false, strum: false, chords: [] },
        song: found ? parseSong(found) : null,
        mastery: {},
        history: [],
        tunedOn: null,
      };
      state().onboarded = true;
      save(); render();
    }

    function edit(form) {
      const g = goal(), fd = new FormData(form), date = String(fd.get('date') || '');
      if (!g || !date || daysBetween(today(), date) < 0) return;
      g.date = date;
      g.minutes = Math.max(5, Math.min(20, Number(fd.get('minutes')) || g.minutes));
      save(); render();
      if (window.UI) UI.toast(T('Plan updated.', 'Plano atualizado.'));
    }

    function finishLessonCheckin(g, s, result, evidence, rec) {
      const isKid = Boolean(window.UkeProfile?.kid);
      const beforePlan = plan(g, today());
      const levelBefore = beforePlan.level;
      const prevMastery = g.mastery[s.id] || 0;
      const prevMs = isKid && s.milestone ? beforePlan.milestones.find((m) => m.id === s.milestone) : null;
      const wasMsDone = Boolean(prevMs?.complete);

      if (s.id !== 'rehearse') {
        g.mastery[s.id] = Math.min(2, prevMastery + (result === 'easy' ? 2 : result === 'ok' ? 1 : 0));
        if (g.mastery[s.id] >= 2 && g.skipped?.[s.id]) delete g.skipped[s.id];
      }
      if (isKid && prevMastery < 2 && (g.mastery[s.id] || 0) >= 2) {
        const S = state();
        S.v2 ||= { mastery: {}, stickersEarned: 0, history: [], hunterBest: 0 };
        S.v2.stickersEarned = (S.v2.stickersEarned || 0) + 1;
      }
      g.history.push({ date: today(), id: s.id, title: s.en, result, evidence, rec });
      if (window.UkeLog) UkeLog.log('checkin', { song: g.title, step: s.id, result: result, evidence: evidence });
      save();
      const afterPlan = plan(g, today());
      const afterMs = isKid && s.milestone ? afterPlan.milestones.find((m) => m.id === s.milestone) : null;
      const unlockedMilestone = Boolean(afterMs && !wasMsDone && afterMs.complete) ? afterMs : null;

      const nonTuningCount = g.history.filter((h) => h.id !== 'tuning').length;
      const bonusPair = pickBonusPair(g, s);
      const eligibleBonus = Boolean(!isKid && bonusPair && result !== 'hard' && ['chord', 'change', 'section'].includes(s.kind) && nonTuningCount >= 2 && g.lastBonusDate !== today());
      const showBonus = eligibleBonus && Math.random() < 0.35;
      if (showBonus) { g.lastBonusDate = today(); save(); }
      const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
      checkinOpen = false;
      previewStepId = null;
      restMode = false;
      rewardState = {
        step: s,
        result,
        evidence,
        masteryAfter: g.mastery[s.id] || 0,
        levelBefore,
        levelAfter: afterPlan.level,
        unlockedMilestone,
        bonusPair,
        showBonus,
        bonusScore: null,
        bonusBest: false,
        showSafariHint: isIOS && nonTuningCount >= 2,
      };
      render();
      if (result !== 'hard') {
        if (chime) chime();
        if (window.UI) { UI.confetti(); UI.buzz([20, 40, 20]); }
      }
    }

    async function finishBonus() {
      if (!bonus) return;
      if (bonus.int) clearInterval(bonus.int);
      if (bonus.check) bonus.check.flush();
      const n = bonus.check ? bonus.check.count : bonus.n;
      const evidence = bonus.manual ? 'self' : 'mic';
      const { pair } = bonus;
      if (listening && liveKind === 'bonus') { listening = false; liveKind = null; await Mic.stop(); }
      const key = [...pair].sort().join(':');
      const S = state();
      S.changes ||= {};
      const old = S.changes[key];
      const best = Math.max(n, old ? old.best : 0);
      const isBest = n > 0 && (!old || n > old.best);
      if (n > 0) {
        S.changes[key] = { best, last: n, on: today(), evidence };
        save();
      }
      bonus = null;
      if (rewardState) { rewardState.bonusScore = n; rewardState.bonusBest = isBest; rewardState.bonusEvidence = evidence; }
      Snd.click(0, true);
      if (window.UI) { UI.buzz([30, 60, 30]); if (isBest) UI.confetti(); }
      render();
    }

    function highlightChordCards(chordId, barIdx) {
      document.querySelectorAll('.goal-diagram[data-chord]').forEach((el) => el.classList.toggle('active-play', Boolean(chordId) && el.dataset.chord === chordId));
      document.querySelectorAll('.bar-chip[data-bi]').forEach((el) => el.classList.toggle('active-play', barIdx != null ? Number(el.dataset.bi) === barIdx : Boolean(chordId) && el.dataset.chord === chordId));
    }

    async function action(b) {
      const act = b.dataset.goalAct;
      if (act === 'start-garden') {
        const course=window.SongBook.find(s=>s.id===b.dataset.course);
        const song = catalog.find(s => s.title === course?.title && s.kidPack);
        if (song && !goal()) {
          const previous=state().previousJourneys || [];
          const i=previous.findLastIndex(j=>j.goal?.song?.title===song.title && Garden.matches(j.goal));
          if(i>=0) {
            state().goal=previous.splice(i,1)[0].goal;
            state().onboarded=true;
            save(); render(); return;
          }
          const form = document.querySelector('#goal-setup');
          form.elements.title.value = song.title;
          form.elements.artist.value = song.artist;
          submit(form);
        }
        return;
      }
      if (act === 'pick-song') { selectSong(b.dataset.title, b.dataset.artist || '', b); return; }
      const g = goal(); if (!g) return;

      if (act === 'bridge-step' || act === 'bridge-hear') {
        const s = activeStep(g, plan(g, today()));
        if (s.kind !== 'bridge' || listening || Player.on) return;
        if (act === 'bridge-step') {
          bridgeStep = Number(b.dataset.i);
          render();
          document.querySelector('.bridge-steps [aria-pressed="true"]')?.focus({preventScroll:true});
          return;
        }
        Snd.ensure();
        await Snd.load();
        if (!b.isConnected || listening || Player.on) return;
        const dots = chordDemoSteps(s.chord), notes = CHORDS[s.chord].midi;
        const d = bridgeStep === 0 ? dots[0] : bridgeStep === 1 ? dots.find(x=>x.finger!==dots[0].finger) : null;
        const t = Snd.ensure().currentTime + 0.02;
        bridgeQuietUntil = performance.now() + 1600;
        if (d) Snd.pluck(notes[d.s], t, 0.32, 1.2);
        else Snd.strum(notes, t, 'D');
        return;
      }
      if (act === 'garden' && inGarden()) { garden.action(b, g); return; }
      if (act === 'open-tuner') {
        stopAudioAndMic();
        forceTuner = true; rewardState = null; restMode = false; bonus = null; checkinOpen = false;
        if (goTab) goTab('song'); else render();
        return;
      }

      if (act === 'tune-voice') {
        const voices = window.speechSynthesis?.getVoices() || [];
        const local = voices.find(v => v.localService && /^pt[-_]BR/i.test(v.lang));
        if (!local && !voice) { UI.toast(T('Install a Brazilian Portuguese voice on this device first.', 'Instale uma voz em português do Brasil neste aparelho.')); return; }
        voice = voice ? null : local;
        stopVoice();
        render(); return;
      }
      if (act === 'tune-string') {
        stopVoice();
        const sIdx = Number(b.dataset.s);
        if (listening) { listening = false; await Mic.stop(); liveCheck = null; liveKind = null; }
        Player.stop();
        playingString = sIdx;
        document.querySelectorAll('.tpad').forEach((el, idx) => el.classList.toggle('ring', idx === sIdx));
        await Snd.string(sIdx);
        if (Snd.mode === 'synth') {
          const msg = document.querySelector('#goal-audio-msg');
          if (msg) msg.textContent = T('Recorded sound unavailable; using synthetic backup.', 'Som gravado indisponível; usando som sintético.');
        }
        setTimeout(() => { if (playingString === sIdx) { playingString = -1; document.querySelectorAll('.tpad.ring').forEach((el) => el.classList.remove('ring')); } }, 900);
        return;
      }

      if (act === 'tune-play') {
        stopVoice();
        if (listening) { listening = false; await Mic.stop(); liveCheck = null; liveKind = null; }
        if (Player.on) {
          Player.stop(); playingString = -1;
          document.querySelectorAll('.tpad.ring').forEach((el) => el.classList.remove('ring'));
          b.innerHTML = `${icon('play')} ${T('Hear all 4', 'Ouvir as 4')}`;
          return;
        }
        b.innerHTML = `${icon('stop')} ${T('Stop', 'Parar')}`;
        await Player.start({ notes: [[0, 0], [1, 0], [2, 0], [3, 0]] }, 66, {
          click: false,
          onSlot: (idx) => {
            playingString = idx;
            document.querySelectorAll('.tpad').forEach((el, i) => el.classList.toggle('ring', i === idx));
          },
        });
        if (Snd.mode === 'synth') {
          const msg = document.querySelector('#goal-audio-msg');
          if (msg) msg.textContent = T('Recorded sound unavailable; using synthetic backup.', 'Som gravado indisponível; usando som sintético.');
        }
        return;
      }

      if (act === 'tune-self') {
        stopAudioAndMic();
        g.tunedOn = today();
        forceTuner = false;
        checkinOpen = false;
        g.history.push({ date: today(), id: 'tuning', title: 'Tune GCEA', result: 'tuned', evidence: 'self' });
        if (window.UkeLog) UkeLog.log('checkin', { song: g.title, step: 'tuning', result: 'tuned', evidence: 'self' });
        save(); render(); return;
      }

      if (act === 'tune-verify') {
        stopVoice();
        const msg = document.querySelector('#goal-audio-msg');
        if (listening && liveKind === 'tune') {
          listening = false; liveCheck = null; liveKind = null;
          await Mic.stop(); render(); return;
        }
        Player.stop(); playingString = -1;
        liveCheck = makeCheck({ k: 'tune' });
        liveKind = 'tune';
        let okBefore = [false, false, false, false];
        try {
          listening = true; frameN = 0;
          render();
          await Mic.start(async (frame) => {
            if (!listening || liveKind !== 'tune' || !liveCheck || speaking || performance.now() < quietUntil) return;
            liveCheck.feed(frame);
            if (showLevel) showLevel(frame);
            // One crisp high confirmation ding per string lock; full chime only when all 4 strings lock.
            const okNow = (liveCheck.ok || []).slice();
            if (okNow.some((v, i) => v && !okBefore[i]) && !liveCheck.done) {
              if (window.UI) UI.buzz([18]);
              if (window.Snd && Snd.pluck) Snd.pluck(84, Snd.ensure().currentTime + 0.01, 0.25, 0.45);
            }
            tuneCue(liveCheck, okNow.some((v, i) => v && !okBefore[i]));
            okBefore = okNow;
            if (liveCheck.done) {
              listening = false; liveKind = null;
              await Mic.stop();
              g.tunedOn = today(); forceTuner = false; checkinOpen = false;
              g.history.push({ date: today(), id: 'tuning', title: 'Tune GCEA', result: 'tuned', evidence: 'mic' });
              if (window.UkeLog) UkeLog.log('checkin', { song: g.title, step: 'tuning', result: 'tuned', evidence: 'mic' });
              save();
              if (chime) chime();
              if (window.UI) { UI.buzz([20, 40, 20]); UI.toast(T('✓ Tuned with microphone!', '✓ Afinado pelo microfone!')); }
              liveCheck = null;
              render();
              return;
            }
            if (++frameN % 3 === 0) {
              const box = document.querySelector('#tuner-live');
              if (box) box.innerHTML = tunerLiveMarkup(liveCheck);
            }
          }, false);
        } catch {
          listening = false; liveCheck = null; liveKind = null;
          render();
          const m = document.querySelector('#goal-audio-msg');
          if (m) m.textContent = T('Microphone blocked. Tap a string to tune by ear, or tap "Already in tune".', 'Microfone bloqueado. Toque nas cordas para afinar de ouvido ou toque em "Já está afinado".');
        }
        return;
      }

      if (act === 'play') {
        const p = plan(g, today()), s = activeStep(g, p);
        if (Player.on) {
          Player.stop();
          highlightChordCards(null, null);
          if (sectionChord) document.querySelectorAll('#section-bars .bar-chip').forEach((el) => el.classList.toggle('on', el.dataset.chord === sectionChord));
          document.querySelectorAll('.slot.on').forEach((el) => el.classList.remove('on'));
          b.innerHTML = `${icon('play')} ${T('Play along', 'Tocar junto')}`;
          b.classList.remove('sea');
          if (s.kind === 'bridge') render();
          return;
        }
        if (listening) {
          listening = false; liveCheck = null; liveKind = null;
          await Mic.stop();
          render();
          b = document.querySelector('#goal-play-btn') || b;
        }
        b.innerHTML = `${icon('stop')} ${T('Stop', 'Parar')}`;
        b.classList.add('sea');
        const spec = playSpec(g, s);
        if (spec.notes) {
          await Player.start({ notes: spec.notes }, spec.bpm, {
            click: spec.click,
            onSlot: (idx) => {
              document.querySelectorAll('.stage-lesson [data-tab-idx]').forEach((el) => el.classList.toggle('on', Number(el.dataset.tabIdx) === idx));
            },
          });
          return;
        }
        let lastGroup = -1;
        let lastChord = null;
        await Player.start({ seq: spec.seq, pat: spec.pat }, spec.bpm, {
          click: spec.click,
          onSlot: (slot, ci) => {
            document.querySelectorAll('.slot').forEach((el) => el.classList.toggle('on', Number(el.dataset.slot) === slot));
            if (spec.entries?.length) {
              const entry = spec.entries[ci];
              if (entry) {
                if (entry.groupIdx !== lastGroup) {
                  lastGroup = entry.groupIdx;
                  sectionGroup = entry.groupIdx;
                  const grp = spec.groups[entry.groupIdx];
                  const lblEl = document.querySelector('#section-label');
                  const barsEl = document.querySelector('#section-bars');
                  if (lblEl && grp) lblEl.innerHTML = sectionMetaHTML(grp, entry.groupIdx, spec.groups.length, spec.entries.length);
                  if (barsEl && grp) barsEl.innerHTML = renderGroupBars(grp, entry.chord, entry.bi);
                }
                if (entry.chord !== lastChord) {
                  lastChord = entry.chord;
                  sectionChord = entry.chord;
                  const box = document.querySelector('#section-chord-box');
                  if (box && CHORDS[entry.chord]) box.innerHTML = compactChordVisual(entry.chord, true);
                  document.querySelectorAll('#section-chords [data-goal-act="section-chord"]').forEach((el) => {
                    el.classList.toggle('on', el.dataset.chord === entry.chord);
                  });
                }
              }
            }
            const isPause = s.kind === 'change' && slot >= 4;
            highlightChordCards(isPause ? null : spec.seq[ci], spec.byBar ? ci : null);
          },
        });
        if (s.kind === 'bridge') render();
        if (Snd.mode === 'synth') {
          const msg = document.querySelector('#goal-audio-msg');
          if (msg) msg.textContent = T('Recorded sound unavailable; using synthetic backup.', 'Som gravado indisponível; usando som sintético.');
        }
        return;
      }

      if (act === 'verify') {
        const p = plan(g, today()), s = activeStep(g, p);
        if (listening && liveKind === 'lesson') {
          listening = false; liveCheck = null; liveKind = null;
          await Mic.stop(); render(); return;
        }
        Player.stop();
        const spec = s.kind === 'open' ? { k: 'notes', seq: [[0, 0], [1, 0], [2, 0], [3, 0]] }
          : s.kind === 'note' ? { k: 'notes', seq: Array.from({ length: NOTE_REPS }, () => [s.string, s.fret]) }
            : s.kind === 'melody' ? { k: 'notes', seq: s.notes || [[3, 0], [3, 2], [3, 3]] }
              : s.kind === 'bridge' ? { k: 'strings', chord: s.chord }
                : s.kind === 'chord' ? { k: 'strings', chord: s.chord }
                  : s.kind === 'change' ? { k: 'chords', seq: [...s.chords, ...s.chords], per: 2 }
                  : { k: 'strum', n: 12, even: true, chords: songChordList(g), target: songChordList(g)[0] || 'C' };
        liveCheck = makeCheck(spec);
        liveKind = 'lesson';
        micMuteUntil = bridgeQuietUntil;
        try {
          listening = true; frameN = 0;
          render();
          await Mic.start(async (frame) => {
            if (!listening || liveKind !== 'lesson' || !liveCheck) return;
            if (showLevel) showLevel(frame);
            if (performance.now() < micMuteUntil) return;
            const prevI = liveCheck.i;
            liveCheck.feed(frame);
            if (s.kind === 'bridge' && liveCheck.i > prevI && !liveCheck.done) {
              const card = document.querySelector('.bridge-card');
              if (card) card.outerHTML = bridgeCard(s.chord);
            }
            if (liveCheck.k === 'notes' && liveCheck.i > prevI && !liveCheck.done) {
              if (window.UI) UI.buzz(12);
              const box = document.querySelector('#lesson-live');
              if (box) box.innerHTML = lessonLiveMarkup(s, liveCheck);
            }
            if (liveCheck.done) {
              const passed = liveCheck.pass !== false;
              listening = false; liveKind = null; liveCheck = null;
              const blob = await Mic.stop();
              if (!passed) {
                render();
                const msg = document.querySelector('#goal-audio-msg');
                if (msg) msg.textContent = T('Uneven spacing — try again slowly.', 'Ritmo irregular — tente mais devagar.');
                return;
              }
              let rec;
              if (blob?.size) {
                rec = Date.now();
                try {
                  await RecStore.put({ id: rec, d: today(), dose: `goal:${s.id}`, title: { en: s.en, pt: s.pt }, blob });
                  const all = await RecStore.all();
                  for (const oldRec of all.sort((a, x) => x.id - a.id).slice(30)) await RecStore.del(oldRec.id);
                } catch {}
              }
              finishLessonCheckin(g, s, 'easy', 'mic', rec);
              return;
            }
            if (++frameN % 3 === 0) {
              const box = document.querySelector('#lesson-live');
              if (box) box.innerHTML = lessonLiveMarkup(s, liveCheck);
            }
          }, true);
        } catch {
          listening = false; liveCheck = null; liveKind = null;
          render();
          const msg = document.querySelector('#goal-audio-msg');
          if (msg) msg.textContent = T('Microphone unavailable. Tap "I played it" below.', 'Microfone indisponível. Toque em "Toquei" abaixo.');
        }
        return;
      }

      if (act === 'hear-note') {
        const sIdx = Number(b.dataset.s), f = Number(b.dataset.f);
        const tabIdx = b.dataset.tabIdx;
        if (tabIdx != null) {
          document.querySelectorAll('.stage-lesson [data-tab-idx]').forEach((el) => el.classList.toggle('on', el.dataset.tabIdx === tabIdx));
        }
        if (listening) micMuteUntil = performance.now() + 1600;
        Snd.load().then(() => Snd.pluck(U.OPEN[sIdx] + f, Snd.ensure().currentTime + 0.02, 0.36, 1.4));
        return;
      }

      if (act === 'step-prev' || act === 'step-next') {
        stopAudioAndMic();
        const p = plan(g, today()), s = activeStep(g, p);
        const idx = p.steps.findIndex((x) => x.id === s.id);
        const nextIdx = act === 'step-prev'
          ? (idx < 0 ? p.steps.length - 1 : Math.max(0, idx - 1))
          : (idx < 0 ? p.steps.length - 1 : Math.min(p.steps.length - 1, idx + 1));
        if (p.steps[nextIdx]) previewStepId = p.steps[nextIdx].id;
        checkinOpen = false; rewardState = null; restMode = false; bonus = null;
        render(); return;
      }

      if (act === 'step-skip') {
        stopAudioAndMic();
        const p = plan(g, today()), s = activeStep(g, p);
        const idx = p.steps.findIndex((x) => x.id === s.id);
        if (s && s.id !== 'rehearse') {
          g.skipped ||= {};
          g.skipped[s.id] = true;
          save();
        }
        if (idx >= 0 && idx + 1 < p.steps.length) previewStepId = p.steps[idx + 1].id;
        else previewStepId = null;
        checkinOpen = false; rewardState = null; restMode = false; bonus = null;
        render();
        if (window.UI) UI.toast(T('Skipped for now — come back anytime!', 'Pulado por enquanto — volte quando quiser!'));
        return;
      }

      if (act === 'kid-complete') {
        stopAudioAndMic();
        const p = plan(g, today()), s = activeStep(g, p);
        finishLessonCheckin(g, s, 'easy', 'self');
        return;
      }

      if (act === 'next-hold') {
        stopAudioAndMic();
        const p = plan(g, today()), s = activeStep(g, p);
        if (window.UkeProfile?.kid) {
          finishLessonCheckin(g, s, 'easy', 'self');
          return;
        }
        g.mastery[s.id] = 2;
        if (g.skipped?.[s.id]) delete g.skipped[s.id];
        g.history.push({ date: today(), id: s.id, title: s.en, result: 'easy', evidence: 'self' });
        if (window.UkeLog) UkeLog.log('checkin', { song: g.title, step: s.id, result: 'easy', evidence: 'self' });
        previewStepId = null; checkinOpen = false;
        save(); render(); return;
      }

      if (act === 'reveal-checkin') {
        if (listening) {
          listening = false; liveCheck = null; liveKind = null;
          await Mic.stop();
          render();
          b = document.querySelector('#goal-play-btn') || b;
        }
        Player.stop();
        checkinOpen = true;
        render(); return;
      }

      if (act === 'check') {
        stopAudioAndMic();
        const p = plan(g, today()), s = activeStep(g, p), result = b.dataset.result;
        if (!['easy', 'ok', 'hard'].includes(result)) return;
        finishLessonCheckin(g, s, result, 'self');
        return;
      }

      if (act === 'section-chord') {
        if (Player.on) Player.stop();
        sectionChord = b.dataset.chord;
        render(); return;
      }

      if (act === 'section-nav') {
        if (Player.on) Player.stop();
        const p = plan(g, today()), s = activeStep(g, p);
        const groups = sectionBarGroups(g.song, s);
        if (groups.length > 1) {
          const dir = Number(b.dataset.dir) || 1;
          sectionGroup = (sectionGroup + dir + groups.length) % groups.length;
          sectionChord = groups[sectionGroup]?.bars?.[0]?.chord || sectionChord;
          render();
        }
        return;
      }

      if (act === 'retry-step') {
        stopAudioAndMic();
        if (rewardState?.step?.id) previewStepId = rewardState.step.id;
        rewardState = null; restMode = false; bonus = null; checkinOpen = false;
        render(); return;
      }

      if (act === 'island') {
        rewardState = null; restMode = false; bonus = null; checkinOpen = false;
        goTab('skills'); return;
      }
      if (act === 'continue') {
        stopAudioAndMic();
        rewardState = null; restMode = false; bonus = null; checkinOpen = false;
        render(); return;
      }

      if (act === 'done-today') {
        stopAudioAndMic();
        rewardState = null; restMode = true; bonus = null; checkinOpen = false;
        render(); return;
      }

      if (act === 'start-bonus') {
        if (!rewardState?.bonusPair) return;
        stopAudioAndMic();
        bonus = { pair: rewardState.bonusPair, left: 30, n: 0, running: false, manual: false, check: null, error: '', int: null };
        render(); return;
      }

      if (act === 'bonus-start') {
        if (!bonus) return;
        if (bonus.running) { await finishBonus(); return; }
        Player.stop();
        const check = makeCheck({ k: 'changes', pair: bonus.pair });
        bonus.check = check; bonus.n = 0; bonus.left = 30; bonus.error = ''; bonus.manual = false;
        try {
          listening = true; liveKind = 'bonus'; bonus.running = true;
          render();
          let prevCount = 0;
          await Mic.start((frame) => {
            if (!listening || liveKind !== 'bonus' || !bonus?.check) return;
            bonus.check.feed(frame);
            if (showLevel) showLevel(frame);
            if (bonus.check.count !== prevCount) {
              prevCount = bonus.check.count;
              bonus.n = prevCount;
              if (window.UI) UI.buzz(10);
              const cnt = document.querySelector('#bonus-n');
              if (cnt) { cnt.textContent = prevCount; cnt.classList.remove('pop-num'); void cnt.offsetWidth; cnt.classList.add('pop-num'); }
            }
            const lbl = document.querySelector('#bonus-lbl');
            if (lbl) lbl.textContent = bonusReadout(bonus);
            document.querySelectorAll('[data-bonus-chord]').forEach((el) => {
              el.classList.toggle('heard', bonus.check.last === el.dataset.bonusChord);
              el.classList.toggle('target', bonus.check.next === el.dataset.bonusChord);
            });
          }, false);
          bonus.int = setInterval(() => {
            if (!bonus) return;
            bonus.left--;
            const el = document.querySelector('#bonus-left');
            if (!el) { clearInterval(bonus.int); bonus.int = null; return; }
            el.textContent = `${bonus.left} s`;
            if (bonus.left <= 0) finishBonus();
          }, 1000);
        } catch {
          listening = false; liveKind = null; bonus.running = false; bonus.check = null;
          bonus.error = T('Microphone unavailable. Allow mic access or tap "Count manually" below.', 'Microfone indisponível. Permita o microfone ou toque em "Contar na mão".');
          render();
        }
        return;
      }

      if (act === 'bonus-manual') {
        if (!bonus) return;
        stopAudioAndMic();
        bonus.manual = true; bonus.running = true; bonus.n = 0; bonus.left = 30; bonus.error = '';
        render();
        bonus.int = setInterval(() => {
          if (!bonus) return;
          bonus.left--;
          const el = document.querySelector('#bonus-left');
          if (!el) { clearInterval(bonus.int); bonus.int = null; return; }
          el.textContent = `${bonus.left} s`;
          if (bonus.left <= 0) finishBonus();
        }, 1000);
        return;
      }

      if (act === 'bonus-manual-tap') {
        if (!bonus?.running || !bonus.manual) return;
        if (window.UI) UI.buzz(8);
        bonus.n++;
        const cnt = document.querySelector('#bonus-n');
        if (cnt) cnt.textContent = bonus.n;
        return;
      }

      if (act === 'skip-bonus') {
        if (bonus?.int) clearInterval(bonus.int);
        if (listening && liveKind === 'bonus') { listening = false; liveKind = null; await Mic.stop(); }
        bonus = null;
        render(); return;
      }

      if (act === 'jump-step') {
        stopAudioAndMic();
        previewStepId = b.dataset.step;
        forceTuner = false; rewardState = null; restMode = false; bonus = null; checkinOpen = false;
        if (goTab) goTab('song'); else render();
        return;
      }

      if (act === 'back-next') {
        stopAudioAndMic();
        previewStepId = null; checkinOpen = false;
        render(); return;
      }

      if (act === 'set-groove') {
        stopAudioAndMic();
        g.grooveOverride = b.dataset.g || null;
        save(); render();
        if (window.UI) UI.toast(g.grooveOverride ? T(`Groove set: ${g.grooveOverride}`, `Batida: ${g.grooveOverride}`) : T('Basic downstrum selected.', 'Batida básica para baixo.'));
        return;
      }

      if (act === 'toggle-demo') {
        showChordDemo = !showChordDemo;
        render(); return;
      }

      if (act === 'hand-modal') {
        const chordId = b.dataset.handChord === 'C7' ? 'C7' : 'Fadd9';
        let dlg = document.getElementById('goal-hand-dlg');
        if (!dlg) {
          dlg = document.createElement('dialog');
          dlg.id = 'goal-hand-dlg';
          dlg.className = 'hand-dlg';
          document.body.appendChild(dlg);
        }
        const isC7 = chordId === 'C7';
        dlg.setAttribute('aria-label', isC7 ? T('Holding C7 with one finger', 'Segurando C7 com um dedo') : T('Holding F9 with one finger', 'Segurando F9 com um dedo'));
        dlg.innerHTML = isC7
          ? `<h3>${T('Holding C7 · 1 finger (Yellow)', 'Segurando C7 · 1 dedo (Amarelo)')}</h3>
             <img src="art/hand-c7.webp" alt="${T('Player view looking down at the left hand holding C7: ONLY index finger pressed on the bottom A string at fret 1 on the yellow sticker, other three fingers lifted clear', 'Visão de cima da mão esquerda em C7: SÓ o indicador aperta a corda de baixo Lá (A), casa 1, no adesivo amarelo, com os outros três dedos levantados')}">
             <p>${T('Press ONLY finger 1 (index) on A (Lá), fret 1 (Yellow sticker). Keep the other 3 fingers lifted clear of the strings.', 'Aperte SÓ o dedo 1 (indicador) na corda Lá (A), casa 1 (adesivo Amarelo). Deixe os outros 3 dedos levantados, sem encostar nas cordas.')}</p>
             <button type="button" class="btn big" data-close="1">${T('Got it', 'Entendi')}</button>`
          : `<h3>${T('Holding F9 · 1 finger (Green)', 'Segurando F9 · 1 dedo (Verde)')}</h3>
             <img src="art/hand-f9.webp" alt="${T('Player view looking down at the left hand holding F9: ONLY index finger pressed on the E string at fret 1 on the green sticker, other three fingers lifted clear', 'Visão de cima da mão esquerda em F9: SÓ o indicador aperta a corda Mi (E), casa 1, no adesivo verde, com os outros três dedos levantados')}">
             <p>${T('Press ONLY finger 1 (index) on E (Mi), fret 1 (Green sticker). Keep the other 3 fingers lifted clear of the strings.', 'Aperte SÓ o dedo 1 (indicador) na corda Mi (E), casa 1 (adesivo Verde). Deixe os outros 3 dedos levantados, sem encostar nas cordas.')}</p>
             <button type="button" class="btn big" data-close="1">${T('Got it', 'Entendi')}</button>`;
        dlg.querySelector('[data-close]').onclick = () => dlg.close();
        if (typeof dlg.showModal === 'function') dlg.showModal();
        return;
      }

      if (act === 'toddler-pluck') {
        const sIdx = Math.max(0, Math.min(3, Number(b.dataset.s) || 0));
        toddlerRings++;
        if (window.Snd && Snd.string) Snd.string(sIdx);
        b.classList.add('pop');
        setTimeout(() => b.classList.remove('pop'), 260);
        const stEl = document.querySelector('.toddler-stars b');
        if (stEl) stEl.textContent = String(toddlerRings);
        if (toddlerRings % 6 === 0 && window.UI) UI.confetti();
        return;
      }

      if (act === 'toddler-strum') {
        toddlerRings += 2;
        if (window.Snd && Snd.chord) Snd.chord('C6');
        const stEl = document.querySelector('.toddler-stars b');
        if (stEl) stEl.textContent = String(toddlerRings);
        if (window.UI) { UI.buzz(15); UI.confetti(); }
        return;
      }

      if (act === 'stay-onefinger' && g.song && window.V2) {
        stopAudioAndMic();
        const baseSong = g.fullSong || g.song;
        const adapted = V2.makeOneFingerArrangement(baseSong, 'kid-explorer');
        if (adapted) {
          g.fullSong = baseSong;
          g.song = adapted;
        } else {
          const fallback = catalog.find((x) => x.title === 'O Sapo Não Lava o Pé') || catalog.find((x) => x.kidPack);
          if (fallback) { g.song = parseSong(fallback); g.title = g.song.title; g.artist = g.song.artist; }
        }
        previewStepId = null; showChordDemo = false; sectionGroup = 0; sectionChord = null;
        if (window.UI) UI.toast(T('1-finger mode on! Zero stress.', 'Modo 1 dedo ativado!'));
        save(); render(); return;
      }

      if (act === 'toggle-onefinger' && g.song && window.V2) {
        stopAudioAndMic();
        if (g.fullSong) {
          g.song = g.fullSong;
          delete g.fullSong;
          if (window.UI) UI.toast(T('Full chords restored.', 'Acordes completos restaurados.'));
        } else {
          const mode = window.UkeProfile?.mode === 'kid-builder' ? 'kid-builder' : 'kid-explorer';
          const adapted = V2.makeOneFingerArrangement(g.song, mode);
          if (adapted) {
            g.fullSong = g.song;
            g.song = adapted;
            if (window.UI) UI.toast(T('1-Finger Kid Version ready!', 'Versão 1 Dedo pronta!'));
          }
        }
        previewStepId = null; sectionGroup = 0; sectionChord = null;
        save(); render();
        return;
      }

      if (act === 'lookup') { await lookup(g); return; }

      if (act === 'remove' && confirm(T('Switch to another song? Your history will be archived on this device.', 'Trocar de música? Seu histórico será arquivado neste aparelho.'))) {
        stopAudioAndMic();
        lookupStarted = false; lookupError = '';
        forceTuner = false; rewardState = null; restMode = false; bonus = null; previewStepId = null; checkinOpen = false;
        (state().previousJourneys ||= []).push({ archivedAt: new Date().toISOString(), goal: g });
        state().goal = null; state().onboarded = false;
        save();
        if (goTab) goTab('song'); else render();
      }
    }

    function report() {
      const g = goal(); if (!g) return '';
      const p = plan(g, today());
      const mom = computeWeeklyMomentum(g.history, today());
      return [
        `Song goal: ${g.title}${g.artist ? ` — ${g.artist}` : ''}`,
        `Deadline: ${g.date}; ${g.minutes} min/day; Weekly rhythm: ${mom.daysThisWeek}/${mom.target} days (${mom.weeksInRhythm} wk)`,
        `Arrangement: ${g.song ? g.song.source || 'no source' : 'pending'}`,
        `Remaining focused practice: ${p.remaining} min`,
        ...g.history.slice(-10).map((h) => `${h.date}: ${h.title} — ${h.result} (${h.evidence || 'self'})`),
      ].join('\n');
    }

    return {
      view,
      planSheet,
      headerMeta,
      submit,
      edit,
      action,
      searchInput,
      report,
      stop: stopAudioAndMic,
      plan: () => (goal() ? plan(goal(), today()) : null),
      weeklyMomentum: () => computeWeeklyMomentum(goal()?.history || [], today()),
      openTuner: () => { stopAudioAndMic(); forceTuner = true; rewardState = null; restMode = false; bonus = null; render(); },
      muteMic: (ms) => { micMuteUntil = Math.max(micMuteUntil, performance.now() + (ms || 1500)); },
    };
  }

  window.SongGoal = { init, parseSong, songSteps, plan, playSpec, sectionBarGroups, computeWeeklyMomentum, sameTitle, closeTitle };
})();
