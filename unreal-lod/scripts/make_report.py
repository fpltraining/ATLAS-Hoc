"""Tao out/report.csv: so tam giac goc/LOD1/LOD2, khung bao (m) goc va LOD2, kich thuoc tep."""
import csv, glob, os
from glbstat import stat
ROOT = os.path.dirname(os.path.abspath(__file__))
rows = []; tot = [0, 0, 0]; worst = 0.0
for f2 in sorted(glob.glob(os.path.join(ROOT, "out", "*", "*_lod2.glb"))):
    sub = os.path.basename(os.path.dirname(f2)); name = os.path.basename(f2)[:-9]
    src = os.path.join(ROOT, "src", "game", "assets3d", sub, name + ".glb")
    f1 = f2.replace("_lod2.glb", "_lod1.glb")
    s0, s1, s2 = stat(src), stat(f1), stat(f2)
    size0 = max(s0["max"][k] - s0["min"][k] for k in range(3))
    dev = max(max(abs(s2["min"][k] - s0["min"][k]), abs(s2["max"][k] - s0["max"][k])) for k in range(3)) / size0
    worst = max(worst, dev)
    for i, s in enumerate((s0, s1, s2)): tot[i] += s["tris"]
    r3 = lambda v: " ".join("%.3f" % x for x in v)
    rows.append([sub + "/" + name + ".glb", s0["tris"], s1["tris"], s2["tris"], r3(s0["min"]), r3(s0["max"]), r3(s2["min"]), r3(s2["max"]),
                 "%.1f%%" % (dev * 100), s0["materials"], s2["materials"], s0["images"], s2["images"],
                 os.path.getsize(src) // 1024, os.path.getsize(f1) // 1024, os.path.getsize(f2) // 1024])
with open(os.path.join(ROOT, "out", "report.csv"), "w", newline="", encoding="utf-8") as fh:
    w = csv.writer(fh)
    w.writerow(["file", "tris_orig", "tris_lod1", "tris_lod2", "bbox_orig_min_m", "bbox_orig_max_m", "bbox_lod2_min_m", "bbox_lod2_max_m",
                "bbox_max_dev_pct_of_size", "mats_orig", "mats_lod2", "imgs_orig", "imgs_lod2", "kb_orig", "kb_lod1", "kb_lod2"])
    w.writerows(rows)
print(len(rows), "files; tris", tot, "worst bbox dev %.1f%%" % (worst * 100))
for r in rows:
    print(r[0], r[1], r[2], r[3], r[8], "mats", r[9], r[10], "imgs", r[11], r[12], "KB", r[13], r[14], r[15])
