"""One-time requested Theo setup: history-safe, editable afterwards, searchable offline."""
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/'
with sync_playwright() as p:
    browser = p.chromium.launch()
    cx = browser.new_context(viewport={'width': 390, 'height': 844})
    page = cx.new_page()
    page.goto(base)
    page.click('[data-act="lang"][data-l="en"]')
    page.click('[data-goal-act="pick-song"][data-title="Three Little Birds"]')
    page.click('#goal-setup button[type="submit"]')
    # Simulate Theo's existing test song. Preserve its history and older archives.
    page.evaluate("""() => {
      const s = structuredClone(__uke.S()); s.lang = 'pt';
      s.appliedSetups = ['one-love-2026-12-31'];
      s.goal.title = 'One Love'; s.goal.artist = 'Bob Marley & The Wailers';
      s.goal.mastery.hold = 2;
      s.goal.history.push({date:'2026-11-29',id:'hold',result:'easy',evidence:'self'});
      s.previousJourneys = [{archivedAt:'2026-11-28T00:00:00Z',goal:{title:'Older test'}}];
      localStorage.setItem('uke-master-v1-theo', JSON.stringify(s));
    }""")
    edu = page.evaluate("localStorage.getItem('uke-master-v1')")
    page.select_option('#profile', 'theo')
    page.wait_for_function("window.__uke && UkeProfile.id === 'theo'")
    s = page.evaluate('__uke.S()')
    assert s['lang'] == 'en' and s['goal']['date'] == '2026-12-31'
    assert s['goal']['title'] == 'We Will Rock You' and s['goal']['minutes'] == 5
    assert s['goal']['song']['tempo'] == 60
    assert page.evaluate("SongGoal.plan(__uke.S().goal, '2026-12-06').steps.filter(s => s.kind === 'chord').map(s => s.chord)") == ['Am', 'C']
    assert page.evaluate("__uke.S().goal.song.sections.flatMap(s => s.bars.flat()).every(id => new Set(UKE.CHORDS[id].fingers.filter(Boolean)).size <= 1)")
    assert s['goal']['mastery'] == {} and s['goal']['history'] == []
    assert len(s['previousJourneys']) == 2
    assert s['previousJourneys'][1]['goal']['mastery']['hold'] == 2
    assert len(s['previousJourneys'][1]['goal']['history']) == 1
    assert s['goal']['song']['coverage'] == 'excerpt'
    assert page.evaluate("localStorage.getItem('uke-master-v1')") == edu
    page.click('[data-goal-act="tune-self"]')
    page.click('[data-goal-act="next-hold"]')
    page.click('#lang')  # Later choices must not be overridden by the setup again.
    page.evaluate("""() => { const s = __uke.S(); s.goal.date = '2027-01-02'; localStorage.setItem(UkeProfile.key, JSON.stringify(s)); }""")
    page.reload()
    s = page.evaluate('__uke.S()')
    assert s['lang'] == 'pt' and s['goal']['date'] == '2027-01-02'
    assert s['goal']['mastery']['hold'] == 2 and len(s['previousJourneys']) == 2
    # The restart marker persists, and the new journey is not reset on reload.
    assert 'theo-one-finger-restart-2026-12-06' in s['appliedSetups']
    page.reload()
    assert page.evaluate('__uke.S().goal.mastery.hold') == 2
    assert page.evaluate('__uke.S().lang') == 'pt'
    assert page.evaluate('__uke.S().goal.date') == '2027-01-02'
    assert page.evaluate('__uke.S().previousJourneys.length') == 2
    # Bundled search stays available when external search fails.
    page.on('dialog', lambda d: d.accept())
    page.click('#top-song')
    page.click('[data-goal-act="remove"]')
    page.evaluate("""() => { const old = fetch; window.fetch = (url, opts) => String(url).includes('/api/search') ? Promise.reject(Error('offline')) : old(url, opts); }""")
    page.fill('#song-search', 'One Love Bob Marley')
    page.wait_for_timeout(600)
    assert page.locator('.song-result:not(.web)').count() == 1
    assert 'Bob Marley' in page.locator('.song-result:not(.web)').inner_text()
    page.locator('.song-result:not(.web)').click()
    page.click('#goal-setup button[type="submit"]')
    assert page.evaluate('__uke.S().goal.song.title') == 'One Love'
    assert page.evaluate("localStorage.getItem('uke-master-v1')") == edu
    browser.close()
print('Theo setup checks passed: one-finger restart, archived history, one-time settings, new progress, offline song search.')
