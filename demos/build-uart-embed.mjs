// UART記事の ```html-embed を生成して記事に書き込む。
// 使い方: node demos/build-uart-embed.mjs
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { stepper, tabs, writeEmbeds, tx, X0, X1, VW, stepPath } from "./embed-lib.mjs";

const ARTICLE = join(dirname(fileURLToPath(import.meta.url)), "..", "articles", "mtwtom-uart-beginner-step-by-step.md");
const BYTE = 0x41; // 'A'
const B = [...Array(8)].map((_, j) => (BYTE >> j) & 1); // B[j] = bit j（LSBファーストで送る順）
const TMAX = 12; // 待機1 + スタート1 + データ8 + ストップ1 + 待機1（単位：1ビットの時間）
const hx = (v) => "0x" + v.toString(16).toUpperCase().padStart(2, "0");
const ch = (v) => (v >= 0x20 && v < 0x7f ? `'${String.fromCharCode(v)}'` : "");

/** 送信側が線に出している値（時刻tはビット時間単位） */
function line(t) {
  if (t < 1) return 1;
  if (t < 2) return 0;
  if (t < 10) return B[Math.floor(t - 2)];
  return 1;
}

/* ---------- フレーム ---------- */
function frames() {
  const f = [];
  const recv = Array(8).fill(null);
  const push = (o) => f.push({ recv: recv.slice(), sending: null, sample: false, ...o });
  push({ title: "待機", reveal: 0.6, line: 1, rx: "線を見張っている",
    text: "何も送っていないとき、線はHigh。受信側は「線がLowに下がる瞬間」をずっと見張っている。クロックの線はない。" });
  push({ title: "スタートビット", reveal: 1.25, line: 0, sending: "S", rx: "立ち下がり検出！",
    text: "送信側が線をLowに下げた。これがスタートビット（0）＝「今から送るよ」の合図。受信側はこの立ち下がりでタイマーを動かし始める。" });
  push({ title: "スタートビットを確かめる", reveal: 1.6, line: 0, sending: "S", sample: true, rx: "半ビット後：Low → OK",
    text: "受信側は半ビット分だけ待って、もう一度線を見る。まだLowなので、ノイズではなく本物のスタートビットだと判断する。ここが「ビットの真ん中」になる。" });
  for (let j = 0; j < 8; j++) {
    push({ title: `bit${j}を出す`, reveal: 2.25 + j, line: B[j], sending: j, rx: "1ビット分待つ",
      text: `送信側がbit${j}（${B[j]}）を線に出した。UARTは<b>LSBファースト</b>なので、bit0から順に送る。受信側は前のサンプルから1ビット分の時間を数えている。` });
    recv[j] = B[j];
    push({ title: `bit${j}を読む`, reveal: 2.6 + j, line: B[j], sending: j, sample: true, newBit: j, rx: `● ${B[j]} → bit${j}`,
      text: `1ビット分たったので、受信側がビットの真ん中で線を読んだ。${B[j]}をbit${j}として受信レジスタに入れる。` });
  }
  push({ title: "ストップビット", reveal: 10.25, line: 1, sending: "P", rx: "1ビット分待つ",
    text: "8ビット送り終えたので、送信側は線をHighに戻した。これがストップビット（1）。" });
  push({ title: "ストップビットを確かめる", reveal: 10.6, line: 1, sending: "P", sample: true, rx: `受信完了 ${hx(BYTE)}`,
    text: `受信側がストップビットの真ん中を読んで、Highであることを確かめた。これで1バイト受信完了。受け取った値は${hx(BYTE)}（${ch(BYTE)}）。` });
  push({ title: "完了", reveal: 1, line: 1, rx: "次の立ち下がりを待つ",
    text: "線はHighのまま待機に戻った。次のバイトは、またスタートビットの立ち下がりから始まる。" });
  return f;
}

