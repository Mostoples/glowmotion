"""12 die-cut stickers. Each entry: (slug, name, width_mm, viewBox w, h, svg body)."""
from art import *

def mark(light=False):
    import re
    s = (ROOT / f"brand/{'mark-light' if light else 'mark'}.svg").read_text(encoding="utf8")
    p = uid("m"); s = re.sub(r'^.*?<svg[^>]*>|</svg>\s*$', '', s, flags=re.S)
    return s.replace('id="a"', f'id="{p}a"').replace('id="b"', f'id="{p}b"').replace("url(#a)", f"url(#{p}a)").replace("url(#b)", f"url(#{p}b)")

def glowgrad(x1, x2):
    return lin([(0, "#19BFE8"), (.36, VIO), (.74, MAG), (1, "#FF9F2E")], x1=x1, y1=0, x2=x2, y2=0, units='gradientUnits="userSpaceOnUse"')

def night(shape):
    g, d = lin([(0, "#2A1F63"), (1, INK)]); return f'<defs>{d}</defs>' + shape.replace("FILL", f"url(#{g})")

def spark(x, y, r, c): return f'<path d="M{x} {y-r} Q{x} {y} {x+r} {y} Q{x} {y} {x} {y+r} Q{x} {y} {x-r} {y} Q{x} {y} {x} {y-r}Z" fill="{c}"/>'
def pill(cx, cy, w, h, t, size, fill=INK, col="#fff", **k): return f'<rect x="{cx-w/2}" y="{cy-h/2}" width="{w}" height="{h}" rx="{h/2}" fill="{fill}"/>' + text(t, cx, cy + size * .36, size, col, **k)

def lane(cx, cy, rot, c, s=1):
    return f'<g transform="translate({cx} {cy}) scale({s}) rotate({rot})"><rect x="-58" y="-58" width="116" height="116" rx="34" fill="{c}"/><path d="M0 -32 L32 4 H13 V32 H-13 V4 H-32Z" fill="{INK}"/></g>'

