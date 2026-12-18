# Thư viện và hình làm sẵn dùng trong game

Anh Han duyệt dùng ngày 21/11/2026 (sau khi xem "Phòng thử ConnectLife"). Giấy phép đầy đủ nằm cạnh từng tệp.

| Tệp | Nguồn | Phiên bản | Giấy phép | Dùng ở đâu |
|---|---|---|---|---|
| `three.min.js` | github.com/mrdoob/three.js | | MIT (`three.LICENSE`) | Bản đồ 3D |
| `GLTFLoader.min.js` | github.com/mrdoob/three.js (examples/js/loaders/GLTFLoader.js, thu gọn bằng terser) | r128 | MIT (`three.LICENSE`) | Đọc mô hình 3D `.glb` cho Thành phố 3D thật (real3d.js), nạp khi bật |
| `../assets3d/**` (nhà, cây, đèn, biển, xe, người có xương và hoạt ảnh Idle / Walk / Run) | Kenney: City Kit Suburban, City Kit Commercial, City Kit Roads, Car Kit, Animated Characters Protagonists (kenney.nl, tải qua opengameart.org) | | CC0 (`../assets3d/LICENSE-kenney.txt`); bảng màu đã chỉnh sang tông giấy kem (`tools/art/grade3d.py`, bản gốc `colormap-kenney.png`) | Thành phố 3D thật, bản thử các khu Brightford (real3d.js) |
| `lottie_light.min.js` | github.com/airbnb/lottie-web | 5.13.0 | MIT (`lottie.LICENSE`) | Phát hoạt ảnh làm sẵn (pháo giấy `G.confetti`), nạp khi cần |
| `anime.min.js` | github.com/juliangarnier/anime | 3.2.2 (bản ES5) | MIT (`anime.LICENSE`) | `G.enter`, `G.pop`, `G.countUp` (util.js) |
| `auto-animate.js` | github.com/formkit/auto-animate | 0.10.2 | MIT (`auto-animate.LICENSE`) | Trò xếp câu (lesson.js). Bọc lại thành `window.autoAnimate` |
| Biến CSS `--ease-*`, `--shadow-*` | github.com/argyleink/open-props | 1.7.23 | MIT | `:root` trong css/game.css |
| `../assets/ic3_*.webp` | github.com/microsoft/fluentui-emoji (bộ 3D, thu về 128 px) | | MIT (`fluentui-emoji.LICENSE`) | Icon thay emoji: thẻ mục tiêu, bảng Hôm nay, Sảnh (`G.ic3`) |
| `../data/kid_en.js` (G.KID_PICS) | github.com/microsoft/fluentui-emoji (bộ Flat, qua npm @iconify-json/fluent-emoji-flat), 130 hình SVG | | MIT (`fluentui-emoji.LICENSE`) | Thẻ hình Góc của Bé (kid.js), dựng bằng tools/build-kid.mjs |
| `fonts/be-vietnam-pro-*.woff2` | github.com/bettergui/BeVietnamPro (qua npm @fontsource/be-vietnam-pro 5.3.0, bộ chữ latin + vietnamese, độ đậm 400/600/700/800) | 5.3.0 | SIL OFL 1.1 (`fonts/BeVietnamPro-OFL.txt`) | Chữ giao diện của game, dấu tiếng Việt chuẩn, đồng bộ iPad / iPhone / máy tính |
| Dữ liệu nét chữ Hán `../../data/strokes/*.json` | github.com/chanind/hanzi-writer-data (từ Make Me a Hanzi) | 2.0.1 | Arphic Public License | Viết chữ Hán từng nét (`js/write.js`, `js/pen.js`): hoạt hình thứ tự nét, chấm từng nét |
| Pinyin, âm Hán Việt `../../data/hanviet.json` | Unicode Unihan Database | | Unicode License | Pinyin từng chữ để chấm nói tiếng Trung, Hán Việt ở màn viết chữ (`js/zh.js`) |

`js/pen.js` không phải thư viện ngoài: dựng từ bộ bút của app ATLAS gốc (`js/pen`) bằng `node tools/build-pen.mjs`.

Hoạt ảnh pháo giấy: xem `../anim/CREDITS.md`.
