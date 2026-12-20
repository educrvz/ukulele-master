"""One-time requested Theo restoration: recovers archived Bob Marley 'One Love' progress safely, editable afterwards, searchable offline."""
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
    # Simulate Theo's state after the earlier We Will Rock You restart (One Love sits in previousJourneys).
    page.evaluate("""() => {
      const s = structuredClone(__uke.S()); s.lang = 'en';
      const wwr = SongGoal.parseSong(SONG_CATALOG.find(x => x.title === 'We Will Rock You'));
      const oneLove = SongGoal.parseSong(SONG_CATALOG.find(x => x.title === 'One Love'));
      s.appliedSetups = ['theo-one-finger-restart-2026-12-06'];
      s.goal = { title: 'We Will Rock You', artist: 'Queen', date: '2026-12-31', minutes: 5,
        skill: { tune: false, strum: false, chords: [] }, song: wwr, mastery: {}, history: [], tunedOn: null };
      s.previousJourneys = [
        { archivedAt: '2026-11-28T00:00:00Z', goal: { title: 'Older test' } },
        { archivedAt: '2026-12-06T12:00:00Z', goal: {
          title: 'One Love', artist: 'Bob Marley & The Wailers', date: '2026-12-31', minutes: 10,
          skill: { tune: false, strum: false, chords: [] }, song: oneLove,
          mastery: { hold: 2, open: 2 },
          history: [{ date: '2026-11-29', id: 'hold', result: 'easy', evidence: 'self' }],
          tunedOn: null,
        } },
      ];
      localStorage.setItem('uke-master-v1-theo', JSON.stringify(s));
    }""")
    edu = page.evaluate("localStorage.getItem('uke-master-v1')")
    page.click('#top-picker')
    page.click('.picker-card[data-profile="theo"]')
    page.wait_for_function("window.__uke && UkeProfile.id === 'theo'")
    s = page.evaluate('__uke.S()')
    assert s['goal']['title'] == 'One Love' and 'Bob Marley' in s['goal']['artist']
    assert s['goal']['mastery']['hold'] == 2 and s['goal']['mastery']['open'] == 2
    assert len(s['goal']['history']) == 1
    assert any(j.get('goal', {}).get('title') == 'We Will Rock You' for j in s['previousJourneys'])
    assert 'theo-restore-one-love-2026-12-07' in s['appliedSetups']
    assert page.evaluate("localStorage.getItem('uke-master-v1')") == edu
    # 2026-12-08: Theo's One Love has no chord needing 3+ fingers (G -> 2-finger G6), history kept.
    max_fingers = page.evaluate("""() => Math.max(...__uke.S().goal.song.sections.flatMap(s => s.bars.flat())
      .map(c => new Set(UKE.CHORDS[c].fingers.filter(f => f > 0)).size))""")
    assert max_fingers <= 2, f'Theo One Love still needs {max_fingers} fingers'
    assert page.evaluate("__uke.S().goal.song.sections.flatMap(s => s.bars.flat()).includes('G6')")
    assert 'theo-one-love-2-finger-2026-12-08' in s['appliedSetups']
    # Later edits must not be overridden on reload.
    page.click('[data-goal-act="tune-self"]')
    page.click('#lang')
    page.evaluate("""() => { const s = __uke.S(); s.goal.date = '2027-01-02'; localStorage.setItem(UkeProfile.key, JSON.stringify(s)); }""")
    page.reload()
    s = page.evaluate('__uke.S()')
    assert s['lang'] == 'pt' and s['goal']['date'] == '2027-01-02'
    assert s['goal']['mastery']['hold'] == 2 and s['goal']['title'] == 'One Love'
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
print('Theo setup checks passed: archived One Love restored, one-time marker, edits preserved, offline song search.')
