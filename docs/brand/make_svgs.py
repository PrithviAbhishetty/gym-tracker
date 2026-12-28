# Builds the GymBuddy icon SVGs from the traced logo paths in logo-paths.json.
# Run from this folder: python3 make_svgs.py
# favicon.svg goes to frontend/public as is. The PNG icons (favicon-32,
# apple-touch-icon, icon-192, icon-512, icon-maskable-512) were rendered from
# favicon.svg, square.svg, icon.svg and maskable.svg in a headless browser at
# those sizes. The app's own logo is drawn by frontend/src/components/Logo.tsx.
import json
P=json.load(open('logo-paths.json'))
def grad(id_,x1,y1,x2,y2,stops):
    s=''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o,c in stops)
    return f'<linearGradient id="{id_}" gradientUnits="userSpaceOnUse" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'
def mark(on_dark, p='g'):
    d=grad(p+'d',400,250,480,540,[(0,'#3f7be6'),(.5,'#2f62c4'),(1,'#2850a6')]) if on_dark else grad(p+'d',330,330,480,490,[(0,'#2252a4'),(.45,'#214692'),(.7,'#172c5a'),(1,'#111e40')])
    defs=(grad(p+'c',235,130,440,350,[(0,'#02ccfc'),(.25,'#02ccfc'),(1,'#2670ea')])+grad(p+'r',430,320,200,590,[(0,'#1ea9f6'),(.4,'#2288f0'),(1,'#2c5cee')])
          +grad(p+'h',365,145,440,225,[(0,'#04b5f8'),(1,'#2285eb')])+d)
    bar='#ffffff' if on_dark else '#111e40'
    body=(f'<path fill="url(#{p}r)" d="{P["light"]}"/><path fill="url(#{p}c)" d="{P["chest"]}"/><path fill="url(#{p}d)" d="{P["dark"]}"/>'
          f'<circle cx="401.4" cy="184.3" r="49.9" fill="url(#{p}h)"/><path fill="{bar}" fill-rule="evenodd" d="{P["bar"]}"/>')
    return defs, body
def tile(scale, rx, bg='#0b1530'):
    defs,body=mark(True)
    t=f'translate({256-402*scale:.2f} {256-311*scale:.2f}) scale({scale})'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>{defs}</defs><rect width="512" height="512" rx="{rx}" fill="{bg}"/><g transform="{t}">{body}</g></svg>'
open('favicon.svg','w').write(tile(.61,96)); open('icon.svg','w').write(tile(.53,112)); open('maskable.svg','w').write(tile(.46,0)); open('square.svg','w').write(tile(.53,0))
for dark in (False,True):
    defs,body=mark(dark); open(f'mark-{"dark" if dark else "light"}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 804 620"><defs>{defs}</defs>{body}</svg>')
