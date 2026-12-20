"""Exercise all three strokes and the optional timed warm-up without a real mic."""
from playwright.sync_api import sync_playwright
import sys

base = sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765/'
with sync_playwright() as p:
    for engine in [p.chromium,p.webkit]:
        browser=engine.launch()
        page=browser.new_page(viewport={'width':390,'height':844},service_workers='block')
        page.set_default_timeout(4000)
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) and r.request.method=='GET' else r.abort())
        page.goto(base+'?profile=strumtest&name=Solo&kid=2&nolog=1')
        def click(s): page.locator(s+':visible').first.click()
        def act(a): click('[data-g="'+a+'"]')
        click('[data-l=pt]')
        click('[data-course=sapo]')
        click('[data-goal-act=tune-self]')
        click('.g-stop[data-i="0"]')
        before=page.evaluate('__uke.S().goal.history')
        page.evaluate("""()=>{
          window.strokes=[];
          new MutationObserver(()=>{
            const neck=document.querySelector('.gn:has(.gn-return)');
            if(!neck || !neck.querySelector('.gn-lit')) return;
            const up=neck.classList.contains('gn-up');
            const visible=sel=>neck.querySelector(sel).getBoundingClientRect().width>0;
            const frame=[up,visible('.gn-return'),visible('.gn-return-arrow'),visible('.gn-downstroke'),visible('.gn-down'),neck.querySelectorAll('.gn-sounds .gn-lit').length];
            if(strokes.at(-1)?.[0]!==up) strokes.push(frame);
          }).observe(document.querySelector('main'),{attributes:true,subtree:true,attributeFilter:['class']});
          window.notes=[];window.dirs=[];window.clicks=[];
          const start=performance.now();
          const ctx={get currentTime(){return (performance.now()-start)/50}};
          Snd.ensure=()=>ctx;Snd.load=async()=>{};
          Snd.click=t=>clicks.push(t);Snd.pluck=(m,t)=>notes.push(m);
          Snd.strum=(m,t,d)=>dirs.push(d);
          const schedule=window.setTimeout;
          window.setTimeout=(fn,ms,...args)=>schedule(fn,ms/20,...args);
        }""")
        for k in range(3):
            assert page.locator('[data-grip][aria-pressed=true]').get_attribute('data-grip')==str(k)
            page.locator('.gn-downstroke').evaluate('e=>e.decode()')
            page.screenshot(path='/tmp/uke613-'+engine.name+str(k)+'.png')
            act('play')
            page.wait_for_selector('[data-g=play]:visible')
        assert page.evaluate('notes')==[67,60,64,69]*2,page.evaluate('notes')
        assert page.evaluate('strokes')==[[False,False,False,True,True,4],[True,True,True,False,False,3]]*4,page.evaluate('strokes')
        assert page.evaluate('dirs')==list('DDDDDUDUDUDU'),page.evaluate('dirs')
        assert page.locator('[data-g=phase][aria-pressed=true]').get_attribute('data-i')=='1'
        assert page.locator('.g-beat').count()==8
        act('pattern')
        assert page.locator('.g-beat').count()==4
        act('map')
        act('warm')
        act('minute')
        page.screenshot(path='/tmp/uke613-'+engine.name+'warm.png')
        page.evaluate('notes=[];clicks=[]')
        act('play')
        page.wait_for_selector('[data-g=listen]:visible',timeout=8000)
        assert page.evaluate('notes')==[67,60,64,69]*14
        assert page.evaluate('clicks.length===60 && Math.abs(clicks[59]-clicks[0]-59)<.001')
        assert page.evaluate('__uke.S().goal.history')==before
        browser.close()
        print(engine.name,'strumming and one-minute warm-up passed')
