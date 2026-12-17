// MOMO Player — 曲名の後からの読み直し、再生中の曲の表示・追加タグ、再生の操作ボタン
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== V9: 曲名バックグラウンド再解析（取込時文字化けしたMP3曲名のみ） =====
async function startTitleBgReanalysis(tracksToReanalyze) {
  if (!tracksToReanalyze || tracksToReanalyze.length === 0) return;
  // アーティスト・アルバムは変更しない。曲名のみ。
  (async () => {
    const BATCH = 10;
    for (let i = 0; i < tracksToReanalyze.length; i += BATCH) {
      const batch = tracksToReanalyze.slice(i, i+BATCH);
      await Promise.allSettled(batch.map(async track => {
        if (!track.file || track.format !== 'mp3') return;
        try {
          const buf = await readMP3TagBuffer(track.file);
          const tag = parseID3(buf);
          if (!tag.title) return;
          // 文字化けが改善しているか確認：元のタイトルに不正文字があれば差し替え
          const newTitle = tag.title;
          if (newTitle === track.title) return; // 同じなら更新不要
          if (!newTitle || /\uFFFD/.test(track.title) || containsMojibake(track.title)) {
            track.title = newTitle;
            // DOM更新
            const row = document.querySelector(`.lib-track-row[data-cache-key="${CSS.escape(track.cacheKey||'')}"]`);
            if (row) {
              const nameEl = row.querySelector('.lib-track-name');
              if (nameEl) {
                const lyricsIcon = track.hasLyrics ? `<span id="lyrics-icon-badge" title="${t('hasLyricsTitle')}">♪</span>` : '';
                nameEl.innerHTML = esc(newTitle) + lyricsIcon;
              }
            }
            // DB更新
            if (db) {
              try {
                const tx = db.transaction(DB_STORE, 'readwrite');
                const req = tx.objectStore(DB_STORE).get(track.cacheKey);
                req.onsuccess = e => { const rec=e.target.result; if(rec){rec.title=newTitle;tx.objectStore(DB_STORE).put(rec);} };
              } catch(e) {}
            }
          }
        } catch(e) {}
      }));
      await new Promise(r => setTimeout(r, 0));
    }
  })();
}

function containsMojibake(str) {
  if (!str) return false;
  let latin=0;
  for (let i=0; i<str.length; i++) {
    const c=str.charCodeAt(i);
    if (c>=0xC0&&c<=0xFF) latin++;
  }
  return str.length>2 && latin/str.length>0.4;
}

