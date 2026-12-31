/* Tải hình trong assets/. Thiếu file thì vẽ ô màu có ghi tên file, nên anh chỉ cần bỏ đúng tên file vào assets/
   là game tự dùng, không phải sửa code. Danh sách tên file trùng với ASSET_ORDERS.md (sw.js cũng đọc danh sách này). */
var G = window.G || (window.G = {});

G.TOWNIE_SETS = ['linda', 'walter', 'sofia', 'marco', 'amy', 'david', 'helen', 'kenji'];
G.ASSET_LIST = [
  'player_han_down.png', 'player_han_up.png', 'player_han_left.png',
  'player_han_down_w1.png', 'player_han_down_w2.png', 'player_han_up_w1.png', 'player_han_up_w2.png', 'player_han_left_w1.png', 'player_han_left_w2.png',
  'player_minh_down.png', 'player_minh_up.png', 'player_minh_left.png', 'kai_follow.png', 'kai_up.png', 'kai_left.png',
  'card_city_en.webp', 'card_city_zh.webp', 'card_city_ja.webp', 'card_city_ko.webp', 'card_city_fr.webp', 'lobby_hero.webp', 'lobby_title.png', 'app_logo.png', 'paper_tile.webp',
  'map_home_en_p.png', 'map_street_en.png',
  /* kiểu mô hình giấy: Khu phố Maple, Trung tâm, Phố mua sắm */
  'pc_airport.png', 'pc_school.png', 'pc_hospital.png', 'pc_market.png', 'pc_cafe.png', 'pc_fountain.png', 'pc_kiosk.png',
  'pc_canteen.png', 'pc_post.png', 'pc_bank.png', 'pc_pharmacy.png', 'pc_barber.png', 'pc_super.png',
  'pc_home.png', 'pc_busstop.png', 'pc_bus_sign.png', 'pc_gym.png', 'pc_cart.png', 'pc_tree_orange.png', 'pc_tree_green.png', 'pc_tree_pine.png', 'pc_tree_birch.png', 'pc_tree_maple.png', 'pc_tree_small.png',
  'pc_bush_orange.png', 'pc_bush_white.png', 'pc_rock.png', 'pc_rock_moss.png', 'pc_fence.png', 'pc_signpost.png', 'pc_bench.png', 'pc_mailbox.png', 'pc_lamp.png', 'pc_mushroom.png', 'pc_flowerbox.png', 'pc_bin.png',
  'npc_driver.png', 'vehicle_bus.png', 'ride_bg_bus.png',
  'map_en.png',
  'map_zh.png', 'building_zh_school.png', 'building_zh_teahouse.png', 'building_zh_market.png', 'building_zh_hospital.png', 'building_zh_airport.png',
  'h_zh.webp', 'h_hall.webp', 'h_class.webp', 'interior_en_hall.png', 'classroom_en_v2.webp', 'chair_wood_back.png', 'chair_green_back.png', 'interior_en_cafe.png', 'interior_en_market.png', 'interior_en_hospital.png', 'interior_en_airport.png',
  'interior_zh_hall.png', 'classroom_zh.png', 'interior_zh_teahouse.png', 'interior_zh_market.png', 'interior_zh_hospital.png', 'interior_zh_airport.png',
  'npc_emma.png', 'npc_tom.png', 'npc_lily.png', 'npc_sam.png', 'npc_principal_li.png', 'npc_wang.png', 'npc_li.png', 'npc_zhang.png', 'npc_chen.png',
  'npc_emma_talk.png', 'npc_wang_talk.png', 'npc_principal_li_talk.png',
  'player_han_happy.png', 'player_han_wow.png', 'player_han_think.png', 'player_minh_happy.png', 'player_minh_wow.png', 'player_minh_think.png',
  'npc_leo.png', 'npc_xiaolin.png', 'npc_rosa.png', 'npc_wangdama.png', 'npc_grace.png', 'npc_zhou.png', 'npc_anna.png', 'npc_sun.png',
  'door_locked.png', 'door_open.png', 'door_lock.png', 'npc_tom_talk.png', 'npc_lily_talk.png', 'npc_sam_talk.png', 'plane.png', 'prop_oak.png', 'prop_palm.png', 'prop_lamp.png', 'prop_bench.png', 'prop_car.png', 'prop_mailbox.png', 'prop_flowers.png', 'prop_drone.png', 'logo_icon.png', 'flight_bg.png', 'npc_zhou_talk.png', 'npc_grace_talk.png', 'npc_li_talk.png', 'npc_zhang_talk.png', 'npc_chen_talk.png', 'diploma_en.png', 'diploma_zh.webp',
  /* ảnh ChatGPT: người trong đời sống, toà nhà và nội thất các tiệm */
  'npc_mom.png', 'npc_mom_talk.png', 'npc_mia.png', 'npc_mia_talk.png', 'npc_ben.png', 'npc_ben_talk.png', 'npc_carlos.png', 'npc_carlos_talk.png', 'npc_dan.png', 'npc_dan_talk.png',
  'npc_owen.png', 'npc_owen_talk.png', 'npc_jake.png', 'npc_jake_talk.png', 'npc_ivy.png', 'npc_ivy_talk.png', 'npc_grant.png', 'npc_grant_talk.png',
  'npc_kim.png', 'npc_kim_talk.png', 'npc_max.png', 'npc_max_talk.png', 'npc_pat.png', 'npc_pat_talk.png', 'npc_nora.png', 'npc_nora_talk.png',
  'npc_zoe.png', 'npc_zoe_talk.png', 'npc_lee.png', 'npc_lee_talk.png', 'npc_ray.png', 'npc_ray_talk.png', 'npc_tony.png', 'npc_tony_talk.png', 'interior_en_bank.png',
 
  'interior_en_barber.png', 'interior_en_post.png', 'interior_en_pharmacy.png', 'interior_en_gym.png', 'interior_en_super.png',
  'souvenir_tea.png', 'souvenir_coffee.png', 'souvenir_apples.png', 'souvenir_ticket.png', 'souvenir_medkit.png',
  /* người đi đường: mỗi người 3 hướng (nhìn ngang phải = lật hình nhìn ngang trái) */
  'person_linda_down.png', 'person_linda_up.png', 'person_linda_left.png', 'person_walter_down.png', 'person_walter_up.png', 'person_walter_left.png',
  'person_sofia_down.png', 'person_sofia_up.png', 'person_sofia_left.png', 'person_marco_down.png', 'person_marco_up.png', 'person_marco_left.png',
  'person_amy_down.png', 'person_amy_up.png', 'person_amy_left.png', 'person_david_down.png', 'person_david_up.png', 'person_david_left.png',
  'person_helen_down.png', 'person_helen_up.png', 'person_helen_left.png', 'person_kenji_down.png', 'person_kenji_up.png', 'person_kenji_left.png',
  /* lớp hình nhân vật ghép (người đi đường, mẹ, hàng xóm…): lưu sẵn để không mất hình khi mạng chập chờn */
  'body_hoodie_down.png', 'body_hoodie_left.png', 'body_hoodie_up.png', 'body_jacket_down.png', 'body_jacket_left.png', 'body_jacket_up.png',
  'body_sport_down.png', 'body_sport_left.png', 'body_sport_up.png', 'body_sweater_down.png', 'body_sweater_left.png', 'body_sweater_up.png',
  'body_tech_down.png', 'body_tech_left.png', 'body_tech_up.png', 'body_uniform_down.png', 'body_uniform_left.png', 'body_uniform_up.png',
  'face_calm_down.png', 'face_calm_left.png', 'face_cool_down.png', 'face_cool_left.png', 'face_gentle_down.png', 'face_gentle_left.png',
  'face_smile_down.png', 'face_smile_left.png', 'face_sparkle_down.png', 'face_sparkle_left.png', 'face_wink_down.png', 'face_wink_left.png',
  'hair_bowl_down.png', 'hair_bowl_left.png', 'hair_bowl_up.png', 'hair_bun_down.png', 'hair_bun_left.png', 'hair_bun_up.png',
  'hair_curly_down.png', 'hair_curly_left.png', 'hair_curly_up.png', 'hair_long_down.png', 'hair_long_left.png', 'hair_long_up.png',
  'hair_messy_down.png', 'hair_messy_left.png', 'hair_messy_up.png', 'hair_ponytail_down.png', 'hair_ponytail_left.png', 'hair_ponytail_up.png',
  'hair_sidepart_down.png', 'hair_sidepart_left.png', 'hair_sidepart_up.png', 'hair_spiky_down.png', 'hair_spiky_left.png', 'hair_spiky_up.png',
  'rank_1.webp', 'rank_2.webp', 'rank_3.webp', 'rank_4.webp', 'rank_5.webp', 'rank_6.webp', 'rank_7.webp', 'rank_8.webp', 'rank_9.webp',
  'badge_1.webp', 'badge_2.webp', 'badge_3.webp', 'badge_4.webp', 'badge_5.webp', 'badge_6.webp', 'badge_7.webp', 'badge_8.webp', 'badge_9.webp', 'badge_10.webp', 'badge_11.webp', 'badge_12.webp',
  'ic_mic.png', 'ic_mic_ok.png', 'ic_speak.png', 'ic_lips.png',
  'video_intro.mp4', 'video_flight.mp4', 'video_grad_en.mp4', 'video_grad_zh.mp4'
];

