"""50 mm acrylic keychain. Disc dia 50, hole dia 3 centred 4 mm from the top edge (2.5 mm of acrylic left above it)."""
from common import *
from stickers import night, spark, mark
import diecut as X
R, HOLE, HY = 25, 1.5, 4          # mm
def disc_defs(cid): return f'<defs><clipPath id="{cid}"><circle cx="25" cy="25" r="26"/></clipPath></defs>'

def front():
    c = uid("k"); g, d = rad([(0, "#4B35B5"), (.55, "#231858"), (1, INK)], .5, .55, .6); r, d2 = lin([(0, CYA), (.45, VIO), (.8, MAG), (1, AMB)], x2=1)
    st = "".join(spark(x, y, s, col) for x, y, s, col in ((7.5, 18, 1.5, AMB), (43, 16.5, 1.3, CYA), (38.5, 9.5, .9, "#fff"), (14, 9.8, .9, "#fff")))
    return f'<defs>{d}{d2}</defs>{disc_defs(c)}<g clip-path="url(#{c})"><rect x="-2" y="-2" width="54" height="54" fill="url(#{g})"/>{st}{G(glimo(), "translate(9.4 7.6) scale(.0525)")}</g><circle cx="25" cy="25" r="23.2" fill="none" stroke="url(#{r})" stroke-width=".7"/><circle cx="25" cy="{HY}" r="2.6" fill="{INK}"/>'

def back():
    c = uid("k"); q = re.sub(r"<svg[^>]*viewBox=\"0 0 (\d+)[^>]*>", lambda m: f'<svg x="14" y="17.6" width="22" height="22" viewBox="0 0 {m[1]} {m[1]}">', qr(PLAY, quiet=2), count=1)
    w = 210 * .0265
    return f'{disc_defs(c)}<g clip-path="url(#{c})"><rect x="-2" y="-2" width="54" height="54" fill="{PAPER}"/></g><circle cx="25" cy="25" r="23.2" fill="none" stroke="{VIO}" stroke-width=".5"/>' + \
        G(mark(), "translate(10.2 9.2) scale(.0125)") + text("GlowMotion", 17.2, 13.6, 3.2, INK, "start", 700, track=-.05) + q + text("Scan to play", 25, 43.4, 2.7, INK, wght=700)

WHITE = X.circle(25, 25, R - .2) + X.circle(25, HY, HOLE + .3)
CUTP = X.circle(25, 25, R) + X.circle(25, HY, HOLE)
def spots(at): return [dict(spot="WhiteInk", cmyk=(0, 0, 0, 0), mode="f*", under=True, paths=[(WHITE, 1, x, y) for x, y in at]), dict(spot="CutContour", cmyk=(0, 1, 0, 0), mode="S", paths=[(CUTP, 1, x, y) for x, y in at])]
def cell(s, x, y): return G(s, f"translate({x} {y})")
def layer(b, W, H): return svg(f"0 0 {W} {H}", b).replace("<svg", f'<svg class="a" style="left:0;top:0;width:{W}mm;height:{H}mm"', 1)   # one page-size SVG: no px snapping against the cut path

def single(b, html, to_pdf, X, out):
    W, H = 186, 78; t = lambda x, y, s, w=50, a="center", st="": f'<div class="a t" style="left:{x}mm;top:{y}mm;width:{w}mm;text-align:{a};font-size:8pt;font-weight:700;line-height:1.3;{st}">{s}</div>'
    guide = f'<circle cx="25" cy="25" r="24.8" fill="#D9D3F3"/><circle cx="25" cy="{HY}" r="1.8" fill="#fff"/>'
    body = f'<div class="pg">{t(8,4,"FRONT")}{t(68,4,"BACK")}{t(128,4,"GUIDE")}{layer(cell(front(),8,11)+cell(back(),68,11)+cell(guide,128,11), W, H)}' + \
        t(133, 28, "Tinted area: white ink<br>(layer WhiteInk, 0.2 mm choke)<br><br>Magenta line: cut<br>(layer CutContour)<br><br>Hole Ø 3 mm", 40, st="font-size:7.5pt") + t(8, 66, "Acrylic disc Ø 50 mm. Artwork bleeds 1 mm past the cut line. Print at 100%.", 170, "left") + "</div>"
    g = html(b, "key_single", body, W, H); q = out / "GlowMotion_Keychain_single.pdf"; to_pdf(g, q, W, H); g.close()
    X.add_spots(q, [spots([(8, 11), (68, 11)]) + [dict(spot="CutContour", cmyk=(0, 1, 0, 0), mode="S", paths=[(CUTP, 1, 128, 11)])]])

