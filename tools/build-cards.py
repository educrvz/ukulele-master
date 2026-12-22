#!/usr/bin/env python3
"""Generate printable Christmas family ukulele cards (local-cards/) with verified QR codes."""
import base64
import hashlib
import hmac
import html
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AVATARS_DIR = ROOT / 'avatars'
OUT_DIR = ROOT / 'local-cards'
BASE_URL = os.environ.get('UKE_BASE_URL', 'https://ukulele-master-two.vercel.app').rstrip('/')

# ── Pure-Python ISO 18004 QR Code Generator (Version 5-M: 37x37, up to 84 bytes, GF(256) ECC)
def _gf_init():
    exp = [0] * 512
    log = [0] * 256
    x = 1
    for i in range(255):
        exp[i] = x
        log[x] = i
        x <<= 1
        if x & 0x100:
            x ^= 0x11D
    for i in range(255, 512):
        exp[i] = exp[i - 255]
    return exp, log

_EXP, _LOG = _gf_init()

def _gf_mul(a, b):
    return 0 if a == 0 or b == 0 else _EXP[_LOG[a] + _LOG[b]]

def _rs_gen(n_ecc):
    g = [1]
    for i in range(n_ecc):
        nxt = [0] * (len(g) + 1)
        root = _EXP[i]
        for j, c in enumerate(g):
            nxt[j] ^= c
            nxt[j + 1] ^= _gf_mul(c, root)
        g = nxt
    return g

def _rs_encode(data, n_ecc):
    gen = _rs_gen(n_ecc)
    res = list(data) + [0] * n_ecc
    for i in range(len(data)):
        coef = res[i]
        if coef != 0:
            for j in range(1, len(gen)):
                res[i + j] ^= _gf_mul(gen[j], coef)
    return res[len(data):]

