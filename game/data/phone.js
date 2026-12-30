/* Điện thoại trong túi (anh Han 30/12/2026: "như mình sống ngoài thôi"): danh bạ gọi điện và hộp thư.
   Cuộc gọi cùng khuôn hội thoại G.LIFE (người kia nói, mình chọn câu đáp rồi nói thành tiếng, chấm micro, +XP, tính nhiệm vụ Nói),
   chỉ nạp vào G.LIFE lúc đang gọi (js/phone.js) nên không thành một nơi trên bản đồ.
   Thư: luyện đọc hiểu theo trình độ; mở dần theo số buổi đã qua (`need`), mỗi thư một câu hỏi hiểu ý (+5 XP lần đầu). */
var G = window.G || (window.G = {});

G.PHONE = {
  contacts: {
    en: [
      { id: 'mom', call: 'en-phone-mom', name: 'Mom', vi: 'Mẹ' },
      { id: 'mia', call: 'en-phone-mia', name: 'Mia', vi: 'Bạn Mia (xe bánh Sunny)' }
    ],
    zh: [
      { id: 'mama', call: 'zh-phone-mama', name: '妈妈', vi: 'Mẹ' }
    ]
  },
  calls: {
    'en-phone-mom': {
      lang: 'en', title: 'Gọi cho mẹ', npc: 'mom', phone: 1,
      talks: [
        { title: 'Kể mẹ nghe về buổi học', turns: [
          { npc: 'Hi sweetie! How was school today?', vi: 'Chào con yêu! Hôm nay ở trường thế nào?', ok: 'It was great, Mom. I learned a lot.', okVi: 'Vui lắm mẹ. Con học được nhiều thứ.' },
          { npc: 'That\'s wonderful. What did you learn?', vi: 'Tuyệt quá. Con học gì?', ok: 'We practiced asking for directions.', okVi: 'Tụi con luyện hỏi đường.' },
          { npc: 'Did you have lunch?', vi: 'Con ăn trưa chưa?', ok: 'Yes, I had a sandwich at the café.', okVi: 'Rồi, con ăn bánh mì kẹp ở quán cà phê.' },
          { npc: 'Good. When are you coming home?', vi: 'Tốt. Mấy giờ con về?', ok: 'Around five o\'clock.', okVi: 'Khoảng năm giờ.' },
          { npc: 'Okay. Be careful on the way home.', vi: 'Ừ. Về nhà cẩn thận nhé.', ok: 'I will. Love you, Mom!', okVi: 'Dạ. Con thương mẹ!' }
        ] },
        { title: 'Xin phép về muộn', turns: [
          { npc: 'Hello? Is everything okay?', vi: 'A lô? Mọi chuyện ổn chứ con?', ok: 'Yes, Mom. Can I ask you something?', okVi: 'Dạ ổn mẹ. Con hỏi mẹ chuyện này được không?' },
          { npc: 'Sure. What is it?', vi: 'Được. Chuyện gì vậy?', ok: 'Can I stay at Mia\'s house a bit longer?', okVi: 'Con ở nhà Mia thêm chút được không?' },
          { npc: 'Until what time?', vi: 'Tới mấy giờ?', ok: 'Until seven, if that\'s okay.', okVi: 'Tới bảy giờ, nếu mẹ đồng ý.' },
          { npc: 'Have you finished your homework?', vi: 'Con làm bài tập xong chưa?', ok: 'Yes, I finished it at school.', okVi: 'Xong rồi, con làm ở trường.' },
          { npc: 'All right. But call me when you leave.', vi: 'Được. Nhưng lúc về thì gọi mẹ nhé.', ok: 'Thanks, Mom. I promise.', okVi: 'Cảm ơn mẹ. Con hứa.' }
        ] },
        { title: 'Mẹ nhờ mua đồ', turns: [
          { npc: 'Are you still in town?', vi: 'Con còn ở phố không?', ok: 'Yes, I\'m near the shops.', okVi: 'Dạ, con đang ở gần mấy cửa hàng.' },
          { npc: 'Could you buy some milk on your way home?', vi: 'Trên đường về con mua giúp mẹ ít sữa nhé?', ok: 'Sure. How much do you need?', okVi: 'Dạ được. Mẹ cần bao nhiêu?' },
          { npc: 'Two bottles, please. And some bread.', vi: 'Hai chai nhé. Thêm ít bánh mì.', ok: 'Two bottles of milk and some bread. Got it.', okVi: 'Hai chai sữa và ít bánh mì. Con nhớ rồi.' },
          { npc: 'Do you have enough money?', vi: 'Con có đủ tiền không?', ok: 'Yes, I have twenty dollars.', okVi: 'Dạ có, con có hai mươi đô.' },
          { npc: 'Thank you, honey. See you soon.', vi: 'Cảm ơn con. Lát gặp nhé.', ok: 'See you soon, Mom.', okVi: 'Lát gặp mẹ.' }
        ] }
      ]
    },
    'en-phone-mia': {
      lang: 'en', title: 'Gọi cho Mia', npc: 'mia', phone: 1,
      talks: [
        { title: 'Rủ đi chơi cuối tuần', turns: [
          { npc: 'Hey {name}! Are you free this Saturday?', vi: 'Ê {name}! Thứ Bảy này bạn rảnh không?', ok: 'I think so. What\'s up?', okVi: 'Chắc là rảnh. Có gì vậy?' },
          { npc: 'Let\'s go to the riverside park!', vi: 'Đi công viên bờ sông đi!', ok: 'Sounds fun! What time?', okVi: 'Nghe vui đó! Mấy giờ?' },
          { npc: 'How about ten in the morning?', vi: 'Mười giờ sáng nhé?', ok: 'Ten is perfect for me.', okVi: 'Mười giờ là hợp với mình.' },
          { npc: 'Great. Can you bring some snacks?', vi: 'Tuyệt. Bạn mang ít đồ ăn vặt nhé?', ok: 'Sure, I\'ll bring some cookies.', okVi: 'Được, mình mang ít bánh quy.' },
          { npc: 'Awesome! See you on Saturday.', vi: 'Tuyệt vời! Hẹn thứ Bảy nhé.', ok: 'See you! Bye!', okVi: 'Hẹn gặp! Tạm biệt!' }
        ] },
        { title: 'Hỏi bài tập', turns: [
          { npc: 'Hi! Did you do the English homework?', vi: 'Chào! Bạn làm bài tập tiếng Anh chưa?', ok: 'Yes, I finished it last night.', okVi: 'Rồi, mình làm xong tối qua.' },
          { npc: 'I don\'t understand question three.', vi: 'Mình không hiểu câu ba.', ok: 'Which part is difficult?', okVi: 'Phần nào khó vậy?' },
          { npc: 'What does "borrow" mean?', vi: '"Borrow" nghĩa là gì?', ok: 'It means to take something and give it back later.', okVi: 'Nghĩa là lấy một thứ rồi sau đó trả lại (mượn).' },
          { npc: 'Oh, I see! Thank you so much.', vi: 'À, hiểu rồi! Cảm ơn nhiều.', ok: 'No problem. Any time.', okVi: 'Không có gì. Lúc nào cũng được.' },
          { npc: 'You\'re a great friend.', vi: 'Bạn tốt thật đó.', ok: 'Thanks! Good luck with the rest.', okVi: 'Cảm ơn! Làm phần còn lại may mắn nhé.' }
        ] }
      ]
    },
    'zh-phone-mama': {
      lang: 'zh', title: 'Gọi cho mẹ', npc: 'mama', phone: 1,
      talks: [
        { title: 'Kể mẹ nghe về buổi học', turns: [
          { npc: '喂，宝贝！今天在学校怎么样？', py: 'Wéi, bǎobèi! Jīntiān zài xuéxiào zěnmeyàng?', vi: 'A lô, con yêu! Hôm nay ở trường thế nào?', ok: '很好，妈妈。我学了很多。', okPy: 'Hěn hǎo, māma. Wǒ xué le hěn duō.', okVi: 'Tốt lắm mẹ. Con học được nhiều.' },
          { npc: '你学了什么？', py: 'Nǐ xué le shénme?', vi: 'Con học gì?', ok: '我们学了问路。', okPy: 'Wǒmen xué le wèn lù.', okVi: 'Tụi con học hỏi đường.' },
          { npc: '你吃午饭了吗？', py: 'Nǐ chī wǔfàn le ma?', vi: 'Con ăn trưa chưa?', ok: '吃了，我在茶馆吃的。', okPy: 'Chī le, wǒ zài cháguǎn chī de.', okVi: 'Rồi, con ăn ở quán trà.' },
          { npc: '你几点回家？', py: 'Nǐ jǐ diǎn huí jiā?', vi: 'Mấy giờ con về?', ok: '五点左右。', okPy: 'Wǔ diǎn zuǒyòu.', okVi: 'Khoảng năm giờ.' },
          { npc: '好，路上小心。', py: 'Hǎo, lùshang xiǎoxīn.', vi: 'Ừ, đi đường cẩn thận.', ok: '知道了，妈妈再见！', okPy: 'Zhīdào le, māma zàijiàn!', okVi: 'Con biết rồi, chào mẹ!' }
        ] },
        { title: 'Mẹ nhờ mua đồ', turns: [
          { npc: '你还在镇上吗？', py: 'Nǐ hái zài zhèn shang ma?', vi: 'Con còn ở thị trấn không?', ok: '在，我在市场旁边。', okPy: 'Zài, wǒ zài shìchǎng pángbiān.', okVi: 'Dạ còn, con ở cạnh chợ.' },
          { npc: '回家的时候买点儿牛奶，好吗？', py: 'Huí jiā de shíhou mǎi diǎnr niúnǎi, hǎo ma?', vi: 'Lúc về mua ít sữa nhé?', ok: '好的，要几瓶？', okPy: 'Hǎo de, yào jǐ píng?', okVi: 'Dạ được, mấy chai ạ?' },
          { npc: '两瓶。再买一些水果。', py: 'Liǎng píng. Zài mǎi yìxiē shuǐguǒ.', vi: 'Hai chai. Mua thêm ít trái cây.', ok: '两瓶牛奶和一些水果，好。', okPy: 'Liǎng píng niúnǎi hé yìxiē shuǐguǒ, hǎo.', okVi: 'Hai chai sữa và ít trái cây, dạ.' },
          { npc: '你带钱了吗？', py: 'Nǐ dài qián le ma?', vi: 'Con có mang tiền không?', ok: '带了，我有五十块。', okPy: 'Dài le, wǒ yǒu wǔshí kuài.', okVi: 'Có, con có năm mươi tệ.' },
          { npc: '谢谢你，一会儿见。', py: 'Xièxie nǐ, yíhuìr jiàn.', vi: 'Cảm ơn con, lát gặp.', ok: '一会儿见！', okPy: 'Yíhuìr jiàn!', okVi: 'Lát gặp mẹ!' }
        ] }
      ]
    }
  },
  /* thư: need = số buổi đã qua để mở; q = câu hỏi hiểu ý (a = chỉ số đáp án đúng) */
  mail: [
    { id: 'en-m1', lang: 'en', need: 0, from: 'Luna', pic: 'face', subj: 'Welcome to Brightford!',
      body: ['Hi {name},', 'Welcome to Brightford! I am happy you are here.', 'Your first class is at the school. Walk to the big red building and talk to Ms. Nora at the gate.', 'Have a nice day!', 'Luna'],
      vi: ['Chào {name},', 'Chào mừng đến Brightford! Cô rất vui vì em ở đây.', 'Buổi học đầu tiên ở trường. Đi tới toà nhà đỏ lớn và nói chuyện với cô Nora ở cổng.', 'Chúc em một ngày vui!', 'Cô Luna'],
      q: { q: 'Cô Luna bảo em làm gì trước?', o: ['Tới trường, gặp cô Nora ở cổng', 'Về nhà ăn sáng', 'Gọi điện cho mẹ'], a: 0 } },
    { id: 'en-m2', lang: 'en', need: 1, from: 'Mom', npc: 'mom', subj: 'Take your umbrella',
      body: ['Hi honey,', 'The weather app says it will rain this afternoon.', 'Please take your umbrella. It is next to the door.', 'Dinner is at seven. We are having pasta!', 'Love, Mom'],
      vi: ['Chào con yêu,', 'Ứng dụng thời tiết nói chiều nay sẽ mưa.', 'Con nhớ mang ô nhé. Ô để cạnh cửa.', 'Bữa tối lúc bảy giờ. Nhà mình ăn mì Ý!', 'Thương con, Mẹ'],
      q: { q: 'Cái ô để ở đâu?', o: ['Trong cặp', 'Cạnh cửa', 'Trên bàn ăn'], a: 1 } },
    { id: 'en-m3', lang: 'en', need: 3, from: 'Mia', npc: 'mia', subj: 'New muffins at Sunny Bakery',
      body: ['Hi {name}!', 'We have new blueberry muffins at the Sunny Bakery truck.', 'They are two dollars each. If you buy three, you get one free!', 'Come and try one tomorrow morning.', 'Mia'],
      vi: ['Chào {name}!', 'Xe bánh Sunny có bánh muffin việt quất mới.', 'Mỗi cái hai đô. Mua ba cái được tặng một cái!', 'Sáng mai ghé ăn thử nhé.', 'Mia'],
      q: { q: 'Mua 3 cái bánh thì được gì?', o: ['Giảm nửa giá', 'Tặng thêm 1 cái', 'Tặng một ly nước'], a: 1 } },
    { id: 'en-m4', lang: 'en', need: 5, from: 'Brightford Library', subj: 'Your library card is ready',
      body: ['Dear {name},', 'Your new library card is ready. You can pick it up at the front desk.', 'The library is open from 9 a.m. to 6 p.m., Monday to Saturday. It is closed on Sundays.', 'You can borrow up to five books for two weeks.', 'Brightford Library'],
      vi: ['Thân gửi {name},', 'Thẻ thư viện mới của bạn đã xong. Bạn nhận ở quầy phía trước.', 'Thư viện mở cửa từ 9 giờ sáng tới 6 giờ chiều, thứ Hai tới thứ Bảy. Chủ nhật đóng cửa.', 'Bạn được mượn tối đa năm cuốn sách trong hai tuần.', 'Thư viện Brightford'],
      q: { q: 'Thư viện đóng cửa ngày nào?', o: ['Thứ Bảy', 'Thứ Hai', 'Chủ nhật'], a: 2 } },
    { id: 'en-m5', lang: 'en', need: 8, from: 'Mom', npc: 'mom', subj: 'Grandma\'s birthday',
      body: ['Hi sweetie,', 'Don\'t forget: Sunday is Grandma\'s birthday. She is turning seventy-five!', 'We are going to her house at noon. Could you make a card for her?', 'She loves flowers, so maybe you can draw some.', 'Love, Mom'],
      vi: ['Chào con,', 'Đừng quên: Chủ nhật là sinh nhật bà. Bà tròn bảy mươi lăm tuổi!', 'Nhà mình tới nhà bà lúc trưa. Con làm giúp mẹ một tấm thiệp cho bà nhé?', 'Bà thích hoa, con vẽ vài bông hoa nhé.', 'Thương con, Mẹ'],
      q: { q: 'Mẹ nhờ em làm gì?', o: ['Mua bánh sinh nhật', 'Làm thiệp tặng bà', 'Đi đón bà'], a: 1 } },
    { id: 'en-m6', lang: 'en', need: 12, from: 'Ms. Nora', npc: 'nora', subj: 'Weekly test on Friday',
      body: ['Hello {name},', 'This is a reminder that the weekly test is on Friday at 10 a.m.', 'There will be listening, reading and speaking. It takes about fifteen minutes.', 'Please review the sentences from this week before the test. Good luck!', 'Ms. Nora, Brightford School'],
      vi: ['Chào {name},', 'Nhắc em: bài kiểm tra tuần vào thứ Sáu lúc 10 giờ sáng.', 'Có nghe, đọc và nói. Làm khoảng mười lăm phút.', 'Em ôn lại các câu của tuần này trước khi kiểm tra nhé. Chúc may mắn!', 'Cô Nora, Trường Brightford'],
      q: { q: 'Bài kiểm tra kéo dài bao lâu?', o: ['Khoảng 15 phút', 'Một tiếng', 'Cả buổi sáng'], a: 0 } },
    { id: 'en-m7', lang: 'en', need: 16, from: 'Carlos', npc: 'carlos', subj: 'Thank you!',
      body: ['Hi {name},', 'Thank you for helping me find the museum last week. I was really lost!', 'I am back home in Spain now, but I will never forget Brightford.', 'If you ever visit Madrid, let me know. I can show you around the city.', 'Best wishes, Carlos'],
      vi: ['Chào {name},', 'Cảm ơn bạn đã giúp mình tìm bảo tàng tuần trước. Lúc đó mình lạc thật sự!', 'Giờ mình đã về nhà ở Tây Ban Nha, nhưng sẽ không bao giờ quên Brightford.', 'Nếu bạn tới Madrid thì báo mình nhé. Mình sẽ dẫn bạn đi quanh thành phố.', 'Chúc mọi điều tốt đẹp, Carlos'],
      q: { q: 'Carlos hứa gì?', o: ['Gửi quà cho bạn', 'Dẫn bạn đi chơi Madrid', 'Quay lại Brightford tuần sau'], a: 1 } },
    { id: 'zh-m1', lang: 'zh', need: 0, from: '小雨', pic: 'face', subj: '欢迎来长乐镇！', subjPy: 'Huānyíng lái Chánglè zhèn!',
      body: ['{name}，你好！', '欢迎来长乐镇！我很高兴认识你。', '汉语学院在中心区。今天去学院上课吧！', '小雨'],
      py: ['{name}, nǐ hǎo!', 'Huānyíng lái Chánglè zhèn! Wǒ hěn gāoxìng rènshi nǐ.', 'Hànyǔ xuéyuàn zài zhōngxīn qū. Jīntiān qù xuéyuàn shàng kè ba!', 'Xiǎoyǔ'],
      vi: ['Chào {name}!', 'Chào mừng đến Trường Lạc trấn! Cô rất vui được quen em.', 'Học viện Hán ngữ ở khu Trung tâm. Hôm nay tới Học viện học nhé!', 'Tiểu Vũ'],
      q: { q: 'Học viện Hán ngữ ở đâu?', o: ['Khu Trung tâm', 'Phố cổ', 'Khu mới'], a: 0 } },
    { id: 'zh-m2', lang: 'zh', need: 2, from: '妈妈', npc: 'mama', subj: '今天下雨', subjPy: 'Jīntiān xià yǔ',
      body: ['宝贝：', '今天下午下雨，你带伞了吗？', '晚饭六点半，我们吃饺子。', '妈妈'],
      py: ['Bǎobèi:', 'Jīntiān xiàwǔ xià yǔ, nǐ dài sǎn le ma?', 'Wǎnfàn liù diǎn bàn, wǒmen chī jiǎozi.', 'Māma'],
      vi: ['Con yêu,', 'Chiều nay mưa, con mang ô chưa?', 'Bữa tối lúc sáu rưỡi, nhà mình ăn sủi cảo.', 'Mẹ'],
      q: { q: 'Tối nay nhà mình ăn gì?', o: ['Mì', 'Sủi cảo', 'Cơm rang'], a: 1 } },
    { id: 'zh-m3', lang: 'zh', need: 6, from: '汉语学院', subj: '星期五考试', subjPy: 'Xīngqīwǔ kǎoshì',
      body: ['{name}同学：', '星期五上午十点有考试。', '考试有听力、阅读和口语，大概十五分钟。', '请复习这个星期的句子。加油！', '汉语学院'],
      py: ['{name} tóngxué:', 'Xīngqīwǔ shàngwǔ shí diǎn yǒu kǎoshì.', 'Kǎoshì yǒu tīnglì, yuèdú hé kǒuyǔ, dàgài shíwǔ fēnzhōng.', 'Qǐng fùxí zhège xīngqī de jùzi. Jiāyóu!', 'Hànyǔ xuéyuàn'],
      vi: ['Bạn {name},', 'Sáng thứ Sáu lúc mười giờ có bài kiểm tra.', 'Bài có nghe, đọc và nói, khoảng mười lăm phút.', 'Hãy ôn các câu của tuần này. Cố lên!', 'Học viện Hán ngữ'],
      q: { q: 'Bài kiểm tra vào lúc nào?', o: ['Thứ Sáu, 10 giờ sáng', 'Thứ Hai, 3 giờ chiều', 'Chủ nhật'], a: 0 } }
  ],
  /* đài nhạc ngoài app: mở ứng dụng nghe nhạc của chính người học (nhạc Việt, US-UK có lời...) */
  ext: [
    { name: 'Spotify', url: 'https://open.spotify.com/search/', q: 'English songs with lyrics', qzh: '中文歌' },
    { name: 'YouTube Music', url: 'https://music.youtube.com/search?q=', q: 'English pop songs lyrics', qzh: '华语流行歌曲' },
    { name: 'Zing MP3', url: 'https://zingmp3.vn/tim-kiem/tat-ca?q=', q: 'nhạc Việt acoustic', qzh: 'nhạc Hoa' }
  ]
};
