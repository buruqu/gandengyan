'use strict';
const troupe=['美竹兰','千早爱音','青叶摩卡','户山香澄','丸山彩','要乐奈','高松灯','长崎爽世','椎名立希','上原绯玛丽','宇田川巴','羽泽鸫'];
const nicknames=['兰','爱音','摩卡','香澄','彩','乐奈','灯','爽世','立希','绯玛丽','巴','鸫'];
const moods=['好耶！','诶？！','呜呜…','气鼓鼓','贴贴♡','接不上','别炸我','嘿嘿～','加油！','干瞪眼','太强了','对不起','想一想','困了…','我赢啦','再一局'];
const taglines=['跟上了','夸夸我','慢慢来','闪闪发光','再试一次','有趣的牌','轮到我了','喝杯茶吧','认真点！','嘿嘿嘿','好气势！','辛苦啦'];
const palette=[
 ['#af3764','#ff9fc4','#40404c','#ef5266'],['#869698','#daebd5','#fff1d6','#f183ad'],
 ['#36a08d','#a5efd7','#507e76','#5acabb'],['#9250b0','#ecb0ff','#84c5f3','#fc526f'],
 ['#ca4578','#ffafbc','#fb9fbf','#f66da2'],['#dba632','#ffec93','#454450','#52bba8'],
 ['#916e77','#ffe0b9','#587697','#8bb9d1'],['#526f9e','#9fd9ff','#ffdda9','#ef9f58'],
 ['#84628e','#cfabd9','#48445a','#9777c5'],['#5b936c','#cce8a0','#f8a49a','#ff829e'],
 ['#499398','#9be3e9','#484356','#ed6358'],['#9a6351','#ffbc7e','#eff1e9','#e2a341']
];
const chibiCache=new Map();
function chibiArt(id,m=-1){
  const cacheKey=id+'-'+m;
  if(chibiCache.has(cacheKey))return chibiCache.get(cacheKey);
  const [iris,light,coat,accent]=palette[id],ink='#482f43',skin='#fff0dc',peach='#f8b899',white='#fffefc';
  const hair=id<6?bandHair(id):moreHair(id),iconOnly=m===-1;
  const path=(d,f='none',s=ink,w=3)=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>';
  const oval=(x,y,rx,ry,f,s='none',w=0)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>';
  const group=(transform,body)=>'<g transform="'+transform+'">'+body+'</g>';
  const mirror=s=>group('translate(200 0) scale(-1 1)',s);
  const all=s=>s+mirror(s);
  const star=(x,y,k,fill='#ffcb38')=>group('translate('+x+' '+y+') scale('+k+')',path('M0 -16 Q2 -3 12 0Q2 2 0 16Q-2 2 -12 0Q-2 -3 0 -16',fill,'white',2.8));
  const heart=(x,y,k)=>group('translate('+x+' '+y+') scale('+k+') rotate(-13)',path('M0 14Q-21 1 -14 -9Q-8 -16 0 -7Q8 -16 14 -9Q21 1 0 14','#ff628c','white',3)+path('M-10 -6l1 -1','none','white',3));
  const tear=(x,y,k)=>group('translate('+x+' '+y+') scale('+k+')',path('M0 -17Q-15 -1 -9 8C-3 17 12 13 10 2Q9 -5 0 -17','#7edafa','#436786',2.3)+oval(-4,4,2.3,4,white));

  function eye(side){
    let [dark,lit]=id===5&&side?[ '#447cca','#9fe5fc' ]:[iris,light];
    const x=73;
    let brow=path('M58 84Q68 78 82 83','none',ink,2.8);
    if([1,2,6,11].includes(m))brow=path('M59 86Q74 86 83 78','none',ink,3.2);
    if([3,8,14].includes(m))brow=path('M57 79Q69 84 85 88','none',ink,3.6);
    let pic;
    if([0,11,13,15].includes(m)||m===7&&side){
      pic=path(m===13||m===11?'M55 103Q70 116 87 104':'M56 110Q70 91 86 106','none',ink,5.2)+path('M55 107l-4 -4','none',ink,3);
    }else if(m===9){
      pic=oval(x,106,8.4,11,ink)+oval(70,103,2,2,white);
    }else if(m===6){
      pic=path('M60 94L82 107L58 116','none',ink,5);
    }else if(m===1){
      pic=oval(x,106,16,17.5,white,ink,2.8)+oval(x+2,106,4,5,ink);
    }else if(m===5){
      pic=path('M56 99Q68 103 86 101','none',ink,5)+path('M60 104q4 8 13 8t11 -8',dark,ink,2)+path('M54 97l4 2');
    }else if(m===4){
      pic=heart(x,107,.95);
    }else{
      const shift=m===12?-4:0;
      pic=oval(x,106,16.5,17.6,white)+
       oval(x+shift+1,106,13.8,17,dark,ink,2.7)+oval(x+shift+1,111,11.8,10.7,lit)+
       path('M'+(x+shift-10)+' 101q11 -5 22 0q-4 -16 -17 -10Z','#45294155','none',0)+
       oval(x+shift+1,104,5.1,7,ink)+oval(x+shift+3,117,5.2,3.4,'#fffcdcaa')+
       oval(x+shift+(side?6:-5),99,5.3,4.3,white)+oval(x+shift+(side?-6:8),111,2.5,2.7,white)+
       path('M54 101Q56 89 70 88Q82 87 89 98Q74 84 59 101L57 106Z',ink,ink,1.7)+
       path('M59 95Q53 96 50 91M60 92l-4 -5','none',ink,2.6);
      if(m===10)pic+=star(74,105,.85);
      if(m===2)pic+=path('M58 116Q72 109 86 118Q74 128 58 122Z','#abecff','#68b1d4',1.5)+tear(60,128,.49);
    }
    let art=brow+pic;
    return side?mirror(art):art;
  }
  let mouth;
  const grin=path('M87 127Q100 130 113 127Q111 144 100 144T87 127','#9c4a51',ink,2.7)+
    path('M92 137Q100 132 108 137Q101 148 92 137','#ff9392','none',0)+path('M90 129l5 1 -3 4Z',white,'none',0);
  if(iconOnly)mouth=[0,2,5,6,7,8,11].includes(id)?path('M93 130q7 6 15 -1','none',ink,2.7):grin;
  else if([0,7,8,10,14,15].includes(m))mouth=grin;
  else if(m===1)mouth=oval(100,134,9,9,'#c45762',ink,3)+oval(100,138,6,3,'#ff9c9b');
  else if(m===2||m===6)mouth=path('M86 138Q93 119 100 131Q107 119 114 138Q101 143 86 138Z','#f28287',ink,3);
  else if(m===3||m===5)mouth=path('M92 132Q98 126 106 132Q111 137 114 132','none',ink,3);
  else if(m===4)mouth=path('M91 129q3 9 9 1q5 8 9 -1','none',ink,3);
  else if(m===9)mouth=path('M95 133h10');
  else if(m===11)mouth=path('M93 133Q101 126 107 133');
  else if(m===12)mouth=path('M95 130l9 -1');
  else mouth=oval(101,133,5,6,'#ba7176',ink,2);
  const cheek=oval(60,122,m===4?17:11,m===4?8:5,'#fc92905c')+path('M56 121l-2 4m8 -4l-2 4m8 -4l-2 4','none','#f18c91',1.8);
  const face=oval(100,99,64,56,peach,ink,3.4)+oval(100,103,62.1,50.5,skin)+all(cheek)+eye(0)+eye(1)+mouth;
  const jacket=path('M44 205L49 174Q54 151 84 146H116Q146 151 151 174L156 205Z',coat,ink,4)+
    path('M77 150L100 191L123 150Z',white,ink,2.7)+path('M79 151L64 157L86 171L99 157L114 171L135 156L120 149Z',white,ink,2.4)+
    path('M99 164L82 158L83 177L99 171L116 177L117 158Z',accent,ink,2.5)+oval(100,167,6,5,accent,ink,2)+
    (id===5?path('M85 153q15 7 30 0','none','#282232',6):'');
  const fist=path('M-12 38L-14 10Q0 6 15 11L15 38Z',coat,ink,3)+path('M-14 20L14 20','none',white,3)+
    path('M-10 9Q-17 1 -11 -6Q-10 -14 -4 -12Q0 -17 5 -12Q13 -13 12 -5Q16 0 9 9Q1 16 -10 9Z',skin,ink,3)+
    path('M-12 -3q8 -3 10 4M-4 -11l1 3M4 -11v3','none','#ae7262',1.7);
  const paw=(x,y,angle)=>group('translate('+x+' '+y+') rotate('+angle+')',fist);
  let arms='',fx='',under='';
  if(!iconOnly){
    if([0,8,14,15].includes(m))arms=all(paw(36,m===8?139:119,-20));
    if([2,3,6].includes(m))arms=all(paw(58,m===2?127:145,-12));
    if([4,11].includes(m))arms=all(paw(87,147,9));
    if([7,12].includes(m))arms=paw(94,146,15);
    if(m===1)arms=all(paw(43,140,-45));
    if(m===0||m===14||m===10)fx=star(22,77,1.28)+star(168,38,1.04,'#ff9371')+star(183,61,.6)+star(41,42,.76);
    if(m===1)fx=all(path('M24 85L5 70L16 64L6 39L30 58L20 65Z','#ffd63d',ink,2.6));
    if(m===2)fx=tear(26,129,.9)+tear(166,121,.76)+tear(182,138,.5);
    if(m===3)fx=group('translate(155 49) rotate(15)',path('M-17 -5Q-5 -4 -6 -16M6 -16Q5 -5 17 -6M17 6Q6 4 6 16M-6 16Q-4 5 -16 6','none',white,10)+path('M-17 -5Q-5 -4 -6 -16M6 -16Q5 -5 17 -6M17 6Q6 4 6 16M-6 16Q-4 5 -16 6','none','#f44655',5));
    if(m===4||m===15)fx=heart(27,74,.94)+heart(171,53,1.07)+heart(178,88,.62);
    if(m===5||m===9)fx=path('M35 56v32M44 51v31M52 56v21','none','#665994',4.6)+all(oval(25,121,4,4,white,ink,1.6));
    if(m===6||m===11)fx=tear(159,71,1.03)+tear(179,95,.59);
    if(m===7)fx=star(152,109,1.1)+star(173,96,.57);
    if(m===8)fx=all(path('M14 106L5 99M20 91L12 72M32 85L32 71','none','#ff7938',6));
    if(m===12||m===13)fx='<text x="151" y="74" fill="#8b75d0" stroke="white" stroke-width="7" paint-order="stroke fill" font-family="Arial" font-size="46" font-weight="1000" transform="rotate(12 170 55)">'+(m===12?'?':'Z')+'</text>'+oval(145,85,3.8,4,white);
    if(m===13)fx+=oval(121,127,10,10,'#cdedffa1','#7dbfe0',2)+oval(118,123,3,2,white);
  }
  const tilt=iconOnly?[-3,4,-7,3,5,7,-4,3,-2,7,-4,2][id]:[-7,5,0,-4,7,6,-5,-7,-4,0,5,1,-11,11,5,-4][m];
  const head=group('rotate('+tilt+' 100 109)',hair.back+face+hair.front);
  const caption=m===15?taglines[id]:moods[m],label=troupe[id]+(iconOnly?'':' · '+caption);
  let text='';
  if(!iconOnly){
    const letters=['#ffb619','#ff8136','#59beee','#ff5f6f','#fa78ac','#8c8ee0','#fc7e55','#ff94ad','#f58622','#56b8bd','#ffcd32','#749eea','#82b2e4','#aa97ef','#ff724f',accent][m];
    const tag='<text x="100" y="188" text-anchor="middle" font-family="Microsoft YaHei,PingFang SC,sans-serif" font-weight="1000" font-size="'+(caption.length>3?36:41)+'" paint-order="stroke fill" transform="rotate(-4 100 170)" ';
    text=tag+'fill="white" stroke="white" stroke-width="15">'+caption+'</text>'+tag+'stroke="#48293e" fill="'+letters+'" stroke-width="8">'+caption+'</text>';
  }
  const svg='<svg xmlns="http://www.w3.org/2000/svg" class="'+(iconOnly?'qAvatar':'stickerArt chibi')+'" viewBox="'+(iconOnly?'12 6 176 176':'0 0 200 200')+'" role="img" aria-label="'+label+'" stroke-linejoin="round" stroke-linecap="round">'+
    (iconOnly?'<rect width="200" height="200" fill="'+accent+'"/><circle cx="100" cy="99" r="87" fill="white" opacity=".54"/>':'')+
    under+jacket+head+arms+fx+text+'</svg>';
  chibiCache.set(cacheKey,svg);return svg;
}
