import qrcode
def qr_svg(data, dark, quiet=2, ec=qrcode.constants.ERROR_CORRECT_M):
    q = qrcode.QRCode(error_correction=ec, border=0); q.add_data(data); q.make(fit=True); m = q.get_matrix(); n = len(m)
    d = "".join(f"M{x+quiet} {y+quiet}h1v1h-1z" for y in range(n) for x in range(n) if m[y][x]); s = n + 2 * quiet
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {s} {s}" shape-rendering="crispEdges"><rect width="{s}" height="{s}" fill="#fff"/><path d="{d}" fill="{dark}"/></svg>'
