'use strict';

// Spectator snapshots deliberately contain no private card faces.
function watchBoard(state) {
  const {players,game:g}=state, n=players.length, ended=g.winner!==null, last=g.last;
  const seats={2:['s','n'],3:['s','nw','ne'],4:['s','w','n','e'],
    5:['s','sw','nw','ne','se'],6:['s','sw','nw','n','ne','se']}[n];
  const player=(p,i)=>{
    const active=!ended&&i===g.turn, won=i===g.winner;
    const passed=last&&i!==last.seat&&(i-last.seat+n)%n<=g.passes;
    const action=won?'胜出':active?'出牌中':passed?'不出':'';
    const score=(p.score>0?'+':'')+p.score;
    const label=(p.slot+1)+' 号座 · '+p.name;
    return '<div class="watchSeat ws-'+seats[i]+(active?' current':'')+(won?' won':'')+'" title="'+esc(label)+'">'+
      '<div class="watchFace">'+portrait(p.avatar)+
        (g.dealer===i?'<strong class="watchDealer">庄</strong>':'')+
        '<small class="watchNumber">'+(p.slot+1)+'</small></div>'+
      '<div class="watchInfo"><b>'+esc(p.name)+'</b><span>'+icon('star')+score+'</span></div>'+
      '<div class="watchHand">'+backs(g.hands[i].length)+'</div>'+
      '<div class="watchTags">'+(!p.online?'<span class="lost">离线</span>':'')+
        (action?'<span>'+action+'</span>':'')+'</div></div>';
  };
  const onTable=last?'<div class="showcase" style="--count:'+last.cards.length+'">'+cardsHTML(last.cards)+'</div>'+
    '<div class="lastLabel"><b>'+esc(players[last.seat].name)+'</b><span>'+esc(last.combo.label)+'</span></div>':'';
  const name=players[ended?g.winner:g.turn].name;
  const eye='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12Q12-4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/></svg>';
  return '<div class="watchArena">'+players.map(player).join('')+
    '<div class="center watchCenter">'+onTable+
    '<div class="watchTurn" role="status">'+icon(ended?'star':'play')+'<b>'+esc(name)+'</b>'+
    (ended?'获胜':last?'接牌':'领出')+'</div></div></div>'+
    '<div class="watchFooter"><strong>'+eye+'观战中</strong>'+
    btn('history',icon('history')+'记录','mini')+
    (ended?btn('finish','查看结算','mini'):'')+
    (ended&&n<GDY.MAX_PLAYERS?btn('takeSeat','选座加入','mini watchJoin'):'')+'</div>';
}
