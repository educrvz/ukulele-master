/* The page behind tools/family-desk.cjs: turns database rows into one summary per family, a message to send, and HTML.
   No database, no network and no real people here, so it can be tested and shown with made-up data. */
const DAY = 864e5;
const QUIET_DAYS = 5;    // no sign of use for this long = quiet
const PROBLEM_DAYS = 7;  // an error or a thumbs-down keeps a family on top for this long
const STRIP_DAYS = 14;
const TZ = 'America/Sao_Paulo';
/* Every family's card was opened by our own checks up to 24 Dec 2026, so sign-ins before Christmas prove nothing. */
const REAL_SINCE = Date.parse('2026-12-25T00:00:00-03:00');
const OPERATOR = 'edu', SANDBOX = 'test';
const RANK = ['problem', 'quiet', 'entered', 'notin', 'active'];

const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ms = (x) => (x == null ? 0 : new Date(x).getTime() || 0);
const dayOf = (x) => new Date(x).toLocaleDateString('en-CA', { timeZone: TZ });
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const serious = (p) => p.type === 'feedback' || (p.type === 'error' && p.kind !== 'resource');

function deviceName(ua, en) {
  const s = String(ua || '');
  if (/iPhone/.test(s)) return 'iPhone';
  if (/iPad/.test(s)) return 'iPad';
  if (/Linux; (A|U)/.test(s) || /Android/.test(s)) return 'Android';
  if (/Macintosh/.test(s)) return 'Mac';
  if (/Windows/.test(s)) return 'Windows';
  return en ? 'other device' : 'outro aparelho';
}

/* data: { learners, logins, notes, opens, problems, eventsOn } as read by tools/family-desk.cjs. */
function summarize(data, now = Date.now()) {
  const today = dayOf(now);
  const opens = new Map((data.opens || []).map((o) => [o.family_id + '/' + o.learner_id, o]));
  const names = new Map(data.learners.map((l) => [l.family_id + '/' + l.id, l.name]));
  const issues = [
    ...(data.problems || []).map((p) => ({ ...p, type: p.event, at: ms(p.happened_at), text: p.detail || p.song || '' })),
    ...(data.notes || []).filter((n) => n.mood === 'down').map((n) => ({ ...n, type: 'feedback', at: ms(n.created_at), text: n.note || '', voice: n.voice })),
  ].filter((p) => p.at <= now + DAY).map((p) => ({ ...p, who: names.get(p.family_id + '/' + p.learner_id) || p.learner_name || '' }));

  const grouped = Map.groupBy(data.learners, (l) => l.family_id);
  const families = [...grouped].map(([id, rows]) => {
    const people = rows.map((l) => {
      const days = [...new Set((Array.isArray(l.days) ? l.days : []).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d) && d <= today))].sort();
      const open = opens.get(id + '/' + l.id);
      const seen = [days.at(-1), open && dayOf(open.last_at), l.opened && dayOf(l.updated_at)].filter((d) => d && d <= today).sort();
      return {
        id: l.id, name: l.name, song: l.song || '', days, checkins: Number(l.checkins) || 0, stars: Number(l.stars) || 0,
        lastPractice: days.at(-1) || '', lastUse: seen.at(-1) || '',
      };
    });
    const logins = (data.logins || []).filter((s) => s.family_id === id)
      .map((s) => ({ device: s.device, first: ms(s.first_at), last: ms(s.last_at), joins: Number(s.joins) || 1 }));
    const problems = groupIssues(issues.filter((p) => p.family_id === id));
    const lastUse = people.map((p) => p.lastUse).filter(Boolean).sort().at(-1) || '';
    const practised = people.filter((p) => p.checkins || p.stars);
    const entered = logins.some((s) => s.last >= REAL_SINCE);
    const fresh = problems.filter((p) => serious(p) && now - p.at < PROBLEM_DAYS * DAY);
    const idle = lastUse ? daysBetween(lastUse, today) : null;
    const status = fresh.length ? 'problem'
      : !lastUse ? (entered ? 'entered' : 'notin')
        : idle >= QUIET_DAYS ? 'quiet'
          : practised.length ? 'active' : 'entered';
    return { id, name: rows[0].family, people, practised, logins, problems, fresh, lastUse, idle, entered, status };
  }).sort((a, b) => RANK.indexOf(a.status) - RANK.indexOf(b.status) || a.name.localeCompare(b.name));
  return {
    now, today, eventsOn: Boolean(data.eventsOn), notes: data.notes || [],
    families: families.filter((f) => f.id !== SANDBOX),
    sandbox: families.find((f) => f.id === SANDBOX) || null,
    // Errors from phones that never signed in to a family, e.g. Edu's own Mac app.
    loose: groupIssues(issues.filter((p) => p.type !== 'feedback' && !grouped.has(p.family_id))),
  };
}

