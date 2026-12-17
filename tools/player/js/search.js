// MOMO Player — ライブラリの検索と、フォルダ選択（webkitdirectory）の経路
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== V9: ライブラリ検索 =====
const searchInput  = document.getElementById('library-search-input');
const searchPrevBtn = document.getElementById('search-prev-btn');
const searchNextBtn = document.getElementById('search-next-btn');
const searchCount   = document.getElementById('search-count');

function clearSearchHighlights() {
  document.querySelectorAll('.lib-search-hit').forEach(el => el.classList.remove('lib-search-hit'));
}

// v9k: 検索を非同期チャンク処理化（1件でも見つかったら▶有効、全件完了で◀も有効）
function buildSearchResults(query) {
  const q = query.trim().toLowerCase();
  if (!q) {
    state.searchResults=[]; state.searchIndex=-1;
    state.searchInProgress=false; state.searchComplete=false;
    clearSearchHighlights(); searchCount.textContent='';
    updateSearchBtnState(); return;
  }
  // 前回の検索をキャンセル（クロージャのcurrentQueryで判定）
  state.searchResults = [];
  state.searchIndex = -1;
  state.searchInProgress = true;
  state.searchComplete = false;
  clearSearchHighlights();
  searchCount.textContent = t('searching');
  updateSearchBtnState();

  const artists = [...document.querySelectorAll('.lib-artist-row')];
  const albums  = [...document.querySelectorAll('.lib-album-row')];
  const tracks  = [...document.querySelectorAll('.lib-track-row')];
  const allRows = [
    ...artists.map(el=>({el,type:'artist'})),
    ...albums.map(el=>({el,type:'album'})),
    ...tracks.map(el=>({el,type:'track'})),
  ];

  const CHUNK = 50;
  let i = 0;
  const currentQuery = q;

  function processChunk() {
    if (searchInput.value.trim().toLowerCase() !== currentQuery) return; // クエリ変更で中断
    const end = Math.min(i + CHUNK, allRows.length);
    for (; i < end; i++) {
      const {el, type} = allRows[i];
      let name = '';
      if (type==='artist') name=(el.querySelector('.lib-artist-name')?.textContent||'').toLowerCase();
      else if (type==='album') name=(el.querySelector('.lib-album-name')?.textContent||'').toLowerCase();
      else name=(el.querySelector('.lib-track-name')?.textContent||'').toLowerCase();
      if (name.includes(q)) state.searchResults.push({el,type});
    }
    // 1件以上見つかったら▶を有効化
    if (state.searchResults.length > 0) {
      searchNextBtn.disabled = false;
    }
    searchCount.textContent = tf('searchingN', {n: state.searchResults.length});

    if (i < allRows.length) {
      setTimeout(processChunk, 0);
    } else {
      state.searchInProgress = false;
      state.searchComplete = true;
      if (state.searchResults.length === 0) {
        searchCount.textContent = t('searchZero');
      } else {
        searchCount.textContent = `0/${state.searchResults.length}`;
      }
      updateSearchBtnState();
    }
  }
  setTimeout(processChunk, 0);
}

function jumpToSearchResult(idx) {
  clearSearchHighlights();
  if (state.searchResults.length === 0) return;
  // clamp（ローテーションなし）
  idx = Math.max(0, Math.min(idx, state.searchResults.length-1));
  state.searchIndex = idx;
  const res = state.searchResults[idx];
  const el = res.el;
  // 必要なら展開
  if (res.type === 'album' || res.type === 'track') {
    // アーティストを展開
    const artistBody = el.closest('.lib-artist-body');
    if (artistBody) {
      artistBody.classList.add('open');
      const artistRow = artistBody.previousElementSibling;
      if (artistRow) artistRow.querySelector('.lib-artist-toggle')?.classList.add('open');
    }
  }
  if (res.type === 'track') {
    // アルバムを展開
    const albumBody = el.closest('.lib-album-body');
    if (albumBody) {
      albumBody.classList.add('open');
      const albumRow = albumBody.previousElementSibling;
      if (albumRow) albumRow.querySelector('.lib-album-toggle')?.classList.add('open');
    }
  }
  el.classList.add('lib-search-hit');
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  searchCount.textContent = `${idx+1}/${state.searchResults.length}`;
  updateSearchBtnState();
}

