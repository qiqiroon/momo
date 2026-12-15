/* MOMO Lyrics — help.js
 * v2.07c (改修26121518) で新設。
 * 責務: 右上の HELP ボタンと、使い方の窓（1. 目的 / 2. 使い方の流れ / 3. 機能の説明）。
 *   - 文は ja / en / zh の3つ。猫語（CAT）のときは、元にした言語（catBase）で出す。
 *   - 3. は機能の名前の一覧。押すとその説明が開く（<details>）。
 * v2.07d (改修26121519): 1・2・3 の見出しも畳んで置き、押すと開く。
 *   猫語（CAT）のときは、題名・見出し・機能の名前・説明をすべて鳴き声にする。
 *   鳴き声の数は元の文の長さに合わせ、同じ文からはいつも同じ鳴き声になる（開き直しても変わらない）。
 *   言葉のもと（catBase）で鳴き声を使い分ける（i18n.js の猫語と同じ語彙）。
 */

MOMO.help = (function () {
    'use strict';

    const PLAYER_URL = '/momo/tools/player/';

    const TEXT = {
        ja: {
            btn: 'HELP',
            title: 'MOMO Lyrics の使い方',
            close: '閉じる',
            h1: '1. 目的',
            purpose: [
                'MOMO Lyrics は、パソコンの中の音楽ファイル（MP3 など）に、時間の付いた歌詞ファイル（LRC）を準備するための道具です。歌詞ファイルを自動で準備することも、手元の歌詞のテキストに時間を付けて作ることもできます。',
                'LRC は、歌詞の各行の頭に「[01:23.45]」のような時刻を書いた、ただのテキストファイルです。対応したプレイヤーで曲を流すと、いま歌っている行が曲に合わせて光ったり、流れたりします。',
                'このアプリは、LRC を<b>音楽ファイルと同じ名前で、同じフォルダ</b>に作ります（例：「01 曲名.mp3」なら「01 曲名.lrc」）。この置き方なら、プレイヤーが歌詞を自動で見つけます。',
                'できた LRC は、<a href="' + PLAYER_URL + '" target="_blank" rel="noopener">MOMO Player</a> や、LRC に対応した音楽プレイヤー（たとえば Windows の AIMP・MusicBee、追加の部品を入れた foobar2000、Android の Poweramp、ソニーのウォークマン（対応機種）など）で表示できます。'
            ],
            h2: '2. 使い方の流れ',
            flowA: '歌詞ファイルを自動で準備する',
            flowAsteps: [
                '「フォルダを選択」で、音楽ファイルの入ったフォルダ（アルバム1枚分など）を選びます。全曲が一覧に出ます。',
                '「フォルダ歌詞一括準備」のタブで「歌詞自動準備」か「歌詞選択準備」を押し、歌詞の無い曲にまとめて歌詞ファイルを準備します。',
                '一覧から曲を選ぶと「一曲ごとに準備・歌詞調整」のタブに切り替わります。曲を流しながら、歌詞が合っているかを確かめます。',
                'ずれている行は「現在行」の ±ボタンや時刻の欄で直し、「保存」を押します。'
            ],
            flowB: '手元の歌詞のテキストから作る',
            flowBsteps: [
                '歌詞を1行ずつ書いたテキストを、音楽ファイルと同じ名前の .txt にして同じフォルダに置きます（例：「01 曲名.txt」）。',
                'フォルダを選び、一覧で「テキストのみ」の曲を選びます。',
                '曲を流し、各行を歌い始めるところで「TAP」（またはスペースキー）を押して時間を付けます。',
                '細かいずれを ±ボタンで直し、「保存」を押すと LRC ができます。'
            ],
            note: 'パソコンの Chrome か Edge で使ってください（フォルダの読み書きに、これらのブラウザの機能を使います）。音楽ファイルそのものを外へ送ることはありません。',
            h3: '3. 機能の説明',
            h3hint: '名前を押すと説明が開きます。',
            groups: [
                { name: '画面の上', items: [
                    ['HELP', 'この説明を開きます。'],
                    ['言語の切り替え', '表示の言葉を Auto（端末の言葉）・日本語・EN・中文・CAT（猫語）から選びます。選んだ言葉は次に開いた時も使われます。'],
                    ['フォルダを選択', '音楽ファイル（MP3・M4A・FLAC・WAV・OGG）の入ったフォルダを選びます。初めて選ぶ時は、ブラウザが「このフォルダの読み書きを許可するか」を聞くので許可してください。選び直すと、そのフォルダの一覧に替わります。'],
                    ['曲の一覧', 'フォルダの全曲を、トラック番号の順に並べます。番号の無い曲は、その後ろにファイル名の順で並びます。右の印は歌詞の状態です。<br>既存 … フォルダを開いた時から LRC があった曲<br>新規 … この画面で準備した・作った曲<br>テキストのみ … LRC は無く、同じ名前の .txt がある曲<br>歌詞なし … LRC も .txt も無い曲<br>無効 … 中身が空の LRC がある曲（「無効化」した曲）']
                ]},
                { name: 'フォルダ歌詞一括準備（タブ）', items: [
                    ['歌詞自動準備', '一覧の曲を上から順に調べ、見つかった歌詞のうち最初の1件を、そのまま LRC として保存します。曲名とアーティストは音楽ファイルのタグから読み、無ければファイル名を使います。1曲ごとに5秒の間を空けます。'],
                    ['歌詞選択準備', '自動準備と同じ順に進みますが、1曲ごとに歌詞の候補を並べた窓が出て、使う歌詞を自分で選べます。候補は、曲の長さが近い順に並びます。'],
                    ['中止', '一括準備の最中だけ押せます。いま調べている曲が終わったところで止まります。'],
                    ['既存の歌詞ファイルを上書きする', 'OFF（最初の状態）なら、LRC がすでにある曲は飛ばします。ON にすると、そうした曲も調べ、歌詞の候補が見つかった時に「上書きしてよいか」を1曲ずつ聞きます。この設定は覚えず、開き直すと OFF に戻ります。'],
                    ['曲名・アーティスト情報を0秒に追加', 'ON（最初の状態）なら、準備した歌詞の先頭に「曲名 - アーティスト」の行を0秒の位置で足します。プレイヤーで曲の始めに題名が出ます。一曲ごとのタブにある同じチェックとつながっています。'],
                    ['記録の欄', '一括準備の進み具合（調べた曲・保存した曲・見つからなかった曲）が出ます。']
                ]},
                { name: '一曲ごとに準備・歌詞調整（タブ）', items: [
                    ['この曲の歌詞を準備', 'いま選んでいる曲の歌詞の候補を探し、選ぶ窓を出します。歌詞がある曲にも使え、その時は先に「上書きしてよいか」を聞きます。'],
                    ['歌詞の候補を選ぶ窓', '上に、準備する曲の情報（ファイル名・曲名・アーティスト・アルバム・トラック・長さ・歌詞の状態）が出ます。その下に候補が並び、それぞれ曲名・アーティスト・アルバム・長さ（曲との差）と、歌詞の最初の数行が出ます。「この歌詞を使う」で決めます。「候補なし」を押すと、歌詞を足さずに次へ進みます。一括準備の時だけ「一括準備を中止」も出ます。'],
                    ['音源プレーヤー', '選んだ曲を再生します。速さや音量も変えられます。'],
                    ['曲名・アーティストの「追加」', '欄に書いた曲名とアーティストを、歌詞の先頭に0秒の行として足します。すでにある時は書き替えます。'],
                    ['歌詞の欄', '各行の左に時刻、右に歌詞が出ます。再生中の行は色が変わります。行を押すと、その行の頭から再生します。時刻が「--:--.--」の行は、まだ時間が付いていない行です。'],
                    ['1行目のチェック', '1行目を題名の行として0秒に固定します。題名の行は、±ボタンやまとめての移動の対象になりません。'],
                    ['歌詞の欄の大きさ', '歌詞の欄の下のつまみを上下に引くと、欄の高さを変えられます。'],
                    ['未保存の変更', '直してまだ保存していない行の数が出ます。直した行には、元からどれだけ動かしたか（ms）が出ます。'],
                    ['現在行の −1s・−0.1s・+0.1s・+1s', '色の付いた行（いまの行）の時刻を動かします。+ は歌詞が<b>遅れて</b>出る向き、− は早く出る向きです。押したあとは、その行の頭から再生します。前後の行を追い越すところまでは動きません。'],
                    ['時刻の欄', 'いまの行の時刻が出ます。数字を打ち込んで Enter で決めます（「01:23.45」や「83.45」の形）。打ち込んでいる間は、再生が進んでも行が次へ移りません。Esc で元に戻ります。'],
                    ['この行以後全部反映', 'ON にすると、±ボタンや時刻の打ち込みで、いまの行から後ろの行をすべて同じだけ動かします。曲全体がずれている時に使います。開き直すと OFF に戻ります。'],
                    ['1行づつ再生', 'ON なら、行を押したり ±ボタンを押したりした時に、その1行だけを鳴らして行の頭に戻ります。OFF なら、そのまま続けて再生します。この設定は覚えます。'],
                    ['保存', '直した歌詞を、音楽ファイルと同じ名前の LRC に書きます。直していない時は白い枠、直すとオレンジに変わります。テキストのみの曲では、ここで初めて LRC ができます。'],
                    ['無効化', 'この曲の LRC を、中身の空のファイルにします。一括準備では、空の LRC がある曲も「すでにある」として飛ばします。'],
                    ['TAP（スペースキー）', 'テキストのみの曲で使います。再生しながら押すと、まだ時間の無い一番上の行に、その瞬間の時刻を付けます。押した瞬間（離した時ではなく）の時刻が付きます。全部の行に付くと押せなくなります。'],
                    ['Undo', '直前の TAP を1回分取り消します。']
                ]}
            ]
        },
        en: {
            btn: 'HELP',
            title: 'How to use MOMO Lyrics',
            close: 'Close',
            h1: '1. Purpose',
            purpose: [
                'MOMO Lyrics prepares synced lyric files (LRC) for the music files (MP3 etc.) on your computer. You can prepare lyric files automatically, or add timings to lyrics you already have as text.',
                'An LRC file is plain text with a time stamp such as "[01:23.45]" at the start of each lyric line. Players that support it highlight or scroll the current line in time with the music.',
                'This app creates the LRC <b>with the same name as the music file, in the same folder</b> (e.g. "01 Song.mp3" → "01 Song.lrc"), so players find the lyrics automatically.',
                'The LRC files can be shown in <a href="' + PLAYER_URL + '" target="_blank" rel="noopener">MOMO Player</a> and in music players that support LRC (for example AIMP and MusicBee on Windows, foobar2000 with an add-on, Poweramp on Android, or Sony Walkman players (supported models)).'
            ],
            h2: '2. Workflow',
            flowA: 'Prepare lyric files automatically',
            flowAsteps: [
                'Click "Select folder" and choose a folder with music files (one album, for example). Every song is listed.',
                'In the "Batch lyrics preparation" tab, click "Auto-prepare lyrics" or "Prepare with selection" to prepare lyric files for the songs that have none.',
                'Pick a song from the list to switch to the "Per-song preparation & timing" tab. Play the song and check that the lyrics match.',
                'Fix any lines that are off with the "Current line" ± buttons or the time box, then click "Save".'
            ],
            flowB: 'Make lyrics from your own text',
            flowBsteps: [
                'Write the lyrics one line per line in a .txt file with the same name as the music file, in the same folder (e.g. "01 Song.txt").',
                'Select the folder and pick a song marked "Text only".',
                'Play the song and press "TAP" (or the space bar) as each line begins, to give it a time.',
                'Fine-tune with the ± buttons and click "Save" to create the LRC.'
            ],
            note: 'Use Chrome or Edge on a computer (the app uses their folder read/write feature). Your music files themselves are never sent anywhere.',
            h3: '3. Features',
            h3hint: 'Click a name to see its description.',
            groups: [
                { name: 'Top of the page', items: [
                    ['HELP', 'Opens this help.'],
                    ['Language', 'Choose Auto (your device language), Japanese, EN, Chinese or CAT. Your choice is remembered.'],
                    ['Select folder', 'Choose a folder with music files (MP3, M4A, FLAC, WAV, OGG). The first time, the browser asks for permission to read and write the folder — please allow it. Choosing another folder replaces the list.'],
                    ['Song list', 'Lists every song in the folder in track-number order; songs without a number follow in file-name order. The badge shows the lyrics status:<br>Existing … had an LRC when the folder was opened<br>New … prepared or created on this page<br>Text only … no LRC, but a .txt with the same name<br>No lyrics … neither LRC nor .txt<br>Disabled … has an empty LRC (made with "Disable")']
                ]},
                { name: 'Batch lyrics preparation (tab)', items: [
                    ['Auto-prepare lyrics', 'Goes through the list from the top and saves the first lyrics found as the LRC. Title and artist come from the file tags, or the file name if there are none. It waits 5 seconds between songs.'],
                    ['Prepare with selection', 'Same order as auto-prepare, but for each song a window lists the candidates so you can choose. Candidates are sorted by how close their length is to the song.'],
                    ['Stop', 'Available only during a batch preparation. Stops after the current song.'],
                    ['Overwrite existing lyric files', 'When OFF (default), songs that already have an LRC are skipped. When ON, they are searched too, and you are asked song by song before overwriting (only when candidates are found). Not remembered: it is OFF again next time.'],
                    ['Add title/artist info at 0s', 'When ON (default), a "Title - Artist" line is added at 0 seconds at the top of prepared lyrics, so players show the title at the start. Linked with the same checkbox in the per-song tab.'],
                    ['Log', 'Shows the progress of the batch preparation (searched, saved and not found).']
                ]},
                { name: 'Per-song preparation & timing (tab)', items: [
                    ['Prepare lyrics for this song', 'Searches lyrics candidates for the selected song and opens the selection window. Works for songs that already have lyrics too; you are asked before overwriting.'],
                    ['Lyrics selection window', 'The top shows the song (file, title, artist, album, track, length, lyrics status). Below are the candidates with title, artist, album, length (difference from the song) and the first lines of the lyrics. "Use these lyrics" decides. "None" moves on without adding lyrics. During a batch preparation, "Stop batch preparation" also appears.'],
                    ['Audio player', 'Plays the selected song. You can also change speed and volume.'],
                    ['"Add" title/artist', 'Adds the title and artist you typed as a 0-second line at the top of the lyrics, or replaces it if one exists.'],
                    ['Lyrics view', 'Each line shows its time on the left and the lyrics on the right. The playing line is highlighted. Click a line to play from its start. "--:--.--" means the line has no time yet.'],
                    ['First-line checkbox', 'Fixes the first line at 0 seconds as the title line. The title line is not moved by the ± buttons.'],
                    ['Lyrics view size', 'Drag the handle below the lyrics view up or down to change its height.'],
                    ['Unsaved changes', 'Shows how many lines were changed but not saved. Changed lines show how far (ms) they moved.'],
                    ['Current line −1s, −0.1s, +0.1s, +1s', 'Moves the time of the highlighted (current) line. + makes the lyric appear <b>later</b>, − earlier. After pressing, the line plays from its start. A line cannot pass its neighbours.'],
                    ['Time box', 'Shows the time of the current line. Type a time (like "01:23.45" or "83.45") and press Enter. While you type, the current line does not move on. Esc restores it.'],
                    ['Apply to all following lines', 'When ON, the ± buttons and typed times move the current line and every line after it by the same amount. Useful when the whole song is off. OFF again next time.'],
                    ['Play one line at a time', 'When ON, clicking a line or a ± button plays just that line and returns to its start. When OFF, playback continues. Remembered.'],
                    ['Save', 'Writes the lyrics to the LRC with the same name as the music file. White frame when nothing changed, orange after changes. For text-only songs, this creates the LRC.'],
                    ['Disable', 'Replaces this song\'s LRC with an empty file. Batch preparation treats songs with an empty LRC as existing and skips them.'],
                    ['TAP (space bar)', 'For text-only songs. While playing, press it to give the topmost untimed line the current time — the moment you press, not release. Disabled once every line has a time.'],
                    ['Undo', 'Cancels the last TAP.']
                ]}
            ]
        },
        zh: {
            btn: 'HELP',
            title: 'MOMO Lyrics 使用说明',
            close: '关闭',
            h1: '1. 用途',
            purpose: [
                'MOMO Lyrics 用来为电脑中的音乐文件（MP3 等）准备带时间的歌词文件（LRC）。既可以自动准备歌词文件，也可以给手头的歌词文本加上时间来制作。',
                'LRC 是在每行歌词开头写上「[01:23.45]」这样时间的纯文本文件。用支持它的播放器播放时，正在唱的那一行会随音乐高亮或滚动。',
                '本应用会把 LRC 建在<b>与音乐文件同名、同一文件夹</b>中（例：「01 歌名.mp3」→「01 歌名.lrc」）。这样放置，播放器就能自动找到歌词。',
                '生成的 LRC 可以在 <a href="' + PLAYER_URL + '" target="_blank" rel="noopener">MOMO Player</a> 以及支持 LRC 的音乐播放器中显示（例如 Windows 上的 AIMP、MusicBee，装了扩展的 foobar2000，Android 上的 Poweramp，索尼 Walkman（支持的机型）等）。'
            ],
            h2: '2. 使用流程',
            flowA: '自动准备歌词文件',
            flowAsteps: [
                '点「选择文件夹」，选择存放音乐文件的文件夹（例如一张专辑）。全部歌曲会列出来。',
                '在「文件夹歌词批量准备」标签中点「自动准备歌词」或「选择准备歌词」，为没有歌词的歌曲批量准备歌词文件。',
                '从列表中选一首歌，会切换到「单曲准备・歌词调整」标签。一边播放一边确认歌词是否对得上。',
                '对不上的行用「当前行」的 ± 按钮或时间框修正，然后点「保存」。'
            ],
            flowB: '用手头的歌词文本制作',
            flowBsteps: [
                '把歌词一行一句写成与音乐文件同名的 .txt，放在同一文件夹（例：「01 歌名.txt」）。',
                '选择文件夹，在列表中选标有「仅文本」的歌曲。',
                '播放歌曲，在每一行开始唱时按「TAP」（或空格键）加上时间。',
                '用 ± 按钮微调后点「保存」，即生成 LRC。'
            ],
            note: '请在电脑上的 Chrome 或 Edge 中使用（读写文件夹需要用到这些浏览器的功能）。音乐文件本身不会被发送到外部。',
            h3: '3. 功能说明',
            h3hint: '点名称即可展开说明。',
            groups: [
                { name: '页面上方', items: [
                    ['HELP', '打开本说明。'],
                    ['语言切换', '从 Auto（设备语言）、日本語、EN、中文、CAT（猫语）中选择显示语言。下次打开时仍会使用。'],
                    ['选择文件夹', '选择存放音乐文件（MP3、M4A、FLAC、WAV、OGG）的文件夹。第一次选择时，浏览器会询问是否允许读写该文件夹，请允许。重新选择会换成那个文件夹的列表。'],
                    ['歌曲列表', '按音轨号顺序列出文件夹中的全部歌曲；没有音轨号的歌曲按文件名排在后面。右侧标记表示歌词状态：<br>已有 … 打开文件夹时就已有 LRC<br>新增 … 在本页面准备或制作的<br>仅文本 … 没有 LRC，但有同名 .txt<br>无歌词 … 既无 LRC 也无 .txt<br>已停用 … 有内容为空的 LRC（用「停用」生成的）']
                ]},
                { name: '文件夹歌词批量准备（标签）', items: [
                    ['自动准备歌词', '从列表顶部依次查找，把找到的第一份歌词直接保存为 LRC。曲名和艺术家取自音乐文件的标签，没有时使用文件名。每首之间间隔 5 秒。'],
                    ['选择准备歌词', '与自动准备顺序相同，但每首歌都会弹出列出候选的窗口，由你自己选择。候选按时长与歌曲的接近程度排序。'],
                    ['停止', '仅在批量准备进行中可按。在当前歌曲处理完后停止。'],
                    ['覆盖已有歌词文件', '关闭（默认）时，跳过已有 LRC 的歌曲。打开后也会查找这些歌曲，并在找到候选时逐首询问是否覆盖。此设置不会记住，下次打开恢复为关闭。'],
                    ['把曲名・艺术家信息加在0秒', '打开（默认）时，在准备的歌词开头的 0 秒处加一行「曲名 - 艺术家」，播放器在歌曲开始时会显示标题。与单曲标签中的同一复选框联动。'],
                    ['记录栏', '显示批量准备的进度（已查找、已保存、未找到）。']
                ]},
                { name: '单曲准备・歌词调整（标签）', items: [
                    ['准备此曲歌词', '查找当前所选歌曲的歌词候选，并打开选择窗口。已有歌词的歌曲也可以使用，此时会先询问是否覆盖。'],
                    ['选择歌词候选的窗口', '上方显示要准备的歌曲信息（文件名、曲名、艺术家、专辑、音轨、时长、歌词状态）。下面列出候选，各自显示曲名、艺术家、专辑、时长（与歌曲之差）以及歌词开头几行。点「使用此歌词」确定。点「无」则不添加歌词，继续下一步。批量准备时还会出现「停止批量准备」。'],
                    ['音频播放器', '播放所选歌曲，也可以调整速度和音量。'],
                    ['曲名・艺术家的「添加」', '把输入的曲名和艺术家作为 0 秒的一行加在歌词开头；已存在时则改写。'],
                    ['歌词栏', '每行左边是时间，右边是歌词。正在播放的行会变色。点某一行，就从该行开头播放。时间显示为「--:--.--」的行表示还没有时间。'],
                    ['第一行的复选框', '把第一行作为标题行固定在 0 秒。标题行不受 ± 按钮影响。'],
                    ['歌词栏的大小', '上下拖动歌词栏下方的把手，可以改变高度。'],
                    ['未保存的修改', '显示已修改但尚未保存的行数。修改过的行会显示相对原来移动了多少（ms）。'],
                    ['当前行 −1s・−0.1s・+0.1s・+1s', '移动高亮行（当前行）的时间。+ 让歌词<b>更晚</b>出现，− 让歌词更早出现。按下后会从该行开头播放。不会越过前后相邻的行。'],
                    ['时间框', '显示当前行的时间。输入时间（如「01:23.45」或「83.45」）后按 Enter 确定。输入期间，即使播放继续，当前行也不会移到下一行。按 Esc 恢复原值。'],
                    ['此行以后全部反映', '打开后，± 按钮和输入的时间会让当前行及其后所有行移动相同的量。适合整首歌都有偏差时使用。下次打开恢复为关闭。'],
                    ['逐行播放', '打开时，点某一行或按 ± 按钮后，只播放那一行并回到行首。关闭时继续播放。此设置会记住。'],
                    ['保存', '把修改后的歌词写入与音乐文件同名的 LRC。没有修改时为白框，修改后变为橙色。对于仅文本的歌曲，在这里才会生成 LRC。'],
                    ['停用', '把此曲的 LRC 改成内容为空的文件。批量准备会把有空 LRC 的歌曲视为「已有」而跳过。'],
                    ['TAP（空格键）', '用于仅文本的歌曲。播放时按下，就把那一刻的时间加给最上面还没有时间的行（按下的瞬间，而不是松开时）。所有行都有时间后就不能再按。'],
                    ['Undo', '撤销上一次 TAP。']
                ]}
            ]
        }
    };

    function lang() {
        const cur = MOMO.state.curLang;
        if (cur === 'cat') return TEXT[MOMO.state.catBase] ? MOMO.state.catBase : 'ja';
        return TEXT[cur] ? cur : 'en';
    }

    // ───────── 猫語 ─────────
    const CAT_VOCAB = {
        ja: { words: ['にゃあ', 'にゃ', 'にゃーん', 'みゃお', 'ニャ', 'ごろごろ', 'みゃ'], sep: '', comma: '、', end: ['。', '！', '…'] },
        en: { words: ['meow', 'mew', 'mrrrow', 'purr', 'nya', 'mrrp', 'MEOW'], sep: ' ', comma: ',', end: ['.', '!', '...'] },
        zh: { words: ['喵', '喵喵', '咪', '咕噜', '喵呜', '呼噜'], sep: '', comma: '，', end: ['。', '！', '…'] }
    };

    function seedOf(str) {
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
        return h >>> 0;
    }
    function rng(seed) {
        let x = seed || 1;
        return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
    }

    /** 文 → 鳴き声。長い文ほど鳴き声が多い。title=true は短く（見出し・名前） */
    function meow(text, base, title) {
        const V = CAT_VOCAB[base] || CAT_VOCAB.ja;
        const plain = String(text).replace(/<[^>]*>/g, '');
        const r = rng(seedOf(plain));
        const pick = (arr) => arr[Math.floor(r() * arr.length)];
        const len = plain.length / (base === 'en' ? 6 : 3);
        const n = title ? Math.max(1, Math.min(3, Math.round(len / 4))) : Math.max(2, Math.min(18, Math.round(len / 2)));
        const out = [];
        for (let i = 0; i < n; i++) {
            let w = pick(V.words);
            if (i === 0 && base === 'en') w = w.charAt(0).toUpperCase() + w.slice(1);
            out.push(w);
            if (!title && i < n - 1 && r() < 0.18) out[out.length - 1] += V.comma;
        }
        return out.join(V.sep) + (title ? '' : pick(V.end));
    }

    /** 文の中身（TEXT の1言語分）を、形はそのままに鳴き声へ置き換える */
    function catify(T, base) {
        const m = (x) => meow(x, base, false);
        const mt = (x) => meow(x, base, true);
        const num = (h) => { const k = String(h).match(/^\d+\.\s*/); return (k ? k[0] : '') + mt(h); };
        return {
            btn: T.btn,
            title: mt(T.title) + ' ?',
            close: mt(T.close),
            h1: num(T.h1),
            purpose: T.purpose.map((p, i) => i === T.purpose.length - 1
                ? m(p) + ' 🐾 <a href="' + PLAYER_URL + '" target="_blank" rel="noopener">MOMO Player</a>'
                : m(p)),
            h2: num(T.h2),
            flowA: mt(T.flowA), flowAsteps: T.flowAsteps.map(m),
            flowB: mt(T.flowB), flowBsteps: T.flowBsteps.map(m),
            note: m(T.note),
            h3: num(T.h3), h3hint: m(T.h3hint),
            groups: T.groups.map(g => ({ name: mt(g.name), items: g.items.map(it => [mt(it[0]), m(it[1])]) }))
        };
    }

    function current() {
        const L = lang();
        return MOMO.state.curLang === 'cat' ? catify(TEXT[L], L) : TEXT[L];
    }

    function esc(s) {
        return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    // 文は上の TEXT（このファイルに書いた固定の文）だけなので、<b>・<br>・<a> をそのまま使う
    function render() {
        const T = current();
        const body = document.getElementById('help-body');
        if (!body) return;
        document.getElementById('help-title').textContent = T.title;
        document.getElementById('helpCloseBtn').setAttribute('aria-label', T.close);
        document.getElementById('helpCloseBtn').title = T.close;
        // v2.07d: 1・2・3 は畳んで置き、見出しを押すと開く。開いていた節は言語を替えても開いたまま
        const wasOpen = [...body.querySelectorAll('details.help-sec')].map(d => d.open);
        const sec = (i, head, inner) => '<details class="help-sec"' + (wasOpen[i] ? ' open' : '') + '><summary>' + esc(head) + '</summary><div class="help-sec-body">' + inner + '</div></details>';
        let h = '';
        h += sec(0, T.h1, T.purpose.map(p => '<p>' + p + '</p>').join(''));
        let f = '';
        f += '<h4>' + esc(T.flowA) + '</h4><ol>' + T.flowAsteps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>';
        f += '<h4>' + esc(T.flowB) + '</h4><ol>' + T.flowBsteps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>';
        f += '<p class="help-note">' + esc(T.note) + '</p>';
        h += sec(1, T.h2, f);
        let g3 = '<p class="help-hint">' + esc(T.h3hint) + '</p>';
        for (const g of T.groups) {
            g3 += '<div class="help-group"><div class="help-group-name">' + esc(g.name) + '</div>';
            for (const it of g.items) {
                g3 += '<details class="help-item"><summary>' + esc(it[0]) + '</summary><div class="help-item-body">' + it[1] + '</div></details>';
            }
            g3 += '</div>';
        }
        h += sec(2, T.h3, g3);
        body.innerHTML = h;
    }

    function open() {
        render();
        const m = document.getElementById('help-modal');
        m.classList.remove('hidden');
        document.getElementById('help-body').scrollTop = 0;
        document.addEventListener('keydown', onKey, true);
    }
    function close() {
        document.getElementById('help-modal').classList.add('hidden');
        document.removeEventListener('keydown', onKey, true);
    }
    function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    }

    function apply() {
        const btn = document.getElementById('helpBtn');
        if (btn) btn.textContent = TEXT[lang()].btn;
        const m = document.getElementById('help-modal');
        if (m && !m.classList.contains('hidden')) render();
    }

    function init() {
        const btn = document.getElementById('helpBtn');
        if (btn) btn.addEventListener('click', open);
        const cb = document.getElementById('helpCloseBtn');
        if (cb) cb.addEventListener('click', close);
        const m = document.getElementById('help-modal');
        if (m) m.addEventListener('click', (e) => { if (e.target === m) close(); });
        apply();
    }

    return { init: init, apply: apply, open: open, close: close };
})();
