/* MOMO Lyrics — api.js
 * 責務: LRCLIB API を利用した歌詞取得（3段階検索ロジック）。
 * 対応: 既存 fetchLyrics をそのまま移行（仕様書「既存維持」対象）。
 */

(function () {
    'use strict';

    window.MOMO = window.MOMO || {};
    MOMO.api = MOMO.api || {};

    /**
     * LRCLIBの3段階検索: (1)get厳密, (2)search artist+title, (3)search title
     * @returns {Promise<string|null>} syncedLyrics文字列 or null
     */
    MOMO.api.fetchLyrics = async function (title, artist) {
        const queries = [
            'https://lrclib.net/api/get?track_name=' + encodeURIComponent(title) + '&artist_name=' + encodeURIComponent(artist),
            'https://lrclib.net/api/search?q=' + encodeURIComponent((artist + ' ' + title).trim()),
            'https://lrclib.net/api/search?q=' + encodeURIComponent(title)
        ];

        // 厳密 get
        try {
            const res = await fetch(queries[0]);
            if (res.ok) {
                const data = await res.json();
                if (data.syncedLyrics) return data.syncedLyrics;
            }
        } catch (e) { /* noop */ }

        // search API フォールバック
        for (let i = 1; i < queries.length; i++) {
            try {
                const res = await fetch(queries[i]);
                if (res.ok) {
                    const data = await res.json();
                    const found = data.find(s => s.syncedLyrics);
                    if (found) return found.syncedLyrics;
                }
            } catch (e) { continue; }
        }
        return null;
    };
    /**
     * v2.07: 歌詞の候補を複数集める（歌詞選択取込 / この曲の歌詞を取込）。
     *   get(厳密) → search(track_name+artist_name) → search(q=artist title) → search(q=title)
     *   を順に呼び、id で重複を除く。時間付きの歌詞(syncedLyrics)があるものだけを返す。
     *   曲の長さ(秒)が分かっていれば、長さの近い順に並べる。
     * @returns {Promise<Array>} LRCLIB のレコードの配列
     */
    MOMO.api.searchCandidates = async function (title, artist, durationSec) {
        const urls = [];
        if (title && artist) {
            urls.push({ get: true, url: 'https://lrclib.net/api/get?track_name=' + encodeURIComponent(title) + '&artist_name=' + encodeURIComponent(artist) });
            urls.push({ url: 'https://lrclib.net/api/search?track_name=' + encodeURIComponent(title) + '&artist_name=' + encodeURIComponent(artist) });
            urls.push({ url: 'https://lrclib.net/api/search?q=' + encodeURIComponent((artist + ' ' + title).trim()) });
        }
        if (title) urls.push({ url: 'https://lrclib.net/api/search?q=' + encodeURIComponent(title) });

        const seen = new Set();
        const out = [];
        for (const u of urls) {
            try {
                const res = await fetch(u.url);
                if (!res.ok) continue;
                const data = await res.json();
                const arr = u.get ? [data] : (Array.isArray(data) ? data : []);
                for (const s of arr) {
                    if (!s || !s.syncedLyrics) continue;
                    const key = s.id != null ? 'id' + s.id : 'k' + s.trackName + '|' + s.artistName + '|' + s.duration;
                    if (seen.has(key)) continue;
                    seen.add(key);
                    out.push(s);
                }
            } catch (e) { /* noop */ }
        }
        if (typeof durationSec === 'number' && isFinite(durationSec) && durationSec > 0) {
            const dist = s => (typeof s.duration === 'number') ? Math.abs(s.duration - durationSec) : 1e9;
            out.sort((a, b) => dist(a) - dist(b));
        }
        return out;
    };
})();
