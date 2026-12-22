'use strict';

// The table is repainted for each move. Reactions live beside it for their entire lifetime.
function createBalloons(stage,content){
  const layer=document.createElement('div');
  layer.id='chatBalloons';
  stage.append(layer);
  const active=new Map();
  let expiry,frame,snapshot;
  function clear(){
    clearTimeout(expiry);
    active.clear();
    layer.replaceChildren();
    snapshot=null;
  }
  function show(m){
    const existing=active.get(m.from);
    if(existing?.m.id===m.id)return;
    existing?.node?.remove();
    const lifetime=m.text?Math.min(9000,4200+[...m.text].length*100):5000;
    active.set(m.from,{m,until:Date.now()+lifetime});
  }
  function place(node,player,viewport){
    const anchor=player.querySelector('.avatar')||player;
    const r=anchor.getBoundingClientRect();
    const cx=r.left-viewport.left+r.width/2,cy=r.top-viewport.top+r.height/2;
    const w=node.offsetWidth,h=node.offsetHeight,W=viewport.width,H=viewport.height;
    const narrow=W<=680&&H>W;
    const self=player.classList.contains('self');
    const side=cx>W/2?'left':'right';
    const gap=node.classList.contains('words')?11:6;
    let dir='above';
    if(self&&(narrow||node.classList.contains('picture')))dir='right';
    else if(player.classList.contains('across')&&!narrow)dir='left';
    else if((narrow&&player.classList.contains('lower'))||cy-h-r.height/2<Math.min(H*.12,72))dir=side;
    const clamp=(v,max)=>Math.min(Math.max(6,max-6),Math.max(6,v));
    let x=dir==='right'?cx+r.width/2+gap:dir==='left'?cx-r.width/2-gap-w:cx-w/2;
    let y=dir==='above'?cy-r.height/2-gap-h:cy-h/2;
    if(self&&!narrow&&dir==='right')y-=r.height*.29;
    if(self&&narrow){
      const quick=stage.querySelector('.quick')?.getBoundingClientRect();
      if(quick){
        const free=quick.left-viewport.left-w-gap;
        x=Math.min(free,Math.max(x,cx+r.width/2+W*.13));
        if(x<cx+r.width/2){
          dir='above';x=cx-w/2;y=cy-r.height/2-h-gap;
        }
      }
    }
    x=Math.round(clamp(x,W-w));y=Math.round(clamp(y,H-h));
    node.dataset.side=dir;
    node.style.left=x+'px';
    node.style.top=y+'px';
    node.style.setProperty('--tail',Math.max(9,Math.min(w-20,cx-x-6))+'px');
  }
  function sync(s){
    snapshot=s;
    clearTimeout(expiry);
    if(!active.size)return;
    if(!s||s.spectator){clear();return;}
    const now=Date.now(),viewport=layer.getBoundingClientRect();
    let next=Infinity;
    for(const [id,item] of active){
      const i=s.players.findIndex((p,n)=>(p.id||(n===s.me?'me':null))===id);
      const host=i<0?null:stage.querySelector('#table [data-player="'+i+'"]');
      if(item.until<=now||!host){
        item.node?.remove();active.delete(id);continue;
      }
      if(!item.node){
        const node=document.createElement('span');
        node.className='balloon '+(item.m.text?'words':'picture');
        node.dataset.msg=String(item.m.id);
        node.setAttribute('role','status');
        node.innerHTML=content(item.m);
        item.node=node;
        layer.append(node);
      }
      place(item.node,host,viewport);
      next=Math.min(next,item.until);
    }
    if(next!==Infinity)expiry=setTimeout(()=>sync(snapshot),Math.max(1,next-Date.now()+5));
  }
  function resize(){
    if(!active.size||frame)return;
    frame=requestAnimationFrame(()=>{frame=null;sync(snapshot);});
  }
  window.addEventListener('resize',resize);
  window.visualViewport?.addEventListener('resize',resize);
  return {show,sync,clear};
}
