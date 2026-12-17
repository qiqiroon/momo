// MOMO Player — タグの読み取り（文字コード・再生できる形式の判定・ID3/Vorbis・メタデータ）とフォルダの列挙
// v12.05 段7のあと: index.html の1つの script から分けた。読む順番は index.html の <script src> の並び（順番を変えるときは、読み込み時に動く文が後のファイルの関数を呼ばないことを確かめる）
'use strict';

// ===== ID3 TAG PARSER =====
// ===== V9: 文字コードデコード（強化版・enc指定対応） =====
function decodeTagString(bytes, enc, forceEnc) {
  // forceEnc: 'auto'|'sjis'|'unicode' — state.currentEncodingより上書き
  const mode = forceEnc || state.currentEncoding || 'auto';
  if (enc===1) {
    // UTF-16 with BOM（ID3v2.3仕様）。一部エンコーダーはBOMを省略する
    if (bytes.length >= 2 && bytes[0]===0xFF && bytes[1]===0xFE) {
      return new TextDecoder('utf-16le').decode(bytes.slice(2)).replace(/\0/g,'');
    }
    if (bytes.length >= 2 && bytes[0]===0xFE && bytes[1]===0xFF) {
      return new TextDecoder('utf-16be').decode(bytes.slice(2)).replace(/\0/g,'');
    }
    // BOMなし: UTF-16LEとして試み、nullバイトを除去
    try {
      const s = new TextDecoder('utf-16le').decode(bytes).replace(/\0/g,'');
      if (s && s.length > 0) return s;
    } catch(e) {}
    return new TextDecoder('latin1').decode(bytes);
  }
  if (enc===2) {
    // UTF-16BE without BOM（ID3v2.4）
    return new TextDecoder('utf-16be').decode(bytes).replace(/\0/g,'');
  }
  if (enc===3) return new TextDecoder('utf-8').decode(bytes).replace(/\0/g,'');
  // enc===0 (Latin-1宣言): 実態は多くの場合SJISかUTF-8
  if (mode === 'sjis') {
    try { const s=new TextDecoder('shift_jis').decode(bytes); if(s&&!s.includes('\uFFFD')) return s; } catch(e) {}
  } else if (mode === 'unicode') {
    try { const s=new TextDecoder('utf-8',{fatal:true}).decode(bytes); if(s) return s; } catch(e) {}
    try { return new TextDecoder('utf-8').decode(bytes); } catch(e) {}
  } else if (mode === 'big5') {
    // v9h: Big5-HKSCSモード（台湾向けタグ）
    try { const s=new TextDecoder('big5').decode(bytes); if(s&&!s.includes('\uFFFD')) return s; } catch(e) {}
  } else {
    // auto: UTF-8 → バイトパターン検査強化 → Big5 → SJIS → latin1
    try {
      const u = new TextDecoder('utf-8',{fatal:true}).decode(bytes);
      if (u && !/^[\x00-\x7F]*$/.test(u)) return u;
    } catch(e) {}
    // v9k: Big5をEUC-JPより先にチェック（EUC-JPの誤判定を防ぐ）
    if (looksLikeBig5(bytes)) {
      try { const s=new TextDecoder('big5').decode(bytes); if(s&&!s.includes('\uFFFD')) return s; } catch(e) {}
    }
    // V9強化: BOM/特徴バイトチェック
    if (hasEUCJPSignature(bytes)) {
      try { const s=new TextDecoder('euc-jp').decode(bytes); if(s&&!s.includes('\uFFFD')) return s; } catch(e) {}
    }
    // v9k: Big5はEUC-JPより先に済み（上記）
    if (looksLikeShiftJis(bytes)) {
      try { const s=new TextDecoder('shift_jis').decode(bytes); if(s&&!s.includes('\uFFFD')) return s; } catch(e) {}
    }
  }
  return new TextDecoder('latin1').decode(bytes);
}
function looksLikeShiftJis(bytes) {
  let sjis=0, nonAscii=0;
  for (let i=0; i<bytes.length-1; i++) {
    const b=bytes[i];
    if ((b>=0x81&&b<=0x9F)||(b>=0xE0&&b<=0xFC)) {
      const b2=bytes[i+1];
      if ((b2>=0x40&&b2<=0x7E)||(b2>=0x80&&b2<=0xFC)) { sjis++; nonAscii++; i++; continue; }
    }
    if (b>=0xA1&&b<=0xDF) { sjis+=0.5; nonAscii++; continue; }
    if (b>0x7F) nonAscii++;
  }
  return nonAscii>0 && sjis/nonAscii>0.5;
}
// V9: EUC-JP特徴バイト検査
function hasEUCJPSignature(bytes) {
  let euc=0;
  for (let i=0; i<bytes.length-1; i++) {
    const b=bytes[i];
    if (b>=0xA1&&b<=0xFE) {
      const b2=bytes[i+1];
      if (b2>=0xA1&&b2<=0xFE) { euc++; i++; }
    }
  }
  return euc>2;
}
// v9h: Big5-HKSCS特徴バイト検査（SJISリード範囲外の0xA1-0xDFをリードとするペアを検出）
function looksLikeBig5(bytes) {
  let big5=0, nonAscii=0, i=0;
  while (i<bytes.length-1) {
    const b=bytes[i];
    if (b>=0xA1&&b<=0xFE) {
      const b2=bytes[i+1];
      if ((b2>=0x40&&b2<=0x7E)||(b2>=0xA1&&b2<=0xFE)) {
        // SJISリード(0x81-0x9F / 0xE0-0xFC)に該当しない場合のみBig5スコア加算
        if (!((b>=0x81&&b<=0x9F)||(b>=0xE0&&b<=0xFC))) big5++;
        nonAscii++; i+=2; continue;
      }
    }
    if (b>0x7F) nonAscii++;
    i++;
  }
  return nonAscii>0 && big5/nonAscii>0.15; // v9k: 閾値を下げてBig5検出感度を上げる
}
const stripNull = s => s.replace(/\0+$/,'').trim();

