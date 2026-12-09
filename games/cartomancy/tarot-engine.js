// MOMO Cartomancy — 文の組み立て（試作 feasibility/engine.js の写し。本番データの形が決まったら作り直す。仕様書 §10）
// 実現性の試作：抽選と文章の組み立て（AI を使わない、ルールとテンプレートだけ）
// 2つの方式を並べて比べる。
//   naive … 旧メモ tarot.md の方式（1つの型に言葉を流し込む）
//   spec  … 基本仕様書の方式（位置別の完成文＋タグで選ぶつなぎ文＋行動ヒント）

function makeRng(seed) { // mulberry32（同じ番号なら同じ結果を再現できる）
  var a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function draw(cards, rng) { // 重複なしで3枚、正逆は各50%
  var pool = cards.slice(), out = [];
  for (var i = 0; i < 3; i++) {
    var k = Math.floor(rng() * pool.length);
    var c = pool.splice(k, 1)[0];
    var rev = rng() < 0.5;
    out.push({ card: c, rev: rev, d: rev ? c.rev : c.up });
  }
  return out;
}

function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }
function fill(t, v) { return t.replace(/\{(\w+)\}/g, function (_, k) { return v[k]; }); }
function share(a, b) { return a.tags.filter(function (t) { return t !== "caution" && b.tags.indexOf(t) >= 0; }); }

// ---- 旧メモ方式 ----
function readNaive(hand) {
  var T = ["{np}がすべての始まりでした。", "現在は{np}の局面を迎えています。", "この先は{np}が期待できます。"];
  return {
    cards: hand.map(function (h, i) { return fill(T[i], { np: h.d.np }); }),
    synthesis: "", advice: ""
  };
}

// ---- 仕様書方式 ----
var TPL = {
  open: {
    tension: ["今日は、いつもより確かめながら進む場面が多くなりそうです。",
              "今日は、急がずに足元を見ながら過ごすとよい一日になりそうです。"],
    act:     ["今日は、動きながら流れをつかんでいく一日になりそうです。",
              "今日は、自分から動くことで流れが生まれやすい一日です。"],
    calm:    ["今日は、外へ向かうより、内側を整えることに意味がありそうな一日です。",
              "今日は、静かに過ごす時間が力になる一日になりそうです。"],
    mix:     ["今日は、勢いと落ち着きのあいだで、ちょうどよい速さを探す一日になりそうです。"]
  },
  pc: {
    cont:  ["背景にある{P}は、今日の中心にある{C}と地続きです。",
            "{P}が下地となって、今は{C}が表に出てきています。"],
    shift: ["{P}から、{C}へと、気持ちの重心が移りつつあります。",
            "これまでの{P}とは向きを変えて、今日は{C}が中心になりそうです。"],
    plain: ["{P}を背景に、今日は{C}が中心になります。"]
  },
  cf: {
    grow:  ["それはこの先、{F}へと育っていきそうです。",
            "今の流れを大切にすれば、この先は{F}へと広がっていきそうです。"],
    warn:  ["ただ、この先は{F}が顔を出しやすいので、少し気を配っておくとよさそうです。"],
    ease:  ["今の状態を越えると、この先は{F}が見えてきそうです。"],
    plain: ["この先は、{F}が今日の流れに加わりそうです。"]
  },
  theme3: ["3枚を通して、「{L}」が今日の鍵になっています。"],
  theme2: ["なかでも「{L}」が、今日の大事なテーマです。"],
  none:   ["3枚はそれぞれ違う方向を指しているので、どれか一つに偏らず、バランスを取ることが今日の鍵です。"],
  manyRev: "逆位置が多く出ていますが、悪い日というより、物事を見直したり整え直したりするのに向いたタイミングと読めます。"
};

