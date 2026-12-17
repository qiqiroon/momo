// MOMO Player — 再生の始め方（playTrackAt）と、曲の中身への参照（URL）の用意
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== PLAYBACK =====
// v11.04: BlobURLが有効かどうかをXMLHttpRequestで確認し、無効（revoke済み）ならtrack.urlをリセットして再解決する
// （Blob URLはfetch HEAD非対応のためXHRによるGET range=0-0で代替確認）
async function ensureValidUrl(track) {
  if (!track.url) return await resolveTrackUrl(track);
  // BlobURLの有効性確認（revokeされているとエラーになる）
  if (track.url.startsWith('blob:')) {
    const valid = await new Promise(resolve => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', track.url, true);
      xhr.setRequestHeader('Range', 'bytes=0-0');
      xhr.onload = () => resolve(true);
      xhr.onerror = () => resolve(false);
      xhr.onabort = () => resolve(false);
      xhr.send();
    });
    if (!valid) {
      // 無効なURLをリセットして再解決
      track.url = null;
      return await resolveTrackUrl(track);
    }
    return track.url;
  }
  // Blob以外のURLはそのまま返す
  return track.url;
}

// v12.05 段3: 曲を切り替えて鳴らす唯一の入口。audio.src はここ以外で書き換えない
//   （再生の入口が4か所に分かれ、直すたびに別の入口が漏れていた。旧 loadTrack と各所の audio.src 直書きを統合）
//   idx      … 再生リストの何番目か
//   autoplay … true なら鳴らす。false なら曲を読み込むだけ（停止中の ⏮⏭）
//   戻り値   … 鳴らし始めた（autoplay=false なら読み込めた）とき true
//   ・URL は ensureValidUrl() で取る（期限切れの Blob URL は取り直す）
//   ・読み込めなかったときは前の曲の音を外し、前の曲が鳴り続けないようにする
//   ・読み込み中に別の曲が選ばれたら、古いほうは何もしない（_playSeq で見分ける）
//   ・曲名・アート・歌詞の表示は updateNowPlaying()（歌詞の初期化もその中）
let _playSeq = 0;
async function playTrackAt(idx, { autoplay = true } = {}) {
  if (idx < 0 || idx >= state.playlist.length) return false;
  const seq = ++_playSeq;
  state.currentIndex = idx;
  const track = state.playlist[idx];
  initAudio();
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  audio.pause();
  state.isPlaying = autoplay;
  updatePlayBtn();
  updateNowPlaying();
  updatePlaylistHighlight();
  if (autoplay) highlightPlaying(); else clearPlayingHighlight();
  let url = null;
  try {
    url = await ensureValidUrl(track);
  } catch(e) {
    addErrorLog(tf('errUrlResolve', {path: track.path, msg: e.message||e}));
  }
  if (seq !== _playSeq) return false;
  if (!url) {
    addErrorLog(tf('errNoUrl', {path: track.path}));
    // v12.05: フォルダを読む手段が無い（Chrome / Edge 以外で起動し直したなど）ときは、追加し直す案内を出す
    const rootEntry = findRootEntry(track);
    if (!rootEntry || !rootEntry.directoryHandle) showToast(t('reAddFolder'), 6000);
    audio.removeAttribute('src');
    audio.load();
    state.isPlaying = false;
    updatePlayBtn();
    clearPlayingHighlight();
    return false;
  }
  track.url = url;
  audio.src = url;
  if (!autoplay) return true;
  try {
    await audio.play();
    return seq === _playSeq;
  } catch(e) {
    if (seq !== _playSeq || (e && e.name === 'AbortError')) return false;
    addErrorLog(tf('errPlayback', {path: track.path, msg: e.message||e}));
    state.isPlaying = false;
    updatePlayBtn();
    clearPlayingHighlight();
    return false;
  }
}

// v12.05 段2: 曲が属する登録フォルダを探す（resolveTrackUrl から切り出し）
function findRootEntry(track) {
  // rootFolderフィールドで直接照合（最優先）
  let rootEntry = state.rootFolders.find(f => f.folderPath === track.rootFolder);
  // なければpathの先頭セグメントで照合
  if (!rootEntry) {
    const firstSeg = track.path.split('/')[0];
    rootEntry = state.rootFolders.find(f => f.folderPath === firstSeg || f.displayName === firstSeg);
  }
  // まだなければhandleがあるものを使う
  if (!rootEntry) {
    rootEntry = state.rootFolders.find(f => f.directoryHandle);
  }
  return rootEntry || null;
}

// v8: directoryHandleからファイルURLを解決
async function resolveTrackUrl(track) {
  if (track.url) return track.url;
  if (!track.path) return null;
  const rootEntry = findRootEntry(track);
  if (!rootEntry || !rootEntry.directoryHandle) return null;
  try {
    const perm = await rootEntry.directoryHandle.requestPermission({ mode: 'read' });
    if (perm !== 'granted') return null;
    // path は "sub/file.mp3" 形式（ルートフォルダ名なし）なのでそのまま辿る
    const parts = track.path.split('/').filter(p => p.length > 0);
    if (parts.length === 0) return null;
    let handle = rootEntry.directoryHandle;
    for (let i = 0; i < parts.length - 1; i++) {
      handle = await handle.getDirectoryHandle(parts[i]);
    }
    const fileHandle = await handle.getFileHandle(parts[parts.length - 1]);
    const file = await fileHandle.getFile();
    // v11.03: 生成したBlobURLをtrack.urlにキャッシュして再利用・重複生成を防止
    const blobUrl = URL.createObjectURL(file);
    track.url = blobUrl;
    track.file = file;
    return blobUrl;
  } catch(e) {
    addErrorLog(tf('errFileResolve', {path: track.path, msg: e.message||e}));
    return null;
  }
}
