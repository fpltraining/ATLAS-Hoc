/* Salon practice and optional paid shifts. The counter owns payroll. */
var G = window.G || (window.G = {});
(function () {
  var el=G.el, topics=G.nailTalk;
  var colors=['#b5193e','#f6aaca','#fff9ee','#d1a488','#70122c','#68baf5','#bca5f5','#92e5c5','#17171f','#deb456'];
  var customers=['Mia','Grace','Emma'], visitors=['小美','琳琳','小雨'];
  function sample(id,n){
    if(id===8||id===7||id===5||id===16){
      var sw=el('span.ns-tip.ns-t'+id+'.ns-v'+n,{'aria-hidden':'true'});
      if(id===8)sw.style.backgroundColor=colors[n];
      return sw;
    }
    if(id!==14&&id!==18)return null;
    var index=id===14?n:[0,1,4][n], left=id===18&&n!==1;
    var hand=el('span.ns-hand'+(left?'.ns-left':''),{'aria-hidden':'true'});
    for(var i=0;i<5;i++)hand.appendChild(el('i'+(i===index?'.active':'')));
    return hand;
  }
  G.nailStudio=function(root,box,paid,tier,valid,finish,exit){
    var zh=G.lang()==='zh',col=zh?2:1,step=0,client=0,current=0;
    var sets=[
      [[4,5,7,8,11,25],[3,8,9,14,15,25],[2,21,22,20,26,27]],
      [[2,17,5,7,11,25],[3,18,19,20,26,27],[23,8,14,15,16,25]],
      [[2,23,8,10,11,25],[3,5,7,13,19,20],[18,25,26,27,23,2]]
    ];
    var work=sets[paid%sets.length].map(function(a){return a.slice(0,tier+3);});
    // Safety and checkout are terminal steps, never followed by more work.
    if(paid%3===2)work[2]=[2,23,18,25,26,27].slice(0,tier+3);
    function btn(text,fn,primary){
      return el('button.h-action'+(primary?'.primary':''),{type:'button',onclick:function(){
        if(!valid()||!root.contains(this)||this.disabled)return;
        fn.call(this);
      }},text);
    }
    function play(lines){
      if(!valid())return;
      G.teach(lines.map(function(line){
        var lang=zh?'zh':'en',text=line[col];
        return {text:text,lang:lang,file:'sfx/nails/'+G.audioKey(lang,text)+'.mp3?v=204'};
      }));
    }
    function reset(){
      G.hush();current++;root.textContent='';box.scrollTop=0;
    }
    function line(role,text,translate){
      var node=el('div.ns-speech',el('small',role),el('b',text[col]),translate?el('span',text[0]):null);
      node.appendChild(btn('Nghe',function(){play([text]);}));
      return node;
    }
    function home(){
      reset();
      root.appendChild(el('div.ns-sign',el('b','Tiệm nail'),el('span',(zh?'Tiếng Trung':'Tiếng Anh')+' · '+paid+' ca đã nhận lương')));
      root.appendChild(el('p.h-note','Phục vụ 3 khách. Nghe yêu cầu, chọn đúng thao tác rồi gặp Minh nhận lương. Rời ca giữa chừng sẽ phải làm lại.'));
      root.appendChild(btn('Bắt đầu ca · +'+(45+15*(tier-1))+' xu',function(){step=0;client=0;serve();},true));
      root.appendChild(btn('Quay lại',exit));
      root.appendChild(el('h3','Sổ tay hội thoại'));
      root.appendChild(el('p.h-note','Chọn chủ đề để nghe hai vai, xem nghĩa và tập trả lời. Phần này không tính lương.'));
      var menu=el('div.ns-grid');
      topics.forEach(function(t,i){menu.appendChild(btn(t[0],function(){study(i);}));});
      root.appendChild(menu);
    }
    function study(id){
      var set=topics[id],reverse=id>=28;
      reset();root.appendChild(btn('‹ Tiệm nail',home));
      root.appendChild(el('h3',set[0]));
      root.appendChild(line(reverse?'Khách':'Bạn · Thợ',set[1],true));
      root.appendChild(el('p.h-note',reverse?'Chọn lời đáp phù hợp với dịch vụ của tiệm.':'Chạm vào câu trả lời để nghe trọn lượt thoại.'));
      var menu=el('div.ns-options');
      set.slice(2).forEach(function(row,n){
        var b=btn('',function(){play([set[1],row]);});
        var visual=sample(id,n);
        if(visual)b.appendChild(visual);
        b.appendChild(el('span',el('b',row[col]),el('small',row[0])));
        menu.appendChild(b);
      });
      root.appendChild(menu);play([set[1]]);
    }
    function serve(){
      reset();
      var id=work[client][step],set=topics[id],rows=set.slice(2),turn=current;
      var target=Math.floor(Math.random()*rows.length);
      if(id===12&&rows.length>4)target=target%4;
      var request=rows[target],pair=[set[1],request],done=false;
      var name=(zh?visitors:customers)[client];
      root.appendChild(el('div.ns-top',el('b',name+' · Khách '+(client+1)+'/3'),btn('Rời ca',home)));
      root.appendChild(el('p.h-note',set[0]+' · Bước '+(step+1)+'/'+work[client].length));
      root.appendChild(line('Bạn · Thợ',set[1],true));
      var guest=line(name,request,false);
      root.appendChild(guest);
      var stop=id===20&&target===2;
      var options=el('div.ns-grid'),feedback=el('p.ns-feedback',{role:'status'},'Khách muốn gì? Chọn đúng yêu cầu để tiếp tục.');
      var choices=G.shuffle(rows.map(function(_,i){return i;}).filter(function(i){return i!==target;})).slice(0,Math.min(5,rows.length-1));
      choices.push(target);
      G.shuffle(choices).forEach(function(n){
        var text=id===20?['Tiếp tục','Nhẹ tay hơn','Dừng ngay'][n]:rows[n][0];
        var b=btn('',function(){
          if(done||turn!==current)return;
          if(n!==target){
            this.disabled=true;feedback.textContent='Nghe lại nhé. Khách nói “'+request[col]+'”';
            play([request]);return;
          }
          done=true;guest.appendChild(el('span',request[0]));
          var response=G.nailFollow[stop?2:id===20&&target===1?3:id===25&&target<2?4:id===27?5:0];
          options.textContent='';feedback.textContent=stop?'Đã dừng thao tác theo yêu cầu của khách.':'Đúng yêu cầu · '+text;
          root.appendChild(line('Bạn · Thợ',response,true));play([response]);
          var last=stop||step+1===work[client].length;
          root.appendChild(btn(last?(client===2?'Hoàn thành ca':'Đón khách tiếp theo'):'Tiếp tục',function(){
            if(turn!==current)return;
            if(last){client++;step=0;}else step++;
            if(client===3){G.hush();current++;finish();return;}
            serve();
          },true));
          root.lastChild.scrollIntoView({block:'nearest'});
        });
        var visual=sample(id,n);
        if(visual)b.appendChild(visual);
        b.appendChild(el('span',text));options.appendChild(b);
      });
      root.appendChild(feedback);root.appendChild(options);play(pair);
    }
    home();
  };
})();
