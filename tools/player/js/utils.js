// MOMO Player — 小さな道具（時間の表示・HTML の文字の置き換え）。どのファイルからも使うので最初に読む
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== UTILS =====
function fmtDur(s){s=Math.floor(s||0);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
