"""Headless regression: the kid tuner shows faces/arrows instead of words (driven by a synthetic A-string tone as
the microphone), adults keep the text tuner, and the session length setting stops the app with an off-screen
practice prompt that survives reloads until a grown-up holds the button."""
import math
import os
import struct
import sys
import tempfile
import wave
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/'
ok = []
def check(cond, msg):
    assert cond, msg
    ok.append(msg)

def tone(hz, path, secs=6):
    """A plucked-string-like tone (fundamental + 2 harmonics, slow decay, re-plucked every 1.5 s)."""
    sr = 48000
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        frames = bytearray()
        for n in range(sr * secs):
            t = n / sr
            env = math.exp(-1.2 * (t % 1.5))
            v = env * (0.6 * math.sin(2 * math.pi * hz * t) + 0.25 * math.sin(4 * math.pi * hz * t) + 0.1 * math.sin(6 * math.pi * hz * t))
            frames += struct.pack('<h', int(max(-1, min(1, v)) * 20000))
        w.writeframes(bytes(frames))

tmp = tempfile.mkdtemp()
flat, good = os.path.join(tmp, 'flat.wav'), os.path.join(tmp, 'good.wav')
tone(430.0, flat)   # A string ~40 cents low
tone(440.0, good)   # A string in tune

def mic_browser(p, wav):
    return p.chromium.launch(args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
                                   f'--use-file-for-fake-audio-capture={wav}', '--autoplay-policy=no-user-gesture-required'])

