// MOMO Player — 起動の処理（最後に読む）
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== INIT =====
(async () => {
  // V9d: まず旧DB（MusicPlayerCache）を削除して干渉を防ぐ
  await deleteOldDB();

  try { db = await openDB(); } catch(e) { db = null; console.warn('IndexedDB unavailable:', e); }

  // V9: ブラウザ対応形式チェック（フォーマットフィルターボタン生成）
  detectSupportedFormats();
  applyLang();

  state.rootFolders = await loadRootFolders();

  // V9d: 新DBにrootFoldersが空の場合、localStorageのバックアップから名前だけ復元
  if (state.rootFolders.length === 0) {
    try {
      const saved = JSON.parse(localStorage.getItem('momoRootFolders') || '[]');
      if (saved.length > 0) {
        state.rootFolders = saved.map(f => ({
          folderPath: f.folderPath, displayName: f.displayName,
          directoryHandle: null, registeredAt: 0, lastUpdatedAt: 0
        }));
        // 名前だけ復元した場合はDBにも保存しておく
        await saveRootFolders(state.rootFolders);
      }
    } catch(e) {}
  }

  if (state.rootFolders.length > 0) {
    await reloadLibrary();

    // V9d: allFilesが0件の場合（新DB初回 or DBクリア後）→ 再取込を案内
    if (state.allFiles.length === 0) {
      const _ls = document.getElementById('load-status');
      if (_ls) {
        _ls.textContent = t('noMusicFiles');
        _ls.style.color = '#f97316';
      }
      updateBannerText();
      return;
    }

    // v9o2: FSA対応時は最初のユーザー操作で許可確認（許可済みなら無音で通過）
    if (hasFSA) {
      const handleFolders = state.rootFolders.filter(f => f.directoryHandle);
      if (handleFolders.length > 0) {
        const onFirstClick = async () => {
          document.removeEventListener('click', onFirstClick, true);
          for (const f of state.rootFolders) {
            if (f.directoryHandle) {
              try { await f.directoryHandle.requestPermission({ mode: 'read' }); } catch(e) {}
            }
          }
          startDurationBgLoad();
          const mp3Files = state.allFiles.filter(f => f.format === 'mp3' && f.file);
          startTitleBgReanalysis(mp3Files);
        };
        document.addEventListener('click', onFirstClick, true);
      }
      // directoryHandleなし（webkitdirectory経由）の場合は何もしない
    }
  } else {
    // 登録フォルダなし → 初期画面
    document.getElementById('initial-screen').style.display = 'flex';
    updateBannerText();
  }
})();
