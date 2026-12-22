'use strict';

// The in-game dialog and the offline guide use exactly the same lessons.
function mountRulebook(root) {
  function tiles(ranks) {
    return '<span class="rb-cards">'+ranks.split(' ').map(r=>
      '<b class="'+(r==='王'?'rb-wild':'')+'">'+r+'</b>').join('')+'</span>';
  }
  function example(label,from,to,extra=''){
    return '<div class="rb-example"><strong>'+label+'</strong>'+tiles(from)+
      '<span class="rb-arrow" aria-label="可接">→</span>'+tiles(to)+(extra?'<span>或</span>'+tiles(extra):'')+'</div>';
  }
  function line(title,detail){
    return '<p><strong>'+title+'</strong>　'+detail+'</p>';
  }
  const lessons=[
    {
      title:'开局流程',heading:'谁先出完手牌，谁就赢',
      body:line('发牌','2～6 人共用 54 张牌，含大小王。庄家拿 6 张，其他人各拿 5 张，剩下的放在牌堆里。')+
        line('谁先出','人机首局你坐庄，好友房首局房主坐庄。庄家先出，按座号从小到大循环，跳过空座。本局赢家下一局坐庄。')+
        line('每轮把数','默认一轮 8 把。人机练习或房主开房时可手动填把数。打满后按累计积分排名，同分并列。新一轮从 0 分开始，中止的牌局不计把数。')+
        line('出牌时间','好友房默认每手 30 秒，房主可以改为 5～300 秒或不限时。超时后由电脑接管本把，点「接回」可继续自己打牌。下一把会恢复手动出牌。')+
        line('领出','每次领出可以选任意合法牌型，不能过牌。')+
        line('跟牌','可以接上最近一次打出的牌，也可以点「不出」。有人接上后，之前过牌的人轮到时仍能接。')+
        line('再领出','其他人都不要，只有最后出牌的人摸 1 张，再由他领出。牌堆空了就直接领出。谁先出完手牌，谁立即获胜。')+
        '<div class="rb-note">点手牌选中，再点取消。点「提示」轮换出牌方案。在「开始游戏」输入房间号可选「好友观战」，看到牌背、剩余张数、出牌记录与结算。</div>',
      question:'你过了，兰接上后还剩两张。其他人都不要，牌堆还有牌。谁摸牌？',
      answers:['只有兰摸 1 张','每人摸 1 张'],correct:0,
      why:'兰是最后出牌的人，所以只有她摸 1 张，接着由她领出。'
    },
    {
      title:'怎么接牌',heading:'同牌型、同张数，刚好大一级',
      body:'<div class="rb-order">3　4　5　6　7　8　9　10　J　Q　K　A　2</div>'+
        '<p>从小到大排列，花色不分大小。单张 2 可压任意更小的单张，对 2 可压任意更小的对子。炸弹可以压所有普通牌型。</p>'+
        '<div class="rb-chart">'+example('单张','5','6','2')+example('对子','8 8','9 9','2 2')+
        example('顺子','4 5 6','5 6 7')+example('连对','4 4 5 5','5 5 6 6')+'</div>'+
        line('顺子与连对','顺子至少 3 张，连对至少 2 对。只能用 3 到 A，不能带 2，也不能从 A 绕回 3。跟牌要整组往上移一级。'),
      question:'上家出 4、5、6，以下哪手能接？',
      answers:['6、7、8','5、6、7','5、6、7、8'],correct:1,
      why:'5、6、7 刚好大一级。6、7、8 跳了一级，四张顺子则多了一张。'
    },
    {
      title:'王和炸弹',heading:'王能补缺，双王一起出最大',
      body:line('百搭','大小王都能代替 3 到 A，不能代替 2。比如 7 加一张王是对 7，4、王、6 能凑成 4、5、6。')+
        line('单王','通常不能单出。只有牌堆已空、手里只剩一张王、又轮到你领出时，才能把它当单张 3 打完。')+
        line('炸弹','3 张及以上同点就是炸弹，可以跨牌型压普通牌。炸弹先比张数，张数相同再比点数，不限大一级。大小王单独组成双王炸，能压任何牌。')+
        '<div class="rb-chart">'+example('四张胜三张','A A A','3 3 3 3')+example('双王最大','2 2 2 2','王 王')+'</div>'+
        line('自动配王','有多种配法时，领出优先成炸，再看顺子、连对，同型取最高起点。跟牌优先凑能接上的普通牌型。'),
      question:'用 7 加两张王接 4、5、6，会算什么？',
      answers:['三张 7 炸','双王炸','顺子 5、6、7'],correct:2,
      why:'跟牌优先配成顺子，这手不翻倍。如果主动领出同样三张牌，才算三张 7 炸。'
    },
    {
      title:'补牌计分',heading:'每张 1 分，输家分别付给赢家',
      body:line('谁摸牌','其他人连续过牌后，只有最后出牌的人摸 1 张，其他人不摸。牌堆空了就没人摸。两种情况都由最后出牌的人继续领出。')+
        line('立即结束','有人出完手牌就直接结算，其他人不能再接，也不用补牌。好友房中途有人离桌，本局中止，不计分。')+
        line('全桌翻倍','每局从 ×1 开始。每次炸弹都让全桌 ×2，双王炸算一次，最后一手也算。春天或反春天让全桌再 ×2。')+
        line('春天','庄家赢，且其余玩家整局都没出过牌。')+
        line('反春天','非庄家赢，且庄家整局只出过一手。一手出多张也只算一次。')+
        line('个人翻倍','输家整局没打出过牌，自己再 ×2。每剩一张王再 ×2，剩双王 ×4。过牌和摸牌不算出牌。')+
        line('积分','每位输家付「剩余张数 × 全桌倍率 × 个人倍率」分，赢家收取全部。各种翻倍可以叠加，不封顶。')+
        '<div class="rb-note">三人局举例　庄家首手用 6 张顺子出完，触发春天。两家都没出过牌，各剩 5 张，没王的付 5 × 2 × 2 = 20 分，剩一张王的付 40 分。庄家共得 60 分。</div>',
      question:'本局炸过 2 次，没有春天或反春天。你出过牌，最后剩 3 张，其中有 1 张王。要付多少分？',
      answers:['12 分','24 分','48 分'],correct:1,
      why:'3 张牌是 3 分，两次炸弹使全桌 ×4，剩一张王再 ×2。你要付 3 × 4 × 2 = 24 分。'
    }
  ];
  root.innerHTML='<div class="rb-tabs" role="group" aria-label="规则分类">'+
    lessons.map((l,i)=>'<button type="button" data-lesson="'+i+'" aria-pressed="'+(i===0)+'">'+l.title+'</button>').join('')+
    '</div><div class="rb-pages">'+lessons.map((l,i)=>'<section aria-label="'+l.title+'"'+(i?' hidden':'')+'>'+
      '<h3>'+l.heading+'</h3>'+l.body+'<div class="rb-quiz"><h4><span>试一试</span>'+l.question+'</h4><div class="rb-options">'+
      l.answers.map((a,j)=>'<button type="button" data-answer="'+j+'" aria-pressed="false">'+a+'</button>').join('')+
      '</div><div class="rb-answer" role="status"></div></div></section>').join('')+'</div>';
  const tabs=root.querySelectorAll('[data-lesson]'), pages=root.querySelectorAll('section');
  const scroll=root.querySelector('.rb-pages');
  let current=0;
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-lesson')){
      current=Number(b.dataset.lesson);
      tabs.forEach((tab,i)=>{
        tab.setAttribute('aria-pressed',String(i===current));
        pages[i].hidden=i!==current;
      });
      scroll.scrollTop=0;
    }else if(b.hasAttribute('data-answer')){
      const page=pages[current], l=lessons[current], hit=Number(b.dataset.answer)===l.correct;
      page.querySelectorAll('[data-answer]').forEach(opt=>{
        opt.setAttribute('aria-pressed',String(opt===b));
        opt.classList.toggle('rb-wrong',opt===b&&!hit);
      });
      const result=page.querySelector('.rb-answer');
      result.textContent=(hit?'答对了！':'再想想。')+l.why;
      result.scrollIntoView({block:'nearest'});
    }
  });
}