function readSpecV1(hand, themes, rng) {
  var p = hand[0].d, c = hand[1].d, f = hand[2].d, log = [];
  // 1. 全体の流れ
  var ten = hand.filter(function (h) { return h.d.tension; }).length;
  var act = hand.filter(function (h) { return h.d.energy === "act"; }).length;
  var calm = hand.filter(function (h) { return h.d.energy === "calm"; }).length;
  var ok = ten >= 2 ? "tension" : act >= 2 ? "act" : calm >= 2 ? "calm" : "mix";
  var s = [pick(TPL.open[ok], rng)]; log.push("流れ=" + ok);
  // 2. 過去→現在
  var pk = share(p, c).length ? "cont" : (p.energy !== c.energy && p.energy !== "mix" && c.energy !== "mix") ? "shift" : "plain";
  s.push(fill(pick(TPL.pc[pk], rng), { P: p.np, C: c.np })); log.push("過去→現在=" + pk);
  // 3. 現在→未来
  var fk = (f.tension && !c.tension) ? "warn" : (c.tension && !f.tension) ? "ease" : share(c, f).length ? "grow" : "plain";
  s.push(fill(pick(TPL.cf[fk], rng), { F: f.np })); log.push("現在→未来=" + fk);
  // 4. 共通テーマ（caution は流れの側で扱うので、他が無いときだけ）
  var cnt = {};
  hand.forEach(function (h) { h.d.tags.forEach(function (t) { cnt[t] = (cnt[t] || 0) + 1; }); });
  var best = null;
  Object.keys(cnt).forEach(function (t) {
    if (t === "caution") return;
    if (cnt[t] >= 2 && (!best || cnt[t] > cnt[best])) best = t;
  });
  if (!best && cnt.caution >= 2) best = "caution";
  if (best) { s.push(fill(pick(cnt[best] >= 3 ? TPL.theme3 : TPL.theme2, rng), { L: themes[best] })); log.push("テーマ=" + best + "×" + cnt[best]); }
  else { s.push(pick(TPL.none, rng)); log.push("テーマ=なし"); }
  // 5. 逆位置が多いときの一言
  if (hand.filter(function (h) { return h.rev; }).length >= 2) s.push(TPL.manyRev);
  // 6. 行動のヒント（現在の札。未来が注意札なら一つ足す）
  var adv = c.adv;
  if (f.tension && f.adv !== c.adv) adv += "また、" + f.adv.replace(/^(.)/, "$1");
  return {
    cards: [p.past, c.present, f.future],
    synthesis: s.join(""), advice: adv, log: log.join(" / ")
  };
}

