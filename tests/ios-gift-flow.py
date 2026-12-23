"""Cross-platform gift-flow regression: iOS Safari / Standalone PWA (WebKit) + Android S23 (Chromium) + PIMA hand visual."""
import json
import pathlib
import sys
from playwright.sync_api import sync_playwright

args = sys.argv[1:]
shots_dir = None
if '--shots' in args:
    i = args.index('--shots')
    shots_dir = pathlib.Path(args[i + 1])
    shots_dir.mkdir(parents=True, exist_ok=True)
    args = args[:i] + args[i + 2:]
base = args[0] if args else 'http://127.0.0.1:8765/'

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

FE_FAMILY = {'id': 'fe', 'name': 'Família Fê', 'joinCode': 'FE-UKE', 'defaultLang': 'pt', 'email': '', 'extraEmails': []}
FE_LEARNERS = [
    {'id': 'fe', 'name': 'Fê', 'role': 'adult', 'age': None, 'mode': 'mastery', 'kid': False, 'toddler': False, 'avatarUrl': 'avatars/fe.svg', 'emoji': '🌺', 'sortOrder': 0},
    {'id': 'max', 'name': 'Max', 'role': 'adult', 'age': None, 'mode': 'mastery', 'kid': False, 'toddler': False, 'avatarUrl': 'avatars/max.svg', 'emoji': '🎸', 'sortOrder': 1},
    {'id': 'elena', 'name': 'Elena', 'role': 'kid', 'age': 7, 'mode': 'kid-builder', 'kid': True, 'toddler': False, 'avatarUrl': 'avatars/elena.svg', 'emoji': '🦄', 'sortOrder': 2},
    {'id': 'mathias', 'name': 'Mathias', 'role': 'kid', 'age': 5, 'mode': 'kid-explorer', 'kid': True, 'toddler': False, 'avatarUrl': 'avatars/mathias.svg', 'emoji': '🦕', 'sortOrder': 3},
]
DEIA_FAMILY = {'id': 'deia', 'name': 'Família Deia', 'joinCode': 'DEIA-UKE', 'defaultLang': 'pt', 'email': '', 'extraEmails': []}
DEIA_LEARNERS = [
    {'id': 'deia', 'name': 'Deia', 'role': 'adult', 'age': None, 'mode': 'mastery', 'kid': False, 'toddler': False, 'avatarUrl': 'avatars/deia.svg', 'emoji': '🌼', 'sortOrder': 0},
    {'id': 'augusto', 'name': 'Augusto', 'role': 'adult', 'age': None, 'mode': 'mastery', 'kid': False, 'toddler': False, 'avatarUrl': 'avatars/augusto.svg', 'emoji': '🎸', 'sortOrder': 1},
    {'id': 'julia', 'name': 'Julia', 'role': 'kid', 'age': 8, 'mode': 'kid-builder', 'kid': True, 'toddler': False, 'avatarUrl': 'avatars/julia.svg', 'emoji': '⭐', 'sortOrder': 2},
    {'id': 'lucas', 'name': 'Lucas', 'role': 'kid', 'age': 2, 'mode': 'kid-toddler', 'kid': True, 'toddler': True, 'avatarUrl': 'avatars/lucas.svg', 'emoji': '🧸', 'sortOrder': 3},
]

def seed_goal(title, artist, mins=10, session_min=0, kid_arrange=''):
    st = {
        'lang': 'pt', 'onboarded': True, 'journeyVersion': 3,
        'goal': {'title': title, 'artist': artist, 'date': '2027-03-31', 'minutes': mins,
                 'skill': {'tune': False, 'strum': False, 'chords': []}, 'mastery': {}, 'history': [], 'tunedOn': None},
    }
    if session_min:
        st['sessionMin'] = session_min
    if kid_arrange:
        st['goal']['kidArrange'] = kid_arrange
    return st

fe_states = {
    'fe': seed_goal('Ainda Bem', 'Marisa Monte', 10),
    'max': seed_goal('Three Little Birds', 'Bob Marley & The Wailers', 10),
    'elena': seed_goal('Asa Branca (Baião)', 'Luiz Gonzaga (Excerpt)', 5, 5, 'kid-builder'),
    'mathias': seed_goal('O Sapo Não Lava o Pé', 'Tradicional (1 dedo)', 5, 5),
}
deia_states = {
    'deia': seed_goal('Ainda Bem', 'Marisa Monte', 10),
    'augusto': seed_goal('Three Little Birds', 'Bob Marley & The Wailers', 10),
    'julia': seed_goal('Asa Branca (Baião)', 'Luiz Gonzaga (Excerpt)', 5, 5, 'kid-builder'),
    'lucas': seed_goal('O Sapo Não Lava o Pé', 'Tradicional (1 dedo)', 5, 3),
}

