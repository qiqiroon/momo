// MOMO Player — プレイリストの保存と読み出し（10枠）
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== v10b: プレイリストスロット機能 =====
const PLAYLIST_SLOT_COUNT = 10;
const PLAYLIST_SLOT_KEY_PREFIX = 'momoPlaylist_';

function openPlaylistSlotsPanel() {
  const panel = document.getElementById('playlist-slots-panel');
  const btn = document.getElementById('btn-playlist');
  if (!panel) return;
  const isOpen = panel.style.display === 'block';
  if (isOpen) {
    panel.style.display = 'none';
    if (btn) btn.classList.remove('active');
  } else {
    renderPlaylistSlotsPanel();
    panel.style.display = 'block';
    if (btn) btn.classList.add('active');
  }
}

function renderPlaylistSlotsPanel() {
  const listEl = document.getElementById('psp-list');
  if (!listEl) return;
  listEl.innerHTML = '';
  for (let i = 0; i < PLAYLIST_SLOT_COUNT; i++) {
    const slotData = loadPlaylistSlotData(i);
    const row = document.createElement('div');
    row.className = 'psp-row';

    // 上段：番号 ・ 名前入力 ・ ボタン群
    const rowTop = document.createElement('div');
    rowTop.className = 'psp-row-top';

    const numEl = document.createElement('span');
    numEl.className = 'psp-num';
    numEl.textContent = i + 1;
    rowTop.appendChild(numEl);

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'psp-name-input';
    nameInput.placeholder = '—';
    nameInput.value = slotData ? (slotData.name || '') : '';
    nameInput.addEventListener('change', () => {
      const data = loadPlaylistSlotData(i);
      if (data) {
        data.name = nameInput.value;
        savePlaylistSlotData(i, data);
      }
    });
    rowTop.appendChild(nameInput);

    // 読み出しボタン
    const loadBtn = document.createElement('button');
    loadBtn.className = 'psp-btn load-btn';
    loadBtn.textContent = t('playlistLoad');
    loadBtn.disabled = !slotData;
    loadBtn.addEventListener('click', () => loadPlaylistSlot(i));
    rowTop.appendChild(loadBtn);

    // 書き込みボタン
    const saveBtn = document.createElement('button');
    saveBtn.className = 'psp-btn';
    saveBtn.textContent = t('playlistSave');
    saveBtn.addEventListener('click', () => savePlaylistSlot(i, nameInput.value));
    rowTop.appendChild(saveBtn);

    // 消去ボタン
    const clearBtn = document.createElement('button');
    clearBtn.className = 'psp-btn clear-btn';
    clearBtn.textContent = t('playlistClear');
    clearBtn.disabled = !slotData;
    clearBtn.addEventListener('click', () => clearPlaylistSlot(i));
    rowTop.appendChild(clearBtn);

    row.appendChild(rowTop);

    // 下段：統計情報（書き込み済みの場合のみ）
    if (slotData && slotData.stats) {
      const statsEl = document.createElement('div');
      statsEl.className = 'psp-stats';
      statsEl.textContent = formatPlaylistStats(slotData.stats);
      row.appendChild(statsEl);
    }

    listEl.appendChild(row);
  }
}

function formatPlaylistStats(stats) {
  const fmt = t('playlistStatsFmt');
  // fmt例: 'アーティストN・アルバムN・曲N' / 'N artists・N albums・N tracks' / 'N 艺术家・N 专辑・N 曲目'
  // 3つのNをそれぞれの数で置換（artistCount, albumCount, trackCount）
  const parts = fmt.split('N');
  if (parts.length < 4) {
    // フォールバック（パース失敗時）
    return `${stats.artistCount} / ${stats.albumCount} / ${stats.trackCount}`;
  }
  return parts[0] + stats.artistCount + parts[1] + stats.albumCount + parts[2] + stats.trackCount + (parts[3] || '');
}

