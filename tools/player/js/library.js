// MOMO Player — フォルダツリー・ライブラリ一覧の描画、選択、再生リストの描画
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== v8: フォルダツリー描画 =====
function renderFolderTreeV8() {
  const treeEl = document.getElementById('folder-tree');
  const initScreen = document.getElementById('initial-screen');

  if (state.allFiles.length === 0 && state.rootFolders.length === 0) {
    initScreen.style.display = 'flex';
    treeEl.innerHTML = '';
    return;
  }
  // rootFoldersが登録されていれば初期画面は非表示
  initScreen.style.display = 'none';
  treeEl.innerHTML = '';
  if (state.allFiles.length === 0) {
    // ファイルは0件だがフォルダは登録済み（空フォルダ等）→ ツリーだけ空で返す
    return;
  }

  // トップフォルダごとにファイルをグループ化
  const filesByRoot = {};
  state.allFiles.forEach(f => {
    const rootKey = f.rootFolder || f.path.split('/')[0] || '__unknown__';
    if (!filesByRoot[rootKey]) filesByRoot[rootKey] = [];
    filesByRoot[rootKey].push(f);
  });

  const rootKeys = Object.keys(filesByRoot);

  // トップフォルダが1件のみ → 全体を1つの🗂️ノードで包む
  // トップフォルダが複数 → それぞれ独立した🗂️ノードとして表示
  rootKeys.forEach(rootKey => {
    const files = filesByRoot[rootKey];
    const displayName = (() => {
      const rf = state.rootFolders.find(f => f.folderPath === rootKey);
      return rf ? rf.displayName : rootKey;
    })();
    const subtree = buildFolderTree(files.map(f => ({ path: f.path })));
    const totalCount = files.length;

    // ルートノード生成
    const rootRow = document.createElement('div');
    rootRow.className = 'tree-node root-node selected';
    rootRow.style.paddingLeft = '8px';
    rootRow.dataset.path = '__ROOT__:' + rootKey;
    rootRow.dataset.rootKey = rootKey;

    const rootToggle = document.createElement('span');
    rootToggle.className = 'tree-toggle open';  // 初期状態は展開
    rootToggle.textContent = '▶';
    rootRow.appendChild(rootToggle);

    const rootIcon = document.createElement('span');
    rootIcon.className = 'tree-icon';
    rootIcon.textContent = '🗂️';
    rootRow.appendChild(rootIcon);

    const rootNameEl = document.createElement('span');
    rootNameEl.className = 'tree-name';
    rootNameEl.textContent = displayName;
    rootRow.appendChild(rootNameEl);

    const rootCnt = document.createElement('span');
    rootCnt.className = 'tree-count';
    rootCnt.textContent = totalCount;
    rootRow.appendChild(rootCnt);

    // ルートノードの childWrap（サブフォルダを格納）
    const rootWrap = document.createElement('div');
    rootWrap.className = 'tree-children open';  // 初期状態は展開

    // トグルクリック：展開/折りたたみ
    rootToggle.addEventListener('click', e => {
      e.stopPropagation();
      rootWrap.classList.toggle('open');
      rootToggle.classList.toggle('open');
    });

    // 行クリック：このルートフォルダのみ選択
    rootRow.addEventListener('click', () => {
      // このrootKeyのフォルダを選択・解除
      const rootPath = rootKey;
      if (state.selectedFolders.has(rootPath)) {
        state.selectedFolders.delete(rootPath);
      } else {
        state.selectedFolders.add(rootPath);
      }
      state.selectedFolder = state.selectedFolders.size > 0 ? [...state.selectedFolders][0] : null;
      updateFolderHighlights();
      rebuildLibrary();
      updateSelectionCounts();
    });

    treeEl.appendChild(rootRow);
    treeEl.appendChild(rootWrap);

    // サブフォルダをrootWrapに描画
    renderSubTree(subtree, rootWrap, 1, rootKey);
  });

  updateFolderHighlights();
}

