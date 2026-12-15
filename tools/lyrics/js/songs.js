/* MOMO Lyrics — songs.js
 * v2.07 (改修26121515) で新設。
 * 責務: 一番上の「フォルダを選択」→ そのフォルダの全曲の一覧 → 曲を選んでプレイ／LRC化。
 *       フォルダ一括取込（歌詞自動取込 / 歌詞選択取込・上書き確認）と、
 *       この曲の歌詞を取込（候補を選ぶ窓）。
 *   - 旧 folder.js（フォルダ一括処理）・search.js（個別検索保存）・library.js（ライブラリ）を置き換える。
 *   - 一覧は「トラック番号順。番号の無い曲はその後ろにファイル名順」。
 *   - 種類: 既存（開いた時に歌詞ファイルがあった）/ 新規（この画面で取り込んだ・作った）/
 *           テキストのみ（.txt だけ）/ 歌詞なし / 無効（空の歌詞ファイル）
 *   - v2.07b (改修26121517): 一覧の下を「フォルダ歌詞一括取込」「一曲ごとに取込・歌詞調整」の2タブに。
 *     曲を一覧から選ぶと「一曲ごと」へ切り替える。ボタンは隠さず、使えない時は押せない表示。
 *   - LRCLIB への問い合わせは、前の問い合わせから 5 秒あける（旧フォルダ一括処理と同じ間隔）。
 */

