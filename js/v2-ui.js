/* Ukulele Master V2 UI — Mastery Lab (Hands · Neck · Groove · Instrumental I1–I6),
   Note Hunter (12-fret), Kid Mode (4-Sticker Guide, Mini-Games, 1-Finger Songs), and Family Jam Co-Play. */
(function () {
  const U = window.UKE;
  const CHORDS = U.CHORDS;
  const V2 = window.V2;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function init(ctx) {
    const { state, save, render, today, lang, profile, diagrams, showLevel, chime, closeSheet, onCloseStage, selectCatalogSong } = ctx;
    const T = (en, pt) => (lang() === 'pt' ? pt : en);
    const L = (o) => (o ? o[lang() === 'pt' ? 'pt' : 'en'] : '');
    const icon = (n, cls) => (window.UI ? UI.icon(n, cls) : '');

    // Active full-screen V2 stage (null = show normal Song Goal stage)
    // mode: null | 'drill' | 'hunter' | 'kidgame' | 'jam'
    let active = null;
    let listening = false;
    let liveCheck = null;
    let frameN = 0;
    let muteUntil = 0;

    /* ── Step cursor for note drills: one note is always "the one to play now".
       It follows Play along, the mic check, or the learner's own ◀ ▶ / taps. Elements carry data-tab-idx. */
    const curStep = () => (active && active.slotIdx >= 0 ? active.slotIdx : (active && active.step) || 0);
    const FING = () => ({ p: T('thumb', 'polegar'), i: T('index', 'indicador'), m: T('middle', 'médio'), a: T('ring', 'anelar') });
    function stepWhere(e) {
      const where = e.f === 0 ? T('open', 'solta') : `${T('fret', 'casa')} ${e.f}`;
      const fing = FING()[e.rh];
      const slur = e.slur === 'H' ? T('hammer-on', 'ligado ascendente') : e.slur === 'P' ? T('pull-off', 'ligado descendente') : '';
      return [`${T('string', 'corda')} ${U.STR[e.s]}`, where, fing && `${e.rh} = ${fing}`, slur].filter(Boolean).join(' · ');
    }
    function stepNowText(events, i) {
      const e = events[i];
      return `<b class="step-count">${i + 1}/${events.length}</b> ${T('Play', 'Toque')} <b>${U.noteName(U.OPEN[e.s] + e.f)}</b><small>${stepWhere(e)}</small>`;
    }
    function stepStrip(events) {
      if (!events || !events.length) return '';
      const cur = curStep();
      const steps = events.map((e, i) => `<li><button type="button" class="step${cur === i ? ' on' : ''}" data-tab-idx="${i}" data-v2-act="drill-step" data-i="${i}"><span class="step-n">${i + 1}</span><b>${U.noteName(U.OPEN[e.s] + e.f)}</b></button></li>`).join('');
      return `<div class="step-now">
          <button type="button" class="step-arrow" data-v2-act="drill-step" data-i="${Math.max(0, cur - 1)}" aria-label="${T('Previous note', 'Nota anterior')}">‹</button>
          <p id="step-now" aria-live="polite">${stepNowText(events, cur)}</p>
          <button type="button" class="step-arrow" data-v2-act="drill-step" data-i="${(cur + 1) % events.length}" aria-label="${T('Next note', 'Próxima nota')}">›</button>
        </div>
        <ol class="step-strip">${steps}</ol>`;
    }
    /* Move the cursor without a full re-render (called on every played/heard note). */
    function lightStep(events, idx) {
      document.querySelectorAll('.stage-drill [data-tab-idx]').forEach((el) => el.classList.toggle('on', Number(el.dataset.tabIdx) === idx));
      const now = document.querySelector('#step-now');
      if (now && events[idx]) now.innerHTML = stepNowText(events, idx);
      const arrows = document.querySelectorAll('.step-arrow');
      if (arrows.length === 2) { arrows[0].dataset.i = Math.max(0, idx - 1); arrows[1].dataset.i = (idx + 1) % events.length; }
      const strip = document.querySelector('.step-strip'), cur = strip && strip.querySelector('.step.on');
      if (cur) strip.scrollLeft = cur.offsetLeft - strip.offsetLeft - (strip.clientWidth - cur.offsetWidth) / 2;
    }

    function kidChordLabel(id) {
      return id === 'Fadd9' ? 'F9' : (CHORDS[id]?.sym || id);
    }

    function makeKidCheck(g, curChord, idx) {
      if (g.id === 'kid-echo') {
        const chk = makeCheck({ k: 'notes', seq: g.notes || [[0, 0], [1, 0], [2, 0], [3, 0]] });
        chk.i = idx % chk.seq.length;
        return chk;
      }
      const dist = g.id === 'kid-bluegreen' ? ['Am', 'F', 'C', 'G']
        : ['Fadd9', 'C7', 'Am', 'C', 'G'];
      return makeCheck({ k: 'kid-chord', chord: curChord, distractors: dist });
    }

    function muteMic(ms) {
      muteUntil = Math.max(muteUntil, performance.now() + ms);
      if (liveCheck && 'pending' in liveCheck) liveCheck.pending = null;
    }

    function v2State() {
      const s = state();
      s.v2 ||= { mastery: {}, stickersEarned: 0, history: [], hunterBest: 0 };
      return s.v2;
    }

    function stop() {
      if (active?.timer) { clearInterval(active.timer); active.timer = null; }
      if (listening) { listening = false; Mic.stop(); }
      liveCheck = null;
      muteUntil = 0;
      Player.stop();
    }

    function closeStage() {
      stop();
      active = null;
      if (onCloseStage) onCloseStage();
      render();
    }

    function openJam() {
      stop();
      const gSong = state().goal?.song;
      const cat = window.SONG_CATALOG || [];
      const src = gSong || SongGoal.parseSong(cat[0]);
      const jam = V2.familyJamParts(src);
      active = { mode: 'jam', jam, barIdx: 0, bpm: jam.tempo, grooveId: jam.groove.id, simpleJam: true };
      render();
    }

    function jamNames() {
      const mem = profile.familyMembers ? profile.familyMembers() : null;
      if (!mem) {
        return {
          adult: T('Concert · Full Chords', 'Concert · Acordes'),
          kid: T('Soprano · 1-Finger Stickers', 'Soprano · Adesivos 1 Dedo'),
          pair: T('Concert + Soprano', 'Concert + Soprano'),
          toddler: '',
        };
      }
      const joinN = (arr) => arr.map((x) => x.name).join(' & ');
      const kidsAll = [].concat(mem.kids || [], mem.toddlers || []);
      const adult = mem.adults.length ? `${joinN(mem.adults)} · Concert` : T('Concert · Chords', 'Concert · Acordes');
      const kid = mem.kids.length
        ? `${joinN(mem.kids)} · Soprano (${T('1 Finger', '1 Dedo')})`
        : (mem.toddlers.length ? `${joinN(mem.toddlers)} · ${T('Open Strings', 'Cordas Soltas')}` : T('Soprano · 1 Finger', 'Soprano · 1 Dedo'));
      const pair = (mem.adults.length && kidsAll.length)
        ? `${joinN(mem.adults)} + ${joinN(kidsAll)}`
        : T('Concert + Soprano', 'Concert + Soprano');
      const toddler = mem.toddlers.length
        ? `🧸 ${joinN(mem.toddlers)}: ${T('Open strings / free rhythm', 'Cordas soltas / ritmo livre')}`
        : '';
      return { adult, kid, pair, toddler };
    }

    function stickerPillsHTML(chordId) {
      const sts = U.chordStickers(chordId);
      if (!sts) return '';
      if (!sts.length) return `<span class="st-pill open-pill">○ ${T('Open (no fingers)', 'Soltas (sem dedos)')}</span>`;
      return sts.map((st) => `<span class="st-pill" style="--st:${st.hex}"><i class="st-dot-sm"></i>${T(st.en, st.pt)}</span>`).join(' <span class="st-plus">+</span> ');
    }

    /* ───────── Skills / Mastery (Edu) or Kid Play (Theo & Nino). Optional focusPillar opens one pillar's map directly at top. */
    function skillsSheet(focusPillar) {
      const s = state();
      const v2 = v2State();
      const isKid = profile.kid;
      const summaries = V2.pillarSummary(v2);
      const totalDone = summaries.reduce((n, p) => n + p.done, 0);
      const totalAll = summaries.reduce((n, p) => n + p.total, 0);

      if (isKid) {
        const gameMode = profile.mode === 'kid-toddler' ? 'kid-explorer' : profile.mode;
        const kidGames = V2.KID_GAMES.filter((g) => g.ages.includes(gameMode));
        const kidSongs = (window.SONG_CATALOG || []).filter((sg) => sg.kidPack);
        const stars = v2.stickersEarned || 0;
        const doneIds = new Set((v2.history || []).map((h) => h.id));
        const shortGame = (id) => ({
          'kid-wakeup': T('Wake-Up', 'Lagarta'),
          'kid-traffic': T('Red/Green', 'Sinal'),
          'kid-echo': T('Echo Bells', 'Sinos'),
          'kid-bluegreen': T('Blue+Green', 'Azul+Verde'),
        }[id] || id);
        let pickedCur = false;
        const kidNodes = [
          ...kidGames.map((g) => {
            const ok = doneIds.has(g.id);
            const st = ok ? 'done' : !pickedCur ? ((pickedCur = true), 'current') : 'todo';
            return { label: L(g.title), short: shortGame(g.id), badge: g.emoji, status: st, attrs: `data-v2-act="open-kidgame" data-id="${g.id}"` };
          }),
          { label: T('Note Hunt (0–3)', 'Caça-Notas (0–3)'), short: T('Note Hunt', 'Caça-Notas'), badge: '🔎', status: (v2.hunterBest || 0) > 0 ? 'done' : !pickedCur ? ((pickedCur = true), 'current') : 'todo', attrs: 'data-v2-act="open-hunter" data-max="3"' },
          { label: T('Family Jam!', 'Tocar em Família!'), short: T('Family Jam', 'Família'), badge: '🎸', status: !pickedCur ? ((pickedCur = true), 'current') : 'todo', attrs: 'data-v2-act="open-jam"' },
        ];
        const jn = jamNames();
        const kidCurNode = kidNodes.find((x) => x.status === 'current') || kidNodes[kidNodes.length - 1];
        const kidDoneN = kidNodes.filter((x) => x.status === 'done').length;
        const kidPathHTML = diagrams.adventurePath ? diagrams.adventurePath({
          theme: 'island',
          profileId: profile.id,
          goalText: '🏝️ ' + kidCurNode.label,
          progressText: `⭐ ${stars}`,
          nodes: kidNodes,
          allDone: kidDoneN >= kidGames.length,
        }) : '';
        return `<div class="sheet-song-hero kid-hero">
            <p class="eyebrow">${profile.mode === 'kid-toddler' ? T('Little Explorer · Open Strings', 'Pequeno Explorador · Cordas Soltas') : profile.mode === 'kid-explorer' ? T('Kid Explorer · 1 Finger Only', 'Explorador · Só 1 Dedo') : T('Kid Builder · 1 → 2 Fingers', 'Construtor · 1 → 2 Dedos')}</p>
            <h3>${profile.name}’s ${T('Ukulele Island', 'Ilha do Ukulele')} ⭐ ${stars}</h3>
            <p class="hint">${T('Tap a glowing stone on the map to play a game, or pick a 1-finger song!', 'Toque numa pedra brilhando no mapa para brincar, ou escolha uma música de 1 dedo!')}</p>
          </div>
          <article class="card compact-card">
            <h4>🗺️ ${T('Adventure Path', 'Trilha de Aventuras')} <small>${T('tap any stone to play', 'toque na pedra para jogar')}</small></h4>
            ${kidPathHTML}
          </article>
          <article class="card compact-card">
            <h4>${T('Quick Launch', 'Começar agora')}</h4>
            <div class="lab-grid">
              <button type="button" class="lab-tile jam-tile" data-v2-act="open-jam"><span>🎸</span><b>${T('Family Jam', 'Tocar Juntos')}</b><small>${esc(jn.pair)}</small></button>
              <button type="button" class="lab-tile" data-v2-act="open-hunter" data-max="3"><span>🔎</span><b>${T('Note Hunt (0–3)', 'Caça-Notas (0–3)')}</b><small>${T('Find notes with mic', 'Ache notas no mic')}</small></button>
            </div>
          </article>
          <article class="card compact-card">
            <h4>${T('Kid Mini-Games (2 min)', 'Mini-Jogos (2 min)')}</h4>
            <div class="drill-list">${kidGames.map((g) => `
              <button type="button" class="drill-row" data-v2-act="open-kidgame" data-id="${g.id}">
                <span class="drill-ic">${g.emoji}</span>
                <span class="drill-txt"><b>${esc(L(g.title))}</b><small>${esc(L(g.cue))}</small></span>
                <span class="drill-go">▶</span>
              </button>`).join('')}
            </div>
          </article>
          <article class="card compact-card">
            <h4>${T('4-Sticker Ukulele Map', 'Mapa dos 4 Adesivos')}</h4>
            <p class="hint">${T('Place 4 small color dots on frets 1–3. Blue + Green together builds F (Fá maior)!', 'Cole 4 bolinhas coloridas nas casas 1–3. Azul + Verde juntos formam F (Fá maior)!')}</p>
            <div class="sticker-guide-svg">${diagrams.stickerBoard(null, true)}</div>
            <div class="sticker-legend">
              ${Object.values(U.STICKERS).map((st) => `<span class="st-pill" style="--st:${st.hex}"><i class="st-dot-sm"></i>${T(st.en, st.pt)} · ${U.STR[st.s]}${st.f} (${st.chord === 'Fadd9' ? 'F9' : st.chord})</span>`).join('')}
            </div>
          </article>
          <article class="card compact-card">
            <h4>${T('1-Finger Family Songs', 'Músicas de 1 Dedo')}</h4>
            <p class="hint">${T('Tap any song to start playing with 1-finger stickers right away.', 'Toque em qualquer música para tocar com 1 dedo agora.')}</p>
            <div class="kid-song-grid">${kidSongs.map((sg) => {
              const chords = [...new Set(sg.sections.flatMap((x) => x.chords || (x.bars || []).flat()))];
              const isOneF = chords.every((c) => V2.isOneFingerChord(c));
              return `<button type="button" class="kid-song-btn" data-v2-act="pick-kid-song" data-title="${esc(sg.title)}" data-artist="${esc(sg.artist || '')}">
                <b>${esc(sg.title)}</b>
                <small>${chords.map((c) => c === 'Fadd9' ? 'F9' : c).join(' · ')} ${isOneF ? '· 1☝️' : '· 1→2'}</small>
              </button>`;
            }).join('')}</div>
          </article>`;
      }

      // Edu / Mastery Mode Skills Sheet
      const buildPillarBlock = (p, isFocused) => {
        const list = V2.DRILLS.filter((d) => d.pillar === p.id);
        let picked = false;
        const pNodes = list.map((d) => {
          const m = (v2.mastery || {})[d.id] || 0;
          const st = m >= 2 ? 'mastered' : m === 1 ? 'done' : !picked ? ((picked = true), 'current') : 'todo';
          const rawT = L(d.title);
          const shortT = rawT.includes('·') ? rawT.split('·')[0].trim() : rawT.slice(0, 8);
          return { label: rawT, short: shortT, status: st, attrs: `data-v2-act="open-drill" data-id="${d.id}"` };
        });
        const curNode = pNodes.find((x) => x.status === 'current') || pNodes[pNodes.length - 1];
        const pPathHTML = diagrams.adventurePath ? diagrams.adventurePath({
          theme: p.id,
          profileId: profile.id,
          goalText: `${p.emoji} ${curNode.label}`,
          progressText: `${p.done}/${p.total}`,
          nodes: pNodes,
          allDone: p.done >= p.total,
        }) : '';
        const listHTML = `<div class="drill-list" style="margin-top:8px">${list.map((d) => {
          const m = (v2.mastery || {})[d.id] || 0;
          return `<button type="button" class="drill-row${m >= 1 ? ' done' : ''}" data-v2-act="open-drill" data-id="${d.id}">
            <span class="drill-badge">${m >= 2 ? '★' : m === 1 ? '✓' : '○'}</span>
            <span class="drill-txt"><b>${esc(L(d.title))}</b></span>
            <span class="drill-go">▶</span>
          </button>`;
        }).join('')}</div>`;
        if (isFocused) {
          return `<div class="page-head">
              <button type="button" class="link-btn" data-act="nav" data-tab="skills">← ${T('All Skills', 'Todos os Pilares')}</button>
              <span class="v2-tag">${p.done}/${p.total} ${T('practiced', 'praticadas')}</span>
            </div>
            <article class="card compact-card">
              <h4>${p.emoji} ${esc(L(p.name))} <small>${T('tap any stone to start', 'toque em qualquer pedra')}</small></h4>
              <p class="hint" style="margin:2px 0 6px">${esc(L(p.tag))}</p>
              ${pPathHTML}
              ${listHTML}
            </article>`;
        }
        return `<details class="card compact-card pillar-acc"${p.id === 'instrumental' || p.id === 'groove' ? ' open' : ''}>
          <summary>${p.emoji} <b>${esc(L(p.name))}</b> <small>${p.done}/${p.total}</small></summary>
          <p class="hint" style="margin:4px 0 8px">${esc(L(p.tag))}</p>
          ${pPathHTML}
          ${listHTML}
        </details>`;
      };

      const focused = focusPillar ? summaries.find((p) => p.id === focusPillar) : null;
      if (focused) return buildPillarBlock(focused, true);

      const todayD = V2.dailyDrill(s, today());
      return `<div class="sheet-song-hero">
          <p class="eyebrow">${T('4-Pillar Mastery Map', 'Mapa de Maestria (4 Pilares)')}</p>
          <h3>${totalDone}/${totalAll} ${T('skills practiced', 'habilidades praticadas')}</h3>
          <div class="pillar-bars">${summaries.map((p) => `
            <button type="button" class="pillar-bar pillar-bar-btn" data-act="nav-pillar" data-pillar="${p.id}">
              <span>${p.emoji} <b>${esc(L(p.name))}</b></span>
              <div class="pbar-track"><i style="width:${Math.round(100 * p.done / Math.max(1, p.total))}%"></i></div>
              <small>${p.done}/${p.total}</small>
            </button>`).join('')}
          </div>
          <div class="row wrap" style="margin-top:10px">
            <button type="button" class="btn sm" data-v2-act="open-drill" data-id="${todayD.id}">⚡ ${T('Today’s 2-min Drill', 'Treino de 2 min de hoje')}</button>
          </div>
        </div>
        <article class="card compact-card">
          <h4>${T('Interactive Labs', 'Laboratórios Interativos')}</h4>
          <div class="lab-grid">
            <button type="button" class="lab-tile" data-v2-act="open-drill" data-id="g-l4-island"><span>🌊</span><b>${T('Strum Gym', 'Academia de Batidas')}</b><small>${T('Muted-first · Island · Reggae · Xote', 'Abafado · Ilha · Reggae · Xote')}</small></button>
            <button type="button" class="lab-tile" data-v2-act="open-drill" data-id="h-l3-spider"><span>🕷️</span><b>${T('Spider & Pull-Off', 'Aranha e Pull-Off')}</b><small>${T('1-2-3-4 & legato', '1-2-3-4 e ligados')}</small></button>
            <button type="button" class="lab-tile" data-v2-act="open-hunter" data-max="12"><span>🧭</span><b>${T('Note Hunter', 'Caça-Notas (12 casas)')}</b><small>${T('Frets 5, 7, 12 landmarks', 'Marcos das casas 5, 7, 12')}</small></button>
            <button type="button" class="lab-tile jam-tile" data-v2-act="open-jam"><span>🎸</span><b>${T('Family Jam', 'Tocar em Família')}</b><small>${esc(jamNames().pair)}</small></button>
          </div>
        </article>
        ${summaries.map((p) => buildPillarBlock(p, false)).join('')}`;
    }

    /* ───────── Full-Screen Stage 1: Mastery Drill / Strum Gym / Acoustic Instrumental (I1–I6) */
    function renderDrillStage() {
      const d = active.drill;
      const pillar = V2.PILLARS.find((p) => p.id === d.pillar);
      const isStrum = d.kind === 'strum-drill';
      const groove = isStrum ? V2.GROOVES[active.grooveId || d.groove] : null;
      const curBpm = active.bpm || d.bpm || 70;

      let visualHTML = '';
      if (isStrum && groove) {
        const chId = active.chordId || d.chord || 'C';
        visualHTML = `<div class="gym-controls">
            <div class="chips sm-chips">${Object.values(V2.GROOVES).map((g) => `<button type="button" class="chip${g.id === groove.id ? ' on' : ''}" data-v2-act="drill-groove" data-g="${g.id}">${esc(L(g.name))}</button>`).join('')}</div>
            <div class="gym-row">
              <button type="button" class="chip${active.muted ? ' on' : ''}" data-v2-act="drill-mute">${active.muted ? '🔇 ' + T('Muted Left Hand ON', 'Mão Esquerda Abafada: SIM') : '🔊 ' + T('Mute Left Hand First', 'Abafar Mão Esquerda 1º')}</button>
              <span class="bpm sm-bpm"><button type="button" data-v2-act="drill-bpm" data-d="-4">−</button><b>${curBpm}</b><small>BPM</small><button type="button" data-v2-act="drill-bpm" data-d="4">+</button></span>
            </div>
          </div>
          <div class="strum-box">${diagrams.strum(groove.pat, groove.beats)}</div>
          <p class="hint" style="text-align:center;margin:2px 0 0">${active.muted ? T('Rest left hand lightly on strings so only rhythm sounds.', 'Apoie de leve a mão esquerda nas cordas para ouvir só o ritmo.') : `${T('Chord', 'Acorde')}: <b>${CHORDS[chId]?.label || chId}</b>`}</p>`;
      } else if (d.kind === 'tab-drill' && d.events) {
        visualHTML = `<div class="gym-row" style="justify-content:center;margin-bottom:6px">
            <span class="pima-pill">p=G · i=C · m=E · a=A</span>
            <span class="bpm sm-bpm"><button type="button" data-v2-act="drill-bpm" data-d="-4">−</button><b>${curBpm}</b><small>BPM</small><button type="button" data-v2-act="drill-bpm" data-d="4">+</button></span>
          </div>
          <div class="tab-scroll stepper">${diagrams.tabTimeline(d.events, curStep())}</div>
          ${stepStrip(d.events)}`;
      } else if (d.kind === 'neck-drill' && d.events) {
        const cur = curStep();
        const dots = d.events.map((e, i) => ({
          s: e.s, f: e.f,
          fill: diagrams.pcColor(U.OPEN[e.s] + e.f),
          text: e.rh || String(e.f),
          idx: i, on: cur === i, order: i + 1,
        }));
        visualHTML = `<div class="gym-row" style="justify-content:center;margin-bottom:4px">
            <span class="bpm sm-bpm"><button type="button" data-v2-act="drill-bpm" data-d="-4">−</button><b>${curBpm}</b><small>BPM</small><button type="button" data-v2-act="drill-bpm" data-d="4">+</button></span>
          </div>
          <div class="neck-scroll stepper">${diagrams.neck({ frets: d.frets || 5, dots, slurs: d.slurs || [], label: L(d.title) })}</div>
          ${stepStrip(d.events)}`;
      } else if (d.kind === 'chord-drill' && d.chord && CHORDS[d.chord]) {
        const ch = CHORDS[d.chord];
        visualHTML = `<div class="goal-diagram" data-chord="${d.chord}"><div class="pair compact-pair"><figure>${diagrams.chordChart(ch)}</figure><figure>${diagrams.chordNeck(ch)}</figure></div><p class="sound compact-sound">${diagrams.soundLine(ch)}</p></div>`;
      } else if (d.kind === 'change-drill' && d.chords) {
        visualHTML = `<div class="pair-stack">${d.chords.map((id) => {
          const ch = CHORDS[id];
          return `<div class="goal-diagram" data-chord="${id}"><div class="gd-head"><b>${ch.label}</b></div><div class="pair compact-pair"><figure>${diagrams.chordChart(ch)}</figure><figure>${diagrams.chordNeck(ch)}</figure></div></div>`;
        }).join('')}</div>`;
      }

      const liveHTML = listening && liveCheck ? `<div class="live-box" id="v2-live">${drillLiveText(liveCheck)}</div><div class="lvl"><i id="lvl"></i><b id="lvlfloor"></b><span>${T('microphone level', 'nível do microfone')}</span></div>` : '';
      const pDrills = V2.DRILLS.filter((x) => x.pillar === d.pillar);
      const dIdx = pDrills.findIndex((x) => x.id === d.id);
      const prevD = dIdx > 0 ? pDrills[dIdx - 1] : null;
      const nextD = dIdx >= 0 && dIdx + 1 < pDrills.length ? pDrills[dIdx + 1] : null;

      return `<section class="stage stage-v2 stage-drill">
        <div class="v2-bar">
          <button type="button" class="link-btn" data-v2-act="close">← ${T('Back', 'Voltar')}</button>
          <span class="eyebrow" style="margin:0">${pillar ? `${pillar.emoji} ${esc(L(pillar.name))}` : ''}</span>
          <span class="v2-steppers">
            <button type="button" class="step-ctrl-btn sm" ${prevD ? `data-v2-act="open-drill" data-id="${prevD.id}"` : 'disabled'} aria-label="${T('Easier drill', 'Treino mais fácil')}">‹</button>
            <button type="button" class="step-ctrl-btn sm" ${nextD ? `data-v2-act="open-drill" data-id="${nextD.id}"` : 'disabled'} aria-label="${T('Harder drill', 'Treino mais difícil')}">›</button>
          </span>
        </div>
        <div class="stage-body">
          <h1 class="lesson-title">${esc(L(d.title))}</h1>
          <p class="cue">${esc(L(isStrum && groove ? groove.cue : d.cue))}</p>
          ${visualHTML}
          ${liveHTML}
          <p class="hint" id="v2-msg" style="text-align:center;min-height:1.1em">${esc(active.msg || '')}</p>
        </div>
        <footer class="stage-dock">
          <div class="dock-assist">
            <button type="button" class="btn ghost sm${Player.on ? ' sea' : ''}" data-v2-act="drill-play">${Player.on ? `${icon('stop')} ${T('Stop', 'Parar')}` : `${icon('play')} ${T('Play along', 'Tocar junto')}`}</button>
            <button type="button" class="btn ghost sm${listening ? ' listening' : ''}" data-v2-act="drill-mic">${listening ? `${icon('stop')} ${T('Listening…', 'Ouvindo…')}` : `${icon('mic')} ${T('Check with mic', 'Checar no mic')}`}</button>
          </div>
          <button type="button" class="btn big" data-v2-act="drill-done">✓ ${T('Mark practiced', 'Marcar praticado')}</button>
        </footer>
      </section>`;
    }

    function drillLiveText(chk) {
      if (chk.k === 'notes') {
        const cur = chk.seq[chk.i];
        return `<b>${chk.i}/${chk.seq.length}</b> · ${cur != null ? T(`Next note: ${U.noteName(cur)}`, `Próxima nota: ${U.noteName(cur)}`) : '✓'}`;
      }
      if (chk.k === 'strum') return `<b>${chk.times.length}/${chk.n}</b> ${T('strums heard', 'batidas ouvidas')}`;
      if (chk.k === 'chords') return `<b>${chk.i}/${chk.seq.length}</b> ${T('chords verified', 'acordes verificados')}`;
      return `<b>${Math.round(chk.progress() * 100)}%</b>`;
    }

    /* ───────── Full-Screen Stage 2: Note Hunter (Fretboard Geography Game, 0–3 or 0–12) */
    function newHunterRound(maxFret) {
      const idx = Math.floor(Math.random() * V2.NATURAL_PCS.length);
      const target = V2.NATURAL_PCS[idx];
      const spots = V2.notePositions(target.pc, maxFret);
      return {
        mode: 'hunter',
        maxFret,
        target,
        spots,
        found: [], // keys "s-f"
        score: active?.mode === 'hunter' ? active.score : 0,
        showHint: false,
        msg: '',
      };
    }

    function renderHunterStage() {
      const { maxFret, target, spots, found, score, showHint } = active;
      const foundSet = new Set(found);
      const dots = spots.map((sp) => {
        const k = `${sp.s}-${sp.f}`;
        const ok = foundSet.has(k);
        if (ok) return { s: sp.s, f: sp.f, fill: 'var(--leaf)', text: '✓' };
        if (showHint) return { s: sp.s, f: sp.f, fill: 'var(--sun)', text: '?' };
        return null;
      }).filter(Boolean);
      const allFound = found.length >= spots.length;

      return `<section class="stage stage-v2 stage-hunter">
        <div class="v2-bar">
          <button type="button" class="link-btn" data-v2-act="close">← ${T('Back', 'Voltar')}</button>
          <span class="eyebrow" style="margin:0">🧭 ${T('Note Hunter', 'Caça-Notas')}</span>
          <span class="v2-tag">⭐ ${score}</span>
        </div>
        <div class="stage-body center-stage">
          <div class="chips sm-chips" style="margin-bottom:6px">
            <button type="button" class="chip${maxFret === 3 ? ' on' : ''}" data-v2-act="hunter-range" data-max="3">${T('Easy: Frets 0–3', 'Fácil: Casas 0–3')}</button>
            <button type="button" class="chip${maxFret === 12 ? ' on' : ''}" data-v2-act="hunter-range" data-max="12">${T('Master: Frets 0–12', 'Mestre: Casas 0–12')}</button>
          </div>
          <h1 class="lesson-title">${T(`Find ${target.en}`, `Ache ${target.pt}`)}</h1>
          <p class="cue">${allFound ? T('All spots found! Ready for the next note.', 'Todas encontradas! Pronta a próxima nota.') : T(`Found ${found.length} of ${spots.length} spots. Pluck the ukulele or tap spots below.`, `Encontradas ${found.length} de ${spots.length}. Toque no ukulele ou toque nos botões abaixo.`)}</p>
          <div class="neck-scroll">${diagrams.neck({ frets: maxFret === 3 ? 5 : 12, dots, label: target.en })}</div>
          <div class="hunter-spots">${spots.map((sp) => {
            const k = `${sp.s}-${sp.f}`, ok = foundSet.has(k);
            return `<button type="button" class="spot-btn${ok ? ' ok' : ''}" data-v2-act="hunter-tap" data-k="${k}" data-s="${sp.s}" data-f="${sp.f}">${ok ? '✓ ' : ''}${U.STR[sp.s]} ${sp.f === 0 ? T('open', 'solta') : T(`fret ${sp.f}`, `casa ${sp.f}`)}</button>`;
          }).join('')}</div>
          ${listening ? `<div class="lvl"><i id="lvl"></i><b id="lvlfloor"></b><span>${T('microphone level', 'nível do microfone')}</span></div>` : ''}
          <p class="hint" style="margin-top:4px">${maxFret === 12 ? T('Landmarks: Fret 5 = C–F–A–D · Fret 7 = D–G–B–E · Fret 12 = G–C–E–A (8ª↑)', 'Marcos: Casa 5 = C–F–A–D · Casa 7 = D–G–B–E · Casa 12 = G–C–E–A (8ª↑)') : T('Open strings: G (Sol) · C (Dó) · E (Mi) · A (Lá)', 'Cordas soltas: G (Sol) · C (Dó) · E (Mi) · A (Lá)')}</p>
        </div>
        <footer class="stage-dock">
          <div class="dock-assist">
            <button type="button" class="btn ghost sm${listening ? ' listening' : ''}" data-v2-act="hunter-mic">${listening ? `${icon('stop')} ${T('Listening…', 'Ouvindo…')}` : `${icon('mic')} ${T('Listen with mic', 'Ouvir no mic')}`}</button>
            <button type="button" class="btn ghost sm" data-v2-act="hunter-hint">${showHint ? T('Hide hint', 'Esconder dica') : T('Show hint', 'Mostrar dica')}</button>
          </div>
          <button type="button" class="btn big" data-v2-act="hunter-next">${T('Next note →', 'Próxima nota →')}</button>
        </footer>
      </section>`;
    }

    /* ───────── Full-Screen Stage 3: Kid Mini-Games (Nino 4–5 & Theo 6–7) */
    function renderKidGameStage() {
      const g = active.game;
      const seq = g.sequence || [];
      const curChord = g.chord || seq[active.idx % Math.max(1, seq.length)] || 'Fadd9';
      const isTraffic = g.id === 'kid-traffic';
      const isEcho = g.id === 'kid-echo';

      let bodyHTML = '';
      if (isTraffic) {
        const green = active.light !== 'red';
        bodyHTML = `<div class="traffic-orb ${green ? 'go' : 'stop'}">${green ? '🟢 ' + T('STRUM!', 'TOCA!') : '🔴 ' + T('FREEZE!', 'ESTÁTUA!')}</div>
          ${diagrams.stickerBoard(curChord, false)}
          <div class="st-row-big">${stickerPillsHTML(curChord)}</div>`;
      } else if (isEcho) {
        const sIdx = active.idx % 4;
        bodyHTML = `<div class="echo-pads">${U.OPEN.map((m, i) => `
          <button type="button" class="echo-pad${i === sIdx ? ' glow' : ''}${active.doneCount > i ? ' ok' : ''}" data-v2-act="kid-echo-pad" data-s="${i}">
            <b>${U.STR[i]}</b><span>${U.notePt(m)}</span>
          </button>`).join('')}</div>
          <p class="cue">${T(`Pluck string ${U.STR[sIdx]} (${U.notePt(U.OPEN[sIdx])})!`, `Toque a corda ${U.STR[sIdx]} (${U.notePt(U.OPEN[sIdx])})!`)}</p>`;
      } else {
        const asleep = active.asleep;
        bodyHTML = `<div class="kid-status-pill${asleep ? ' sleep' : ' awake'}">${asleep ? '🌙 ' + T('Nighttime — Rest hands!', 'Noite — Mãos descansam!') : '☀️ ' + T('Morning — Press the glowing dot & strum!', 'Dia — Aperte a bolinha brilhando e toque!')}</div>
          ${diagrams.stickerBoard(asleep ? null : curChord, false)}
          <div class="st-row-big">${asleep ? '' : `${stickerPillsHTML(curChord)} · <b>${CHORDS[curChord]?.sym === 'Fadd9' ? 'F9' : CHORDS[curChord]?.sym}</b>`}</div>`;
      }

      const kidGames = V2.KID_GAMES.filter((x) => x.ages.includes(profile.mode));
      const gIdx = kidGames.findIndex((x) => x.id === g.id);
      const prevG = gIdx > 0 ? kidGames[gIdx - 1] : null;
      const nextG = gIdx >= 0 && gIdx + 1 < kidGames.length ? kidGames[gIdx + 1] : null;

      return `<section class="stage stage-v2 stage-kidgame">
        <div class="v2-bar">
          <button type="button" class="link-btn" data-v2-act="close">← ${T('Back', 'Voltar')}</button>
          <span class="eyebrow" style="margin:0">${g.emoji} ${esc(L(g.title))}</span>
          <span class="v2-steppers">
            <button type="button" class="step-ctrl-btn sm" ${prevG ? `data-v2-act="open-kidgame" data-id="${prevG.id}"` : 'disabled'} aria-label="${T('Easier game', 'Jogo mais fácil')}">‹</button>
            <span class="v2-tag">⭐ ${active.stars || 0}/4</span>
            <button type="button" class="step-ctrl-btn sm" ${nextG ? `data-v2-act="open-kidgame" data-id="${nextG.id}"` : 'disabled'} aria-label="${T('Harder game', 'Jogo mais difícil')}">›</button>
          </span>
        </div>
        <div class="stage-body center-stage">
          <p class="cue">${esc(L(g.cue))}</p>
          ${bodyHTML}
          ${listening ? `<div class="lvl"><i id="lvl"></i><b id="lvlfloor"></b><span>${T('listening for ukulele…', 'ouvindo o ukulele…')}</span></div>` : ''}
          <p class="hint" id="v2-kid-fb" style="text-align:center;min-height:1.1em;margin:2px 0 0">${esc(active.msg || '')}</p>
        </div>
        <footer class="stage-dock">
          <div class="dock-assist">
            <button type="button" class="btn ghost sm" data-v2-act="kid-hear">${icon('play')} ${T('Hear sound', 'Ouvir som')}</button>
            <button type="button" class="btn ghost sm${listening ? ' listening' : ''}" data-v2-act="kid-mic">${listening ? `${icon('stop')} ${T('Listening…', 'Ouvindo…')}` : `${icon('mic')} ${T('Mic listen', 'Ouvir no mic')}`}</button>
          </div>
          <button type="button" class="btn big sea" data-v2-act="kid-step">${active.stars >= 4 ? '🎉 ' + T('Finish & Collect Star!', 'Terminar e Ganhar Estrela!') : isTraffic ? (active.light === 'red' ? '🟢 ' + T('Green Light!', 'Sinal Verde!') : '🔴 ' + T('Red Light — Freeze!', 'Sinal Vermelho — Estátua!')) : '⭐ ' + T('Next round!', 'Próxima rodada!')}</button>
        </footer>
      </section>`;
    }

    /* ───────── Full-Screen Stage 4: Family Jam Co-Play (Concert Chords + Soprano 1-Finger Stickers) */
    function renderJamStage() {
      const jam = active.jam;
      const curBar = jam.bars[active.barIdx] || jam.bars[0];
      const dadCh = CHORDS[curBar.dad] || CHORDS.C;
      const kidCh = CHORDS[curBar.kid] || CHORDS.Fadd9;
      const catalogSongs = window.SONG_CATALOG || [];
      const curGroove = V2.GROOVES[active.grooveId || jam.groove.id] || V2.GROOVES.steady4;
      const jn = jamNames();
      const patTxt = active.simpleJam
        ? T('1 strum / bar · Simple', '1 batida / compasso · Fácil')
        : curGroove.pat.replace(/\./g, '·');

      // Show a rolling window of 6 bars centered around active.barIdx
      const winStart = Math.max(0, Math.min(jam.bars.length - 6, active.barIdx - 1));
      const winBars = jam.bars.slice(winStart, winStart + 6);

      return `<section class="stage stage-v2 stage-jam">
        <div class="v2-bar">
          <button type="button" class="link-btn" data-v2-act="close">← ${T('Back', 'Voltar')}</button>
          <span class="eyebrow" style="margin:0">🎸 ${T('Family Jam', 'Tocar em Família')}</span>
          <span class="v2-tag">${T('Key', 'Tom')}: ${esc(jam.key)}</span>
        </div>
        <div class="stage-body">
          <div class="jam-picker-row">
            <select id="jam-song" aria-label="${T('Song', 'Música')}">${catalogSongs.map((sg) => `<option value="${esc(sg.title)}"${sg.title === jam.title ? ' selected' : ''}>${esc(sg.title)}</option>`).join('')}</select>
            <span class="bpm sm-bpm"><button type="button" data-v2-act="jam-bpm" data-d="-4">−</button><b>${active.bpm}</b><small>BPM</small><button type="button" data-v2-act="jam-bpm" data-d="4">+</button></span>
          </div>
          <div class="jam-lane dad-lane">
            <div class="lane-head"><span>🎸 <b>${esc(jn.adult)}</b></span><small>${active.simpleJam ? T('Simple mode', 'Modo fácil') : esc(L(curGroove.name))}</small></div>
            <div class="jam-bars">${winBars.map((b) => `<span class="jbar${b.bi === active.barIdx ? ' on' : ''}">${CHORDS[b.dad]?.sym || b.dad}</span>`).join('')}</div>
            <div class="jam-chord-mini">
              <div class="jam-svg-sm">${diagrams.chordChart(dadCh)}</div>
              <div class="jam-meta"><b>${dadCh.label}</b><small>${patTxt}</small></div>
            </div>
          </div>
          <div class="jam-lane kid-lane">
            <div class="lane-head"><span>🌈 <b>${esc(jn.kid)}</b></span><small>${curBar.section}</small></div>
            <div class="jam-bars">${winBars.map((b) => {
              const sts = U.chordStickers(b.kid) || [];
              const bg = sts[0] ? sts[0].hex : 'var(--sea)';
              return `<span class="jbar kid-jbar${b.bi === active.barIdx ? ' on' : ''}" style="--st:${bg}">${b.kid === 'Fadd9' ? 'F9' : b.kid === 'C6' ? '○' : b.kid}</span>`;
            }).join('')}</div>
            <div class="jam-kid-cue">
              <div class="st-row-big">${stickerPillsHTML(kidCh.id)}</div>
              <small>${kidCh.label}${jn.toddler ? ' · ' + esc(jn.toddler) : ''}</small>
            </div>
          </div>
        </div>
        <footer class="stage-dock">
          <div class="dock-assist">
            <button type="button" class="btn sm ghost${active.simpleJam ? ' sea' : ''}" data-v2-act="jam-simple">✨ ${active.simpleJam ? T('Simple (1/bar)', 'Fácil (1/comp.)') : T('Full groove', 'Batida')}</button>
            <button type="button" class="btn ghost sm" data-v2-act="jam-groove"${active.simpleJam ? ' disabled' : ''}>🌊 ${esc(L(curGroove.name))}</button>
            <button type="button" class="btn ghost sm" data-v2-act="jam-step">${T('Next →', 'Próx. →')}</button>
          </div>
          <button type="button" class="btn big${Player.on ? ' sea' : ''}" data-v2-act="jam-play">${Player.on ? `${icon('stop')} ${T('Stop Jam', 'Parar Jam')}` : `${icon('play')} ${T('Play Family Jam!', 'Tocar em Família!')}`}</button>
        </footer>
      </section>`;
    }

    function view() {
      if (!active) return null;
      if (active.mode === 'drill') return renderDrillStage();
      if (active.mode === 'hunter') return renderHunterStage();
      if (active.mode === 'kidgame') return renderKidGameStage();
      if (active.mode === 'jam') return renderJamStage();
      return null;
    }

    /* ───────── Actions */
    async function action(b) {
      const act = b.dataset.v2Act;
      if (!act) return;

      if (act === 'close') { closeStage(); return; }

      if (act === 'open-drill') {
        const d = V2.DRILLS.find((x) => x.id === b.dataset.id) || V2.DRILLS[0];
        stop();
        active = { mode: 'drill', drill: d, bpm: d.bpm || 70, grooveId: d.groove || null, chordId: d.chord || 'C', muted: false, slotIdx: -1, step: 0, msg: '' };
        closeSheet();
        render();
        return;
      }

      if (act === 'open-hunter') {
        stop();
        const maxF = Number(b.dataset.max) || (profile.kid ? 3 : 12);
        active = newHunterRound(maxF);
        closeSheet();
        render();
        return;
      }

      if (act === 'open-kidgame') {
        const g = V2.KID_GAMES.find((x) => x.id === b.dataset.id) || V2.KID_GAMES[0];
        stop();
        active = { mode: 'kidgame', game: g, idx: 0, stars: 0, doneCount: 0, light: 'green', asleep: false };
        closeSheet();
        render();
        return;
      }

      if (act === 'open-jam') {
        stop();
        const gSong = state().goal?.song;
        const cat = window.SONG_CATALOG || [];
        const src = gSong || SongGoal.parseSong(cat[0]);
        const jam = V2.familyJamParts(src);
        active = { mode: 'jam', jam, barIdx: 0, bpm: jam.tempo, grooveId: jam.groove.id, simpleJam: true };
        closeSheet();
        render();
        return;
      }

      if (act === 'pick-kid-song') {
        stop();
        closeSheet();
        if (selectCatalogSong) selectCatalogSong(b.dataset.title, b.dataset.artist || '');
        return;
      }

      // ── Drill Lab actions
      if (active?.mode === 'drill') {
        const d = active.drill;
        if (act === 'drill-groove') {
          Player.stop();
          active.grooveId = b.dataset.g;
          const g = V2.GROOVES[active.grooveId];
          if (g) active.bpm = g.bpm;
          render(); return;
        }
        if (act === 'drill-mute') {
          Player.stop();
          active.muted = !active.muted;
          render(); return;
        }
        if (act === 'drill-bpm') {
          Player.stop();
          active.bpm = Math.max(44, Math.min(120, (active.bpm || 70) + Number(b.dataset.d)));
          render(); return;
        }
        if (act === 'drill-step' && d.events) {
          // Learner picks the note to play (tap a step or ‹ ›): move the cursor and let them hear it once.
          const i = Math.max(0, Math.min(d.events.length - 1, Number(b.dataset.i) || 0));
          if (Player.on) { Player.stop(); active.slotIdx = -1; render(); }
          active.step = i;
          lightStep(d.events, i);
          const e = d.events[i];
          Snd.load().then(() => Snd.pluck(U.OPEN[e.s] + e.f, Snd.ensure().currentTime + 0.02, 0.34, 1.4));
          return;
        }
        if (act === 'drill-play') {
          if (Player.on) { Player.stop(); active.slotIdx = -1; render(); return; }
          if (listening) { listening = false; liveCheck = null; await Mic.stop(); }
          if (d.kind === 'strum-drill') {
            const g = V2.GROOVES[active.grooveId || d.groove];
            const ch = active.chordId || d.chord || 'C';
            await Player.start({ seq: [ch], pat: g.pat }, active.bpm, {
              click: true,
              muted: active.muted,
              onSlot: (slot) => {
                document.querySelectorAll('.slot').forEach((el) => el.classList.toggle('on', Number(el.dataset.slot) === slot));
              },
            });
          } else if (d.events) {
            await Player.start({ notes: d.events }, active.bpm, {
              click: true,
              onSlot: (idx) => {
                active.slotIdx = idx;
                active.step = idx;
                lightStep(d.events, idx);
              },
            });
          } else if (d.demo) {
            await Player.start(d.demo, active.bpm, { click: true });
          }
          render(); return;
        }
        if (act === 'drill-mic') {
          if (listening) { listening = false; liveCheck = null; await Mic.stop(); render(); return; }
          Player.stop();
          const spec = d.check || (d.kind === 'strum-drill'
            ? { k: 'strum', n: 12, even: true, chords: active.muted ? [] : [active.chordId || d.chord || 'C'] }
            : { k: 'strum', n: 8, even: false });
          liveCheck = makeCheck(spec);
          if (liveCheck.k === 'notes') { active.step = 0; active.slotIdx = -1; }
          try {
            listening = true; frameN = 0; active.msg = '';
            render();
            await Mic.start(async (fr) => {
              if (!listening || !liveCheck) return;
              liveCheck.feed(fr);
              if (showLevel) showLevel(fr);
              if (liveCheck.done) {
                listening = false;
                const pass = liveCheck.pass !== false;
                liveCheck = null;
                await Mic.stop();
                if (!pass) {
                  active.msg = T('Keep an even beat — try a touch slower.', 'Mantenha o pulso firme — tente um pouco mais devagar.');
                  render(); return;
                }
                completeDrill(d, 'mic');
                return;
              }
              if (++frameN % 3 === 0) {
                const box = document.querySelector('#v2-live');
                if (box) box.innerHTML = drillLiveText(liveCheck);
                // The step cursor follows what the mic has verified so far.
                if (liveCheck.k === 'notes' && d.events && liveCheck.i < d.events.length && liveCheck.i !== active.step) {
                  active.step = liveCheck.i;
                  lightStep(d.events, active.step);
                }
              }
            }, false);
          } catch {
            listening = false; liveCheck = null;
            active.msg = T('Microphone unavailable — practice and tap "Mark practiced".', 'Microfone indisponível — pratique e toque em "Marcar praticado".');
            render();
          }
          return;
        }
        if (act === 'drill-done') {
          completeDrill(d, 'self');
          return;
        }
      }

      // ── Note Hunter actions
      if (active?.mode === 'hunter') {
        if (act === 'hunter-range') {
          stop();
          active = newHunterRound(Number(b.dataset.max) || 12);
          render(); return;
        }
        if (act === 'hunter-hint') { active.showHint = !active.showHint; render(); return; }
        if (act === 'hunter-next') {
          stop();
          active = newHunterRound(active.maxFret);
          render(); return;
        }
        if (act === 'hunter-tap') {
          const sIdx = Number(b.dataset.s), f = Number(b.dataset.f), k = b.dataset.k;
          Snd.load().then(() => Snd.pluck(U.OPEN[sIdx] + f, Snd.ensure().currentTime + 0.02, 0.34, 1.4));
          if (!active.found.includes(k)) {
            active.found.push(k);
            if (active.found.length >= active.spots.length) {
              active.score++;
              const v2 = v2State();
              v2.hunterBest = Math.max(v2.hunterBest || 0, active.score);
              v2.mastery['n-l3-landmarks'] = Math.max(v2.mastery['n-l3-landmarks'] || 0, 1);
              save();
              if (chime) chime();
              if (window.UI) UI.confetti();
            }
          }
          render(); return;
        }
        if (act === 'hunter-mic') {
          if (listening) { listening = false; liveCheck = null; await Mic.stop(); render(); return; }
          try {
            listening = true;
            render();
            let stable = 0, lastMidi = -1;
            await Mic.start(async (fr) => {
              if (!listening || active?.mode !== 'hunter') return;
              if (showLevel) showLevel(fr);
              if (performance.now() < muteUntil) { stable = 0; return; }
              if (fr.midi && fr.clarity > 0.8 && fr.rms > Math.max(0.006, 2.5 * (fr.floor || 0)) && Math.abs(fr.midi - Math.round(fr.midi)) < 0.45) {
                const m = Math.round(fr.midi);
                if (m === lastMidi) stable++; else { lastMidi = m; stable = 1; }
                if (stable >= 3 && U.pc(m) === active.target.pc) {
                  // Mark first unfound spot matching this pitch (or pitch class)
                  const spot = active.spots.find((sp) => !active.found.includes(`${sp.s}-${sp.f}`) && sp.midi === m)
                    || active.spots.find((sp) => !active.found.includes(`${sp.s}-${sp.f}`));
                  if (spot) {
                    active.found.push(`${spot.s}-${spot.f}`);
                    stable = 0;
                    if (active.found.length >= active.spots.length) {
                      listening = false;
                      await Mic.stop();
                      active.score++;
                      const v2 = v2State();
                      v2.hunterBest = Math.max(v2.hunterBest || 0, active.score);
                      save();
                      if (chime) chime();
                      if (window.UI) UI.confetti();
                    }
                    render();
                  }
                }
              } else { stable = 0; }
            }, false);
          } catch {
            listening = false;
            if (window.UI) UI.toast(T('Mic blocked — tap spots directly to hear & practice.', 'Mic bloqueado — toque nos botões para ouvir e praticar.'));
            render();
          }
          return;
        }
      }

      // ── Kid Mini-Game actions
      if (active?.mode === 'kidgame') {
        const g = active.game;
        const seq = g.sequence || [];
        const curChord = g.chord || seq[active.idx % Math.max(1, seq.length)] || 'Fadd9';
        if (act === 'kid-hear') {
          if (listening) muteMic(1200);
          if (g.id === 'kid-echo') Snd.string(active.idx % 4);
          else Snd.chord(curChord);
          return;
        }
        if (act === 'kid-echo-pad') {
          if (listening) muteMic(1100);
          const sIdx = Number(b.dataset.s);
          Snd.string(sIdx);
          if (sIdx === active.idx % 4) {
            active.idx++; active.doneCount++; active.stars = Math.min(4, active.stars + 1);
            if (listening) liveCheck = makeKidCheck(g, curChord, active.idx);
            if (window.UI) UI.buzz(15);
            render();
          }
          return;
        }
        if (act === 'kid-mic') {
          if (listening) { listening = false; liveCheck = null; await Mic.stop(); render(); return; }
          if ((active.stars || 0) >= 4) { active.stars = 0; active.doneCount = 0; active.idx = 0; active.asleep = false; active.light = 'green'; }
          const startChord = g.chord || seq[active.idx % Math.max(1, seq.length)] || 'Fadd9';
          liveCheck = makeKidCheck(g, startChord, active.idx);
          active.msg = g.id === 'kid-echo'
            ? T(`Pluck open ${U.STR[active.idx % 4]} (${U.notePt(U.OPEN[active.idx % 4])})…`, `Toque a corda solta ${U.STR[active.idx % 4]} (${U.notePt(U.OPEN[active.idx % 4])})…`)
            : T(`Strum ${kidChordLabel(startChord)} on your ukulele…`, `Toque ${kidChordLabel(startChord)} no ukulele…`);
          try {
            listening = true; render();
            await Mic.start(async (fr) => {
              if (!listening || active?.mode !== 'kidgame' || !liveCheck) return;
              if (showLevel) showLevel(fr);
              if (performance.now() < muteUntil) {
                if ('pending' in liveCheck) liveCheck.pending = null;
                return;
              }
              if ((active.stars || 0) >= 4) {
                listening = false; liveCheck = null;
                await Mic.stop();
                render(); return;
              }
              // Respect Nighttime (rest hands) and Red Light (freeze!)
              if ((g.id === 'kid-wakeup' && active.asleep) || (g.id === 'kid-traffic' && active.light === 'red')) {
                if ('pending' in liveCheck) liveCheck.pending = null;
                if (fr.onset && fr.rms > Math.max(0.012, 3 * (fr.floor || 0))) {
                  const warn = active.asleep
                    ? T('🌙 Nighttime — rest your hands!', '🌙 Noite — mãos descansando!')
                    : T('🔴 Red Light — freeze hands off the strings!', '🔴 Sinal Vermelho — estátua sem tocar!');
                  active.msg = warn;
                  const fb = document.querySelector('#v2-kid-fb');
                  if (fb) fb.textContent = warn;
                }
                return;
              }
              const targetChord = g.chord || seq[active.idx % Math.max(1, seq.length)] || 'Fadd9';
              const awardStar = async (msg) => {
                active.stars = Math.min(4, (active.stars || 0) + 1);
                active.idx++; active.usedMic = true;
                active.msg = msg;
                muteMic(1200);
                if (active.stars >= 4) {
                  listening = false; liveCheck = null;
                  await Mic.stop();
                  if (chime) chime();
                  if (window.UI) { UI.buzz(15); UI.confetti(); }
                } else {
                  const nextChord = g.chord || seq[active.idx % Math.max(1, seq.length)] || 'Fadd9';
                  if (g.id !== 'kid-echo' || liveCheck.done) liveCheck = makeKidCheck(g, nextChord, active.idx);
                  if (chime) chime();
                  if (window.UI) UI.buzz(15);
                }
                render();
              };
              if (g.id === 'kid-echo') {
                const prevI = liveCheck.i;
                liveCheck.feed(fr);
                if (liveCheck.i > prevI) {
                  const sIdx = active.idx % 4;
                  active.doneCount++;
                  await awardStar(T(`✓ Nice ${U.STR[sIdx]} (${U.notePt(U.OPEN[sIdx])})!`, `✓ Mandou bem no ${U.STR[sIdx]} (${U.notePt(U.OPEN[sIdx])})!`));
                }
                return;
              }
              const prevRej = liveCheck.rejected;
              liveCheck.feed(fr);
              if (liveCheck.done) {
                const nextChord = g.chord || seq[(active.idx + 1) % Math.max(1, seq.length)] || 'Fadd9';
                const doneMsg = (active.stars || 0) + 1 >= 4
                  ? T(`🎉 Great ${kidChordLabel(targetChord)}! Collect your star!`, `🎉 Ótimo ${kidChordLabel(targetChord)}! Pegue sua estrela!`)
                  : T(`✓ Nice ${kidChordLabel(targetChord)}! Next: ${kidChordLabel(nextChord)}`, `✓ Ótimo ${kidChordLabel(targetChord)}! Próximo: ${kidChordLabel(nextChord)}`);
                await awardStar(doneMsg);
                return;
              }
              if (liveCheck.rejected > prevRej) {
                const msg = liveCheck.heard === 'C6' && targetChord !== 'C6'
                  ? T('Heard open strings — press the glowing sticker firmly!', 'Ouvi cordas soltas — aperte firme o adesivo brilhando!')
                  : liveCheck.heard
                    ? T(`Heard ${kidChordLabel(liveCheck.heard)} — press the glowing sticker for ${kidChordLabel(targetChord)}!`, `Ouvi ${kidChordLabel(liveCheck.heard)} — aperte o adesivo brilhando para ${kidChordLabel(targetChord)}!`)
                    : T(`Ignored ${liveCheck.rejected} other sound(s) — strum ${kidChordLabel(targetChord)} clearly.`, `Ignorei ${liveCheck.rejected} outro(s) som(ns) — toque ${kidChordLabel(targetChord)} firme.`);
                active.msg = msg;
                const fb = document.querySelector('#v2-kid-fb');
                if (fb) fb.textContent = msg;
              }
            }, false);
          } catch {
            listening = false; liveCheck = null; render();
          }
          return;
        }
        if (act === 'kid-step') {
          if (active.stars >= 4) {
            const v2 = v2State();
            v2.stickersEarned = (v2.stickersEarned || 0) + 1;
            v2.history.push({ date: today(), id: g.id, title: g.title.en, evidence: active.usedMic ? 'mic' : 'self' });
            save();
            if (chime) chime();
            if (window.UI) { UI.confetti(); UI.toast(T('⭐ Awesome job! Star collected!', '⭐ Mandou bem! Estrela garantida!')); }
            closeStage();
            return;
          }
          if (g.id === 'kid-traffic') {
            active.light = active.light === 'red' ? 'green' : 'red';
            if (active.light === 'green') active.stars = Math.min(4, active.stars + 1);
          } else if (g.id === 'kid-wakeup') {
            active.asleep = !active.asleep;
            if (!active.asleep) { active.idx++; active.stars = Math.min(4, active.stars + 1); }
          } else {
            active.idx++;
            active.stars = Math.min(4, active.stars + 1);
          }
          active.msg = '';
          if (listening) {
            const nextChord = g.chord || seq[active.idx % Math.max(1, seq.length)] || 'Fadd9';
            liveCheck = makeKidCheck(g, nextChord, active.idx);
          }
          render(); return;
        }
      }

      // ── Family Jam actions
      if (active?.mode === 'jam') {
        const jam = active.jam;
        if (act === 'jam-bpm') {
          Player.stop();
          active.bpm = Math.max(48, Math.min(116, active.bpm + Number(b.dataset.d)));
          render(); return;
        }
        if (act === 'jam-simple') {
          Player.stop();
          active.simpleJam = !active.simpleJam;
          render(); return;
        }
        if (act === 'jam-groove') {
          Player.stop();
          active.simpleJam = false;
          const ids = ['steady4', 'island', 'reggae', 'chuck', 'xote', 'baiao', 'waltz'];
          const next = ids[(ids.indexOf(active.grooveId) + 1) % ids.length];
          active.grooveId = next;
          render(); return;
        }
        if (act === 'jam-step') {
          Player.stop();
          active.barIdx = (active.barIdx + 1) % jam.bars.length;
          render(); return;
        }
        if (act === 'jam-play') {
          if (Player.on) { Player.stop(); render(); return; }
          const g = V2.GROOVES[active.grooveId] || jam.groove;
          const pat = active.simpleJam ? (jam.beats === 3 ? 'D.....' : 'D.......') : g.pat;
          const seq = jam.bars.map((x) => x.dad);
          await Player.start({ seq, pat }, active.bpm, {
            click: true,
            onSlot: (slot, ci) => {
              if (active?.mode !== 'jam') return;
              if (ci !== active.barIdx) {
                active.barIdx = ci;
                render();
              }
            },
          });
          render(); return;
        }
      }
    }

    function changeJamSong(title) {
      if (active?.mode !== 'jam') return;
      stop();
      const raw = (window.SONG_CATALOG || []).find((s) => s.title === title);
      if (!raw) return;
      const jam = V2.familyJamParts(SongGoal.parseSong(raw));
      active = { mode: 'jam', jam, barIdx: 0, bpm: jam.tempo, grooveId: jam.groove.id, simpleJam: active.simpleJam !== false };
      render();
    }

    function completeDrill(d, evidence) {
      stop();
      const v2 = v2State();
      v2.mastery[d.id] = Math.min(2, (v2.mastery[d.id] || 0) + (evidence === 'mic' ? 2 : 1));
      v2.history.push({ date: today(), id: d.id, title: d.title.en, evidence });
      save();
      if (chime) chime();
      if (window.UI) { UI.confetti(); UI.toast(T('✓ Skill progress saved!', '✓ Progresso salvo!')); }
      closeStage();
    }

    return {
      isOpen: () => Boolean(active),
      mode: () => (active ? active.mode : null),
      clear: () => { stop(); active = null; },
      openJam,
      view,
      skillsSheet,
      action,
      changeJamSong,
      stop,
      close: closeStage,
      stickerPillsHTML,
    };
  }

  window.V2UI = { init };
})();