// サブフォルダを再帰描画（depth=1から）
function renderSubTree(node, container, depth, rootKey) {
  Object.values(node.children).sort((a,b)=>a.name.localeCompare(b.name,'ja')).forEach(child => {
    const hasChildren = Object.keys(child.children).length > 0;
    const count = countFiles(child);
    const row = document.createElement('div');
    row.className = 'tree-node';
    row.style.paddingLeft = (8 + depth * 14) + 'px';
    row.dataset.path = child.path || child.name;
    row.dataset.rootKey = rootKey;

    const toggle = document.createElement('span');
    toggle.className = 'tree-toggle';
    toggle.textContent = hasChildren ? '▶' : '';
    row.appendChild(toggle);

    const icon = document.createElement('span');
    icon.className = 'tree-icon';
    icon.textContent = '📁';
    row.appendChild(icon);

    const nameEl = document.createElement('span');
    nameEl.className = 'tree-name';
    nameEl.textContent = child.name;
    row.appendChild(nameEl);

    const cnt = document.createElement('span');
    cnt.className = 'tree-count';
    cnt.textContent = count;
    row.appendChild(cnt);

    const childWrap = document.createElement('div');
    childWrap.className = 'tree-children';

    toggle.addEventListener('click', e => {
      e.stopPropagation();
      if (hasChildren) {
        childWrap.classList.toggle('open');
        toggle.classList.toggle('open');
      }
    });

    row.addEventListener('click', () => {
      const path = child.path || child.name;
      // 親ルートが選択済みならトースト
      if (state.selectedFolders.has(rootKey)) {
        showToast(t('alreadySelected'));
        return;
      }
      if (state.selectedFolders.has(path)) {
        state.selectedFolders.delete(path);
      } else {
        state.selectedFolders.add(path);
      }
      state.selectedFolder = state.selectedFolders.size > 0 ? [...state.selectedFolders][0] : null;
      updateFolderHighlights();
      rebuildLibrary();
      updateSelectionCounts();
    });

    container.appendChild(row);
    container.appendChild(childWrap);
    if (hasChildren) renderSubTree(child, childWrap, depth + 1, rootKey);
  });
}

function updateFolderHighlights() {
  document.querySelectorAll('.tree-node').forEach(node => {
    const path = node.dataset.path;
    const rootKey = node.dataset.rootKey;
    if (!path) return;
    node.classList.remove('selected', 'selected-child');

    if (path.startsWith('__ROOT__:')) {
      const rk = path.replace('__ROOT__:', '');
      if (state.selectedFolders.has(rk)) {
        node.classList.add('selected');
      }
      return;
    }
    if (state.selectedFolders.has(path)) {
      node.classList.add('selected');
    } else if (rootKey && state.selectedFolders.has(rootKey)) {
      node.classList.add('selected-child');
    } else {
      let isChild = false;
      state.selectedFolders.forEach(sel => {
        if (path.startsWith(sel + '/')) isChild = true;
      });
      if (isChild) node.classList.add('selected-child');
    }
  });
}

// v8: 複数フォルダ選択トグル
function selectFolder(path, rowEl) {
  if (path === '__ROOT__') {
    // ルートノードは「全選択クリア」
    state.selectedFolders.clear();
    state.selectedFolder = null;
    updateFolderHighlights();
    rebuildLibrary();
    updateSelectionCounts();
    return;
  }
  // サブフォルダクリック時、親が選択済みならトースト
  let parentSelected = false;
  state.selectedFolders.forEach(sel => {
    if (path.startsWith(sel + '/')) parentSelected = true;
  });
  if (parentSelected) {
    showToast(t('alreadySelected'));
    return;
  }
  // ON/OFFトグル
  if (state.selectedFolders.has(path)) {
    state.selectedFolders.delete(path);
  } else {
    // このフォルダの配下の選択を削除してから追加
    state.selectedFolders.forEach(sel => {
      if (sel.startsWith(path + '/')) state.selectedFolders.delete(sel);
    });
    state.selectedFolders.add(path);
  }
  // selectedFolder も更新（互換用）
  state.selectedFolder = state.selectedFolders.size > 0 ? [...state.selectedFolders][0] : null;
  updateFolderHighlights();
  rebuildLibrary();
  updateSelectionCounts();
}

