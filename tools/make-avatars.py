#!/usr/bin/env python3
"""Generate 12 distinct circular illustrated cartoon portraits in avatars/*.svg.
Can be swapped 1-for-1 with photo-based cartoon PNGs/SVGs later."""
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'avatars')
os.makedirs(OUT, exist_ok=True)

PEOPLE = [
    # id, bg, ring, skin, hair, shirt, hair_style, glasses, hat_or_acc, badge, cheek
    ('edu',     '#d7f2ef', '#0c8b86', '#f2be8f', '#231f20', '#0c8b86', 'short-part',  'rect',  'none',      '🎸', False),
    ('amanda',  '#fde4ee', '#d6336c', '#f6c8a0', '#4a2b18', '#d6336c', 'long-wave',   'none',  'sunflower', '🌻', True),
    ('theo',    '#ebe4fb', '#5c3cc4', '#f5c799', '#2b2420', '#5c3cc4', 'messy',       'round', 'none',      '🦖', False),
    ('nino',    '#ffe9dc', '#e85334', '#f4c496', '#4a2c17', '#e85334', 'short-curl',  'none',  'cap',       '🚀', True),
    ('fe',      '#fce8f0', '#c2255c', '#f5c49c', '#3d2214', '#c2255c', 'medium-wave', 'none',  'flower',    '🌺', True),
    ('max',     '#e2f0fb', '#1971c2', '#f3c195', '#5a3a24', '#1971c2', 'short-wave',  'none',  'beard',     '🎸', False),
    ('elena',   '#fff4d6', '#7a4fb5', '#f7cba2', '#472816', '#7a4fb5', 'pigtails',    'none',  'clips',     '🦄', True),
    ('mathias', '#e3f7e8', '#2f9e44', '#f4c69a', '#59361d', '#2f9e44', 'curly-top',   'none',  'none',      '🦕', True),
    ('deia',    '#fff0db', '#d9480f', '#f4c297', '#662f18', '#d9480f', 'long-side',   'none',  'earrings',  '🌼', True),
    ('augusto', '#e5eef6', '#0f7b83', '#efc092', '#262426', '#0f7b83', 'short-neat',  'rect',  'none',      '🎸', False),
    ('julia',   '#e7f5ff', '#1c7ed6', '#f6c89d', '#2b1b12', '#1c7ed6', 'ponytail',    'none',  'starband',  '⭐', True),
    ('lucas',   '#e6fcf5', '#f08c00', '#fae0c2', '#704422', '#f08c00', 'toddler-tuft','none',  'bear-ears', '🐻', True),
]

