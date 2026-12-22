'use strict';
const $ = q => document.querySelector(q);
const esc = v => String(v).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const pathData={
  eye:'<path d="M2 12Q12-4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  group:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 5a3.5 3.5 0 0 1 0 7m2 2q4 1 4 6"/>',
  card:'<rect x="8" y="4" width="12" height="17" rx="2" transform="rotate(10 14 12)"/><path d="M5 17l-3-12 9-2m3 7v5m-2.5-2.5h5"/>',
  book:'<path d="M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-4-2-10 1v14"/>',
  audio:'<path d="M11 3 5 8H2v8h3l6 5zM15 8q4 4 0 8m3-11q7 7 0 14"/>',
  muted:'<path d="M11 3 5 8H2v8h3l6 5zM16 9l6 6m0-6-6 6"/>',
  full:'<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  close:'<path d="M5 5l14 14M5 19 19 5"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  hint:'<path d="M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8H9Zm1 4h4"/>',
  out:'<path d="M9 3H4v18h5m-1-9h14m-6-6 6 6-6 6"/>',
  edit:'<path d="m3 21 1-5L17 3q1-1 2 0l2 2q1 1 0 2L8 20zm11-15 4 4"/>',
  history:'<path d="M3 11a9 9 0 1 1 2 7M2 5v6h6m4-4v6l3 2"/>',
  check:'<path d="m4 12 5 5 11-11"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',
  copy:'<rect x="8" y="8" width="12" height="14" rx="2"/><path d="M4 16H3V3h12v1"/>',
  auto:'<rect x="3" y="7" width="18" height="14" rx="4"/><path d="M12 7V3m-1 0h2M8 12v2m8-2v2m-6 3h4"/>',
  star:'<path fill="currentColor" stroke-width="1.4" d="M12 2l3.1 6.4 7.1 1-5.1 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5.1-5 7.1-1z"/>',
  camera:'<path d="M9 4h6l2 3h4v13H3V7h4z"/><circle cx="12" cy="13" r="4"/>',
  play:'<path stroke-width="1.3" fill="currentColor" d="M6 3v18l14-9z"/>',
  mic:'<circle cx="16" cy="8" r="5.7"/><path d="m10.5 8-8 11L5 21.5l11-8M12 4l8 8M7.3 14.5l2 2"/>',
  phones:'<path d="M3 15v-3a9 9 0 0 1 18 0v3"/><rect x="2" y="12" width="5" height="9" rx="2"/><rect x="17" y="12" width="5" height="9" rx="2"/>',
  note:'<path d="M9 17V5l12-3v12M9 9l12-3"/><ellipse cx="5.5" cy="18" rx="3.5" ry="3" fill="currentColor"/><ellipse cx="17.5" cy="15" rx="3.5" ry="3" fill="currentColor"/>',
  chat:'<path d="M21 11a9 8 0 0 1-9 8c-1.6 0-3-.3-4-.8L3 21l1.5-5.5A8 8 0 0 1 3 11a9 8 0 0 1 18 0Z"/><path d="M8 11h.1m3.9 0h.1m3.9 0h.1" stroke-width="2.5"/>',
  smile:'<circle cx="12" cy="12" r="9.5"/><path d="M8.5 9v1M15.5 9v1M8 14q4 5 8 0"/>',
  vinyl:'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="3"/><path d="M5.7 11a7 7 0 0 1 5-5.3M18.3 13a7 7 0 0 1-5 5.3"/>',
  keys:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M7 5v14m5-14v14m5-14v14"/><path d="M7 6v6m5-6v6m5-6v6" stroke-width="3.2"/>',
  drum:'<ellipse cx="12" cy="11" rx="10" ry="3"/><path d="M2 11v7c0 4 20 4 20 0v-7m-17 2 3 7 4-6 4 6 3-7M3 2l7 8M21 2l-6 8"/>'
};
function icon(name) {
  return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+pathData[name]+'</svg>';
}
const presets=['mic','phones','note','drum','vinyl','keys'];
const roles=['主唱','耳机','音符','鼓手','唱片','键盘','美竹兰','千早爱音','青叶摩卡','户山香澄','丸山彩','要乐奈',...troupe.map(n=>'Q版'+n)];
function portrait(a) {
  if(Number.isInteger(a)&&a>=12)return '<span class="avatar illustrated" title="'+troupe[a-12]+'">'+chibiArt(a-12)+'</span>';
  if(Number.isInteger(a)&&a>=6)return '<span title="'+roles[a]+'" class="avatar face face'+a+'"></span>';
  return Number.isInteger(a) ? '<span class="avatar av'+a+'">'+icon(presets[a])+'</span>' :
    '<span class="avatar"><img alt="" src="'+esc(a)+'"></span>';
}
function btn(id,content,cls='',attrs=''){
  return '<button type="button" data-do="'+id+'" class="'+cls+'" '+attrs+'>'+content+'</button>';
}
function tool(id,ic,label,hide=false){
  return btn(id,icon(ic)+(hide?'':'<span>'+label+'</span>'),'tool '+(hide?'round':''),'aria-label="'+label+'" title="'+label+'"');
}
function logo(){
  return '<div class="logo" aria-label="干瞪眼"><i>'+icon('star')+'</i><b>干瞪眼</b><span>'+icon('star')+'</span></div>';
}
const rank = r=>({11:'J',12:'Q',13:'K',14:'A',15:'2',16:'小王',17:'大王'})[r] || r;
const shapes={
  H:'M50 90C42 82 4 56 4 31C4 5 36-1 50 23C64-1 96 5 96 31C96 56 58 82 50 90Z',
  D:'M50 2 L88 50 50 98 12 50Z',
  S:'M50 3C44 12 5 36 5 58C5 79 31 89 45 70C44 83 39 89 30 94H70C61 89 56 83 55 70C69 89 95 79 95 58C95 36 56 12 50 3Z',
  C:'M50 4C30 4 22 25 35 41C11 34-5 58 10 75C20 86 38 81 45 69Q44 87 30 95H70Q56 87 55 69C62 81 80 86 90 75C105 58 89 34 65 41C78 25 70 4 50 4Z',
  J:'M50 0L61 34 96 24 74 53 97 80 61 72 50 100 39 72 3 80 26 53 4 24 39 34Z'
};
function card(c,playable=false) {
  const red=c.s==='H'||c.s==='D'||c.r===17, joker=c.s==='J';
  const suit='<svg class="pip" viewBox="0 0 100 100" fill="currentColor"><path d="'+shapes[c.s]+'"/></svg>';
  const corner='<span class="corner">'+(joker?'JOKER':rank(c.r)+suit)+'</span>';
  const content=corner+'<span class="middle">'+(joker?'<b>'+rank(c.r)+'</b>':suit)+'</span>'+corner;
  const label=({S:'黑桃',D:'方块',C:'梅花',H:'红桃',J:''})[c.s]+rank(c.r);
  const cls='card'+(red?' red':'')+(joker?' joker':'');
  return playable ? btn('select',content,cls,'data-id="'+c.id+'" aria-pressed="false" aria-label="'+label+'"') :
    '<span class="'+cls+'" aria-label="'+label+'">'+content+'</span>';
}
function cardsHTML(hand,playable=false) {
  const gap=hand.length>1?Math.min(6,27/(hand.length-1)):0;
  return hand.map((c,i)=>{
    const x=(i-(hand.length-1)/2)*gap;
    return '<span class="leaf" style="--tilt:'+(playable?x*.39:0)+'deg;--lift:'+(playable?x*x*.052:0)+'%;--i:'+i+'">'+card(c,playable)+'</span>';
  }).join('');
}
function backs(n) {
  const k=Math.min(n,7);
  return '<div class="backs" aria-label="剩 '+n+' 张">'+Array.from({length:k},(_,i)=>{
    const x=i-(k-1)/2;
    return '<span style="--angle:'+x*7+'deg;--rise:'+x*x*4+'%">'+icon('star')+'</span>';
  }).join('')+'<b>'+n+'</b></div>';
}
function playerHTML(i,pos,snap,action=''){
  const p=snap.players[i],g=snap.game,self=i===snap.me,active=g?.winner===null&&g.turn===i;
  const name='<span class="name">'+esc(p.name)+'</span>';
  return '<div data-player="'+i+'" class="player '+pos+(active?' current':'')+(!p.online?' offline':'')+'">'+
    '<div class="identity">'+(self?btn('profile',portrait(p.avatar)+'<i>'+icon('edit')+'</i>','profile','aria-label="修改昵称和头像" title="修改昵称和头像"'):canManage(snap)?memberButton(p,portrait(p.avatar),'member-face'):portrait(p.avatar))+
    (g?.dealer===i?'<strong class="dealer">庄</strong>':'')+
    '<div class="nametag">'+name+'<span class="score">'+icon('star')+p.score+'</span></div></div>'+
    (self?'':backs(g.hands[i].length))+(!p.online?'<span class="speech">离线</span>':action?'<span class="speech">'+action+'</span>':'')+'</div>';
}