// ---- 仕様書方式・第2版（第1版で見つかった不自然さをルールで直したもの） ----
// 直した点
//  1. 札に「良い向き／注意の向き（tension）」があることを、つなぎ文の選び方に使う。
//     注意札に「育っていく」「中心になる」を付けない。注意札の名詞句は「〜が出やすい」に続く形で書く。
//  2. 書き出し（今日の流れ）は3枚の多数決ではなく「現在」の札で決める（助言と食い違わない）。
//  3. 書き出しで「慎重」を言ったら、テーマで「急がず確かめること」を重ねない。
//  4. 「逆位置が多い」「3枚の向きがばらばら」は独立した文にしない（約半分の占いに出て、
//     しかも占いの技術の説明に聞こえるため）。その意味を書き出しの一文に溶かし込む。
//     書き出し＝「現在」の札の調子（4種）×「味付け」（plain／rev＝逆位置2枚以上／spread＝共通テーマなし）。
//     味付けが重なったら rev を優先。差し込みはせず、12のマスごとに完成文を用意する。
var TPL2 = {
  open: {
    plain: {
      tension: ["今日は、いつもより確かめながら進む場面が多くなりそうです。",
                "今日は、急がずに足元を見ながら過ごすとよい一日になりそうです。",
                "今日は、勢いより落ち着きを優先したい一日です。"],
      act:     ["今日は、動きながら流れをつかんでいく一日になりそうです。",
                "今日は、自分から動くことで流れが生まれやすい一日です。",
                "今日は、思い立ったら動いてみるくらいがちょうどよい一日です。"],
      calm:    ["今日は、外へ向かうより、内側を整えることに意味がありそうな一日です。",
                "今日は、静かに過ごす時間が力になる一日になりそうです。",
                "今日は、ゆっくり進めるほど物事がよく見えてくる一日になりそうです。"],
      mix:     ["今日は、勢いと落ち着きのあいだで、ちょうどよい速さを探す一日になりそうです。",
                "今日は、人や物事との間合いを見ながら過ごす一日になりそうです。"]
    },
    rev: { // 逆位置が2枚以上（「逆位置」とは言わず、見直し・整える日として言う）
      tension: ["今日は、新しく広げるより、足元を点検しながら進むとよい一日になりそうです。",
                "今日は、すでに手元にあることを見直すほど、落ち着いて過ごせそうな一日です。",
                "今日は、先へ急ぐより、やりかけのことを整えるほうが実りのある一日になりそうです。",
                "今日は、前へ進むことより、つまずきやすいところを先に整えておくとよい一日です。",
                "今日は、予定を増やすより、今ある予定を確かめ直すほうが落ち着ける一日になりそうです。",
                "今日は、無理に進めず、いったん立ち止まって整え直すくらいがちょうどよい一日です。"],
      act:     ["今日は、動きたい気持ちはあっても、まず手元を整えてから進むとよい一日です。",
                "今日は、勢いのまま広げるより、足場を固めながら動くとよい一日になりそうです。"],
      calm:    ["今日は、外へ広げるより、身の回りを整え直すことに意味がありそうな一日です。",
                "今日は、立ち止まって見直すことが、そのまま力になる一日になりそうです。"],
      mix:     ["今日は、新しいことに手を広げるより、今あるものの調子を整えるとよい一日になりそうです。",
                "今日は、進めることと見直すことを行き来しながら過ごす一日になりそうです。"]
    },
    spread: { // 3枚に共通するテーマがない（「ばらばら」とは言わず、気が散りやすい日として言う）
      tension: ["今日は、気がかりがいくつか重なりやすいので、一つずつ確かめながら進むとよい一日です。",
                "今日は、気になることが散らばりやすいので、急がず一つずつ片づけていくとよい一日です。"],
      act:     ["今日は、あちこちに気が向きやすいぶん、動く先を一つ決めると流れがつかめる一日です。",
                "今日は、やりたいことがいくつも浮かびやすいので、まず一つに絞って動くとよい一日です。"],
      calm:    ["今日は、いくつかのことが同時に気になりやすいので、静かに順番をつけていくとよい一日です。",
                "今日は、考えることが多くなりやすいぶん、ひとつずつ落ち着いて向き合うとよい一日です。"],
      mix:     ["今日は、気持ちがあちこちへ向きやすい一日です。どれも少しずつ手をつけるくらいがちょうどよさそうです。",
                "今日は、いろいろな方向に気持ちが動きやすいので、無理に一つにまとめなくてもよい一日です。"]
    }
  },
  pc: { // 過去(P)の向き × 現在(C)の向き
    "good-good-cont":  ["{P}が下地となって、今は{C}が表に出てきています。",
                        "背景にある{P}は、今日の{C}とつながっています。"],
    "good-good-shift": ["{P}から、{C}へと、気持ちの重心が移りつつあります。"],
    "good-good":       ["{P}を背景に、今日は{C}が中心になります。"],
    "bad-good":        ["{P}を抱えながらも、今日は{C}が力になりそうです。",
                        "{P}が少し残っていても、今日は{C}が支えになりそうです。"],
    "good-bad":        ["{P}を背景にしつつ、今日は{C}が出やすい状態です。"],
    "bad-bad":         ["{P}が尾を引いて、今日は{C}も出やすくなっています。"]
  },
  cf: { // 現在(C)の向き × 未来(F)の向き
    "good-good-grow":  ["それはこの先、{F}へと育っていきそうです。",
                        "今の流れを大切にすれば、この先は{F}へと広がっていきそうです。"],
    "good-good":       ["この先は、{F}が今日の流れに加わりそうです。"],
    "good-bad":        ["ただ、この先は{F}が顔を出しやすいので、少し気を配っておくとよさそうです。"],
    "bad-good":        ["今の状態を越えると、この先は{F}が見えてきそうです。",
                        "そこを落ち着いて越えれば、この先は{F}につながっていきそうです。"],
    "bad-bad":         ["この先も{F}が出やすいので、ペースを落として過ごすとよさそうです。"]
  },
  theme3: ["3枚を通して、「{L}」が今日の鍵になっています。"],
  theme2: ["なかでも「{L}」が、今日の大事なテーマです。", "今日は「{L}」を意識すると、全体がまとまりやすくなります。"]
};

