/* MOMO Cartomancy — 札遊び：フレンチタロット（4人）のルールの中身（2026-12-15 着手）
   画面を持たない。ブラウザでは window.TarotPlay、node では require で使う（tools/play-sim.js が自動で遊ばせて点検する）。

   よりどころ：フランス・タロット連盟（FFT）の規則書（Règlement officiel R-RO201206）。pagat.com の French Tarot も参照。
   入れたもの（利用者の選択 Q14＝A）：配り・プチ・セック・宣言（プリーズ/ガルド/ガルド・サン/ガルド・コントル）・犬と捨て札・
     札の出し方・愚者（エクスキューズ）・点の数え方・ポワニェ（10/13/15枚）・プチ・オ・ブ。
   入れていないもの：シュレム（全部の回を取る宣言と加点）。
   規則書に書いていないので決めたこと：半端な 0.5 点。取る人の札の点と必要な点の差は 0.5 単位で出るので、
     差を整数に丸める（0.5 は大きいほうへ。例 41 点が要るとき 40.5 点＝1 点足りない、41.5 点＝1 点多い）。

   札の番号は tarot-deck.js と同じ 0..77：0＝愚者（エクスキューズ）、1..21＝切り札、22..35 ワンド・36..49 カップ・
     50..63 ソード・64..77 ペンタクル（各 1..14、11 ペイジ・12 ナイト・13 クイーン・14 キング）。
   席は反時計回りの順に 0..3（0＝あなた＝南、1＝東、2＝北、3＝西）。「右隣」＝次の席（+1）。配りも宣言も札を出すのも +1 の順。 */