// ===== V9: ブラウザ再生対応チェック =====
function detectSupportedFormats() {
  const tmp = new Audio();
  const check = (mime) => tmp.canPlayType(mime) !== '';
  state.supportedFormats = {
    mp3:  true,
    flac: check('audio/flac'),
    wav:  true,
    m4a:  check('audio/mp4; codecs="mp4a.40.2"') || check('audio/x-m4a'),
    ogg:  check('audio/ogg; codecs=vorbis'),
    opus: check('audio/ogg; codecs=opus') || check('audio/webm; codecs=opus'),
    aif:  check('audio/aiff') || check('audio/x-aiff'),
    wma:  false,
    dsf:  false,
  };
  // V9: 静的HTMLに書かれた全フォーマットのラベルにスタイルを適用
  applyFormatFilterStyles();
}

function applyFormatFilterStyles() {
  const allFmts = ['mp3','flac','wav','m4a','ogg','opus','aif','wma','dsf'];
  allFmts.forEach(fmt => {
    const supported = state.supportedFormats[fmt] === true;
    // V9e: 非対応形式はformatFilterの初期値をfalse（チェックOFF）にする
    if (!(fmt in state.formatFilter)) state.formatFilter[fmt] = supported;
    const label = document.getElementById('fmt-label-' + fmt);
    const cb = document.getElementById('chk-' + fmt);
    if (!label || !cb) return;
    if (!supported) {
      label.classList.add('no-playback');
      label.title = t('noPlayInBrowser');
      // チェックボックスの初期値をOFFに設定
      cb.checked = false;
      state.formatFilter[fmt] = false;
      if (!label.querySelector('.fmt-no-play-icon')) {
        const icon = document.createElement('span');
        icon.className = 'fmt-no-play-icon';
        icon.textContent = '🚫';
        label.appendChild(icon);
      }
    }
    cb.addEventListener('change', e => {
      state.formatFilter[fmt] = e.target.checked;
      rebuildLibrary();
    });
  });
}


function parseID3(buffer) {
  const data = new Uint8Array(buffer);
  const res  = { title:null, artist:null, albumArtist:null, album:null, track:null, artData:null };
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
    if      (fid==='TIT2') res.title       = stripNull(decodeTagString(sb,enc));
    else if (fid==='TPE1') res.artist      = stripNull(decodeTagString(sb,enc));
    else if (fid==='TPE2') res.albumArtist = stripNull(decodeTagString(sb,enc));
    else if (fid==='TALB') res.album       = stripNull(decodeTagString(sb,enc));
    else if (fid==='TRCK') { const t=stripNull(decodeTagString(sb,enc)); res.track=parseInt(t.split('/')[0])||null; }
    else if (fid==='APIC') {
      // fd[0]=encoding, fd[1..]=MIME\0, PictureType, Description\0(or \0\0 for UTF-16), imageData
      const apicEnc = fd[0];
      let i2 = 1;
      // MIME typeをスキップ（常に Latin-1, \0終端）
      while (i2 < fd.length && fd[i2] !== 0) i2++;
      i2++; // \0
      i2++; // Picture Type (1バイト)
      // Description をスキップ（enc=1/2はUTF-16なので\0\0終端、enc=0/3は\0終端）
      if (apicEnc === 1 || apicEnc === 2) {
        while (i2 + 1 < fd.length && !(fd[i2] === 0 && fd[i2+1] === 0)) i2 += 2;
        i2 += 2; // \0\0
      } else {
        while (i2 < fd.length && fd[i2] !== 0) i2++;
        i2++; // \0
      }
      if (i2 < fd.length) {
        const slice = fd.slice(i2);
        res.artData = slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength);
      }
    }
    pos+=10+fsz;
  }
  return res;
}

