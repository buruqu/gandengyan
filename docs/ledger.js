'use strict';

// Only render public actions, including when the viewer is a spectator.
const ledgerView=(()=>{
  const suits={S:'黑桃',H:'红桃',D:'方块',C:'梅花',J:''};
  function face(c){
    const joker=c.s==='J',red=c.s==='H'||c.s==='D'||c.r===17;
    const pip=joker?'':'<svg aria-hidden="true" viewBox="0 0 100 100"><path fill="currentColor" d="'+shapes[c.s]+'"/></svg>';
    return '<span class="ld-card'+(red?' ld-red':'')+(joker?' ld-joker':'')+'" aria-label="'+suits[c.s]+esc(rank(c.r))+'">'+
      esc(rank(c.r))+pip+'</span>';
  }
  function overview(s){
    const played=new Map();
    let round=1;
    for(const event of s.game.history){
      if(event.type==='draw')round++;
      if(event.type!=='play')continue;
      for(const c of event.cards){
        played.set(c.s+c.r,{card:c,round,name:s.players[event.seat].name,combo:event.combo.label});
      }
    }
    const cell=(suit,r)=>{
      const key=suit+r,hit=played.get(key),label=suits[suit]+rank(r);
      if(!hit)return '<span class="ld-slot" aria-label="'+label+'未出">'+(suit==='J'?label:'')+'</span>';
      const info=label+' · '+hit.name+' · 第 '+hit.round+' 轮 · '+hit.combo;
      return '<button type="button" class="ld-hit" data-piece="'+key+'" data-info="'+esc(info)+'" aria-label="'+esc(info)+'" aria-pressed="false">'+face(hit.card)+'</button>';
    };
    const ranks=Array.from({length:13},(_,i)=>i+3);
    const grid='<div class="ld-grid" role="group" aria-label="本把已出牌"><span></span>'+
      ranks.map(r=>'<b>'+rank(r)+'</b>').join('')+
      ['S','H','C','D'].map(suit=>'<span class="ld-suit'+('HD'.includes(suit)?' ld-red':'')+'" aria-label="'+suits[suit]+'"><svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="'+shapes[suit]+'"/></svg></span>'+
        ranks.map(r=>cell(suit,r)).join('')).join('')+'</div>';
    const foot='<div class="ld-foot"><div class="ld-kings">'+cell('J',16)+cell('J',17)+'</div>'+
      '<div class="ld-detail" role="status">'+(played.size?'点一张牌查看出牌人':'本把还没有人出牌')+'</div></div>';
    return {summary:'第 '+s.gameNo+' 把 · 已出 '+played.size+' 张',rows:grid+foot};
  }
  function selectPiece(root,piece){
    for(const b of root.querySelectorAll('[data-piece]'))b.setAttribute('aria-pressed',String(b===piece));
    root.querySelector('.ld-detail').textContent=piece.dataset.info;
  }
  function content(s,all){
    const game=s.game,rounds=[];
    let current=[],total=0;
    for(const entry of game.history){
      current.push(entry);
      if(entry.type==='play')total+=entry.cards.length;
      if(entry.type==='draw'){rounds.push(current);current=[];}
    }
    if(current.length)rounds.push(current);
    const name=e=>esc(s.players[e.seat].name);
    const rows=rounds.map((entries,i)=>{
      const end=entries.at(-1),done=end.type==='draw',won=!done&&game.winner!=null;
      const status=done?name(end)+' 拿下':won?name(end)+' 获胜':'进行中';
      const items=entries.map((e,j)=>{
        if(!all&&e.type!=='play')return '';
        const key=' data-ld-key="'+i+'-'+j+'"';
        if(e.type==='draw')return '<li class="ld-draw"'+key+'>'+(e.count?name(e)+' 摸 '+e.count+' 张':'牌堆已空，未摸牌')+'</li>';
        const player='<b class="ld-name'+(s.me===e.seat?' ld-me':'')+'">'+name(e)+(e.auto?'<small class="auto-tag">'+(e.timedOut?'超时托管':'托管')+'</small>':'')+'</b>';
        if(e.type==='pass')return '<li class="ld-pass"'+key+'>'+player+'<span>过牌</span></li>';
        return '<li class="ld-play"'+key+'>'+player+'<div class="ld-cards">'+e.cards.map(face).join('')+'</div>'+
          '<span class="ld-label">'+(!j?'<strong>领出</strong>':'')+esc(e.combo.label)+'</span></li>';
      }).join('');
      return '<section class="ld-round"><h3 data-ld-key="'+i+'"><span>第 '+(i+1)+' 轮</span><small>'+status+'</small></h3><ol>'+items+'</ol></section>';
    }).reverse().join('');
    return {summary:'第 '+s.gameNo+' 把 · 已出 '+total+' 张',rows:rows||'<div class="ld-empty">本把还没有人出牌</div>'};
  }
  function update(s,reset=false){
    const root=modal.querySelector('.ld-root');
    if(!root||!s.game)return;
    const list=root.querySelector('.ld-list');
    const showGrid=root.dataset.mode==='grid';
    const {summary,rows}=showGrid?overview(s):content(s,root.dataset.mode==='all');
    if(list.ledgerMarkup===rows&&root.querySelector('.ld-summary').textContent===summary)return;
    const selected=list.querySelector('[data-piece][aria-pressed="true"]')?.dataset.piece;
    const pos=list.scrollTop,top=list.getBoundingClientRect().top;
    const anchor=!reset&&pos>0&&Array.from(list.querySelectorAll('[data-ld-key]')).find(el=>el.getBoundingClientRect().bottom>top);
    const offset=anchor&&anchor.getBoundingClientRect().top-top;
    root.querySelector('.ld-summary').textContent=summary;
    list.innerHTML=rows;
    list.ledgerMarkup=rows;
    if(showGrid){
      list.scrollTop=0;
      const btn=selected&&list.querySelector('[data-piece="'+selected+'"]');
      if(btn)selectPiece(root,btn);
      return;
    }
    const next=anchor&&list.querySelector('[data-ld-key="'+anchor.dataset.ldKey+'"]');
    list.scrollTop=reset?0:next?list.scrollTop+next.getBoundingClientRect().top-list.getBoundingClientRect().top-offset:pos;
  }
  function open(s){
    const body='<div class="ld-root" data-mode="grid"><div class="ld-toolbar"><b class="ld-summary"></b>'+
      '<div class="ld-filters" role="group" aria-label="记录筛选">'+
      '<button type="button" data-ld-mode="grid" aria-pressed="true">全盘总览</button>'+
      '<button type="button" data-ld-mode="plays" aria-pressed="false">按轮回看</button>'+
      '<button type="button" data-ld-mode="all" aria-pressed="false">全部动作</button></div></div>'+
      '<div class="ld-list" tabindex="0" role="region" aria-label="本把各轮记录"></div></div>';
    show('出牌记录',body,'history','ledger-dialog');
    const root=modal.querySelector('.ld-root');
    root.ledgerState=s;
    root.addEventListener('click',event=>{
      const piece=event.target.closest('[data-piece]');
      if(piece)return selectPiece(root,piece);
      const button=event.target.closest('[data-ld-mode]');
      if(!button||button.dataset.ldMode===root.dataset.mode)return;
      root.dataset.mode=button.dataset.ldMode;
      for(const option of root.querySelectorAll('[data-ld-mode]'))option.setAttribute('aria-pressed',String(option===button));
      update(root.ledgerState,true);
    });
    update(s,true);
  }
  return {open,update,overview};
})();
function openLedger(state){ledgerView.open(state);}
function refreshLedger(state){
  if(screen!=='history'||!modal.open)return;
  const root=modal.querySelector('.ld-root');
  if(!root)return;
  root.ledgerState=state;
  ledgerView.update(state);
}