def gang(b, html, to_pdf, X, out):
    px, py = 60, 56; x0 = (210 - 2 * px - 50) / 2; y0 = 9; at = [(x0 + i * px, y0 + j * py) for j in range(5) for i in range(3)]
    foot = '<div class="a t" style="left:10mm;right:10mm;bottom:4mm;font-size:8pt;font-weight:600;color:#4A4468">{}</div>'
    pages = "".join('<div class="pg">' + layer("".join(cell(f(), x, y) for x, y in at), 210, 297) + foot.format(n) + "</div>" for f, n in ((front, "Front, 15 up. Layers: WhiteInk, CutContour."), (back, "Back, 15 up. Flip on the long edge.")))
    g = html(b, "key_gang", pages, 210, 297); q = out / "GlowMotion_Keychain_A4_gang.pdf"; to_pdf(g, q, 210, 297); g.close(); X.add_spots(q, [spots(at), spots(at)])

def pngs(b, X, out):
    pg = b.new_page()
    for n, f in (("front", front), ("back", back)):
        m = uid("m"); s = f'<defs><mask id="{m}"><circle cx="25" cy="25" r="25" fill="#fff"/><circle cx="25" cy="{HY}" r="1.5" fill="#000"/></mask></defs><g mask="url(#{m})">{f()}</g>'
        X.rasterise(pg, svg("0 0 50 50", s), 2000, 2000).save(out / f"keychain_{n}.png")
    pg.close()

def mockup(b, html, P):
    K = lambda n: (P / f"keychain/keychain_{n}.png").as_uri(); S = lambda n: (P / f"stickers/png/{n}.png").as_uri()
    st = lambda n, x, y, w, r: f'<img src="{S(n)}" style="position:absolute;left:{x}mm;top:{y}mm;width:{w}mm;transform:rotate({r}deg);filter:drop-shadow(0 .8mm 1mm rgba(20,10,60,.35))">'
    def key(n, x, y, w, r):
        ring = f'<svg viewBox="0 0 50 44" style="position:absolute;left:0;top:{-w*.60}mm;width:{w}mm;height:{w*.88}mm;overflow:visible"><g fill="none"><circle cx="25" cy="13" r="12" stroke="#6E6A86" stroke-width="2.4"/><circle cx="25" cy="13" r="12" stroke="#E9E7F5" stroke-width="1"/><path d="M25 25.5V34" stroke="#6E6A86" stroke-width="2.6" stroke-linecap="round"/><path d="M25 25.5V34" stroke="#F4F2FF" stroke-width="1" stroke-linecap="round" stroke-dasharray="1.4 1.6"/></g></svg>'
        return f'<div style="position:absolute;left:{x}mm;top:{y}mm;width:{w}mm;transform:rotate({r}deg);filter:drop-shadow(0 1.6mm 1.8mm rgba(20,10,60,.45))"><img src="{K(n)}" style="width:100%;display:block;border-radius:50%;box-shadow:0 0 0 .7mm rgba(255,255,255,.55)"><div style="position:absolute;inset:0;border-radius:50%;background:linear-gradient(130deg,rgba(255,255,255,.34) 0 22%,transparent 23%)"></div>{ring}</div>'
    body = f"""<div class="pg" style="background:radial-gradient(150mm 110mm at 27% 45%,#EDE8FF 0,#CFC6F2 55%,#A99CDE);color:{INK}">
    <div style="position:absolute;left:28mm;top:172mm;width:98mm;height:17mm;border-radius:50%;background:radial-gradient(closest-side,rgba(20,10,60,.55),transparent)"></div>
    <div style="position:absolute;left:12mm;top:24mm;width:130mm;height:160mm;display:flex;align-items:flex-end;justify-content:center">{pic('glimo_hero','max-height:158mm;max-width:128mm;object-fit:contain')}</div>
    {key('front',150,46,52,-7)}{key('back',214,50,52,8)}
    {st('02_glimo_on_the_beat',152,111,33,-8)}{st('09_move_with_the_light',188,113,56,4)}{st('08_mark',251,111,27,10)}{st('10_glowstick_controller',193,143,21,12)}{st('05_glimo_reach_out',219,146,32,-5)}{st('11_watch_heart',256,143,32,7)}{st('12_swing_lanes',145,159,44,5)}
    <div class="d" style="position:absolute;left:12mm;top:10mm;font-weight:700;font-size:21pt;letter-spacing:-.02em">Glimo goes home with you</div>
    <div class="t" style="position:absolute;left:12mm;bottom:6mm;font-size:11pt;font-weight:700">Mockup: digital visualisation of proposed items (statue, keychains, stickers). Not a photograph.</div></div>"""
    g = html(b, "mockup", body, 297, 200); g.close()
    g = b.new_page(viewport={"width": 1123, "height": 756}, device_scale_factor=3); g.goto((GEN / "mockup.html").as_uri()); g.wait_for_timeout(500)
    g.screenshot(path=str(P / "keychain/GlowMotion_Merch_Mockup.png")); g.close()