// ===== V9: FLAC / OGG / OPUS Vorbis Comment パーサー =====
function parseVorbisComment(data) {
  // data: Uint8Array of the Vorbis Comment packet
  const res = { title:null, artist:null, albumArtist:null, album:null, track:null, artData:null };
  let pos = 0;
  const readU32LE = () => { const v=data[pos]|(data[pos+1]<<8)|(data[pos+2]<<16)|(data[pos+3]<<24); pos+=4; return v>>>0; };
  const vendorLen = readU32LE();
  pos += vendorLen;
  if (pos+4 > data.length) return res;
  const commentCount = readU32LE();
  for (let i=0; i<commentCount; i++) {
    if (pos+4 > data.length) break;
    const len = readU32LE();
    if (pos+len > data.length) break;
    const comment = new TextDecoder('utf-8').decode(data.slice(pos, pos+len));
    pos += len;
    const eq = comment.indexOf('=');
    if (eq<0) continue;
    const key = comment.slice(0,eq).toUpperCase();
    const val = comment.slice(eq+1).trim();
    if (!val) continue;
    if (key==='TITLE')        res.title = val;
    else if (key==='ARTIST')  res.artist = val;
    else if (key==='ALBUMARTIST'||key==='ALBUM ARTIST') res.albumArtist = val;
    else if (key==='ALBUM')   res.album = val;
    else if (key==='TRACKNUMBER') res.track = parseInt(val.split('/')[0])||null;
    else if (key==='METADATA_BLOCK_PICTURE') {
      try {
        const bin = atob(val);
        const pic = new Uint8Array(bin.length);
        for (let j=0; j<bin.length; j++) pic[j]=bin.charCodeAt(j);
        // FLAC picture block: type(4)+mimeLen(4)+mime+descLen(4)+desc+w+h+depth+indexed(16)+dataLen(4)+data
        let p2=4; const mL=(pic[p2]<<24)|(pic[p2+1]<<16)|(pic[p2+2]<<8)|pic[p2+3]; p2+=4+mL;
        const dL=(pic[p2]<<24)|(pic[p2+1]<<16)|(pic[p2+2]<<8)|pic[p2+3]; p2+=4+dL+16;
        const imgL=(pic[p2]<<24)|(pic[p2+1]<<16)|(pic[p2+2]<<8)|pic[p2+3]; p2+=4;
        res.artData = pic.slice(p2, p2+imgL).buffer;
      } catch(e) {}
    }
  }
  return res;
}

function parseFLACTags(buffer) {
  const data = new Uint8Array(buffer);
  const res = { title:null, artist:null, albumArtist:null, album:null, track:null, artData:null };
  if (data[0]!==0x66||data[1]!==0x4C||data[2]!==0x61||data[3]!==0x43) return res; // fLaC
  let pos = 4;
  while (pos+4 <= data.length) {
    const blockHeader = data[pos];
    const isLast = (blockHeader & 0x80) !== 0;
    const blockType = blockHeader & 0x7F;
    const blockLen = (data[pos+1]<<16)|(data[pos+2]<<8)|data[pos+3];
    pos += 4;
    if (blockType === 4) { // VORBIS_COMMENT
      const vc = parseVorbisComment(data.slice(pos, pos+blockLen));
      Object.assign(res, vc);
    } else if (blockType === 6) { // PICTURE
      if (!res.artData) {
        try {
          // skip type(4)+mimeLen(4)+mime+descLen(4)+desc+w+h+depth+indexed(16)+dataLen(4)
          let p2=4; const mL=(data[pos+p2]<<24)|(data[pos+p2+1]<<16)|(data[pos+p2+2]<<8)|data[pos+p2+3]; p2+=4+mL;
          const dL=(data[pos+p2]<<24)|(data[pos+p2+1]<<16)|(data[pos+p2+2]<<8)|data[pos+p2+3]; p2+=4+dL+16;
          const iL=(data[pos+p2]<<24)|(data[pos+p2+1]<<16)|(data[pos+p2+2]<<8)|data[pos+p2+3]; p2+=4;
          res.artData = data.slice(pos+p2, pos+p2+iL).buffer;
        } catch(e) {}
      }
    }
    pos += blockLen;
    if (isLast) break;
  }
  return res;
}

