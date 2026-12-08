// I2C記事（前編：書き込み、後編：読み出し）の ```html-embed を生成して記事に書き込む。
// 使い方: node demos/build-i2c-embed.mjs
// トランザクション（スタート／バイト／ACK／リピートスタート／ストップの並び）から、
// 1ビットずつ（mode:"bit"）または1バイトずつ（mode:"byte"）進むデモを作る。
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { stepper, tabs, writeEmbeds, tx, VW, stepPath, segPaths } from "./embed-lib.mjs";

const ARTICLES = join(dirname(fileURLToPath(import.meta.url)), "..", "articles");
const ARTICLE_WRITE = join(ARTICLES, "mtwtom-i2c-beginner-step-by-step.md");
const ARTICLE_READ = join(ARTICLES, "mtwtom-i2c-read-beginner-step-by-step.md");
const ADDR = 0x48, WDATA = 0xa5, REG = 0x00, RDATA = 0x19;
const hx = (v) => "0x" + v.toString(16).toUpperCase().padStart(2, "0");
const msb = (v) => [...Array(8)].map((_, k) => (v >> (7 - k)) & 1); // MSBファースト

/* ---------- トランザクション ---------- */
// byte: { t:"byte", v, by:"m"|"s", kind:"addrW"|"addrR"|"data"|"reg" }
// ack : { t:"ack", by, nack }
const WRITE = [
  { t: "start" },
  { t: "byte", v: (ADDR << 1) | 0, by: "m", kind: "addrW" },
  { t: "ack", by: "s" },
  { t: "byte", v: WDATA, by: "m", kind: "data" },
  { t: "ack", by: "s" },
  { t: "stop" },
];
const READ = [
  { t: "start" },
  { t: "byte", v: (ADDR << 1) | 1, by: "m", kind: "addrR" },
  { t: "ack", by: "s" },
  { t: "byte", v: RDATA, by: "s", kind: "data" },
  { t: "ack", by: "m", nack: true },
  { t: "stop" },
];
const REGREAD = [
  { t: "start" },
  { t: "byte", v: (ADDR << 1) | 0, by: "m", kind: "addrW" },
  { t: "ack", by: "s" },
  { t: "byte", v: REG, by: "m", kind: "reg" },
  { t: "ack", by: "s" },
  { t: "rstart" },
  { t: "byte", v: (ADDR << 1) | 1, by: "m", kind: "addrR" },
  { t: "ack", by: "s" },
  { t: "byte", v: RDATA, by: "s", kind: "data" },
  { t: "ack", by: "m", nack: true },
  { t: "stop" },
];

const byteDesc = (b) =>
  b.kind === "addrW" ? `アドレス ${hx(ADDR)}＋W` : b.kind === "addrR" ? `アドレス ${hx(ADDR)}＋R` : b.kind === "reg" ? `レジスタ番号 ${hx(b.v)}` : `データ ${hx(b.v)}`;

/** 時間軸を組み立てる（単位：1ビットの時間）。ビットの区間は前半SCL=Low、後半SCL=High */
function timeline(items) {
  let t = 1;
  const scl = [[0, 1]], sda = [[0, 1, "rl"]], slots = [], marks = [];
  items.forEach((it, idx) => {
    it.idx = idx;
    if (it.t === "ack") it.prev = items[idx - 1];
    if (it.t === "start") {
      sda.push([t, 0, "m"]); scl.push([t + 0.5, 0]); marks.push(t); it.t0 = t; it.t1 = t + 0.5; t += 0.5;
    } else if (it.t === "rstart") {
      sda.push([t + 0.15, 1, "rl"]); scl.push([t + 0.5, 1]); sda.push([t + 0.75, 0, "m"]); scl.push([t + 1, 0]);
      marks.push(t + 0.75); it.t0 = t; it.t1 = t + 1; t += 1;
    } else if (it.t === "stop") {
      sda.push([t + 0.15, 0, "m"]); scl.push([t + 0.5, 1]); sda.push([t + 1, 1, "rl"]);
      marks.push(t + 1); it.t0 = t; it.t1 = t + 1; t += 1.5;
    } else {
      const bits = it.t === "byte" ? msb(it.v) : [it.nack ? 1 : 0];
      it.t0 = t;
      bits.forEach((v, k) => {
        const name = it.t === "ack" ? (it.nack ? "NACK" : "ACK")
          : it.kind.startsWith("addr") ? (k < 7 ? `A${6 - k}` : it.kind === "addrW" ? "W" : "R")
          : `D${7 - k}`;
        slots.push({ t0: t, v, by: it.by, item: it, k, name });
        sda.push([t + 0.15, v, it.by]); scl.push([t + 0.5, 1], [t + 1, 0]);
        t += 1;
      });
      it.t1 = t;
    }
  });
  return { tmax: t, scl, sda, slots, marks };
}

