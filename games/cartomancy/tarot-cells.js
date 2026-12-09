// MOMO Cartomancy — 3枚からつなぎ文のマスを決める（仕様書 §7 工程4・5、§10.2）。アプリと模擬（tools/sim-cells.js）が同じ決め方を使う
//   hand：過去・現在・未来の順に { rev, tags, caution, en }（en＝active/calm/mixed）
(function (root) {
  'use strict';
  function cells(hand) {
    var p = hand[0], c = hand[1], f = hand[2];
    var cnt = {};
    hand.forEach(function (h) { h.tags.forEach(function (t) { cnt[t] = (cnt[t] || 0) + 1; }); });
    var best = null;
    Object.keys(cnt).forEach(function (t) { if (t !== 'caution' && cnt[t] >= 2 && (!best || cnt[t] > cnt[best])) best = t; });
    if (!best && cnt.caution >= 2) best = 'caution';
    var tone = c.caution ? 'tension' : c.en === 'active' ? 'act' : c.en === 'calm' ? 'calm' : 'mix';
    var revN = hand.filter(function (h) { return h.rev; }).length;
    var flavor = revN >= 2 ? 'rev' : !best ? 'spread' : 'plain';
    var v = function (h) { return h.caution ? 'bad' : 'good'; };
    var share = function (a, b) { return a.tags.some(function (t) { return t !== 'caution' && b.tags.indexOf(t) >= 0; }); };
    var pc = v(p) + '-' + v(c);
    if (pc === 'good-good') {
      if (share(p, c)) pc += '-cont';
      else if (p.en !== c.en && p.en !== 'mixed' && c.en !== 'mixed') pc += '-shift';
    }
    var cf = v(c) + '-' + v(f);
    if (cf === 'good-good' && share(c, f)) cf += '-grow';
    // テーマの文：注意のテーマが書き出し（注意の調子・見直しの味付け）と重なるときは出さない
    var theme = best && !(best === 'caution' && (tone === 'tension' || flavor === 'rev')) ? best + (cnt[best] >= 3 ? '3' : '2') : null;
    return { open: tone + '-' + flavor, pc: pc, cf: cf, theme: theme, best: best };
  }
  if (typeof module !== 'undefined') module.exports = cells; else root.tarotCells = cells;
})(this);
