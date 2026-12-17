// MOMO Player — フォルダの取り込み・更新・削除、ライブラリ管理パネル、トースト、曲の長さの後読み
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== FOLDER METADATA UNIFICATION =====
function unifyFolderMeta(files) {
  const byFolder = {};
  files.forEach(f => { if (!byFolder[f.folderPath]) byFolder[f.folderPath]=[]; byFolder[f.folderPath].push(f); });

  Object.values(byFolder).forEach(group => {
    const folderName = (() => { const p=group[0].folderPath.split('/'); return p[p.length-1]||group[0].folderPath; })();
    const albumCounts = {};
    group.forEach(f => { if (f.album) albumCounts[f.album]=(albumCounts[f.album]||0)+1; });
    const repAlbum = Object.keys(albumCounts).length>0
      ? Object.entries(albumCounts).sort((a,b)=>b[1]-a[1])[0][0]
      : null;
    const taggedFile = group.find(f => f.fromTag && f.artist);
    const repArtist      = taggedFile ? taggedFile.artist      : null;
    const repAlbumArtist = taggedFile ? taggedFile.albumArtist : null;
    const repArtData     = taggedFile ? taggedFile.artData     : null;

    group.forEach(f => {
      if (repAlbum) { f.album = repAlbum; } else { f.album = folderName; }
      if (!f.fromTag) {
        if (repArtist)      f.artist      = repArtist;
        if (repAlbumArtist) f.albumArtist = repAlbumArtist;
        if (!f.artBlob && repArtData) {
          try { f.artData = repArtData; f.artBlob = URL.createObjectURL(new Blob([repArtData])); } catch(e) {}
        }
      }
    });
  });
}

// ===== FOLDER TREE =====
function buildFolderTree(entries) {
  const root = { name:'', children:{}, files:[] };
  entries.forEach(({path}) => {
    const parts = path.split('/');
    let node = root;
    for (let i=0; i<parts.length-1; i++) {
      const part=parts[i];
      if (!node.children[part]) node.children[part]={name:part,children:{},files:[],path:parts.slice(0,i+1).join('/')};
      node=node.children[part];
    }
    node.files.push(path);
  });
  return root;
}
function countFiles(node) { let c=node.files.length; Object.values(node.children).forEach(ch=>c+=countFiles(ch)); return c; }

// ===== v8: トースト通知 =====
function showToast(message, duration = 2000) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}

// ===== v8: バナー・選択件数更新 =====
function updateBannerText() {
  // v10: バナーはleft-lib-manage-bar内のrestore-banner-textのみ
  const textEl = document.getElementById('restore-banner-text');
  if (!textEl) return;
  if (!state.rootFolders || state.rootFolders.length === 0) {
    textEl.textContent = '';
    document.getElementById('initial-screen').style.display = 'flex';
    return;
  }
  document.getElementById('initial-screen').style.display = 'none';
  const first = state.rootFolders[0].displayName;
  if (state.rootFolders.length === 1) {
    if (currentLang === 'en') textEl.textContent = `📁 ${t('restoredFrom')}${first}`;
    else if (currentLang === 'zh') textEl.textContent = `📁 ${t('restoredFrom')}${first}${t('restoredSuffix')}`;
    else textEl.textContent = `📁 ${first} ${t('restoredFrom')}`;
  } else {
    const n = state.rootFolders.length - 1;
    if (currentLang === 'en') textEl.textContent = `📁 ${t('restoredFrom')}${first} ${t('restoredFromMulti')}${n} more`;
    else if (currentLang === 'zh') textEl.textContent = `📁 ${t('restoredFrom')}${first}${t('restoredFromMulti')}${n}${t('restoredSuffix')}`;
    else textEl.textContent = `📁 ${first} ${t('restoredFromMulti')}${n}${t('restoredSuffix')}`;
  }
}
function updateSelectionCounts() {
  const leftCount = document.getElementById('left-selection-count');
  const centerCount = document.getElementById('center-selection-count');
  const nf = state.selectedFolders.size;
  const ni = state.selectedItems.artists.size + state.selectedItems.albums.size + state.selectedItems.tracks.size;
  if (nf > 0) {
    leftCount.style.display = 'block';
    leftCount.textContent = t('selectedFolders').replace('N', nf);
  } else {
    leftCount.style.display = 'none';
  }
  if (ni > 0) {
    centerCount.style.display = 'block';
    centerCount.textContent = t('selectedItems').replace('N', ni);
  } else {
    centerCount.style.display = 'none';
  }
}