/* ---------- フレーム（1ビットずつ） ---------- */
function bitText(s) {
  const it = s.item;
  if (it.t === "ack") {
    if (it.nack) return ["NACK（もういらない）", `最後のバイトを受け取ったマスターは、9ビット目でSDAを<b>Lowに引かない</b>（手を離したままにする）。プルアップでHighのままのこれが<b>NACK</b>で、「もう読まない」の合図。`];
    if (it.prev.kind === "addrW") return ["ACK（アドレス）", `9ビット目はスレーブの番。アドレス${hx(ADDR)}が自分だと気づいたスレーブが、SDAをLowに引いて<b>ACK</b>（聞こえたよ）を返した。ここだけ橙＝スレーブが線を動かしている。`];
    if (it.prev.kind === "addrR") return ["ACK（アドレス）", `スレーブがACKを返した。R/W=1（読み出し）なので、<b>このあとはスレーブがSDAを動かす番</b>になる。`];
    return ["ACK（データ）", `スレーブが${hx(it.prev.v)}を受け取り、SDAをLowに引いてACKを返した。1バイトごとに必ずこの「返事」が入る。`];
  }
  if (it.kind.startsWith("addr")) {
    if (s.k < 7) return [`アドレス ${s.name}`, `SCLがLowの間に、マスターがSDAへアドレスの${s.name}（${s.v}）を出した。SCLがHighになったところで、つながっている<b>全部のスレーブ</b>がこれを読む。`];
    return it.kind === "addrW"
      ? ["R/W ビット", "8ビット目はR/Wビット。0なら「書き込み（マスター→スレーブ）」、1なら「読み出し」。今回は0＝書き込み。"]
      : ["R/W ビット", "8ビット目のR/Wビットが<b>1＝読み出し</b>。「あなたのデータを送って」という意味になる。"];
  }
  if (s.by === "s") return [`データ ${s.name}（スレーブから）`, `今度は<b>スレーブ</b>がSDAを動かす。SCLは変わらずマスターが出していて、SCLがLowの間にスレーブが${s.name}（${s.v}）を出し、Highの間に<b>マスター</b>が読む。`];
  return [`データ ${s.name}`, `アドレスと同じやり方で、データの${s.name}（${s.v}）を送る。SCLがLowの間にSDAを変え、Highの間は変えない。`];
}

const nextByte = (items, idx) => items.slice(idx).find((x) => x.t === "byte");
const IDLE = { title: "待機", reveal: 0.7, scl: 1, sda: 1, by: null, mst: "", sst: "見張り中",
  text: "誰も線を引っぱっていないので、SCLもSDAも<b>プルアップ抵抗</b>でHighになっている。I2Cの機器は線を<b>Lowに引くか、手を離すか</b>しかできない。" };