async function updateNowPlaying() {
  const track = state.playlist[state.currentIndex]; if(!track) return;
  document.getElementById('meta-title').textContent  = track.title||'—';
  document.getElementById('meta-artist').textContent = track.artist||'—';
  document.getElementById('meta-album').textContent  = track.album||'—';
  document.getElementById('meta-track').textContent  = track.track ? 'Track '+track.track : '';
  document.getElementById('meta-filepath').textContent = track.path||'';

  // V9: 文字コード切替ボタン表示（v10: lang-switcher下に移動）
  const encSw = document.getElementById('encoding-switcher-outer');
  if (encSw) encSw.style.display = 'block'; // v9k: 全フォーマットで表示（v12.05 段7: 既定の非表示は style.css）
  const _encSel = document.getElementById('enc-select');
  if (_encSel) _encSel.value = state.currentEncoding;

  // v8: artData後読み（artsストアから）
  const artDiv = document.getElementById('album-art'), ph = document.getElementById('album-art-placeholder');
  const showArt = (blobUrl) => {
    artDiv.style.backgroundImage = `url(${blobUrl})`;
    ph.style.visibility = 'hidden';
  };
  const clearArt = () => {
    artDiv.style.backgroundImage = '';
    ph.style.visibility = 'visible';
  };
  if (track.artBlob) {
    showArt(track.artBlob);
  } else if (db) {
    const albumKey = getArtKey(track);
    const artRecord = await artGet(albumKey);
    if (artRecord && artRecord.artData) {
      try {
        const blob = URL.createObjectURL(new Blob([artRecord.artData]));
        track.artBlob = blob;
        showArt(blob);
      } catch(e) { clearArt(); }
    } else {
      clearArt();
    }
  } else {
    clearArt();
  }

  // v8: 追加タグ（MP3のみ、再生時にファイルから読み込み）
  clearExtraTags();
  if (track.format === 'mp3' && track.file) {
    // v9i: アルバム名もファイルから再読みして上書き（TALBが空ならダッシュ）
    (async () => {
      try {
        const buf = await readMP3TagBuffer(track.file);
        const tag = parseID3(buf);
        document.getElementById('meta-album').textContent = (tag.album ? stripNull(tag.album) : null) || '—';
      } catch(e) {}
    })();
    loadExtraTags(track);
  } else if (track.format === 'mp3' && !track.file) {
    resolveTrackUrl(track).then(url => {
      if (!url) return;
      const rootEntry = state.rootFolders.find(f => f.folderPath === track.rootFolder || track.path.startsWith(f.folderPath));
      if (!rootEntry || !rootEntry.directoryHandle) return;
      const parts = track.path.split('/');
      (async () => {
        try {
          let handle = rootEntry.directoryHandle;
          for (let i = 0; i < parts.length - 1; i++) handle = await handle.getDirectoryHandle(parts[i]);
          const fh = await handle.getFileHandle(parts[parts.length - 1]);
          const file = await fh.getFile();
          track.file = file;
          // v9i: アルバム名もファイルから再読みして上書き（TALBが空ならダッシュ）
          try {
            const buf2 = await readMP3TagBuffer(file);
            const tag2 = parseID3(buf2);
            document.getElementById('meta-album').textContent = (tag2.album ? stripNull(tag2.album) : null) || '—';
          } catch(e) {}
          loadExtraTags(track);
        } catch(e) {}
      })();
    });
  }

  // V9: 歌詞初期化（再生開始時）
  initLyricsForTrack(track);
}

function clearExtraTags() {
  ['meta-composer','meta-genre','meta-year','meta-disc','meta-comment'].forEach(id => {
    const el = document.getElementById(id);
    el.style.display = 'none';
    el.textContent = '';
  });
  document.getElementById('meta-extra').style.display = 'none';
}

async function loadExtraTags(track) {
  if (!track.file) return;
  try {
    const buf = await readMP3TagBuffer(track.file);
    const extra = parseID3Extra(buf);
    let hasAny = false;
    if (extra.composer) { setExtraTag('meta-composer', t('tagComposer') + extra.composer); hasAny = true; }
    if (extra.genre)    { setExtraTag('meta-genre',    t('tagGenre') + extra.genre); hasAny = true; }
    else                { setExtraTag('meta-genre',    t('noGenre')); hasAny = true; }
    if (extra.year)     { setExtraTag('meta-year',     t('tagYear') + extra.year); hasAny = true; }
    if (extra.discNum)  { setExtraTag('meta-disc',     t('tagDisc') + extra.discNum); hasAny = true; }
    if (extra.comment)  { setExtraTag('meta-comment',  extra.comment); hasAny = true; }
    if (hasAny) document.getElementById('meta-extra').style.display = 'block';
  } catch(e) {}
}
function setExtraTag(id, text) {
  const el = document.getElementById(id);
  el.textContent = text;
  el.style.display = 'block';
}