MOMO.songs = (function () {
    'use strict';

    const AUDIO_EXTS = ['.mp3', '.m4a', '.flac', '.wav', '.ogg'];
    const REQUEST_GAP_MS = 5000;
    const PREVIEW_LINES = 6;

    let dirHandle = null;
    let songs = [];
    let selectedKey = null;
    let batchRunning = false;
    let batchStop = false;
    let lastFetchAt = 0;

    function escapeHtml(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));
    }
    const t = () => MOMO.i18n.get();
    const $ = (id) => document.getElementById(id);

    function fmtDuration(sec) {
        if (typeof sec !== 'number' || !isFinite(sec) || sec <= 0) return '-';
        const s = Math.round(sec);
        return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    }

    function songTitle(song) { return song.title || song.baseName; }

    // ───────────────────── ログ ─────────────────────

    function addLog(msg, type) {
        const log = $('log');
        if (!log) return;
        const entry = document.createElement('div');
        entry.className = 'entry ' + (type || '');
        entry.textContent = '[' + new Date().toLocaleTimeString() + '] ' + msg;
        log.appendChild(entry);
        log.scrollTop = log.scrollHeight;
    }

    // ───────────────────── タブ（一括 / 一曲ごと） ─────────────────────

    function switchTab(name) {
        const batch = name === 'batch';
        $('tab-batch').classList.toggle('active', batch);
        $('tab-song').classList.toggle('active', !batch);
        $('tab-batch').setAttribute('aria-selected', String(batch));
        $('tab-song').setAttribute('aria-selected', String(!batch));
        $('batch-panel').classList.toggle('hidden', !batch);
        $('song-panel').classList.toggle('hidden', batch);
    }

    function updateImportOneBtn() {
        const btn = $('importOneBtn');
        if (btn) btn.disabled = batchRunning || !selectedKey;
    }

    // ───────────────────── フォルダを読む ─────────────────────

    function readTags(file) {
        return new Promise(res => {
            if (!window.jsmediatags) { res({}); return; }
            try {
                window.jsmediatags.read(file, {
                    onSuccess: tg => res(tg.tags || {}),
                    onError: () => res({})
                });
            } catch (e) { res({}); }
        });
    }

    function parseTrack(v) {
        if (v == null) return null;
        const m = String(v).match(/\d+/);
        return m ? parseInt(m[0], 10) : null;
    }

    /** 音源の長さ(秒)。読めなければ null（最大 4 秒待つ） */
    function getDuration(song) {
        if (typeof song.duration === 'number') return Promise.resolve(song.duration);
        return new Promise(async (resolve) => {
            let file;
            try { file = await ensureAudioFile(song); } catch (e) { resolve(null); return; }
            if (!file) { resolve(null); return; }
            const a = new Audio();
            const url = URL.createObjectURL(file);
            let done = false;
            const finish = (v) => {
                if (done) return;
                done = true;
                URL.revokeObjectURL(url);
                a.removeAttribute('src');
                song.duration = (typeof v === 'number' && isFinite(v)) ? v : null;
                resolve(song.duration);
            };
            a.preload = 'metadata';
            a.addEventListener('loadedmetadata', () => finish(a.duration));
            a.addEventListener('error', () => finish(null));
            setTimeout(() => finish(null), 4000);
            a.src = url;
        });
    }

    async function ensureAudioFile(song) {
        if (!song.audioFile) song.audioFile = await song.audioHandle.getFile();
        return song.audioFile;
    }

    function sortSongs(list) {
        list.sort((a, b) => {
            const ta = a.track, tb = b.track;
            if (ta != null && tb != null && ta !== tb) return ta - tb;
            if (ta != null && tb == null) return -1;
            if (ta == null && tb != null) return 1;
            return a.audioName.localeCompare(b.audioName, undefined, { numeric: true, sensitivity: 'base' });
        });
    }

    async function pickFolder() {
        if (batchRunning) return;
        if (!window.showDirectoryPicker) {
            alert(t().needChrome || 'Chrome / Edge');
            return;
        }
        if (MOMO.play.hasUnsavedChanges && MOMO.play.hasUnsavedChanges()) {
            if (!window.confirm(t().discardChanges)) return;
        }
        let handle;
        try {
            handle = await window.showDirectoryPicker({ mode: 'readwrite' });
        } catch (e) {
            if (e.name !== 'AbortError') alert(e.message);
            return;
        }
        dirHandle = handle;
        selectedKey = null;
        songs = [];
        MOMO.play.clearEntry();
        updateSongHead(null);
        updateImportOneBtn();
        $('folder-name').textContent = handle.name || '';
        await scanFolder();
    }

    async function scanFolder() {
        const d = t();
        const audios = [];
        const lrcMap = new Map();
        const txtMap = new Map();
        for await (const entry of dirHandle.values()) {
            if (entry.kind !== 'file') continue;
            const lower = entry.name.toLowerCase();
            const base = entry.name.replace(/\.[^/.]+$/, '');
            if (lower.endsWith('.lrc')) lrcMap.set(base.toLowerCase(), entry);
            else if (lower.endsWith('.txt')) txtMap.set(base.toLowerCase(), entry);
            else if (AUDIO_EXTS.some(e => lower.endsWith(e))) audios.push({ handle: entry, base: base });
        }

        const list = $('song-list');
        list.classList.remove('hidden');
        const nameEl = $('folder-name');
        const folderLabel = dirHandle.name || '';

        const result = [];
        for (let i = 0; i < audios.length; i++) {
            nameEl.textContent = folderLabel + '　' + (d.scanning || '{cur} / {total}')
                .replace('{cur}', i + 1).replace('{total}', audios.length);
            const a = audios[i];
            const key = a.base.toLowerCase();
            const song = {
                key: key,
                baseName: a.base,
                audioName: a.handle.name,
                audioHandle: a.handle,
                audioFile: null,
                lrcHandle: lrcMap.get(key) || null,
                txtHandle: txtMap.get(key) || null,
                title: '', artist: '', album: '', track: null,
                duration: undefined,
                kind: 'none'
            };
            try {
                const file = await ensureAudioFile(song);
                const tags = await readTags(file);
                song.title = (tags.title || '').trim();
                song.artist = (tags.artist || '').trim();
                song.album = (tags.album || '').trim();
                song.track = parseTrack(tags.track);
            } catch (e) { /* タグが読めなくてもファイル名で並べる */ }
            if (song.lrcHandle) {
                let size = 1;
                try { size = (await song.lrcHandle.getFile()).size; } catch (e) {}
                song.kind = size === 0 ? 'disabled' : 'existing';
            } else if (song.txtHandle) {
                song.kind = 'text';
            }
            result.push(song);
        }
        sortSongs(result);
        songs = result;
        nameEl.textContent = folderLabel + '　' + (d.songCount || '{n}').replace('{n}', songs.length);
        $('work-area').classList.remove('hidden');
        switchTab('batch');
        renderList();
    }

    // ───────────────────── 一覧の描画 ─────────────────────

    const KIND_KEYS = {
        existing: 'kindExisting', 'new': 'kindNew', text: 'kindText', none: 'kindNone', disabled: 'kindDisabled'
    };

    function renderList() {
        const list = $('song-list');
        if (!list || !dirHandle) return;
        const d = t();
        list.innerHTML = '';
        if (songs.length === 0) {
            list.innerHTML = '<div class="entry">' + escapeHtml(d.noSongs) + '</div>';
            return;
        }
        for (const song of songs) {
            const row = document.createElement('div');
            row.className = 'song-row kind-' + song.kind + (song.key === selectedKey ? ' selected' : '');
            row.innerHTML =
                '<span class="song-track">' + (song.track != null ? escapeHtml(song.track) : '–') + '</span>' +
                '<span class="song-row-main">' +
                    '<span class="song-title">' + escapeHtml(songTitle(song)) + '</span>' +
                    '<span class="song-meta">' + escapeHtml(song.artist ? song.artist + ' | ' + song.audioName : song.audioName) + '</span>' +
                '</span>' +
                '<span class="song-kind">' + escapeHtml(d[KIND_KEYS[song.kind]]) + '</span>';
            row.addEventListener('click', () => selectSong(song, false, true));
            list.appendChild(row);
        }
    }

    function updateSongHead(song) {
        if (!song) {
            $('song-head-title').textContent = t().noSongSelected || '';
            $('song-head-meta').textContent = '';
            const st0 = $('import-status');
            if (st0) st0.textContent = '';
            return;
        }
        $('song-head-title').textContent = songTitle(song);
        const parts = [];
        if (song.artist) parts.push(song.artist);
        if (song.album) parts.push(song.album);
        parts.push(song.audioName);
        $('song-head-meta').textContent = parts.join(' | ');
        const st = $('import-status');
        if (st) st.textContent = '';
    }

    // ───────────────────── 曲を開く ─────────────────────

    async function buildEntry(song) {
        const audioFile = await ensureAudioFile(song);
        const base = {
            id: 'song_' + song.key,
            title: songTitle(song),
            artist: song.artist,
            audioFile: audioFile,
            audioHandle: song.audioHandle,
            dirHandle: dirHandle,
            baseName: song.baseName,
            createdAt: Date.now()
        };
        if (song.kind === 'existing' || song.kind === 'new') {
            const text = await (await song.lrcHandle.getFile()).text();
            const doc = MOMO.lrc.parse(text);
            if (song.infoAdded) MOMO.lrc.markAddedInfoHeader(doc, true);
            return Object.assign(base, {
                source: 'file',
                title: doc.metadata.ti || base.title,
                artist: doc.metadata.ar || base.artist,
                rawLrc: text, doc: doc, fileHandle: song.lrcHandle
            });
        }
        if (song.kind === 'text') {
            const text = await (await song.txtHandle.getFile()).text();
            const rawLines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
            const lines = [];
            if (MOMO.state.addInfoHeader) {
                lines.push({ timeMs: 0, text: songTitle(song) + (song.artist ? ' - ' + song.artist : ''), assigned: true, isInfoHeader: true });
            }
            for (const l of rawLines) lines.push({ timeMs: 0, text: l, assigned: false });
            return Object.assign(base, {
                source: 'txt', rawLrc: '', doc: { metadata: {}, lines: lines },
                fileHandle: null, txtHandle: song.txtHandle
            });
        }
        // 歌詞なし / 無効
        return Object.assign(base, {
            source: 'none', rawLrc: '', doc: { metadata: {}, lines: [] },
            fileHandle: song.kind === 'disabled' ? song.lrcHandle : null
        });
    }

    /**
     * @param {boolean} [skipConfirm] 未保存の確認を済ませてある時 true
     * @param {boolean} [byUser]      一覧の曲を自分で押した時だけ true。
     *   v2.07c (改修26121518): タブを「一曲ごと」に切り替えるのは byUser の時だけ。
     *   一括取込で開いている曲を読み直した時などはタブを動かさない。
     */
    async function selectSong(song, skipConfirm, byUser) {
        let entry;
        try {
            entry = await buildEntry(song);
        } catch (e) {
            alert((t().readError || 'Error') + ': ' + e.message);
            return false;
        }
        if (!MOMO.play.selectEntry(entry, skipConfirm)) return false;
        selectedKey = song.key;
        updateSongHead(song);
        updateImportOneBtn();
        if (byUser) switchTab('song');
        if (entry.source === 'txt') {
            MOMO.state.undoStack = [];
            if (MOMO.tap && MOMO.tap.updateTapProgress) MOMO.tap.updateTapProgress();
        }
        renderList();
        return true;
    }

    function findSongByEntry(entry) {
        if (!entry || !entry.baseName) return null;
        return songs.find(s => s.baseName === entry.baseName) || null;
    }

    /** play.js の保存のあと: 歌詞ファイルができたら一覧の種類を直す */
    function onLyricsSaved(entry) {
        const song = findSongByEntry(entry);
        if (!song) return;
        if (entry.fileHandle) song.lrcHandle = entry.fileHandle;
        if (song.kind !== 'existing') song.kind = 'new';
        renderList();
    }

    function onLyricsDisabled(entry) {
        const song = findSongByEntry(entry);
        if (!song) return;
        song.kind = 'disabled';
        renderList();
    }

    // ───────────────────── 歌詞を書く ─────────────────────

    /**
     * @param {boolean} forceReload 開いている曲なら、未保存の変更があっても読み直す
     *                              （この曲の取込: 先に「破棄してよいか」を聞いてある）
     */
    async function writeLyrics(song, lyrics, title, artist, forceReload) {
        let text = lyrics;
        let infoAdded = false;
        if (MOMO.state.addInfoHeader) {
            text = MOMO.lrc.prependInfo(text, title, artist);
            infoAdded = true;
        }
        const handle = song.lrcHandle || await dirHandle.getFileHandle(song.baseName + '.lrc', { create: true });
        const w = await handle.createWritable();
        await w.write(text);
        await w.close();
        song.lrcHandle = handle;
        song.kind = 'new';
        song.infoAdded = infoAdded;
        renderList();
        // 開いている曲なら読み直す（一括取込では、未保存の変更があれば触らない）
        if (song.key === selectedKey && (forceReload || !song_isOpenWithUnsaved())) {
            await selectSong(song, true);
        }
    }

    async function throttle(logWait) {
        const wait = lastFetchAt + REQUEST_GAP_MS - Date.now();
        if (wait > 0) {
            if (logWait) addLog(t().waiting, 'wait');
            await new Promise(r => setTimeout(r, wait));
        }
    }
    function markFetched() { lastFetchAt = Date.now(); }

    // ───────────────────── 候補を選ぶ窓 ─────────────────────

    function lyricsPreview(synced) {
        const out = [];
        for (const raw of String(synced || '').split(/\r?\n/)) {
            const txt = raw.replace(/\[[^\]]*\]/g, '').trim();
            if (!txt) continue;
            out.push(txt);
            if (out.length >= PREVIEW_LINES) break;
        }
        return out;
    }

    /**
     * @returns {Promise<{type:'pick',cand:Object}|{type:'none'}|{type:'stop'}>}
     */
    function chooseCandidate(song, cands, opts) {
        const d = t();
        const modal = $('cand-modal');
        $('cand-title').textContent = d.candTitle;
        $('candNoneBtn').textContent = d.candNone;
        const stopBtn = $('candStopBtn');
        stopBtn.textContent = d.candStop;
        stopBtn.classList.toggle('hidden', !(opts && opts.batch));

        const props = [
            [d.propFile, song.audioName],
            [d.propTitle, song.title || '-'],
            [d.propArtist, song.artist || '-'],
            [d.propAlbum, song.album || '-'],
            [d.propTrack, song.track != null ? song.track : '-'],
            [d.propDuration, fmtDuration(song.duration)],
            [d.propState, d[KIND_KEYS[song.kind]]]
        ];
        $('cand-source').innerHTML =
            '<div class="cand-source-head">' + escapeHtml(d.candSourceHead) + '</div>' +
            '<dl class="cand-props">' + props.map(p =>
                '<dt>' + escapeHtml(p[0]) + '</dt><dd>' + escapeHtml(p[1]) + '</dd>').join('') + '</dl>';

        const list = $('cand-list');
        list.innerHTML = '';

        return new Promise(resolve => {
            const close = (result) => {
                modal.classList.add('hidden');
                $('candNoneBtn').onclick = null;
                stopBtn.onclick = null;
                document.removeEventListener('keydown', onKey, true);
                resolve(result);
            };
            const onKey = (e) => {
                if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close({ type: 'none' }); }
            };
            cands.forEach(c => {
                const card = document.createElement('div');
                card.className = 'cand-card';
                const durDiff = (typeof c.duration === 'number' && typeof song.duration === 'number')
                    ? ' (' + (c.duration - song.duration >= 0 ? '+' : '') + Math.round(c.duration - song.duration) + 's)'
                    : '';
                card.innerHTML =
                    '<div class="cand-card-head">' +
                        '<div class="song-info">' +
                            '<span class="song-title">' + escapeHtml(c.trackName) + '</span>' +
                            '<span class="song-meta">' + escapeHtml(c.artistName) + ' | ' + escapeHtml(c.albumName || '-') +
                                ' | ' + escapeHtml(fmtDuration(c.duration)) + escapeHtml(durDiff) + '</span>' +
                        '</div>' +
                        '<button class="momo-btn cand-use">' + escapeHtml(d.candUse) + '</button>' +
                    '</div>' +
                    '<pre class="cand-preview">' + escapeHtml(lyricsPreview(c.syncedLyrics).join('\n')) + '</pre>';
                card.querySelector('.cand-use').addEventListener('click', () => close({ type: 'pick', cand: c }));
                list.appendChild(card);
            });
            $('candNoneBtn').onclick = () => close({ type: 'none' });
            stopBtn.onclick = () => close({ type: 'stop' });
            document.addEventListener('keydown', onKey, true);
            modal.classList.remove('hidden');
            list.scrollTop = 0;
        });
    }

    // ───────────────────── この曲の歌詞を取込 ─────────────────────

    async function importOne() {
        if (batchRunning || !selectedKey) return;
        const song = songs.find(s => s.key === selectedKey);
        if (!song) return;
        const d = t();
        const st = $('import-status');
        if (MOMO.play.hasUnsavedChanges && MOMO.play.hasUnsavedChanges()) {
            if (!window.confirm(d.discardChanges)) return;
        }
        const btn = $('importOneBtn');
        btn.disabled = true;   // 取込の最中は押せない（finally で戻す）
        try {
            st.textContent = d.searching;
            await getDuration(song);
            await throttle(false);
            let cands;
            try {
                cands = await MOMO.api.searchCandidates(songTitle(song), song.artist, song.duration);
            } finally { markFetched(); }
            if (!cands.length) { st.textContent = d.candNotFound; return; }
            st.textContent = '';
            // 歌詞ファイルがある → 上書きしてよいか聞く → 候補を選ぶ
            if (song.lrcHandle) {
                const name = song.baseName + '.lrc';
                if (!window.confirm(d.confirmOverwriteLyrics.replace('{name}', name))) return;
            }
            const choice = await chooseCandidate(song, cands, { batch: false });
            if (choice.type !== 'pick') return;
            await writeLyrics(song, choice.cand.syncedLyrics, choice.cand.trackName, choice.cand.artistName, true);
            st.textContent = d.importDone;
        } catch (e) {
            st.textContent = (d.saveFailed || 'Error') + ': ' + e.message;
        } finally {
            updateImportOneBtn();
        }
    }

    // ───────────────────── フォルダ一括取込 ─────────────────────

    function setBatchUi(running) {
        batchRunning = running;
        ['pickFolderBtn', 'autoImportBtn', 'selectImportBtn'].forEach(id => {
            const el = $(id);
            if (el) el.disabled = running;
        });
        $('cancelBatchBtn').disabled = !running;   // 隠さずに、一括の最中だけ押せる
        updateImportOneBtn();
    }

    async function runBatch(mode) {
        if (batchRunning || !dirHandle || songs.length === 0) return;
        if (song_isOpenWithUnsaved()) {
            if (!window.confirm(t().discardChanges)) return;
            MOMO.play.clearEntry();
            selectedKey = null;
            updateSongHead(null);
            renderList();
        }
        const overwrite = !!($('toggle-overwrite') && $('toggle-overwrite').checked);
        const d = t();
        const status = $('status-msg');
        $('log').innerHTML = '';
        batchStop = false;
        setBatchUi(true);
        addLog(d.startMsg);
        addLog(d.fileCount.replace('{n}', songs.length));
        const order = songs.slice();
        try {
            for (let i = 0; i < order.length; i++) {
                if (batchStop) break;
                const song = order[i];
                status.textContent = (i + 1) + ' / ' + order.length;
                const fileName = song.baseName + '.lrc';
                const hasFile = !!song.lrcHandle;
                if (hasFile && !overwrite) {
                    addLog('  → ' + d.skipExisting + fileName, 'wait');
                    continue;
                }
                addLog(d.anal + songTitle(song) + (song.artist ? ' / ' + song.artist : ''));
                if (mode === 'select') await getDuration(song);
                await throttle(true);
                if (batchStop) break;

                if (mode === 'auto') {
                    let lyrics;
                    try { lyrics = await MOMO.api.fetchLyrics(songTitle(song), song.artist); }
                    finally { markFetched(); }
                    if (!lyrics) { addLog('  → ' + d.fail, 'error'); continue; }
                    if (hasFile && !window.confirm(d.confirmOverwriteLyrics.replace('{name}', fileName))) {
                        addLog('  → ' + d.logOverwriteDeclined + fileName, 'wait');
                        continue;
                    }
                    await writeLyrics(song, lyrics, songTitle(song), song.artist);
                    addLog('  → ' + d.found + fileName, 'success');
                } else {
                    let cands;
                    try { cands = await MOMO.api.searchCandidates(songTitle(song), song.artist, song.duration); }
                    finally { markFetched(); }
                    if (!cands.length) { addLog('  → ' + d.fail, 'error'); continue; }
                    if (hasFile && !window.confirm(d.confirmOverwriteLyrics.replace('{name}', fileName))) {
                        addLog('  → ' + d.logOverwriteDeclined + fileName, 'wait');
                        continue;
                    }
                    const choice = await chooseCandidate(song, cands, { batch: true });
                    if (choice.type === 'stop') { batchStop = true; break; }
                    if (choice.type === 'none') { addLog('  → ' + d.logCandNone + fileName, 'wait'); continue; }
                    await writeLyrics(song, choice.cand.syncedLyrics, choice.cand.trackName, choice.cand.artistName);
                    addLog('  → ' + d.found + fileName, 'success');
                }
            }
            if (batchStop) { addLog(d.logStopped, 'wait'); status.textContent = ''; }
            else { addLog(d.finishMsg); status.textContent = 'DONE'; }
        } catch (e) {
            addLog('Error: ' + e.message, 'error');
        } finally {
            setBatchUi(false);
        }
    }

    function song_isOpenWithUnsaved() {
        return !!(MOMO.play.hasUnsavedChanges && MOMO.play.hasUnsavedChanges());
    }

    // ───────────────────── 初期化 ─────────────────────

    function init() {
        const bind = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
        bind('pickFolderBtn', pickFolder);
        bind('autoImportBtn', () => runBatch('auto'));
        bind('selectImportBtn', () => runBatch('select'));
        bind('cancelBatchBtn', () => { batchStop = true; });
        bind('importOneBtn', importOne);
        bind('tab-batch', () => switchTab('batch'));
        bind('tab-song', () => switchTab('song'));
        updateSongHead(null);
        updateImportOneBtn();
        // 上書きは毎回 OFF から（覚えない）
        const ow = $('toggle-overwrite');
        if (ow) ow.checked = false;
    }

    return {
        init: init,
        renderList: renderList,
        refreshHead: () => updateSongHead(songs.find(x => x.key === selectedKey) || null),
        onLyricsSaved: onLyricsSaved,
        onLyricsDisabled: onLyricsDisabled
    };
})();
