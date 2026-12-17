// MOMO Player — 歌詞（.lrc の探し方・読み方・表示・時間合わせ）
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== V9: LRC パーサー =====
// v12.05 段2: 歌詞ファイル（.lrc）と曲を対応付けるキー。曲のパスにも .lrc のパスにも使う（ここ以外で作らない）。
// 返す値: [名前のキー, 番号のキー(先頭が数字でなければ null)]
//   名前のキー = 「フォルダ/拡張子と先頭の番号を除いた小文字の名前」、番号のキー = 「フォルダ/__num__番号」
function lrcKeysForPath(path) {
  const parts = (path || '').split('/');
  const name = parts[parts.length-1] || '';
  const folder = parts.slice(0,-1).join('/');
  const base = name.replace(/\.[^.]+$/,'').replace(/^\d+[\s._-]*/,'').toLowerCase();
  const m = name.match(/^(\d+)/);
  return [folder + '/' + base, m ? folder + '/__num__' + m[1] : null];
}
// キーの表（lrcCache など）から、曲のパスに対応する歌詞を引く。無ければ null
function lookupLrc(map, path) {
  const [byName, byNum] = lrcKeysForPath(path);
  return map[byName] || (byNum && map[byNum]) || null;
}
// .lrc のパスと中身を、キーの表に登録する
function putLrc(map, lrcPath, bytes) {
  lrcKeysForPath(lrcPath).forEach(k => { if (k) map[k] = bytes; });
}
// v12.05 段2: 歌詞の本文が手元に無いとき（起動し直した直後など）、曲のフォルダの .lrc を読む（読む許可だけ）
async function readLrcFromFolder(track) {
  const rootEntry = findRootEntry(track);
  if (!rootEntry || !rootEntry.directoryHandle) return null;
  try {
    let perm = await rootEntry.directoryHandle.queryPermission({ mode: 'read' });
    if (perm !== 'granted') perm = await rootEntry.directoryHandle.requestPermission({ mode: 'read' });
    if (perm !== 'granted') return null;
    const parts = (track.path || '').split('/').filter(p => p.length > 0);
    let dir = rootEntry.directoryHandle;
    for (let i = 0; i < parts.length - 1; i++) dir = await dir.getDirectoryHandle(parts[i]);
    const folder = parts.slice(0,-1).join('/');
    const found = {};
    for await (const [name, h] of dir.entries()) {
      if (h.kind !== 'file' || !/\.lrc$/i.test(name)) continue;
      const bytes = new Uint8Array(await (await h.getFile()).arrayBuffer());
      putLrc(found, folder ? folder + '/' + name : name, bytes);
    }
    Object.assign(state.lrcCache, found);
    return lookupLrc(found, track.path);
  } catch(e) {
    return null;
  }
}
// V9e: LRCをバイト列から文字コード自動判定してデコードする
function decodeLRC(rawBytes) {
  // BOMチェック
  if (rawBytes[0]===0xEF && rawBytes[1]===0xBB && rawBytes[2]===0xBF) {
    return new TextDecoder('utf-8').decode(rawBytes.slice(3));
  }
  if (rawBytes[0]===0xFF && rawBytes[1]===0xFE) {
    return new TextDecoder('utf-16le').decode(rawBytes.slice(2));
  }
  if (rawBytes[0]===0xFE && rawBytes[1]===0xFF) {
    return new TextDecoder('utf-16be').decode(rawBytes.slice(2));
  }
  const mode = state.currentEncoding || 'auto';
  if (mode === 'sjis') {
    try { const s=new TextDecoder('shift_jis').decode(rawBytes); if(s&&!s.includes('\uFFFD')) return s; } catch(e) {}
  } else if (mode === 'big5') {
    // v12.05: Big5 を選んだら Big5 で読む（以前は「自動」と同じ読み方になっていた）
    try { return new TextDecoder('big5').decode(rawBytes); } catch(e) {}
  } else if (mode === 'unicode') {
    try { return new TextDecoder('utf-8',{fatal:true}).decode(rawBytes); } catch(e) {}
    try { return new TextDecoder('utf-8').decode(rawBytes); } catch(e) {}
  } else {
    // auto: UTF-8厳密 → SJIS → latin1
    try {
      const u=new TextDecoder('utf-8',{fatal:true}).decode(rawBytes);
      if(u && !/^[\x00-\x7F]*$/.test(u)) return u;
    } catch(e) {}
    if (looksLikeShiftJis(rawBytes)) {
      try { const s=new TextDecoder('shift_jis').decode(rawBytes); if(s&&!s.includes('\uFFFD')) return s; } catch(e) {}
    }
  }
  return new TextDecoder('utf-8').decode(rawBytes);
}