// ===== v8: ライブラリ管理パネル =====
function openLibraryPanel() {
  renderLmpFolderList();
  document.getElementById('library-manage-panel-inner').style.display = 'block';
  document.getElementById('left-header').style.display = 'none'; // v10d
}
function closeLibraryPanel() {
  document.getElementById('library-manage-panel-inner').style.display = 'none';
  document.getElementById('left-header').style.display = ''; // v10d
}
function renderLmpFolderList() {
  const list = document.getElementById('lmp-folder-list');
  list.innerHTML = '';
  state.rootFolders.forEach(folder => {
    const item = document.createElement('div');
    item.className = 'lmp-folder-item';
    const nameEl = document.createElement('span');
    nameEl.className = 'lmp-folder-name';
    nameEl.textContent = folder.folderPath || folder.displayName;
    item.appendChild(nameEl);
    const delBtn = document.createElement('button');
    delBtn.className = 'lmp-delete-btn';
    delBtn.textContent = t('deleteFolder');
    delBtn.addEventListener('click', () => onDeleteFolder(folder.folderPath));
    item.appendChild(delBtn);
    list.appendChild(item);
  });
}
document.getElementById('library-manage-btn').addEventListener('click', openLibraryPanel);
document.getElementById('lmp-close-btn').addEventListener('click', closeLibraryPanel);
document.getElementById('initial-add-btn').addEventListener('click', onAddFolder);
document.getElementById('lmp-add-btn').addEventListener('click', () => { closeLibraryPanel(); onAddFolder(); });
document.getElementById('lmp-update-btn').addEventListener('click', onUpdateLibrary);
// v9k: 差分更新ボタン
const lmpDiffBtn = document.getElementById('lmp-diff-btn');
if (!hasFSA) {
  lmpDiffBtn.disabled = true;
  lmpDiffBtn.title = t('diffUnsupported');
}
lmpDiffBtn.addEventListener('click', () => { closeLibraryPanel(); onDiffUpdate(); });