function framesBit(items, doneText, quickAddr = false) {
  const tl = timeline(items);
  let lastByte = null;
  const f = [{ ...IDLE, v: { b: nextByte(items, 0), done: 0, cur: null } }];
  items.forEach((it) => {
    if (it.t === "start") {
      f.push({ title: "スタートコンディション", reveal: it.t0 + 0.6, scl: 1, sda: 0, by: "m", v: { b: nextByte(items, it.idx), done: 0, cur: null }, mst: "スタート！", sst: "スタート検出",
        text: "マスターが、<b>SCLがHighのまま</b>SDAをLowに下げた。これが「今から話すよ」の合図（スタートコンディション）。続けてSCLもLowに下げて、1ビット目の準備をする。" });
    } else if (it.t === "stop") {
      f.push({ title: "ストップコンディション", reveal: it.t0 + 1.1, scl: 1, sda: 1, by: null, v: { b: lastByte, done: 8, cur: null }, mst: "ストップ", sst: "ストップ検出",
        text: "マスターが、SCLをHighにしたあと、<b>SCLがHighのまま</b>SDAをHighに戻した（手を離した）。これが「おしまい」の合図（ストップコンディション）。" });
    } else if (quickAddr && it.t === "byte" && it.kind.startsWith("addr")) {
      // アドレスの1ビットずつの動きは書き込みのデモと同じなので、1バイトまとめて進む
      lastByte = it;
      f.push({ title: "アドレス＋R（1バイトまとめて）", reveal: it.t1 - 0.15, scl: 1, sda: it.v & 1, by: "m", v: { b: it, done: 8, cur: null }, rx: "s", mst: "", sst: `${hx(ADDR)}＋R 受信`,
        text: `アドレスの送り方は書き込みと同じなので、ここは1バイトまとめて進める。違うのは8ビット目の<b>R/Wビットが1＝読み出し</b>で、線に流れる1バイト目は${hx(it.v)}になる。` });
    } else {
      tl.slots.filter((s) => s.item === it).forEach((s) => {
        const [title, text] = bitText(s);
        const isByte = it.t === "byte";
        if (isByte) lastByte = it;
        const rx = isByte ? (it.by === "s" ? "m" : "s") : null; // 読む人
        const st = { m: "", s: "" };
        if (isByte) st[rx] = `● ${s.v} を読んだ`;
        else if (it.nack) { st.m = "NACKを返す"; st.s = "NACK → 送信おわり"; }
        else { st.s = it.prev.kind.startsWith("addr") ? "自分宛て！ACK" : `${hx(it.prev.v)} 受信 → ACK`; st.m = "ACKを確認"; }
        f.push({ title, text, reveal: s.t0 + 0.85, scl: 1, sda: s.v, by: s.by, ack: !isByte,
          v: { b: isByte ? it : lastByte, done: isByte ? s.k : 8, cur: isByte ? s.k : null }, rx, mst: st.m, sst: st.s });
      });
    }
  });
  f.push({ title: "完了", reveal: 1, scl: 1, sda: 1, by: null, v: { b: lastByte, done: 8, cur: null }, mst: "", sst: "", text: doneText });
  return { frames: f, tl };
}

/* ---------- フレーム（1バイトずつ：レジスタ読み出し） ---------- */
function framesByte(items) {
  const tl = timeline(items);
  const T = {
    start: ["スタート", "マスターがスタートコンディションを出す。"],
    1: ["アドレス＋W", `まず<b>書き込み</b>として、アドレス${hx(ADDR)}＋W（0）を送る。「これからレジスタ番号を書くよ」という意味。`],
    2: ["ACK", "スレーブがACKを返す。"],
    3: ["レジスタ番号", `読みたいレジスタの番号（${hx(REG)}）を<b>書き込む</b>。スレーブは「次に読まれるのはレジスタ${hx(REG)}」と覚える。`],
    4: ["ACK", "スレーブがACKを返す。ここでストップを出さずに…"],
    rstart: ["リピートスタート", "<b>もう一度スタート</b>を出す（リピートスタート）。ストップを挟まないので、バスを手放さずに書き込みから読み出しへ切り替えられる。"],
    6: ["アドレス＋R", `今度は<b>読み出し</b>として、アドレス${hx(ADDR)}＋R（1）を送る。`],
    7: ["ACK", "スレーブがACKを返す。ここからはスレーブがSDAを動かす番。"],
    8: ["データ（スレーブから）", `スレーブが、さっき指定されたレジスタ${hx(REG)}の値（${hx(RDATA)}）を8ビット送る。SCLは引き続きマスターが出している。`],
    9: ["NACK", "マスターは1バイトで十分なので、NACK（Lowに引かない）を返して「もういらない」と伝える。"],
    stop: ["ストップ", "マスターがストップコンディションを出して、おしまい。"],
  };
  let last = nextByte(items, 0);
  const f = [{ ...IDLE, v: { b: last, done: 0, cur: null },
    text: `センサーなどでよくある「レジスタ${hx(REG)}の値を読む」流れ。1バイトずつ進む（1ビットずつの動きは、前編の書き込みのデモや上の読み出しのデモと同じ）。` }];
  items.forEach((it, i) => {
    const [title, text] = T[it.t === "byte" || it.t === "ack" ? i : it.t];
    if (it.t === "byte") last = it;
    const cond = it.t === "start" || it.t === "rstart" || it.t === "stop";
    // その区切りが終わった時点の線の状態
    let scl, sda, by;
    if (it.t === "start" || it.t === "rstart") [scl, sda, by] = [0, 0, "m"];
    else if (it.t === "stop") [scl, sda, by] = [1, 1, null];
    else [scl, sda, by] = [0, it.t === "byte" ? it.v & 1 : it.nack ? 1 : 0, it.by];
    let mst = "", sst = "";
    if (it.t === "byte") it.by === "m" ? (sst = `${byteDesc(it).replace("アドレス ", "")} 受信`) : (mst = `${hx(it.v)} を受信`);
    if (it.t === "ack") it.nack ? (mst = "NACKを返す") : (sst = "ACKを返す");
    if (cond) mst = title;
    f.push({ title, text, reveal: it.t1 + 0.05, scl, sda, by, ack: it.t === "ack",
      v: { b: it.t === "start" || it.t === "rstart" ? nextByte(items, i) : last, done: it.t === "start" || it.t === "rstart" ? 0 : 8, cur: null },
      rx: null, mst, sst });
  });
  f.push({ title: "完了", reveal: 1, scl: 1, sda: 1, by: null, v: { b: last, done: 8, cur: null }, mst: `${hx(RDATA)} を読めた`, sst: "",
    text: `レジスタ${hx(REG)}の値${hx(RDATA)}を読み出せた。「レジスタ番号を書く → リピートスタート → 読む」が、I2Cセンサーを読むときの定番の流れ。` });
  return { frames: f, tl };
}