function loadPlaylistSlotData(index) {
  try {
    const json = localStorage.getItem(PLAYLIST_SLOT_KEY_PREFIX + index);
    return json ? JSON.parse(json) : null;
  } catch(e) { return null; }
}

function savePlaylistSlotData(index, data) {
  try {
    localStorage.setItem(PLAYLIST_SLOT_KEY_PREFIX + index, JSON.stringify(data));
  } catch(e) {}
}

function savePlaylistSlot(index, nameOverride) {
  const si = state.selectedItems;
  const name = (nameOverride !== undefined ? nameOverride : '') || '';
  const data = {
    name,
    artists: [...si.artists],
    albums: [...si.albums],
    tracks: [...si.tracks],
    stats: {
      artistCount: si.artists.size,
      albumCount: si.albums.size,
      trackCount: si.tracks.size,
    },
    savedAt: new Date().toISOString(),
  };
  savePlaylistSlotData(index, data);
  renderPlaylistSlotsPanel();
  const total = si.artists.size + si.albums.size + si.tracks.size;
  showToast(tf('playlistSaved', {i: index + 1, n: total}));
}

function loadPlaylistSlot(index) {
  const data = loadPlaylistSlotData(index);
  if (!data) return;

  // state.allFiles の cacheKey セットを構築
  const allCacheKeys = new Set(state.allFiles.map(f => f.cacheKey));

  // 照合して存在するもののみ復元
  const restoredArtists = new Set();
  const restoredAlbums = new Set();
  const restoredTracks = new Set();
  let missingCount = 0;

  (data.artists || []).forEach(k => {
    // アーティストキーは直接保持（state.selectedItemsにそのまま格納）
    restoredArtists.add(k);
  });
  (data.albums || []).forEach(k => {
    restoredAlbums.add(k);
  });
  (data.tracks || []).forEach(k => {
    // トラックキーは "artistKey\x00cacheKey" 形式
    const cacheKey = k.split('\x00')[1];
    if (!cacheKey || allCacheKeys.has(cacheKey)) {
      restoredTracks.add(k);
    } else {
      missingCount++;
    }
  });

  // 選択状態に反映
  state.selectedItems.artists = restoredArtists;
  state.selectedItems.albums = restoredAlbums;
  state.selectedItems.tracks = restoredTracks;

  // ハイライト更新・再生リスト再構築
  updateLibraryHighlights();
  updateCenterSelectionCount();
  updatePlaylistFromSelection();

  // パネルを閉じる
  const panel = document.getElementById('playlist-slots-panel');
  if (panel) panel.style.display = 'none';
  const btn = document.getElementById('btn-playlist');
  if (btn) btn.classList.remove('active');

  // トースト通知
  // v12.05 段6: 言語ごとの組み立てを辞書の文（tf）にまとめた
  const slot = data.name ? tf('playlistNamed', {name: data.name}) : tf('playlistSlotName', {i: index + 1});
  let msg = tf('playlistRestoredMsg', {slot, a: restoredArtists.size, b: restoredAlbums.size, c: restoredTracks.size});
  if (missingCount > 0 && currentLang !== 'cat') msg += tf('playlistMissingMsg', {n: missingCount});
  showToast(msg, 3000);
}

function clearPlaylistSlot(index) {
  try { localStorage.removeItem(PLAYLIST_SLOT_KEY_PREFIX + index); } catch(e) {}
  renderPlaylistSlotsPanel();
  showToast(tf('playlistCleared', {i: index + 1}));
}

// プレイリストボタンのクリックハンドラ
document.getElementById('btn-playlist').addEventListener('click', openPlaylistSlotsPanel);

// プレイリストパネルの閉じるボタン
document.getElementById('psp-close-btn').addEventListener('click', () => {
  const panel = document.getElementById('playlist-slots-panel');
  if (panel) panel.style.display = 'none';
  const btn = document.getElementById('btn-playlist');
  if (btn) btn.classList.remove('active');
});