def build():
    S = []
    # 1 hello
    S.append(("01_glimo_hello", "Glimo, ready", 58, 640, 760, G(glimo(), "translate(20 20)")))
    # 2 beat jump
    ex = lane(80, 640, -90, CYA, .62) + lane(560, 640, 90, AMB, .62)
    S.append(("02_glimo_on_the_beat", "On the beat", 62, 700, 860, G(glimo(eyes="happy", mouth="big", rhand=(500, 330), lhand=(104, 326), legs="jump", tilt=-4) , "translate(50 20)") + G(ex, "translate(30 30)") + pill(350, 790, 560, 104, "On the beat", 56)))
    # 3 calm
    ring = "".join(f'<circle cx="300" cy="400" r="{r}" fill="{c}"/>' for r, c in ((330, "#D9F6FF"), (270, "#C4DDFF"), (210, "#C9BDFF")))
    S.append(("03_glimo_breathe", "Breathe", 58, 700, 760, G(ring + G(glimo(eyes="calm", mouth="small", with_stick=False, rhand=(392, 548), lhand=(208, 548), legs="sit"), "translate(33 34) scale(.89)"), "translate(50 -30)") + pill(350, 690, 410, 100, "Breathe", 56)))
    # 4 moon sleep
    mg, d = lin([(0, "#FFE7A6"), (1, AMB)], x2=1)
    moon = f'<defs>{d}</defs><path d="M470 60 A330 330 0 1 0 690 610 A270 270 0 0 1 470 60Z" fill="url(#{mg})"/>'
    S.append(("04_glimo_sleep", "Sleep counts", 60, 790, 900, moon + G(glimo(eyes="calm", mouth="small", with_stick=False, rhand=(400, 540), lhand=(200, 540), legs="sit"), "translate(236 70) scale(.86) rotate(8 300 380)") + spark(700, 70, 42, VIO) + spark(772, 160, 26, CYA) + pill(400, 815, 600, 104, "Sleep counts", 56)))
    # 5 heart hug
    S.append(("05_glimo_reach_out", "Reach out", 58, 700, 860, G(glimo(eyes="open", mouth="smile", with_stick=False, rhand=(404, 520), lhand=(196, 520)), "translate(50 10)") + G(heart(2.5), "translate(350 540)") + G('<circle cx="204" cy="532" r="34" fill="#4E3FA2"/><circle cx="396" cy="532" r="34" fill="#4E3FA2"/>', "translate(50 10)") + pill(350, 780, 480, 104, "Reach out", 56)))
    # 6 peek from round window
    cid = uid("c")
    S.append(("06_glimo_night_badge", "Night badge", 56, 720, 720, night('<circle cx="360" cy="360" r="345" fill="FILL"/>') + f'<defs><clipPath id="{cid}"><circle cx="360" cy="360" r="345"/></clipPath></defs>' + "".join(spark(x, y, r, c) for x, y, r, c in ((66, 300, 20, CYA), (590, 180, 18, AMB), (240, 90, 16, "#fff"), (640, 330, 14, MAG))) + f'<g clip-path="url(#{cid})">' + G(glimo(eyes="wink", mouth="big", rhand=(520, 352)), "translate(52 118) scale(1.04)") + '</g><circle cx="360" cy="360" r="332" fill="none" stroke="#7C5CFF" stroke-width="10"/>'))
    # 7 logo
    import re
    lg = (ROOT / "brand/logo.svg").read_text(encoding="utf8"); w = float(re.search(r'viewBox="0 0 ([\d.]+)', lg)[1])
    b = re.sub(r'^.*?<svg[^>]*>|</svg>\s*$', '', lg, flags=re.S).replace('id="a"', 'id="lga"').replace('id="b"', 'id="lgb"').replace("url(#a)", "url(#lga)").replace("url(#b)", "url(#lgb)")
    S.append(("07_logo", "GlowMotion logo", 84, round(w), 512, b))
    # 8 app mark
    S.append(("08_mark", "GlowMotion mark", 44, 512, 512, night('<rect x="6" y="6" width="500" height="500" rx="120" fill="FILL"/>') + G(mark(True), "translate(56 56) scale(.78)")))
    # 9 lettering
    g, d = glowgrad(40, 760)
    S.append(("09_move_with_the_light", "Move with the light", 76, 830, 470, f"<defs>{d}</defs>" + G(text("Move", 40, 150, 170, INK, "start", 800) + text("with the", 48, 236, 64, INK, "start", 600) + text("light.", 40, 400, 190, f"url(#{g})", "start", 800), "") + G(stick(tube=150, halo=False), "translate(715 250) rotate(24) scale(1.12)")))
    # 10 controller
    S.append(("10_glowstick_controller", "GlowStick Controller", 34, 150, 370, G(docked(halo=False), "translate(62 340)") ))
    # 11 watch heart
    S.append(("11_watch_heart", "Know your baseline", 50, 640, 760, G(watch(), "translate(320 320) scale(5.9)") + G(heart(2.0), "translate(520 150) rotate(12)") + pill(320, 690, 600, 104, "My baseline", 54)))
    # 12 lanes
    W = night('<rect x="6" y="6" width="708" height="330" rx="80" fill="FILL"/>') + "".join(lane(108 + i * 168, 130, r, c, 1.12) for i, (r, c) in enumerate(((-90, CYA), (0, "#A08BFF"), (90, "#FF7CC2"), (180, AMB))))
    S.append(("12_swing_lanes", "Left Up Right Down", 70, 720, 342, W + text("Swing on the beat", 360, 288, 47, "#fff", wght=700)))
    # 13 small steps
    g2, d2 = glowgrad(60, 700)
    S.append(("13_every_beat_counts", "Every beat counts", 70, 760, 400, f"<defs>{d2}</defs>" + night('<path d="M80 6 H680 A74 74 0 0 1 754 80 V230 A74 74 0 0 1 680 304 H270 L170 392 L180 304 H80 A74 74 0 0 1 6 230 V80 A74 74 0 0 1 80 6Z" fill="FILL"/>') + text("Every beat", 380, 128, 78, "#fff", wght=800) + text("counts", 52, 238, 84, f"url(#{g2})", "start", 800) + pulse(486, 236, 220, 56, 3, CYA, 9)))
    return S
