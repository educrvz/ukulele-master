"""Isolated five-song library, note schedules, evidence and offline audio checks."""

import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/"
out = Path("/tmp/garden-review")
out.mkdir(exist_ok=True)


def check(engine):
    browser = engine.launch()
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844}, reduced_motion="reduce"
    )
    page = ctx.new_page()
    page.set_default_timeout(5500)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog", lambda d: d.accept())
    page.goto(base + "?profile=classroomtest&name=Solo&kid=2&nolog=1")
    page.locator("[data-l=pt]").click()
    if engine.name == "chromium":
        page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
        ctx.set_offline(True)
        page.reload()

    def shot(label):
        page.wait_for_timeout(200)
        page.screenshot(path=str(out / (engine.name + "-" + label + ".png")))

    def click(a):
        page.locator('[data-g="' + a + '"]:visible').first.click()

    def lesson(i):
        page.locator('.g-stop[data-i="' + str(i) + '"]:visible').click()

    def choose(k):
        page.locator('[data-course="' + k + '"]').click()
        if page.locator("[data-goal-act=tune-self]").count():
            page.locator("[data-goal-act=tune-self]").click()
        assert page.locator(".g-meadow").get_attribute("data-art") == k

    def leave():
        page.locator(".g-map [data-goal-act=remove]").click()
        page.wait_for_selector(".g-library")

    assert page.locator(".course-tile").count() == 6
    shot("library")
    for key in ["sapo", "sapo-pe", "pombinha", "marcha", "samba"]:
        choose(key)
        shot(key + "-map")
        info = page.evaluate(
            """async key=>{
              const song=SongBook.find(s=>s.id===key);
              const wantTempo={sapo:'76,92','sapo-pe':'78,100',pombinha:'90,112',marcha:'92,120',samba:'72,92'};
              if(song.tempo.join()!==wantTempo[key]) throw Error('tempo '+key+' '+song.tempo.join());
              if(key==='sapo' && song.attacks[0].tick!==4) throw Error('Sapo pickup');
              if(key==='sapo-pe' && (song.attacks[0].tick!==1 || song.attacks.length!==7 || song.lines.length!==5)) throw Error('Sapo-pe schedule');
              if(key==='pombinha' && song.attacks[0].tick!==3) throw Error('Pombinha pickup');
              if(key==='samba' && song.end!==192) throw Error('Samba grid');
              if(!song.lines.every(l=>l.ticks.length===l.syllables.length && l.notes?.length===l.ticks.length)) throw Error('lyric/melody timing');
              if(!song.attacks.every(e=>song.lines.some(l=>l.ticks.includes(e.tick)))) throw Error('strum timing');
              if(!song.excerpts.every(([a,b])=>song.attacks.some(e=>e.tick>=a&&e.tick<b))) throw Error('empty example');
              if(!await new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(true);im.onerror=()=>resolve(false);im.src='art/'+key+'.webp'})) throw Error('art');
              const bpm=song.tempo[1], unit=30/bpm, lead=song.meter===3?2:4, dur=song.end*unit+lead*2*unit+1.0;
              const sr=22050, origCtx=Snd.ctx, origOut=Snd.out;
              const off=new OfflineAudioContext(1,Math.ceil(sr*dur),sr);
              Snd.ctx=off; Snd.out=off.createGain(); Snd.out.gain.value=0.9; Snd.out.connect(off.destination);
              await Snd.load();
              const tr=song.perform({ctx:off,bpm,from:0,to:Math.min(song.end,48),voice:true,clicks:true,onTick(){},onEnd(){}});
              const rendered=await off.startRendering();
              tr.stop();
              Snd.ctx=origCtx; Snd.out=origOut;
              const ch=rendered.getChannelData(0);
              let sum=0, peak=0;
              for(let i=0;i<ch.length;i++){const v=Math.abs(ch[i]); if(v>peak) peak=v; sum+=v*v;}
              const rms=Math.sqrt(sum/ch.length);
              if(rms<0.01 || peak>0.98) throw Error('bad audio '+key+' rms='+rms+' peak='+peak);
              return [song.sections.length-1,song.lines.length,[Number(rms.toFixed(3)),Number(peak.toFixed(3))]];
            }""",
            key,
        )
        for i in range(4):
            lesson(i)
            click("excerpt")
            assert page.locator(".g-line").inner_text()
            click("map")
        lesson(5)
        assert page.locator(".g-lyrics [data-line]").count() == info[1]
        shot(key + "-final")
        click("play")
        page.wait_for_function(
            "document.querySelector('.g-status').innerText.includes('Prepare')"
        )
        page.wait_for_timeout(3850)
        assert page.locator(".g-line .singing").count() == 1
        click("stop")
        click("map")
        lesson(4)
        for part in range(info[0]):
            page.locator('.g-step[data-i="2"]').click()
            if key == "sapo" and part == 0:
                assert page.locator(".g-phrase").count() == 4
                assert page.locator(".g-ahead [data-hit=C7]").count() == 2
                assert page.locator(".g-line .singing").inner_text() == "ru"
                assert page.locator(".g-phrase [data-hit]").count() == 6
                shot("sapo-read-ahead")
            click("self")
        assert page.locator(".g-stop.passed:visible").count() == 1
        assert page.evaluate("__uke.S().goal.history.at(-1).parts.length") == info[0]
        leave()
        print(engine.name, key, info, flush=True)
    choose("sapo")
    assert page.locator(".g-stop.passed:visible").count() == 1
    assert page.locator(".g-stars").inner_text().strip().endswith("5")
    assert not errors, errors
    browser.close()


with sync_playwright() as p:
    for engine in (p.chromium, p.webkit):
        check(engine)