// ===== LIBRARY =====
function getFilesForFolder() {
  // selectedFolders空 → 何も選択されていない → 空（自動全選択しない）
  if (state.selectedFolders.size === 0) return [];
  return state.allFiles.filter(f => {
    const rootKey = f.rootFolder || f.path.split('/')[0] || '__unknown__';
    let match = false;
    state.selectedFolders.forEach(sel => {
      if (sel === rootKey) { match = true; return; }
      if (f.path.startsWith(sel + '/') || f.path.split('/').slice(0,-1).join('/') === sel) match = true;
    });
    return match;
  });
}
function getLibraryArtistKey(tracks) {
  for (const t of tracks) { if (t.albumArtist) return t.albumArtist; }
  const artists=[...new Set(tracks.map(t=>t.artist||'Unknown Artist'))];
  if (artists.length===1) return artists[0];
  return artists[0]+' 他';
}

// v7: 同名アルバムを別フォルダで区別するため folderPath を複合キーに含める
// v12.05 段5: getAlbumKey から改名（アートのキー getArtKey と区別するため）。ライブラリ表示でアルバムをまとめるキー
function getLibraryGroupKey(track) {
  return track.album + '\x00' + track.folderPath;
}

function rebuildLibrary() {
  const list=document.getElementById('library-list');
  // 選択なし → 空メッセージ
  if (state.selectedFolders.size === 0 && state.allFiles.length > 0) {
    list.innerHTML='<div id="library-empty">' + t('selectFolder') + '</div>';
    return;
  }
  const files=getFilesForFolder();
  const filter=state.formatFilter;
  const filtered=files.filter(f=>{
    const fmt = f.format || 'mp3';
    if (fmt in filter && !filter[fmt]) return false;
    return true;
  });
  // v7: アルバムキーはアルバム名+folderPathの複合キー
  const byAlbumKey={};
  filtered.forEach(f=>{
    const ak=getLibraryGroupKey(f);
    if(!byAlbumKey[ak]) byAlbumKey[ak]=[];
    byAlbumKey[ak].push(f);
  });
  const byArtist={};
  Object.entries(byAlbumKey).forEach(([albumKey,tracks])=>{
    const displayAlbum = tracks[0].album || 'Unknown Album';
    const ak=getLibraryArtistKey(tracks);
    if(!byArtist[ak]) byArtist[ak]={};
    // 表示上は同名アルバムを許容。内部キーで区別。
    if(!byArtist[ak][albumKey]) byArtist[ak][albumKey]={ displayName: displayAlbum, tracks: [] };
    byArtist[ak][albumKey].tracks.push(...tracks);
  });
  // Sort tracks per album
  Object.values(byArtist).forEach(albums=>{
    Object.values(albums).forEach(({tracks})=>{
      const hasAnyTrack = tracks.some(t=>t.track);
      const allHaveTrack = tracks.every(t=>t.track);
      if (allHaveTrack) {
        tracks.sort((a,b)=>a.track-b.track);
      } else if (!hasAnyTrack) {
        tracks.sort((a,b)=>(a.title||'').localeCompare(b.title||'','ja'));
      } else {
        const noTrack  = tracks.filter(t=>!t.track).sort((a,b)=>(a.title||'').localeCompare(b.title||'','ja'));
        const hasTrack = tracks.filter(t=>t.track).sort((a,b)=>a.track-b.track);
        const total    = tracks.length;
        const result   = new Array(total).fill(null);
        hasTrack.forEach(t => {
          const pos = Math.min(Math.max(t.track-1, 0), total-1);
          // 衝突時は空きを探す
          if (result[pos] === null) {
            result[pos] = t;
          } else {
            for (let j = 0; j < total; j++) {
              if (result[j] === null) { result[j] = t; break; }
            }
          }
        });
        let ni = 0;
        for (let i=0; i<total; i++) {
          if (result[i]===null && ni < noTrack.length) result[i]=noTrack[ni++];
        }
        // nullやundefinedが残った場合は除外
        const cleaned = result.filter(t => t != null);
        tracks.splice(0, tracks.length, ...cleaned);
      }
    });
  });
  if (Object.keys(byArtist).length===0) {
    list.innerHTML='<div id="library-empty">' + t('noTracks') + '</div>';
    return;
  }
  list.innerHTML='';
  const sortedArtists=Object.keys(byArtist).sort((a,b)=>(a||'').localeCompare(b||'','ja'));
  sortedArtists.forEach(artistKey=>{
    try {
    const albums=byArtist[artistKey];
    const sortedAlbumKeys=Object.keys(albums).sort((a,b)=>(albums[a].displayName||'').localeCompare(albums[b].displayName||'','ja'));
    const totalTracks=sortedAlbumKeys.reduce((s,ak)=>s+albums[ak].tracks.length,0);
    const artistRow=document.createElement('div'); artistRow.className='lib-artist-row'; artistRow.dataset.artistKey=artistKey;
    const artistToggle=document.createElement('span'); artistToggle.className='lib-artist-toggle'; artistToggle.textContent='▶'; artistRow.appendChild(artistToggle);
    const artistNameEl=document.createElement('span'); artistNameEl.className='lib-artist-name'; artistNameEl.textContent=artistKey; artistRow.appendChild(artistNameEl);
    const artistCount=document.createElement('span'); artistCount.className='lib-artist-count'; artistCount.textContent=totalTracks; artistRow.appendChild(artistCount);
    const artistBody=document.createElement('div'); artistBody.className='lib-artist-body';
    artistToggle.addEventListener('click',e=>{e.stopPropagation();artistBody.classList.toggle('open');artistToggle.classList.toggle('open');});
    artistRow.addEventListener('click', e => {
      if (e.target === artistToggle) return;
      const allTracks = sortedAlbumKeys.flatMap(ak=>albums[ak].tracks);
      toggleLibrarySelection('artist', artistKey, null, allTracks, artistRow);
    });
    list.appendChild(artistRow); list.appendChild(artistBody);
    sortedAlbumKeys.forEach(albumKey=>{
      const {displayName, tracks}=albums[albumKey];
      const albumRow=document.createElement('div'); albumRow.className='lib-album-row'; albumRow.dataset.artistKey=artistKey; albumRow.dataset.albumKey=albumKey;
      const albumToggle=document.createElement('span'); albumToggle.className='lib-album-toggle'; albumToggle.textContent='▶'; albumRow.appendChild(albumToggle);
      const albumNameEl=document.createElement('span'); albumNameEl.className='lib-album-name'; albumNameEl.textContent=displayName; albumRow.appendChild(albumNameEl);
      const albumCount=document.createElement('span'); albumCount.className='lib-album-count'; albumCount.textContent=tracks.length; albumRow.appendChild(albumCount);
      const albumBody=document.createElement('div'); albumBody.className='lib-album-body';
      albumToggle.addEventListener('click',e=>{e.stopPropagation();albumBody.classList.toggle('open');albumToggle.classList.toggle('open');});
      albumRow.addEventListener('click', e => {
        if (e.target === albumToggle) return;
        toggleLibrarySelection('album', artistKey, albumKey, tracks, albumRow);
      });
      artistBody.appendChild(albumRow); artistBody.appendChild(albumBody);
      tracks.forEach(track=>{
        if (!track) return;
        try {
        const trackRow=document.createElement('div'); trackRow.className='lib-track-row';
        trackRow.dataset.url=track.url||''; trackRow.dataset.cacheKey=track.cacheKey||''; trackRow.dataset.artistKey=artistKey; trackRow.dataset.albumKey=albumKey;
        const numStr=track.track?String(track.track).padStart(2,'0'):'—';
        const durStr=track.duration>0?fmtDur(track.duration):'—';
        // V9: 再生非対応バッジ・歌詞アイコン
        const noPlay = track.canPlay===false;
        const lyricsIcon = track.hasLyrics
          ? `<span class="lib-lyrics-icon" title="${t('hasLyricsTitle')}">♪</span>`
          : track.lyricsDisabled
            ? `<span class="lib-lyrics-disabled-icon" title="${t('lyricsDisabledTitle')}">♪</span>`  // v11.02: BUG-C ♩→♪グレー
            : '';
        const noPlayIcon = noPlay ? '<span class="lib-no-play-icon" title="' + t('noPlayInBrowser') + '">🚫</span>' : '';
        trackRow.innerHTML=`<span class="fmt-badge${noPlay ? ' no-play' : ''}">${track.format.toUpperCase()}${noPlayIcon}</span><span class="lib-track-num">${numStr}</span><span class="lib-track-name">${esc(track.title)}${lyricsIcon}</span><span class="lib-track-dur">${durStr}</span>`;
        trackRow.addEventListener('click',e=>{
          e.stopPropagation();
          if (track.canPlay===false) { showToast(t('noPlayInBrowser')); return; }
          toggleLibrarySelection('track',artistKey,albumKey,[track],trackRow);
        });
        albumBody.appendChild(trackRow);
        } catch(e) { addErrorLog(tf('errLibRender', {path: track.path||track.title||'?', msg: e.message||e})); }
      });
    });
    } catch(e) { addErrorLog(tf('errLibRender', {path: artistKey||'?', msg: e.message||e})); }
  });
  highlightPlaying();
  updateLibraryHighlights();  // v8l: 複数選択ハイライト復元
  updateCenterSelectionCount();
  // V9: 検索結果を再適用
  if (typeof reapplySearch === 'function') reapplySearch();
}

