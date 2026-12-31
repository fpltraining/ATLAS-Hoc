/* The guide uses the existing level and physical school route. */
var G=window.G||{};
(function(){
  var el=G.el;
  G.openStartLang=function(lang,after){
    G.openPlacement(function(){if(after)after();if(!(G.isKid&&G.isKid()))G.studyGuide();},{first:true});
  };
  G.studyGuide=function(){
    var zh=G.lang()==='zh',level=G.studyLevel?G.studyLevel():1;
    var lesson=zh?(G.zhNextLesson&&G.zhNextLesson()):(G.nextLesson&&G.nextLesson());
    var title=lesson&&(lesson.label||lesson.title);
    var dlg=el('dialog.h-dialog.welcome-guide',{'aria-label':'Hướng dẫn vào lớp'});
    var steps=[
      ['Đến trường','Bấm “Đưa tôi đến trường” ở cuối bảng. Nhân vật sẽ đi theo đường đến trường. Nếu đang ở ngoài phố, anh chị cũng có thể bấm “Đến lớp” cạnh ghim chỉ đường.'],
      ['Mở bài học','Khi tới trường, chọn phòng có nhãn H'+level+'. Mở buổi học được gợi ý rồi bấm “1 · Học”. Có thể phóng to ảnh bằng cách chạm vào hình.'],
      ['Nghe và nói theo','Cô giáo sẽ đọc mẫu. Muốn nghe lại, bấm hình loa. Bấm hình con rùa để nghe chậm. Bấm “Tiếp” để sang thẻ sau.'],
      ['Luyện và kiểm tra','Học xong, chọn “2 · Luyện”, sau đó chọn “3 · Kiểm tra”. Khi trở lại, vào Sảnh để tiếp tục bài đang học.']
    ];
    dlg.appendChild(el('h2','Bắt đầu học từng bước'));
    dlg.appendChild(el('p', (zh?'Tiếng Trung':'Tiếng Anh')+' · H'+level+(title?' · '+title:'')));
    steps.forEach(function(x,i){dlg.appendChild(el('section',el('b',String(i+1)+'. '+x[0]),el('p',x[1])));});
    dlg.appendChild(el('div.welcome-actions',
      el('button.btn.seal',{onclick:function(){dlg.close();G.schoolTrip();}},'Đưa tôi đến trường'),
      el('button.btn',{onclick:function(){dlg.close();G.goLobby();}},'Về sảnh')));
    document.body.appendChild(dlg);
    dlg.addEventListener('close',function(){dlg.remove();});
    dlg.addEventListener('cancel',function(e){e.preventDefault();dlg.close();G.goLobby();});
    dlg.showModal();dlg.scrollTop=0;
  };
  G.welcomeTools=function(host){
    if(G.isKid&&G.isKid())return;
    var menu=el('div.welcome-tools',
      el('button.btn',{onclick:G.studyGuide},'Hướng dẫn vào lớp'),
      el('button.btn',{onclick:function(){G.openCreator(function(){G.goLobby();});}},'Đổi nhân vật'),
      el('button.btn',{onclick:function(){G.workPending=true;G.goCity(G.lang());}},'Đi làm thêm'));
    if(G.neighborSettings)menu.appendChild(el('button.btn',{onclick:G.neighborSettings},'Gặp bạn trên phố'));
    host.appendChild(menu);
  };
})();
