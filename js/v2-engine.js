/* Ukulele Master V2 Engine — pure, Node-testable pedagogy & arrangement core:
   1) Generalized 1-Finger Song Auto-Arranger (Fadd9/C7 & Am/C framework)
   2) Same-Key Family Jam Harmonizer (Dad full chords + Boys 1-finger sticker hits)
   3) Strumming & Groove Library (L0–L7 incl. Island, Chuck, Reggae, Brazilian Xote/Baião/Samba)
   4) 4-Pillar Mastery Framework (Hands · Neck · Groove · Acoustic Instrumental I1–I6)
   5) Kid Mini-Games (Nino 4–5 & Theo 6–7) + Smart Interleaved Daily Drill Picker */
(function (root) {
  const U = root.UKE || {};
  const B = (en, pt) => ({ en, pt });

  /* ───────── 1. Strumming & Groove Library (L0 → L7) */
  const GROOVES = {
    steady4: { id: 'steady4', level: 1, beats: 4, pat: 'D.D.D.D.', bpm: 72,
      name: B('Steady Four', 'Quatro Firmes'),
      cue: B('Even downstrums on 1–2–3–4. Loose wrist, nail side of index finger.', 'Batidas iguais para baixo em 1–2–3–4. Pulso solto, unha do indicador.') },
    waltz: { id: 'waltz', level: 1, beats: 3, pat: 'D.D.D.', bpm: 72,
      name: B('Waltz 3/4', 'Valsa 3/4'),
      cue: B('Strong beat 1, light beats 2 and 3: ONE-two-three.', 'Tempo 1 forte, tempos 2 e 3 leves: UM-dois-três.') },
    eighths: { id: 'eighths', level: 2, beats: 4, pat: 'DUDUDUDU', bpm: 70,
      name: B('Down-Up Eighths', 'Baixo-Cima (Colcheias)'),
      cue: B('Down on the numbers, light up-brush on every “&”. Hand moves like a pendulum.', 'Baixo nos números, volta leve no “e”. A mão balança como um pêndulo.') },
    folk: { id: 'folk', level: 3, beats: 4, pat: 'D.DUD.DU', bpm: 74,
      name: B('Ghost / Folk Strum', 'Batida Folk (Passa no Ar)'),
      cue: B('Keep swinging up on the dots without touching the strings: down, (miss), down-up.', 'Continue subindo nos pontinhos sem encostar nas cordas: baixo, (passa), baixo-cima.') },
    island: { id: 'island', level: 4, beats: 4, pat: 'D.DU.UDU', bpm: 78,
      name: B('Island Strum', 'Batida da Ilha'),
      cue: B('Say “down, down-up, up-down-up”. Never stop the downward air-swing on beat 3!', 'Fale “baixo, baixo-cima, cima-baixo-cima”. Nunca pare a descida no ar no tempo 3!') },
    chuck: { id: 'chuck', level: 5, beats: 4, pat: 'D.XU.UXU', bpm: 76,
      name: B('Island + Chuck', 'Batida da Ilha + Abafado'),
      cue: B('On X, brush down and land the soft edge of your palm on the strings at once: crisp “tch”.', 'No X, desça e encoste a lateral macia da palma nas cordas ao mesmo tempo: um “tch” seco.') },
    reggae: { id: 'reggae', level: 6, beats: 4, pat: '.U.U.U.U', bpm: 76,
      name: B('Reggae Off-Beat', 'Levada Reggae (Contratempo)'),
      cue: B('Skip the numbers; strike on the “&”s and relax left-hand pressure right after for a crisp bounce.', 'Pule os números; toque nos “e” e alivie a mão esquerda logo depois para dar o balanço.') },
    xote: { id: 'xote', level: 7, beats: 4, pat: 'D.UDU.DU', bpm: 78,
      name: B('Brazilian Xote', 'Xote Brasileiro'),
      cue: B('Relaxed, swaying groove for Brazilian folk songs: down, up-down-up, down-up.', 'Balanço macio para cantigas e forró leve: baixo, cima-baixo-cima, baixo-cima.') },
    baiao: { id: 'baiao', level: 7, beats: 4, pat: 'D..UD.U.', bpm: 80,
      name: B('Brazilian Baião', 'Baião Brasileiro'),
      cue: B('Syncopated zabumba pulse for Asa Branca & Nordeste songs: strong 1, upbeat “&” of 2, beat 3.', 'Pulso sincopado de zabumba para Asa Branca: tempo 1 forte, “e” do 2, tempo 3.') },
    samba: { id: 'samba', level: 7, beats: 4, pat: 'D.XUD.XU', bpm: 80,
      name: B('Simple Samba', 'Samba Simplificado'),
      cue: B('Alternating light bass downstrum and crisp chuck backbeat — keep the wrist effortless.', 'Alternando descida leve e abafado curto — mantenha o pulso bem solto.') },
  };

  /* ───────── 2. Generalized 1-Finger Song Auto-Arranger & Family Jam Harmonizer */
  const ONE_FINGER_SET = new Set(['Am', 'C', 'C7', 'A7', 'Fadd9', 'C6']);
  const isOneFingerChord = (id) => ONE_FINGER_SET.has(id);

  function songChordStats(song) {
    const counts = {};
    const order = [];
    (song?.sections || []).forEach((s) => {
      (s.bars || []).forEach((bar) => {
        bar.forEach((c) => {
          if (!counts[c]) order.push(c);
          counts[c] = (counts[c] || 0) + 1;
        });
      });
    });
    const ranked = order.slice().sort((a, b) => counts[b] - counts[a]);
    return { counts, order, ranked };
  }

  /* Takes ANY song (bundled or web-searched) and creates a kid-playable 1-finger arrangement
     using the Fê Stok Fadd9(Green)/C7(Yellow) Major I–V engine or Am(Blue)/C(Red) Minor engine. */
  function makeOneFingerArrangement(song, mode) {
    if (!song?.sections?.length) return null;
    const { order, ranked } = songChordStats(song);
    if (!order.length) return null;

    // Already 100% 1-finger? Keep exact chords, just mark as 1-finger!
    if (order.every(isOneFingerChord)) {
      return {
        ...song,
        tier: 'one-finger',
        oneFingerMap: Object.fromEntries(order.map((c) => [c, c])),
        tempo: Math.min(song.tempo || 74, mode === 'kid-explorer' ? 68 : 74),
      };
    }

    const firstChord = song.sections[0]?.bars?.[0]?.[0] || ranked[0];
    const isMinorSong = /m$/.test(song.key || '') || /m$/.test(firstChord);
    const strictOneFinger = mode === 'kid-explorer'; // Nino = strictly 1-finger; Theo can use F (Blue+Green) on 3-chord songs

    const map = {};
    let targetKey = 'F';

    if (isMinorSong) {
      targetKey = 'Am';
      // Primary minor chord -> Am (Blue); brightest contrasting chord -> C (Red)
      const tonic = ranked.find((c) => /m$/.test(c)) || firstChord;
      order.forEach((c) => {
        if (c === tonic || /m$/.test(c)) map[c] = 'Am';
        else map[c] = 'C';
      });
    } else if (order.length <= 2) {
      // Classic 2-chord Major I–V song -> Key of F: Fadd9 (Green) ↔ C7 (Yellow)
      targetKey = 'F';
      const tonic = firstChord;
      order.forEach((c) => {
        map[c] = c === tonic ? 'Fadd9' : 'C7';
      });
    } else {
      // 3+ chord Major song (e.g. C / F / G / Am)
      const tonic = firstChord;
      const minorChord = order.find((c) => /m$/.test(c));
      if (strictOneFinger) {
        // Nino: keep strictly 2 adjacent 1-finger stickers (Green Fadd9 & Yellow C7)
        targetKey = 'F';
        const dominant = ranked.find((c) => c !== tonic && !/m$/.test(c) && (c.endsWith('7') || c === 'G' || c === 'D' || c === 'A' || c === 'E')) || ranked[1];
        order.forEach((c) => {
          map[c] = c === dominant ? 'C7' : 'Fadd9';
        });
      } else {
        // Theo (kid-builder): Key of C using C (Red), Am (Blue), Fadd9 (Green) or F (Blue+Green), and C7/Fadd9
        targetKey = 'C';
        const subdom = order.find((c) => c !== tonic && !/m$/.test(c)) || 'F';
        const dom = order.find((c) => c !== tonic && c !== subdom && !/m$/.test(c)) || subdom;
        order.forEach((c) => {
          if (c === tonic) map[c] = 'C';
          else if (c === minorChord || /m$/.test(c)) map[c] = 'Am';
          else if (c === subdom) map[c] = 'F'; // Blue + Green!
          else if (c === dom) map[c] = 'Fadd9'; // Easy 1-finger green lift
          else map[c] = 'C';
        });
      }
    }

    const sections = song.sections.map((sec) => ({
      ...sec,
      bars: (sec.bars || []).map((bar) => bar.map((c) => map[c] || 'Fadd9')),
    }));

    return {
      ...song,
      key: targetKey,
      originalKey: song.originalKey || song.key || '',
      tempo: Math.min(song.tempo || 74, strictOneFinger ? 66 : 72),
      tier: strictOneFinger ? 'one-finger' : 'kid-bridge',
      oneFingerMap: map,
      sections,
    };
  }

  /* Family Jam Co-Play: produces synchronized Dad (full chords + groove) and Kid (1-finger sticker hits)
     in the EXACT SAME KEY so Dad and Boys sound harmonious playing together in the living room! */
  function familyJamParts(song) {
    if (!song?.sections?.length) return null;
    const key = song.key || song.sections[0]?.bars?.[0]?.[0] || 'C';
    const grooveId = song.groove || (song.beats === 3 ? 'waltz' : 'island');
    const groove = GROOVES[grooveId] || GROOVES.steady4;

    // Map each Dad chord to a same-key consonant 1-finger (or open C6) Kid chord
    const kidMapForSameKey = (c) => {
      if (isOneFingerChord(c)) return c;
      if (key === 'F') {
        if (c === 'F' || c === 'Dm' || c === 'Bb') return 'Fadd9';
        return 'C7';
      }
      if (key === 'Am') {
        if (c === 'Am' || c === 'Dm' || c === 'F') return 'Am';
        return 'C';
      }
      // Key of C (default for Three Little Birds, One Love, Asa Branca, Twinkle, etc.)
      if (c === 'C') return 'C';
      if (c === 'F' || c === 'Dm') return 'Fadd9';
      if (c === 'Am' || c === 'Em') return 'Am';
      if (c === 'G' || c === 'G7' || c === 'D' || c === 'D7') return 'C6'; // Open G-C-E-A rings cleanly as a bright rhythmic hit without clashing!
      return 'C6';
    };

    const bars = [];
    let bi = 0;
    song.sections.forEach((sec) => {
      (sec.bars || []).forEach((bar) => {
        const dad = bar[0];
        bars.push({
          bi: bi++,
          section: sec.name,
          dad,
          kid: kidMapForSameKey(dad),
        });
      });
    });

    return {
      title: song.title,
      artist: song.artist || '',
      key,
      beats: song.beats === 3 ? 3 : 4,
      tempo: Math.min(82, song.tempo || 74),
      groove,
      bars,
    };
  }

  /* ───────── 3. Four-Pillar Mastery Framework (Hands · Neck · Groove · Instrumental) */
  const PILLARS = [
    { id: 'hands', emoji: '🖐️', name: B('Hands & Frets', 'Mãos e Casas'), tag: B('Dexterity, anchors, spider walk & legato.', 'Agilidade, âncoras, aranha e ligados.') },
    { id: 'neck', emoji: '🧭', name: B('Neck & Notes', 'Braço e Notas'), tag: B('Open strings, scales, landmarks & Note Hunter.', 'Cordas soltas, escalas, marcos e Caça-Notas.') },
    { id: 'groove', emoji: '🌊', name: B('Strum & Groove', 'Batidas e Ritmo'), tag: B('Down-up, Island, Chuck, Reggae & Brazilian levadas.', 'Baixo-cima, Ilha, Abafado, Reggae e levadas brasileiras.') },
    { id: 'instrumental', emoji: '🎻', name: B('Acoustic Instrumental', 'Instrumental e Dedilhado'), tag: B('PIMA arpeggios, campanella, Spanish & classical.', 'Arpejos PIMA, campanella, espanhol e clássico.') },
  ];

  // Utility for note tuples: { s, f, rh?, slur? } where s = 0(G), 1(C), 2(E), 3(A)
  const ev = (s, f, rh, slur) => ({ s, f, rh: rh || '', slur: slur || '' });

  const DRILLS = [
    // ── PILLAR 1: HANDS & FRETS (L0 → L5)
    { id: 'h-l0-squeeze', pillar: 'hands', level: 0, kind: 'chord-drill', chord: 'Am', bpm: 60,
      title: B('L0 · Squeeze & Release', 'N0 · Apertar e Soltar'),
      cue: B('Press Am (Lá menor) just hard enough for all 4 strings to ring cleanly, then relax completely. Repeat 10× with zero hand cramps.',
        'Aperte Am (Lá menor) só o bastante para as 4 cordas soarem limpas, depois relaxe tudo. Repita 10× sem apertar demais.'),
      demo: { seq: ['Am'], pat: 'D.D.D.D.' }, check: { k: 'strings', chord: 'Am' } },
    { id: 'h-l1-seesaw', pillar: 'hands', level: 1, kind: 'change-drill', chords: ['Am', 'C'], bpm: 64,
      title: B('L1 · 1-Finger Seesaw (Am ↔ C)', 'N1 · Gangorra de 1 Dedo (Am ↔ C)'),
      cue: B('Finger 2 lifts off G2 at the exact instant finger 3 lands on A3. Two slow strums each, no panic.',
        'O dedo 2 sai da G2 no mesmo instante em que o dedo 3 pousa na A3. Duas batidas lentas cada.'),
      demo: { seq: ['Am', 'C'], pat: 'D.D.....' }, check: { k: 'chords', seq: ['Am', 'C', 'Am', 'C'], per: 2 } },
    { id: 'h-l2-anchor', pillar: 'hands', level: 2, kind: 'change-drill', chords: ['Am', 'F'], bpm: 66,
      title: B('L2 · Anchor & Visitor (Am ↔ F)', 'N2 · Âncora e Visitante (Am ↔ F)'),
      cue: B('Inspired by Brandon D’Eon: finger 2 stays glued to G2 (the anchor). Only finger 1 visits E1.',
        'Inspirado em Brandon D’Eon: o dedo 2 fica colado na G2 (âncora). Só o dedo 1 visita a E1.'),
      demo: { seq: ['Am', 'F'], pat: 'D.D.....' }, check: { k: 'chords', seq: ['Am', 'F', 'Am', 'F'], per: 2 } },
    { id: 'h-l2-ghop', pillar: 'hands', level: 2, kind: 'change-drill', chords: ['C', 'G'], bpm: 62,
      title: B('L2 · Ring-Finger Hop (C ↔ G)', 'N2 · Pulo do Anelar (C ↔ G)'),
      cue: B('Ring finger 3 never leaves fret 3: hop from A3 to E3, then land fingers 2 and 1 in your 2–3–1 G (Sol maior) triangle.',
        'O anelar (3) não sai da casa 3: pula de A3 para E3, depois pousam 2 e 1 no seu triângulo 2–3–1 de G (Sol maior).'),
      demo: { seq: ['C', 'G'], pat: 'D.D.....' }, check: { k: 'chords', seq: ['C', 'G', 'C', 'G'], per: 2 } },
    { id: 'h-l3-spider', pillar: 'hands', level: 3, kind: 'neck-drill', frets: 5, bpm: 66,
      title: B('L3 · Spider Walk (1–2–3–4)', 'N3 · Caminhada da Aranha (1–2–3–4)'),
      cue: B('Walk fingers 1–2–3–4 up frets 1–2–3–4 on the A (Lá) string, keeping each finger down until the next lands, then step to E (Mi).',
        'Caminhe com os dedos 1–2–3–4 nas casas 1–2–3–4 da corda A (Lá), mantendo cada dedo apoiado, depois suba para E (Mi).'),
      events: [ev(3, 1, '1'), ev(3, 2, '2'), ev(3, 3, '3'), ev(3, 4, '4'), ev(2, 1, '1'), ev(2, 2, '2'), ev(2, 3, '3'), ev(2, 4, '4')],
      check: { k: 'notes', seq: [[3, 1], [3, 2], [3, 3], [3, 4], [2, 1], [2, 2], [2, 3], [2, 4]] } },
    { id: 'h-l3-perm', pillar: 'hands', level: 3, kind: 'neck-drill', frets: 5, bpm: 64,
      title: B('L3 · Finger Permutations (1–3–4–2)', 'N3 · Ordem Alternada (1–3–4–2)'),
      cue: B('Adapted from YourGuitarSage: wake up the ring and pinky fingers with 1–3–4–2 on A (Lá) and E (Mi).',
        'Adaptado de YourGuitarSage: acorde o anelar e o mínimo com 1–3–4–2 nas cordas A (Lá) e E (Mi).'),
      events: [ev(3, 1, '1'), ev(3, 3, '3'), ev(3, 4, '4'), ev(3, 2, '2'), ev(2, 1, '1'), ev(2, 3, '3'), ev(2, 4, '4'), ev(2, 2, '2')],
      check: { k: 'notes', seq: [[3, 1], [3, 3], [3, 4], [3, 2], [2, 1], [2, 3], [2, 4], [2, 2]] } },
    { id: 'h-l4-barre', pillar: 'hands', level: 4, kind: 'chord-drill', chord: 'Bb', bpm: 60,
      title: B('L4 · Mini-Barre B♭ (Si bemol)', 'N4 · Meia-Pestana B♭ (Si bemol)'),
      cue: B('Lay finger 1 slightly rolled onto its bony side across E1 + A1, thumb behind fret 1, then add fingers 2 and 3.',
        'Deite o dedo 1 levemente pela lateral sobre E1 + A1, polegar atrás da casa 1, depois acrescente 2 e 3.'),
      demo: { seq: ['Bb'], pat: 'D.D.D.D.' }, check: { k: 'strings', chord: 'Bb' } },
    { id: 'h-l5-legato', pillar: 'hands', level: 5, kind: 'neck-drill', frets: 5, bpm: 64,
      title: B('L5 · Hammer-On & Pull-Off', 'N5 · Hammer-On e Pull-Off (Ligados)'),
      cue: B('On the A (Lá) string: pluck open, hammer to 2, hammer to 3, then flick downward (pull-off) 3→2→0 so every note rings clearly.',
        'Na corda A (Lá): toque solta, martele na 2, martele na 3, depois puxe para baixo (pull-off) 3→2→0 mantendo o volume.'),
      events: [ev(3, 0, 'i'), ev(3, 2, '2', 'H'), ev(3, 3, '3', 'H'), ev(3, 2, '2', 'P'), ev(3, 0, '0', 'P')],
      slurs: [{ s: 3, f1: 0, f2: 2, kind: 'H' }, { s: 3, f1: 3, f2: 2, kind: 'P' }],
      check: { k: 'notes', seq: [[3, 0], [3, 2], [3, 3], [3, 2], [3, 0]] } },

    // ── PILLAR 2: NECK & NOTES (L0 → L5)
    { id: 'n-l0-open', pillar: 'neck', level: 0, kind: 'neck-drill', frets: 5, bpm: 66,
      title: B('L0 · Open Strings G–C–E–A', 'N0 · Cordas Soltas G–C–E–A'),
      cue: B('Pluck each open string face to floor and say both names: G (Sol), C (Dó), E (Mi), A (Lá).',
        'Toque cada corda solta do rosto ao chão falando os dois nomes: G (Sol), C (Dó), E (Mi), A (Lá).'),
      events: [ev(0, 0, 'p'), ev(1, 0, 'i'), ev(2, 0, 'm'), ev(3, 0, 'a')],
      check: { k: 'notes', seq: [[0, 0], [1, 0], [2, 0], [3, 0]] } },
    { id: 'n-l1-cscale', pillar: 'neck', level: 1, kind: 'neck-drill', frets: 5, bpm: 68,
      title: B('L1 · C (Dó) Major Scale (Frets 0–3)', 'N1 · Escala de C (Dó) (Casas 0–3)'),
      cue: B('Walk Dó–Ré–Mi–Fá–Sol–Lá–Si–Dó across C, E and A strings. Say every note name as you pluck.',
        'Suba Dó–Ré–Mi–Fá–Sol–Lá–Si–Dó nas cordas C, E e A. Fale o nome de cada nota ao tocar.'),
      events: [ev(1, 0, 'C'), ev(1, 2, 'D'), ev(2, 0, 'E'), ev(2, 1, 'F'), ev(2, 3, 'G'), ev(3, 0, 'A'), ev(3, 2, 'B'), ev(3, 3, 'C')],
      check: { k: 'notes', seq: [[1, 0], [1, 2], [2, 0], [2, 1], [2, 3], [3, 0], [3, 2], [3, 3]] } },
    { id: 'n-l2-octaves', pillar: 'neck', level: 2, kind: 'neck-drill', frets: 5, bpm: 64,
      title: B('L2 · Same Name, Different Floor', 'N2 · Mesmo Nome, Andar Diferente'),
      cue: B('Compare lower C (Dó, C0) vs higher C (Dó, A3, 8ª↑), then same-pitch G (Sol, G0 = E3) and A (Lá, G2 = A0).',
        'Compare o C (Dó) grave (C0) com o agudo (A3, 8ª↑), depois os iguais G (Sol, G0 = E3) e A (Lá, G2 = A0).'),
      events: [ev(1, 0, 'C'), ev(3, 3, 'C↑'), ev(0, 0, 'G'), ev(2, 3, 'G='), ev(0, 2, 'A'), ev(3, 0, 'A=')],
      check: { k: 'notes', seq: [[1, 0], [3, 3], [0, 0], [2, 3], [0, 2], [3, 0]] } },
    { id: 'n-l3-landmarks', pillar: 'neck', level: 3, kind: 'neck-drill', frets: 12, bpm: 64,
      title: B('L3 · Fret 5 & 7 Landmarks', 'N3 · Marcos das Casas 5 e 7'),
      cue: B('Fret 5 = C–F–A–D (“Chickens Fight All Day”). Fret 7 = D–G–B–E. Pluck Fret 5 across all 4 strings, then Fret 7.',
        'Casa 5 = C–F–A–D. Casa 7 = D–G–B–E. Toque a casa 5 nas 4 cordas e depois a casa 7.'),
      events: [ev(0, 5, 'C'), ev(1, 5, 'F'), ev(2, 5, 'A'), ev(3, 5, 'D'), ev(0, 7, 'D'), ev(1, 7, 'G'), ev(2, 7, 'B'), ev(3, 7, 'E')],
      check: { k: 'notes', seq: [[0, 5], [1, 5], [2, 5], [3, 5], [0, 7], [1, 7], [2, 7], [3, 7]] } },
    { id: 'n-l4-horiz', pillar: 'neck', level: 4, kind: 'neck-drill', frets: 12, bpm: 68,
      title: B('L4 · Single-String Scale (A String)', 'N4 · Escala em Uma Corda (A / Lá)'),
      cue: B('Break out of frets 0–3! Play A–B–C–D–E–F–G–A horizontally along the A (Lá) string: 0–2–3–5–7–8–10–12.',
        'Saia das casas 0–3! Toque Lá–Si–Dó–Ré–Mi–Fá–Sol–Lá na horizontal pela corda A (Lá): 0–2–3–5–7–8–10–12.'),
      events: [ev(3, 0, 'A'), ev(3, 2, 'B'), ev(3, 3, 'C'), ev(3, 5, 'D'), ev(3, 7, 'E'), ev(3, 8, 'F'), ev(3, 10, 'G'), ev(3, 12, 'A')],
      check: { k: 'notes', seq: [[3, 0], [3, 2], [3, 3], [3, 5], [3, 7], [3, 8], [3, 10], [3, 12]] } },
    { id: 'n-l5-movable', pillar: 'neck', level: 5, kind: 'change-drill', chords: ['Bb', 'Chi'], bpm: 62,
      title: B('L5 · Movable Shapes (B♭ → B → C↑)', 'N5 · Formas Móveis (B♭ → B → C↑)'),
      cue: B('One barre shape slides up the neck: fret 1 = B♭ (Si bemol), fret 2 = B (Si), fret 3 = High C (Dó agudo).',
        'Uma única pestana desliza pelo braço: casa 1 = B♭ (Si bemol), casa 2 = B (Si), casa 3 = C (Dó agudo).'),
      demo: { seq: ['Bb', 'B', 'Chi'], pat: 'D.D.D.D.' }, check: { k: 'chords', seq: ['Bb', 'B', 'Chi'], per: 2 } },

    // ── PILLAR 3: STRUM & GROOVE (L1 → L7)
    { id: 'g-l1-steady', pillar: 'groove', level: 1, kind: 'strum-drill', groove: 'steady4', chord: 'C', bpm: 72,
      title: B('L1 · Steady Four Pulse', 'N1 · Pulso Quatro Firmes'),
      cue: GROOVES.steady4.cue },
    { id: 'g-l2-eighths', pillar: 'groove', level: 2, kind: 'strum-drill', groove: 'eighths', chord: 'C', bpm: 70,
      title: B('L2 · Down-Up Pendulum', 'N2 · Pêndulo Baixo-Cima'),
      cue: GROOVES.eighths.cue },
    { id: 'g-l3-folk', pillar: 'groove', level: 3, kind: 'strum-drill', groove: 'folk', chord: 'C', bpm: 74,
      title: B('L3 · Ghost / Air-Strum', 'N3 · Batida Fantasma (No Ar)'),
      cue: GROOVES.folk.cue },
    { id: 'g-l4-island', pillar: 'groove', level: 4, kind: 'strum-drill', groove: 'island', chord: 'C', bpm: 76,
      title: B('L4 · The Island Strum', 'N4 · A Batida da Ilha'),
      cue: GROOVES.island.cue },
    { id: 'g-l5-chuck', pillar: 'groove', level: 5, kind: 'strum-drill', groove: 'chuck', chord: 'C', bpm: 74,
      title: B('L5 · Percussive Chuck', 'N5 · Abafado Percussivo (Chuck)'),
      cue: GROOVES.chuck.cue },
    { id: 'g-l6-reggae', pillar: 'groove', level: 6, kind: 'strum-drill', groove: 'reggae', chord: 'C', bpm: 76,
      title: B('L6 · Reggae Off-Beat', 'N6 · Reggae no Contratempo'),
      cue: GROOVES.reggae.cue },
    { id: 'g-l7-xote', pillar: 'groove', level: 7, kind: 'strum-drill', groove: 'xote', chord: 'Fadd9', bpm: 78,
      title: B('L7 · Brazilian Xote', 'N7 · Levada de Xote'),
      cue: GROOVES.xote.cue },
    { id: 'g-l7-baiao', pillar: 'groove', level: 7, kind: 'strum-drill', groove: 'baiao', chord: 'C', bpm: 80,
      title: B('L7 · Brazilian Baião', 'N7 · Levada de Baião'),
      cue: GROOVES.baiao.cue },

    // ── PILLAR 4: ACOUSTIC INSTRUMENTAL & FINGERSTYLE (I1 → I6)
    { id: 'i-l1-pima', pillar: 'instrumental', level: 1, kind: 'tab-drill', bpm: 66,
      title: B('I1 · PIMA Rolling Bell Arpeggio', 'I1 · Arpejo PIMA (Sinos)'),
      cue: B('Assign p=G, i=C, m=E, a=A. Hold Am (Lá menor) [2000] for 6 notes, then C (Dó maior) [0003] for 6 notes. Keep every note even.',
        'Use p=G, i=C, m=E, a=A. Segure Am (Lá menor) [2000] por 6 notas, depois C (Dó maior) [0003] por 6 notas. Volume igual em todas.'),
      pima: ['p', 'i', 'm', 'a'],
      events: [
        ev(0, 2, 'p'), ev(1, 0, 'i'), ev(2, 0, 'm'), ev(3, 0, 'a'), ev(2, 0, 'm'), ev(1, 0, 'i'),
        ev(0, 0, 'p'), ev(1, 0, 'i'), ev(2, 0, 'm'), ev(3, 3, 'a'), ev(2, 0, 'm'), ev(1, 0, 'i'),
      ],
      check: { k: 'notes', seq: [[0, 2], [1, 0], [2, 0], [3, 0], [2, 0], [1, 0], [0, 0], [1, 0], [2, 0], [3, 3], [2, 0], [1, 0]] } },
    { id: 'i-l2-campanella', pillar: 'instrumental', level: 2, kind: 'tab-drill', bpm: 64,
      title: B('I2 · High-G Campanella Scale', 'I2 · Escala Campanella (High-G)'),
      cue: B('Let consecutive notes ring across different strings like little bells! Use open G (Sol) right after F (Fá) so notes overlap like a harp.',
        'Deixe notas vizinhas soarem em cordas diferentes como sinos! Use o G (Sol) solto logo após F (Fá) para criar o efeito de harpa.'),
      pima: ['p', 'i', 'm', 'a'],
      events: [ev(1, 0, 'i'), ev(1, 2, 'i'), ev(2, 0, 'm'), ev(2, 1, 'm'), ev(0, 0, 'p'), ev(3, 0, 'a'), ev(3, 2, 'a'), ev(3, 3, 'a')],
      check: { k: 'notes', seq: [[1, 0], [1, 2], [2, 0], [2, 1], [0, 0], [3, 0], [3, 2], [3, 3]] } },
    { id: 'i-l3-spanish', pillar: 'instrumental', level: 3, kind: 'tab-drill', bpm: 64,
      title: B('I3 · Spanish Pull-Off Study', 'I3 · Estudo Espanhol com Pull-Off'),
      cue: B('Inspired by your saved Spanish melody clip: flick downward on the A (Lá) string pull-offs (3→2→0, 5→3→2→0), then resolve to E (Mi) / Am (Lá menor).',
        'Inspirado no seu vídeo de melodia espanhola: puxe firme para baixo nos pull-offs da corda A (Lá) (3→2→0, 5→3→2→0) e resolva em Am.'),
      pima: ['p', 'i', 'm', 'a'],
      events: [
        ev(3, 3, 'a'), ev(3, 2, '', 'P'), ev(3, 0, '', 'P'), ev(2, 3, 'm'),
        ev(3, 5, 'a'), ev(3, 3, '', 'P'), ev(3, 2, '', 'P'), ev(3, 0, '', 'P'),
        ev(2, 1, 'm'), ev(2, 0, '', 'P'), ev(1, 2, 'i'), ev(0, 2, 'p'),
      ],
      check: { k: 'notes', seq: [[3, 3], [3, 2], [3, 0], [2, 3], [3, 5], [3, 3], [3, 2], [3, 0], [2, 1], [2, 0], [1, 2], [0, 2]] } },
    { id: 'i-l4-furelise', pillar: 'instrumental', level: 4, kind: 'tab-drill', bpm: 62,
      title: B('I4 · Für Elise — Opening Motif', 'I4 · Für Elise — Motivo Inicial'),
      cue: B('Inspired by your saved Für Elise Short: alternate right-hand i–m cleanly on A (Lá) frets 7–6–7–6–7–2–5–3–0 (E–D♯–E–D♯–E–B–D–C–A).',
        'Inspirado no seu Short de Für Elise: alterne os dedos i–m com leveza na corda A (Lá): casas 7–6–7–6–7–2–5–3–0 (Mi–Ré♯–Mi–Ré♯–Mi–Si–Ré–Dó–Lá).'),
      pima: ['p', 'i', 'm', 'a'],
      events: [
        ev(3, 7, 'm'), ev(3, 6, 'i'), ev(3, 7, 'm'), ev(3, 6, 'i'),
        ev(3, 7, 'm'), ev(3, 2, 'i'), ev(3, 5, 'm'), ev(3, 3, 'i'), ev(3, 0, 'm'),
      ],
      check: { k: 'notes', seq: [[3, 7], [3, 6], [3, 7], [3, 6], [3, 7], [3, 2], [3, 5], [3, 3], [3, 0]] } },
    { id: 'i-l5-chordmelody', pillar: 'instrumental', level: 5, kind: 'tab-drill', bpm: 64,
      title: B('I5 · Intro Chord-Melody (C → Am)', 'I5 · Melodia com Acorde (C → Am)'),
      cue: B('Hold C (Dó maior) [0003], pick the inner strings while your pinky hammers 3→5→3 on A (Lá); then switch to Am (Lá menor) [2000] with E1→0 pull-off.',
        'Segure C (Dó maior) [0003] e ligue 3→5→3 na corda A (Lá) com o mínimo; depois mude para Am [2000] com pull-off E1→0.'),
      pima: ['p', 'i', 'm', 'a'],
      events: [
        ev(1, 0, 'i'), ev(2, 0, 'm'), ev(3, 3, 'a'), ev(3, 5, '', 'H'), ev(3, 3, '', 'P'),
        ev(0, 2, 'p'), ev(2, 1, 'm'), ev(2, 0, '', 'P'), ev(3, 0, 'a'),
      ],
      check: { k: 'notes', seq: [[1, 0], [2, 0], [3, 3], [3, 5], [3, 3], [0, 2], [2, 1], [2, 0], [3, 0]] } },
    { id: 'i-l6-moonlight', pillar: 'instrumental', level: 6, kind: 'tab-drill', bpm: 56,
      title: B('I6 · Moonlight Triplet Étude (High-G)', 'I6 · Estudo Luar em Tercinas (High-G)'),
      cue: B('High-G standard adaptation inspired by your saved Moonlight Sonata video (original clip uses Low-G/baritone): smooth p–i–m triplets over Am → F → E7.',
        'Adaptação para High-G inspirada no seu vídeo da Sonata ao Luar (o vídeo original usa Low-G/barítono): tercinas suaves p–i–m em Am → F → E7.'),
      pima: ['p', 'i', 'm', 'a'],
      events: [
        ev(1, 0, 'p'), ev(2, 0, 'i'), ev(3, 0, 'm'), ev(1, 0, 'p'), ev(2, 0, 'i'), ev(3, 0, 'm'),
        ev(1, 0, 'p'), ev(2, 1, 'i'), ev(3, 0, 'm'), ev(1, 2, 'p'), ev(2, 0, 'i'), ev(3, 2, 'm'),
      ],
      check: { k: 'notes', seq: [[1, 0], [2, 0], [3, 0], [1, 0], [2, 0], [3, 0], [1, 0], [2, 1], [3, 0], [1, 2], [2, 0], [3, 2]] } },
  ];

  /* ───────── 4. Kid Mini-Games (Nino 4–5 & Theo 6–7, ordered easiest → hardest) */
  const KID_GAMES = [
    { id: 'kid-echo', ages: ['kid-explorer', 'kid-builder'], emoji: '🔔',
      title: B('Echo Bell Strings', 'Eco dos Sinos (Cordas Soltas)'),
      cue: B('Listen to the glowing string, then pluck the same open string to ring the bell!',
        'Ouça a corda que brilha e toque a mesma corda solta para tocar o sino!'),
      notes: [[0, 0], [1, 0], [2, 0], [3, 0]] },
    { id: 'kid-wakeup', ages: ['kid-explorer', 'kid-builder'], emoji: '🐛',
      title: B('Wake-Up Caterpillar Finger', 'Dedinho Lagarta Acorda'),
      cue: B('Nighttime = hand rests! Morning = land 1 finger on the glowing sticker and strum once!',
        'Noite = mão descansa! Dia = pouse 1 dedo no adesivo brilhando e dê uma batida!'),
      sequence: ['Fadd9', 'C7', 'Am', 'C'] },
    { id: 'kid-traffic', ages: ['kid-explorer', 'kid-builder'], emoji: '🚦',
      title: B('Red Light, Green Light Strum', 'Sinal Verde, Sinal Vermelho'),
      cue: B('Green Light = steady downstrums on the sticker! Red Light = FREEZE hands off the strings!',
        'Sinal Verde = batidas firmes para baixo no adesivo! Sinal Vermelho = ESTÁTUA com as mãos no ar!'),
      chord: 'Fadd9' },
    { id: 'kid-bluegreen', ages: ['kid-builder'], emoji: '✨',
      title: B('Blue + Green = F Magic!', 'Azul + Verde = Mágica do F!'),
      cue: B('Press Blue (Am), then add Green without lifting Blue — boom, you built F (Fá maior)!',
        'Aperte o Azul (Am) e junte o Verde sem tirar o Azul — pronto, você montou F (Fá maior)!'),
      sequence: ['Am', 'F', 'Am', 'F'] },
  ];

  /* ───────── 5. Note Hunter Generator (Frets 0–3 Easy or 0–12 Full Neck) */
  const NATURAL_PCS = [
    { pc: 0, en: 'C (Dó)', pt: 'C (Dó)' },
    { pc: 2, en: 'D (Ré)', pt: 'D (Ré)' },
    { pc: 4, en: 'E (Mi)', pt: 'E (Mi)' },
    { pc: 5, en: 'F (Fá)', pt: 'F (Fá)' },
    { pc: 7, en: 'G (Sol)', pt: 'G (Sol)' },
    { pc: 9, en: 'A (Lá)', pt: 'A (Lá)' },
    { pc: 11, en: 'B (Si)', pt: 'B (Si)' },
  ];

  function notePositions(targetPc, maxFret) {
    const open = U.OPEN || [67, 60, 64, 69];
    const spots = [];
    for (let s = 0; s < 4; s++) {
      for (let f = 0; f <= maxFret; f++) {
        if (((open[s] + f) % 12) === targetPc) spots.push({ s, f, midi: open[s] + f });
      }
    }
    return spots;
  }

  /* ───────── 6. Pillar Progress & Smart Daily Micro-Drill Picker */
  function pillarSummary(v2State) {
    const mastery = v2State?.mastery || {};
    return PILLARS.map((p) => {
      const list = DRILLS.filter((d) => d.pillar === p.id);
      const done = list.filter((d) => (mastery[d.id] || 0) >= 1).length;
      const next = list.find((d) => (mastery[d.id] || 0) < 1) || list[list.length - 1];
      return { ...p, done, total: list.length, next };
    });
  }

  function dailyDrill(S, todayStr) {
    const v2 = S?.v2 || {};
    const mastery = v2.mastery || {};
    // Prefer unmastered drills in interleaved round-robin order by date hash across the 4 pillars
    const unmastered = PILLARS.map((p) => DRILLS.find((d) => d.pillar === p.id && (mastery[d.id] || 0) < 1)).filter(Boolean);
    const pool = unmastered.length ? unmastered : DRILLS;
    let h = 0;
    for (const ch of String(todayStr || '2026-12-07')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return pool[h % pool.length];
  }

  const V2 = {
    GROOVES,
    PILLARS,
    DRILLS,
    KID_GAMES,
    NATURAL_PCS,
    isOneFingerChord,
    makeOneFingerArrangement,
    familyJamParts,
    notePositions,
    pillarSummary,
    dailyDrill,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = V2;
  else root.V2 = V2;
})(typeof window !== 'undefined' ? window : globalThis);
