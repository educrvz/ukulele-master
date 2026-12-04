const assert = require('node:assert/strict');
const handler = require('../api/song');
const search = require('../api/search');
const { arrangement, simplify, decode, searchSongs } = require('../lib/chord-source');

function reply() {
  return { headers: {}, setHeader(key, value) { this.headers[key] = value; }, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
}
const html = (data) => `<div data-content="${JSON.stringify({ store: { page: { data } } }).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></div>`;

(async () => {
  const source = 'https://tabs.ultimate-guitar.com/tab/bob-marley/three-little-birds-chords-166605';
  const redemption = 'https://tabs.ultimate-guitar.com/tab/bob-marley/redemption-song-chords-123456';
  global.fetch = async (url) => {
    if (String(url).includes('search_type=band')) return { ok: true, text: async () => html({ results: [{ artist_name: 'Bob Marley', artist_url: '/artist/bob_marley_9676', tabs_cnt: 820 }] }) };
    if (String(url).includes('/artist/bob_marley_9676')) return { ok: true, text: async () => html({ other_tabs: [{ type: 'Chords', tab_url: 'https://tabs.ultimate-guitar.com/tab/bob-marley/buffalo-soldier-chords-123456', song_name: 'Buffalo Soldier', artist_name: 'Bob Marley', votes: 100 }] }) };
    if (String(url).includes('/search.php')) return { ok: true, text: async () => html({ results: [
      { type: 'Chords', tab_url: source, song_name: 'Three Little Birds', artist_name: 'Bob Marley', votes: 8000 },
      { type: 'Chords', tab_url: source + '-copy', song_name: 'Three Little Birds', artist_name: 'Bob Marley', votes: 200 },
      { type: 'Chords', tab_url: redemption, song_name: 'Redemption Song', artist_name: 'Bob Marley', votes: 5000 },
    ] }) };
    assert.equal(url, source);
    return { ok: true, text: async () => html({ tab: { song_name: 'Three Little Birds', artist_name: 'Bob Marley', tonality_name: 'A' }, tab_view: { wiki_tab: { content: '[Chorus][ch]A[/ch] [ch]D[/ch] [ch]A[/ch][Verse][ch]A[/ch] [ch]E[/ch] [ch]D[/ch] [ch]A[/ch]' } } }) };
  };
  const suggestions = reply();
  await search({ method: 'GET', query: { q: 'Bob Marley' } }, suggestions);
  assert.equal(suggestions.code, 200);
  assert.deepEqual(suggestions.body.songs, [
    { title: 'Three Little Birds', artist: 'Bob Marley' },
    { title: 'Redemption Song', artist: 'Bob Marley' },
    { title: 'Buffalo Soldier', artist: 'Bob Marley' },
  ]);
  assert.equal(suggestions.body.songs.length, 3);
  const partial = reply();
  await search({ method: 'GET', query: { q: 'Bob Mar' } }, partial);
  assert.equal(partial.code, 200);
  assert.equal(partial.body.songs.length, 3);
  const shortQuery = reply();
  await search({ method: 'GET', query: { q: 'B' } }, shortQuery);
  assert.equal(shortQuery.code, 400);
  const res = reply();
  await handler({ method: 'POST', body: { title: "Three little bird's", artist: 'Bom markey' } }, res);
  assert.equal(res.code, 200);
  assert.equal(res.body.song.title, 'Three Little Birds');
  assert.equal(res.body.song.source, source);
  assert.deepEqual(res.body.song.sections[0].chords, ['C', 'F', 'C']);
  assert.deepEqual(res.body.song.sections[1].chords, ['C', 'G', 'F', 'C']);
  assert.equal(res.body.song.coverage, 'excerpt');
  assert.equal(res.body.song.truncated, false);
  const clipped = arrangement({ tab: { song_name: 'Long Song', artist_name: 'Example' }, tab_view: { wiki_tab: { content: Array.from({ length: 13 }, () => '[Verse]' + '[ch]C[/ch]'.repeat(21)).join('') } } }, source);
  assert.equal(clipped.truncated, true);
  assert.equal(clipped.sections.length, 12);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  process.env.AI_GATEWAY_API_KEY = 'test-only';
  global.fetch = async (url, options) => {
    if (String(url).includes('/search.php')) throw Error('Source unavailable');
    assert.equal(url, 'https://ai-gateway.vercel.sh/v1/responses');
    assert.equal(options.headers.Authorization, 'Bearer test-only');
    const request = JSON.parse(options.body);
    assert.equal(request.model, 'openai/gpt-5-mini');
    assert.equal(request.tools[0].type, 'web_search');
    assert.equal(request.reasoning.effort, 'low');
    return { ok: true, json: async () => ({ output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ title: 'Rainbow Connection', artist: 'Kermit the Frog', source: 'https://example.org/rainbow-connection', sections: [{ name: 'Verse', chords: ['C', 'F', 'G'] }] }) }] }] }) };
  };
  const fallback = reply();
  await handler({ method: 'POST', body: { title: 'Rainbow Connection', artist: 'Kermit the Frog' } }, fallback);
  assert.equal(fallback.code, 200);
  assert.equal(fallback.body.song.title, 'Rainbow Connection');

  // Chart chords are reduced to beginner shapes; unsupported qualities are rejected.
  assert.equal(simplify('Am7'), 'Am');
  assert.equal(simplify('C7M'), 'C');
  assert.equal(simplify('Cmaj7'), 'C');
  assert.equal(simplify('G7(9)'), 'G7');
  assert.equal(simplify('D/F#'), 'D');
  assert.equal(simplify('E7/G#'), 'E7');
  assert.equal(simplify('F6'), 'F');
  assert.equal(simplify('Bdim'), null);
  assert.equal(simplify('C7+'), 'C', 'Brazilian major seventh');
  assert.equal(simplify('Bb7M'), 'Bb');
  assert.equal(simplify('D4'), 'D');
  assert.equal(simplify('Bbm7'), 'Bbm');
  assert.equal(simplify('C+'), null);
  assert.equal(simplify('And'), null, 'words are not chords');
  assert.equal(simplify('Go'), null);
  assert.equal(simplify('C/Xyz'), null);
  assert.equal(simplify('C7(#5)'), null, 'augmented fifth');
  assert.equal(simplify('C7#5'), null);
  assert.equal(simplify('C6/9'), 'C');
  assert.equal(simplify('Am6/9'), 'Am');
  assert.equal(simplify('C/G/garbage'), null);
  assert.equal(simplify('C#m7(b5)'), null);
  assert.equal(decode('Jo&atilde;o Gilberto &amp; Matu&ecirc; &#233;'), 'João Gilberto & Matuê é');

  // The index answers 404 for an empty search: that is "no suggestions", not an outage.
  global.fetch = async () => ({ ok: false, status: 404, text: async () => html({ results: [] }) });
  assert.deepEqual(await searchSongs('Escravos de Jó'), []);

  // Names are decoded before matching, so an accented query finds an entity-encoded result.
  global.fetch = async (url) => String(url).includes('search_type=band')
    ? { ok: false, status: 404, text: async () => html({ results: [] }) }
    : { ok: true, text: async () => html({ results: [{ type: 'Chords', tab_url: 'https://tabs.ultimate-guitar.com/tab/joao-gilberto/chega-de-saudade-chords-1', song_name: 'Chega de Saudade', artist_name: 'Jo&atilde;o Gilberto', votes: 10 }] }) };
  assert.deepEqual(await searchSongs('João'), [{ title: 'Chega de Saudade', artist: 'João Gilberto' }]);

  // Artist branch: no title matches, the band index has the entity-encoded artist.
  global.fetch = async (url) => {
    if (String(url).includes('search_type=band')) return { ok: true, text: async () => html({ results: [{ artist_name: 'Jo&atilde;o Gilberto', artist_url: '/artist/joao_gilberto_1', tabs_cnt: 50 }] }) };
    if (String(url).includes('/artist/joao_gilberto_1')) return { ok: true, text: async () => html({ other_tabs: [{ type: 'Chords', tab_url: 'https://tabs.ultimate-guitar.com/tab/joao-gilberto/desafinado-chords-2', song_name: 'Desafinado', artist_name: 'Jo&atilde;o Gilberto', votes: 5 }] }) };
    return { ok: false, status: 404, text: async () => html({ results: [] }) };
  };
  assert.deepEqual(await searchSongs('João'), [{ title: 'Desafinado', artist: 'João Gilberto' }]);

  // Web search fallback for a song missing from the index: model chords are simplified and fitted.
  let modelCalls = 0;
  global.fetch = async (url) => {
    if (String(url).includes('/search.php')) return { ok: false, status: 404, text: async () => html({ results: [] }) };
    modelCalls += 1;
    return { ok: true, json: async () => ({ output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ title: 'O Sapo Não Lava o Pé', artist: 'Cantigas de roda', source: 'https://www.cifraclub.com.br/cantigas-de-roda/o-sapo-nao-lava-pe/', beats: 4, sections: [{ name: 'Verse', chords: ['D', 'A7', 'D'] }, { name: 'Verse 2', chords: ['D7M', 'Em7', 'A7(9)', 'D/F#'] }] }) }] }] }) };
  };
  const sapo = reply();
  await handler({ method: 'POST', body: { title: 'O sapo não lava o pé', artist: '' } }, sapo);
  assert.equal(sapo.code, 200);
  assert.equal(sapo.body.song.source, 'https://www.cifraclub.com.br/cantigas-de-roda/o-sapo-nao-lava-pe/');
  assert.deepEqual(sapo.body.song.sections[0].chords, ['C', 'G7', 'C']);
  assert.deepEqual(sapo.body.song.sections[1].chords, ['C', 'Dm', 'G7', 'C']);
  assert.equal(sapo.body.song.originalKey, 'D');

  // Model output without a real link or with unplayable chords is refused.
  global.fetch = async (url) => String(url).includes('/search.php')
    ? { ok: false, status: 404, text: async () => html({ results: [] }) }
    : { ok: true, json: async () => ({ output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ title: 'X', source: 'not a url', sections: [{ name: 'A', chords: ['C'] }] }) }] }] }) };
  const nolink = reply();
  await handler({ method: 'POST', body: { title: 'X' } }, nolink);
  assert.equal(nolink.code, 404);

  global.fetch = async (url) => String(url).includes('/search.php')
    ? { ok: false, status: 404, text: async () => html({ results: [] }) }
    : { ok: true, json: async () => ({ output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ title: 'Y', source: 'https://example.org/y', sections: [{ name: 'A', chords: ['D', 'D', 'D'] }] }) }] }] }) };
  const oneChord = reply();
  await handler({ method: 'POST', body: { title: 'Y' } }, oneChord);
  assert.equal(oneChord.code, 404);

  // Hard daily cap: once reached, no model call is made.
  while (handler.takeModelCall()) { /* use up today's allowance */ }
  modelCalls = 0;
  global.fetch = async (url) => {
    if (String(url).includes('/search.php')) return { ok: false, status: 404, text: async () => html({ results: [] }) };
    modelCalls += 1; throw Error('model must not be called');
  };
  const capped = reply();
  await handler({ method: 'POST', body: { title: 'Escravos de Jó' } }, capped);
  assert.equal(capped.code, 429);
  assert.equal(modelCalls, 0);
  console.log('Sourced song lookup and model fallback contracts passed.');
})().catch((error) => { console.error(error); process.exitCode = 1; });