// ===== v8l: 中央ペイン 複数選択トグル =====
// selectedItems管理：アーティスト選択 → 配下は selected-child
// クリックでトグル。複数選択可。再生リストは選択トラックの合算。
function toggleLibrarySelection(type, artistKey, albumKey, tracks, el) {
  const si = state.selectedItems;

  if (type === 'artist') {
    // 親が選択済みかチェック（なし → アーティスト選択は常にトップレベル）
    if (si.artists.has(artistKey)) {
      // 選択解除
      si.artists.delete(artistKey);
    } else {
      // 選択追加。配下のアルバム・トラック選択は除去
      si.albums.forEach(k => { if (k.startsWith(artistKey + '\x00')) si.albums.delete(k); });
      si.tracks.forEach(k => { if (k.startsWith(artistKey + '\x00')) si.tracks.delete(k); });
      si.artists.add(artistKey);
    }
  } else if (type === 'album') {
    const key = artistKey + '\x00' + albumKey;
    if (si.artists.has(artistKey)) {
      // 親アーティストが選択済み → トースト
      showToast(t('alreadySelectedItem'));
      return;
    }
    if (si.albums.has(key)) {
      si.albums.delete(key);
    } else {
      // 配下のトラック個別選択を除去
      tracks.forEach(tr => { if (tr) si.tracks.delete(artistKey + '\x00' + (tr.cacheKey||tr.title)); });
      si.albums.add(key);
    }
  } else if (type === 'track') {
    const track = tracks[0]; if (!track) return;
    const key = artistKey + '\x00' + (track.cacheKey||track.title);
    const albumKey2 = artistKey + '\x00' + albumKey;
    if (si.artists.has(artistKey) || si.albums.has(albumKey2)) {
      showToast(t('alreadySelectedItem'));
      return;
    }
    if (si.tracks.has(key)) {
      si.tracks.delete(key);
    } else {
      si.tracks.add(key);
    }
  }

  updateLibraryHighlights();
  updateCenterSelectionCount();
  updatePlaylistFromSelection();
}

