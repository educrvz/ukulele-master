"""Headless regression: learners added in the app or by invite link get their own isolated storage;
built-in learners (Edu, Theo, Nino, Amanda) are untouched."""
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/'
ok = []
def check(cond, msg):
    assert cond, msg
    ok.append(msg)

with sync_playwright() as p:
    browser = p.chromium.launch()
    cx = browser.new_context(viewport={'width': 390, 'height': 844})
    page = cx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base + '?date=2026-12-15')
    page.click('[data-act="lang"][data-l="en"]')
    page.click('[data-goal-act="pick-song"][data-title="Three Little Birds"]')
    page.click('#goal-setup button[type="submit"]')
    edu = page.evaluate("localStorage.getItem('uke-master-v1')")

    opts = page.eval_on_selector_all('#profile option', 'o => o.map(x => x.value)')
    check(opts[:4] == ['edu', 'theo', 'nino', 'amanda'] and opts[-1] == '__add', 'picker lists the 4 built-in learners + Add')

    # Add a young kid from the top picker.
    page.click('#top-picker')
    page.click('#peek [data-act="add-learner"]')
    page.wait_for_selector('#learner-add')
    check(page.locator('#profile').input_value() == 'edu', 'picker snaps back while the dialog is open')
    page.fill('#learner-add input[name="name"]', 'Lúcas')
    page.check('#learner-add input[value="kid-explorer"]')
    page.click('#learner-add button[type="submit"]')
    page.wait_for_url('**profile=lucas')
    page.wait_for_function("window.__uke && UkeProfile.id === 'lucas'")
    check(page.evaluate('UkeProfile.name') == 'Lúcas', 'accented name kept, id slugged')
    check(page.evaluate('UkeProfile.kid') is True and page.evaluate('UkeProfile.mode') == 'kid-explorer', 'young kid gets kid-explorer mode')
    check(page.evaluate('UkeProfile.key') == 'uke-master-v1-lucas', 'own localStorage key')
    check(page.evaluate('UkeProfile.recordings') == 'uke-master-lucas', 'own recordings database')
    check(page.evaluate("localStorage.getItem('uke-master-v1')") == edu, "Edu's storage untouched")
    check(page.evaluate('__uke.S().goal') in (None, {}) or not page.evaluate('__uke.S().onboarded'), 'new learner starts onboarding')
    page.click('[data-act="lang"][data-l="pt"]')
    page.click('[data-goal-act="pick-song"] >> nth=0')
    page.click('#goal-setup button[type="submit"]')
    page.reload()
    page.wait_for_function("window.__uke && UkeProfile.id === 'lucas'")
    check(page.evaluate('__uke.S().onboarded') is True, 'new learner progress survives reload')
    check(page.locator('#profile').input_value() == 'lucas', 'picker shows the new learner')

    # Same name again gets a distinct id.
    page.click('#top-picker')
    page.click('#peek [data-act="add-learner"]')
    page.fill('#learner-add input[name="name"]', 'Lucas')
    page.click('#learner-add button[type="submit"]')
    page.wait_for_url('**profile=lucas-2')
    check(page.evaluate('UkeProfile.id') == 'lucas-2', 'duplicate name gets a new id, never shares storage')

    # Invite link opens on another device and creates the learner there.
    link = page.evaluate("UkeProfile.invite('lucas')")
    check('profile=lucas' in link and 'kid=1' in link and 'name=' in link, 'invite link carries id, name and kid mode')
    other = browser.new_context(viewport={'width': 390, 'height': 844}).new_page()
    other.on('pageerror', lambda e: errors.append(str(e)))
    other.goto(link.replace('http://127.0.0.1:8765/', base))
    other.wait_for_function("window.__uke && UkeProfile.id === 'lucas'")
    check(other.evaluate('UkeProfile.name') == 'Lúcas' and other.evaluate('UkeProfile.kid') is True, 'invite link sets up the learner on a fresh device')
    check(other.evaluate("JSON.parse(localStorage.getItem('uke-learners')).length") == 1, 'fresh device registry holds only the invited learner')

    # Hostile names never reach the page as markup.
    evil = other.context.new_page()
    evil.goto(base + '?profile=zed&name=%3Cimg%20src%3Dx%20onerror%3D%22window.pwned%3D1%22%3E')
    evil.wait_for_function("window.__uke && UkeProfile.id === 'zed'")
    check('<' not in evil.evaluate('UkeProfile.name') and not evil.evaluate('window.pwned'), 'markup stripped from invited names')

    # Built-in ids cannot be overwritten through the registry.
    check(page.evaluate("UkeProfile.add({id: 'theo', name: 'X'})") is None, 'built-in ids are reserved')

    # Mac hand-off carries custom learners and the registry.
    keys = page.evaluate('UkeTransfer.keys()')
    check('uke-master-v1-lucas' in keys and 'uke-learners' in keys and 'uke-master-v1' in keys, 'Mac hand-off includes custom learners and the registry')

    # Desktop sidebar shows custom learners and the add button.
    desk = browser.new_context(viewport={'width': 1280, 'height': 860}).new_page()
    desk.goto(base + '?profile=lucas&name=L%C3%BAcas&kid=1')
    desk.wait_for_function("window.__uke && UkeProfile.id === 'lucas'")
    desk.click('[data-act="lang"][data-l="en"]')
    desk.click('[data-goal-act="pick-song"] >> nth=0')
    desk.click('#goal-setup button[type="submit"]')
    check(desk.locator('.nav-user[data-profile="lucas"]').count() == 1, 'sidebar lists the custom learner')
    check(desk.locator('.nav-user').count() == 1, 'only the active learner is visible')
    desk.click('.nav-user')
    check(desk.locator('.picker-card').count() == 5 and desk.locator('#peek [data-act="add-learner"]').is_visible(), 'learner picker offers switch and add')

    check(not errors, f'no page errors {errors}')
    browser.close()

print(f'All learner checks passed ({len(ok)}): add in app, invite link, isolation, sanitizing, Mac hand-off.')
