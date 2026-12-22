/* A song-specific path. The score is the single source for sound, motion and listening. */
(() => {
  const green = 'Fadd9', yellow = 'C7', open = 'C6';
  const strums = (chord, n) => Array.from({length:n}, () => ({chord}));
  const routine = chord => [...strums(chord,2), ...UKE.CHORDS[chord].frets.map((f,i) =>
    ({note:[i,f], shape:chord})), ...strums(chord,2)];
  const course = g => window.SongBook.find(s=>s.title===g?.song?.title);
  const steps = [
    ['downstrum','First strums','Primeiras batidas','start',strums(open,4)],
    ['chord:Fadd9','Green · F9','Verde · F9','chords1',routine(green)],
    ['chord:C7','Yellow · C7','Amarelo · C7','chords1',routine(yellow)],
    ['change:Fadd9:C7','Switch chords','Troca de acordes','chords1',
      [green,yellow,green].flatMap((c,i) => [...(i ? [{rest:true,to:c},{rest:true,to:c}] : []), ...strums(c,2)])],
    ['section:0','Join the phrases','Junte as frases','northstar',[]],
    ['playthrough','The whole song','A música inteira','northstar',[]]
  ].map(([id,en,pt,milestone,events],i)=>({id,en,pt,milestone,events,kind:'garden',cost:[2,4,4,4,5,5][i]}));

  function matches(g) {
    return course(g) && g.song.sections?.length &&
      g.song.sections.every(s => s.bars.every(bar => bar.every(c => c === green || c === yellow)));
  }
  const butterfly = `<svg class="flutter" viewBox="0 0 60 52" aria-hidden="true">
    <g stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" fill="none"><path d="M30 24Q29 9 20 6M30 24Q31 9 40 6"/>
    ${[1,-1].map(sign=>`<g transform="translate(30 0) scale(${sign} 1)">
      <path fill="var(--sun)" d="M0 27C9 10 30 -2 27 15Q26 30 12 30C29 39 7 54 0 34Z"/>
      <path fill="var(--coral)" d="M3 27Q18 10 22 14Q19 23 3 27M3 31Q17 31 13 39Q7 42 3 31"/>
      <path d="M0 27L15 29"/></g>`).join('')}
    <ellipse cx="30" cy="30" rx="2" ry="11" fill="currentColor"/></g></svg>`;
  const paths = [
    {cls:'wide',points:[[14,64],[28,38],[43,62],[57,36],[72,60],[86,34]],
      d:'M14 64 C16 39 19 37 28 38 S34 63 43 62 S49 36 57 36 S63 61 72 60 S77 33 86 34'},
    {cls:'tall',points:[[26,22],[73,27],[68,49],[27,45],[27,69],[72,73]],
      d:'M26 22 C45 14 56 21 73 27 S88 53 68 49 S40 39 27 45 S10 70 27 69 S52 66 72 73'}
  ];
  function create({state,render,save,lang,today,chime,goTab}) {
    let song=window.Borboletinha;
    const guide=()=>song.id==='borboletinha'?butterfly:
      `<span class="flutter g-mascot" aria-hidden="true">${({sapo:'🐸','sapo-pe':'🐸',pombinha:'🕊️',marcha:'🥁',samba:'🪇'})[song.id]}</span>`;
    const T = (en,pt) => lang()==='pt' ? pt : en;
    const title = s => T(s.en,s.pt);
    const gameLink = () => window.UkeProfile?.kid ? `<button class="g-link" data-v2-act="resume-games">${T('Mini-games','Mini-jogos')} ↗</button>` : '';
    const name = c => c===green ? T('F9 · Fá com nona (1 finger)','F9 · Fá com nona (1 dedo)') :
      c===yellow ? T('C7 · Dó com sétima (1 finger)','C7 · Dó com sétima (1 dedo)') : T('Open strings','Cordas soltas');
    const code = c => c===green ? 'F9' : c===yellow ? 'C7' : T('Open','Soltas');
    const btn = (act,text,cls='g-link',extra='') => `<button type="button" class="${cls}" data-goal-act="garden" data-g="${act}" ${extra}>${text}</button>`;
    let currentGoal, index=-1, phase=0, mode='', gen=0, timer, reward, feedback='', slow=false, warm=false;
    let technique=0, minute=false;
    const home=()=>warm && minute && phase===1;
    const demo=()=>index===0 && !warm && !excerpt && phase===0;
    const alternate=()=>index===0 && !warm && !excerpt && phase<2 && technique===2;
    const techniques=()=>[T('Thumb','Polegar'),T('Steady','Firme'),T('Down / up','Desce / sobe')];
    let part=0, parts=[null,null];
    let excerpt=false, performanceTrack=null, audioMode='both', showLyrics=false;
    const effectiveMode=()=>song.hasVoice ? audioMode : (audioMode==='backing' ? 'backing' : 'melody');
    const audioLabel=()=>{
      const m=effectiveMode();
      if(m==='both') return T('♪ Voice + Melody','♪ Voz + Melodia');
      if(m==='melody') return song.hasVoice ? T('♪ Melody only','♪ Só melodia') : T('♪ Melody on','♪ Com melodia');
      return song.hasVoice ? T('♪ Ukulele only','♪ Só ukulele') : T('♪ Melody off','♪ Sem melodia');
    };
    const singing=()=>index>=4 || excerpt;
    const bounds=()=>excerpt ? song.excerpts[index] :
      index===4 ? song.sections.slice(part,part+2) : [0,song.end];
    function events() {
      if(demo() && technique===0) return [...UKE.OPEN.map((_,i)=>({note:[i,0],shape:open})),{chord:open,roll:true}];
      if(alternate()) return strums(open,song.meter===3?6:8).map((e,i)=>({...e,up:i%2===1}));
      if(warm) return [0,1,2,3].map(i=>({note:[i,0],shape:open}));
      if(!singing()) {
        if(index===0 && song.meter===3) return strums(open,6);
        return steps[index].events;
      }
      const [from,to]=bounds();
      return song.attacks.filter(e=>e.tick>=from && e.tick<to);
    }
    function stop() {
      ++gen;
      clearTimeout(timer);
      performanceTrack?.stop(); performanceTrack=null;
      if (mode==='mic') Mic.stop();
      mode=''; feedback='';
    }
    function start(i) {
      stop(); technique=0; minute=false; index=i; reward=null; phase=0; part=0; warm=false; parts=song.sections.slice(1).map(()=>null); excerpt=false;
      showLyrics=i===5;
    }
    function map(g, plan=false) {
      song=course(g);
      const done = steps.map(s => (g.mastery[s.id]||0)>=2);
      const next = done.findIndex((v,i)=>!v && !g.skipped?.[steps[i].id]);
      const finished=done.every(Boolean), aim=finished ? 5 : next<0 ? done.indexOf(false) : next;
      const badges=steps.map((s,i)=>{
        if(!done[i]) return g.skipped?.[s.id] ? T('Skipped','Pulada') : '';
        const record=g.history?.findLast(h=>h.id===s.id && h.result==='easy');
        if(!record?.garden) {
          if(record?.evidence==='mic') return T('Prior mic','Mic ant.');
          if(record?.evidence==='self') return T('Prior self','Manual ant.');
          return T('Prior','Anterior');
        }
        if(record.parts && new Set(record.parts).size>1) return T('Mixed','Mista');
        return record.evidence==='mic' ? 'Mic' : T('Self','Manual');
      });
      const count = done.filter(Boolean).length;
      const earned = state().v2?.stickersEarned || 0;
      const result = !plan && reward;
      const labels = [T('Strum','Batida'),'F9','C7',T('Switch','Troca'),T('Phrases','Frases'),T('Finale','Final')];
      const route = paths.map(({cls,points,d})=>`<div class="route ${cls}">
        <svg class="g-trail" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="${d}" vector-effect="non-scaling-stroke"/><path d="${d}" vector-effect="non-scaling-stroke"/>
        </svg>
        ${points.map(([x,y],i)=>{
          const s=steps[i], here=i===aim;
          const status=done[i]?T('Completed','Concluída'):here?T('Next','Próxima'):T('Lesson','Aula');
          return btn('open',`<b>${done[i]?'✓':i+1}</b><span>${labels[i]}</span>${badges[i]?`<em>${badges[i]}</em>`:''}`,
            `g-stop ${done[i]?'passed':''} ${here?'here':''}`,
            `data-i="${i}" style="left:${x}%;top:${y}%" aria-label="${status} · ${title(s)}${badges[i]?' · '+badges[i]:''}" ${here?'aria-current="step"':''}`);
        }).join('')}
        <span class="g-guide" style="left:${points[aim][0]}%;top:${points[aim][1]}%;--from-x:${points[result?result.i:aim][0]}%;--from-y:${points[result?result.i:aim][1]}%">${guide()}</span>
      </div>`).join('');
      return `<section class="garden g-map ${plan?'g-in-plan':''}">
        <header><div><small>${T('Song garden','Jardim musical')} · ${count}/6</small>
          <h1>${song.title}</h1></div><div class="g-stars" aria-label="${T('Stars','Estrelas')}"><i>★</i> ${earned}</div></header>
        <div class="g-meadow" data-art="${song.art}" ${song.art==='garden'?'':`style="background-image:url(art/${song.art}.webp)"`}>${route}</div>
        <div class="g-invite"><div aria-live="polite">
          <small>${result ? `${result.star?'★ +1 · ':''}${result.mixed?T('Mic + self','Mic + manual'):result.mic?T('Heard on mic','Ouvido no microfone'):T('Self-reported','Autoavaliação')} · ${title(steps[result.i])}` :
            finished ? T('Six stops complete','Seis etapas completas') : count ? T('Up next','A seguir') : T('Play the chords while you sing','Toque os acordes enquanto canta')}</small>
          <h2>${finished ? T('You finished ','Você terminou ')+song.title+'!' : title(steps[aim])}</h2>
        </div>
        ${finished ? `<button class="g-main" data-goal-act="remove">${T('Choose another song','Escolher outra música')} →</button>` :
          btn('open', (count?T('Continue','Continuar'):T('Start playing','Começar'))+' →','g-main',`data-i="${aim}"`)}</div>
        <div class="g-links">${finished ? btn('open',T('Play again','Tocar de novo'),'g-link','data-i="5"')+btn('open',T('Practise changes','Treinar trocas'),'g-link','data-i="3"') : btn('warm',T('Warm up the strings','Aquecer as cordas'))}${gameLink()}${!finished && !plan?`<button class="g-link" data-goal-act="remove">${T('Songs','Cantigas')} ↗</button>`:''}</div>
      </section>`;
    }
    function hint() {
      if(singing()) {
        if(phase===2) return T('Ukulele only. Play each marked chord in order at your own pace.','Só o ukulele. Toque cada acorde marcado na ordem, no seu ritmo.');
        if(excerpt && index===0) return T('Sing the first line and tap along with the beat.','Cante o primeiro verso e marque o pulso com a mão.');
        return ({
          sapo:bounds()[0]!==0 ? T('Sing and strum on the marked syllables.','Cante e bata nas sílabas marcadas.') : T('Sing first. Strum F9 on the last “ru” and follow the chord cues.','Comece cantando. Bata o F9 no último “ru” e siga as trocas.'),
          'sapo-pe':T('Sing along and strum on the marked syllables — watch out for stinky feet!','Cante junto e bata nas sílabas marcadas — cuidado com o chulé!'),
          pombinha:T('Sway in three. Strum on the marked syllables.','Conte um, dois, três. Bata nas sílabas marcadas.'),
          marcha:T('March in twos. Keep the beat through the changes.','Marque um, dois. Mantenha o pulso nas trocas.'),
          samba:T('Sing the offbeats. Strum only on the marked syllables.','Cante os contratempos. Bata só nas sílabas marcadas.')
        })[song.id] || T('Sing with the butterfly. Strum on the marked syllables.','Cante com a borboleta. Bata nas sílabas marcadas.');
      }
      if(home()) return T('Rest your thumb by G. Play G, C, E, A on the clicks. Float back to G and repeat with a loose wrist.','Apoie o polegar junto à Sol. Toque Sol, Dó, Mi, Lá no pulso. Volte à Sol sem tocar, com o pulso solto.');
      if(warm) return T('From your face to the floor, pluck each open string once.','Do rosto ao chão, toque cada corda solta uma vez.');
      if(index===0) {
        if(phase===2) return T('Leave all strings open. Strum down across all four at your own pace.','Deixe as cordas soltas. Toque as quatro para baixo, no seu ritmo.');
        if(demo()) return [
          T('Use the soft part of your thumb. Play G, C, E, A separately, then join them in one slow sweep.','Com a polpa do polegar, toque Sol, Dó, Mi e Lá. Depois junte as quatro numa batida lenta.'),
          T('Brush down steadily with the soft side of your thumb just past the fretboard. Count 1, 2, 3, 4.','Deslize para baixo com a polpa do polegar logo após o braço. Conte 1, 2, 3, 4.'),
          T('Turn your wrist gently. Soft thumb down on each beat, light brush up on “and” across the lower strings.','Gire o pulso de leve. Desça com o polegar no tempo e suba de leve no “e” pelas cordas de baixo.')
        ][technique];
        if(alternate()) return T('Down on each number, up lightly on “and”. The mic check that follows uses downstrokes only.','Desça no número e suba de leve no “e”. No teste com microfone, só batidas para baixo.');
        const where=T('Downstrokes only. Lift back silently.','Só para baixo. Volte sem tocar.');
        return where+' '+(song.meter===3?T('Count ONE, two, three twice.','Conte UM, dois, três duas vezes.'):T('Count one, two, three, four.','Conte um, dois, três, quatro.'));
      }
      return [
        null,
        T('Hold E (Mi) at fret 1. Strum twice, pluck each string, then strum twice.','Segure Mi (E) na casa 1. Duas batidas, uma corda por vez e mais duas batidas.'),
        T('Move to A (Lá), fret 1. Two strums, four separate strings, two more strums.','Passe para Lá (A), casa 1. Duas batidas, quatro cordas separadas e mais duas batidas.'),
        T('Strum twice. Use two quiet beats to move your finger to the next sticker.','Toque duas vezes. Use dois tempos de silêncio para mudar de adesivo.'),
        T('Keep the pulse through each change. Play the opening, then the answer.','Mantenha o ritmo nas trocas. Toque o começo e depois a resposta.'),
        T('Sing along during practice. For your solo check, play just the ukulele through the ending.','Cante durante o treino. Na sua vez, toque só o ukulele até o final.')
      ][index];
    }
    const shape = e => e.chord || e.shape || e.to;
    function ribbon(seq, pos, hits=0) {
      // The middle pair of C7 strokes closes the first change and starts the return.
      const safePos=Math.max(0,pos);
      const changing=index===3 && !excerpt;
      const section=singing()?song.sections.findLast(n=>n<=seq[safePos].tick):0;
      const first=singing()?seq.findIndex(e=>e.tick>=section):0;
      const start=changing ? (safePos>=6 ? 4 : 0) : first+8*Math.floor((safePos-first)/8);
      const end=song.sections.find(n=>n>section);
      const row=seq.slice(start,start+(changing?6:8)).filter(e=>!singing() || e.tick<end);
      return row.map((e,j)=>{
        const i=start+j, n=e.note?.[0];
        const pitch=e.note && UKE.OPEN[n]+e.note[1];
        const label=alternate()?(e.up?T('and','e'):String(i/2+1)):e.roll?T('Join','Junte'):e.rest ? (seq[i-1]?.rest ? code(e.to) : T('Move','Troca')) : e.note ? T(UKE.noteShort(pitch,true),UKE.notePt(pitch,true)) : code(e.chord);
        return `<span class="g-beat ${e.rest?'rest':shape(e)} ${i===pos?'now':''} ${i<hits?'hit':''}"><b>${i<hits&&!e.rest?'✓':e.rest?'·':e.note?'●':e.up?'↑':'↓'}</b>${label}</span>`;
      }).join('');
    }
    const phases = () => [T('Watch','Veja'),T('Play along','Toque junto'),T('Your turn','Sua vez')];
    const bpm = () => home() ? 60 : singing() ? song.tempo[slow?0:1] : slow ? 52 : 68;
    function cue(e) {
      if(e.note && (demo() || home())) return T('Thumb · ','Polegar · ')+UKE.noteName(UKE.OPEN[e.note[0]],true);
      if(e.up) return T('Up · light brush','Suba · toque leve');
      if(e.roll) return T('One slow sweep','Uma batida lenta');
      if(alternate()) return T('Down · thumb','Desça · polegar');
      if(e.rest) return T('Move to ','Mude para ')+code(e.to);
      if(e.note) {
        const s=e.note[0];
        const string=T('Pluck the '+UKE.STR[s]+' string','Toque a corda '+UKE.notePt(UKE.OPEN[s]));
        const pitch=UKE.OPEN[s]+e.note[1];
        return string+' → '+T(UKE.noteName(pitch,true),UKE.notePt(pitch,true)+' ('+UKE.noteShort(pitch,true)+')');
      }
      return T('Strum all four','Toque as quatro');
    }
    function words(tick) {
      const line=song.lines.findLastIndex(l=>l.ticks[0]<=tick);
      const [from,to]=bounds();
      const fullSheet=showLyrics && phase<2 && !excerpt;
      const rows=song.lines.filter(l=>l.ticks[0]>=from && l.ticks[0]<to);
      const pos=rows.indexOf(song.lines[line]);
      // Keep each phrase in place through the last strum, including on mic.
      const start=fullSheet ? pos : Math.max(0,Math.min(pos,rows.length-4));
      return rows.slice(start,start+(fullSheet?1:4)).map(l=>{
        const active=l===song.lines[line];
        const current=active ? l.ticks.findLastIndex(n=>n<=tick) : -1;
        const lyric=l.syllables.map((s,i)=>{
          const chord=song.attacks.find(e=>e.tick===l.ticks[i])?.chord;
          const label=chord ? ` data-hit="${code(chord)}"` : '';
          return `<span class="${i===current?'singing':''} ${chord||''}"${label}>${i===current && !chord?guide():''}${s.trim()}</span>${s.endsWith(' ')?' ':''}`;
        }).join('');
        const state=active?'g-line':l.ticks[0]<tick?'g-past':'g-ahead';
        return `<div class="g-phrase ${state} ${l.syllables.join('').length>19?'long':''}">${lyric}</div>`;
      }).join('');
    }
    function lyricSheet() {
      const [from,to]=bounds();
      return `<div class="g-lyrics" lang="pt-BR">${song.lines.map((l,i)=>{
        if(l.ticks[0]<from || l.ticks[0]>=to) return '';
        const hits=song.attacks.filter(e=>l.ticks.includes(e.tick));
        const badges=hits.map((e,j)=>j && hits[j-1].chord===e.chord?'':`<b class="${e.chord}">${code(e.chord)} ${'↓'.repeat(hits.filter(h=>h.chord===e.chord).length)}</b>`).join('');
        return `<div data-line="${i}" class="${l.ticks[0]===from?'current':''}"><span>${l.syllables.join('')}</span>${badges}</div>`;
      }).join('')}</div>`;
    }
    function follow(tick) {
      const el=document.querySelector('.g-words');
      if(!el) return;
      el.innerHTML=words(tick);
      const line=song.lines.findLastIndex(l=>l.ticks[0]<=tick);
      const sheet=document.querySelector('.g-lyrics');
      if(sheet && !sheet.querySelector(`[data-line="${line}"].current`)) {
        sheet.querySelector('.current')?.classList.remove('current');
        const row=sheet.querySelector(`[data-line="${line}"]`);
        if(row) {row.classList.add('current');sheet.scrollTop=row.offsetTop-sheet.clientHeight/2+row.offsetHeight/2;}
      }
    }
    function handDialog() {
      if(index===2) {
        return `<dialog class="hand-dlg" aria-label="${T('Holding C7 with one finger','Segurando C7 com um dedo')}">
          <h3>${T('Holding C7 · 1 finger (Yellow)','Segurando C7 · 1 dedo (Amarelo)')}</h3>
          <img src="art/hand-c7.webp" alt="${T('Player view looking down at the left hand holding C7: ONLY index finger pressed on the bottom A string at fret 1 on the yellow sticker, other three fingers lifted clear','Visão de cima da mão esquerda em C7: SÓ o indicador aperta a corda de baixo Lá (A), casa 1, no adesivo amarelo, com os outros três dedos levantados')}">
          <p>${T('Press ONLY finger 1 (index) on A (Lá), fret 1 (Yellow sticker). Keep the other 3 fingers lifted clear of the strings.','Aperte SÓ o dedo 1 (indicador) na corda Lá (A), casa 1 (adesivo Amarelo). Deixe os outros 3 dedos levantados, sem encostar nas cordas.')}</p>
          <button type="button" class="g-main" data-goal-act="garden" data-g="hand-close">${T('Got it','Entendi')}</button>
        </dialog>`;
      }
      if(index===3) {
        return `<dialog class="hand-dlg hand-dlg-wide" aria-label="${T('Switch between F9 and C7','Troque entre F9 e C7')}">
          <h3>${T('F9 ↔ C7 · 1 finger each','F9 ↔ C7 · 1 dedo em cada')}</h3>
          <div class="hand-dlg-pair">
            <figure><img src="art/hand-f9.webp" alt="${T('F9: only index finger on E string fret 1 green sticker','F9: só o indicador na corda Mi, casa 1, adesivo verde')}"><figcaption><b class="f9-tag">1 · ${T('Green · F9','Verde · F9')}</b> — ${T('E (Mi), fret 1','Mi (E), casa 1')}</figcaption></figure>
            <figure><img src="art/hand-c7.webp" alt="${T('C7: only index finger on A string fret 1 yellow sticker','C7: só o indicador na corda Lá, casa 1, adesivo amarelo')}"><figcaption><b class="c7-tag">2 · ${T('Yellow · C7','Amarelo · C7')}</b> — ${T('A (Lá), fret 1','Lá (A), casa 1')}</figcaption></figure>
          </div>
          <p>${T('Keep the same index finger curled and hop it one string between E (Green) and A (Yellow). Leave the other 3 fingers lifted.','Use o mesmo indicador curvado para pular uma corda entre Mi (Verde) e Lá (Amarelo). Deixe os outros 3 dedos levantados.')}</p>
          <button type="button" class="g-main" data-goal-act="garden" data-g="hand-close">${T('Got it','Entendi')}</button>
        </dialog>`;
      }
      return `<dialog class="hand-dlg" aria-label="${T('Holding F9 with one finger','Segurando F9 com um dedo')}">
        <h3>${T('Holding F9 · 1 finger (Green)','Segurando F9 · 1 dedo (Verde)')}</h3>
        <img src="art/hand-f9.webp" alt="${T('Player view looking down at the left hand holding F9: ONLY index finger pressed on the E string at fret 1 on the green sticker, other three fingers lifted clear','Visão de cima da mão esquerda em F9: SÓ o indicador aperta a corda Mi (E), casa 1, no adesivo verde, com os outros três dedos levantados')}">
        <p>${T('Press ONLY finger 1 (index) on E (Mi), fret 1 (Green sticker). Keep the other 3 fingers lifted clear of the strings.','Aperte SÓ o dedo 1 (indicador) na corda Mi (E), casa 1 (adesivo Verde). Deixe os outros 3 dedos levantados, sem encostar nas cordas.')}</p>
        <button type="button" class="g-main" data-goal-act="garden" data-g="hand-close">${T('Got it','Entendi')}</button>
      </dialog>`;
    }
    function lesson() {
      const seq=events(), first=seq[0];
      const action = mode ? T('Stop','Parar') : home() ? T('Start 1 min','Iniciar 1 min') : singing() && phase<2 ? (effectiveMode()==='both'?T('Sing together','Cantar junto'):effectiveMode()==='melody'?T('Play with melody','Tocar com melodia'):T('Play backing','Tocar base')) : [T('Watch once','Ver uma vez'),T('Play with me','Toque comigo'),T('Start microphone','Ligar microfone')][phase];
      return `<section class="garden g-lesson ${singing()?'g-karaoke':''}">
        <div class="g-tools">${btn('map','‹ '+T('Garden','Jardim'))}
          <small>${warm?T('Warm-up','Aquecimento'):T('Lesson','Aula')+' '+(index+1)+'/6'}</small>
          ${btn('speed',bpm()+' BPM','g-link',`aria-pressed="${slow}" ${mode||home()?'disabled':''}`)}</div>
        ${excerpt ? btn('excerpt',T('‹ Back to exercise','‹ Voltar ao exercício')) : `<div class="g-phases">${phases().map((p,i)=>btn('phase',`<b>${i+1}</b> ${p}`,'g-step',`data-i="${i}" aria-pressed="${phase===i}"`)).join('')}</div>`}
        <div class="g-intro"><h1>${singing() && index!==4 ? song.title : home() ? T('Back to G','Volte à Sol') : warm ? T('Meet the strings','Conheça as cordas') : title(steps[index])}</h1><p>${hint()}</p></div>
        <article class="g-board ${showLyrics && phase<2?'show-lyrics':''}">
          ${singing() ? `<div class="g-words" lang="pt-BR">${words(phase===2?first.tick:bounds()[0])}</div>` : ''}
          ${demo() ? `<div class="g-grip">${techniques().map((label,k)=>btn('grip',label,'g-step',`data-grip="${k}" aria-pressed="${k===technique}" ${mode?'disabled':''}`)).join('')}</div>` : ''}
          <div class="g-caption" ${demo()?'hidden':''}><strong>${name(shape(first))}</strong>
          ${index===4 ? btn('part',T('Part ','Parte ')+String.fromCharCode(65+part)+' ⇄','g-link',mode?'disabled':'') : `<small>${index===5?T('Full song','Música inteira'):T('Face to floor','Do rosto ao chão')}</small>`}</div>
          ${GardenNeck.render({chord:shape(first),pt:lang()==='pt',hand:home() || (index===0 && !warm && !excerpt),thumb:home() || (index===0 && !warm && !excerpt),alternate:alternate()})}
          ${index>=4 && phase<2 ? lyricSheet() : ''}
          <div class="g-ribbon">${ribbon(seq,mode==='play'?-1:0)}</div>
        </article>
        ${mode==='mic'?'<div class="g-progress" aria-hidden="true"><i></i></div>':''}
        <div class="g-controls"><div class="g-status" role="status">${feedback || (mode==='mic'?T('Listening…','Ouvindo…'):singing() && phase<2 ? song.meter+'/4 · '+(first.tick===bounds()[0]?T('Start together','Comecem juntos'):T('Sing first','Cante primeiro')) : cue(first))}</div>
          ${singing() && phase<2 ? btn('voice',audioLabel(),'g-voice',`aria-pressed="${effectiveMode()!=='backing'}" data-audio-mode="${effectiveMode()}"`) : ''}
          ${index>=4 && phase<2 ? btn('lyrics',showLyrics?T('Neck','Braço'):T('Lyrics','Letra'),'g-link',`aria-pressed="${showLyrics}"`) : ''}
          ${warm && !mode && phase<2 ? btn('minute',home()?T('Short practice','Treino curto'):T('1 min · Back to G','1 min · Volte à Sol')):''}
          ${!mode && index===0 && phase===1 && !warm && !excerpt ? btn('pattern',alternate()?T('Down only','Só para baixo'):T('Down / up','Desce / sobe')):''}
          ${!mode && (index===1 || index===2 || index===3) && !warm ? btn('hand-guide','🤚 '+T('Hand view','Ver mão')) : ''}
          ${!mode && !singing() && !warm ? btn('excerpt',T('♪ In the song','♪ Na música')):''}
        </div>
        ${handDialog()}
        <div class="g-actions">
          ${btn(mode?'stop':phase===2?'listen':'play',UI.icon(mode?'stop':phase===2?'mic':'play')+' '+action,'g-main')}
          ${!mode && phase!==2 && !excerpt ? btn('next',phases()[phase+1]+' →') : ''}
          ${!mode && phase===2 ? btn('self',T('I practised without a mic','Treinei sem microfone')) : ''}
        </div>
      </section>`;
    }
    function view(g) {
      if(currentGoal!==g){currentGoal=g;song=course(g);start(-1);}
      return index<0 ? map(g) : lesson();
    }
    function complete(g,mic) {
      stop();
      if(warm) {start(-1);render();return;}
      if(index===4) {
        parts[part] = mic ? 'mic' : 'self';
        if(parts.includes(null)) {
          part=parts.indexOf(null); phase=0;
          feedback=T('Next · Part ','A seguir · Parte ')+String.fromCharCode(65+part)+' · '+(part+1)+'/'+parts.length;
          render(); return;
        }
        mic=parts.every(e=>e==='mic');
      }
      const s=steps[index], star=!(g.mastery[s.id]>=2);
      const evidence=mic?'mic':'self';
      g.mastery[s.id]=2;
      if(g.skipped) delete g.skipped[s.id];
      g.history.push({date:today(),id:s.id,title:s.en,result:'easy',evidence,garden:true,...(index===4 ? {parts:[...parts]} : {})});
      const v=state().v2 ||= {mastery:{},history:[],hunterBest:0};
      if(star) v.stickersEarned=(v.stickersEarned||0)+1;
      reward={i:index,mic,star,mixed:index===4 && new Set(parts).size>1};index=-1;
      save(); window.UkeLog?.log('checkin',{song:g.title,step:s.id,result:'easy',evidence});
      render(); chime?.(); if(star) UI.confetti();
    }

    function paint(seq,i,hits,play) {
      const root=document.querySelector('.g-lesson'), e=seq[i];
      if(!root || !e) return;
      root.querySelector('.g-caption strong').textContent=name(shape(e));
      GardenNeck.hold(root,shape(e));
      if(mode==='mic') root.querySelectorAll('.gn-line').forEach(line=>{
        line.classList.toggle('gn-target', !e.note || Number(line.dataset.string)===e.note[0]);
      });
      if(home() || (demo() && technique===0)) root.querySelectorAll('.gn-line').forEach(line=>{
        line.classList.toggle('gn-target',!!e.note && Number(line.dataset.string)===e.note[0]);
      });
      if(play && !e.rest && !e.roll) GardenNeck.pulse(root,e.note?.[0]??null,e.up);
      root.querySelector('.g-ribbon').innerHTML=ribbon(seq,i,hits);
      if(singing() && !play) follow(e.tick);
      const n=seq.slice(0,i+1).filter(x=>!x.rest).length;
      if(mode==='mic' && index===0 && !warm) status(hits+'/'+seq.length+' · '+T('Strum down','Toque para baixo'));
      else status(cue(e)+' · '+n+'/'+seq.filter(x=>!x.rest).length);
    }
    function status(text) {
      const el=document.querySelector('.g-status'); if(el) el.textContent=text;
    }
    async function sing(ctx,token,seq) {
      const [from,to]=bounds(), tempo=bpm();
      status(T('Getting ready…','Preparando…'));
      try {
        const [buffer]=await Promise.all([song.vocal(ctx,tempo),Snd.load()]);
        if(token!==gen) return;
        let played=-1;
        performanceTrack=song.perform({ctx,buffer,bpm:tempo,from,to,audioMode:effectiveMode(),clicks:phase===1 || excerpt,
          onTick(tick) {
            if(token!==gen) return;
            if(tick<from) {
              if(played!==-2) {played=-2; const r=document.querySelector('.g-ribbon'); if(r) r.innerHTML=ribbon(seq,-1,0);}
              status(T('Get ready','Prepare-se')+' · '+Math.min(song.meter===3?3:4,Math.ceil((from-tick)/2)));return;
            }
            follow(tick);
            const i=seq.findLastIndex(e=>e.tick<=tick);
            if(i<0) {
              if(played!==-2) {played=-2; const r=document.querySelector('.g-ribbon'); if(r) r.innerHTML=ribbon(seq,-1,0);}
            } else if(i!==played) {played=i;paint(seq,i,i,true);}
            const next=seq[i+1];
            if(i>=0 && tick-seq[i].tick<1) status('↓ '+code(seq[i].chord)+' · '+(i+1)+'/'+seq.length);
            else if(next) status(T('Next','A seguir')+' · '+code(next.chord)+' ↓');
            else status(T('Let it ring','Deixe soar'));
          },
          onEnd() {
            if(token!==gen) return;
            performanceTrack=null; mode='';
            if(!excerpt) phase=Math.min(2,phase+1);
            render();
          }
        });
      } catch {
        if(token!==gen) return;
        stop(); feedback=T('Audio unavailable. Reload and try again.','Áudio indisponível. Recarregue e tente de novo.');render();
      }
    }
    async function play() {
      stop();
      const token=gen, seq=events(), beat=60/bpm();
      mode='play'; render();
      const ctx=Snd.ensure();
      if(ctx.state && ctx.state!=='running' && typeof ctx.resume==='function') {
        try { await ctx.resume(); } catch {}
      }
      if(token!==gen) return;
      if(singing()) return sing(ctx,token,seq);
      await Snd.load(); if(token!==gen) return;
      const count=song.meter===3 && !warm && index===0 ? 3 : 4;
      // Four count-in beats + fourteen four-note rounds at 60 BPM.
      const rounds=home()?14:1;
      const alternating=alternate();
      const timeOf=n=>origin+(count+n*(alternating && n>=0 ? .5 : 1))*beat;
      let i=-count;
      const origin=ctx.currentTime+0.12;
      function tick() {
        if(token!==gen) return;
        const at=timeOf(i);
        const pos=i<0 ? i : i%seq.length, e=seq[pos];
        if(i>=seq.length*rounds) {
          timer=setTimeout(()=>{
            if(token!==gen) return;
            mode='';
            if(demo() && technique<2) technique++;
            else phase=Math.min(2,phase+1);
            render();
          },Math.max(0,(at-ctx.currentTime)*1000));
          return;
        }
        if(i<0 || (alternating ? i%2===0 : phase===1)) Snd.click(at,i===0 || i===-count || (!alternating && i%count===0));
        if(e?.note) Snd.pluck(UKE.OPEN[e.note[0]]+e.note[1],at,0.32,beat);
        if(e?.roll) UKE.OPEN.forEach((m,j)=>{
          setTimeout(()=>{
            if(token===gen && mode==='play') {
              Snd.pluck(m,ctx.currentTime,.24,beat);
              GardenNeck.pulse(document.querySelector('.g-lesson'),j);
            }
          },Math.max(0,(at+j*beat/7-ctx.currentTime)*1000));
        });
        else if(e?.chord) Snd.strum(UKE.CHORDS[e.chord].midi,at,e.up?'U':'D',i%count===0?0.25:0.2);
        timer=setTimeout(()=>{
          if(token!==gen) return;
          if(i<0) {
            const r=document.querySelector('.g-ribbon');
            if(r) r.innerHTML=ribbon(seq,-1,0);
            status(T('Get ready','Prepare-se')+' · '+(-i));
          } else {
            paint(seq,pos,pos,true);
            if(home()) {
              const label=pos===3?T('A → back to G','Lá → volte à Sol'):T(UKE.STR[pos],UKE.notePt(UKE.OPEN[pos]));
              status(label+' · '+(56-i)+' s');
            }
          }
          i++;
          timer=setTimeout(tick,Math.max(0,(timeOf(i)-ctx.currentTime)*1000-45));
        },Math.max(0,(at-ctx.currentTime)*1000));
      }
      tick();
    }
    async function listen(g) {
      stop(); mode='mic'; render();
      const token=gen, seq=events(), targets=seq.filter(e=>!e.rest);
      const check=makeCheck({k:'journey',events:targets,even:false});
      let count=0, rejected=0, ready=false;
      status(T('Waiting for microphone…','Aguardando o microfone…'));
      try {
        await Mic.start(frame=>{
          if(token!==gen || mode!=='mic') return;
          const meter=document.querySelector('.g-progress i');
          if(meter) meter.style.transform='scaleX('+Math.min(1,frame.rms*9)+')';
          if(!ready) return;
          check.feed(frame);
          if(check.done) {
            if(check.pass) complete(g,true);
            else {stop();feedback=T('Try again','Tente novamente');render();}
            return;
          }
          if(count!==check.i) {
            const root=document.querySelector('.g-lesson');
            GardenNeck.pulse(root,targets[count].note?.[0]??null);
            count=check.i;
            const pos=seq.indexOf(targets[count]);
            paint(seq,pos,pos,false);
            if(seq[pos-1]?.rest) status(T('Move to ','Mude para ')+code(shape(targets[count]))+T(' · strum when ready',' · toque quando quiser'));
            UI.buzz(12);
          } else if(rejected!==check.rejected) {
            rejected=check.rejected;
            const e=targets[count];
            status(T('Try again','Tente novamente')+' · '+cue(e)+' · '+code(shape(e)));
          }
        },false);
        if(token!==gen) return;
        ready=true;
        paint(seq,0,0,false);
      } catch {
        if(token!==gen) return;
        stop();feedback=T('Allow microphone access or practise without it.','Permita o microfone ou treine sem ele.');render();
      }
    }
    function action(b,g) {
      const a=b.dataset.g, i=Number(b.dataset.i);
      if(a==='open'||a==='warm') {
        currentGoal=g; song=course(g); start(a==='warm'?0:i); warm=a==='warm';
        goTab('song');return;
      }
      if(a==='map') start(-1);
      if(a==='excerpt') {stop();excerpt=!excerpt;phase=0;}
      if(a==='lyrics') {
        showLyrics=document.querySelector('.g-board').classList.toggle('show-lyrics');
        const row=document.querySelector('.g-lyrics .current');
        if(showLyrics && row) row.parentElement.scrollTop=row.offsetTop-(row.parentElement.clientHeight-row.offsetHeight)/2;
        b.setAttribute('aria-pressed',String(showLyrics));
        b.textContent=showLyrics?T('Neck','Braço'):T('Lyrics','Letra');
        return;
      }
      if(a==='hand-guide') {
        const dlg=document.querySelector('.hand-dlg');
        if(dlg && typeof dlg.showModal==='function') dlg.showModal();
        return;
      }
      if(a==='hand-close') {
        const dlg=document.querySelector('.hand-dlg');
        if(dlg && dlg.open) dlg.close();
        return;
      }
      if(a==='voice') {
        const order=song.hasVoice ? ['both','melody','backing'] : ['melody','backing'];
        const cur=effectiveMode();
        audioMode=order[(order.indexOf(cur)+1)%order.length];
        const next=effectiveMode();
        performanceTrack?.setAudioMode?.(next);
        b.setAttribute('aria-pressed',String(next!=='backing'));
        b.dataset.audioMode=next;
        b.textContent=audioLabel();
        return;
      }
      if(a==='minute'){stop();minute=!minute;phase=1;}
      if(a==='pattern') technique=alternate()?1:2;
      if(a==='grip' && !mode) technique=Number(b.dataset.grip);
      if(a==='phase'){stop();phase=i;if(phase===0)technique=0;}
      if(a==='next'){stop();phase=Math.min(phase+1,2);}
      if(a==='speed') slow=!slow;
      if(a==='part') {stop();part=(part+1)%parts.length;phase=0;}
      if(a==='stop') {stop(); if(phase<2 && !excerpt && !demo() && !home())phase++;}
      if(a==='play') return play();
      if(a==='listen') return listen(g);
      if(a==='self') return complete(g,false);
      render();
    }
    return {view,stop,action,map};
  }
  window.Garden={steps,matches,course,create};
})();