def make_router(family, learners, states, feedback_log, token='tok-fam'):
    def attach(cx, force_cookie_auth=False):
        def auth(route):
            u = route.request.url
            if 'action=join' in u:
                route.fulfill(status=200, content_type='application/json',
                              body=json.dumps({'family': family, 'learners': learners, 'sessionToken': token}))
            elif 'action=me' in u:
                ok = force_cookie_auth or (f'Bearer {token}' in (route.request.headers.get('authorization') or ''))
                body = {'authenticated': ok, 'syncConfigured': True, 'emailOtpReady': False}
                if ok:
                    body.update({'family': family, 'learners': learners})
                route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
            else:
                route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
        def sync(route):
            if route.request.method == 'GET':
                route.fulfill(status=200, content_type='application/json',
                              body=json.dumps({'familyId': family['id'], 'learners': [{**l, 'state': states[l['id']]} for l in learners]}))
            else:
                b = json.loads(route.request.post_data or '{}')
                states[b['learnerId']] = b['state']
                route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'state': b['state']}))
        def feedback(route):
            payload = json.loads(route.request.post_data or '{}')
            feedback_log.append(payload)
            route.fulfill(status=202, content_type='application/json',
                          body=json.dumps({'ok': True, 'savedDb': True, 'hasAudio': bool(payload.get('audioBase64'))}))
        cx.route('**/api/auth**', auth)
        cx.route('**/api/sync**', sync)
        cx.route('**/api/feedback**', feedback)
    return attach

def check_visible_input_font_sizes(pg, label):
    bad = pg.evaluate('''() => {
      const els = [...document.querySelectorAll('input, select, textarea')].filter(el => {
        if (['checkbox', 'radio', 'hidden', 'file'].includes(el.type)) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
      });
      return els.map(el => ({ name: el.name || el.id || el.tagName, fs: parseFloat(getComputedStyle(el).fontSize) }))
                .filter(x => x.fs < 16);
    }''')
    check(not bad, f'{label}: all visible inputs >= 16px ({bad})')