/* The same error ten times is one line with a count. */
function groupIssues(list) {
  const out = new Map();
  for (const p of [...list].sort((a, b) => b.at - a.at)) {
    const key = p.type === 'feedback' ? p.id : [p.type, p.who, p.text].join('|');
    if (out.has(key)) out.get(key).count++; else out.set(key, { ...p, count: 1 });
  }
  return [...out.values()];
}

/* ---- Messages, always in Portuguese, for Edu to read, change and send himself ---- */
const joinNames = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a.at(-1));
function whenPt(at, now) {
  const d = daysBetween(dayOf(at), dayOf(now));
  return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : 'no dia ' + new Date(at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: TZ });
}
function messages(fam, now = Date.now()) {
  const played = joinNames(fam.practised.map((p) => p.name));
  const checkin = fam.status === 'quiet'
    ? 'Oi! Tudo bem? Como está indo o ukulele por aí? Se alguma coisa no app atrapalhou ou ficou chata, me conta que eu vejo.'
    : played
      ? `Oi! Tudo bem? Vi que já teve treino de ukulele por aí (${played}). Que legal! Como está sendo? Se tiver alguma coisa no app que confunde ou atrapalha, me conta.`
      : 'Oi! Tudo bem? Deu para abrir o app do ukulele? É só usar o QR code ou o link do cartão. Se travou em alguma parte, me manda um print que eu te ajudo.';
  const p = fam.fresh[0];
  const problem = !p
    ? 'Oi! Tudo bem? Teve algum problema com o app do ukulele? Se tiver acontecido alguma coisa estranha, me manda um print da tela que eu vejo.'
    : p.type === 'feedback'
      ? `Oi! Tudo bem? Recebi a mensagem que veio pelo app do ukulele ${whenPt(p.at, now)}${p.who ? ` (perfil: ${p.who})` : ''}. Obrigado por avisar! Me conta um pouco mais do que aconteceu?`
      : `Oi! Tudo bem? Vi aqui que o app do ukulele deu um erro ${whenPt(p.at, now)}${p.who ? ` (perfil: ${p.who})` : ''}. Ainda está acontecendo? Se puder, me manda um print da tela que eu vejo.`;
  const update = 'Oi! Tudo bem? Saiu uma atualização do app do ukulele. É só abrir uma vez com internet que ele se atualiza sozinho, não precisa instalar nada de novo.';
  return { suggested: fam.status === 'problem' ? 'problem' : 'checkin', checkin, problem, update };
}

