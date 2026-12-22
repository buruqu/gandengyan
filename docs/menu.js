'use strict';
Object.assign(pathData,{
  gear:'<path d="M10 3l.6-1h3L15 5l2 .9 3-.8 1.6 2.8-2.1 2.3v3.6l2.1 2.3-1.6 2.8-3-.8-2 .9-1.4 3h-3.2L9 19l-2-.9-3 .8-1.6-2.8 2.1-2.3v-3.6L2.4 7.9 4 5.1l3 .8L9 5z"/><circle cx="12" cy="12" r="3.4"/>',
  home:'<path d="m2 11 10-9 10 9M5 9v12h5v-7h4v7h5V9"/>',
  next:'<path d="m9 5 7 7-7 7"/>',
  door:'<path d="M5 3h13v18H5M2 12h12m-4-4 4 4-4 4"/>',
  sliders:'<path d="M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11"/><circle cx="10" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>'
});
function homeState(){
  return {home:true,players:[{...profile,slot:0,score:0,online:true}],me:0,host:0,game:null};
}
function returnHome(msg){
  pausePractice();
  if(state===solo&&solo)save('solo',solo);
  clearTimeout(timer);clearTimeout(pendingResult);
  autoPlay=false;disconnected=false;resetSelection();seenResult='';
  state=homeState();dismiss();render();
  if(msg)notice(msg,3400);
}
function menuProfile(){
  return btn('profile',portrait(profile.avatar)+'<b>'+esc(profile.name==='我'?'我的资料':profile.name)+'</b>'+icon('edit'),'menu-profile','aria-label="修改昵称和头像"');
}
function drawHome(){
  table.className='home-table';
  const art='<div class="menu-art" aria-hidden="true"><div class="menu-cast cast-left">'+chibiArt(0,7)+'</div>'+
    '<div class="menu-fan">'+card({r:12,s:'D'})+card({r:13,s:'S'})+card({r:14,s:'H'})+'</div>'+
    '<div class="menu-cast cast-right">'+chibiArt(1,0)+'</div></div>';
  table.innerHTML='<section class="home-menu" aria-label="主菜单">'+art+
    '<div class="home-title">'+logo()+'</div><div class="cafe-mark">'+icon('note')+' RiNG 咖啡厅 '+icon('note')+'</div>'+
    '<div class="home-actions">'+btn('friends',icon('group')+'<b>开始游戏</b>'+icon('next'),'home-start')+
    btn('choice',icon('auto')+'<b>人机练习</b>'+icon('next'),'home-solo')+'</div></section>';
}
function menuLine(action,ic,label,side='',style=''){
  return btn(action,icon(ic)+'<b>'+label+'</b>'+(side?'<small>'+side+'</small>':'')+icon('next'),'setting-line '+style);
}
function openSettings(){
  show('设置','<div class="setting-list">'+
    (!state.spectator?menuLine('profile','edit','昵称与头像',esc(state.players[state.me].name)):'')+
    menuLine('theme','camera','牌桌场景',scene.light==='warm'?'暖光':'日光')+
    menuLine('sound',audioOn?'audio':'muted','游戏音效',audioOn?'已开启':'已关闭')+
    (document.fullscreenEnabled?menuLine('full','full','全屏显示',document.fullscreenElement?'已开启':'已关闭'):'')+
    menuLine('rules','book','玩法说明')+'</div>','preferences','hub-dialog');
}
function practiceMenu(){
  show('人机练习','<div class="setting-list">'+
    menuLine('close','play','继续游戏')+menuLine('choice','auto','新建练习')+
    menuLine('setTiming','history','出牌时间',clockLabel(state.turnSeconds))+
    menuLine('preferences','gear','设置')+menuLine('home','home','返回主菜单','保留进度')+'</div>','practiceMenu','hub-dialog');
}
function resumePractice(){
  if(!solo)return;
  state=solo;autoPlay=false;seenResult='';resetSelection();practiceUntil=0;
  dismiss();render();
}
function roomMenuBody(){
  const host=canManage(state),g=state.game;
  const members=state.players.length+' 人 · '+state.spectatorCount+' 观战';
  const active=g?.winner===null;
  const limit=state.matchOver?state.nextLimit:state.handLimit;
  return '<div class="room-summary"><span>房间 '+state.code+'</span><b>'+esc(state.players[state.host].name)+' · 房主</b></div>'+
    '<div class="setting-list">'+menuLine('invite','group','邀请好友')+
    menuLine('manageRoom','sliders',host?'成员管理':'房间成员',members)+
    (host?menuLine('setTiming','history','出牌时间',clockLabel(state.turnSeconds)):
      '<div class="setting-line">'+icon('history')+'<b>出牌时间</b><small>'+clockLabel(state.turnSeconds)+'</small></div>')+
    (host&&(!state.gameNo||state.matchOver)?menuLine('setHands','card',state.matchOver?'下一轮把数':'每轮把数',limit+' 把'):
      '<div class="setting-line">'+icon('card')+'<b>每轮把数</b><small>'+limit+' 把</small></div>')+
    (active&&!state.spectator?menuLine('auto','auto',autoPlay?'接回手牌':'开启托管'):'')+
    menuLine('preferences','gear','设置')+
    menuLine('leave','out',state.spectator?'退出观战':'离开房间','','danger-line')+
    (host?menuLine('closeRoom','close','解散房间','','danger-line'):'')+'</div>';
}
function roomMenu(){
  if(!live())return;
  show(state.game?'牌局管理':'房间管理',roomMenuBody(),'roomMenu','hub-dialog');
}
function refreshRoomMenu(prev){
  if(!live())return;
  if(screen==='roomMenu'){
    const body=modal.querySelector('.modalBody');
    const where=body.scrollTop,focus=document.activeElement?.dataset.do;
    if(!prev||state.host!==prev.host||state.turnSeconds!==prev.turnSeconds||state.spectatorCount!==prev.spectatorCount||
       state.nextLimit!==prev.nextLimit||state.players.length!==prev.players.length||state.game?.winner!==prev.game?.winner||
       state.players[state.host].name!==prev.players[prev.host]?.name||state.players[state.me]?.autoPlay!==prev.players[prev.me]?.autoPlay){
      roomMenu();modal.querySelector('.modalBody').scrollTop=where;
      if(focus)Array.from(modal.querySelectorAll('button')).find(b=>b.dataset.do===focus)?.focus({preventScroll:true});
    }
  }
  if(!canManage(state)&&['settings','timing','closeRoom'].includes(screen))dismiss();
}
const menuActions={roomMenu,preferences:openSettings,practiceMenu,resume:resumePractice,home:()=>returnHome()};
