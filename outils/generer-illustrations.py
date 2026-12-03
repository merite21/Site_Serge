"""Génère une illustration SVG (300x200) par article du catalogue de départ.
Usage : python3 outils/generer-illustrations.py images
"""
import math, os, sys

SORTIE = sys.argv[1]
FONT = 'font-family="Arial, Helvetica, sans-serif"'


def cadre(corps, defs="", ombre=(150, 178, 90)):
    cx, cy, rx = ombre
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" width="600" height="400">
<defs>
<linearGradient id="fond" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf3e6"/><stop offset=".55" stop-color="#f4f1ec"/><stop offset="1" stop-color="#d6ecf8"/></linearGradient><radialGradient id="halo-fond" cx="50%" cy="42%" r="55%"><stop offset="0" stop-color="#ffffff" stop-opacity=".85"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
<radialGradient id="ombre"><stop offset="0" stop-color="#1e3a52" stop-opacity=".22"/><stop offset="1" stop-color="#1e3a52" stop-opacity="0"/></radialGradient>
{defs}
</defs>
<rect width="300" height="200" fill="url(#fond)"/>
<rect width="300" height="200" fill="url(#halo-fond)"/>
<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="11" fill="url(#ombre)"/>
{corps}
</svg>
'''


def lin(id_, c1, c2, horizontal=True):
    x2, y2 = ("1", "0") if horizontal else ("0", "1")
    return f'<linearGradient id="{id_}" x1="0" y1="0" x2="{x2}" y2="{y2}"><stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient>'


def texte(x, y, t, taille=12, couleur="#3b2f25", poids="700", ancre="middle"):
    return f'<text x="{x}" y="{y}" {FONT} font-size="{taille}" font-weight="{poids}" fill="{couleur}" text-anchor="{ancre}">{t}</text>'


IMAGES = {}

# ---------- Électroménager ----------

IMAGES["refrigerateur-200l"] = cadre(f'''
<rect x="112" y="16" width="76" height="160" rx="9" fill="url(#metal)" stroke="#b5bbc2" stroke-width="1.5"/>
<rect x="118" y="22" width="5" height="148" rx="2.5" fill="#fff" opacity=".7"/>
<line x1="112" y1="70" x2="188" y2="70" stroke="#a9b0b8" stroke-width="2"/>
<rect x="175" y="34" width="5" height="26" rx="2.5" fill="url(#poignee)"/>
<rect x="175" y="82" width="5" height="44" rx="2.5" fill="url(#poignee)"/>
<rect x="160" y="146" width="18" height="6" rx="3" fill="#8bc34a" opacity=".0"/>
<rect x="118" y="175" width="10" height="5" rx="1" fill="#5d5d5d"/><rect x="172" y="175" width="10" height="5" rx="1" fill="#5d5d5d"/>
''', lin("metal", "#f7f9fa", "#d8dde2") + lin("poignee", "#9aa1a9", "#6c737b"), (150, 180, 56))

IMAGES["congelateur-300l"] = cadre(f'''
<polygon points="70,74 92,58 240,58 218,74" fill="#f3f5f7" stroke="#c3c9cf"/>
<polygon points="218,74 240,58 240,160 218,176" fill="#cfd5db" stroke="#c3c9cf"/>
<rect x="70" y="74" width="148" height="102" rx="3" fill="url(#face)" stroke="#c3c9cf"/>
<line x1="70" y1="94" x2="218" y2="94" stroke="#b0b7be" stroke-width="2"/>
<rect x="124" y="84" width="40" height="6" rx="3" fill="#8d959d"/>
<rect x="80" y="104" width="20" height="9" rx="2" fill="#263238"/><circle cx="85" cy="108.5" r="2" fill="#4caf50"/><circle cx="93" cy="108.5" r="2" fill="#ff9800"/>
<rect x="76" y="80" width="4" height="90" rx="2" fill="#fff" opacity=".7"/>
''', lin("face", "#fbfcfd", "#dfe4e8"), (152, 180, 92))

lames = "".join(
    f'<ellipse cx="150" cy="48" rx="13" ry="24" fill="#8ec5e8" opacity=".85" transform="rotate({a} 150 70)"/>'
    for a in (0, 120, 240))
rayons = "".join(
    f'<line x1="150" y1="70" x2="{150 + 48 * math.cos(math.radians(a)):.1f}" y2="{70 + 48 * math.sin(math.radians(a)):.1f}" stroke="#9aa3ab" stroke-width="1"/>'
    for a in range(0, 360, 20))
IMAGES["ventilateur-pied"] = cadre(f'''
<rect x="147" y="112" width="6" height="58" rx="3" fill="#7d858d"/>
<ellipse cx="150" cy="172" rx="38" ry="7" fill="#5f666d"/>
<rect x="138" y="106" width="24" height="12" rx="5" fill="#9ea6ae"/>
<circle cx="150" cy="70" r="48" fill="#ffffff" opacity=".55"/>
{lames}
{rayons}
<circle cx="150" cy="70" r="48" fill="none" stroke="#7d858d" stroke-width="3"/>
<circle cx="150" cy="70" r="30" fill="none" stroke="#9aa3ab" stroke-width="1"/>
<circle cx="150" cy="70" r="9" fill="#7d858d"/><circle cx="148" cy="68" r="3" fill="#c9d0d6"/>
''', "", (150, 176, 50))

IMAGES["climatiseur-12000"] = cadre(f'''
<rect x="50" y="52" width="200" height="66" rx="16" fill="url(#clim)" stroke="#c3c9cf" stroke-width="1.5"/>
<rect x="60" y="58" width="180" height="5" rx="2.5" fill="#fff" opacity=".9"/>
<rect x="70" y="102" width="160" height="10" rx="4" fill="#5f6870"/>
<line x1="72" y1="106" x2="228" y2="106" stroke="#8a939b"/>
<circle cx="226" cy="76" r="3" fill="#29b6f6"/>
{texte(206, 80, "24°", 9, "#29b6f6")}
<path d="M90 126 q8 10 0 20 q-8 10 0 20" fill="none" stroke="#81d4fa" stroke-width="3" stroke-linecap="round" opacity=".8"/>
<path d="M150 126 q8 10 0 20 q-8 10 0 20" fill="none" stroke="#81d4fa" stroke-width="3" stroke-linecap="round" opacity=".8"/>
<path d="M210 126 q8 10 0 20 q-8 10 0 20" fill="none" stroke="#81d4fa" stroke-width="3" stroke-linecap="round" opacity=".8"/>
''', lin("clim", "#fdfefe", "#e3e8ec", False), (150, 182, 70))

IMAGES["televiseur-43"] = cadre(f'''
<line x1="86" y1="150" x2="74" y2="174" stroke="#2b2d31" stroke-width="5" stroke-linecap="round"/>
<line x1="214" y1="150" x2="226" y2="174" stroke="#2b2d31" stroke-width="5" stroke-linecap="round"/>
<rect x="44" y="26" width="212" height="126" rx="6" fill="#1b1d22"/>
<rect x="50" y="32" width="200" height="112" rx="2" fill="url(#ecran)"/>
<polygon points="50,32 150,32 90,144 50,144" fill="#fff" opacity=".07"/>
<circle cx="150" cy="148" r="1.6" fill="#e53935"/>
''', '<linearGradient id="ecran" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e3c72"/><stop offset=".55" stop-color="#6a3093"/><stop offset="1" stop-color="#c0392b"/></linearGradient>', (150, 178, 96))

# ---------- Ciment & maçonnerie ----------


def sac(qualite, couleur):
    return cadre(f'''