/* ---- HTML ---- */
function render(m, { en = false, demo = false, icon = '' } = {}) {
  const T = (a, b) => (en ? a : b);
  const loc = en ? 'en-GB' : 'pt-BR';
  const stamp = (x) => new Date(x).toLocaleString(loc, { dateStyle: 'short', timeStyle: 'short', timeZone: TZ });
  const ago = (d) => {
    const n = daysBetween(d, m.today);
    return n <= 0 ? T('today', 'hoje') : n === 1 ? T('yesterday', 'ontem') : T(`${n} days ago`, `há ${n} dias`);
  };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const STATUS = {
    problem: ['⚑', T('Had a problem', 'Teve problema')],
    quiet: ['◷', T('Gone quiet', 'Parou de usar')],
    entered: ['→', T('Opened, no practice yet', 'Entrou, ainda sem treino')],
    notin: ['○', T('No sign of use yet', 'Ainda sem sinal de uso')],
    active: ['✓', T('Using it', 'Usando')],
  };
  const issueLabel = (p) => ({
    feedback: T('Message with 👎', 'Mensagem com 👎'),
    error: p.kind === 'resource' ? T('File did not load', 'Arquivo não carregou') : T('App error', 'Erro no app'),
    'song-lookup-failed': T('Song chords not found', 'Não achou os acordes da música'),
    'song-search-failed': T('Song search failed', 'A busca de música falhou'),
  }[p.type] || p.type);
  const issue = (p) => `<li>${serious(p) ? '⚑' : '·'} <b>${esc(issueLabel(p))}</b>${p.count > 1 ? ` ${p.count}×` : ''} · ${esc(p.who || '—')} · ${stamp(p.at)}${p.text ? `<q>${esc(p.text)}</q>` : ''}${p.voice ? `<audio controls preload="none" src="voice/${encodeURIComponent(p.id)}"></audio>` : ''}</li>`;
  const strip = (p) => Array.from({ length: STRIP_DAYS }, (_, i) => {
    const d = dayOf(Date.parse(m.today + 'T12:00:00-03:00') - (STRIP_DAYS - 1 - i) * DAY), on = p.days.includes(d);
    return `<i${on ? ' class=on' : ''} title="${new Date(d + 'T12:00:00-03:00').toLocaleDateString(loc, { day: '2-digit', month: '2-digit', timeZone: TZ })}: ${on ? T('practised', 'treinou') : T('no practice', 'sem treino')}"></i>`;
  }).join('');
  const recent = (p) => p.days.filter((d) => daysBetween(d, m.today) < STRIP_DAYS).length;
  const person = (p) => `<tr><th scope=row>${esc(p.name)}<small>${esc(p.song || '—')}</small></th>
    <td>${p.lastUse ? ago(p.lastUse) : `<span class=dim>${T('not yet', 'ainda não')}</span>`}</td>
    <td><span class=strip aria-hidden=true>${strip(p)}</span><small>${plural(recent(p), T('day', 'dia'), T('days', 'dias'))} ${T('of 14', 'de 14')}</small></td>
    <td>${plural(p.checkins, T('exercise', 'exercício'), T('exercises', 'exercícios'))} · ⭐ ${p.stars}</td></tr>`;
  const reason = (f) => {
    const before = f.logins.filter((s) => s.last < REAL_SINCE).reduce((n, s) => n + s.joins, 0);
    const tests = before ? ' ' + T(`${plural(before, 'sign-in', 'sign-ins')} before Christmas may be our own tests.`, `${plural(before, 'entrada', 'entradas')} antes do Natal pode ser teste nosso.`) : '';
    return {
      problem: () => `${plural(f.fresh.length, T('problem', 'problema'), T('problems', 'problemas'))} ${T('in the last 7 days', 'nos últimos 7 dias')}. ${f.lastUse ? T('Last use', 'Último uso') + ': ' + ago(f.lastUse) + '.' : ''}`,
      quiet: () => `${T('Last use', 'Último uso')}: ${ago(f.lastUse)}.`,
      entered: () => T('They got in, but no exercise was saved.', 'Entraram, mas nenhum exercício foi salvo.') + (f.lastUse ? ` ${T('Last use', 'Último uso')}: ${ago(f.lastUse)}.` : ''),
      notin: () => T('Nobody has signed in since Christmas.', 'Ninguém entrou desde o Natal.') + tests,
      active: () => `${T('Last use', 'Último uso')}: ${ago(f.lastUse)}. ${T('Practised', 'Treinaram')}: ${esc(joinNames(f.practised.map((p) => p.name)))}.`,
    }[f.status]();
  };
  const compose = (f) => {
    const msg = messages(f, m.now);
    const kinds = [['checkin', T('Check in', 'Dar um oi')], ['problem', T('Ask about a problem', 'Perguntar do problema')], ['update', T('Tell them about an update', 'Avisar de atualização')]];
    return `<div class=msgs>${kinds.sort(([a]) => (a === msg.suggested ? -1 : 1)).map(([k, label]) => `<details${k === msg.suggested ? ' open' : ''}><summary>${label}${k === msg.suggested ? ` <span class=dim>· ${T('suggested', 'sugerida')}</span>` : ''}</summary>
      <form action="https://wa.me/" method=get target=_blank rel=noopener><textarea name=text rows=4 lang=pt-BR aria-label="${label}">${esc(msg[k])}</textarea>
      <button>${T('Open in WhatsApp', 'Abrir no WhatsApp')}</button><small>${T('You pick who gets it there. Nothing is sent from here.', 'Lá você escolhe para quem vai. Daqui nada é enviado.')}</small></form></details>`).join('')}</div>`;
  };
  const logins = (f) => (f.logins.length
    ? f.logins.map((s) => `<li>${esc(deviceName(s.device, en))} · ${T('first', 'primeira entrada')} ${stamp(s.first)}${s.joins > 1 ? ` · ${T('last', 'última')} ${stamp(s.last)} · ${s.joins}×` : ''}</li>`).join('')
    : `<li>${T('None', 'Nenhuma')}</li>`);
  const family = (f) => `<article class="fam ${f.status}" id="family-${esc(f.id)}"><header><h2>${esc(f.name)}</h2><span class=pill>${STATUS[f.status][0]} ${STATUS[f.status][1]}</span></header>
    <p>${reason(f)}</p>
    ${f.problems.length ? `<ul class=issues>${f.problems.slice(0, 6).map(issue).join('')}</ul>${f.problems.length > 6 ? `<small>+ ${f.problems.length - 6}</small>` : ''}` : ''}
    <div class=scroll><table><thead><tr><th>${T('Who', 'Quem')}</th><th>${T('Last use', 'Último uso')}</th><th>${T('Practice days', 'Dias com treino')}</th><th>${T('In total', 'No total')}</th></tr></thead><tbody>${f.people.map(person).join('')}</tbody></table></div>
    <details><summary>${T('Phones and browsers that signed in', 'Celulares e navegadores que entraram')}</summary><ul>${logins(f)}</ul></details>
    ${f.id === OPERATOR ? '' : compose(f)}</article>`;

  const fams = m.families, everyone = fams.flatMap((f) => f.people);
  const troubled = fams.filter((f) => f.status === 'problem').length, quiet = fams.filter((f) => f.status === 'quiet').length;
  const usedThisWeek = fams.filter((f) => f.lastUse && f.idle < 7).length;
  const tiles = [
    [`${usedThisWeek} / ${fams.length}`, T('families used it in the last 7 days', 'famílias usaram nos últimos 7 dias')],
    [`${everyone.filter((p) => p.checkins || p.stars).length} / ${everyone.length}`, T('people with a saved practice', 'pessoas com treino salvo')],
    [troubled, troubled === 1 ? T('family with a problem', 'família com problema') : T('families with a problem', 'famílias com problema')],
    [quiet, quiet === 1 ? T(`family quiet for ${QUIET_DAYS} days or more`, `família parada há ${QUIET_DAYS} dias ou mais`) : T(`families quiet for ${QUIET_DAYS} days or more`, `famílias paradas há ${QUIET_DAYS} dias ou mais`)],
    [m.notes.length, m.notes.length === 1 ? T('message received', 'mensagem recebida') : T('messages received', 'mensagens recebidas')],
  ].map(([n, label]) => `<div class=tile><b>${esc(n)}</b><small>${label}</small></div>`).join('');
  const followups = fams.filter((f) => f.status === 'problem' || (f.id !== OPERATOR && f.status === 'quiet'));
  const recentNotes = m.notes.filter((n) => n.family_id !== SANDBOX && m.now - ms(n.created_at) < PROBLEM_DAYS * DAY);
  const actions = followups.map((f) => `<li><a href="#family-${esc(f.id)}">${f.status === 'problem' ? T('Review a problem', 'Ver problema') : T('Check in', 'Dar um oi')} · ${esc(f.name)}</a></li>`);
  if (m.loose.some((p) => serious(p) && m.now - p.at < PROBLEM_DAYS * DAY)) {
    actions.push(`<li><a href="#unassigned">${T('Review errors without a family', 'Ver erros sem família')}</a></li>`);
  }
  if (recentNotes.length) actions.push(`<li><a href="#messages">${T('Read recent feedback', 'Ler mensagens recentes')} (${recentNotes.length})</a></li>`);
  const notes = m.notes.map((n) => `<li>${n.mood === 'down' ? '👎' : '👍'} <b>${esc(n.learner_name || '—')}</b> · ${esc(n.screen)} · ${stamp(n.created_at)}${n.note || n.song ? `<q>${esc(n.note || n.song)}</q>` : ''}
    ${n.voice ? `<audio controls preload="none" src="voice/${encodeURIComponent(n.id)}"></audio>` : ''}</li>`).join('');
  return `<!doctype html><html lang="${en ? 'en' : 'pt-BR'}"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
    <title>Ukulele · ${T('Families', 'Famílias')}</title><style>
    :root{color-scheme:light dark;--bg:#faf8f1;--card:#fff;--ink:#123d38;--soft:#56706a;--line:#b8c7be;--signal:#a33c20;--on:#1f7a6c}
    @media(prefers-color-scheme:dark){:root{--bg:#122420;--card:#18302b;--ink:#e8f3ea;--soft:#a3bab1;--line:#43675d;--signal:#ffc495;--on:#6fd0bd}}
    *{box-sizing:border-box}body{background:var(--bg);color:var(--ink);max-width:1000px;padding:24px 4vw 60px;margin:auto;font:16px/1.5 system-ui;overflow-wrap:anywhere}
    .top{display:flex;align-items:center;justify-content:space-between;padding:8px 0 22px;gap:16px}
    .brand{display:flex;align-items:center;gap:14px}.brand svg{width:58px;height:58px;flex:none}
    .attention{border:1px solid var(--line);border-inline-start:5px solid var(--on);border-radius:10px;padding:14px 18px;background:var(--card)}
    .attention.has-actions{border-inline-start-color:var(--signal)}.attention p{margin:3px 0 0}
    .attention ul{margin-top:8px}.attention a{color:inherit;display:flex;align-items:center;min-height:44px;text-underline-offset:3px}.attention li{padding:0}
    :focus-visible,.fam:target{outline:2px solid var(--on);outline-offset:4px}
    a.btn{white-space:nowrap;flex:none}a.btn:hover,button:hover{background:var(--card)}
    h1,h2{font-family:Georgia,serif;font-weight:400;margin:0}h1{font-size:40px;letter-spacing:-.02em}h2{font-size:26px}
    a.btn,button{font:inherit;color:inherit;background:none;display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:1px solid;border-radius:24px;text-decoration:none;cursor:pointer}
    small{display:block;font-size:14px;color:var(--soft)}.dim,small{font-weight:400}.dim{color:var(--soft)}
    .tiles{display:flex;flex-wrap:wrap;gap:12px;margin:20px 0}.tile{flex:1 1 130px;border:1px solid var(--line);border-radius:14px;padding:14px;background:var(--card)}.tile b{font:400 32px Georgia,serif;display:block}
    .note{border-left:4px solid var(--signal);padding:4px 0 4px 14px;margin:20px 0}
    .fam{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px;margin:20px 0}.fam>header{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
    .fam p{margin:8px 0 12px}.pill{border:1px solid;border-radius:20px;padding:3px 12px;font-size:15px;font-weight:650}.problem .pill,.quiet .pill{color:var(--signal)}.active .pill{color:var(--on)}
    .scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;min-width:560px}th,td{text-align:left;vertical-align:top;padding:10px 12px 10px 0;border-top:1px solid var(--line)}thead th{border:0;font-size:14px;color:var(--soft);font-weight:400;padding-bottom:4px}
    .strip{display:inline-flex;gap:3px}.strip i{width:10px;height:18px;border-radius:3px;border:1px solid var(--line)}.strip i.on{background:var(--on);border-color:var(--on)}
    ul{list-style:none;padding:0;margin:0}li{padding:8px 0;border-top:1px solid var(--line)}q{display:block;color:var(--soft);quotes:none}.issues{margin-bottom:12px}
    summary{cursor:pointer;min-height:44px;padding-top:11px;font-weight:650}textarea{width:100%;font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px}
    form{padding-bottom:14px}form small{margin-top:6px}.msgs{border-top:1px solid var(--line);margin-top:10px}audio{max-width:100%;display:block;margin-top:6px}
    @media(max-width:520px){.top{align-items:flex-start}.brand svg{width:42px;height:42px}.top h1{font-size:27px}.brand{gap:9px}.top a.btn{padding-inline:10px}.fam{padding:14px}}
    </style><header class=top><div class=brand>${icon}<div><small>Ukulele Master</small><h1>${T('Family dashboard', 'Painel das famílias')}</h1></div></div><a class=btn href="./">↻ ${T('Refresh', 'Atualizar')}</a></header>
    <main>
    ${demo ? `<p class=note><b>${T('Made-up data.', 'Dados inventados.')}</b> ${T('Nobody here is real.', 'Ninguém aqui é real.')}</p>` : ''}
    <section class="attention${actions.length ? ' has-actions' : ''}" aria-labelledby=attention>
      <h2 id=attention>${T('Needs your attention', 'Precisa da sua atenção')}</h2>
      ${actions.length ? `<ul>${actions.join('')}</ul>` : `<p>${T('No follow-up in the synced data.', 'Nenhuma ação nos dados sincronizados.')}</p>`}
    </section>
    <div class=tiles>${tiles}</div>
    <small>${T('Synced data', 'Dados sincronizados')} · ${stamp(m.now)}</small>
    ${m.eventsOn ? '' : `<p class=note>${T('Errors from the phones do not reach this page yet. They start arriving after this version of the app is published and each phone opens it once.', 'Os erros dos celulares ainda não chegam aqui. Começam a chegar depois que esta versão do app for publicada e cada celular abrir uma vez.')}</p>`}
    ${fams.map(family).join('')}
    <section class=fam id=messages><h2>${T('Messages', 'Mensagens')}</h2><ul>${notes || `<li>${T('No message received yet.', 'Nenhuma mensagem recebida ainda.')}</li>`}</ul><small>${T('Latest 60. Names come from the app.', 'Últimas 60. Os nomes vêm do aplicativo.')}</small></section>
    ${m.loose.length ? `<section class=fam id=unassigned><h2>${T('Problems without a family', 'Problemas sem família')}</h2><small>${T('From phones or computers that did not sign in to a family.', 'De celulares ou computadores que não entraram em uma família.')}</small><ul>${m.loose.slice(0, 10).map(issue).join('')}</ul></section>` : ''}
    ${m.sandbox ? `<details><summary>${T('Test card', 'Cartão de teste')}</summary><small>${T('Not counted above.', 'Não entra na contagem acima.')}</small><ul>${logins(m.sandbox)}</ul></details>` : ''}
    </main></html>`;
}

