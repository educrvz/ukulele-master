"""Offline song playback in isolated contexts. No real microphone or user profiles."""
from playwright.sync_api import sync_playwright
import sys
from pathlib import Path
base=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765/'
out=Path('/tmp/garden-review')
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    for engine in (p.chromium,p.webkit):
        browser=engine.launch()
        context=browser.new_context(viewport={'width':390,'height':844})
        page=context.new_page()
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_default_timeout(5500)
        page.goto(base+'?profile=singtest&name=Solo&kid=2&nolog=1')
        page.locator('[data-l=pt]').click()
        page.locator('.g-feature').click()
        page.locator('[data-goal-act=tune-self]').click()
        if engine==p.chromium:
            page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
            context.set_offline(True)
            page.reload()
        def click(act): page.locator('[data-g="'+act+'"]:visible').first.click()
        def lesson(i): page.locator('.g-stop[data-i="'+str(i)+'"]:visible').click()
        lesson(5)
        assert page.locator('.g-lyrics:visible [data-line]').count()==9
        click('lyrics')
        assert page.locator('.gn:visible').count()==1
        click('lyrics')
        assert page.locator('.g-lyrics:visible b').count()==9
        assert page.locator('.g-lyrics b').last.inner_text()=='F9 ↓↓'
        before=page.evaluate('__uke.S().goal.history')
        page.evaluate("""() => {
          window.notes=[]; window.melodies=[]; window.lines=new Set();
          const original=Snd.strum;
          Snd.strum=function(m,t,...args){notes.push([m,t]);return original.call(this,m,t,...args)};
          const origMel=Snd.melody;
          Snd.melody=function(m,t,d,...args){melodies.push([m,t,d]);return origMel.call(this,m,t,d,...args)};
          new MutationObserver(()=>{const line=document.querySelector('.g-line'); if(line)lines.add(line.innerText)}).observe(document.querySelector('main'),{subtree:true,childList:true});
        }""")
        click('play')
        page.wait_for_function('melodies.length>=44')
        page.wait_for_timeout(3600)
        page.screenshot(path=str(out/(engine.name+'-sung.png')))
        assert page.evaluate('notes.length')==10
        assert page.evaluate('melodies.length')==44
        assert page.evaluate('Math.abs(notes[0][1]-melodies[0][1]-1.25)<.01')
        assert page.evaluate('Math.abs(notes[9][1]-notes[0][1]-15)<.01')
        click('voice')
        assert page.locator('.g-voice').get_attribute('aria-pressed')=='false'
        click('voice')
        page.wait_for_selector('.g-step[data-i="1"][aria-pressed=true]',timeout=22000)
        assert page.evaluate('Borboletinha.lines.every(l=>lines.has(l.syllables.join("")))'),page.evaluate('[...lines]')
        click('map')
        lesson(4)
        click('part')
        click('speed')
        click('play')
        page.wait_for_function('notes.length===16')
        assert page.evaluate('melodies.length>44 && notes.length===16')
        click('stop')
        click('map')
        lesson(2)
        click('excerpt')
        click('play')
        page.wait_for_function('notes.length===17')
        assert page.evaluate('notes.length===17')
        click('map')
        page.wait_for_timeout(800)
        assert page.locator('.g-map').is_visible()
        assert page.evaluate('__uke.S().goal.history')==before
        assert not errors,errors
        print(engine.name, 'sing-along passed',flush=True)
        browser.close()
