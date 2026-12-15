/* MOMO Cartomancy — BGM と効果音（仕様書 §12.4「音」。花札の Web Audio の作りに合わせる）
   window.TarotSound = { get(kind), set(kind, v), muted(kind), mute(kind, m), enable(play), isOn(), play(name, gain),
                         bindVisibility(onLongResume) }
   - BGM は共通素材 assets/bgm/game-cartomancy/ の曲から無作為。曲名は目録 assets/bgm/manifest.json が持つ（ここに書かない）
   - 1曲終わったら別の曲（同じ曲は続けない）
   - 隠れたら BGM を止め、戻っても次に触れるまで鳴らさない。1時間以上ぶりなら、もう一度尋ねる */
(function () {
  'use strict';
  var ASSETS = '../../assets/';
  var POOL = 'game-cartomancy'; // デッキで変える：ノーマル＝game-cartomancy／猫＝game-cartomancy-cat（2026-12-06 利用者の決定。2026-12-07 に置き場の名前を改めた）
  // 効果音は花札と同じ使い分け（2026-12-06 利用者の指示「花札をチェック」）
  //   混ぜる＝deal（押している間だけ繰り返す）／札が動く＝しゅっ（合成）／札を置く＝pa／重ねる・切る・回す＝bishi／めくる＝pero
  var SFX = { deal: 'se/se-deal.mp3', bishi: 'se/se-bishi.mp3', pa: 'se/se-pa.mp3', pero: 'se/se-pero.mp3' };
  var KEY = 'momoTarot.audio';
  var st = { bgm: 60, sfx: 80, bgmMute: false, sfxMute: false }; // 初めの音量（2026-12-09 v0.02 で 40・60 から上げた。2乗の効き方で全体が花札より約11dB小さかったため。利用者 Q22＝B）
  try { var o = JSON.parse(localStorage.getItem(KEY)); if (o) for (var k in st) if (k in o) st[k] = o[k]; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  // 音の出来事の記録（2026-12-09：スクリーンセーバーから戻ったら音が鳴らなかった件を調べるため）。
  //   端末に最新80件を残す（いつも）。URL に ?debug=1 を付けたときだけ、画面の左下に「音DBG」を出して見られる
  var LOGKEY = 'momoTarot.audioLog', logs = [];
  try { logs = JSON.parse(localStorage.getItem(LOGKEY)) || []; } catch (e) {}
  function log(m) {
    logs.push([Date.now(), m]); if (logs.length > 80) logs = logs.slice(-80);
    try { localStorage.setItem(LOGKEY, JSON.stringify(logs)); } catch (e) {}
    if (dbgList) dbgRender();
  }
  var lastSkip = 0;
  function logSkip(m) { var n = Date.now(); if (n - lastSkip > 5000) { lastSkip = n; log(m); } } // 効果音が鳴らなかった理由（5秒に1回まで）

  var ctx = null, bgmGain = null, sfxGain = null, on = false;
  // 2026-12-15：全自動で、ブラウザが触れる前の音を止めたとき（iPhone はいつも）に知らせる先。tarot.js が全自動のときだけ決める
  //   show()＝音の確認の窓を出す、hide(e)＝触れて鳴り出したので窓を下げる
  var blocked = { show: null, hide: null };
  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC();
    log('音の土台を作った（' + ctx.state + '）');
    ctx.onstatechange = function () { log('音の土台：' + this.state); };
    bgmGain = ctx.createGain(); sfxGain = ctx.createGain();
    bgmGain.connect(ctx.destination); sfxGain.connect(ctx.destination);
    apply();
    return ctx;
  }
  function apply() { // 耳の感じに合わせて2乗
    if (bgmGain) bgmGain.gain.value = st.bgmMute ? 0 : Math.pow(st.bgm / 100, 2);
    if (sfxGain) sfxGain.gain.value = st.sfxMute ? 0 : Math.pow(st.sfx / 100, 2);
  }
  function resumeCtx() {
    ensure();
    if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') { // suspended のほか、Safari の interrupted も起こし直す
      var from = ctx.state, c = ctx;
      // 音の出口が外れていると resume() が返ってこないことがあるので、1.5 秒で見切る
      return Promise.race([c.resume(), new Promise(function (ok) { setTimeout(ok, 1500); })])
        .then(function () { log('起こし直し：' + from + '→' + c.state); })
        .catch(function (e) { log('起こし直しに失敗：' + from + '（' + (e && e.name || e) + '）'); });
    }
    return Promise.resolve();
  }
  function suspendCtx() { if (ctx && ctx.state === 'running') ctx.suspend().catch(function () {}); }

  // 画面が戻ったときの立て直し（2026-12-09：スクリーンセーバーのあと、何を触っても音が戻らなかった件の対策）
  //   画面が消えている間に音の出口（モニターのスピーカーなど）がいったん外れると、音の土台が止まったまま戻らないことがある。
  //   起こし直したあと、0.3 秒で音の土台の時計が進まない・running にならないなら、土台を捨てて作り直す（読んだ曲・効果音は使い回せる）。
  //   そのあと、触れるのを待たずに BGM を鳴らし直す（ブラウザが止めていれば、次に触れたときにもう一度これを行う）
  function rebuild(why) {
    log('音の土台を作り直す（' + why + '）');
    stopBgm();
    var old = ctx; ctx = null; bgmGain = sfxGain = null;
    if (old) { try { old.onstatechange = null; old.close(); } catch (e) {} }
    ensure();
  }
  var waking = null;
  function wake(why) {
    if (!on) return Promise.resolve();
    if (waking) return waking;
    log('音を立て直す（' + why + '）');
    waking = resumeCtx().then(function () {
      if (!ctx) return;
      var t0 = ctx.currentTime;
      return new Promise(function (ok) { setTimeout(ok, 300); }).then(function () {
        if (ctx.state !== 'running' || !(ctx.currentTime > t0)) { rebuild(ctx.state !== 'running' ? '土台が ' + ctx.state : '時計が止まっている'); return resumeCtx(); }
      });
    }).then(function () {
      waking = null;
      if (ctx && ctx.state === 'running') { if (!cur && !st.bgmMute && !document.hidden) nextBgm(); }
      else log('まだ鳴らせない（土台が ' + (ctx ? ctx.state : 'なし') + '）→ 触れたときにもう一度');
    }, function () { waking = null; });
    return waking;
  }

  // 読み込み（一度読んだものは持っておく）
  var bufs = {}, loading = {};
  function load(url) {
    if (bufs[url]) return Promise.resolve(bufs[url]);
    if (loading[url]) return loading[url];
    if (!ensure()) return Promise.resolve(null);
    var p = fetch(url).then(function (r) { return r.ok ? r.arrayBuffer() : null; })
      .then(function (b) { return b ? new Promise(function (ok, ng) { ctx.decodeAudioData(b, ok, ng); }) : null; })
      .then(function (buf) { if (buf) bufs[url] = buf; return buf; })
      .catch(function () { return null; })
      .then(function (buf) { delete loading[url]; return buf; });
    loading[url] = p; return p;
  }

  // BGM
  var manifest = null, list = [], cur = null, last = -1, gen = 0;
  function tracks() {
    var got = manifest ? Promise.resolve(manifest) : fetch(ASSETS + 'bgm/manifest.json').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) { manifest = m; return m; }).catch(function () { return null; });
    return got.then(function (m) {
      list = (m && m[POOL] || []).map(function (f) { return ASSETS + 'bgm/' + POOL + '/' + f; });
      if (!list.length) console.warn('[audio] BGM の目録に "' + POOL + '" がありません (assets/bgm/manifest.json)');
      return list;
    });
  }
  function setPool(p) { // 曲の組を替える。鳴っていれば、新しい組の曲に替える
    if (p === POOL) return;
    POOL = p; last = -1;
    if (on) { stopBgm(); nextBgm(); }
  }
  function stopBgm() { gen++; if (cur) { try { cur.onended = null; cur.stop(); } catch (e) {} cur = null; } }
  function nextBgm() {
    if (!on || st.bgmMute || document.hidden) { log('BGM を始めない（' + (!on ? '音の許可なし' : st.bgmMute ? 'ミュート' : '画面が隠れている') + '）'); return; }
    var my = ++gen;
    resumeCtx().then(tracks).then(function (urls) {
      if (my !== gen || !urls.length) return;
      var i; do { i = Math.floor(Math.random() * urls.length); } while (urls.length > 1 && i === last);
      last = i;
      return load(urls[i]).then(function (buf) {
        if (my !== gen) return;
        if (!buf || document.hidden || ctx.state !== 'running') { log('BGM を始められない（' + (!buf ? '曲を読めない' : document.hidden ? '画面が隠れている' : '音の土台が ' + ctx.state) + '）'); return; }
        if (cur) { try { cur.onended = null; cur.stop(); } catch (e) {} }
        var s = ctx.createBufferSource(); s.buffer = buf; s.connect(bgmGain);
        s.onended = function () { if (cur === s) { cur = null; nextBgm(); } };
        s.start(); cur = s;
        log('BGM 開始：' + urls[i].split('/').pop());
      });
    });
  }

  // しゅっ：札が動く音（花札の合成音と同じ作り。雑音を帯域で絞り、高い方へ滑らせる）
  function shu(gain) {
    var t = ctx.currentTime + 0.01, n = Math.floor(ctx.sampleRate * 0.08), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    var s = ctx.createBufferSource(); s.buffer = b;
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(700, t); bp.frequency.exponentialRampToValueAtTime(3200, t + 0.06);
    var g = ctx.createGain(), pk = 0.5 * (gain == null ? 1 : gain);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + 0.02); g.gain.linearRampToValueAtTime(0.0001, t + 0.067);
    s.connect(bp); bp.connect(g); g.connect(sfxGain); s.start(t); s.stop(t + 0.08);
  }
  // バラバラ：札が次々に返る小刻みな音（合成。2026-12-07）。短い「ぱちっ」を 18〜30ms おきに5つ。高さを少しずつ散らす
  function bara(gain) {
    var t0 = ctx.currentTime + 0.01, pk = 0.42 * (gain == null ? 1 : gain);
    for (var k = 0; k < 5; k++) {
      var t = t0 + k * (0.018 + Math.random() * 0.012), n = Math.floor(ctx.sampleRate * 0.022), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
      var s = ctx.createBufferSource(); s.buffer = b;
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2; bp.frequency.value = 1800 + Math.random() * 1600;
      var g = ctx.createGain(); g.gain.value = pk * (0.7 + Math.random() * 0.3);
      s.connect(bp); bp.connect(g); g.connect(sfxGain); s.start(t); s.stop(t + 0.03);
    }
  }
  // 効果音を鳴らす。返す値の stop() で、その場で（短く絞って）止められる。opt.loop で繰り返す
  //   動きに合わせる音は、動きが終わったら stop() する（音が動きより後まで続かないように）
  function play(name, gain, opt) {
    opt = opt || {};
    var h = { stopped: false, src: null, g: null, stop: function () {
      h.stopped = true;
      if (h.src && ctx) { var t = ctx.currentTime; try { h.g.gain.setTargetAtTime(0, t, 0.03); h.src.stop(t + 0.15); } catch (e) {} }
    } };
    if (!on || st.sfxMute || !ensure()) return h;
    if (ctx.state !== 'running') logSkip('効果音が鳴らない（音の土台が ' + ctx.state + '）');
    if (name === 'shu') { if (ctx.state === 'running') shu(gain); return h; }
    if (name === 'bara') { if (ctx.state === 'running') bara(gain); return h; }
    if (!SFX[name]) return h;
    load(ASSETS + SFX[name]).then(function (buf) {
      if (!buf || ctx.state !== 'running' || h.stopped) return;
      var s = ctx.createBufferSource(), g = ctx.createGain();
      g.gain.value = gain == null ? 1 : gain;
      s.buffer = buf; s.loop = !!opt.loop; s.connect(g); g.connect(sfxGain); s.start();
      h.src = s; h.g = g;
    });
    return h;
  }

  function bindVisibility(onLong) {
    var LONG = 60 * 60 * 1000, hiddenAt = 0, armed = false;
    function arm() {
      if (!on || armed) return; armed = true;
      var EV = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']; // 2026-12-15：指で触れたときにも効くように（全自動の resume と同じ）
      var h = function (e) {
        log('戻ってから触れた（' + e.type + '）→ 音を再開');
        wake('触れた').then(function () {
          if (!ctx || ctx.state !== 'running') return; // まだ鳴らせなければ次に触れたときにもう一度
          armed = false; EV.forEach(function (n) { window.removeEventListener(n, h); });
          if (blocked.hide) blocked.hide(e);
        });
      };
      EV.forEach(function (n) { window.addEventListener(n, h); });
      if (blocked.show && (!ctx || ctx.state !== 'running')) blocked.show(); // 全自動：画面が戻っても鳴らせなかった（iPhone のロックのあとなど）
      log('触れるのを待つ');
    }
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); log('画面が隠れた（BGM を止めた）'); stopBgm(); suspendCtx(); }
      else {
        log('画面が見えた（' + (hiddenAt ? Math.round((Date.now() - hiddenAt) / 1000) + '秒ぶり' : '―') + '・音の許可 ' + (on ? 'あり' : 'なし') + '）');
        if (!on) return;
        if (hiddenAt && Date.now() - hiddenAt >= LONG) { on = false; stopBgm(); log('1時間以上ぶりなので、もう一度尋ねる'); onLong(); }
        else wake('画面が戻った').then(function () { if (!cur && on && !st.bgmMute) arm(); }); // 触れずに鳴らす。鳴らせなかったときだけ触れるのを待つ
      }
    });
    window.addEventListener('pagehide', function () { log('ページを離れた（pagehide）'); stopBgm(); suspendCtx(); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) { log('ページに戻った（pageshow）'); stopBgm(); arm(); } });
    // 画面が隠れたと知らされないまま（スクリーンセーバーなど）音が止まることもあるので、窓が前に来たとき・音の出口が変わったときも確かめる
    window.addEventListener('focus', function () {
      log('窓が前に来た（focus・画面 ' + document.visibilityState + '・音の土台 ' + (ctx ? ctx.state : 'なし') + '）');
      if (on && !document.hidden && (!ctx || ctx.state !== 'running' || (!cur && !st.bgmMute))) wake('窓が前に来た');
    });
    window.addEventListener('blur', function () { log('窓が後ろに回った（blur）'); });
    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', function () {
      log('音の出口が変わった（devicechange）');
      if (on && !document.hidden) setTimeout(function () { wake('音の出口が変わった'); }, 500);
    });
  }

  // ?debug=1 のときだけ：左下の「音DBG」。今の状態（音の土台・時計が進んでいるか・許可・ミュート・BGM）と記録を見られる。記録は写して Claude に渡せる
  var dbgList = null, dbgHead = null;
  function fmt(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2); }
  function dbgText() { return logs.map(function (x) { return fmt(x[0]) + ' ' + x[1]; }).reverse().join('\n'); }
  function dbgRender() { if (dbgList) dbgList.textContent = dbgText(); }
  var lastT = -1;
  function dbgState() {
    if (!dbgHead) return;
    var t = ctx ? ctx.currentTime : -1, moving = ctx && lastT >= 0 ? (t > lastT ? '進む' : '止まっている') : '―'; lastT = t;
    dbgHead.textContent = '音の土台 ' + (ctx ? ctx.state : 'なし') + '・時計 ' + moving + '・許可 ' + (on ? 'あり' : 'なし') + '・BGM ' + (st.bgmMute ? 'ミュート' : st.bgm + '%') + (cur ? ' 再生中' : ' 止まっている') + '・効果音 ' + (st.sfxMute ? 'ミュート' : st.sfx + '%') + '・画面 ' + document.visibilityState;
  }
  if (/[?&]debug=1(&|$)/.test(location.search)) {
    var mk = function () {
      var box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9999;max-width:min(92vw,520px);font:12px/1.45 monospace;color:#eee;background:rgba(20,20,20,.92);border:1px solid #c2410c;border-radius:6px;padding:6px 8px';
      var btn = document.createElement('button'); btn.textContent = '音DBG ▴開く'; btn.style.cssText = 'font:inherit;color:#fff;background:#c2410c;border:0;border-radius:4px;padding:2px 8px;cursor:pointer';
      var body = document.createElement('div'); body.hidden = true;
      dbgHead = document.createElement('div'); dbgHead.style.cssText = 'margin:6px 0;color:#fdba74';
      var copy = document.createElement('button'); copy.textContent = '記録を写す'; copy.style.cssText = btn.style.cssText;
      // 2026-12-15：「記録を消す」だけだと今日の占いの記録を消すボタンと取り違えた（利用者）。この窓の記録だけを消すと分かる名前にし、
      //   今日の占いを消すボタン（ページの下の「試験用：今日の記録を消す」と同じ働き）もここに置く
      var clr = document.createElement('button'); clr.textContent = 'この窓の記録を消す'; clr.style.cssText = btn.style.cssText + ';margin-left:6px;background:#555';
      var today = document.createElement('button'); today.textContent = '今日の占いを消す'; today.style.cssText = btn.style.cssText + ';margin-left:6px;background:#7c2d12';
      today.onclick = function () { var d = document.getElementById('devReset'); if (d) { d.click(); window.scrollTo(0, 0); } };
      dbgList = document.createElement('pre'); dbgList.style.cssText = 'margin:6px 0 0;max-height:40vh;overflow:auto;white-space:pre-wrap';
      btn.onclick = function () { body.hidden = !body.hidden; btn.textContent = body.hidden ? '音DBG ▴開く' : '音DBG ▾閉じる'; dbgRender(); dbgState(); };
      copy.onclick = function () { var s = dbgHead.textContent + '\n' + dbgText(); (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(function () { copy.textContent = '写した'; }, function () { copy.textContent = '写せなかった'; }); setTimeout(function () { copy.textContent = '記録を写す'; }, 1500); };
      clr.onclick = function () { logs = []; try { localStorage.removeItem(LOGKEY); } catch (e) {} dbgRender(); };
      body.appendChild(dbgHead); body.appendChild(copy); body.appendChild(clr); if (document.getElementById('devReset')) body.appendChild(today); body.appendChild(dbgList);
      box.appendChild(btn); box.appendChild(body); document.body.appendChild(box);
      setInterval(dbgState, 1000); dbgRender();
    };
    if (document.body) mk(); else document.addEventListener('DOMContentLoaded', mk);
  }
  log('ページを開いた');

  window.TarotSound = {
    get: function (kind) { return st[kind]; },
    set: function (kind, v) { st[kind] = Math.max(0, Math.min(100, v | 0)); save(); apply(); },
    muted: function (kind) { return st[kind + 'Mute']; },
    mute: function (kind, m) {
      st[kind + 'Mute'] = !!m; save(); apply();
      if (kind === 'bgm') { if (m) stopBgm(); else if (on && !cur) nextBgm(); }
    },
    // 「再生する」＝ミュートを外して鳴らす／「再生しない」＝ミュートにする（あとで歯車から外せば鳴る）
    enable: function (playIt) {
      on = true; st.bgmMute = st.sfxMute = !playIt; save(); apply(); log('音の確認：' + (playIt ? '再生する' : '再生しない'));
      resumeCtx(); stopBgm(); if (playIt) nextBgm();
      Object.keys(SFX).forEach(function (n) { load(ASSETS + SFX[n]); });
    },
    // 全自動モード（2026-12-09）：確かめずに、覚えている音量・ミュートのまま鳴らす。
    //   ブラウザが操作の前の再生を止めていれば（AudioContext が suspended のまま）、最初に触れたときに鳴り出す
    resume: function (cb) { // cb(鳴らせたか)：全自動は、鳴らせたときだけすぐ引き始める（止められたら確認の窓に答えてから）
      on = true; apply();
      Object.keys(SFX).forEach(function (n) { load(ASSETS + SFX[n]); });
      resumeCtx().then(function () {
        if (ctx && ctx.state === 'running') { log('全自動：触れずに鳴らせた'); if (!cur) nextBgm(); if (cb) cb(true); return; }
        if (cb) cb(false);
        log('全自動：ブラウザが触れる前の音を止めている（土台が ' + (ctx ? ctx.state : 'なし') + '）→ 触れたときに鳴らす');
        if (blocked.show) blocked.show();
        // 2026-12-15：ブラウザが「操作」と数える出来事は端末で違う（指では pointerdown でなく pointerup・touchend・click）。
        //   鳴り出すまで外さずに待つ（前は最初の pointerdown で外していたので、指で触れても鳴らないことがあった）
        var EV = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
        var done = false; // 1回触れると pointerdown・pointerup・click が続けて来るので、鳴らすのは1度だけ
        var h = function (e) {
          resumeCtx().then(function () {
            if (done || !ctx || ctx.state !== 'running') return;
            done = true;
            EV.forEach(function (n) { window.removeEventListener(n, h, true); });
            log('全自動：触れて鳴らせた（' + e.type + '）');
            if (blocked.hide) blocked.hide(e);
            if (on && !cur && !st.bgmMute) nextBgm();
          });
        };
        EV.forEach(function (n) { window.addEventListener(n, h, true); });
      });
    },
    isOn: function () { return on; },
    onBlocked: function (show, hide) { blocked.show = show; blocked.hide = hide; },
    setPool: setPool,
    nowPlaying: function () { return cur ? (list && list[last]) : null; }, // 確認用
    wake: wake, rebuild: rebuild, // 確認用（作り直しと立て直しを手で試す）
    play: play,
    log: log, // 占いの流れも同じ記録に書く（2026-12-15：試験用の記録消しが効かない件の手がかり）
    bindVisibility: bindVisibility
  };
})();
