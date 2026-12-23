/* SVG diagrams. Two views for every chord: the conventional chart and the player's view with sounded notes. */
(function () {
  const U = window.UKE;
  const FC = { 1: '#0f7b83', 2: '#e8553d', 3: '#c98600', 4: '#7a4fb5' };
  const T = (en, pt) => (U.lang === 'pt' ? pt : en);
  const pcColor = (m) => `hsl(${(U.pc(m) * 30 + 200) % 360} 48% 36%)`;

  /* Conventional upright chart: strings G C E A left to right, nut on top. */
  function chordChart(ch) {
    const X = [44, 84, 124, 164], nut = 66, fh = 32, rows = 5;
    let s = `<svg viewBox="0 0 208 240" class="dg chart" role="img" aria-label="${ch.label}">`;
    for (let i = 0; i < 4; i++) {
      s += `<text x="${X[i]}" y="20" class="dg-str">${U.STR[i]}</text><text x="${X[i]}" y="33" class="dg-pt">${U.notePt(U.OPEN[i])}</text>`;
      if (ch.frets[i] === 0) s += `<circle cx="${X[i]}" cy="50" r="6.5" class="dg-open"/>`;
      s += `<line x1="${X[i]}" y1="${nut}" x2="${X[i]}" y2="${nut + fh * rows}" class="dg-line"/>`;
    }
    s += `<rect x="${X[0] - 2}" y="${nut - 5}" width="${X[3] - X[0] + 4}" height="6" rx="2" class="dg-nut"/>`;
    for (let f = 1; f <= rows; f++) {
      const y = nut + fh * f;
      s += `<line x1="${X[0]}" y1="${y}" x2="${X[3]}" y2="${y}" class="dg-fret"/><text x="20" y="${y - fh / 2 + 4}" class="dg-fnum">${f}</text>`;
    }
    const b = ch.barre;
    if (b) {
      const y = nut + fh * (b.fret - 0.5);
      s += `<rect x="${X[b.from] - 13}" y="${y - 13}" width="${X[b.to] - X[b.from] + 26}" height="26" rx="13" fill="${FC[1]}"/><text x="${X[b.to]}" y="${y + 5}" class="dg-fing">1</text>`;
    }
    for (let i = 0; i < 4; i++) {
      const f = ch.frets[i];
      if (!f) continue;
      if (b && f === b.fret && i >= b.from && i <= b.to) continue;
      const y = nut + fh * (f - 0.5), fg = ch.fingers[i];
      s += `<circle cx="${X[i]}" cy="${y}" r="13" fill="${FC[fg]}"/><text x="${X[i]}" y="${y + 5}" class="dg-fing">${fg}</text>`;
    }
    return s + '</svg>';
  }

  /* Player's view: G string on top (nearest the face), nut on the left.
     Options: frets (default 5, up to 12), dots: [{s,f,fill,text,cls,open}], pills, barre, slurs: [{s,f1,f2,kind}], pima: ['p','i','m','a'], interactive: bool */
  function neck(o) {
    const frets = o.frets || 5;
    const Y = [34, 68, 102, 136], nut = 84, fw = frets > 5 ? 36 : 44, right = nut + fw * frets;
    const W = o.pills ? 446 : right + (o.pima ? 36 : 14);
    let s = `<svg viewBox="0 0 ${W} 184" class="dg neck${frets > 5 ? ' neck-wide' : ''}" role="img" aria-label="${o.label || ''}">`;
    s += `<text x="${nut}" y="12" class="dg-cap">↑ ${T('nearest your face', 'perto do rosto')} <tspan class="dg-emo">🙂</tspan></text><text x="${nut}" y="180" class="dg-cap">↓ ${T('nearest the floor', 'perto do chão')} <tspan class="dg-emo">🦶</tspan></text>`;
    s += `<rect x="${nut}" y="${Y[0] - 12}" width="${fw * frets}" height="${Y[3] - Y[0] + 24}" class="dg-board"/>`;
    // Fretboard landmark inlays (frets 5, 7, 10, 12) when showing >5 frets
    if (frets > 5) {
      [5, 7, 10, 12].filter((f) => f <= frets).forEach((f) => {
        const cx = nut + fw * (f - 0.5);
        if (f === 12) {
          s += `<circle cx="${cx}" cy="${(Y[0] + Y[1]) / 2}" r="4" class="dg-inlay"/><circle cx="${cx}" cy="${(Y[2] + Y[3]) / 2}" r="4" class="dg-inlay"/>`;
        } else {
          s += `<circle cx="${cx}" cy="${(Y[1] + Y[2]) / 2}" r="4.5" class="dg-inlay"/>`;
        }
      });
    }
    for (let f = 1; f <= frets; f++) {
      const x = nut + fw * f;
      s += `<line x1="${x}" y1="${Y[0] - 12}" x2="${x}" y2="${Y[3] + 12}" class="dg-fret"/><text x="${x - fw / 2}" y="${Y[3] + 26}" class="dg-fnum">${f}</text>`;
    }
    s += `<rect x="${nut - 5}" y="${Y[0] - 13}" width="6" height="${Y[3] - Y[0] + 26}" rx="2" class="dg-nut"/>`;
    for (let i = 0; i < 4; i++) {
      s += `<line x1="${nut}" y1="${Y[i]}" x2="${right}" y2="${Y[i]}" class="dg-line"/>`;
      s += `<text x="4" y="${Y[i] + 5}" class="dg-lbl"><tspan class="b">${U.STR[i]}</tspan> (${U.notePt(U.OPEN[i])})</text>`;
      if (o.pima && o.pima[i]) {
        s += `<circle cx="${right + 18}" cy="${Y[i]}" r="11" class="dg-pima-bg"/><text x="${right + 18}" y="${Y[i] + 4}" class="dg-pima">${o.pima[i]}</text>`;
      }
    }
    for (const sl of o.slurs || []) {
      const x1 = sl.f1 === 0 ? nut - 14 : nut + fw * (sl.f1 - 0.5);
      const x2 = sl.f2 === 0 ? nut - 14 : nut + fw * (sl.f2 - 0.5);
      const y = Y[sl.s] - 15, mx = (x1 + x2) / 2;
      s += `<path d="M${x1} ${y} Q${mx} ${y - 14} ${x2} ${y}" class="dg-slur"/><text x="${mx}" y="${y - 10}" class="dg-slur-lbl">${sl.kind || ''}</text>`;
    }
    for (const d of o.dots || []) {
      const x = d.f === 0 ? nut - 14 : nut + fw * (d.f - 0.5);
      const r = frets > 5 ? 11.5 : 13;
      if (d.idx != null) s += `<g class="nk-ev${d.on ? ' on' : ''}" data-tab-idx="${d.idx}">`;
      if (d.open) s += `<circle cx="${x}" cy="${Y[d.s]}" r="6.5" class="dg-open${d.cls ? ' ' + d.cls : ''}"/>`;
      else s += `<circle cx="${x}" cy="${Y[d.s]}" r="${r}" fill="${d.fill}" class="nk-dot${d.cls ? ' ' + d.cls : ''}"/><text x="${x}" y="${Y[d.s] + 4.5}" class="dg-fing${frets > 5 ? ' sm' : ''}">${d.text}</text>`;
      // Play-order badge (1, 2, 3…) on the dot's top-right
      if (d.order) s += `<circle cx="${x + r - 1}" cy="${Y[d.s] - r + 1}" r="7.5" class="nk-ord-bg"/><text x="${x + r - 1}" y="${Y[d.s] - r + 4.5}" class="nk-ord">${d.order}</text>`;
      if (d.idx != null) s += '</g>';
    }
    if (o.barre) {
      const x = nut + fw * (o.barre.fret - 0.5);
      s += `<rect x="${x - 13}" y="${Y[o.barre.from] - 13}" width="26" height="${Y[o.barre.to] - Y[o.barre.from] + 26}" rx="13" fill="${FC[1]}"/><text x="${x}" y="${Y[o.barre.to] + 5}" class="dg-fing">1</text>`;
    }
    if (o.pills) {
      s += `<text x="${right + 66}" y="12" class="dg-cap mid">${T('you hear', 'você ouve')}</text>`;
      o.pills.forEach((p, i) => {
        s += `<path d="M${right + 4} ${Y[i]} h10" class="dg-arrow"/><rect x="${right + 16}" y="${Y[i] - 13}" width="100" height="26" rx="13" fill="${p.color}" data-pill="${i}"/><text x="${right + 66}" y="${Y[i] + 5}" class="dg-pill">${p.text}</text>`;
        if (p.mark) s += `<text x="${right + 122}" y="${Y[i] + 5}" class="dg-mark">${p.mark}</text>`;
      });
    }
    return s + '</svg>';
  }

  function chordNeck(ch) {
    const dots = [], b = ch.barre;
    ch.frets.forEach((f, i) => {
      if (f === 0) dots.push({ s: i, f: 0, open: true });
      else if (!(b && f === b.fret && i >= b.from && i <= b.to)) dots.push({ s: i, f, fill: FC[ch.fingers[i]], text: ch.fingers[i] });
    });
    const pills = ch.midi.map((m, i) => {
      let mark = '';
      const twin = ch.midi.findIndex((x, j) => j < i && U.pc(x) === U.pc(m));
      if (twin >= 0) mark = ch.midi[twin] === m ? '=' : m > ch.midi[twin] ? '8ª↑' : '8ª↓';
      return { text: U.noteName(m, ch.flat), color: pcColor(m), mark };
    });
    return neck({ dots, pills, barre: b, label: ch.label });
  }

  /* Sentence that explains repeated notes: same pitch vs an octave apart. */
  function soundLine(ch) {
    const names = ch.midi.map((m) => U.noteName(m, ch.flat));
    const distinct = [...new Set(ch.midi.map(U.pc))].length;
    let extra = '';
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      if (U.pc(ch.midi[i]) !== U.pc(ch.midi[j])) continue;
      const n = U.noteName(ch.midi[i], ch.flat);
      extra += ch.midi[i] === ch.midi[j]
        ? T(` The two ${n} are the same pitch (=).`, ` Os dois ${n} têm a mesma altura (=).`)
        : T(` The two ${n} are one octave apart (8ª).`, ` Os dois ${n} estão a uma oitava de distância (8ª).`);
    }
    return T(`Face to floor you hear <b>${names.join(' · ')}</b> — ${distinct} different note names.`,
      `Do rosto ao chão você ouve <b>${names.join(' · ')}</b> — ${distinct} nomes de nota diferentes.`) + extra;
  }

  /* Strum pattern: D down, U up, . the hand passes without touching, X chuck. One slot = half a beat. */
  function strum(p, beats) {
    const w = 42, n = p.length;
    let s = `<svg viewBox="0 0 ${n * w + 8} 108" class="dg strum" role="img" aria-label="${p}">`;
    for (let i = 0; i < n; i++) {
      const x = 4 + i * w + w / 2, ch = p[i], down = i % 2 === 0;
      const ghost = ch === '.';
      const dir = ch === 'U' || (ghost && !down) ? 'U' : 'D';
      s += `<g class="slot${ghost ? ' ghost' : ''}" data-slot="${i}">`;
      s += `<rect x="${4 + i * w + 2}" y="2" width="${w - 4}" height="78" rx="10" class="slot-bg"/>`;
      if (ch === 'X') s += `<path d="M${x - 11} 26 l22 30 M${x + 11} 26 l-22 30" class="chuck"/>`;
      else if (dir === 'D') s += `<path d="M${x} 14 V62 M${x - 10} 50 L${x} 64 L${x + 10} 50" class="arrow"/>`;
      else s += `<path d="M${x} 66 V18 M${x - 8} 30 L${x} 16 L${x + 8} 30" class="arrow up"/>`;
      const cnt = down ? String(i / 2 + 1) : T('&', 'e');
      s += `<text x="${x}" y="100" class="${down ? 'cnt' : 'cnt and'}">${cnt}</text></g>`;
    }
    return s + '</svg>';
  }

  /* Map of single notes on the neck, numbered in playing order where a spot is first used. */
  function noteMap(seq) {
    const seen = {}, dots = [];
    seq.forEach(([s, f]) => {
      const k = s + '-' + f;
      if (seen[k]) return;
      seen[k] = 1;
      const m = U.OPEN[s] + f;
      dots.push({ s, f, fill: pcColor(m), text: U.noteShort(m), cls: 'nm-' + k });
    });
    return neck({ dots, label: 'notes' });
  }

  /* Animated illustration of a relaxed thumb downstrum where the neck meets the body. */
  function downstrumGuide() {
    const Y = [44, 60, 76, 92];
    let s = `<svg viewBox="0 0 360 132" class="dg strum-guide" role="img" aria-label="${T('Thumb brushing down across the four strings where the neck meets the body', 'Polegar deslizando para baixo nas quatro cordas onde o braço encontra o corpo')}">`;
    s += '<image href="art/thumb.webp" x="2" y="6" width="120" height="120" style="clip-path:inset(0 round 12px);transform-box:fill-box"/>';
    // Ukulele body curve & soundhole on right
    s += `<path d="M218 22 Q282 6 352 30 V106 Q282 128 218 114 Z" class="sg-body"/>`;
    s += `<circle cx="308" cy="68" r="28" class="sg-hole"/>`;
    s += `<circle cx="308" cy="68" r="33" class="sg-rosette"/>`;
    // Neck + fretboard on left
    s += `<rect x="148" y="36" width="78" height="64" rx="4" class="dg-board"/>`;
    [166, 193, 218].forEach((x) => { s += `<line x1="${x}" y1="36" x2="${x}" y2="100" class="dg-fret"/>`; });
    // Sweet-spot highlight band where neck meets body
    s += `<rect x="234" y="30" width="32" height="76" rx="10" class="sg-spot"/>`;
    s += `<text x="250" y="13" class="dg-cap mid">${T('sweet spot', 'ponto ideal')}</text>`;
    // Strings G C E A
    Y.forEach((y, i) => {
      s += `<line x1="148" y1="${y}" x2="350" y2="${y}" class="dg-line"/>`;
      s += `<text x="137" y="${y + 4}" class="sg-str">${U.STR[i]}</text>`;
    });
    // Downward motion guide arrow
    s += `<path d="M250 38 V100 M243 92 L250 101 L257 92" class="sg-trail"/>`;
    s += `<text x="250" y="128" class="dg-cap mid">${T('Loose wrist', 'Pulso solto')}</text>`;
    return s + '</svg>';
  }

  /* Compact illustration showing how to press 1 single note cleanly right behind the metal fret wire. */
  function pressTipGuide() {
    let s = `<svg viewBox="0 0 360 116" class="dg press-guide" role="img" aria-label="${T('Press right behind the metal fret wire with your fingertip', 'Aperte logo atrás do traste de metal com a ponta do dedo')}">`;
    // Fretboard background
    s += `<rect x="26" y="24" width="308" height="62" rx="10" class="dg-board"/>`;
    // Nut on left + fret wires
    s += `<rect x="24" y="22" width="8" height="66" rx="3" class="dg-nut"/>`;
    s += `<line x1="158" y1="24" x2="158" y2="86" class="dg-fret" stroke-width="3.5"/>`;
    s += `<line x1="278" y1="24" x2="278" y2="86" class="dg-fret" stroke-width="3.5"/>`;
    s += `<text x="92" y="104" class="dg-fnum">${T('Fret 1', 'Casa 1')}</text>`;
    s += `<text x="218" y="104" class="dg-fnum">${T('Fret 2', 'Casa 2')}</text>`;
    // 4 strings
    [35, 48, 62, 75].forEach((y) => { s += `<line x1="30" y1="${y}" x2="332" y2="${y}" class="dg-line"/>`; });
    // Sweet spot right behind fret 1 wire (green glow + check)
    s += `<circle cx="132" cy="62" r="18" class="pg-ok-halo"/>`;
    s += `<circle cx="132" cy="62" r="12" class="pg-ok"/>`;
    s += `<text x="132" y="67" class="dg-fing">✓</text>`;
    s += `<text x="116" y="15" class="dg-cap mid pg-ok-txt">${T('Press right here!', 'Aperte bem aqui!')}</text>`;
    // Avoid pressing directly on top of metal wire
    s += `<circle cx="158" cy="62" r="9" class="pg-no"/>`;
    s += `<text x="158" y="66" class="pg-no-x">×</text>`;
    s += `<text x="234" y="15" class="dg-cap mid">${T('Not on the metal bar', 'Não em cima do ferro')}</text>`;
    return s + '</svg>';
  }

  /* 4-Sticker visual neck for Kid Mode (Theo & Nino): shows all 4 physical sticker spots on frets 1–3, glowing the active chord's dot(s). */
  function stickerBoard(chordId, showAllGuide, strum = false) {
    const active = U.chordStickers(chordId) || [];
    const activeIds = new Set(active.map((st) => st.id));
    const Y = [34, 68, 102, 136], nut = 74, fw = 68, frets = 3, right = nut + fw * frets;
    let s = `<svg viewBox="0 0 ${right + 20} 174" class="dg sticker-board" role="img" aria-label="${chordId || 'stickers'}">`;
    s += `<rect x="${nut}" y="${Y[0] - 14}" width="${fw * frets}" height="${Y[3] - Y[0] + 28}" rx="8" class="dg-board"/>`;
    for (let f = 1; f <= frets; f++) {
      const x = nut + fw * f;
      s += `<line x1="${x}" y1="${Y[0] - 14}" x2="${x}" y2="${Y[3] + 14}" class="dg-fret"/><text x="${x - fw / 2}" y="${Y[3] + 29}" class="dg-fnum">${f}</text>`;
    }
    s += `<rect x="${nut - 6}" y="${Y[0] - 15}" width="7" height="${Y[3] - Y[0] + 30}" rx="2" class="dg-nut"/>`;
    for (let i = 0; i < 4; i++) {
      s += `<line x1="${nut}" y1="${Y[i]}" x2="${right}" y2="${Y[i]}" class="dg-line"/>`;
      s += `<text x="6" y="${Y[i] + 5}" class="dg-lbl"><tspan class="b">${U.STR[i]}</tspan> (${U.notePt(U.OPEN[i])})</text>`;
    }
    Object.values(U.STICKERS).forEach((st) => {
      const x = nut + fw * (st.f - 0.5), y = Y[st.s];
      const on = showAllGuide || activeIds.has(st.id);
      if (on) {
        s += `<circle cx="${x}" cy="${y}" r="22" fill="${st.hex}" opacity="0.22" class="st-halo"/>`;
        s += `<circle cx="${x}" cy="${y}" r="16" fill="${st.hex}" class="st-dot on"/>`;
        s += `<text x="${x}" y="${y + 5}" class="dg-fing">${showAllGuide ? st.chord.replace('add9', '9') : '★'}</text>`;
      } else if (!strum) {
        s += `<circle cx="${x}" cy="${y}" r="11" fill="${st.hex}" opacity="0.24" stroke="${st.hex}" stroke-width="1.5" stroke-dasharray="3 2"/>`;
      }
    });
    if (strum) {
      s += '<path class="game-sweep" d="M253 22V146 M241 134L253 146L265 134"/>';
    }
    if (chordId === 'C6') {
      s += `<text x="${nut + fw * 1.5}" y="14" class="dg-cap mid">${T('Open strings — no fingers!', 'Cordas soltas — sem dedos!')}</text>`;
    }
    return s + '</svg>';
  }

  /* One-time "stick the 4 stickers" guide. Same view and numbering as the printed Christmas card: head on the left,
     G (Sol) on top. step 1–4 = the sticker to place now (earlier ones stay solid, later ones dashed); 0 or 5 = all four. */
  const STICKER_ORDER = ['green', 'yellow', 'blue', 'red'];
  function stickerSetup(step) {
    const Y = [34, 68, 102, 136], nut = 74, fw = 68, frets = 3, right = nut + fw * frets;
    const all = !(step >= 1 && step <= 4);
    let s = `<svg viewBox="0 0 ${right + 20} 174" class="dg sticker-board sticker-setup" role="img" aria-label="${T('Where the 4 stickers go on the neck', 'Onde colar os 4 adesivos no braço')}">`;
    s += `<rect x="${nut}" y="${Y[0] - 14}" width="${fw * frets}" height="${Y[3] - Y[0] + 28}" rx="8" class="dg-board"/>`;
    for (let f = 1; f <= frets; f++) {
      const x = nut + fw * f;
      s += `<line x1="${x}" y1="${Y[0] - 14}" x2="${x}" y2="${Y[3] + 14}" class="dg-fret"/><text x="${x - fw / 2}" y="${Y[3] + 29}" class="dg-fnum">${T('fret', 'casa')} ${f}</text>`;
    }
    s += `<rect x="${nut - 6}" y="${Y[0] - 15}" width="7" height="${Y[3] - Y[0] + 30}" rx="2" class="dg-nut"/>`;
    for (let i = 0; i < 4; i++) {
      s += `<line x1="${nut}" y1="${Y[i]}" x2="${right}" y2="${Y[i]}" class="dg-line"/>`;
      s += `<text x="6" y="${Y[i] + 5}" class="dg-lbl"><tspan class="b">${U.STR[i]}</tspan> (${U.notePt(U.OPEN[i])})</text>`;
    }
    STICKER_ORDER.forEach((id, i) => {
      const st = U.STICKERS[id], n = i + 1, x = nut + fw * (st.f - 0.5), y = Y[st.s];
      if (all || n < step) {
        s += `<circle cx="${x}" cy="${y}" r="15" fill="${st.hex}"/><text x="${x}" y="${y + 5}" class="dg-fing">${n}</text>`;
      } else if (n === step) {
        s += `<circle cx="${x}" cy="${y}" r="23" fill="${st.hex}" opacity="0.25" class="st-halo"/>`;
        s += `<circle cx="${x}" cy="${y}" r="16" fill="${st.hex}" class="st-dot on"/><text x="${x}" y="${y + 5}" class="dg-fing">${n}</text>`;
      } else {
        s += `<circle cx="${x}" cy="${y}" r="11" fill="${st.hex}" opacity="0.2" stroke="${st.hex}" stroke-width="1.5" stroke-dasharray="3 2"/>`;
      }
    });
    return s + '</svg>';
  }

  /* Compact 4-string ukulele TAB timeline for Edu's Acoustic Instrumental / Fingerstyle track.
     events: [{ s, f, rh?: 'p'|'i'|'m'|'a', slur?: 'P'|'H' }] */
  function tabTimeline(events, activeIdx) {
    const stepW = 38, left = 46, W = Math.max(260, left + events.length * stepW + 18);
    // Standard ukulele TAB: A (top) -> E -> C -> G (bottom) so melody sits visually on top!
    const order = [3, 2, 1, 0];
    const Y = [28, 52, 76, 100];
    let s = `<svg viewBox="0 0 ${W} 134" class="dg tab-svg" role="img" aria-label="${T('Ukulele fingerstyle tab', 'Tablatura de dedilhado')}">`;
    order.forEach((si, row) => {
      s += `<text x="8" y="${Y[row] + 4}" class="dg-lbl"><tspan class="b">${U.STR[si]}</tspan></text>`;
      s += `<line x1="${left - 10}" y1="${Y[row]}" x2="${W - 8}" y2="${Y[row]}" class="dg-line"/>`;
    });
    events.forEach((ev, idx) => {
      const x = left + idx * stepW + stepW / 2;
      const row = order.indexOf(ev.s);
      const y = Y[row];
      const on = activeIdx === idx;
      // Every column carries its own highlight rect so the current step can move with a class toggle (no re-render).
      s += `<g class="tab-ev${on ? ' on' : ''}" data-tab-idx="${idx}">`;
      s += `<rect x="${x - 15}" y="12" width="30" height="102" rx="8" class="tab-cur"/>`;
      s += `<circle cx="${x}" cy="${y}" r="11" class="tab-dot" fill="${pcColor(U.OPEN[ev.s] + ev.f)}"/>`;
      s += `<text x="${x}" y="${y + 4}" class="dg-fing sm">${ev.f}</text>`;
      if (ev.rh) s += `<text x="${x}" y="124" class="tab-rh">${ev.rh}</text>`;
      if (ev.slur && idx > 0) {
        const px = left + (idx - 1) * stepW + stepW / 2;
        s += `<path d="M${px} ${y - 12} Q${(px + x) / 2} ${y - 23} ${x} ${y - 12}" class="dg-slur"/><text x="${(px + x) / 2}" y="${y - 18}" class="dg-slur-lbl">${ev.slur}</text>`;
      }
      s += '</g>';
    });
    return s + '</svg>';
  }

  /* ───────── Visual Island Adventure Learning Path (Song Roadmap, 4 Pillars & Kid Play Lab)
     opts: { theme: 'island'|'hands'|'neck'|'groove'|'instrumental', goalText, progressText,
             profileId: 'edu'|'theo'|'nino'|'amanda', nodes: [{ label, short, status: 'done'|'mastered'|'current'|'todo',
             attrs: 'data-goal-act="..."', color?: '#...' }], allDone?: bool } */
  function adventurePath(opts) {
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const theme = opts.theme || 'island';
    const nodes = opts.nodes || [];
    const n = Math.max(1, nodes.length);
    const W = Math.max(700, n * 86 + 170);
    const H = 300;
    const uid = 'ap' + Math.floor(Math.random() * 1e6);

    // Palette per themed world
    const PAL = {
      island: { sky1: '#56c7ff', sky2: '#b6eeff', sea: '#1a9ad6', hill1: '#49b837', hill2: '#6ce048', hill3: '#88eb59', trail: '#d92161', trailRim: '#f7d57e' },
      hands: { sky1: '#4dc2f7', sky2: '#c5f4ff', sea: '#1593b8', hill1: '#3fb349', hill2: '#67d95c', hill3: '#8ee86d', trail: '#e0533c', trailRim: '#fce19c' },
      neck: { sky1: '#65b4ff', sky2: '#d0ebff', sea: '#2878b5', hill1: '#3b9f58', hill2: '#5cc76d', hill3: '#80de7d', trail: '#8a3fd6', trailRim: '#e9d6ff' },
      groove: { sky1: '#ff9666', sky2: '#ffe09e', sea: '#1d86b0', hill1: '#45a843', hill2: '#68cb52', hill3: '#8ce062', trail: '#cf2663', trailRim: '#ffe08a' },
      instrumental: { sky1: '#1a2f5c', sky2: '#375e8a', sea: '#163b5c', hill1: '#23664c', hill2: '#33875f', hill3: '#47a670', trail: '#e69b2e', trailRim: '#ffebb3' },
    }[theme] || {};

    // Compute smooth winding S-curve node coordinates from left to right, ending at Treasure Chest
    const startX = 64, endX = W - 118;
    const spanX = Math.max(120, endX - startX);
    const pts = nodes.map((nd, i) => {
      const t = n === 1 ? 0.45 : i / n;
      const x = Math.round(startX + t * spanX);
      // Organic valley-peak wave staying inside lush grass band (y = 128..244)
      const wave = Math.sin(i * 1.18 + 0.55) * 44 + Math.cos(i * 0.52) * 14;
      const y = Math.round(188 + wave);
      return { x, y, nd, i };
    });
    const chestX = W - 64;
    const chestY = 124;

    // Build smooth Catmull-Rom-like cubic path from left edge through every stone to the Treasure Chest
    const allPts = [{ x: -12, y: Math.max(130, (pts[0]?.y || 180) - 24) }, ...pts, { x: chestX - 18, y: chestY + 26 }];
    let pathD = `M ${allPts[0].x} ${allPts[0].y}`;
    for (let i = 0; i < allPts.length - 1; i++) {
      const p0 = allPts[Math.max(0, i - 1)];
      const p1 = allPts[i];
      const p2 = allPts[i + 1];
      const p3 = allPts[Math.min(allPts.length - 1, i + 2)];
      const c1x = Math.round(p1.x + (p2.x - p0.x) / 6);
      const c1y = Math.round(p1.y + (p2.y - p0.y) / 6);
      const c2x = Math.round(p2.x - (p3.x - p1.x) / 6);
      const c2y = Math.round(p2.y - (p3.y - p1.y) / 6);
      pathD += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
    }

    // Helper: palm tree SVG
    const palm = (x, y, sc = 1, flip = 1) => `<g transform="translate(${x},${y}) scale(${sc * flip},${sc})">
      <path d="M0 0 Q-5 -24 -2 -46" stroke="#8d5524" stroke-width="7" stroke-linecap="round" fill="none"/>
      <path d="M-2 -44 Q-26 -54 -34 -36 Q-18 -40 -2 -44 Z" fill="#239b38"/>
      <path d="M-2 -45 Q-22 -68 -6 -66 Q-10 -54 -2 -45 Z" fill="#2fb844"/>
      <path d="M-2 -45 Q18 -68 28 -52 Q12 -52 -2 -45 Z" fill="#29ab3f"/>
      <path d="M-2 -44 Q26 -46 32 -28 Q16 -36 -2 -44 Z" fill="#1e8a31"/>
      <circle cx="-5" cy="-41" r="3.2" fill="#6b3e1b"/><circle cx="2" cy="-40" r="3.2" fill="#593215"/>
    </g>`;

    // Helper: learner portrait avatar standing on current stone
    const avatar = (x, y, pid) => {
      const prof = window.UkeProfile?.byId?.(pid);
      const avUrl = opts.avatarUrl || (prof && prof.avatarUrl) || '';
      if (avUrl && avUrl.startsWith('avatars/')) {
        const clipId = `ap-av-${String(pid).replace(/[^a-z0-9]/gi, '')}`;
        return `<g class="ap-avatar ap-portrait" transform="translate(${x},${y})">
          <defs><clipPath id="${clipId}"><circle cx="0" cy="-24" r="19"/></clipPath></defs>
          <ellipse cx="0" cy="1" rx="15" ry="5.5" fill="rgba(255,255,255,0.65)"/>
          <path d="M-7 -6 L0 2 L7 -6 Z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
          <circle cx="0" cy="-24" r="21" fill="#fff"/>
          <image href="${esc(avUrl)}" x="-19" y="-43" width="38" height="38" clip-path="url(#${clipId})" preserveAspectRatio="xMidYMid slice"/>
          <circle cx="0" cy="-24" r="20" fill="none" stroke="#ff7a18" stroke-width="2.5"/>
        </g>`;
      }
      const shirt = pid === 'theo' ? '#5c3cc4' : pid === 'nino' ? '#e85334' : pid === 'amanda' ? '#d6336c' : pid === 'edu' ? '#0c8b86' : ['#2f9e44', '#e8590c', '#1971c2', '#ae3ec9', '#f08c00'][[...String(pid)].reduce((a, c) => a + c.charCodeAt(0), 0) % 5];
      const hair = pid === 'nino' || pid === 'amanda' ? '#4a2c17' : '#1b1d24';
      const glasses = pid === 'theo' || pid === 'edu'
        ? `<circle cx="-5.5" cy="-35" r="4.5" fill="none" stroke="#1b1d24" stroke-width="1.6"/><circle cx="5.5" cy="-35" r="4.5" fill="none" stroke="#1b1d24" stroke-width="1.6"/><line x1="-1" y1="-35" x2="1" y2="-35" stroke="#1b1d24" stroke-width="1.5"/>`
        : '';
      const longHair = pid === 'amanda'
        ? `<path d="M-13 -40 Q-16 -26 -12 -20 L-8 -22 Q-11 -30 -9 -38 Z" fill="${hair}"/><path d="M13 -40 Q16 -26 12 -20 L8 -22 Q11 -30 9 -38 Z" fill="${hair}"/>`
        : '';
      const cap = pid === 'nino'
        ? `<path d="M-13 -41 Q0 -52 13 -41 Z" fill="#e85334"/><rect x="-2" y="-42" width="16" height="3.5" rx="1.8" fill="#c43d22"/>`
        : `<circle cx="-8" cy="-44" r="6" fill="${hair}"/><circle cx="0" cy="-46" r="7" fill="${hair}"/><circle cx="8" cy="-44" r="6" fill="${hair}"/><circle cx="-11" cy="-39" r="4.5" fill="${hair}"/><circle cx="11" cy="-39" r="4.5" fill="${hair}"/>`;
      return `<g class="ap-avatar" transform="translate(${x},${y})">
        <ellipse cx="0" cy="1" rx="14" ry="5.5" fill="rgba(255,255,255,0.55)"/>
        <rect x="-7" y="-12" width="5" height="11" rx="2.5" fill="#2e3a59"/>
        <rect x="2" y="-12" width="5" height="11" rx="2.5" fill="#2e3a59"/>
        <ellipse cx="-4.5" cy="-1" rx="4.5" ry="2.4" fill="#fff" stroke="#2e3a59" stroke-width="1.2"/>
        <ellipse cx="4.5" cy="-1" rx="4.5" ry="2.4" fill="#fff" stroke="#2e3a59" stroke-width="1.2"/>
        <rect x="-11" y="-26" width="22" height="16" rx="7" fill="${shirt}"/>
        <circle cx="0" cy="-18" r="3" fill="#ffd447"/>
        <circle cx="0" cy="-35" r="12" fill="#ffd25a" stroke="#d9a42b" stroke-width="1"/>
        ${cap}${longHair}
        <circle cx="-4.8" cy="-35" r="1.8" fill="#1b1d24"/><circle cx="4.8" cy="-35" r="1.8" fill="#1b1d24"/>
        <path d="M-4 -29.5 Q0 -26.5 4 -29.5" stroke="#7c3e10" stroke-width="1.6" stroke-linecap="round" fill="none"/>
        ${glasses}
      </g>`;
    };

    // Helper: Treasure Chest at the goal
    const chest = (x, y, open) => `<g class="ap-chest${open ? ' open' : ''}" transform="translate(${x},${y})">
      <ellipse cx="0" cy="24" rx="44" ry="16" fill="#f7d88a" stroke="#e2b95c" stroke-width="2"/>
      ${open ? `<path d="M-24 -8 L-34 -34 L-12 -14 L0 -38 L12 -14 L34 -34 L24 -8 Z" fill="#ffe159" opacity=".88"/>` : ''}
      <rect x="-24" y="-4" width="48" height="24" rx="5" fill="#b86b27" stroke="#5e320d" stroke-width="2"/>
      <path d="M-24 -4 Q-24 -20 0 -20 Q24 -20 24 -4 Z" fill="${open ? '#d98432' : '#c9772c'}" stroke="#5e320d" stroke-width="2" transform="${open ? 'translate(0,-10) rotate(-14 -24 -4)' : ''}"/>
      <rect x="-24" y="-5" width="48" height="4" fill="#f2bd33" stroke="#5e320d" stroke-width="1"/>
      <rect x="-15" y="-18" width="5" height="38" fill="#d9462f" opacity=".85"/>
      <rect x="10" y="-18" width="5" height="38" fill="#d9462f" opacity=".85"/>
      <rect x="-5" y="-7" width="10" height="10" rx="2.5" fill="#ffd94a" stroke="#5e320d" stroke-width="1.5"/>
      <circle cx="0" cy="-2" r="2" fill="#5e320d"/>
      <text x="-30" y="-18" font-size="13">✨</text><text x="22" y="-14" font-size="11">⭐</text>
    </g>`;

    // World-specific scenic landmarks
    let scenery = '';
    const midX = Math.round(W * 0.48);
    if (theme === 'island') {
      // Volcano in center-back, turquoise pond + wooden bridge bottom-left, palms, toucan, flamingos & tiki!
      scenery = `
        <g transform="translate(${midX},118)">
          <path d="M-86 24 L-36 -66 L32 -66 L86 24 Z" fill="#6b442a" stroke="#4a2d1a" stroke-width="2"/>
          <path d="M-36 -66 Q0 -56 32 -66 L44 -40 Q12 -32 -28 -44 Z" fill="#825436"/>
          <ellipse cx="-2" cy="-65" rx="32" ry="7" fill="#ff9d1c"/>
          <path d="M-6 -62 Q-14 -34 -2 -14 Q6 2 -14 22 L-4 22 Q16 2 8 -14 Q-4 -34 6 -62 Z" fill="#ff9f1c"/>
          <path d="M12 -61 Q22 -42 18 -24 L25 -24 Q29 -44 18 -61 Z" fill="#ffb833"/>
          <circle cx="-62" cy="18" r="16" fill="#3da332"/><circle cx="66" cy="16" r="18" fill="#3da332"/>
        </g>
        <g transform="translate(${Math.round(W * 0.31)},244)">
          <ellipse cx="0" cy="8" rx="68" ry="30" fill="#26a9e0" stroke="#7de0ff" stroke-width="3"/>
          <ellipse cx="42" cy="-22" rx="24" ry="14" fill="#26a9e0"/>
          <rect x="-12" y="-20" width="48" height="14" rx="3" fill="#c48a47" stroke="#6e4518" stroke-width="1.5" transform="rotate(24 12 -13)"/>
          <circle cx="-22" cy="10" r="6" fill="#d9b46c"/><circle cx="14" cy="14" r="5" fill="#d9b46c"/>
        </g>
        ${palm(42, 134, 1.0, 1)}
        ${palm(112, 114, 0.85, -1)}
        ${palm(W - 46, 250, 1.05, -1)}
        ${palm(W - 110, 96, 0.72, 1)}
        <g transform="translate(${W - 154},244)">
          <path d="M-16 14 L-12 -22 Q0 -30 12 -22 L16 14 Z" fill="#7c87b8" stroke="#535d8a" stroke-width="2"/>
          <rect x="-8" y="-14" width="16" height="4" rx="2" fill="#535d8a"/>
          <path d="M0 -10 L3 2 L-3 2 Z" fill="#636e9e"/>
          <line x1="-6" y1="7" x2="6" y2="7" stroke="#535d8a" stroke-width="2" stroke-linecap="round"/>
        </g>
        <text x="58" y="96" font-size="20">🦜</text>
        <text x="${W - 122}" y="204" font-size="22">🦩</text>`;
    } else if (theme === 'hands') {
      scenery = `
        <ellipse cx="${Math.round(W * 0.25)}" cy="258" rx="76" ry="24" fill="#f7d88a" opacity=".85"/>
        <ellipse cx="${Math.round(W * 0.72)}" cy="252" rx="64" ry="22" fill="#32b5e6" opacity=".75"/>
        ${palm(54, 128, 0.95, 1)}
        ${palm(W - 58, 246, 0.95, -1)}
        <text x="${Math.round(W * 0.24)}" y="264" font-size="20">⭐</text>
        <text x="${Math.round(W * 0.50)}" y="106" font-size="24">🏝️</text>
        <text x="${Math.round(W * 0.73)}" y="256" font-size="20">🐚</text>`;
    } else if (theme === 'neck') {
      scenery = `
        <path d="M${midX - 110} 134 L${midX - 40} 58 L${midX + 20} 134 Z" fill="#318a52" opacity=".85"/>
        <path d="M${midX - 20} 134 L${midX + 52} 66 L${midX + 124} 134 Z" fill="#2b7a48" opacity=".85"/>
        ${palm(48, 130, 0.85, 1)}
        <g transform="translate(${Math.round(W * 0.26)},252)">
          <rect x="-24" y="-12" width="48" height="20" rx="6" fill="#fff6e8" stroke="#8d5524" stroke-width="2"/>
          <text x="0" y="2" text-anchor="middle" font-size="11" font-weight="800" fill="#5e320d">5 · 7 · 12</text>
        </g>
        <text x="${midX - 52}" y="94" font-size="24">🧭</text>`;
    } else if (theme === 'groove') {
      scenery = `
        <circle cx="${midX}" cy="64" r="30" fill="#ffd952" opacity=".9"/>
        ${palm(46, 134, 0.95, 1)}
        ${palm(W - 48, 248, 0.95, -1)}
        <text x="${Math.round(W * 0.28)}" y="260" font-size="22">🥁</text>
        <text x="${Math.round(W * 0.70)}" y="258" font-size="22">🌊</text>`;
    } else {
      // Instrumental: starry twilight & warm lanterns
      scenery = `
        <circle cx="96" cy="28" r="2" fill="#ffe899"/><circle cx="188" cy="20" r="2.5" fill="#ffe899"/>
        <circle cx="312" cy="34" r="2" fill="#ffe899"/><circle cx="448" cy="22" r="2.5" fill="#ffe899"/>
        <circle cx="566" cy="30" r="2" fill="#ffe899"/>
        <path d="M40 72 Q${midX} 98 ${W - 60} 68" fill="none" stroke="#ffd873" stroke-width="1.5" stroke-dasharray="3 5" opacity=".75"/>
        <circle cx="150" cy="82" r="4.5" fill="#ffd873"/><circle cx="${midX}" cy="86" r="5" fill="#ffbe42"/><circle cx="${W - 170}" cy="76" r="4.5" fill="#ffd873"/>
        ${palm(48, 134, 0.9, 1)}
        <text x="${Math.round(W * 0.30)}" y="258" font-size="22">🎻</text>
        <text x="${Math.round(W * 0.68)}" y="258" font-size="20">🔥</text>`;
    }

    // Build stepping stones + flags + avatar
    let stonesSVG = '';
    pts.forEach(({ x, y, nd, i }) => {
      const done = nd.status === 'done' || nd.status === 'mastered';
      const cur = nd.status === 'current';
      const fillTop = cur ? '#4c5769' : done ? '#4c5769' : '#6a7485';
      const strokeC = nd.color || (cur ? '#ffd447' : '#353e4d');
      const flag = done ? `<g class="ap-flag" transform="translate(${x},${y - 4})">
          <line x1="0" y1="0" x2="0" y2="-32" stroke="#6b3e1b" stroke-width="3" stroke-linecap="round"/>
          <path d="M1 -31 Q14 -34 25 -29 L23 -15 Q13 -19 1 -16 Z" fill="#ffffff" stroke="#d4e2d4" stroke-width="1"/>
          <text x="12" y="-19" text-anchor="middle" font-size="13" font-weight="900" fill="${nd.status === 'mastered' ? '#e69b00' : '#24a83b'}">${nd.status === 'mastered' ? '★' : '✓'}</text>
        </g>` : '';
      const beacon = cur ? `<ellipse cx="${x}" cy="${y}" rx="28" ry="13" fill="none" stroke="#fff4a3" stroke-width="3" class="ap-pulse"/>` : '';
      const badge = !done && !cur ? `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${esc(nd.badge || String(i + 1))}</text>` : '';
      const lbl = nd.short ? `<g transform="translate(${x},${y + 23})">
          <rect x="${-Math.max(24, nd.short.length * 3.6 + 8)}" y="-10" width="${Math.max(48, nd.short.length * 7.2 + 16)}" height="17" rx="8.5" fill="${cur ? '#0c8b86' : 'rgba(255,255,255,0.92)'}" stroke="${cur ? '#fff' : 'rgba(30,45,30,0.16)'}" stroke-width="1"/>
          <text x="0" y="2" text-anchor="middle" font-size="10" font-weight="800" fill="${cur ? '#fff' : '#1b2b27'}">${esc(nd.short)}</text>
        </g>` : '';
      stonesSVG += `<g class="ap-node ${nd.status}" role="button" tabindex="0" aria-label="${esc(nd.label)}" ${nd.attrs || ''}>
        <title>${esc(nd.label)}</title>
        ${beacon}
        <ellipse cx="${x}" cy="${y + 3}" rx="22" ry="10.5" fill="#2b3340"/>
        <ellipse cx="${x}" cy="${y}" rx="21" ry="9.5" fill="${fillTop}" stroke="${strokeC}" stroke-width="${cur || nd.color ? 2.5 : 1.5}"/>
        ${badge}
        ${flag}
        ${cur ? avatar(x, y - 3, opts.profileId || 'edu') : ''}
        ${lbl}
      </g>`;
    });

    const svg = `<svg class="ap-svg" viewBox="0 0 ${W} ${H}" style="min-width:${W > 720 ? W : 580}px" role="group" aria-label="${esc(opts.goalText || 'Learning path')}">
      <defs>
        <linearGradient id="${uid}-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${PAL.sky1}"/><stop offset="100%" stop-color="${PAL.sky2}"/>
        </linearGradient>
        <linearGradient id="${uid}-grass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${PAL.hill2}"/><stop offset="100%" stop-color="${PAL.hill1}"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${W}" height="82" fill="url(#${uid}-sky)"/>
      <rect x="0" y="64" width="${W}" height="34" fill="${PAL.sea}"/>
      <path d="M0 78 Q${W * 0.25} 72 ${W * 0.5} 78 T${W} 78" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
      <path d="M0 96 Q${W * 0.22} 76 ${W * 0.48} 92 T${W} 88 L${W} ${H} L0 ${H} Z" fill="url(#${uid}-grass)"/>
      <path d="M0 156 Q${W * 0.35} 122 ${W * 0.68} 152 T${W} 142 L${W} ${H} L0 ${H} Z" fill="${PAL.hill3}" opacity=".55"/>
      ${scenery}
      <path d="${pathD}" fill="none" stroke="${PAL.trailRim}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>
      <path d="${pathD}" fill="none" stroke="${PAL.trail}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
      ${chest(chestX, chestY, Boolean(opts.allDone))}
      ${stonesSVG}
    </svg>`;

    return `<div class="ap-card theme-${theme}">
      <div class="ap-hud">
        ${opts.goalText ? `<span class="ap-goal-pill">${esc(opts.goalText)}</span>` : '<span></span>'}
        ${opts.progressText ? `<span class="ap-prog-pill">${esc(opts.progressText)}</span>` : ''}
      </div>
      <div class="ap-scroll">${svg}</div>
    </div>`;
  }

  /* Clear 2+2 headstock tuner diagram showing the exact string, peg, and turn direction. */
  function tunerHeadstock(cur, ok, selectedIdx) {
    const locked = Array.isArray(ok) ? ok : [false, false, false, false];
    const nextUntuned = locked.findIndex((v) => !v);
    const curStr = cur && typeof cur.s === 'number' ? cur.s : (cur && typeof cur.string === 'number' ? cur.string : null);
    const activeIdx = curStr !== null ? curStr : (typeof selectedIdx === 'number' ? selectedIdx : (nextUntuned >= 0 ? nextUntuned : 0));
    const tunedOnCur = Boolean(cur && curStr === activeIdx && Math.abs(cur.cents) <= 10);
    const dir = (cur && curStr === activeIdx && !locked[activeIdx])
      ? (tunedOnCur ? 'ok' : (cur.cents < -10 ? 'up' : 'down'))
      : (locked[activeIdx] ? 'ok' : 'idle');

    const pegs = [
      { i: 0, s: 'G', pt: 'Sol', nutX: 162, px: 150, py: 72, kx: 118, side: 'L' },
      { i: 1, s: 'C', pt: 'Dó',  nutX: 174, px: 150, py: 36, kx: 118, side: 'L' },
      { i: 2, s: 'E', pt: 'Mi',  nutX: 186, px: 210, py: 36, kx: 242, side: 'R' },
      { i: 3, s: 'A', pt: 'Lá',  nutX: 198, px: 210, py: 72, kx: 242, side: 'R' },
    ];

    let s = `<svg viewBox="0 0 360 112" class="dg tuner-headstock" data-active-str="${activeIdx}" data-tune-dir="${dir}" role="img" aria-label="${T('Ukulele headstock tuning guide showing G, C, E, A pegs', 'Guia da mão do ukulele mostrando as tarraxas G, C, E, A')}">`;
    // Headstock silhouette + neck join + nut (centered at x=180)
    s += `<path d="M146 110 L152 90 Q136 84 136 58 L134 22 Q134 10 180 10 Q226 10 226 22 L224 58 Q224 84 208 90 L214 110 Z" class="th-wood"/>`;
    s += `<rect x="154" y="90" width="52" height="6" rx="2" class="th-nut"/>`;

    pegs.forEach((p) => {
      const isActive = p.i === activeIdx;
      const isLocked = Boolean(locked[p.i]);
      const stCls = isLocked ? ' ok' : (isActive ? ` active ${dir}` : '');
      s += `<line x1="${p.nutX}" y1="110" x2="${p.nutX}" y2="93" class="th-str${stCls}"/>`;
      s += `<line x1="${p.nutX}" y1="93" x2="${p.px}" y2="${p.py}" class="th-str${stCls}"/>`;
      const x1 = p.side === 'L' ? p.kx + 10 : p.px + 6;
      const x2 = p.side === 'L' ? p.px - 6 : p.kx - 10;
      s += `<line x1="${x1}" y1="${p.py}" x2="${x2}" y2="${p.py}" class="th-shaft"/>`;
      s += `<rect x="${p.kx - 13}" y="${p.py - 8}" width="26" height="16" rx="7" class="th-knob${stCls}"/>`;
      s += `<circle cx="${p.px}" cy="${p.py}" r="7.5" class="th-post${stCls}"/>`;
      s += `<text x="${p.kx}" y="${p.py + 3.5}" class="th-lbl${stCls}">${p.s}</text>`;

      if (isActive) {
        if (dir === 'up') {
          const ax = p.side === 'L' ? 76 : 284;
          s += `<g class="th-turn up"><path d="M${ax} ${p.py + 15} L${ax} ${p.py - 11} M${ax - 7} ${p.py - 3} L${ax} ${p.py - 13} L${ax + 7} ${p.py - 3}" fill="none" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
          s += `<text x="${p.side === 'L' ? 62 : 298}" y="${p.py + 4}" class="th-hint up" text-anchor="${p.side === 'L' ? 'end' : 'start'}">${T('TIGHTEN', 'APERTE')}</text>`;
        } else if (dir === 'down') {
          const ax = p.side === 'L' ? 76 : 284;
          s += `<g class="th-turn down"><path d="M${ax} ${p.py - 15} L${ax} ${p.py + 11} M${ax - 7} ${p.py + 3} L${ax} ${p.py + 13} L${ax + 7} ${p.py + 3}" fill="none" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
          s += `<text x="${p.side === 'L' ? 62 : 298}" y="${p.py + 4}" class="th-hint down" text-anchor="${p.side === 'L' ? 'end' : 'start'}">${T('LOOSEN', 'SOLTE')}</text>`;
        } else if (dir === 'ok') {
          const cx = p.side === 'L' ? 78 : 282;
          s += `<circle cx="${cx}" cy="${p.py}" r="11" class="th-ok-dot"/><path d="M${cx - 5} ${p.py} L${cx - 1.5} ${p.py + 4} L${cx + 5} ${p.py - 4}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
        } else {
          s += `<text x="${p.side === 'L' ? 96 : 264}" y="${p.py + 4}" class="th-hint idle" text-anchor="${p.side === 'L' ? 'end' : 'start'}">${p.s} (${p.pt})</text>`;
        }
      }
    });

    return s + '</svg>';
  }

  /* Animated SVG finger placement demonstration: shows exact finger #1/2/3 dropping in sequence behind fret wire. */
  function fingerDemo(spec) {
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const steps = (spec && Array.isArray(spec.steps) ? spec.steps : []).slice(0, 3);
    if (!steps.length) return '';
    const STR_NAMES = ['G', 'C', 'E', 'A'];
    const STICKER_HEX = { green: '#1ca858', red: '#e04f3e', blue: '#2e6ef5', yellow: '#e5a912' };
    const STR_Y = [36, 55, 74, 93];
    const maxF = Math.max(3, ...steps.map((st) => Number(st.f) || 1));
    const nutX = 72;
    const fretW = Math.floor(252 / maxF);
    const boardW = maxF * fretW + 10;
    const seqCls = steps.length > 1 ? 'fd-seq' : 'fd-single';
    const caption = spec.caption || (steps.length > 1
      ? steps.map((st, idx) => `${idx === 0 ? '①' : idx === 1 ? '②' : '③'} ${T(`F${st.finger || idx + 1}`, `D${st.finger || idx + 1}`)}·${STR_NAMES[st.s]}${st.f}`).join('  →  ')
      : T(`Finger ${steps[0].finger || 1} presses behind fret ${steps[0].f}`, `Dedo ${steps[0].finger || 1} aperta logo atrás do traste ${steps[0].f}`));

    const extraCls = spec && spec.cls ? ' ' + esc(spec.cls) : '';
    let s = `<svg viewBox="0 0 344 134" class="dg finger-demo ${seqCls}${extraCls}" role="img" aria-label="${esc(caption)}">`;
    // Neck wood + nut + frets
    s += `<rect x="${nutX}" y="24" width="${boardW}" height="80" rx="5" class="dg-board"/>`;
    s += `<rect x="${nutX - 4}" y="23" width="6" height="82" rx="2" class="dg-nut"/>`;
    for (let f = 1; f <= maxF; f++) {
      const fx = nutX + f * fretW;
      s += `<line x1="${fx}" y1="24" x2="${fx}" y2="104" class="dg-fret"/>`;
      s += `<text x="${fx - fretW / 2}" y="14" class="fd-fret-num">${f}</text>`;
    }
    // 4 strings (Face G top -> Floor A bottom)
    STR_Y.forEach((y, i) => {
      const hit = steps.some((st) => st.s === i);
      s += `<text x="4" y="${y + 4}" class="fd-str-lbl${hit ? ' on' : ''}"><tspan class="b">${U.STR[i]}</tspan> (${U.notePt(U.OPEN[i])})</text>`;
      s += `<line x1="${nutX}" y1="${y}" x2="${nutX + boardW}" y2="${y}" class="dg-line${hit ? ' fd-ring' : ''}"/>`;
    });
    // Optional sticker ring on fretboard + animated numbered fingertip per step
    steps.forEach((st, idx) => {
      const fret = Math.max(1, Number(st.f) || 1);
      const px = nutX + fret * fretW - Math.round(fretW * 0.28);
      const py = STR_Y[Math.max(0, Math.min(3, Number(st.s) || 0))];
      const fNum = Number(st.finger) || (idx + 1);
      const fill = FC[fNum] || FC[1];
      if (st.sticker && STICKER_HEX[st.sticker]) {
        s += `<circle cx="${px}" cy="${py}" r="12" fill="none" stroke="${STICKER_HEX[st.sticker]}" stroke-width="2.4" stroke-dasharray="3 2" opacity="0.85"/>`;
      }
      s += `<g transform="translate(${px},${py})">`;
      s += `<circle cx="0" cy="0" r="11" class="fd-ripple fd-d${idx}" fill="none" stroke="${fill}" stroke-width="2"/>`;
      s += `<g class="fd-finger fd-d${idx}">
        <rect x="-10.5" y="-11" width="21" height="22" rx="10.5" fill="${fill}" stroke="#fff" stroke-width="2" class="fd-tip"/>
        <text x="0" y="4" class="fd-num">${fNum}</text>
      </g></g>`;
    });
    s += `<text x="172" y="124" class="fd-cap">${esc(caption)}</text>`;
    return s + '</svg>';
  }

  /* Right-hand PIMA guide: back-of-hand view looking down at the plucking hand (thumb p on left -> ring a on right, pinky resting). */
  function pimaHand(activeRh) {
    const strMap = { p: 'G', i: 'C', m: 'E', a: 'A' };
    const on = (k) => (activeRh === k ? ' on' : '');
    const badge = (k, cx, cy) => `<circle cx="${cx}" cy="${cy}" r="9.5" class="rh-bg"/><text x="${cx}" y="${cy + 3.5}" class="rh-let">${k}</text>`;
    const strLbl = (k, x, y) => `<text x="${x}" y="${y}" class="rh-str">${strMap[k]}</text>`;
    return `<svg viewBox="0 0 216 154" class="dg rh-hand" role="img" aria-label="${T('Right hand plucking fingers: p thumb (G), i index (C), m middle (E), a ring (A)', 'Dedos da mão direita: p polegar (G), i indicador (C), m médio (E), a anelar (A)')}">
      <g class="rh-wrist" aria-hidden="true">
        <path d="M84 152 L84 128 Q84 116 74 111 L156 111 Q148 118 148 128 L148 152 Z" class="rh-skin"/>
        <path d="M84 152 L84 128 M148 152 L148 128" class="rh-line"/>
        <rect x="80" y="143" width="72" height="10" rx="3" class="rh-cuff"/>
      </g>
      <g class="rh-pinky" aria-hidden="true">
        <path d="M148 104 L152 67 Q154 57 161 58 Q169 59 167 70 L163 108 Z" class="rh-skin-dim"/>
        <path d="M156 64 Q161 61 164 65 Q163 70 157 69 Z" class="rh-nail-dim"/>
        <line x1="154" y1="80" x2="163" y2="81" class="rh-crease-dim"/>
      </g>
      <path d="M72 117 Q68 96 74 82 Q100 72 132 76 Q155 78 164 90 Q168 109 156 122 Q149 128 148 134 L84 134 Q82 126 72 117 Z" class="rh-skin rh-palm"/>
      <path d="M72 117 Q82 126 84 134 M148 134 Q149 128 156 122 Q168 109 164 90" class="rh-line"/>
      <g class="rh-f${on('i')}" data-rh="i">
        <path d="M74 86 L74 44 Q74 31 84 31 Q94 31 94 44 L95 82 Z" class="rh-skin"/>
        <path d="M78 39 Q84 34 90 39 Q90 45 84 46 Q78 45 78 39 Z" class="rh-nail"/>
        <line x1="78" y1="73" x2="91" y2="73" class="rh-crease"/>
        ${strLbl('i', 84, 21)}
        ${badge('i', 84, 60)}
      </g>
      <g class="rh-f${on('m')}" data-rh="m">
        <path d="M97 82 L98 34 Q98 20 109 20 Q120 20 120 34 L120 80 Z" class="rh-skin"/>
        <path d="M103 28 Q109 23 115 28 Q115 35 109 36 Q103 35 103 28 Z" class="rh-nail"/>
        <line x1="102" y1="68" x2="116" y2="68" class="rh-crease"/>
        ${strLbl('m', 109, 12)}
        ${badge('m', 109, 53)}
      </g>
      <g class="rh-f${on('a')}" data-rh="a">
        <path d="M123 82 L126 44 Q127 32 137 32 Q147 33 146 46 L143 85 Z" class="rh-skin"/>
        <path d="M131 40 Q137 35 142 40 Q142 46 136 47 Q130 46 131 40 Z" class="rh-nail"/>
        <line x1="129" y1="72" x2="142" y2="73" class="rh-crease"/>
        ${strLbl('a', 137, 22)}
        ${badge('a', 135, 60)}
      </g>
      <g class="rh-f${on('p')}" data-rh="p">
        <path d="M74 119 Q57 115 47 101 L33 78 Q27 65 37 60 Q47 55 54 67 L70 86 Q76 92 78 96 Z" class="rh-skin"/>
        <path d="M35 67 Q40 61 47 64 Q49 71 43 74 Q37 73 35 67 Z" class="rh-nail"/>
        <line x1="52" y1="93" x2="64" y2="85" class="rh-crease"/>
        ${strLbl('p', 28, 49)}
        ${badge('p', 52, 85)}
      </g>
      <path d="M76 95 Q84 106 81 120 M103 94 Q109 102 108 118 M129 95 Q131 103 128 117" class="rh-tendon" aria-hidden="true"/>
      <path d="M76 83 Q84 79 93 82 M99 79 Q109 75 119 79 M124 81 Q134 78 142 83 M149 88 Q156 86 162 91" class="rh-knuckle" aria-hidden="true"/>
    </svg>`;
  }

  window.DG = { FC, chordChart, chordNeck, neck, soundLine, strum, noteMap, pcColor, downstrumGuide, pressTipGuide, stickerBoard, stickerSetup, STICKER_ORDER, tabTimeline, adventurePath, tunerHeadstock, fingerDemo, pimaHand };
})();
