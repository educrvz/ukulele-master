"""Isolated bridge lesson test. Only same-origin static GETs can leave the browser."""
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/'
with sync_playwright() as p:
    for engine, width, lang in [(p.chromium, 390, 'en'), (p.webkit, 1024, 'pt'), (p.chromium, 390, 'pt')]:
        b = engine.launch()
        c = b.new_context(viewport={'width': width, 'height': 844}, service_workers='block',
                          color_scheme='dark' if lang == 'pt' and width == 390 else 'light')
        c.route('**/*', lambda r: r.continue_() if r.request.method == 'GET' and
                r.request.url.startswith(base) and '/api/' not in r.request.url else r.abort())
        page = c.new_page()
        page.set_default_timeout(9000)
        page.on('pageerror', lambda e: print(e))
        page.goto(base + '?profile=bridgecheck&name=Solo&kid=2&nolog=1')
        page.click('[data-l=' + lang + ']')
        page.evaluate("""() => {
          const state = __uke.S();
          const song = SongGoal.parseSong(SONG_CATALOG.find(s=>s.title==='One Love'));
          for (const sec of song.sections) sec.bars = sec.bars.map(bar=>bar.map(c=>/^G7?$/.test(c)?'G6':c));
          state.goal = {song, title:song.title, artist:song.artist, date:'2026-12-31', minutes:5,
            skill:{tune:false,strum:false,chords:[]}, mastery:{}, history:[]};
          state.onboarded=true;
          __uke.goTab('song');
          window.heard=[];
          const pluck = Snd.pluck.bind(Snd);
          Snd.pluck = (m,...args) => { heard.push(m); return pluck(m,...args); };
          Mic.start = async feed => { window.feed = feed; };
          Mic.stop = async () => null;
        }""")
        page.click('[data-goal-act=tune-self]')
        page.click('#top-song')
        page.click('.ap-node[data-step="bridge:G6"]')
        history = page.evaluate('__uke.S().goal.history')
        for i, expected in enumerate([[62], [62,71], [62,71,67,62,64,71]]):
            cue = page.inner_text('.bridge-cue')
            print(engine.name, width, lang, cue)
            assert ['C (Dó)', 'A (Lá)', 'four' if lang=='en' else 'quatro'][i] in cue
            assert page.locator('.bridge-number').count() == min(i+1, 2)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.screenshot(path=f'/tmp/bridge-{width}-{lang}-{i}.png')
            page.click('[data-goal-act=bridge-hear]')
            page.wait_for_function('n=>heard.length>=n', arg=len(expected))
            assert page.evaluate('heard') == expected
            page.click('.bridge-tools [data-goal-act=bridge-step]')
        page.click('#goal-play-btn')
        page.wait_for_selector('.bridge-lit:nth-of-type(4)')
        page.click('#goal-play-btn')
        page.click('#goal-mic-btn')
        assert 'G (Sol)' in page.inner_text('.bridge-cue')
        assert page.locator('.bridge-lit').count() == 1
        assert page.locator('.bridge-number').count() == 2
        # Let the demo ring out, then feed three clean attacks, leaving the last pending.
        page.wait_for_timeout(1650)
        for i, (pitch, string, note) in enumerate([(67,'C (Dó)','D (Ré)'), (62,'E (Mi)','E (Mi)'), (64,'A (Lá)','B (Si)')]):
            page.evaluate("""([midi, start]) => {
              for (let n=0; n<7; n++) feed({midi,t:start+n*30, floor:.001, rms:.1,
                onset:n===0, clarity:.99, flat:.01});
            }""", [pitch, 1000 + i*500])
            assert string in page.inner_text('.bridge-cue')
            assert page.locator('.bridge-lit text').all_text_contents() == [string, note]
        assert page.evaluate('__uke.S().goal.history') == history
        page.click('#goal-mic-btn')
        b.close()
print('Bridge checks passed.')