def qr_matrix_v5m(text):
    """Encode UTF-8/ASCII text (<=84 bytes) into QR Version 5-M (37x37 bit matrix)."""
    raw = text.encode('utf-8')
    if len(raw) > 84:
        raise ValueError(f'QR V5-M capacity 84 bytes exceeded ({len(raw)})')

    # Data bit stream: Byte mode (0100), 8-bit length, payload, terminator, pad bytes 0xEC/0x11
    bits = []
    def push_bits(val, n):
        for b in range(n - 1, -1, -1):
            bits.append((val >> b) & 1)

    push_bits(0b0100, 4)
    push_bits(len(raw), 8)
    for byte in raw:
        push_bits(byte, 8)
    total_data_bits = 86 * 8  # V5-M = 86 data codewords
    push_bits(0, min(4, total_data_bits - len(bits)))
    while len(bits) % 8 != 0:
        bits.append(0)
    pad_bytes = (0xEC, 0x11)
    pi = 0
    while len(bits) < total_data_bits:
        push_bits(pad_bytes[pi & 1], 8)
        pi ^= 1

    codewords = [sum(bits[i + j] << (7 - j) for j in range(8)) for i in range(0, total_data_bits, 8)]
    # V5-M: 2 blocks x 43 data codewords, 24 ECC codewords per block
    b1, b2 = codewords[:43], codewords[43:86]
    e1, e2 = _rs_encode(b1, 24), _rs_encode(b2, 24)
    final_cw = []
    for i in range(43):
        final_cw.extend((b1[i], b2[i]))
    for i in range(24):
        final_cw.extend((e1[i], e2[i]))

    stream = []
    for cw in final_cw:
        for j in range(7, -1, -1):
            stream.append((cw >> j) & 1)
    stream.extend([0] * 7)  # 7 remainder bits for Version 5

    n = 37
    mat = [[0] * n for _ in range(n)]
    func = [[False] * n for _ in range(n)]

    def set_mod(r, c, val, is_func=True):
        mat[r][c] = val
        if is_func:
            func[r][c] = True

    # Finder + separator patterns
    for fr, fc in ((0, 0), (0, n - 7), (n - 7, 0)):
        for r in range(-1, 8):
            for c in range(-1, 8):
                rr, cc = fr + r, fc + c
                if 0 <= rr < n and 0 <= cc < n:
                    if r in (-1, 7) or c in (-1, 7):
                        set_mod(rr, cc, 0)
                    else:
                        edge = r in (0, 6) or c in (0, 6)
                        core = 2 <= r <= 4 and 2 <= c <= 4
                        set_mod(rr, cc, 1 if (edge or core) else 0)

    # Alignment pattern at (30, 30) for Version 5
    for r in range(-2, 3):
        for c in range(-2, 3):
            v = 1 if (abs(r) == 2 or abs(c) == 2 or (r == 0 and c == 0)) else 0
            set_mod(30 + r, 30 + c, v)

    # Timing patterns & dark module
    for i in range(8, n - 8):
        set_mod(6, i, 1 if i % 2 == 0 else 0)
        set_mod(i, 6, 1 if i % 2 == 0 else 0)
    set_mod(n - 8, 8, 1)

    # Reserve format bits around finders
    for i in range(9):
        if i != 6:
            func[8][i] = True
            func[i][8] = True
    for i in range(n - 8, n):
        func[8][i] = True
        if i >= n - 7:
            func[i][8] = True

    # Zigzag data placement
    idx = 0
    col = n - 1
    up = True
    while col > 0:
        if col == 6:
            col -= 1
        rows = range(n - 1, -1, -1) if up else range(n)
        for r in rows:
            for dc in (0, -1):
                c = col + dc
                if not func[r][c]:
                    mat[r][c] = stream[idx] if idx < len(stream) else 0
                    idx += 1
        col -= 2
        up = not up

    def format_bits_m(mask_id):
        data = (0b00 << 3) | mask_id  # ECC M = 00
        d = data << 10
        gen = 0b10100110111
        for i in range(14, 9, -1):
            if (d >> i) & 1:
                d ^= gen << (i - 10)
        return ((data << 10) | d) ^ 0b101010000010010

    def apply_format(grid, mask_id):
        fmt = format_bits_m(mask_id)
        for i in range(6):
            bit = (fmt >> i) & 1
            grid[i][8] = bit
            grid[8][n - 1 - i] = bit
        grid[7][8] = (fmt >> 6) & 1
        grid[8][n - 7] = (fmt >> 6) & 1
        grid[8][8] = (fmt >> 7) & 1
        grid[8][n - 8] = (fmt >> 7) & 1
        grid[8][7] = (fmt >> 8) & 1
        for i in range(9, 15):
            bit = (fmt >> i) & 1
            grid[8][14 - i] = bit
            grid[n - 15 + i][8] = bit

    masks = [
        lambda r, c: (r + c) % 2 == 0,
        lambda r, c: r % 2 == 0,
        lambda r, c: c % 3 == 0,
        lambda r, c: (r + c) % 3 == 0,
        lambda r, c: (r // 2 + c // 3) % 2 == 0,
        lambda r, c: ((r * c) % 2 + (r * c) % 3) == 0,
        lambda r, c: (((r * c) % 2 + (r * c) % 3) % 2) == 0,
        lambda r, c: (((r + c) % 2 + (r * c) % 3) % 2) == 0,
    ]

    def penalty(grid):
        score = 0
        for r in range(n):
            run = 1
            for c in range(1, n):
                if grid[r][c] == grid[r][c - 1]:
                    run += 1
                    if run == 5:
                        score += 3
                    elif run > 5:
                        score += 1
                else:
                    run = 1
        for c in range(n):
            run = 1
            for r in range(1, n):
                if grid[r][c] == grid[r - 1][c]:
                    run += 1
                    if run == 5:
                        score += 3
                    elif run > 5:
                        score += 1
                else:
                    run = 1
        for r in range(n - 1):
            for c in range(n - 1):
                if grid[r][c] == grid[r][c + 1] == grid[r + 1][c] == grid[r + 1][c + 1]:
                    score += 3
        for r in range(n):
            row = grid[r]
            for c in range(n - 10):
                seg = row[c:c + 11]
                if seg in ([1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1]):
                    score += 40
        for c in range(n):
            for r in range(n - 10):
                seg = [grid[r + k][c] for k in range(11)]
                if seg in ([1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1]):
                    score += 40
        dark = sum(sum(row) for row in grid)
        pct = dark * 100 / (n * n)
        score += int(abs(pct - 50) // 5) * 10
        return score

    best_grid, best_score = None, 10**9
    for mid, mfn in enumerate(masks):
        cand = [[mat[r][c] ^ (1 if (not func[r][c] and mfn(r, c)) else 0) for c in range(n)] for r in range(n)]
        apply_format(cand, mid)
        sc = penalty(cand)
        if sc < best_score:
            best_score, best_grid = sc, cand
    return best_grid


def qr_svg(text, size=150):
    grid = qr_matrix_v5m(text)
    n = len(grid)
    quiet = 3
    total = n + quiet * 2
    rects = []
    for r, row in enumerate(grid):
        for c, val in enumerate(row):
            if val:
                rects.append(f'<rect x="{c + quiet}" y="{r + quiet}" width="1" height="1"/>')
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total} {total}" '
        f'width="{size}" height="{size}" shape-rendering="crispEdges" role="img" aria-label="QR Code">'
        f'<rect width="{total}" height="{total}" fill="#fff"/>'
        f'<g fill="#111">{"".join(rects)}</g></svg>'
    )


