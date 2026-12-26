"""First scan of a family card: sandbox "start from zero" reset, sticker setup guide, the family picker, then each person's first lesson."""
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
def check(cond, msg):
    assert cond, msg
    checks.append(msg)

FAMILY = {'id': 'test', 'name': 'Família Deia (teste)', 'joinCode': 'TEST-UKE', 'defaultLang': 'pt', 'email': '', 'extraEmails': []}
LEARNERS = [
    {'id': 'deia', 'name': 'Deia', 'role': 'adult', 'age': None, 'mode': 'mastery', 'kid': False, 'toddler': False, 'avatarUrl': 'avatars/deia.svg', 'emoji': '🌼', 'sortOrder': 0},
    {'id': 'augusto', 'name': 'Augusto', 'role': 'adult', 'age': None, 'mode': 'mastery', 'kid': False, 'toddler': False, 'avatarUrl': 'avatars/augusto.svg', 'emoji': '🎸', 'sortOrder': 1},
    {'id': 'julia', 'name': 'Julia', 'role': 'kid', 'age': 8, 'mode': 'kid-builder', 'kid': True, 'toddler': False, 'avatarUrl': 'avatars/julia.svg', 'emoji': '⭐', 'sortOrder': 2},
    {'id': 'lucas', 'name': 'Lucas', 'role': 'kid', 'age': 2, 'mode': 'kid-toddler', 'kid': True, 'toddler': True, 'avatarUrl': 'avatars/lucas.svg', 'emoji': '🧸', 'sortOrder': 3},
]

def seed(title, artist, mins=10, session_min=0, kid_arrange=''):
    st = {'lang': 'pt', 'onboarded': True, 'journeyVersion': 3,
          'goal': {'title': title, 'artist': artist, 'date': '2027-03-31', 'minutes': mins,
                   'skill': {'tune': False, 'strum': False, 'chords': []}, 'mastery': {}, 'history': [], 'tunedOn': None}}
    if session_min:
        st['sessionMin'] = session_min
    if kid_arrange:
        st['goal']['kidArrange'] = kid_arrange
    return st

STATES = {
    'deia': seed('Ainda Bem', 'Marisa Monte'),
    'augusto': seed('Three Little Birds', 'Bob Marley & The Wailers'),
    'julia': seed('Asa Branca (Baião)', 'Luiz Gonzaga (Excerpt)', 5, 5, 'kid-builder'),
    'lucas': seed('O Sapo Não Lava o Pé', 'Tradicional (1 dedo)', 5, 3),
}

FE_FAMILY = {**FAMILY, 'name': 'Família Fê (teste)'}
FE_LEARNERS = [
    {'id': 'fe', 'name': 'Fê', 'role': 'adult', 'age': None, 'mode': 'mastery', 'kid': False, 'toddler': False, 'avatarUrl': 'avatars/fe.svg', 'emoji': '🌺', 'sortOrder': 0},
    {'id': 'max', 'name': 'Max', 'role': 'adult', 'age': None, 'mode': 'mastery', 'kid': False, 'toddler': False, 'avatarUrl': 'avatars/max.svg', 'emoji': '🎸', 'sortOrder': 1},
    {'id': 'elena', 'name': 'Elena', 'role': 'kid', 'age': 7, 'mode': 'kid-builder', 'kid': True, 'toddler': False, 'avatarUrl': 'avatars/elena.svg', 'emoji': '🦄', 'sortOrder': 2},
    {'id': 'mathias', 'name': 'Mathias', 'role': 'kid', 'age': 5, 'mode': 'kid-explorer', 'kid': True, 'toddler': False, 'avatarUrl': 'avatars/mathias.svg', 'emoji': '🦕', 'sortOrder': 3},
]
FE_STATES = {
    'fe': seed('Ainda Bem', 'Marisa Monte'),
    'max': seed('Three Little Birds', 'Bob Marley & The Wailers'),
    'elena': seed('Asa Branca (Baião)', 'Luiz Gonzaga (Excerpt)', 5, 5, 'kid-builder'),
    'mathias': seed('O Sapo Não Lava o Pé', 'Tradicional (1 dedo)', 5, 5),
}

