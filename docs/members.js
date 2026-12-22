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
function memberRow(p,host,controls){
  const watching=p.number!=null;
  const title=watching?'观众 '+p.number:p.name;
  const face=watching?'<span class="member-eye">'+icon('eye')+'</span>':portrait(p.avatar);
  const note=(watching?'观战':(p.slot+1)+' 号座 · '+p.score+' 分')+(p.online?'':' · 已离线');
  const control=!controls?'':host?'<span class="member-host">房主 · 我</span>':memberButton(p,'移出','member-remove');
  return '<div class="member-row">'+face+'<div class="member-label"><b>'+esc(title)+'</b><small'+(p.online?'':' class="away"')+'>'+esc(note)+'</small></div>'+control+'</div>';
}
function membersHTML(s){
  return '<h3>'+icon('group')+'玩家 <small>'+s.players.length+' / '+GDY.MAX_PLAYERS+'</small></h3>'+
    s.players.map((p,i)=>memberRow(p,i===s.host,true)).join('')+
    '<h3>'+icon('eye')+'观众 <small>'+s.watchers.length+'</small></h3>'+
    (s.watchers.length?s.watchers.map(w=>memberRow(w,false,true)).join(''):'<div class="member-empty">还没有人观战</div>');
}
function manageRoom(){
  if(!canManage(state))return;
  show('成员管理','<div class="members">'+membersHTML(state)+'</div>','members','member-dialog');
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
function refreshMembers(previous){
  if(screen!=='members'&&screen!=='kick')return;
  if(!canManage(state)){dismiss();return;}
  if(screen==='kick'){checkMemberChoice();return;}
  if(previous && !watchersChanged(previous,state) && previous.players.length===state.players.length &&
     state.players.every((p,i)=>['id','slot','name','avatar','score','online'].every(k=>p[k]===previous.players[i][k])))return;
  const body=modal.querySelector('.modalBody'),scroll=body.scrollTop;
  const focus=document.activeElement?.dataset.member;
  body.querySelector('.members').innerHTML=membersHTML(state);
  body.scrollTop=scroll;
  if(focus)Array.from(body.querySelectorAll('[data-member]')).find(el=>el.dataset.member===focus)?.focus({preventScroll:true});
}
function confirmKick(){
  if(checkMemberChoice())send('kick',memberChoice.request);
}
function cancelKick(){
  if(memberChoice?.back)manageRoom();else dismiss();
}
