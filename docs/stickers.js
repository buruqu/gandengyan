const stickerNames = ['好耶！','干瞪眼','别炸我','轮到谁','安可！','贴贴','我先来！','诶嘿！','接不上','再一局！','加油呀','看我的','红挑染猪','粉音猪','摩卡猪','星星猪','鸫鸫猪','红茶猪'];

for(let j=0;j<troupe.length;j++)for(let k=0;k<moods.length;k++)
  stickerNames.push(troupe[j]+' · '+(k===15?taglines[j]:moods[k]));
const replySticker=stickerNames.push('爱音 · 回应了你的消息')-1;
function stickerArt(index) {
  const i = Number.isInteger(index) && stickerNames[index] ? index : 0;
  if(i===replySticker)return '<span class="stickerArt anonReply" role="img" aria-label="'+stickerNames[i]+'"></span>';
  if(i>=18)return chibiArt(Math.floor((i-18)/moods.length),(i-18)%moods.length);
  if(i>=12)return '<span class="stickerArt pigArt pig'+i+'" role="img" aria-label="'+stickerNames[i]+'"></span>';
  if(i>=6)return '<span class="stickerArt bandArt band'+i+'" role="img" aria-label="'+stickerNames[i]+'"><span class="face face'+i+'"></span><b>'+stickerNames[i]+'</b></span>';
  const ink = '#492e37', pink = '#ff677e', aqua = '#52daca', blue = '#74c6ff', gold = '#ffcc46';
  const tone = [gold,blue,aqua,gold,pink,pink][i];
  const path = (d, fill='none', w=4, stroke=ink) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const oval = (x,y,rx,ry,fill,w=0) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${ink}" stroke-width="${w}"/>`;
  const group = (transform, body) => `<g transform="${transform}">${body}</g>`;
  const mirror = body => body+group('translate(160 0) scale(-1 1)',body);
  const star = (x,y,s,color) => group(`translate(${x} ${y}) scale(${s})`,
    path('M0-14 5-5 15-4 8 4 10 14 0 9-10 14-8 4-15-4-5-5Z',color,3));
  const heart = (x,y,s,color) => group(`translate(${x} ${y}) scale(${s})`,
    path('M0 12C-24-2-9-17 0-7C9-17 24-2 0 12Z',color,3));
  const note = (x,y,angle,color) => group(`translate(${x} ${y}) rotate(${angle})`,
    path('M0 3V-15Q13-14 12-5L5-7V5Q4 13-5 12C-15 10-11 0 0 3Z',color,3));
  const face='M36 52Q31 10 42 13Q50 13 67 29Q80 26 93 29Q111 11 119 14Q127 18 124 52C151 94 117 108 80 108C43 108 9 94 36 52Z';
  const eye = [
    path('M48 69Q55 53 65 68','none',5),
    oval(56,65,12,14,'white',4)+oval(58,65,4,5,ink),
    path('M45 63 64 69 46 75','none',5)+path('M47 76Q43 86 37 90Q31 95 37 100Q50 103 55 76Z',blue,2),
    oval(57,65,7,11,ink)+oval(59,61,2.6,3,'white')+path('M46 48Q53 43 61 48','none',3.5),
    star(56,65,.91,gold),
    heart(56,66,.94,pink)
  ][i];
  const mouth = [
    path('M68 73Q80 78 92 73C91 97 69 97 68 73Z',pink),
    oval(80,82,6,5,'white',3.5),
    path('M67 88Q70 78 76 84Q80 78 84 84Q91 78 93 88Z',pink,3),
    oval(80,81,5,7,pink,3.5),
    path('M69 78Q80 81 91 78Q81 100 69 78Z',pink,3),
    path('M69 80Q75 88 80 79Q85 88 91 80')
  ][i];
  const cat = path(face,'white',5)+mirror(path('M42 45 42 23Q50 26 58 36Z','#ffb2bc',0))+
    mirror(oval(47,80,11,5.5,'#ffb3bf')+path('M41 79l-1 3m8-3-1 3','none',2.5,pink))+
    mirror(eye)+mouth+star(106,36,.88,pink)+oval(103,32,2,2,'white')+
    mirror(path('M33 74 22 71M33 81 22 84','none',3));
  const paw = (x,y,angle,pads=true) => group(`translate(${x} ${y}) rotate(${angle})`,
    path('M-11 15Q-17 3-12-8Q-8-17 0-13Q10-16 13-5Q16 3 10 17Z','white')+
    (pads?oval(0,4,6,5,'#ff9aaa')+oval(-6,-4,2,2.5,pink)+oval(0,-6,2,2.5,pink)+oval(6,-4,2,2.5,pink):
      path('M-4-10v4m7-5v4','none',2.4)));
  const hands = [
    mirror(paw(26,90,-30)),
    mirror(paw(52,107,-12,false)),
    mirror(paw(60,98,21,false)),
    paw(93,100,24,false)+paw(37,106,-25),
    paw(33,92,-31)+group('rotate(26 106 99)',path('M101 93H111L110 127H102Z',blue)+oval(106,89,13,14,'#cec2ec',4)+path('M96 86H116M96 92H116M103 80V98M110 80V98','none',1.7))+paw(112,111,25,false),
    heart(80,108,1.77,pink)+mirror(paw(53,108,31,false))
  ][i];
  const extras = [
    note(19,40,-19,aqua)+star(140,59,.76,gold)+star(75,13,.5,blue),
    note(140,41,13,pink)+path('M18 45 9 38M20 36 14 24M29 33 28 21','none',4,ink),
    group('translate(20 40) rotate(-26)',oval(0,4,12,12,ink)+path('M0-7Q-2-18 9-16','none',3)+star(10,-16,.48,gold)+oval(-4,1,3,2,'white'))+note(140,38,20,aqua),
    path('M127 28C123 9 154 9 150 28C149 36 138 34 138 43','none',10,ink)+path('M127 28C123 9 154 9 150 28C149 36 138 34 138 43','none',4,gold)+oval(138,54,4,4,gold,3)+note(19,45,-14,blue),
    note(142,41,15,blue)+note(17,50,-20,pink)+star(78,14,.55,gold),
    heart(18,47,.93,pink)+note(141,54,16,aqua)+heart(83,14,.7,pink)
  ][i];
  const tilt=[-5,0,3,-10,5,-4][i];
  const shape=group(`rotate(${tilt} 80 66)`,cat);
  const text = `<text x="80" y="148" text-anchor="middle" font-family="Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif" font-size="${i===5?38:34}" font-weight="1000" letter-spacing="1" paint-order="stroke fill" `;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="stickerArt" viewBox="0 0 160 160" role="img" aria-label="${stickerNames[i]}" stroke-linejoin="round" stroke-linecap="round">
    ${path('M10 57Q1 13 33 18Q40-4 68 12Q83-3 95 13Q116-1 124 12Q158 3 154 47L149 80Q157 105 138 118L125 135H35L15 116Q1 98 10 57Z','white',5,'white')}
    ${path('M41 125Q41 94 80 96Q119 94 119 125Z',tone)}
    ${shape}${extras}${hands}
    ${text}stroke="white" stroke-width="14" fill="white">${stickerNames[i]}</text>
    ${text}stroke="${ink}" stroke-width="7" fill="${tone}">${stickerNames[i]}</text>
  </svg>`;
}