// v9p: 歌詞スキャンボタン
document.getElementById('lmp-lyrics-scan-btn').addEventListener('click', async () => {
  closeLibraryPanel();
  if (!hasFSA || state.rootFolders.length === 0) return;
  showToast(t('lyricsScanning'));
  // 全フォルダから .lrc を収集し直す
  const newLrcTextMap = {};
  for (const folder of state.rootFolders) {
    if (!folder.directoryHandle) continue;
    const lrcHandles = {};
    await collectFilesFromHandle(folder.directoryHandle, '', {n:0}, lrcHandles);
    // lrcHandlesはpath->FileSystemFileHandle
    for (const [lrcPath, lrcHandle] of Object.entries(lrcHandles)) {
      try {
        const file = await lrcHandle.getFile();
        const rawBytes = new Uint8Array(await file.arrayBuffer());
        // v9p2 BUG修正: folderPath付きフルキーとルートフォルダ名なしキーの両方で登録
        putLrc(newLrcTextMap, lrcPath, rawBytes);
      } catch(e) {}
    }
  }
  // state.lrcCacheに反映（既存キャッシュとマージ）
  Object.assign(state.lrcCache, newLrcTextMap);
  // state.allFiles を走査して hasLyrics を再判定
  let changed = 0;
  for (const track of state.allFiles) {
    if (!track.cacheKey) continue;
    const lrcText = lookupLrc(state.lrcCache, track.path)
                 || state.lrcFileMap[track.cacheKey]
                 || null;
    // v11b: 空ファイル判定
    const isEmpty = lrcText instanceof Uint8Array
      ? lrcText.length === 0
      : (typeof lrcText === 'string' ? lrcText.trim().length === 0 : !lrcText);
    const hasLyrics = !!lrcText && !isEmpty;
    const lyricsDisabled = !!lrcText && isEmpty;
    // lrcFileMapも更新
    if (lrcText && !isEmpty) {
      state.lrcFileMap[track.cacheKey] = lrcText;
    } else {
      delete state.lrcFileMap[track.cacheKey];
    }
    if (track.hasLyrics !== hasLyrics || track.lyricsDisabled !== lyricsDisabled) {
      track.hasLyrics = hasLyrics;
      track.lyricsDisabled = lyricsDisabled;
      if (db) {
        try {
          const tx = db.transaction(DB_STORE, 'readwrite');
          const req = tx.objectStore(DB_STORE).get(track.cacheKey);
          req.onsuccess = e => { const rec=e.target.result; if(rec){rec.hasLyrics=hasLyrics;rec.lyricsDisabled=lyricsDisabled;tx.objectStore(DB_STORE).put(rec);} };
        } catch(e) {}
      }
      changed++;
    }
  }
  rebuildLibrary();
  // 現在再生中のトラックが影響を受けた場合は再初期化
  if (state.currentIndex >= 0 && state.currentIndex < state.playlist.length) {
    initLyricsForTrack(state.playlist[state.currentIndex]);
  }
  showToast(tf('lyricsScanDone', {n: changed}));
});
document.getElementById('lmp-reset-btn').addEventListener('click', async () => {
  const msg = t('dbResetConfirm');
  if (!confirm(msg)) return;
  closeLibraryPanel();
  // localStorageクリア
  try { localStorage.removeItem('momoRootFolders'); } catch(e) {}
  // IndexedDB削除して再オープン
  if (db) { db.close(); db = null; }
  await new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = resolve;
    req.onerror = reject;
    req.onblocked = resolve;
  });
  // state初期化
  state.allFiles = [];
  state.rootFolders = [];
  state.selectedFolders = new Set();
  state.playlist = [];
  state.currentIndex = -1;
  state.isPlaying = false;
  updatePlayBtn();
  // DB再オープン
  try { db = await openDB(); } catch(e) { db = null; }
  // 初期画面に戻す
  document.getElementById('folder-tree').innerHTML = '';
  document.getElementById('library-list').innerHTML = '<div id="library-empty">' + t('noFolder') + '</div>';
  document.getElementById('initial-screen').style.display = 'flex';
  // v10: ライブラリ管理ボタンは常時表示（left-lib-manage-bar内）
  document.getElementById('restore-banner-text').textContent = '';
  document.getElementById('playlist-count').textContent = t('playlistCount').replace('N','0');
  document.getElementById('playlist-panel').innerHTML = '';
  const _ls3 = document.getElementById('load-status');
  if (_ls3) _ls3.textContent = '';
  showToast(t('dbResetDone'));
});