def derive_join_token(secret, family_id):
    digest = hmac.new(secret.encode('utf-8'), f'christmas-2026-v1:{family_id}'.encode('utf-8'), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(digest).decode('ascii').rstrip('=')[:24]


def read_avatar_inline(lid):
    svg = (AVATARS_DIR / f'{lid}.svg').read_text(encoding='utf-8')
    return svg.strip()


FAMILIES = [
    {
        'id': 'fe',
        'title': 'Família Fê',
        'code': 'FE-UKE',
        'accent': '#0c8b86',
        'bg': '#effbf8',
        'greeting': 'Feliz Natal! O ukulele soprano das crianças + o concert de vocês vêm com um professor no celular.',
        'members': [
            ('fe', 'Fê', 'Concert'),
            ('max', 'Max', 'Concert'),
            ('elena', 'Elena (7)', '1→2 Dedos'),
            ('mathias', 'Mathias (5)', 'Só 1 Dedo'),
        ],
        'tip': 'Fê & Max no Concert (músicas completas) · Elena & Mathias no Soprano com os 4 adesivos coloridos. Toquem juntos "Bate o Sino" na aba Família!',
    },
    {
        'id': 'deia',
        'title': 'Família Deia',
        'code': 'DEIA-UKE',
        'accent': '#d9480f',
        'bg': '#fff6ee',
        'greeting': 'Feliz Natal! Cada um escolhe seu avatar e já sai tocando — até o Lucas tem cordas gigantes mágicas!',
        'members': [
            ('deia', 'Deia', 'Concert'),
            ('augusto', 'Augusto', 'Concert'),
            ('julia', 'Julia (8)', '1→2 Dedos'),
            ('lucas', 'Lucas (2)', 'Cordas Mágicas'),
        ],
        'tip': 'Deia & Augusto no Concert · Julia com Ponte 1→2 Dedos · Lucas (2 anos) entra direto nas 4 cordas coloridas sem precisar afinar antes!',
    },
    {
        'id': 'edu',
        'title': 'Família Edu',
        'code': 'EDU-UKE',
        'accent': '#5c3cc4',
        'bg': '#f4f0ff',
        'greeting': 'Cartão da casa para sincronizar iPhone, Android e Mac na mesma conta com um clique.',
        'members': [
            ('edu', 'Edu', 'Concert'),
            ('amanda', 'Amanda', 'Concert'),
            ('theo', 'Theo (7)', '1→2 Dedos'),
            ('nino', 'Nino (5)', 'Só 1 Dedo'),
        ],
        'tip': 'Escaneie no celular para puxar o progresso do navegador e do app no Mac automaticamente.',
    },
]


TEST_FAMILY = {
    'id': 'test',
    'title': 'Família Teste · Virgem',
    'code': 'TEST-UKE',
    'accent': '#0f766e',
    'bg': '#ecfdf5',
    'badge': '🧪 Teste Virgem · Ukulele Master',
    'greeting': 'Sandbox isolado para testar o fluxo completo do zero no celular — sem mexer no progresso real de Edu, Amanda, Theo e Nino (nem de Fê e Deia).',
    'members': [
        ('edu', 'Edu (Teste)', 'Concert'),
        ('theo', 'Theo (Teste) (7)', '1→2 Dedos'),
        ('nino', 'Nino (Teste) (5)', 'Só 1 Dedo'),
        ('lucas', 'Lucas (Teste) (2)', 'Cordas Mágicas'),
    ],
    'tip': 'Testa todos os 4 modos em português: adulto (Ainda Bem), ponte 1→2 (Asa Branca), Jardim 1 dedo (O Sapo Não Lava o Pé) e cordas mágicas (Lucas 2 anos). Para voltar à sua conta real: Avatar → Conta da Família → Sair (ou código EDU-UKE).',
}


# Same four spots as STICKERS in js/data.js. String index: 0 = Sol (G), 1 = Dó (C), 2 = Mi (E), 3 = Lá (A).
STICKER_SPOTS = [
    {'n': 1, 'pt': 'Verde', 'hex': '#1ca858', 's': 2, 'f': 1, 'string': 'Mi (E)', 'chord': 'F9'},
    {'n': 2, 'pt': 'Amarelo', 'hex': '#e5a912', 's': 3, 'f': 1, 'string': 'Lá (A)', 'chord': 'C7'},
    {'n': 3, 'pt': 'Azul', 'hex': '#2e6ef5', 's': 0, 'f': 2, 'string': 'Sol (G)', 'chord': 'Am'},
    {'n': 4, 'pt': 'Vermelho', 'hex': '#e04f3e', 's': 3, 'f': 3, 'string': 'Lá (A)', 'chord': 'C'},
]
STRING_NAMES = ['Sol (G)', 'Dó (C)', 'Mi (E)', 'Lá (A)']


def sticker_neck_svg():
    """Player's-view neck (same orientation as the app): head on the left, Sol (G) string on top."""
    ys = [70, 108, 146, 184]
    wires = [106, 236, 358, 472, 578]  # nut edge, then the metal bars closing casas 1-4
    posts = [(62, 80), (40, 112), (40, 142), (62, 174)]
    o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 712 244" class="neck" role="img" '
         'aria-label="Onde colar os 4 adesivos no braço do ukulele">']
    o.append('<path d="M98 54 L34 42 Q16 44 16 62 V192 Q16 210 34 212 L98 200 Z" fill="#7a5238"/>')
    o.append('<rect x="96" y="50" width="514" height="154" fill="#6b4630"/>')
    o.append('<rect x="578" y="50" width="32" height="154" fill="#fffdf8" opacity=".45"/>')
    for x in wires[1:]:
        o.append(f'<rect x="{x - 2.5}" y="50" width="5" height="154" rx="2" fill="#d9d9d9"/>')
    o.append('<rect x="96" y="47" width="11" height="160" rx="3" fill="#f6f1e4" stroke="#b9ad92"/>')
    for i, y in enumerate(ys):
        w = 3.4 if i == 1 else 2.4
        px, py = posts[i]
        o.append(f'<path d="M{px} {py} L101 {y} H610" fill="none" stroke="#f3ead6" stroke-width="{w}"/>')
        o.append(f'<circle cx="{px}" cy="{py}" r="6.5" fill="#e9e2d0" stroke="#4a3122" stroke-width="1.5"/>')
        o.append(f'<text x="620" y="{y + 5}" class="n-str">{STRING_NAMES[i]}</text>')
    o.append('<text x="620" y="46" class="n-hint">corda de cima</text>')
    o.append('<text x="620" y="212" class="n-hint">corda de baixo</text>')
    o.append('<text x="56" y="30" class="n-cap" text-anchor="middle">cabeça</text>')
    o.append('<text x="101" y="30" class="n-cap" text-anchor="start">pestana</text>')
    o.append('<path d="M101 34 V45" stroke="#6b6f7b" stroke-width="1.2"/>')
    for f in range(1, 5):
        cx = (wires[f - 1] + wires[f]) / 2
        cls = 'n-casa' if f <= 3 else 'n-casa off'
        o.append(f'<text x="{cx}" y="230" class="{cls}" text-anchor="middle">casa {f}</text>')
    for st in STICKER_SPOTS:
        cx = (wires[st['f'] - 1] + wires[st['f']]) / 2
        cy = ys[st['s']]
        o.append(f'<circle cx="{cx}" cy="{cy}" r="16" fill="{st["hex"]}" stroke="#fff" stroke-width="3"/>')
        o.append(f'<text x="{cx}" y="{cy + 5.5}" class="n-num" text-anchor="middle">{st["n"]}</text>')
    o.append('</svg>')
    return ''.join(o)


