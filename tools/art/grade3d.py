"""Chỉnh màu bảng màu mô hình 3D Kenney (game/assets3d/*/Textures) cho hợp tranh màu nước giấy kem của app.
Đọc colormap-kenney.png (bản gốc Kenney, CC0), ghi colormap.png. Chạy lại bao nhiêu lần cũng được:
    python tools/art/grade3d.py
- màu xám / trắng / đen (tường, mái, khung) → dải nâu ấm sang kem giấy
- màu đậm sắc (xe đỏ, cây xanh, kính xanh) giữ sắc nhưng dịu lại, ngả ấm; xanh dương ngả về xanh ngọc như cửa sổ trong tranh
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


def run(d):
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


for d in sys.argv[1:] or ['s', 'm', 'r', 'c']:
    run(d)
