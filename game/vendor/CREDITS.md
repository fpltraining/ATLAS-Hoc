# Thư viện và hình làm sẵn dùng trong game

Anh Han duyệt dùng ngày 21/11/2026 (sau khi xem "Phòng thử ConnectLife"). Giấy phép đầy đủ nằm cạnh từng tệp.

| Tệp | Nguồn | Phiên bản | Giấy phép | Dùng ở đâu |
|---|---|---|---|---|
| `three.min.js` | github.com/mrdoob/three.js | | MIT (`three.LICENSE`) | Bản đồ 3D |
| `GLTFLoader.min.js` | github.com/mrdoob/three.js (examples/js/loaders/GLTFLoader.js, thu gọn bằng terser) | r128 | MIT (`three.LICENSE`) | Đọc mô hình 3D `.glb` cho Thành phố 3D thật (real3d.js), nạp khi bật |
| `../assets3d/{c,m,r,s,u,w}/**` (nhà, nhà cao tầng, đường, cây, đèn, đèn giao thông, biển, xe) | Kenney: City Kit Suburban, City Kit Commercial, City Kit Roads, Car Kit, Animated Characters Protagonists (kenney.nl, tải qua opengameart.org) | | CC0 (`../assets3d/LICENSE-kenney.txt`); bảng màu đã chỉnh sang tông giấy kem (`tools/art/grade3d.py`, bản gốc `colormap-kenney.png`) | Thành phố 3D thật, bản thử các khu Brightford (real3d.js); phố 3D hẳn kiểu Mỹ ở Phố mua sắm (`u/`, `w/`, bảng màu "city" + `glow.png` cửa sổ sáng đèn ban đêm); cả 5 khu Brightford có phố nhà quanh (thêm 17 kiểu nhà ngoại ô `s/building-type-*`); nhà được nướng bóng góc (AO) vào màu đỉnh bằng Blender (`tools/art/bake-ao.py`) |
| `../assets3d/g/*.jpg` (asphalt, paving, grass, dirt, planks) | Poly Haven: asphalt_02, concrete_pavement, leafy_grass, gravelly_sand, weathered_brown_planks (polyhaven.com), thu về 512 px | | CC0 | Mặt đất các khu Brightford dựng 3D hẳn (nhựa đường, vỉa hè, cỏ, đất, cầu gỗ), trộn theo ảnh chỉ số `g/<khu>.png` sinh từ tờ bản đồ bằng `tools/art/splat.py` |
| `../assets3d/g/wall.jpg` | Poly Haven: grey_plaster_02 (polyhaven.com), chuyển ảnh xám 512 px | | CC0 | Vữa tường loang nhẹ trên nhà 3D (chiếu ba phía theo toạ độ, `aoEmissive` trong real3d.js) |
| `../assets3d/sky/*.jpg` (day, sunset, night, overcast) | Poly Haven HDRI bản Tonemapped JPG: kloofendal_48d_partly_cloudy_puresky, qwantani_sunset_puresky, qwantani_night_puresky, kloofendal_overcast_puresky; cắt nửa trên, thu về 2048 px | | CC0 | Trời vòm của phố 3D (`buildDome` trong world3d.js), trộn theo giờ và thời tiết |
| `../assets3d/bird/raven.glb` | OpenGameArt "Raven" (opengameart.org/node/45471), .blend chuyển sang GLB có động tác bay bằng `tools/art/bird2glb.py` (Blender 5) | | CC0 | Đàn chim trên trời phố 3D (`G.R3.bird`, `buildBirds` trong world3d.js) |
| `three-vrm.min.js` | github.com/pixiv/three-vrm (npm @pixiv/three-vrm) | 0.6.5 | MIT (`three-vrm.LICENSE`) | Đọc nhân vật VRoid `.vrm` (chất liệu MToon, tóc váy đung đưa), nạp khi bật Thành phố 3D thật |
| `../assets3d/vrm/a.vrm`, `b.vrm`, `c.vrm` | VRoid Project (pixiv): AvatarSample A, B, C, qua npm @v-idol/vidol-agent-sample-a/b/c; thu nhẹ bằng `tools/art/vrm-slim.py` | | Giấy phép VRoid ghi trong tệp: ai cũng dùng được, được dùng thương mại, được sửa, được phân phối lại, không bắt ghi tên | Người 3D (mình, người dân, người đi đường) ở Thành phố 3D thật; mỗi người nhuộm lại màu áo, quần, tóc khi chạy |
| `../assets/luna_*.png`, `yu_*.png` | Chụp từ VRoid AvatarSample A (màu áo, tóc nhuộm lại) bằng `tools/art/render-guide.mjs` | | Giấy phép VRoid như trên | Cô Luna (Brightford) và cô Tiểu Vũ (Trường Lạc trấn), người hướng dẫn thay robot Kai và rồng Tiểu Long: khung lời, chân dung trong bảng học, bản tranh giấy |
| `../assets3d/vrm/anim.json` | Quaternius: Universal Animation Library 1 và 2 (opengameart.org) | | CC0 | Động tác của người VRoid (đứng, đi, chạy, nói chuyện, vẫy tay, gọi điện, khoanh tay, cầm lái), chuyển sang xương VRM bằng `tools/build-vrm-anim.mjs` |
| `../assets3d/b/bicycle.glb` | Clint Bellanger: "Bicycle" (opengameart.org/content/bicycle), chuyển .blend sang .glb bằng Blender | | CC-BY 3.0, ghi tên tác giả Clint Bellanger | Xe đạp ở Thành phố 3D thật (nút Đạp xe) |
| `../assets/ic3_bike.webp` | github.com/microsoft/fluentui-emoji (Bicycle 3D) | | MIT | Nút Đạp xe |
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