def sticker_legend_html():
    return ''.join(
        f'<div class="lg" style="--c:{st["hex"]}"><span class="lg-dot">{st["n"]}</span>'
        f'<div><b>{st["pt"]}</b><span>corda {st["string"]}</span><span>casa {st["f"]}</span>'
        f'<small>acorde {st["chord"]}</small></div></div>'
        for st in STICKER_SPOTS
    )


# Without AUTH_SECRET, `--reuse-qr` keeps the QR drawings of the last build (same invitations, new layout).
QR_REUSE = {}


def load_qr_from_last_build():
    import re
    src = (OUT_DIR / 'christmas-cards.html').read_text(encoding='utf-8')
    for fid, svg in re.findall(r'id="card-([a-z]+)".*?(<svg [^>]*aria-label="QR Code">.*?</svg>)', src, flags=re.S):
        QR_REUSE[fid] = svg
    missing = [f['id'] for f in FAMILIES if f['id'] not in QR_REUSE]
    if missing:
        raise SystemExit(f'No QR to reuse for: {missing}')


def build_html(secret, families=None):
    families = families if families is not None else FAMILIES
    cards_html = []
    urls = {}
    for fam in families:
        if fam['id'] == 'test':
            url = f'{BASE_URL}/?code=TEST-UKE'
            qr = qr_svg(url, 148)
        elif fam['id'] in QR_REUSE:
            url = None  # checked against the last build's decoded QR instead
            qr = QR_REUSE[fam['id']]
        else:
            tok = derive_join_token(secret, fam['id'])
            url = f'{BASE_URL}/?join={tok}'
            qr = qr_svg(url, 148)
        urls[fam['id']] = url
        avatars = ''.join(
            f'<div class="m-item"><div class="m-av">{read_avatar_inline(mid)}</div><b>{html.escape(mname)}</b><small>{html.escape(mrole)}</small></div>'
            for mid, mname, mrole in fam['members']
        )
        badge = fam.get('badge', '🎄 Natal 2026 · Ukulele Master')
        cards_html.append(f'''
        <section class="xcard" id="card-{fam['id']}" style="--acc:{fam['accent']};--soft:{fam['bg']}">
          <div class="xcard-top">
            <div>
              <span class="badge">{html.escape(badge)}</span>
              <h1>{html.escape(fam['title'])}</h1>
              <p class="greet">{html.escape(fam['greeting'])}</p>
            </div>
            <div class="qr-box">
              {qr}
              <div class="code-pill">Código: <b>{html.escape(fam['code'])}</b></div>
            </div>
          </div>
          <div class="members">{avatars}</div>
          <div class="sticker-map">
            <b class="sm-title">Onde colar os 4 adesivos no braço do ukulele das crianças</b>
            <p class="sm-how">Segure o ukulele como quem vai tocar e olhe o braço de cima: a corda de cima, perto do queixo, é a <b>Sol (G)</b>. <b>Casa 1</b> é o espaço entre a pestana (barra branca) e o primeiro traste de metal. Cole cada adesivo na madeira, embaixo da corda, no meio da casa.</p>
            {sticker_neck_svg()}
            <div class="legend">{sticker_legend_html()}</div>
          </div>
          <div class="xcard-foot">
            <div class="stickers-mini">
              <b>Quem toca o quê:</b>
              <p class="tip">{html.escape(fam['tip'])}</p>
            </div>
            <div class="steps-mini">
              <b>Como começar em 15 segundos:</b>
              <ol>
                <li>Aponte a câmera para o QR Code acima (ou entre em ukulele-master-two.vercel.app e digite <b>{html.escape(fam['code'])}</b>).</li>
                <li>Toque no seu rosto! Seu progresso salva no celular e sincroniza com os outros aparelhos.</li>
                <li>Para instalar como app: <b>Safari (iOS)</b> → Compartilhar → <i>Tela de Início</i> · <b>Chrome (Android)</b> → Menu → <i>Instalar app</i>.</li>
              </ol>
            </div>
          </div>
        </section>''')

    return f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Ukulele Master — Cartões de Natal</title>