// v9k: 並列検索対応版（searchCompleteフラグで◀の有効化を制御）
function updateSearchBtnState() {
  const n = state.searchResults.length;
  const idx = state.searchIndex;
  const complete = state.searchComplete;
  if (n === 0) {
    searchPrevBtn.disabled = true;
    searchNextBtn.disabled = true;
  } else if (idx === -1) {
    searchPrevBtn.disabled = !complete; // 完了前は◀disabled
    searchNextBtn.disabled = false;     // 1件以上あれば▶有効
  } else {
    searchPrevBtn.disabled = !complete || idx <= 0;
    searchNextBtn.disabled = idx >= n - 1;
  }
}

searchInput.addEventListener('input', () => {
  buildSearchResults(searchInput.value);
  updateSearchBtnState();
});
searchInput.addEventListener('keydown', e => {
  if (e.key==='Enter') {
    if (state.searchResults.length===0) return;
    if (state.searchIndex===-1) jumpToSearchResult(0); // 初回はEnterで先頭
    else jumpToSearchResult(state.searchIndex+1);
  } else if (e.key==='Escape') {
    searchInput.value=''; buildSearchResults(''); updateSearchBtnState();
  }
});
searchNextBtn.addEventListener('click', () => {
  if (state.searchResults.length===0) return;
  jumpToSearchResult(state.searchIndex===-1 ? 0 : state.searchIndex+1);
});
searchPrevBtn.addEventListener('click', () => {
  if (state.searchResults.length===0) return;
  jumpToSearchResult(state.searchIndex===-1 ? state.searchResults.length-1 : state.searchIndex-1);
});
// ライブラリ再描画後に検索結果を再適用
function reapplySearch() {
  if (!searchInput.value.trim()) return;
  buildSearchResults(searchInput.value);
  updateSearchBtnState();
}

// 選択解除ボタン：左ペイン・中央ペインの選択をすべてクリア
document.getElementById('btn-clear-selection').addEventListener('click', () => {
  // 左ペイン：フォルダ選択を全解除
  state.selectedFolders = new Set();
  state.selectedFolder = null;
  updateFolderHighlights();
  updateSelectionCounts();
  // 中央ペイン：ライブラリ選択を全解除
  state.selectedItems = { artists: new Set(), albums: new Set(), tracks: new Set() };
  updateLibraryHighlights();
  updateCenterSelectionCount();
  // 右ペイン：再生リストをクリア（再生中の曲は継続）
  updatePlaylistFromSelection();
  // ライブラリ表示を更新
  rebuildLibrary();
});

// ===== FILE LOADING (v8) =====
const loadStatus  = document.getElementById('load-status');
const folderInput = document.getElementById('folder-input');

// フォールバック用: input[webkitdirectory]でフォルダ追加（V9: 新形式・LRC対応）
folderInput.addEventListener('change', async e => {
  loadStatus.textContent = '';
  const files = Array.from(e.target.files);
  if (files.length === 0) return;
  const audioFiles = files.filter(f => /\.(mp3|flac|wav|wave|m4a|ogg|opus|aif|aiff|wma|dsf)$/i.test(f.name));
  const lrcFiles   = files.filter(f => /\.lrc$/i.test(f.name));
  const topFolderName = files[0]?.webkitRelativePath?.split('/')[0] || 'Music';
  const folderPath = topFolderName;
  if (state.rootFolders.some(f => f.folderPath === folderPath)) {
    showToast(t('folderAlreadyRegistered'));
    folderInput.value = '';
    return;
  }

  const wasEmpty = state.allFiles.length === 0;  // v12.05 段3: 空のライブラリへの追加か
  // v12.05 段4: 取り込みは ingestEntries（Chrome 系の経路と共通）。ここでは集めるだけ
  const relOf = f => (f.webkitRelativePath || f.name).split('/').slice(1).join('/'); // トップフォルダ名を除く
  const results = await ingestEntries(
    audioFiles.map(f => ({ path: relOf(f), getFile: async () => f })),
    lrcFiles.map(f => ({ path: relOf(f), getFile: async () => f })),
    folderPath
  );
  state.rootFolders.push({ folderPath, displayName: topFolderName, directoryHandle: null, registeredAt: Date.now(), lastUpdatedAt: Date.now() });
  await saveRootFolders(state.rootFolders);
  await reloadLibrary();
  // v12.05 段4: 取り込んだ曲の url/file を戻す（以前はこの経路にだけ無く、取り込んだ曲を再生できなかった）
  mergeScannedUrls(results);
  if (wasEmpty) selectAllAndPlay();
  loadStatus.textContent = tf('importDone', {n: results.length});
  setTimeout(() => { loadStatus.textContent = ''; }, 3000);
  folderInput.value = '';
});
