// MOMO Player — 4言語（ja/en/zh/cat）の辞書と、言語の切り替え
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== v8: 多言語対応 =====
const I18N = {
  ja: {
    libraryManagement: 'ライブラリ管理', addFolder: '＋ フォルダを追加', deleteFolder: '削除',
    updateLibrary: 'ライブラリを更新', 
    selectedFolders: '選択中: N フォルダ', selectedItems: '選択中: N アイテム',
    alreadySelected: 'このフォルダは選択済みです', alreadySelectedItem: 'このアイテムは選択済みです',
    noFolder: '音楽フォルダが登録されていません', initialAdd: '＋ フォルダを追加',
    playlistLabel: '再生リスト:', folder: 'フォルダ', library: 'ライブラリ',
    selectPrompt: '曲を選択してください',
    selectFolder: 'フォルダを選択してください',
    noTracks: '表示する曲がありません',
    trackCount: 'N曲',
    dbReset: '🗑 DBリセット（完全初期化）',
    tagComposer: '作曲: ', tagGenre: 'ジャンル: ', tagYear: '年: ', tagDisc: 'Disc: ',
    noGenre: 'ジャンル情報なし',
    clearSelection: '選択解除',
    playlistCount: '再生リスト: N曲',
    noLyricsMsg: '歌詞がありません',
    lyricsToggleToSpectrum: 'スペクトラム',
    lyricsToggleToLyrics: '歌詞',
    lyricsScanBtn: '♪ 歌詞スキャン',
    diffUpdateBtn: '差分更新',
    searchPlaceholder: 'アーティスト / アルバム / 曲名を検索…',
    eqReset: 'リセット',
    // v10b: プレイリストスロット機能
    playlistBtn: 'プレイリスト',
    playlistLoad: '読み出し',
    playlistSave: '書き込み',
    playlistClear: '消去',
    playlistRestored: 'を復元しました',
    playlistNotFound: '曲は見つかりませんでした',
    playlistStatsFmt: 'アーティストN・アルバムN・曲N',
    // v10c: タイマー
    timerStartLabel: '開始時刻 (例: 7:30 または 25:00)',
    timerEndLabel: '終了時刻 (空欄=停止しない)',
    timerSet: '設定', timerCancel: 'キャンセル',
    sleepMinLabel: 'スリープまでの時間（分）',
    sleepSet: 'セット', sleepCancel: 'キャンセル',
    // v11b: 歌詞無効化
    headerSub: 'HDD-Bound Music Player',
    // SEO 説明フッター
    footAbout: 'MOMO Player について',
    footDesc: 'MOMO Player は、パソコン内の HDD にある音楽ファイルをブラウザだけで直接再生できる音楽プレイヤーです。アプリのインストールや会員登録は不要で、大規模なライブラリ管理・歌詞表示・同期歌詞 (.lrc) 表示に対応しています。',
    footTop: 'MOMO Works トップ', footGames: 'ゲーム一覧', footTools: 'ツール一覧',
    // v12.05 段6: 直書きをなくすために足したキー（{名前} は tf() で埋める）
    noPlayInBrowser: 'このブラウザでは再生できません',
    enumerating: 'ファイルを列挙しています… {n}件',
    errFolderEnum: 'フォルダ列挙エラー [{path}]: {msg}',
    errTagParse: 'タグ解析エラー [{path}]: {msg}',
    errDbSave: 'DB保存エラー [key={key}]: {msg}',
    errDuration: '再生時間取得エラー [{path}]',
    diffUnsupported: '差分更新はFile System Access API対応ブラウザ（Chrome等）のみ利用可能です',
    lyricsScanning: '歌詞をスキャン中...',
    lyricsScanDone: '歌詞スキャン完了 ({n}件更新)',
    dbResetConfirm: 'ライブラリデータをすべて削除してリセットします。元に戻せません。続けますか？',
    dbResetDone: 'DBをリセットしました',
    folderAlreadyRegistered: 'このフォルダは既に登録済みです',
    importing: '📂 {name} を取り込んでいます…',
    errStatus: '❌ エラー: {msg}',
    errFolderAdd: 'フォルダ追加エラー: {msg}',
    updating: '🔄 {name} を更新しています…',
    diffChecking: '🔍 {name} を差分確認中…',
    errDiffScan: '差分更新 走査エラー [{path}]: {msg}',
    diffUpdating: '⚡ 差分更新中: {name} ({i}/{n})',
    diffDone: '差分更新完了: {n}件更新',
    diffNoChange: '差分更新完了: 変更なし',
    errFileGet: 'ファイル取得エラー [{path}]: {msg}',
    readingTags: 'タグ情報を読み込み中… {i}/{n}件',
    errFolderScan: 'フォルダ走査エラー [{path}]: {msg}',
    durationLoading: '再生時間をバックグラウンドで取得中... ({n}件)',
    hasLyricsTitle: '歌詞あり',
    lyricsDisabledTitle: '歌詞なし（空の .lrc）',
    errLibRender: 'ライブラリ描画エラー [{path}]: {msg}',
    errUrlResolve: '再生URLの解決中にエラーが発生しました [{path}]: {msg}',
    errNoUrl: '再生URLを取得できません [{path}]',
    errPlayback: '再生エラー [{path}]: {msg}',
    errFileResolve: 'ファイル解決エラー [{path}]: {msg}',
    lrcMissing: '歌詞ファイルが見つかりません。「♪ 歌詞スキャン」で歌詞の印を更新してください。',
    variousSuffix: ' 他',
    // v12.05 公開後: 辞書を通していなかった見出し・説明（マウスを乗せたときの文）・取り込み元の表示
    encLabel: '文字コード:',
    encAuto: '自動',
    encHint: 'FLAC/OGG/Opus等はUTF-8のため通常不要',
    lyricsOffsetLabel: 'タイミング:',
    errorLogPrefix: '⚠ エラーログ (',
    errorLogSuffix: '件)',
    errorLogClear: 'クリア',
    titleShuffle: 'シャッフル',
    titlePrev: '前の曲',
    titleStop: '停止',
    titlePlay: '再生/一時停止',
    titleNext: '次の曲',
    titleRepeat: 'リピート',
    titleLyricsToggle: '歌詞とスペクトラムを切り替え',
    titleSearchPrev: '前の候補',
    titleSearchNext: '次の候補',
    titleDiffUpdate: '前回取込以降に変更されたファイルのみ再読み込みします',
    titleLyricsScan: '全フォルダの .lrc を読み直して、歌詞の印を更新します',
    restoredOne: '📁 {name} から復元しました',
    restoredMulti: '📁 {name} ほか{n}件から復元しました',
    reAddFolder: 'このフォルダの曲は、ページを開き直すと読めません（Chrome / Edge 以外のブラウザ）。「ライブラリ管理」でフォルダを削除してから、追加し直してください。',
    searching: '検索中…',
    searchingN: '検索中… {n}件',
    searchZero: '0件',
    importDone: '{n}件読み込み完了',
    timerStartInvalid: '開始時刻の形式が正しくありません (例: 7:30)',
    timerEndInvalid: '終了時刻の形式が正しくありません (例: 8:00)',
    timerSetDone: 'タイマー設定: {range}',
    timerRangeSep: '〜',
    sleepMin: '{n}分',
    sleepStopped: 'スリープタイマー: 停止しました',
    sleepCancelled: 'スリープタイマーをキャンセルしました',
    sleepInvalid: '分数を正しく入力してください',
    sleepSetDone: 'スリープタイマー: {n}分後に停止',
    playlistSaved: 'プレイリスト{i}を保存しました（{n}件）',
    playlistCleared: 'プレイリスト{i}を消去しました',
    playlistSlotName: 'プレイリスト{i}',
    playlistNamed: '「{name}」',
    playlistRestoredMsg: '{slot}を復元しました（アーティスト{a}・アルバム{b}・曲{c}）',
    playlistMissingMsg: '（{n}曲は見つかりませんでした）',
    noMusicFiles: '⚠ 音楽ファイルが見つかりません。「ライブラリ管理」→「フォルダを追加」で再取込してください。',
  },
  en: {
    libraryManagement: 'Library Management', addFolder: '+ Add Folder', deleteFolder: 'Delete',
    updateLibrary: 'Update Library', 
    selectedFolders: 'Selected: N folders', selectedItems: 'Selected: N items',
    alreadySelected: 'Already included in selection', alreadySelectedItem: 'Already in selection',
    noFolder: 'No music folder registered', initialAdd: '+ Add Folder',
    playlistLabel: 'Playlist:', folder: 'Folders', library: 'Library',
    selectPrompt: 'Select a track to play',
    selectFolder: 'Select a folder',
    noTracks: 'No tracks to display',
    trackCount: 'N tracks',
    dbReset: '🗑 Reset DB (Full Reset)',
    tagComposer: 'Composer: ', tagGenre: 'Genre: ', tagYear: 'Year: ', tagDisc: 'Disc: ',
    noGenre: 'No genre info',
    clearSelection: 'Clear Selection',
    playlistCount: 'Playlist: N tracks',
    noLyricsMsg: 'No lyrics available',
    lyricsToggleToSpectrum: 'Spectrum',
    lyricsToggleToLyrics: 'Lyrics',
    lyricsScanBtn: '♪ Scan Lyrics',
    diffUpdateBtn: 'Diff Update',
    searchPlaceholder: 'Search artist / album / title…',
    eqReset: 'Reset',
    // v10b: プレイリストスロット機能
    playlistBtn: 'Playlists',
    playlistLoad: 'Load',
    playlistSave: 'Save',
    playlistClear: 'Clear',
    playlistRestored: 'restored',
    playlistNotFound: 'tracks not found',
    playlistStatsFmt: 'N artists・N albums・N tracks',
    // v10c: timer
    timerStartLabel: 'Start time (e.g. 7:30 or 25:00)',
    timerEndLabel: 'End time (blank = no stop)',
    timerSet: 'Set', timerCancel: 'Cancel',
    sleepMinLabel: 'Sleep after (minutes)',
    sleepSet: 'Set', sleepCancel: 'Cancel',
    // v11b: 歌詞無効化
    headerSub: 'HDD-Bound Music Player',
    // SEO 説明フッター
    footAbout: 'About MOMO Player',
    footDesc: 'MOMO Player is a browser-based music player that plays audio files directly from your local HDD. No installation or sign-up is required, and it supports large library management, lyrics display, and synchronized lyrics (.lrc).',
    footTop: 'MOMO Works Home', footGames: 'Games', footTools: 'Tools',
    // v12.05 段6: 直書きをなくすために足したキー（{名前} は tf() で埋める）
    noPlayInBrowser: "Can't play in this browser",
    enumerating: 'Listing files… {n}',
    errFolderEnum: 'Folder listing error [{path}]: {msg}',
    errTagParse: 'Tag parse error [{path}]: {msg}',
    errDbSave: 'DB save error [key={key}]: {msg}',
    errDuration: 'Duration read error [{path}]',
    diffUnsupported: 'Diff update needs a browser with the File System Access API (Chrome etc.)',
    lyricsScanning: 'Scanning lyrics...',
    lyricsScanDone: 'Lyrics scan complete ({n} updated)',
    dbResetConfirm: 'Delete all library data and reset? This cannot be undone.',
    dbResetDone: 'DB reset complete',
    folderAlreadyRegistered: 'Folder already registered',
    importing: '📂 Importing {name}…',
    errStatus: '❌ Error: {msg}',
    errFolderAdd: 'Add folder error: {msg}',
    updating: '🔄 Updating {name}…',
    diffChecking: '🔍 Checking {name} for changes…',
    errDiffScan: 'Diff update scan error [{path}]: {msg}',
    diffUpdating: '⚡ Updating changes: {name} ({i}/{n})',
    diffDone: 'Diff update complete: {n} updated',
    diffNoChange: 'Diff update complete: no changes',
    errFileGet: 'File read error [{path}]: {msg}',
    readingTags: 'Reading tags… {i}/{n}',
    errFolderScan: 'Folder scan error [{path}]: {msg}',
    durationLoading: 'Reading durations in the background... ({n})',
    hasLyricsTitle: 'Has lyrics',
    lyricsDisabledTitle: 'No lyrics (empty .lrc)',
    errLibRender: 'Library render error [{path}]: {msg}',
    errUrlResolve: 'Error while resolving the playback URL [{path}]: {msg}',
    errNoUrl: 'Cannot get the playback URL [{path}]',
    errPlayback: 'Playback error [{path}]: {msg}',
    errFileResolve: 'File resolve error [{path}]: {msg}',
    lrcMissing: 'Lyrics file not found. Use \'♪ Scan Lyrics\' to refresh the lyrics marks.',
    variousSuffix: ' & others',
    // v12.05 公開後: 辞書を通していなかった見出し・説明（マウスを乗せたときの文）・取り込み元の表示
    encLabel: 'Encoding:',
    encAuto: 'Auto',
    encHint: 'Usually not needed: FLAC/OGG/Opus use UTF-8',
    lyricsOffsetLabel: 'Timing:',
    errorLogPrefix: '⚠ Error log (',
    errorLogSuffix: ')',
    errorLogClear: 'Clear',
    titleShuffle: 'Shuffle',
    titlePrev: 'Previous track',
    titleStop: 'Stop',
    titlePlay: 'Play/Pause',
    titleNext: 'Next track',
    titleRepeat: 'Repeat',
    titleLyricsToggle: 'Switch between lyrics and spectrum',
    titleSearchPrev: 'Previous match',
    titleSearchNext: 'Next match',
    titleDiffUpdate: 'Reload only files changed since the last import',
    titleLyricsScan: 'Re-read the .lrc files in all folders and refresh the lyrics marks',
    restoredOne: '📁 Restored from {name}',
    restoredMulti: '📁 Restored from {name} and {n} more',
    reAddFolder: 'Songs in this folder cannot be read after the page is reopened (browsers other than Chrome / Edge). Delete the folder in \'Library Management\', then add it again.',
    searching: 'Searching…',
    searchingN: 'Searching… {n}',
    searchZero: '0 hits',
    importDone: '{n} loaded',
    timerStartInvalid: 'Invalid start time format (e.g. 7:30)',
    timerEndInvalid: 'Invalid end time format (e.g. 8:00)',
    timerSetDone: 'Timer set: {range}',
    timerRangeSep: '-',
    sleepMin: '{n}m',
    sleepStopped: 'Sleep timer: stopped',
    sleepCancelled: 'Sleep timer cancelled',
    sleepInvalid: 'Enter a valid number of minutes',
    sleepSetDone: 'Sleep timer set: {n} min',
    playlistSaved: 'Playlist {i} saved ({n} items)',
    playlistCleared: 'Playlist {i} cleared',
    playlistSlotName: 'Playlist {i}',
    playlistNamed: '\'{name}\'',
    playlistRestoredMsg: '{slot} restored ({a} artists・{b} albums・{c} tracks)',
    playlistMissingMsg: ' ({n} tracks not found)',
    noMusicFiles: '⚠ No music files found. Re-import with \'Library Management\' → \'Add Folder\'.',
  },
  zh: {
    libraryManagement: '音乐库管理', addFolder: '＋ 添加文件夹', deleteFolder: '删除',
    updateLibrary: '更新音乐库', 
    selectedFolders: '已选择 N 个', selectedItems: '已选择 N 个',
    alreadySelected: '此文件夹已在选择范围内', alreadySelectedItem: '此项已在选择范围内',
    noFolder: '未注册音乐文件夹', initialAdd: '＋ 添加文件夹',
    playlistLabel: '播放列表:', folder: '文件夹', library: '音乐库',
    selectPrompt: '请选择要播放的曲目',
    selectFolder: '请选择文件夹',
    noTracks: '没有可显示的曲目',
    trackCount: 'N 首',
    dbReset: '🗑 重置数据库（完全初始化）',
    tagComposer: '作曲: ', tagGenre: '流派: ', tagYear: '年份: ', tagDisc: '碟: ',
    noGenre: '无流派信息',
    clearSelection: '清除选择',
    playlistCount: '播放列表: N 首',
    noLyricsMsg: '没有歌词',
    lyricsToggleToSpectrum: '频谱',
    lyricsToggleToLyrics: '歌词',
    lyricsScanBtn: '♪ 扫描歌词',
    diffUpdateBtn: '差量更新',
    eqReset: '重置',
    // v10b: プレイリストスロット機能
    playlistBtn: '播放列表',
    playlistLoad: '读取',
    playlistSave: '保存',
    playlistClear: '清除',
    playlistRestored: '已恢复',
    playlistNotFound: '首歌曲未找到',
    playlistStatsFmt: 'N 艺术家・N 专辑・N 曲目',
    // v10c: 定时器
    timerStartLabel: '开始时间 (例: 7:30 或 25:00)',
    timerEndLabel: '结束时间 (空白=不停止)',
    timerSet: '设定', timerCancel: '取消',
    sleepMinLabel: '定时关闭（分钟）',
    sleepSet: '设定', sleepCancel: '取消',
    // v11b: 歌詞無効化
    headerSub: '硬盤駆動型音楽播放器',
    // SEO 説明フッター
    footAbout: '关于 MOMO Player',
    footDesc: 'MOMO Player 是一款仅用浏览器即可直接播放本地 HDD 中音乐文件的音乐播放器。无需安装应用、无需注册，支持大规模音乐库管理、歌词显示以及同步歌词 (.lrc)。',
    footTop: 'MOMO Works 首页', footGames: '游戏列表', footTools: '工具列表',
    // v12.05 段6: 直書きをなくすために足したキー（{名前} は tf() で埋める）
    noPlayInBrowser: '此浏览器无法播放',
    enumerating: '正在列出文件… {n} 个',
    errFolderEnum: '文件夹列举错误 [{path}]: {msg}',
    errTagParse: '标签解析错误 [{path}]: {msg}',
    errDbSave: '数据库保存错误 [key={key}]: {msg}',
    errDuration: '时长读取错误 [{path}]',
    diffUnsupported: '差异更新仅适用于支持 File System Access API 的浏览器（Chrome 等）',
    lyricsScanning: '扫描歌词中...',
    lyricsScanDone: '歌词扫描完成（更新 {n} 首）',
    dbResetConfirm: '删除所有音乐库数据并重置？此操作无法撤销。',
    dbResetDone: '数据库已重置',
    folderAlreadyRegistered: '文件夹已注册',
    importing: '📂 正在导入 {name}…',
    errStatus: '❌ 错误: {msg}',
    errFolderAdd: '添加文件夹错误: {msg}',
    updating: '🔄 正在更新 {name}…',
    diffChecking: '🔍 正在检查 {name} 的变化…',
    errDiffScan: '差异更新扫描错误 [{path}]: {msg}',
    diffUpdating: '⚡ 差异更新中: {name} ({i}/{n})',
    diffDone: '差异更新完成：更新 {n} 首',
    diffNoChange: '差异更新完成：无变化',
    errFileGet: '文件读取错误 [{path}]: {msg}',
    readingTags: '正在读取标签… {i}/{n}',
    errFolderScan: '文件夹扫描错误 [{path}]: {msg}',
    durationLoading: '正在后台读取时长...（{n} 首）',
    hasLyricsTitle: '有歌词',
    lyricsDisabledTitle: '无歌词（空 .lrc）',
    errLibRender: '音乐库显示错误 [{path}]: {msg}',
    errUrlResolve: '解析播放 URL 时出错 [{path}]: {msg}',
    errNoUrl: '无法获取播放 URL [{path}]',
    errPlayback: '播放错误 [{path}]: {msg}',
    errFileResolve: '文件解析错误 [{path}]: {msg}',
    lrcMissing: '找不到歌词文件。请用「♪ 歌词扫描」更新歌词标记。',
    variousSuffix: ' 等',
    // v12.05 公開後: 辞書を通していなかった見出し・説明（マウスを乗せたときの文）・取り込み元の表示
    encLabel: '编码:',
    encAuto: '自动',
    encHint: 'FLAC/OGG/Opus 等为 UTF-8，通常无需切换',
    lyricsOffsetLabel: '时间调整:',
    errorLogPrefix: '⚠ 错误日志 (',
    errorLogSuffix: ' 条)',
    errorLogClear: '清除',
    titleShuffle: '随机播放',
    titlePrev: '上一首',
    titleStop: '停止',
    titlePlay: '播放/暂停',
    titleNext: '下一首',
    titleRepeat: '单曲循环',
    titleLyricsToggle: '切换歌词与频谱',
    titleSearchPrev: '上一个结果',
    titleSearchNext: '下一个结果',
    titleDiffUpdate: '仅重新读取上次导入后有变化的文件',
    titleLyricsScan: '重新读取所有文件夹中的 .lrc 并更新歌词标记',
    restoredOne: '📁 已从 {name} 恢复',
    restoredMulti: '📁 已从 {name} 等 {total} 个位置恢复',
    searchPlaceholder: '搜索艺术家 / 专辑 / 曲名…',
    reAddFolder: '重新打开页面后无法读取此文件夹中的歌曲（Chrome / Edge 以外的浏览器）。请在「音乐库管理」中删除该文件夹后重新添加。',
    searching: '搜索中…',
    searchingN: '搜索中… {n} 条',
    searchZero: '0 条',
    importDone: '已读取 {n} 首',
    timerStartInvalid: '开始时间格式错误（例：7:30）',
    timerEndInvalid: '结束时间格式错误（例：8:00）',
    timerSetDone: '定时器已设定: {range}',
    timerRangeSep: '-',
    sleepMin: '{n}分',
    sleepStopped: '定时关闭：已停止',
    sleepCancelled: '定时关闭已取消',
    sleepInvalid: '请输入有效的分钟数',
    sleepSetDone: '定时关闭: {n} 分钟后',
    playlistSaved: '播放列表 {i} 已保存（{n} 项）',
    playlistCleared: '播放列表 {i} 已清除',
    playlistSlotName: '播放列表 {i}',
    playlistNamed: '\'{name}\'',
    playlistRestoredMsg: '{slot}已恢复 ({a} 艺术家・{b} 专辑・{c} 曲目)',
    playlistMissingMsg: '（{n} 首歌曲未找到）',
    noMusicFiles: '⚠ 找不到音乐文件。请通过「音乐库管理」→「添加文件夹」重新导入。',
  },
};
// 案件⑦: 言語の「判定 / モード取得 / 切替(保存ルール)」は共通ルーチン MomoLang(/momo/lib/momo-lang/momo-lang.js)に集約。
// ここはその呼び出し側。MomoLang未ロード時(file://やネット不通)に備え最小限のfallbackだけ持つ。
const SUPPORTED_LANGS = ['ja','en','zh','cat'];
const LANG_APP_ID = 'player';
function _langDetectFallback(){
  try{ const list=(navigator.languages&&navigator.languages.length)?navigator.languages:[navigator.language||'en'];
    for(let i=0;i<list.length;i++){ const l=(list[i]||'').toLowerCase();
      if(l.indexOf('ja')===0)return'ja'; if(l.indexOf('zh')===0)return'zh'; if(l.indexOf('en')===0)return'en'; }
    return'en';
  }catch(e){return'ja';}
}
let catBase = 'ja'; // v11: CAT選択直前の言語
let langMode    = window.MomoLang ? MomoLang.getMode(LANG_APP_ID) : 'auto';
let currentLang = window.MomoLang ? MomoLang.resolve(LANG_APP_ID)
                : (langMode==='auto' ? _langDetectFallback()
                   : (SUPPORTED_LANGS.includes(langMode) ? langMode : _langDetectFallback()));
