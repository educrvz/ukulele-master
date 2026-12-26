// Mac operator view. No public route, no credentials in the HTML or on disk.
const http = require('node:http');
const { randomBytes } = require('node:crypto');
const { execFile } = require('node:child_process');
const { neon } = require('@neondatabase/serverless');
const { get } = require('@vercel/blob');
const { Readable } = require('node:stream');
const sql = neon(process.env.POSTGRES_URL);
const en = process.env.LANG?.startsWith('en');
const T = (a,b) => en ? a : b;
const esc = x => String(x ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date = x => new Date(x).toLocaleString(en?'en-GB':'pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});
const prefix = '/' + randomBytes(24).toString('hex') + '/';
async function render(){
  const [learners,notes,logins] = await sql.transaction([
    sql`select f.id as family_id, f.name as family, l.name, l.updated_at, l.updated_at > f.created_at + interval '2 minutes' as opened, left(l.state->'goal'->>'title',100) as song,
      case when jsonb_typeof(l.state->'goal'->'history')='array' then jsonb_array_length(l.state->'goal'->'history') else 0 end as goal_entries,
      case when jsonb_typeof(l.state->'v2'->'history')='array' then jsonb_array_length(l.state->'v2'->'history') else 0 end as v2_entries,
      coalesce(nullif(l.state->'v2'->>'stickersEarned','')::int, 0) as stars,
      l.state <> '{}'::jsonb as synced
      from learners l join families f on f.id=l.family_id order by f.name,l.sort_order,l.name`,
    sql`select id,learner_name,mood,screen,song,note,created_at,audio_url is not null as voice
        from feedback_entries order by created_at desc limit 60`,
    // One row per phone or browser that joined. Joins without a device id are server checks, not people.
    sql`select f.id as family_id, f.name as family, s.device, min(s.created_at) as first_at, max(s.created_at) as last_at, count(*)::int as joins
        from sessions s join families f on f.id=s.family_id where s.device is not null
        group by f.id, f.name, s.device order by f.name, min(s.created_at)`
  ],{readOnly:true});
  const real = x => x.family_id !== 'test';
  const used = l => Number(l.goal_entries || 0) + Number(l.v2_entries || 0) + Number(l.stars || 0) > 0;
  const realLearners = learners.filter(real), realLogins = logins.filter(real);
  const tiles = [
    [new Set(realLogins.map(x=>x.family_id)).size + ' / ' + new Set(realLearners.map(x=>x.family_id)).size, T('families signed in','famílias que entraram')],
    [realLogins.length, T('phones or browsers','celulares ou navegadores')],
    [realLearners.filter(l=>l.opened).length + ' / ' + realLearners.length, T('people who opened their profile','pessoas que abriram o perfil')],
    [realLearners.filter(used).length + ' / ' + realLearners.length, T('people with a saved practice','pessoas com treino salvo')],
    [notes.length, T('feedback messages','mensagens recebidas')]
  ].map(([n,label])=>`<div class=tile><b>${esc(n)}</b><small>${label}</small></div>`).join('');
  const byFam = Map.groupBy(logins,x=>x.family);
  const access = [...new Set(learners.map(l=>l.family))].map(name=>{
    const rows = byFam.get(name) || [];
    return `<article class=row><b>${esc(name)}</b><div>${rows.length
      ? rows.map(x=>`${T('device','aparelho')} ${esc(x.device)} · ${T('first','primeiro acesso')} ${date(x.first_at)}${x.joins>1?` · ${T('last','último')} ${date(x.last_at)} · ${x.joins}×`:''}`).join('<br>')
      : `<em>${T('Has not signed in yet','Ainda não entrou')}</em>`}</div></article>`;
  }).join('');
  const families = Map.groupBy(learners,l=>l.family);
  const listening=notes.map(n=>`<article><b>${esc(n.learner_name || '—')}</b> · ${esc(n.screen)} · ${date(n.created_at)}
    <p>${n.mood==='down'?'⚑':'✓'} ${esc(n.note || n.song || n.mood)}</p>
    ${n.voice?`<audio controls preload="none" src="voice/${encodeURIComponent(n.id)}"></audio>`:''}</article>`).join('');
  return `<!doctype html><html lang="${en?'en':'pt-BR'}"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
    <title>Ukulele · ${T('Families','Famílias')}</title><style>
    :root{color-scheme:light dark;--bg:#faf8f1;--ink:#123d38;--line:#b8c7be;--signal:#a33c20}
    @media(prefers-color-scheme:dark){:root{--bg:#122420;--ink:#e8f3ea;--line:#43675d;--signal:#ffc495}}
    body{background:var(--bg);color:var(--ink);max-width:1100px;padding:4vw;margin:auto;font:16px/1.5 system-ui;overflow-wrap:anywhere}
    header{border-top:5px solid;display:flex;align-items:center;justify-content:space-between;padding:14px 0;gap:15px}
    h1,h2{font:normal 2rem Georgia;margin:16px 0}h1{font-size:clamp(38px,5vw,68px);letter-spacing:-.04em}
    a{color:inherit;display:inline-flex;align-items:center;min-height:44px;padding:0 12px;border:1px solid;border-radius:24px}
    section{display:grid;grid-template-columns:3fr 2fr;gap:6%}article{padding:14px 0;border-top:1px solid var(--line)}
    .row{display:grid;gap:8px;grid-template-columns:1fr 2fr}small{display:block;font-size:14px}em{color:var(--signal)}
    .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:20px 0}.tile{border:1px solid var(--line);border-radius:14px;padding:14px}.tile b{font:normal 2rem Georgia;display:block}
    audio{max-width:100%}summary{cursor:pointer;min-height:44px;font-weight:650;padding-top:12px}
    @media(max-width:700px){section{display:flex;flex-direction:column}aside{order:-1}}
    </style><header><b>UKULELE MASTER / ${T('Private','Privado')}</b><a href="./">↻ ${T('Refresh','Atualizar')}</a></header>
    <h1>${T('Family practice','Prática em família')}</h1>
    ${families.size} ${T('families','famílias')} · ${learners.length} ${T('learners','alunos')} · ${date(Date.now())}
    <div class=tiles>${tiles}</div>
    <h2>${T('Who signed in','Quem entrou')}</h2>
    <small>${T('Each line is one phone or browser that scanned the card or typed the family code. The test card is listed but not counted above.','Cada linha é um celular ou navegador que escaneou o cartão ou digitou o código da família. O cartão de teste aparece aqui, mas não entra na contagem acima.')}</small>
    ${access}
    <section><main><h2>${T('Progress','Progresso')}</h2>
    <small>${T('Last sync, not last practice. Offline activity is missing until sync.','Última sincronização. A prática offline só aparece depois da sincronização.')}</small>
    ${[...families].map(([name,rows])=>`<details open><summary>${esc(name)}</summary>${rows.map(l=>{
      const total = Number(l.goal_entries || 0) + Number(l.v2_entries || 0);
      const stars = Number(l.stars || 0);
      const info = !l.synced
        ? `<em>${T('No synced data','Sem dados sincronizados')}</em>`
        : (!l.opened && total === 0 && stars === 0)
          ? `${esc(l.song || '—')} · <em>${T('Not opened yet','Ainda não abriu')}</em>`
        : (total > 0 || stars > 0)
          ? `${esc(l.song || '—')} · ${total} ${T('check-ins','treinos')} · ⭐ ${stars}<small>${date(l.updated_at)}</small>`
          : `${esc(l.song || '—')} · <em>${T('Ready (0 sessions yet)','Pronto (0 treinos ainda)')}</em><small>${date(l.updated_at)}</small>`;
      return `<article class=row><b>${esc(l.name)}</b><div>${info}</div></article>`;
    }).join('')}</details>`).join('')}
    </main><aside><h2>${T('Feedback','Mensagens')}</h2>${listening || T('No feedback received yet.','Nenhuma mensagem recebida ainda.')}<small>${T('Latest 60 submissions. Names are self-reported.','Últimos 60 envios. Nomes informados pelo aplicativo.')}</small></aside></section></html>`;
}
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; media-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  if(req.headers.host!==address || req.method!=='GET' || !req.url.startsWith(prefix))return res.writeHead(404).end();
  try{
    const route=req.url.slice(prefix.length);
    if(!route){const html=await render();return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);}
    if(/^voice\/fb_[a-z0-9_]+$/i.test(route)){
      const [n]=await sql`select audio_url, audio_mime from feedback_entries where id=${route.slice(6)} limit 1`;
      if(n?.audio_url && /^audio\/(webm|mp4|x-m4a|aac|ogg|mpeg|wav)$/.test(n.audio_mime)){
        const blob=await get(n.audio_url,{access:'private'});
        if(blob?.stream){res.writeHead(200,{'Content-Type':n.audio_mime});return Readable.fromWeb(blob.stream).on('error',()=>res.destroy()).pipe(res);}
      }
    }
    res.writeHead(404).end();
  }catch{res.writeHead(503,{'Content-Type':'text/plain; charset=utf-8'}).end(T('Unavailable. Refresh or reopen from Desktop.','Indisponível. Atualize ou abra novamente pela Mesa.'));}
});
let address;
server.listen(0,'127.0.0.1',async()=>{
  address='127.0.0.1:'+server.address().port;
  const url='http://'+address+prefix;
  if(process.argv.includes('--check')){
    try{
      const r=await fetch(url),html=await r.text();
      if(!r.ok || !html.includes('<details') || (await fetch('http://'+address+'/')).status!==404)throw Error();
      console.log('Private view OK, family sections:',html.split('<details').length-1);
      for(const m of html.matchAll(/<div class=tile><b>(.*?)<\/b><small>(.*?)<\/small>/g))console.log(' ',m[1],m[2]);
    }catch{console.error('Unable to verify the private dashboard');process.exitCode=1;}
    server.close();return;
  }
  execFile('/usr/bin/open',[url],{env:{HOME:process.env.HOME,PATH:'/usr/bin:/bin'}});
  setTimeout(()=>server.close(),30*60*1000);
});
