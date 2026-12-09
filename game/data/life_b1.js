/* Hội thoại Tầng 4 (B1 – B2) ngoài phố Brightford (anh Han 09/12/2026: Tầng 4 chưa có hội thoại nào).
   16 tình huống × 5 lượt, gắn thêm vào cuối các nơi sẵn có (không thêm nơi, không cần hình mới).
   Mỗi tình huống có `need` = buổi B1 cần qua để mở (G.lifeTalkOpen trong js/life.js; đầu vào B2 mở hết),
   không tính vào đồ kỷ niệm của nơi. Câu đáp có nghĩa tiếng Việt (okVi → G.OK_VI). Nạp sau life_vi.js. */
var G = window.G || (window.G = {});

(function () {
  function T(title, need, turns) {
    return { title: title, need: need, turns: turns.map(function (u) { return { npc: u[0], vi: u[1], ok: u[2], okVi: u[3] }; }) };
  }
  var ADD = {
    /* ===== B1-1 · Kể chuyện ===== */
    'en-tourist': [T('Kể chuyến đi đáng nhớ', 'en-b1-01', [
      ['Have you ever been on a trip that went completely wrong?', 'Bạn đã bao giờ có chuyến đi hỏng bét chưa?', 'Yes! Last year I went to Da Lat with my friends.', 'Có! Năm ngoái tôi đi Đà Lạt với bạn bè.'],
      ['Oh no, what happened?', 'Ôi, chuyện gì vậy?', 'By the time we got to the station, the bus had already left.', 'Lúc chúng tôi tới bến thì xe đã chạy mất rồi.'],
      ['That\'s terrible! What did you do?', 'Tệ thật! Rồi các bạn làm gì?', 'We had booked a hotel, so we took a taxi all the way there.', 'Chúng tôi đã đặt khách sạn rồi, nên đi taxi suốt quãng đường.'],
      ['Was it expensive?', 'Có đắt không?', 'Very! But in the end, it was the best part of the trip.', 'Đắt lắm! Nhưng cuối cùng đó lại là phần vui nhất chuyến đi.'],
      ['Ha, funny how that works. I have a similar story.', 'Ha, lạ thật đấy. Tôi cũng có chuyện tương tự.', 'Really? I\'d love to hear it.', 'Thật à? Tôi rất muốn nghe.']
    ])],
    'en-cafe': [T('Chuyện ngày xưa của quán', 'en-b1-02', [
      ['This café has changed a lot since I opened it, you know.', 'Quán này thay đổi nhiều lắm từ hồi tôi mở đấy.', 'Really? What was it like back then?', 'Thật à? Hồi đó quán thế nào?'],
      ['It used to be a tiny bookshop. We only had three tables.', 'Trước đây nó là một hiệu sách nhỏ xíu. Chỉ có ba cái bàn.', 'I can\'t imagine it. Did you use to work here alone?', 'Tôi không hình dung nổi. Hồi đó anh làm một mình à?'],
      ['Yes. I would open at six and close at midnight.', 'Ừ. Tôi mở cửa lúc sáu giờ và đóng lúc nửa đêm.', 'That sounds exhausting. Why did you keep going?', 'Nghe mệt thật. Sao anh vẫn cố được?'],
      ['Because the regulars felt like family.', 'Vì khách quen như người nhà vậy.', 'I get that. I used to go to a small café like this at home.', 'Tôi hiểu. Hồi ở nhà tôi cũng hay tới một quán nhỏ như thế này.'],
      ['Then you\'re one of our regulars now!', 'Vậy giờ bạn là khách quen của quán rồi!', 'I\'d be happy to be.', 'Tôi rất vui được như vậy.']
    ]), T('Xin làm thêm ở quán', 'en-b1-15', [
      ['So you\'re interested in the part-time job?', 'Vậy bạn quan tâm việc làm thêm à?', 'Yes. I can work evenings and weekends.', 'Vâng. Tôi làm được buổi tối và cuối tuần.'],
      ['Great. We usually pay twelve dollars an hour.', 'Tốt. Thường bọn tôi trả mười hai đô một giờ.', 'I was hoping for a bit more. I have two years of experience.', 'Tôi mong được cao hơn một chút. Tôi có hai năm kinh nghiệm.'],
      ['Hmm. What kind of experience?', 'Hừm. Kinh nghiệm gì vậy?', 'I worked as a barista, so I can make all the drinks on your menu.', 'Tôi từng làm pha chế, nên pha được mọi món trong thực đơn của anh.'],
      ['Okay. I could do thirteen after a one-month trial.', 'Được. Tôi trả mười ba sau một tháng thử việc.', 'That sounds fair, as long as the hours are fixed.', 'Nghe hợp lý, miễn là giờ làm cố định.'],
      ['Deal. Can you start next Monday?', 'Chốt. Thứ Hai tới bạn bắt đầu được không?', 'Absolutely. Thanks for giving me a chance.', 'Chắc chắn rồi. Cảm ơn anh đã cho tôi cơ hội.']
    ])],
    'en-hospital': [T('Kể lại tai nạn xe đạp', 'en-b1-03', [
      ['Tell me exactly how you hurt your wrist.', 'Kể cho tôi chính xác bạn bị đau cổ tay thế nào.', 'I was riding my bike to work when it started to rain.', 'Tôi đang đạp xe đi làm thì trời bắt đầu mưa.'],
      ['And then?', 'Rồi sao nữa?', 'Suddenly, a car pulled out in front of me, so I braked hard.', 'Đột nhiên một chiếc ô tô lao ra trước mặt, nên tôi phanh gấp.'],
      ['Did you fall on your hand?', 'Bạn ngã chống tay xuống à?', 'Yes. I tried to stop myself, but I landed on my right hand.', 'Vâng. Tôi cố đỡ người, nhưng tiếp đất bằng tay phải.'],
      ['When did the pain start?', 'Bắt đầu đau từ lúc nào?', 'At first it was fine, but later that evening it swelled up.', 'Lúc đầu không sao, nhưng tối hôm đó thì sưng lên.'],
      ['Let\'s take an X-ray just to be safe.', 'Chụp X-quang cho chắc nhé.', 'Okay. I hope it\'s nothing serious.', 'Vâng. Mong là không có gì nghiêm trọng.']
    ]), T('Bàn cách điều trị', 'en-b1-21', [
      ['Good news: it\'s not broken, just a bad sprain.', 'Tin tốt: không gãy, chỉ bong gân nặng.', 'That\'s a relief. What are my options?', 'Nhẹ cả người. Tôi có những lựa chọn nào?'],
      ['You can wear a brace, or we can put on a light cast.', 'Bạn có thể đeo nẹp, hoặc bó bột nhẹ.', 'What are the pros and cons of each?', 'Mỗi cách có ưu nhược điểm gì?'],
      ['A cast heals faster, but you can\'t take it off for two weeks.', 'Bó bột lành nhanh hơn, nhưng không tháo được trong hai tuần.', 'And the brace is more comfortable, but it takes longer?', 'Còn nẹp thì dễ chịu hơn, nhưng lâu lành hơn ạ?'],
      ['Exactly. It depends on your job.', 'Đúng vậy. Tuỳ vào công việc của bạn.', 'I type all day, so the brace might be better for me.', 'Tôi gõ máy cả ngày, nên nẹp có lẽ hợp với tôi hơn.'],
      ['Fair enough. Just don\'t lift anything heavy.', 'Hợp lý. Chỉ đừng nhấc đồ nặng.', 'Got it. I\'ll be careful.', 'Tôi hiểu rồi. Tôi sẽ cẩn thận.']
    ])],
    'en-classmate': [T('Kể lại lời thầy dặn', 'en-b1-04', [
      ['Hey, I missed class today. Did the teacher say anything important?', 'Này, hôm nay tớ nghỉ học. Thầy có dặn gì quan trọng không?', 'Yes. He said the test had been moved to Friday.', 'Có. Thầy bảo bài kiểm tra đã dời sang thứ Sáu.'],
      ['Friday? Did he say what it would cover?', 'Thứ Sáu à? Thầy có nói kiểm tra phần nào không?', 'He told us to review units five and six.', 'Thầy bảo bọn mình ôn bài năm và bài sáu.'],
      ['Anything about the essay?', 'Còn bài luận thì sao?', 'He asked whether anyone needed more time.', 'Thầy hỏi có ai cần thêm thời gian không.'],
      ['And? Did he give us an extension?', 'Rồi sao? Thầy có cho gia hạn không?', 'He said we could hand it in next Wednesday.', 'Thầy bảo bọn mình nộp vào thứ Tư tới cũng được.'],
      ['Phew. Thanks, you saved me!', 'Phù. Cảm ơn, cậu cứu tớ rồi!', 'No problem. I\'ll send you my notes tonight.', 'Không có gì. Tối nay tớ gửi cậu bài ghi nhé.']
    ]), T('Học online hay học ở lớp?', 'en-b1-19', [
      ['Honestly, I think online classes are better than coming to school.', 'Thật lòng, tớ nghĩ học online tốt hơn đến trường.', 'I see your point, but I\'m not so sure.', 'Tớ hiểu ý cậu, nhưng tớ không chắc lắm.'],
      ['Why not? You can study anywhere!', 'Sao không? Học ở đâu cũng được mà!', 'That\'s true, but it\'s much harder to stay focused at home.', 'Đúng, nhưng ở nhà khó tập trung hơn nhiều.'],
      ['Maybe. But you save so much time on travel.', 'Có thể. Nhưng đỡ mất bao nhiêu thời gian đi lại.', 'I agree with that. Still, I learn more when I can ask questions face to face.', 'Cái đó tớ đồng ý. Nhưng tớ học được nhiều hơn khi hỏi trực tiếp.'],
      ['So what\'s your conclusion?', 'Vậy cậu kết luận sao?', 'I\'d say a mix of both is the best option.', 'Tớ cho là kết hợp cả hai là tốt nhất.'],
      ['Okay, I can live with that.', 'Ừ, tớ chấp nhận được.', 'Great. We finally agree on something!', 'Tuyệt. Cuối cùng bọn mình cũng đồng ý một chuyện!']
    ])],
    /* ===== B1-2 · Khiếu nại ===== */
    'en-bank': [T('Bị trừ tiền hai lần', 'en-b1-07', [
      ['Good afternoon. How can I help you?', 'Chào buổi chiều. Tôi giúp gì được bạn?', 'Hi. I\'m afraid there\'s a problem with my account.', 'Chào anh. Rất tiếc là tài khoản của tôi có vấn đề.'],
      ['I\'m sorry to hear that. What seems to be the issue?', 'Rất tiếc. Có chuyện gì vậy?', 'I was charged twice for the same purchase.', 'Tôi bị trừ tiền hai lần cho cùng một giao dịch.'],
      ['Let me check. When was the purchase made?', 'Để tôi kiểm tra. Giao dịch lúc nào?', 'Last Saturday, at the electronics store downtown.', 'Thứ Bảy vừa rồi, ở cửa hàng điện tử trung tâm.'],
      ['I can see it. The second charge was a system error.', 'Tôi thấy rồi. Lần trừ thứ hai là lỗi hệ thống.', 'So how long will it take to get my money back?', 'Vậy bao lâu thì tôi nhận lại tiền?'],
      ['It\'ll be refunded within three working days.', 'Sẽ được hoàn trong ba ngày làm việc.', 'Thank you. Could you send me a confirmation by email?', 'Cảm ơn anh. Anh gửi tôi email xác nhận được không?']
    ])],
    'en-post': [T('Hàng tới bị vỡ', 'en-b1-09', [
      ['Hi there. What can I do for you?', 'Chào bạn. Tôi giúp gì được?', 'I received this package yesterday, but the vase inside was broken.', 'Hôm qua tôi nhận gói này, nhưng bình hoa bên trong bị vỡ.'],
      ['Oh dear. Was the box damaged when it arrived?', 'Ôi trời. Hộp có bị móp lúc giao tới không?', 'Yes, one corner was crushed. I took photos of it.', 'Có, một góc bị bẹp. Tôi đã chụp ảnh lại.'],
      ['That helps a lot. Was it insured?', 'Vậy tốt quá. Hàng có mua bảo hiểm không?', 'I think so. The sender paid for insurance.', 'Tôi nghĩ là có. Người gửi đã trả phí bảo hiểm.'],
      ['Then you can file a claim. You\'ll need this form.', 'Vậy bạn làm đơn bồi thường được. Bạn cần mẫu đơn này.', 'Thanks. Do I need to bring the broken vase too?', 'Cảm ơn. Tôi có cần mang cả bình vỡ tới không?'],
      ['Just keep it until the claim is approved.', 'Cứ giữ lại tới khi đơn được duyệt.', 'Got it. I\'ll fill this out right away.', 'Tôi hiểu rồi. Tôi điền ngay đây.']
    ])],
    'en-neighbor': [T('Nhờ hàng xóm bớt ồn', 'en-b1-11', [
      ['Oh, hi! Is everything okay?', 'Ồ, chào cháu! Mọi chuyện ổn chứ?', 'Hi, Mr. Ben. Sorry to bother you, but can I mention something?', 'Chào bác Ben. Xin lỗi làm phiền bác, cháu nói chuyện này được không ạ?'],
      ['Of course. What is it?', 'Tất nhiên. Chuyện gì thế?', 'The music from your place was quite loud last night.', 'Tối qua nhạc từ nhà bác hơi to ạ.'],
      ['Oh! My grandson was visiting. I didn\'t realize.', 'Ôi! Cháu trai bác tới chơi. Bác không để ý.', 'I understand. It\'s just that I have to get up early for work.', 'Cháu hiểu ạ. Chỉ là cháu phải dậy sớm đi làm.'],
      ['I\'m so sorry. I\'ll ask him to keep it down after ten.', 'Bác xin lỗi nhé. Bác sẽ bảo nó vặn nhỏ sau mười giờ.', 'That would be great. Thank you for understanding.', 'Vậy thì tốt quá. Cảm ơn bác đã thông cảm.'],
      ['Anytime. Tell me if it happens again.', 'Không có gì. Có lần sau thì cứ nói bác nhé.', 'I will. Have a nice evening, Mr. Ben.', 'Dạ. Chúc bác buổi tối vui vẻ.']
    ])],
    'en-gym': [T('Máy chạy bị hỏng', 'en-b1-08', [
      ['Hey! Good workout today?', 'Này! Hôm nay tập tốt chứ?', 'Not really. The treadmill by the window has been broken for a week.', 'Không hẳn. Máy chạy cạnh cửa sổ hỏng cả tuần rồi.'],
      ['Really? Nobody told me.', 'Thật à? Chưa ai báo tôi cả.', 'A sign was put on it last Monday, but it still hasn\'t been fixed.', 'Thứ Hai tuần trước đã dán biển, mà vẫn chưa được sửa.'],
      ['I\'m sorry about that. The repair company is very slow.', 'Xin lỗi nhé. Bên sửa chữa chậm quá.', 'I understand, but we\'re paying for equipment that doesn\'t work.', 'Tôi hiểu, nhưng chúng tôi đang trả tiền cho máy không dùng được.'],
      ['Fair point. I\'ll call them again today.', 'Đúng vậy. Hôm nay tôi gọi lại cho họ.', 'Thanks. Could you let members know when it\'s repaired?', 'Cảm ơn. Sửa xong anh báo cho hội viên được không?'],
      ['Sure. I\'ll post it in the group chat.', 'Được. Tôi sẽ đăng trong nhóm chat.', 'Perfect. I appreciate it, Coach.', 'Tuyệt. Cảm ơn huấn luyện viên.']
    ]), T('Thương lượng gói tập', 'en-b1-15', [
      ['Your membership ends this month. Want to renew?', 'Thẻ tập của bạn hết hạn tháng này. Gia hạn không?', 'Maybe. What\'s the price for a year?', 'Có thể. Gói một năm giá bao nhiêu?'],
      ['It\'s six hundred dollars, paid up front.', 'Sáu trăm đô, trả trước.', 'That\'s a bit more than I expected. Is there any flexibility?', 'Hơi cao hơn tôi nghĩ. Có linh động được không?'],
      ['Well, what did you have in mind?', 'Thế bạn nghĩ sao?', 'If I sign up today, could you do five hundred?', 'Nếu tôi đăng ký hôm nay, anh lấy năm trăm được không?'],
      ['I can\'t go that low. How about five fifty with two free personal training sessions?', 'Tôi không giảm tới đó được. Năm trăm năm mươi kèm hai buổi tập riêng miễn phí thì sao?', 'That sounds like a fair compromise.', 'Nghe như một thoả hiệp hợp lý.'],
      ['Great! I\'ll print the contract.', 'Tuyệt! Tôi in hợp đồng nhé.', 'It\'s a deal. Can I pay by card?', 'Chốt. Tôi trả bằng thẻ được không?']
    ])],
    /* ===== B1-3 · Thương lượng ===== */
    'en-market': [T('Mua nhiều cho bữa tiệc', 'en-b1-17', [
      ['Back again! What do you need today?', 'Lại tới à! Hôm nay cháu cần gì?', 'I\'m having a party, so I need about ten kilos of fruit.', 'Cháu tổ chức tiệc, nên cần khoảng mười ký trái cây.'],
      ['Ten kilos! That\'s a big order.', 'Mười ký! Đơn to đấy.', 'Yes. Would you give me a discount if I buy that much?', 'Vâng. Cháu mua nhiều vậy thì bà bớt cho cháu được không?'],
      ['I could take ten percent off.', 'Bà bớt được mười phần trăm.', 'Could you do fifteen if I pay in cash?', 'Cháu trả tiền mặt thì bà bớt mười lăm được không?'],
      ['Fifteen, but only if you pick it up before noon on Saturday.', 'Mười lăm, nhưng chỉ khi cháu lấy hàng trước trưa thứ Bảy.', 'That works for me. I\'ll be here at ten.', 'Vậy được ạ. Mười giờ cháu tới.'],
      ['Wonderful. I\'ll have it all ready for you.', 'Tuyệt. Bà sẽ chuẩn bị sẵn cho cháu.', 'Thank you so much, Rosa. You\'re the best.', 'Cảm ơn bà Rosa nhiều. Bà tốt nhất.']
    ])],
    'en-club': [T('Đề xuất hoạt động mới', 'en-b1-14', [
      ['We need new ideas for next month. Any suggestions?', 'Tháng sau mình cần ý tưởng mới. Có ai đề xuất gì không?', 'How about organizing a cleanup day at the park?', 'Hay là mình tổ chức một ngày dọn dẹp công viên?'],
      ['Interesting. Why do you think that would work?', 'Thú vị đấy. Sao bạn nghĩ sẽ ổn?', 'It\'s easy to plan, and it would get the club noticed.', 'Dễ lên kế hoạch, và giúp CLB được nhiều người biết tới.'],
      ['But some members might find it boring.', 'Nhưng vài thành viên có thể thấy chán.', 'We could add a picnic afterwards to make it more fun.', 'Mình có thể thêm buổi picnic sau đó cho vui hơn.'],
      ['I like that. Who would organize it?', 'Mình thích ý đó. Ai sẽ đứng ra tổ chức?', 'I\'m happy to take charge, if someone can help with the food.', 'Mình sẵn lòng phụ trách, nếu có người lo đồ ăn.'],
      ['Let\'s put it to a vote on Friday.', 'Thứ Sáu mình biểu quyết nhé.', 'Sounds good. I\'ll prepare a short plan.', 'Được đấy. Mình sẽ chuẩn bị một kế hoạch ngắn.']
    ])],
    /* ===== B1-4 · Thảo luận ===== */
    'en-library': [T('Bàn về một cuốn sách', 'en-b1-22', [
      ['So, what did you think of the book club novel?', 'Vậy bạn thấy cuốn tiểu thuyết của câu lạc bộ sách thế nào?', 'I enjoyed it, although the ending felt a bit rushed.', 'Tôi thích, dù đoạn kết hơi vội.'],
      ['Really? I thought the ending was perfect.', 'Thật à? Tôi lại thấy đoạn kết hoàn hảo.', 'I see what you mean, but a lot of questions were left unanswered.', 'Tôi hiểu ý anh, nhưng nhiều câu hỏi vẫn bỏ ngỏ.'],
      ['Isn\'t that the point? The reader decides.', 'Chẳng phải ý đồ là vậy sao? Người đọc tự quyết.', 'That\'s a fair point. Still, I wanted to know what happened to the sister.', 'Ý đó hợp lý. Nhưng tôi vẫn muốn biết người chị ra sao.'],
      ['Ha, everyone says that.', 'Ha, ai cũng nói vậy.', 'Then maybe the author should write a second book!', 'Vậy có lẽ tác giả nên viết tập hai!'],
      ['Let\'s suggest it at the next meeting.', 'Buổi gặp tới mình đề xuất nhé.', 'Good idea. Can you recommend something similar meanwhile?', 'Ý hay. Trong lúc chờ, anh giới thiệu cuốn nào tương tự được không?']
    ])],
    'en-pharmacy': [T('Nên nghỉ hay cố đi làm?', 'en-b1-20', [
      ['You don\'t look well. Do you want something for your cold?', 'Trông bạn không khoẻ. Bạn cần thuốc cảm không?', 'Yes, please. I need to get through a big meeting tomorrow.', 'Vâng. Mai tôi phải vượt qua một cuộc họp lớn.'],
      ['Honestly, I think you should stay home and rest.', 'Thật lòng, tôi nghĩ bạn nên ở nhà nghỉ.', 'I\'d love to, but I\'m the one presenting.', 'Tôi cũng muốn lắm, nhưng tôi là người thuyết trình.'],
      ['If you go, you could make your colleagues sick too.', 'Nếu đi, bạn có thể lây cho đồng nghiệp.', 'That\'s true. For example, half my team got sick last winter.', 'Đúng vậy. Ví dụ mùa đông năm ngoái nửa nhóm tôi bị ốm.'],
      ['Could you present online instead?', 'Bạn thuyết trình online được không?', 'Good idea. That way I can rest and still do my part.', 'Ý hay. Như vậy tôi vừa nghỉ được vừa làm xong phần mình.'],
      ['Exactly. Here\'s something to help you sleep tonight.', 'Đúng vậy. Đây là thuốc giúp bạn ngủ ngon tối nay.', 'Thanks for the advice, Ms. Lee.', 'Cảm ơn lời khuyên của chị Lee.']
    ])]
  };
  /* Nói tự do Tầng 4: tự trả lời bằng câu của mình, `mo` = buổi B1 cần qua (G.freeFor lọc). practice_en.js gộp G.FREE_MORE sau file này. */
  function F(id, place, npc, mo, sit, q, vi, need, sample) { return { id: id, place: place, npc: npc, mo: mo, sit: sit, q: q, vi: vi, need: need, sample: sample }; }
  G.FREE_MORE = (G.FREE_MORE || []).concat([
    F('b1-trip-story', 'en-tourist', 'carlos', 'en-b1-03', 'Kể một chuyến đi có sự cố: chuyện gì xảy ra trước, rồi sao, kết thúc thế nào.', 'Tell me about a trip where something went wrong.', 'Kể tôi nghe về một chuyến đi có chuyện trục trặc.',
      [['when', 'last', 'ago', 'once'], ['then', 'after that', 'suddenly', 'so'], ['in the end', 'finally', 'eventually', 'luckily']],
      ['Last summer I went to Hue. Suddenly it started to rain, so we stayed in a café. In the end, it was a lovely day.', 'Once my flight was cancelled, so I had to sleep at the airport. Luckily, I got a seat the next morning.']),
    F('b1-cafe-past', 'en-cafe', 'leo', 'en-b1-02', 'Leo hỏi hồi nhỏ bạn hay làm gì cuối tuần. Kể 2 việc, dùng used to.', 'What did you use to do on weekends when you were a kid?', 'Hồi nhỏ cuối tuần bạn hay làm gì?',
      [['used to', 'would'], ['kid', 'child', 'young', 'little'], ['play', 'go', 'visit', 'watch', 'help']],
      ['When I was a kid, I used to play football with my cousins and visit my grandparents.', 'I used to go fishing with my dad when I was young.']),
    F('b1-classmate-report', 'en-classmate', 'jake', 'en-b1-04', 'Jake nghỉ học. Kể lại lời cô giáo: thứ Hai nộp bài, mang theo từ điển.', 'What did the teacher say today?', 'Hôm nay cô giáo nói gì vậy?',
      [['said', 'told', 'asked'], ['monday'], ['homework', 'assignment', 'essay', 'hand in'], ['dictionary']],
      ['She said we had to hand in the homework on Monday and told us to bring a dictionary.', 'The teacher told us the essay was due Monday, and she asked us to bring a dictionary.']),
    F('b1-hospital-feel', 'en-hospital', 'anna', 'en-b1-05', 'Bác sĩ hỏi mấy hôm nay bạn thấy thế nào. Tả cảm giác (mệt, lo lắng) và lý do.', 'How have you been feeling these past few days?', 'Mấy hôm nay bạn thấy trong người thế nào?',
      [['tired', 'exhausted', 'worn out', 'stressed', 'anxious', 'worried'], ['because', 'since', 'so'], ['sleep', 'sleeping', 'work', 'working', 'pain', 'eat', 'eating']],
      ['I\'ve been really exhausted because I can\'t sleep well at night.', 'Honestly, I\'ve been quite stressed and worried, so I haven\'t been eating much.']),
    F('b1-bank-complain', 'en-bank', 'grant', 'en-b1-07', 'Tháng này ngân hàng thu phí bạn không biết. Khiếu nại lịch sự và đề nghị hoàn lại.', 'Good morning. What can I do for you today?', 'Chào buổi sáng. Hôm nay tôi giúp gì được bạn?',
      [['afraid', 'sorry', 'excuse me', 'problem'], ['fee', 'charge', 'charged'], ['refund', 'money back', 'remove', 'return']],
      ['I\'m afraid there\'s a problem. I was charged a fee I didn\'t know about. Could I get a refund?', 'Sorry, but there\'s a charge on my account that I don\'t understand. Can you remove it?']),
    F('b1-post-report', 'en-post', 'ivy', 'en-b1-08', 'Báo bưu điện: gói hàng của bạn được gửi tuần trước nhưng chưa được giao.', 'Hi! How can I help?', 'Chào! Tôi giúp gì được?',
      [['package', 'parcel'], ['was sent', 'sent', 'posted', 'shipped'], ['last week'], ['hasn\'t been', 'not delivered', 'still', 'never arrived', 'hasn\'t arrived']],
      ['My package was sent last week, but it hasn\'t been delivered yet.', 'A parcel was posted to me last week, and it still hasn\'t arrived.']),
    F('b1-gym-refund', 'en-gym', 'max', 'en-b1-09', 'Bạn bị chấn thương, không tập được 2 tháng. Xin tạm dừng thẻ hoặc hoàn tiền.', 'Hey, I haven\'t seen you in a while. Everything okay?', 'Này, lâu rồi không thấy bạn. Ổn chứ?',
      [['injured', 'injury', 'hurt', 'broke'], ['two months', '2 months', 'couple of months'], ['pause', 'freeze', 'hold', 'refund', 'money back']],
      ['I hurt my knee, so I can\'t train for two months. Could I pause my membership?', 'I\'m injured and can\'t come for about two months. Is it possible to get a refund?']),
    F('b1-neighbor-calm', 'en-neighbor', 'ben', 'en-b1-11', 'Xe của hàng xóm chắn cổng nhà bạn lần thứ ba. Nói bình tĩnh nhưng rõ ràng.', 'Oh, morning! You look upset. What\'s wrong?', 'Ồ, chào buổi sáng! Trông cháu bực mình. Có chuyện gì thế?',
      [['car'], ['block', 'blocking', 'blocked', 'in front of'], ['gate', 'driveway', 'door'], ['again', 'third time', 'please', 'could you']],
      ['Your car is blocking my gate again. Could you please park somewhere else?', 'Sorry, but this is the third time your car has blocked my driveway. Please move it.']),
    F('b1-cafe-salary', 'en-cafe', 'leo', 'en-b1-15', 'Bạn làm ở quán được 6 tháng. Đề nghị Leo tăng lương, nêu lý do.', 'You wanted to talk to me about something?', 'Bạn muốn nói chuyện gì với tôi à?',
      [['raise', 'pay rise', 'more money', 'salary', 'increase'], ['six months', '6 months', 'half a year'], ['because', 'since', 'i have', 'i\'ve']],
      ['I\'ve worked here for six months, and I\'ve trained two new staff. Could I get a raise?', 'I was hoping for a salary increase, since I\'ve been here six months and I often work extra hours.']),
    F('b1-market-deal', 'en-market', 'rosa', 'en-b1-17', 'Bà Rosa không giảm giá. Đề nghị: mua 2 thùng nếu bà giao tận nhà miễn phí.', 'Sorry, dear, I really can\'t lower the price.', 'Xin lỗi cháu, bà thật sự không giảm giá được.',
      [['if', 'as long as', 'provided'], ['two boxes', '2 boxes', 'two', 'more'], ['deliver', 'delivery', 'bring'], ['free']],
      ['What if I buy two boxes? Could you deliver them for free?', 'I\'ll take two boxes, as long as the delivery is free.']),
    F('b1-club-propose', 'en-club', 'zoe', 'en-b1-14', 'Đề xuất CLB tổ chức một buổi giao lưu tiếng Anh mỗi tháng, nêu một lợi ích.', 'Anyone have an idea for the club?', 'Có ai có ý tưởng gì cho câu lạc bộ không?',
      [['how about', 'why don\'t we', 'we could', 'what if', 'i suggest', 'let\'s'], ['english', 'language'], ['month', 'monthly'], ['help', 'improve', 'practice', 'meet']],
      ['How about an English meetup every month? It would help us practice speaking.', 'I suggest we hold a monthly English evening so members can meet new people and improve.']),
    F('b1-work-deal', 'work', 'grant', 'en-b1-18', 'Chốt lại thoả thuận với khách: giá, hạn giao, bước tiếp theo.', 'So, are we all agreed?', 'Vậy là mọi người thống nhất rồi chứ?',
      [['price', 'cost', 'dollars'], ['deliver', 'delivery', 'deadline', 'by'], ['next step', 'send', 'contract', 'sign', 'confirm']],
      ['Just to confirm: the price is five thousand dollars, delivery by March. I\'ll send the contract today.', 'Let me summarize. We agreed on the price and the deadline. The next step is to sign the contract.']),
    F('b1-library-opinion', 'en-library', 'owen', 'en-b1-19', 'Thầy Owen hỏi: nên đọc sách giấy hay sách điện tử? Nêu quan điểm và một lý do.', 'Paper books or e-books — which do you prefer?', 'Sách giấy hay sách điện tử, bạn thích loại nào hơn?',
      [['i think', 'personally', 'in my opinion', 'i prefer', 'i\'d say'], ['paper', 'e-book', 'ebook', 'e-books', 'books'], ['because', 'since', 'as']],
      ['Personally, I prefer paper books because they\'re easier on my eyes.', 'I think e-books are better, since I can carry hundreds of them on my phone.']),
    F('b1-pharmacy-reason', 'en-pharmacy', 'lee', 'en-b1-20', 'Chị Lee hỏi vì sao bạn muốn ngủ đủ giấc hơn. Nêu lý do và một ví dụ.', 'Why do you want something to help you sleep?', 'Sao bạn lại muốn thuốc giúp ngủ?',
      [['because', 'the reason', 'since'], ['for example', 'for instance', 'like', 'such as'], ['sleep', 'tired', 'awake']],
      ['Because I can\'t sleep well. For example, last night I was awake until three.', 'The reason is I\'m always tired. For instance, I fell asleep at my desk yesterday.']),
    F('b1-hospital-compare', 'en-hospital', 'anna', 'en-b1-21', 'Bác sĩ hỏi bạn chọn tập vật lý trị liệu hay uống thuốc. So sánh và chọn.', 'Physical therapy or medicine — what would you prefer?', 'Tập vật lý trị liệu hay uống thuốc, bạn thích cách nào?',
      [['therapy', 'exercise', 'medicine', 'pills'], ['but', 'however', 'on the other hand', 'whereas'], ['prefer', 'choose', 'i\'d rather', 'i\'ll go with', 'better']],
      ['Medicine is faster, but therapy is safer in the long run, so I\'d prefer therapy.', 'Therapy takes more time; on the other hand, it has no side effects. I\'ll choose therapy.']),
    F('b1-work-disagree', 'work', 'nora', 'en-b1-22', 'Quản lý muốn họp mỗi sáng. Phản biện lịch sự và đề xuất họp 2 lần một tuần.', 'I think we should have a meeting every morning. Thoughts?', 'Tôi nghĩ ta nên họp mỗi sáng. Mọi người thấy sao?',
      [['i see', 'i understand', 'good point', 'i agree', 'that\'s true'], ['but', 'however', 'although'], ['twice', 'two times', '2 times'], ['week']],
      ['I see your point, but every day might be too much. How about twice a week?', 'That\'s true, we need to talk more. However, meeting twice a week would save time.'])
  ]);

  for (var k in ADD) {
    var L = G.LIFE && G.LIFE[k]; if (!L) continue;
    ADD[k].forEach(function (t) {
      L.talks.push(t);
      G.OK_VI = G.OK_VI || {};
      t.turns.forEach(function (u) { if (u.okVi) G.OK_VI[u.ok] = u.okVi; });
    });
  }
})();
