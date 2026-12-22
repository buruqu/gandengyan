'use strict';

// draw is also the boundary of an exhausted-stock trick. Keep only public plays here.
function trickHTML(snapshot){
  const {game:g,players,me}=snapshot;
  let start=g.history.length;
  while(start && g.history[start-1].type!=='draw')start--;
  let rows='';
  const lastPlay=g.history.findLast(e=>e.type==='play');
  for(let i=start;i<g.history.length;i++){
    const e=g.history[i];
    if(e.type!=='play')continue;
    const name=players[e.seat].name;
    const latest=e===lastPlay;
    const who=me===e.seat&&name!=='我'?name+'（我）':name;
    const label=esc(who+' · '+e.combo.label);
    rows+='<div class="trickPlay'+(latest?' newest':'')+'" data-event="'+i+'" data-seat="'+e.seat+'" aria-label="'+label+'" title="'+label+'">'+
      '<div class="faceRun" style="--cards:'+e.cards.length+'">'+e.cards.map(c=>'<span class="landed" data-face="'+c.id+'">'+card(c)+'</span>').join('')+'</div>'+
      '<div class="byline"><b>'+esc(who)+'</b>'+(latest?'<span>'+esc(e.combo.label)+'</span>':'')+'</div></div>';
  }
  return rows?'<div class="trickPlays" role="group" aria-label="第 '+g.round+' 轮出牌，按出牌先后排列">'+rows+'</div>':'';
}

