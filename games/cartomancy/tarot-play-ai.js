/* MOMO Cartomancy — 札遊び：フレンチタロットのコンピューターの相手（2026-12-15 着手）
   ルールの中身（tarot-play-rules.js）の上で、宣言・捨て札・ポワニェ・札を出す手を決める。
   見てよいのは、自分の手札・場に出た札・表で見せた札（犬・捨てた切り札・ポワニェ）だけ。ほかの人の手札は見ない（ずるをしない）。
   手の決め方は、タロットの定石を言葉にした決まり（数え方の目安と、出し方の優先順）。 */
(function (root) {
  'use strict';
  var R = (typeof module !== 'undefined' && module.exports) ? require('./tarot-play-rules.js') : root.TarotPlay;
  var EX = R.EXCUSE, PETIT = R.PETIT, MONDE = R.MONDE;
  var isTrump = R.isTrump, suitOf = R.suitOf, rankOf = R.rankOf, halfPts = R.halfPts, isKing = R.isKing;

  // ---- 手札の強さ（宣言の目安）。よく使われる数え方：21＝10、愚者＝8、プチは守れる切り札の数しだい、切り札1枚＝2、
  //   5枚目からの切り札は +1、キング＝6、キングとクイーン＝+3、クイーン＝3（キングなし 2）、ナイト＝2、
  //   スートの長さ：5枚＝5、6枚＝7、7枚以上＝9。無いスート＝6、1枚だけのスート＝3
  function strength(hand) {
    var tr = hand.filter(isTrump), n = tr.length, s = 0;
    if (hand.indexOf(MONDE) >= 0) s += 10;
    if (hand.indexOf(EX) >= 0) s += 8;
    if (hand.indexOf(PETIT) >= 0) s += n >= 6 ? 7 : n === 5 ? 5 : n === 4 ? 2 : -4;
    s += n * 2 + Math.max(0, n - 4);
    s += tr.filter(function (c) { return c >= 16 && c <= 20; }).length * 2; // 大きい切り札
    'wcsp'.split('').forEach(function (su) {
      var cs = hand.filter(function (c) { return suitOf(c) === su; }), rk = cs.map(rankOf);
      var K = rk.indexOf(14) >= 0, Q = rk.indexOf(13) >= 0, N = rk.indexOf(12) >= 0;
      if (K) s += 6; if (K && Q) s += 3; if (Q) s += K ? 3 : 2; if (N) s += 1;
      if (cs.length === 0) s += 6; else if (cs.length === 1 && !K) s += 3;
      if (cs.length >= 5) s += cs.length === 5 ? 5 : cs.length === 6 ? 7 : 9;
    });
    return s;
  }
  function aiBid(match, p) {
    var h = match.hand, s = strength(h.hands[p]), want;
    if (s >= 82) want = 'gardeContre'; else if (s >= 72) want = 'gardeSans'; else if (s >= 56) want = 'garde'; else if (s >= 42) want = 'prise'; else want = 'pass';
    return R.canBid(h, want) ? want : 'pass';
  }

  // ---- 捨て札：短いスート（キングの無いもの）を空にして切りやすくし、残りは点の高い札（クイーン・ナイト）を捨てて確保する
  function aiDiscard(match) {
    var h = match.hand, d = R.discardable(h), hand = h.hands[h.taker], out = [];
    if (d.trumpsOk) { // 捨てられるふつうの札が6枚に足りない：ふつうの札を全部と、小さい切り札
      out = d.mustPlain.slice();
      var tr = hand.filter(function (c) { return isTrump(c) && !R.isOudler(c); }).sort(function (a, b) { return a - b; });
      while (out.length < 6) out.push(tr.shift());
      return out;
    }
    var bySuit = {};
    d.cards.forEach(function (c) { (bySuit[suitOf(c)] = bySuit[suitOf(c)] || []).push(c); });
    var suits = Object.keys(bySuit).filter(function (su) { // キングを持つスートは空にしない
      return !hand.some(function (c) { return suitOf(c) === su && isKing(c); });
    }).sort(function (a, b) { return bySuit[a].length - bySuit[b].length; });
    suits.forEach(function (su) { if (out.length + bySuit[su].length <= 6) out = out.concat(bySuit[su]); });
    var rest = d.cards.filter(function (c) { return out.indexOf(c) < 0; }).sort(function (a, b) { return halfPts(b) - halfPts(a) || rankOf(a) - rankOf(b); });
    while (out.length < 6) out.push(rest.shift());
    return out;
  }

  // ---- ポワニェ：取る人はいつも見せる。守る人も見せる（強さを味方に知らせる）。大きい切り札は隠したいので、見せるのは小さいほうから
  function aiPoignee(match, p) {
    var hand = match.hand.hands[p], lv = R.poigneeLevel(hand);
    if (!lv) return null;
    if (p !== match.hand.taker && lv.n === 10 && hand.filter(isTrump).length < 11 && strength(hand) < 50) return null;
    var tr = hand.filter(isTrump).sort(function (a, b) { return a - b; });
    var cs = lv.excuse ? tr.concat([EX]) : tr.slice(0, lv.n);
    return R.checkPoignee(match.hand, p, cs) ? null : cs;
  }

  // ---- 場の様子（見えている情報だけ）
  function seen(h) { // 出た札と、表で見せた札
    var s = {};
    h.tricks.forEach(function (t) { t.cards.forEach(function (x) { s[x.c] = 1; }); });
    h.trick.forEach(function (x) { s[x.c] = 1; });
    return s;
  }
  function voids(h) { // 誰がどのスート（切り札も）を持っていないと分かったか
    var v = [{}, {}, {}, {}];
    h.tricks.map(function (t) { return t.cards; }).concat([h.trick]).forEach(function (cards) {
      var lead = R.leadSuit(cards); if (!lead) return;
      cards.forEach(function (x) {
        if (x.c === EX) return;
        var su = suitOf(x.c);
        if (su !== lead) { v[x.p][lead] = 1; if (su !== 't') v[x.p].t = 1; }
      });
    });
    return v;
  }
  function trumpsOut(h, mine) { // まだ誰かの手にある切り札（自分の分を除く）
    var s = seen(h), out = [];
    for (var c = 1; c <= 21; c++) if (!s[c] && mine.indexOf(c) < 0) out.push(c);
    return out;
  }
  function higherOut(h, mine, c) { // c より強い、まだ出ていない同じスートの札（自分の分を除く）
    var s = seen(h), su = suitOf(c), n = 0;
    for (var x = 1; x <= 77; x++) if (suitOf(x) === su && rankOf(x) > rankOf(c) && !s[x] && mine.indexOf(x) < 0) n++;
    return n;
  }

  function aiPlay(match, p) {
    var h = match.hand, hand = h.hands[p], L = R.legal(h, p);
    if (L.length === 1) return L[0];
    var me = R.camp(h, p), trick = h.trick, pos = trick.length, last = pos === 3, remain = 18 - h.tricks.length;
    var noEx = L.filter(function (c) { return c !== EX; });
    var lowest = function (cs) { return cs.slice().sort(function (a, b) { return halfPts(a) - halfPts(b) || val(a) - val(b); })[0]; };
    var highest = function (cs) { return cs.slice().sort(function (a, b) { return halfPts(b) - halfPts(a) || val(b) - val(a); })[0]; };
    function val(c) { return isTrump(c) ? 100 + c : rankOf(c); }

    // 愚者：最後の回に残すと相手に渡る（FFT）。終わりが近ければ、負ける回で出す
    if (L.indexOf(EX) >= 0 && (remain <= 2 || (noEx.length === 0))) return EX;

    if (pos === 0) return lead(h, p, hand, L, noEx, me, val);

    var wi = R.trickWinnerIdx(trick), wp = trick[wi].p, wc = trick[wi].c;
    var friendWins = R.camp(h, wp) === me && wp !== p;
    var winners = noEx.filter(function (c) { return beats(c, wc, trick); });
    var pts = trick.reduce(function (a, x) { return a + halfPts(x.c); }, 0);
    var opp = []; for (var k = pos + 1; k < 4; k++) opp.push((p + (k - pos)) % 4);
    var oppLeft = opp.filter(function (q) { return R.camp(h, q) !== me; }).length;
    var tOut = trumpsOut(h, hand), V = voids(h);

    // 味方が勝っていて、後ろに相手がいない（または勝ちが固い）なら、点の高い札を載せる（プチも安全に逃がす）
    var safe = friendWins && (oppLeft === 0 || masterCard(h, hand, wc, trick, opp, V, tOut));
    if (safe) {
      if (noEx.indexOf(PETIT) >= 0) return PETIT;
      var give = noEx.filter(function (c) { return !isTrump(c) || c === PETIT; });
      if (give.length) return highest(give);
      return lowest(noEx);
    }
    // 勝てる札があるとき
    if (winners.length) {
      if (last || oppLeft === 0) { // 最後：一番安い勝ち札で（プチで勝てるならプチ）
        if (winners.indexOf(PETIT) >= 0) return PETIT;
        return winners.slice().sort(function (a, b) { return val(a) - val(b); })[0];
      }
      // 後ろに相手がいる：場に点があるか、自分の一番強い札が勝ちを守れるなら強い札で
      var top = winners.slice().sort(function (a, b) { return val(b) - val(a); })[0];
      var topSafe = isTrump(top) ? tOut.every(function (c) { return c < top; }) || opp.every(function (q) { return R.camp(h, q) === me || V[q].t; })
        : higherOut(h, hand, top) === 0 && opp.every(function (q) { return R.camp(h, q) === me || !V[q][suitOf(top)] || V[q].t; });
      if (topSafe || pts >= 6) return top === PETIT && !topSafe ? (winners.filter(function (c) { return c !== PETIT; })[0] || top) : top;
    }
    // 勝てない（または勝ちにいかない）：点の低い札。愚者は、負ける回で高い札を守るために出す
    var lose = noEx.filter(function (c) { return c !== PETIT || noEx.length === 1; });
    if (!lose.length) lose = noEx;
    var lowC = lowest(lose);
    if (L.indexOf(EX) >= 0 && halfPts(lowC) >= 5 && !friendWins) return EX;
    if (L.indexOf(EX) >= 0 && lose.every(function (c) { return isTrump(c) && c >= 15; }) && !friendWins) return EX;
    return lowC;
  }
  function beats(c, wc, trick) {
    if (isTrump(c)) return !isTrump(wc) || c > wc;
    if (isTrump(wc)) return false;
    var lead = R.leadSuit(trick);
    return suitOf(c) === lead && suitOf(wc) === lead && rankOf(c) > rankOf(wc);
  }
  // 勝っている札が、後ろの相手に負けないと見込めるか（見えている情報で）
  function masterCard(h, mine, wc, trick, opp, V, tOut) {
    var enemies = opp.filter(function (q) { return R.camp(h, q) !== R.camp(h, trick[R.trickWinnerIdx(trick)].p); });
    if (!enemies.length) return true;
    if (isTrump(wc)) return tOut.every(function (c) { return c < wc; }) || enemies.every(function (q) { return V[q].t; });
    var su = suitOf(wc);
    var noHigher = higherOut(h, mine, wc) === 0;
    return enemies.every(function (q) { return (!V[q][su] && noHigher) || (V[q][su] && V[q].t); });
  }

  function lead(h, p, hand, L, noEx, me, val) {
    var s = seen(h), tOut = trumpsOut(h, hand), myTr = hand.filter(isTrump), V = voids(h);
    var bySuit = {}; noEx.forEach(function (c) { if (!isTrump(c)) (bySuit[suitOf(c)] = bySuit[suitOf(c)] || []).push(c); });
    var suitLed = {}; h.tricks.forEach(function (t) { var ls = R.leadSuit(t.cards); if (ls) suitLed[ls] = (suitLed[ls] || 0) + 1; });
    if (me === 'A') {
      // 取る人：切り札が十分あれば、切り札を出して相手の切り札を抜く（プチを狩る）。21 があれば大きい札から
      if (myTr.length && myTr.length >= tOut.length) {
        var big = myTr.filter(function (c) { return c !== PETIT; }).sort(function (a, b) { return b - a; });
        if (!tOut.length && myTr.indexOf(PETIT) >= 0) return PETIT; // 相手に切り札が無ければプチを安全に回収
        if (big.length) return tOut.some(function (c) { return c > big[0]; }) ? big[big.length - 1] : big[0];
      }
      // 守る人がまだ切っていないスートのキング
      var kings = noEx.filter(function (c) { return isKing(c) && !suitLed[suitOf(c)]; });
      if (kings.length) return kings[0];
      // 一番長いスートの小さい札
      var longest = Object.keys(bySuit).sort(function (a, b) { return bySuit[b].length - bySuit[a].length; })[0];
      if (longest) return bySuit[longest].sort(function (a, b) { return rankOf(a) - rankOf(b); })[0];
      return myTr.filter(function (c) { return c !== PETIT; }).sort(function (a, b) { return a - b; })[0] || noEx[0];
    }
    // 守る人：取る人が持っていないと分かったスートは出さない（切られて点を取られる）。まだ出ていないスートのキングから
    var T = h.taker;
    var ok = Object.keys(bySuit).filter(function (su) { return !V[T][su]; });
    var kingsD = noEx.filter(function (c) { return isKing(c) && ok.indexOf(suitOf(c)) >= 0 && !suitLed[suitOf(c)]; });
    if (kingsD.length) return kingsD[0];
    // 取る人の右隣（取る人より前に出す）は、取る人が切るスートを出して味方に点を載せさせない。小さい札で
    var pick = ok.length ? ok : Object.keys(bySuit);
    if (pick.length) {
      pick.sort(function (a, b) { return bySuit[b].length - bySuit[a].length; });
      var cs = bySuit[pick[0]].sort(function (a, b) { return rankOf(a) - rankOf(b); });
      return cs[0];
    }
    // 切り札しかない：プチは出さず小さい切り札（取る人がプチを持っていそうなら大きい切り札で狩る）
    var tr = noEx.filter(function (c) { return c !== PETIT; }).sort(function (a, b) { return a - b; });
    return tr[0] || noEx[0] || L[0];
  }

  var api = { strength: strength, aiBid: aiBid, aiDiscard: aiDiscard, aiPoignee: aiPoignee, aiPlay: aiPlay };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TarotPlayAI = api;
})(this);