async function onAddFolder() {
  if (!hasFSA) { setTimeout(() => folderInput.click(), 50); return; }
  try {
    const handle = await window.showDirectoryPicker({ mode: 'read' });
    const folderPath = handle.name;
    const displayName = handle.name;
    if (state.rootFolders.some(f => f.folderPath === folderPath)) {
      showToast(t('folderAlreadyRegistered'));
      return;
    }
    const wasEmpty = state.allFiles.length === 0;  // v12.05 段3: 空のライブラリへの追加か
    state.rootFolders.push({ folderPath, displayName, directoryHandle: handle, registeredAt: Date.now(), lastUpdatedAt: Date.now() });
    await saveRootFolders(state.rootFolders);
    updateBannerText();
    closeLibraryPanel(); // v9p4: フォルダ追加開始時にパネルを閉じる
    loadStatus.textContent = tf('importing', {name: displayName});
    const scanned = await scanAndSaveFolder(handle, folderPath);
    await reloadLibrary();
    mergeScannedUrls(scanned);  // url/fileをマージ
    startDurationBgLoad(); // v10f: フォルダ追加後にdurationバックグラウンド取得を起動
    loadStatus.textContent = '';
    if (wasEmpty) selectAllAndPlay();
  } catch(e) {
    if (e.name !== 'AbortError') {
      loadStatus.textContent = tf('errStatus', {msg: e.message||e});
      addErrorLog(tf('errFolderAdd', {msg: e.message||e}));
      setTimeout(() => { loadStatus.textContent = ''; }, 5000);
    } else {
      loadStatus.textContent = '';
    }
  }
}
async function onDeleteFolder(folderPath) {
  state.rootFolders = state.rootFolders.filter(f => f.folderPath !== folderPath);
  await saveRootFolders(state.rootFolders);
  // DBからそのrootFolder由来のtracksを削除
  if (db) {
    const all = await loadLibrary();
    const toKeep = all.filter(r => r.rootFolder !== folderPath);
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(DB_STORE, 'readwrite');
        const store = tx.objectStore(DB_STORE);
        store.clear();
        toKeep.forEach(r => store.put(r));
        tx.oncomplete = resolve;
        tx.onerror    = resolve;
      } catch(e) { resolve(); }
    });
  }
  // v9n BUG-A修正: 削除フォルダのLRCセッションキャッシュをクリア
  // （残留した古い歌詞が別フォルダのファイルに誤表示されるのを防ぐ）
  state.lrcFileMap = {};
  state.lrcCache   = {};
  renderLmpFolderList();
  await reloadLibrary();
}
async function onUpdateLibrary() {
  closeLibraryPanel();
  const allScanned = [];
  for (const folder of state.rootFolders) {
    if (folder.directoryHandle) {
      loadStatus.textContent = tf('updating', {name: folder.displayName});
      const scanned = await scanAndSaveFolder(folder.directoryHandle, folder.folderPath);
      allScanned.push(...scanned);
      folder.lastUpdatedAt = Date.now();
    }
  }
  await saveRootFolders(state.rootFolders);
  await reloadLibrary();
  mergeScannedUrls(allScanned);  // url/fileをマージ
  startDurationBgLoad(); // v10f: ライブラリ更新後にdurationバックグラウンド取得を起動
  loadStatus.textContent = '';
}

