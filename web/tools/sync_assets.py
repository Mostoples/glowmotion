"""Pull finished assets from the other folders into the site, then rewrite js/gallery.js. Safe to re-run at any time.

    python web/tools/sync_assets.py            # only sources whose READY marker exists
    python web/tools/sync_assets.py --force    # also drafts (no marker)

- web/app/shots/{home,biomarkers,play,glimo,circle}.png  (READY.txt)     -> assets/img/app_*.webp   (phone in "Your light, in your pocket")
- 3d/renders/*.png                                      (V2_READY.txt)  -> assets/img/render_*.webp (gallery)
Until they exist the phone shows a branded placeholder and missing renders are left out of the gallery.
Also lists download and film files that index.html links to but are still missing.
"""
import os, sys, json
from PIL import Image
WEB = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); ROOT = os.path.dirname(WEB); OUT = os.path.join(WEB, 'assets', 'img'); FORCE = '--force' in sys.argv
APP = ['home', 'biomarkers', 'play', 'glimo', 'circle']
# rows of the gallery: wide + narrow, then narrow + wide. (source, wide, caption, alt); a tuple of sources means "first that exists".
GAL = [
    ('scene_stick_dark', True, 'Controller, dock and watch', 'Studio render of the GlowStick Controller standing in its glowing dock beside the smartwatch, watch shown enlarged'),
    ('glimo_hero', False, 'Glimo', 'Render of Glimo, the firefly guide, raising a GlowStick Controller'),
    ('watch', False, 'Smartwatch', 'Render of the rounded rectangular smartwatch showing 96 BPM'),
    ('scene_glimo_dark', True, 'Glimo at night', 'Night scene render of Glimo with a lit GlowStick Controller'),
    ('world_lights', True, 'Three hundred lights', 'Three hundred small lights standing on dark water, about one third of them bright, in front of the lit controller'),
    ('stick_exploded', False, 'Inside the controller', 'Render of the exploded GlowStick Controller'),
    (('keychain', 'stick_hero'), False, ('Glimo keychain', 'GlowStick Controller'), ('Render of the Glimo keychain', 'Render of the controller in its charging dock')),
    ('world_dawn', True, 'Dawn', 'The controller floating in front of the rising sun inside a monumental open stone ring'),
]
def webp(src, dst, box, q):
    im = Image.open(src); im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB'); 
    if im.mode == 'RGBA' and im.getchannel('A').getextrema()[0] == 0: im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())   # trim empty margins
    im.thumbnail(box, Image.LANCZOS); im.save(dst, quality=q, method=6); print('  ', os.path.basename(dst), im.size, os.path.getsize(dst) // 1024, 'KB')
shots = os.path.join(WEB, 'app', 'shots'); app = all(os.path.exists(os.path.join(shots, a + '.png')) for a in APP) and (FORCE or os.path.exists(os.path.join(shots, 'READY.txt')))
if app: [webp(os.path.join(shots, a + '.png'), os.path.join(OUT, f'app_{a}.webp'), (780, 1688), 84) for a in APP]
app = app or all(os.path.exists(os.path.join(OUT, f'app_{a}.webp')) for a in APP)
ren = os.path.join(ROOT, '3d', 'renders'); gal = []; ok = FORCE or os.path.exists(os.path.join(ren, 'V2_READY.txt'))
for n, w, c, a in GAL:
    if isinstance(n, tuple): i = 0 if ok and os.path.exists(os.path.join(ren, n[0] + '.png')) else 1; n, c, a = n[i], c[i], a[i]
    if n.startswith('world_'): gal.append(dict(src=n + '.webp', wide=w, cap=c, alt=a)); continue
    src, out = os.path.join(ren, n + '.png'), f'render_{n}.webp'
    if ok and os.path.exists(src): webp(src, os.path.join(OUT, out), (1600, 1100), 82)
    if os.path.exists(os.path.join(OUT, out)): gal.append(dict(src=out, wide=w, fit=not n.startswith('scene_'), cap=c, alt=a))
# "Two games" section and finale: off until web/run/READY.txt exists. Once on, a later sync never switches it off.
GF = os.path.join(WEB, 'js', 'games.js'); was = os.path.exists(GF) and 'TWO_GAMES = true' in open(GF, encoding='utf8').read(); two = was or os.path.exists(os.path.join(WEB, 'run', 'READY.txt')); gi = {}
for g in ('play', 'run'):
    d = os.path.join(WEB, g, 'shots'); names = ['cover', 'site', 'gameplay', 'hero']; pngs = sorted(f for f in (os.listdir(d) if os.path.isdir(d) else []) if f.lower().endswith(('.png', '.jpg', '.webp')))
    pick = next((f for n in names for f in pngs if os.path.splitext(f)[0] == n), None) or next((f for f in pngs if (lambda s: s[0] > s[1])(Image.open(os.path.join(d, f)).size)), None)
    if pick: webp(os.path.join(d, pick), os.path.join(OUT, f'game_{g}.webp'), (1280, 1280), 82)
    gi[g] = f'game_{g}.webp' if os.path.exists(os.path.join(OUT, f'game_{g}.webp')) else 'world_swing.webp' if g == 'play' else None
with open(GF, 'w', encoding='utf8') as f: f.write('// Written by tools/sync_assets.py. TWO_GAMES shows the "Two games" section and the finale link to ./run/.\nexport const TWO_GAMES = %s;\nexport const GAME_IMG = %s;\n' % (json.dumps(two), json.dumps(gi)))
print('two games:', 'ON' if two else 'off (waiting for web/run/READY.txt)', gi)
used = {g['src'] for g in gal}
for f in os.listdir(OUT):
    if f.startswith('render_') and f not in used: os.remove(os.path.join(OUT, f))
with open(os.path.join(WEB, 'js', 'gallery.js'), 'w', encoding='utf8') as f: f.write('// Generated by tools/sync_assets.py\nexport const APP_SHOTS = %s;\nexport const GALLERY = %s;\n' % (json.dumps(app), json.dumps(gal, indent=1)))
print('app shots:', 'in' if app else 'waiting for web/app/shots/READY.txt', '| gallery items:', len(gal))
for p in ['downloads/GlowMotion_Paper.pdf', 'downloads/GlowMotion_Poster.pdf', 'downloads/GlowMotion_Brochure.pdf', 'downloads/glimo_statue_100mm.stl', 'media/GlowMotion_Showreel.mp4', 'media/GlowMotion_CompanyProfile.mp4', 'play/index.html', 'app/index.html']:
    if not os.path.exists(os.path.join(WEB, p)): print('   missing:', p)
