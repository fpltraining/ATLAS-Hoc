"""Mặt đất 3D hẳn từ tờ bản đồ giấy (anh Han 18/12/2026: "bỏ cái map tranh giấy cũ"): phân loại màu từng điểm của tranh
thành một loại mặt đất rồi ghi ảnh chỉ số (kênh R = loại × 32): 0 cỏ, 1 nhựa đường, 2 lối đi lát đá, 3 đất, 4 nước, 5 ván gỗ (cầu),
6 vạch sơn trên đường. real3d.js lát chất liệu ảnh thật (Poly Haven, CC0) theo ảnh này, nên đường đi, chỗ nhà, bờ sông giữ
đúng như tranh (va chạm vẫn theo lớp chặn cũ). Sông lấy đúng lòng sông của game (G.RIVER trong data/river_en.js).
Chạy: python tools/art/splat.py   (đọc game/assets/<bg>, ghi game/assets3d/g/<khu>.png)
      python tools/art/splat.py --preview <thư mục>   (thêm ảnh xem thử)"""
import sys, os, re, json
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'game')
MAPS = {'home_en': 'map_home_en_p.png', 'river_en': 'map_river_en.webp', 'city_en': 'map_en.png', 'campus_en': 'map_campus_en.webp'}
W, H, SW = 1024, 683, 1536          # ảnh chỉ số, cỡ tờ bản đồ (px game)
K = W / SW


def morph(c, n=5):   # bỏ đốm lẻ (hoa, cỏ vẽ chấm): mở rồi đóng hình thái
    im = Image.fromarray(c.astype(np.uint8) * 255, 'L')
    im = im.filter(ImageFilter.MinFilter(n)).filter(ImageFilter.MaxFilter(n)).filter(ImageFilter.MaxFilter(n)).filter(ImageFilter.MinFilter(n))
    return np.asarray(im) > 127


def grow(c, n):
    return np.asarray(Image.fromarray(c.astype(np.uint8) * 255, 'L').filter(ImageFilter.MaxFilter(n))) > 127


def river():
    src = open(os.path.join(ROOT, 'data', 'river_en.js'), encoding='utf-8').read()
    m = re.search(r"G\.RIVER = \{ id: 'river_en', ch: (\[\[.*?\]\]), bridges: (\[\[.*?\]\])", src)
    return json.loads(m.group(1)), json.loads(m.group(2))


def classify(key, path):
    im = Image.open(path).convert('RGB').resize((W, H), Image.LANCZOS).filter(ImageFilter.MedianFilter(5))
    hsv = np.asarray(im.convert('HSV')).astype(np.float32) / 255.0
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    green = (h > 0.17) & (h < 0.45) & (s > 0.25)
    asph = ((v < 0.36) & ~green) | ((h > 0.5) & (h < 0.72) & (s > 0.2) & (v < 0.56))     # nhựa đường xanh đen
    pave = ~asph & (v > 0.84) & (((h < 0.15) & (s < 0.25)) | (s < 0.09))                  # lối đi, quảng trường kem (bãi cỏ nhạt ngả vàng xanh thì không)
    dirt = ~asph & ~pave & ((h < 0.12) | (h > 0.93)) & (s > 0.25) & (v > 0.3)            # đất nâu, sân đất nện
    asph, pave, dirt = morph(asph, 11), morph(pave), morph(dirt, 9)   # nhựa đường: bỏ cả bóng cây xanh đậm lẻ tẻ
    paint = asph & (v > 0.5) & ~grow(~asph, 13)   # vạch giữa đường (kem, vàng, sáng hơn nhựa) nằm sâu trong lòng đường: sơn
    idx = np.zeros((H, W), np.uint8)
    idx[dirt] = 3; idx[pave] = 2; idx[asph] = 1; idx[paint] = 6
    if key == 'river_en':   # lòng sông, cầu gỗ, cầu đá theo đúng dữ liệu game
        ch, br = river()
        wat = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(wat)
        pts = [(x0 * K, y * K) for y, x0, x1 in ch] + [(x1 * K, y * K) for y, x0, x1 in reversed(ch)]
        pts = [(ch[0][1] * K, 0)] + pts[:len(ch)] + [(ch[-1][1] * K, H), (ch[-1][2] * K, H)] + pts[len(ch):] + [(ch[0][2] * K, 0)]
        dr.polygon(pts, fill=255)
        wat = np.asarray(wat) > 127
        rows = np.arange(H)[:, None] / K
        b1 = (rows >= br[0][0]) & (rows <= br[0][1]); b2 = (rows >= br[1][0]) & (rows <= br[1][1])
        near = grow(wat, 41)
        idx[wat] = 4
        idx[near & np.broadcast_to(b1, (H, W)) & (grow(wat, 31) | dirt)] = 5   # cầu gỗ
        idx[near & np.broadcast_to(b2, (H, W)) & grow(wat, 21)] = 2              # cầu đá
    return Image.fromarray(idx * 32, 'L')


def main():
    prev = sys.argv[2] if len(sys.argv) > 2 and sys.argv[1] == '--preview' else None
    od = os.path.join(ROOT, 'assets3d', 'g'); os.makedirs(od, exist_ok=True)
    cols = np.array([[90, 140, 70], [60, 62, 66], [200, 195, 185], [150, 100, 60], [40, 90, 130], [120, 80, 50], [240, 240, 230]], np.uint8)
    for k, f in MAPS.items():
        m = classify(k, os.path.join(ROOT, 'assets', f))
        m.save(os.path.join(od, k + '.png'), optimize=True)
        a = np.asarray(m) // 32
        print(k, ' · '.join('%s %.0f%%' % (n, 100 * (a == i).mean()) for i, n in enumerate(['cỏ', 'nhựa', 'lát', 'đất', 'nước', 'gỗ', 'sơn'])))
        if prev: Image.fromarray(cols[a]).save(os.path.join(prev, k + '_splat.png'))


if __name__ == '__main__':
    main()
