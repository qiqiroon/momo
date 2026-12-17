// MOMO Player — 音の仕組み（AudioContext・EQ）とスペクトラムの描画
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== AUDIO ENGINE =====
let audioCtx, analyser, srcNode, gainNode, eqNodes = [];
const audio = new Audio();

function initAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  srcNode  = audioCtx.createMediaElementSource(audio);
  gainNode = audioCtx.createGain();
  gainNode.gain.value = 0.8;
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  const freqs = [60,250,1000,4000,16000];
  const types = ['lowshelf','peaking','peaking','peaking','highshelf'];
  let prev = srcNode;
  freqs.forEach((f,i) => {
    const filt = audioCtx.createBiquadFilter();
    filt.type = types[i]; filt.frequency.value = f; filt.gain.value = 0;
    eqNodes.push(filt); prev.connect(filt); prev = filt;
  });
  prev.connect(gainNode);
  gainNode.connect(analyser);
  analyser.connect(audioCtx.destination);
}

// ===== VISUALIZER =====
const canvas = document.getElementById('viz');
const gfx    = canvas.getContext('2d');
function drawViz() {
  requestAnimationFrame(drawViz);
  const W = canvas.offsetWidth, H = canvas.offsetHeight;
  if (W === 0) return;
  canvas.width = W * devicePixelRatio; canvas.height = H * devicePixelRatio;
  gfx.scale(devicePixelRatio, devicePixelRatio);
  gfx.clearRect(0, 0, W, H);
  if (!analyser || !state.isPlaying) {
    gfx.strokeStyle = 'rgba(249,115,22,0.12)'; gfx.lineWidth = 1.5; gfx.beginPath();
    const t = Date.now();
    for (let x = 0; x < W; x++) {
      const y = H/2 + Math.sin(x*0.03+t*0.0008)*5 + Math.sin(x*0.07+t*0.0012)*3;
      x===0 ? gfx.moveTo(x,y) : gfx.lineTo(x,y);
    }
    gfx.stroke(); return;
  }
  const buf = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(buf);
  const barW = (W/buf.length)*2.2; let x = 0;
  for (let i = 0; i < buf.length; i++) {
    const v=buf[i]/255, h=v*H;
    const g=gfx.createLinearGradient(0,H-h,0,H);
    g.addColorStop(0,'#f97316'); g.addColorStop(1,'rgba(249,115,22,0.15)');
    gfx.fillStyle=g; gfx.fillRect(x,H-h,Math.max(1,barW-1),h);
    x+=barW; if(x>W) break;
  }
}
drawViz();