// v9k: 差分更新（前回取込以降に変更されたファイルのみ再読み込み）
async function onDiffUpdate() {
  if (!hasFSA) return;
  const allScanned = [];
  for (const folder of state.rootFolders) {
    if (!folder.directoryHandle) continue;
    loadStatus.textContent = tf('diffChecking', {name: folder.displayName});
    // FSAで現在のファイル一覧を取得
    let entries;
    try {
      const countRef = { n: 0 };
      const lrcHandles = {};
      entries = await collectFilesFromHandle(folder.directoryHandle, '', countRef, lrcHandles);
    } catch(e) {
      addErrorLog(tf('errDiffScan', {path: folder.folderPath, msg: e.message||e}));
      continue;
    }
    // DBの全cacheKeyを取得
    const dbKeys = new Set();
    const dbKeyMap = {}; // cacheKey → true
    try {
      const allRecords = await new Promise((res, rej) => {
        const tx = db.transaction('tracks', 'readonly');
        const req = tx.objectStore('tracks').getAll();
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      });
      for (const rec of allRecords) {
        if (rec.rootFolder === folder.folderPath && rec.cacheKey) {
          dbKeys.add(rec.cacheKey);
          dbKeyMap[rec.cacheKey] = true;
        }
      }
    } catch(e) {}

    // FSA側のcacheKeyセットを構築
    const fsaKeys = new Set();
    const newEntries = [];
    for (const entry of entries) {
      if (/\.lrc$/i.test(entry.name)) continue;
      try {
        const file = await entry.handle.getFile();
        const cacheKey = entry.path + '|' + file.size + '|' + file.lastModified;
        fsaKeys.add(cacheKey);
        if (!dbKeyMap[cacheKey]) newEntries.push({ entry, file, cacheKey }); // 新規または変更
      } catch(e) {}
    }

    // 削除されたファイル（DBにあってFSAにない）をDB削除
    const deletedKeys = [...dbKeys].filter(k => !fsaKeys.has(k));
    if (deletedKeys.length > 0) {
      try {
        const tx = db.transaction('tracks', 'readwrite');
        const store = tx.objectStore('tracks');
        const allRecs = await new Promise((res, rej) => {
          const req = store.getAll(); req.onsuccess=()=>res(req.result); req.onerror=()=>rej(req.error);
        });
        for (const rec of allRecs) {
          if (rec.rootFolder === folder.folderPath && rec.cacheKey && !fsaKeys.has(rec.cacheKey)) {
            store.delete(rec.cacheKey);
          }
        }
        await new Promise((res, rej) => { tx.oncomplete=res; tx.onerror=()=>rej(tx.error); });
      } catch(e) {}
    }

    // 新規・変更ファイルを読み込みDBに保存
    let processed = 0;
    for (const { entry, file, cacheKey } of newEntries) {
      loadStatus.textContent = tf('diffUpdating', {name: folder.displayName, i: ++processed, n: newEntries.length});
      try {
        const meta = await readFileMeta(file, entry.path);
        if (meta) {
          meta.rootFolder = folder.folderPath;
          meta.cacheKey = cacheKey;
          await saveToCache(meta);
          allScanned.push({ ...meta, file, url: URL.createObjectURL(file) });
        }
      } catch(e) {}
    }
    folder.lastUpdatedAt = Date.now();
  }
  await saveRootFolders(state.rootFolders);
  await reloadLibrary();
  mergeScannedUrls(allScanned);
  startDurationBgLoad(); // v10f: 差分更新後にdurationバックグラウンド取得を起動
  const total = allScanned.length;
  loadStatus.textContent = total > 0 ? tf('diffDone', {n: total}) : t('diffNoChange');
  setTimeout(() => { loadStatus.textContent = ''; }, 3000);
}

// v8: フォルダ走査してDBに保存。url付きresultsを返す（V9: LRC収集・新形式対応）
// v12.05 段4: 取り込みの中心部（Chrome 系の経路と、それ以外のブラウザの経路で共通）
//   以前は同じ処理が2つの経路に丸ごと2回書かれ、片方にだけ直しが入っていた（例：取り込んだ曲の URL を戻す処理）。
//   取り込みを直すときはここだけを直す。経路ごとの違いは「ファイルの集め方」だけにする。
//   entries    … 音楽ファイル [{ path, getFile: async () => File }]（path はルートフォルダ名を除いた相対パス）
//   lrcEntries … 歌詞ファイル [{ path, getFile: async () => File }]
//   戻り値     … 読み込んだ曲の meta の配列（url・file 付き。呼び出し側で mergeScannedUrls に渡す）
async function ingestEntries(entries, lrcEntries, rootFolderPath) {
  // V9: LRCファイルをメモリに読み込んでキャッシュ（フォルダパス+ベース名でインデックス）
  const lrcTextMap = {};
  for (const lrc of lrcEntries) {
    try {
      const text = new Uint8Array(await (await lrc.getFile()).arrayBuffer());
      putLrc(lrcTextMap, lrc.path, text);
    } catch(e) {}
  }
  // state.lrcCache にマージ（session中保持）
  Object.assign(state.lrcCache, lrcTextMap);

  const results = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    try {
      const file = await entry.getFile();
      const meta = await readFileMeta(file, entry.path);
      if (meta) {
        meta.rootFolder = rootFolderPath;
        // V9: LRC対応付け（ファイル名完全一致 or 先頭番号一致）
        const lrcRaw = lookupLrc(lrcTextMap, entry.path);
        if (lrcRaw !== null) {
          // v11b: 空ファイル（0バイト）= 歌詞なしの印
          if (lrcRaw.length === 0) {
            meta.hasLyrics = false;
            meta.lyricsDisabled = true;
            delete state.lrcFileMap[meta.cacheKey];
            if (meta.fromCache) saveToCache(meta);
          } else {
            meta.hasLyrics = true;
            meta.lyricsDisabled = false;
            state.lrcFileMap[meta.cacheKey] = lrcRaw; // sessionキャッシュ
            if (meta.fromCache) saveToCache(meta);
          }
        } else if (meta.fromCache && meta.hasLyrics) {
          // v9n BUG-B修正: LRCが消えた場合もDBのhasLyricsをfalseに更新
          meta.hasLyrics = false;
          meta.lyricsDisabled = false;
          delete state.lrcFileMap[meta.cacheKey];
          saveToCache(meta);
        }
        results.push(meta);
      }
    } catch(e) {
      addErrorLog(tf('errFileGet', {path: entry.path, msg: e.message||e}));
    }
    if ((i+1) % 100 === 0 || i === entries.length - 1) {
      loadStatus.textContent = tf('readingTags', {i: i+1, n: entries.length});
      await new Promise(r => setTimeout(r, 0));
    }
  }
  unifyFolderMeta(results);
  const newFiles = results.filter(f => !f.fromCache);
  if (db && newFiles.length > 0) {
    const BATCH = 20;
    for (let i = 0; i < newFiles.length; i += BATCH) {
      await Promise.allSettled(newFiles.slice(i, i+BATCH).map(saveToCache));
      await new Promise(r => setTimeout(r, 0));
    }
  }
  // バックグラウンドでduration取得
  const needDuration = results.filter(f => f.duration === 0);
  if (needDuration.length > 0) {
    (async() => {
      const BATCH = 20;
      for (let i = 0; i < needDuration.length; i += BATCH) {
        await Promise.allSettled(needDuration.slice(i, i+BATCH).map(loadDurationBg));
        await new Promise(r => setTimeout(r, 0));
      }
    })();
  }
  return results;
}

