'use strict';
// The lobby always shows the original café panorama.
const savedScene=read('scene',{},true);
let scene={
  light:savedScene.light==='warm'?'warm':'day',
  lens:['near','wide','overhead'].includes(savedScene.lens)?savedScene.lens:'overhead'
};
function applyScene(s) {
  document.body.classList.toggle('warm',s.light==='warm');
  document.body.classList.toggle('wideView',s.lens==='wide');
  document.body.classList.toggle('overhead',s.lens==='overhead');
}
applyScene(scene);

function chooseTheme() {
  const draft={...scene};
  show('RiNG 咖啡厅',
    '<div class="sceneOptions">'+['day','warm'].map((key,i)=>
      '<button class="scene '+key+'" data-light="'+key+'"><span></span>'+(i?'暖光':'日光')+'</button>').join('')+
    '</div><h3>打牌视角</h3><div class="options"><button data-lens="overhead">桌面俯视</button><button data-lens="near">桌边近景</button><button data-lens="wide">原图全景</button></div>'+
    '<div class="row"><button class="plain cancel">取消</button><button class="primary apply">保存</button></div>', 'theme');
  const lights=[...modal.querySelectorAll('[data-light]')],lenses=[...modal.querySelectorAll('[data-lens]')];
  let saved=false;
  function update(){
    for(const el of lights)el.setAttribute('aria-pressed',el.dataset.light===draft.light);
    for(const el of lenses){
      const selected=el.dataset.lens===draft.lens;
      el.classList.toggle('on',selected);el.setAttribute('aria-pressed',selected);
    }
    applyScene(draft);
  }
  lights.forEach(el=>el.onclick=()=>{draft.light=el.dataset.light;update();});
  lenses.forEach(el=>el.onclick=()=>{draft.lens=el.dataset.lens;update();});
  modal.querySelector('.cancel').onclick=dismiss;
  modal.querySelector('.apply').onclick=()=>{
    saved=true;scene=draft;save('scene',scene,true);dismiss();
  };
  modal.addEventListener('close',()=>{if(!saved)applyScene(scene);},{once:true});
  update();
}