function parseLRC(textOrBytes) {
  if (!textOrBytes) return null;
  // バイト配列が渡された場合はデコードする
  let text = textOrBytes;
  if (textOrBytes instanceof Uint8Array || textOrBytes instanceof ArrayBuffer) {
    const bytes = textOrBytes instanceof ArrayBuffer ? new Uint8Array(textOrBytes) : textOrBytes;
    text = decodeLRC(bytes);
  }
  const lines = text.split(/\r?\n/);
  // タイムスタンプ正規表現: [分:秒.xx] (ドット区切り) または [分:秒:cc] (コロン区切りセンチ秒) 両形式に対応
  const timeReg = /\[(\d{1,3}):(\d{2})(?:[.:](\d+))?\]/g;
  const synced = [];
  const plain = [];
  lines.forEach(line => {
    const l = line.trim();
    if (!l) return;
    // メタタグ行を除外（[ti:...] [ar:...] 等）
    if (/^\[(ti|ar|al|by|offset|length|re|ve|au):/i.test(l)) return;
    const times = [];
    let m;
    timeReg.lastIndex = 0;
    while ((m = timeReg.exec(l)) !== null) {
      const sub = m[3] || '0';
      // サブ秒: 2桁以下はセンチ秒(1/100)、3桁以上はミリ秒(1/1000)
      const subSec = sub.length <= 2 ? parseInt(sub) / 100 : parseInt(sub) / 1000;
      times.push(parseInt(m[1]) * 60 + parseInt(m[2]) + subSec);
    }
    // タイムスタンプを除いた歌詞テキスト（ドット区切り・コロン区切り両形式を除去）
    const lyricText = l.replace(/\[\d{1,3}:\d{2}(?:[.:]\d+)?\]/g, '').trim();
    if (times.length > 0) {
      // タイムスタンプあり → synced（歌詞テキストが空でもタイミング行として登録）
      times.forEach(t => synced.push({ time: t, text: lyricText }));
    } else if (lyricText) {
      // タイムスタンプなし・テキストあり → plain候補
      plain.push(lyricText);
    }
  });
  synced.sort((a, b) => a.time - b.time);
  if (synced.length > 0) return { lines: synced, isTimeSynced: true };
  if (plain.length > 0) return { lines: plain.map(t => ({ time: -1, text: t })), isTimeSynced: false };
  return null;
}

// V9: 歌詞表示の初期化（曲切替時）
async function initLyricsForTrack(track) {
  stopLyricsTimer();
  state.currentLyrics = null;
  state.currentTrackHasLyrics = false;  // v9m: 歌詞有無フラグ
  // v11.02: BUG-G LRC取得ロジック整理: 1. lrcFileMap優先, 2. lrcCacheフォールバック
  // なければlrcCacheから探す（cacheKeyでなくパスベース）
  let lrcText = state.lrcFileMap[track.cacheKey] || lookupLrc(state.lrcCache, track.path);
  // v12.05 段2: 歌詞ありの印があるのに本文が手元に無い（起動し直した直後など）→ フォルダの .lrc をその場で読む
  if (!lrcText && track.hasLyrics) {
    lrcText = await readLrcFromFolder(track);
    // 読んでいる間に曲が替わっていたら、この曲の歌詞は出さない
    const cur = state.playlist[state.currentIndex];
    if (!cur || cur.cacheKey !== track.cacheKey) return;
    if (lrcText && lrcText.length === 0) lrcText = null;  // 空の .lrc は歌詞なし
    if (lrcText) state.lrcFileMap[track.cacheKey] = lrcText;
  }
  if (!lrcText) {
    // v11.02: BUG-G hasLyrics=trueなのにLRC取得不能な場合はトースト通知
    if (track.hasLyrics) {
      showToast(t('lrcMissing'));
    }
    // v10e: lyricsOnがtrueなら「歌詞がありません」表示（自動でスペクトラムに移行しない）
    if (state.lyricsOn) {
      showNoLyricsMessage();
    } else {
      showViz();
    }
    updateLyricsToggleBtn();
    return;
  }
  const parsed = parseLRC(lrcText);
  if (!parsed) {
    // v11.02: BUG-G parseLRCがnullでhasLyrics=trueの場合は整合性を修正
    if (track.hasLyrics) {
      track.hasLyrics = false;
      const src = state.allFiles.find(f => f.cacheKey === track.cacheKey);
      if (src) src.hasLyrics = false;
      if (db) {
        try {
          const tx = db.transaction(DB_STORE, 'readwrite');
          const req = tx.objectStore(DB_STORE).get(track.cacheKey);
          req.onsuccess = e => { const rec=e.target.result; if(rec){rec.hasLyrics=false;tx.objectStore(DB_STORE).put(rec);} };
        } catch(e) {}
      }
      delete state.lrcFileMap[track.cacheKey];
    }
    // v10e: 歌詞モードなら「歌詞がありません」表示
    if (state.lyricsOn) { showNoLyricsMessage(); } else { showViz(); }
    updateLyricsToggleBtn(); return;
  }
  state.currentLyrics = parsed;
  state.currentTrackHasLyrics = true;  // v9m: 歌詞あり
  if (state.lyricsOn) {
    showLyricsDisplay(parsed);
  } else {
    showViz();
  }
  // v9m: 切り替えボタン更新
  updateLyricsToggleBtn();
}

function showViz() {
  document.getElementById('lyrics-display').style.display = 'none';
  document.getElementById('viz').style.display = 'block';
  document.getElementById('lyrics-controls').style.display = 'none';
  // v9m: 切り替えボタンの表示を更新
  updateLyricsToggleBtn();
}

function showLyricsDisplay(parsed) {
  const ld = document.getElementById('lyrics-display');
  const viz = document.getElementById('viz');
  viz.style.display = 'none';
  ld.style.display = 'flex';
  ld.innerHTML = '';
  document.getElementById('lyrics-controls').style.display = 'flex';
  if (parsed.isTimeSynced) {
    // 同期歌詞: 1行表示
    const lineEl = document.createElement('div');
    lineEl.id = 'lyrics-line';
    lineEl.textContent = '';
    ld.appendChild(lineEl);
    startLyricsTimer();
  } else {
    // 非同期歌詞: スクロール可能な複数行表示
    const scroller = document.createElement('div');
    scroller.id = 'lyrics-manual-scroll';
    parsed.lines.forEach(l => {
      const p = document.createElement('div');
      p.className = 'lyrics-manual-line';
      p.textContent = l.text;
      scroller.appendChild(p);
    });
    ld.appendChild(scroller);
    // タイミング調整スライダーは非同期歌詞では非表示
    document.getElementById('lyrics-offset-slider').parentElement.style.display = 'none';
  }
  // v9m: 切り替えボタンの表示を更新
  updateLyricsToggleBtn();
}

function startLyricsTimer() {
  stopLyricsTimer();
  function tick() {
    const parsed = state.currentLyrics;
    if (!parsed || !parsed.isTimeSynced) return;
    const lineEl = document.getElementById('lyrics-line');
    if (!lineEl) return;
    const t = audio.currentTime + state.lyricsOffset;
    let current = '';
    for (let i = 0; i < parsed.lines.length; i++) {
      if (parsed.lines[i].time <= t) current = parsed.lines[i].text;
      else break;
    }
    if (lineEl.textContent !== current) lineEl.textContent = current;
    // フォントサイズ自動調整
    const w = lineEl.parentElement ? lineEl.parentElement.offsetWidth : 300;
    const len = current.length || 1;
    const fs = Math.min(28, Math.max(14, Math.floor(w / len * 1.5)));
    lineEl.style.fontSize = fs + 'px';
    state.lyricsTimer = requestAnimationFrame(tick);
  }
  state.lyricsTimer = requestAnimationFrame(tick);
}

function stopLyricsTimer() {
  if (state.lyricsTimer) { cancelAnimationFrame(state.lyricsTimer); state.lyricsTimer = null; }
}

// v9m: 歌詞/スペクトラム切り替えボタンの状態更新
// v9p: updateLyricsToggleBtn - lyricsOnベースのラベル
function updateLyricsToggleBtn() {
  const btn = document.getElementById('lyrics-toggle-btn');
  if (!btn) return;
  if (state.lyricsOn) {
    // 歌詞表示モード（歌詞あり・なし問わずラベルは同じ）
    btn.textContent = t('lyricsToggleToSpectrum');
    btn.classList.add('lyrics-active');
  } else {
    // v10e: スペクトラム表示モードは歌詞の有無にかかわらず常に「歌詞」ボタン表示
    btn.textContent = t('lyricsToggleToLyrics');
    btn.classList.remove('lyrics-active');
  }
}

// v10e: showNoLyricsMessage - 歌詞モードで歌詞がない場合の表示（タイマーで自動移行しない）
function showNoLyricsMessage() {
  const ld = document.getElementById('lyrics-display');
  ld.innerHTML = `<div class="lyrics-empty-msg">${t('noLyricsMsg')}</div>`;
  ld.style.display = 'block';
  document.getElementById('viz').style.display = 'none';
}

// v9p: lyrics-toggle-btn クリックハンドラ（一本化・新仕様）
document.getElementById('lyrics-toggle-btn').addEventListener('click', () => {
  if (state.lyricsOn) {
    // 歌詞表示モード → スペクトラム表示モードに切替
    state.lyricsOn = false;
    showViz();
  } else {
    // スペクトラム表示モード → 歌詞表示モードに切替
    state.lyricsOn = true;
    if (state.currentTrackHasLyrics && state.currentLyrics) {
      showLyricsDisplay(state.currentLyrics);
    } else {
      // v10e: 歌詞なし → 「歌詞がありません」表示（自動でスペクトラムに移行しない）
      showNoLyricsMessage();
    }
  }
  updateLyricsToggleBtn();
});

// V9: 歌詞オフセットスライダー
document.getElementById('lyrics-offset-slider').addEventListener('input', e => {
  state.lyricsOffset = parseFloat(e.target.value);
  document.getElementById('lyrics-offset-val').textContent = state.lyricsOffset.toFixed(1) + 's';
});

// v11: 文字コード切替ハンドラ（<select onchange> から呼ばれる）
function onEncChange(enc) {
  state.currentEncoding = enc;
  const encSel = document.getElementById('enc-select');
  if (encSel) encSel.value = enc;
  // 再生中トラックのタグを再表示（元のハンドラの処理をそのまま移植）
  const track = state.playlist[state.currentIndex];
  if (!track) return;
  clearExtraTags();
  if (track.format === 'mp3' && track.file) {
    (async () => {
      try {
        const buf = await readMP3TagBuffer(track.file);
        const tag = parseID3(buf);
        if (tag.title)  document.getElementById('meta-title').textContent  = stripNull(tag.title)  || track.title  || '—';
        if (tag.artist) document.getElementById('meta-artist').textContent = stripNull(tag.artist) || track.artist || '—';
        document.getElementById('meta-album').textContent = (tag.album ? stripNull(tag.album) : null) || '—';
      } catch(e) {}
      loadExtraTags(track);
    })();
  }
  // v12.05: 表示中の歌詞も、選んだ文字コードで読み直す（以前はタグだけ読み直していた）
  if (track.hasLyrics) initLyricsForTrack(track);
}
