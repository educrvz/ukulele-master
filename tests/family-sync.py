"""Headless regression: ?join= QR login, cartoon avatar picker, Lucas toddler mode, remembered device user, cross-device cloud sync, voice feedback UI, and logout."""
import json
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/'
checks = []

def to_picker(pg, timeout=8000):
    """After a join the one-time sticker guide may come first; confirm it and land on the picker."""
    pg.wait_for_selector('.picker-dlg, .sticker-setup-dlg', timeout=timeout)
    if pg.locator('.sticker-setup-dlg').count():
        pg.locator('.sticker-setup-dlg [data-act="sticker-done"]').click()
        pg.wait_for_selector('.picker-dlg', timeout=timeout)


def check(cond, msg):
    assert cond, msg
    checks.append(msg)

DEIA_FAMILY = {
    'id': 'deia',
    'name': 'Família Deia',
    'joinCode': 'DEIA-UKE',
    'defaultLang': 'pt',
    'email': '',
    'extraEmails': [],
}
DEIA_LEARNERS = [
    {'id': 'deia', 'name': 'Deia', 'role': 'adult', 'age': None, 'mode': 'mastery', 'kid': False, 'toddler': False, 'avatarUrl': 'avatars/deia.svg', 'emoji': '🌼', 'sortOrder': 0},
    {'id': 'augusto', 'name': 'Augusto', 'role': 'adult', 'age': None, 'mode': 'mastery', 'kid': False, 'toddler': False, 'avatarUrl': 'avatars/augusto.svg', 'emoji': '🎸', 'sortOrder': 1},
    {'id': 'julia', 'name': 'Julia', 'role': 'kid', 'age': 8, 'mode': 'kid-builder', 'kid': True, 'toddler': False, 'avatarUrl': 'avatars/julia.svg', 'emoji': '⭐', 'sortOrder': 2},
    {'id': 'lucas', 'name': 'Lucas', 'role': 'kid', 'age': 2, 'mode': 'kid-toddler', 'kid': True, 'toddler': True, 'avatarUrl': 'avatars/lucas.svg', 'emoji': '🧸', 'sortOrder': 3},
]

cloud_states = {
    'deia': {'lang': 'pt', 'onboarded': True, 'journeyVersion': 3, 'updatedAt': '2026-12-18T12:00:00Z', 'goal': {'title': 'Ainda Bem', 'artist': 'Marisa Monte', 'date': '2027-03-31', 'minutes': 10, 'skill': {'tune': False, 'strum': False, 'chords': []}, 'mastery': {}, 'history': [], 'tunedOn': None}},
    'augusto': {'lang': 'pt', 'onboarded': True, 'journeyVersion': 3, 'updatedAt': '2026-12-18T12:00:00Z', 'goal': {'title': 'Three Little Birds', 'artist': 'Bob Marley & The Wailers', 'date': '2027-03-31', 'minutes': 10, 'skill': {'tune': False, 'strum': False, 'chords': []}, 'mastery': {}, 'history': [], 'tunedOn': None}},
    'julia': {'lang': 'pt', 'onboarded': True, 'journeyVersion': 3, 'updatedAt': '2026-12-18T12:00:00Z', 'goal': {'title': 'Asa Branca (Baião)', 'artist': 'Luiz Gonzaga (Excerpt)', 'date': '2027-03-31', 'minutes': 5, 'kidArrange': 'kid-builder', 'skill': {'tune': False, 'strum': False, 'chords': []}, 'mastery': {}, 'history': [], 'tunedOn': None}},
    'lucas': {'lang': 'pt', 'onboarded': True, 'journeyVersion': 3, 'updatedAt': '2026-12-18T12:00:00Z', 'goal': {'title': 'O Sapo Não Lava o Pé', 'artist': 'Tradicional (1 dedo)', 'date': '2027-03-31', 'minutes': 5, 'skill': {'tune': False, 'strum': False, 'chords': []}, 'mastery': {}, 'history': [], 'tunedOn': None}},
}

feedback_posts = []
feedback_auth = []
link_posts = []
sync_posts = []