function parseOGGTags(buffer) {
  // OGG コンテナからVorbis/OpusのComment packetを抽出
  const data = new Uint8Array(buffer);
  const res = { title:null, artist:null, albumArtist:null, album:null, track:null, artData:null };
  if (data[0]!==0x4F||data[1]!==0x67||data[2]!==0x67||data[3]!==0x53) return res; // OggS
  // 最初のOGGページ群からcomment headerを探す（最大3ページ読む）
  let pos = 0;
  let pageCount = 0;
  while (pos+27 <= data.length && pageCount < 6) {
    if (data[pos]!==0x4F||data[pos+1]!==0x67||data[pos+2]!==0x67||data[pos+3]!==0x53) break;
    const numSegments = data[pos+26];
    let pageDataLen = 0;
    for (let s=0; s<numSegments; s++) pageDataLen += data[pos+27+s];
    const headerLen = 27 + numSegments;
    const pageData = data.slice(pos+headerLen, pos+headerLen+pageDataLen);
    // Vorbis comment header: \x03vorbis  /  Opus tags: OpusTags
    const isVorbisComment = pageData[0]===3 && pageData[1]===0x76 && pageData[2]===0x6F;
    const isOpusTags = pageData[0]===0x4F && pageData[1]===0x70 && pageData[2]===0x75 && pageData[3]===0x73 && pageData[4]===0x54 && pageData[5]===0x61;
    if (isVorbisComment) {
      const vc = parseVorbisComment(pageData.slice(7));
      return vc;
    } else if (isOpusTags) {
      const vc = parseVorbisComment(pageData.slice(8));
      return vc;
    }
    pos += headerLen + pageDataLen;
    pageCount++;
  }
  return res;
}

function parseM4ATags(buffer) {
  // M4A/MP4 iTunesタグ (moov→udta→meta→ilst)
  const data = new Uint8Array(buffer);
  const res = { title:null, artist:null, albumArtist:null, album:null, track:null, artData:null };
  function readU32(p) { return ((data[p]<<24)|(data[p+1]<<16)|(data[p+2]<<8)|data[p+3])>>>0; }
  function findBox(d, start, end, name) {
    let p=start;
    while (p+8<=end) {
      const sz=((d[p]<<24)|(d[p+1]<<16)|(d[p+2]<<8)|d[p+3])>>>0;
      const nm=String.fromCharCode(d[p+4],d[p+5],d[p+6],d[p+7]);
      if (sz<8) break;
      if (nm===name) return {start:p, size:sz};
      p+=sz;
    }
    return null;
  }
  const ftyp = findBox(data,0,data.length,'ftyp');
  if (!ftyp) return res;
  const moov = findBox(data,0,data.length,'moov');
  if (!moov) return res;
  const udta = findBox(data,moov.start+8,moov.start+moov.size,'udta');
  if (!udta) return res;
  const meta = findBox(data,udta.start+8,udta.start+udta.size,'meta');
  if (!meta) return res;
  // meta box has 4-byte version/flags after header
  const ilst = findBox(data,meta.start+12,meta.start+meta.size,'ilst');
  if (!ilst) return res;
  const MAP = { '\xa9nam':'title','\xa9ART':'artist','aART':'albumArtist','\xa9alb':'album','trkn':'track','covr':'art' };
  let p=ilst.start+8;
  const end=ilst.start+ilst.size;
  while (p+8<=end) {
    const sz=readU32(p)>>>0;
    if (sz<8) break;
    const nm = String.fromCharCode(data[p+4],data[p+5],data[p+6],data[p+7]);
    const field = MAP[nm];
    if (field) {
      // data box inside
      const dataBox = findBox(data,p+8,p+sz,'data');
      if (dataBox && dataBox.size>16) {
        const type = readU32(dataBox.start+8)&0xFFFF;
        const content = data.slice(dataBox.start+16, dataBox.start+dataBox.size);
        if (field==='art') {
          res.artData = content.buffer.slice(content.byteOffset, content.byteOffset+content.byteLength);
        } else if (field==='track') {
          if (content.length>=4) res.track = (content[2]<<8)|content[3] || null;
        } else {
          try { const v=new TextDecoder('utf-8').decode(content).trim(); if(v) res[field]=v; } catch(e) {}
        }
      }
    }
    p+=sz;
  }
  return res;
}

function parseAIFTags(buffer) {
  // AIFF/AIFF-C: ID3チャンクまたはNAME/AUTH等
  const data = new Uint8Array(buffer);
  const res = { title:null, artist:null, albumArtist:null, album:null, track:null, artData:null };
  // FORM check
  if (data[0]!==0x46||data[1]!==0x4F||data[2]!==0x52||data[3]!==0x4D) return res;
  let pos = 12; // skip FORM+size+AIFF
  while (pos+8 <= data.length) {
    const ckID = String.fromCharCode(data[pos],data[pos+1],data[pos+2],data[pos+3]);
    const ckSize = (data[pos+4]<<24)|(data[pos+5]<<16)|(data[pos+6]<<8)|data[pos+7];
    pos += 8;
    if (ckID==='ID3 '||ckID==='id3 ') {
      const id3 = parseID3(data.slice(pos, pos+Math.min(ckSize,256*1024)).buffer);
      return id3;
    } else if (ckID==='NAME') {
      try { res.title = new TextDecoder('latin1').decode(data.slice(pos,pos+ckSize)).replace(/\0/g,'').trim(); } catch(e) {}
    } else if (ckID==='AUTH') {
      try { res.artist = new TextDecoder('latin1').decode(data.slice(pos,pos+ckSize)).replace(/\0/g,'').trim(); } catch(e) {}
    }
    pos += ckSize + (ckSize&1); // pad to even
    if (pos >= data.length) break;
  }
  return res;
}