(function () {
  var cache = {};
  var COLORS = { player: '#c8553d', kai: '#4fb7a8', npc: '#2f7a63', building: '#8bbac0', map: '#cfe3c8', interior: '#efe4d2', classroom: '#efe4d2', card: '#1b2140', lobby: '#1b2140', door: '#a0784f' };

  function colorOf(name) {
    var p = name.split('_')[0];
    return COLORS[p] || '#c9c2b4';
  }

  /* địa chỉ hình kèm mã phiên bản (data/asset_rev.js): hình thay nội dung thì địa chỉ đổi, máy không dùng bản cũ */
  // Lucide 0.468.0, paths adapted for ConnectLife. See vendor/lucide.LICENSE.
  var outlines = {
    alarm: '<circle cx="12" cy="13" r="8" /> <path d="M12 9v4l2 2" /> <path d="M5 3 2 6" /> <path d="m22 6-3-3" /> <path d="M6.38 18.7 4 21" /> <path d="M17.64 18.67 20 21" />',
    apple: '<path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z" /> <path d="M10 2c1 .5 2 2 2 5" />',
    bags: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" /> <path d="M3 6h18" /> <path d="M16 10a4 4 0 0 1-8 0" />',
    bank: '<line x1="3" x2="21" y1="22" y2="22" /> <line x1="6" x2="6" y1="18" y2="11" /> <line x1="10" x2="10" y1="18" y2="11" /> <line x1="14" x2="14" y1="18" y2="11" /> <line x1="18" x2="18" y1="18" y2="11" /> <polygon points="12 2 20 7 4 7" />',
    bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0" /> <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />',
    bike: '<circle cx="18.5" cy="17.5" r="3.5" /> <circle cx="5.5" cy="17.5" r="3.5" /> <circle cx="15" cy="5" r="1" /> <path d="M12 17.5V14l-3-3 4-3 2 3h2" />',
    book: '<path d="M12 7v14" /> <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />',
    books: '<path d="m16 6 4 14" /> <path d="M12 6v14" /> <path d="M8 8v12" /> <path d="M4 4v16" />',
    brain: '<path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" /> <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" /> <path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4" /> <path d="M17.599 6.5a3 3 0 0 0 .399-1.375" /> <path d="M6.003 5.125A3 3 0 0 0 6.401 6.5" /> <path d="M3.477 10.896a4 4 0 0 1 .585-.396" /> <path d="M19.938 10.5a4 4 0 0 1 .585.396" /> <path d="M6 18a4 4 0 0 1-1.967-.516" /> <path d="M19.967 17.484A4 4 0 0 1 18 18" />',
    brick: '<rect width="18" height="18" x="3" y="3" rx="2" /> <path d="M12 9v6" /> <path d="M16 15v6" /> <path d="M16 3v6" /> <path d="M3 15h18" /> <path d="M3 9h18" /> <path d="M8 15v6" /> <path d="M8 3v6" />',
    briefcase: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /> <rect width="20" height="14" x="2" y="6" rx="2" />',
    bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" /> <path d="M9 18h6" /> <path d="M10 22h4" />',
    bus: '<path d="M8 6v6" /> <path d="M15 6v6" /> <path d="M2 12h19.6" /> <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3" /> <circle cx="7" cy="18" r="2" /> <path d="M9 18h5" /> <circle cx="16" cy="18" r="2" />',
    calendar: '<path d="M8 2v4" /> <path d="M16 2v4" /> <rect width="18" height="18" x="3" y="4" rx="2" /> <path d="M3 10h18" />',
    card: '<rect width="20" height="14" x="2" y="5" rx="2" /> <line x1="2" x2="22" y1="10" y2="10" />',
    cart: '<circle cx="8" cy="21" r="1" /> <circle cx="19" cy="21" r="1" /> <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />',
    chart: '<line x1="12" x2="12" y1="20" y2="10" /> <line x1="18" x2="18" y1="20" y2="4" /> <line x1="6" x2="6" y1="20" y2="16" />',
    chart_down: '<polyline points="22 17 13.5 8.5 8.5 13.5 2 7" /> <polyline points="16 17 22 17 22 11" />',
    chart_up: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /> <polyline points="16 7 22 7 22 13" />',
    check: '<circle cx="12" cy="12" r="10" /> <path d="m9 12 2 2 4-4" />',
    child: '<path d="M9 12h.01" /> <path d="M15 12h.01" /> <path d="M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5" /> <path d="M19 6.3a9 9 0 0 1 1.8 3.9 2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1" />',
    clipboard: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1" /> <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />',
    cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />',
    coffee: '<path d="M10 2v2" /> <path d="M14 2v2" /> <path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1" /> <path d="M6 2v2" />',
    compass: '<path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z" /> <circle cx="12" cy="12" r="10" />',
    construction: '<rect x="2" y="6" width="20" height="8" rx="1" /> <path d="M17 14v7" /> <path d="M7 14v7" /> <path d="M17 3v3" /> <path d="M7 3v3" /> <path d="M10 14 2.3 6.3" /> <path d="m14 6 7.7 7.7" /> <path d="m8 6 8 8" />',
    door: '<path d="M13 4h3a2 2 0 0 1 2 2v14" /> <path d="M2 20h3" /> <path d="M13 20h9" /> <path d="M10 12v.01" /> <path d="M13 4.562v16.157a1 1 0 0 1-1.242.97L5 20V5.562a2 2 0 0 1 1.515-1.94l4-1A2 2 0 0 1 13 4.561Z" />',
    elevator: '<path d="m21 16-4 4-4-4" /> <path d="M17 20V4" /> <path d="m3 8 4-4 4 4" /> <path d="M7 4v16" />',
    fire: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1" /> <path d="M12 8v13" /> <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" /> <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />',
    globe: '<path d="M21.54 15H17a2 2 0 0 0-2 2v4.54" /> <path d="M7 3.34V5a3 3 0 0 0 3 3a2 2 0 0 1 2 2c0 1.1.9 2 2 2a2 2 0 0 0 2-2c0-1.1.9-2 2-2h3.17" /> <path d="M11 21.95V18a2 2 0 0 0-2-2a2 2 0 0 1-2-2v-1a2 2 0 0 0-2-2H2.05" /> <circle cx="12" cy="12" r="10" />',
    grad: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" /> <path d="M22 10v6" /> <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />',
    headphone: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />',
    hospital: '<path d="M12 6v4" /> <path d="M14 14h-4" /> <path d="M14 18h-4" /> <path d="M14 8h-4" /> <path d="M18 12h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2" /> <path d="M18 22V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v18" />',
    house: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /> <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />',
    ice: '<line x1="2" x2="22" y1="12" y2="12" /> <line x1="12" x2="12" y1="2" y2="22" /> <path d="m20 16-4-4 4-4" /> <path d="m4 8 4 4-4 4" /> <path d="m16 4-4 4-4-4" /> <path d="m8 20 4-4 4 4" />',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2" /> <path d="M7 11V7a5 5 0 0 1 10 0v4" />',
    magnifier: '<circle cx="11" cy="11" r="8" /> <path d="m21 21-4.3-4.3" />',
    map: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z" /> <path d="M15 5.764v15" /> <path d="M9 3.236v15" />',
    medal: '<path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15" /> <path d="M11 12 5.12 2.2" /> <path d="m13 12 5.88-9.8" /> <path d="M8 7h8" /> <circle cx="12" cy="17" r="5" /> <path d="M12 18v-2h-.5" />',
    memo: '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4" /> <path d="M2 6h4" /> <path d="M2 10h4" /> <path d="M2 14h4" /> <path d="M2 18h4" /> <path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z" />',
    mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" /> <path d="M19 10v2a7 7 0 0 1-14 0v-2" /> <line x1="12" x2="12" y1="19" y2="22" />',
    minibus: '<path d="M4 6 2 7" /> <path d="M10 6h4" /> <path d="m22 7-2-1" /> <rect width="16" height="16" x="4" y="3" rx="2" /> <path d="M4 11h16" /> <path d="M8 15h.01" /> <path d="M16 15h.01" /> <path d="M6 19v2" /> <path d="M18 21v-2" />',
    money: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" /> <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />',
    news: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" /> <path d="M18 14h-8" /> <path d="M15 18h-5" /> <path d="M10 6h8v4h-8V6Z" />',
    numbers: '<path d="M10 12h11" /> <path d="M10 18h11" /> <path d="M10 6h11" /> <path d="M4 10h2" /> <path d="M4 6h1v4" /> <path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" />',
    office: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" /> <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" /> <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" /> <path d="M10 6h4" /> <path d="M10 10h4" /> <path d="M10 14h4" /> <path d="M10 18h4" />',
    pause: '<rect x="14" y="4" width="4" height="16" rx="1" /> <rect x="6" y="4" width="4" height="16" rx="1" />',
    pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /> <path d="m15 5 4 4" />',
    people: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /> <circle cx="9" cy="7" r="4" /> <path d="M22 21v-2a4 4 0 0 0-3-3.87" /> <path d="M16 3.13a4 4 0 0 1 0 7.75" />',
    piano: '<path d="M18.5 8c-1.4 0-2.6-.8-3.2-2A6.87 6.87 0 0 0 2 9v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-8.5C22 9.6 20.4 8 18.5 8" /> <path d="M2 14h20" /> <path d="M6 14v4" /> <path d="M10 14v4" /> <path d="M14 14v4" /> <path d="M18 14v4" />',
    pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" /> <circle cx="12" cy="10" r="3" />',
    plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />',
    play: '<polygon points="6 3 20 12 6 21 6 3" />',
    question: '<circle cx="12" cy="12" r="10" /> <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /> <path d="M12 17h.01" />',
    rain: '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" /> <path d="M16 14v6" /> <path d="M8 14v6" /> <path d="M12 16v6" />',
    record: '<circle cx="12" cy="12" r="10" /> <circle cx="12" cy="12" r="1" />',
    repeat: '<path d="m17 2 4 4-4 4" /> <path d="M3 11v-1a4 4 0 0 1 4-4h14" /> <path d="m7 22-4-4 4-4" /> <path d="M21 13v1a4 4 0 0 1-4 4H3" />',
    robot: '<path d="M12 8V4H8" /> <rect width="16" height="12" x="4" y="8" rx="2" /> <path d="M2 14h2" /> <path d="M20 14h2" /> <path d="M15 13v2" /> <path d="M9 13v2" />',
    rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" /> <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" /> <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" /> <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />',
    school: '<circle cx="12" cy="10" r="1" /> <path d="M22 20V8h-4l-6-4-6 4H2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2" /> <path d="M6 17v.01" /> <path d="M6 13v.01" /> <path d="M18 17v.01" /> <path d="M18 13v.01" /> <path d="M14 22v-5a2 2 0 0 0-2-2a2 2 0 0 0-2 2v5" />',
    seedling: '<path d="M7 20h10" /> <path d="M10 20c5.5-2.5.8-6.4 3-10" /> <path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" /> <path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" />',
    share: '<circle cx="18" cy="5" r="3" /> <circle cx="6" cy="12" r="3" /> <circle cx="18" cy="19" r="3" /> <line x1="8.59" x2="15.42" y1="13.51" y2="17.49" /> <line x1="15.41" x2="8.59" y1="6.51" y2="10.49" />',
    ship: '<path d="M12 10.189V14" /> <path d="M12 2v3" /> <path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6" /> <path d="M19.38 20A11.6 11.6 0 0 0 21 14l-8.188-3.639a2 2 0 0 0-1.624 0L3 14a11.6 11.6 0 0 0 2.81 7.76" /> <path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />',
    snowflake: '<line x1="2" x2="22" y1="12" y2="12" /> <line x1="12" x2="12" y1="2" y2="22" /> <path d="m20 16-4-4 4-4" /> <path d="m4 8 4 4-4 4" /> <path d="m16 4-4 4-4-4" /> <path d="m8 20 4-4 4 4" />',
    sos: '<circle cx="12" cy="12" r="10" /> <path d="m4.93 4.93 4.24 4.24" /> <path d="m14.83 9.17 4.24-4.24" /> <path d="m14.83 14.83 4.24 4.24" /> <path d="m9.17 14.83-4.24 4.24" /> <circle cx="12" cy="12" r="4" />',
    sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" /> <path d="M20 3v4" /> <path d="M22 5h-4" /> <path d="M4 17v2" /> <path d="M5 18H3" />',
    speak: '<path d="M8.8 20v-4.1l1.9.2a2.3 2.3 0 0 0 2.164-2.1V8.3A5.37 5.37 0 0 0 2 8.25c0 2.8.656 3.054 1 4.55a5.77 5.77 0 0 1 .029 2.758L2 20" /> <path d="M19.8 17.8a7.5 7.5 0 0 0 .003-10.603" /> <path d="M17 15a3.5 3.5 0 0 0-.025-4.975" />',
    speaker: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" /> <path d="M16 9a5 5 0 0 1 0 6" /> <path d="M19.364 18.364a9 9 0 0 0 0-12.728" />',
    star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />',
    stopwatch: '<line x1="10" x2="14" y1="2" y2="2" /> <line x1="12" x2="15" y1="14" y2="11" /> <circle cx="12" cy="14" r="8" />',
    store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" /> <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /> <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" /> <path d="M2 7h20" /> <path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7" />',
    sun: '<circle cx="12" cy="12" r="4" /> <path d="M12 2v2" /> <path d="M12 20v2" /> <path d="m4.93 4.93 1.41 1.41" /> <path d="m17.66 17.66 1.41 1.41" /> <path d="M2 12h2" /> <path d="M20 12h2" /> <path d="m6.34 17.66-1.41 1.41" /> <path d="m19.07 4.93-1.41 1.41" />',
    talk: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />',
    target: '<circle cx="12" cy="12" r="10" /> <circle cx="12" cy="12" r="6" /> <circle cx="12" cy="12" r="2" />',
    tea: '<path d="m6 8 1.75 12.28a2 2 0 0 0 2 1.72h4.54a2 2 0 0 0 2-1.72L18 8" /> <path d="M5 8h14" /> <path d="M7 15a6.47 6.47 0 0 1 5 0 6.47 6.47 0 0 0 5 0" /> <path d="m12 8 1-6h2" />',
    thought: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /> <path d="M8 12h.01" /> <path d="M12 12h.01" /> <path d="M16 12h.01" />',
    ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" /> <path d="M13 5v2" /> <path d="M13 17v2" /> <path d="M13 11v2" />',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /> <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /> <path d="M4 22h16" /> <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" /> <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" /> <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />',
    turtle: '<path d="m12 10 2 4v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3a8 8 0 1 0-16 0v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3l2-4h4Z" /> <path d="M4.82 7.9 8 10" /> <path d="M15.18 7.9 12 10" /> <path d="M16.93 10H20a2 2 0 0 1 0 4H2" />',
    unlock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2" /> <path d="M7 11V7a5 5 0 0 1 9.9-1" />',
    wave: '<path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2" /> <path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" /> <path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" /> <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />',
    work: '<path d="M12 12h.01" /> <path d="M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" /> <path d="M22 13a18.15 18.15 0 0 1-20 0" /> <rect width="20" height="14" x="2" y="6" rx="2" />'
  };
  var iconCache = {};
  function symbolUrl(name, map) {
    var id = (map ? 'map-' : 'ui-') + name;
    if (iconCache[id]) return iconCache[id];
    var warm = /^(fire|gift|star|trophy|medal|sun|pin|target|bulb|alarm|sparkles)$/.test(name);
    var ink = warm ? '#ffb57b' : /^(ice|rain|cloud|snowflake)$/.test(name) ? '#9ecfff' : '#96ded2';
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="' + ink + '" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">';
    if (map) svg += '<circle cx="12" cy="12" r="11.6" stroke="none" fill="#132437"/><g transform="translate(3.6 3.6) scale(.7)" stroke-width="2.4">';
    svg += (outlines[name] || outlines.question) + (map ? '</g>' : '') + '</svg>';
    iconCache[id] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    return iconCache[id];
  }
  G.assetUrl = function (name) {
    var voiceIcon = {'ic_mic.png':'mic','ic_speak.png':'speak','ic_mic_ok.png':'check','ic_lips.png':'talk'}[name];
    if(voiceIcon)return symbolUrl(voiceIcon,false);
    var icon = /^ic3_([a-z_]+)\.webp$/.exec(name);
    if (icon) return symbolUrl(icon[1], true);
    var v = G.ASSET_REV && G.ASSET_REV[name];
    return 'assets/' + name + (v ? '?v=' + v : '');
  };

  /* Trả về đối tượng { img, ok, name }. ok = false khi file chưa có (vẽ ô màu thay thế). */
  G.ic3 = function (name, cls) {
    return G.el('img.ic3' + (cls ? '.' + cls : ''), { src: symbolUrl(name, false), alt: '', draggable: 'false' });
  };
  G.bigIc = function (name, title) { return [G.ic3(name), G.el('b', title)]; };
  G.asset = function (name) {
    if (cache[name]) return cache[name];
    var a = { name: name, ok: false, img: new Image(), tried: false };
    a.img.onload = function () { a.ok = true; };
    // lỗi tải (mạng chập chờn): thử lại tối đa 4 lần, mỗi lần chờ lâu hơn
    a.img.onerror = function () {
      a.ok = false; a.tried = true; a.fail = (a.fail || 0) + 1;
      if (a.fail <= 4) setTimeout(function () { var u = G.assetUrl(name); a.img.src = u + (u.indexOf('?') < 0 ? '?' : '&') + 'r=' + a.fail; }, 1500 * a.fail);
    };
    a.img.src = G.assetUrl(name);
    cache[name] = a;
    return a;
  };

  /* Vẽ hình (hoặc ô màu + tên file) vào canvas. x, y là góc trên trái. */
  G.drawAsset = function (ctx, name, x, y, w, h, flip) {
    var a = G.asset(name);
    if (a.ok) {
      if (flip) {
        ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(a.img, 0, 0, w, h); ctx.restore();
      } else ctx.drawImage(a.img, x, y, w, h);
      return true;
    }
    // ảnh nhân vật / đồ vật chưa tải xong: không vẽ ô xám có tên file
    if (!/^(body|hair|face|npc|player|person|kai|prop|pc|souvenir|rank|badge|ic)_/.test(name)) G.drawPlaceholder(ctx, name, x, y, w, h);
    return false;
  };

  G.drawPlaceholder = function (ctx, name, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = colorOf(name);
    ctx.globalAlpha = 0.92;
    roundRect(ctx, x, y, w, h, Math.min(16, w / 6));
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(27,33,64,.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    roundRect(ctx, x + 2, y + 2, w - 4, h - 4, Math.min(14, w / 6));
    ctx.stroke();
    ctx.setLineDash([]);
    var fs = Math.max(10, Math.min(18, w / 9));
    ctx.font = '600 ' + fs + 'px -apple-system, system-ui, sans-serif';
    ctx.fillStyle = '#1b2140';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var label = name.replace('.png', '').replace('.mp4', '');
    wrapText(ctx, label, x + w / 2, y + h / 2, w - 10, fs * 1.2);
    ctx.restore();
  };

  /* Ảnh trong giao diện HTML (thẻ thành phố, ảnh đầu trang): thiếu thì hiện ô màu có tên file */
  /* fallback: tên file dùng thay khi file chính chưa có */
  var LOADING_BG = 'rgba(120,90,50,.07)';
  G.imgEl = function (name, cls, fallback) {
    // hình không có trong danh sách hình (data/asset_rev.js) mà có hình dự phòng: dùng luôn hình dự phòng, khỏi gọi tệp không tồn tại
    if (fallback && G.ASSET_REV && !G.ASSET_REV[name] && G.ASSET_REV[fallback]) { name = fallback; fallback = null; }
    var wrap = G.el('div.asset ' + (cls || ''));
    // hình đã đặt mà chưa về (không có trong danh sách hình, cả hình dự phòng): nền giấy nhạt, không gọi tệp chưa có
    if (G.ASSET_REV && !G.ASSET_REV[name] && !(fallback && G.ASSET_REV[fallback])) { wrap.style.background = LOADING_BG; return wrap; }
    var img = new Image();
    img.alt = '';
    img.onload = function () { wrap.innerHTML = ''; wrap.style.background = ''; wrap.appendChild(img); wrap.className = 'asset ok ' + (cls || ''); };
    var tries = 0;
    img.onerror = function () {
      // hình lỗi (thường do bản lưu trong máy bị hỏng khi mạng chập chờn): xoá bản lưu đó rồi tải lại từ mạng, tối đa 2 lần
      if (tries < 2) {
        tries++; var u = G.assetUrl(name), again = function () { img.src = u + (u.indexOf('?') < 0 ? '?' : '&') + 'r=' + tries + Date.now() % 1e6; };
        if (window.caches && caches.keys) caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.open(k).then(function (c) { return c['delete'](u, { ignoreSearch: false }); }); })); }).then(again, again);
        else setTimeout(again, 600 * tries);
        return;
      }
      if (fallback) { var f = fallback; fallback = null; name = f; tries = 2; img.src = G.assetUrl(f); return; }
      wrap.innerHTML = ''; wrap.style.background = LOADING_BG; };
    img.src = G.assetUrl(name);
    // đang tải: nền giấy nhạt, không hiện tên tệp
    wrap.style.background = LOADING_BG;
    return wrap;
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  G.roundRect = roundRect;

  function wrapText(ctx, text, cx, cy, maxW, lh) {
    var words = text.split('_');
    var lines = [];
    var line = '';
    for (var i = 0; i < words.length; i++) {
      var t = line ? line + '_' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && line) { lines.push(line + '_'); line = words[i]; } else line = t;
    }
    lines.push(line);
    var y0 = cy - ((lines.length - 1) * lh) / 2;
    for (var j = 0; j < lines.length; j++) ctx.fillText(lines[j], cx, y0 + j * lh);
  }
})();