/* ---------- ブロック図 ---------- */
const cx = (bx, j) => bx + 12 + (7 - j) * 16; // 左がbit7、右がbit0
function blockStatic() {
  let s = `<defs><rect id="c" y="76" width="14" height="22" rx="3"/></defs>`;
  s += `<text x="195" y="14" text-anchor="middle" font-size="9.5" class="mu jp">クロックの線はない：お互い同じ速さ（9600bps）で時間を数える</text>`;
  [[10, "送信側", "m", "送るデータ " + hx(BYTE) + " " + ch(BYTE)], [230, "受信側", "s", "受信レジスタ"]].forEach(([x, nm, c, sub]) => {
    s += `<rect x="${x}" y="24" width="150" height="112" rx="8" class="bx ${c}"/>`;
    s += `<text x="${x + 10}" y="42" class="nm">${nm}</text>`;
    s += `<text x="${x + 140}" y="42" text-anchor="end" font-size="9" class="mu">9600bps</text>`;
    s += `<text x="${x + 10}" y="64" font-size="9.5" class="mu jp">${sub}</text>`;
    s += `<text x="${x + 12}" y="110" font-size="8" class="mu">b7</text>`;
    s += `<text x="${x + 138}" y="110" font-size="8" class="mu" text-anchor="end">b0</text>`;
  });
  s += `<text x="164" y="80" font-size="9" class="mu">TX</text><text x="226" y="80" font-size="9" class="mu" text-anchor="end">RX</text>`;
  s += `<rect x="175" y="78" width="40" height="18" rx="9" class="bg"/>`;
  s += `<path d="M85 136V150H305V136" class="gnd"/><text x="195" y="164" text-anchor="middle" font-size="9" class="mu jp">GND（共通）</text>`;
  return s;
}
function cells(bx, vals, cls, outline) {
  const groups = {};
  vals.forEach((v, j) => (groups[cls(v, j)] ??= []).push(cx(bx, j)));
  let s = "";
  for (const [c, xs] of Object.entries(groups)) s += `<g class="${c}">${xs.map((x) => `<use href="#c" x="${x}"/>`).join("")}</g>`;
  if (outline !== null && outline !== undefined) s += `<rect x="${cx(bx, outline) - 1.5}" y="74.5" width="17" height="25" rx="4" class="ol"/>`;
  const xs = vals.map((_, j) => cx(bx, j) + 7);
  s += `<text x="${xs.join(" ")}" y="91" class="cv">${vals.map((v) => (v === null ? "?" : v)).join("")}</text>`;
  return s;
}
function blockFrame(f) {
  let s = "";
  // 送信側：送り終えたビットは薄く、いま出しているビットは枠で囲む
  const sentUpTo = typeof f.sending === "number" ? f.sending : f.sending === "P" || f.title === "完了" ? 8 : -1;
  s += cells(10, B, (v, j) => (j < sentUpTo ? "dn" : "m" + v), typeof f.sending === "number" ? f.sending : null);
  const now = f.sending === "S" ? "スタートビット 0" : f.sending === "P" ? "ストップビット 1" : typeof f.sending === "number" ? `bit${f.sending}  ${B[f.sending]}` : "なし（High）";
  s += `<text x="20" y="128" font-size="9" class="jp">出している：${now}</text>`;
  // 線（TX→RX）
  s += `<path d="M160 87H175M215 87H230" class="m w${f.line}"/>`;
  s += `<text x="195" y="91" class="bt m">${f.line}</text>`;
  if (f.sample) s += `<circle cx="232" cy="87" r="4.5" class="dot"/>`;
  // 受信側
  s += cells(230, f.recv, (v) => (v === null ? "u" : "s" + v), f.newBit ?? null);
  s += `<text x="240" y="128" font-size="9" class="jp${f.sample ? " ok" : ""}">${f.rx}</text>`;
  return s;
}

/* ---------- 波形 ---------- */
const LABELS = ["S", ...B.map((_, j) => "b" + j), "P"];
function waveSvg({ samples = null, h = 66 } = {}) {
  const yHi = 26, yLo = 46;
  let s = `<svg viewBox="0 0 ${VW} ${h}" width="100%" role="img" aria-label="UARTの送信線の波形">`;
  s += `<text x="4" y="${yLo - 4}" font-size="11" font-weight="700" fill="var(--m)">TX→RX</text>`;
  for (let k = 1; k <= 11; k++) {
    const x = tx(k, TMAX).toFixed(1);
    s += `<line x1="${x}" x2="${x}" y1="8" y2="${yLo + 6}" stroke="var(--ln)" stroke-dasharray="2 3"/>`;
  }
  LABELS.forEach((l, k) => {
    s += `<text x="${tx(1.5 + k, TMAX).toFixed(1)}" y="16" font-size="9.5" text-anchor="middle" class="mu">${l}</text>`;
  });
  const pts = [[0, 1], [1, 0], ...B.map((v, j) => [2 + j, v]), [10, 1]];
  s += `<path d="${stepPath(pts, TMAX, yHi, yLo)}" fill="none" stroke="var(--m)" stroke-width="2"/>`;
  const sp = samples ?? [1.5, ...B.map((_, j) => 2.5 + j), 10.5].map((t) => ({ t, ok: true }));
  sp.forEach(({ t, ok }) => {
    const y = line(t) ? yHi : yLo;
    s += `<circle cx="${tx(t, TMAX).toFixed(1)}" cy="${y}" r="3.8" fill="var(${ok ? "--hl" : "--er"})"/>`;
  });
  return s + "</svg>";
}

