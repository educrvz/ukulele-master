const GATEWAY = 'https://ai-gateway.vercel.sh/v1/responses';
const MODEL = 'openai/gpt-5-mini';
const { findSong, fitSections } = require('../lib/chord-source');
// Spend limits, in order of strength:
// 1. Global hard cap: the AI Gateway key budget and project budget ($2/day each). The gateway refuses
//    further calls once spend reaches the limit; at most the one call in flight can overshoot (cents).
// 2. One model call per lookup, low search context, 1,600 output tokens.
// 3. This per-instance counter: a warm instance makes at most this many model calls per UTC day.
//    It is NOT global (each new instance or cold start has its own count); it only stops a runaway loop early.
const MODEL_DAILY_CAP = 25;
const usage = { day: '', calls: 0 };
function takeModelCall(now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  if (usage.day !== day) { usage.day = day; usage.calls = 0; }
  if (usage.calls >= MODEL_DAILY_CAP) return false;
  usage.calls += 1;
  return true;
}

/* Fit the model's chart to the app's ukulele shapes the same way as sourced charts. */
function fitModelSong(song) {
  const raw = (Array.isArray(song.sections) ? song.sections : []).slice(0, 12)
    .map((s) => ({ name: String(s?.name || 'Section').slice(0, 40), chords: (Array.isArray(s?.chords) ? s.chords : []).slice(0, 20).map(String) }))
    .filter((s) => s.chords.length);
  const fit = raw.length ? fitSections(raw) : null;
  // A one-chord answer is almost always a misread melody line or truncated chart, not the song.
  if (!fit || new Set(fit.mapped.flatMap((s) => s.chords)).size < 2) return null;
  return {
    title: String(song.title).slice(0, 120), artist: String(song.artist || '').slice(0, 100), source: song.source,
    key: fit.key || '', originalKey: fit.shift ? fit.originalKey : String(song.originalKey || '').slice(0, 12),
    tempo: Number(song.tempo) || 72, beats: Number(song.beats) === 3 ? 3 : 4, strum: String(song.strum || '').slice(0, 40),
    coverage: 'excerpt', truncated: Boolean(song.truncated), sections: fit.mapped,
  };
}

function responseText(body) {
  return (body.output || []).flatMap((part) => part.type === 'message' ? part.content || [] : [])
    .filter((part) => part.type === 'output_text').map((part) => part.text).join('\n');
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const title = String(req.body?.title || '').trim().slice(0, 120);
  const artist = String(req.body?.artist || '').trim().slice(0, 100);
  if (!title) return res.status(400).json({ error: 'Song title required' });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    try {
      const sourced = await findSong(title, artist, controller.signal);
      if (sourced) return res.status(200).json({ song: sourced });
    } catch { /* Search site unavailable; try the model with web search. */ }
    if (!process.env.AI_GATEWAY_API_KEY) return res.status(404).json({ error: 'No reliable chord source found' });
    if (!takeModelCall()) return res.status(429).json({ error: 'Daily web search limit reached' });
    const result = await fetch(GATEWAY, {
      method: 'POST', signal: controller.signal,
      headers: { Authorization: `Bearer ${process.env.AI_GATEWAY_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        input: `Find a trustworthy, directly linked chord source for the song the learner typed: ${JSON.stringify({ title, artist })}. Search the web, including Brazilian chord sites such as Cifra Club (cifraclub.com.br) for Portuguese songs and children's songs. Correct obvious spelling mistakes in the song and artist names. Return ONLY one JSON object, no markdown and no lyrics. Fields: title, artist, source (plain HTTPS URL to the actual chord page, not a search result), key, tempo (number, estimate if unknown), beats (3 or 4), optional strum, sections (array of {name, chords:[...]} in song order). Copy the chord symbols exactly as the source writes them; the app simplifies and transposes them for ukulele. Preserve meaningful verse/chorus differences. Keep sections short. Never invent an arrangement or a source. If no reliable chord source is found, return {"error":"No reliable chord source found"}.`,
        tools: [{ type: 'web_search', search_context_size: 'low' }],
        reasoning: { effort: 'low' },
        max_output_tokens: 1600,
      }),
    });
    if (!result.ok) return res.status(502).json({ error: 'Song search unavailable' });
    const body = await result.json();
    const raw = responseText(body).trim().replace(/^```(?:json)?\s*|\s*```$/gi, '');
    const song = JSON.parse(raw);
    if (song.error || !song.title || !/^https:\/\//.test(String(song.source || '')) || !Array.isArray(song.sections)) return res.status(404).json({ error: song.error || 'No reliable chord source found' });
    const fitted = fitModelSong(song);
    if (!fitted) return res.status(404).json({ error: 'No reliable chord source found' });
    return res.status(200).json({ song: fitted });
  } catch {
    return res.status(502).json({ error: 'Song search unavailable' });
  } finally { clearTimeout(timeout); }
};

module.exports.takeModelCall = takeModelCall;
module.exports.MODEL_DAILY_CAP = MODEL_DAILY_CAP;