/* ---------- ブロック図 ---------- */
// バス：SCL y=58、SDA y=78。プルアップ：SCL x=170、SDA x=220。マスター x=10、スレーブ x=230
const DROP = { m: { scl: 50, sda: 90 }, s: { scl: 270, sda: 310 } };
const BOXY = 100, BX = { m: 10, s: 230 };
const cxm = (side, k) => BX[side] + 12 + k * 15;
// バイトの図（セル8つ＋数字）は defs に1回だけ描き、フレームでは <use> で使い回す
function byteDef(id, side, vals, color) {
  const groups = {};
  vals.forEach((v, k) => (groups[color + v] ??= []).push(cxm(side, k)));
  let s = `<g id="${id}"><rect x="${cxm(side, 0) - 1}" y="${BOXY + 27}" width="${8 * 15}" height="22" class="cbg"/>`;
  for (const [c, xs] of Object.entries(groups)) s += `<g class="${c}">${xs.map((x) => `<use href="#c" x="${x}"/>`).join("")}</g>`;
  return s + `<text x="${vals.map((_, k) => cxm(side, k) + 6.5).join(" ")}" y="${BOXY + 42}" class="cv">${vals.join("")}</text></g>`;
}
function blockStatic(items, defs) {
  let s = `<defs><rect id="c" y="${BOXY + 28}" width="13" height="20" rx="3"/>`;
  items.filter((it) => it.t === "byte").forEach((it) => {
    s += byteDef(`bm${it.idx}`, "m", msb(it.v), it.by) + byteDef(`bs${it.idx}`, "s", msb(it.v), it.by);
  });
  // 受け取った分だけ見せる切り抜き
  ["m", "s"].forEach((w) => {
    for (let k = 1; k <= 8; k++) s += `<clipPath id="${w}r${k}"><rect x="${BX[w]}" y="0" width="${12 + k * 15 - 1}" height="200"/></clipPath>`;
  });
  for (const [id, body] of defs) s += `<g id="${id}">${body}</g>`;
  s += `</defs>`;
  s += `<path d="M150 12H240" class="vdd"/><text x="245" y="15" font-size="9" class="mu">VDD</text>`;
  [[170, 58], [220, 78]].forEach(([x, y]) => {
    s += `<path d="M${x} 12V20M${x} 40V${y}" class="vdd"/><rect x="${x - 4}" y="20" width="8" height="20" rx="1" class="res"/>`;
  });
  s += `<text x="176" y="33" font-size="8" class="mu jp">プルアップ</text>`;
  s += `<text x="4" y="61" font-size="10" font-weight="700" fill="var(--c)">SCL</text><text x="4" y="81" font-size="10" font-weight="700" fill="var(--hl)">SDA</text>`;
  [["m", "マスター"], ["s", `スレーブ（${hx(ADDR)}）`]].forEach(([w, nm]) => {
    const x = BX[w];
    s += `<rect x="${x}" y="${BOXY}" width="150" height="78" rx="8" class="bx ${w}"/>`;
    s += `<text x="${x + 8}" y="${BOXY + 15}" class="nm">${nm}</text>`;
    s += `<path d="M${DROP[w].scl} 58V${BOXY}M${DROP[w].sda} 78V${BOXY}" class="drop"/>`;
    // まだ受け取っていないセル
    s += `<g class="u">${[...Array(8)].map((_, k) => `<use href="#c" x="${cxm(w, k)}"/>`).join("")}</g>`;
    s += `<text x="${[...Array(8)].map((_, k) => cxm(w, k) + 6.5).join(" ")}" y="${BOXY + 42}" class="cv mu">????????</text>`;
  });
  return s;
}
// フレームごとに変わる部分も、同じ形はdefsに1回だけ描いて <use> で使い回す（記事の文字数を減らすため）
// defs: Map(id → 中身)。blockFrame が必要な形を登録し、blockStatic が <defs> に書き出す
function def(defs, id, body) {
  if (!defs.has(id)) defs.set(id, body);
  return `<use href="#${id}"/>`;
}
function blockFrame(f, defs) {
  let s = "";
  // バスの線＋Lowに引いている人の線
  s += def(defs, `q${f.scl}${f.sda}${f.by ?? "r"}`, (() => {
    let g = `<path d="M30 58H360" class="scl w${f.scl}"/><path d="M30 78H360" class="sda ${f.by ?? "rl"} w${f.sda}"/>`;
    const pulls = [];
    if (!f.scl) pulls.push(["m", "scl"]);
    if (!f.sda && f.by) pulls.push([f.by, "sda"]);
    pulls.forEach(([w, l]) => {
      const x = DROP[w][l], y = l === "scl" ? 58 : 78;
      const lx = l === "scl" ? `x="${x - 4}" text-anchor="end"` : `x="${x + 4}"`;
      g += `<path d="M${x} ${y}V${BOXY}" class="pull ${w}"/><text ${lx} y="${BOXY - 5}" font-size="8" class="lw ${w}">Lowに引く</text>`;
    });
    return g;
  })());
  // 箱の中身：送る側は全ビット（送り終えたところは薄く）、受け取る側は受け取った分だけ
  const { b, done, cur } = f.v;
  if (b) {
    const snd = b.by, rcv = snd === "m" ? "s" : "m";
    s += def(defs, `t${b.idx}`,
      `<text x="${BX[snd] + 10}" y="${BOXY + 25}" font-size="9" class="mu jp">送る：${byteDesc(b)}</text><use href="#b${snd}${b.idx}"/>` +
      `<text x="${BX[rcv] + 10}" y="${BOXY + 25}" font-size="9" class="mu jp">受け取った${b.kind.startsWith("addr") ? "アドレス" : b.kind === "reg" ? "レジスタ番号" : "データ"}</text>`);
    const dimN = cur !== null ? cur : done;
    if (dimN > 0) s += def(defs, `d${snd}${dimN}`, `<rect x="${cxm(snd, 0) - 1}" y="${BOXY + 27}" width="${dimN * 15}" height="22" class="dim"/>`);
    const got = cur !== null ? cur + 1 : done;
    if (got) s += `<use href="#b${rcv}${b.idx}" clip-path="url(#${rcv}r${got})"/>`;
    if (cur !== null) s += def(defs, `o${cur}`, ["m", "s"].map((w) => `<rect x="${cxm(w, cur) - 1.5}" y="${BOXY + 26.5}" width="16" height="23" rx="4" class="ol"/>`).join(""));
  }
  [["m", f.mst], ["s", f.sst]].forEach(([w, t]) => {
    if (t) s += `<text x="${BX[w] + 10}" y="${BOXY + 68}" class="t${f.ack || /スタート|ストップ|ACK|読めた/.test(t) ? " ok" : ""}">${t}</text>`;
  });
  if (f.rx) s += `<circle cx="${DROP[f.rx].sda}" cy="78" r="4" class="dot"/>`;
  return s;
}

