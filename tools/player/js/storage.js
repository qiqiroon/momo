// MOMO Player — エラー記録・IndexedDB（曲・アート・登録フォルダの保存）
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== v7: エラーログ =====
const errorLogArea  = document.getElementById('error-log-area');
const errorLogList  = document.getElementById('error-log-list');
const errorLogCount = document.getElementById('error-log-count');
let errorCount = 0;

function addErrorLog(msg) {
  errorCount++;
  errorLogCount.textContent = errorCount;
  errorLogArea.classList.remove('hidden');
  const item = document.createElement('div');
  item.className = 'error-log-item';
  const ts = new Date().toLocaleTimeString('ja-JP', {hour:'2-digit',minute:'2-digit',second:'2-digit'});
  item.textContent = `[${ts}] ${msg}`;
  errorLogList.appendChild(item);
  // 最新を表示
  errorLogList.scrollTop = errorLogList.scrollHeight;
}

document.getElementById('error-log-clear').addEventListener('click', () => {
  errorCount = 0;
  errorLogCount.textContent = '0';
  errorLogList.innerHTML = '';
  errorLogArea.classList.add('hidden');
});

// ===== INDEXEDDB =====
// V9d: DB名を変更して旧バージョンのDBと完全分離
const DB_NAME        = 'MusicPlayerCacheV9';
const DB_VERSION     = 1;  // v9d: 新DB名で1から開始
const DB_NAME_OLD    = 'MusicPlayerCache'; // 旧DB名（削除対象）
const DB_STORE       = 'tracks';
const DB_STORE_META  = 'appMeta';  // v9e 以降は使っていない。DB の作りを変えずに済むようストアは残す（次に DB_VERSION を上げるときに消す）
const DB_STORE_ARTS  = 'arts';
const DB_STORE_ROOT  = 'rootFolders';
let db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = e => {
      const d = e.target.result;
      // V9d: 新DB名で初回作成のみ（バージョン管理不要）
      if (!d.objectStoreNames.contains(DB_STORE)) {
        d.createObjectStore(DB_STORE, { keyPath: 'cacheKey' });
      }
      if (!d.objectStoreNames.contains(DB_STORE_META)) {
        d.createObjectStore(DB_STORE_META);
      }
      if (!d.objectStoreNames.contains(DB_STORE_ARTS)) {
        d.createObjectStore(DB_STORE_ARTS, { keyPath: 'albumKey' });
      }
      if (!d.objectStoreNames.contains(DB_STORE_ROOT)) {
        d.createObjectStore(DB_STORE_ROOT, { keyPath: 'folderPath' });
      }
    };
    req.onsuccess = e => resolve(e.target.result);
    req.onerror   = e => reject(e.target.error);
  });
}

// V9d: 旧DB（MusicPlayerCache）を削除する
async function deleteOldDB() {
  return new Promise(resolve => {
    try {
      const req = indexedDB.deleteDatabase(DB_NAME_OLD);
      req.onsuccess = () => { console.log('旧DB削除完了'); resolve(); };
      req.onerror   = () => resolve(); // エラーは無視
      req.onblocked = () => resolve(); // ブロックされても続行
    } catch(e) { resolve(); }
  });
}

// ===== v8: D-3 抽象化4関数 =====
async function loadLibrary() {
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).getAll();
      req.onsuccess = e => resolve(e.target.result || []);
      req.onerror   = () => resolve([]);
    } catch(e) { resolve([]); }
  });
}
async function saveLibrary(tracks) {
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readwrite');
      const store = tx.objectStore(DB_STORE);
      tracks.forEach(t => store.put(t));
      tx.oncomplete = resolve;
      tx.onerror    = resolve;
    } catch(e) { resolve(); }
  });
}
async function loadRootFolders() {
  if (!db) return [];
  const folders = await new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE_ROOT, 'readonly');
      const req = tx.objectStore(DB_STORE_ROOT).getAll();
      req.onsuccess = e => resolve(e.target.result || []);
      req.onerror   = () => resolve([]);
    } catch(e) { resolve([]); }
  });
  return folders;
}
async function saveRootFolders(rootFolders) {
  // localStorageにフォルダ名一覧をバックアップ（directoryHandleは保存不可）
  try {
    const names = rootFolders.map(f => ({ folderPath: f.folderPath, displayName: f.displayName }));
    localStorage.setItem('momoRootFolders', JSON.stringify(names));
  } catch(e) {}
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE_ROOT, 'readwrite');
      const store = tx.objectStore(DB_STORE_ROOT);
      store.clear();
      rootFolders.forEach(f => store.put(f));
      tx.oncomplete = resolve;
      tx.onerror    = resolve;
    } catch(e) { resolve(); }
  });
}

// v8: artsストア操作
function artGet(albumKey) {
  return new Promise((resolve) => {
    try {
      const tx  = db.transaction(DB_STORE_ARTS, 'readonly');
      const req = tx.objectStore(DB_STORE_ARTS).get(albumKey);
      req.onsuccess = e => resolve(e.target.result || null);
      req.onerror   = () => resolve(null);
    } catch(e) { resolve(null); }
  });
}
function artPut(record) {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE_ARTS, 'readwrite');
      tx.objectStore(DB_STORE_ARTS).put(record);
      tx.oncomplete = resolve;
      tx.onerror    = resolve;
    } catch(e) { resolve(); }
  });
}

// (v8: saveLastDirHandle / getLastDirHandle / dbGetAllKeys / dbDeleteKeys は廃止)

function dbGet(key) {
  return new Promise((resolve) => {
    try {
      const tx  = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get(key);
      req.onsuccess = e => resolve(e.target.result || null);
      req.onerror   = ()  => resolve(null);
    } catch(e) { resolve(null); }
  });
}

function dbPut(record) {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(record);
      tx.oncomplete = resolve;
      tx.onerror    = resolve;
    } catch(e) { resolve(); }
  });
}

// v12.05 段5: アルバムアート（arts ストア）のキー。保存と読み出しの両方でこれを使う（ここ以外で作らない）
//   以前は同じ式が2か所に直書きされ、片方だけ変えるとアートが黙って出なくなるおそれがあった。
//   ライブラリ表示のまとまりのキー getLibraryGroupKey() とは別物。
function getArtKey(track) {
  return (track.rootFolder||'') + '|' + (track.album||'') + '|' + (track.albumArtist||track.artist||'');
}
function makeCacheKey(path, size, lastModified) {
  return `${path}|${size}|${lastModified}`;
}
