/* MOMO Cartomancy — 札の一覧と山（仕様書 §4.4〜§4.6）
   window.TarotDeck = { cards, cardName(card, lang), suitName(suit, lang), SUITS, freshDeck(), riffle(d), cut(d, k), rotateTop(d, k), randInt(n) }

   誠実さの考え方
   - 乱数は暗号用の乱数（crypto.getRandomValues）を使う。剰余の偏りも除くので、一様な乱数になる。
   - 山の並びと各札の正逆は、利用者がめくる前に決まっている。めくった瞬間に札を決めることはしない。
   - システムが最初に作る山は、78枚の並びと正逆が完全に一様（Fisher–Yates）。
   - 利用者の操作（混ぜる・切る・回す）は、山の並びと正逆を本当に変える。一様な山にどんな並べ替えを
     加えても一様のままなので、操作は結果を偏らせない。利用者は札の表を見られないので、狙った札も出せない。
   - 特定の札（塔・死神など）を避けたり、良い札が出やすくしたりする調整は一切しない。 */
(function () {
  'use strict';

  function rand32() { var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]; }
  function randInt(n) { // 0..n-1 を偏りなく
    var lim = Math.floor(4294967296 / n) * n, x;
    do { x = rand32(); } while (x >= lim);
    return x % n;
  }

  var MAJORS = {
    ja: ['愚者', '魔術師', '女教皇', '女帝', '皇帝', '教皇', '恋人', '戦車', '力', '隠者', '運命の輪', '正義',
      '吊るされた男', '死神', '節制', '悪魔', '塔', '星', '月', '太陽', '審判', '世界'],
    en: ['The Fool', 'The Magician', 'The High Priestess', 'The Empress', 'The Emperor', 'The Hierophant', 'The Lovers',
      'The Chariot', 'Strength', 'The Hermit', 'Wheel of Fortune', 'Justice', 'The Hanged Man', 'Death', 'Temperance',
      'The Devil', 'The Tower', 'The Star', 'The Moon', 'The Sun', 'Judgement', 'The World'],
    zh: ['愚者', '魔术师', '女祭司', '皇后', '皇帝', '教皇', '恋人', '战车', '力量', '隐士', '命运之轮', '正义',
      '倒吊人', '死神', '节制', '恶魔', '高塔', '星星', '月亮', '太阳', '审判', '世界']
  };
  var SUITS = ['wands', 'cups', 'swords', 'pentacles'];
  var SUIT_NAME = {
    ja: { wands: 'ワンド', cups: 'カップ', swords: 'ソード', pentacles: 'ペンタクル' },
    en: { wands: 'Wands', cups: 'Cups', swords: 'Swords', pentacles: 'Pentacles' },
    zh: { wands: '权杖', cups: '圣杯', swords: '宝剑', pentacles: '星币' }
  };
  var RANK_NAME = {
    ja: ['エース', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'ペイジ', 'ナイト', 'クイーン', 'キング'],
    en: ['Ace', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Page', 'Knight', 'Queen', 'King'],
    zh: ['王牌', '二', '三', '四', '五', '六', '七', '八', '九', '十', '侍从', '骑士', '王后', '国王']
  };

  // 78枚（RWS の並び。8＝力、11＝正義）。i は 0..77 の通し番号（札の絵の目録と同じ並び）
  var cards = [];
  MAJORS.ja.forEach(function (n, i) { cards.push({ i: cards.length, id: 'major_' + (i < 10 ? '0' : '') + i, arcana: 'major', number: i }); });
  SUITS.forEach(function (s) {
    for (var r = 1; r <= 14; r++) cards.push({ i: cards.length, id: s + '_' + (r < 10 ? '0' : '') + r, arcana: 'minor', suit: s, rank: r });
  });

  function cardName(c, lang) {
    var L = MAJORS[lang] ? lang : 'ja';
    if (c.arcana === 'major') return MAJORS[L][c.number];
    if (L === 'ja') return SUIT_NAME.ja[c.suit] + 'の' + RANK_NAME.ja[c.rank - 1];
    if (L === 'en') return RANK_NAME.en[c.rank - 1] + ' of ' + SUIT_NAME.en[c.suit];
    return SUIT_NAME.zh[c.suit] + RANK_NAME.zh[c.rank - 1];
  }

  // 山は [{ c: 札の通し番号, rev: 逆位置か }] の並び。先頭が山の上
  function freshDeck() {
    var d = cards.map(function (c) { return { c: c.i, rev: randInt(2) === 1 }; });
    for (var i = d.length - 1; i > 0; i--) { var j = randInt(i + 1), t = d[i]; d[i] = d[j]; d[j] = t; }
    return d;
  }
  // リフルシャッフル1回（Gilbert–Shannon–Reeds の型。実物の混ぜ方に近い）
  function riffle(d) {
    var k = 0; for (var i = 0; i < d.length; i++) k += randInt(2);
    var L = d.slice(0, k), R = d.slice(k), out = [];
    while (L.length || R.length) {
      if (randInt(L.length + R.length) < L.length) out.push(L.shift()); else out.push(R.shift());
    }
    return out;
  }
  // 山を切る：上から k 枚を下へ回す
  function cut(d, k) { return d.slice(k).concat(d.slice(0, k)); }
  // 上から k 枚を平面上で180度回す（並びはそのまま、その束の正逆が入れ替わる）
  function rotateTop(d, k) { return d.map(function (x, i) { return i < k ? { c: x.c, rev: !x.rev } : x; }); }

  function suitName(s, lang) { return SUIT_NAME[SUIT_NAME[lang] ? lang : 'ja'][s]; }

  var api = { cards: cards, cardName: cardName, suitName: suitName, SUITS: SUITS, freshDeck: freshDeck, riffle: riffle, cut: cut, rotateTop: rotateTop, randInt: randInt };
  if (typeof module !== 'undefined') module.exports = api; else window.TarotDeck = api;
})();
