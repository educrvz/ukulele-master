"""Brave web-app -> native Mac app progress hand-off (2026-12-08).
Builds ukulelemaster://import#... in one browser context (the Brave side) and replays it as
#uke-import-all=... in a fresh context (the Mac app side): all three learners must arrive intact."""
import sys
from urllib.parse import quote
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/'
MAC_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15 UkuleleMasterMac/5.4'
BRAVE_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36'
ok = True
def check(name, cond):
    global ok
    print(('PASS ' if cond else 'FAIL ') + name); ok = ok and bool(cond)

with sync_playwright() as p:
    browser = p.chromium.launch()
    # 1. "Brave" side: Edu with real progress, plus Theo and Nino keys.
    brave = browser.new_context(viewport={'width': 390, 'height': 844}, user_agent=BRAVE_UA)
    pg = brave.new_page()
    pg.goto(base + '?date=2026-12-08')
    pg.click('[data-act="lang"][data-l="en"]')
    pg.click('[data-goal-act="pick-song"][data-title="Three Little Birds"]')
    pg.click('#goal-setup button[type="submit"]')
    pg.click('[data-goal-act="tune-self"]')
    pg.evaluate("""() => {
      localStorage.setItem('uke-master-v1-theo', JSON.stringify({ lang: 'en', onboarded: true, goal: { title: 'One Love', history: [{ id: 'hold' }] } }));
      localStorage.setItem('uke-master-v1-nino', JSON.stringify({ lang: 'pt', onboarded: true, goal: { title: 'We Are the Champions' } }));
      localStorage.setItem('unrelated-key', 'must-not-travel');
    }""")
    pg.locator('[data-act="nav"][data-tab="diary"]:visible').first.click()
    check('Brave copy offers "Move my progress to the Mac app"', pg.locator('[data-act="movemac"]').count() == 1)
    stores = pg.evaluate("() => Object.fromEntries(UkeTransfer.keys().map(k => [k, localStorage.getItem(k)]))")
    url = pg.evaluate('UkeTransfer.url()')
    check('transfer URL uses ukulelemaster:// and carries exactly the 3 learner keys',
          url.startswith('ukulelemaster://import#') and sorted(stores) == ['uke-master-v1', 'uke-master-v1-nino', 'uke-master-v1-theo'])
    payload = url.split('#', 1)[1]

    # 2. "Mac app" side: fresh storage, loaded the way UkuleleMaster.swift loads it.
    mac = browser.new_context(viewport={'width': 1180, 'height': 820}, user_agent=MAC_UA)
    m = mac.new_page()
    imp = 0  # unique ?import= per hand-off, as UkuleleMaster.swift does
    imp += 1; m.goto(base + f'?date=2026-12-08&import={imp}#uke-import-all=' + payload)
    m.wait_for_function('window.__uke')
    got = m.evaluate("() => Object.fromEntries(['uke-master-v1','uke-master-v1-theo','uke-master-v1-nino'].map(k => [k, localStorage.getItem(k)]))")
    check('all three learners arrive byte-for-byte', got == stores)
    check('unrelated keys do not travel', m.evaluate("localStorage.getItem('unrelated-key')") is None)
    check('hash and ?import are cleared after import', m.evaluate('location.hash') == '' and 'import=' not in m.evaluate('location.search'))
    check('Edu lands on his song, not onboarding', m.evaluate('__uke.S().goal && __uke.S().goal.title') == 'Three Little Birds')
    m.locator('[data-act="nav"][data-tab="diary"]:visible').first.click()
    check('Mac app hides the move button', m.locator('[data-act="movemac"]').count() == 0)

    # 3. Sending again over different local progress asks first; declining keeps the Mac app's progress.
    m.evaluate("localStorage.setItem('uke-master-v1-nino', JSON.stringify({ lang: 'pt', newer: true }))")
    m.once('dialog', lambda d: d.dismiss())
    imp += 1; m.goto(base + f'?date=2026-12-08&import={imp}#uke-import-all=' + payload)
    m.wait_for_function('window.__uke')
    check('declining the replace prompt keeps existing progress', 'newer' in (m.evaluate("localStorage.getItem('uke-master-v1-nino')") or ''))
    m.once('dialog', lambda d: d.accept())
    imp += 1; m.goto(base + f'?date=2026-12-08&import={imp}#uke-import-all=' + payload)
    m.wait_for_function('window.__uke')
    check('accepting replaces it', m.evaluate("localStorage.getItem('uke-master-v1-nino')") == stores['uke-master-v1-nino'])

    # 4. A broken hand-off changes nothing.
    before = m.evaluate("localStorage.getItem('uke-master-v1')")
    imp += 1; m.goto(base + f'?date=2026-12-08&import={imp}#uke-import-all=' + quote('{"stores":{"uke-master-v1":"not json'))
    m.wait_for_function('window.__uke')
    check('broken payload is ignored', m.evaluate("localStorage.getItem('uke-master-v1')") == before)
    browser.close()

print('All Mac transfer checks passed.' if ok else 'Mac transfer checks FAILED.')
sys.exit(0 if ok else 1)
