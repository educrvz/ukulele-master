/* The chord chart, the player's view and the note labels share one string order. */
(function () {
  'use strict';
  const U = window.UKE;
  const rows = (draw) => U.OPEN.map((m, i) => draw(i)).join('');
  const name = (m, pt) => {
    const letter = U.noteShort(m, true), word = U.notePt(m, true);
    return pt ? `${word} (${letter})` : `${letter} (${word})`;
  };
  const dot = (x, y, r) => `<g class="gn-dot" transform="translate(${x} ${y})">
    <circle r="${r + 1.5}" class="gn-rim"/><circle r="${r}"/>
    <text y="${r * .38}" font-size="${r * 1.13}">1</text></g>`;

  function chart(ch, pt) {
    return `<svg class="gn-chart" viewBox="0 0 112 148" aria-hidden="true">
      <path d="M17 56H95V137H17Z M17 83H95 M17 110H95" class="gn-chart-grid"/>
      ${rows(i => {
        const x = 17 + i * 26;
        return `<g class="gn-line" data-string="${i}">
          <text x="${x}" y="15" class="gn-primary">${pt ? U.notePt(U.OPEN[i]) : U.STR[i]}</text>
          <text x="${x}" y="30" class="gn-secondary">${pt ? U.STR[i] : U.notePt(U.OPEN[i])}</text>
          ${ch.frets[i] ? '' : `<circle cx="${x}" cy="44" r="4" class="gn-open"/>`}
          <path d="M${x} 56V137" class="gn-chart-wire"/>
          ${ch.frets[i] ? dot(x, 69.5, 10.8) : ''}</g>`;
      })}
      <path d="M16 55H96" class="gn-chart-nut"/>
    </svg>`;
  }

  function board() {
    return `<rect x="9" y="17" width="265" height="146" rx="7" class="gn-wood"/>
      <path d="M12 20H270 M12 158H270 M12 161H270" class="gn-binding"/>
      ${Array.from({ length: 14 }, (_, i) => `<path d="M13 ${24 + i * 10}q46 ${i % 3 - 3} 114 0t144 0" class="gn-grain"/>`).join('')}
      <path d="M15 18V162" class="gn-nut"/>
      <path d="M106 18V162 M190 18V162 M269 18V162" class="gn-frets"/>
      <path d="M107 19V161 M191 19V161 M270 19V161" class="gn-shine"/>
      <path d="M230 81q1 8 8 9q-7 1-8 9q-1-8-8-9q7-1 8-9" class="gn-inlay"/>`;
  }

  // The last fret ends at x=97. The arrow marks x=135 before the rosette.
  function instrument() {
    return `<path class="gn-soundboard" d="M292 -14H160C91 -14 79 25 79 90S104 194 166 194H292Z"/>
      <path class="gn-rosette" d="M279 3H161Q86 3 86 90T161 177H279"/>
      <circle cx="226" cy="90" r="58" class="gn-rosette"/>
      <circle cx="226" cy="90" r="52" class="gn-hole"/>
      <path class="gn-wood" d="M9 28H94Q102 28 102 36V144Q102 152 94 152H9Z"/>
      <path d="M22 28V152 M62 28V152 M97 28V152" class="gn-frets"/>
      <circle cx="42" cy="90" r="5" class="gn-inlay"/>
      <path d="M135 24V154" class="gn-guide"/>`;
  }

  function render({ chord = 'C6', pt = false, hand: showHand = false, thumb = false, alternate = false } = {}) {
    const ch = U.CHORDS[chord] || U.CHORDS.C6;
    const T = (en, br) => pt ? br : en;
    const sticker = U.chordStickers(ch.id)?.[0];
    const direction = T('Face to floor', 'Do rosto ao chão');
    const description = ch.midi.map((m, i) => name(U.OPEN[i], pt) + ' → ' + name(m, pt)).join(', ');
    const finger = sticker ? T(`Index on ${name(U.OPEN[sticker.s], pt)}, fret 1`, `Indicador em ${name(U.OPEN[sticker.s], pt)}, casa 1`) : T('Open strings', 'Cordas soltas');
    const brush = thumb ? T(' Brush down with your thumb pad, one string at a time.', ' Desça com a polpa do polegar, uma corda de cada vez.') : alternate ? T(' Brush down with the index nail and up with the pad.', ' Desça com a unha e suba com a polpa do indicador.') : showHand ? T(" Loose wrist. Brush down with the back of your index nail between the fretboard and soundhole.", " Pulso solto. Passe a unha do indicador para baixo entre o braço e a boca.") : "";
    return `<div class="gn" role="img" aria-label="${ch.label}. ${finger}. ${direction}. ${description}.${brush}"
      data-chord="${ch.id}" data-pt="${pt}" data-hand="${showHand}" style="--gn-sticker:${sticker?.hex || 'var(--sea)'}">
      <div class="gn-layout" aria-hidden="true">
        <div class="gn-aside">${showHand ? `<img class="gn-downstroke" src="art/${thumb?"thumb":"downstroke"}.webp" alt=""/>${alternate ? '<img class="gn-return" src="art/upstroke.webp" alt=""/>' : ""}` : chart(ch, pt)}</div>
        <div class="gn-view">
          <span class="gn-top">↑ ${T('Face', 'Rosto')}</span>
          <span class="gn-top gn-notes">${T('You hear', 'Som')}</span>
          <div class="gn-labels">${rows(i => `<span class="gn-line" data-string="${i}">${name(U.OPEN[i], pt)}</span>`)}</div>
          <svg class="gn-board" viewBox="0 0 280 180" preserveAspectRatio="none">
            ${showHand ? instrument() : board()}
            ${rows(i => {
              const y = 36 + i * 36;
              const start = ch.frets[i] ? 106 : 13;
              const rest = `M${start} ${y} Q190 ${y} 273 ${y}`;
              const bend = n => `M${start} ${y} Q190 ${y+n} 273 ${y}`;
              return `<g class="gn-line" data-string="${i}">
                ${ch.frets[i] ? `<path class="gn-string" d="M13 ${y}H106"/>` : ''}
                <path d="${rest}" class="gn-string gn-vibe">
                  <animate attributeName="d" begin="indefinite" dur=".32s"
                    values="${[rest, bend(-9), bend(7), bend(-6), bend(5), bend(-4), bend(3), bend(-2), rest].join(';')}"/>
                </path>
              </g>`;
            })}
            ${showHand ? '<path d="M135 26V153M122 140L135 154L148 140" class="gn-down"/><path d="M135 154V64M122 77L135 64L148 77" class="gn-return-arrow"/>' : ''}
          </svg>
          ${sticker ? `<div class="gn-held" style="top:${20 + sticker.s * 20}%">1</div>` : ''}
          <div class="gn-labels gn-sounds">${rows(i => `<span class="gn-line" data-string="${i}" style="--gn-note:${window.DG.pcColor(ch.midi[i])}">${name(ch.midi[i], pt)}</span>`)}</div>
          <span class="gn-bottom">↓ ${T('Floor', 'Chão')}</span>
          ${showHand ? '' : '<div class="gn-numbers"><span>1</span><span>2</span><span>3</span></div>'}
        </div>
      </div>
    </div>`;
  }

  const find = root => root?.matches('.gn') ? root : root?.querySelector('.gn');

  function hold(root, chord) {
    const neck = find(root);
    if (!neck || neck.dataset.chord === chord) return;
    const { pt, hand } = neck.dataset;
    const updated = document.createElement('template');
    updated.innerHTML = render({ chord, pt: pt === 'true', hand: hand === 'true' });
    const next = updated.content.firstElementChild;
    // Keep the root reference valid for playback callbacks.
    neck.dataset.chord = next.dataset.chord;
    neck.style.setProperty('--gn-sticker', next.style.getPropertyValue('--gn-sticker'));
    neck.setAttribute('aria-label', next.getAttribute('aria-label'));
    neck.replaceChildren(...next.childNodes);
  }

  const pending = new WeakMap();
  function pulse(root, index = null, up = false) {
    const neck = find(root);
    if (!neck) return;
    const all = index == null;
    neck.classList.toggle('gn-up',!!up);
    clearTimeout(pending.get(neck));
    neck.querySelectorAll('.gn-lit').forEach(el => el.classList.remove('gn-lit'));
    neck.classList.remove('gn-brush');
    void neck.offsetWidth; // Restart the visual attack even on two consecutive identical beats.
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (all && !reduce) neck.classList.add('gn-brush');
    neck.querySelectorAll(all ? (up ? '.gn-line:not([data-string="0"])' : '.gn-line') : `.gn-line[data-string="${index}"]`).forEach(el => {
      el.classList.add('gn-lit');
      if (!reduce) el.querySelector('animate')?.beginElement?.();
    });
    pending.set(neck, setTimeout(() => {
      neck.querySelectorAll('.gn-lit').forEach(el => el.classList.remove('gn-lit'));
      neck.classList.remove('gn-brush');
      pending.delete(neck);
    }, 530));
  }

  window.GardenNeck = { render, pulse, hold };
})();
