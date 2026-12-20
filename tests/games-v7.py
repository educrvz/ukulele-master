"""Local-only tests for the mini-game collection, round progress and evidence."""
from playwright.sync_api import sync_playwright
import sys
base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:18765/'
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 390, 'height': 844}, service_workers='block')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) and r.request.method == 'GET' else r.abort())
    page.set_default_timeout(4000)
    def fits():
        size = page.locator('.stage-kidgame .stage-body').evaluate('(e)=>[e.scrollHeight-e.clientHeight,e.scrollWidth-e.clientWidth]')
        assert max(size) <= 2, size

    def score():
        return page.evaluate('''() => [__uke.S().v2.stickersEarned, __uke.S().v2.history.map(h=>h.evidence)]''')

    def listen():
        # Feed synthetic pitch frames into the app's actual note checker, never the device.
        page.evaluate('''() => {
          Mic.start = async (feed, record) => { if(record) throw Error('No recording'); window.feed = feed };
          window.play = midi => {
            for (let i=0; i<8; i++) {
              window.feed({ midi, t: performance.now()+i*30, floor:0.001, rms:0.1, clarity:0.99, flat:0.01, onset:i===0,
                chroma: () => Array.from({length:12}, (_,pc) => Number(midi%12 === pc)) });
            }
          }
          window.strum = id => {
            const bins = Array(12).fill(0);
            UKE.CHORDS[id].midi.forEach(m => bins[m % 12] = 1);
            for (let i = 0; i < 8; i++) window.feed({ t:performance.now()+i*30, floor:0.001,
              rms:0.1, onset:i===0, chroma:()=>bins });
          }
        }''')
        click('kid-mic')

    def click(action):
        page.locator(f'.stage-kidgame [data-v2-act="{action}"]').click()
    def enter(mode='2', lang='en'):
        page.goto(base + '?profile=solo-test-' + mode + '&name=Solo&kid=' + mode + '&nolog=1')
        page.locator('[data-act="lang"][data-l="' + lang + '"]').click()
        page.locator('[data-goal-act="pick-song"][data-title="O Sapo Não Lava o Pé"]').click()
        page.locator('#goal-setup button[type="submit"]').click()
        page.locator('#app-nav [data-tab="skills"]').click()
        page.locator('.games-resume').click()

    enter()
    fits()
    page.click('#top-home')
    assert page.locator('.game-island').is_visible()
    assert page.locator('.island-extra[open]').count() == 0
    assert score() == [0, []]
    page.click('.island-song')
    assert page.locator('.game-island').count() == 0
    page.click('#top-home')
    page.click('.games-resume')
    click('close')
    page.locator('.game-stop[data-id="kid-bluegreen"]').click()
    page.locator('.v2-steppers [data-v2-act="open-kidgame"]').first.click()
    assert 'Red Light' in page.locator('.v2-bar').inner_text()
    click('close')
    page.locator('.games-resume').click()
    for pad in page.locator('.echo-pad').all():
        pad.click()
    assert page.locator('.game-meter').get_attribute('aria-valuenow') == '0'
    assert score() == [0, []]
    assert page.locator('.echo-pad.glow b').inner_text() == 'G'
    page.wait_for_timeout(1350)  # Preview suppression window.
    listen()
    page.evaluate('play(69)')
    assert page.locator('.game-meter').get_attribute('aria-valuenow') == '0'
    page.evaluate('play(67)')
    assert page.locator('.game-meter').get_attribute('aria-valuenow') == '1'
    click('kid-mic')
    for _ in range(3):
        click('kid-step')
    assert score() == [1, ['self']]
    page.evaluate("""() => __uke.v2.action({dataset:{v2Act:'kid-step'}})""")
    assert score() == [1, ['self']]
    fits()
    assert page.locator('.game-total').inner_text().endswith('1')
    page.reload()
    page.locator('#app-nav [data-tab="skills"]').click()
    page.locator('.games-resume').click()
    assert 'Wake-Up' in page.locator('.game-scene h2').inner_text()
    page.clock.install()
    for i, title in enumerate(['Wake-Up', 'Red Light', 'Blue + Green']):
        assert title in page.locator('.game-scene h2').inner_text()
        fits()
        for j in range(4):
            assert page.locator('.game-meter').get_attribute('aria-valuenow') == str(j)
            click('kid-step')
            if i < 2 and j < 3:
                assert page.locator('.is-resting').count() == 1
                assert page.locator('[data-v2-act="kid-step"]').is_disabled()
                page.clock.fast_forward(1500)
            if i == 2 and j == 0:
                assert page.locator('.game-neck .st-dot.on').count() == 2
        assert score() == [i+2, ['self']*(i+2)]
        fits()
        if i < 2:
            click('resume-games')
    assert page.locator('.game-summary h2').inner_text() == 'All games complete!'
    assert page.locator('.game-list button').count() == 4
    page.locator('.game-summary [data-tab="skills"]').click()
    page.locator('.games-resume').click()
    assert page.locator('.game-summary').count() == 1
    assert score() == [4, ['self']*4]
    page.locator('.game-list [data-id="kid-echo"]').click()
    listen()
    for pitch in [67,60,64,69]:
        page.evaluate('m=>play(m)', pitch)
        page.clock.fast_forward(800)
    assert score() == [5, ['self']*4 + ['mic']]
    page.set_viewport_size({'width': 1280, 'height': 820})
    fits()
    page.emulate_media(color_scheme='dark', reduced_motion='reduce')
    enter('1', 'pt')
    assert page.locator('.echo-pad.glow b').inner_text() == 'Sol'
    assert score() == [0, []]
    for i in range(4):
        assert page.locator('.echo-pad.glow').evaluate('''el => {
            const p = el.closest('.stage-body').getBoundingClientRect(), r = el.getBoundingClientRect();
            return p.left <= r.left && r.right <= p.right;
        }''')
        click('kid-step')
    assert page.locator('.game-list button').count() == 3
    assert not page.locator('.game-flight').count()
    fits()
    click('resume-games')
    listen()
    page.evaluate('''async () => {
        await Snd.load();
        window.previewNotes=[];
        Snd.pluck=(m,t)=>previewNotes.push([m,t]);
    }''')
    click('kid-hear')
    assert page.evaluate('previewNotes.length') == 4
    assert page.evaluate('previewNotes[3][1]-previewNotes[0][1]') < .1
    page.clock.fast_forward(1350)
    page.evaluate("play(65); strum('Fadd9')")
    assert page.locator('.game-meter').get_attribute('aria-valuenow') == '0'
    page.clock.fast_forward(400)
    for i, midi in enumerate([65,70,69,72]):
        page.evaluate('m => play(m)', midi)
        if i < 3:
            assert page.locator('.is-resting').count() == 1
            page.clock.fast_forward(1600)
    assert score() == [2, ['self','mic']]
    click('resume-games')
    listen()
    page.evaluate('play(65)')
    assert page.locator('.game-sweep').count() == 1 and '4 cordas' in page.inner_text('.game-target')
    page.evaluate("strum('C7')")
    assert page.locator('.game-meter').get_attribute('aria-valuenow') == '0'
    for i in range(4):
        page.evaluate("strum('Fadd9')")
        if i < 3:
            page.evaluate("strum('Fadd9')")
            assert '✓' in page.inner_text('.game-target') and 'Pausa' in page.inner_text('.game-target')
            assert page.locator('.game-sweep').count() == 0
            assert page.locator('.game-meter').get_attribute('aria-valuenow') == str(i+1)
            page.clock.fast_forward(1600)
    assert score() == [3, ['self','mic','mic']]
    assert page.locator('.game-summary h2').inner_text() == 'Todos os jogos concluídos!'
    assert not errors, errors
    print('All mini-game checks passed.')