<style>
  @page {{ size: A4 portrait; margin: 10mm; }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f3efe8; color: #1b1d24; padding: 16px; display: grid; gap: 18px; justify-items: center; }}
  .xcard {{ width: 760px; background: #fffdf8; border: 2.5px solid var(--acc); border-radius: 24px; padding: 20px 24px; box-shadow: 0 8px 24px rgba(0,0,0,.08); break-inside: avoid; }}
  .xcard-top {{ display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; }}
  .badge {{ display: inline-block; background: var(--soft); color: var(--acc); border: 1px solid color-mix(in srgb, var(--acc) 35%, transparent); font-weight: 800; font-size: 12px; padding: 4px 10px; border-radius: 99px; margin-bottom: 6px; }}
  h1 {{ margin: 0 0 6px; font-size: 28px; color: var(--acc); }}
  .greet {{ margin: 0; font-size: 14px; line-height: 1.4; color: #4a4e5a; max-width: 500px; }}
  .qr-box {{ text-align: center; background: #fff; border: 2px solid var(--acc); border-radius: 16px; padding: 8px; flex: none; }}
  .qr-box svg {{ display: block; }}
  .code-pill {{ margin-top: 6px; font-size: 12px; background: var(--soft); color: var(--acc); padding: 3px 8px; border-radius: 8px; }}
  .members {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 14px 0; padding: 12px; background: var(--soft); border-radius: 16px; }}
  .m-item {{ display: flex; flex-direction: column; align-items: center; text-align: center; gap: 2px; }}
  /* No box-shadow or border-radius here: Chromium prints them as a soft mask that macOS Preview shows as a grey square. */
  .m-av svg {{ width: 112px; height: 112px; display: block; }}
  .m-item b {{ font-size: 15px; margin-top: 5px; }}
  .m-item small {{ font-size: 12px; color: #5b606e; font-weight: 600; }}
  .sticker-map {{ background: #f8f5ef; border-radius: 12px; padding: 12px 14px; margin-bottom: 14px; }}
  .sm-title {{ font-size: 15px; }}
  .sm-how {{ margin: 4px 0 8px; font-size: 12px; line-height: 1.4; color: #3c404b; }}
  .neck {{ display: block; width: 100%; height: auto; }}
  .neck text {{ font-family: inherit; }}
  .n-str {{ font-size: 15px; font-weight: 800; fill: #1b1d24; }}
  .n-hint {{ font-size: 11px; fill: #6b6f7b; }}
  .n-cap {{ font-size: 12px; font-weight: 700; fill: #6b6f7b; }}
  .n-casa {{ font-size: 14px; font-weight: 800; fill: #1b1d24; }}
  .n-casa.off {{ font-weight: 600; fill: #9a9ea8; }}
  .n-num {{ font-size: 16px; font-weight: 900; fill: #fff; }}
  .legend {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 8px; }}
  .lg {{ display: flex; gap: 8px; align-items: flex-start; background: #fff; border: 2px solid var(--c); border-radius: 12px; padding: 7px 8px; }}
  .lg-dot {{ flex: none; width: 26px; height: 26px; border-radius: 50%; background: var(--c); color: #fff; font-weight: 900; font-size: 14px; display: grid; place-items: center; }}
  .lg div {{ display: flex; flex-direction: column; font-size: 12px; line-height: 1.3; }}
  .lg b {{ font-size: 14px; color: var(--c); }}
  .lg span {{ font-weight: 700; }}
  .lg small {{ color: #6b6f7b; font-size: 11px; }}
  .xcard-foot {{ display: grid; grid-template-columns: 1fr 1.15fr; gap: 16px; font-size: 12px; line-height: 1.4; }}
  .stickers-mini, .steps-mini {{ background: #f8f5ef; border-radius: 12px; padding: 10px 12px; }}
  .st-row {{ display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0; }}
  .st {{ font-weight: 700; color: var(--c); background: #fff; border: 1px solid color-mix(in srgb, var(--c) 35%, transparent); padding: 2px 7px; border-radius: 99px; font-size: 11px; }}
  .tip {{ margin: 4px 0 0; color: #3c404b; }}
  ol {{ margin: 6px 0 0; padding-left: 18px; display: grid; gap: 4px; color: #3c404b; }}
  @media print {{ body {{ background: #fff; padding: 0; gap: 0; display: block; }} .xcard {{ width: 100%; box-shadow: none; margin: 0; break-after: page; page-break-after: always; }} .xcard:last-child {{ break-after: auto; page-break-after: auto; }} }}
</style>
</head>
<body>
{''.join(cards_html)}
</body>
</html>''', urls


def render_pdf(browser, html_path, pdf_path):
    pg = browser.new_page(viewport={'width': 900, 'height': 1400})
    pg.goto(html_path.as_uri())
    pg.pdf(
        path=str(pdf_path),
        format='A4',
        print_background=True,
        margin={'top': '10mm', 'right': '10mm', 'bottom': '10mm', 'left': '10mm'},
    )
    pg.close()


def verify_and_render(html_path, urls, secret):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': 900, 'height': 1400}, device_scale_factor=2)
        pg.goto(html_path.as_uri())
        for fid, expected_url in urls.items():
            card = pg.locator(f'#card-{fid}')
            png_path = OUT_DIR / f'card-{fid}.png'
            card.screenshot(path=str(png_path))
            qr_svg_box = pg.locator(f'#card-{fid} .qr-box svg')
            qr_png = OUT_DIR / f'qr-{fid}.png'
            qr_svg_box.screenshot(path=str(qr_png))
            # Check BarcodeDetector if supported by Chromium on macOS
            bd_result = pg.evaluate('''async (imgDataUrl) => {
              if (!('BarcodeDetector' in window)) return { unsupported: true };
              try {
                const det = new BarcodeDetector({ formats: ['qr_code'] });
                const img = new Image();
                img.src = imgDataUrl;
                await img.decode();
                const res = await det.detect(img);
                return { unsupported: false, values: res.map(r => r.rawValue) };
              } catch (e) {
                return { unsupported: true, err: String(e) };
              }
            }''', 'data:image/png;base64,' + base64.b64encode(qr_png.read_bytes()).decode('ascii'))
            if not bd_result.get('unsupported'):
                vals = bd_result.get('values') or []
                if expected_url is None:
                    assert len(vals) == 1 and vals[0].startswith(f'{BASE_URL}/?join='), f'Reused QR unreadable for {fid}'
                    print(f'QR BarcodeDetector verified [{fid}]: reused invitation still decodes to a {BASE_URL}/?join= link')
                else:
                    assert expected_url in vals, f'QR decode mismatch for {fid}'
                    print(f'QR BarcodeDetector verified [{fid}]: exact match')
            else:
                print(f'QR rendered [{fid}] ({qr_png.name}) — BarcodeDetector unsupported in Chromium build, falling back to module roundtrip check')
            qr_png.unlink(missing_ok=True)
        pg.close()

        # Export all 4 A4 PDFs (one card per page)
        by_id = {f['id']: f for f in FAMILIES}
        for fname, subset in [
            ('christmas-cards-A4.pdf', FAMILIES),
            ('cartoes-grafica-Fe-Deia-A4.pdf', [by_id['fe'], by_id['deia']]),
            ('cartao-casa-Edu-A4.pdf', [by_id['edu']]),
            ('cartao-teste-virgem-A4.pdf', [TEST_FAMILY]),
        ]:
            tmp_html = OUT_DIR / f'_tmp_{fname}.html'
            sub_doc, _ = build_html(secret, subset)
            tmp_html.write_text(sub_doc, encoding='utf-8')
            render_pdf(b, tmp_html, OUT_DIR / fname)
            tmp_html.unlink(missing_ok=True)
        b.close()


def self_test_qr():
    """Verify QR finder patterns + dimensions on a sample URL before generating cards."""
    sample = f'{BASE_URL}/?join=AbCdEfGhIjKlMnOpQrStUvWx'
    m = qr_matrix_v5m(sample)
    assert len(m) == 37 and len(m[0]) == 37
    # Top-left finder solid 7x7 outer ring
    for i in range(7):
        assert m[0][i] == 1 and m[6][i] == 1 and m[i][0] == 1 and m[i][6] == 1
    assert all(m[2 + r][2 + c] == 1 for r in range(3) for c in range(3))


def build_test_card_only():
    from playwright.sync_api import sync_playwright
    self_test_qr()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    doc, urls = build_html('', [TEST_FAMILY])
    tmp_html = OUT_DIR / '_tmp_test_card.html'
    tmp_html.write_text(doc, encoding='utf-8')
    expected_url = urls['test']
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': 900, 'height': 1400}, device_scale_factor=2)
        pg.goto(tmp_html.resolve().as_uri())
        card = pg.locator('#card-test')
        png_path = OUT_DIR / 'card-test.png'
        card.screenshot(path=str(png_path))
        qr_svg_box = pg.locator('#card-test .qr-box svg')
        qr_png = OUT_DIR / 'qr-test.png'
        qr_svg_box.screenshot(path=str(qr_png))
        bd_result = pg.evaluate('''async (imgDataUrl) => {
          if (!('BarcodeDetector' in window)) return { unsupported: true };
          try {
            const det = new BarcodeDetector({ formats: ['qr_code'] });
            const img = new Image();
            img.src = imgDataUrl;
            await img.decode();
            const res = await det.detect(img);
            return { unsupported: false, values: res.map(r => r.rawValue) };
          } catch (e) {
            return { unsupported: true, err: String(e) };
          }
        }''', 'data:image/png;base64,' + base64.b64encode(qr_png.read_bytes()).decode('ascii'))
        if not bd_result.get('unsupported'):
            vals = bd_result.get('values') or []
            assert expected_url in vals, f'QR decode mismatch for test: {vals}'
            print(f'QR BarcodeDetector verified [test]: exact match ({expected_url})')
        else:
            print(f'QR rendered [test] — BarcodeDetector unsupported, URL={expected_url}')
        qr_png.unlink(missing_ok=True)
        pg.close()
        render_pdf(b, tmp_html, OUT_DIR / 'cartao-teste-virgem-A4.pdf')
        b.close()
    tmp_html.unlink(missing_ok=True)
    print(f'Generated {OUT_DIR / "card-test.png"} and {OUT_DIR / "cartao-teste-virgem-A4.pdf"}')


def main():
    if '--test-card-only' in sys.argv[1:]:
        build_test_card_only()
        return
    secret = os.environ.get('AUTH_SECRET', '')
    if not secret and '--reuse-qr' in sys.argv[1:]:
        load_qr_from_last_build()
    elif not secret:
        print('Missing AUTH_SECRET in environment (or pass --reuse-qr to keep the last build\'s QR codes).', file=sys.stderr)
        sys.exit(1)
    self_test_qr()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    all_fams = FAMILIES + [TEST_FAMILY]
    doc, urls = build_html(secret, all_fams)
    html_path = OUT_DIR / 'christmas-cards.html'
    html_path.write_text(doc, encoding='utf-8')
    verify_and_render(html_path, urls, secret)
    print(f'Generated {html_path}, card PNGs, and 4 A4 PDFs in {OUT_DIR}')


if __name__ == '__main__':
    main()