function readSpec(hand, themes, rng) {
  var p = hand[0].d, c = hand[1].d, f = hand[2].d, log = [];
  var v = function (d) { return d.tension ? "bad" : "good"; };
  // 共通テーマを先に調べる（書き出しの味付けに使う）
  var cnt = {};
  hand.forEach(function (h) { h.d.tags.forEach(function (t) { cnt[t] = (cnt[t] || 0) + 1; }); });
  var best = null;
  Object.keys(cnt).forEach(function (t) {
    if (t === "caution") return;
    if (cnt[t] >= 2 && (!best || cnt[t] > cnt[best])) best = t;
  });
  if (!best && cnt.caution >= 2) best = "caution";
  // 1. 全体の流れ（調子は「現在」の札、味付けは逆位置の数と共通テーマの有無）
  var ok = c.tension ? "tension" : c.energy;
  var revN = hand.filter(function (h) { return h.rev; }).length;
  var flavor = revN >= 2 ? "rev" : !best ? "spread" : "plain";
  var s = [pick(TPL2.open[flavor][ok], rng)]; log.push("流れ=" + ok + "・" + flavor);
  // 2. 過去→現在
  var pk = v(p) + "-" + v(c);
  if (pk === "good-good") {
    if (share(p, c).length) pk += "-cont";
    else if (p.energy !== c.energy && p.energy !== "mix" && c.energy !== "mix") pk += "-shift";
  }
  s.push(fill(pick(TPL2.pc[pk], rng), { P: p.np, C: c.np })); log.push("過去→現在=" + pk);
  // 3. 現在→未来
  var fk = v(c) + "-" + v(f);
  if (fk === "good-good" && share(c, f).length) fk += "-grow";
  s.push(fill(pick(TPL2.cf[fk], rng), { F: f.np })); log.push("現在→未来=" + fk);
  // 4. 共通テーマ（無いときは書き出しに溶かしてあるので、文は足さない）
  if (best === "caution" && (ok === "tension" || flavor === "rev")) log.push("テーマ=省略（書き出しと重なる）");
  else if (best) { s.push(fill(pick(cnt[best] >= 3 ? TPL2.theme3 : TPL2.theme2, rng), { L: themes[best] })); log.push("テーマ=" + best + "×" + cnt[best]); }
  else log.push("テーマ=なし（書き出しに含めた）");
  // 6. 行動のヒント
  var adv = c.adv;
  if (f.tension && f.adv !== c.adv) adv += "また、" + f.adv;
  return { cards: [p.past, c.present, f.future], synthesis: s.join(""), advice: adv, log: log.join(" / ") };
}

// ---- 言葉の重なりを測る（同じ言い回しが近くに2度出ないように、候補を選ぶときに使う）----
//   漢字かカタカナを含む2文字の並びを比べる。textSim(a, b)＝a の並びのうち b にもあるものの割合
//   英語（漢字を含まない文）は、4文字以上の中身のある語の頭5文字を比べる（2026-12-07）
var EN_STOP = { that: 1, this: 1, with: 1, from: 1, your: 1, into: 1, have: 1, been: 1, what: 1, when: 1, there: 1, their: 1, they: 1, more: 1, some: 1, just: 1, than: 1, then: 1, will: 1, would: 1, could: 1, might: 1, about: 1, which: 1, while: 1, where: 1, still: 1, even: 1, over: 1, also: 1, only: 1, other: 1, things: 1, thing: 1, today: 1, little: 1, before: 1, after: 1, through: 1, again: 1, these: 1, those: 1, being: 1, doesn: 1, isn: 1, want: 1, make: 1, feel: 1, keep: 1, time: 1, moment: 1 };
function kanjiBigrams(s) {
  var o = {}; s = s.replace(/\{[PCF]\}/g, " ");
  if (!/[㐀-鿿゠-ヿ]/.test(s)) {
    (s.toLowerCase().match(/[a-z]{4,}/g) || []).forEach(function (w) { if (!EN_STOP[w]) o[w.slice(0, 5)] = 1; });
    return o;
  }
  for (var i = 0; i < s.length - 1; i++) {
    var b = s.substr(i, 2);
    if (/[一-鿿゠-ヿ]/.test(b) && !/[、。・「」（）\s]/.test(b)) o[b] = 1;
  }
  return o;
}
function textSim(a, b) {
  var A = kanjiBigrams(a), B = kanjiBigrams(b), n = 0, t = 0;
  for (var k in A) { t++; if (B[k]) n++; }
  return t ? n / t : 0;
}
function sharesWord(a, b) { var A = kanjiBigrams(a), B = kanjiBigrams(b); for (var k in A) if (B[k]) return true; return false; }

