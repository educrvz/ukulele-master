// Mac operator view: who uses the app, what went wrong, and a message to send. No public route, no credentials in the
// HTML or on disk. The page itself is in family-desk-view.cjs. `--demo` shows made-up families and needs no database.
const http = require('node:http');
const { randomBytes } = require('node:crypto');
const { execFile } = require('node:child_process');
const { Readable } = require('node:stream');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { summarize, render, demoData } = require('./family-desk-view.cjs');
const icon = readFileSync(resolve(__dirname, '../icons/icon.svg'), 'utf8')
  .replace('<svg ', '<svg aria-hidden="true" focusable="false" ');
const demo = process.argv.includes('--demo');
const sql = demo ? null : require('@neondatabase/serverless').neon(process.env.POSTGRES_URL);
const en = process.env.LANG?.startsWith('en');
const T = (a,b) => en ? a : b;
const prefix = '/' + randomBytes(24).toString('hex') + '/';
async function readAll(){
  // Phone errors and app opens live in app_events, which exists only after the first event reached the server (ADR 0009).
  const [{ok:eventsOn}] = await sql`select to_regclass('app_events') is not null as ok`;
  const [learners,notes,logins,opens=[],problems=[]] = await sql.transaction([
    sql`select f.id as family_id, f.name as family, l.id, l.name, l.updated_at, l.updated_at > f.created_at + interval '2 minutes' as opened, left(l.state->'goal'->>'title',100) as song,
      jsonb_path_query_array(l.state,'$.goal.history[*].date') || jsonb_path_query_array(l.state,'$.v2.history[*].date') || jsonb_path_query_array(l.state,'$.previousJourneys[*].goal.history[*].date') as days,
      jsonb_array_length(jsonb_path_query_array(l.state,'$.goal.history[*]') || jsonb_path_query_array(l.state,'$.v2.history[*]') || jsonb_path_query_array(l.state,'$.previousJourneys[*].goal.history[*]')) as checkins,
      coalesce(nullif(l.state->'v2'->>'stickersEarned','')::numeric, 0)::int as stars
      from learners l join families f on f.id=l.family_id order by f.name,l.sort_order,l.name`,
    sql`select id,family_id,learner_id,learner_name,mood,screen,song,note,created_at,audio_url is not null as voice
        from feedback_entries order by created_at desc limit 60`,
    // One row per kind of phone or browser in a family. Joins without a device id are server checks, not people.
    sql`select s.family_id, s.device, min(s.created_at) as first_at, max(s.created_at) as last_at, count(*)::int as joins
        from sessions s where s.device is not null group by s.family_id, s.device order by min(s.created_at)`,
    ...(eventsOn ? [
      sql`select family_id, learner_id, max(happened_at) as last_at from app_events where family_id is not null group by family_id, learner_id`,
      sql`select id,family_id,learner_id,learner_name,event,kind,song,detail,version,happened_at from app_events
          where event in ('error','song-lookup-failed','song-search-failed') and happened_at > now() - interval '30 days' order by happened_at desc limit 300`
    ] : [])
  ],{readOnly:true});
  return {learners,notes,logins,opens,problems,eventsOn};
}
async function page(){
  return render(summarize(demo ? demoData() : await readAll()),{en,demo,icon});
}
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; media-src 'self'; form-action https://wa.me https://api.whatsapp.com https://web.whatsapp.com; frame-ancestors 'none'; base-uri 'none'");
  if(req.headers.host!==address || req.method!=='GET' || !req.url.startsWith(prefix))return res.writeHead(404).end();
  try{
    const route=req.url.slice(prefix.length);
    if(!route){const html=await page();return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);}
    if(!demo && /^voice\/fb_[a-z0-9_]+$/i.test(route)){
      const [n]=await sql`select audio_url, audio_mime from feedback_entries where id=${route.slice(6)} limit 1`;
      if(n?.audio_url && /^audio\/(webm|mp4|x-m4a|aac|ogg|mpeg|wav)$/.test(n.audio_mime)){
        const blob=await require('@vercel/blob').get(n.audio_url,{access:'private'});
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
      if(!r.ok || !html.includes('<article class="fam') || (await fetch('http://'+address+'/')).status!==404)throw Error();
      console.log('Private view OK, family sections:',html.split('<article class="fam').length-1);
      for(const m of html.matchAll(/<div class=tile><b>(.*?)<\/b><small>(.*?)<\/small>/g))console.log(' ',m[1],m[2]);
    }catch{console.error('Unable to verify the private dashboard');process.exitCode=1;}
    server.close();return;
  }
  execFile('/usr/bin/open',[url],{env:{HOME:process.env.HOME,PATH:'/usr/bin:/bin'}});
  setTimeout(()=>server.close(),30*60*1000);
});