const BLOCK_CSS = `
.bx{fill:var(--bg);stroke-width:1.5}.bx.m{stroke:var(--m)}.bx.s{stroke:var(--s)}
.m0,.m1{fill:var(--m)}.s0,.s1{fill:var(--s)}.m0,.s0{opacity:.22}.m1,.s1{opacity:.67}.dn{fill:var(--mu);opacity:.15}.u{fill:none;stroke:var(--ln);stroke-dasharray:2 2}
.ol{fill:none;stroke:var(--tx);stroke-width:1.5}
svg .cv{font-size:11px;font-weight:700;text-anchor:middle}
.m{stroke:var(--m)}.w1{stroke-width:3.2}.w0{stroke-width:1.6;opacity:.45}
.bg{fill:var(--card);stroke:var(--ln)}
svg .bt{font-size:11px;font-weight:700;text-anchor:middle;fill:var(--m)}
.gnd{fill:none;stroke:var(--mu);stroke-width:1.2}
.dot{fill:var(--hl)}
svg .ok{fill:var(--hl);font-weight:700}
`;

/* ---------- ボーレートのずれ（タブ） ---------- */
function baudTabs() {
  const cases = [
    { label: "ぴったり", sub: "受信側も9600bps", r: 1 },
    { label: "受信側が10%遅い", sub: "8640bps", r: 1 / 0.9 },
    { label: "受信側が10%速い", sub: "10560bps", r: 1 / 1.1 },
  ];
  const items = cases.map(({ label, sub, r }) => {
    // 受信側の時計で数えた読み取り時刻（スタートの立ち下がり t=1 から）
    const want = [1.5, ...B.map((_, j) => 2.5 + j), 10.5];
    const got = [0.5, ...B.map((_, j) => 1.5 + j), 9.5].map((u) => 1 + u * r);
    const samples = got.map((t, k) => ({ t, ok: Math.floor(t) === Math.floor(want[k]) }));
    const bits = B.map((_, j) => line(got[1 + j]));
    const val = bits.reduce((a, v, j) => a | (v << j), 0);
    const stopOk = line(got[9]) === 1;
    const wrong = samples.slice(1, 9).filter((s) => !s.ok).length;
    let verdict;
    if (!stopOk) verdict = `<b class="er">フレーミングエラー</b>：ストップビットのはずの位置がLowだった（受信側が「何かおかしい」と気づける）`;
    else if (val !== BYTE) verdict = `<b class="er">${hx(val)}（${ch(val) || "文字化け"}）</b>として受け取った。ストップビットはHighに見えたので、<b>エラーにならずに値だけ化ける</b>`;
    else verdict = `<b class="okt">${hx(val)}（${ch(val)}）</b>：正しく受け取れた`;
    const desc = r === 1
      ? "受信側の読み取り（●）が、どれもビットの真ん中に来ている。"
      : `受信側の1ビットが送信側より${r > 1 ? "長い" : "短い"}ので、読み取り（●）が少しずつ${r > 1 ? "後ろ" : "前"}にずれていく。${wrong ? `赤い●は、となりのビットを読んでしまった点。` : ""}`;
    return {
      label, sub,
      body: `<p>${desc}</p><div class="wv">${waveSvg({ samples })}</div><p class="rs">送ったのは${hx(BYTE)}（${ch(BYTE)}）→ ${verdict}</p>`,
    };
  });
  return tabs({
    items,
    legend: "●＝受信側が線を読んだ点（緑＝正しいビット、赤＝となりのビット）。S＝スタートビット、P＝ストップビット",
    css: `.rs{margin:6px 0 0!important}.er{color:var(--er)}.okt{color:var(--hl)}`,
  });
}

await writeEmbeds(ARTICLE, {
  main: stepper({
    frames: frames().map((f) => ({ ...f, reveal: f.reveal === 1 ? 1 : f.reveal / TMAX })),
    viewBox: "0 0 390 170",
    aria: "UARTの送信側と受信側、TXとRXの線",
    blockStatic: blockStatic(),
    blockFrame,
    wave: waveSvg(),
    legend: "8N1（データ8ビット・パリティなし・ストップ1ビット）／<i>●</i>＝受信側が線を読むところ（ビットの真ん中）／S＝スタートビット、P＝ストップビット",
    css: BLOCK_CSS,
  }),
  baud: baudTabs(),
});