function parseDSFTags(buffer) {
  // DSF: DSD header(28) + fmt(52) + data header → ID3 at end of file
  // buffer は先頭 + 末尾領域を渡す。ここでは先頭から読んでID3オフセットを取得
  const data = new Uint8Array(buffer);
  if (data[0]!==0x44||data[1]!==0x53||data[2]!==0x44||data[3]!==0x20) return {}; // DSD 
  // DSD chunk: 'DSD '(4) + chunkSize(8) + totalFileSize(8) + ID3offset(8)
  // id3Offset = bytes 20-27 (little-endian uint64, but we only care about lower 32 bits)
  const id3OffsetLo = (data[20])|(data[21]<<8)|(data[22]<<16)|(data[23]<<24);
  if (id3OffsetLo === 0 || id3OffsetLo >= buffer.byteLength) return {};
  const id3Data = data.slice(id3OffsetLo);
  return parseID3(id3Data.buffer);
}

function parseWMATags(buffer) {
  // ASF/WMA: ASF Header Object → Content Description + Extended Content
  const data = new Uint8Array(buffer);
  const res = { title:null, artist:null, albumArtist:null, album:null, track:null, artData:null };
  // ASF Header GUID: 30 26 B2 75 8E 66 CF 11 A6 D9 00 AA 00 62 CE 6C
  const HEADER_GUID = [0x30,0x26,0xB2,0x75,0x8E,0x66,0xCF,0x11,0xA6,0xD9,0x00,0xAA,0x00,0x62,0xCE,0x6C];
  for (let i=0; i<16; i++) { if (data[i]!==HEADER_GUID[i]) return res; }
  const readU16LE = (p) => data[p]|(data[p+1]<<8);
  const readU32LE = (p) => (data[p]|(data[p+1]<<8)|(data[p+2]<<16)|(data[p+3]<<24))>>>0;
  const readU64LE = (p) => readU32LE(p); // lower 32 bits only
  const decodeUTF16LE = (p, len) => { try { return new TextDecoder('utf-16le').decode(data.slice(p,p+len)).replace(/\0+$/,''); } catch(e) { return ''; } };
  const numHeaders = readU32LE(24);
  let pos = 30;
  // Content Description GUID: 75 B2 26 33 ...
  const CD_GUID  = [0x75,0xB2,0x26,0x33,0x8E,0x66,0xCF,0x11,0xA6,0xD9,0x00,0xAA,0x00,0x62,0xCE,0x6C];
  // Extended Content GUID: D2 D0 A4 40 ...
  const EXT_GUID = [0xD2,0xD0,0xA4,0x40,0xE3,0x07,0xD2,0x11,0x97,0xF0,0x00,0xA0,0xC9,0x5E,0xA8,0x50];
  for (let h=0; h<numHeaders && pos+24<=data.length; h++) {
    const guid = Array.from(data.slice(pos,pos+16));
    const sz = readU64LE(pos+16);
    const end = pos+sz;
    if (guid.every((b,i)=>b===CD_GUID[i])) {
      let p2=pos+24;
      const titleLen=readU16LE(p2); const authorLen=readU16LE(p2+2); const cpLen=readU16LE(p2+4);
      const descLen=readU16LE(p2+6); const ratingLen=readU16LE(p2+8); p2+=10;
      if (titleLen>0)  res.title  = decodeUTF16LE(p2, titleLen);  p2+=titleLen;
      if (authorLen>0) res.artist = decodeUTF16LE(p2, authorLen); p2+=authorLen;
    } else if (guid.every((b,i)=>b===EXT_GUID[i])) {
      let p2=pos+24;
      const descCount=readU16LE(p2); p2+=2;
      for (let d=0; d<descCount && p2<end; d++) {
        const nameLen=readU16LE(p2); p2+=2;
        const name=decodeUTF16LE(p2,nameLen).toLowerCase(); p2+=nameLen;
        const valType=readU16LE(p2); p2+=2;
        const valLen=readU16LE(p2); p2+=2;
        const val = valType===0 ? decodeUTF16LE(p2,valLen) : '';
        p2+=valLen;
        if (name==='wm/albumtitle'||name==='album') res.album=val||res.album;
        else if (name==='wm/albumartist') res.albumArtist=val||res.albumArtist;
        else if (name==='wm/tracknumber') res.track=parseInt(val)||res.track;
      }
    }
    pos = end;
    if (pos >= data.length) break;
  }
  return res;
}
const hasFSA = typeof window.showDirectoryPicker === 'function';

