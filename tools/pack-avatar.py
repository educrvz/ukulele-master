"""Pack an approved painted portrait the same way as the family ones (2026-12-18):
320x320 WebP q84 inside a circular 200x200 SVG with a colour ring.
usage: pack-avatar.py <raw.jpg> <id> <ring> <fill> <out.svg>"""
import base64, io, sys
from PIL import Image

raw, pid, ring, fill, out = sys.argv[1:6]
im = Image.open(raw).convert('RGB').resize((320, 320), Image.LANCZOS)
buf = io.BytesIO()
im.save(buf, 'WEBP', quality=84, method=6)
b64 = base64.b64encode(buf.getvalue()).decode()
svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="{pid}">\n'
    f'<defs><clipPath id="clip-{pid}"><circle cx="100" cy="100" r="94"/></clipPath></defs>\n'
    f'<circle cx="100" cy="100" r="96" fill="{fill}" stroke="{ring}" stroke-width="6"/>\n'
    f'<image href="data:image/webp;base64,{b64}" x="6" y="6" width="188" height="188" '
    f'clip-path="url(#clip-{pid})" preserveAspectRatio="xMidYMid slice"/>\n'
    f'<circle cx="100" cy="100" r="96" fill="none" stroke="{ring}" stroke-width="6"/>\n'
    f'</svg>\n'
)
open(out, 'w', encoding='utf-8').write(svg)
print(len(svg), 'bytes')
