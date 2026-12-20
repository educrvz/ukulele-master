"""Isolated browser coverage for Borboletinha. No external traffic, learner data or real mic."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
base = sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:18765/'
out = Path('/tmp/garden-review')
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(service_workers='block')
    errors=[]
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) and r.request.method=='GET' else r.abort())
    page.set_default_timeout(2200)
    page.goto(base+'?profile=journeytest&name=Garden&kid=2&nolog=1')
    def click(s): page.locator(s).first.click()
    def act(a): click(f'[data-g="{a}"]:visible')
    def lesson(i): click(f'.g-stop[data-i="{i}"]:visible')
    def shot(name):
        page.wait_for_timeout(100)
        page.screenshot(path=str(out/(name+'.png')))
        d=page.eval_on_selector('main','e=>[e.scrollHeight-e.clientHeight,e.scrollWidth-e.clientWidth]')
        print(name,d)
        assert max(d)<3, (name,d)
    page.set_viewport_size(dict(width=390,height=844))
    shot('welcome')
    click('text=English')
    shot('picker')
    click('.g-feature')
    shot('tuner')
    click('[data-goal-act="tune-self"]')
    for width,height,theme in [(1360,840,'light'),(390,844,'light'),(390,844,'dark')]:
        page.set_viewport_size(dict(width=width,height=height))
        page.evaluate("t=>document.documentElement.dataset.theme=t",theme)
        prefix=str(width)+theme
        shot(prefix+'map')
        for i in [0,1,3,4,5]:
            lesson(i)
            if i==0:
                assert page.locator('.gn-downstroke').evaluate('im=>im.decode().then(()=>im.naturalWidth>0)')
                assert page.locator('.gn-down').count()==1
            if i==3:
                assert page.locator('.g-beat').count()==6
                assert page.locator('.g-beat.rest').count()==2
            shot(prefix+str(i))
            act('map')
        click('#lang')
    act('warm')
    act('play')
    page.wait_for_timeout(500)
    act('stop')
    act('map')
    for i in range(6):
        click('.g-invite .g-main')
        for j in range(2 if i==4 else 1):
            click('.g-step[data-i="2"]')
            act('self')
        assert page.inner_text('.g-stars').strip().endswith(str(i+1))
        page.reload()
        page.wait_for_selector('.g-map')
    shot('finished')
    lesson(5)
    click('.g-step[data-i="2"]')
    act('self')
    assert page.inner_text('.g-stars').strip().endswith('6')
    assert page.evaluate('__uke.S().goal.history.every(h=>h.evidence==="self")')
    click('#top-song')
    assert page.locator('.goal-facts:visible').count()==1
    assert page.locator('.tier-box:visible [data-goal-act="set-groove"]').count()==6
    click('.g-stop[data-i="1"]:visible')
    page.wait_for_selector('.g-lesson')
    # Verify the real UI drives the production chord checker, without opening a real mic.
    page.evaluate('''() => {
      Mic.start=async (feed, record) => { if (record !== false) throw Error('Unexpected recording'); window.feed=feed; };
      let t=1000;
      window.attack=(chord,midi)=>{
        const bins=Array(12).fill(0);
        UKE.CHORDS[chord].midi.forEach(m=>bins[m%12]=1);
        for(let i=0;i<12;i++) window.feed({t:t+i*30,rms:.1,floor:.001,flat:.01,
          onset:i===0,midi,clarity:midi ? .99 : 0,chroma:()=>bins});
        t+=900;
      };
    }''')
    click('.g-step[data-i="2"]')
    act('listen')
    page.wait_for_timeout(720)
    page.evaluate("attack('C7')")
    assert page.locator('.g-beat.hit').count()==0
    page.evaluate("for(const n of [0,0,67,60]) attack('Fadd9',n)")
    assert 'Fá' in page.inner_text('.g-status')
    assert page.locator('.gn-sounds .gn-target[data-string="2"]').count()==1
    page.evaluate("for(const n of [65,69,0,0]) attack('Fadd9',n)")
    page.wait_for_selector('.g-map')
    assert page.evaluate('__uke.S().goal.history.at(-1).evidence')=='mic'
    assert page.inner_text('.g-stars').strip().endswith('6')
    lesson(3)
    click('.g-step[data-i="2"]')
    act('listen')
    page.wait_for_timeout(720)
    page.evaluate("attack('Fadd9'); attack('Fadd9'); attack('C7'); attack('C7')")
    assert page.locator('.g-beat.now.Fadd9').count()==1
    assert page.locator('.g-beat').count()==6
    page.evaluate("attack('Fadd9'); attack('Fadd9')")
    page.wait_for_selector('.g-map')
    lesson(2)
    click('.g-step[data-i="2"]')
    act('listen')
    page.wait_for_timeout(720)
    page.evaluate("for(const n of [0,0,67,60,64]) attack('C7',n)")
    assert 'B♭' in page.inner_text('.g-status')
    assert page.locator('.gn-sounds .gn-target[data-string="3"]').count()==1
    act('stop')
    act('map')
    lesson(4)
    act('part')
    click('.g-step[data-i="2"]')
    act('listen')
    page.wait_for_timeout(720)
    page.evaluate("for(const c of ['Fadd9','C7','C7','Fadd9','Fadd9','Fadd9']) attack(c)")
    assert page.locator('.g-lesson').count()==1
    assert 'A' in page.inner_text('[data-g=part]')
    act('part')
    act('part')
    click('.g-step[data-i="2"]')
    act('self')
    assert page.evaluate('__uke.S().goal.history.at(-1).parts')==['self','mic']
    page.reload()
    page.wait_for_selector('.g-map')
    assert page.locator('.g-stop[data-i="4"]:visible em').inner_text() in ['Mixed','Mista']
    assert page.locator('.g-stop[data-i="1"]:visible em').inner_text()=='Mic'
    page.evaluate("""() => {
        const key=UkeProfile.key, s=JSON.parse(localStorage.getItem(key));
        s.goal.history=[]; s.goal.mastery.downstrum=0; s.goal.skipped={downstrum:true};
        localStorage.setItem(key, JSON.stringify(s));
    }""")
    page.reload()
    page.wait_for_selector('.g-map')
    assert page.locator('.g-stop[data-i="0"]:visible em').inner_text() in ['Skipped','Pulada']
    assert page.locator('.g-stop[data-i="1"]:visible em').inner_text() in ['Prior','Anterior']
    assert not errors, errors
    print('Garden checks passed.')