def make_handler(joins, pushes, FAMILY=FAMILY, LEARNERS=LEARNERS, STATES=STATES):
    def handle(route):
        url, req = route.request.url, route.request
        if '/api/auth' in url and 'action=join' in url and req.method == 'POST':
            joins.append(json.loads(req.post_data or '{}'))
            return route.fulfill(status=200, content_type='application/json', body=json.dumps({
                'sessionToken': 'tok', 'family': FAMILY, 'learners': LEARNERS, 'emailOtpReady': False, 'syncConfigured': True}))
        if '/api/auth' in url and 'action=me' in url:
            me = {'authenticated': True, 'syncConfigured': True, 'family': FAMILY, 'learners': LEARNERS} if joins else {'authenticated': False}
            return route.fulfill(status=200, content_type='application/json', body=json.dumps(me))
        if '/api/sync' in url:
            if req.method == 'POST':
                pushes.append(json.loads(req.post_data or '{}'))
                return route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
            return route.fulfill(status=200, content_type='application/json', body=json.dumps({
                'learners': [{**l, 'state': STATES[l['id']]} for l in LEARNERS]}))
        if '/api/' in url:
            return route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
        return route.continue_()
    return handle

errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for vp, tag in [({'width': 360, 'height': 780}, 'phone'), ({'width': 780, 'height': 360}, 'landscape')]:
        joins, pushes = [], []
        cx = b.new_context(viewport=vp, is_mobile=True, has_touch=True, service_workers='block')

        cx.route('**/*', make_handler(joins, pushes))
        pg = cx.new_page()
        pg.on('pageerror', lambda e, tag=tag: errs.append(f'{tag}:{e}'))

        # Leftovers of an earlier test run on this device, plus a real family's data that must survive.
        pg.goto(base + '?nolog=1')
        pg.evaluate("""() => {
            localStorage.setItem('uke-master-v1-test-julia', JSON.stringify({ onboarded: true, lang: 'pt', goal: { title: 'Old', history: [{ d: 'x' }] } }));
            localStorage.setItem('uke-last-learner-test', 'julia');
            localStorage.setItem('uke-stickers-test', 'done');
            localStorage.setItem('uke-master-v1-amanda', JSON.stringify({ onboarded: true, keep: 'amanda' }));
            localStorage.setItem('uke-master-v1-theo', JSON.stringify({ onboarded: true, keep: 'theo' }));
        }""")

        pg.goto(base + '?code=TEST-UKE&fresh=1&as=deia&nolog=1')
        pg.wait_for_selector('.sticker-setup-dlg')
        check(len(joins) == 1 and joins[0].get('fresh') is True and joins[0].get('as') == 'deia', f'[{tag}] fresh sandbox join sent once ({joins})')
        check(all(k not in pg.url for k in ('code=', 'fresh=', 'as=')), f'[{tag}] join params stripped ({pg.url})')
        kept = pg.evaluate("() => [localStorage.getItem('uke-master-v1-amanda'), localStorage.getItem('uke-master-v1-theo'), localStorage.getItem('uke-master-v1-test-julia'), localStorage.getItem('uke-stickers-test')]")
        check('"keep":"amanda"' in kept[0] and '"keep":"theo"' in kept[1], f'[{tag}] real learners untouched by the sandbox reset')
        check('Asa Branca' in kept[2] and '"Old"' not in kept[2], f'[{tag}] sandbox learner restarted from the seed ({kept[2][:80]})')
        check(kept[3] is None, f'[{tag}] sticker flag cleared by the reset')

        # Sticker guide comes first, in Portuguese, with all four spots.
        dlg = pg.locator('.sticker-setup-dlg')
        check('cole os 4 adesivos' in dlg.inner_text(), f'[{tag}] sticker intro shown before the picker')
        check(dlg.locator('svg.sticker-setup circle').count() == 4, f'[{tag}] intro draws 4 stickers')
        if shots_dir:
            pg.screenshot(path=str(shots_dir / f'stickers-intro-{tag}.png'))
        expect = [('Verde', 'E (Mi)', 'casa 1'), ('Amarelo', 'A (Lá)', 'casa 1'), ('Azul', 'G (Sol)', 'casa 2'), ('Vermelho', 'A (Lá)', 'casa 3')]
        for n, (colour, string, fret) in enumerate(expect, start=1):
            pg.locator('.sticker-setup-dlg .btn.big').click()
            pg.wait_for_selector(f'.sticker-setup-dlg[data-step="{n}"]')
            txt = dlg.inner_text().replace('\n', ' ')
            check(colour in txt and string in txt and fret.capitalize() in txt, f'[{tag}] step {n}: {colour} on {string}, {fret} ({txt[:90]})')
            box = pg.locator('.sticker-setup-dlg .btn.big').bounding_box()
            check(box['height'] >= 44, f'[{tag}] step {n} main button is a 44 px tap target')
            if shots_dir and n in (1, 3):
                pg.screenshot(path=str(shots_dir / f'stickers-step{n}-{tag}.png'))
        pg.locator('.sticker-setup-dlg .btn.big').click()
        pg.wait_for_selector('.sticker-setup-dlg[data-step="5"]')
        check(dlg.locator('.st-list li').count() == 4, f'[{tag}] final check lists the 4 stickers')
        check(pg.evaluate('() => document.documentElement.scrollWidth <= innerWidth'), f'[{tag}] no sideways scroll')
        if shots_dir:
            pg.screenshot(path=str(shots_dir / f'stickers-check-{tag}.png'))
        pg.locator('[data-act="sticker-done"]').click()

        # Then the picker, with the same four people as Deia's card.
        pg.wait_for_selector('.picker-dlg')
        names = pg.locator('.picker-card b').all_inner_texts()
        check(names == ['Deia', 'Augusto', 'Julia', 'Lucas'], f'[{tag}] picker lists Deia\'s family ({names})')
        check('Família Deia (teste)' in pg.locator('.picker-head h3').inner_text(), f'[{tag}] picker shows the test family name')
        check(pg.locator('.picker-stickers.done').count() == 1, f'[{tag}] picker keeps a sticker-map entry once done')
        check(pg.evaluate("() => localStorage.getItem('uke-stickers-test')") == 'done', f'[{tag}] sticker setup remembered on this device')
        if shots_dir:
            pg.screenshot(path=str(shots_dir / f'picker-{tag}.png'))

        # Sticker map can be reopened from the picker and returns to it.
        pg.locator('.picker-stickers').click()
        pg.wait_for_selector('.sticker-setup-dlg[data-step="0"]')
        pg.locator('.sticker-setup-dlg [data-act="closepeek"]').click()
        pg.wait_for_selector('.picker-dlg')
        check(True, f'[{tag}] sticker map reopens from the picker and returns to it')

        # Julia opens straight into her song with no second sticker prompt.
        pg.locator('.picker-card[data-profile="julia"]').click()
        pg.wait_for_url('**profile=julia**')
        pg.wait_for_timeout(500)
        check(pg.locator('.sticker-setup-dlg').count() == 0, f'[{tag}] no repeat prompt once stickers are done')
        check(pg.evaluate("() => window.UkeProfile.key") == 'uke-master-v1-test-julia', f'[{tag}] Julia saves under the sandbox key')
        cx.close()

    # "Later" on the intro: picker opens, and a kid who has never played is asked once per visit.
    cx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
    cx.route('**/*', make_handler([], []))
    pg = cx.new_page()
    pg.on('pageerror', lambda e: errs.append(f'later:{e}'))
    pg.goto(base + '?code=TEST-UKE&fresh=1&nolog=1')
    pg.wait_for_selector('.sticker-setup-dlg')
    pg.locator('.sticker-setup-dlg [data-act="closepeek"]').click()
    pg.wait_for_selector('.picker-dlg')
    check(pg.locator('.picker-stickers:not(.done)').count() == 1, '"Later" leaves a first-time sticker reminder in the picker')
    pg.locator('.picker-card[data-profile="julia"]').click()
    pg.wait_for_url('**profile=julia**')
    pg.wait_for_selector('.sticker-setup-dlg')
    check(True, 'a kid with no history is asked about the stickers')
    pg.locator('.sticker-setup-dlg [data-act="closepeek"]').click()
    pg.reload()
    pg.wait_for_timeout(500)
    check(pg.locator('.sticker-setup-dlg').count() == 0, 'the kid prompt shows once per visit, not on every reload')
    cx.close()

    # Fê's card: same guide, her own four people, and each of them lands on a first lesson they can start.
    joins = []
    cx = b.new_context(viewport={'width': 360, 'height': 780}, is_mobile=True, has_touch=True, service_workers='block')
    cx.route('**/*', make_handler(joins, [], FE_FAMILY, FE_LEARNERS, FE_STATES))
    pg = cx.new_page()
    pg.on('pageerror', lambda e: errs.append(f'fe:{e}'))
    pg.goto(base + '?code=TEST-UKE&fresh=1&as=fe&nolog=1')
    pg.wait_for_selector('.sticker-setup-dlg')
    check(joins and joins[0].get('as') == 'fe', f'[fe] fresh sandbox join asks for Fê\'s roster ({joins})')
    check('cole os 4 adesivos' in pg.locator('.sticker-setup-dlg').inner_text(), '[fe] sticker intro shown first')
    for n in range(1, 6):
        pg.locator('.sticker-setup-dlg .btn.big').click()
        pg.wait_for_selector(f'.sticker-setup-dlg[data-step="{n}"]')
    pg.locator('[data-act="sticker-done"]').click()
    pg.wait_for_selector('.picker-dlg:visible')
    names = pg.locator('.picker-card b').all_inner_texts()
    check(names == ['Fê', 'Max', 'Elena', 'Mathias'], f'[fe] picker lists Fê\'s family ({names})')
    first = {
        'fe': ('Segurar o ukulele com conforto', 'adult starts with holding the ukulele'),
        'max': ('Segurar o ukulele com conforto', 'adult starts with holding the ukulele'),
        'elena': ('Segure seu ukulele', 'kid starts with holding the ukulele'),
        'mathias': ('O Sapo Não Lava o Pé', 'one-finger kid starts in his song garden'),
    }
    for lid, (want, why) in first.items():
        if not pg.locator('.picker-dlg:visible').count():
            pg.locator('#top-picker').click()
            pg.wait_for_selector('.picker-dlg:visible')
        pg.locator(f'.picker-card[data-profile="{lid}"]').click()
        pg.wait_for_function(f"() => window.UkeProfile && window.UkeProfile.id === '{lid}' && !document.querySelector('dialog[open]')")
        check(pg.evaluate('() => window.UkeProfile.key') == f'uke-master-v1-test-{lid}', f'[fe] {lid} saves under the sandbox key')
        pg.wait_for_selector('.link-btn.strong')
        check('Afine' in pg.locator('main').inner_text(), f'[fe] {lid} is asked to tune first')
        pg.locator('.link-btn.strong').click()
        pg.wait_for_function('(t) => document.querySelector("main").innerText.includes(t)', arg=want)
        check(pg.locator('main button:visible').count() >= 1, f'[fe] {lid}: {why}, with a button to go on')
        check(pg.evaluate('() => document.documentElement.scrollWidth <= innerWidth'), f'[fe] {lid}: no sideways scroll')
        if shots_dir:
            pg.screenshot(path=str(shots_dir / f'first-lesson-{lid}.png'))
    cx.close()

    # English strings exist too.
    cx = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    cx.route('**/*', make_handler([], []))
    pg = cx.new_page()
    pg.on('pageerror', lambda e: errs.append(f'en:{e}'))
    pg.goto(base + '?code=TEST-UKE&fresh=1&nolog=1')
    pg.wait_for_selector('.sticker-setup-dlg')
    pg.locator('.sticker-setup-dlg [data-act="closepeek"]').click()
    pg.wait_for_selector('.picker-dlg')
    pg.locator('.picker-dlg [data-act="closepeek"]').click()
    pg.locator('#lang').click()
    pg.locator('#top-picker').click()
    pg.locator('.picker-stickers').click()
    check('stick the 4 stickers' in pg.locator('.sticker-setup-dlg').inner_text(), 'sticker guide has English text')
    cx.close()
    b.close()

check(not errs, f'zero page errors: {errs}')
print(f'All first-scan checks passed ({len(checks)}).')