/* Made-up families, one per situation. Used by --demo and by tests/family-desk.test.js. */
function demoData(now = Date.now()) {
  const at = (d, h = 0) => new Date(now - d * DAY - h * 36e5).toISOString();
  const day = (d) => dayOf(now - d * DAY);
  const iphone = 'Mozilla/5.0 (iPhone; CPU', android = 'Mozilla/5.0 (Linux; Andr';
  const L = (family_id, family, id, name, song, days = [], stars = 0, last = null) => ({
    family_id, family, id, name, song, days: days.map(day), checkins: days.length, stars, opened: last !== null, synced: true, updated_at: at(last ?? 20),
  });
  return {
    eventsOn: true,
    learners: [
      L('a', 'Família Exemplo A', 'ana', 'Ana', 'Marcha Soldado', [2, 1, 1, 0], 3, 0), L('a', 'Família Exemplo A', 'beto', 'Beto', 'Samba Lelê', [1], 1, 1),
      L('b', 'Família Exemplo B', 'caio', 'Caio', 'Sapo Cururu', [3, 2], 2, 2), L('b', 'Família Exemplo B', 'dora', 'Dora', 'Borboletinha'),
      L('c', 'Família Exemplo C', 'enzo', 'Enzo', 'Pombinha Branca', [9, 8], 2, 8),
      L('d', 'Família Exemplo D', 'flora', 'Flora', 'Borboletinha'),
      L('e', 'Família Exemplo E', 'gil', 'Gil', 'Asa Branca', [], 0, 1),
    ],
    logins: [
      { family_id: 'a', device: iphone, first_at: at(2), last_at: at(1), joins: 2 }, { family_id: 'a', device: android, first_at: at(1), last_at: at(1), joins: 1 },
      { family_id: 'b', device: android, first_at: at(3), last_at: at(3), joins: 1 }, { family_id: 'c', device: iphone, first_at: at(9), last_at: at(9), joins: 1 },
      { family_id: 'd', device: iphone, first_at: '2026-12-24T15:00:00Z', last_at: '2026-12-24T15:00:00Z', joins: 1 },
      { family_id: 'e', device: android, first_at: at(1), last_at: at(1), joins: 1 },
    ],
    notes: [
      { id: 'fb_1_demo', family_id: 'b', learner_id: 'caio', learner_name: 'Caio', mood: 'down', screen: 'tuner', note: 'A afinação não fica verde', created_at: at(1, 3), voice: false },
      { id: 'fb_2_demo', family_id: 'a', learner_id: 'ana', learner_name: 'Ana', mood: 'up', screen: 'song', note: 'Adorei!', created_at: at(0, 1), voice: false },
    ],
    opens: [{ family_id: 'a', learner_id: 'ana', last_at: at(0) }, { family_id: 'b', learner_id: 'caio', last_at: at(1) }],
    problems: [0, 1, 2].map((h) => ({ id: 'e' + h, family_id: 'b', learner_id: 'caio', learner_name: 'Caio', event: 'error', kind: 'js', detail: 'mic is not available (mic.js:10)', happened_at: at(1, h) }))
      .concat({ id: 'e9', family_id: null, learner_id: 'x', learner_name: 'X', event: 'error', kind: 'resource', detail: 'https://example.com/font', happened_at: at(1) }),
  };
}

module.exports = { summarize, messages, render, demoData, deviceName, QUIET_DAYS, REAL_SINCE };