// v12.05 段3: 空のライブラリにフォルダを追加したとき、表示中の全アーティストを選んで頭から再生する（v12.00 の要求）
//   曲が入っているところに追加したときは呼ばない（選択も再生も変えない）
function selectAllAndPlay() {
  const si = state.selectedItems;
  document.querySelectorAll('.lib-artist-row').forEach(row => si.artists.add(row.dataset.artistKey));
  if (si.artists.size === 0) return;
  updateLibraryHighlights();
  updateCenterSelectionCount();
  updatePlaylistFromSelection();
}

// 選択アイテムのハイライト更新
function updateLibraryHighlights() {
  const si = state.selectedItems;
  document.querySelectorAll('.lib-artist-row').forEach(row => {
    const ak = row.dataset.artistKey;
    row.classList.remove('selected', 'selected-child');
    if (si.artists.has(ak)) row.classList.add('selected');
  });
  document.querySelectorAll('.lib-album-row').forEach(row => {
    const ak = row.dataset.artistKey;
    const bk = row.dataset.albumKey;
    const key = ak + '\x00' + bk;
    row.classList.remove('selected', 'selected-child');
    if (si.artists.has(ak)) {
      row.classList.add('selected-child');
    } else if (si.albums.has(key)) {
      row.classList.add('selected');
    }
  });
  document.querySelectorAll('.lib-track-row').forEach(row => {
    const ak = row.dataset.artistKey;
    const bk = row.dataset.albumKey;
    const ck = row.dataset.cacheKey;
    const albumKey2 = ak + '\x00' + bk;
    const trackKey = ak + '\x00' + ck;
    row.classList.remove('selected', 'selected-child');
    if (si.artists.has(ak) || si.albums.has(albumKey2)) {
      row.classList.add('selected-child');
    } else if (si.tracks.has(trackKey)) {
      row.classList.add('selected');
    }
  });
}

