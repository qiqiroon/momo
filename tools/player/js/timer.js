// MOMO Player — タイマー再生・スリープタイマー
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== v10c: タイマー再生・スリープタイマー機能 =====

// --- タイマー再生 ---
// 保存形式: { start: "7:30", end: "8:00", active: true }
// 時刻は "H:MM" または "HH:MM" 形式。24以上は翌日分（25:00=翌1:00等）
// アクティブ状態はlocalStorageに保存（再起動後も記憶）

const TIMER_PLAY_KEY = 'momoTimerPlay';
let _timerCheckInterval = null;
let _timerFading = false;
let _timerPlayState = { start: '', end: '', active: false };

function loadTimerPlayState() {
  try {
    const d = JSON.parse(localStorage.getItem(TIMER_PLAY_KEY) || 'null');
    if (d && typeof d.start === 'string') _timerPlayState = d;
  } catch(e) {}
}

function saveTimerPlayState() {
  try { localStorage.setItem(TIMER_PLAY_KEY, JSON.stringify(_timerPlayState)); } catch(e) {}
}

// "7:30" → 分単位の数値（= 7*60+30 = 450）
function parseTimerMinutes(str) {
  if (!str || !str.trim()) return null;
  const m = str.trim().match(/^(\d{1,2}):([0-5]\d)$/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

// 分単位 → "H:MM" 文字列
function fmtTimerTime(mins) {
  return Math.floor(mins / 60) + ':' + String(mins % 60).padStart(2, '0');
}

// 現在の「今日基準」分数（0〜1439）
function nowMinutes() {
  const n = new Date();
  return n.getHours() * 60 + n.getMinutes();
}

// ボタン表示更新
function updateTimerBtn() {
  const btn = document.getElementById('btn-timer');
  const lbl = document.getElementById('timer-label');
  if (!btn) return;
  if (_timerPlayState.active && _timerPlayState.start) {
    let label = _timerPlayState.start;
    if (_timerPlayState.end) label += '-' + _timerPlayState.end;
    // v10d: アイコン+時刻を表示、TIMERラベルを隠す
    if (btn.firstChild && btn.firstChild.nodeType === Node.TEXT_NODE) {
      btn.firstChild.textContent = '⏰' + label;
    } else {
      btn.insertBefore(document.createTextNode('⏰' + label), btn.firstChild);
    }
    if (lbl) lbl.style.display = 'none';
    btn.classList.add('active');
  } else {
    // v10d: アイコンのみ表示、TIMERラベルを表示
    if (btn.firstChild && btn.firstChild.nodeType === Node.TEXT_NODE) {
      btn.firstChild.textContent = '⏰';
    }
    if (lbl) lbl.style.display = '';
    btn.classList.remove('active');
  }
}

// フェードイン（gainNodeのvalueを0→元の音量へ）
function fadeIn(durationSec) {
  const slider = document.getElementById('vol-slider');
  const targetVol = slider ? parseFloat(slider.value) : 0.8;
  if (!gainNode) return;
  _timerFading = true;
  const startTime = audioCtx.currentTime;
  gainNode.gain.cancelScheduledValues(startTime);
  gainNode.gain.setValueAtTime(0, startTime);
  gainNode.gain.linearRampToValueAtTime(targetVol, startTime + durationSec);
  setTimeout(() => { _timerFading = false; }, durationSec * 1000 + 100);
}

// フェードアウト後に停止
function fadeOutAndStop(durationSec) {
  if (!gainNode || !state.isPlaying) return;
  _timerFading = true;
  const startTime = audioCtx.currentTime;
  const curVol = gainNode.gain.value;
  gainNode.gain.cancelScheduledValues(startTime);
  gainNode.gain.setValueAtTime(curVol, startTime);
  gainNode.gain.linearRampToValueAtTime(0, startTime + durationSec);
  setTimeout(() => {
    audio.pause();
    state.isPlaying = false;
    updatePlayBtn();
    // ゲインを元の音量に戻す
    const slider = document.getElementById('vol-slider');
    const vol = slider ? parseFloat(slider.value) : 0.8;
    if (gainNode) gainNode.gain.setValueAtTime(vol, audioCtx.currentTime);
    _timerFading = false;
  }, durationSec * 1000 + 100);
}

// 毎分タイマーチェック
function checkTimerPlay() {
  if (!_timerPlayState.active || !_timerPlayState.start) return;
  const startMins = parseTimerMinutes(_timerPlayState.start);
  if (startMins === null) return;
  const endMins = _timerPlayState.end ? parseTimerMinutes(_timerPlayState.end) : null;
  const now = nowMinutes();

  // 24以上の場合は翌日扱い（now + 1440 で比較）
  // 開始チェック：現在時刻が開始時刻に一致（±1分）かつ未再生
  const nowNorm = now; // 0〜1439
  const startNorm = startMins % 1440;
  if (nowNorm === startNorm && !state.isPlaying) {
    initAudio();
    if (state.playlist.length > 0) {
      const idx = state.currentIndex >= 0 ? state.currentIndex : 0;
      // gainを0にしてからフェードイン
      if (gainNode) gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
      // v12.05 段3: 曲の読み込みを待ってから鳴らす（以前は待たずに鳴らし、前の音や無音のままになった）
      playTrackAt(idx).then(ok => {
        if (ok) { fadeIn(10); return; } // 10秒フェードイン
        if (gainNode) gainNode.gain.value = parseFloat(document.getElementById('vol-slider').value);
      });
    }
  }

  // 終了チェック
  if (endMins !== null) {
    const endNorm = endMins % 1440;
    if (nowNorm === endNorm && state.isPlaying) {
      fadeOutAndStop(10); // 10秒フェードアウト
    }
  }
}

function startTimerCheck() {
  if (_timerCheckInterval) clearInterval(_timerCheckInterval);
  _timerCheckInterval = setInterval(checkTimerPlay, 30000); // 30秒ごと
}

// パネル開閉
function openTimerPanel() {
  const panel = document.getElementById('timer-panel');
  const sleepPanel = document.getElementById('sleep-panel');
  if (!panel) return;
  const isOpen = panel.style.display === 'block';
  if (sleepPanel) sleepPanel.style.display = 'none';
  if (isOpen) {
    panel.style.display = 'none';
  } else {
    // 現在の設定を入力欄に反映
    document.getElementById('timer-start-input').value = _timerPlayState.start || '';
    document.getElementById('timer-end-input').value = _timerPlayState.end || '';
    panel.style.display = 'block';
  }
}

document.getElementById('btn-timer').addEventListener('click', (e) => {
  e.stopPropagation();
  // アクティブ時は1回目でパネルを開き、2回目で非アクティブ化
  openTimerPanel();
});

document.getElementById('timer-set-btn').addEventListener('click', () => {
  const startStr = document.getElementById('timer-start-input').value.trim();
  const endStr = document.getElementById('timer-end-input').value.trim();
  if (!parseTimerMinutes(startStr)) {
    showToast(t('timerStartInvalid'));
    return;
  }
  if (endStr && !parseTimerMinutes(endStr)) {
    showToast(t('timerEndInvalid'));
    return;
  }
  _timerPlayState = { start: startStr, end: endStr, active: true };
  saveTimerPlayState();
  updateTimerBtn();
  document.getElementById('timer-panel').style.display = 'none';
  showToast(tf('timerSetDone', {range: startStr + (endStr ? t('timerRangeSep') + endStr : '')}));
});

document.getElementById('timer-cancel-btn').addEventListener('click', () => {
  // アクティブなら非アクティブ化
  if (_timerPlayState.active) {
    _timerPlayState.active = false;
    saveTimerPlayState();
    updateTimerBtn();
  }
  document.getElementById('timer-panel').style.display = 'none';
});

// --- スリープタイマー ---
let _sleepTimerId = null;
let _sleepEndTime = 0; // Date.now() + ms
let _sleepDisplayId = null;

function updateSleepBtn() {
  const btn = document.getElementById('btn-sleep');
  const lbl = document.getElementById('sleep-label');
  if (!btn) return;
  if (_sleepTimerId !== null) {
    const remaining = Math.max(0, Math.ceil((_sleepEndTime - Date.now()) / 60000));
    // v10d: アイコン+残り時間を表示、SLEEPラベルを隠す
    if (btn.firstChild && btn.firstChild.nodeType === Node.TEXT_NODE) {
      btn.firstChild.textContent = '💤' + tf('sleepMin', {n: remaining});
    } else {
      btn.insertBefore(document.createTextNode('💤' + tf('sleepMin', {n: remaining})), btn.firstChild);
    }
    if (lbl) lbl.style.display = 'none';
    btn.classList.add('active');
  } else {
    // v10d: アイコンのみ表示、SLEEPラベルを表示
    if (btn.firstChild && btn.firstChild.nodeType === Node.TEXT_NODE) {
      btn.firstChild.textContent = '💤';
    }
    if (lbl) lbl.style.display = '';
    btn.classList.remove('active');
  }
}

function cancelSleepTimer() {
  if (_sleepTimerId) { clearTimeout(_sleepTimerId); _sleepTimerId = null; }
  if (_sleepDisplayId) { clearInterval(_sleepDisplayId); _sleepDisplayId = null; }
  _sleepEndTime = 0;
  updateSleepBtn();
}

function startSleepTimer(minutes) {
  cancelSleepTimer();
  const ms = minutes * 60 * 1000;
  _sleepEndTime = Date.now() + ms;
  _sleepTimerId = setTimeout(() => {
    cancelSleepTimer();
    if (state.isPlaying) {
      fadeOutAndStop(10);
    }
    showToast(t('sleepStopped'));
  }, ms);
  // 1分ごとに残り時間表示更新
  _sleepDisplayId = setInterval(() => { updateSleepBtn(); }, 60000);
  updateSleepBtn();
}

function openSleepPanel() {
  const panel = document.getElementById('sleep-panel');
  const timerPanel = document.getElementById('timer-panel');
  if (!panel) return;
  const isOpen = panel.style.display === 'block';
  if (timerPanel) timerPanel.style.display = 'none';
  if (isOpen) {
    panel.style.display = 'none';
  } else {
    panel.style.display = 'block';
  }
}

document.getElementById('btn-sleep').addEventListener('click', (e) => {
  e.stopPropagation();
  if (_sleepTimerId !== null) {
    // アクティブ中にクリック → キャンセル
    cancelSleepTimer();
    showToast(t('sleepCancelled'));
  } else {
    openSleepPanel();
  }
});

document.getElementById('sleep-set-btn').addEventListener('click', () => {
  const mins = parseInt(document.getElementById('sleep-min-input').value, 10);
  if (!mins || mins < 1) {
    showToast(t('sleepInvalid'));
    return;
  }
  startSleepTimer(mins);
  document.getElementById('sleep-panel').style.display = 'none';
  showToast(tf('sleepSetDone', {n: mins}));
});

document.getElementById('sleep-cancel-btn').addEventListener('click', () => {
  document.getElementById('sleep-panel').style.display = 'none';
});

// パネル外クリックで閉じる
document.addEventListener('click', (e) => {
  const timerPanel = document.getElementById('timer-panel');
  const sleepPanel = document.getElementById('sleep-panel');
  const timerWrap = document.getElementById('timer-panel-wrap');
  const sleepWrap = document.getElementById('sleep-panel-wrap');
  if (timerPanel && timerPanel.style.display === 'block' && timerWrap && !timerWrap.contains(e.target)) {
    timerPanel.style.display = 'none';
  }
  if (sleepPanel && sleepPanel.style.display === 'block' && sleepWrap && !sleepWrap.contains(e.target)) {
    sleepPanel.style.display = 'none';
  }
});

// 起動時にタイマー状態をロード
loadTimerPlayState();
updateTimerBtn();
startTimerCheck();