// v8: 追加タグ解析（TCOM/TCON/TDRC/TYER/COMM/TPOS）
function parseID3Extra(buffer) {
  const data = new Uint8Array(buffer);
  const res  = { composer:null, genre:null, year:null, comment:null, discNum:null };
  if (data[0]!==0x49||data[1]!==0x44||data[2]!==0x33) return res;
  const ver  = data[3];
  const size = ((data[6]&0x7f)<<21)|((data[7]&0x7f)<<14)|((data[8]&0x7f)<<7)|(data[9]&0x7f);
  let pos    = 10;
  if (data[5]&0x40) pos+=10;
  while (pos<10+size-10) {
    if (pos+10>data.length) break;
    const fid = String.fromCharCode(data[pos],data[pos+1],data[pos+2],data[pos+3]);
    if (fid==='\0\0\0\0') break;
    let fsz;
    if (ver>=4) fsz=((data[pos+4]&0x7f)<<21)|((data[pos+5]&0x7f)<<14)|((data[pos+6]&0x7f)<<7)|(data[pos+7]&0x7f);
    else        fsz=(data[pos+4]<<24)|(data[pos+5]<<16)|(data[pos+6]<<8)|data[pos+7];
    if (fsz<=0||fsz>10000000) break;
    const fd  = data.slice(pos+10,pos+10+fsz);
    const enc = fd[0];
    const sb  = fd.slice(1);
    if      (fid==='TCOM') res.composer = stripNull(decodeTagString(sb,enc));
    else if (fid==='TCON') { let g=stripNull(decodeTagString(sb,enc)); res.genre=g.replace(/^\((\d+)\)$/,(_,n)=>n)||g||null; }
    else if (fid==='TDRC'||fid==='TYER') { if(!res.year) res.year=stripNull(decodeTagString(sb,enc)).slice(0,4)||null; }
    else if (fid==='TPOS') res.discNum = stripNull(decodeTagString(sb,enc));
    else if (fid==='COMM') {
      // COMM: enc(1) + lang(3) + short desc(null) + text
      if (fd.length>5) {
        let i2=4; while(i2<fd.length&&fd[i2]!==0) i2++; i2++;
        if (i2<fd.length) {
          const cmt = stripNull(decodeTagString(fd.slice(i2),enc));
          if (cmt) res.comment = cmt;
        }
      }
    }
    pos+=10+fsz;
  }
  return res;
}

function highlightPlaying() {
  document.querySelectorAll('.lib-track-row,.lib-album-row,.lib-artist-row').forEach(r=>r.classList.remove('playing'));
  const t=state.playlist[state.currentIndex]; if(!t) return;
  // v8: urlがない場合はcacheKeyで照合
  document.querySelectorAll('.lib-track-row').forEach(r=>{
    const match = (t.url && r.dataset.url===t.url) || (t.cacheKey && r.dataset.cacheKey===t.cacheKey);
    if(match){
      r.classList.add('playing');
      const ak=r.dataset.artistKey, bk=r.dataset.albumKey;
      if(ak) document.querySelectorAll(`.lib-artist-row[data-artist-key="${CSS.escape(ak)}"]`).forEach(ar=>ar.classList.add('playing'));
      if(ak&&bk) document.querySelectorAll(`.lib-album-row[data-artist-key="${CSS.escape(ak)}"][data-album-key="${CSS.escape(bk)}"]`).forEach(ar=>ar.classList.add('playing'));
    }
  });
}
// 再生停止時にplayingクラスをすべて除去
function clearPlayingHighlight() {
  document.querySelectorAll('.lib-track-row,.lib-album-row,.lib-artist-row').forEach(r=>r.classList.remove('playing'));
}
function updatePlayBtn() { document.getElementById('btn-play').textContent=state.isPlaying?'⏸':'▶'; }

audio.addEventListener('timeupdate',()=>{
  const d=audio.duration||0;
  document.getElementById('time-cur').textContent=fmtDur(audio.currentTime);
  document.getElementById('time-dur').textContent=fmtDur(d);
  if(!seekDragging) document.getElementById('seek-bar').value=d?(audio.currentTime/d*100):0;
});
audio.addEventListener('ended', () => {
  if (state.isRepeat) { audio.play(); return; }

  // リストが空 → 停止
  if (state.playlist.length === 0) {
    state.isPlaying = false; updatePlayBtn(); clearPlayingHighlight(); stopLyricsTimer(); showViz(); return;
  }

  // currentIndex=-1 は「現在の曲がリストから消えた」→ 先頭から再生
  if (state.currentIndex < 0) {
    state.currentIndex = 0;
  } else {
    const next = state.currentIndex + 1;
    if (next >= state.playlist.length) {
      // リスト末尾 → 停止
      state.isPlaying = false; updatePlayBtn(); clearPlayingHighlight(); stopLyricsTimer(); showViz(); return;
    }
    state.currentIndex = next;
  }

  // v12.05 段3: playTrackAt に一本化
  playTrackAt(state.currentIndex);
});