// 中央ペイン選択件数表示
function updateCenterSelectionCount() {
  const si = state.selectedItems;
  const n = si.artists.size + si.albums.size + si.tracks.size;
  const el = document.getElementById('center-selection-count');
  if (el) {
    el.style.display = n > 0 ? 'block' : 'none';
    el.textContent = t('selectedItems').replace('N', n);
  }
}

// 選択状態から再生リストを構築してプレイリストに反映
function updatePlaylistFromSelection() {
  const si = state.selectedItems;
  const currentTrack = state.playlist[state.currentIndex] || null;
  const wasPlaying = state.isPlaying;

  // DOMから表示順にトラックを収集
  const newPlaylist = [];
  document.querySelectorAll('.lib-track-row').forEach(row => {
    const ak = row.dataset.artistKey;
    const bk = row.dataset.albumKey;
    const ck = row.dataset.cacheKey;
    const albumKey2 = ak + '\x00' + bk;
    const trackKey = ak + '\x00' + ck;
    const included = si.artists.has(ak) || si.albums.has(albumKey2) || si.tracks.has(trackKey);
    if (included) {
      const track = state.allFiles.find(f => f.cacheKey === ck);
      if (track) newPlaylist.push(track);
    }
  });

  if (newPlaylist.length === 0) {
    // リストが空になった → 再生中でも停止しない（現在の曲は最後まで再生）
    state.playlist = [];
    state.currentIndex = -1;
    document.getElementById('playlist-count').textContent = t('playlistCount').replace('N', 0);
    renderPlaylistPanel();
    return;
  }

  if (wasPlaying && currentTrack) {
    // 再生中 → 現在の曲がリストに残っていれば継続、消えていれば再生中の曲を最後まで再生して終了後に先頭へ
    const idx = newPlaylist.findIndex(f => f.cacheKey === currentTrack.cacheKey);
    state.playlist = newPlaylist;
    state.currentIndex = idx >= 0 ? idx : -1; // -1 = 終了後に先頭から
  } else if (!wasPlaying) {
    // 停止中 → プレイリストを更新して先頭（シャッフル中はランダム）を自動再生
    state.playlist = newPlaylist;
    if (state.isShuffle) {
      state.currentIndex = Math.floor(Math.random() * newPlaylist.length);
    } else {
      state.currentIndex = 0;
    }
    // 自動再生開始（v12.05 段3: playTrackAt に一本化）
    playTrackAt(state.currentIndex);
  } else {
    state.playlist = newPlaylist;
    state.currentIndex = 0;
  }

  document.getElementById('playlist-count').textContent = t('playlistCount').replace('N', state.playlist.length);
  renderPlaylistPanel();
}
function shufflePlaylist() {
  for(let i=state.playlist.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[state.playlist[i],state.playlist[j]]=[state.playlist[j],state.playlist[i]];}
}

