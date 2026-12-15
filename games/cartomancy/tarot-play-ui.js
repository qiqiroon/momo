/* MOMO Cartomancy — 札遊び：フレンチタロット（4人・コンピューター3人）の画面（2026-12-15 着手）
   占いの画面で「遊ぶ」を押したときtarot.js が読み込んで TarotPlayUI.start(橋渡し) を呼ぶ。アドレスは変えない。
   ルールは tarot-play-rules.js、コンピューターは tarot-play-ai.js、角の印は tarot-play-marks.js（利用者の下絵）。
   席は反時計回りに 0＝あなた（南）、1＝東（右）、2＝北（上）、3＝西（左）。 */
(function () {
  'use strict';
  var R = window.TarotPlay, AI = window.TarotPlayAI, B = null, root = null;
  var m = null, h = null, gen = 0, pick = -1, sel = [], mode = '', busy = false;

  // ───── 画面の言葉（猫語のときは、数字の入らない言葉だけ鳴き声にする）
  var TX = {
    ja: {
      game: 'フレンチタロット', back: '占いへ', pickDeck: '札を選んでください', start: '始める',
      seat: ['あなた', '東', '北', '西'], cpu: ['', 'みけ', 'くろ', 'とら'],
      bid: { pass: 'パス', prise: 'プリーズ', garde: 'ガルド', gardeSans: 'ガルド・サン', gardeContre: 'ガルド・コントル' },
      bidAsk: 'あなたの宣言です', bidHelp: 'プリーズ×1・ガルド×2・ガルド・サン（犬を見ない）×4・ガルド・コントル（犬を相手へ）×6',
      dealer: '親', taker: '宣言者', defender: '守る側', you: 'あなた', handN: 'あなたの手札 {n}枚',
      contract: '宣言', trickNo: '第 {n} 回', won: '獲得した回 宣言者 {a} ／ 守る側 {d}', youAre: 'あなたは{x}',
      allPass: '全員パスでした。配り直します。', petitSec: '{who}は切り札がプチ（1）だけでした。配り直します。',
      dogShow: '{who}が犬の6枚を受け取ります', dogHidden: '犬の6枚は伏せたまま{to}へ',
      dogToTaker: '宣言者', dogToDef: '守る側',
      discardAsk: '捨てる札を6枚選んでください（{n}/6）', discardBtn: 'この6枚を捨てる',
      discardRule: 'キングとブ（愚者・1・21）は捨てられません。切り札は、ほかに捨てる札が足りないときだけ。',
      trumpsShown: '{who}は切り札を捨てました：',
      poiAsk: '切り札が{n}枚あります。ポワニェを見せますか？（勝った側に{b}点）', poiYes: '見せる', poiNo: '見せない',
      poiShown: '{who}がポワニェ（{n}枚）を見せました',
      yourTurn: '札を出す番です', pickAgain: 'もう一度押すと出します', wait: 'ほかの人の番です', cantPlay: '暗い札は今は出せません',
      next: '次の回へ', resultMade: '{who}の勝ち（{pts}点・ブ{o}枚で{need}点が必要）', resultFail: '{who}の負け（{pts}点・ブ{o}枚で{need}点が必要）',
      sDiff: '差', sMult: '倍率', sPab: 'プチ・オ・ブ', sPoi: 'ポワニェ', sPer: '1人あたり', sThis: 'この回', sTotal: '通算',
      pabTaker: '宣言者の側', pabDef: '守る側', none: 'なし', rotate: '横向きにしてください',
      lastTrick: '最後の回',
      guide: 'ガイド', suitN: { w: 'ワンド', c: 'カップ', s: 'ソード', p: 'ペンタクル' },
      gDeck: 'フレンチタロットは4人で遊ぶ札遊びです。1人（宣言者）が残りの3人（守る側）と戦います。毎回4人が1枚ずつ出し、一番強い札を出した人がその4枚を獲得します。宣言者が獲得した札の点で勝ち負けを決めます。まず札の絵を選んでください。',
      gIntro: 'フレンチタロットは4人で遊ぶ札遊びです。1人（宣言者）が残りの3人（守る側）と戦います。毎回4人が1枚ずつ出し、一番強い札を出した人がその4枚を獲得します。宣言者が獲得した札の点で勝ち負けを決めます。',
      gBidYou: '宣言：この手札で「1人で3人に勝てる」と思ったら宣言します。切り札（1〜21）・愚者・キングが多いほど有利。自信がなければ「パス」。前の人より高い宣言しかできず、高いほど点の倍率が上がります。',
      gBidWait: 'ほかの人が順に宣言しています。一番高い宣言をした人が「宣言者」になり、残りの3人が「守る側」として組みます。',
      gDogShow: '犬（伏せてあった6枚）を皆に見せています。宣言者はこの6枚を手札に加え、代わりに6枚を捨てます。',
      gDiscard: '犬の6枚を加えたので、6枚を選んで捨てます。捨てた札の点はあなたのものになります。点の高いクイーン・ナイトや、無くしてしまいたいスート（無ければ切り札で獲得できる）の札を捨てるのが定石です。',
      gDiscardCpu: '宣言者が捨てる6枚を選んでいます。',
      gPoi: 'ポワニェ：切り札を10枚以上持っていると、見せて点を足せます。点は見せた人ではなく勝った側に入るので、勝てそうなときに見せます。',
      gLead: 'あなたが最初に出す番です。どの札でも出せます。ほかの人は、あなたが出したスートに合わせなければなりません。',
      gFollow: '{suit}が出ています。{suit}を出してください（大きい札でなくてもかまいません）。',
      gTrump: '{suit}を持っていないので、切り札を出します。場の切り札より大きい切り札を持っていれば、それを出す決まりです。',
      gTrumpLed: '切り札が出ています。場の一番大きい切り札より大きい切り札を出す決まりです（無ければどの切り札でも）。',
      gAny: '出すべきスートも切り札も無いので、どの札でも出せます。点の低い札を出すのが定石です。',
      gExcuse: '愚者（0）はいつでも出せますが、その回の札は獲得できません。出した愚者はあなたの側に残ります（最後の回に出すと相手に渡ります）。',
      gHow: '札を押すと持ち上がり、もう一度押すと出します。暗い札は今は出せません。',
      gWait: '{who}が札を選んでいます。一番強い札（切り札があれば一番大きい切り札、無ければ最初のスートの一番大きい札）を出した人が、その回の4枚を獲得します。',
      gTaker: 'あなたは宣言者：獲得した札の点が、獲得した札の中のブ（愚者・1・21）の数で決まる点（ブ0枚56点・1枚51点・2枚41点・3枚36点）以上なら勝ちです。',
      gDefender: 'あなたは守る側（{taker}と対戦）：味方が勝っている回には点の高い札（キング・クイーンなど）を載せ、宣言者が勝ちそうな回には点の低い札を出します。',
      gTrickWon: '{who}がこの回の4枚を獲得しました。次はその人が最初に出します。',
      gScore: '点の表：要る点との差に25を足して宣言の倍率を掛けたものが1人あたりの点です。宣言者が勝てば守る3人から受け取り、負ければ3人に払います。',
      gRedeal: '配り直します。',
      trickTo: '{who}が獲得 +{pts}点', live: '宣言者 {a}点（ブ{o}枚なら必要{need}点）', liveD: '守る側 {d}点', liveNote: '捨て札・犬の点は最後に足します',
      bidDesc: { pass: '宣言しない。守る側になります', prise: '犬を見て手札に加え、6枚を捨てて戦う。点×1', garde: 'プリーズと同じ。点×2（自信があるとき）',
        gardeSans: '犬を見ずに戦う。犬の点はあなたのもの。点×4', gardeContre: '犬を見ずに戦い、犬の点は守る側のもの。点×6' },
      defDog: '犬とは：配るときに伏せて取っておいた6枚。プリーズ・ガルドなら宣言者が皆に見せてから手札に加え、代わりに6枚を捨てます（捨てた札の点は宣言者のもの）。',
      defWin: '勝ちとは：18回が終わったら、宣言者が獲得した札（と捨て札）の点を数えます。必要な点以上なら宣言者の勝ち、届かなければ守る側の勝ちです。必要な点は、獲得した札の中のブ（愚者・1・21）の数で決まります：0枚56点・1枚51点・2枚41点・3枚36点。',
      defPts: '札の点：ブとキング4.5、クイーン3.5、ナイト2.5、ペイジ1.5、ほかは0.5（全部で91点）。'
    },
    en: {
      game: 'French Tarot', back: 'Fortune', pickDeck: 'Choose your deck', start: 'Start',
      seat: ['You', 'East', 'North', 'West'], cpu: ['', 'Mike', 'Kuro', 'Tora'],
      bid: { pass: 'Pass', prise: 'Prise', garde: 'Garde', gardeSans: 'Garde sans', gardeContre: 'Garde contre' },
      bidAsk: 'Your bid', bidHelp: 'Prise ×1 · Garde ×2 · Garde sans (dog unseen) ×4 · Garde contre (dog to defenders) ×6',
      dealer: 'Dealer', taker: 'Taker', defender: 'Defence', you: 'You', handN: 'Your hand: {n} cards',
      contract: 'Contract', trickNo: 'Trick {n}', won: 'Tricks: taker {a} / defence {d}', youAre: 'You are {x}',
      allPass: 'Everyone passed. Redealing.', petitSec: '{who} held the Petit (1) as the only trump. Redealing.',
      dogShow: '{who} takes the six cards of the dog', dogHidden: 'The dog stays face down and goes to the {to}',
      dogToTaker: 'taker', dogToDef: 'defence',
      discardAsk: 'Choose six cards to discard ({n}/6)', discardBtn: 'Discard these six',
      discardRule: 'Kings and oudlers (Excuse, 1, 21) cannot be discarded. Trumps only if nothing else is left.',
      trumpsShown: '{who} discarded trumps:',
      poiAsk: 'You hold {n} trumps. Show a poignée? (+{b} to the winning side)', poiYes: 'Show', poiNo: 'Don’t show',
      poiShown: '{who} showed a poignée ({n} trumps)',
      yourTurn: 'Your turn', pickAgain: 'Tap again to play', wait: 'Waiting for others', cantPlay: 'Dimmed cards can’t be played now',
      next: 'Next hand', resultMade: '{who} wins ({pts} points; {need} needed with {o} oudlers)', resultFail: '{who} loses ({pts} points; {need} needed with {o} oudlers)',
      sDiff: 'Difference', sMult: 'Multiplier', sPab: 'Petit au bout', sPoi: 'Poignée', sPer: 'Per defender', sThis: 'This hand', sTotal: 'Total',
      pabTaker: 'taker', pabDef: 'defence', none: 'none', rotate: 'Please turn your device sideways',
      lastTrick: 'Last trick',
      guide: 'Guide', suitN: { w: 'Wands', c: 'Cups', s: 'Swords', p: 'Pentacles' },
      gDeck: 'French Tarot is a card game for four. One player (the taker) plays alone against the other three (the defence), and the card points won decide the hand. First, choose your deck.',
      gIntro: 'French Tarot is a card game for four. One player (the taker) plays alone against the other three (the defence), and the card points won decide the hand.',
      gBidYou: 'Bidding: bid if you think this hand can beat the other three on its own. Trumps (1–21), the Excuse and kings help. If unsure, pass. You can only bid higher than earlier bids; higher bids multiply the score.',
      gBidWait: 'The others are bidding in turn. The highest bidder becomes the taker; the other three play together as the defence.',
      gDogShow: 'The dog (six face-down cards) is shown to everyone. The taker adds them to the hand and then discards six.',
      gDiscard: 'You added the six dog cards, so choose six to discard. Their points count for you. Discarding queens and knights, or emptying a suit so you can trump it later, is the usual play.',
      gDiscardCpu: 'The taker is choosing six cards to discard.',
      gPoi: 'Poignée: with ten or more trumps you may show them for a bonus. The bonus goes to the winning side, not to whoever shows it, so show it when you expect to win.',
      gLead: 'You lead. Any card may be played. The others must follow the suit you lead.',
      gFollow: '{suit} was led. Play a {suit} card (it does not have to be higher).',
      gTrump: 'You have no {suit}, so you must play a trump — higher than any trump already played, if you can.',
      gTrumpLed: 'Trumps were led. Play a trump higher than the highest one played, if you can (otherwise any trump).',
      gAny: 'You have neither the suit led nor trumps, so any card may be played. Throwing a low-value card is usual.',
      gExcuse: 'The Excuse (0) can be played at any time but never wins the trick. It stays on your side (unless played to the last trick).',
      gHow: 'Tap a card to lift it, tap again to play it. Dimmed cards cannot be played now.',
      gWait: '{who} is choosing a card. The highest card wins the trick: the highest trump if any, otherwise the highest card of the suit led.',
      gTaker: 'You are the taker: you win if your card points reach the target set by the oudlers (Excuse, 1, 21) you capture — 56 with none, 51 with one, 41 with two, 36 with three.',
      gDefender: 'You are in the defence (against {taker}): add high-value cards (kings, queens…) to tricks your side is winning, and play low cards to the taker’s tricks.',
      gTrickWon: '{who} won this trick and leads the next one.',
      gScore: 'Scoring: 25 plus the difference from the target, times the bid multiplier, is paid per defender. If the taker wins, each defender pays it; if not, the taker pays each of them.',
      gRedeal: 'Redealing.',
      trickTo: '{who} wins +{pts}', live: 'Taker {a} pts (target {need} with {o} oudlers)', liveD: 'Defence {d} pts', liveNote: 'Discards / dog are added at the end',
      bidDesc: { pass: 'No bid; you will play in the defence', prise: 'Take the dog into your hand, discard six, and play. Score ×1', garde: 'Same as Prise. Score ×2 (when confident)',
        gardeSans: 'Play without looking at the dog; its points are yours. Score ×4', gardeContre: 'Play without the dog; its points go to the defence. Score ×6' },
      defDog: 'The dog: six cards set aside face down during the deal. On Prise or Garde the taker shows them, adds them to the hand and discards six (the discards count for the taker).',
      defWin: 'Winning: after 18 tricks the taker counts the card points won (plus the discards). Reaching the target means the taker wins; otherwise the defence wins. The target depends on the oudlers (Excuse, 1, 21) captured: none 56, one 51, two 41, three 36.',
      defPts: 'Card points: oudlers and kings 4.5, queens 3.5, knights 2.5, jacks 1.5, others 0.5 (91 in all).'
    },
    zh: {
      game: '法式塔罗', back: '去占卜', pickDeck: '请选择牌组', start: '开始',
      seat: ['你', '东', '北', '西'], cpu: ['', '三花', '小黑', '阿虎'],
      bid: { pass: '不叫', prise: '小叫', garde: '守', gardeSans: '无狗守', gardeContre: '对狗守' },
      bidAsk: '轮到你叫牌', bidHelp: '小叫×1・守×2・无狗守（不看底牌）×4・对狗守（底牌给对方）×6',
      dealer: '庄', taker: '叫牌者', defender: '防守方', you: '你', handN: '你的手牌 {n}张',
      contract: '叫牌', trickNo: '第 {n} 墩', won: '已得墩数 叫牌者 {a} ／ 防守方 {d}', youAre: '你是{x}',
      allPass: '大家都不叫。重新发牌。', petitSec: '{who}的王牌只有1（小王牌）。重新发牌。',
      dogShow: '{who}拿走6张底牌', dogHidden: '6张底牌不翻开，归{to}',
      dogToTaker: '叫牌者', dogToDef: '防守方',
      discardAsk: '请选择要埋的6张牌（{n}/6）', discardBtn: '埋这6张',
      discardRule: '国王和三大牌（愚者・1・21）不能埋。王牌只有在其他牌不够时才能埋。',
      trumpsShown: '{who}埋了王牌：',
      poiAsk: '你有{n}张王牌。要亮出“一手王牌”吗？（胜方得{b}分）', poiYes: '亮出', poiNo: '不亮',
      poiShown: '{who}亮出了一手王牌（{n}张）',
      yourTurn: '轮到你出牌', pickAgain: '再按一次出牌', wait: '其他人出牌中', cantPlay: '暗的牌现在不能出',
      next: '下一局', resultMade: '{who}获胜（{pts}分・三大牌{o}张需要{need}分）', resultFail: '{who}失败（{pts}分・三大牌{o}张需要{need}分）',
      sDiff: '差', sMult: '倍数', sPab: '小王牌到底', sPoi: '一手王牌', sPer: '每人', sThis: '本局', sTotal: '累计',
      pabTaker: '叫牌者一方', pabDef: '防守方', none: '无', rotate: '请把设备横过来',
      lastTrick: '最后一墩',
      guide: '指南', suitN: { w: '权杖', c: '圣杯', s: '宝剑', p: '星币' },
      gDeck: '法式塔罗是四人玩的牌戏。一人（叫牌者）独自对抗另外三人（防守方），按赢得的牌分决定胜负。请先选择牌组。',
      gIntro: '法式塔罗是四人玩的牌戏。一人（叫牌者）独自对抗另外三人（防守方），按赢得的牌分决定胜负。',
      gBidYou: '叫牌：如果觉得这手牌能一人赢三人，就叫牌。王牌（1〜21）、愚者和国王越多越有利。没把握就“不叫”。只能叫得比前面的人高，叫得越高倍数越大。',
      gBidWait: '其他人正在依次叫牌。叫得最高的人成为“叫牌者”，其余三人组成“防守方”。',
      gDogShow: '正在向大家亮出底牌（扣着的6张）。叫牌者把这6张加入手牌，然后埋掉6张。',
      gDiscard: '加入了6张底牌，请选6张埋掉。埋掉的牌分归你。通常埋掉分高的王后、骑士，或埋空某一花色以便之后用王牌吃。',
      gDiscardCpu: '叫牌者正在选择要埋的6张牌。',
      gPoi: '一手王牌：有10张以上王牌时可以亮出来加分。分数归胜方而不是亮牌的人，所以在有把握赢时亮出。',
      gLead: '轮到你先出。任何牌都可以出。其他人必须跟你出的花色。',
      gFollow: '已出{suit}。请出{suit}（不必比场上的大）。',
      gTrump: '你没有{suit}，必须出王牌；如果有比场上王牌更大的，就要出更大的。',
      gTrumpLed: '已出王牌。如果有比场上最大王牌更大的王牌，就要出（没有则任意王牌）。',
      gAny: '你既没有该花色也没有王牌，可以出任何牌。通常出分低的牌。',
      gExcuse: '愚者（0）随时可以出，但赢不了这一墩。出过的愚者仍归你方（最后一墩出则归对方）。',
      gHow: '按一下牌会抬起，再按一次就出牌。暗的牌现在不能出。',
      gWait: '{who}正在选牌。最大的牌赢这一墩：有王牌时看最大的王牌，没有时看首家花色中最大的牌。',
      gTaker: '你是叫牌者：赢得的牌分达到目标即获胜，目标由你赢得的三大牌（愚者・1・21）数量决定——0张56分、1张51分、2张41分、3张36分。',
      gDefender: '你是防守方（对抗{taker}）：己方领先的墩上垫分高的牌（国王、王后等），叫牌者赢的墩上出分低的牌。',
      gTrickWon: '{who}赢了这一墩，下一墩由他先出。',
      gScore: '计分：与目标的差加25，再乘以叫牌倍数，就是每人的分数。叫牌者赢则三位防守者各付给他，输则他付给每人。',
      gRedeal: '重新发牌。',
      trickTo: '{who}赢得本墩 +{pts}分', live: '叫牌者 {a}分（三大牌{o}张需{need}分）', liveD: '防守方 {d}分', liveNote: '埋牌／底牌最后计入',
      bidDesc: { pass: '不叫牌，成为防守方', prise: '看底牌并加入手牌，埋6张后开始。分数×1', garde: '与小叫相同。分数×2（有把握时）',
        gardeSans: '不看底牌直接打，底牌的分归你。分数×4', gardeContre: '不看底牌直接打，底牌的分归防守方。分数×6' },
      defDog: '底牌（狗）：发牌时扣下的6张牌。小叫或守时，叫牌者亮给大家看后加入手牌，再埋掉6张（埋掉的牌分归叫牌者）。',
      defWin: '胜负：18墩结束后，计算叫牌者赢得的牌（加上埋的牌）的分数。达到所需分数则叫牌者胜，否则防守方胜。所需分数由赢得的三大牌（愚者・1・21）数量决定：0张56分、1张51分、2张41分、3张36分。',
      defPts: '牌分：三大牌和国王4.5，王后3.5，骑士2.5，侍从1.5，其余0.5（共91分）。'
    }
  };
  function lb() { var b = B.base(); return TX[b] ? b : 'ja'; }
  function tx(k, p) {
    var v = TX[lb()][k] != null ? TX[lb()][k] : TX.ja[k];
    if (typeof v !== 'string') return v;
    if (p) return v.replace(/\{(\w+)\}/g, function (s, x) { return p[x] != null ? p[x] : s; });
    return B.lang() === 'cat' ? B.meow(v) : v;
  }
  function bidName(b) { var v = TX[lb()].bid[b]; return B.lang() === 'cat' ? B.meow(v) : v; }
  function who(p) { var t = TX[lb()]; return p === 0 ? t.you : t.seat[p] + ' ' + t.cpu[p]; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ───── 札の絵と角の印
  function deckArt() { return (typeof DECKS !== 'undefined' && DECKS[B.art()]) ? B.art() : 'cat'; }
  function ar() { return deckArt() === 'line' ? 905 / 543 : 1.5; }
  var FONT = "'Times New Roman', Times, serif", cv = document.createElement('canvas').getContext('2d'), ASC = 0;
  function tnum(n, o, hgt) {
    if (!ASC) { cv.font = 'bold 100px ' + FONT; ASC = cv.measureText('0123456789').actualBoundingBoxAscent || 70; }
    var fs = hgt * 100 / ASC; cv.font = 'bold ' + fs + 'px ' + FONT;
    var me = cv.measureText(String(n)), Lx = me.actualBoundingBoxLeft || 0, W = Lx + (me.actualBoundingBoxRight || fs * 0.5 * String(n).length);
    var st = o ? 'stroke:var(--paper);stroke-width:' + (o * 2) + 'px;stroke-linejoin:round;paint-order:stroke;' : '';
    return '<svg class="ic" viewBox="0 0 ' + W.toFixed(1) + ' ' + hgt + '" width="' + W.toFixed(1) + '" height="' + hgt + '" overflow="visible" aria-hidden="true">' +
      '<text x="' + Lx.toFixed(1) + '" y="' + hgt + '" style="font:bold ' + fs.toFixed(1) + 'px ' + FONT + ';fill:var(--ink);' + st + '">' + n + '</text></svg>';
  }
  // 角の印（利用者の下絵。2026-12-15 に決めた形：上＝数字か絵札の印、下＝スート／大アルカナの印。高さをそろえ左上ぎりぎり、地の色で 2px 縁取り）
  function marks(c, w, field) {
    var z = field ? 1.3 : 1, hh = Math.round(w * 0.13 * z), hs = Math.round(w * 0.155 * z), g = Math.round(w * 0.025 * z);
    var top, bot;
    if (c === R.EXCUSE) { top = tnum(0, 2, hh); bot = tico('T', 2, hs); }
    else if (R.isTrump(c)) { top = tnum(c, 2, hh); bot = tico('T', 2, hs); }
    else {
      var r = R.rankOf(c), su = R.suitOf(c);
      top = r <= 10 ? tnum(r, 2, hh) : tico({ 11: 'P', 12: 'N', 13: 'Q', 14: 'K' }[r], 2, hh);
      bot = tico(su, 2, hs);
    }
    return '<div class="pidx' + (field ? ' fld' : '') + '" style="gap:' + g + 'px">' + top + bot + '</div>';
  }
  function cardHTML(c, w, cls, extra) {
    var a = deckArt(), src = 'cards/' + DECKS[a].files[c];
    return '<div class="pc ' + a + (cls ? ' ' + cls : '') + '" data-c="' + c + '" style="width:' + w + 'px;' + (extra || '') + '">' +
      '<img src="' + src + '" alt="' + esc(B.cardName(c)) + '" draggable="false">' + marks(c, w, /fld/.test(cls || '')) + '</div>';
  }
  function backHTML(w, extra) { return '<div class="pc back ' + deckArt() + '" style="width:' + w + 'px;' + (extra || '') + '"></div>'; }

  // ───── 骨組み
  function build() {
    root = document.createElement('div'); root.id = 'playRoot';
    root.innerHTML =
      '<div class="pbar"><b class="pgame"></b><span class="pinfo" id="pInfo"></span><button type="button" class="pgbtn" id="pGuideBtn" data-act="guide"></button><button type="button" class="pback" id="pBack" data-act="back"></button></div>' +
      '<div class="ptable" id="pTable">' +
        '<div class="pseat s3" data-p="3"></div><div class="pseat s2" data-p="2"></div><div class="pseat s1" data-p="1"></div>' +
        '<div class="ptrick" id="pTrick"></div><div class="pscore" id="pScore" hidden></div><div class="ppanel" id="pPanel" hidden></div>' +
      '</div>' +
      '<div class="pguide" id="pGuide"></div>' +
      '<div class="phandwrap"><div class="phead"><span id="pHandN"></span><b id="pStatus"></b></div><div class="phand" id="pHand"></div></div>' +
      '<div class="prot" id="pRot"></div>';
    document.body.appendChild(root);
    root.addEventListener('click', onClick);
    window.addEventListener('resize', function () { if (m) layout(); });
  }
  function $(id) { return document.getElementById(id); }
  // 音の確認の窓が出ている間（body.paused）は進めない（2026-12-15 利用者の指示）。窓が閉じたら続ける
  function later(fn, ms) { var g = gen; setTimeout(function run() { if (g !== gen) return; if (document.body.classList.contains('paused')) { setTimeout(run, 250); return; } fn(); }, ms); }
  function sfx(n) { try { B.sound.play(n); } catch (e) {} }

  // ───── 大きさ（手札は画面の幅と高さから、場の札は卓の高さから）
  var HW = 80, FW = 64;
  function layout() {
    var vw = innerWidth, vh = innerHeight, A = ar();
    HW = Math.max(46, Math.min(112, Math.floor(vh / (A * 3.6)), Math.floor(vw / 9)));
    var tb = $('pTable'), th = tb.clientHeight || vh * 0.5;
    FW = Math.max(40, Math.min(110, Math.floor(th / (A * 2.15))));
    renderHand(); renderTrick(); renderSeats();
    root.style.setProperty('--handH', root.querySelector('.phandwrap').offsetHeight + 'px'); // 低い画面で、真ん中の窓を手札の上まで広げるため
  }

  // ───── 描く
  function renderInfo() {
    root.querySelector('.pgame').textContent = tx('game');
    $('pBack').textContent = tx('back');
    $('pRot').textContent = tx('rotate');
    var out = [];
    if (h && h.taker >= 0) out.push(tx('contract') + ' <b>' + esc(who(h.taker)) + '：' + esc(bidName(h.best)) + '</b>');
    if (h && h.phase === 'play') {
      out.push(tx('trickNo', { n: Math.min(18, h.tricks.length + 1) }));
      var a = h.tricks.filter(function (t) { return t.winner === h.taker; }).length;
      out.push('<span class="pwon">' + tx('won', { a: a, d: h.tricks.length - a }) + '</span>');
      out.push('<span class="ptag">' + esc(tx('youAre', { x: h.taker === 0 ? TX[lb()].taker : TX[lb()].defender })) + '</span>');
    }
    $('pInfo').innerHTML = out.map(function (s) { return '<span>' + s + '</span>'; }).join('');
  }
  function renderSeats() {
    [1, 2, 3].forEach(function (p) {
      var el = root.querySelector('.pseat[data-p="' + p + '"]'), t = TX[lb()];
      if (!h) { el.innerHTML = ''; return; }
      var n = h.hands[p].length, bw = Math.round(FW * 0.42), backs = '';
      for (var i = 0; i < Math.min(5, Math.ceil(n / 4)); i++) backs += backHTML(bw, 'left:' + i * Math.round(bw * 0.4) + 'px');
      var tags = (p === h.dealer ? '<i>' + esc(tx('dealer')) + '</i>' : '') + (p === h.taker ? '<i class="tk">' + esc(tx('taker')) + '：' + esc(bidName(h.best)) + '</i>' : '');
      var b = h.bids[p] ? '<div class="pbid">' + esc(bidName(h.bids[p])) + '</div>' : '';
      el.className = 'pseat s' + p + (h.turn === p && (h.phase === 'bid' || h.phase === 'play') ? ' turn' : '');
      el.innerHTML = '<div class="pbacks" style="height:' + Math.round(bw * ar()) + 'px;width:' + (bw + 4 * Math.round(bw * 0.4)) + 'px">' + backs + '</div>' +
        '<div class="pname">' + esc(t.seat[p]) + ' ' + esc(t.cpu[p]) + tags + '</div><div class="pcnt">' + n + '</div>' + b + '<div class="pbub" id="pBub' + p + '"></div>';
    });
  }
  function renderHand() {
    var el = $('pHand'); if (!h) { el.innerHTML = ''; return; }
    var cs = h.hands[0], n = cs.length, C = el.clientWidth || innerWidth - 20;
    var legal = mode === 'play' && h.turn === 0 && h.phase === 'play' ? R.legal(h, 0) : null;
    var canDis = mode === 'discard' ? R.discardable(h) : null;
    var step = n > 1 ? Math.min(HW + 4, (C - HW) / (n - 1)) : 0;
    el.style.height = Math.round(HW * ar() * 1.14) + 'px';
    el.innerHTML = cs.map(function (c, i) {
      var cls = 'hc';
      if (legal && legal.indexOf(c) < 0) cls += ' no';
      if (canDis && !(canDis.cards.indexOf(c) >= 0)) cls += ' no';
      if (pick === c || sel.indexOf(c) >= 0) cls += ' pick';
      return cardHTML(c, HW, cls, 'left:' + Math.round(i * step) + 'px');
    }).join('');
    $('pHandN').textContent = tx('handN', { n: n });
  }
  var POS = { 0: 'b', 1: 'r', 2: 't', 3: 'l' };
  function renderTrick(cards, win, label) { // win＝この回の4枚を獲得した席（そろった回を見せるとき）
    var el = $('pTrick'); cards = cards || (h ? h.trick : []);
    var W = FW, H = Math.round(FW * ar());
    el.style.width = Math.round(W * 3.3) + 'px'; el.style.height = Math.round(H * 2.2) + 'px';
    el.innerHTML = cards.map(function (x) { return '<div class="pslot ' + POS[x.p] + (win != null && x.p === win ? ' win' : '') + '">' + cardHTML(x.c, W, 'fld') + '</div>'; }).join('') +
      (label ? '<div class="pwinlab">' + esc(label) + '</div>' : '');
  }
  // 途中の点（2026-12-15 利用者の指示）：獲得した札の点を両側で。宣言者が守る側に知られない捨て札は数えない（最後に足す）
  function live() {
    var half = { A: 0, D: 0 }, oud = 0;
    for (var p = 0; p < 4; p++) h.won[p].forEach(function (c) { var k = R.camp(h, p); half[k] += R.halfPts(c); if (k === 'A' && R.isOudler(c)) oud++; });
    h.tricks.forEach(function (t) { if (t.excuseSwap) { var f = R.camp(h, t.excuseOwner); half[f] -= 1; half[f === 'A' ? 'D' : 'A'] += 1; } });
    return { a: half.A / 2, d: half.D / 2, o: oud, need: R.NEED[oud] };
  }
  function renderScore() {
    var el = $('pScore');
    if (!h || h.taker < 0 || (h.phase !== 'play' && h.phase !== 'discard')) { el.hidden = true; return; }
    var L = live(), pct = Math.min(100, Math.round(L.a / L.need * 100));
    el.hidden = false;
    el.innerHTML = '<div class="sc1">' + esc(tx('contract')) + '：<b>' + esc(who(h.taker)) + '</b> — <b class="o">' + esc(bidName(h.best)) + '</b>（×' + R.MULT[h.best] + '）</div>' +
      (h.phase === 'play' ? '<div class="sc2">' + esc(tx('live', { a: L.a, o: L.o, need: L.need })) + '</div><div class="sbar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="sc2">' + esc(tx('liveD', { d: L.d })) + '</div><div class="sc3">' + esc(tx('liveNote')) + '</div>' : '');
  }
  function status(s) { $('pStatus').textContent = s || ''; }
  // ───── ガイド（2026-12-15 利用者の指示：場面ごとに、いま何をするかと決まりを出す。帯の「ガイド」で出す・消すを切り替え、覚えておく）
  var GUIDE_ON = (function () { try { return localStorage.getItem('momoTarot.playGuide') !== '0'; } catch (e) { return true; } })(), lastGuide = [];
  function guide(main, sub) {
    lastGuide = [main, sub];
    var el = $('pGuide'), b = $('pGuideBtn');
    b.textContent = tx('guide'); b.classList.toggle('on', GUIDE_ON);
    el.hidden = !GUIDE_ON || !main;
    el.innerHTML = main ? '<p class="g1">' + esc(main) + '</p>' + (sub ? '<p class="g2">' + esc(sub) + '</p>' : '') : '';
    if (m && !sweeping) layout(); // ガイドの高さで卓の高さが変わるので、場の札の大きさを合わせ直す（4枚を見せている間は描き直さない）
  }
  var sweeping = false;
  function role() { return !h || h.taker < 0 ? '' : h.taker === 0 ? tx('gTaker') : tx('gDefender', { taker: who(h.taker) }); }
  function playGuide() { // あなたの番：出し方の決まりを、いまの場に合わせて
    var lead = R.leadSuit(h.trick), hand = h.hands[0], hasT = hand.some(R.isTrump), sn = TX[lb()].suitN, g;
    if (!lead) g = tx('gLead');
    else if (lead === 't') g = hasT ? tx('gTrumpLed') : tx('gAny');
    else if (hand.some(function (c) { return R.suitOf(c) === lead; })) g = tx('gFollow', { suit: sn[lead] });
    else g = hasT ? tx('gTrump', { suit: sn[lead] }) : tx('gAny');
    g += ' ' + tx('gHow');
    if (hand.indexOf(R.EXCUSE) >= 0) g += ' ' + tx('gExcuse');
    guide(g, role());
  }
  function panel(html) { var p = $('pPanel'); if (html == null) { p.hidden = true; p.innerHTML = ''; } else { p.innerHTML = html; p.hidden = false; } }
  function bubble(p, s, ms) { var el = $('pBub' + p); if (!el) return; el.textContent = s; el.classList.add('on'); later(function () { var e = $('pBub' + p); if (e) e.classList.remove('on'); }, ms || 1800); }
  function render() { renderInfo(); renderSeats(); renderHand(); renderTrick(); renderScore(); }

  // ───── 流れ
  function chooseDeck() {
    gen++; sweeping = false; m = null; h = null; render();
    var t = TX[lb()];
    guide(tx('gDeck'));
    panel('<p class="psay">' + esc(tx('pickDeck')) + '</p><div class="pdecks">' +
      ['cat', 'line'].map(function (d) { // 猫が先（2026-12-07 利用者の決定。ゲームでも毎回選ぶ）
        return '<button type="button" data-act="deck" data-deck="' + d + '" class="' + (deckArt() === d ? 'on' : '') + '"><img src="cards/' + DECKS[d].files[21] + '" alt=""><span>' + esc(B.lang() === 'cat' ? B.meow(d === 'cat' ? 'キャットデッキ' : 'ノーマルデッキ') : B.t(d === 'cat' ? 'artCat' : 'artLine')) + '</span></button>';
      }).join('') + '</div>');
  }
  function startMatch() {
    m = R.newMatch(window.TarotDeck.randInt);
    newHand();
  }
  function newHand() {
    gen++; sweeping = false; mode = ''; pick = -1; sel = []; panel(null);
    h = R.deal(m); sfx('deal'); layout(); render();
    if (h.phase === 'redeal') {
      status(''); guide(tx('gRedeal')); panel('<p class="psay">' + esc(tx('petitSec', { who: who(h.petitSec) })) + '</p>');
      later(function () { m.dealer = (m.dealer + 1) % 4; newHand(); }, 2600); return;
    }
    later(bidStep, 700);
  }
  function bidStep() {
    render();
    if (h.phase === 'bid') {
      var p = h.turn;
      if (p === 0) {
        mode = 'bid'; status(tx('bidAsk')); guide(tx('gBidYou'), m.hands === 0 ? tx('gIntro') : ''); // 最初の回は、遊びの説明も添える
        // 宣言の窓：出せる宣言ごとに意味を添え、下に「犬とは」「勝ちとは」「札の点」（2026-12-15 利用者の指示）
        var desc = TX[lb()].bidDesc;
        panel('<p class="psay">' + esc(tx('bidAsk')) + '</p><div class="pbidlist">' + R.BIDS.filter(function (b) { return R.canBid(h, b); }).map(function (b) {
          return '<button type="button" data-act="bid" data-b="' + b + '" class="' + (b === 'pass' ? '' : 'main') + '">' + esc(bidName(b)) + '</button><span>' + esc(B.lang() === 'cat' ? B.meow(desc[b]) : desc[b]) + '</span>';
        }).join('') + '</div><div class="pdefs"><p>' + esc(tx('defDog')) + '</p><p>' + esc(tx('defWin')) + '</p><p>' + esc(tx('defPts')) + '</p></div>');
        return;
      }
      status(tx('wait')); guide(tx('gBidWait'), (m.hands === 0 ? tx('gIntro') + ' ' : '') + tx('defDog') + ' ' + tx('defWin'));
      var b = AI.aiBid(m, p); R.bid(m, p, b); bubble(p, bidName(b)); sfx('pa');
      later(bidStep, 900); return;
    }
    afterBids();
  }
  function afterBids() {
    mode = ''; panel(null); render();
    if (h.phase === 'redeal') { guide(tx('gRedeal')); panel('<p class="psay">' + esc(tx('allPass')) + '</p>'); later(function () { m.dealer = (m.dealer + 1) % 4; newHand(); }, 2200); return; }
    if (h.phase === 'discard') { // 犬を表にして皆に見せる
      var w = FW;
      panel('<p class="psay">' + esc(tx('dogShow', { who: who(h.taker) })) + '</p><div class="pdog">' + h.dog.map(function (c) { return cardHTML(c, w, 'fld'); }).join('') + '</div>');
      sfx('shu'); guide(tx('gDogShow'), role());
      later(function () {
        panel(null);
        if (h.taker === 0) { mode = 'discard'; sel = []; discardPanel(); renderHand(); guide(tx('gDiscard'), role()); }
        else {
          guide(tx('gDiscardCpu'), role());
          var d = AI.aiDiscard(m); R.doDiscard(m, d);
          if (h.discardShown.length) { panel('<p class="psay">' + esc(tx('trumpsShown', { who: who(h.taker) })) + '</p><div class="pdog">' + h.discardShown.map(function (c) { return cardHTML(c, FW, 'fld'); }).join('') + '</div>'); later(function () { panel(null); playStep(); }, 2600); }
          else playStep();
        }
      }, 2800);
      return;
    }
    guide(tx('gBidWait'), role());
    panel('<p class="psay">' + esc(tx('dogHidden', { to: h.best === 'gardeContre' ? tx('dogToDef') : tx('dogToTaker') })) + '</p>');
    later(function () { panel(null); playStep(); }, 2000);
  }
  function discardPanel() {
    var err = sel.length === 6 ? R.checkDiscard(h, sel) : 'x';
    panel('<p class="psay">' + esc(tx('discardAsk', { n: sel.length })) + '</p><div class="pbtns"><button type="button" class="main" data-act="discard"' + (err ? ' disabled' : '') + '>' + esc(tx('discardBtn')) + '</button></div><p class="psmall">' + esc(tx('discardRule')) + '</p>');
    $('pPanel').classList.add('low');
    status(tx('discardAsk', { n: sel.length }));
  }
  function playStep() {
    $('pPanel').classList.remove('low');
    render();
    if (h.phase !== 'play') return;
    var p = h.turn;
    if (h.tricks.length === 0 && h.hands[p].length === 18 && !h.poignee[p] && !h['poiAsked' + p]) {
      h['poiAsked' + p] = true;
      if (p === 0) {
        var lv = R.poigneeLevel(h.hands[0]);
        if (lv) {
          mode = 'poi'; guide(tx('gPoi'), role());
          panel('<p class="psay">' + esc(tx('poiAsk', { n: lv.n, b: lv.bonus })) + '</p><div class="pbtns"><button type="button" class="main" data-act="poi" data-v="1">' + esc(tx('poiYes')) + '</button><button type="button" data-act="poi" data-v="0">' + esc(tx('poiNo')) + '</button></div>');
          return;
        }
      } else {
        var pc = AI.aiPoignee(m, p);
        if (pc) { R.announcePoignee(m, p, pc); showPoi(p); later(playStep, 2800); return; }
      }
    }
    if (p === 0) { mode = 'play'; pick = -1; status(tx('yourTurn')); playGuide(); renderHand(); renderSeats(); return; }
    mode = ''; status(tx('wait')); renderSeats(); guide(tx('gWait', { who: who(p) }), role());
    later(function () { doPlay(p, AI.aiPlay(m, p)); }, 650);
  }
  function showPoi(p) {
    var x = h.poignee[p], w = Math.round(FW * 0.62);
    panel('<p class="psay">' + esc(tx('poiShown', { who: who(p), n: x.cards.length })) + '</p><div class="pdog poi">' + x.cards.map(function (c) { return cardHTML(c, w, 'fld'); }).join('') + '</div>');
    later(function () { panel(null); }, 2600);
  }
  function doPlay(p, c) {
    var r = R.play(m, p, c); mode = ''; pick = -1; sfx('shu');
    if (!r.done) { render(); later(playStep, 120); return; }
    // 4枚そろった回を少し見せてから片付ける
    var wp = r.trick.winner, tp = r.trick.cards.reduce(function (a, x) { return a + R.halfPts(x.c); }, 0) / 2;
    sweeping = true; renderInfo(); renderHand(); renderSeats(); renderScore();
    renderTrick(r.trick.cards, wp, tx('trickTo', { who: who(wp), pts: tp })); // 勝った札を光らせ、誰が獲得したかと点を出す
    guide(tx('gTrickWon', { who: who(wp) }), role());
    later(function () {
      var el = $('pTrick'); el.className = 'ptrick take ' + POS[wp]; sfx('pa');
      later(function () { sweeping = false; el.className = 'ptrick'; renderTrick([]); if (r.handOver) endHand(); else playStep(); }, 450);
    }, 1800);
  }
  function endHand() {
    var s = R.finishHand(m), t = TX[lb()], tk = h.taker;
    var head = esc(tx(s.made ? 'resultMade' : 'resultFail', { who: who(tk), pts: s.takerHalf / 2, o: s.oudlers, need: s.need }));
    var rows = [
      [tx('contract'), esc(bidName(h.best)) + '（×' + s.mult + '）'],
      [tx('sDiff'), (s.made ? '+' : '−') + s.diff + '（25＋' + s.diff + '）×' + s.mult],
      [tx('sPab'), s.petitAuBout ? (s.petitAuBout > 0 ? t.pabTaker : t.pabDef) + ' ' + (s.petitAuBout > 0 ? '+' : '') + s.petitAuBout : t.none],
      [tx('sPoi'), s.poignee ? (s.made ? '+' : '−') + s.poignee : t.none],
      [tx('sPer'), (s.perDefender > 0 ? '+' : '') + s.perDefender]
    ];
    var pl = [0, 1, 2, 3].map(function (p) {
      return '<tr><td>' + esc(who(p)) + (p === tk ? ' <i>' + esc(t.taker) + '</i>' : '') + '</td><td class="' + (s.points[p] >= 0 ? 'up' : 'dn') + '">' + (s.points[p] > 0 ? '+' : '') + s.points[p] + '</td><td>' + m.scores[p] + '</td></tr>';
    }).join('');
    panel('<p class="psay ' + (s.made ? 'ok' : 'ng') + '">' + head + '</p><table class="pres">' + rows.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td colspan="2">' + r[1] + '</td></tr>'; }).join('') +
      '<tr class="hd"><th></th><td>' + esc(t.sThis) + '</td><td>' + esc(t.sTotal) + '</td></tr>' + pl + '</table><div class="pbtns"><button type="button" class="main" data-act="next">' + esc(tx('next')) + '</button></div>');
    status(''); guide(tx('gScore'));
  }

  // ───── 押したとき
  function onClick(e) {
    var b = e.target.closest('[data-act]');
    if (b) {
      var a = b.getAttribute('data-act');
      if (a === 'deck') { B.setArt(b.getAttribute('data-deck')); panel(null); startMatch(); return; }
      if (a === 'bid' && mode === 'bid') { mode = ''; R.bid(m, 0, b.getAttribute('data-b')); bubble(0, bidName(b.getAttribute('data-b'))); sfx('pa'); panel(null); later(bidStep, 500); return; }
      if (a === 'discard' && mode === 'discard' && !R.checkDiscard(h, sel)) { R.doDiscard(m, sel.slice()); sel = []; mode = ''; panel(null); playStep(); return; }
      if (a === 'poi' && mode === 'poi') {
        mode = ''; panel(null);
        if (b.getAttribute('data-v') === '1') { var cs = AI.aiPoignee({ hand: h }, 0) || null; if (!cs) { var lv = R.poigneeLevel(h.hands[0]), tr = h.hands[0].filter(R.isTrump).sort(function (x, y) { return x - y; }); cs = lv.excuse ? tr.concat([R.EXCUSE]) : tr.slice(0, lv.n); } R.announcePoignee(m, 0, cs); showPoi(0); later(playStep, 2600); }
        else playStep();
        return;
      }
      if (a === 'next') { panel(null); newHand(); return; }
      if (a === 'back') { gen++; B.back(); return; } // 占いへ（tarot.js が、アドレスを変えずに読み直す）
      if (a === 'guide') { GUIDE_ON = !GUIDE_ON; try { localStorage.setItem('momoTarot.playGuide', GUIDE_ON ? '1' : '0'); } catch (x) {} guide(lastGuide[0], lastGuide[1]); if (m && !(h && h.trick.length)) layout(); return; }
      return;
    }
    var card = e.target.closest('#pHand .hc');
    if (!card) return;
    var c = +card.getAttribute('data-c');
    if (mode === 'discard') {
      if (card.classList.contains('no')) return;
      var i = sel.indexOf(c); if (i >= 0) sel.splice(i, 1); else if (sel.length < 6) sel.push(c);
      renderHand(); discardPanel(); return;
    }
    if (mode !== 'play' || h.turn !== 0) return;
    if (card.classList.contains('no')) { status(tx('cantPlay')); return; }
    if (pick === c) { doPlay(0, c); return; }
    pick = c; status(tx('pickAgain')); renderHand();
  }

  window.TarotPlayUI = {
    // 2026-12-15：デッキは占いの画面の始め（占う／遊ぶと同じ画面）で選ぶので、遊ぶ画面ではすぐ配る
    start: function (bridge) { B = bridge; document.documentElement.classList.add('play-mode'); build(); layout(); if (B.deckReady) startMatch(); else chooseDeck(); },
    relang: function () { if (root) { render(); if (mode === 'bid') bidStep(); else if (!m && !B.deckReady) chooseDeck(); else if (mode === 'play') playGuide(); else if (mode === 'discard') guide(tx('gDiscard'), role()); else if (mode === 'poi') guide(tx('gPoi'), role()); else $('pGuideBtn').textContent = tx('guide'); } },
    rerender: function () { if (root) layout(); }
  };
})();
