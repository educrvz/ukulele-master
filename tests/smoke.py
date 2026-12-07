"""Headless single-screen v4 journey, zero-scroll, daily tuner, and offline PWA smoke test. Serve repo on port 8765 first."""
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/'
fails, errors = [], []

def check(name, ok, detail=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {detail}' if detail and not ok else ''))
    if not ok:
        fails.append(name)

def check_no_scroll(pg, label):
    dims = pg.evaluate("""() => {
      const stage = document.querySelector('.stage-body');
      return {
        docH: document.documentElement.scrollHeight,
        winH: window.innerHeight,
        docW: document.documentElement.scrollWidth,
        winW: window.innerWidth,
        bodyScroll: stage ? stage.scrollHeight - stage.clientHeight : 0,
      };
    }""")
    ok = dims['docH'] <= dims['winH'] + 2 and dims['docW'] <= dims['winW'] and dims['bodyScroll'] <= 4
    check(f'zero scroll on {label}', ok, str(dims))

with sync_playwright() as p:
    browser = p.chromium.launch()
    cx = browser.new_context(viewport={'width': 390, 'height': 844}, service_workers='allow')
    pg = cx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(base + '?date=2026-11-26')

    # 1. Onboarding -> Song picker
    pg.click('[data-act="lang"][data-l="en"]')
    check('song selection is first screen', pg.locator('#goal-setup').count() == 1 and pg.locator('.tabs').count() == 0)
    check('selection required', pg.locator('#goal-setup button[type="submit"]').is_disabled())
    check_no_scroll(pg, 'song picker')

    pg.click('[data-goal-act="pick-song"][data-title="Three Little Birds"]')
    pg.click('#goal-setup button[type="submit"]')
    check('Three Little Birds goal saved', pg.evaluate('__uke.S().goal.title') == 'Three Little Birds')

    # 2. Daily visual tuner front door
    check('daily tuner opens with 4 string pads & gauge', pg.locator('.tpad').count() == 4 and pg.locator('.gauge .needle').count() == 1)
    check('tuning precedes lesson check-in', pg.locator('[data-goal-act="tune-self"]').count() == 1 and pg.locator('[data-goal-act="reveal-checkin"]').count() == 0)
    check_no_scroll(pg, 'daily tuner')

    # Tap individual G string pad -> loads CC0 recorded bank
    pg.click('[data-goal-act="tune-string"][data-s="0"]')
    pg.wait_for_function("Snd.mode !== 'loading'")
    check('recorded bank loaded from string pad', pg.evaluate('Snd.mode') == 'recorded', pg.evaluate('Snd.mode'))

    # Confirm tuned (self) -> enters lesson 1 (Hold)
    pg.click('[data-goal-act="tune-self"]')
    check('foundation starts with holding', 'Hold the ukulele' in pg.locator('.lesson-title').inner_text())
    check('tuning is separate from mastery', pg.evaluate("__uke.S().goal.mastery['tune'] === undefined && __uke.S().goal.tunedOn === '2026-11-26'"))
    check('hold step uses Next button (nothing to play)', pg.locator('[data-goal-act="next-hold"]').count() == 1 and pg.locator('[data-goal-act="reveal-checkin"]').count() == 0)
    check_no_scroll(pg, 'hold lesson')

    # Tap Next on hold -> goes straight to open strings
    remaining = pg.evaluate('SongGoal.plan(__uke.S().goal, "2026-11-26").remaining')
    pg.click('[data-goal-act="next-hold"]')
    check('next on hold advances to open strings', 'open strings' in pg.locator('.lesson-title').inner_text())
    check('check-in buttons hidden until I played it', pg.locator('[data-goal-act="reveal-checkin"]').count() == 1 and pg.locator('[data-goal-act="check"]').count() == 0)
    check_no_scroll(pg, 'open strings lesson')

    # 3. 2-step check-in reveal + hard keeps lesson + reward stage
    pg.click('[data-goal-act="reveal-checkin"]')
    pg.click('[data-goal-act="check"][data-result="hard"]')
    check('reward stage shows after check-in', pg.locator('.stage-reward').count() == 1)
    check_no_scroll(pg, 'reward stage (hard)')
    pg.click('[data-goal-act="continue"]')
    check('hard check-in keeps lesson', 'open strings' in pg.locator('.lesson-title').inner_text())

    # Complete open strings (easy) -> reward -> verify Again button goes back, then Next -> downstrum
    pg.click('[data-goal-act="reveal-checkin"]')
    pg.click('[data-goal-act="check"][data-result="easy"]')
    check('reward shows weekly momentum', pg.locator('.rhythm-card').count() == 1 and '1/4' in pg.locator('.rhythm-head').inner_text())
    check('reward dock has Again (left), Done (center), Next (right)', pg.locator('.reward-dock [data-goal-act="retry-step"]').count() == 1 and pg.locator('.reward-dock [data-goal-act="done-today"]').count() == 1 and pg.locator('.reward-dock [data-goal-act="continue"]').count() == 1)
    check_no_scroll(pg, 'reward stage (easy)')
    pg.click('[data-goal-act="retry-step"]')
    check('Again returns to the exact step just practiced', 'open strings' in pg.locator('.lesson-title').inner_text())
    pg.click('[data-goal-act="back-next"]')
    check('next lesson is downstrum with finger guide', 'downstrum' in pg.locator('.lesson-title').inner_text() and pg.locator('svg.strum-guide').count() == 1)
    check('plan recalculates after check-in', pg.evaluate('SongGoal.plan(__uke.S().goal, "2026-11-26").remaining') < remaining)
    check('history distinguishes self report', pg.evaluate("__uke.S().goal.history[0].evidence === 'self'"))
    check_no_scroll(pg, 'downstrum lesson')

    # Jump to single chord & 2-chord change via Song Plan page (never hard-locked!)
    pg.click('#top-song')
    check('song plan page opens with roadmap', pg.locator('.roadmap-btn').count() >= 6)
    pg.click('[data-goal-act="jump-step"][data-step="chord:C"]')
    check('single chord shows both views side by side', pg.locator('.compact-pair svg').count() == 2)
    check_no_scroll(pg, 'single chord lesson (C)')

    pg.click('#top-song')
    pg.click('[data-goal-act="jump-step"][data-step="change:C:F"]')
    check('2-chord change shows both chord pairs', pg.locator('.pair-stack .goal-diagram').count() == 2)
    check('change play-along uses 2 strums + pause (not 4 strums)', pg.evaluate("""(() => {
      const g = __uke.S().goal;
      const step = SongGoal.songSteps(g).find((s) => s.id === 'change:C:F');
      const spec = SongGoal.playSpec(g, step);
      return spec.pat === 'D.D.....' && spec.seq.join(':') === 'C:F' && spec.bpm <= 68;
    })()"""))
    check_no_scroll(pg, '2-chord change lesson (C to F)')

    pg.click('#top-song')
    pg.click('[data-goal-act="jump-step"][data-step="section:0"]')
    check('section shows bars + active paired chord', pg.locator('.bar-chip').count() >= 2 and pg.locator('.compact-pair svg').count() == 2)
    check_no_scroll(pg, 'section lesson')

    # Full-song Playthrough / Rehearsal: all 5 sections (32 bars), section nav, and live chord swap during play-along
    pg.click('#top-song')
    pg.click('[data-goal-act="jump-step"][data-step="playthrough"]')
    check('playthrough shows section header with total bars (32 bars across 5 parts)', 'Chorus' in pg.locator('#section-label').inner_text() and '1/5' in pg.locator('#section-label').inner_text() and '32' in pg.locator('#section-label').inner_text())
    check('playSpec covers every bar of every section with no cutoff', pg.evaluate("""(() => {
      const g = __uke.S().goal;
      const step = SongGoal.songSteps(g).find((s) => s.id === 'playthrough');
      const spec = SongGoal.playSpec(g, step);
      return spec.seq.length === 32 && spec.entries.length === 32 && spec.groups.length === 5 && spec.entries[31].groupIdx === 4;
    })()"""))
    check_no_scroll(pg, 'playthrough lesson')
    pg.click('[data-goal-act="section-nav"][data-dir="1"]')
    check('section nav browses into Verse (2/5 · 7 bars)', 'Verse' in pg.locator('#section-label').inner_text() and '2/5' in pg.locator('#section-label').inner_text() and pg.locator('#section-bars .bar-chip').count() == 7)
    check_no_scroll(pg, 'playthrough Verse section')
    # Start Play along -> snaps to bar 0 (Chorus, C) and automatically swaps chord diagram live to F on bar 1
    pg.click('[data-goal-act="play"]')
    pg.wait_for_function("document.querySelector('#section-label')?.textContent.includes('1/5') && document.querySelector('#section-chord-box .goal-diagram')?.dataset.chord === 'C'", timeout=4000)
    pg.wait_for_function("document.querySelector('#section-chord-box .goal-diagram')?.dataset.chord === 'F' && document.querySelector('#section-bars .bar-chip[data-bi=\"1\"]')?.classList.contains('active-play')", timeout=6000)
    check('play-along updates chord diagram live from C to F on bar 2', True)
    pg.click('[data-goal-act="play"]')  # stop play-along cleanly

    # 4. Reload same day skips tuner; next day reopens tuner automatically!
    pg.reload()
    check('same-day reload remembers tuning', pg.locator('.stage-lesson').count() == 1)
    check('check-in survives reload', pg.evaluate("__uke.S().goal.mastery.hold === 2"))
    pg.click('#top-tune')
    check('top-bar tune button reopens tuner anytime', pg.locator('.stage-tune').count() == 1)

    pg.goto(base + '?date=2026-11-27')
    check('new day opens tuner automatically', pg.locator('.stage-tune').count() == 1 and pg.locator('.tpad').count() == 4)

    # 5. Portuguese language check
    pg.click('#lang')
    check('Portuguese tuning view', 'Afine G' in pg.locator('.stage-tune h1').inner_text())
    pg.click('[data-goal-act="tune-self"]')
    check('Portuguese lesson view', 'batida suave' in pg.locator('.lesson-title').inner_text())
    pg.click('#lang')  # back to EN

    # 6. First-class Navigation: Tools (hands-free chord changes), Diary, Dark Theme, Edit minutes
    check('primary nav exposes all 5 spaces directly', pg.locator('#app-nav .nav-btn').count() == 5)
    pg.click('#app-nav [data-act="nav"][data-tab="tools"]')
    check('one-minute changes uses hands-free mic start (not tap-every-change pad)', pg.locator('#cgstart').count() == 1 and pg.locator('#cgpad').count() == 0)
    pg.click('#app-nav [data-act="nav"][data-tab="diary"]')
    check('diary shows song check-ins', 'Hold the ukulele' in pg.locator('#view .log').inner_text())
    pg.click('[data-act="theme"][data-t="dark"]')
    check('dark theme applies', pg.evaluate("getComputedStyle(document.body).backgroundColor") == 'rgb(12, 26, 32)')
    pg.click('#top-song')
    pg.click('.goal-edit summary')
    pg.select_option('#goal-edit select[name="minutes"]', '20')
    pg.click('#goal-edit button[type="submit"]')
    check('changing minutes replans goal', pg.evaluate('__uke.S().goal.minutes') == 20)
    pg.click('#app-nav [data-act="nav"][data-tab="song"]')

    # 6b. Upgrading from v3 preserves active song, mastery, history, and previousJourneys untouched!
    pg.evaluate("""localStorage.setItem('uke-master-v1', JSON.stringify({
      lang: 'en', onboarded: true, journeyVersion: 3, journeyStartedAt: 1700000000000,
      goal: { title: 'Three Little Birds', artist: 'Bob Marley & The Wailers', date: '2026-12-20', minutes: 15,
        song: SongGoal.parseSong(SONG_CATALOG[0]), mastery: { hold: 2, open: 2 },
        history: [{ date: '2026-11-25', id: 'hold', title: 'Hold', result: 'easy', evidence: 'self' }] },
      previousJourneys: [{ archivedAt: '2026-11-24T12:00:00Z', goal: { title: 'Legacy Song', history: [] } }]
    }))""")
    pg.reload()
    check('v3 to v4 preserves history & mastery without reset', pg.evaluate("__uke.S().goal.title === 'Three Little Birds' && __uke.S().goal.mastery.open === 2 && __uke.S().goal.history.length === 1 && __uke.S().previousJourneys.length === 1"))

    # 7. Migration archives pre-v3 state cleanly
    pg.evaluate("localStorage.setItem('uke-master-v1', JSON.stringify({lang:'en',onboarded:true,doses:{1:{on:'2026-11-01',level:'self'}},log:[{d:'2026-11-01',id:1}],xp:20,goal:{title:'Old Song',history:[]}}))")
    pg.reload()
    check('old journey archived', pg.evaluate("__uke.S().previousJourneys?.length === 1 && __uke.S().previousJourneys[0].goal.title === 'Old Song'"))
    check('migration restarts at song selection', pg.locator('#goal-setup').count() == 1)

    # 8a. A song missing from the chord index can still be looked up on the web
    pg.evaluate("""() => { window.__oldFetch = fetch; window.fetch = (url, options) => String(url).includes('/api/search') ? Promise.resolve(new Response(JSON.stringify({songs:[]}), {status:200,headers:{'Content-Type':'application/json'}})) : window.__oldFetch(url, options); }""")
    pg.fill('#song-search', 'O sapo não lava o pé')
    pg.locator('.song-result.web').wait_for()
    check('no index match offers web search', 'O sapo não lava o pé' in pg.locator('.song-result.web').inner_text())
    pg.click('.song-result.web')
    check('web search pick enables goal', pg.locator('#goal-setup button[type="submit"]').is_enabled() and pg.input_value('#goal-setup [name="title"]') == 'O sapo não lava o pé')
    pg.evaluate("""() => { window.fetch = (url, options) => String(url).includes('/api/search') ? Promise.resolve(new Response('{}', {status:502})) : window.__oldFetch(url, options); }""")
    pg.fill('#song-search', 'Escravos de Jó')
    pg.locator('.song-result.web').wait_for()
    check('index outage still offers web search', 'Escravos de Jó' in pg.locator('.song-result.web').inner_text())
    pg.evaluate('window.fetch = window.__oldFetch')
    check('title match is exact or a tiny typo, never a similar song', pg.evaluate("""() => {
      const t = SongGoal.closeTitle;
      return t('Yesterday', 'The Beatles', 'Yesterday') && t('O Sapo Não Lava o Pé', '', 'o sapo nao lava o pe')
        && t('Aquarela', 'Toquinho', 'Aquarela Toquinho') && t('Three Little Birds', '', 'Three Litle Birds')
        && !t('Yesterday Once More', 'Carpenters', 'Yesterday') && !t('Three Little Words', '', 'Three Little Birds')
        && SongGoal.sameTitle('Three Little Birds', 'three little birds') && !SongGoal.sameTitle('Three Little Words', 'Three Little Birds');
    }"""))

    # 8. In-app search suggestions + unsourced song still tunes & teaches foundations
    pg.evaluate("""() => { const old = fetch; window.fetch = (url, options) => String(url).includes('/api/search') ? Promise.resolve(new Response(JSON.stringify({songs:[{title:'Three Little Birds',artist:'Bob Marley & The Wailers'},{title:'Redemption Song',artist:'Bob Marley'}]}), {status:200,headers:{'Content-Type':'application/json'}})) : old(url, options); }""")
    pg.fill('#song-search', 'Bob Marley')
    pg.locator('.song-result[data-title="Redemption Song"]').wait_for()
    check('artist search suggests choices', pg.locator('.song-result:not(.web)').count() == 3)
    check('typed song can always be searched on the web', pg.locator('.song-result.web').count() == 1)
    pg.locator('.song-result[data-title="Redemption Song"]').click()
    check('choosing suggestion enables goal', pg.locator('#goal-setup button[type="submit"]').is_enabled())
    check('no external AI paste flow', pg.locator('#goal-json, [data-goal-act="copy-prompt"]').count() == 0)
    pg.click('#goal-setup button[type="submit"]')
    check('unsourced song still offers tuning', pg.locator('[data-goal-act="tune-self"]').count() == 1)
    pg.click('[data-goal-act="tune-self"]')
    check('unsourced song still offers foundations', 'Hold the ukulele' in pg.locator('.lesson-title').inner_text())

    # Switch back to Three Little Birds via Song Plan, check archive & backup
    pg.on('dialog', lambda d: d.accept())
    pg.click('#top-song')
    pg.click('[data-goal-act="remove"]')
    pg.click('[data-goal-act="pick-song"][data-title="Three Little Birds"]')
    pg.click('#goal-setup button[type="submit"]')
    pg.click('#app-nav [data-act="nav"][data-tab="diary"]')
    pg.click('#view details.card > summary')
    check('archived goal remains readable', 'Old Song' in pg.locator('#view details.card').inner_text())
    check('backup import and export available', pg.locator('#imp').count() == 1 and pg.locator('[data-act="export"]').count() == 1)
    pg.click('#app-nav [data-act="nav"][data-tab="song"]')

    # 9. Service worker & offline load
    pg.evaluate('navigator.serviceWorker.ready.then(() => true)')
    pg.wait_for_timeout(700)
    check('service worker controls page', pg.evaluate('!!navigator.serviceWorker.controller'))
    cx.set_offline(True)
    pg.reload()
    check('offline goal and tuning render', pg.locator('.stage-tune').count() == 1 and pg.locator('[data-goal-act="tune-self"]').count() == 1)
    check('offline sample available', pg.evaluate("fetch('audio/ukulele/C4.mp3').then(r => r.ok)"))
    pg.click('[data-goal-act="tune-string"][data-s="1"]')
    pg.wait_for_function("Snd.mode !== 'loading'")
    check('recorded bank decodes offline', pg.evaluate('Snd.mode') == 'recorded')
    check('no page errors', not errors, str(errors))
    browser.close()

print(f'\n{len(fails)} failure(s)' if fails else '\nAll checks passed.')
sys.exit(1 if fails else 0)