let seekDragging=false;
const seekBar=document.getElementById('seek-bar');
seekBar.addEventListener('mousedown',()=>seekDragging=true);
seekBar.addEventListener('touchstart',()=>seekDragging=true);
seekBar.addEventListener('input',()=>{document.getElementById('time-cur').textContent=fmtDur((audio.duration||0)*seekBar.value/100);});
seekBar.addEventListener('change',()=>{seekDragging=false;if(audio.duration)audio.currentTime=audio.duration*seekBar.value/100;});

document.getElementById('btn-play').addEventListener('click',()=>{
  initAudio(); if(audioCtx.state==='suspended') audioCtx.resume();
  // プレイリストが空で選択アイテムがあればプレイリストを構築
  const si = state.selectedItems;
  if(state.playlist.length===0 && (si.artists.size>0||si.albums.size>0||si.tracks.size>0)){
    updatePlaylistFromSelection();
  }
  if(state.playlist.length===0) return;
  if(state.currentIndex===-1) state.currentIndex=0;
  if(state.isPlaying){audio.pause();state.isPlaying=false;}
  else{
    const track = state.playlist[state.currentIndex];
    if(track){
      if(track.url && audio.src === track.url){
        // 今の曲が読み込み済み → 止めた位置から再開
        audio.play().catch(()=>{});
        state.isPlaying=true;
        updateNowPlaying(); highlightPlaying();
      } else {
        // v12.05 段3: まだ読み込んでいない → playTrackAt で読み込んで鳴らす
        playTrackAt(state.currentIndex);
      }
    }
  }
  updatePlayBtn();
});
document.getElementById('btn-stop').addEventListener('click',()=>{audio.pause();audio.currentTime=0;state.isPlaying=false;updatePlayBtn();clearPlayingHighlight();stopLyricsTimer();showViz();});
// v12.05 段3: ⏮⏭ は playTrackAt に一本化（停止中は曲を読み込むだけ）
document.getElementById('btn-prev').addEventListener('click',()=>{if(state.playlist.length===0)return;const i=state.isShuffle?Math.floor(Math.random()*state.playlist.length):Math.max(0,state.currentIndex-1);playTrackAt(i,{autoplay:state.isPlaying});});
document.getElementById('btn-next').addEventListener('click',()=>{if(state.playlist.length===0)return;const i=state.isShuffle?Math.floor(Math.random()*state.playlist.length):Math.min(state.playlist.length-1,state.currentIndex+1);playTrackAt(i,{autoplay:state.isPlaying});});
document.getElementById('btn-shuf').addEventListener('click',()=>{state.isShuffle=!state.isShuffle;document.getElementById('btn-shuf').classList.toggle('active',state.isShuffle);});
document.getElementById('btn-rep').addEventListener('click',()=>{state.isRepeat=!state.isRepeat;document.getElementById('btn-rep').classList.toggle('active',state.isRepeat);});
document.getElementById('vol-slider').addEventListener('input',e=>{const v=parseFloat(e.target.value);if(gainNode)gainNode.gain.value=v;else audio.volume=v;document.getElementById('vol-val').textContent=Math.round(v*100)+'%';});
document.querySelectorAll('.eq-slider').forEach(sl=>{sl.addEventListener('input',()=>{const i=parseInt(sl.dataset.i),v=parseFloat(sl.value);document.getElementById('eq-val-'+i).textContent=(v>0?'+':'')+v;if(eqNodes[i])eqNodes[i].gain.value=v;});});
document.getElementById('eq-reset').addEventListener('click',()=>{document.querySelectorAll('.eq-slider').forEach((sl,i)=>{sl.value=0;document.getElementById('eq-val-'+i).textContent='0';if(eqNodes[i])eqNodes[i].gain.value=0;});});
['mp3','flac','wav'].forEach(fmt=>{document.getElementById('chk-'+fmt).addEventListener('change',e=>{state.formatFilter[fmt]=e.target.checked;rebuildLibrary();});});