with sync_playwright() as p:
    # ───────── 1. iOS WebKit checks (Standalone PWA + 390x664 Safari + ITP cookie recovery)
    wb = p.webkit.launch()
    fe_fb = []
    fe_route = make_router(FE_FAMILY, FE_LEARNERS, fe_states, fe_fb, 'tok-fe')

    # 1a. Fresh iOS Standalone PWA (empty storage, no ?join) -> Family Code button -> FE-UKE -> 4 avatars
    cx_pwa = wb.new_context(
        viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block',
        user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
    )
    fe_route(cx_pwa)
    pg_pwa = cx_pwa.new_page()
    errs = []
    pg_pwa.on('pageerror', lambda e: errs.append(f'pwa:{e}'))
    pg_pwa.add_init_script("Object.defineProperty(navigator, 'standalone', { get: () => true });")
    pg_pwa.goto(base + '?nolog=1')
    pg_pwa.wait_for_selector('[data-act="open-account"]')
    if shots_dir:
        pg_pwa.screenshot(path=str(shots_dir / 'ios-welcome-pwa.png'))
    btn_txt = pg_pwa.locator('[data-act="open-account"]').inner_text()
    check('Código da Família' in btn_txt and 'Family Code' in btn_txt, f'iOS PWA welcome has bilingual Family Code button ({btn_txt})')

    pg_pwa.click('[data-act="open-account"]')
    pg_pwa.wait_for_selector('#acc-code-form')
    check_visible_input_font_sizes(pg_pwa, 'iOS Account dialog')
    pg_pwa.fill('#acc-code-form input[name="code"]', 'FE-UKE')
    pg_pwa.click('#acc-code-form button[type="submit"]')
    to_picker(pg_pwa)
    check(pg_pwa.locator('.picker-card').count() == 4, 'FE-UKE shows all 4 Fê family cards')
    pg_pwa.wait_for_function("() => [...document.querySelectorAll('.picker-card img.av-img')].every(i => i.complete)")
    av_ok = pg_pwa.evaluate("() => [...document.querySelectorAll('.picker-card img.av-img')].every(i => i.complete && i.naturalWidth > 0)")
    check(av_ok, 'All 4 Fê SVG+WebP avatars render in WebKit')

    # Verify Add Learner dialog input >= 16px and Song Setup button
    pg_pwa.click('[data-act="add-learner"]')
    pg_pwa.wait_for_selector('#learner-add')
    check_visible_input_font_sizes(pg_pwa, 'iOS Add Learner dialog')
    pg_pwa.click('#learner-add [data-act="closepeek"]')

    # Test Song Setup Family Code button (unauthenticated Chromium context later too, here quick check on Portuguese)
    cx_pwa.close()

    # 1b. Safari ITP localStorage purge + cookie /api/auth?action=me auto-reloads into Família Fê
    cx_itp = wb.new_context(viewport={'width': 390, 'height': 664}, is_mobile=True, has_touch=True, service_workers='block')
    fe_route(cx_itp, force_cookie_auth=True)
    pg_itp = cx_itp.new_page()
    pg_itp.on('pageerror', lambda e: errs.append(f'itp:{e}'))
    pg_itp.goto(base + '?nolog=1')
    to_picker(pg_itp)
    check(pg_itp.evaluate("UkeProfile.signedIn && UkeProfile.familyId === 'fe'"), 'ITP localStorage purge recovers Família Fê via cookie reload')
    cx_itp.close()

    # 1c. iOS Safari 390x664 Fê tuner fit, audioSession/interrupted recovery, MP3 decode, feedback iOS 15 compat, all 8 gift learners
    cx_ios = wb.new_context(
        viewport={'width': 390, 'height': 664}, is_mobile=True, has_touch=True, service_workers='block',
        user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
    )
    fe_route(cx_ios)
    pg_ios = cx_ios.new_page()
    pg_ios.on('pageerror', lambda e: errs.append(f'ios:{e}'))
    pg_ios.goto(base + '?join=TEST_FE&nolog=1')
    to_picker(pg_ios)
    pg_ios.click('.picker-card[data-profile="fe"]')
    pg_ios.wait_for_selector('.stage-tune')
    if shots_dir:
        pg_ios.screenshot(path=str(shots_dir / 'ios-tuner-390x664.png'))
    tune_fit = pg_ios.evaluate('''() => {
      const sb = document.querySelector('.stage-body');
      return { sh: document.documentElement.scrollHeight, ih: window.innerHeight,
               sw: document.documentElement.scrollWidth, iw: window.innerWidth,
               sbOver: sb ? sb.scrollHeight - sb.clientHeight : 0 };
    }''')
    check(tune_fit['sh'] <= tune_fit['ih'] + 2 and tune_fit['sw'] <= tune_fit['iw'] + 1 and tune_fit['sbOver'] <= 2,
          f'iOS 390x664 Fê tuner fits with zero overflow ({tune_fit})')

    # AudioSession + interrupted state recovery + MP3 decode in WebKit
    aud = pg_ios.evaluate('''async () => {
      const mode = await Snd.load();
      const c = Snd.ensure();
      const origStateDesc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Object.getPrototypeOf(c)), 'state');
      let resumed = 0;
      const origResume = c.resume.bind(c);
      c.resume = () => { resumed++; return origResume(); };
      Object.defineProperty(c, 'state', { configurable: true, get: () => 'interrupted' });
      const origSess = navigator.audioSession;
      const sessTypes = [];
      let fakeType = 'ambient';
      try {
        Object.defineProperty(navigator, 'audioSession', { configurable: true, value: { get type() { return fakeType; }, set type(v) { fakeType = v; sessTypes.push(v); } } });
      } catch {}
      Snd.ensure();
      const afterEnsure = sessTypes.slice();
      const origGUM = navigator.mediaDevices?.getUserMedia;
      Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw new Error('denied'); } } });
      try { await Mic.start(() => {}, false); } catch {}
      const afterMicErr = sessTypes.slice();
      if (origStateDesc) delete c.state;
      c.resume = origResume;
      const origCtx = Snd.ctx, origOut = Snd.out;
      const off = new OfflineAudioContext(1, 22050 * 6, 22050);
      Snd.ctx = off; Snd.out = off.createGain(); Snd.out.gain.value = 0.9; Snd.out.connect(off.destination);
      const tr = window.Borboletinha.perform({ ctx: off, bpm: 120, from: 0, to: 16, voice: true, clicks: true, onTick(){}, onEnd(){} });
      const rendered = await off.startRendering();
      tr.stop();
      Snd.ctx = origCtx; Snd.out = origOut;
      const d = rendered.getChannelData(0);
      let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i];
      const rms = Math.sqrt(s / d.length);
      return { mode, samples: Snd.samples?.length, rms: Number(rms.toFixed(4)), resumed, afterEnsure, afterMicErr };
    }''')
    check(aud['mode'] == 'recorded' and aud['samples'] == 15 and aud['rms'] > 0.01, f'WebKit decodes FreePats + renders marimba melody ({aud})')
    check(aud['resumed'] >= 1, f'Snd.ensure recovers from iOS interrupted state ({aud})')
    if aud['afterEnsure']:
        check(aud['afterEnsure'][0] == 'playback' and 'play-and-record' in aud['afterMicErr'] and aud['afterMicErr'][-1] == 'playback',
              f'AudioSession switches playback -> play-and-record -> playback ({aud})')

    # Family Jam input font-size + Feedback input font-size + iOS 15 AbortSignal.timeout removed
    pg_ios.click('[data-goal-act="tune-self"]')
    pg_ios.click('[data-act="nav"][data-tab="jam"]')
    pg_ios.wait_for_selector('#jam-song')
    check_visible_input_font_sizes(pg_ios, 'iOS Family Jam')

    pg_ios.click('#top-feedback')
    pg_ios.wait_for_selector('#feedback-form')
    check_visible_input_font_sizes(pg_ios, 'iOS Feedback dialog')
    pg_ios.evaluate('() => { delete AbortSignal.timeout; }')
    pg_ios.click('.fb-thumb:has(input[value="up"])')
    pg_ios.fill('#feedback-form textarea', 'iOS 15 feedback ok')
    pg_ios.click('#feedback-form button[type="submit"]')
    pg_ios.wait_for_selector('#feedback-form', state='hidden')
    check(len(fe_fb) == 1 and fe_fb[0]['note'] == 'iOS 15 feedback ok', 'Feedback succeeds without AbortSignal.timeout')

    # Verify remaining Fê learners (Max, Elena, Mathias) render cleanly in WebKit with zero overflow
    for lid in ('max', 'elena', 'mathias'):
        pg_ios.click('#top-picker')
        pg_ios.click(f'.picker-card[data-profile="{lid}"]')
        pg_ios.wait_for_url(f'**profile={lid}**')
        pg_ios.wait_for_function(f"window.__uke && UkeProfile.id === '{lid}'")
        ov = pg_ios.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        check(ov <= 1, f'WebKit {lid} has zero horizontal overflow ({ov})')
    cx_ios.close()

    # Deia family (Deia, Augusto, Julia, Lucas) in WebKit
    deia_fb = []
    deia_route = make_router(DEIA_FAMILY, DEIA_LEARNERS, deia_states, deia_fb, 'tok-deia')
    cx_deia = wb.new_context(viewport={'width': 390, 'height': 664}, is_mobile=True, has_touch=True, service_workers='block')
    deia_route(cx_deia)
    pg_deia = cx_deia.new_page()
    pg_deia.on('pageerror', lambda e: errs.append(f'deia:{e}'))
    pg_deia.goto(base + '?join=TEST_DEIA&nolog=1')
    to_picker(pg_deia)
    for lid in ('deia', 'augusto', 'julia', 'lucas'):
        if pg_deia.locator('.picker-dlg').is_hidden():
            pg_deia.click('#top-picker')
        cur_id = pg_deia.evaluate("UkeProfile.id")
        pg_deia.click(f'.picker-card[data-profile="{lid}"]')
        if lid != cur_id:
            pg_deia.wait_for_url(f'**profile={lid}**')
        pg_deia.wait_for_function(f"window.__uke && UkeProfile.id === '{lid}'")
        ov = pg_deia.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        check(ov <= 1, f'WebKit {lid} has zero horizontal overflow ({ov})')
    cx_deia.close()
    wb.close()

    # ───────── 2. Chromium checks: Android S23 (360x780), video/mp4 MIME normalization, Setup Family Code, Scrawl 87 PIMA hand
    cb = p.chromium.launch()
    cr_fb = []
    cr_route = make_router(FE_FAMILY, FE_LEARNERS, fe_states, cr_fb, 'tok-cr')
    cx_and = cb.new_context(viewport={'width': 360, 'height': 780}, is_mobile=True, has_touch=True)
    cr_route(cx_and)
    pg_and = cx_and.new_page()
    pg_and.on('pageerror', lambda e: errs.append(f'and:{e}'))
    pg_and.goto(base + '?nolog=1')
    pg_and.wait_for_selector('[data-act="lang"][data-l="pt"]')
    pg_and.click('[data-act="lang"][data-l="pt"]')
    pg_and.wait_for_selector('#song-search')
    check(pg_and.locator('.stage-setup [data-act="open-account"]').count() == 1, 'Song setup offers Family Code button when signed out')
    check_visible_input_font_sizes(pg_and, 'Android Song setup')

    # Verify video/mp4 MediaRecorder MIME normalizes cleanly to audio/mp4 before POST /api/feedback
    pg_and.click('[data-goal-act="pick-song"]')
    pg_and.click('#goal-setup button[type="submit"]')
    pg_and.click('[data-goal-act="tune-self"]')
    pg_and.click('#top-feedback')
    pg_and.wait_for_selector('#fb-rec-btn')
    pg_and.evaluate('''() => {
      window.MediaRecorder = class FakeMR {
        static isTypeSupported(m) { return m === 'audio/mp4'; }
        constructor() { this.state = 'inactive'; this.mimeType = 'video/mp4'; }
        start() { this.state = 'recording'; }
        stop() {
          this.state = 'inactive';
          if (this.ondataavailable) this.ondataavailable({ data: new Blob([new Uint8Array(64)], { type: 'video/mp4' }) });
          if (this.onstop) this.onstop();
        }
      };
      Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
    }''')
    pg_and.click('#fb-rec-btn')
    pg_and.wait_for_selector('#fb-rec-btn.listening')
    pg_and.click('#fb-rec-btn')
    pg_and.wait_for_selector('#fb-voice-preview audio')
    pg_and.click('.fb-thumb:has(input[value="up"])')
    pg_and.click('#feedback-form button[type="submit"]')
    pg_and.wait_for_selector('#feedback-form', state='hidden')
    check(len(cr_fb) == 1 and cr_fb[0].get('audioMime') == 'audio/mp4', f"video/mp4 normalizes to audio/mp4 ({cr_fb})")

    # 3. Scrawl 87: PIMA right-hand guide on Neck & Notes L0 Open Strings (n-l0-open) EN + PT + screenshots
    for lang_code, vp, theme, shot_name in [
        ('en', {'width': 1280, 'height': 860}, 'light', 'pima-hand-desktop.png'),
        ('pt', {'width': 390, 'height': 844}, 'light', 'pima-hand-phone-light.png'),
        ('pt', {'width': 390, 'height': 844}, 'dark', 'pima-hand-phone-dark.png'),
    ]:
        cx_p = cb.new_context(viewport=vp, color_scheme=theme)
        pg_p = cx_p.new_page()
        pg_p.on('pageerror', lambda e: errs.append(f'pima-{shot_name}:{e}'))
        pg_p.goto(base + '?nolog=1')
        pg_p.click(f'[data-act="lang"][data-l="{lang_code}"]')
        pg_p.click('[data-goal-act="pick-song"]')
        pg_p.click('#goal-setup button[type="submit"]')
        pg_p.click('[data-goal-act="tune-self"]')
        pg_p.click('[data-act="nav"][data-tab="skills"]')
        # The skill path sits in a collapsed section: open it as a learner would.
        pg_p.wait_for_timeout(400)
        pg_p.evaluate("() => document.querySelectorAll('[data-id=\"n-l0-open\"]').forEach((e) => { for (let d = e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; })")
        pg_p.locator('[data-v2-act="open-drill"][data-id="n-l0-open"]').locator('visible=true').last.click()
        pg_p.wait_for_selector('svg.rh-hand')
        # Verify stepping through p -> i -> m -> a highlights each finger cleanly
        expected = ['p', 'i', 'm', 'a']
        for i, rh in enumerate(expected):
            if i > 0:
                pg_p.click(f'.step-strip [data-tab-idx="{i}"]')
            active_rh = pg_p.evaluate("() => [...document.querySelectorAll('.rh-hand [data-rh].on')].map(e => e.dataset.rh)")
            check(active_rh == [rh], f'{shot_name}: step {i+1}/4 highlights {rh} ({active_rh})')
        # Leave on step 2 (i = index) to match Edu's Scrawl 87 frame for screenshot review
        pg_p.click('.step-strip [data-tab-idx="1"]')
        lbl = pg_p.locator('#rh-hand-lbl').inner_text()
        check(('index' in lbl and lang_code == 'en') or ('indicador' in lbl and lang_code == 'pt'),
              f'{shot_name}: #rh-hand-lbl matches language ({lbl})')
        if shots_dir:
            pg_p.wait_for_timeout(200)
            pg_p.screenshot(path=str(shots_dir / shot_name))
        cx_p.close()

    # 4. Left-hand player-POV hold visual + Mathias O Sapo Não Lava o Pé Garden + visual screenshots
    cx_h = cb.new_context(viewport={'width': 390, 'height': 844})
    pg_h = cx_h.new_page()
    pg_h.on('pageerror', lambda e: errs.append(f'hold-phone:{e}'))
    pg_h.goto(base + '?nolog=1')
    pg_h.click('[data-act="lang"][data-l="pt"]')
    if shots_dir:
        pg_h.wait_for_timeout(150)
        pg_h.screenshot(path=str(shots_dir / 'library-6-phone.png'))
    pg_h.click('[data-goal-act="pick-song"]')
    pg_h.click('#goal-setup button[type="submit"]')
    pg_h.click('[data-goal-act="tune-self"]')
    pg_h.wait_for_selector('.hold-hand-card img')
    ok_img = pg_h.evaluate("() => document.querySelector('.hold-hand-card img').decode().then(() => document.querySelector('.hold-hand-card img').naturalWidth > 0)")
    check(ok_img, 'left-hand-hold.webp loads on hold lesson (phone 390x844)')
    overflow = pg_h.evaluate("() => { const m = document.querySelector('main'); return m.scrollHeight - m.clientHeight; }")
    check(overflow < 3, f'zero scroll on hold lesson 390x844 ({overflow}px)')
    if shots_dir:
        pg_h.wait_for_timeout(150)
        pg_h.screenshot(path=str(shots_dir / 'hold-hand-phone.png'))
    pg_h.set_viewport_size({'width': 1280, 'height': 860})
    if shots_dir:
        pg_h.wait_for_timeout(150)
        pg_h.screenshot(path=str(shots_dir / 'hold-hand-desktop.png'))
    cx_h.close()

    cx_m = cb.new_context(viewport={'width': 390, 'height': 844})
    fe_route_m = make_router(FE_FAMILY, FE_LEARNERS, fe_states, [], 'tok-mathias')
    fe_route_m(cx_m)
    pg_m = cx_m.new_page()
    pg_m.on('pageerror', lambda e: errs.append(f'mathias-sapo-pe:{e}'))
    pg_m.goto(base + '?join=TEST_FE&nolog=1')
    to_picker(pg_m)
    pg_m.click('.picker-card[data-profile="mathias"]')
    pg_m.wait_for_function("() => window.__uke && UkeProfile.id === 'mathias'")
    if pg_m.locator('[data-goal-act="tune-self"]').count():
        pg_m.click('[data-goal-act="tune-self"]')
    pg_m.wait_for_selector('.g-meadow[data-art="sapo-pe"]')
    check(pg_m.locator('.g-stop:visible').count() == 6, 'Mathias opens directly into O Sapo Não Lava o Pé 6-stop Garden')
    if shots_dir:
        pg_m.wait_for_timeout(250)
        pg_m.screenshot(path=str(shots_dir / 'sapo-pe-map-phone.png'))
    pg_m.locator('.g-stop[data-i="5"]:visible').click()
    pg_m.wait_for_selector('.g-lyrics')
    if shots_dir:
        pg_m.wait_for_timeout(200)
        pg_m.screenshot(path=str(shots_dir / 'sapo-pe-final-phone.png'))
    pg_m.locator('[data-g="map"]:visible').first.click()
    pg_m.set_viewport_size({'width': 1360, 'height': 840})
    pg_m.wait_for_selector('.g-meadow[data-art="sapo-pe"]')
    if shots_dir:
        pg_m.wait_for_timeout(250)
        pg_m.screenshot(path=str(shots_dir / 'sapo-pe-map-desktop.png'))
    cx_m.close()

    # 5. Strict ?code=TEST-UKE auto-join check (real family codes MUST NOT auto-join via ?code=)
    test_fam = {'id': 'test', 'name': 'Família Teste · Edu', 'joinCode': 'TEST-UKE', 'defaultLang': 'pt', 'email': '', 'extraEmails': []}
    test_learners = [
        {'id': 'edu', 'name': 'Edu (Teste)', 'role': 'adult', 'age': None, 'mode': 'mastery', 'kid': False, 'toddler': False, 'avatarUrl': 'avatars/edu.svg', 'emoji': '🎸', 'sortOrder': 0},
        {'id': 'nino', 'name': 'Nino (Teste)', 'role': 'kid', 'age': 5, 'mode': 'kid-explorer', 'kid': True, 'toddler': False, 'avatarUrl': 'avatars/nino.svg', 'emoji': '🚀', 'sortOrder': 1},
    ]
    test_states = {'edu': {}, 'nino': {}}
    for code_val, should_join in [('TEST-UKE', True), ('FE-UKE', False)]:
        seen_joins = []
        cx_c = cb.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
        def handle_code(route):
            url = route.request.url
            if '/api/auth' in url and 'action=join' in url and route.request.method == 'POST':
                body = json.loads(route.request.post_data or '{}')
                seen_joins.append(body)
                return route.fulfill(status=200, content_type='application/json', body=json.dumps({
                    'sessionToken': 'tok-test', 'family': test_fam, 'learners': test_learners, 'emailOtpReady': False, 'syncConfigured': True,
                }))
            if '/api/auth' in url and 'action=me' in url:
                return route.fulfill(status=200, content_type='application/json', body=json.dumps({'authenticated': False}))
            if '/api/sync' in url:
                return route.fulfill(status=200, content_type='application/json', body=json.dumps({'learners': [{**l, 'state': test_states[l['id']]} for l in test_learners]}))
            if '/api/log' in url:
                return route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
            return route.continue_()
        cx_c.route('**/*', handle_code)
        pg_c = cx_c.new_page()
        pg_c.on('pageerror', lambda e, cv=code_val: errs.append(f'code-{cv}:{e}'))
        pg_c.goto(base + f'?code={code_val}&nolog=1')
        if should_join:
            to_picker(pg_c)
            check(len(seen_joins) == 1 and seen_joins[0].get('code') == 'TEST-UKE', f'?code=TEST-UKE auto-joins sandbox ({seen_joins})')
            check('code=' not in pg_c.url, f'?code= stripped from URL after join ({pg_c.url})')
        else:
            pg_c.wait_for_selector('[data-act="lang"][data-l="pt"]')
            pg_c.wait_for_timeout(400)
            check(len(seen_joins) == 0, f'?code=FE-UKE must NOT auto-join ({seen_joins})')
        cx_c.close()

    # 6. Galaxy S23 portrait 360x640 tuner (no eyebrow cutoff) + landscape 780x360 tuner & Garden Lesson 1 (new thumb.webp)
    cx_s23 = cb.new_context(viewport={'width': 360, 'height': 640}, is_mobile=True, has_touch=True)
    pg_s23 = cx_s23.new_page()
    pg_s23.on('pageerror', lambda e: errs.append(f's23-vp:{e}'))
    pg_s23.goto(base + '?nolog=1')
    pg_s23.click('[data-act="lang"][data-l="en"]')
    pg_s23.click('[data-goal-act="pick-song"]')
    pg_s23.click('#goal-setup button[type="submit"]')
    pg_s23.wait_for_selector('.stage-tune .tuner-headstock')
    eyebrow_ok = pg_s23.evaluate("""() => {
      const b = document.querySelector('.stage-body').getBoundingClientRect();
      const e = document.querySelector('.stage-head .eyebrow').getBoundingClientRect();
      const btn = document.querySelector('#tune-mic-btn').getBoundingClientRect();
      return { eyeTop: e.top, bodyTop: b.top, btnBottom: btn.bottom, vh: window.innerHeight };
    }""")
    check(eyebrow_ok['eyeTop'] >= eyebrow_ok['bodyTop'] - 1, f"portrait 360x640 tuner eyebrow not clipped ({eyebrow_ok})")
    check(eyebrow_ok['btnBottom'] <= eyebrow_ok['vh'] + 2, f"portrait 360x640 tuner mic button fits ({eyebrow_ok})")
    if shots_dir:
        pg_s23.wait_for_timeout(150)
        pg_s23.screenshot(path=str(shots_dir / 'tuner-portrait-360x640.png'))

    # Rotate to landscape 780x360
    pg_s23.set_viewport_size({'width': 780, 'height': 360})
    pg_s23.wait_for_timeout(150)
    ls_ok = pg_s23.evaluate("""() => {
      const m = document.querySelector('main').getBoundingClientRect();
      const h = document.querySelector('.stage-head h1').getBoundingClientRect();
      const pads = document.querySelectorAll('.tpad').length;
      const btn = document.querySelector('#tune-mic-btn').getBoundingClientRect();
      return { mainH: m.height, headH: h.height, pads, btnH: btn.height, scrollH: document.querySelector('main').scrollHeight };
    }""")
    check(ls_ok['mainH'] >= 180 and ls_ok['pads'] == 4 and ls_ok['btnH'] >= 40, f"landscape 780x360 tuner usable ({ls_ok})")
    if shots_dir:
        pg_s23.screenshot(path=str(shots_dir / 'tuner-landscape-780x360.png'))
    cx_s23.close()

    # Garden Lesson 1 with new art/thumb.webp (portrait + landscape + Down/up), Lesson 2 F9 timing + Hand view, Lesson 3 C7 Hand view, Lesson 4 pair Hand view
    cx_gt = cb.new_context(viewport={'width': 390, 'height': 844})
    pg_gt = cx_gt.new_page()
    pg_gt.on('pageerror', lambda e: errs.append(f'garden-thumb:{e}'))
    pg_gt.goto(base + '?profile=thumbcheck&name=Solo&kid=2&nolog=1')
    pg_gt.click('[data-act="lang"][data-l="en"]')
    pg_gt.click('.g-feature')
    pg_gt.click('[data-goal-act="tune-self"]')
    pg_gt.locator('.g-stop[data-i="0"]:visible').click()
    pg_gt.wait_for_selector('.gn-downstroke')
    thumb_ok = pg_gt.evaluate("() => document.querySelector('.gn-downstroke').decode().then(() => document.querySelector('.gn-downstroke').naturalWidth > 0 && document.querySelector('.gn-downstroke').getAttribute('src') === 'art/thumb.webp')")
    check(thumb_ok, 'new art/thumb.webp loads cleanly in Garden Lesson 1')
    pg_gt.locator('[data-grip="2"]').click()
    downup_ok = pg_gt.evaluate("() => [...document.querySelectorAll('.gn-downstroke,.gn-return')].every(im => im.getAttribute('src') === 'art/thumb.webp')")
    check(downup_ok, 'Garden First strums Down/up uses art/thumb.webp (no old downstroke/upstroke)')
    if shots_dir:
        pg_gt.wait_for_timeout(150)
        pg_gt.screenshot(path=str(shots_dir / 'garden-downup-390x844.png'))
    pg_gt.set_viewport_size({'width': 780, 'height': 360})
    if shots_dir:
        pg_gt.wait_for_timeout(150)
        pg_gt.screenshot(path=str(shots_dir / 'garden-landscape-780x360.png'))
    pg_gt.set_viewport_size({'width': 390, 'height': 844})

    # Lesson 2 (Green · F9): no red box during count-in, advances across beats, Hand view shows art/hand-f9.webp
    pg_gt.locator('[data-g="map"]:visible').click()
    pg_gt.locator('.g-stop[data-i="1"]:visible').click()
    pg_gt.wait_for_selector('[data-g="hand-guide"]:visible')
    pg_gt.locator('[data-g="hand-guide"]:visible').click()
    f9_hand_ok = pg_gt.evaluate("() => { const im = document.querySelector('.hand-dlg img'); return im.decode().then(() => im.naturalWidth > 0 && im.getAttribute('src') === 'art/hand-f9.webp'); }")
    check(f9_hand_ok, 'Garden Lesson 2 (F9) Hand view loads art/hand-f9.webp')
    if shots_dir:
        pg_gt.wait_for_timeout(120)
        pg_gt.screenshot(path=str(shots_dir / 'garden-f9-hand-390x844.png'))
    pg_gt.locator('[data-g="hand-close"]:visible').click()
    pg_gt.evaluate("""() => {
      window._beatLog = [];
      const start = performance.now();
      const ctx = { state: 'running', get currentTime() { return (performance.now() - start) / 40; }, resume: async () => {} };
      Snd.ensure = () => ctx; Snd.load = async () => {};
      Snd.click = () => {}; Snd.pluck = () => {}; Snd.strum = () => {};
      const orig = window.setTimeout;
      window.setTimeout = (fn, ms, ...args) => orig(() => {
        const st = document.querySelector('.g-status')?.textContent || '';
        const nowEl = document.querySelector('.g-beat.now');
        const idx = nowEl ? [...document.querySelectorAll('.g-beat')].indexOf(nowEl) : -1;
        fn();
        const st2 = document.querySelector('.g-status')?.textContent || '';
        const nowEl2 = document.querySelector('.g-beat.now');
        const idx2 = nowEl2 ? [...document.querySelectorAll('.g-beat')].indexOf(nowEl2) : -1;
        if (st2.includes('Get ready')) window._beatLog.push(['ready', idx2]);
        else if (st2.includes('/8')) window._beatLog.push(['beat', idx2]);
      }, ms / 25, ...args);
    }""")
    pg_gt.locator('[data-g="play"]:visible').click()
    pg_gt.wait_for_selector('.g-step[data-i="1"][aria-pressed="true"]', timeout=6000)
    beat_check = pg_gt.evaluate("""() => {
      const readyOk = _beatLog.filter(x => x[0] === 'ready').every(x => x[1] === -1);
      const raw = _beatLog.filter(x => x[0] === 'beat').map(x => x[1]);
      const beats = raw.filter((v, i) => i === 0 || v !== raw[i - 1]);
      return { readyOk, beats, count: _beatLog.filter(x => x[0] === 'ready').length };
    }""")
    check(beat_check['readyOk'] and beat_check['count'] >= 4 and beat_check['beats'] == list(range(8)),
          f"Garden F9 count-in clears red box and steps 0..7 in sync ({beat_check})")
    if shots_dir:
        pg_gt.screenshot(path=str(shots_dir / 'garden-f9-lesson-390x844.png'))

    # Lesson 3 (Yellow · C7) Hand view
    pg_gt.locator('[data-g="map"]:visible').click()
    pg_gt.locator('.g-stop[data-i="2"]:visible').click()
    pg_gt.locator('[data-g="hand-guide"]:visible').click()
    c7_hand_ok = pg_gt.evaluate("() => { const im = document.querySelector('.hand-dlg img'); return im.decode().then(() => im.naturalWidth > 0 && im.getAttribute('src') === 'art/hand-c7.webp'); }")
    check(c7_hand_ok, 'Garden Lesson 3 (C7) Hand view loads art/hand-c7.webp')
    if shots_dir:
        pg_gt.wait_for_timeout(120)
        pg_gt.screenshot(path=str(shots_dir / 'garden-c7-hand-390x844.png'))
    pg_gt.locator('[data-g="hand-close"]:visible').click()

    # Lesson 4 (Switch chords) pair Hand view
    pg_gt.locator('[data-g="map"]:visible').click()
    pg_gt.locator('.g-stop[data-i="3"]:visible').click()
    pg_gt.locator('[data-g="hand-guide"]:visible').click()
    pair_ok = pg_gt.evaluate("() => [...document.querySelectorAll('.hand-dlg img')].map(i => i.getAttribute('src'))")
    check(pair_ok == ['art/hand-f9.webp', 'art/hand-c7.webp'], f'Garden Lesson 4 Hand view shows both F9 & C7 ({pair_ok})')
    if shots_dir:
        pg_gt.wait_for_timeout(120)
        pg_gt.screenshot(path=str(shots_dir / 'garden-switch-hand-390x844.png'))
    cx_gt.close()

    # Song Goal press (art/hand-f9.webp) & downstrum (art/thumb.webp) on Theo's ladder
    cx_sg = cb.new_context(viewport={'width': 390, 'height': 844})
    pg_sg = cx_sg.new_page()
    pg_sg.on('pageerror', lambda e: errs.append(f'sg-hand:{e}'))
    pg_sg.goto(base + '?profile=theo&nolog=1')
    pg_sg.wait_for_load_state('domcontentloaded')
    if pg_sg.locator('[data-act="lang"][data-l="en"]:visible').count():
        pg_sg.locator('[data-act="lang"][data-l="en"]:visible').click()
    if pg_sg.locator('[data-goal-act="tune-self"]:visible').count():
        pg_sg.locator('[data-goal-act="tune-self"]:visible').click()
    pg_sg.wait_for_selector('.stage-lesson')
    saw_press = False
    for _ in range(12):
        if pg_sg.locator('.press-card').count():
            pg_sg.locator('[data-goal-act="toggle-demo"]:visible').click()
            press_ok = pg_sg.evaluate("() => document.querySelector('.press-hand-img').decode().then(() => document.querySelector('.press-hand-img').getAttribute('src') === 'art/hand-f9.webp')")
            check(press_ok, 'Song Goal press lesson Hand view shows art/hand-f9.webp')
            if shots_dir:
                pg_sg.wait_for_timeout(120)
                pg_sg.screenshot(path=str(shots_dir / 'songgoal-press-f9-390x844.png'))
            saw_press = True
            break
        if pg_sg.locator('[data-goal-act="step-next"]:visible:not([disabled])').count():
            pg_sg.locator('[data-goal-act="step-next"]:visible').click()
        else:
            break
    check(saw_press, 'reached Song Goal press lesson on Theo')
    # Also verify adult Song Goal downstrum loads art/thumb.webp
    pg_sg.goto(base + '?profile=amanda&nolog=1')
    pg_sg.wait_for_load_state('domcontentloaded')
    if pg_sg.locator('[data-act="lang"][data-l="en"]:visible').count():
        pg_sg.locator('[data-act="lang"][data-l="en"]:visible').click()
    if pg_sg.locator('[data-goal-act="tune-self"]:visible').count():
        pg_sg.locator('[data-goal-act="tune-self"]:visible').click()
    pg_sg.wait_for_selector('.stage-lesson')
    saw_down = False
    for _ in range(6):
        if pg_sg.locator('.strum-guide image').count():
            href = pg_sg.locator('.strum-guide image').first.get_attribute('href')
            check(href == 'art/thumb.webp', f'Song Goal downstrum uses art/thumb.webp ({href})')
            if shots_dir:
                pg_sg.wait_for_timeout(120)
                pg_sg.screenshot(path=str(shots_dir / 'songgoal-downstrum-390x844.png'))
            saw_down = True
            break
        if pg_sg.locator('[data-goal-act="step-next"]:visible:not([disabled])').count():
            pg_sg.locator('[data-goal-act="step-next"]:visible').click()
        else:
            break
    check(saw_down, 'reached Song Goal downstrum lesson on Amanda')
    cx_sg.close()

    cb.close()

check(not errs, f'zero page errors across WebKit & Chromium: {errs}')
print(f'All iOS/Android gift-flow & PIMA hand checks passed ({len(checks)}).')
