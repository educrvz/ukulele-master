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
          window.notes=[]; window.lines=new Set();window.vocals=[];
          const original=Snd.strum;
          Snd.strum=function(m,t,...args){notes.push([m,t]);return original.call(this,m,t,...args)};
          const start=AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start=function(...args){
            if(this.buffer?.duration>15) vocals.push([this.buffer.duration,...args]);
            return start.apply(this,args);
          };
          new MutationObserver(()=>{const line=document.querySelector('.g-line'); if(line)lines.add(line.innerText)}).observe(document.querySelector('main'),{subtree:true,childList:true});
        }""")
        click('play')
        page.wait_for_function('vocals.length===1')
        page.wait_for_timeout(3600)
        page.screenshot(path=str(out/(engine.name+'-sung.png')))
        assert page.evaluate('notes.length')==10
        assert page.evaluate('Math.abs(notes[0][1]-vocals[0][1]-1.25)<.001')
        assert page.evaluate('Math.abs(notes[9][1]-notes[0][1]-15)<.001')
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
        page.wait_for_function('vocals.length===2')
        assert page.evaluate('Math.abs(vocals[1][2]-32/3)<.01 && notes.length===16')
        click('stop')
        click('map')
        lesson(2)
        click('excerpt')
        click('play')
        page.wait_for_function('vocals.length===3')
        assert page.evaluate('notes.length===17 && Math.abs(vocals[2][2]-8/3)<.01')
        click('map')
        page.wait_for_timeout(800)
        assert page.locator('.g-map').is_visible()
        assert page.evaluate('__uke.S().goal.history')==before
        assert not errors,errors
        print(engine.name, 'sing-along passed',flush=True)
        browser.close()