def attach_routes(cx):
    def handle_auth(route):
        req = route.request
        url = req.url
        if 'action=me' in url:
            has_tok = 'Bearer tok-deia' in (req.headers.get('authorization', '') or '')
            if has_tok:
                route.fulfill(status=200, content_type='application/json', body=json.dumps({
                    'authenticated': True, 'syncConfigured': True, 'emailOtpReady': False,
                    'family': DEIA_FAMILY, 'learners': DEIA_LEARNERS,
                }))
            else:
                route.fulfill(status=200, content_type='application/json', body=json.dumps({'authenticated': False, 'syncConfigured': True, 'emailOtpReady': False}))
            return
        if 'action=join' in url and json.loads(req.post_data or '{}').get('code') == 'WRONG-UKE':
            route.fulfill(status=429, content_type='application/json', body=json.dumps({'error': 'too_many_attempts', 'retryAfterMin': 15}))
            return
        if 'action=link-email' in url:
            body = json.loads(req.post_data or '{}')
            link_posts.append(body)
            if body.get('email') == 'taken@example.com':
                route.fulfill(status=409, content_type='application/json', body='{"error":"email_in_use"}')
            elif not body.get('code'):
                route.fulfill(status=200, content_type='application/json', body='{"ok":true,"pending":true}')
            else:
                route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'email': body['email'], 'extraEmails': [body['email']]}))
            return
        if 'action=join' in url:
            route.fulfill(status=200, content_type='application/json', body=json.dumps({
                'family': DEIA_FAMILY, 'learners': DEIA_LEARNERS, 'sessionToken': 'tok-deia',
            }))
            return
        if 'action=logout' in url:
            route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
            return
        route.fulfill(status=400, content_type='application/json', body='{"error":"unknown"}')

    def handle_sync(route):
        req = route.request
        if req.method == 'GET':
            rows = [{**l, 'state': cloud_states[l['id']]} for l in DEIA_LEARNERS]
            route.fulfill(status=200, content_type='application/json', body=json.dumps({'familyId': 'deia', 'learners': rows}))
            return
        if req.method == 'POST':
            body = json.loads(req.post_data or '{}')
            lid = body['learnerId']
            cloud_states[lid] = body['state']
            sync_posts.append(lid)
            route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'state': body['state']}))
            return

    def handle_feedback(route):
        feedback_posts.append(json.loads(route.request.post_data or '{}'))
        feedback_auth.append(route.request.headers.get('authorization', ''))
        saved = len(feedback_posts) > 1
        route.fulfill(status=202, content_type='application/json', body=json.dumps({'ok': True, 'savedDb': saved, 'hasAudio': saved and bool(feedback_posts[-1].get('audioBase64'))}))

    cx.route('**/api/auth**', handle_auth)
    cx.route('**/api/sync**', handle_sync)
    cx.route('**/api/feedback**', handle_feedback)

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    # Device 1 (Phone): scan Christmas QR token -> Who's playing? picker -> Lucas (toddler) -> Julia (remembers last user)
    cx1 = browser.new_context(viewport={'width': 390, 'height': 844})
    attach_routes(cx1)
    pg = cx1.new_page()
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(base + '?join=DEIA_QR_TEST_TOKEN')
    to_picker(pg)
    check('join=' not in pg.url, 'QR join token stripped cleanly from URL')
    check(pg.locator('.picker-card').count() == 4, 'Who is playing modal renders all 4 Deia family cards')
    check(pg.locator('.picker-card img[src="avatars/lucas.svg"]').count() == 1, 'cartoon avatar images load in picker')

    # Pick Lucas (age 2 toddler): skips tuner completely & shows 4 giant open-string pads with zero scroll
    pg.click('.picker-card[data-profile="lucas"]')
    pg.wait_for_url('**profile=lucas')
    pg.wait_for_function("window.__uke && UkeProfile.id === 'lucas' && UkeProfile.toddler === true")
    check(pg.locator('.toddler-pad').count() == 4, 'Lucas age-2 mode skips tuner and opens 4 giant string pads')
    dims = pg.evaluate("({h: document.documentElement.scrollHeight, w: window.innerHeight})")
    check(dims['h'] <= dims['w'] + 2, f'toddler mode fits 390x844 phone with zero scroll: {dims}')
    pg.click('.toddler-pad[data-s="0"]')
    check(pg.locator('.toddler-stars b').inner_text() == '1', 'toddler string tap increments sparkle counter')

    # Switch to Julia -> reload root URL -> device remembers Julia!
    pg.click('#top-picker')
    pg.click('.picker-card[data-profile="julia"]')
    pg.wait_for_url('**profile=julia')
    pg.wait_for_function("window.__uke && UkeProfile.id === 'julia'")
    pg.goto(base)
    pg.wait_for_function("window.__uke && UkeProfile.id === 'julia'")
    check(pg.evaluate("UkeProfile.id === 'julia' && __uke.S().goal.title === 'Asa Branca (Baião)'"), 'device remembers Julia across visits and hydrates her song')

    # Record practice on Julia -> pushed to /api/sync
    pg.click('[data-goal-act="tune-self"]')
    pg.click('[data-goal-act="next-hold"]')
    pg.wait_for_timeout(1600)
    check('julia' in sync_posts, 'Julia progress auto-pushes to /api/sync')

    # Device 2 (another phone) logs in with Family Code DEIA-UKE -> pulls Julia's progress!
    cx2 = browser.new_context(viewport={'width': 390, 'height': 844})
    attach_routes(cx2)
    pg2 = cx2.new_page()
    pg2.on('pageerror', lambda e: errors.append(str(e)))
    pg2.goto(base)
    pg2.click('#top-picker')
    pg2.click('#peek [data-act="open-account"]')
    pg2.fill('#acc-code-form input[name="code"]', 'WRONG-UKE')
    pg2.click('#acc-code-form button[type="submit"]')
    pg2.wait_for_selector('#acc-code-msg:not(:empty)')
    msg429 = pg2.inner_text('#acc-code-msg')
    check('15' in msg429 and 'QR' in msg429, f'throttled code shows wait-or-scan-QR message: {msg429}')
    pg2.fill('#acc-code-form input[name="code"]', 'DEIA-UKE')
    pg2.click('#acc-code-form button[type="submit"]')
    to_picker(pg2)
    pg2.click('.picker-card[data-profile="julia"]')
    pg2.wait_for_function("window.__uke && UkeProfile.id === 'julia'")
    check(pg2.evaluate("__uke.S().goal.mastery.hold === 2"), 'Device 2 reflects progress synced from Device 1')

    # Voice feedback UI present & submits cleanly
    pg2.click('#top-feedback')
    pg2.wait_for_selector('#fb-rec-btn')
    pg2.click('.fb-thumb:has(input[value="up"])')
    pg2.fill('#feedback-form textarea', 'Easy login')
    pg2.click('#feedback-form button[type="submit"]')
    pg2.wait_for_timeout(300)
    check(len(feedback_posts) == 1 and feedback_posts[0]['familyId'] == 'deia', 'Feedback posts familyId and note')
    check(feedback_auth[0] == 'Bearer tok-deia', f'Feedback sends the family session: {feedback_auth}')

    pg2.wait_for_selector('#fb-status:not(:empty)')
    check(pg2.input_value('#feedback-form textarea') == 'Easy login', 'Unconfirmed delivery keeps the draft')
    pg2.click('#feedback-form button[type="submit"]')
    pg2.wait_for_selector('#feedback-form', state='hidden')
    check(len(feedback_posts) == 2, 'Confirmed retry closes the dialog')

    pg2.click('#top-feedback')
    pg2.click('.fb-thumb:has(input[value="down"])')
    pg2.click('#fb-rec-btn')
    pg2.wait_for_selector('#fb-rec-btn.listening')
    check(pg2.is_disabled('#feedback-form [type="submit"]'), 'Cannot send an unfinished recording')
    pg2.wait_for_timeout(650)
    pg2.click('#fb-rec-btn')
    pg2.wait_for_selector('#fb-voice-preview audio')
    pg2.click('#feedback-form [type="submit"]')
    pg2.wait_for_selector('#feedback-form', state='hidden')
    check(len(feedback_posts[-1]['audioBase64']) > 100, 'Recorded sample included in confirmed submission')

    # Linking a parent email needs a code sent to that address; errors are explained
    pg2.click('#top-picker')
    pg2.click('#peek [data-act="open-account"]')
    pg2.wait_for_selector('#acc-link-email-form')
    check(pg2.locator('#acc-link-otp').is_hidden(), 'link-email code box starts hidden')
    pg2.fill('#acc-link-email-form input[name="email"]', 'taken@example.com')
    pg2.click('#acc-link-email-form button.ghost[type="submit"]')
    pg2.wait_for_selector('#acc-link-msg:not(:empty)')
    taken_msg = pg2.inner_text('#acc-link-msg')
    check('outra família' in taken_msg or 'another family' in taken_msg, f'email in use is explained: {taken_msg}')
    pg2.fill('#acc-link-email-form input[name="email"]', 'deia@example.com')
    pg2.click('#acc-link-email-form button.ghost[type="submit"]')
    pg2.wait_for_selector('#acc-link-otp:not([hidden])')
    check(link_posts[-1] == {'email': 'deia@example.com'}, f'first step sends only the email: {link_posts[-1]}')
    pg2.fill('#acc-link-otp input[name="otp"]', '123456')
    pg2.click('#acc-link-otp button[type="submit"]')
    pg2.wait_for_function("document.querySelector('#acc-link-msg').textContent.includes('✓')")
    check(link_posts[-1] == {'email': 'deia@example.com', 'code': '123456'}, f'second step sends the code: {link_posts[-1]}')
    check(pg2.evaluate("JSON.parse(localStorage.getItem('uke-auth')).family.email") == 'deia@example.com', 'linked email saved after the code')
    pg2.click('#peek [data-act="closepeek"]')

    # Log out clears session cleanly
    pg2.click('#top-picker')
    pg2.click('#peek [data-act="open-account"]')
    pg2.click('#peek [data-act="logout"]')
    pg2.wait_for_function("window.__uke && !UkeProfile.signedIn && UkeProfile.id === 'edu'")
    check(pg2.evaluate("localStorage.getItem('uke-auth') === null"), 'Log out clears uke-auth cleanly')

    check(not errors, f'zero page errors: {errors}')
    browser.close()

print(f'All family sync checks passed ({len(checks)}).')