const motionTable=(()=>{
  const $all=(q,parent=table)=>Array.from(parent.querySelectorAll(q));
  const rect=el=>el?.getBoundingClientRect();
  const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seat=i=>table.querySelector('[data-player="'+i+'"]');
  const place=i=>rect(seat(i)?.querySelector('.backs'))||rect(seat(i)?.querySelector('.avatar'))||rect(seat(i));
  const origin=()=>rect(document.querySelector('.stats .stock'));
  const boundsBy=(sel,key)=>new Map($all(sel).map(el=>[+el.dataset[key],rect(el)]));
  let lastKey=null,seq=0,gameRef=null,animLayer,lockUntil=0;
  function fit(){
    const strip=table.querySelector('.trickPlays');
    if(!strip)return;
    const size=strip.closest('.watchCenter')?.getBoundingClientRect();
    const cap=size?innerHeight*.24:innerHeight*(innerWidth<=680&&innerHeight>innerWidth ? .19 : .185);
    strip.style.maxHeight='';
    strip.className='trickPlays';
    for(const mode of ['snug','small','tiny','micro']){
      if(strip.scrollWidth<=strip.clientWidth+1&&strip.offsetHeight<=cap)break;
      strip.classList.add(mode);
    }
    // Extreme sequences stay browsable at a readable minimum, with the most recent play in view.
    if(strip.scrollHeight>cap){
      strip.style.maxHeight=Math.floor(cap)+'px';
      strip.scrollTop=strip.scrollHeight;
    }
  }
  function before(s){
    const g=s.game;
    if(!g){
      seq=0;gameRef=lastKey=null;lockUntil=0;animLayer?.remove();return null;
    }
    const key=[s.code||'solo',s.matchNo,s.gameNo,s.me,s.spectator,s.code?s.players.map(p=>p.id).join('.'):''].join('/');
    const fresh=lastKey!==key||(!s.code&&gameRef!==g)||seq>g.history.length;
    const actions=g.history.slice(fresh?g.history.length:seq);
    const prev={fresh,actions,start:seq};
    if(!fresh&&actions.length){
      prev.hand=boundsBy('.hand .card','id');
      prev.items=boundsBy('.trickPlay','event');
      prev.strip=table.querySelector('.trickPlays');
      prev.bounds=rect(prev.strip);
    }
    seq=g.history.length;gameRef=g;lastKey=key;
    return prev;
  }
  function animate(node,frames,duration,delay=0){
    return node.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.21,.7,.23,1)'});
  }
  function moveFrom(node,from,endScale=1,delay=0,duration=365){
    const to=rect(node);
    if(!to||!from)return;
    const dx=from.x+from.width/2-to.x-to.width/2,dy=from.y+from.height/2-to.y-to.height/2;
    animate(node,[
      {transform:'translate('+dx+'px,'+dy+'px) scale('+endScale+') rotate('+Math.sign(dx)*10+'deg)',opacity:.12},
      {transform:'translate('+dx*.25+'px,'+(dy*.25-12)+'px) scale(1.06) rotate('+Math.sign(dx)*3+'deg)',opacity:1,offset:.57},
      {transform:'translateY(1px) scale(.98)',offset:.88},
      {transform:'none',opacity:1}
    ],duration,delay);
  }
  function overlay(){
    if(!animLayer?.isConnected){
      animLayer=document.createElement('div');animLayer.className='cardFlight';
      animLayer.setAttribute('aria-hidden','true');document.querySelector('#stage').append(animLayer);
    }
    return animLayer;
  }
  function removeAfter(node,anim){
    anim.onfinish=anim.oncancel=()=>node.remove();
  }
  function collect(prev){
    if(!prev.strip||!prev.bounds)return;
    const {x,y,width,height}=prev.bounds,copy=prev.strip;
    copy.style.cssText+=';position:absolute;left:'+x+'px;top:'+y+'px;width:'+width+'px;height:'+height+'px';
    overlay().append(copy);
    removeAfter(copy,animate(copy,[{transform:'scale(1)',opacity:1},{transform:'translateY(8px) scale(.94)',opacity:.8,offset:.45},{transform:'translateY(-12px) scale(.68)',opacity:0}],340,115));
  }
  function drawCard(s,prev,e){
    const mine=s.me===e.seat&&!s.spectator;
    const hand=$all('.hand .card');
    const incoming=mine&&hand.find(el=>!prev.hand.has(+el.dataset.id));
    const target=incoming?rect(incoming):place(e.seat);
    const stock=origin();
    if(!target||!stock)return;
    if(incoming){
      animate(incoming,[{opacity:0},{opacity:0,offset:.72},{opacity:1}],800);
      for(const c of hand){
        const old=prev.hand.get(+c.dataset.id);
        if(!old)continue;
        const current=rect(c);
        animate(c.parentElement,[{translate:(old.x-current.x)+'px '+(old.y-current.y)+'px'},{translate:'0 0'}],330,270);
      }
    }
    const w=Math.min(72,Math.max(32,innerHeight*.079)),h=w*1.41;
    const x=target.x+target.width/2-stock.x-stock.width/2,y=target.y+target.height/2-stock.y-stock.height/2;
    const flying=document.createElement('div');
    flying.className='stockBack';
    flying.innerHTML=icon('star');
    flying.style.cssText='left:'+(stock.x+stock.width/2-w/2)+'px;top:'+(stock.y+stock.height/2-h/2)+'px;width:'+w+'px';
    overlay().append(flying);
    const scale=mine&&incoming?Math.min(2.2,target.width/w):.62;
    removeAfter(flying,animate(flying,[
      {transform:'translateY(0) rotate(-18deg) scale(.42)',opacity:0},
      {opacity:1,offset:.12},
      {transform:'translate('+(x*.48+33)+'px,'+(y*.36)+'px) rotate(12deg) scale(1.06)',opacity:1,offset:.52},
      {transform:'translate('+x+'px,'+y+'px) rotate(0) scale('+scale+')',opacity:1,offset:.9},
      {transform:'translate('+x+'px,'+y+'px) scale('+scale+') rotateY(85deg)',opacity:0}
    ],570,205));
    const landed=incoming||seat(e.seat)?.querySelector('.backs b');
    if(landed)animate(landed,[{filter:'brightness(1.25)',boxShadow:'0 0 0 3px #ffc449,0 0 20px #ffd46a'},{filter:'brightness(1)',boxShadow:getComputedStyle(landed).boxShadow}],535,710);
  }
  function transition(s,prev,e){
    collect(prev);
    const note=document.createElement('div');
    note.className='drawNote';
    const who=e.seat===s.me?'你':s.players[e.seat].name;
    note.textContent=e.count?who+' 摸 1 张，继续领出':'牌堆已空，'+who+' 继续领出';
    note.setAttribute('role','status');
    const center=table.querySelector('.center');
    center.append(note);
    removeAfter(note,animate(note,[{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0',offset:.18},{opacity:1,offset:.82},{opacity:0,translate:'0 -5px'}],1170,200));
    if(e.count)drawCard(s,prev,e);
    const turn=center.querySelector('.turn,.watchTurn,.crest');
    if(turn)animate(turn,[{opacity:0},{opacity:1}],160,470);
    lockUntil=performance.now()+(e.count?775:425);
  }
  function after(s,prev){
    fit();
    if(!prev)return;
    if(prev.fresh){lockUntil=0;animLayer?.remove();}
    if(reduced()||!Element.prototype.animate)return;
    if(prev.fresh){
      if(!s.game.history.length){
        const from=origin();
        $all('.hand .card').forEach((c,i)=>moveFrom(c,from,.35,i*67,410));
        $all('.backs').forEach((b,i)=>moveFrom(b,from,.4,40+i*64,410));
      }
      return;
    }
    const draw=prev.actions.findLast(e=>e.type==='draw');
    if(draw&&prev.actions.at(-1)===draw){transition(s,prev,draw);return;}
    if(!prev.actions.some(e=>e.type==='play'))return;
    if(draw)collect(prev);
    for(const group of $all('.trickPlay')){
      const idx=+group.dataset.event;
      if(idx<prev.start){
        const from=prev.items.get(idx),to=rect(group);
        if(from)animate(group,[{translate:(from.x-to.x)+'px '+(from.y-to.y)+'px'},{translate:'0 0'}],245);
        continue;
      }
      const seatNo=+group.dataset.seat;
      $all('.landed',group).forEach((el,i)=>{
        const from=seatNo===s.me?prev.hand.get(+el.dataset.face):place(seatNo);
        moveFrom(el,from,seatNo===s.me?1.42:.64,Math.min(i,6)*32,370);
      });
      animate(group.querySelector('.byline'),[{opacity:0,translate:'0 -4px'},{opacity:1,translate:'0 0'}],185,175);
    }
  }
  window.addEventListener('resize',fit);
  return {before,after,delay:()=>Math.max(0,lockUntil-performance.now())};
})();

