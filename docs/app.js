'use strict';
const modal=$('#modal'), table=$('#table'), bar=$('#bar');
const read=(key,def=null,local=false)=>{
  try{return JSON.parse((local?localStorage:sessionStorage).getItem('ring.v1.'+key))??def;}catch{return def;}
};
function save(key,value,local=false){
  try{(local?localStorage:sessionStorage).setItem('ring.v1.'+key,JSON.stringify(value));}catch{}
}
let profile=read('profile',{name:'我',avatar:12},true);
let audioOn=read('sound',true,true),autoPlay=false, audioContext;
let state,solo=read('solo'),room=read('room'),busy=false,disconnected=false;
let selected=[],hintIndex=0,timer,noticeTimer,screen='',draft,viewRoom,chosenSlot=0;
let seenResult='', pendingResult,soloCount=3;
const DEFAULT_HANDS=8;
if(solo){
  solo.handLimit??=Math.max(DEFAULT_HANDS,solo.gameNo);
  solo.matchNo??=1;
  solo.completed=solo.gameNo-Number(solo.game.winner===null);
  solo.matchOver=solo.completed>=solo.handLimit;
}
const isFile=location.protocol==='file:';
// The Pages build pins this value. Never take a service URL from an invitation.
const service=$('meta[name="ring-service"]')?.content||'';
let readyUntil=0, polling=false, connecting;
const live=()=>!!state?.code;
const myTurn=()=>state?.game?.winner===null && state.game.turn===state.me;
const seatSlots=Array.from({length:GDY.MAX_PLAYERS},(_,i)=>i);
const avatarSet=[...troupe.map((_,i)=>12+i),6,7,8,9,10,11,0,1,2,3,4,5];
let connectionEpoch=0;
function sound(kind='tick'){
  if(!audioOn||!window.AudioContext)return;
  try{
    const ctx=audioContext??=new AudioContext();
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    const notes=({win:[523,659,784,1047],loss:[523,440,349],tick:[740],draw:[440,660],play:[390,587],pass:[330],hint:[658,784]})[kind];
    notes.forEach((f,i)=>{
      const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+i*.085;
      osc.type='sine'; osc.frequency.value=f;
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.065,t+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.2);
      osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.22);
    });
  }catch{}
}
function notice(msg,duration=2200){
  clearTimeout(noticeTimer);
  const el=$('#notice');el.textContent=msg;el.classList.toggle('show',!!msg);
  noticeTimer=setTimeout(()=>el.classList.remove('show'),duration);
}
function error(msg){
  const e=$('#error');
  if(e&&modal.open){e.textContent=msg;e.hidden=false;}
  else notice(msg);
}
function resetSelection(){selected=[];hintIndex=0;}
const others=['小桃','千夏','音羽','小葵','小堇','铃音',...nicknames.slice(0,6),...nicknames];
function localGame(n,next=false,limit=DEFAULT_HANDS,newMatch=false,turnSeconds=next?solo.turnSeconds||0:0){
  resetPracticeTime();
  const members=avatarSet.filter(a=>a!==profile.avatar&&others[a]!==profile.name&&!(profile.avatar>=6&&profile.avatar<12&&a===profile.avatar+6)).slice(0,n-1);
  const players=next?solo.players:[profile,...members.map(a=>({name:others[a],avatar:a}))].map((p,i)=>({...p,slot:i,score:0,online:true}));
  players[0]={...players[0],...profile};
  const dealer=next?solo.game.winner:0;
  if(newMatch)players.forEach(p=>p.score=0);
  const continuing=next&&!newMatch;
  solo={players,me:0,host:0,turnSeconds,gameNo:continuing?solo.gameNo+1:1,
    handLimit:continuing?solo.handLimit:limit,matchNo:next?solo.matchNo+Number(newMatch):1,
    completed:continuing?solo.completed:0,matchOver:false,game:GDY.create(n,dealer)};
  autoPlay=false;seenResult='';resetSelection();state=solo;
  save('solo',solo);render();
}
async function waitForService(signal){
  if(!service||Date.now()<readyUntil)return;
  if(service==='pending')throw Object.assign(Error('好友房暂未开放，请先体验人机练习'),{status:503});
  // Only retry harmless probes. Never replay a move, room creation or message.
  const start=Date.now();
  let delay=1000;
  while(!signal.aborted && Date.now()-start<95000){
    const request=new AbortController(),abort=()=>request.abort();
    const timer=setTimeout(abort,10000);
    signal.addEventListener('abort',abort,{once:true});
    try{
      const ping=await fetch(service+'/healthz',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:request.signal});
      if(ping.ok&&(await ping.json()).ok===true){readyUntil=Date.now()+60000;return;}
    }catch{}finally{clearTimeout(timer);signal.removeEventListener('abort',abort);}
    if(!signal.aborted)await new Promise(resolve=>{
      const done=()=>{clearTimeout(t);signal.removeEventListener('abort',done);resolve();};
      const t=setTimeout(done,delay);
      signal.addEventListener('abort',done,{once:true});
    });
    delay=Math.min(6000,delay+1000);
  }
  if(signal.aborted)throw Object.assign(Error('已取消'),{cancelled:true});
  throw Object.assign(Error('暂时连不上好友房，请稍后重试'),{status:503});
}
async function api(action,data){
  const box=modal.open&&['create','preview','join','watch'].includes(action)?modal.querySelector('.modalBody'):null;
  const probe=new AbortController();
  let progress;
  if(service && Date.now()>=readyUntil && box){
    connecting?.abort();connecting=probe;
    progress=document.createElement('p');
    progress.className='caption';
    progress.setAttribute('role','status');
    progress.textContent='正在连接好友房，首次打开可能需要约一分钟…';
    box.prepend(progress);
  }
  try{await waitForService(probe.signal);}finally{progress?.remove();if(connecting===probe)connecting=null;}
  if(probe.signal.aborted||box&&(!box.isConnected||!modal.open))
    throw Object.assign(Error('已取消'),{cancelled:true});
  const sentAt=performance.now();
  const res=await fetch(service+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),
    credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(service?15000:9000)});
  if(!res.headers.get('content-type')?.includes('application/json')){
    readyUntil=0;
    throw Object.assign(Error('暂未收到好友房确认，请检查房间状态'),{status:503});
  }
  const snap=await res.json();
  if(Number.isFinite(snap.serverNow))snap.transitMs=Math.min(1800,(performance.now()-sentAt)/2);
  readyUntil=Date.now()+60000;
  if(!res.ok)throw Object.assign(Error(snap.error),{status:res.status});
  return snap;
}
function goSolo(msg){
  connectionEpoch++;room=null;save('room',null);autoPlay=false;disconnected=false;
  returnHome(msg);
}
function accept(snap,entering=false){
  const prev=state,old=prev?.game,g=snap.game;
  // A quick restart after an interrupted deal can skip the lobby between two polls.
  const changedGame=entering||!live()||prev.matchNo!==snap.matchNo||prev.gameNo!==snap.gameNo||
    !!old!==!!g||prev.spectator!==snap.spectator||(old&&g&&lineupChanged(prev,snap));
  if(!entering&&live()&&snap.code===prev.code&&snap.version<prev.version)return;
  if(Number.isFinite(snap.serverNow))alignTurnTime(snap,prev,entering);
  const changed=changedGame||snap.turnDeadline!==prev?.turnDeadline||snap.turnSeconds!==prev?.turnSeconds||snap.version!==prev?.version||snap.spectatorCount!==prev?.spectatorCount||disconnected||
    snap.players.some((p,i)=>p.online!==prev?.players[i]?.online||p.autoPlay!==prev?.players[i]?.autoPlay);
  if(!changed){
    // A watcher can be replaced between two polls without changing the count or the game.
    if(watchersChanged(prev,snap)){
      state={...prev,watchers:snap.watchers};
      refreshMembers(prev);
    }
    tableChat.sync(snap);return;
  }
  if(changedGame){
    dismiss();autoPlay=false;seenResult='';resetSelection();
    if(g)sound('draw');
  }else if(g&&g.history.length!==old.history.length){
    resetSelection();sound(g.history.at(-1)?.type);
  }
  const managed=!!snap.players[snap.me]?.autoPlay;
  if(managed!==autoPlay){
    resetSelection();
    if(managed&&!entering&&g?.history.some((e,i)=>i>=(old?.history?.length||0)&&e.timedOut&&e.seat===snap.me))notice('出牌超时，已开启托管',3300);
    autoPlay=managed;
  }
  state=snap;room={code:snap.code,token:snap.token};save('room',room);
  disconnected=false;render();refreshMembers(prev);
  if(screen==='end'&&prev.host!==snap.host&&g?.winner!=null)finish(true);
  if(screen==='roomMenu'||screen==='timing'||screen==='settings')refreshRoomMenu(prev);
}
async function sync(){
  if(!room||busy||isFile||polling)return;
  polling=true;
  const epoch=connectionEpoch;
  try{
    const snap=await api('sync',room);
    if(epoch===connectionEpoch&&!busy)accept(snap);
  }catch(e){
    if(epoch!==connectionEpoch||busy)return;
    if(e.status===401||e.status===404)goSolo(e.message);
    else if(!disconnected){disconnected=true;render();notice('连接中断，正在重连…');}
  }finally{polling=false;}
}
async function send(action,data={}){
  if(busy)return;
  busy=true;connectionEpoch++;
  const actionBtn=modal.querySelector('[data-submit]');
  if(actionBtn)actionBtn.disabled=true;
  try{
    const payload=action==='join'&&state.spectator?{...data,watchToken:room.token}:{...room,...data};
    const snap=await api(action,payload);
    if(action==='leave'||action==='closeRoom'){goSolo(action==='leave'?'已返回主菜单':'房间已解散');return;}
    if(action==='create'||action==='join'||action==='profile')remember(snap.players[snap.me]);
    if(action!=='act')dismiss();
    accept(snap,['create','join','watch'].includes(action));
    if(action==='kick')notice('已移出该成员');
    if(action==='transfer')notice('已转让房主');
    if(action==='timing')notice('出牌时间已设为'+clockLabel(snap.turnSeconds));
    if(action==='auto')notice(autoPlay?'已开启托管':'已接回手牌');
  }catch(e){
    if(e.cancelled)return;
    if(room&&(e.status===401||e.status===404))goSolo(e.message);
    else {
      if(action==='transfer'&&e.status===409&&screen==='transfer')manageRoom();
      if(action==='kick'&&e.status===409&&screen==='kick')manageRoom();
      if(action==='join'&&e.status===409&&viewRoom&&e.message.includes('座位')){
        try{const info=await api('preview',{code:viewRoom.code});viewRoom=info;pickAvailable();edit('join');}catch{}
      }
      error(e.status?e.message:'未收到确认，请检查连接和房间状态');
    }
  }finally{
    busy=false;if(actionBtn)actionBtn.disabled=false;
    if(live())schedule();
  }
}
function remember(p){
  profile={name:p.name,avatar:p.avatar};save('profile',profile,true);
  if(state?.home)Object.assign(state.players[0],profile);
  if(!solo)return;
  Object.assign(solo.players[0],profile);
  for(const bot of solo.players.slice(1)){
    if(bot.name!==profile.name&&others[bot.avatar]!==others[profile.avatar])continue;
    const a=avatarSet.find(id=>!solo.players.some(p=>p.name===others[id]||others[p.avatar]===others[id]));
    if(a!=null)Object.assign(bot,{name:others[a],avatar:a});
  }
  save('solo',solo);
}
function toggleAuto(force){
  if(live()){
    if(!state.spectator&&state.game?.winner===null)send('auto',{enabled:force??!autoPlay});
    return;
  }
  resetPracticeTime();
  autoPlay=force??!autoPlay;resetSelection();render();
}
function schedule(){
  clearTimeout(timer);
  const g=state?.game;
  if(live()||!g||g.winner!==null||disconnected||busy||modal.open)return;
  armPractice();
  const computer=!live()&&g.turn!==state.me;
  if(!computer&&!(autoPlay&&myTurn()))return;
  timer=setTimeout(()=>{if(state.game===g)act(GDY.bot(g));},Math.max(motionTable.delay()+460,computer?(state.players.length>=5?780:960):815));
}
function act(ids){
  const g=state.game;if(busy||!g||g.winner!==null)return;
  if(motionTable.delay()>0){clearTimeout(timer);timer=setTimeout(()=>{if(state.game===g&&!modal.open)act(ids);else schedule();},motionTable.delay()+20);return;}
  if(live()){if(myTurn())send('act',{ids,version:state.version});return;}
  try{
    GDY.act(g,g.turn,ids);resetPracticeTime();sound(g.history.at(-1).type);
    if(g.winner!==null){
      state.players.forEach((p,i)=>p.score+=g.delta[i]);
      state.completed=state.gameNo;
      state.matchOver=state.completed>=state.handLimit;
    }
    save('solo',solo);resetSelection();render();
  }catch(e){error(e.message);}
}
function show(title,body,kind,extra=''){
  connecting?.abort();
  pausePractice();tableChat.close();screen=kind;clearTimeout(pendingResult);
  modal.className=extra;
  modal.innerHTML='<div class="paper"><div class="modalHead"><h2 id="title">'+title+'</h2>'+tool('close','close','关闭',true)+'</div><div class="modalBody">'+body+'<div id="error" role="alert" hidden></div></div></div>';
  if(live()&&state.game?.winner===null&&kind!=='rules'){
    modal.querySelector('.modalHead h2').insertAdjacentHTML('afterend',clockMarkup(state,true));
    updateClocks();
  }
  if(!modal.open)modal.showModal();
  modal.querySelector('.modalBody').scrollTop=0;schedule();
}
function dismiss(){
  connecting?.abort();
  if(modal.open)modal.close();
  screen='';schedule();
}
function notes(){openLedger(state);}
function handProgress(s=state){
  return '第 '+s.gameNo+' / '+s.handLimit+' 把';
}
function handField(value,label='每轮把数'){
  return '<div class="hand-field"><label for="handLimit">'+label+'</label><span>'+
    btn('stepHands','−','','data-num="-1" aria-label="减少一把"')+
    '<input id="handLimit" type="number" inputmode="numeric" min="1" step="1" required value="'+esc(value)+'">'+
    btn('stepHands','＋','','data-num="1" aria-label="增加一把"')+'</span></div>';
}
function readLimit(){
  const field=$('#handLimit'),value=field.valueAsNumber;
  if(!Number.isSafeInteger(value)||value<1){
    error('每轮把数请填写大于 0 的整数');field.focus();return null;
  }
  return value;
}
function setHands(){
  show('设置把数',handField(state.nextLimit||state.handLimit,state.matchOver?'下一轮把数':'每轮把数')+
    btn('applyHands','保存','primary wide','data-submit'),'settings');
}
function playAgain(){
  const fresh=state.matchOver;
  const handLimit=fresh?readLimit():state.handLimit;
  if(!handLimit)return;
  if(live())send('start',fresh?{newMatch:true,handLimit}:{});
  else{dismiss();localGame(state.players.length,true,handLimit,fresh);sound('draw');}
}
function scoreRows(g){
  const tally=g.settlement;
  const order=state.players.map((_,i)=>i);
  if(state.matchOver)order.sort((a,b)=>state.players[b].score-state.players[a].score);
  else order.sort((a,b)=>Number(b===g.winner)-Number(a===g.winner));
  return order.map(i=>{
    const p=state.players[i],won=i===g.winner, line=tally?.lines[i];
    const name=esc(p.name),signed=(g.delta[i]>0?'+':'')+g.delta[i];
    const badges=[state.matchOver&&won?'本把胜':'',i===g.dealer?'庄':'',i===state.me?'我':''].filter(Boolean);
    const place=state.matchOver?'<strong class="tally-rank">'+(1+order.findIndex(j=>state.players[j].score===p.score))+'</strong>':'';
    let detail=won?'收取其余 '+(order.length-1)+' 家积分':'剩 '+g.hands[i].length+' 张';
    if(!won&&line){
      const reasons=[];
      if(line.noPlayFactor>1)reasons.push('未出牌 ×'+line.noPlayFactor);
      if(line.jokerFactor>1)reasons.push('剩 '+line.jokers+' 王 ×'+line.jokerFactor);
      detail='剩 '+line.cards+' 张 × '+line.multiplier+' 倍';
      if(reasons.length)detail+='<small>'+reasons.join(' · ')+'</small>';
    }
    return '<div class="tally-player'+((state.matchOver?p.score===state.players[order[0]].score:won)?' won':'')+'">'+place+portrait(p.avatar)+
      '<div class="tally-main"><div class="tally-name"><b title="'+name+'">'+name+'</b>'+
      badges.map(t=>'<i>'+t+'</i>').join('')+'</div><div class="tally-detail">'+detail+'</div></div>'+
      '<div class="tally-points'+(won?' paid':'')+'"><strong>'+signed+'</strong><small>累计 '+p.score+' 分</small></div></div>';
  }).join('');
}
function scoreHeader(g){
  const s=g.settlement;
  if(!s)return '<p class="caption">第 '+state.gameNo+' 局 · 原结算记录 · 倍率 ×'+g.multiplier+'</p>';
  const items=[];
  if(s.bombs)items.push('炸弹 '+s.bombs+' 次 ×'+s.bombFactor);
  if(s.spring)items.push(s.spring+' ×'+s.springFactor);
  return '<div class="tally-header"><b>'+handProgress()+'</b><span>每张 1 分</span><strong>全桌 ×'+g.multiplier+'</strong></div>'+
    (items.length?'<div class="tally-bonus">'+items.map(t=>'<span>'+t+'</span>').join('')+'</div>':'');
}
function finish(silent=false){
  const g=state.game;
  if(!g||g.winner===null)return;
  autoPlay=false;seenResult=(state.code||'local')+state.gameNo;
  const win=g.winner===state.me;
  if(!silent)sound(win?'win':'loss');
  const rows=scoreRows(g);
  const canStart=state.me===state.host,ended=state.matchOver;
  const title=ended?'第 '+state.matchNo+' 轮 · 最终排名':win?'你赢了！':esc(state.players[g.winner].name)+' 获胜';
  const again=state.spectator?(state.players.length<GDY.MAX_PLAYERS?btn('takeSeat','选座加入','primary'):''):
    canStart?btn('again',ended?'开始新一轮':'再来一局','primary','data-submit'):btn('close','等待房主开局','primary','disabled');
  show(title,scoreHeader(g)+(ended?'<div class="rank-note">按累计积分排名 · 同分并列</div>':'')+rows+
    (canStart&&ended?handField(state.nextLimit||state.handLimit,'新一轮把数')+'<div class="rank-note">新一轮积分从 0 开始</div>':'')+
    '<div class="row">'+btn('close','查看牌桌','plain')+again+'</div>','end','tally-dialog');
}
function choice(){
  soloCount=solo?.players.length||GDY.MAX_PLAYERS;
  const resume=state.home&&solo?btn('resume',icon('play')+'继续练习 · '+handProgress(solo),'secondary wide resume-game'):'';
  show('人机练习',resume+'<h3>练习人数</h3><div class="options">'+seatSlots.slice(1).map(i=>i+1).map(n=>btn('count',n+' 人',soloCount===n?'on':'','data-num="'+n+'"')).join('')+'</div>'+
    handField(solo?.handLimit||DEFAULT_HANDS)+turnField(solo?.turnSeconds||0)+btn('new',solo?'重新开局':'开始练习','primary wide'),'choice');
}
function friends(){
  if(service==='pending'){
    show('好友房','<p>好友房暂未开放。可以先和电脑练习，也可以点「玩法」熟悉规则。</p>'+btn('close','返回牌桌','primary wide'),'pending');return;
  }
  if(isFile){
    show('好友房','<p>请从游戏文件夹启动「启动好友房.cmd」，在打开的牌桌中创建或加入房间。</p><p>当前单文件版可直接进行人机练习。</p>'+btn('close','知道了','primary wide'),'file');return;
  }
  show('开始游戏','<div class="joinForm">'+btn('create',icon('plus')+'创建房间','primary wide start-create')+
    '<div class="divider">或加入好友的房间</div><label for="roomCode">房间号</label><input id="roomCode" placeholder="输入 6 位房间号" inputmode="numeric" maxlength="6" autocomplete="off">'+
    '<div class="row">'+btn('preview','加入房间','secondary')+btn('watch',icon('eye')+'好友观战','plain','data-submit')+'</div></div>','rooms');
}
function enterWatch(){
  const code=$('#roomCode').value.trim();
  if(!/^\d{6}$/.test(code))return error('请输入 6 位数字房间号');
  send('watch',{code});
}
function takeSeat(){
  if(!state.spectator||state.game?.winner===null||state.players.length>=GDY.MAX_PLAYERS)return;
  viewRoom=state;pickAvailable();prepare('join');
}
function pickAvailable(){
  chosenSlot=seatSlots.find(s=>!viewRoom.players.some(p=>p.slot===s))??-1;
}
async function preview(){
  const code=$('#roomCode').value.trim();
  if(!/^\d{6}$/.test(code))return error('请输入 6 位数字房间号');
  const b=$('[data-do="preview"]');b.disabled=true;
  try{
    const info=await api('preview',{code});if(screen!=='rooms'||!b.isConnected||busy||$('#roomCode').value.trim()!==code)return;
    if(info.playing)return error('正在对局，可先点「好友观战」，结算后再入座');
    if(info.players.length>=GDY.MAX_PLAYERS)return error('座位已满，仍可点「好友观战」');
    viewRoom=info;pickAvailable();prepare('join');
  }catch(e){if(b.isConnected&&!e.cancelled)error(e.status?e.message:'连接失败，请稍后重试');}finally{b.disabled=false;}
}
function prepare(kind){
  const p=kind==='profile'?state.players[state.me]:profile;
  draft={name:p.name,avatar:p.avatar,handLimit:DEFAULT_HANDS,turnSeconds:30,group:typeof p.avatar!=='number'||p.avatar>=12?0:p.avatar>=6?1:2};
  if(kind==='create')chosenSlot=0;
  if(kind==='profile')chosenSlot=p.slot;
  if(kind!=='profile'&&(draft.name==='我'||(kind==='join'&&viewRoom.players.some(q=>q.name===draft.name)))){
    draft.name='';
    if(kind==='join'&&typeof draft.avatar==='number')draft.avatar=avatarSet.find(a=>!viewRoom.players.some(q=>q.avatar===a))??0;
  }
  if(kind==='join'&&draft.avatar>=12)draft.group=0;
  edit(kind);
}
function edit(kind){
  const seatPick=kind!=='profile'||(live()&&state.game?.winner!==null);
  const seats=kind==='create'?[]:kind==='join'?viewRoom.players:state.players.filter((_,i)=>i!==state.me);
  const slots=seatSlots.map(s=>{
    const p=seats.find(p=>p.slot===s);
    return btn('slot','<strong>'+(s+1)+' 号</strong><small>'+(p?esc(p.name):'空位')+'</small>',chosenSlot===s?'on':'','data-num="'+s+'" '+(p?'disabled':''));
  }).join('');
  const avatarOptions=avatarSet.map(a=>btn('avatar',portrait(a),draft.avatar===a?'on':'','data-num="'+a+'" aria-label="'+roles[a]+'" title="'+roles[a]+'" aria-pressed="'+(draft.avatar===a)+'"'));
  show(({create:'创建好友房',join:'加入 '+viewRoom?.code,profile:'我的资料'})[kind],
    '<div class="edit"><label for="nick">昵称</label><input id="nick" value="'+esc(draft.name)+'" autocomplete="off" placeholder="取一个名字" maxlength="24">'+
    '<div class="faceTabs">'+['Q 版','原图','乐器'].map((label,i)=>btn('group',label,draft.group===i?'on':'','data-num="'+i+'" aria-pressed="'+(draft.group===i)+'"')).join('')+
    btn('upload',typeof draft.avatar==='string'?portrait(draft.avatar):icon('camera'),typeof draft.avatar==='string'?'on':'','aria-label="上传本地头像" title="上传本地头像"')+
    '<input hidden type="file" id="pic" accept="image/jpeg,image/png,image/webp"></div>'+
    '<div class="avatars bands">'+[avatarOptions.slice(0,12),avatarOptions.slice(12,18),avatarOptions.slice(18)][draft.group].join('')+'</div>'+(seatPick?'<h3>选择座位</h3><div class="options">'+slots+'</div>':'')+
    (kind==='create'?handField(draft.handLimit)+turnField(draft.turnSeconds):kind==='join'?'<p class="join-progress">每轮 '+(viewRoom.matchOver?viewRoom.nextLimit:viewRoom.handLimit)+' 把 · '+clockLabel(viewRoom.turnSeconds??30)+' / 手'+(viewRoom.completed&&!viewRoom.matchOver?' · 已完成 '+viewRoom.completed+' 把':'')+'</p>':'')+
    btn('save',({create:'创建并入座',join:'确认入座',profile:'保存'})[kind],'primary wide','data-submit')+'</div>',kind);
}
async function upload(input){
  const f=input.files[0];if(!f)return;
  if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>10*1024*1024)return error('请选择 10 MB 以内的 JPG、PNG 或 WebP 图片');
  try{
    const image=await createImageBitmap(f);
    const c=document.createElement('canvas');c.width=c.height=144;
    const ctx=c.getContext('2d');const s=Math.min(image.width,image.height);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,144,144);
    ctx.drawImage(image,(image.width-s)/2,(image.height-s)/2,s,s,0,0,144,144);image.close();
    if(!input.isConnected)return;
    draft.avatar=c.toDataURL('image/jpeg',.84);edit(screen);
  }catch{error('无法读取这张图片，请换一张');}
}
function saveDetails(){
  const name=$('#nick').value.trim();
  if(!name||Array.from(name).length>12||/[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(name))return error('昵称请填 1 至 12 个有效字符');
  const data={name,avatar:draft.avatar,slot:chosenSlot};
  if(screen==='profile'&&!live()){remember(data);dismiss();render();notice('资料已保存');return;}
  if(screen==='create'){data.handLimit=readLimit();if(!data.handLimit)return;data.turnSeconds=readSeconds();if(data.turnSeconds===null)return;}
  if(screen==='join')data.code=viewRoom.code;
  send(screen,data);
}

function renderBar(){
  const g=state.game;
  const tools=tool('rules','book','玩法')+tool('sound',audioOn?'audio':'muted',audioOn?'关闭音效':'开启音效',true);
  if(state.home){
    bar.innerHTML=menuProfile()+'<nav>'+tools+tool('preferences','gear','设置')+'</nav>';
    return;
  }
  const viewers=state.spectatorCount?'<span class="watch-count" title="观战人数" aria-label="'+state.spectatorCount+' 人观战">'+icon('eye')+state.spectatorCount+'</span>':'';
  const stat=g?'<div class="stats"><span class="progress" title="'+handProgress()+'">'+handProgress()+'</span><span class="stock">'+icon('card')+'余牌 <b>'+g.deck.length+'</b></span><span>倍率 <b>×'+g.multiplier+'</b></span>'+viewers+'</div>':'';
  const mode=live()?btn('roomMenu','房间 '+state.code+icon('down'),'mode','aria-label="'+(g?'牌局管理':'房间管理')+'，房间 '+state.code+'"'):
    btn('practiceMenu','人机练习'+icon('down'),'mode','aria-label="练习菜单"');
  const main=live()?(g?tool('roomMenu','sliders','管理'):tool('invite','group','邀请')):tool('home','home','主菜单');
  bar.innerHTML='<div class="brand">'+logo()+mode+'</div>'+stat+'<nav>'+main+tools+tool('preferences','gear','设置',true)+'</nav>';
}
function waitRoom(){
  const watching=state.spectator,host=state.me===state.host,ready=state.players.length>=2&&state.players.every(p=>p.online);
  const places=seatSlots.map(s=>{
    const i=state.players.findIndex(p=>p.slot===s),p=state.players[i];
    const removable=canManage(state)&&p&&i!==state.me;
    return btn(removable?'pickMember':p?'profile':'move','<small>'+(s+1)+' 号座</small>'+(p?portrait(p.avatar)+'<b>'+esc(p.name)+'</b><small>'+(p.online?((i===state.host?'房主':'已入座')+(i===state.me?' · 我':'')):'暂时离线')+'</small>':'<span class="vacant">'+icon('plus')+'</span><b>'+(watching?'空位':'换到这里')+'</b>'),'place'+(removable?' occupied':!watching&&i===state.me?' mine':''),'data-player="'+i+'" data-num="'+s+'" '+(removable?'data-member="'+esc(p.id)+'" aria-label="管理 '+esc(p.name)+'，'+(s+1)+' 号座"':watching||(p&&i!==state.me)?'disabled':''));
  }).join('');
  table.className='';
  const limit=state.matchOver?state.nextLimit:state.handLimit;
  const label=(state.matchOver?'下一轮 ':'每轮 ')+limit+' 把';
  const canSet=host&&(!state.gameNo||state.matchOver);
  const info='<div class="lobby-info">'+(canSet?btn('setHands',label+icon('edit'),'edit-count','aria-label="设置把数"'):'<span>'+label+'</span>')+
    (state.completed&&!state.matchOver?'<span>已完成 '+state.completed+' 把</span>':'')+
    (canManage(state)?btn('setTiming',clockIcon+clockLabel(state.turnSeconds),'edit-count lobby-time','aria-label="出牌时间 '+clockLabel(state.turnSeconds)+'"'):'<span>'+clockIcon+clockLabel(state.turnSeconds)+'</span>')+
    '<span>'+icon('eye')+' '+state.spectatorCount+' 人观战</span>'+
    (canManage(state)?btn('manageRoom',icon('group')+'成员管理','edit-count lobby-manage'):'')+'</div>';
  const options=watching?(state.players.length<GDY.MAX_PLAYERS?btn('takeSeat','选座加入','primary'):''):
    btn('profile',icon('edit')+'我的资料','secondary')+
    btn('start',host?(state.matchOver?'开始新一轮':state.completed?'继续下一把':'开始游戏'):'等待房主','primary',!host||!ready?'disabled':'');
  table.innerHTML=(watching?'':'<div class="lobbyChat">'+tableChat.button()+'</div>')+'<div class="lobby"><div class="roomTitle">'+(watching?watcherTitle(state):'好友房')+' '+btn('copy',state.code+icon('copy'),'code')+'</div>'+info+
    '<div class="places">'+places+'</div><p>'+esc(state.message||(watching?'等待房主开局':ready?(host?'朋友已入座，可以开局了':'等待房主开局'):'点「邀请」分享链接，2～6 人可以开局'))+'</p><div class="row">'+options+'</div></div>';
}
function board(){
  const {game:g,me,players}=state,n=players.length;
  if(state.spectator){
    table.className='watchTable count'+n;
    table.innerHTML=watchBoard(state);
    return;
  }
  const full=['left lower','left upper','across','right upper','right lower'];
  const seats=[null,null,['across'],['left','right'],['left','across','right'],
    full.filter(pos=>pos!=='across'),full][n];
  const myCards=g.hands[me],last=g.last,ended=g.winner!==null;
  let opponents='';
  for(let j=1;j<n;j++){
    const i=(me+j)%n;
    const passed=g.passes&&((i-last.seat+n)%n<=g.passes)&&last.seat!==i;
    const distance=(players[i].slot-players[me].slot+GDY.MAX_PLAYERS)%GDY.MAX_PLAYERS;
    const position=live()?full[distance-1]:seats[j-1];
    opponents+=playerHTML(i,position,state,!ended&&passed?'不出':'');
  }
  const lead=trickHTML(state);
  const indicator=ended?'本局结束':myTurn()?(autoPlay?'已自动托管':last?'轮到你接牌':'轮到你出牌'):esc(players[g.turn].name)+(players[g.turn].autoPlay?' 出牌中':' 思考中');
  const actions=ended?btn('finish','查看结算','primary'):autoPlay?btn('auto','接回手牌','primary'):
    btn('pass','不出','action pass',!myTurn()||!last?'disabled':'')+
    btn('hint',icon('hint')+'提示','action hint',!myTurn()?'disabled':'')+
    btn('play','出牌','action play',!myTurn()?'disabled':'');
  table.className='count'+n+(live()||n>=5?' sixLayout':'')+(last?' hasLast':'');
  table.innerHTML=opponents+'<div class="center'+(lead?' roundCenter':'')+'">'+(lead?lead:'<div class="crest">'+icon('star')+'</div>')+
    '<div class="turn">'+(ended?'<i></i>':clockMarkup(state))+'<b aria-live="polite">'+indicator+'</b>'+(ended?'<i></i>':'')+'</div></div>'+
    '<div class="actions">'+actions+'</div>'+
    '<div class="hand" style="--count:'+myCards.length+'">'+cardsHTML(myCards,true)+'</div>'+
    playerHTML(me,'self',state)+
    '<div class="quick">'+tableChat.button()+btn('history',icon('history')+'记录','mini')+btn('auto',icon('auto')+(autoPlay?'接回':'托管'),'mini'+(autoPlay?' enabled':''),'aria-pressed="'+autoPlay+'" '+(ended?'disabled':''))+'</div>';
  markSelected();
  if(ended&&seenResult!==(state.code||'local')+state.gameNo&&!modal.open){
    clearTimeout(pendingResult);
    pendingResult=setTimeout(()=>{if(!modal.open&&state.game===g)finish();},825);
  }
}
function render(){
  const prior=motionTable.before(state);
  renderBar();
  document.body.classList.toggle('waiting',!state.game);
  document.body.classList.toggle('at-home',!!state.home);
  if(state.home){
    drawHome();tableChat.sync(state);return;
  }
  if(state.game)board();else waitRoom();
  motionTable.after(state,prior);updateClocks();
  refreshLedger(state);
  tableChat.sync(state);
  if(disconnected)table.insertAdjacentHTML('beforeend','<b class="reconnect">连接中断，正在重连…</b>');
  schedule();
}
function markSelected(){
  document.querySelectorAll('.hand .card').forEach(c=>{
    const on=selected.includes(+c.dataset.id);
    c.classList.toggle('chosen',on);c.setAttribute('aria-pressed',on);
  });
  const b=$('[data-do="play"]');
  if(!b)return;
  const g=state.game,hand=g.hands[state.me],cards=hand.filter(c=>selected.includes(c.id));
  const combo=GDY.combo(cards,g.last?.combo,!g.deck.length&&hand.length===1);
  b.classList.toggle('ready',!!combo);
  const t=$('.turn b');
  if(myTurn()&&!autoPlay){
    const canPlay=GDY.moves(hand,g.last?.combo,!g.deck.length).length;
    t.textContent=selected.length?(combo?.label||(cards.length===1&&cards[0].r>15?'王需要搭配出牌':g.last?'这手牌接不上':'牌型不成立')):
      (!canPlay?'没有能接的牌':g.last?'轮到你接牌':'轮到你出牌');
    t.classList.toggle('invalid',!!selected.length&&!combo);
    const pass=$('[data-do="pass"]');if(pass)pass.classList.toggle('suggest',!canPlay);
  }
}
function hint(){
  if(!myTurn())return;
  const g=state.game;
  const options=GDY.moves(g.hands[state.me],g.last?.combo,!g.deck.length);
  if(!options.length){notice('没有能接的牌，请点「不出」');return;}
  selected=[...options[hintIndex++%options.length]];markSelected();sound('hint');
}
function chooseCard(id){
  if(autoPlay||state.game.winner!==null)return;
  if(selected.includes(id))selected=selected.filter(v=>v!==id);else selected.push(id);
  hintIndex=0;markSelected();sound();
}
function play(){
  if(!myTurn())return;
  if(!selected.length)return notice('请先选牌，或点「提示」');
  if(!$('[data-do="play"]').classList.contains('ready'))return notice('请重新选牌，或点「提示」');
  act([...selected]);
}
function requestLeave(){
  if(state.spectator){send('leave');return;}
  show('离开好友房','<p>'+(state.game?.winner===null?'离桌会中止本局，所有人本局不计分。':'离桌后将清除你在本房间的积分。')+'</p><div class="row">'+btn('close','留在牌桌','plain')+btn('confirmLeave','确定离桌','primary')+'</div>','leave');
}
function inviteUrl(kind,code){
  const url=new URL(location.pathname,location.origin);
  url.searchParams.set(kind,code);
  return url.href;
}
function invite(){
  if(!live())return;
  const full=state.players.length>=GDY.MAX_PLAYERS;
  const hint=full?'座位已满，朋友可以先观战。':state.game?.winner===null?'本局进行中，朋友可以先观战，结算后再入座。':'朋友打开邀请链接后就能取名、选头像和入座。';
  show('邀请好友 · '+state.code,'<p>'+hint+'</p><div class="invite-actions">'+
    btn('invitePlayer',icon('group')+'复制邀请链接','primary')+
    btn('inviteWatcher',icon('eye')+'复制观战链接','secondary')+
    btn('copy',icon('copy')+'复制房间号 '+state.code,'plain')+
    (canManage(state)?btn('manageRoom',icon('group')+'成员管理','manage-link'):'')+'</div>','invite');
}
async function copyCode(kind){
  if(!live())return;
  const label=kind==='watch'?'观战链接':kind==='room'?'邀请链接':'房间号';
  const code=state.code,value=kind?inviteUrl(kind,code):code;
  try{
    await navigator.clipboard.writeText(value);
    if(screen==='invite')dismiss();
    notice('已复制'+label+' '+code);
  }catch{
    if(state.code!==code)return;
    show('复制'+label,'<p>请长按或选中下方内容复制。</p><input value="'+esc(value)+'" readonly id="copyText" aria-label="'+label+'">','copy');
    $('#copyText').select();
  }
}
function openInvitation(){
  if(isFile)return;
  const params=new URLSearchParams(location.search);
  const kind=params.has('watch')?'watch':'room';
  if(!params.has(kind))return;
  const code=params.get(kind);
  if(!/^\d{6}$/.test(code)||params.getAll(kind).length!==1||(kind==='watch'&&params.has('room'))){
    if(!room)friends();
    return error('邀请链接无效，请让好友重新分享');
  }
  // Consume the URL once. Refresh uses the seat token, and leaving stays local.
  history.replaceState(history.state,'',location.pathname);
  if(room){
    if(room.code!==code)show('已在其他房间','<p>要保留原来的座位，请在新标签页打开房间 '+code+'。</p><a class="invite-tab" target="_blank" rel="noopener noreferrer" href="'+esc(inviteUrl(kind,code))+'">打开新房间</a>','invite');
    return;
  }
  friends();
  if(screen!=='rooms')return;
  $('#roomCode').value=code;
  if(kind==='watch')enterWatch();else preview();
}

function showRules(){
  const status=live()?'好友房不暂停':state.game?.winner===null?'练习已暂停':'';
  show(icon('book')+'玩法说明','<div class="rulebook"></div>','rules','rule-dialog');
  if(status)modal.querySelector('.modalHead h2').insertAdjacentHTML('afterend','<span class="rb-mode">'+status+'</span>');
  mountRulebook(modal.querySelector('.rulebook'));
}
const actions={
  ...memberActions,...menuActions,...timeActions,
  closeRoom:requestCloseRoom,confirmCloseRoom:()=>send('closeRoom'),
  manageRoom,pickMember:askToRemove,cancelKick,confirmKick,
  close:dismiss, rules:showRules,history:notes,choice,friends,preview,theme:()=>chooseTheme(),
  count:(_,n)=>{soloCount=n;document.querySelectorAll('.options button').forEach(b=>b.classList.toggle('on',+b.dataset.num===n));},
  new:()=>{const limit=readLimit();if(!limit)return;const seconds=readSeconds();if(seconds===null)return;
    dismiss();localGame(soloCount,false,limit,false,seconds);sound('draw');},
  watch:enterWatch,takeSeat,setHands,
  stepHands:(_,step)=>{
    const field=$('#handLimit');
    const next=(Number.isSafeInteger(field.valueAsNumber)?field.valueAsNumber:DEFAULT_HANDS)+step;
    field.value=Math.max(1,Math.min(Number.MAX_SAFE_INTEGER,next));
    field.dispatchEvent(new Event('input',{bubbles:true}));
  },
  applyHands:()=>{const handLimit=readLimit();if(handLimit)send('settings',{handLimit});},
  select:b=>chooseCard(+b.dataset.id),play,hint,pass:()=>{if(myTurn()&&state.game.last)act([]);},
  auto:()=>toggleAuto(),finish:()=>finish(),again:playAgain,
  sound:()=>{audioOn=!audioOn;save('sound',audioOn,true);renderBar();if(screen==='preferences')openSettings();sound();notice(audioOn?'音效已开启':'音效已关闭');},
  full:async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{notice('当前窗口无法全屏');}},
  profile:()=>prepare('profile'),create:()=>prepare('create'),save:saveDetails,
  group:(_,n)=>{draft.group=n;edit(screen);},
  avatar:(_,n)=>{draft.avatar=n;edit(screen);},upload:()=>$('#pic').click(),slot:(_,n)=>{chosenSlot=n;edit(screen);},
  chat:()=>tableChat.toggle(),move:(_,n)=>send('profile',{slot:n}),invite,invitePlayer:()=>copyCode('room'),inviteWatcher:()=>copyCode('watch'),copy:()=>copyCode(),start:()=>send('start',state.matchOver?{newMatch:true}:{}),leave:requestLeave,confirmLeave:()=>send('leave')
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]');
  if(!b||b.disabled)return;
  if(busy&&!['sound','full','close'].includes(b.dataset.do))return;
  actions[b.dataset.do]?.(b,+b.dataset.num);
});
modal.addEventListener('input',e=>{
  if(e.target.id==='turnSeconds')markTime();
  if(e.target.id==='nick')draft.name=e.target.value;
  if(e.target.id==='handLimit'&&screen==='create')draft.handLimit=e.target.value;
});
modal.addEventListener('change',e=>{if(e.target.id==='pic')upload(e.target);});
modal.addEventListener('click',e=>{if(e.target===modal&&!busy)dismiss();});
modal.addEventListener('cancel',e=>{e.preventDefault();if(!busy)dismiss();});
modal.addEventListener('close',()=>{if(!modal.open){schedule();if(state?.game?.winner!=null&&!seenResult)board();}});
document.addEventListener('fullscreenchange',()=>{renderBar();if(screen==='preferences')openSettings();});
document.addEventListener('keydown',e=>{
  if(e.target.closest('#chatPanel')||e.isComposing)return;
  if(e.key==='?'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!busy&&!modal.open){showRules();return;}
  if(e.key==='Enter'&&e.target.id==='turnSeconds'&&!busy){
    ({create:saveDetails,choice:actions.new,timing:applyTime})[screen]?.();return;
  }
  if(e.key==='Enter'&&e.target.id==='handLimit'&&!busy){
    ({create:saveDetails,choice:actions.new,settings:actions.applyHands,end:playAgain})[screen]?.();return;
  }
  if(e.key==='Enter'&&e.target.id==='nick'){saveDetails();return;}
  if(e.key==='Enter'&&e.target.id==='roomCode'){preview();return;}
  if(modal.open||busy||autoPlay||!myTurn()||e.repeat||e.target.closest('button'))return;
  if(e.key==='Enter')play();
  if(e.key==='Escape'){resetSelection();markSelected();}
});
state=homeState();render();
if(room&&!isFile){clearTimeout(timer);sync().then(openInvitation);}
else openInvitation();
if(!isFile)setInterval(sync,1000);

