(() => {
  'use strict';
  const MAX_PLAYERS=6;
  const face = r => ({11:'J',12:'Q',13:'K',14:'A',15:'2'})[r] || String(r);
  const sorted = cards => cards.sort((a,b) => a.r-b.r || a.id-b.id);
  const bomb = c => c.type === 'bomb' || c.type === 'rocket';

  function create(n, dealer=0, rng=Math.random) {
    if (!Number.isInteger(n) || n<2 || n>MAX_PLAYERS || !Number.isInteger(dealer) || dealer<0 || dealer>=n)
      throw Error('人数或庄家座位不正确');
    const deck = Array.from({length:54}, (_,id) => id<52
      ? {id,r:3+Math.floor(id/4),s:'SHDC'[id%4]} : {id,r:id-36,s:'J'});
    for (let i=53;i>0;i--) {
      const j = Math.floor(rng()*(i+1));
      [deck[i],deck[j]] = [deck[j],deck[i]];
    }
    const hands = Array.from({length:n},()=>[]);
    for (let i=0;i<=n*5;i++) hands[(dealer+i)%n].push(deck.pop());
    hands.forEach(sorted);
    return {hands,deck,turn:dealer,dealer,last:null,passes:0,winner:null,
      delta:Array(n).fill(0),multiplier:1,settlement:null,round:1,history:[]};
  }

  function beats(c,p) {
    if (!p) return true;
    if (p.type==='rocket') return false;
    if (c.type==='rocket') return true;
    if (bomb(c)) return !bomb(p) || c.size>p.size || (c.size===p.size && c.rank>p.rank);
    return c.type===p.type && c.size===p.size && c.rank>p.rank &&
      (c.rank===p.rank+1 || c.rank===15);
  }

  function combo(cards, prev=null, allowLone=false) {
    const size=cards.length;
    if (!size || new Set(cards.map(c=>c.id)).size!==size) return null;
    const real=cards.filter(c=>c.r<=15).map(c=>c.r);
    const candidates=[];
    function add(type,rank,label) {
      const c={type,rank,size,label};
      if (beats(c,prev)) candidates.push(c);
    }
    if (!real.length) {
      if (size===2) add('rocket',17,'双王炸');
      if (size===1 && allowLone && !prev) add('single',3,'单张 3');
    } else {
      const lo=Math.min(...real), hi=Math.max(...real);
      if (lo===hi && (hi<15 || size===real.length)) {
        if (size===1) add('single',lo,'单张 '+face(lo));
        else if (size===2) add('pair',lo,'对子 '+face(lo));
        else add('bomb',lo,size+'张炸 · '+face(lo));
      }
      if (size>=3 && hi<15) {
        const maxCopies=Math.max(...real.map(r=>real.filter(x=>x===r).length));
        for (const copies of [1,2]) {
          if (maxCopies>copies || size%copies) continue;
          const length=size/copies;
          for (let start=Math.min(lo,15-length);start>=3 && start+length>hi;start--)
            add(copies===1?'straight':'pairs',start,
              (copies===1?'顺子 ':'连对 ')+face(start)+'–'+face(start+length-1));
        }
      }
    }
    return (prev && candidates.find(c=>!bomb(c))) || candidates[0] || null;
  }

  // Generate one representative per rank pattern, treating equal suits as interchangeable.
  function moves(hand,prev=null,allowLone=false) {
    const groups=Array.from({length:16},()=>[]), wild=[];
    for (const c of hand) (c.r>15?wild:groups[c.r]).push(c);
    const options=new Map();
    function consider(cards) {
      const key=cards.map(c=>c.id).join(',');
      if (options.has(key)) return;
      const c=combo(cards,prev,allowLone && hand.length===1);
      if (!c) return;
      const jokers=cards.filter(x=>x.r>15).length;
      let score=c.rank + jokers*7 + (bomb(c)?52:0) - c.size*10;
      if (prev) score=c.rank+jokers*7+(bomb(c)?60+c.size*10:0);
      if (hand.length===cards.length) score-=1000;
      if (hand.length===cards.length+1 && wild.length-jokers===1) score+=90;
      if (c.type==='single' && groups[c.rank].length>1) score+=groups[c.rank].length*4;
      options.set(key,{ids:cards.map(x=>x.id),score});
    }
    if (wild.length) consider(wild);
    for (let r=3;r<=15;r++) {
      for (let amount=1;amount<=groups[r].length;amount++)
        for (let j=0;j<=(r===15?0:wild.length);j++)
          consider(groups[r].slice(0,amount).concat(wild.slice(0,j)));
    }
    for (const copies of [1,2]) {
      if (prev && prev.type!==(copies===1?'straight':'pairs')) continue;
      const first=prev?prev.rank+1:3;
      for (let start=first;start<=(prev?first:14);start++) {
        const cards=[];
        let missing=0;
        for (let end=start;end<=14;end++) {
          const block=groups[end].slice(0,copies);
          missing+=copies-block.length;
          if (missing>wild.length) break;
          cards.push(...block);
          const size=cards.length+missing;
          if (size>=3 && (!prev || size===prev.size)) consider(cards.concat(wild.slice(0,missing)));
          if (prev && size>=prev.size) break;
        }
      }
    }
    return [...options.values()].sort((a,b)=>a.score-b.score).map(x=>x.ids);
  }

  function bot(state) {
    return moves(state.hands[state.turn],state.last?.combo,!state.deck.length)[0] || [];
  }

  // A play is one accepted hand, regardless of how many cards it contains.
  // Count from the complete log so restores and partial-stock rounds score identically.
  function settle(state,winner) {
    const {dealer,hands,history}=state;
    const plays=hands.map(()=>0);
    let bombs=0;
    for(const event of history){
      if(event.type!=='play')continue;
      plays[event.seat]++;
      if(bomb(event.combo))bombs++;
    }
    const spring=winner===dealer
      ? (plays.every((n,i)=>i===dealer||n===0)?'春天':'')
      : (plays[dealer]===1?'反春天':'');
    const bombFactor=state.multiplier;
    const springFactor=spring?2:1;
    const tableFactor=bombFactor*springFactor;
    const lines=hands.map((hand,i)=>{
      const cards=hand.length;
      const jokers=hand.filter(c=>c.r>15).length;
      const noPlayFactor=i!==winner&&plays[i]===0?2:1;
      const jokerFactor=2**jokers;
      const multiplier=i===winner?1:tableFactor*noPlayFactor*jokerFactor;
      return {cards,plays:plays[i],jokers,noPlayFactor,jokerFactor,multiplier};
    });
    const delta=lines.map((line,i)=>i===winner?0:-line.cards*line.multiplier);
    delta[winner]=-delta.reduce((total,amount)=>total+amount,0);
    state.winner=winner;
    state.multiplier=tableFactor;
    state.settlement={bombs,bombFactor,spring,springFactor,lines};
    state.delta=delta;
  }

  function act(state,seat,ids) {
    if (state.winner!==null) throw Error('本局已结束');
    if (state.turn!==seat) throw Error('还没轮到你');
    const {hands,deck,history,last}=state, hand=hands[seat], n=hands.length;
    if (!Array.isArray(ids) || ids.length>hand.length || new Set(ids).size!==ids.length)
      throw Error('选牌有误');
    if (!ids.length) {
      if (!last) throw Error('首出不能过牌');
      history.push({type:'pass',seat});
      if (++state.passes===n-1) {
        const count=deck.length ? 1 : 0;
        if (count) {
          const leader=hands[last.seat];
          leader.push(deck.pop());
          sorted(leader);
        }
        history.push({type:'draw',seat:last.seat,count});
        state.turn=last.seat;
        state.last=null;
        state.passes=0;
        state.round++;
        return state;
      }
    } else {
      const cards=hand.filter(c=>ids.includes(c.id));
      if (cards.length!==ids.length) throw Error('手中没有这些牌');
      const c=combo(cards,last?.combo,!deck.length && hand.length===1);
      if (!c) throw Error(last?'牌型不符或管不上':'请选择有效牌型');
      hands[seat]=hand.filter(card=>!ids.includes(card.id));
      state.last={seat,cards,combo:c};
      history.push({type:'play',...state.last});
      state.passes=0;
      if (bomb(c)) state.multiplier*=2;
      if (!hands[seat].length) {
        settle(state,seat);
        return state;
      }
    }
    state.turn=(seat+1)%n;
    return state;
  }
  globalThis.GDY={MAX_PLAYERS,create,combo,moves,bot,act};
  if (typeof module!=='undefined') module.exports=globalThis.GDY;
})();