// V9: リアルタイム進捗・エラーログ付き再帰列挙（新形式・LRC対応）
async function collectFilesFromHandle(dirHandle, basePath='', countRef={n:0}, lrcHandles={}) {
  const results = [];
  try {
    for await (const [name, handle] of dirHandle.entries()) {
      const entryPath = basePath ? `${basePath}/${name}` : name;
      if (handle.kind === 'file') {
        if (/\.(mp3|flac|wav|wave|m4a|ogg|opus|aif|aiff|wma|dsf)$/i.test(name)) {
          results.push({ handle, path: entryPath, name });
          countRef.n++;
          if (countRef.n % 10 === 0 || countRef.n <= 10) {
            loadStatus.textContent = tf('enumerating', {n: countRef.n});
            await new Promise(r => setTimeout(r, 0));
          }
        } else if (/\.lrc$/i.test(name)) {
          // V9: LRCファイルを同フォルダの音楽ファイルと対応付けるためパスを記録
          lrcHandles[entryPath] = handle;
        }
      } else if (handle.kind === 'directory') {
        const sub = await collectFilesFromHandle(handle, entryPath, countRef, lrcHandles);
        results.push(...sub);
      }
    }
  } catch(e) {
    addErrorLog(tf('errFolderEnum', {path: basePath||'/', msg: e.message||e}));
    console.warn('列挙エラー:', basePath, e);
  }
  return results;
}

// ===== METADATA READING =====
// V9: 形式判定ヘルパー
function getFormat(ext) {
  const e = ext.toLowerCase();
  if (e==='mp3') return 'mp3';
  if (e==='flac') return 'flac';
  if (e==='wav'||e==='wave') return 'wav';
  if (e==='m4a') return 'm4a';
  if (e==='ogg') return 'ogg';
  if (e==='opus') return 'opus';
  if (e==='aif'||e==='aiff') return 'aif';
  if (e==='wma') return 'wma';
  if (e==='dsf') return 'dsf';
  return 'wav'; // fallback
}
// V9: 形式ごとの読み込みサイズ
function getReadSize(fmt) {
  if (fmt==='dsf') return null; // 末尾も必要なので特別処理
  if (fmt==='wma') return 512*1024;
  return 256*1024;
}
// v9n: MP3のID3タグを正確なサイズで読み込むヘルパー
// 大きいアルバムアート画像が256KB固定読み込みで切れる問題を修正（BUG-16）
async function readMP3TagBuffer(fileObj) {
  const hdr = new Uint8Array(await fileObj.slice(0, 10).arrayBuffer());
  let readSize = 256 * 1024;
  if (hdr[0]===0x49 && hdr[1]===0x44 && hdr[2]===0x33) {
    const id3Size = ((hdr[6]&0x7f)<<21)|((hdr[7]&0x7f)<<14)|((hdr[8]&0x7f)<<7)|(hdr[9]&0x7f);
    readSize = Math.max(readSize, 10 + id3Size);
  }
  return fileObj.slice(0, readSize).arrayBuffer();
}