// ===== v8: 再生リストパネル描画 =====
// v9o: 再生リストに通し番号・♪マーク・再生時間を追加
function renderPlaylistPanel() {
  const panel = document.getElementById('playlist-panel');
  panel.innerHTML = '';
  state.playlist.forEach((track, idx) => {
    const item = document.createElement('div');
    item.className = 'playlist-item' + (idx === state.currentIndex ? ' active' : '');
    item.dataset.index = idx;
    // B: 通し番号
    const numEl = document.createElement('span');
    numEl.className = 'pl-num';
    numEl.textContent = idx + 1;
    // アーティスト名
    const artistEl = document.createElement('span');
    artistEl.className = 'pl-artist';
    artistEl.textContent = track.artist || '—';
    // 曲名
    const titleEl = document.createElement('span');
    titleEl.className = 'pl-title';
    titleEl.textContent = track.title || '—';
    // C: ♪マーク（歌詞ありの場合のみ）
    const lyricsEl = document.createElement('span');
    if (track.hasLyrics) {
      lyricsEl.textContent = '♪';
      lyricsEl.className = 'pl-lyrics';
    } else if (track.lyricsDisabled) {
      lyricsEl.textContent = '♪';  // v11.02: BUG-C ♩→♪グレー
      lyricsEl.className = 'pl-lyrics pl-lyrics-disabled';
    } else {
      lyricsEl.textContent = '';
      lyricsEl.className = 'pl-lyrics';
    }
    // D: 再生時間
    const durEl = document.createElement('span');
    durEl.className = 'pl-dur';
    durEl.textContent = track.duration > 0 ? fmtDur(track.duration) : '—';
    item.appendChild(numEl);
    item.appendChild(artistEl);
    item.appendChild(titleEl);
    item.appendChild(lyricsEl);
    item.appendChild(durEl);
    // v12.05 段3: 押した曲を鳴らす（停止中でも鳴らす）
    item.addEventListener('click', () => { playTrackAt(idx); });
    panel.appendChild(item);
  });
  // v9p4: 再生リスト描画後、state.allFilesのdurationを再同期して「—」を補完
  state.playlist.forEach((track, idx) => {
    if (track.duration > 0) return;
    // allFilesから最新のdurationを取得（バックグラウンド取得済みの場合）
    const src = state.allFiles.find(f => f.cacheKey === track.cacheKey);
    if (src && src.duration > 0) {
      track.duration = src.duration;
      const panel2 = document.getElementById('playlist-panel');
      const plItem = panel2 ? panel2.querySelector(`.playlist-item[data-index="${idx}"]`) : null;
      if (plItem) {
        const plDur = plItem.querySelector('.pl-dur');
        if (plDur) plDur.textContent = fmtDur(track.duration);
      }
    }
  });
}
function updatePlaylistHighlight() {
  document.querySelectorAll('.playlist-item').forEach((item, idx) => {
    item.classList.toggle('active', idx === state.currentIndex);
  });
  // 再生中アイテムをスクロールで見えるように
  const panel = document.getElementById('playlist-panel');
  const active = panel.querySelector('.playlist-item.active');
  if (active) active.scrollIntoView({ block: 'nearest' });
}
