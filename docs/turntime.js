'use strict';

let onlineUntil=0,practiceUntil=0;
const clockLabel=seconds=>seconds?seconds+' 秒':'不限时';
const clockIcon='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13" r="8.5"/><path d="M12 8v5l3 2M10 1.5h4M18 6l2-2"/></svg>';
function turnField(seconds){
  return '<div class="time-field"><div><label for="turnSeconds">出牌时间</label><span><input id="turnSeconds" type="number" min="0" max="300" step="1" inputmode="numeric" value="'+esc(seconds)+'"> 秒</span></div>'+
    '<div class="time-presets">'+[15,30,60,0].map(n=>btn('timePreset',clockLabel(n),'','data-num="'+n+'" aria-pressed="'+(String(seconds)===String(n))+'"')).join('')+'</div>'+
    '<small>5～300 秒，0 不限时。超时托管，可随时接回。</small></div>';
}
function markTime(){
  const field=$('#turnSeconds');
  if(screen==='create')draft.turnSeconds=field.value;
  for(const b of modal.querySelectorAll('[data-do=timePreset]'))b.setAttribute('aria-pressed',+b.dataset.num===field.valueAsNumber);
}
function readSeconds(){
  const field=$('#turnSeconds'),seconds=field.valueAsNumber;
  if(Number.isInteger(seconds)&&(seconds===0||seconds>=5&&seconds<=300))return seconds;
  error('请填写 5～300 的整数，或填 0 不限时');
  field.focus();
  return null;
}
function setTiming(){
  if(state.home||live()&&!canManage(state))return;
  show('出牌时间',turnField(state.turnSeconds??(live()?30:0))+
    (state.game?.winner===null?'<p class="time-help">更改时长后，当前手重新计时。托管中的玩家可自行接回。</p>':'')+
    btn('applyTime','保存','primary wide','data-submit'),'timing');
}
function applyTime(){
  const turnSeconds=readSeconds();
  if(turnSeconds===null)return;
  if(live())return send('timing',{turnSeconds});
  if(state.turnSeconds!==turnSeconds){
    state.turnSeconds=turnSeconds;resetPracticeTime();
    save('solo',state);
  }
  dismiss();render();notice('出牌时间已设为'+clockLabel(turnSeconds));
}
function clockMarkup(s,compact=false){
  const body=clockIcon+'<span data-seconds></span>';
  const editable=!compact&&(!s.code||canManage(s));
  return editable?btn('setTiming',body,'turn-time','aria-label="调整出牌时间" title="调整出牌时间"'):
    '<span class="turn-time" role="timer">'+body+'</span>';
}
// The server owns online deadlines. A slow poll must not give the same turn more time.
function alignTurnTime(s,prev,entering){
  if(s.turnDeadline==null){onlineUntil=0;return;}
  const until=performance.now()+Math.max(0,s.turnDeadline-s.serverNow-(s.transitMs||0));
  const same=!entering&&s.code===prev?.code&&s.turnDeadline===prev.turnDeadline&&s.game?.turn===prev.game?.turn;
  onlineUntil=same&&onlineUntil?Math.min(onlineUntil,until):until;
}
function pausePractice(){
  if(practiceUntil&&state===solo&&solo){
    solo.leftMs=Math.max(0,practiceUntil-performance.now());
    practiceUntil=0;
  }
}
function resetPracticeTime(){
  practiceUntil=0;
  if(solo)delete solo.leftMs;
}
function armPractice(){
  if(!solo||state!==solo||modal.open||!myTurn()||autoPlay||!solo.turnSeconds)return;
  if(!practiceUntil)practiceUntil=performance.now()+(solo.leftMs??solo.turnSeconds*1000);
}
function updateClocks(){
  if(!state?.game||state.game.winner!==null)return;
  const actor=state.players[state.game.turn];
  const managed=live()?actor.autoPlay:myTurn()&&autoPlay;
  const practiceBot=!live()&&!myTurn();
  const limit=state.turnSeconds||0;
  const remaining=live()?onlineUntil-performance.now():practiceUntil?practiceUntil-performance.now():state.leftMs??limit*1000;
  if(!live()&&!modal.open&&myTurn()&&!managed&&limit&&practiceUntil&&remaining<=0){
    toggleAuto(true);notice('出牌超时，已开启托管');return;
  }
  const n=Math.max(0,Math.min(limit,Math.ceil(remaining/1000)));
  const value=managed?'托管':practiceBot?clockLabel(limit):!limit?'不限时':n+' 秒';
  for(const el of document.querySelectorAll('[data-seconds]')){
    if(el.textContent!==value)el.textContent=value;
    el.parentElement.classList.toggle('urgent',!!limit&&!managed&&!practiceBot&&n<=5);
  }
}
const timeActions={
  setTiming,applyTime,
  timePreset:(_,n)=>{$('#turnSeconds').value=n;markTime();}
};
setInterval(updateClocks,200);
