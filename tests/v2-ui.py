"""Headless Playwright E2E + 390x844 phone & 1280x860 desktop checks for Ukulele Master V2 (v5.1.0):
First-class navigation (bottom bar on phone, left sidebar on desktop), Mastery Lab, Strum Gym,
Instrumental I1-I6 TAB, Note Hunter 12-fret, Kid Mode 4-Sticker & Mini-Games, 1-Finger Auto-Arranger,
3-Tier Song Grooves, and Family Jam Co-Play."""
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
    ok = dims['docH'] <= dims['winH'] + 2 and dims['docW'] <= dims['winW'] and dims['bodyScroll'] <= 6
    check(f'zero scroll on {label}', ok, str(dims))

with sync_playwright() as p:
    browser = p.chromium.launch()
    cx = browser.new_context(viewport={'width': 390, 'height': 844})
    pg = cx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))

    # 1. Edu (Mastery Mode): set up Three Little Birds, tune, verify 5 first-class tabs always visible
    pg.goto(base + '?date=2026-12-07')
    pg.click('[data-act="lang"][data-l="en"]')
    pg.click('[data-goal-act="pick-song"][data-title="Three Little Birds"]')
    pg.click('#goal-setup button[type="submit"]')
    pg.click('[data-goal-act="tune-self"]')
    check('primary bottom nav visible with all 5 tabs', pg.locator('#app-nav:visible .nav-btn').count() == 5)

    # Song Plan page: visual Island Adventure Path + upgrade song groove to Reggae + 1-finger toggle & restore
    pg.click('#top-song')
    check('Song Plan renders interactive Island Adventure Path', pg.locator('.ap-card .ap-node').count() >= 5 and pg.locator('.ap-chest').count() == 1)
    pg.click('[data-goal-act="set-groove"][data-g="reggae"]')
    check('song groove tier upgrades playSpec to Reggae', pg.evaluate("""(() => {
      const g = __uke.S().goal;
      const step = SongGoal.songSteps(g).find(s => s.id === 'playthrough');
      return SongGoal.playSpec(g, step).pat === '.U.U.U.U';
    })()"""))
    pg.click('[data-goal-act="toggle-onefinger"]')
    check('1-finger toggle converts Three Little Birds cleanly', pg.evaluate("__uke.S().goal.song.sections.flatMap(s => s.bars.flat()).every(c => V2.isOneFingerChord(c)) && !!__uke.S().goal.fullSong"))
    pg.click('[data-goal-act="toggle-onefinger"]')
    check('restore full chords recovers original song', pg.evaluate("__uke.S().goal.song.key === 'C' && !__uke.S().goal.fullSong"))

    # Skills tab (1 tap from primary nav — no modal drawer!)
    pg.click('#app-nav [data-act="nav"][data-tab="skills"]')
    check('4-pillar mastery map rendered full-page with adventure paths', pg.locator('.pillar-bar').count() == 4 and pg.locator('.lab-tile').count() == 4 and pg.locator('.ap-card').count() >= 4)

    # Neck L0: numbered play order explains p/i/m/a (Scrawl 30) and Play along lights each step as it sounds (Scrawl 32)
    pg.locator('[data-v2-act="open-drill"][data-id="n-l0-open"]').first.dispatch_event('click')
    strip = pg.locator('.stage-drill .step-strip .step')
    now = pg.locator('#step-now')
    check('Open Strings shows 4 numbered steps; step 1 is lit before playing', strip.count() == 4 and pg.locator('.step-strip .step.on').get_attribute('data-tab-idx') == '0' and pg.locator('.nk-ev.on').count() == 1)
    check('"Play now" line names note, string and finger', '1/4' in now.inner_text() and 'G (Sol)' in now.inner_text() and 'p = thumb' in now.inner_text())
    pg.screenshot(path='/tmp/uke-step-idle.png')
    pg.locator('.step-arrow').nth(1).click()
    check('› moves the cursor to step 2 (C, index finger)', '2/4' in now.inner_text() and 'i = index' in now.inner_text() and pg.locator('.nk-ev.on').get_attribute('data-tab-idx') == '1')
    strip.nth(3).click()
    check('tapping step 4 selects it', '4/4' in now.inner_text() and 'a = ring' in now.inner_text())
    pg.click('[data-v2-act="drill-play"]')
    pg.wait_for_selector('.step-strip .step.on', timeout=5000)
    lit_steps = set()
    for _ in range(20):
        lit_steps.update(pg.evaluate("[...document.querySelectorAll('.step-strip .step.on')].map(e => e.dataset.tabIdx)"))
        pg.wait_for_timeout(150)
    check('Play along highlights steps in turn (step strip + neck dot)', len(lit_steps) >= 2 and pg.locator('.nk-ev.on').count() == 1)
    pg.screenshot(path='/tmp/uke-play-along.png')
    pg.click('[data-v2-act="drill-play"]')
    pg.click('[data-v2-act="close"]')

    # Launch Strum Gym (Island Strum) via Adventure Path stepping stone -> test Muted Left Hand toggle & Mark practiced
    pg.locator('.ap-node[data-v2-act="open-drill"][data-id="g-l4-island"]').click()
    check('Strum Gym opens from Adventure Path stepping stone', pg.locator('.stage-drill svg.strum').count() == 1)
    check_no_scroll(pg, 'Strum Gym (Island Strum)')
    pg.click('[data-v2-act="drill-mute"]')
    check('Muted Left Hand toggle activates', 'Muted Left Hand ON' in pg.locator('.stage-drill').inner_text())
    pg.click('[data-v2-act="drill-done"]')
    check('drill completion saved to S.v2.mastery', pg.evaluate("__uke.S().v2.mastery['g-l4-island'] === 1"))

    # Launch Acoustic Instrumental I3 (Spanish Pull-Off) -> verify TAB timeline & zero scroll
    pg.locator('.drill-row[data-v2-act="open-drill"][data-id="i-l3-spanish"]').click()
    check('Instrumental I3 shows TAB timeline with pull-offs', pg.locator('svg.tab-svg').count() == 1 and 'Spanish' in pg.locator('.lesson-title').inner_text())
    check_no_scroll(pg, 'Instrumental I3 (Spanish Pull-Off)')
    pg.click('[data-v2-act="close"]')

    # Launch Note Hunter (12-fret) -> verify 12-fret wide neck & tapping spots increments score
    pg.click('[data-v2-act="open-hunter"]')
    check('Note Hunter opens with 12-fret neck', pg.locator('svg.neck-wide').count() == 1 and pg.locator('.spot-btn').count() >= 3)
    check_no_scroll(pg, 'Note Hunter (12-fret)')
    spots_n = pg.locator('.spot-btn').count()
    for i in range(spots_n):
        pg.locator('.spot-btn').nth(i).click()
    check('finding all spots increments Note Hunter score', '⭐ 1' in pg.locator('.v2-bar').inner_text())
    pg.click('[data-v2-act="close"]')

    # Launch Family Jam directly in 1 tap from primary nav!
    pg.click('#app-nav [data-act="nav"][data-tab="jam"]')
    check('Family Jam opens directly in 1 tap', pg.locator('.dad-lane').count() == 1 and pg.locator('.kid-lane').count() == 1)
    check('Family Jam defaults to Simple (1 strum/bar) and uses dynamic family labels', pg.locator('[data-v2-act="jam-simple"].sea').count() == 1 and 'Dad' not in pg.locator('.dad-lane .lane-head').inner_text())
    check_no_scroll(pg, 'Family Jam Co-Play')
    pg.select_option('#jam-song', 'Bate o Sino (Jingle Bells)')
    check('Family Jam includes Christmas songs', pg.locator('#jam-song').input_value() == 'Bate o Sino (Jingle Bells)')
    pg.select_option('#jam-song', 'O Sapo Não Lava o Pé')
    check('Family Jam switches to 1-finger Brazilian kids song', pg.locator('.dad-lane .jbar').first.inner_text() == 'F9')

    # Desktop sidebar check (1280x860): left sidebar with Brand, Skills pillar subsections + levels, bottom learner switcher above Song Plan, and hidden top #profile
    pg.set_viewport_size({'width': 1280, 'height': 860})
    pg.click('#app-nav [data-act="nav"][data-tab="skills"]')
    check('desktop shows left sidebar with bottom user switcher above Song Plan', pg.evaluate("""(() => {
      const r = document.querySelector('#app-nav').getBoundingClientRect();
      const u = document.querySelector('.nav-users').getBoundingClientRect();
      const s = document.querySelector('.nav-sub').getBoundingClientRect();
      const topProf = getComputedStyle(document.querySelector('#profile')).display;
      return r.left === 0 && r.width >= 200 && r.height >= 700 && u.bottom <= s.top + 2 && document.querySelectorAll('.nav-user[data-profile]').length === 1 && document.querySelector('.nav-user').dataset.act === 'open-picker' && topProf === 'none';
    })()"""))
    check('desktop sidebar shows 4 Skills pillar subsections with live levels', pg.locator('.nav-sublist .nav-pill-item').count() == 4 and '1/8' in pg.locator('.nav-pill-item[data-pillar="groove"]').inner_text())
    pg.click('.nav-pill-item[data-pillar="hands"]')
    check('clicking Hands & Frets subsection opens its Adventure Map directly at top', pg.locator('.ap-card.theme-hands').count() == 1 and pg.locator('.pillar-bar').count() == 0)
    pg.set_viewport_size({'width': 390, 'height': 844})

    # 2. Nino (Kid Explorer — We Are the Champions 1-finger F9/C7) & Theo (Kid Builder — One Love)
    pg.click('#top-picker')
    pg.click('.picker-card[data-profile="nino"]')
    pg.wait_for_url('**profile=nino')
    pg.wait_for_function("window.__uke && UkeProfile.id === 'nino'")
    pg.click('[data-goal-act="tune-self"]')
    pg.click('#top-song')
    pg.locator('.ap-node[data-goal-act="jump-step"][data-step="chord:Fadd9"]').click()
    check('Kid Mode shows 4-sticker inline badge on Fadd9 (Green)', pg.locator('.st-inline .st-pill').count() == 1 and 'Green' in pg.locator('.st-inline').inner_text())
    check_no_scroll(pg, 'Nino Fadd9 chord with sticker pill')

    pg.click('#app-nav [data-act="nav"][data-tab="skills"]')
    check('Kid Play Lab shows Ukulele Island Path, 4-Sticker Map & 1-Finger Songs', pg.locator('.ap-card .ap-node').count() >= 5 and pg.locator('svg.sticker-board').count() == 1 and pg.locator('.kid-song-btn').count() >= 8)
    pg.locator('.ap-node[data-v2-act="open-kidgame"][data-id="kid-wakeup"]').click()
    check('Kid Mini-Game opens from Island Path stone with giant sticker board', pg.locator('.stage-kidgame svg.sticker-board').count() == 1)
    check_no_scroll(pg, 'Kid Mini-Game (Wake-Up Finger)')
    pg.click('[data-v2-act="close"]')

    # Switch Nino to O Sapo Não Lava o Pé (1-finger F9/C7) from Play Lab
    pg.locator('.island-extra summary').last.click()
    pg.click('[data-v2-act="pick-kid-song"][data-title="O Sapo Não Lava o Pé"]')
    check('Nino switches to 1-finger Brazilian song cleanly', pg.evaluate("__uke.S().goal.title === 'O Sapo Não Lava o Pé'"))

    # Switch to Theo via desktop bottom sidebar switcher -> check One Love North Star, Beginner Ladder, 1-tap Level Up, Easier/Harder/Skip & Blue+Green=F game
    pg.set_viewport_size({'width': 1280, 'height': 860})
    pg.click('.nav-user')
    check('full-size avatar and all players in picker', pg.locator('.picker-card').count() == 4 and pg.evaluate("document.querySelector('#top-picker .av-wrap').offsetWidth === document.querySelector('#top-picker').clientWidth"))
    pg.click('.picker-card[data-profile="theo"]')
    pg.wait_for_url('**profile=theo')
    pg.wait_for_function("window.__uke && UkeProfile.id === 'theo'")
    check('sidebar user switcher switches to Theo on One Love', pg.evaluate("__uke.S().goal.title === 'One Love'"))
    pg.set_viewport_size({'width': 390, 'height': 844})
    pg.click('[data-goal-act="tune-self"]')

    # Beginner ladder order: hold -> pluck 1 string -> open -> press-how -> 1-finger notes -> melody -> downstrum -> 1-finger chords BEFORE 2-finger chords
    check('Theo ladder puts 1-finger notes & 1-finger chords before 2-finger chords', pg.evaluate("""(() => {
      const steps = SongGoal.songSteps(__uke.S().goal, { kid: true });
      const idx = (id) => steps.findIndex(s => s.id === id);
      return idx('hold') === 0 && idx('pluck-one') === 1 && idx('press-how') === 3
        && idx('note:e1') < idx('chord:C') && idx('melody:1f') < idx('chord:C')
        && idx('chord:C') < idx('bridge:F') && idx('bridge:F') < idx('chord:F') && idx('chord:Am') < idx('chord:F') && idx('chord:F') < idx('chord:G6');
    })()"""))
    check('Theo lesson has Easier, Skip, Harder controls & 1-tap Level Up', pg.locator('[data-goal-act="step-prev"]').count() == 1 and pg.locator('[data-goal-act="step-skip"]').count() == 1 and pg.locator('[data-goal-act="step-next"]').count() == 1 and pg.locator('[data-goal-act="next-hold"]').count() == 1)
    check_no_scroll(pg, 'Theo Level 1 (Hold)')

    # 1-tap Level Up on Level 1 -> Level-Up celebration -> Next Level -> Pluck 1 string (A)
    pg.click('[data-goal-act="next-hold"]')
    check('1-tap Level Up shows instant LEVEL UP celebration', pg.locator('.stage-kid-reward').count() == 1 and 'LEVEL UP' in pg.locator('.kid-lv-title').inner_text())
    check_no_scroll(pg, 'Theo Level Up Celebration')
    check('level reward invites child to the island', pg.locator('.island-invite').is_visible())
    pg.click('[data-goal-act="continue"]')
    check('Level 2 is Pluck 1 string: A (Lá)', 'Pluck 1 string' in pg.locator('.lesson-title').inner_text())
    check_no_scroll(pg, 'Theo Level 2 (Pluck 1 string)')

    # Single-note mic check requires 4 clean plucks (4 numbered pills) and stays zero-scroll on phone
    pg.evaluate("window._origMicStart = Mic.start; window._origMicStop = Mic.stop; Mic.start = async () => {}; Mic.stop = async () => null;")
    pg.click('#goal-mic-btn')
    check('Pluck 1 string Check mic shows 4 numbered pills and 0/4 prompt', pg.locator('#lesson-live .pills.live .pill').count() == 4 and '4 times' in pg.locator('#lesson-live .read').inner_text() and '#4' in pg.locator('#lesson-live').inner_text())
    check_no_scroll(pg, 'Theo Level 2 (Pluck 1 string with Check mic active)')
    pg.click('#goal-play-btn')
    check('Clicking Play along stops active Check mic cleanly', pg.locator('#lesson-live .pills.live .pill').count() == 0 and 'Check mic' in pg.locator('#goal-mic-btn').inner_text())
    pg.click('#goal-play-btn')
    pg.evaluate("Mic.start = window._origMicStart; Mic.stop = window._origMicStop;")

    # Complete Level 2 & Level 3 -> Mini-Goal 1 Unlocked!
    pg.click('[data-goal-act="kid-complete"]')
    pg.click('[data-goal-act="continue"]')
    pg.click('[data-goal-act="kid-complete"]')
    check('Finishing 3 starter levels unlocks Mini-Goal trophy', 'Mini-Goal Unlocked' in pg.locator('.kid-lv-title').inner_text())
    pg.click('[data-goal-act="continue"]')
    check('Level 4 is How to press 1 note with animated finger demo SVG', 'How to press 1 note' in pg.locator('.lesson-title').inner_text() and pg.locator('svg.press-guide.finger-demo').count() == 1)
    check_no_scroll(pg, 'Theo Level 4 (How to press 1 note)')

    # Step Harder -> Note E1 (Green) -> Step Harder x3 -> 3-note tune -> Step Easier back -> Skip
    pg.click('[data-goal-act="step-next"]')
    check('Harder button moves to 1-Finger Note F (Green)', 'F (Fá)' in pg.locator('.lesson-title').inner_text() and 'Green' in pg.locator('.note-card').inner_text())
    check_no_scroll(pg, 'Theo Level 5 (1-Finger Note Green)')
    pg.click('[data-goal-act="step-prev"]')
    check('Easier button moves back to How to press 1 note', 'How to press 1 note' in pg.locator('.lesson-title').inner_text())
    pg.click('[data-goal-act="step-skip"]')
    check('Skip marks exercise skipped and advances cleanly', pg.evaluate("__uke.S().goal.skipped['press-how'] === true") and 'F (Fá)' in pg.locator('.lesson-title').inner_text())

    # Jump to 1+1 Finger Bridge (F) & verify finger sequence demo + 1-finger escape
    pg.click('#top-song')
    pg.locator('.ap-node[data-goal-act="jump-step"][data-step="bridge:F"]').click()
    check('1+1 Finger Bridge renders animated 2-finger sequence & 1-finger escape', 'Bridge' in pg.locator('.lesson-title').inner_text() and pg.locator('svg.finger-demo.fd-seq').count() == 1 and pg.locator('[data-goal-act="stay-onefinger"]').count() == 1)
    check('fingerDemo renders 4 visible stroked ukulele strings', pg.evaluate("""(() => {
      const lines = [...document.querySelectorAll('svg.finger-demo line.dg-line')];
      return lines.length === 4 && lines.every(l => {
        const cs = getComputedStyle(l);
        return cs.stroke && cs.stroke !== 'none' && cs.stroke !== 'transparent' && parseFloat(cs.strokeWidth) >= 2;
      });
    })()"""))
    check_no_scroll(pg, 'Theo 1+1 Finger Bridge (F)')
    # Watch fingers toggle works on 1-finger chord C
    pg.click('#top-song')
    pg.locator('.ap-node[data-goal-act="jump-step"][data-step="chord:C"]').click()
    pg.click('[data-goal-act="toggle-demo"]')
    check('Watch fingers toggle animates chord finger placement', pg.locator('svg.finger-demo').count() == 1)
    pg.click('[data-goal-act="toggle-demo"]')

    # Jump to 3-note tune & verify zero scroll, plus Song Plan North Star & Mini-Goal cards
    pg.click('#top-song')
    check('Theo Song Plan shows North Star framing & Mini-Goal cards', 'north star' in pg.locator('.sheet-song-hero').inner_text().lower() and pg.locator('.ms-card').count() == 5)
    pg.locator('.ap-node[data-goal-act="jump-step"][data-step="melody:1f"]').click()
    check('3-note tune renders 3 tappable note pills', pg.locator('.mel-pill').count() == 3)
    check_no_scroll(pg, 'Theo Level 8 (3-note tune)')

    pg.click('#app-nav [data-act="nav"][data-tab="skills"]')
    check('Theo Kid Builder includes Blue+Green=F bridge game', pg.locator('.drill-row[data-v2-act="open-kidgame"][data-id="kid-bluegreen"]').count() == 1)
    pg.locator('.island-extra summary').first.click()
    pg.locator('.drill-row[data-v2-act="open-kidgame"][data-id="kid-bluegreen"]').click()
    check('Kid Mini-Game has Easier switcher to step down from 2-finger game', pg.locator('.v2-steppers [data-v2-act="open-kidgame"]').count() >= 1)
    pg.locator('.v2-steppers [data-v2-act="open-kidgame"]').first.click()
    check('Easier button in Kid Mini-Game steps down cleanly', 'red light' in pg.locator('.v2-bar').inner_text().lower())
    pg.click('[data-v2-act="close"]')

    check('no page errors', not errors, str(errors))
    browser.close()

print(f'\n{len(fails)} failure(s)' if fails else '\nAll V2 UI checks passed.')
sys.exit(1 if fails else 0)