<path d="M86 38 Q150 28 214 38 Q226 106 214 172 Q150 182 86 172 Q74 106 86 38Z" fill="url(#kraft)" stroke="#a88a5e" stroke-width="1.5"/>
<path d="M90 44 Q150 35 210 44" fill="none" stroke="#8d7046" stroke-width="1.5" stroke-dasharray="4 3"/>
<path d="M82 70 Q150 64 218 70 L219 114 Q150 108 81 114Z" fill="{couleur}"/>
{texte(150, 86, "CIMENT", 11, "#fff")}
{texte(150, 106, qualite, 20, "#fff", "800")}
{texte(150, 142, "50 kg", 16, "#5a4330", "800")}
<path d="M100 156 Q150 162 200 156" fill="none" stroke="#a88a5e" opacity=".6"/>
<path d="M96 52 Q92 108 98 164" fill="none" stroke="#fff" stroke-width="5" opacity=".25" stroke-linecap="round"/>
''', lin("kraft", "#efe3cc", "#cdb38a"), (150, 180, 74))


IMAGES["ciment-cpj35"] = sac("CPJ 35", "#1f5aa6")
IMAGES["ciment-cpj45"] = sac("CPJ 45", "#b3261e")

grain = "".join(f'<circle cx="{x}" cy="{y}" r="1.2" fill="#7c776f" opacity=".5"/>' for x, y in
                [(82, 110), (96, 140), (120, 122), (150, 150), (176, 112), (188, 140), (110, 156), (162, 128), (136, 104)])
IMAGES["brique-15"] = cadre(f'''
<polygon points="66,94 100,70 234,70 200,94" fill="#c9c4bb" stroke="#9d978d"/>
<polygon points="200,94 234,70 234,142 200,166" fill="#8f8a82" stroke="#7d786f"/>
<rect x="66" y="94" width="134" height="72" fill="#aaa59c" stroke="#8f8a82"/>
<polygon points="84,90 100,79 140,79 124,90" fill="#5e5a54"/>
<polygon points="144,90 160,79 200,79 184,90" fill="#5e5a54"/>
{grain}
''', "", (150, 176, 96))

veines = '<path d="M86 106 Q120 100 140 116 T200 104" fill="none" stroke="#bfae94" stroke-width="1.2" opacity=".8"/><path d="M110 124 Q140 118 170 128" fill="none" stroke="#c8b9a2" stroke-width="1" opacity=".7"/>'
couches = "".join(
    f'<polyline points="56,{112 + k} 150,{146 + k} 244,{112 + k}" fill="none" stroke="#b9a98f" stroke-width="1"/>'
    for k in (8, 16, 24))
IMAGES["carreau-60"] = cadre(f'''
<polygon points="56,112 150,146 150,178 56,144" fill="#d8cab2"/>
<polygon points="150,146 244,112 244,144 150,178" fill="#c7b79d"/>
{couches}
<polygon points="56,112 150,78 244,112 150,146" fill="url(#marbre)" stroke="#c9b99e"/>
{veines}
<polygon points="100,96 150,78 190,92 140,110" fill="#fff" opacity=".35"/>
''', '<linearGradient id="marbre" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf7f0"/><stop offset="1" stop-color="#e3d6c0"/></linearGradient>', (150, 180, 98))

# ---------- Électricité ----------


def rouleau(couleur, fonce, section):
    fils = "".join(
        f'<ellipse cx="150" cy="96" rx="{r}" ry="{r * 0.72:.1f}" fill="none" stroke="{fonce}" stroke-width="1.2" opacity=".7"/>'
        for r in (56, 63, 70, 77, 84))
    return cadre(f'''
