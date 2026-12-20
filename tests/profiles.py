"""Headless regression: preserve Edu's 12/18, isolate Theo including audio/backups/offline."""
import json
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/'
with sync_playwright() as p:
    browser = p.chromium.launch()
    cx = browser.new_context(viewport={'width': 390, 'height': 844})
    page = cx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base + '?date=2026-11-29')
    page.click('[data-act="lang"][data-l="en"]')
    page.click('[data-goal-act="pick-song"][data-title="Three Little Birds"]')
    page.click('#goal-setup button[type="submit"]')
    page.click('[data-goal-act="tune-self"]')
    # Synthetic fixture matching the reported position, never the real browser's data.
    page.evaluate("""() => {
      const s = __uke.S(), plan = SongGoal.plan(s.goal, '2026-11-29');
      if (plan.steps.length + 1 !== 18) throw Error('Expected 18-step fixture including tuning');
      plan.steps.slice(0, 11).forEach(step => s.goal.mastery[step.id] = 2);
      s.goal.history.push({ date: '2026-11-28', id: 'hold', title: 'Hold', result: 'easy', evidence: 'self' });
      s.previousJourneys = [{ archivedAt: '2026-11-25T12:00:00Z', goal: null, log: [] }];
      localStorage.setItem('uke-master-v1', JSON.stringify(s));
    }""")
    page.reload()
    edu = page.evaluate("localStorage.getItem('uke-master-v1')")
    page.evaluate("RecStore.put({id: 101, blob: new Blob(['edu']), d: '2026-11-29'})")
    assert page.evaluate("SongGoal.plan(__uke.S().goal, '2026-11-29').pending.length") == 6
    assert page.locator('.map-meta b').inner_text() == '12/18'
    page.click('#top-picker')
    page.click('.picker-card[data-profile="theo"]')
    page.wait_for_url('**profile=theo')
    page.wait_for_function("window.__uke && UkeProfile.id === 'theo'")
    assert page.evaluate('__uke.S().lang') == 'en'
    assert page.evaluate('__uke.S().goal.title') == 'One Love'
    assert page.evaluate('__uke.S().goal.date') == '2026-12-31'
    assert page.evaluate('__uke.S().goal.mastery') == {}
    assert page.evaluate("RecStore.all().then(a => a.length)") == 0
    assert page.evaluate("localStorage.getItem('uke-master-v1')") == edu
    page.click('[data-goal-act="tune-self"]')
    page.click('[data-goal-act="next-hold"]')
    theo_title = page.evaluate('__uke.S().goal.title')
    assert theo_title != 'Three Little Birds'
    assert page.evaluate('__uke.S().goal.mastery.hold') == 2
    page.evaluate("RecStore.put({id: 101, blob: new Blob(['theo']), d: '2026-11-29'})")
    page.reload()
    assert page.locator('#profile').input_value() == 'theo'
    assert page.evaluate('__uke.S().goal.title') == theo_title
    assert page.evaluate('__uke.S().goal.mastery.hold') == 2
    # A separate Edu tab cannot redirect Theo's writes or recordings.
    other = cx.new_page()
    other.goto(base + '?date=2026-11-29')
    assert other.evaluate("RecStore.all().then(a => a[0].blob.text())") == 'edu'
    assert other.evaluate("localStorage.getItem('uke-master-v1')") == edu
    assert page.evaluate("RecStore.all().then(a => a[0].blob.text())") == 'theo'
    page.click('#lang')
    assert other.evaluate('__uke.S().lang') == 'en'
    page.click('#lang')
    page.click('#app-nav [data-act="nav"][data-tab="diary"]')
    with page.expect_download() as dl:
        page.click('[data-act="export"]')
    backup = json.loads(open(dl.value.path()).read())
    assert dl.value.suggested_filename == 'ukulele-master-theo-2026-11-29.json'
    assert backup['learnerProfile'] == 'theo' and backup['goal']['title'] == theo_title
    # Wrong-person backup must be refused without changing either saved journey.
    saved = page.evaluate("localStorage.getItem('uke-master-v1-theo')")
    wrong = dict(json.loads(edu), learnerProfile='edu')
    page.set_input_files('#imp', {'name': 'edu.json', 'mimeType': 'application/json', 'buffer': json.dumps(wrong).encode()})
    page.wait_for_function("document.querySelector('#toast').textContent.includes('Switch to the learner')")
    assert page.evaluate("localStorage.getItem('uke-master-v1-theo')") == saved
    page.on('dialog', lambda dialog: dialog.accept())
    page.set_input_files('#imp', {'name': 'theo.json', 'mimeType': 'application/json', 'buffer': json.dumps(backup).encode()})
    page.wait_for_function("document.querySelector('#toast').textContent.includes('Backup imported')")
    assert page.evaluate("localStorage.getItem('uke-master-v1')") == edu
    page.click('#app-nav [data-act="nav"][data-tab="song"]')
    # Nino profile: independent storage, easy 1-finger Queen anthem (We Are the Champions: Fadd9 & C7 in Key F).
    theo_saved = page.evaluate("localStorage.getItem('uke-master-v1-theo')")
    page.click('#top-picker')
    page.click('.picker-card[data-profile="nino"]')
    page.wait_for_url('**profile=nino')
    page.wait_for_function("window.__uke && UkeProfile.id === 'nino'")
    assert page.evaluate('__uke.S().lang') == 'en'
    assert page.evaluate('__uke.S().goal.title') == 'We Are the Champions'
    assert page.evaluate('__uke.S().goal.artist') == 'Queen'
    assert page.evaluate('__uke.S().goal.date') == '2026-12-31'
    assert page.evaluate('__uke.S().goal.minutes') == 5
    assert page.evaluate('__uke.S().goal.mastery') == {}
    assert page.evaluate("""(() => {
      const chords = [...new Set(__uke.S().goal.song.sections.flatMap(s => s.bars.flat()))];
      return chords.length === 2 && chords.every(c => UKE.CHORDS[c].frets.filter(f => f > 0).length === 1);
    })()""")
    assert page.evaluate("RecStore.all().then(a => a.length)") == 0
    assert page.evaluate("localStorage.getItem('uke-master-v1')") == edu
    assert page.evaluate("localStorage.getItem('uke-master-v1-theo')") == theo_saved
    page.click('[data-goal-act="tune-self"]')
    page.click('[data-goal-act="next-hold"]')
    page.evaluate("RecStore.put({id: 101, blob: new Blob(['nino']), d: '2026-11-29'})")
    page.reload()
    assert page.locator('#profile').input_value() == 'nino'
    assert page.evaluate('__uke.S().goal.title') == 'We Are the Champions'
    assert page.evaluate('__uke.S().goal.mastery.hold') == 2
    assert page.evaluate("RecStore.all().then(a => a[0].blob.text())") == 'nino'
    page.click('#app-nav [data-act="nav"][data-tab="diary"]')
    with page.expect_download() as nino_dl:
        page.click('[data-act="export"]')
    nino_backup = json.loads(open(nino_dl.value.path()).read())
    assert nino_dl.value.suggested_filename == 'ukulele-master-nino-2026-11-29.json'
    assert nino_backup['learnerProfile'] == 'nino' and nino_backup['goal']['title'] == 'We Are the Champions'
    page.click('#app-nav [data-act="nav"][data-tab="song"]')
    # All three links work with the cached shell, including switching while offline.
    page.evaluate('navigator.serviceWorker.ready')
    page.wait_for_function('!!navigator.serviceWorker.controller')
    cx.set_offline(True)
    page.click('#top-picker')
    page.click('.picker-card[data-profile="edu"]')
    page.wait_for_function("window.__uke && UkeProfile.id === 'edu'")
    assert page.evaluate("localStorage.getItem('uke-master-v1')") == edu
    assert page.evaluate("SongGoal.plan(__uke.S().goal, '2026-11-29').pending.length") == 6
    page.click('#top-picker')
    page.click('.picker-card[data-profile="theo"]')
    page.wait_for_function("window.__uke && UkeProfile.id === 'theo'")
    assert page.evaluate('__uke.S().goal.title') == theo_title
    assert page.evaluate('__uke.S().goal.mastery.hold') == 2
    page.click('#top-picker')
    page.click('.picker-card[data-profile="nino"]')
    page.wait_for_function("window.__uke && UkeProfile.id === 'nino'")
    assert page.evaluate('__uke.S().goal.title') == 'We Are the Champions'
    assert page.evaluate('__uke.S().goal.mastery.hold') == 2
    # Amanda (adult beginner): own key, starts on Marisa Monte's Ainda Bem in Portuguese, touches nobody else.
    others = page.evaluate("['uke-master-v1','uke-master-v1-theo','uke-master-v1-nino'].map(k => localStorage.getItem(k))")
    page.click('#top-picker')
    page.click('.picker-card[data-profile="amanda"]')
    page.wait_for_function("window.__uke && UkeProfile.id === 'amanda'")
    assert page.evaluate('__uke.S().goal.title') == 'Ainda Bem'
    assert page.evaluate('__uke.S().goal.artist') == 'Marisa Monte'
    assert page.evaluate('__uke.S().lang') == 'pt'
    assert page.evaluate("[...new Set(__uke.S().goal.song.sections.flatMap(s => s.bars.flat()))].sort().join()") == 'Am,Dm,E7,F,G'
    assert page.evaluate("JSON.parse(localStorage.getItem('uke-master-v1-amanda')).appliedSetups.includes('amanda-ainda-bem-2026-12-09')")
    assert page.evaluate("['uke-master-v1','uke-master-v1-theo','uke-master-v1-nino'].map(k => localStorage.getItem(k))") == others
    assert not errors, errors
    browser.close()
print('All profile checks passed: Edu 12/18, Theo, Nino & Amanda isolated (songs/check-ins/recordings/reload/tabs/backups/offline).')