// Chrome 系の経路：登録フォルダ（directoryHandle）から集めて ingestEntries に渡す
async function scanAndSaveFolder(dirHandle, rootFolderPath) {
  const countRef = { n: 0 };
  const lrcHandles = {}; // V9: lrcパス → handle
  let entries;
  try {
    entries = await collectFilesFromHandle(dirHandle, '', countRef, lrcHandles);
  } catch(e) {
    addErrorLog(tf('errFolderScan', {path: rootFolderPath, msg: e.message||e}));
    return [];
  }
  return ingestEntries(
    entries.map(e => ({ path: e.path, getFile: () => e.handle.getFile() })),
    Object.entries(lrcHandles).map(([path, h]) => ({ path, getFile: () => h.getFile() })),
    rootFolderPath
  );
}

// v8: scanAndSaveFolderのurl/fileをstate.allFilesにマージ（reloadLibrary後に呼ぶ）
function mergeScannedUrls(scanned) {
  if (!scanned || scanned.length === 0) return;
  const urlMap = new Map();
  scanned.forEach(s => { if (s.cacheKey && s.url) urlMap.set(s.cacheKey, { url: s.url, file: s.file || null }); });
  state.allFiles.forEach(f => {
    if (!f.url && f.cacheKey && urlMap.has(f.cacheKey)) {
      const src = urlMap.get(f.cacheKey);
      f.url = src.url;
      f.file = src.file;
    }
  });
}

