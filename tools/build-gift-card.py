#!/usr/bin/env python3
"""Build a digital gift card (one tall PNG to send by message) for a family added with tools/add-family.cjs.

  python3 tools/build-gift-card.py local-cards/family-<id>.json local-cards/<id>-join-token.txt local-cards/ref-photos/<id>

Everything it reads and writes stays in git-ignored local-cards/: the photos, the invite link and the card.
Portuguese only, note names without letters (Sol, Dó, Mi, Lá). The invite link is written to a text file to paste
next to the picture, because a QR on the same phone cannot be scanned."""
import base64
import html
import importlib.util
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
spec_mod = importlib.util.spec_from_file_location('build_cards', ROOT / 'tools' / 'build-cards.py')
cards = importlib.util.module_from_spec(spec_mod)
spec_mod.loader.exec_module(cards)

spec_path, token_path, photo_dir = (pathlib.Path(a) for a in sys.argv[1:4])
fam = json.loads(spec_path.read_text(encoding='utf-8'))
token = token_path.read_text(encoding='utf-8').strip()
url = f'{cards.BASE_URL}/?join={token}'
kid = fam['learners'][0]
out_dir = ROOT / 'local-cards'

def data_uri(p):
    kind = 'png' if p.suffix.lower() == '.png' else 'jpeg'
    return f'data:image/{kind};base64,' + base64.b64encode(p.read_bytes()).decode('ascii')

photos = sorted(p for p in photo_dir.iterdir() if p.suffix.lower() in ('.png', '.jpg', '.jpeg'))
pt_only = lambda s: re.sub(r'\b[A-G]\s*\(((?:Dó|Ré|Mi|Fá|Sol|Lá|Si))\)|((?:Dó|Ré|Mi|Fá|Sol|Lá|Si))\s*\([A-G]\)', lambda m: m.group(1) or m.group(2), s)
neck = pt_only(cards.sticker_neck_svg()).replace('>corda de cima<', '>de cima<').replace('>corda de baixo<', '>de baixo<')
legend = ''.join(
    f'<li><i style="background:{st["hex"]}">{st["n"]}</i><b>{html.escape(st["pt"])}</b> corda {html.escape(pt_only(st["string"]))} · casa {st["f"]}</li>'
    for st in cards.STICKER_SPOTS)
small = ''.join(f'<img src="{data_uri(p)}" alt="">' for p in photos[1:4])
name = html.escape(kid['name'])
song = html.escape(kid['state']['goal']['title'])