/* ---------- 波形 ---------- */
function waveSvg(items, tl, mode) {
  const H = 92, row = { scl: [30, 46], sda: [64, 80] }, T = tl.tmax;
  let s = `<svg viewBox="0 0 ${VW} ${H}" width="100%" role="img" aria-label="SCLとSDAのタイミングチャート">`;
  s += `<text x="4" y="42" font-size="11" font-weight="700" fill="var(--c)">SCL</text><text x="4" y="76" font-size="11" font-weight="700" fill="var(--hl)">SDA</text>`;
  // ラベル：bitモードは1ビットごと、byteモードはまとまりごと
  const lbl = [];
  items.forEach((it) => {
    if (it.t === "start") lbl.push(["S", it.t0 + 0.1, "mu"]);
    else if (it.t === "rstart") lbl.push(["Sr", it.t0 + 0.6, "mu"]);
    else if (it.t === "stop") lbl.push(["P", it.t0 + 1, "mu"]);
    else if (it.t === "ack") lbl.push([mode === "byte" ? (it.nack ? "N" : "A") : it.nack ? "NACK" : "ACK", it.t0 + 0.5, it.by]);
    else if (mode === "byte") lbl.push([byteDesc(it).replace("アドレス ", "").replace("レジスタ番号 ", "reg ").replace("データ ", ""), it.t0 + 4, it.by]);
  });
  if (mode === "bit") tl.slots.filter((x) => x.item.t === "byte").forEach((x) => lbl.push([x.name, x.t0 + 0.5, "mu"]));
  lbl.forEach(([l, t, c]) => {
    const fs = mode === "bit" && l.length > 2 ? 7 : 8.5;
    s += `<text x="${tx(t, T).toFixed(1)}" y="12" font-size="${fs}" text-anchor="middle"${c === "mu" ? ' class="mu"' : ` fill="var(--${c})"`}>${l}</text>`;
  });
  // バイトの区切り
  items.filter((it) => it.t === "ack").forEach((it) => {
    const x = tx(it.t1, T).toFixed(1);
    s += `<line x1="${x}" x2="${x}" y1="16" y2="${H - 6}" stroke="var(--ln)" stroke-dasharray="3 3"/>`;
  });
  s += `<path d="${stepPath(tl.scl, T, ...row.scl)}" fill="none" stroke="var(--c)" stroke-width="${mode === "bit" ? 2 : 1.5}"/>`;
  const segs = tl.sda.map(([t0, v, cls], i) => ({ t0, t1: i + 1 < tl.sda.length ? tl.sda[i + 1][0] : T, v, cls }));
  s += `<g class="sw">${segPaths(segs, T, ...row.sda)}</g>`;
  // 読む側が読むところ（SCLがHighの真ん中）
  if (mode === "bit") tl.slots.forEach((x) => {
    s += `<circle cx="${tx(x.t0 + 0.75, T).toFixed(1)}" cy="${x.v ? row.sda[0] : row.sda[1]}" r="3" fill="var(--hl)"/>`;
  });
  tl.marks.forEach((t) => {
    s += `<circle cx="${tx(t, T).toFixed(1)}" cy="${row.sda[0] + 8}" r="7" fill="none" stroke="var(--x)" stroke-width="1.5"/>`;
  });
  return s + "</svg>";
}

