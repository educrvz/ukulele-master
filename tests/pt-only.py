"""Portuguese-only learner (`ptOnly` in saved state): no English, no letter note names, from the first scan to the song lessons."""
import json
import pathlib
import re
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

FAMILY = {'id': 'ptfam', 'name': 'Família Teste PT', 'joinCode': 'PT-UKE', 'defaultLang': 'pt', 'email': '', 'extraEmails': []}
KID = {'id': 'ceci', 'name': 'Ceci', 'role': 'kid', 'age': 6, 'mode': 'kid-explorer', 'kid': True, 'toddler': False,
       'avatarUrl': 'avatars/cecilia.svg', 'emoji': '🦋', 'sortOrder': 0}
OTHER = {'id': 'mae', 'name': 'Mãe', 'role': 'adult', 'age': None, 'mode': 'mastery', 'kid': False, 'toddler': False,
         'avatarUrl': '', 'emoji': '🌷', 'sortOrder': 1}

def state(title, artist, pt_only, mins=5):
    st = {'lang': 'pt', 'onboarded': True, 'journeyVersion': 3, 'sessionMin': 5,
          'goal': {'title': title, 'artist': artist, 'date': '2027-03-31', 'minutes': mins,
                   'skill': {'tune': False, 'strum': False, 'chords': []}, 'mastery': {}, 'history': [], 'tunedOn': None}}
    if pt_only:
        st['ptOnly'] = True
    return st

STATES = {'ceci': state('Borboletinha', 'Tradicional (1 dedo)', True), 'mae': state('Ainda Bem', 'Marisa Monte', False, 10)}
LEARNERS = [KID, OTHER]

def handler(route):
    url, req = route.request.url, route.request
    if '/api/auth' in url and 'action=join' in url:
        return route.fulfill(status=200, content_type='application/json', body=json.dumps({
            'sessionToken': 'tok', 'family': FAMILY, 'learners': LEARNERS, 'emailOtpReady': False, 'syncConfigured': True}))
    if '/api/auth' in url and 'action=me' in url:
        return route.fulfill(status=200, content_type='application/json', body=json.dumps(
            {'authenticated': True, 'syncConfigured': True, 'family': FAMILY, 'learners': LEARNERS}))
    if '/api/sync' in url:
        if req.method == 'POST':
            return route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
        return route.fulfill(status=200, content_type='application/json', body=json.dumps(
            {'learners': [{**l, 'state': STATES[l['id']]} for l in LEARNERS]}))
    if '/api/' in url:
        return route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
    return route.continue_()

# Letter note names in any of the forms the app uses: "A (Lá)", a chord symbol, a lone letter label, a letter list.
LETTERS = re.compile(r'[A-G][#♯b♭]?m?\s*\((?:Dó|Ré|Mi|Fá|Sol|Lá|Si)|(?<![\wÀ-ÿ])(?:F9|C7|Fadd9|G6|Am|Dm)(?![\wÀ-ÿ])|(?:^|\n)\s*[A-G]\s*(?:\n|$)|[A-G] · [A-G]|\([A-G][#♯b♭]?\)')
VISIBLE = """() => {
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const el = w.currentNode.parentElement;
    if (!el || ['SCRIPT', 'STYLE', 'OPTION'].includes(el.tagName)) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') continue;
    const t = w.currentNode.nodeValue.trim();
    if (t) out.push(t);
  }
  return out.join('\\n');
}"""

def no_letters(pg, where):
    pg.wait_for_timeout(350)
    text = pg.evaluate(VISIBLE)
    hit = LETTERS.search(text)
    check(not hit, f'{where}: no letter note names on screen ({text[max(0, hit.start() - 40):hit.end() + 40]!r})' if hit else f'{where}: no letter note names on screen')
    english = re.search(r'\b(Tune|Start|Next|Listen|Play along|Open strings|Mini-games|Feedback|Skip|Easy|Hard)\b', text)
    check(not english, f'{where}: no English words ({english.group(0) if english else ""})')
    if shots_dir:
        pg.screenshot(path=str(shots_dir / (re.sub(r'[^a-z0-9]+', '-', where.lower()).strip('-') + '.png')))

errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    cx = b.new_context(viewport={'width': 360, 'height': 780}, is_mobile=True, has_touch=True, service_workers='block')
    cx.route('**/*', handler)
    pg = cx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(base + '?join=abc&nolog=1')
    pg.wait_for_selector('.sticker-setup-dlg')
    check(pg.evaluate('() => window.UkeProfile.id') == 'ceci', 'the first learner of the family is active after the scan')
    check(pg.evaluate('() => window.UkeSolfege.active()'), 'Portuguese-only names are switched on for her')
    check(pg.locator('#lang').is_hidden(), 'the language button is hidden for her')
    no_letters(pg, 'sticker intro')
    for n in range(1, 6):
        pg.locator('.sticker-setup-dlg .btn.big').click()
        pg.wait_for_selector(f'.sticker-setup-dlg[data-step="{n}"]')
        no_letters(pg, f'sticker step {n}')
    check('corda Mi' in pg.evaluate(VISIBLE) or 'Mi' in pg.evaluate(VISIBLE), 'sticker check names strings in Portuguese')
    pg.locator('[data-act="sticker-done"]').click()
    pg.wait_for_selector('.picker-dlg:visible')
    no_letters(pg, 'picker')
    pg.locator('.picker-card[data-profile="ceci"]').click()
    pg.wait_for_function("() => !document.querySelector('dialog[open]')")
    pg.wait_for_selector('.link-btn.strong')
    main = pg.locator('main').inner_text()
    check('Sol' in main and 'Dó' in main and 'Mi' in main and 'Lá' in main, 'tuner shows Sol, Dó, Mi, Lá')
    no_letters(pg, 'tuner')
    pg.locator('.link-btn.strong').click()
    pg.wait_for_function('() => document.querySelector("main").innerText.includes("Borboletinha")')
    no_letters(pg, 'song garden map')
    # Walk the six garden stops: open each one and look at its first screen.
    opened = 0
    for i in range(6):
        btn = pg.locator(f'[data-g="open"][data-i="{i}"]:visible')
        if not btn.count() or btn.first.is_disabled():
            continue
        btn.first.click()
        pg.wait_for_timeout(500)
        no_letters(pg, f'garden lesson {i + 1}')
        for ph in (1, 2):
            tab = pg.locator(f'[data-g="phase"][data-i="{ph}"]:visible')
            if tab.count():
                tab.first.click()
                no_letters(pg, f'garden lesson {i + 1} phase {ph + 1}')
        opened += 1
        pg.locator('[data-g="map"]:visible').first.click()
        pg.wait_for_timeout(300)
    check(opened >= 1, f'garden lessons opened and checked: {opened}')
    check(pg.evaluate("() => localStorage.getItem('uke-master-v1-ptfam-ceci').includes('\"ptOnly\":true')"), 'the flag stays in her saved state')
    check(pg.evaluate("() => JSON.parse(localStorage.getItem('uke-master-v1-ptfam-ceci')).lang") == 'pt', 'her language is Portuguese')

    # The other person in the same family keeps the normal bilingual names.
    pg.locator('#top-picker').click()
    pg.wait_for_selector('.picker-dlg:visible')
    pg.locator('.picker-card[data-profile="mae"]').click()
    pg.wait_for_url('**profile=mae**')
    pg.wait_for_selector('.link-btn.strong')
    check(not pg.evaluate('() => window.UkeSolfege.active()'), 'another learner is not affected')
    check('G (Sol)' in pg.locator('main').inner_text(), 'another learner still sees letter + Portuguese name')
    check(pg.locator('#lang').is_visible(), 'another learner still has the language button')
    cx.close()
    b.close()

check(not errs, f'zero page errors: {errs}')
print(f'All Portuguese-only checks passed ({len(checks)}).')