(function (root) {
  'use strict';

  var EXCUSE = 0, PETIT = 1, MONDE = 21;
  var BIDS = ['pass', 'prise', 'garde', 'gardeSans', 'gardeContre'];
  var MULT = { prise: 1, garde: 2, gardeSans: 4, gardeContre: 6 };
  var NEED = [56, 51, 41, 36]; // 取った札の中の「ブ」（愚者・1・21）の数ごとに要る点
  var POIGNEE = [[15, 40], [13, 30], [10, 20]]; // 枚数と加点（4人）

  function isTrump(c) { return c >= 1 && c <= 21; }
  function suitOf(c) { return c === EXCUSE ? 'x' : isTrump(c) ? 't' : 'wcsp'.charAt(Math.floor((c - 22) / 14)); }
  function rankOf(c) { return c === EXCUSE ? 0 : isTrump(c) ? c : (c - 22) % 14 + 1; }
  function isOudler(c) { return c === EXCUSE || c === PETIT || c === MONDE; }
  function isKing(c) { return !isTrump(c) && c !== EXCUSE && rankOf(c) === 14; }
  // 札の点は半分の単位で持つ（9＝4.5 点）。足し算の誤差を出さないため
  function halfPts(c) {
    if (isOudler(c)) return 9;
    if (isTrump(c)) return 1;
    return [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 5, 7, 9][rankOf(c) - 1];
  }
  function sumHalf(cs) { return cs.reduce(function (a, c) { return a + halfPts(c); }, 0); }

  function shuffled(rng) { // rng(n) は 0..n-1 を偏りなく返す（ブラウザでは TarotDeck.randInt＝暗号用の乱数）
    var d = []; for (var i = 0; i < 78; i++) d.push(i);
    for (i = d.length - 1; i > 0; i--) { var j = rng(i + 1), t = d[i]; d[i] = d[j]; d[j] = t; }
    return d;
  }

  // ---- 1回のゲーム全体（点の通算）
  function newMatch(rng, firstDealer) {
    return { rng: rng, dealer: firstDealer == null ? rng(4) : firstDealer, scores: [0, 0, 0, 0], hands: 0, log: [] };
  }

  // ---- 配る。3枚ずつ反時計回りに。犬の6枚は配る途中で1枚ずつ、山の最初と最後の札は犬にしない（FFT）
  function deal(match) {
    var rng = match.rng, deck = shuffled(rng), hands = [[], [], [], []], dog = [];
    // 束は 4人×6周＝24束。束 k（k=1..23）の前に犬を1枚置ける＝山の最初と最後の札は犬に行かない。23 か所から6か所を選ぶ
    var gaps = []; for (var g = 1; g <= 23; g++) gaps.push(g);
    for (var i = gaps.length - 1; i > 0; i--) { var j = rng(i + 1), t = gaps[i]; gaps[i] = gaps[j]; gaps[j] = t; }
    var dogAt = {}; gaps.slice(0, 6).forEach(function (x) { dogAt[x] = true; });
    var pos = 0, p = (match.dealer + 1) % 4;
    for (var k = 0; k < 24; k++) {
      if (dogAt[k]) dog.push(deck[pos++]);
      hands[p].push(deck[pos], deck[pos + 1], deck[pos + 2]); pos += 3;
      p = (p + 1) % 4;
    }
    var h = {
      dealer: match.dealer, hands: hands.map(sortHand), dog: dog, phase: 'bid',
      turn: (match.dealer + 1) % 4, bids: [null, null, null, null], best: 'pass', taker: -1,
      discard: [], poignee: [null, null, null, null], trick: [], leader: (match.dealer + 1) % 4,
      tricks: [], won: [[], [], [], []], excuseDebt: null, petitSec: -1
    };
    // プチ・セック：切り札が1（プチ）だけで愚者も持っていない人がいたら、宣言の前にやり直し
    for (var q = 0; q < 4; q++) {
      var tr = h.hands[q].filter(function (c) { return isTrump(c) || c === EXCUSE; });
      if (tr.length === 1 && tr[0] === PETIT) { h.petitSec = q; h.phase = 'redeal'; }
    }
    match.hand = h;
    return h;
  }
  function sortHand(cs) { // 画面で並べる順：切り札（大きい順）・愚者・各スート（キングから）
    function key(c) { return isTrump(c) ? 21 - c : c === EXCUSE ? 21 : 22 + Math.floor((c - 22) / 14) * 14 + (14 - rankOf(c)); }
    return cs.slice().sort(function (a, b) { return key(a) - key(b); });
  }

  // ---- 宣言。一人一回、右隣（+1）から。前より高い宣言か、パス
  function canBid(h, b) { return b === 'pass' || BIDS.indexOf(b) > BIDS.indexOf(h.best); }
  function bid(match, p, b) {
    var h = match.hand;
    if (h.phase !== 'bid' || p !== h.turn) throw new Error('宣言の番ではない');
    if (!canBid(h, b)) throw new Error('その宣言はできない：' + b);
    h.bids[p] = b; if (b !== 'pass') { h.best = b; h.taker = p; }
    if (p === h.dealer) { // 親（配った人）で一巡
      if (h.taker < 0) { h.phase = 'redeal'; return h; }
      if (h.best === 'prise' || h.best === 'garde') { h.phase = 'discard'; h.turn = h.taker; h.hands[h.taker] = sortHand(h.hands[h.taker].concat(h.dog)); }
      else { h.phase = 'play'; startPlay(h); }
    } else h.turn = (p + 1) % 4;
    return h;
  }
  // 次のやり直し（全員パス・プチ・セック）は右隣が配る
  function nextDeal(match) { match.dealer = (match.dealer + 1) % 4; return deal(match); }

  // ---- 捨て札（プリーズ・ガルドのとき）。キングとブは捨てられない。切り札は、ほかに捨てられる札が足りないときだけ（見せる）
  function discardable(h) {
    var hand = h.hands[h.taker];
    var plain = hand.filter(function (c) { return !isTrump(c) && c !== EXCUSE && !isKing(c); });
    if (plain.length >= 6) return { cards: plain, trumpsOk: false };
    return { cards: hand.filter(function (c) { return !isKing(c) && !isOudler(c); }), trumpsOk: true, mustPlain: plain };
  }
  function checkDiscard(h, cs) {
    if (cs.length !== 6) return '6枚を選ぶ';
    var d = discardable(h), seen = {};
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      if (seen[c]) return '同じ札'; seen[c] = 1;
      if (h.hands[h.taker].indexOf(c) < 0) return '手札にない札';
      if (isKing(c) || isOudler(c)) return 'キングとブ（愚者・1・21）は捨てられない';
      if (isTrump(c) && !d.trumpsOk) return '切り札は、ほかに捨てられる札が足りないときだけ';
    }
    if (d.trumpsOk) { // 切り札を捨てるなら、捨てられるふつうの札は全部捨てていること
      var plainIn = cs.filter(function (c) { return !isTrump(c); }).length;
      if (plainIn < d.mustPlain.length) return 'ふつうの札を先に捨てる';
    }
    return '';
  }
  function doDiscard(match, cs) {
    var h = match.hand, err = checkDiscard(h, cs); if (err) throw new Error(err);
    h.discard = cs.slice();
    h.discardShown = cs.filter(isTrump); // 捨てた切り札は皆に見せる
    h.hands[h.taker] = h.hands[h.taker].filter(function (c) { return cs.indexOf(c) < 0; });
    h.phase = 'play'; startPlay(h);
    return h;
  }
  function startPlay(h) { h.turn = h.leader = (h.dealer + 1) % 4; h.trick = []; }

  // ---- ポワニェ：最初の札を出す直前に、10・13・15枚ちょうどの切り札を見せる（愚者は足りない1枚の代わりにだけ使える）
  function poigneeLevel(hand) {
    var tr = hand.filter(isTrump).length, ex = hand.indexOf(EXCUSE) >= 0;
    for (var i = 0; i < POIGNEE.length; i++) {
      if (tr >= POIGNEE[i][0]) return { n: POIGNEE[i][0], bonus: POIGNEE[i][1], excuse: false };
      if (ex && tr + 1 === POIGNEE[i][0]) return { n: POIGNEE[i][0], bonus: POIGNEE[i][1], excuse: true };
    }
    return null;
  }
  function checkPoignee(h, p, cs) {
    if (h.tricks.length > 0 || h.hands[p].length !== 18) return '最初の札を出す前だけ';
    var ok = POIGNEE.some(function (x) { return x[0] === cs.length; });
    if (!ok) return '10・13・15枚ちょうど';
    var tr = h.hands[p].filter(isTrump).length, usesEx = cs.indexOf(EXCUSE) >= 0;
    for (var i = 0; i < cs.length; i++) {
      if (h.hands[p].indexOf(cs[i]) < 0) return '手札にない札';
      if (!isTrump(cs[i]) && cs[i] !== EXCUSE) return '切り札だけ';
    }
    if (usesEx && tr + 1 !== cs.length) return '愚者は、切り札が1枚足りないときだけ（ほかに切り札が無いことを示す）';
    return '';
  }
  function announcePoignee(match, p, cs) {
    var h = match.hand, err = checkPoignee(h, p, cs); if (err) throw new Error(err);
    var lv = POIGNEE.filter(function (x) { return x[0] === cs.length; })[0];
    h.poignee[p] = { cards: cs.slice().sort(function (a, b) { return b - a; }), bonus: lv[1] };
    return h;
  }

  // ---- 出せる札
  function trickWinnerIdx(trick) { // trick は [{p, c}]。勝ちの位置（愚者は勝たない）
    // 切り札があれば一番大きい切り札、無ければ最初のスートの一番大きい札。全部が愚者なら（起きない）最初
    var lead = leadSuit(trick), best = -1, bestV = -1;
    for (var i = 0; i < trick.length; i++) {
      var c = trick[i].c, v = isTrump(c) ? 100 + c : suitOf(c) === lead ? rankOf(c) : -1;
      if (v > bestV) { bestV = v; best = i; }
    }
    return best < 0 ? 0 : best;
  }
  function leadSuit(trick) { // 最初の札が愚者なら、次の札がスートを決める
    for (var i = 0; i < trick.length; i++) if (trick[i].c !== EXCUSE) return suitOf(trick[i].c);
    return null;
  }
  function legal(h, p) {
    var hand = h.hands[p], trick = h.trick, lead = leadSuit(trick);
    if (!lead) return hand.slice(); // 最初に出す（または前が愚者だけ）：何でもよい
    var hasEx = hand.indexOf(EXCUSE) >= 0, out;
    var topTrump = 0; trick.forEach(function (x) { if (isTrump(x.c) && x.c > topTrump) topTrump = x.c; });
    var trumps = hand.filter(isTrump);
    function trumpChoice() { // 切り札を出すとき：場の一番強い切り札より上を出せるなら、上を（味方が勝っていても＝FFT）
      var higher = trumps.filter(function (c) { return c > topTrump; });
      return higher.length ? higher : trumps;
    }
    if (lead === 't') out = trumps.length ? trumpChoice() : hand.filter(function (c) { return c !== EXCUSE; });
    else {
      var follow = hand.filter(function (c) { return suitOf(c) === lead; });
      if (follow.length) out = follow; // スートを出せるなら出す（上を出す必要はない）
      else if (trumps.length) out = trumpChoice(); // 出せなければ切り札（前の人が切っていれば、上を・無ければ下でも）
      else out = hand.filter(function (c) { return c !== EXCUSE; }); // 切り札も無ければ何でも
    }
    if (hasEx) out = out.concat([EXCUSE]); // 愚者はいつでも出せる
    return out.length ? out : hand.slice();
  }

  function play(match, p, c) {
    var h = match.hand;
    if (h.phase !== 'play' || p !== h.turn) throw new Error('札を出す番ではない');
    if (legal(h, p).indexOf(c) < 0) throw new Error('その札は出せない：' + c);
    h.hands[p] = h.hands[p].filter(function (x) { return x !== c; });
    h.trick.push({ p: p, c: c });
    if (h.trick.length < 4) { h.turn = (p + 1) % 4; return { done: false }; }
    // 4枚そろった
    var last = h.tricks.length === 17, wi = trickWinnerIdx(h.trick), winner = h.trick[wi].p;
    var t = { leader: h.leader, cards: h.trick.slice(), winner: winner, excuseOwner: -1 };
    h.trick.forEach(function (x) {
      if (x.c === EXCUSE && !last) { t.excuseOwner = x.p; h.won[x.p].push(EXCUSE); } // 最後の回でなければ、愚者は出した人の側に残る
      else h.won[winner].push(x.c);
    });
    // 愚者を出した側が負けた回では、その側から 0.5 点の札を1枚、勝った側へ渡す（点の計算で扱う：excuseSwap）
    if (t.excuseOwner >= 0 && camp(h, t.excuseOwner) !== camp(h, winner)) t.excuseSwap = true;
    h.tricks.push(t);
    h.trick = []; h.leader = h.turn = winner;
    if (h.tricks.length === 18) { h.phase = 'score'; return { done: true, trick: t, handOver: true }; }
    return { done: true, trick: t };
  }
  function camp(h, p) { return p === h.taker ? 'A' : 'D'; } // A＝取る人、D＝守る3人

  // ---- 点の計算（FFT）
  function score(h) {
    var half = { A: 0, D: 0 }, oud = { A: 0, D: 0 };
    for (var p = 0; p < 4; p++) h.won[p].forEach(function (c) { half[camp(h, p)] += halfPts(c); if (isOudler(c)) oud[camp(h, p)]++; });
    var dogTo = h.best === 'gardeContre' ? 'D' : 'A';
    var dogCards = h.best === 'prise' || h.best === 'garde' ? h.discard : h.dog;
    dogCards.forEach(function (c) { half[dogTo] += halfPts(c); if (isOudler(c)) oud[dogTo]++; });
    h.tricks.forEach(function (t) { if (t.excuseSwap) { var from = camp(h, t.excuseOwner); half[from] -= 1; half[from === 'A' ? 'D' : 'A'] += 1; } });
    // プチ・オ・ブ：最後の回にプチが入っていれば、その回を取った側に
    var lastT = h.tricks[17], pab = 0;
    if (lastT && lastT.cards.some(function (x) { return x.c === PETIT; })) pab = camp(h, lastT.winner) === 'A' ? 1 : -1;
    var poi = 0; h.poignee.forEach(function (x) { if (x) poi += x.bonus; });
    var f = formula(half.A, oud.A, h.best, pab, poi), pts = [0, 0, 0, 0];
    for (var q = 0; q < 4; q++) pts[q] = q === h.taker ? f.per * 3 : -f.per;
    return { takerHalf: half.A, defHalf: half.D, oudlers: oud.A, need: f.need, made: f.made, diff: f.diff, mult: f.mult, petitAuBout: pab * 10 * f.mult, poignee: poi, perDefender: f.per, points: pts };
  }
  // 点の式（FFT）：守る人1人あたりの額＝±(25＋差)×倍率 ＋ プチ・オ・ブ（10×倍率、取った側へ）± ポワニェ（倍率なし、勝った側へ）。
  //   取る人は3人分。takerHalf＝取る人の札の点の2倍、pab＝+1（取る人の側が取った）/-1/0
  function formula(takerHalf, oudlers, best, pab, poi) {
    var need = NEED[oudlers], diffHalf = takerHalf - need * 2, made = diffHalf >= 0;
    var diff = Math.ceil(Math.abs(diffHalf) / 2); // 0.5 は大きいほうへ（規則書に無いので決めた。冒頭の注）
    var mult = MULT[best], base = (25 + diff) * mult;
    return { need: need, made: made, diff: diff, mult: mult, per: (made ? base : -base) + pab * 10 * mult + (made ? poi : -poi) };
  }
  function finishHand(match) {
    var h = match.hand, s = score(h);
    for (var p = 0; p < 4; p++) match.scores[p] += s.points[p];
    match.hands++; match.log.push({ taker: h.taker, best: h.best, result: s });
    match.dealer = (match.dealer + 1) % 4;
    return s;
  }

  var api = {
    EXCUSE: EXCUSE, PETIT: PETIT, MONDE: MONDE, BIDS: BIDS, MULT: MULT, NEED: NEED, POIGNEE: POIGNEE,
    isTrump: isTrump, suitOf: suitOf, rankOf: rankOf, isOudler: isOudler, isKing: isKing, halfPts: halfPts, sumHalf: sumHalf,
    newMatch: newMatch, deal: deal, nextDeal: nextDeal, canBid: canBid, bid: bid,
    discardable: discardable, checkDiscard: checkDiscard, doDiscard: doDiscard,
    poigneeLevel: poigneeLevel, checkPoignee: checkPoignee, announcePoignee: announcePoignee,
    legal: legal, play: play, formula: formula, trickWinnerIdx: trickWinnerIdx, leadSuit: leadSuit, camp: camp, score: score, finishHand: finishHand,
    sortHand: sortHand
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TarotPlay = api;
})(this);