const BLOCK_CSS = `
.bx{fill:var(--bg);stroke-width:1.5}.bx.m{stroke:var(--m)}.bx.s{stroke:var(--s)}
.vdd{fill:none;stroke:var(--mu);stroke-width:1.2}.res{fill:var(--card);stroke:var(--mu)}
.drop{fill:none;stroke:var(--ln);stroke-width:1.5}
.scl{stroke:var(--c)}.sda.m{stroke:var(--m)}.sda.s{stroke:var(--s)}.sda.rl{stroke:var(--mu)}
.w1{stroke-width:3.2}.w0{stroke-width:1.6;opacity:.55}
.pull{stroke-width:3}.pull.m{stroke:var(--m)}.pull.s{stroke:var(--s)}
/* <use> で使い回す図形の中には「svg 〜」の子孫セレクタが効かないので、クラスだけで指定する */
.lw{font-family:ui-monospace,Consolas,monospace}.lw.m{fill:var(--m)}.lw.s{fill:var(--s)}.mu.jp{fill:var(--mu);font-family:system-ui,"Hiragino Sans","Noto Sans JP",sans-serif}
.m0,.m1{fill:var(--m)}.s0,.s1{fill:var(--s)}.m0,.s0{opacity:.22}.m1,.s1{opacity:.67}.u{fill:none;stroke:var(--ln);stroke-dasharray:2 2}
.ol{fill:none;stroke:var(--tx);stroke-width:1.5}.dim{fill:var(--bg);opacity:.6}.cbg{fill:var(--bg)}
svg .cv{font-size:10.5px;font-weight:700;text-anchor:middle}
.dot{fill:var(--hl)}
svg .t{font:9px system-ui,"Hiragino Sans","Noto Sans JP",sans-serif}svg .ok{fill:var(--hl);font-weight:700}
.sw path{fill:none;stroke-width:2}.sw .m{stroke:var(--m)}.sw .s{stroke:var(--s)}.sw .rl{stroke:var(--mu);stroke-dasharray:4 3}
`;