with sync_playwright() as p:
    errors = []
    # 1. Kid (Theo) + flat A string: clear 2+2 headstock peg visual + upward TIGHTEN guidance, zero bear/bird.
    b = mic_browser(p, flat)
    pg = b.new_context(viewport={'width': 390, 'height': 844}).new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(base + '?profile=theo&date=2026-12-15')
    pg.wait_for_selector('[data-goal-act="tune-verify"]')
    check(pg.locator('svg.tuner-headstock').count() == 1, 'headstock tuner visual is shown')
    body_txt = pg.locator('body').inner_text()
    check('🐻' not in body_txt and '🐦' not in body_txt, 'no confusing bear or bird icons')
    pg.click('[data-goal-act="tune-verify"]')
    pg.wait_for_selector('svg.tuner-headstock[data-tune-dir="up"]', timeout=15000)
    read = pg.locator('.tuner-read').inner_text()
    check('tighten' in read.lower() or 'aperte' in read.lower(), 'tuner clearly says to tighten peg')
    dims = pg.evaluate("({h: document.documentElement.scrollHeight, w: window.innerHeight})")
    check(dims['h'] <= dims['w'] + 2, f'headstock tuner keeps zero vertical scroll on phone: {dims}')
    b.close()

    # 2. Kid + in-tune A: headstock locks & A pad ticks.
    b = mic_browser(p, good)
    pg = b.new_context(viewport={'width': 390, 'height': 844}).new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(base + '?profile=theo&date=2026-12-15')
    pg.click('[data-goal-act="tune-verify"]')
    pg.wait_for_selector('.tpad.ok', timeout=15000)
    check(pg.locator('.tpad.ok').count() >= 1, 'in-tune string gets its tick')
    b.close()

    # 3. Adult (Edu) + flat: unified headstock tuner also gives clear tighten guidance.
    b = mic_browser(p, flat)
    pg = b.new_context(viewport={'width': 390, 'height': 844}).new_page()
    pg.goto(base + '?date=2026-12-15')
    pg.click('[data-act="lang"][data-l="en"]')
    pg.click('[data-goal-act="pick-song"][data-title="Three Little Birds"]')
    pg.click('#goal-setup button[type="submit"]')
    pg.click('[data-goal-act="tune-verify"]')
    pg.wait_for_function("document.querySelector('.tuner-read')?.innerText.toLowerCase().includes('tighten')", timeout=15000)
    check(pg.locator('svg.tuner-headstock[data-tune-dir="up"]').count() == 1, 'adults get headstock turn direction too')
    b.close()

    # 4. Session length: picker, countdown bar, hard stop, off-screen prompt, survives reload, grown-up hold.
    b = p.chromium.launch()
    cx = b.new_context(viewport={'width': 390, 'height': 844})
    pg = cx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.clock.install()
    pg.goto(base + '?profile=theo&date=2026-12-15')
    pg.click('[data-goal-act="tune-self"]')
    pg.evaluate("__uke.goTab('plan')")
    pg.click('[data-act="set-session"][data-min="1"]')
    check(pg.evaluate('__uke.S().sessionMin') == 1, 'session length saved per learner')
    check(pg.evaluate("localStorage.getItem('uke-master-v1') === null || !JSON.parse(localStorage.getItem('uke-master-v1')).sessionMin"), "Edu's settings untouched")
    pg.evaluate("__uke.goTab('song')")
    pg.mouse.click(200, 400)
    check(pg.evaluate('__uke.session.startedAt()') is not None, 'clock starts at the first tap')
    pg.clock.run_for(5000)
    check(pg.locator('#session-bar i').count() == 1, 'countdown bar is shown')
    pg.clock.run_for(60000)
    pg.wait_for_selector('#session-end')
    check(pg.locator('.se-task').inner_text().strip() != '', 'hard stop shows an off-screen practice prompt')
    check(pg.evaluate('__uke.S().sessionDone') == '2026-12-15', 'stop is remembered for today')
    pg.click('[data-act="session-done"]')
    check('👋' in pg.locator('#session-end').inner_text(), '"I did it" ends with see you tomorrow')
    pg.reload()
    pg.wait_for_selector('#session-end')
    check(True, 'stop screen comes back after a reload')
    pg.locator('#se-adult').dispatch_event('pointerdown')
    pg.clock.run_for(500)
    pg.locator('#se-adult').dispatch_event('pointerup')
    check(pg.locator('#session-end').count() == 1, 'a quick tap does not lift the stop')
    pg.locator('#se-adult').dispatch_event('pointerdown')
    pg.clock.run_for(2100)
    pg.wait_for_selector('#session-end', state='detached')
    check(pg.evaluate("'sessionDone' in __uke.S()") is False, 'a 2-second grown-up hold lifts the stop')
    evs = pg.evaluate("UkeLog.all().filter(e => e.ev === 'session').map(e => e.d.action)")
    check(all(a in evs for a in ('set', 'start', 'end', 'offscreen-done', 'adult-extend')), 'session events are logged')
    pg.evaluate("__uke.goTab('plan')")
    pg.click('[data-act="set-session"][data-min="0"]')
    check(pg.evaluate('__uke.S().sessionMin') == 0, 'session limit can be turned off')
    b.close()

    # 5. Two days: a child stopped by the limit on day 1 gets a fresh limit on day 2 (a stale stop from the day
    #    before must neither lock the app nor switch the timer off).
    b = p.chromium.launch()
    cx = b.new_context(viewport={'width': 390, 'height': 844})
    pg = cx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.clock.install()
    pg.goto(base + '?profile=theo&date=2026-12-15')
    pg.click('[data-goal-act="tune-self"]')
    pg.evaluate("__uke.goTab('plan')")
    pg.click('[data-act="set-session"][data-min="1"]')
    pg.evaluate("__uke.goTab('song')")
    pg.mouse.click(200, 400)
    pg.clock.run_for(61000)
    pg.wait_for_selector('#session-end')
    pg.click('[data-act="session-done"]')
    pg.reload()
    pg.wait_for_selector('#session-end')
    pg.mouse.click(200, 400)
    check(pg.evaluate('__uke.session.startedAt()') is None, 'day 1: a reload stays locked and no new clock starts')
    pg.goto(base + '?profile=theo&date=2026-12-16')
    pg.wait_for_selector('[data-goal-act="tune-verify"]')
    check(pg.locator('#session-end').count() == 0, 'day 2: the app opens without the stop screen')
    check(pg.evaluate('__uke.session.startedAt()') is None, 'day 2: the clock waits for the first tap')
    pg.mouse.click(200, 400)
    check(pg.evaluate('__uke.session.startedAt()') is not None, 'day 2: the first tap starts a fresh clock')
    pg.clock.run_for(5000)
    check(pg.locator('#session-bar i').count() == 1, 'day 2: the countdown bar is back')
    pg.clock.run_for(60000)
    pg.wait_for_selector('#session-end')
    check(pg.evaluate('__uke.S().sessionDone') == '2026-12-16', 'day 2: the limit stops the app again and is remembered for day 2')
    pg.reload()
    pg.wait_for_selector('#session-end')
    check(True, 'day 2: a reload after the second stop stays locked')
    b.close()

    check(not errors, f'no page errors {errors}')

print(f'All kid tuner and session checks passed ({len(ok)}).')