<ellipse cx="150" cy="96" rx="70" ry="50" fill="none" stroke="{couleur}" stroke-width="30"/>
{fils}
<ellipse cx="150" cy="92" rx="76" ry="54" fill="none" stroke="#fff" stroke-width="2" opacity=".35"/>
<path d="M214 124 Q236 150 262 156" fill="none" stroke="{couleur}" stroke-width="7" stroke-linecap="round"/>
<path d="M262 156 l10 2" stroke="#c77d3a" stroke-width="4" stroke-linecap="round"/>
<rect x="114" y="80" width="72" height="34" rx="5" fill="#fff" stroke="#ddd"/>
{texte(150, 96, section, 13, "#3b2f25", "800")}
{texte(150, 109, "100 m", 10, "#6e5e52", "600")}
''', "", (150, 170, 92))


IMAGES["cable-2-5"] = rouleau("#c62828", "#7f1515", "2,5 mm²")
IMAGES["cable-1-5"] = rouleau("#1e63b8", "#0f3d78", "1,5 mm²")

filets = "".join(f'<rect x="130" y="{y}" width="40" height="5" rx="2.5" fill="url(#culot)"/>' for y in (128, 135, 142, 149))
IMAGES["ampoule-led-12w"] = cadre(f'''
<circle cx="150" cy="74" r="74" fill="url(#halo)"/>
<path d="M128 118 C120 104 104 96 104 74 A46 46 0 1 1 196 74 C196 96 180 104 172 118 Z" fill="url(#verre)" stroke="#e2dccf" stroke-width="1.5"/>
<path d="M120 60 A34 34 0 0 1 146 36" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".9"/>
{texte(150, 86, "12W", 13, "#a89a86", "700")}
<rect x="127" y="117" width="46" height="11" rx="3" fill="#f2f2f2" stroke="#d6d6d6"/>
{filets}
<path d="M136 156 L164 156 L156 166 L144 166 Z" fill="#3a3a3a"/>
''', '<radialGradient id="halo"><stop offset="0" stop-color="#ffe082" stop-opacity=".55"/><stop offset="1" stop-color="#ffe082" stop-opacity="0"/></radialGradient>'
   '<radialGradient id="verre" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#fffef6"/><stop offset="1" stop-color="#f3ecdc"/></radialGradient>'
   + lin("culot", "#d9dde1", "#9ea6ae"), (150, 176, 40))

IMAGES["disjoncteur-20a"] = cadre(f'''
<rect x="56" y="96" width="188" height="12" rx="2" fill="url(#rail)"/>
<rect x="118" y="36" width="64" height="134" rx="6" fill="#fbfbfb" stroke="#cfcfcf" stroke-width="1.5"/>
<rect x="122" y="70" width="56" height="66" rx="4" fill="#efefef" stroke="#dcdcdc"/>
<circle cx="150" cy="50" r="7" fill="#d6d6d6" stroke="#b5b5b5"/><line x1="145" y1="50" x2="155" y2="50" stroke="#888" stroke-width="2"/>
<circle cx="150" cy="156" r="7" fill="#d6d6d6" stroke="#b5b5b5"/><line x1="145" y1="156" x2="155" y2="156" stroke="#888" stroke-width="2"/>
<rect x="140" y="76" width="20" height="32" rx="3" fill="#2b2b2b"/><rect x="142" y="78" width="16" height="8" rx="2" fill="#555"/>
{texte(150, 126, "C20", 14, "#2b2b2b", "800")}
<rect x="124" y="114" width="6" height="6" fill="#e53935" rx="1"/>
''', lin("rail", "#d0d4d8", "#9aa1a8", False), (150, 176, 50))


def prise(cx):
    return (f'<circle cx="{cx}" cy="100" r="34" fill="#f1efec" stroke="#dedad4" stroke-width="1.5"/>'
            f'<circle cx="{cx}" cy="100" r="30" fill="url(#creux)"/>'
            f'<circle cx="{cx - 12}" cy="103" r="5" fill="#3d3d3d"/><circle cx="{cx + 12}" cy="103" r="5" fill="#3d3d3d"/>'
            f'<rect x="{cx - 3}" y="74" width="6" height="11" rx="3" fill="url(#terre)"/>')


IMAGES["prise-double"] = cadre(f'''
<rect x="50" y="44" width="200" height="112" rx="16" fill="#ffffff" stroke="#dcd7cf" stroke-width="1.5"/>
<rect x="56" y="50" width="188" height="100" rx="12" fill="none" stroke="#eeeae4"/>
{prise(105)}{prise(195)}
''', '<radialGradient id="creux" cx="50%" cy="40%"><stop offset="0" stop-color="#fafafa"/><stop offset="1" stop-color="#e4e1dc"/></radialGradient>' + lin("terre", "#e0e3e6", "#9aa1a8"), (150, 166, 100))

# ---------- Plomberie ----------


def tuyau(cx, cy, r=26, dx=-60, dy=-34):
    long = math.hypot(dx, dy)
    nx, ny = -dy / long * r, dx / long * r
    corps = (f'<polygon points="{cx + nx:.1f},{cy + ny:.1f} {cx + dx + nx:.1f},{cy + dy + ny:.1f} '
             f'{cx + dx - nx:.1f},{cy + dy - ny:.1f} {cx - nx:.1f},{cy - ny:.1f}" fill="url(#pvc)"/>'
             f'<circle cx="{cx + dx}" cy="{cy + dy}" r="{r}" fill="#a9aeb3"/>')
    bout = (f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#bfc3c7" stroke="#9ea3a8"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r - 5}" fill="#4f545a"/>'
            f'<circle cx="{cx + 3}" cy="{cy + 3}" r="{r - 9}" fill="#3b3f44"/>')
    return corps, bout


_t = [tuyau(178, 106), tuyau(150, 150), tuyau(206, 150)]
IMAGES["tuyau-pvc-100"] = cadre(
    "".join(c for c, _ in _t) + "".join(b for _, b in _t),
    '<linearGradient id="pvc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3e6e9"/><stop offset=".5" stop-color="#c3c8cd"/><stop offset="1" stop-color="#9da3a9"/></linearGradient>',
    (160, 180, 90))

IMAGES["robinet-laiton"] = cadre(f'''
<rect x="58" y="66" width="22" height="58" rx="4" fill="url(#laitonV)"/>
<rect x="76" y="78" width="78" height="34" rx="12" fill="url(#laiton)"/>
<rect x="104" y="54" width="22" height="28" rx="4" fill="url(#laitonV)"/>
<rect x="76" y="40" width="78" height="14" rx="7" fill="#c62828"/>
<rect x="80" y="42" width="70" height="4" rx="2" fill="#fff" opacity=".35"/>
<circle cx="115" cy="47" r="6" fill="url(#laiton)"/>
<path d="M150 82 h26 q18 0 18 18 v38 h-22 v-30 q0-6-6-6 h-16 Z" fill="url(#laiton)"/>
<g stroke="#9c7426" stroke-width="1.5"><line x1="172" y1="126" x2="194" y2="126"/><line x1="172" y1="131" x2="194" y2="131"/><line x1="172" y1="136" x2="194" y2="136"/></g>
<rect x="82" y="83" width="60" height="5" rx="2.5" fill="#fff" opacity=".45"/>
''', lin("laiton", "#f6dc8c", "#b8892f", False) + lin("laitonV", "#f0d27e", "#b08128"), (140, 176, 70))

# ---------- Fer & acier ----------


def barres(epaisseur, diametre):
    traits = ""
    for k in range(7):
        y0, y1 = 150 + k * 4.5 - (k % 2) * 3, 64 + k * 4.5 + (k % 3)
        x0 = 34 + (k % 2) * 6
        traits += (f'<line x1="{x0}" y1="{y0}" x2="266" y2="{y1}" stroke="#7a6556" stroke-width="{epaisseur}" stroke-linecap="round"/>'
                   f'<line x1="{x0}" y1="{y0}" x2="266" y2="{y1}" stroke="#4a3a30" stroke-width="{epaisseur}" stroke-dasharray="2 5" opacity=".6"/>'
                   f'<line x1="{x0}" y1="{y0 - epaisseur / 3:.1f}" x2="266" y2="{y1 - epaisseur / 3:.1f}" stroke="#b39d8c" stroke-width="1.5" opacity=".8"/>')
    return cadre(f'''
{traits}
<rect x="104" y="96" width="12" height="62" rx="3" fill="#3d3d3d" transform="rotate(-21 110 127)"/>
<rect x="184" y="68" width="12" height="62" rx="3" fill="#3d3d3d" transform="rotate(-21 190 99)"/>
<g transform="rotate(-8 222 150)"><rect x="196" y="134" width="56" height="30" rx="4" fill="#ffd54f" stroke="#c9a227"/>
{texte(224, 149, diametre, 12, "#3b2f25", "800")}{texte(224, 160, "12 m", 9, "#5a4330", "600")}</g>
''', "", (150, 176, 110))


IMAGES["fer-10"] = barres(8, "Ø10")
IMAGES["fer-12"] = barres(11, "Ø12")


def tole():
    motif = [(0, 0), (6, -11), (16, -11), (22, 0), (32, 0)]
    pts = []
    for n in range(6):
        for i, (px, py) in enumerate(motif):
            if n and i == 0:
                continue
            pts.append((40 + n * 32 + px, 152 + py))
    ddx, ddy = 62, -88
    faces = ""
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if y1 < y0: c = "#eef1f3"
        elif y1 > y0: c = "#a9b1b9"
        elif y0 < 152: c = "#f7f9fa"
        else: c = "#c7cdd3"
        faces += f'<polygon points="{x0},{y0} {x1},{y1} {x1 + ddx},{y1 + ddy} {x0 + ddx},{y0 + ddy}" fill="{c}" stroke="#b8c0c7" stroke-width=".6"/>'
    bord = " ".join(f"{x},{y}" for x, y in pts)
    return cadre(faces + f'<polyline points="{bord}" fill="none" stroke="#8d969f" stroke-width="2"/>', "", (160, 172, 110))


IMAGES["tole-bac"] = tole()

# ---------- Peinture ----------

IMAGES["peinture-eau-25"] = cadre(f'''
<path d="M102 76 Q150 -4 198 76" fill="none" stroke="#8d959d" stroke-width="3"/>
<path d="M100 62 L200 62 L191 168 Q150 177 109 168 Z" fill="url(#seau)" stroke="#d7d2ca"/>
<ellipse cx="150" cy="62" rx="50" ry="10" fill="#f8f6f2" stroke="#d7d2ca"/>
<rect x="98" y="62" width="104" height="8" rx="3" fill="#ece8e1"/>
<path d="M107 90 L193 90 L189 142 L111 142 Z" fill="#8b6a4e"/>
<circle cx="124" cy="156" r="6" fill="#29b6f6"/><circle cx="138" cy="160" r="4" fill="#ffca28"/><circle cx="150" cy="157" r="3" fill="#ef5350"/>
{texte(150, 108, "PEINTURE", 11, "#fff", "800")}
{texte(150, 122, "À EAU", 10, "#f3e6d0", "700")}
{texte(150, 137, "25 kg", 11, "#fff", "800")}
''', lin("seau", "#ffffff", "#e6e1d8"), (150, 178, 60))

IMAGES["peinture-huile-4"] = cadre(f'''
<rect x="104" y="62" width="92" height="106" rx="4" fill="url(#boite)"/>
<ellipse cx="150" cy="62" rx="46" ry="9" fill="#d4d9de" stroke="#a7aeb5"/>
<ellipse cx="150" cy="62" rx="36" ry="6" fill="#1e5fb4"/>
<rect x="104" y="84" width="92" height="62" fill="#0f5c4d"/>
{texte(150, 106, "GLYCÉRO", 12, "#fff", "800")}
{texte(150, 122, "Peinture à huile", 8, "#cfe8e1", "600")}
{texte(150, 139, "4 L", 13, "#ffd54f", "800")}
<path d="M176 62 q-1 8 2 13 q3 5 0 9 a4 4 0 0 0 8 0 q-2-6 0-10 q2-6 1-12 Z" fill="#1e5fb4"/>
<circle cx="226" cy="150" r="12" fill="#c62828"/><circle cx="246" cy="160" r="10" fill="#ffca28"/><circle cx="222" cy="170" r="8" fill="#2e7d32"/>
''', lin("boite", "#e7ebee", "#a9b0b7"), (160, 178, 76))

# ---------- Quincaillerie ----------


def pointe(x, y, angle):
    return (f'<g transform="rotate({angle} {x} {y})"><line x1="{x}" y1="{y}" x2="{x + 46}" y2="{y}" stroke="#8d949b" stroke-width="3"/>'
            f'<polygon points="{x + 46},{y - 1.5} {x + 53},{y} {x + 46},{y + 1.5}" fill="#8d949b"/>'
            f'<rect x="{x - 3}" y="{y - 5}" width="4" height="10" rx="1" fill="#6c737a"/></g>')


IMAGES["pointe-7cm"] = cadre(f'''
<polygon points="48,92 80,74 160,74 128,92" fill="#d8b47e" stroke="#a9834e"/>
<polygon points="128,92 160,74 160,152 128,170" fill="#b58a52" stroke="#a9834e"/>
<rect x="48" y="92" width="80" height="78" fill="#c9a06a" stroke="#a9834e"/>
<rect x="56" y="106" width="64" height="44" rx="3" fill="#fffaf0"/>
{texte(88, 122, "POINTES", 10, "#3b2f25", "800")}
{texte(88, 135, "7 cm", 10, "#8b6a4e", "800")}
{texte(88, 146, "25 kg", 8, "#6e5e52", "600")}
{pointe(176, 166, -8)}{pointe(186, 150, 12)}{pointe(170, 140, -24)}{pointe(206, 170, -40)}{pointe(214, 132, 18)}
''', "", (150, 178, 110))

IMAGES["brouette"] = cadre(f'''
<line x1="60" y1="112" x2="220" y2="146" stroke="#4a4a4a" stroke-width="5" stroke-linecap="round"/>
<line x1="112" y1="124" x2="104" y2="170" stroke="#4a4a4a" stroke-width="5" stroke-linecap="round"/>
<line x1="172" y1="130" x2="214" y2="150" stroke="#4a4a4a" stroke-width="4"/>
<polygon points="78,64 236,64 206,128 108,128" fill="url(#cuve)" stroke="#8f3a12"/>
<polygon points="78,64 236,64 226,74 88,74" fill="#7a2f0d"/>
<polygon points="96,80 216,80 210,92 104,92" fill="#fff" opacity=".15"/>
<rect x="44" y="106" width="22" height="9" rx="4" fill="#222" transform="rotate(12 55 110)"/>
<circle cx="220" cy="150" r="24" fill="#2a2a2a"/><circle cx="220" cy="150" r="15" fill="#3c3c3c"/><circle cx="220" cy="150" r="7" fill="#c3c8cc"/>
''', lin("cuve", "#e0682b", "#a8441a", False), (150, 178, 100))


os.makedirs(SORTIE, exist_ok=True)
for nom, svg in IMAGES.items():
    with open(os.path.join(SORTIE, nom + ".svg"), "w", encoding="utf-8") as f:
        f.write(svg)
print(len(IMAGES), "illustrations")
