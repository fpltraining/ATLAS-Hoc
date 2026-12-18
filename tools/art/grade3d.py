"""Chỉnh màu bảng màu mô hình 3D Kenney (game/assets3d/*/Textures) cho hợp tranh màu nước giấy kem của app.
Đọc colormap-kenney.png (bản gốc Kenney, CC0), ghi colormap.png. Chạy lại bao nhiêu lần cũng được:
    python tools/art/grade3d.py
- màu xám / trắng / đen (tường, mái, khung) → dải nâu ấm sang kem giấy
- màu đậm sắc (xe đỏ, cây xanh, kính xanh) giữ sắc nhưng dịu lại, ngả ấm; xanh dương ngả về xanh ngọc như cửa sổ trong tranh
Bộ "thành phố" (u/: đường, đèn của City Kit Roads; w/: nhà phố, nhà cao tầng của City Kit Commercial) dùng cho khu dựng 3D hẳn
(Phố mua sắm, anh Han 18/12/2026: "như GTA, thành phố đèn ở Mỹ"): xám ánh tím của Kenney → xám trung tính hơi ấm (nhựa đường, bê tông),
kính xanh trầm như phản trời; thêm glow.png: chỉ chỗ kính (cửa sổ) sáng vàng ấm, còn lại đen, để ban đêm cửa sổ sáng đèn.
"""
import colorsys, os, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'game', 'assets3d')
DARK = (0.40, 0.31, 0.25)    # nâu ấm (thay cho đen, xanh than)
LIGHT = (0.98, 0.93, 0.83)   # kem giấy
CREAM = (1.0, 0.95, 0.86)


def grade(r, g, b):
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    L = 0.299 * r + 0.587 * g + 0.114 * b
    t = min(1.0, max(0.0, L * 1.08)) ** 0.85
    gm = [DARK[i] + (LIGHT[i] - DARK[i]) * t for i in range(3)]
    if 0.50 < h < 0.72:            # xanh dương → xanh ngọc dịu
        h = h - (h - 0.50) * 0.55
    s2 = s * 0.8
    v2 = 0.30 + v * 0.68           # nâng vùng tối
    c = colorsys.hsv_to_rgb(h, s2, v2)
    c = [c[i] * CREAM[i] for i in range(3)]
    k = min(1.0, s * 1.15) * 0.85  # càng đậm sắc càng giữ màu gốc
    return tuple(gm[i] * (1 - k) + c[i] * k for i in range(3))


def city(r, g, b):
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    glass = 0.52 < h < 0.66 and (s > 0.3 or (v > 0.95 and s > 0.1))
    if glass:                         # kính: xanh trầm như phản trời
        c = colorsys.hsv_to_rgb(h + 0.01, s * 0.8, v * 0.8)
        return c, True
    if 0.5 < h < 0.85 and s < 0.4:    # xám ánh tím → xám trung tính hơi ấm, tăng tương phản
        L = 0.299 * r + 0.587 * g + 0.114 * b
        L = min(1.0, max(0.0, 0.5 + (L - 0.5) * 1.12)) * 0.97
        return (L * 1.02, L, L * 0.95), False
    c = colorsys.hsv_to_rgb(h, s * 0.85, v * 0.96)
    return c, False


CITY = {'u': 'colormap-kenney.png', 'w': 'colormap-kenney.png'}
WARM = (1.0, 0.84, 0.58)   # đèn trong nhà ban đêm
DIM = 0.3                  # tường ban đêm (phần màu giữ lại)


def run_city(d):
    src = os.path.join(ROOT, d, 'Textures', CITY[d])
    im = Image.open(src).convert('RGBA')
    gl = Image.new('RGB', im.size, (0, 0, 0))
    px, gp = im.load(), gl.load()
    cache = {}
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            q = cache.get(p)
            if q is None:
                (r, g, b), glass = city(p[0] / 255, p[1] / 255, p[2] / 255)
                lum = 0.4 + 0.6 * max(p[:3]) / 255
                c8 = (round(min(1, r) * 255), round(min(1, g) * 255), round(min(1, b) * 255), p[3])
                # ban đêm: kính sáng vàng ấm; tường giữ một phần màu (ánh đèn đường hắt lên) cho khỏi đen kịt
                q = cache[p] = (c8, tuple(round(WARM[i] * lum * 255) for i in range(3)) if glass else tuple(round(c8[i] * DIM) for i in range(3)))
            px[x, y] = q[0]
            gp[x, y] = q[1]
    im.save(os.path.join(ROOT, d, 'Textures', 'colormap.png'), optimize=True)
    gl.save(os.path.join(ROOT, d, 'Textures', 'glow.png'), optimize=True)
    print('đã chỉnh (thành phố)', d, len(cache), 'màu')


def run(d):
    if d in CITY:
        return run_city(d)
    src = os.path.join(ROOT, d, 'Textures', 'colormap-kenney.png')
    if not os.path.exists(src):
        return
    im = Image.open(src).convert('RGBA')
    px = im.load()
    cache = {}
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            q = cache.get(p)
            if q is None:
                r, g, b = grade(p[0] / 255, p[1] / 255, p[2] / 255)
                q = cache[p] = (round(r * 255), round(g * 255), round(b * 255), p[3])
            px[x, y] = q
    im.save(os.path.join(ROOT, d, 'Textures', 'colormap.png'), optimize=True)
    print('đã chỉnh', d, len(cache), 'màu')


for d in sys.argv[1:] or ['s', 'm', 'r', 'c', 'u', 'w']:
    run(d)