async function readFileMeta(fileObj, pathOverride) {
  const path       = pathOverride || fileObj.webkitRelativePath || fileObj.name;
  const ext        = fileObj.name.split('.').pop().toLowerCase();
  const format     = getFormat(ext);
  const pathParts  = path.split('/');
  const parentFolder = pathParts.length>=2 ? pathParts[pathParts.length-2] : '';
  const baseName   = fileObj.name.replace(/\.[^.]+$/,'');
  const folderPath = pathParts.slice(0,-1).join('/');
  const cacheKey   = makeCacheKey(path, fileObj.size, fileObj.lastModified);

  // Try cache first
  if (db) {
    const cached = await dbGet(cacheKey);
    if (cached) {
      let artBlob = null;
      if (cached.artData) {
        try { artBlob = URL.createObjectURL(new Blob([cached.artData])); } catch(e) {}
      }
      return {
        file: fileObj, format, path, folderPath, cacheKey,
        url: URL.createObjectURL(fileObj),
        title: cached.title, artist: cached.artist,
        albumArtist: cached.albumArtist, album: cached.album,
        track: cached.track, duration: cached.duration || 0,
        artBlob, artData: cached.artData || null,
        fromTag: cached.fromTag, fromCache: true,
        rootFolder: cached.rootFolder || '',  // BUG1修正: キャッシュヒット時にrootFolderを設定
        canPlay: cached.canPlay !== undefined ? cached.canPlay : true,
        hasLyrics: cached.hasLyrics || false,
      };
    }
  }

  // Cache miss: parse tags
  const canPlay = state.supportedFormats[format] !== false;
  let meta = { title:baseName, artist:parentFolder, albumArtist:null, album:null, track:null, artData:null, fromTag:false };
  try {
    if (format==='mp3') {
      const buf = await readMP3TagBuffer(fileObj);
      const tag  = parseID3(buf);
      if (tag.title)       { meta.title=tag.title; meta.fromTag=true; }
      if (tag.artist)      { meta.artist=tag.artist; meta.fromTag=true; }
      if (tag.albumArtist)   meta.albumArtist=tag.albumArtist;
      if (tag.album)       { meta.album=tag.album; meta.fromTag=true; }
      if (tag.track)         meta.track=tag.track;
      if (tag.artData)       meta.artData=tag.artData;
    } else if (format==='flac') {
      const buf = await fileObj.slice(0,256*1024).arrayBuffer();
      const tag = parseFLACTags(buf);
      if (tag.title)       { meta.title=tag.title; meta.fromTag=true; }
      if (tag.artist)      { meta.artist=tag.artist; meta.fromTag=true; }
      if (tag.albumArtist)   meta.albumArtist=tag.albumArtist;
      if (tag.album)       { meta.album=tag.album; meta.fromTag=true; }
      if (tag.track)         meta.track=tag.track;
      if (tag.artData)       meta.artData=tag.artData;
    } else if (format==='ogg'||format==='opus') {
      const buf = await fileObj.slice(0,64*1024).arrayBuffer();
      const tag = parseOGGTags(buf);
      if (tag.title)       { meta.title=tag.title; meta.fromTag=true; }
      if (tag.artist)      { meta.artist=tag.artist; meta.fromTag=true; }
      if (tag.albumArtist)   meta.albumArtist=tag.albumArtist;
      if (tag.album)       { meta.album=tag.album; meta.fromTag=true; }
      if (tag.track)         meta.track=tag.track;
      if (tag.artData)       meta.artData=tag.artData;
    } else if (format==='m4a') {
      const buf = await fileObj.slice(0,256*1024).arrayBuffer();
      const tag = parseM4ATags(buf);
      if (tag.title)       { meta.title=tag.title; meta.fromTag=true; }
      if (tag.artist)      { meta.artist=tag.artist; meta.fromTag=true; }
      if (tag.albumArtist)   meta.albumArtist=tag.albumArtist;
      if (tag.album)       { meta.album=tag.album; meta.fromTag=true; }
      if (tag.track)         meta.track=tag.track;
      if (tag.artData)       meta.artData=tag.artData;
    } else if (format==='aif') {
      const buf = await fileObj.slice(0,256*1024).arrayBuffer();
      const tag = parseAIFTags(buf);
      if (tag.title)       { meta.title=tag.title; meta.fromTag=true; }
      if (tag.artist)      { meta.artist=tag.artist; meta.fromTag=true; }
      if (tag.albumArtist)   meta.albumArtist=tag.albumArtist;
      if (tag.album)       { meta.album=tag.album; meta.fromTag=true; }
      if (tag.track)         meta.track=tag.track;
      if (tag.artData)       meta.artData=tag.artData;
    } else if (format==='wma') {
      const buf = await fileObj.slice(0,512*1024).arrayBuffer();
      const tag = parseWMATags(buf);
      if (tag.title)       { meta.title=tag.title; meta.fromTag=true; }
      if (tag.artist)      { meta.artist=tag.artist; meta.fromTag=true; }
      if (tag.albumArtist)   meta.albumArtist=tag.albumArtist;
      if (tag.album)       { meta.album=tag.album; meta.fromTag=true; }
      if (tag.track)         meta.track=tag.track;
      if (tag.artData)       meta.artData=tag.artData;
    } else if (format==='dsf') {
      // DSF: 先頭28バイトでID3オフセット取得 → 末尾のID3を読む
      const header = await fileObj.slice(0,28).arrayBuffer();
      const hd = new Uint8Array(header);
      if (hd[0]===0x44&&hd[1]===0x53&&hd[2]===0x44&&hd[3]===0x20) {
        const id3OffLo = hd[20]|(hd[21]<<8)|(hd[22]<<16)|(hd[23]<<24);
        if (id3OffLo > 0 && id3OffLo < fileObj.size) {
          const id3Buf = await fileObj.slice(id3OffLo).arrayBuffer();
          const tag = parseID3(id3Buf);
          if (tag.title)       { meta.title=tag.title; meta.fromTag=true; }
          if (tag.artist)      { meta.artist=tag.artist; meta.fromTag=true; }
          if (tag.albumArtist)   meta.albumArtist=tag.albumArtist;
          if (tag.album)       { meta.album=tag.album; meta.fromTag=true; }
          if (tag.track)         meta.track=tag.track;
          if (tag.artData)       meta.artData=tag.artData;
        }
      }
    }
    // wav/wave: タグなし → フォルダ名・ファイル名で補完（既存動作維持）
  } catch(e) {
    addErrorLog(tf('errTagParse', {path, msg: e.message||e}));
  }

  let artBlob = null;
  if (meta.artData) {
    try { artBlob = URL.createObjectURL(new Blob([meta.artData])); } catch(e) {}
  }

  return {
    file: fileObj, format, path, folderPath, cacheKey,
    url: URL.createObjectURL(fileObj),
    title: meta.title, artist: meta.artist,
    albumArtist: meta.albumArtist, album: meta.album,
    track: meta.track, duration: 0,
    artBlob, artData: meta.artData,
    fromTag: meta.fromTag, fromCache: false,
    canPlay, hasLyrics: false, lyricsDisabled: false,
  };
}

