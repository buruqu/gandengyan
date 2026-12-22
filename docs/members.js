'use strict';

// Only a host snapshot includes the roster of spectators and the current deal identifier.
function canManage(s){
  return !!s?.code && !s.spectator && s.me===s.host && Array.isArray(s.watchers);
}
function lineupChanged(prev,next){
  return prev.players.length!==next.players.length||prev.players.some((p,i)=>p.id!==next.players[i].id);
}
function watcherTitle(s){
  return s.watcherNumber?'观众 '+s.watcherNumber:'观战中';
}
function watchersChanged(prev,s){
  return prev?.watchers?.length!==s.watchers?.length ||
    s.watchers?.some((w,i)=>w.id!==prev.watchers[i].id||w.online!==prev.watchers[i].online);
}
function memberButton(p,label,cls){
  return btn('pickMember',label,cls,'data-member="'+esc(p.id)+'" aria-label="移出'+esc(p.name||'观众 '+p.number)+'"');
}
function memberRow(p,host,controls,self=false){
  const watching=p.number!=null;
  const title=watching?'观众 '+p.number:p.name;
  const face=watching?'<span class="member-eye">'+icon('eye')+'</span>':portrait(p.avatar);
  const note=(watching?'观战':(p.slot+1)+' 号座 · '+p.score+' 分')+
    (p.online?' · 在线':' · 已离线')+(p.autoPlay?' · 托管中':'');
  const transfer=!watching&&p.online?btn('askTransfer','转让房主','member-transfer',
    'data-member="'+esc(p.id)+'" aria-label="转让房主给'+esc(title)+'"'):'';
  const control=host||self?'<span class="member-host">'+(host?(self?'房主 · 我':'房主'):'我')+'</span>':
    controls?'<div class="member-tools">'+transfer+memberButton(p,'移出','member-remove')+'</div>':'';
  return '<div class="member-row">'+face+'<div class="member-label"><b>'+esc(title)+'</b><small'+(p.online?'':' class="away"')+'>'+esc(note)+'</small></div>'+control+'</div>';
}
function membersHTML(s){
  const manage=canManage(s),count=manage?s.watchers.length:s.spectatorCount;
  return '<h3>'+icon('group')+'玩家 <small>'+s.players.length+' / '+GDY.MAX_PLAYERS+'</small></h3>'+
    s.players.map((p,i)=>memberRow(p,i===s.host,manage,i===s.me)).join('')+
    '<h3>'+icon('eye')+'观众 <small>'+count+'</small></h3>'+
    (!count?'<div class="member-empty">还没有人观战</div>':manage?s.watchers.map(w=>memberRow(w,false,true)).join(''):'');
}
function manageRoom(){
  if(!state.code)return;
  show(canManage(state)?'成员管理':'房间成员','<div class="members">'+membersHTML(state)+'</div>','members','member-dialog');
}
function memberById(s,id){
  if(!canManage(s)||s.players[s.host].id===id)return;
  return s.players.find(p=>p.id===id)||s.watchers.find(w=>w.id===id);
}
function kickRequest(s,id){
  const target=memberById(s,id);
  if(!target)return;
  const request={targetId:id,targetOnline:target.online};
  if(target.number==null)Object.assign(request,{matchNo:s.matchNo,gameNo:s.gameNo,dealId:s.dealId,
    phase:!s.game?'waiting':s.game.winner===null?'playing':'finished'});
  return request;
}
let memberChoice;
function askToRemove(b){
  const id=b.dataset.member,p=memberById(state,id);
  if(!p)return;
  const request=kickRequest(state,id);
  memberChoice={request,name:p.name,slot:p.slot,back:screen==='members'};
  const warning=p.number!=null?'移出观众不会影响牌局。':
    (request.phase==='playing'?'<strong>本把会立即中止，所有人本把不计分。</strong>':'')+
    '该玩家的房间积分会清除，其他人的已结算积分保留。';
  show('移出房间？',memberRow(p,false,false)+'<p class="member-warning">'+warning+'对方仍可重新加入。</p>'+
    '<div class="row">'+btn('cancelKick','取消','plain')+btn('confirmKick','确认移出','member-confirm','data-submit')+'</div>','kick','member-dialog');
  modal.querySelector('[data-do="cancelKick"]').focus({preventScroll:true});
}
function checkMemberChoice(){
  if(screen!=='kick'||!canManage(state))return false;
  const {request,name,slot}=memberChoice;
  const p=memberById(state,request.targetId);
  if(p && p.slot===slot && p.name===name &&
     JSON.stringify(kickRequest(state,p.id))===JSON.stringify(request))return true;
  manageRoom();
  error(p?'成员或牌局已变化，请重新确认':'该成员已离开房间');
  return false;
}
let transferChoice;
function askTransfer(b){
  const p=memberById(state,b.dataset.member);
  if(!p||p.number!=null||!p.online)return;
  transferChoice={id:p.id,slot:p.slot,name:p.name};
  show('转让房主？',memberRow(p,false,false)+
    '<p class="member-warning">对方将接管房间，你会成为普通玩家。牌局、积分和出牌计时保持不变。</p>'+
    '<div class="row">'+btn('manageRoom','取消','plain')+btn('confirmTransfer','确认转让','secondary','data-submit')+'</div>',
    'transfer','member-dialog');
  modal.querySelector('[data-do="manageRoom"]').focus({preventScroll:true});
}
function checkTransfer(){
  if(screen!=='transfer'||!canManage(state))return false;
  const p=memberById(state,transferChoice.id);
  if(p?.online&&p.slot===transferChoice.slot&&p.name===transferChoice.name)return true;
  manageRoom();
  error(!p?'对方已离开房间':!p.online?'对方已离线':'成员信息已变化，请重新确认');
  return false;
}
function requestCloseRoom(){
  if(!canManage(state))return;
  show('解散房间 '+esc(state.code)+'？',
    '<p class="member-warning"><strong>解散后所有人都会离开，房间积分和聊天记录将清空。</strong>进行中的牌局会立即中止，本把不计分。原房号和邀请链接将失效。</p>'+
    '<div class="row">'+btn('close','取消','plain')+btn('confirmCloseRoom','确认解散','member-confirm','data-submit')+'</div>',
    'closeRoom','member-dialog');
  modal.querySelector('.row [data-do="close"]').focus({preventScroll:true});
}
const memberActions={
  askTransfer,
  confirmTransfer:()=>{if(checkTransfer())send('transfer',{targetId:transferChoice.id});}
};
function refreshMembers(previous){
  if(!['members','kick','transfer','closeRoom'].includes(screen))return;
  if(screen!=='members'&&!canManage(state)){dismiss();return;}
  if(screen==='kick'){checkMemberChoice();return;}
  if(screen==='transfer'){checkTransfer();return;}
  if(screen==='closeRoom')return;
  if(previous&&canManage(previous)!==canManage(state)){manageRoom();return;}
  if(previous && previous.host===state.host && previous.spectatorCount===state.spectatorCount &&
     !watchersChanged(previous,state) && previous.players.length===state.players.length &&
     state.players.every((p,i)=>['id','slot','name','avatar','score','online','autoPlay'].every(k=>p[k]===previous.players[i][k])))return;
  const body=modal.querySelector('.modalBody'),scroll=body.scrollTop;
  const focus=document.activeElement?.dataset;
  body.querySelector('.members').innerHTML=membersHTML(state);
  body.scrollTop=scroll;
  if(focus?.member)Array.from(body.querySelectorAll('[data-member]')).find(el=>
    el.dataset.member===focus.member&&el.dataset.do===focus.do)?.focus({preventScroll:true});
}
function confirmKick(){
  if(checkMemberChoice())send('kick',memberChoice.request);
}
function cancelKick(){
  if(memberChoice?.back)manageRoom();else dismiss();
}
