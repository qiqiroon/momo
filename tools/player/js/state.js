// MOMO Player — 全体の状態（state）
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== STATE =====
const state = {
  allFiles: [], folderTree: null, selectedFolder: null,
  formatFilter: { mp3: true, flac: true, wav: true },
  playlist: [], currentIndex: -1,
  isPlaying: false, isShuffle: false, isRepeat: false,
  selectedScope: null,
  rootFolderName: '',
  // v8
  rootFolders: [],           // RootFolder[]
  selectedFolders: new Set(), // 直接選択フォルダパス
  selectedItems: { artists: new Set(), albums: new Set(), tracks: new Set() },
  // V9
  supportedFormats: {},      // { mp3:true, flac:true, wav:true, m4a:?, ogg:?, opus:?, aif:?, wma:false, dsf:true }
  lyricsOn: true,            // 歌詞表示オン/オフ（起動ごとにtrue）
  lyricsOffset: 0,           // 秒オフセット
  currentLyrics: null,       // { lines:[{time,text}]|null, isTimeSynced:bool, raw:string }
  currentTrackHasLyrics: false, // v9m: 現在のトラックに歌詞があるか
  lyricsTimer: null,         // requestAnimationFrame id
  lrcCache: {},              // path -> lrcテキスト（FileオブジェクトのlrcMap）
  lrcFileMap: {},            // 音楽ファイルのcacheKey -> File(lrc)
  currentEncoding: 'auto',   // 'auto'|'sjis'|'unicode'
  searchResults: [],         // [{type,key,artistKey,albumKey} ...]
  searchIndex: -1,
  searchInProgress: false,  // v9k: 検索中フラグ
  searchComplete: false,    // v9k: 検索完了フラグ
  searchQuery: '',
};