doc = f'''<!doctype html><html lang="pt-BR"><meta charset="utf-8"><style>
*{{box-sizing:border-box}} body{{margin:0;background:#f3efe8;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#1b1d24}}
#card{{width:1080px;padding:64px 64px 56px;background:linear-gradient(180deg,#fff7ea 0%,#fdeef4 100%);border:14px solid #d6468f;border-radius:56px}}
.badge{{display:inline-block;background:#d6468f;color:#fff;font-weight:800;font-size:30px;padding:10px 26px;border-radius:999px;letter-spacing:.02em}}
h1{{font:800 92px/1.02 Georgia,"Times New Roman",serif;margin:26px 0 10px;color:#3b1730}} h1 span{{color:#d6468f}}
.lead{{font-size:38px;line-height:1.3;margin:0 0 30px;max-width:900px}}
.photos{{display:flex;align-items:center;gap:26px;margin:6px 0 36px}}
.photos .big{{width:400px;height:400px;border-radius:50%;object-fit:cover;border:12px solid #fff;box-shadow:0 0 0 6px #d6468f}}
.photos .col{{display:flex;flex-direction:column;gap:18px}} .photos .col img{{width:170px;height:170px;border-radius:50%;object-fit:cover;border:8px solid #fff;box-shadow:0 0 0 4px #f4a9cc}}
.photos .say{{flex:1;font:700 44px/1.2 Georgia,serif;color:#3b1730}} .photos .say small{{display:block;font:500 30px/1.3 -apple-system,sans-serif;color:#5b4a55;margin-top:14px}}
.step{{background:#fff;border-radius:36px;padding:34px 38px;margin:0 0 26px;display:flex;gap:28px;align-items:flex-start;box-shadow:0 6px 0 #f1d9e6}}
.step > .n{{flex:none;width:76px;height:76px;border-radius:50%;background:#3b1730;color:#fff;font:800 42px/76px Georgia,serif;text-align:center}}
.step h2{{font:800 44px/1.15 Georgia,serif;margin:6px 0 8px}} .step p{{font-size:32px;line-height:1.32;margin:0}} .step .body{{flex:1;min-width:0}}
.qr{{flex:none;width:250px;padding:14px;background:#fff;border:4px solid #3b1730;border-radius:24px}} .qr svg{{display:block;width:100%;height:auto}}
.neck{{width:100%;height:auto;margin:16px 0 4px}} .neck text{{font-family:inherit}} .n-str{{font-size:21px;font-weight:800;fill:#1b1d24}} .n-hint,.n-cap{{font-size:14px;fill:#6b6f7b}}
.n-casa{{font-size:17px;font-weight:700;fill:#3b1730}} .n-casa.off{{opacity:.35}} .n-num{{font-size:18px;font-weight:800;fill:#fff}}
ul{{list-style:none;padding:0;margin:14px 0 0;display:grid;grid-template-columns:1fr 1fr;gap:12px 18px;font-size:26px;white-space:nowrap}}
li i{{display:inline-block;width:44px;height:44px;border-radius:50%;color:#fff;font:800 24px/44px -apple-system,sans-serif;text-align:center;margin-right:12px;vertical-align:middle;font-style:normal}}
.foot{{font-size:30px;line-height:1.35;color:#5b4a55;margin:30px 6px 0}} .foot b{{color:#3b1730}}
</style><body><div id="card">
<span class="badge">🎄 Natal 2026 · Ukulele Master</span>
<h1>Feliz Natal,<br><span>{name}!</span></h1>
<p class="lead">Este ukulele é seu. E ele vem com um aplicativo só para você aprender a tocar a sua primeira música.</p>
<div class="photos"><img class="big" src="{data_uri(photos[0])}" alt=""><div class="col">{small[:0]}{''.join(f'<img src="{data_uri(p)}" alt="">' for p in photos[1:3])}</div>
<div class="say">Sua música:<br>{song} 🦋<small>Com um dedo só.<br>5 minutinhos por dia.</small></div></div>
<div class="step"><div class="n">1</div><div class="body"><h2>Abra o aplicativo</h2><p>Toque no link que veio junto com este cartão. Em outro celular, aponte a câmera para o quadrado ao lado. Não precisa de senha nem de loja de aplicativos.</p></div><div class="qr">{cards.qr_svg(url, 220)}</div></div>
<div class="step"><div class="n">2</div><div class="body"><h2>Um adulto cola 4 adesivos</h2><p>Bolinhas coloridas pequenas (ou pedacinhos de fita). Segure o ukulele como quem vai tocar e olhe o braço de cima. O aplicativo mostra um por um.</p>{neck}<ul>{legend}</ul></div></div>
<div class="step"><div class="n">3</div><div class="body"><h2>Afine e toque</h2><p>O aplicativo mostra qual tarraxa girar. Depois é só seguir o jardim da {song}: cada cor é um lugar para apertar.</p></div></div>
<p class="foot"><b>Para a família:</b> tudo em português, com os nomes das notas em Dó, Ré, Mi. O progresso fica salvo. Qualquer dúvida, é só chamar o Edu.</p>
</div></body></html>'''

from playwright.sync_api import sync_playwright
tmp = out_dir / f'_tmp_gift_{fam["id"]}.html'
tmp.write_text(doc, encoding='utf-8')
png = out_dir / f'cartao-{fam["id"]}.png'
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1120, 'height': 1600}, device_scale_factor=1)
    pg.goto(tmp.resolve().as_uri())
    pg.locator('#card').screenshot(path=str(png))
    qr_png = out_dir / '_tmp_qr.png'
    pg.locator('.qr svg').screenshot(path=str(qr_png), scale='css')
    found = pg.evaluate('''async (u) => { if (!('BarcodeDetector' in window)) return null; const i = new Image(); i.src = u; await i.decode();
      return (await new BarcodeDetector({formats: ['qr_code']}).detect(i)).map(r => r.rawValue); }''',
      'data:image/png;base64,' + base64.b64encode(qr_png.read_bytes()).decode('ascii'))
    b.close()
qr_png.unlink(missing_ok=True)
tmp.unlink(missing_ok=True)
link = out_dir / f'{fam["id"]}-link.txt'
link.write_text(url + '\n', encoding='utf-8')
status = 'not checked (no BarcodeDetector)' if found is None else ('decodes to the invite link' if url in found else 'DOES NOT DECODE TO THE LINK')
print(f'Card: {png}\nLink to paste with it: {link}\nQR {status}.')
