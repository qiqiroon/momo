/* MOMO Lyrics — i18n.js
 * 責務: 多言語辞書(I18N)・現在言語(curLang)管理・applyLang()のDOM反映。
 *       4言語対応: ja / en / zh / cat (CATは動的猫語生成)
 * 対応: 多言語仕様 i18n-spec-v1.0.md / cat-lang-spec.txt (要件: 全要件の表示切替)
 */

(function () {
    'use strict';

    window.MOMO = window.MOMO || {};
    MOMO.state = MOMO.state || {};
    MOMO.i18n = MOMO.i18n || {};

    const I18N = {
        ja: {
            breadcrumb: "MOMO Lyrics",
            headerSub: "Lyric Meta-Data Manager",
            tabFolder: "フォルダ一括処理",
            tabSearch: "個別検索保存",
            tabPlay: "プレイ",
            folderLabel: "フォルダ一括処理",
            folderDesc: "選択したフォルダ内の音楽ファイル(MP3/M4A/FLAC)を解析し、歌詞を自動保存します。",
            startBtn: "フォルダを選択して開始",
            searchLabel: "個別検索・保存",
            playLabel: "プレイモード",
            logInitMsg: "待機中...",
            searchInitMsg: "キーワードを入力して検索してください。",
            searchPlaceholder: "曲名 アーティスト名",
            searchBtn: "検索",
            footerBack: "MOMO Works トップ",
            startMsg: "処理を開始しました。",
            fileCount: "対象ファイル: {n} 件",
            waiting: "5秒待機中...",
            finishMsg: "すべての処理が終了しました。",
            searching: "検索中...",
            noResults: "歌詞が見つかりませんでした。",
            saveBtn: "保存",
            previewBtn: "プレビュー",
            previewOpenBtn: "プレビュー▼",
            previewCloseBtn: "プレビュー▲",
            anal: "解析: ",
            found: "保存: ",
            fail: "未検出",
            skipExisting: "スキップ: 既存 ",
            addInfoLabel: "曲名・アーティスト情報を0秒に追加",
            registerLibrary: "音楽フォルダを登録",
            openLibrary: "ライブラリを開く",
            changeLibrary: "変更",
            openHint: "※音楽ライブラリのルートフォルダを登録すると、フォルダツリーから歌詞(.lrc/.txt)を選んで開けます。同名の音源は自動的に読み込まれます。",
            libEmpty: "(空)",
            libPermDenied: "ライブラリへのアクセスが拒否されました。",
            chooseAudio: "音源ファイルを選択",
            historyEmpty: "ダウンロード済み歌詞はここに表示されます",
            labelCurrentLine: "現在行:",
            labelApplyFollowing: "この行以後全部反映",
            labelOneLinePlay: "1行づつ再生",
            titleToggleHint: "1行目をタイトルにする(0秒固定)",
            disableUnavailable: "この歌詞はファイルとして保存されていないため無効化できません",
            saveBtn2: "保存",
            saved: "保存しました",
            saveFailed: "保存失敗",
            confirmOverwrite: "「{name}」を上書きします。よろしいですか?",
            discardChanges: "未保存の変更があります。破棄して切り替えますか?",
            tapBtn: "TAP",
            undoTap: "Undo",
            tapProgress: "{cur} / {total} 行",
            diffTitle: "未保存の変更",
            diffLines: "タイミング変更行: {n} 行",
            diffNone: "変更なし",
            infoTitlePh: "曲名",
            infoArtistPh: "アーティスト",
            addInfoBtn: "追加",
            searchPlaceholderV13: "曲名 / アーティスト",
            disableBtn: "無効化",
            confirmDisable: "「{name}」を空ファイルで上書き（無効化）します。よろしいですか?",
            disabled: "無効化しました",
            pickFolder: "フォルダを選択",
            folderHint: "音楽ファイル（MP3/M4A/FLAC など）が入っているフォルダを選ぶと、全曲が一覧に出ます。曲を選ぶと、歌詞があればプレイ、テキストだけなら TAP で時間を付けられます。",
            tabBatch: "フォルダ歌詞一括準備",
            tabSong: "一曲ごとに準備・歌詞調整",
            noSongSelected: "一覧から曲を選んでください。",
            autoImport: "歌詞自動準備",
            selectImport: "歌詞選択準備",
            cancelBatch: "中止",
            overwriteLabel: "既存の歌詞ファイルを上書きする（1曲ずつ確認）",
            importOne: "この曲の歌詞を準備",
            kindExisting: "既存",
            kindNew: "新規",
            kindText: "テキストのみ",
            kindNone: "歌詞なし",
            kindDisabled: "無効",
            scanning: "読み込み中... {cur} / {total}",
            songCount: "{n} 曲",
            noSongs: "このフォルダには音楽ファイルがありません。",
            noLyricsMsg: "この曲には歌詞がありません。「この曲の歌詞を準備」で準備できます。",
            candTitle: "歌詞の候補を選んでください",
            candNone: "候補なし（歌詞を追加しない）",
            candStop: "一括準備を中止",
            candUse: "この歌詞を使う",
            candSourceHead: "歌詞を準備する曲",
            propFile: "ファイル名",
            propTitle: "曲名",
            propArtist: "アーティスト",
            propAlbum: "アルバム",
            propTrack: "トラック",
            propDuration: "長さ",
            propState: "歌詞の状態",
            candNotFound: "歌詞の候補が見つかりませんでした。",
            confirmOverwriteLyrics: "「{name}」はすでにあります。上書きしてよいですか?",
            logOverwriteDeclined: "スキップ: 上書きしない ",
            logCandNone: "候補なし: 追加しない ",
            logStopped: "中止しました。",
            importDone: "準備しました",
            timeInputInvalid: "時刻は 01:23.45 か 83.45 の形で入力してください",
            needChrome: "Chrome または Edge を使用してください。",
            readError: "読み込みエラー",
            footAbout: "MOMO Lyrics について",
            footDesc: "MOMO Lyrics は、楽曲の歌詞メタデータをブラウザだけで一括管理できるツールです。フォルダ内の音楽ファイル(MP3/M4A/FLAC)のタグ情報などから歌詞を自動保存できるほか、同期歌詞(.lrc)の作成・編集や、再生に合わせて行をタップしてタイミングを付ける TAP 入力にも対応しています。アカウント登録もインストールも不要で、データはお使いの端末内に残ります。",
            footTop: "MOMO Works トップ",
            footGames: "ゲーム一覧",
            footTools: "ツール一覧"
        },
        en: {
            breadcrumb: "MOMO Lyrics",
            headerSub: "Lyric Meta-Data Manager",
            tabFolder: "Batch Processing",
            tabSearch: "Manual Search",
            tabPlay: "Play",
            folderLabel: "Folder Batch Processing",
            folderDesc: "Analyze audio files in the selected folder and auto-save lyrics.",
            startBtn: "Select Folder & Start",
            searchLabel: "Manual Lyrics Search",
            playLabel: "Play Mode",
            logInitMsg: "Waiting...",
            searchInitMsg: "Enter a keyword to search.",
            searchPlaceholder: "Title, Artist",
            searchBtn: "Search",
            footerBack: "MOMO Works Home",
            startMsg: "Process started.",
            fileCount: "Files found: {n}",
            waiting: "Waiting 5s...",
            finishMsg: "All completed.",
            searching: "Searching...",
            noResults: "Not found.",
            saveBtn: "Save",
            previewBtn: "Preview",
            previewOpenBtn: "Preview ▼",
            previewCloseBtn: "Preview ▲",
            anal: "Analyzing: ",
            found: "Saved: ",
            fail: "Not Found",
            skipExisting: "Skipped: Exists ",
            addInfoLabel: "Add title/artist info at 0s",
            registerLibrary: "Register music folder",
            openLibrary: "Open library",
            changeLibrary: "Change",
            openHint: "Register your music library root folder. You can then pick lyrics (.lrc/.txt) from the folder tree, and matching audio files are loaded automatically.",
            libEmpty: "(empty)",
            libPermDenied: "Access to the library was denied.",
            chooseAudio: "Choose audio file",
            historyEmpty: "Downloaded lyrics will appear here",
            labelCurrentLine: "Current line:",
            labelApplyFollowing: "Apply to this line and all after",
            labelOneLinePlay: "Play one line at a time",
            titleToggleHint: "Use first line as title (fixed at 0s)",
            disableUnavailable: "This lyric is not saved as a file, so it cannot be disabled",
            saveBtn2: "Save",
            saved: "Saved",
            saveFailed: "Save failed",
            confirmOverwrite: "Overwrite \"{name}\"?",
            discardChanges: "You have unsaved changes. Discard and switch?",
            tapBtn: "TAP",
            undoTap: "Undo",
            tapProgress: "{cur} / {total} lines",
            diffTitle: "Unsaved changes",
            diffLines: "Retimed lines: {n}",
            diffNone: "No changes",
            infoTitlePh: "Title",
            infoArtistPh: "Artist",
            addInfoBtn: "Add",
            searchPlaceholderV13: "Title / Artist",
            disableBtn: "Disable",
            confirmDisable: "Overwrite \"{name}\" with an empty file (disable)?",
            disabled: "Disabled",
            pickFolder: "Select folder",
            folderHint: "Select a folder with audio files (MP3/M4A/FLAC etc.) to list every song. Pick a song to play its lyrics, or TAP timings for text-only lyrics.",
            tabBatch: "Batch lyrics preparation",
            tabSong: "Per-song preparation & timing",
            noSongSelected: "Pick a song from the list.",
            autoImport: "Auto-prepare lyrics",
            selectImport: "Prepare with selection",
            cancelBatch: "Stop",
            overwriteLabel: "Overwrite existing lyric files (confirm each)",
            importOne: "Prepare lyrics for this song",
            kindExisting: "Existing",
            kindNew: "New",
            kindText: "Text only",
            kindNone: "No lyrics",
            kindDisabled: "Disabled",
            scanning: "Loading... {cur} / {total}",
            songCount: "{n} songs",
            noSongs: "No audio files in this folder.",
            noLyricsMsg: "This song has no lyrics. Use \"Prepare lyrics for this song\" to prepare them.",
            candTitle: "Choose lyrics",
            candNone: "None (don't add lyrics)",
            candStop: "Stop batch preparation",
            candUse: "Use these lyrics",
            candSourceHead: "Song to prepare lyrics for",
            propFile: "File",
            propTitle: "Title",
            propArtist: "Artist",
            propAlbum: "Album",
            propTrack: "Track",
            propDuration: "Length",
            propState: "Lyrics",
            candNotFound: "No lyrics candidates found.",
            confirmOverwriteLyrics: "\"{name}\" already exists. Overwrite it?",
            logOverwriteDeclined: "Skipped: not overwritten ",
            logCandNone: "None chosen: not added ",
            logStopped: "Stopped.",
            importDone: "Prepared",
            timeInputInvalid: "Enter a time like 01:23.45 or 83.45",
            needChrome: "Please use Chrome or Edge.",
            readError: "Read error",
            footAbout: "About MOMO Lyrics",
            footDesc: "MOMO Lyrics is a browser tool for managing song lyric metadata in bulk. It can automatically save lyrics from the tag information of the audio files (MP3/M4A/FLAC) in a folder, and it also supports creating and editing synced lyrics (.lrc) as well as TAP input, where you tap each line in time with playback to set its timing. No account or installation is required, and your data stays on your own device.",
            footTop: "MOMO Works Home",
            footGames: "Games",
            footTools: "Tools"
        },
        zh: {
            breadcrumb: "MOMO Lyrics",
            headerSub: "歌詞元数据管理器",
            tabFolder: "文件夹批量处理",
            tabSearch: "手动搜索保存",
            tabPlay: "播放",
            folderLabel: "文件夹批量处理",
            folderDesc: "解析所选文件夹中的音频文件并自动保存歌词。",
            startBtn: "选择文件夹并开始",
            searchLabel: "手动搜索・保存",
            playLabel: "播放模式",
            logInitMsg: "等待中...",
            searchInitMsg: "请输入关键词进行搜索。",
            searchPlaceholder: "歌名、歌手名",
            searchBtn: "搜索",
            footerBack: "MOMO Works 首页",
            startMsg: "已开始处理。",
            fileCount: "目标文件: {n} 件",
            waiting: "等待5秒...",
            finishMsg: "处理完成。",
            searching: "正在搜索...",
            noResults: "未找到歌词。",
            saveBtn: "保存",
            previewBtn: "预览",
            previewOpenBtn: "预览▼",
            previewCloseBtn: "预览▲",
            anal: "解析: ",
            found: "保存: ",
            fail: "未找到",
            skipExisting: "跳过: 已存在 ",
            addInfoLabel: "在0秒位置添加歌名・歌手信息",
            registerLibrary: "注册音乐文件夹",
            openLibrary: "打开音乐库",
            changeLibrary: "更改",
            openHint: "注册音乐库根文件夹后，可从文件夹树中选择歌词(.lrc/.txt)文件。同名音频文件会自动加载。",
            libEmpty: "(空)",
            libPermDenied: "音乐库访问被拒绝。",
            chooseAudio: "选择音频文件",
            historyEmpty: "下载的歌词将显示在这里",
            labelCurrentLine: "当前行:",
            labelApplyFollowing: "应用到本行及之后所有行",
            labelOneLinePlay: "逐行播放",
            titleToggleHint: "将第一行作为标题(固定为0秒)",
            disableUnavailable: "该歌词未保存为文件，无法停用",
            saveBtn2: "保存",
            saved: "已保存",
            saveFailed: "保存失败",
            confirmOverwrite: "覆盖「{name}」吗?",
            discardChanges: "有未保存的更改。放弃并切换吗?",
            tapBtn: "TAP",
            undoTap: "撤销",
            tapProgress: "{cur} / {total} 行",
            diffTitle: "未保存的更改",
            diffLines: "时间更改行: {n} 行",
            diffNone: "无更改",
            infoTitlePh: "歌名",
            infoArtistPh: "歌手",
            addInfoBtn: "添加",
            searchPlaceholderV13: "歌名 / 歌手",
            disableBtn: "禁用",
            confirmDisable: "用空文件覆盖「{name}」(禁用)吗?",
            disabled: "已禁用",
            pickFolder: "选择文件夹",
            folderHint: "选择包含音频文件（MP3/M4A/FLAC 等）的文件夹，即可列出全部歌曲。选中歌曲后，有歌词即可播放，仅有文本时可用 TAP 添加时间。",
            tabBatch: "文件夹歌词批量准备",
            tabSong: "单曲准备・歌词调整",
            noSongSelected: "请从列表中选择歌曲。",
            autoImport: "自动准备歌词",
            selectImport: "选择准备歌词",
            cancelBatch: "停止",
            overwriteLabel: "覆盖已有歌词文件（逐个确认）",
            importOne: "准备此曲歌词",
            kindExisting: "已有",
            kindNew: "新增",
            kindText: "仅文本",
            kindNone: "无歌词",
            kindDisabled: "已停用",
            scanning: "读取中... {cur} / {total}",
            songCount: "{n} 首",
            noSongs: "此文件夹中没有音频文件。",
            noLyricsMsg: "此曲没有歌词。可用「准备此曲歌词」准备。",
            candTitle: "请选择歌词",
            candNone: "无（不添加歌词）",
            candStop: "停止批量准备",
            candUse: "使用此歌词",
            candSourceHead: "要准备歌词的歌曲",
            propFile: "文件名",
            propTitle: "曲名",
            propArtist: "艺术家",
            propAlbum: "专辑",
            propTrack: "音轨",
            propDuration: "时长",
            propState: "歌词状态",
            candNotFound: "未找到歌词候选。",
            confirmOverwriteLyrics: "「{name}」已存在。要覆盖吗?",
            logOverwriteDeclined: "跳过: 不覆盖 ",
            logCandNone: "无候选: 不添加 ",
            logStopped: "已停止。",
            importDone: "已准备",
            timeInputInvalid: "请按 01:23.45 或 83.45 的格式输入时间",
            needChrome: "请使用 Chrome 或 Edge。",
            readError: "读取错误",
            footAbout: "关于 MOMO Lyrics",
            footDesc: "MOMO Lyrics 是一款仅在浏览器中即可批量管理歌曲歌词元数据的工具。可从文件夹内音频文件(MP3/M4A/FLAC)的标签信息等自动保存歌词，还支持创建和编辑同步歌詞(.lrc)，以及随播放点击每一行来设置时间的 TAP 输入。无需注册账号或安装，数据保留在您的设备中。",
            footTop: "MOMO Works 首页",
            footGames: "游戏列表",
            footTools: "工具列表"
        }
    };

    // CAT(猫語)モード: 動的生成で辞書を持たない (cat-lang-spec.txt 3-1参照)
    // エラー系/待機系/その他の3種に分類し、ベース言語(catBase)により語彙を切替
    const ERROR_KEYS = new Set([
        'fail', 'noResults', 'saveFailed'
    ]);
    const CALM_KEYS = new Set([
        'waiting', 'searching', 'logInitMsg', 'searchInitMsg', 'historyEmpty', 'startMsg', 'anal'
    ]);

    function catSpeak(key, base) {
        let vocab;
        if (base === 'en') {
            if (ERROR_KEYS.has(key)) vocab = ['HISS!', 'SPIT!', 'FSSST!'];
            else if (CALM_KEYS.has(key)) vocab = ['purrrr...', 'mrrr...', 'prrr...'];
            else vocab = ['MEOW', 'meow', 'mrrrow', 'mew', 'NYA!'];
        } else if (base === 'zh') {
            if (ERROR_KEYS.has(key)) vocab = ['喵!', '咪!', '喵喵!'];
            else if (CALM_KEYS.has(key)) vocab = ['咕噜咕噜…', '咪…', '呼噜…'];
            else vocab = ['喵', '喵喵', '咪', '喵!'];
        } else {
            if (ERROR_KEYS.has(key)) vocab = ['シャー!', 'フーッ!', 'シャシャシャ!'];
            else if (CALM_KEYS.has(key)) vocab = ['ごろごろ…', 'にゃ…', 'ぐるぐる…'];
            else vocab = ['にゃあ', 'にゃ', 'にゃーん', 'みゃお', 'ニャ!'];
        }
        return vocab[Math.floor(Math.random() * vocab.length)];
    }

    // 案件⑦: 言語の「判定 / モード取得 / 切替(保存ルール)」は共通ルーチン MomoLang
    // (/momo/lib/momo-lang/momo-lang.js) に集約。ここはその呼び出し側。
    // MomoLang 未ロード時(file:// やネット不通)に備えた最小限の fallback だけ持つ。
    const SUPPORTED_LANGS = ['ja', 'en', 'zh', 'cat'];
    const LANG_APP_ID = 'lyrics';

    function _langDetectFallback() {
        try {
            const list = (navigator.languages && navigator.languages.length)
                ? navigator.languages
                : [navigator.language || 'en'];
            for (let i = 0; i < list.length; i++) {
                const l = (list[i] || '').toLowerCase();
                if (l.indexOf('ja') === 0) return 'ja';
                if (l.indexOf('zh') === 0) return 'zh';
                if (l.indexOf('en') === 0) return 'en';
            }
            return 'en';
        } catch (e) { return 'ja'; }
    }

    // 言語モード(auto/ja/en/zh/cat) と 表示言語(ja/en/zh/cat) を分けて保持
    MOMO.state.langMode = window.MomoLang
        ? MomoLang.getMode(LANG_APP_ID)
        : 'auto';
    MOMO.state.curLang = window.MomoLang
        ? MomoLang.resolve(LANG_APP_ID)
        : (MOMO.state.langMode === 'auto'
            ? _langDetectFallback()
            : (SUPPORTED_LANGS.includes(MOMO.state.langMode) ? MOMO.state.langMode : _langDetectFallback()));

    // CATモード選択前の言語を記憶（語彙切替のベースに使用） — アプリ固有
    MOMO.state.catBase = (() => {
        try {
            const b = localStorage.getItem('momoCatBase');
            return ['ja', 'en', 'zh'].includes(b) ? b : 'ja';
        } catch (e) { return 'ja'; }
    })();

    // 現在辞書の取得: CATモードでは各アクセス時に動的生成、他言語は静的
    function get() {
        const lang = MOMO.state.curLang;
        if (lang === 'cat') {
            // 動的 Proxy：プロパティアクセスのたびに catSpeak() を呼ぶ
            // プレースホルダ({n}/{name}等)は含まないため置換もそのまま動作する
            const base = MOMO.state.catBase;
            return new Proxy({}, {
                get(target, prop) {
                    if (typeof prop !== 'string') return undefined;
                    return catSpeak(prop, base);
                }
            });
        }
        return I18N[lang] || I18N.ja;
    }

    // 言語適用（各DOM要素のテキストを更新）
    function apply() {
        const d = get();
        const setText = (id, text) => {
            const el = document.getElementById(id);
            if (el) el.textContent = text;
        };
        setText('breadcrumb-current', d.breadcrumb);
        // v2.03: サブタイトルは猫語にしない。元が中国語なら中国語、日本語・英語なら英語
        const subLang = MOMO.state.curLang === 'cat'
            ? (MOMO.state.catBase === 'zh' ? 'zh' : 'en')
            : MOMO.state.curLang;
        setText('header-sub', (I18N[subLang] || I18N.en).headerSub);
        // v2.00: サブタイトル zh 用フォントスタック切替 (仕様書 §4.1)
        const subEl = document.getElementById('header-sub');
        if (subEl) subEl.classList.toggle('zh', subLang === 'zh');
        setText('tab-folder', d.tabFolder);
        setText('tab-search', d.tabSearch);
        setText('tab-play', d.tabPlay);
        setText('folder-label', d.folderLabel);
        setText('folder-desc', d.folderDesc);
        setText('startBtn', d.startBtn);
        setText('search-label', d.searchLabel);
        setText('play-label', d.playLabel);
        setText('log-init-msg', d.logInitMsg);
        setText('search-init-msg', d.searchInitMsg);
        const q = document.getElementById('query');
        if (q) q.placeholder = d.searchPlaceholder;
        setText('searchBtn', d.searchBtn);
        setText('label-add-info-folder', d.addInfoLabel);
        setText('label-add-info-search', d.addInfoLabel);
        // v1.13: プレイ画面トグルは削除済み(label-add-info-play は存在しない)
        // 新UI要素
        const titleInput = document.getElementById('info-title-input');
        const artistInput = document.getElementById('info-artist-input');
        if (titleInput) titleInput.placeholder = d.infoTitlePh || 'Title';
        if (artistInput) artistInput.placeholder = d.infoArtistPh || 'Artist';
        setText('addInfoBtn', d.addInfoBtn || 'Add');
        const qInput = document.getElementById('query');
        if (qInput && d.searchPlaceholderV13) qInput.placeholder = d.searchPlaceholderV13;
        // v1.17: ライブラリ登録ボタン群
        setText('registerLibraryBtn', d.registerLibrary);
        setText('openLibraryBtn', d.openLibrary);
        setText('changeLibraryBtn', d.changeLibrary);
        setText('open-hint', d.openHint);
        setText('chooseAudioBtn', d.chooseAudio);
        // v2.07: 1画面化で増えた表示
        setText('pickFolderBtn', d.pickFolder);
        setText('folder-hint', d.folderHint);
        setText('tab-batch', d.tabBatch);
        setText('tab-song', d.tabSong);
        setText('autoImportBtn', d.autoImport);
        setText('selectImportBtn', d.selectImport);
        setText('cancelBatchBtn', d.cancelBatch);
        setText('label-overwrite', d.overwriteLabel);
        setText('importOneBtn', d.importOne);
        if (MOMO.songs && typeof MOMO.songs.renderList === 'function') MOMO.songs.renderList();
        if (MOMO.songs && typeof MOMO.songs.refreshHead === 'function') MOMO.songs.refreshHead();
        if (MOMO.help && typeof MOMO.help.apply === 'function') MOMO.help.apply();
        setText('history-empty-msg', d.historyEmpty);
        setText('label-current-line', d.labelCurrentLine);
        // v2.02: 全体オフセット / offsetタグ保存 は廃止。代わりのチェックボックス2つ。
        setText('label-apply-following', d.labelApplyFollowing);
        setText('label-one-line-play', d.labelOneLinePlay);
        setText('saveLyricsBtn', d.saveBtn2);
        setText('tapBtn', d.tapBtn);
        setText('undoTapBtn', d.undoTap);

        if (window.MomoAbout) MomoAbout.apply(MOMO.state.curLang);  // 説明欄（lib/momo-about.js）

        // 案件⑦: select の value は langMode (auto を含む) に合わせる
        document.querySelectorAll('.lang-select').forEach(s => {
            s.value = MOMO.state.langMode;
        });

        // html lang 属性を更新（アクセシビリティ）
        document.documentElement.lang =
            MOMO.state.curLang === 'zh' ? 'zh-Hans' :
            MOMO.state.curLang === 'cat' ? (MOMO.state.catBase === 'zh' ? 'zh-Hans' : MOMO.state.catBase) :
            MOMO.state.curLang;

        // 動的描画が必要なビューを再描画
        if (MOMO.play && typeof MOMO.play.renderHistoryList === 'function') {
            MOMO.play.renderHistoryList();
        }
        if (MOMO.tap && typeof MOMO.tap.updateTapProgress === 'function') {
            MOMO.tap.updateTapProgress();
        }
        if (MOMO.play && typeof MOMO.play.updateDiffBanner === 'function') {
            MOMO.play.updateDiffBanner();
        }
        // v2.02: 歌詞行のタイトル印の説明文 と 無効化ボタンのラベルも言語に追従させる
        if (MOMO.play && typeof MOMO.play.renderLyricsView === 'function') {
            MOMO.play.renderLyricsView();
        }
        if (MOMO.play && typeof MOMO.play.updateDisableBtn === 'function') {
            MOMO.play.updateDisableBtn();
        }
    }

    // 言語切替ハンドラ（<select> からも app.js からも使う想定）
    // 案件⑦: mode = auto/ja/en/zh/cat。保存ルール(ローカルモード+明示のみ共有 momoLang)
    // は共通ルーチン MomoLang に委譲。catBase / apply はアプリ固有なのでここで扱う。
    function setLang(mode) {
        const MODES = ['auto', 'ja', 'en', 'zh', 'cat'];
        if (!MODES.includes(mode)) return;
        // CAT 選択時は直前言語を catBase に保存
        if (mode === 'cat' && MOMO.state.curLang !== 'cat') {
            MOMO.state.catBase = MOMO.state.curLang;
            try { localStorage.setItem('momoCatBase', MOMO.state.catBase); } catch (e) {}
        }
        MOMO.state.langMode = mode;
        MOMO.state.curLang = window.MomoLang
            ? MomoLang.setMode(LANG_APP_ID, mode)
            : (mode === 'auto'
                ? _langDetectFallback()
                : (SUPPORTED_LANGS.includes(mode) ? mode : _langDetectFallback()));
        apply();
    }

    MOMO.i18n.I18N = I18N;
    MOMO.i18n.get = get;
    MOMO.i18n.apply = apply;
    MOMO.i18n.setLang = setLang;
})();