function t(key) {
  if (currentLang === 'cat') return catSpeak(key);
  return (I18N[currentLang]||I18N.ja)[key] || (I18N.ja)[key] || key;
}
// v12.05 段6: {名前} の入った文を引いて埋める。例 tf('errPlayback', {path, msg})
//   CAT（猫語）では猫の言葉になるが、エラーの手がかり（path・msg）は後ろに残す
function tf(key, vars = {}) {
  if (currentLang === 'cat') {
    const hint = [vars.path, vars.name, vars.msg].filter(v => v !== undefined && v !== '').join(' ');
    return catSpeak(key) + (hint ? ' [' + hint + ']' : '');
  }
  return t(key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}
// v11: CAT（猫語）モード — キーに応じた語彙をランダムに返す
function catSpeak(key) {
  const errorKeys = ['pwError','noRoomError','fullRoomError','kicked',
                     'createErrorEmpty','privateIdRequired'];
  if (/^err/.test(key) || ['lrcMissing','noMusicFiles','timerStartInvalid','timerEndInvalid','sleepInvalid','noPlayInBrowser'].includes(key)) errorKeys.push(key);
  const calmKeys  = ['connecting','reconnecting','waitingGuest','waitingStart'];
  let vocab;
  if (catBase === 'en') {
    if (errorKeys.includes(key)) vocab = ['HISS!','SPIT!','FSSST!'];
    else if (calmKeys.includes(key)) vocab = ['purrrr...','mrrr...','prrr...'];
    else vocab = ['MEOW','meow','mrrrow','mew','NYA!'];
  } else if (catBase === 'zh') {
    if (errorKeys.includes(key)) vocab = ['嘶！','哈！','嘶嘶！'];
    else if (calmKeys.includes(key)) vocab = ['咕噜…','喵…','噜噜…'];
    else vocab = ['喵','喵呜','咪','喵！'];
  } else { // ja（デフォルト）
    if (errorKeys.includes(key)) vocab = ['シャー！','フーッ！','シャシャシャ！'];
    else if (calmKeys.includes(key)) vocab = ['ごろごろ…','にゃ…','ぐるぐる…'];
    else vocab = ['にゃあ','にゃ','にゃーん','みゃお','ニャ！'];
  }
  return vocab[Math.floor(Math.random() * vocab.length)];
}
// v12.05: アーティストが混ざるアルバムの表示名（「先頭 他」）。データの名前に付けるので、CAT でも猫の言葉にせず、直前の言語で出す
function libraryArtistLabel(first) {
  const lang = currentLang === 'cat' ? catBase : currentLang;
  return first + ((I18N[lang] && I18N[lang].variousSuffix) || I18N.ja.variousSuffix);
}
function applyLang() {
  const _langSel = document.getElementById('lang-select');
  if (_langSel) _langSel.value = langMode;
  // サブタイトル: ja/en は "HDD-Bound Music Player"、 zh は "硬盤駆動型音楽播放器"
  // (cat 時は catBase で実体言語を判定)
  const _sub = document.getElementById('left-title-sub');
  if (_sub) {
    const _effLang = currentLang === 'cat' ? catBase : currentLang;
    const _subTxt = (I18N[_effLang] && I18N[_effLang].headerSub) || I18N.ja.headerSub;
    _sub.textContent = _subTxt;
    _sub.classList.toggle('zh', _effLang === 'zh');
  }
  document.getElementById('lmp-title').textContent = t('libraryManagement');
  document.getElementById('lmp-add-btn').textContent = t('addFolder');
  document.getElementById('lmp-update-btn').textContent = t('updateLibrary');
  document.getElementById('lmp-reset-btn').textContent = t('dbReset');
  document.getElementById('initial-msg').textContent = t('noFolder');
  document.getElementById('initial-add-btn').textContent = t('initialAdd');
  document.getElementById('library-manage-btn').textContent = t('libraryManagement');
  document.getElementById('btn-clear-selection').textContent = t('clearSelection');
  document.querySelector('#left-header h2').textContent = t('folder');
  document.querySelector('#center-header h2').textContent = t('library');
  // 再生中でない場合のみ初期テキストを更新
  if (!state.isPlaying && state.currentIndex === -1) {
    document.getElementById('meta-title').textContent = t('selectPrompt');
  }
  // 中央ペインの空メッセージを現在の状態に合わせて更新
  const libEmpty = document.getElementById('library-empty');
  if (libEmpty) {
    if (state.selectedFolders.size === 0 && state.allFiles.length > 0) {
      libEmpty.textContent = t('selectFolder');
    } else {
      libEmpty.textContent = t('noTracks');
    }
  }
  // playlist-countを現在の曲数で更新
  const pc = document.getElementById('playlist-count');
  if (pc) {
    const n = state.playlist ? state.playlist.length : 0;
    pc.textContent = t('playlistCount').replace('N', n);
  }
  updateBannerText();
  updateSelectionCounts();
  // v9m: 切り替えボタンの表示を言語に合わせて更新
  if (typeof updateLyricsToggleBtn === 'function') updateLyricsToggleBtn();
  // v9p4: 差分更新・歌詞スキャン・検索box・EQリセットの多言語化
  const diffBtn2 = document.getElementById('lmp-diff-btn');
  if (diffBtn2) diffBtn2.textContent = t('diffUpdateBtn');
  const lyricsScanBtn2 = document.getElementById('lmp-lyrics-scan-btn');
  if (lyricsScanBtn2) lyricsScanBtn2.textContent = t('lyricsScanBtn');
  const searchInput = document.getElementById('library-search-input');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  const eqResetBtn = document.getElementById('eq-reset');
  if (eqResetBtn) eqResetBtn.textContent = t('eqReset');
  // v10: 歌詞リセットボタン
  // v10b: プレイリストボタン・パネルタイトル
  const plBtn = document.getElementById('btn-playlist');
  if (plBtn) plBtn.textContent = t('playlistBtn');
  const pspTitle = document.getElementById('psp-title');
  if (pspTitle) pspTitle.textContent = t('playlistBtn');
  if (typeof renderPlaylistSlotsPanel === 'function') renderPlaylistSlotsPanel();
  // v10c: タイマーパネルラベル更新
  const el = (id) => document.getElementById(id);
  if (el('timer-start-label')) el('timer-start-label').textContent = t('timerStartLabel');
  if (el('timer-end-label')) el('timer-end-label').textContent = t('timerEndLabel');
  if (el('timer-set-btn')) el('timer-set-btn').textContent = t('timerSet');
  if (el('timer-cancel-btn')) el('timer-cancel-btn').textContent = t('timerCancel');
  if (el('sleep-min-label')) el('sleep-min-label').textContent = t('sleepMinLabel');
  if (el('sleep-set-btn')) el('sleep-set-btn').textContent = t('sleepSet');
  if (el('sleep-cancel-btn')) el('sleep-cancel-btn').textContent = t('sleepCancel');
  // v12.05 公開後: 辞書を通していなかった見出し・説明（マウスを乗せたときの文）
  if (el('encoding-switcher-label')) { el('encoding-switcher-label').textContent = t('encLabel'); el('encoding-switcher-label').title = t('encHint'); }
  if (el('enc-select')) el('enc-select').options[0].textContent = t('encAuto');
  if (el('lyrics-offset-label')) el('lyrics-offset-label').textContent = t('lyricsOffsetLabel');
  const _errLbl = el('error-log-label');  // 「⚠ エラーログ (」＋件数＋「件)」の3つの部品（件数の span は残す）
  if (_errLbl && _errLbl.childNodes.length === 3) { _errLbl.childNodes[0].nodeValue = t('errorLogPrefix'); _errLbl.childNodes[2].nodeValue = t('errorLogSuffix'); }
  if (el('error-log-clear')) el('error-log-clear').textContent = t('errorLogClear');
  [['btn-shuf','titleShuffle'],['btn-prev','titlePrev'],['btn-stop','titleStop'],['btn-play','titlePlay'],['btn-next','titleNext'],['btn-rep','titleRepeat'],
   ['lyrics-toggle-btn','titleLyricsToggle'],['search-prev-btn','titleSearchPrev'],['search-next-btn','titleSearchNext'],['lmp-lyrics-scan-btn','titleLyricsScan']]
    .forEach(([id, key]) => { if (el(id)) el(id).title = t(key); });
  if (el('lmp-diff-btn')) el('lmp-diff-btn').title = hasFSA ? t('titleDiffUpdate') : t('diffUnsupported');
  // 表示したときの言語のまま残っていた部品を書き直す
  document.querySelectorAll('.lib-lyrics-icon').forEach(e => { e.title = t('hasLyricsTitle'); });
  document.querySelectorAll('.lib-lyrics-disabled-icon').forEach(e => { e.title = t('lyricsDisabledTitle'); });
  document.querySelectorAll('.lib-no-play-icon').forEach(e => { e.title = t('noPlayInBrowser'); });
  document.querySelectorAll('.fmt-check.no-playback').forEach(e => { e.title = t('noPlayInBrowser'); });
  if (el('library-manage-panel-inner') && el('library-manage-panel-inner').style.display === 'block') renderLmpFolderList();
  const _cur = state.playlist[state.currentIndex];
  if (_cur && el('meta-extra') && el('meta-extra').style.display === 'block') { clearExtraTags(); loadExtraTags(_cur); }
  // SEO 説明フッター
  // v12.05: ライブラリの「先頭 他」を言語に合わせて書き直す（選択のキーは変えない）
  document.querySelectorAll('.lib-artist-row[data-multi-first]').forEach(row => {
    const nameEl = row.querySelector('.lib-artist-name');
    if (nameEl) nameEl.textContent = libraryArtistLabel(row.dataset.multiFirst);
  });
  if (window.MomoAbout) MomoAbout.apply(currentLang);  // 説明欄（lib/momo-about.js）
}
// v12.01: 言語切替ハンドラ（<select onchange> から呼ばれる）
// 案件⑦: 保存ルール(ローカルモード+明示のみ共有momoLang)は共通ルーチンに委譲。catBase/applyLangはアプリ固有。
function onLangChange(mode) {
  if (mode === 'cat' && currentLang !== 'cat') catBase = currentLang; // CAT直前の言語を保存
  langMode = mode;
  currentLang = window.MomoLang ? MomoLang.setMode(LANG_APP_ID, mode)
              : (mode==='auto' ? _langDetectFallback()
                 : (SUPPORTED_LANGS.includes(mode) ? mode : _langDetectFallback()));
  const _langSel = document.getElementById('lang-select');
  if (_langSel) _langSel.value = langMode;
  applyLang();
}
