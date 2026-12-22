'use strict';
const http = require('node:http');
const {randomBytes, randomInt} = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const GDY = require('./docs/engine.js');

function fail(status, message) {
  throw Object.assign(new Error(message), {status});
}
const slots = Array.from({length:GDY.MAX_PLAYERS},(_,i)=>i);
const AVATAR_COUNT = 24;
const STICKER_COUNT = 18 + 12 * 16 + 1;
function avatarValid(value) {
  if (Number.isInteger(value) && value>=0 && value<AVATAR_COUNT) return true;
  const prefix='data:image/jpeg;base64,';
  if (typeof value!=='string' || value.length>65536 || !value.startsWith(prefix)) return false;
  const payload=value.slice(prefix.length);
  const jpeg=Buffer.from(payload,'base64');
  if (jpeg.toString('base64')!==payload || jpeg.length<24 ||
      jpeg.readUInt16BE(0)!==0xffd8 || jpeg.readUInt16BE(jpeg.length-2)!==0xffd9) return false;
  // Read JPEG segment boundaries up to the first scan. A canvas export is 144px square.
  let frame=false;
  for (let i=2;i+4<=jpeg.length-2;) {
    if (jpeg[i]!==255) return false;
    const marker=jpeg[i+1], size=jpeg.readUInt16BE(i+2);
    if (size<2 || i+2+size>jpeg.length-2) return false;
    if (marker===0xc0 || marker===0xc2) {
      if (frame || size<11 || jpeg.readUInt16BE(i+5)!==144 || jpeg.readUInt16BE(i+7)!==144) return false;
      frame=true;
    }
    if (marker===0xda) return frame && size>=8 && i+2+size<jpeg.length-2;
    i+=2+size;
  }
  return false;
}
// Canvas exports static WebP. Verify both extended canvas and encoded frame size.
function stickerImage(value) {
  const prefix='data:image/webp;base64,';
  if (typeof value!=='string' || value.length>65536 || !value.startsWith(prefix)) return false;
  const payload=value.slice(prefix.length), b=Buffer.from(payload,'base64');
  if (b.toString('base64')!==payload || b.length<26 || b.toString('latin1',0,4)!=='RIFF' ||
      b.readUInt32LE(4)!==b.length-8 || b.toString('latin1',8,12)!=='WEBP') return false;
  let canvas, profileSeen=false, alphaSeen=false, frame=false;
  for (let i=12;i<b.length;) {
    if (frame || i+8>b.length) return false;
    const type=b.toString('latin1',i,i+4), size=b.readUInt32LE(i+4), start=i+8;
    i=start+size+(size%2);
    if (i>b.length) return false;
    let w,h;
    if (type==='VP8X' && start===20 && size===10 && !(b[start]&2)) {
      w=b.readUIntLE(start+4,3)+1;
      h=b.readUIntLE(start+7,3)+1;
      canvas={w,h};
     } else if (type==='ICCP' && canvas && !profileSeen && !alphaSeen && (b[20]&32) &&
               size>=128 && size<=8192 && b.readUInt32BE(start)===size && b.toString('ascii',start+36,start+40)==='acsp') {
      // Chromium can embed an sRGB ICC profile in canvas WebP exports.
      profileSeen=true;
      continue;
    } else if (type==='ALPH' && canvas && !alphaSeen && size>1) {
      alphaSeen=true;
      continue;
    }
    else if (type==='VP8 ' && size>10 && !(b[start]&1) && b.readUIntBE(start+3,3)===0x9d012a) {
      w=b.readUInt16LE(start+6)&0x3fff;
      h=b.readUInt16LE(start+8)&0x3fff;
      frame=true;
    } else if (type==='VP8L' && size>5 && b[start]===0x2f) {
      const bits=b.readUInt32LE(start+1);
      w=(bits&0x3fff)+1;
      h=((bits>>>14)&0x3fff)+1;
      frame=true;
    } else return false;
    if (!w || !h || w>256 || h>256 || (canvas && (w!==canvas.w || h!==canvas.h))) return false;
  }
  return frame;
}
function chat(room,p,data,now) {
  const {after=0}=data;
  if (!Number.isSafeInteger(after) || after<0) fail(400,'消息序号无效');
  const keys=['text','sticker','image'].filter(k=>Object.hasOwn(data,k));
  if (keys.length>1) fail(400,'每次只能发送一种内容');
  if (keys.length) {
    const key=keys[0];
    let value=data[key];
    if (key==='text') {
      if (typeof value!=='string' || !value.trim() || [...value.trim()].length>80 ||
          !value.isWellFormed() || /[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(value.trim()))
        fail(400,'请输入 1 至 80 个有效字符');
      value=value.trim();
    } else if (key==='sticker') {
      if (!Number.isInteger(value) || value<0 || value>=STICKER_COUNT) fail(400,'表情无效');
    } else if (!stickerImage(value)) fail(400,'图片无效，请重新选择');
    p.sent=p.sent.filter(time=>now-time<5000);
    if (p.sent.length>=6) fail(429,'发送太快，请稍后再试');
    p.sent.push(now);
    room.messages.push({id:++room.chatSeq,from:p.id,name:p.name,time:now,[key]:value});
    if (room.messages.length>40) room.messages.shift();
  }
  return {messages:room.messages.filter(m=>m.id>Math.max(after,p.joinSeq)),chatSeq:room.chatSeq};
}
function profile(data, players, current) {
  const others=players.filter(q=>q!==current);
  const {name=current?.name,slot=current?.slot ?? slots.find(i=>others.every(q=>q.slot!==i)),
    avatar=current?.avatar ?? slot}=data;
  if (!slots.includes(slot)) fail(400,'座位无效');
  if (others.some(q=>q.slot===slot)) fail(409,'该座位已有人，请重新选择');
  if (!avatarValid(avatar)) fail(400,'头像无效，请重新选择');
  if (typeof name !== 'string' || !name.trim() || [...name.trim()].length > 12 ||
      /[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(name))
    fail(400, '昵称请填 1 至 12 个有效字符');
  if (others.some(q=>q.name===name.trim())) fail(409,'昵称已被使用，请换一个');
  return {name:name.trim(),slot,avatar};
}
function player(data,now,players=[]) {
  return {...profile(data,players), id:randomBytes(9).toString("base64url"), sent:[], joinSeq:0, score:0, autoPlay:false, token:randomBytes(24).toString('hex'), seen:now};
}
const online = (p, now) => now - p.seen < 10000;
const AUTO_DELAY=1500;
function validTurnSeconds(seconds) {
  if (!Number.isInteger(seconds) || (seconds!==0 && (seconds<5 || seconds>300)))
    fail(400,'出牌时间须为 5～300 秒的整数，或选不限时');
  return seconds;
}
function resetControl(room) {
  room.turnDeadline=null;
  for (const p of room.players) p.autoPlay=false;
}
function startTurn(room, now) {
  const active=room.players[room.game.turn];
  const delay=active.autoPlay ? AUTO_DELAY : room.turnSeconds*1000;
  room.turnDeadline=delay ? now+delay : null;
}
// Manual plays, timed-out turns and subsequent automatic turns settle through one path.
function play(room, ids, now, timedOut=false) {
  const {game,players}=room;
  const actor=players[game.turn], index=game.history.length;
  GDY.act(game,game.turn,ids);
  // Passing may also append a draw. Only the first event is the actor's decision.
  if (timedOut) {
    actor.autoPlay=true;
    game.history[index].timedOut=true;
  }
  if (actor.autoPlay) game.history[index].auto=true;
  if (game.winner!==null) {
    room.completed++;
    room.dealer=players[game.winner];
    players.forEach((p,i)=>p.score+=game.delta[i]);
    resetControl(room);
  } else startTurn(room,now);
  room.version++;
}
function remove(room, p, reason) {
  const interrupted = room.game && room.game.winner === null;
  room.players.splice(room.players.indexOf(p), 1);
  room.game = null;
  resetControl(room);
  if (!interrupted) room.gameNo = room.completed;
  if (room.host === p) room.host = room.players[0];
  if (room.dealer === p) room.dealer = room.players[0];
  room.message = p.name + reason + (interrupted ? '，本局中止，不计分' : '');
  room.version++;
}
function roster(players,now,preview=false) {
  return players.map(q=>({id:q.id,name:q.name,slot:q.slot,avatar:q.avatar,score:q.score,online:online(q,now),
    ...(!preview?{autoPlay:q.autoPlay}:{})}));
}
function kick(room, host, data, now) {
  if (room.host!==host) fail(403,'仅房主可移出成员');
  if (data.targetId===host.id) fail(403,'不能移出自己');
  const player=room.players.find(q=>q.id===data.targetId);
  const target=player || [...room.watchers.values()].find(w=>w.id===data.targetId);
  if (!target) fail(409,'该成员已离开，请刷新成员列表');
  if (data.targetOnline!==undefined && data.targetOnline!==online(target,now))
    fail(409,'该成员的在线状态已变化，请重新确认');
  if (player) {
    const phase=!room.game?'waiting':room.game.winner===null?'playing':'finished';
    if (data.matchNo!==room.matchNo || data.gameNo!==room.gameNo || data.phase!==phase || data.dealId!==room.dealId)
      fail(409,'牌局状态已变化，请重新确认');
    remove(room,player,'已被房主移出房间');
  } else {
    room.watchers.delete(target.token);
  }
  // Briefly explain a revoked session to reconnecting clients without banning new visits.
  room.kicked.set(target.token,now+120000);
  if (room.kicked.size>64) room.kicked.delete(room.kicked.keys().next().value);
}
function validLimit(value) {
  if (!Number.isSafeInteger(value) || value<=0) fail(400,'每轮把数须为正整数');
  return value;
}
function matchInfo(room) {
  const {handLimit,completed,matchNo,nextLimit}=room;
  return {handLimit,completed,matchNo,nextLimit,turnSeconds:room.turnSeconds,matchOver:completed===handLimit,
    spectatorCount:room.watchers.size};
}
function view(room, p, now) {
  const {code,players,version,gameNo,game,message} = room;
  const me = players.indexOf(p);
  const spectator=me===-1;
  return {code,...matchInfo(room),spectator,chatSeq:spectator?0:room.chatSeq, token:p.token, me, host:players.indexOf(room.host), version, gameNo, message,
    serverNow:now,turnDeadline:room.turnDeadline,
    ...(room.host===p?{dealId:room.dealId,watchers:Array.from(room.watchers.values(),w=>({id:w.id,number:w.number,online:online(w,now)}))}:{}),
    ...(spectator?{watcherNumber:p.number}:{}),
    players:roster(players,now),
    game:game && {...game, deck:Array(game.deck.length).fill(null),
      hands:game.hands.map((h,i)=>!spectator && (i===me || game.winner!==null) ? h : Array(h.length).fill(null))}};
}
function createServer(clock = Date.now, env = process.env) {
  const allowedOrigin=env.ALLOWED_ORIGIN || '';
  const apiOnly=env.API_ONLY==='1';
  if (allowedOrigin && (!/^https?:\/\//.test(allowedOrigin) || new URL(allowedOrigin).origin!==allowedOrigin))
    throw new Error('ALLOWED_ORIGIN 应仅包含协议、域名及可选端口，如 https://buruqu.github.io');
  // Count only room admissions. People sharing a network can still sync, play and leave.
  // A proxy may share this quota across users. Never trust client-provided IP headers.
  const admissions=new Map();
  function limitEntry(req, res, action) {
    if (!['create','join','preview','watch'].includes(action)) return;
    const peer=req.socket.remoteAddress, now=clock();
    let bucket=admissions.get(peer);
    if (!bucket || now>=bucket.until) {
      if (!bucket && admissions.size>=4096) fail(429,'访问繁忙，请稍后再试');
      bucket={until:now+60000,create:0,enter:0};
      admissions.set(peer,bucket);
    }
    if (action==='create' ? ++bucket.create>12 : ++bucket.enter>90) {
      res.setHeader('Retry-After',Math.ceil((bucket.until-now)/1000));
      fail(429,'请求太频繁，请稍后再试');
    }
  }
  const rooms = new Map();
  function expire(room, now) {
    for (const [token,until] of room.kicked)
      if (now>=until) room.kicked.delete(token);
    for (const [token,w] of room.watchers)
      if (now-w.seen>=120000) room.watchers.delete(token);
    for (const p of [...room.players])
      if (now - p.seen >= 120000) remove(room,p,'长时间掉线，已离桌');
    if (!room.players.length) rooms.delete(room.code);
    // Synchronous with request handling: whichever checks the deadline first advances it once.
    if (room.turnDeadline!==null && now>=room.turnDeadline) {
      const actor=room.players[room.game.turn];
      play(room,GDY.bot(room.game),now,!actor.autoPlay);
    }
  }
  function api(action, data) {
    const now = clock();
    if (!data || typeof data!=='object' || Array.isArray(data)) fail(400,'请求格式不正确');
    if (action==='create') {
      if (rooms.size>=1000) fail(503,'房间已满，请稍后再试');
      let code;
      do {code = String(randomInt(100000,1000000));} while (rooms.has(code));
      const p = player(data,now);
      const handLimit=validLimit(data.handLimit===undefined?8:data.handLimit);
      const turnSeconds=validTurnSeconds(data.turnSeconds===undefined?30:data.turnSeconds);
      const room = {code,turnSeconds,turnDeadline:null,handLimit,nextLimit:handLimit,completed:0,matchNo:1,watchers:new Map(),watcherSeq:0,kicked:new Map(),
        messages:[],chatSeq:0,players:[p],host:p,dealer:p,version:1,gameNo:0,dealId:0,game:null,message:''};
      rooms.set(code,room);
      return view(room,p,now);
    }
    const room = rooms.get(data.code);
    if (room) expire(room,now);
    if (!room?.players.length) fail(404,'房间不存在或已解散');
    if (room.kicked.has(data.token) || (action==='join' && room.kicked.has(data.watchToken)))
      fail(401,'你已被房主移出房间');
    const {players,game} = room;
    const playing = game && game.winner===null;
    if (action==='preview') return {code:room.code,players:roster(players,now,true),playing:!!playing,...matchInfo(room)};
    if (action==='watch') {
      if (room.watchers.size>=32) fail(409,'观战人数已满，请稍后再试');
      const watcher={id:randomBytes(9).toString('base64url'),number:++room.watcherSeq,token:randomBytes(24).toString('hex'),seen:now};
      room.watchers.set(watcher.token,watcher);
      return view(room,watcher,now);
    }
    const watcher=room.watchers.get(data.token);
    if (watcher) {
      if (action==='leave') {
        room.watchers.delete(watcher.token);
        return {ok:true};
      }
      if (action!=='sync') fail(403,'旁观时无法进行此操作');
      watcher.seen=now;
      return view(room,watcher,now);
    }
    if (action==='join') {
      if (playing) fail(409,'本局进行中，请在结算后加入');
      if (players.length>=GDY.MAX_PLAYERS) fail(409,'房间已满');
      if (data.watchToken!==undefined && !room.watchers.has(data.watchToken)) fail(401,'旁观已失效，请重新进入');
      const p = player(data,now,players);
      room.watchers.delete(data.watchToken);
      p.joinSeq=room.chatSeq;
      players.push(p);
      players.sort((a,b)=>a.slot-b.slot);
      room.game = null;
      room.message = '';
      room.version++;
      return view(room,p,now);
    }
    const p = players.find(q=>q.token===data.token);
    if (!p) fail(401,'座位已失效，请重新加入');
    p.seen = now;
    switch(action) {
      case 'kick': kick(room,p,data,now); break;
      case 'transfer': {
        if (room.host!==p) fail(403,'仅房主可转让房主');
        const next=players.find(q=>q.id===data.targetId);
        if (!next || next===p || !online(next,now)) fail(409,'请选择其他在线玩家');
        room.host=next;
        if (!room.gameNo) room.dealer=next;
        room.version++;
        break;
      }
      case 'closeRoom':
        if (room.host!==p) fail(403,'仅房主可解散房间');
        rooms.delete(room.code);
        return {ok:true};
      case 'timing': {
        if (room.host!==p) fail(403,'仅房主可调整出牌时间');
        const seconds=validTurnSeconds(data.turnSeconds);
        if (seconds===room.turnSeconds) break;
        room.turnSeconds=seconds;
        if (playing && !players[game.turn].autoPlay) startTurn(room,now);
        break;
      }
      case 'auto':
        if (!playing) fail(409,'当前没有进行中的对局');
        if (typeof data.enabled!=='boolean') fail(400,'请选择是否托管');
        if (data.enabled===p.autoPlay) break;
        p.autoPlay=data.enabled;
        if (players[game.turn]===p) startTurn(room,now);
        break;
      case 'chat': return chat(room,p,data,now);
      case 'sync': break;
      case 'profile': {
        const next=profile(data,players,p);
        if (next.slot!==p.slot) {
          if (playing) fail(409,'本局进行中，暂时不能换座');
          room.game=null;
        }
        Object.assign(p,next);
        players.sort((a,b)=>a.slot-b.slot);
        room.version++;
        break;
      }
      case 'leave':
        remove(room,p,'已离桌');
        if (!players.length) rooms.delete(room.code);
        return {ok:true};
      case 'settings':
        if (room.host!==p) fail(403,'仅房主可设置把数');
        if (room.gameNo && room.completed!==room.handLimit) fail(409,'本轮已开始，不能更改把数');
        room.nextLimit=validLimit(data.handLimit);
        if (!room.gameNo) room.handLimit=room.nextLimit;
        room.version++;
        break;
      case 'start':
        if (room.host!==p) fail(403,'仅房主可开局');
        if (playing) fail(409,'本局已经开始');
        if (players.length<2) fail(409,'至少需要两位玩家');
        if (players.some(q=>!online(q,now))) fail(409,'请等待其他玩家重新连接');
        if (room.completed===room.handLimit) {
          if (data.newMatch!==true) fail(409,'本轮已结束，请明确开启新一轮');
          const limit=validLimit(data.handLimit===undefined?room.nextLimit:data.handLimit);
          room.handLimit=room.nextLimit=limit;
          room.completed=0;
          room.matchNo++;
          for (const player of players) player.score=0;
        } else if (data.newMatch || data.handLimit!==undefined) {
          fail(409,'请在开轮前设置把数，本轮结束后才能开启新一轮');
        }
        room.game = GDY.create(players.length,players.indexOf(room.dealer));
        room.message = '';
        room.gameNo=room.completed+1;
        room.version++;
        // An interrupted hand can be dealt again with the same gameNo.
        room.dealId=room.version;
        resetControl(room);
        startTurn(room,now);
        break;
      case 'act':
        if (!playing) fail(409,'当前没有进行中的对局');
        if (data.version!==room.version) fail(409,'牌局已更新，请重新选牌');
        if (players[game.turn]!==p) fail(403,'还没轮到你');
        if (p.autoPlay) fail(409,'请先取消托管');
        if (!Array.isArray(data.ids) || data.ids.length>game.hands[game.turn].length ||
            !data.ids.every(Number.isInteger) || new Set(data.ids).size!==data.ids.length)
          fail(400,'选牌无效');
        try {play(room,data.ids,now);} catch(e) {fail(400,e.message);}
        break;
      default: fail(404,'接口不存在');
    }
    return view(room,p,now);
  }
  const server = http.createServer(async (req,res)=>{
    const json = (status,value)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(value));
    };
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    try {
      const uri = new URL(req.url,'http://localhost').pathname;
      if (uri.startsWith('/api/') || uri==='/healthz') {
        res.setHeader('Vary','Origin');
        const origin=req.headers.origin;
        const site=req.headers['sec-fetch-site'];
        const protocol=req.socket.encrypted || env.RENDER==='true' ? 'https:' : 'http:';
        const local=!apiOnly && origin===protocol+'//'+req.headers.host;
        if (allowedOrigin && origin===allowedOrigin) res.setHeader('Access-Control-Allow-Origin',allowedOrigin);
        else if ((origin!==undefined && !local) || site==='cross-site' || site==='same-site')
          fail(403,'请在游戏页面操作');
      }
      if (uri==='/healthz') {
        if (!['GET','HEAD'].includes(req.method)) fail(405,'请使用 GET 或 HEAD');
        return json(200,{ok:true});
      }
      if (uri.startsWith('/api/')) {
        if (req.method==='OPTIONS') {
          const headers=req.headers['access-control-request-headers'];
          if (!req.headers.origin || req.headers['access-control-request-method']!=='POST' ||
              (headers && headers.trim().toLowerCase()!=='content-type')) fail(403,'不支持该跨站请求');
          res.writeHead(204,{'Access-Control-Allow-Methods':'POST',
            'Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600'});
          return res.end();
        }
        if (req.method!=='POST') fail(405,'请使用 POST');
        if (req.headers['content-type']?.split(';')[0]!=='application/json') fail(415,'请提交 JSON');
        const action=uri.slice(5);
        limitEntry(req,res,action);
        let size=0;
        const chunks=[];
        for await (const chunk of req) {
          if ((size+=chunk.length)>80*1024) fail(413,'请求过大');
          chunks.push(chunk);
        }
        let data;
        try {data=JSON.parse(Buffer.concat(chunks).toString('utf8'));} catch {fail(400,'请求格式不正确');}
        return json(200,api(action,data));
      }
      if (apiOnly) fail(404,'接口不存在');
      if (!['GET','HEAD'].includes(req.method)) fail(405,'请求方式不正确');
      const file = uri==='/' ? 'index.html' : uri.slice(1);
      const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
        '.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png',
        '.jpg':'image/jpeg','.jpeg':'image/jpeg','.ico':'image/x-icon','.woff2':'font/woff2',
        '.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg'}[path.extname(file)];
      if (!mime || !/^[\w-][\w./-]*$/.test(file) || file.includes('..')) fail(404,'文件不存在');
      const content=await fs.readFile(path.join(__dirname,'docs',file));
      res.writeHead(200,{'Content-Type':mime});
      res.end(content);
    } catch(e) {
      if (e.status) json(e.status,{error:e.message});
      else if (e.code==='ENOENT' || e.code==='ENOTDIR') json(404,{error:'文件不存在'});
      else {console.error(e); json(500,{error:'服务暂时异常，请重试'});}
    }
  });
  const timer = setInterval(()=>{
    const now=clock();
    for (const [peer,bucket] of admissions) if (now>=bucket.until) admissions.delete(peer);
    for (const room of rooms.values()) expire(room,now);
  },15000);
  // A single scheduler covers inactive tabs as well as connected players. Requests
  // run the same deadline check, so a late action cannot slip through between ticks.
  const turns=setInterval(()=>{
    const now=clock();
    for (const room of rooms.values()) {
      if (room.turnDeadline!==null && now>=room.turnDeadline) expire(room,now);
    }
  },200);
  timer.unref();
  turns.unref();
  server.on('close',()=>{clearInterval(timer);clearInterval(turns);});
  return server;
}
module.exports={createServer};
if (require.main===module) {
  const host=process.env.HOST || (process.env.RENDER==='true' ? '0.0.0.0' : '127.0.0.1');
  const server=createServer();
  server.listen(Number(process.env.PORT || 3765),host,()=>{
    console.log('干瞪眼 http://'+host+':'+server.address().port+'/');
  });
}
