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

  var ctx = null, bgmGain = null, sfxGain = null, on = false;
  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC();
    bgmGain = ctx.createGain(); sfxGain = ctx.createGain();
    bgmGain.connect(ctx.destination); sfxGain.connect(ctx.destination);
    apply();
    return ctx;
  }
  function apply() { // 耳の感じに合わせて2乗
    if (bgmGain) bgmGain.gain.value = st.bgmMute ? 0 : Math.pow(st.bgm / 100, 2);
    if (sfxGain) sfxGain.gain.value = st.sfxMute ? 0 : Math.pow(st.sfx / 100, 2);
  }
  function resumeCtx() { ensure(); if (ctx && ctx.state === 'suspended') return ctx.resume().catch(function () {}); return Promise.resolve(); }
  function suspendCtx() { if (ctx && ctx.state === 'running') ctx.suspend().catch(function () {}); }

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
    if (!on || st.bgmMute || document.hidden) return;
    var my = ++gen;
    resumeCtx().then(tracks).then(function (urls) {
      if (my !== gen || !urls.length) return;
      var i; do { i = Math.floor(Math.random() * urls.length); } while (urls.length > 1 && i === last);
      last = i;
      return load(urls[i]).then(function (buf) {
        if (my !== gen || !buf || document.hidden || ctx.state !== 'running') return;
        if (cur) { try { cur.onended = null; cur.stop(); } catch (e) {} }
        var s = ctx.createBufferSource(); s.buffer = buf; s.connect(bgmGain);
        s.onended = function () { if (cur === s) { cur = null; nextBgm(); } };
        s.start(); cur = s;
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
      var h = function () {
        armed = false; window.removeEventListener('pointerdown', h); window.removeEventListener('keydown', h);
        if (on) { resumeCtx(); if (!cur) nextBgm(); }
      };
      window.addEventListener('pointerdown', h); window.addEventListener('keydown', h);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); stopBgm(); suspendCtx(); }
      else if (on) {
        if (hiddenAt && Date.now() - hiddenAt >= LONG) { on = false; stopBgm(); onLong(); }
        else { resumeCtx(); arm(); }
      }
    });
    window.addEventListener('pagehide', function () { stopBgm(); suspendCtx(); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) { stopBgm(); arm(); } });
  }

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
      on = true; st.bgmMute = st.sfxMute = !playIt; save(); apply();
      resumeCtx(); stopBgm(); if (playIt) nextBgm();
      Object.keys(SFX).forEach(function (n) { load(ASSETS + SFX[n]); });
    },
    // 全自動モード（2026-12-09）：確かめずに、覚えている音量・ミュートのまま鳴らす。
    //   ブラウザが操作の前の再生を止めていれば（AudioContext が suspended のまま）、最初に触れたときに鳴り出す
    resume: function () {
      on = true; apply();
      Object.keys(SFX).forEach(function (n) { load(ASSETS + SFX[n]); });
      resumeCtx().then(function () {
        if (ctx && ctx.state === 'running') { if (!cur) nextBgm(); return; }
        var h = function () {
          window.removeEventListener('pointerdown', h, true); window.removeEventListener('keydown', h, true);
          resumeCtx().then(function () { if (on && !cur) nextBgm(); });
        };
        window.addEventListener('pointerdown', h, true); window.addEventListener('keydown', h, true);
      });
    },
    isOn: function () { return on; },
    setPool: setPool,
    nowPlaying: function () { return cur ? (list && list[last]) : null; }, // 確認用
    play: play,
    bindVisibility: bindVisibility
  };
})();