// ---- 本番の組み立て（仕様書 §7 工程4・5、§10.2）----
//   マスは tarot-cells.js（模擬と同じ決め方）、文は TAROT_DATA.syn（data/src/ja/synthesis-*.js）。まだ無いマスだけ TPL2 の仮の文
//   choose(鍵, 候補の数) が候補の番号を返す（使用履歴でまだ出していないものから。§10.5。tarot.js が持つ）
//   hand：過去・現在・未来 × { rev, d: { tags, tension, energy, np, adv, past/present/future } }
//   lang：'ja' / 'en' / 'zh'。文のつなぎ方（英語は半角スペース、差し込みで文頭に来た名詞句は大文字に）とヒントの足し方が変わる
var JOIN = { ja: { s: "", also: "また、" }, zh: { s: "", also: "另外，" }, en: { s: " ", also: " Also, " } };
function capFirst(t) { return t.replace(/(^|[.!?][”"]?\s+)([a-z])/g, function (_, p, c) { return p + c.toUpperCase(); }); } // 文頭（型の2文目の頭も）に来た名詞句を大文字に
function readFinal(hand, syn, choose, lang) {
  var J = JOIN[lang] || JOIN.ja, en = lang === "en";
  var cellHand = hand.map(function (h) { return { rev: h.rev, tags: h.d.tags, caution: h.d.tension, en: { act: "active", calm: "calm", mix: "mixed" }[h.d.energy] }; });
  var m = tarotCells(cellHand), p = hand[0].d, c = hand[1].d, f = hand[2].d, s = [], log = [];
  var oldOpen = function (cell) { var a = cell.split("-"); return TPL2.open[a[1]][a[0]]; };
  // nps：差し込む名詞句。型の中に名詞句と同じ言葉（漢字2字の並び）がある型は避ける（「土台の安定がひとつの土台に」のような重なり）
  function part(name, cell, old, nps) {
    var a = syn && syn[name] && syn[name][cell];
    if (!a || !a.length) a = old; // 仮の文
    if (!a || !a.length) return "";
    log.push(name + "=" + cell);
    return a[choose("syn:" + name + ":" + cell, a.length, nps && function (i) { return !nps.some(function (np) { return sharesWord(a[i], np); }); })];
  }
  s.push(part("open", m.open, oldOpen(m.open)));
  s.push(capFirst(fill(part("pc", m.pc, TPL2.pc[m.pc], [p.np, c.np]), { P: p.np, C: c.np })));
  s.push(capFirst(fill(part("cf", m.cf, TPL2.cf[m.cf], [f.np]), { F: f.np })));
  if (m.theme) s.push(part("theme", m.theme.replace(/\d$/, ""), null));
  var adv = c.adv;
  if (f.tension && f.adv !== c.adv) adv += J.also + (en ? f.adv.replace(/^([A-Z])(?![A-Z'\s])/, function (x) { return x.toLowerCase(); }) : f.adv);
  return { cards: [p.past, c.present, f.future], synthesis: s.filter(Boolean).join(J.s), advice: adv, log: log.join(" / ") };
}

if (typeof module !== "undefined") module.exports ={ makeRng: makeRng, draw: draw, readNaive: readNaive, readSpecV1: readSpecV1, readSpec: readSpec };