// v8: DBから全件読み込んでライブラリ再構築
async function reloadLibrary() {
  const allRecords = await loadLibrary();
  state.allFiles = allRecords.map(r => ({
    file: null,
    url: null,
    format: r.format || 'mp3',
    path: r.path || '',
    folderPath: r.folderPath || '',
    cacheKey: r.cacheKey,
    title: r.title,
    artist: r.artist,
    albumArtist: r.albumArtist,
    album: r.album,
    track: r.track,
    duration: r.duration || 0,
    artBlob: null,
    artData: null,
    fromTag: r.fromTag,
    fromCache: true,
    rootFolder: r.rootFolder || '',
    canPlay: r.canPlay !== undefined ? r.canPlay : true,
    hasLyrics: r.hasLyrics || false,
    lyricsDisabled: r.lyricsDisabled || false,
  }));
  // rootFolderName: 登録フォルダが1件なら名前、複数なら件数表示
  if (state.rootFolders.length === 1) {
    state.rootFolderName = state.rootFolders[0].displayName;
  } else if (state.rootFolders.length > 1) {
    state.rootFolderName = `${state.rootFolders[0].displayName} ほか${state.rootFolders.length-1}件`;
  } else {
    state.rootFolderName = '';
  }
  state.selectedFolder = null;
  // V9c: rootFolderが空のレコードをstate.rootFoldersから補完する
  // （v8sからのDB移行時やreadFileMetaの旧バグにより空になったレコードを救済）
  if (state.rootFolders.length === 1) {
    // 登録フォルダが1つなら全ファイルをそのrootFolderに帰属させる
    const singleRoot = state.rootFolders[0].folderPath;
    state.allFiles.forEach(f => { if (!f.rootFolder) f.rootFolder = singleRoot; });
  } else if (state.rootFolders.length > 1) {
    // 複数フォルダの場合はpathの先頭セグメントで一致するものを探す
    state.allFiles.forEach(f => {
      if (f.rootFolder) return;
      const firstSeg = (f.path || '').split('/')[0];
      const matched = state.rootFolders.find(r => r.folderPath === firstSeg || r.displayName === firstSeg);
      if (matched) f.rootFolder = matched.folderPath;
      else if (state.rootFolders.length > 0) f.rootFolder = state.rootFolders[0].folderPath;
    });
  }
  // 全トップフォルダを初期選択（起動直後・フォルダ追加直後は全選択が自然な状態）
  state.selectedFolders = new Set();
  state.selectedItems = { artists: new Set(), albums: new Set(), tracks: new Set() };
  const rootKeys = [...new Set(state.allFiles.map(f => f.rootFolder || '__unknown__'))];
  rootKeys.forEach(k => { if (k && k !== '__unknown__') state.selectedFolders.add(k); });
  renderFolderTreeV8();
  rebuildLibrary();
  updateBannerText();
  updateSelectionCounts();
  document.getElementById('playlist-count').textContent = t('playlistCount').replace('N','0');
}

// ===== パーミッション取得後のdurationバックグラウンド取得 =====
// （ユーザー操作後のみ呼ぶこと）
function startDurationBgLoad() {
  const needDuration = state.allFiles.filter(
    f => f.duration === 0 && f.path && f.canPlay !== false
  );
  if (needDuration.length === 0) return;
  const _ls = document.getElementById('load-status');
  if (_ls) _ls.textContent = tf('durationLoading', {n: needDuration.length});
  (async () => {
    const BATCH = 10;
    for (let i = 0; i < needDuration.length; i += BATCH) {
      await Promise.allSettled(needDuration.slice(i, i + BATCH).map(async f => {
        // v11.03: resolveTrackUrlはtrack.urlにBlobURLをキャッシュするため、
        // revokeObjectURLは行わない（廃棄すると再生時にERR_FILE_NOT_FOUNDになる）
        const tmpUrl = await resolveTrackUrl(f).catch(() => null);
        if (!tmpUrl) return;
        return new Promise(resolve => {
          const tmp = new Audio();
          tmp.src = tmpUrl;
          tmp.onloadedmetadata = async () => {
            f.duration = tmp.duration;
            updateLibraryDuration(f);
            if (db) {
              try {
                const tx = db.transaction(DB_STORE, 'readwrite');
                const req = tx.objectStore(DB_STORE).get(f.cacheKey);
                req.onsuccess = e => {
                  const rec = e.target.result;
                  if (rec) { rec.duration = f.duration; tx.objectStore(DB_STORE).put(rec); }
                };
              } catch(e) {}
            }
            resolve();
          };
          tmp.onerror = () => {
            addErrorLog(tf('errDuration', {path: f.path}));
            resolve();
          };
          setTimeout(() => { resolve(); }, 5000);
        });
      }));
      await new Promise(r => setTimeout(r, 0));
    }
    if (_ls) _ls.textContent = '';
  })();
}
