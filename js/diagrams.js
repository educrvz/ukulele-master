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
    s += `<text x="${nut}" y="12" class="dg-cap">↑ ${T('nearest your face', 'perto do rosto')}</text><text x="${nut}" y="180" class="dg-cap">↓ ${T('nearest the floor', 'perto do chão')}</text>`;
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
      if (d.open) s += `<circle cx="${x}" cy="${Y[d.s]}" r="6.5" class="dg-open${d.cls ? ' ' + d.cls : ''}"/>`;
      else s += `<circle cx="${x}" cy="${Y[d.s]}" r="${r}" fill="${d.fill}" ${d.cls ? `class="${d.cls}"` : ''}/><text x="${x}" y="${Y[d.s] + 4.5}" class="dg-fing${frets > 5 ? ' sm' : ''}">${d.text}</text>`;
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

  /* Animated illustration of an index-finger downstrum where the neck meets the body. */
  function downstrumGuide() {
    const Y = [44, 60, 76, 92];
    let s = `<svg viewBox="0 0 360 132" class="dg strum-guide" role="img" aria-label="${T('Index finger brushing down across the four strings where the neck meets the body', 'Dedo indicador deslizando para baixo nas quatro cordas onde o braço encontra o corpo')}">`;
    // Ukulele body curve & soundhole on right
    s += `<path d="M174 22 C236 12 318 14 348 32 L348 106 C318 122 236 124 174 114 Z" class="sg-body"/>`;
    s += `<circle cx="272" cy="68" r="28" class="sg-hole"/>`;
    s += `<circle cx="272" cy="68" r="33" class="sg-rosette"/>`;
    // Neck + fretboard on left
    s += `<rect x="28" y="36" width="152" height="64" rx="4" class="dg-board"/>`;
    [68, 108, 148, 178].forEach((x) => { s += `<line x1="${x}" y1="36" x2="${x}" y2="100" class="dg-fret"/>`; });
    // Sweet-spot highlight band where neck meets body
    s += `<rect x="166" y="30" width="32" height="76" rx="10" class="sg-spot"/>`;
    s += `<text x="182" y="13" class="dg-cap mid">${T('sweet spot', 'ponto ideal')}</text>`;
    // Strings G C E A
    Y.forEach((y, i) => {
      s += `<line x1="28" y1="${y}" x2="342" y2="${y}" class="dg-line"/>`;
      s += `<text x="14" y="${y + 4}" class="sg-str">${U.STR[i]}</text>`;
    });
    // Downward motion guide arrow
    s += `<path d="M182 38 V100 M175 92 L182 101 L189 92" class="sg-trail"/>`;
    // Animated curved index finger brushing down (nail side faces down across strings)
    s += `<g class="sg-finger">
      <path d="M222 24 C206 22 196 26 189 35 C185 40 185 46 190 49 C196 52 204 48 212 42 L228 38 Z" class="sg-hand"/>
      <ellipse cx="190" cy="42" rx="4.5" ry="3.2" transform="rotate(-22 190 42)" class="sg-nail"/>
    </g>`;
    s += `<text x="182" y="128" class="dg-cap mid">${T('nail side of index finger · wrist loose', 'unha do indicador · pulso solto')}</text>`;
    return s + '</svg>';
  }

  /* 4-Sticker visual neck for Kid Mode (Theo & Nino): shows all 4 physical sticker spots on frets 1–3, glowing the active chord's dot(s). */
  function stickerBoard(chordId, showAllGuide) {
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
      } else {
        s += `<circle cx="${x}" cy="${y}" r="11" fill="${st.hex}" opacity="0.24" stroke="${st.hex}" stroke-width="1.5" stroke-dasharray="3 2"/>`;
      }
    });
    if (chordId === 'C6') {
      s += `<text x="${nut + fw * 1.5}" y="14" class="dg-cap mid">${T('Open strings — no fingers!', 'Cordas soltas — sem dedos!')}</text>`;
    }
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
      if (on) s += `<rect x="${x - 15}" y="12" width="30" height="102" rx="8" class="tab-cur"/>`;
      s += `<g class="tab-ev${on ? ' on' : ''}" data-tab-idx="${idx}">`;
      s += `<circle cx="${x}" cy="${y}" r="11" class="tab-dot" fill="${on ? 'var(--coral)' : pcColor(U.OPEN[ev.s] + ev.f)}"/>`;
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

  window.DG = { FC, chordChart, chordNeck, neck, soundLine, strum, noteMap, pcColor, downstrumGuide, stickerBoard, tabTimeline };
})();
