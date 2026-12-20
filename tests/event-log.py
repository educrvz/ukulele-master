"""Headless regression for js/log.js: per-learner event log, error capture, sending to a mocked /api/log,
offline queueing, backup export/import and the feedback button."""
import json
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/'
ok = []
def check(cond, msg):
    assert cond, msg
    ok.append(msg)

with sync_playwright() as p:
    browser = p.chromium.launch()
    cx = browser.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True)
    posts = []
    status = {'code': 202}
    def api(route):
        if status['code'] == 0:
            route.abort(); return
        posts.append(json.loads(route.request.post_data))
        route.fulfill(status=status['code'], content_type='application/json', body='{}')
    cx.route('**/api/log', api)
    cx.route('**/api/feedback', lambda r: r.fulfill(status=202, content_type='application/json', body='{"ok":true,"savedDb":true}'))
    page = cx.new_page()
    page.goto(base + '?date=2026-12-15')
    page.evaluate("localStorage.setItem('uke-log-force', '1')")
    page.reload()
    page.click('[data-act="lang"][data-l="en"]')
    page.click('[data-goal-act="pick-song"][data-title="Three Little Birds"]')
    page.click('#goal-setup button[type="submit"]')
    page.click('[data-goal-act="tune-self"]')

    evs = page.evaluate('UkeLog.all().map(e => e.ev)')
    check('open' in evs, 'app open is logged')
    check('checkin' in evs, 'tuning check-in is logged')
    ci = page.evaluate("UkeLog.all().find(e => e.ev === 'checkin')")
    check(ci['d']['song'] == 'Three Little Birds' and ci['d']['step'] == 'tuning' and ci['d']['evidence'] == 'self', 'check-in carries song, step and evidence')
    check(page.evaluate("Object.keys(localStorage).includes('uke-log-edu')"), "Edu's log lives in uke-log-edu")

    # Errors are captured, with a flood limit.
    page.evaluate("setTimeout(() => { throw new Error('boom-test') }, 0)")
    page.evaluate("void Promise.reject(new Error('reject-test'))")
    page.wait_for_function("UkeLog.all().filter(e => e.ev === 'error').length >= 2")
    msgs = page.evaluate("UkeLog.all().filter(e => e.ev === 'error').map(e => e.d.message)")
    check(any('boom-test' in m for m in msgs) and any('reject-test' in m for m in msgs), 'uncaught errors and rejections are logged')
    page.evaluate("for (let i = 0; i < 40; i++) UkeLog.error('js', 'loop ' + i)")
    check(page.evaluate("UkeLog.all().filter(e => e.ev === 'error').length") <= 20, 'error flood is capped')

    # Sending: batches reach /api/log with profile and device; then nothing is pending.
    page.evaluate('UkeLog.flush()')
    page.wait_for_function('UkeLog.pending() === 0', timeout=15000)
    check(len(posts) >= 1 and posts[0]['profile'] == 'edu' and posts[0]['device'] and len(posts[0]['events']) <= 25, 'batches are sent with profile and device, max 25')

    # Offline or server errors keep events queued.
    status['code'] = 503
    page.evaluate("UkeLog.log('feedback', {mood: 'up'})")
    page.evaluate('UkeLog.flush()')
    page.wait_for_timeout(500)
    check(page.evaluate('UkeLog.pending()') >= 1, 'a 503 keeps events queued')
    status['code'] = 0
    page.evaluate('UkeLog.flush()')
    page.wait_for_timeout(500)
    check(page.evaluate('UkeLog.pending()') >= 1, 'a network failure keeps events queued')
    status['code'] = 202
    page.evaluate('UkeLog.flush()')
    page.wait_for_function('UkeLog.pending() === 0', timeout=15000)
    check(True, 'queued events go out once the server is back')

    # Feedback button
    page.click('#top-feedback')
    page.wait_for_selector('#feedback-form')
    page.click('.fb-thumb:has(input[value="down"])')
    page.fill('#feedback-form textarea', 'the tuner is confusing')
    page.click('#feedback-form button[type="submit"]')
    page.wait_for_selector('#feedback-form', state='hidden')
    fb = page.evaluate("UkeLog.all().filter(e => e.ev === 'feedback').pop()")
    check(fb['d']['mood'] == 'down' and fb['d']['note'] == 'the tuner is confusing' and fb['d']['song'] == 'Three Little Birds', 'feedback logs mood, note, screen and song')
    check(page.locator('#peek[open]').count() == 0, 'feedback dialog closes after sending')

    # Backup export includes the event log; import never puts it into practice state.
    page.click('#app-nav [data-act="nav"][data-tab="diary"]') if page.locator('#app-nav [data-tab="diary"]').is_visible() else page.click('[data-act="nav"][data-tab="diary"]')
    with page.expect_download() as dl:
        page.click('[data-act="export"]')
    data = json.loads(open(dl.value.path()).read())
    check(isinstance(data.get('eventLog'), list) and any(e['ev'] == 'feedback' for e in data['eventLog']), 'backup carries the event log')
    page.once('dialog', lambda d: d.accept())
    page.set_input_files('#imp', files=[{'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(data).encode()}])
    page.wait_for_timeout(400)
    check('eventLog' not in page.evaluate('__uke.S()'), 'imported backup does not store eventLog in practice state')

    # Each learner has their own log.
    page.goto(base + '?profile=theo&date=2026-12-15')
    page.wait_for_function("window.UkeLog && UkeProfile.id === 'theo'")
    page.wait_for_function("UkeLog.all().some(e => e.ev === 'open')")
    check(page.evaluate("UkeLog.all().every(e => e.ev !== 'feedback')"), "Theo's log is separate from Edu's")

    # Local runs without the force flag never send.
    clean = browser.new_context().new_page()
    sent = []
    clean.route('**/api/log', lambda r: (sent.append(1), r.fulfill(status=202, body='{}')))
    clean.goto(base + '?date=2026-12-15')
    clean.wait_for_function("window.UkeLog && UkeLog.all().length > 0")
    clean.evaluate('UkeLog.flush()')
    clean.wait_for_timeout(500)
    check(not sent, 'local test runs never send')
    browser.close()

print(f'All logging checks passed ({len(ok)}).')
