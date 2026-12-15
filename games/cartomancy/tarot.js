/* MOMO Cartomancy — 画面の流れ（仕様書 §4.4〜§4.6・§5・§12）
   山を作る → 利用者が混ぜる・切る・回す → 広げる → 3枚を選ぶ → 卓へ移して自動でめくる → 読み → 残りを表に返す
   1日1回：3枚を選んだ時点でその日の結果が決まり、端末に残す。同じ日に開き直すと、その結果を見せて占いの言葉で断る */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var D = window.TarotDeck, S = window.TarotSound, I18N = window.TarotI18N;
  var POS = ['past', 'present', 'future'];
  var ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];

  // ───── 覚えておくもの（読めなくても動く）
  function load(key, def) { try { var v = localStorage.getItem('momoTarot.' + key); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function save(key, v) { try { localStorage.setItem('momoTarot.' + key, JSON.stringify(v)); } catch (e) {} }
  function drop(key) { try { localStorage.removeItem('momoTarot.' + key); } catch (e) {} }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); } // ブラウザの時刻の0時で区切る

  // ───── 言語（lib/momo-lang。猫語は鳴き声にする）
  var APP = 'tarot', LANGS = ['ja', 'en', 'zh', 'cat'];
  var SUBTITLE = { ja: 'Small Fortunes for Nine Lives', en: 'Small Fortunes for Nine Lives', zh: '献给九条命的小小运势' }; // 2026-12-07 利用者の決定（「猫に九生あり」から。猫・髭・尻尾の言葉は使わない）
  var CAT_KEEP = { musicTitle: 1, musicBody: 1, musicYes: 1, musicNo: 1, setTitle: 1, devReset: 1, devResetDone: 1, autoMode: 1, autoNote: 1, // 確かめの言葉は猫語にしない
    credLink: 1, credTitle: 1, credApp: 1, credArt: 1, credArtLine: 1, credArtScan: 1, credArtCat: 1, credArtSrc: 1, credArtNote: 1, credMeaning: 1, credMeaningSrc: 1, credMeaningNote: 1, credBgm: 1, credSe: 1, credSynth: 1, credClose: 1 }; // クレジットも猫語にしない（花札と同じ）
  if (window.MomoLang) MomoLang.bind(APP, { supportedLangs: LANGS });
  function detect() {
    var l = ((navigator.languages && navigator.languages[0]) || navigator.language || 'en').toLowerCase();
    return l.indexOf('ja') === 0 ? 'ja' : l.indexOf('zh') === 0 ? 'zh' : 'en';
  }
  var langMode = window.MomoLang ? MomoLang.getMode(APP) : 'auto';
  var lang = window.MomoLang ? MomoLang.resolve(APP) : (langMode === 'auto' ? detect() : langMode);
  var catBaseLocal = 'ja';
  function catBase() { var b = window.MomoLang ? MomoLang.getCatBase(APP) : catBaseLocal; return I18N[b] ? b : 'ja'; }
  function base() { return lang === 'cat' ? catBase() : (I18N[lang] ? lang : 'ja'); }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
  var MEOW = { ja: ['にゃ', 'にゃあ', 'みゃ', 'にゃーん', 'みゃう', 'ごろごろ'], en: ['meow', 'mew', 'mrrow', 'purr', 'mrrp', 'meeow'], zh: ['喵', '喵呜', '咪', '喵喵', '呼噜', '咪呜'] };
  function meowWord(key) { var v = MEOW[catBase()]; return v[hash(key) % v.length]; }
  // 文を、だいたい同じ長さの鳴き声の文にする（同じ文は同じ鳴き声）
  function meowText(text) {
    var b = catBase(), v = MEOW[b], end = b === 'en' ? '. ' : '。', sep = b === 'en' ? ' ' : (b === 'zh' ? '，' : '、');
    return String(text).split(/(?<=[。．.!?！？])/).filter(function (s) { return s.trim(); }).map(function (s) {
      var h = hash(s), n = Math.max(2, Math.min(9, Math.round(s.length / (b === 'en' ? 14 : 6)))), w = [];
      for (var i = 0; i < n; i++) { h = Math.imul(h ^ (h >>> 13), 1103515245) >>> 0; w.push(v[h % v.length]); }
      var out = w.join(sep); return (b === 'en' ? out.charAt(0).toUpperCase() + out.slice(1) : out) + end;
    }).join('');
  }
  function t(key, p) {
    var s = lang === 'cat' && !CAT_KEEP[key] ? (/Html$/.test(key) ? meowText(I18N[catBase()][key].replace(/<[^>]+>/g, '')) : meowText(I18N[catBase()][key]).replace(/[。.]\s*$/, ''))
      : (I18N[base()][key] != null ? I18N[base()][key] : I18N.ja[key]);
    if (p) s = s.replace(/\{(\w+)\}/g, function (m, k) { return p[k] != null ? p[k] : m; });
    return s;
  }
  function name(ci) { var c = D.cards[ci]; return lang === 'cat' ? meowWord('card' + ci) : D.cardName(c, base()); }

  // ───── 札の絵（cards/decks.js の DECKS。絵が出なくても札の名前は出す）
  var IDX_ART = load('art', 'cat'); // 前回選んだデッキ（全自動はこれで引く）。まだ選んだことがなければ猫デッキ（2026-12-07・2026-12-15 利用者の指示）
  function art() { return (typeof DECKS !== 'undefined' && DECKS[IDX_ART]) ? DECKS[IDX_ART] : null; }
  function applyArt() {
    var a = art(), ar = a ? a.ar : '2 / 3';
    document.querySelector('.table').style.setProperty('--ar', ar); document.documentElement.style.setProperty('--ar', ar); // 拡大の窓は卓の外にあるので、ページ全体にも渡す
    $('artSel').value = a ? IDX_ART : 'line';
    [].forEach.call(document.querySelectorAll('#deckPick button'), function (b) { // 始めの場面の選択（見本は星の札）
      var d = typeof DECKS !== 'undefined' && DECKS[b.getAttribute('data-deck')];
      b.setAttribute('aria-pressed', b.getAttribute('data-deck') === IDX_ART ? 'true' : 'false');
      var im = b.querySelector('.dp-img');
      if (d && !im.firstChild) im.innerHTML = '<img src="cards/' + d.files[17] + '" alt="" draggable="false">';
      if (d) im.style.aspectRatio = d.ar;
    });
    S.setPool(a && IDX_ART === 'cat' ? 'game-cartomancy-cat' : 'game-cartomancy');
    document.documentElement.setAttribute('data-deck', a ? IDX_ART : 'none'); // 猫デッキは絵の四隅が透明なので、地を敷かない（CSS） // 猫の札のときは猫の曲（2026-12-06 利用者の決定）
  }
  function code(ci) { // 絵が無いときに小さな札に載せる略号
    var c = D.cards[ci]; if (c.arcana === 'major') return ROMAN[c.number];
    return { wands: '杖', cups: '杯', swords: '剣', pentacles: '貨' }[c.suit] + ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'P', 'N', 'Q', 'K'][c.rank - 1];
  }
  function face(x, big) {
    var a = art(), txt = big ? '<span class="nm">' + esc(name(x.c)) + '</span>' : '<span>' + code(x.c) + '</span>' + (x.rev ? '<i>' + esc(t('rev')).slice(0, 1) + '</i>' : '');
    if (!a) return '<div class="f' + (x.rev && big ? ' rv' : '') + '">' + txt + '</div>';
    return '<div class="f pic' + (x.rev ? ' rv' : '') + '"><img src="cards/' + a.files[x.c] + '" alt="' + esc(name(x.c)) + '" draggable="false" onerror="this.parentNode.classList.add(\'broken\')"><span class="alt">' + esc(name(x.c)) + '</span></div>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }

  // ───── その日の記録
  //   rec = { date, deck: [[札, 逆0/1]…], picks: [i,i,i], log: [[時刻ms, 鍵, 値]…], seed, done }
  var deck, log, mine, picks, cutK, rec = null;
  function note(k, p) { log.push([Date.now(), k, p || null]); }
  function logText(l) {
    var p = l[2] || {};
    if (l[1] === 'logPicked' || l[1] === 'logPickedA') return t(l[1], { list: p.list.map(function (n, k) { return t('logPickItem', { pos: t(POS[k]), n: n }); }).join(t('logListSep')) });
    return t(l[1], p);
  }
  function hms(ms) { var d = new Date(ms); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (n) { return ('0' + n).slice(-2); }).join(':'); }
  function ledger() {
    $('ledger').innerHTML = '<div class="lt">' + esc(t('ledgerTitle')) + '</div>' +
      log.map(function (l) { return '<div><time>' + hms(l[0]) + '</time><span>' + esc(logText(l)) + '</span></div>'; }).join('');
  }
  function flow(m) { try { S.log('占い：' + m); } catch (e) {} } // 「音DBG」の記録に占いの流れを残す（2026-12-15）
  function commit(done) {
    flow('記録を書いた（' + (done ? '済み' : '3枚が決まった') + '・全自動 ' + (AUTO ? 'オン' : 'オフ') + '）');
    rec = { date: dayKey(), deck: deck.map(function (x) { return [x.c, x.rev ? 1 : 0]; }), picks: picks.slice(), log: log, seed: rec && rec.seed || D.randInt(1e9), done: !!done,
      choice: rec && rec.choice || {} };
    save('today', rec);
  }
  // 文の候補の選び方（仕様書 §10.5）：端末に「どの候補をいつ使ったか」を残し、まだ使っていない候補から選ぶ。
  //   全部使っていたら、いちばん前に使ったもの。同じ条件の候補が複数あれば、その日の種で選ぶ
  //   選んだ番号は今日の記録（rec.choice）にも残し、同じ日に開き直しても同じ文を出す
  //   used = { 鍵: { 番号: 使った時刻ms } }（鍵の例：pos:札:逆:位置 / np:札:逆 / adv:札:逆 / syn:部品:マス）
  var used = load('used', {});
  function chooser(seed) {
    var rng = makeRng(seed);
    return function (key, n, ok) { // ok(i)：使ってよい候補か（省略＝全部。全部だめなら全部から）
      if (rec.choice[key] != null && rec.choice[key] < n) return rec.choice[key];
      var u = used[key] || {}, best = [], bt = Infinity, any = false;
      for (var j = 0; j < n && ok; j++) if (ok(j)) any = true;
      for (var i = 0; i < n; i++) {
        if (ok && any && !ok(i)) continue;
        var tm = u[i] || 0; // 使っていない＝0（いちばん前）
        if (tm < bt) { bt = tm; best = [i]; } else if (tm === bt) best.push(i);
      }
      var pick = best[Math.floor(rng() * best.length)];
      u[pick] = Date.now(); used[key] = u; rec.choice[key] = pick;
      return pick;
    };
  }

  // ───── 遅らせて動かす処理は、やり直し（start）をまたがない
  //   「今日の記録を消す」などで始め直したとき、前の回のめくり・表返しの予約が新しい山で動かないようにする
  var gen = 0;
  // 音の確認の窓が出ている間は、予約した処理を待たせる（2026-12-15 利用者の指示：確認中は全自動を進めない）
  var paused = false, pausedQ = [];
  function later(fn, ms) { var g = gen; return setTimeout(function () { if (g !== gen) return; if (paused) { pausedQ.push(function () { if (g === gen) fn(); }); return; } fn(); }, ms); }
  function pauseAll() { paused = true; document.body.classList.add('paused'); }
  function resumeAll() { if (!paused) return; paused = false; document.body.classList.remove('paused'); var q = pausedQ; pausedQ = []; q.forEach(function (f) { f(); }); }

  // ───── 場面
  // ───── 画面の大きさに合わせる
  function ratio() { var a = (art() ? art().ar : '2 / 3').split('/'); return (+a[1]) / (+a[0]); } // 縦 ÷ 横
  function vw() { return document.documentElement.clientWidth; }
  // 広げた78枚を、スクロールしなくても全部見えるように並べる（列の数と札の大きさを、いちばん大きくなるように選ぶ）
  // 画面の上に留めた言語の欄と歯車（.top-right）の下端。送って位置を合わせるときは、その下から見せる（2026-12-07）
  function topSafe() { var tr = document.querySelector('.top-right'); return tr ? Math.ceil(tr.getBoundingClientRect().bottom) + 6 : 6; }
  function fitSpread() {
    var st2 = $('st2'), sp = $('spread'); if (st2.hidden) return;
    var W = Math.min(vw() - 24, 1200);
    st2.style.width = W + 'px'; st2.style.marginLeft = 'calc((100% - ' + W + 'px) / 2)';
    var narrow = vw() <= 600, gx = narrow ? 3 : 5, gy = narrow ? 5 : 8, r = ratio();
    var other = $('say2').offsetHeight + 10 + ($('toThree').hidden ? 0 : 62) + 22; // 札の上の言葉・下のボタン・余白
    var H = window.innerHeight - other - topSafe(), best = null; // 上に留めた言語・歯車のぶんも引く
    for (var c = 6; c <= 26; c++) {
      var rows = Math.ceil(deck.length / c);
      var w = Math.min((W - gx * (c - 1)) / c, (H - gy * (rows - 1)) / rows / r);
      if (!best || w > best.w) best = { c: c, w: w };
    }
    var cw = Math.max(18, Math.min(110, Math.floor(best.w)));
    sp.style.gridTemplateColumns = 'repeat(' + best.c + ',' + cw + 'px)';
    sp.style.gap = gy + 'px ' + gx + 'px';
    sp.classList.toggle('tiny', cw < 34);
  }
  // めくったあと：読みの各段に札を小さく添える（札の横に名前・正逆・意味・文。横が余れば文は札の下へ回り込む）
  //   卓の上の3枚は役目を終えるので隠す（同じ札が2度並ばないように）
  function fitReading() {
    var tb = document.querySelector('.table'); if ($('st4').hidden) return;
    tb.classList.add('reading'); $('st3').hidden = true;
  }
  window.addEventListener('resize', function () { fitSpread(); fitReading(); });

  function only(ids) { ['st1', 'st2', 'st3', 'st4', 'st5'].forEach(function (id) { $(id).hidden = ids.indexOf(id) < 0; }); }
  function start() {
    needText(); // 占いの文を先に読み込んでおく
    gen++; document.body.classList.remove('autoplay'); autoPicked = false; rec = null; deck = D.freshDeck(); log = []; mine = 0; picks = []; cutK = null; moves = []; animating = false; spreadWaiting = false;
    $('stack').className = 'stack'; var tb = document.querySelector('.table'); tb.classList.remove('side', 'reading', 'done'); tb.style.width = tb.style.marginLeft = ''; $('three').style.maxWidth = '';
    note('logMade', { n: deck.length });
    only(['st1']); $('modeStep').hidden = false; $('deckStep').hidden = true; $('shuffleStep').hidden = true; document.documentElement.classList.add('mode-choosing'); $('mk').style.display = $('lb').style.display = 'none';
    $('cutBtn').disabled = $('rotBtn').disabled = true;
    $('spread').className = 'spread'; $('spread').innerHTML = ''; $('three').innerHTML = ''; $('st4').innerHTML = '';
    $('already').hidden = true; $('newDay').hidden = true;
    showCount(); window.scrollTo(0, 0);
  }
  function showCount() { $('cnt').textContent = t('count', { n: deck.length, m: mine }); }

  // 動きに合わせて鳴らす音：ms たったら止める（音が動きより後まで続かないように）
  function sfxFor(name, gain, ms) { var hd = S.play(name, gain); setTimeout(hd.stop, ms); return hd; }

  // 押している間、混ぜる。音も押している間だけ鳴らす
  var timer = null, run = 0, shufSnd = null;
  function down(e) {
    e.preventDefault(); if (timer) return; run = 0;
    if (!animating) $('stack').classList.add('shuf');
    shufSnd = S.play('deal', 1.6, { loop: true }); // 花札の配り音と同じ素材。小さいと言われたので強めに
    timer = setInterval(function () { deck = D.riffle(deck); mine++; run++; showCount(); }, 280);
  }
  function up() {
    if (!timer) return; clearInterval(timer); timer = null;
    if (!run) { deck = D.riffle(deck); mine++; run = 1; showCount(); } // すぐ離しても（1回押しでも）1回は混ぜる（2026-12-07 利用者の指示）
    var stk = $('stack'); setTimeout(function () { stk.classList.remove('shuf'); }, 200); // 1回押しでも混ぜる動きが見えるように少し残す
    if (shufSnd) { var sn = shufSnd; shufSnd = null; setTimeout(sn.stop, 200); }
    if (run) note('logShuf', { n: run });
  }
  var h = $('hold');
  h.addEventListener('pointerdown', down); h.addEventListener('pointerup', up);
  h.addEventListener('pointerleave', up); h.addEventListener('pointercancel', up);
  h.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // 帯で位置を選ぶ（切る・回すの動きの途中でも選べる）
  $('bar').addEventListener('click', function (e) {
    var r = this.getBoundingClientRect(), x = Math.min(Math.max(e.clientX - r.left, 0), r.width);
    cutK = Math.min(deck.length - 1, Math.max(1, Math.round(x / r.width * deck.length)));
    var px = cutK / deck.length * 100;
    $('mk').style.left = px + '%'; $('lb').style.left = px + '%';
    $('mk').style.display = $('lb').style.display = 'block'; $('lb').textContent = t('barLabel', { k: cutK });
    $('cutBtn').disabled = $('rotBtn').disabled = false;
  });
  // 切る・回す：押したらすぐ山の中身を変え（先行入力できる）、動きは順番に追いかけて見せる
  //   音は札を置く瞬間に鳴らし、動きが終わったら止める
  var moves = [], animating = false, spreadWaiting = false;
  var MOVE = { cutting: { ms: 1000, snd: 500 }, rotating: { ms: 1100, snd: 750 } };
  // 震わせる（全自動で進めている間はしない。触れる前の振動はブラウザに止められてエラーになる）
  function buzz(ms) { if (navigator.vibrate && !document.body.classList.contains('autoplay')) navigator.vibrate(ms); }
  function act(cls, fn) {
    fn(); moves.push(cls);
    buzz(12);
    if (!animating) nextMove();
  }
  function nextMove() {
    var st = $('stack'), cls = moves.shift();
    if (!cls) {
      animating = false;
      if (timer) st.classList.add('shuf');
      if (spreadWaiting) { spreadWaiting = false; spread(); }
      return;
    }
    animating = true; st.classList.remove('shuf', 'cutting', 'rotating'); void st.offsetWidth; // 同じ動きを続けて見せるため、いったん外して描き直す
    st.classList.add(cls);
    var m = MOVE[cls], snd = null;
    later(function () { snd = S.play('bishi'); }, m.snd);
    later(function () {
      st.classList.remove(cls); if (snd) snd.stop(); buzz(8);
      nextMove();
    }, m.ms);
  }
  $('cutBtn').onclick = function () { act('cutting', function () { deck = D.cut(deck, cutK); note('logCut', { n: cutK }); }); };
  $('rotBtn').onclick = function () { act('rotating', function () { deck = D.rotateTop(deck, cutK); note('logRot', { n: cutK }); }); };

  // ───── 全自動モード（2026-12-09 利用者の指示）：開いたら、混ぜる・切る・回す・広げる・3枚を選ぶを自動で行い、読みと表返しまで一気に進める。
  //   歯車の「全自動モード（次回起動時から有効）」で切り替え、起動したときの値で決まる（途中で替えても今回の流れは変えない）。
  //   デッキは前回選んだもの（momoTarot.art）。混ぜる回数・切る位置・回す位置・選ぶ3枚は、どれも暗号用の乱数（D.randInt）で決める。
  //   記録には「自動で」と書く（利用者が自分で混ぜたように書かない）
  var AUTO = !!load('auto', false);
  function setBar(k) {
    cutK = k; var px = k / deck.length * 100;
    $('mk').style.left = px + '%'; $('lb').style.left = px + '%';
    $('mk').style.display = $('lb').style.display = 'block'; $('lb').textContent = t('barLabel', { k: k });
  }
  function autoRun() {
    if (!deck || picks.length || rec) { flow('全自動を始めなかった（' + (!deck ? '山なし' : picks.length ? '選び済み' : '記録あり') + '）'); return; }
    flow('全自動を始めた');
    document.body.classList.add('autoplay'); // 自動で進めている間は、山・帯・札を押せなくする（CSS）
    note('logAuto');
    $('modeStep').hidden = $('deckStep').hidden = true; $('shuffleStep').hidden = false; document.documentElement.classList.remove('mode-choosing');
    // 混ぜる：手で押したときと同じ速さで 6〜10 回
    var n = 6 + D.randInt(5), done = 0, stk = $('stack'), snd = shufSnd = S.play('deal', 1.6, { loop: true });
    stk.classList.add('shuf');
    var tick = function () {
      deck = D.riffle(deck); mine++; done++; showCount();
      if (done < n) { later(tick, 280); return; }
      later(function () { stk.classList.remove('shuf'); }, 200); later(snd.stop, 200);
      note('logShufA', { n: n });
      // 切る → 回す（位置はそれぞれ 1〜77 から）
      later(function () {
        var k1 = 1 + D.randInt(deck.length - 1); setBar(k1);
        act('cutting', function () { deck = D.cut(deck, k1); note('logCutA', { n: k1 }); });
        later(function () {
          var k2 = 1 + D.randInt(deck.length - 1); setBar(k2);
          act('rotating', function () { deck = D.rotateTop(deck, k2); note('logRotA', { n: k2 }); });
          spreadWaiting = true; // 動きを見せ終わったら広げる（nextMove が spread を呼ぶ）
          autoPickGen = gen; // この回の広げたあとに3枚を選ぶ
        }, 700);
      }, 500);
    };
    later(tick, 400);
  }
  var autoPickGen = -1;
  function autoPick() { // spread のあとに呼ばれる
    if (autoPickGen !== gen) return; autoPickGen = -1;
    var wait = deck.length * 14 + 900, chosen = [];
    while (chosen.length < 3) { var i = D.randInt(deck.length); if (chosen.indexOf(i) < 0) chosen.push(i); }
    chosen.forEach(function (i, k) {
      later(function () { picks.push(i); markPicks(); S.play('pa', 0.5); }, wait + k * 550);
    });
    later(function () {
      $('toThree').disabled = false; autoPicked = true; $('toThree').onclick();
      document.body.classList.remove('autoplay');
    }, wait + 3 * 550 + 500);
  }
  var autoPicked = false;

  // 広げる：山の並びのまま、上から順に置いていく
  function renderSpread(anim) {
    $('spread').innerHTML = deck.map(function (x, i) {
      return '<div class="cell" data-i="' + i + '"' + (anim ? ' style="animation-delay:' + (i * 14) + 'ms"' : ' style="opacity:1;animation:none"') +
        '><div class="in"><div class="b back"></div>' + face(x, false) + '</div><span class="tag"></span></div>';
    }).join('');
  }
  // 広げる音：花札で札を場へ置くときと同じく、段ごとに「しゅっ」と動いて「ぱっ」と置く（札が現れる速さに合わせる）
  function spreadSound() {
    var m = /repeat\((\d+)/.exec($('spread').style.gridTemplateColumns), c = m ? +m[1] : 13, rows = Math.ceil(deck.length / c);
    for (var r = 0; r < rows; r++) (function (r) {
      later(function () { S.play('shu', 0.8); }, r * c * 14);
      later(function () { S.play('pa', 0.5); }, r * c * 14 + 300);
    })(r);
  }
  // 「山を広げる」も先行入力できる：切る・回すの動きが残っていれば、見せ終わってから広げる
  $('toSpread').onclick = function () { up(); if (animating) spreadWaiting = true; else spread(); };
  function spread() {
    only(['st2']); picks = []; $('spread').className = 'spread'; renderSpread(true);
    $('toThree').disabled = true; $('toThree').hidden = false; $('say2').innerHTML = t('say2Html');
    note('logSpread');
    fitSpread(); spreadSound(); window.scrollTo(0, $('st2').getBoundingClientRect().top + window.scrollY - topSafe());
    autoPick(); // 全自動モードのときだけ動く
  }
  function markPicks() {
    [].forEach.call($('spread').children, function (c) {
      var k = picks.indexOf(+c.getAttribute('data-i'));
      c.classList.toggle('sel', k >= 0 && !c.classList.contains('taken'));
      c.querySelector('.tag').textContent = k >= 0 ? t(POS[k]) : '';
    });
  }
  $('spread').addEventListener('click', function (e) {
    if (this.classList.contains('locked')) return;
    var el = e.target.closest('.cell'); if (!el) return;
    var i = +el.getAttribute('data-i'), at = picks.indexOf(i);
    if (at >= 0) picks.splice(at, 1); else if (picks.length < 3) picks.push(i);
    markPicks(); $('toThree').disabled = picks.length !== 3;
  });

  // 3枚：選んだ札を広げた場所から卓の上へ動かす（元の場所は空けたまま）→ 順に自動でめくる
  function renderThree() {
    $('three').innerHTML = picks.map(function (i, k) {
      return '<div class="slot"><div class="pos">' + esc(t(POS[k])) + '</div><div class="flip"><div class="in"><div class="b back"></div>' +
        face(deck[i], true) + '</div></div><div class="or" id="or' + k + '"></div></div>';
    }).join('');
  }
  $('toThree').onclick = function () {
    var sp = $('spread'); sp.classList.add('locked'); $('toThree').hidden = true;
    $('say2').textContent = t('taking');
    note(autoPicked ? 'logPickedA' : 'logPicked', { list: picks.map(function (i) { return i + 1; }) }); autoPicked = false;
    commit(false); // ここでその日の札が決まる
    $('st3').hidden = false; renderThree();
    // 卓を画面の真ん中へ寄せる（いちばんの見せ場が画面の端で起きないように。2026-12-07）。動き出す位置は寄せ終わってから測る
    document.querySelector('main').style.paddingBottom = '60vh'; // ページの下に余白が無いと寄せきれないので、めくり終えるまで足す
    var r3 = $('st3').getBoundingClientRect(), dy = r3.top + r3.height / 2 - window.innerHeight / 2;
    if (Math.abs(dy) > 40) window.scrollBy(0, dy);
    var flips = [].slice.call(document.querySelectorAll('#three .flip'));
    flips.forEach(function (el, k) {
      var cell = sp.children[picks[k]], r1 = cell.getBoundingClientRect(), r2 = el.getBoundingClientRect();
      el.style.transformOrigin = '0 0'; el.style.transition = 'none'; el.style.visibility = 'hidden';
      el.style.transform = 'translate(' + (r1.left - r2.left) + 'px,' + (r1.top - r2.top) + 'px) scale(' + (r1.width / r2.width) + ')';
      later(function () {
        cell.classList.remove('sel'); cell.classList.add('taken');
        el.style.visibility = 'visible'; void el.offsetWidth;
        // 花札と同じ：抜き取って動き出す瞬間に「しゅっ」、卓に着いた瞬間（動きの終わり）に「ぱっ」
        //   動きは終わりにゆっくり減速するので、見た目に着くのは終わりより少し前（0.65秒の動きの約0.48秒で95%）。そこで鳴らす
        el.style.transition = 'transform .65s cubic-bezier(.4,0,.2,1)'; el.style.transform = 'none';
        S.play('shu'); later(function () { S.play('pa', 0.8); }, 470);
      }, 150 + k * 300);
    });
    var t0 = 150 + 2 * 300 + 650 + 250; // 3枚目が着いてから少し間をおいて、順にめくる
    flips.forEach(function (el, k) {
      later(function () {
        el.classList.add('open'); S.play('pero'); // めくる＝ぺろ（花札と同じ）
        later(function () { $('or' + k).textContent = t(deck[picks[k]].rev ? 'rev' : 'up'); }, 450);
        if (k === 2) { note('logFlipped'); commit(false); later(function () { reading(true); }, 1600); } // めくれた3枚を眺める間（2026-12-07 に 0.9秒から）
      }, t0 + k * 650);
    });
  };

  // 読み：一文ずつ静かに現す
  //   札の意味は tarot-meanings-ja.js（data/src/ja から作る。78枚そろっている）。総合解釈は tarot-engine.js の readFinal（マスは tarot-cells.js）
  //   位置別の文（仕様書 §7 工程3）は TAROT_DATA の pos（過去・現在・未来 × 3通り）。無い札だけ、試作の文か良い面／注意したい面で代える
  //   位置別の文・差し込む言葉・行動ヒント・つなぎ文は、使用履歴（chooser）で候補から選ぶ
  //   占いの文は言語ごとのファイル（tarot-meanings-<ja|en|zh>.js）。選んだ言語の分だけ、要るときに読み込む（仕様書 §11.2）
  //   デッキごとに語り口が違う（2026-12-07）：猫デッキ＝tarot-meanings-<言語>.js、ノーマルデッキ＝tarot-meanings-<言語>-line.js（data/src/<言語>-line から作る）
  var TEXT = window.TAROT_TEXT || (window.TAROT_TEXT = {}), waiting = {};
  function textKey() { return base() + (IDX_ART === 'line' ? '-line' : ''); }
  function TD() { return TEXT[textKey()] || null; }
  function needText(fn) { // 読み込み済みなら true。まだなら読み込んで、済んだら fn を呼ぶ
    var l = textKey(); if (TEXT[l]) return true;
    if (!waiting[l]) {
      waiting[l] = [];
      var sc = document.createElement('script'); sc.src = 'tarot-meanings-' + l + '.js';
      sc.onload = function () { var q = waiting[l] || []; waiting[l] = null; q.forEach(function (f) { f(); }); };
      sc.onerror = function () { waiting[l] = null; };
      document.head.appendChild(sc);
    }
    if (fn) waiting[l].push(fn);
    return false;
  }
  var KWSEP = { ja: '・', en: ' · ', zh: '、' };
  var SAMPLE = {}; if (typeof CARDS !== 'undefined') CARDS.forEach(function (c) { SAMPLE[c.name] = c; });
  var ENERGY = { active: 'act', calm: 'calm', mixed: 'mix' };
  function cardData(x, k, choose) {
    var m = TD() && TD().cards[x.c]; if (!m) return null;
    var o = x.rev ? m.rev : m.up, s = SAMPLE[D.cardName(D.cards[x.c], 'ja')], so = s ? (x.rev ? s.rev : s.up) : null;
    var key = x.c + ':' + (x.rev ? 1 : 0);
    // 位置別の文（工程3）：その位置の3通りから、使用履歴で1つ。まだ無い札は仮の文
    var pos = o.pos ? o.pos[k][choose('pos:' + key + ':' + k, o.pos[k].length)] : so ? so[POS[k]] : (o.pol === 'caution' ? o.minus : o.plus);
    return { kw: o.kw, tags: o.tags, energy: ENERGY[o.en], tension: o.pol === 'caution',
      // 差し込む言葉は、その札の位置別の文にすでに出ている言葉を避ける（同じ言い回しが2度出ないように）
      np: o.np[choose('np:' + key, o.np.length, function (i) { return base() === 'en' ? !sharesWord(o.np[i], pos) : pos.indexOf(o.np[i]) < 0 && pos.indexOf(o.np[i].slice(0, 5)) < 0; })],
      // 行動ヒントは、その札の位置別の文と中身が似ていないものから（似ている＝漢字2字の並びが3割以上同じ）
      adv: o.adv[choose('adv:' + key, o.adv.length, function (i) { return textSim(o.adv[i], pos) < 0.3; })], past: pos, present: pos, future: pos };
  }
  function reading(anim) {
    if (!needText(function () { reading(anim); })) return;
    rec.choice = rec.choice || {};
    var choose = chooser(rec.seed);
    var hand = picks.map(function (i, k) { var x = deck[i]; return { ci: x.c, rev: x.rev, d: cardData(x, k, choose) }; });
    var all = hand.every(function (x) { return x.d; });
    var r = all && typeof readFinal === 'function' ? readFinal(hand, TD().syn, choose, base()) : null;
    save('used', used); save('today', rec);
    var useText = true; // 猫語は鳴き声にする（sents）
    var delay = 0, html = '';
    function sents(txt) {
      if (lang === 'cat') txt = meowText(txt);
      return txt.split(/(?<=[。.!?！？] ?)/).map(function (s) {
        var o = '<span class="s"' + (anim ? ' style="animation-delay:' + delay + 'ms"' : ' style="opacity:1;animation:none"') + '>' + esc(s) + '</span>';
        delay += 900; return o;
      }).join('');
    }
    html += '<p class="tap-hint rhint' + (anim ? ' blink' : '') + '">' + esc(t('tapHint')) + '</p>'; // 拡大できることを小さく案内（2026-12-07）
    hand.forEach(function (x, k) {
      var m = TD().cards[x.ci], o = m ? (x.rev ? m.rev : m.up) : null;
      html += '<div class="lbl"><span>' + esc(t(POS[k])) + '</span></div><div class="rblock">' +
        '<div class="rthumb" data-c="' + x.ci + '" data-rev="' + (x.rev ? 1 : 0) + '" role="button" tabindex="0" aria-label="' + esc(name(x.ci)) + '">' + face({ c: x.ci, rev: x.rev }, true) + '</div>' +
        '<div class="rname">' + esc(name(x.ci)) + '<span class="ror">' + esc(t(x.rev ? 'rev' : 'up')) + '</span></div>';
      if (o && useText) {
        html += (lang === 'cat' ? '' : '<p class="kw">' + esc(o.kw.join(KWSEP[base()])) + '</p>') + '<p class="rcore">' + sents(o.core) + '</p>';
        html += '<p>' + sents(r ? r.cards[k] : x.d[POS[k]]) + '</p>';
      } else html += '<p class="kw">' + esc(t('noText')) + '</p>';
      html += '</div>';
    });
    if (r && useText) {
      html += '<div class="lbl"><span>' + esc(t('flow')) + '</span></div><p>' + sents(r.synthesis) + '</p>';
      html += '<div class="lbl"><span>' + esc(t('hint')) + '</span></div><p>' + sents(r.advice) + '</p>';
    } else html += '<p class="kw" style="margin-top:14px">' + esc(t('noSynth')) + '</p>';
    html += '<p class="hint">' + esc(t('disclaimer')) + '</p>';
    $('st4').innerHTML = html; $('st4').hidden = false;
    fitReading();
    document.querySelector('main').style.paddingBottom = '';
    $('st4').onclick = null;
    if (anim) {
      var finished = false, fin = function () { if (finished) return; finished = true; reveal(true); $('st5').hidden = false; ledger(); };
      later(function () { window.scrollTo({ top: $('st4').getBoundingClientRect().top + window.scrollY - topSafe(), behavior: 'smooth' }); }, 50);
      later(fin, delay + 1200);
      // 全自動モードでは、文が現れるのに合わせて画面を送る（2026-12-09 利用者の指示）。
      //   現れはじめた文が画面の下 2割に入ったら、その文が画面の 6割の高さに来るまで送る。利用者が自分で動かしたら、それ以上は送らない
      if (AUTO) {
        var follow = true, g0 = gen, stop = function () { follow = false; };
        window.addEventListener('wheel', stop, { once: true, passive: true }); window.addEventListener('touchmove', stop, { once: true, passive: true });
        $('st4').addEventListener('animationstart', function (e) {
          if (!follow || finished || g0 !== gen || !e.target.classList.contains('s')) return;
          var b = e.target.getBoundingClientRect(), vh = window.innerHeight;
          if (b.bottom > vh * 0.8) window.scrollBy({ top: b.bottom - vh * 0.6, behavior: 'smooth' });
        });
      }
      // 読みの部分を押すと、まだ出ていない文をすぐに出す（毎日待たなくてよいように。2026-12-07）。押さなければ今まで通り一文ずつ
      $('st4').onclick = function (e) {
        if (finished || e.target.closest('.rthumb')) return;
        [].forEach.call($('st4').querySelectorAll('.s'), function (el) { el.style.animation = 'none'; el.style.opacity = '1'; });
        $('st4').onclick = null; later(fin, 700);
      };
    }
  }
  // 答え合わせ：占いのあと、広げた山をその場で一斉に表へ返す（自動）
  function reveal(anim) {
    if (picks.length !== 3 || $('st4').hidden || !$('st4').innerHTML) return; // 占いの前には決して表に返さない
    if (anim) note('logRevealed');
    commit(true); document.querySelector('.table').classList.add('done'); // ここから札を押して拡大できる
    if (anim && window.MomoRating) later(function () { MomoRating.prompt(); }, 3000); // 評価の声かけ（lib/momo-rating.js。その日の占いを終えて、山が表に返ったあと）
    $('say2').textContent = t('revealedSay'); $('revealed').hidden = false;
    [].forEach.call($('spread').children, function (c, i) {
      if (!anim) { c.classList.add('open'); return; }
      later(function () { c.classList.add('open'); }, Math.round(i * 1000 / $('spread').children.length));
    });
    // 一斉に表へ返す音：小刻みなバラバラを1秒に5回、1秒のあいだ（2026-12-07 利用者の指示）
    if (anim) for (var b = 0; b < 5; b++) later(function () { S.play('bara', 0.9); }, b * 200);
    var th = document.querySelector('#revealed .tap-hint'); if (anim && th) { th.classList.remove('blink'); void th.offsetWidth; th.classList.add('blink'); }
  }
  $('seeDeck').onclick = function () { $('st2').scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  // 同じ日の再訪：その日の結果をそのまま見せ、占いの言葉で断る
  function showToday() {
    if (!needText(showToday)) return;
    flow('今日の記録を出した（' + (rec.done ? '済み' : 'めくる前') + '・' + rec.date + '）'); // 文のファイルが届いてから（届く前に表返しを試すと、読みが無いので返らない）
    deck = rec.deck.map(function (a) { return { c: a[0], rev: !!a[1] }; }); picks = rec.picks.slice(); log = rec.log || [];
    only(['st2', 'st3', 'st4', 'st5']);
    $('spread').className = 'spread locked'; renderSpread(false);
    [].forEach.call($('spread').children, function (c) { if (picks.indexOf(+c.getAttribute('data-i')) >= 0) c.classList.add('taken'); });
    markPicks(); $('toThree').hidden = true;
    renderThree();
    [].forEach.call(document.querySelectorAll('#three .flip'), function (el, k) { el.classList.add('open', 'still'); $('or' + k).textContent = t(deck[picks[k]].rev ? 'rev' : 'up'); });
    reading(false);
    if (!rec.done) note('logRevealed');
    reveal(false); ledger(); fitSpread();
    $('already').textContent = t('already'); $('already').hidden = false;
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }

  // 日付が変わったら（開いたまま0時を過ぎたら）、新しく引けると知らせる
  function checkDay() {
    if (rec && rec.date !== dayKey()) { $('newDay').hidden = false; $('already').hidden = true; window.scrollTo(0, 0); }
  }
  $('newDayBtn').onclick = function () { drop('today'); start(); if (AUTO) autoRun(); };
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkDay(); });
  setInterval(checkDay, 60 * 1000);

  // 副題は題字（MOMO＋Cartomancy。版の番号は含めない）の幅の 92% ほどになるよう文字の大きさを合わせる（2026-12-07 利用者の指示：
  //   副題が題字よりずいぶん短く見えた。題字の文字の 70% までに抑え、狭い画面で題字が小さいときは 10px まで小さくする）
  function fitSubtitle() {
    var st = $('subtitle'), m = document.querySelector('h1 .momo'), c = document.querySelector('h1 .tarot'); if (!st || !m || !c) return;
    st.style.fontSize = ''; st.style.whiteSpace = 'nowrap';
    var base = parseFloat(getComputedStyle(st).fontSize), titleW = c.getBoundingClientRect().right - m.getBoundingClientRect().left;
    var w = st.scrollWidth; if (!w || !titleW) return;
    var hf = parseFloat(getComputedStyle(document.querySelector('h1')).fontSize);
    var fs = Math.max(10, Math.min(base * titleW * 0.92 / w, hf * 0.7)); // 題字を超えない長さに（狭い画面では小さくもする。ただし 10px まで）
    st.style.fontSize = fs.toFixed(1) + 'px';
  }
  window.addEventListener('resize', fitSubtitle);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSubtitle);

  // ───── 言語の切り替え
  function applyLang() {
    needText();
    var sl = lang === 'cat' ? catBase() : lang;
    $('subtitle').textContent = SUBTITLE[sl] || SUBTITLE.en; fitSubtitle();
    document.documentElement.lang = sl === 'zh' ? 'zh-Hans' : sl;
    [].forEach.call(document.querySelectorAll('[data-i18n]'), function (el) { el.textContent = t(el.dataset.i18n); });
    [].forEach.call(document.querySelectorAll('[data-i18n-html]'), function (el) { el.innerHTML = lang === 'cat' ? esc(t(el.dataset.i18nHtml)) : t(el.dataset.i18nHtml); });
    [].forEach.call(document.querySelectorAll('[data-i18n-aria]'), function (el) { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    $('lang-select').value = langMode;
    // いま出ているものを言い直す
    if (deck) showCount();
    if ($('lb').style.display === 'block') $('lb').textContent = t('barLabel', { k: cutK });
    if (!$('st2').hidden && !$('spread').classList.contains('locked')) $('say2').innerHTML = lang === 'cat' ? esc(t('say2Html')) : t('say2Html');
    else if (!$('revealed').hidden) $('say2').textContent = t('revealedSay');
    else if (!$('st2').hidden) $('say2').textContent = t('taking'); // 札を選び終えたあと（2026-12-08：言語を変えても日本語のまま残っていた）
    if ($('spread').children.length) { var open = [].map.call($('spread').children, function (c) { return c.className; }); renderSpread(false); [].forEach.call($('spread').children, function (c, i) { c.className = open[i]; }); markPicks(); }
    if (!$('st4').hidden && $('st4').innerHTML) { var held = [].map.call(document.querySelectorAll('#three .flip'), function (el) { return el.className; }); renderThree(); [].forEach.call(document.querySelectorAll('#three .flip'), function (el, k) { el.className = held[k] + ' still'; if (/open/.test(held[k])) $('or' + k).textContent = t(deck[picks[k]].rev ? 'rev' : 'up'); }); reading(false); }
    if (!$('st5').hidden) ledger();
    if (!$('already').hidden) $('already').textContent = t('already');
    if (window.MomoAbout) MomoAbout.apply(lang);
    if (window.TarotPlayUI) TarotPlayUI.relang();
    if (!$('ovCard').hidden && cbCi !== null) { if (!$('cbIndex').hidden) buildIndex(); else openCard(cbCi); } // 拡大の窓を開いたまま言語を変えたら、窓の中も言い直す
  }
  $('lang-select').onchange = function () {
    var m = this.value;
    if (!window.MomoLang && m === 'cat' && lang !== 'cat') catBaseLocal = lang;
    langMode = m; lang = window.MomoLang ? MomoLang.setMode(APP, m) : (m === 'auto' ? detect() : m);
    applyLang();
  };

  // ───── 歯車（音量・ミュート・札の絵）と、音を鳴らしてよいかの確認
  function reflectVol() {
    [['bgmVol', 'bgmVal', 'bgm'], ['sfxVol', 'sfxVal', 'sfx'], ['mBgmVol', 'mBgmVal', 'bgm'], ['mSfxVol', 'mSfxVal', 'sfx']].forEach(function (a) {
      $(a[0]).value = S.get(a[2]); $(a[1]).textContent = S.get(a[2]) + '%';
    });
    $('bgmMute').checked = S.muted('bgm'); $('sfxMute').checked = S.muted('sfx');
  }
  [['bgmVol', 'bgm'], ['sfxVol', 'sfx'], ['mBgmVol', 'bgm'], ['mSfxVol', 'sfx']].forEach(function (a) {
    $(a[0]).addEventListener('input', function () { S.set(a[1], +this.value); reflectVol(); });
  });
  $('sfxVol').addEventListener('change', function () { S.play('pa'); });
  $('bgmMute').onchange = function () { S.mute('bgm', this.checked); };
  $('sfxMute').onchange = function () { S.mute('sfx', this.checked); };
  function setArt(v) {
    IDX_ART = v; save('art', IDX_ART); applyArt();
    if (window.TarotPlayUI) TarotPlayUI.rerender();
    needText(); // デッキの語り口の文を先に読み込んでおく
    if ($('spread').children.length) { applyLang(); fitSpread(); fitReading(); } // 出ている札を描き直す（読みの文もデッキの語り口に替わる）
  }
  $('artSel').onchange = function () { setArt(this.value); };
  $('autoChk').checked = !!load('auto', false); // 保存するだけ。効くのは次に開いたとき（記録消しのあとの1回だけ効かせないときも、設定はオンのまま見せる）
  $('autoChk').onchange = function () { save('auto', this.checked); };
  // 占う／遊ぶ（2026-12-15）：占うを選ぶとデッキを選ぶ場面へ。遊ぶはその場で遊ぶ画面へ（enterPlay。アドレスは変えない）
  //   今日の占いが済んでいる日は、占うを押すと今日の結果を出す（起動はいつも選ぶ場面から＝2026-12-15 利用者の指示）
  var todayWaiting = false;
  $('modeFortune').onclick = function () {
    S.play('pa', 0.6); document.documentElement.classList.remove('mode-choosing');
    if (todayWaiting) { todayWaiting = false; $('modeStep').hidden = true; showToday(); return; }
    $('modeStep').hidden = true; $('shuffleStep').hidden = false; // 選んだデッキで、すぐ混ぜる場面へ
  };
  [].forEach.call(document.querySelectorAll('#deckPick button'), function (b) {
    // 選ぶと、選ぶところが消えて混ぜる場面が出る（2026-12-07 利用者の指示）
    b.onclick = function () { // 2026-12-15：選ぶだけ（占う／遊ぶは同じ画面の下のボタンで）
      if (IDX_ART !== b.getAttribute('data-deck')) setArt(b.getAttribute('data-deck'));
      S.play('pa', 0.4);
    };
  });
  $('gear-btn').onclick = function (e) { e.stopPropagation(); reflectVol(); $('settings').hidden = !$('settings').hidden; };
  document.addEventListener('click', function (e) {
    if (!$('settings').hidden && !e.target.closest('#settings') && !e.target.closest('#gear-btn')) $('settings').hidden = true;
  });
  // ───── 占いのあと、札を押すと大きな絵と意味を見せる（読みの横の札・表に返した山の札）
  // 拡大（2026-12-07 利用者の指示）：表を向いている札なら、占いの途中でもいつでも開ける。絵は正位置の向き。
  //   意味は正逆の両方を出し、今回の置き方を白、反対をグレー（表を向いていない札は置き方を示さず、両方白）。
  //   ▲▼（と矢印キー）で、札の並び順（通し番号 0..77）に前後の札へ移れる
  var cbCi = null;
  function laidRev(ci) { // 今回その札が表を向いて置かれていれば、その向き（true＝逆）。表を向いていなければ null
    if (!deck) return null;
    var i = -1; for (var j = 0; j < deck.length; j++) if (deck[j].c === ci) { i = j; break; }
    if (i < 0) return null;
    var cell = $('spread').children[i], open = !!(cell && cell.classList.contains('open'));
    var k = picks.indexOf(i);
    if (k >= 0) { var f = document.querySelectorAll('#three .flip')[k]; if ((f && f.classList.contains('open')) || (rec && rec.done)) open = true; }
    return open ? deck[i].rev : null;
  }
  function openCard(ci) {
    if (!needText(function () { openCard(ci); })) return;
    var m = TD().cards[ci]; if (!m) return;
    cbCi = ci;
    var lr = laidRev(ci), txt = function (s) { return esc(lang === 'cat' ? meowText(s) : s); };
    var cls = function (isRev) { return lr === null || lr === isRev ? 'cur' : 'other'; };
    $('cbImg').innerHTML = face({ c: ci, rev: false }, true);
    var h = '<h2>' + esc(name(ci)) + (lr === null ? '' : '<span class="ror">' + esc(t(lr ? 'rev' : 'up')) + '</span>') + '</h2>';
    var cat = IDX_ART === 'cat' && art() && typeof CAT_INFO !== 'undefined' ? CAT_INFO[ci] : null;
    if (cat && base() !== 'ja' && typeof CAT_INFO_I18N !== 'undefined' && CAT_INFO_I18N[base()]) cat = CAT_INFO_I18N[base()][ci]; // 英語・中国語の猫の説明
    // 並びは カードの意味 → 絵の意味（猫デッキは描かれているものも）→ 猫（猫種・毛色・名前）
    h += '<h3>' + esc(t('cardMeaning')) + '</h3>';
    [false, true].forEach(function (isRev) {
      var o = isRev ? m.rev : m.up;
      h += '<div class="om ' + cls(isRev) + '"><div class="omh">' + esc(t(isRev ? 'rev' : 'up')) + '</div>' +
        (lang === 'cat' ? '' : '<p class="kw">' + esc(o.kw.join(KWSEP[base()])) + '</p>') +
        '<p>' + txt(o.core) + '</p><p>' + esc(t('goodSide')) + txt(o.plus) + '<br>' + esc(t('careSide')) + txt(o.minus) + '</p></div>';
    });
    h += '<h3>' + esc(t('picMeaning')) + '</h3><p><span class="' + cls(false) + '">' + txt(m.up.sym) + '</span><br><span class="' + cls(true) + '">' + esc(t('picRev')) + txt(m.rev.sym) + '</span>' +
      (cat && cat.drawn ? '<br>' + esc(t('catDrawn')) + esc(cat.drawn) : '') + '</p>';
    if (cat) h += '<h3>' + esc(t('catTitle')) + '</h3><p>' + esc(t('catBreed')) + esc(cat.breed) + '<br>' + esc(t('catCoat')) + esc(cat.coat) +
      (cat.name ? '<br>' + esc(t('catName')) + '<b>' + esc(cat.name) + '</b>' : '') + '</p>';
    $('cbText').innerHTML = h;
    showIndex(false);
    var box = document.querySelector('#ovCard .card-box'); if (box) box.scrollTop = 0;
    if ($('ovCard').hidden) { $('ovCard').hidden = false; S.play('pero', 0.5); }
  }
  function stepCard(d) { if (cbCi === null) return; openCard((cbCi + d + 78) % 78); S.play('pero', 0.35); }
  // INDEX（2026-12-08 利用者の指示）：拡大の窓の中で、札の名前の一覧に切り替える。
  //   並びは札の通し番号順（大アルカナ 0〜21 → ワンド → カップ → ソード → ペンタクル の各エース〜キング）を組ごとに。
  //   名前を押すとその札を開く。いま開いている札は印を付けて見える位置へ送る。
  // キャットデッキのときは、上の切り替えで「札の名前／猫種／猫の名前」の3つの一覧を選べる（2026-12-08 利用者の指示）。
  //   猫種と猫の名前は、その猫が描かれた札へ飛ぶ。名前の無い猫は名前の一覧に出さない。ノーマルデッキは札の名前だけ。
  //   猫種と猫の名前は、拡大の窓の猫の欄と同じく、猫語のときも訳さず（札の名前だけ鳴き声）
  var idxMode = 'cards';
  function catInfoOf(ci) {
    if (!(IDX_ART === 'cat' && art() && typeof CAT_INFO !== 'undefined')) return null;
    if (base() !== 'ja' && typeof CAT_INFO_I18N !== 'undefined' && CAT_INFO_I18N[base()]) return CAT_INFO_I18N[base()][ci];
    return CAT_INFO[ci];
  }
  // 台帳の猫種は「A、B」のように複数の猫を並べたり、注記や毛色が付いたりしているので、猫種ごとに分ける
  function breedsOf(s) {
    return String(s || '').split(/、|, /).map(function (b) {
      return b.replace(/[（(][^）)]*(設定|designed|设定)[^）)]*[）)]/g, '')       // 「（制作上の設定）」は猫種ではない
        .replace(/[・·].*$/, '')                                                // 「マンチカン・黒白ハチワレ」の毛色
        .replace(/の家族$|一家$/, '').replace(/^a (.*) family$/, '$1').trim();  // 「サイベリアンの家族」
    }).filter(function (b) { return b && !/tuxedo/.test(b); });                  // 英語は毛色が「, 」で並ぶ
  }
  function catNamesOf(s) { // 「左：だいふく、右：くるみ」→ だいふく・くるみ
    return String(s || '').split(/、|, /).map(function (n) { return n.replace(/^[^：:]*[：:]\s*/, '').trim(); }).filter(Boolean);
  }
  function ixBtn(ci) { return '<button class="ix' + (ci === cbCi ? ' cur' : '') + '" data-c="' + ci + '">' + esc(name(ci)) + '</button>'; }
  function buildIndex() {
    var catDeck = !!catInfoOf(0), h = '';
    if (!catDeck) idxMode = 'cards';
    if (catDeck) {
      h += '<div class="ix-tabs">' + [['cards', 'idxCards'], ['breed', 'idxBreed'], ['name', 'idxCatName']].map(function (m) {
        return '<button class="ix-tab' + (idxMode === m[0] ? ' on' : '') + '" data-mode="' + m[0] + '">' + esc(t(m[1])) + '</button>';
      }).join('') + '</div>';
    }
    if (idxMode === 'cards') {
      var groups = [{ h: lang === 'cat' ? meowWord('idxMajor') : t('idxMajor'), from: 0, to: 22 }];
      D.SUITS.forEach(function (s, k) { groups.push({ h: lang === 'cat' ? meowWord('suit' + s) : D.suitName(s, base()), from: 22 + k * 14, to: 36 + k * 14 }); });
      groups.forEach(function (g) {
        h += '<h3>' + esc(g.h) + '</h3><div class="ix-grid">';
        for (var ci = g.from; ci < g.to; ci++) h += ixBtn(ci);
        h += '</div>';
      });
    } else {
      // 猫種（または名前）→ その猫がいる札。並びは表示の言語の辞書順（数字は数の順）
      var map = {}, keys = [];
      for (var ci = 0; ci < 78; ci++) {
        var info = catInfoOf(ci); if (!info) continue;
        (idxMode === 'breed' ? breedsOf(info.breed) : catNamesOf(info.name)).forEach(function (k) {
          if (!map[k]) { map[k] = []; keys.push(k); }
          if (map[k].indexOf(ci) < 0) map[k].push(ci);
        });
      }
      var coll = new Intl.Collator(base() === 'zh' ? 'zh-Hans-u-co-pinyin' : base(), { numeric: true, sensitivity: 'base' });
      // 英語の画面の名前は「だいふく (Daifuku)」の形なので、括弧の中の読み方で並べる（2026-12-09）
      //   中国語の画面も「だいふく（Daifuku）」の形。読み方の無い中国語の名前（糯米など）も読み方（拼音）で並べ、ラテン文字の名前と混ぜて並べる
      var sk = function (k) {
        if (idxMode === 'breed' || base() === 'ja') return k;
        var n = k.replace(/\s*[（(][^）)]*[）)]$/, '');
        return (typeof CAT_NAME_READ !== 'undefined' && CAT_NAME_READ[n]) || k;
      };
      keys.sort(function (a, b) { return coll.compare(sk(a), sk(b)); });
      h += '<div class="ix-rows">' + keys.map(function (k) {
        return '<div class="ix-row"><span class="ix-key">' + esc(k) + '</span><span class="ix-cards">' + map[k].map(ixBtn).join('') + '</span></div>';
      }).join('') + '</div>';
    }
    $('cbIndex').innerHTML = h;
  }
  function showIndex(on) {
    $('cbIndex').hidden = !on;
    document.querySelector('#ovCard .cb-wrap').hidden = on;
    $('cbIdx').setAttribute('aria-pressed', on ? 'true' : 'false');
    $('cbIdx').classList.toggle('on', on);
    if (!on) return;
    buildIndex();
    var cur = $('cbIndex').querySelector('.ix.cur');
    var box = document.querySelector('#ovCard .card-box');
    if (!box) return;
    box.scrollTop = 0; // 窓の中だけを動かす（scrollIntoView はページ全体まで動かした）
    if (cur) box.scrollTop = cur.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2 + cur.offsetHeight / 2;
  }
  $('cbIdx').onclick = function () { showIndex($('cbIndex').hidden); S.play('pero', 0.35); };
  $('cbIndex').addEventListener('click', function (e) {
    var tab = e.target.closest('.ix-tab');
    if (tab) { idxMode = tab.getAttribute('data-mode'); showIndex(true); S.play('pero', 0.35); return; }
    var b = e.target.closest('.ix'); if (!b) return;
    openCard(+b.getAttribute('data-c')); S.play('pero', 0.35);
  });
  $('cbPrev').onclick = function () { stepCard(-1); };
  $('cbNext').onclick = function () { stepCard(1); };
  document.addEventListener('click', function (e) {
    if (!$('ovCard').hidden) return;
    var th = e.target.closest('.rthumb');
    if (th) { openCard(+th.getAttribute('data-c')); return; }
    var fl = e.target.closest('#three .flip.open');
    if (fl) { var k = [].indexOf.call(document.querySelectorAll('#three .flip'), fl); if (k >= 0 && picks[k] != null) openCard(deck[picks[k]].c); return; }
    var cell = e.target.closest('#spread .cell.open');
    if (cell) openCard(deck[+cell.getAttribute('data-i')].c);
  });
  $('cbClose').onclick = function () { $('ovCard').hidden = true; };
  $('ovCard').addEventListener('click', function (e) { if (e.target === this) this.hidden = true; });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { $('ovCard').hidden = true; $('ovCredits').hidden = true; }
    if (!$('ovCard').hidden) {
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); stepCard(-1); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); stepCard(1); }
    }
  });

  // クレジット（歯車の中のリンクから開く）
  $('linkCredits').onclick = function (e) {
    e.preventDefault(); $('settings').hidden = true;
    $('credVersion').textContent = (document.querySelector('.version-tag') || {}).textContent || '';
    $('ovCredits').hidden = false;
  };
  $('credClose').onclick = function () { $('ovCredits').hidden = true; };
  $('ovCredits').addEventListener('click', function (e) { if (e.target === this) this.hidden = true; });
  function askMusic() { reflectVol(); $('ovMusic').hidden = false; pauseAll(); }
  // 全自動モードは、起動したときの音の確認に答えてから動き出す（答える前に進むと、音が鳴らず流れを見逃すため）
  var autoPending = AUTO;
  function afterMusic() { if (autoPending) { autoPending = false; autoRun(); } }
  $('musicYes').onclick = function () { $('ovMusic').hidden = true; S.enable(true); reflectVol(); resumeAll(); afterMusic(); };
  $('musicNo').onclick = function () { $('ovMusic').hidden = true; S.enable(false); reflectVol(); resumeAll(); afterMusic(); };
  // 2026-12-15：全自動でも、ブラウザが触れる前の音を止めたとき（iPhone はいつも）は音の確認の窓を出す。押せば（窓のほかを触っても）鳴る。
  //   窓のほかを触って鳴り出したら窓を下げる（窓の中の音量のつまみを触っただけなら残す）
  if (AUTO) S.onBlocked(function () { askMusic(); }, function (e) {
    var box = document.querySelector('#ovMusic .music-box');
    if (!(box && e && e.target && box.contains(e.target))) { $('ovMusic').hidden = true; resumeAll(); afterMusic(); }
  });
  S.bindVisibility(function () { if (AUTO) S.resume(); else askMusic(); }); // 1時間以上ぶりの復帰も、全自動なら確かめずに鳴らす

  // 画面を消さない（2026-12-09 利用者の指示：スクリーンセーバーの抑止）。Screen Wake Lock で、このページが前に出ている間は画面を点けたままにする。
  //   画面が隠れると、ブラウザが自動で手放すので、戻ったらもう一度頼む。使えないブラウザでは何もしない
  var wakeLock = null;
  function keepScreenOn() {
    if (wakeLock || document.hidden || !('wakeLock' in navigator)) return;
    navigator.wakeLock.request('screen').then(function (l) {
      wakeLock = l; l.addEventListener('release', function () { wakeLock = null; });
    }).catch(function () {});
  }
  keepScreenOn();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) keepScreenOn(); });
  window.addEventListener('pointerdown', keepScreenOn, true); // 操作のあとでないと頼めないブラウザのため

  // 手元で試すとき、または URL に ?debug=1 を付けたときだけ：その日の記録を消して、もう一度引けるようにする
  //   （2026-12-09 利用者の指示。公開後も同じ日に引き直して確かめられるように。&debug=1 でもよい）
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || /[?&]debug=1(&|$)/.test(location.search)) {
    $('devReset').hidden = false;
    // 2026-12-15 利用者の指示：押したら記録を消すだけ。読み直しも占いの始め直しもしない（頭から見たいときは、利用者が自分で読み直す）
    $('devReset').onclick = function () {
      var b = this; drop('today');
      if (todayWaiting) { todayWaiting = false; start(); } // 選ぶ場面で待っている（済んだ日）なら、占うを押したとき新しく引けるように中身だけ用意し直す（画面は選ぶ場面のまま）
      flow('試験用の記録消しを押した（記録 ' + (localStorage.getItem('momoTarot.today') ? '残った' : '消えた') + '・画面はそのまま）');
      b.textContent = t('devResetDone'); setTimeout(function () { b.textContent = t('devReset'); }, 3000);
    };
  }

  // ───── 起動の演出（2026-12-07 利用者の指示）：黒い幕に猫デッキの札が上から10枚ほど落ちて、ばらばらに積もる。
  //   積もったら「猫のタロット占い」（各言語）を1秒出し、幕を消して通常の画面へ。押すと飛ばせる。動きを減らす設定なら出さない
  function playIntro(done) {
    var ov = $('intro'), finished = false;
    // 占い⇔遊ぶの行き来では、起動の演出を繰り返さない（2026-12-15）
    try { if (sessionStorage.getItem('momoTarot.skipIntro')) { sessionStorage.removeItem('momoTarot.skipIntro'); if (ov) ov.remove(); done(); return; } } catch (e) {}
    function finish() {
      if (finished) return; finished = true;
      ov.classList.add('out'); setTimeout(function () { ov.remove(); }, 450); done();
    }
    var cat = typeof DECKS !== 'undefined' && DECKS.cat;
    if (!ov || !cat) { if (ov) ov.remove(); done(); return; }
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; // 動きを減らす設定の人には、落とさずにその場で浮かび上がらせる
    ov.addEventListener('click', finish);
    $('introTitle').textContent = (I18N[base()] || I18N.ja).introTitle;
    var pool = cat.files.slice(), pick = [];
    while (pick.length < 10) pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    var imgs = pick.map(function (f) { var im = new Image(); im.src = 'cards/' + f; im.alt = ''; im.style.visibility = 'hidden'; $('introPile').appendChild(im); return im; });
    var started = false;
    function go() {
      if (started || finished) return; started = true;
      var vw0 = window.innerWidth, vh0 = window.innerHeight, spreadX = Math.min(vw0 * 0.22, 150), spreadY = Math.min(vh0 * 0.08, 60);
      imgs.forEach(function (im, i) {
        var x = (Math.random() * 2 - 1) * spreadX, y = (Math.random() * 2 - 1) * spreadY - vh0 * 0.04, r = (Math.random() * 2 - 1) * 28, r0 = r + (Math.random() * 2 - 1) * 90;
        im.style.visibility = 'visible';
        var anim = calm ? im.animate([
          { transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + r + 'deg)', opacity: 0 },
          { transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + r + 'deg)', opacity: 1 }
        ], { duration: 450, delay: i * 90, easing: 'ease-out', fill: 'both' }) : im.animate([
          { transform: 'translate(' + x + 'px,' + (-vh0 * 0.75) + 'px) rotate(' + r0 + 'deg)', opacity: 1 },
          { transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + r + 'deg)', offset: 0.85 },
          { transform: 'translate(' + x + 'px,' + (y - 6) + 'px) rotate(' + (r * 0.98) + 'deg)', offset: 0.93 },
          { transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + r + 'deg)' }
        ], { duration: 720, delay: i * 110, easing: 'cubic-bezier(.45,0,.75,1)', fill: 'both' });
        if (i === imgs.length - 1) anim.onfinish = function () {
          if (finished) return; // 押して飛ばしたあと（幕はもう無い）
          setTimeout(function () { if (finished) return; $('introTitle').classList.add('on'); setTimeout(finish, 1000 + 350); }, 150);
        };
      });
    }
    var loaded = 0;
    imgs.forEach(function (im) { var ok = function () { if (++loaded === imgs.length) go(); }; if (im.complete) ok(); else { im.onload = ok; im.onerror = ok; } });
    setTimeout(go, 1500); // 遅い回線でも待たせすぎない
  }

  // ───── 始める
  applyArt(); applyLang();
  // 札遊び：「遊ぶ」を押したら、アドレスを変えずにその場で遊ぶ画面へ切り替える（2026-12-15 利用者の決まり：アドレスの ? 以下は開発用で、利用者に見せない）。
  //   部品は切り替えるときに初めて読み込む（占いだけの人に余計な読み込みをさせない）。?play は無くした（利用者の指示。? で残すのは debug=1 だけ）
  var playing = false;
  function loadPlay(done) {
    var link = document.createElement('link'); link.rel = 'stylesheet'; link.href = 'tarot-play.css'; document.head.appendChild(link);
    var parts = ['tarot-play-rules.js', 'tarot-play-ai.js', 'tarot-play-marks.js', 'tarot-play-ui.js'];
    (function next(i) {
      if (i >= parts.length) { done(); return; }
      var sc = document.createElement('script'); sc.src = parts[i]; sc.onload = function () { next(i + 1); }; document.body.appendChild(sc);
    })(0);
  }
  function startPlay() {
    TarotPlayUI.start({ deckReady: true, t: t, lang: function () { return lang; }, base: base, meow: meowText, cardName: name, art: function () { return IDX_ART; }, setArt: setArt, sound: S,
      back: function () { // 占いへ：アドレスはそのまま読み直す
        try { sessionStorage.setItem('momoTarot.skipIntro', '1'); } catch (e) {}
        location.reload();
      } });
  }
  function enterPlay() {
    if (playing) return; playing = true;
    gen++; document.body.classList.remove('autoplay'); document.documentElement.classList.remove('mode-choosing');
    if (shufSnd) try { shufSnd.stop(); } catch (e) {} // 混ぜている途中の音を止める
    flow('遊ぶへ切り替えた');
    loadPlay(startPlay);
  }
  [].forEach.call(document.querySelectorAll('.play-go'), function (b) { b.addEventListener('click', enterPlay); });
  rec = load('today', null);
  flow('開いた（記録 ' + (rec ? rec.date + '・' + (rec.picks ? rec.picks.length : 0) + '枚・' + (rec.done ? '済み' : '途中') : 'なし') + '・全自動 ' + (AUTO ? 'オン' : 'オフ') + '）');
  // 起動（2026-12-15 利用者の指示）：演出のあと、全自動でなければいつも「占う／遊ぶ」を選ぶ場面から。済んだ日も同じ（占うで今日の結果）。全自動は自動で占う（済んだ日は結果）
  var hasToday = rec && rec.date === dayKey() && rec.picks && rec.picks.length === 3;
  if (hasToday && !AUTO) { todayWaiting = true; only(['st1']); $('modeStep').hidden = false; $('deckStep').hidden = $('shuffleStep').hidden = true; document.documentElement.classList.add('mode-choosing'); }
  else if (hasToday) showToday(); else { drop('today'); start(); if (AUTO) { $('modeStep').hidden = $('deckStep').hidden = true; $('shuffleStep').hidden = false; document.documentElement.classList.remove('mode-choosing'); } } // 全自動はデッキを選ぶ場面を出さない（前回のデッキで引く）
  // 演出が終わってから、音を鳴らしてよいか聞く。全自動モードは聞かずに、覚えている音の設定のまま鳴らして引き始める（2026-12-09 利用者の指示）
  // 全自動：音を鳴らせたら引き始める。ブラウザが音を止めていたら（iPhone など）音の確認の窓を出し、答えるまで進めない（2026-12-15）
  playIntro(function () { if (AUTO) { reflectVol(); S.resume(function (ok) { if (ok) afterMusic(); }); } else askMusic(); });
  window.__tarot = { sound: S, rec: function () { return rec; } }; // 確認用
})();