def render_avatar(pid, bg, ring, skin, hair, shirt, hair_style, glasses, acc, badge, cheek):
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="{pid}">',
        f'<defs><clipPath id="clip-{pid}"><circle cx="100" cy="100" r="94"/></clipPath></defs>',
        f'<circle cx="100" cy="100" r="96" fill="{bg}" stroke="{ring}" stroke-width="6"/>',
        f'<g clip-path="url(#clip-{pid})">',
        # Subtle musical glow
        f'<circle cx="155" cy="48" r="24" fill="#ffffff" opacity="0.5"/>',
        f'<circle cx="44" cy="158" r="28" fill="#ffffff" opacity="0.4"/>',
    ]

    # Back hair for long styles
    if hair_style == 'long-wave':
        parts.append(f'<path d="M44 92 Q36 146 50 184 L150 184 Q164 146 156 92 Q152 40 100 40 Q48 40 44 92 Z" fill="{hair}"/>')
    elif hair_style == 'medium-wave':
        parts.append(f'<path d="M46 92 Q40 138 56 164 L144 164 Q160 138 154 92 Q150 42 100 42 Q50 42 46 92 Z" fill="{hair}"/>')
    elif hair_style == 'long-side':
        parts.append(f'<path d="M42 90 Q34 150 48 186 L152 186 Q166 150 158 90 Q152 40 100 40 Q48 40 42 90 Z" fill="{hair}"/>')
    elif hair_style == 'pigtails':
        parts.append(f'<circle cx="42" cy="112" r="20" fill="{hair}"/><circle cx="38" cy="132" r="15" fill="{hair}"/>')
        parts.append(f'<circle cx="158" cy="112" r="20" fill="{hair}"/><circle cx="162" cy="132" r="15" fill="{hair}"/>')
    elif hair_style == 'ponytail':
        parts.append(f'<path d="M132 76 Q172 86 164 136 Q152 146 144 128 Q146 102 128 92 Z" fill="{hair}"/>')

    # Bear ears hoodie accent for toddler Lucas
    if acc == 'bear-ears':
        parts.append(f'<circle cx="54" cy="54" r="16" fill="{shirt}"/><circle cx="54" cy="54" r="8" fill="#ffd8a8"/>')
        parts.append(f'<circle cx="146" cy="54" r="16" fill="{shirt}"/><circle cx="146" cy="54" r="8" fill="#ffd8a8"/>')

    # Shoulders & shirt
    parts.append(f'<path d="M36 202 Q40 152 100 152 Q160 152 164 202 Z" fill="{shirt}"/>')
    parts.append(f'<path d="M84 152 Q100 166 116 152" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7" stroke-linecap="round"/>')
    # Neck
    parts.append(f'<rect x="87" y="130" width="26" height="28" rx="12" fill="{skin}"/>')
    # Ears
    parts.append(f'<circle cx="56" cy="102" r="10" fill="{skin}"/><circle cx="144" cy="102" r="10" fill="{skin}"/>')
    if acc == 'earrings':
        parts.append(f'<circle cx="54" cy="112" r="4" fill="#ffd43b" stroke="#fff" stroke-width="1"/>')
        parts.append(f'<circle cx="146" cy="112" r="4" fill="#ffd43b" stroke="#fff" stroke-width="1"/>')

    # Head
    parts.append(f'<ellipse cx="100" cy="96" rx="44" ry="48" fill="{skin}"/>')

    # Beard for Max
    if acc == 'beard':
        parts.append(f'<path d="M58 106 Q62 146 100 146 Q138 146 142 106 Q130 124 100 124 Q70 124 58 106 Z" fill="{hair}" opacity="0.28"/>')

    # Rosy cheeks
    if cheek:
        parts.append(f'<ellipse cx="73" cy="109" rx="8" ry="4.5" fill="#ff7a7a" opacity="0.35"/>')
        parts.append(f'<ellipse cx="127" cy="109" rx="8" ry="4.5" fill="#ff7a7a" opacity="0.35"/>')

    # Eyes & eyebrows
    parts.append('<circle cx="82" cy="94" r="4.8" fill="#1f1c1a"/><circle cx="118" cy="94" r="4.8" fill="#1f1c1a"/>')
    parts.append('<circle cx="83.6" cy="92.4" r="1.6" fill="#ffffff"/><circle cx="119.6" cy="92.4" r="1.6" fill="#ffffff"/>')
    parts.append(f'<path d="M72 82 Q82 78 90 82" fill="none" stroke="{hair}" stroke-width="2.6" stroke-linecap="round"/>')
    parts.append(f'<path d="M110 82 Q118 78 128 82" fill="none" stroke="{hair}" stroke-width="2.6" stroke-linecap="round"/>')

    # Nose + warm smile
    parts.append(f'<path d="M97 104 Q100 109 103 104" fill="none" stroke="#c98b5b" stroke-width="2.2" stroke-linecap="round"/>')
    if pid in ('theo', 'nino', 'mathias', 'lucas'):
        parts.append('<path d="M84 117 Q100 132 116 117 Z" fill="#ffffff" stroke="#8a3c23" stroke-width="2"/>')
    else:
        parts.append('<path d="M84 118 Q100 130 116 118" fill="none" stroke="#8a3c23" stroke-width="3" stroke-linecap="round"/>')

    # Glasses
    if glasses == 'rect':
        parts.append('<rect x="66" y="83" width="28" height="20" rx="5" fill="none" stroke="#1f2937" stroke-width="3"/>')
        parts.append('<rect x="106" y="83" width="28" height="20" rx="5" fill="none" stroke="#1f2937" stroke-width="3"/>')
        parts.append('<line x1="94" y1="92" x2="106" y2="92" stroke="#1f2937" stroke-width="3"/>')
    elif glasses == 'round':
        parts.append('<circle cx="81" cy="94" r="13" fill="none" stroke="#2c2440" stroke-width="3"/>')
        parts.append('<circle cx="119" cy="94" r="13" fill="none" stroke="#2c2440" stroke-width="3"/>')
        parts.append('<line x1="94" y1="94" x2="106" y2="94" stroke="#2c2440" stroke-width="3"/>')

    # Front hair / cap
    if acc == 'cap':
        parts.append(f'<path d="M55 76 Q60 36 104 38 Q144 40 146 76 Z" fill="#ef5b43"/>')
        parts.append(f'<path d="M55 74 L158 76 Q152 84 128 80 L55 78 Z" fill="#c13f2b"/>')
    elif hair_style == 'short-part':
        parts.append(f'<path d="M54 88 Q54 42 100 42 Q146 42 146 88 Q138 64 114 60 Q94 56 78 68 Q62 72 54 88 Z" fill="{hair}"/>')
    elif hair_style == 'short-neat':
        parts.append(f'<path d="M55 86 Q56 44 100 44 Q144 44 145 86 Q134 62 100 62 Q66 62 55 86 Z" fill="{hair}"/>')
    elif hair_style == 'short-wave':
        parts.append(f'<path d="M54 88 Q52 40 100 40 Q148 40 146 88 Q134 62 110 58 Q88 54 70 68 Z" fill="{hair}"/>')
    elif hair_style == 'messy':
        parts.append(f'<path d="M54 88 Q54 40 100 42 Q146 40 146 88 L134 64 L118 72 L102 58 L84 72 L68 62 Z" fill="{hair}"/>')
    elif hair_style == 'curly-top':
        for cx, cy, r in [(64, 68, 16), (82, 54, 18), (102, 50, 19), (122, 56, 18), (138, 68, 15)]:
            parts.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{hair}"/>')
    elif hair_style == 'toddler-tuft':
        for cx, cy, r in [(74, 58, 14), (92, 48, 16), (112, 50, 15), (128, 60, 13)]:
            parts.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{hair}"/>')
    else:
        # Bangs / swept front for long styles & pigtails
        parts.append(f'<path d="M54 88 Q56 42 100 42 Q144 42 146 88 Q132 62 104 64 Q76 62 54 88 Z" fill="{hair}"/>')

    # Hair accessories
    if acc == 'sunflower':
        parts.append('<circle cx="140" cy="64" r="9" fill="#ffb52e"/><circle cx="140" cy="64" r="4.5" fill="#5c3a17"/>')
    elif acc == 'flower':
        parts.append('<circle cx="140" cy="64" r="8.5" fill="#ff6b9d"/><circle cx="140" cy="64" r="3.5" fill="#ffe066"/>')
    elif acc == 'clips':
        parts.append('<rect x="56" y="72" width="12" height="5" rx="2.5" fill="#ff6b6b" transform="rotate(-18 62 74)"/>')
        parts.append('<rect x="132" y="72" width="12" height="5" rx="2.5" fill="#38d9a9" transform="rotate(18 138 74)"/>')
    elif acc == 'starband':
        parts.append('<path d="M58 72 Q100 44 142 72" fill="none" stroke="#ffd43b" stroke-width="5" stroke-linecap="round"/>')

    parts.append('</g>')
    # Small corner emblem badge
    parts.append(f'<circle cx="164" cy="164" r="22" fill="#ffffff" stroke="{ring}" stroke-width="3"/>')
    parts.append(f'<text x="164" y="172" text-anchor="middle" font-size="22">{badge}</text>')
    parts.append('</svg>')
    return '\n'.join(parts)

for p in PEOPLE:
    svg = render_avatar(*p)
    path = os.path.join(OUT, f'{p[0]}.svg')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(svg)
print(f'Generated {len(PEOPLE)} avatars in {OUT}')