function demo(items, mode, legend, doneText, quickAddr) {
  const { frames, tl } = mode === "bit" ? framesBit(items, doneText, quickAddr) : framesByte(items);
  const defs = new Map(), drawn = frames.map((f) => blockFrame(f, defs));
  return stepper({
    frames: frames.map((f) => ({ ...f, reveal: f.reveal === 1 ? 1 : f.reveal / tl.tmax })),
    viewBox: "0 0 390 182",
    aria: "I2Cのマスターとスレーブ、プルアップ抵抗とSCL・SDAのバス",
    blockStatic: blockStatic(items, defs),
    blockFrame: (_, i) => drawn[i],
    wave: waveSvg(items, tl, mode),
    legend,
    css: BLOCK_CSS,
  });
}

/* ---------- アドレスの書き方（タブ） ---------- */
function addrTabs() {
  const cell = (v, c) => `<span class="ab ${c}">${v}</span>`;
  const a7 = msb(ADDR).slice(1);
  const row = (rw) => `<div class="ar">${a7.map((v) => cell(v, "a")).join("")}${cell(rw, "r")}</div>`;
  return tabs({
    items: [
      { label: "7ビット表記", sub: hx(ADDR), body: `<p>データシートでよく見る書き方。アドレス本体の7ビットだけを数字にしている。</p>${row(0)}<p class="nt"><span class="hl">${a7.join("")}</span> = ${hx(ADDR)}（R/Wビットは含めない）</p>` },
      { label: "8ビット表記（書き込み）", sub: hx(ADDR << 1), body: `<p>R/Wビットまで含めた、線に流れる1バイト目そのもの。書き込みならR/W=0。</p>${row(0)}<p class="nt"><span class="hl">${a7.join("")}0</span> = ${hx(ADDR << 1)}</p>` },
      { label: "8ビット表記（読み出し）", sub: hx((ADDR << 1) | 1), body: `<p>読み出しならR/W=1なので、1つ大きい数になる。</p>${row(1)}<p class="nt"><span class="hl">${a7.join("")}1</span> = ${hx((ADDR << 1) | 1)}</p>` },
    ],
    legend: "青＝アドレス本体（7ビット）、橙＝R/Wビット。どれも同じスレーブを指している",
    css: `.ar{display:flex;gap:3px;margin:4px 0}.ab{width:26px;height:28px;display:grid;place-items:center;border-radius:4px;font:700 13px ui-monospace,Consolas,monospace;color:#fff}.ab.a{background:var(--m)}.ab.r{background:var(--s)}.nt{font-family:ui-monospace,Consolas,monospace}.hl{font-weight:700}`,
  });
}

const SDA_LEGEND = "SDAの色：青＝マスターが動かす、橙＝スレーブが動かす、灰色の点線＝誰も引いていない（プルアップでHigh）／<i>●</i>＝読む側が読むところ／ピンクの○＝スタート・ストップ";
await writeEmbeds(ARTICLE_WRITE, {
  main: demo(WRITE, "bit", `書き込み：アドレス${hx(ADDR)}のスレーブに${hx(WDATA)}を書く／${SDA_LEGEND}`,
    `アドレス${hx(ADDR)}のスレーブに、${hx(WDATA)}を1バイト書き込めた。線はまたプルアップでHighに戻っている。`),
  addr: addrTabs(),
});
await writeEmbeds(ARTICLE_READ, {
  read: demo(READ, "bit", `読み出し：アドレス${hx(ADDR)}のスレーブから1バイト読む／${SDA_LEGEND}`,
    `マスターは、スレーブから${hx(RDATA)}を1バイト読み出せた。線はまたプルアップでHighに戻っている。`),
  regread: demo(REGREAD, "byte", `レジスタ${hx(REG)}を読む（1バイトずつ進む）／S＝スタート、Sr＝リピートスタート、P＝ストップ、A＝ACK、N＝NACK／${SDA_LEGEND.replace("／<i>●</i>＝読む側が読むところ", "")}`),
});
