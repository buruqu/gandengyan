'use strict';
// Chat lives beside the table so turns and background syncs never replace the draft.
const tableChat=(()=>{
  let key,seq=0,unread=false,fetching=false,sending=false,history=[],active=new Map(),expiry;
  let visit=0,photoSeq=0,pendingPhoto=null;
  let custom=[],tab='log',soloGame,character=0;
  const panel=document.createElement('aside');
  panel.id='chatPanel';
  panel.hidden=true;
  panel.setAttribute('aria-label','牌桌聊天');
  panel.innerHTML='<header><b>'+icon('chat')+' 牌桌聊天</b><button type="button" aria-label="关闭聊天" data-chat="close">'+icon('close')+'</button></header>'+
    '<div class="chatTabs"><button data-chat="log">消息</button><button data-chat="chibi">Q 版</button><button data-chat="band">原图</button><button data-chat="pig">猪猪</button><button data-chat="pack">猫猫</button><button data-chat="mine">我的表情</button></div>'+
    '<div class="chatBody"></div><div class="photoReview" hidden><img alt="待发送图片预览"><div><button type="button" data-chat="cancelPhoto">取消</button><button type="button" data-chat="confirmPhoto">发送图片</button></div></div>'+
    '<div class="chatError" role="alert" hidden></div><input type="file" accept="image/png,image/jpeg,image/webp" id="chatPhoto" hidden>'+
    '<form><button type="button" data-chat="face" aria-label="表情包">'+icon('smile')+'</button>'+
    '<button type="button" data-chat="photo" title="发送图片" aria-label="发送图片"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m4 18 5-5 3 3 4-5 5 6"/></svg></button>'+
    '<input placeholder="说点什么…" aria-label="聊天内容" maxlength="160" autocomplete="off">'+
    '<button type="submit">发送</button></form><input type="file" accept="image/png,image/jpeg,image/webp" id="mySticker" hidden>';
  $('#stage').append(panel);
  const body=panel.querySelector('.chatBody'),field=panel.querySelector('form input'),file=panel.querySelector('#mySticker');
  const warning=panel.querySelector('.chatError');
  const review=panel.querySelector('.photoReview'),preview=review.querySelector('img');
  let photo=panel.querySelector('#chatPhoto');
  const canChat=()=>!panel.hidden&&!state.spectator&&key===(state.token||'solo');
  function clearPhoto(){
    photoSeq++;
    pendingPhoto=null;
    review.hidden=true;
    preview.removeAttribute('src');
    panel.classList.remove('reviewing');
    messageError();
  }
  function messageError(msg=''){warning.hidden=!msg;warning.textContent=msg;}
  function button(){
    return btn('chat',icon('chat')+'<span>聊天</span>','mini chatButton','aria-label="聊天" aria-controls="chatPanel"');
  }
  function badge(){
    const el=$('.chatButton');
    if(!el)return;
    el.classList.toggle('unread',unread);
    el.setAttribute('aria-expanded',String(!panel.hidden));
  }
  const mine=()=>state.players[state.me].id||'me';
  function content(m){
    if(m.text)return '<span class="chatText" dir="auto">'+esc(m.text)+'</span>';
    if(m.image)return '<img class="stickerArt" alt="自定义表情" src="'+esc(m.image)+'">';
    return stickerArt(m.sticker);
  }
  function renderHistory(keepPosition=false){
    if(tab!=='log'||panel.hidden||pendingPhoto)return;
    const pin=!keepPosition||body.scrollHeight-body.scrollTop-body.clientHeight<40;
    body.innerHTML=history.length?history.map(m=>{
      const own=m.from===mine(),p=state.players.find(q=>q.id===m.from);
      const time=new Date(m.time).toTimeString().slice(0,5);
      return '<div class="chatLine'+(own?' own':'')+'">'+portrait(own?state.players[state.me].avatar:(p?.avatar??2))+
        '<div><small>'+esc(m.name)+'　'+time+'</small>'+content(m)+'</div></div>';
    }).join(''):'<div class="chatEmpty">'+icon('chat')+(live()?'和同桌的朋友打声招呼吧':'人机练习中，试试聊天和表情吧')+'</div>';
    if(pin)body.scrollTop=body.scrollHeight;
    unread=false;badge();
  }
  function loadCustom(){
    custom=read('stickers',[],true);
    if(!Array.isArray(custom))custom=[];
    custom=custom.filter(v=>typeof v==='string'&&v.startsWith('data:image/webp;base64,')&&v.length<=65536).slice(0,12);
  }
  function switchTab(name){
    tab=name;
    messageError();
    for(const b of panel.querySelectorAll('.chatTabs button'))b.setAttribute('aria-pressed',String(b.dataset.chat===tab));
    body.className='chatBody '+tab;
    body.scrollTop=0;
    if(tab==='log')return renderHistory();
    if(tab==='chibi'){
      const start=18+character*moods.length;
      body.innerHTML='<div class="cast">'+troupe.map((n,i)=>'<button title="'+n+'" aria-label="'+n+'表情" data-cast="'+i+'" aria-pressed="'+(i===character)+'">'+portrait(i+12)+'</button>').join('')+'</div>'+
        '<div class="castLabel">'+troupe[character]+'</div><div class="emotions">'+moods.map((m,i)=>'<button class="stickerTile" title="'+stickerNames[start+i]+'" aria-label="发送'+stickerNames[start+i]+'" data-sticker="'+(start+i)+'">'+stickerArt(start+i)+'</button>').join('')+'</div>';
    }else if(['band','pig','pack'].includes(tab)){
      const start={pack:0,band:6,pig:12}[tab];
      const ids=Array.from({length:6},(_,i)=>start+i);
      if(tab==='band')ids.push(replySticker);
      body.innerHTML=ids.map(i=>'<button class="stickerTile" aria-label="发送'+esc(stickerNames[i])+'" data-sticker="'+i+'">'+stickerArt(i)+'</button>').join('');
    }else{
      loadCustom();
      body.innerHTML=custom.map((img,i)=>'<div class="customSticker"><button class="stickerTile" aria-label="发送自定义表情 '+(i+1)+'" data-custom="'+i+'"><img class="stickerArt" alt="" src="'+esc(img)+'"></button>'+
        '<button class="removeSticker" aria-label="移除表情 '+(i+1)+'" data-remove="'+i+'">'+icon('close')+'</button></div>').join('')+
        (custom.length<12?'<button class="stickerTile addSticker" data-chat="upload">'+icon('plus')+'添加表情</button>':'')+
        '<small class="uploadHelp">点图片发送 · '+custom.length+' / 12<br>支持 PNG、JPG、WebP 静态图片</small>';
    }
  }
  function close(){visit++;clearPhoto();panel.hidden=true;badge();}
  function toggle(){
    if(state.spectator)return;
    if(!panel.hidden)return close();
    const av=state.players[state.me].avatar;
    character=Number.isInteger(av)&&av>=6?av>=12?av-12:av-6:0;
    panel.hidden=false;switchTab('log');
    if(matchMedia('(pointer:fine)').matches)field.focus();
  }
  function balloons(){
    clearTimeout(expiry);
    const now=Date.now();
    let next=Infinity;
    for(const [id,b] of active){
      if(b.until<=now)active.delete(id);else next=Math.min(next,b.until);
    }
    for(const host of document.querySelectorAll('#table [data-player]')){
      const i=Number(host.dataset.player),p=state.players[i];
      const item=p&&active.get(p.id||(i===state.me?'me':null));
      const old=host.querySelector('.balloon');
      if(old&&item&&old.dataset.msg===String(item.m.id))continue;
      old?.remove();
      host.classList.toggle('talking',!!item);
      if(item){
        const target=host.querySelector('.identity')||host;
        target.insertAdjacentHTML('beforeend','<span class="balloon '+(item.m.text?'words':'picture')+'" role="status" data-msg="'+item.m.id+'">'+content(item.m)+'</span>');
      }
    }
    if(next!==Infinity)expiry=setTimeout(balloons,Math.max(1,next-Date.now()+5));
  }
  function receive(data,restoring=false){
    const incoming=data.messages.filter(m=>m.id>seq);
    seq=Math.max(seq,data.chatSeq);
    if(!incoming.length)return;
    history=history.concat(incoming).slice(-40);
    if(!restoring){
      for(const m of incoming){
        active.set(m.from,{m,until:Date.now()+(m.text?Math.min(9000,4200+[...m.text].length*100):5000)});
        if(m.from!==mine())unread=true;
      }
      balloons();badge();
    }
    renderHistory(true);
  }
  async function pull(restoring){
    const current=key;
    fetching=true;
    try{
      const data=await api('chat',{...room,after:seq});
      if(current===key)receive(data,restoring);
    }catch{/* The next room sync retries unread messages. */}
    finally{if(current===key)fetching=false;}
  }
  function sync(snap){
    const next=snap.token||'solo';
    const reset=key!==next||(!snap.token&&soloGame!==snap.game);
    if(reset){
      key=next;soloGame=snap.game;
      review.querySelectorAll('button').forEach(b=>b.disabled=false);
      active.clear();history=[];seq=0;field.value='';unread=fetching=sending=false;
      close();
    }
    balloons();badge();
    if(!snap.spectator&&snap.token&&snap.chatSeq>seq&&!fetching)pull(reset);
  }
  async function post(payload){
    if(sending||!canChat())return;
    const current=key,opened=visit;
    const buttons=review.querySelectorAll('button');
    buttons.forEach(b=>b.disabled=true);
    sending=true;messageError();
    try{
      let data;
      if(live())data=await api('chat',{...room,after:seq,...payload});
      else data={chatSeq:seq+1,messages:[{id:seq+1,from:'me',name:state.players[state.me].name,time:Date.now(),...payload}]};
      if(key!==current)return;
      receive(data);
      if(payload.text&&field.value.trim()===payload.text)field.value='';
      if(opened===visit)close();
    }catch(e){
      if(current===key){
        const msg=e.status?e.message:'发送未确认，请查看消息记录';
        if(panel.hidden||visit!==opened)notice(msg,4000);else messageError(msg);
      }
    }
    finally{if(current===key){sending=false;buttons.forEach(b=>b.disabled=false);}}
  }
  function saveCustom(items){
    try{localStorage.setItem('ring.v1.stickers',JSON.stringify(items));switchTab('mine');}
    catch{messageError('无法保存表情，请检查浏览器可用空间');}
  }
  async function encodeImage(f){
    if(!['image/png','image/webp','image/jpeg'].includes(f.type)||f.size>10*1024*1024)throw Error('请选择 10 MB 以内的 PNG、JPG 或 WebP');
    let img;
    try{
      img=await createImageBitmap(f);
      const c=document.createElement('canvas');
      let data;
      for(const edge of [256,192,144]){
        const ratio=Math.min(1,edge/Math.max(img.width,img.height));
        c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));
        c.getContext('2d').drawImage(img,0,0,c.width,c.height);
        data=c.toDataURL('image/webp',.83);
        if(data.length<=65536)break;
      }
      if(!data.startsWith('data:image/webp;base64,')||data.length>65536)throw Error('当前浏览器无法转换这张图片');
      return data;
    }finally{img?.close();}
  }
  const imageError=e=>e instanceof DOMException?'无法打开图片，请换一张试试':e.message;
  async function importSticker(f){
    if(!f||!canChat())return;
    const opened=visit;
    try{
      const data=await encodeImage(f);
      if(opened!==visit||!canChat()||tab!=='mine'||pendingPhoto)return;
      loadCustom();
      if(custom.includes(data))return messageError('已添加过这张表情');
      if(custom.length>=12)return messageError('最多添加 12 张，请先移除一张');
      saveCustom([data,...custom]);
    }catch(e){if(opened===visit&&canChat())messageError(imageError(e));}
  }
  async function preparePhoto(f,id){
    if(!f||id!==photoSeq||!canChat()||sending)return;
    messageError();
    try{
      const data=await encodeImage(f);
      if(id!==photoSeq||!canChat()||sending)return;
      pendingPhoto={data,id,key};
      preview.src=data;
      review.hidden=false;
      panel.classList.add('reviewing');
      review.querySelector('[data-chat=cancelPhoto]').focus();
    }catch(e){if(id===photoSeq&&canChat())messageError(imageError(e));}
  }
  function pickPhoto(){
    if(!canChat()||sending)return;
    const id=++photoSeq;
    // A new control isolates delayed file-picker events from a later visit.
    const picker=photo.cloneNode(false);
    photo.replaceWith(picker);photo=picker;
    picker.addEventListener('change',()=>{
      const f=picker.files[0];picker.value='';
      preparePhoto(f,id);
    },{once:true});
    picker.click();
  }
  function cancelPhoto(){
    if(sending)return;
    clearPhoto();renderHistory();field.focus();
  }
  field.addEventListener('paste',e=>{
    const f=Array.from(e.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
    if(!f)return;
    e.preventDefault();
    if(canChat()&&!pendingPhoto&&!sending)preparePhoto(f,++photoSeq);
  });
  panel.addEventListener('submit',e=>{
    e.preventDefault();
    if(pendingPhoto||!canChat())return;
    const text=field.value.trim();
    if(!text||[...text].length>80)return messageError('请填写 1～80 个字');
    post({text});
  });
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const d=b.dataset;
    if(d.chat==='close')close();
    else if(d.chat==='cancelPhoto')cancelPhoto();
    else if(d.chat==='confirmPhoto'){
      if(canChat()&&pendingPhoto?.id===photoSeq&&pendingPhoto.key===key)post({image:pendingPhoto.data});
    }
    else if(pendingPhoto||!canChat())return;
    else if(d.chat==='photo')pickPhoto();
    else if(d.chat==='face')switchTab(tab==='chibi'?'log':'chibi');
    else if(d.chat==='upload')file.click();
    else if(d.chat)switchTab(d.chat);
    else if(d.cast!==undefined){character=Number(d.cast);switchTab('chibi');}
    else if(d.sticker!==undefined)post({sticker:Number(d.sticker)});
    else if(d.custom!==undefined)post({image:custom[Number(d.custom)]});
    else if(d.remove!==undefined)saveCustom(custom.filter((_,i)=>i!==Number(d.remove)));
  });
  file.addEventListener('change',()=>{const f=file.files[0];file.value='';importSticker(f);});
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!e.target.closest('#chatPanel,.chatButton'))close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden&&!e.isComposing)pendingPhoto?cancelPhoto():close();});
  return {button,close,toggle,sync};
})();