// Save to DB (v8: artDataはtracksに含まない、artsストアに保存)
async function saveToCache(trackObj) {
  if (!db) return;
  try {
    const record = {
      cacheKey:    trackObj.cacheKey,
      title:       trackObj.title,
      artist:      trackObj.artist,
      albumArtist: trackObj.albumArtist,
      album:       trackObj.album,
      track:       trackObj.track,
      duration:    trackObj.duration,
      fromTag:     trackObj.fromTag,
      cachedAt:    Date.now(),
      // v8追加
      rootFolder:  trackObj.rootFolder || '',
      folderPath:  trackObj.folderPath,
      format:      trackObj.format,
      path:        trackObj.path,
      canPlay:     trackObj.canPlay !== undefined ? trackObj.canPlay : true,
      hasLyrics:   trackObj.hasLyrics || false,
      lyricsDisabled: trackObj.lyricsDisabled || false,
    };
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(record);
        tx.oncomplete = resolve;
        tx.onerror    = resolve;
      } catch(e) { resolve(); }
    });
    // v8: artDataはartsストアにアルバム単位で保存
    if (trackObj.artData) {
      const albumKey = getArtKey(trackObj);
      await artPut({ albumKey, artData: trackObj.artData, cachedAt: Date.now() });
    }
  } catch(e) {
    addErrorLog(tf('errDbSave', {key: trackObj.cacheKey, msg: e.message||e}));
  }
}

// Background duration loading
function loadDurationBg(trackObj) {
  return new Promise(resolve => {
    if (trackObj.duration > 0) { resolve(); return; }
    if (trackObj.canPlay === false) { resolve(); return; }
    const tmp = new Audio();
    tmp.src = trackObj.url;
    tmp.onloadedmetadata = async () => {
      trackObj.duration = tmp.duration;
      updateLibraryDuration(trackObj);
      if (db && !trackObj.fromCache) await saveToCache(trackObj);
      else if (db && trackObj.fromCache && trackObj.duration > 0) {
        const cached = await dbGet(trackObj.cacheKey);
        if (cached) { cached.duration = trackObj.duration; await dbPut(cached); }
      }
      resolve();
    };
    tmp.onerror = () => {
      addErrorLog(tf('errDuration', {path: trackObj.path}));
      resolve();
    };
    setTimeout(resolve, 5000);
  });
}

function updateLibraryDuration(trackObj) {
  // cacheKeyで検索（url=nullのキャッシュ復元時にも対応）
  const key = trackObj.cacheKey || '';
  const row = key
    ? document.querySelector(`.lib-track-row[data-cache-key="${CSS.escape(key)}"]`)
    : (trackObj.url ? document.querySelector(`.lib-track-row[data-url="${CSS.escape(trackObj.url)}"]`) : null);
  if (row) {
    const durEl = row.querySelector('.lib-track-dur');
    if (durEl) durEl.textContent = fmtDur(trackObj.duration);
  }
  // v9p2: 再生リストパネルの該当行も更新
  // v10f: nullチェック強化（panelがnullの場合のquerySelectorエラーを防止）
  if (key) {
    const plIdx = state.playlist.findIndex(t => t.cacheKey === key);
    if (plIdx >= 0) {
      state.playlist[plIdx].duration = trackObj.duration;
      const panel = document.getElementById('playlist-panel');
      if (panel) {
        const plItem = panel.querySelector(`.playlist-item[data-index="${plIdx}"]`);
        if (plItem) {
          const plDur = plItem.querySelector('.pl-dur');
          if (plDur) plDur.textContent = fmtDur(trackObj.duration);
        }
      }
    }
  }
}
