// Zennの ```html-embed ブロック（JavaScriptなし・CSSのみ）を生成して記事に書き込む。
// 使い方: node demos/build-spi-embed.mjs
// 記事内の <!-- embed:NAME:start --> 〜 <!-- embed:NAME:end --> の間を置き換える。
import { writeEmbeds } from "./embed-lib.mjs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ARTICLE = join(ROOT, "articles", "mtwtom-spi-beginner-step-by-step.md");
const MTX = 0x9f, STX = 0xb4;

/* ---------- 転送のトレース（mode: 0〜3、lsb: LSBファーストならtrue） ---------- */
// a[0] = 最初に送るビット（MSBファーストならbit7、LSBファーストならbit0）。図では右端（出口）に描く
function bits(byte, o, lsb) {
  const a = [];
  for (let k = 0; k < 8; k++) a.push({ v: (byte >> (lsb ? k : 7 - k)) & 1, o });
  return a;
}
const hex = (arr, lsb) => "0x" + parseInt((lsb ? arr.slice().reverse() : arr).map((b) => b.v).join(""), 2).toString(16).toUpperCase().padStart(2, "0");

// 説明文は、モード・ビット順の8通りで同じ文をなるべく共有できるよう、値は図に任せて短くしている（50KB制限のため）
function trace(mode, lsb = false) {
  const cpol = mode >> 1, cpha = mode & 1;
  const first = lsb ? "bit0（最下位ビット）" : "bit7（最上位ビット）";
  let M = bits(MTX, "m", lsb), S = bits(STX, "s", lsb);
  let cs = 1, sclk = cpol, mosi = null, miso = null;
  const f = [];
  const push = (title, text, extra = {}) =>
    f.push({ cs, sclk, mosi, miso, M: M.slice(), S: S.slice(), lsb, title, text, sample: false, ...extra });

  push("待機", `CSはHigh＝まだ誰も選ばれていない。SCLKは止まっている（CPOL=${cpol}なので${cpol ? "High" : "Low"}）。マスターは${hex(M, lsb)}、スレーブは${hex(S, lsb)}をシフトレジスタに用意して待っている。`);
  cs = 0;
  if (cpha === 0) {
    mosi = M[0].v; miso = S[0].v;
    push("CSを下げる", `CSがLowになり、スレーブが選ばれた。CPHA=0なので、クロックより前に両者が最初のビット＝${first}をもう線に出している（MOSI=${mosi}、MISO=${miso}）。`);
  } else {
    push("CSを下げる", "CSがLowになり、スレーブが選ばれた。CPHA=1なので、データ線にはまだ何も出していない（最初のエッジで出す）。");
  }
  let clk = 0;
  for (let e = 1; e <= 16; e++) {
    const prev = sclk; sclk = 1 - sclk;
    const edge = prev === 0 ? "立ち上がり" : "立ち下がり";
    const leading = e % 2 === 1;
    const isSample = cpha === 0 ? leading : !leading;
    if (isSample) {
      clk++;
      M = M.slice(1).concat([{ v: miso, o: "s" }]);
      S = S.slice(1).concat([{ v: mosi, o: "m" }]);
      push(`${edge}：取り込み（${clk}回目）`,
        "●のエッジ。マスターはMISOの値を、スレーブはMOSIの値を左端（入口）に取り込み、両方のレジスタが1つ右へずれた。右端（出口）から押し出されたビットは、相手のレジスタに移った。",
        { sample: true });
    } else if (cpha === 0 && e === 16) {
      push(`${edge}：おしまい`, "最後のエッジ。8ビットとも取り込み済みなので、次に出すビットはない。SCLKは待機の電位に戻った。");
    } else if (cpha === 1 && e === 1) {
      mosi = M[0].v; miso = S[0].v;
      push(`${edge}：最初のビットを出す`, `CPHA=1なので、1番目のエッジで最初のビット＝${first}を線に出す（MOSI=${mosi}、MISO=${miso}）。相手は次の●のエッジでこれを取り込む。`);
    } else {
      mosi = M[0].v; miso = S[0].v;
      push(`${edge}：次のビットを出す`, "次のビットを線に出すエッジ。両者とも、右端（出口）に来たビットをMOSI・MISOに出した。相手は次の●のエッジでこれを取り込む。");
    }
  }
  cs = 1; mosi = null; miso = null;
  push("CSを上げる", "CSがHighに戻って転送完了。青と橙が丸ごと入れ替わった＝マスターとスレーブの中身が交換された。");
  push("完了", `マスターは${hex(M, lsb)}（スレーブが送った値）を、スレーブは${hex(S, lsb)}（マスターが送った値）を受け取った。次のバイトを送るには、マスターがまた8クロック出すだけ。`);
  return f;
}

/* ---------- 共通CSS（ライト／ダーク） ---------- */
const CSS_VARS = `
:root{--bg:#f7f8fa;--card:#fff;--tx:#1f2937;--mu:#6b7280;--ln:#d1d5db;--m:#2563eb;--s:#ea580c;--c:#b45309;--x:#db2777;--hl:#16a34a}
@media (prefers-color-scheme:dark){:root{--bg:#161b26;--card:#1f2633;--tx:#e5e7eb;--mu:#9ca3af;--ln:#3a4456;--m:#60a5fa;--s:#fb923c;--c:#facc15;--x:#f472b6;--hl:#4ade80}}
*{box-sizing:border-box}
.w{container-type:inline-size;font:13px/1.5 system-ui,-apple-system,"Segoe UI","Hiragino Sans","Noto Sans JP",sans-serif;color:var(--tx);background:var(--bg);border-radius:10px;padding:10px;display:grid;gap:8px}
`;

/* ---------- 波形SVG ---------- */
const VW = 700, X0 = 58, X1 = 694;
const RH = 30, TOP = 8, AMP = 16, WH = TOP * 2 + RH * 4;
const ROWS = [
  ["CS", "cs", "var(--x)"],
  ["SCLK", "sclk", "var(--c)"],
  ["MOSI", "mosi", "var(--m)"],
  ["MISO", "miso", "var(--s)"],
];
const wx = (n, i) => X0 + ((X1 - X0) / n) * i; // フレームiのイベント時刻

// 1本の信号（名前・軸・波形）。keyは ROWS のキー
function waveRow(fr, key) {
  const r = ROWS.findIndex((w) => w[1] === key), [name, , color] = ROWS[r], n = fr.length;
  const yHi = TOP + RH * r + 2, yLo = yHi + AMP, yMid = (yHi + yLo) / 2;
  let d = "", dz = "", prevY = null;
  for (let i = 0; i < n; i++) {
    const v = fr[i][key];
    const xa = i === 0 ? X0 : wx(n, i), xb = i === n - 1 ? X1 : wx(n, i + 1);
    if (v === null) {
      dz += `M${xa.toFixed(1)} ${yMid}H${xb.toFixed(1)}`;
      prevY = null;
      continue;
    }
    const y = v ? yHi : yLo;
    if (prevY === null) d += `M${xa.toFixed(1)} ${y}`;
    else if (prevY !== y) d += `V${y}`;
    d += `H${xb.toFixed(1)}`;
    prevY = y;
  }
  let out = "";
  if (d) out += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2"/>`;
  if (dz) out += `<path d="${dz}" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/>`;
  return out;
}
// 信号名と軸（どのモードでも同じ）
function waveAxes() {
  return ROWS.map(([name, , color], r) => {
    const yLo = TOP + RH * r + 2 + AMP;
    return `<text x="4" y="${yLo - 2}" font-size="11" font-weight="700" fill="${color}">${name}</text><line x1="${X0}" x2="${X1}" y1="${yLo + 6}" y2="${yLo + 6}" stroke="var(--ln)" stroke-width=".5"/>`;
  }).join("");
}
// サンプルエッジの縦線と●
function waveSamples(fr) {
  const n = fr.length, yMid = TOP + RH + 2 + AMP / 2;
  const xs = fr.map((f, i) => (f.sample ? wx(n, i).toFixed(1) : null)).filter((x) => x !== null);
  let out = `<path d="${xs.map((x) => `M${x} ${TOP - 4}V${TOP + RH * 4 - 6}`).join("")}" stroke="var(--hl)" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/>`;
  out += xs.map((x) => `<circle cx="${x}" cy="${yMid}" r="3.5" fill="var(--hl)"/>`).join("");
  return out;
}
function waveSvg(fr) {
  return `<svg viewBox="0 0 ${VW} ${WH}" width="100%" role="img" aria-label="CS、SCLK、MOSI、MISOのタイミングチャート">${waveSamples(fr)}${waveAxes()}${ROWS.map(([, k]) => waveRow(fr, k)).join("")}</svg>`;
}

/* ---------- ブロック図（元のJavaScript版デモ（spi-transfer-animation.html、git管理外）の drawBlock と同じ配置） ---------- */
// レジスタ：右端=出口（最初に送るビット）、左端=入口。8クロックでリングを1周する。
const BOX = [{ x: 15, nm: "マスター", key: "M", c: "m" }, { x: 235, nm: "スレーブ", key: "S", c: "s" }];
const cellX = (bx, i) => bx + 10 + (7 - i) * 15;
const WIRES = [ // [信号, フレームのキー, 色クラス, 線の形, バッジ中心y]
  ["CS", "cs", "x", "M155 78H235", 78],
  ["SCLK", "sclk", "c", "M155 96H235", 96],
  ["MOSI", "mosi", "m", "M145 120H245", 120],
  ["MISO", "miso", "s", "M365 120H383V180H7V120H25", 180],
];
const wireId = (k, v) => `w${k}${v === null ? "z" : v}`;
const regId = (lsb, shift) => `r${lsb ? 1 : 0}${shift}`;
// 図の動かない部分と、<use>で使い回す部品（レジスタの中身18通り、線の状態10通り）
function blockDefs(regs) {
  let s = `<defs><rect id="c" y="108" width="14" height="24" rx="3"/>`;
  WIRES.forEach(([, k, , d]) => (s += `<path id="L${k}" d="${d}" fill="none"/>`));
  WIRES.forEach(([, k, , , y]) => (s += `<rect id="B${k}" x="165" y="${y - 9}" width="60" height="18" rx="9"/>`));
  WIRES.forEach(([nm, k, c, , y]) => {
    for (const v of k === "mosi" || k === "miso" ? [0, 1, null] : [0, 1]) {
      s += `<g id="${wireId(k, v)}"><use href="#L${k}" class="${c} w${v === null ? "z" : v}"/><use href="#B${k}" class="bg ${v ? c : "o"}"/><text x="195" y="${y + 4}" class="bt${v ? " " + c : ""}">${nm} ${v === null ? "Z" : v}</text></g>`;
    }
  });
  for (const [id, f] of regs) s += `<g id="${id}">${blockRegs(f)}</g>`;
  s += `</defs>`;
  s += `<text x="195" y="30" text-anchor="middle" class="bmu" font-size="10">8クロックでリングを1周 → 中身が入れ替わる</text>`;
  BOX.forEach((b) => {
    s += `<rect x="${b.x}" y="45" width="140" height="100" rx="8" class="bx ${b.c}"/>`;
    s += `<text x="${b.x + 10}" y="64" class="bnm">${b.nm}</text>`;
    // ビット順で左右のラベルが入れ替わる（出口はどちらでも右端）
    s += `<g class="ho1"><text x="${b.x + 10}" y="142" font-size="8" class="bmu">LSB</text><text x="${b.x + 130}" y="142" font-size="8" class="bmu" text-anchor="end">MSB→出口</text></g>`;
    s += `<g class="ho0"><text x="${b.x + 10}" y="142" font-size="8" class="bmu">MSB</text><text x="${b.x + 130}" y="142" font-size="8" class="bmu" text-anchor="end">LSB→出口</text></g>`;
    s += `<rect x="${cellX(b.x, 0)}" y="108" width="14" height="24" rx="3" class="ex"/>`; // 出口のセルを強調
  });
  return s;
}
function blockRegs(f) {
  let s = "";
  BOX.forEach((b) => {
    const reg = f[b.key];
    s += `<text x="${b.x + 130}" y="64" class="hx">${hex(reg, f.lsb)}</text>`;
    const groups = {}; reg.forEach((cell, i) => (groups[cell.o + cell.v] ??= []).push(cellX(b.x, i)));
    for (const [cls, xs] of Object.entries(groups)) s += `<g class="${cls}">${xs.map((x) => `<use href="#c" x="${x}"/>`).join("")}</g>`;
    const xs = reg.map((_, i) => cellX(b.x, i) + 7);
    s += `<text x="${xs.join(" ")}" y="124" class="bv">${reg.map((c) => c.v).join("")}</text>`;
  });
  return s;
}

/* ---------- メイン：モード（4通り）×ビット順（2通り）を選べるステップ実行 ---------- */
// JavaScriptが使えないので、8通り×20ステップの中身をCSSだけで出し分ける。
// ・ステップ：ラジオ #s0〜 で visibility を切り替える（.k と .kN）
// ・モード／ビット順：ラジオ #md0〜3・#or0〜1 で、該当しない要素を display:none にする
//   （.hmN＝ModeNでは隠す、.hoN＝ビット順N（0=MSB、1=LSB）では隠す。両方の条件はANDになる）
// 8通りで同じ中身・同じ表示区間になる要素は1つにまとめて、50KB制限に収めている。
const VARIANTS = [];
for (let o = 0; o < 2; o++) for (let m = 0; m < 4; m++) VARIANTS.push({ m, o, fr: trace(m, o === 1) });

// fn(frame, i, variant) が返す中身ごとに、表示するステップの集合をまとめた要素の一覧を返す。
// 同じ中身・同じステップ集合になるモード／ビット順は1つの要素にまとめる。
// 自動再生：ステップが連続していれば共通のアニメーション（--i で開始をずらす）、
// とびとびなら、そのステップ集合専用の @keyframes を作る（PATTERNS）。
const PATTERNS = new Map(); // "2,4,6" → クラス名
function groups(fn) {
  const map = new Map();
  for (const v of VARIANTS) {
    const by = new Map();
    v.fr.forEach((f, i) => {
      const s = fn(f, i, v);
      if (s) (by.get(s) ?? by.set(s, []).get(s)).push(i);
    });
    for (const [s, steps] of by) {
      const key = `${steps.join(",")}|${s}`;
      if (!map.has(key)) map.set(key, { s, steps, on: [new Set(), new Set()] });
      map.get(key).on[v.o].add(v.m);
    }
  }
  const out = [];
  for (const r of map.values()) {
    const [m0, m1] = r.on.map((x) => [...x].sort().join(""));
    const parts = m0 === m1 ? [[m0, [0, 1]]] : [[m0, [0]], [m1, [1]]].filter(([ms]) => ms);
    const a = r.steps[0], L = r.steps.length, contiguous = r.steps[L - 1] - a + 1 === L;
    let anim = "";
    if (!contiguous) {
      const pk = r.steps.join(",");
      if (!PATTERNS.has(pk)) PATTERNS.set(pk, `q${PATTERNS.size}`);
      anim = PATTERNS.get(pk);
    } else if (L > 1) anim = `l${L}`;
    for (const [ms, os] of parts) {
      const hide = [0, 1, 2, 3].filter((m) => !ms.includes(m)).map((m) => `hm${m}`)
        .concat([0, 1].filter((o) => !os.includes(o)).map((o) => `ho${o}`));
      const cls = ["k", ...r.steps.map((i) => `k${i}`), anim, ...hide].filter(Boolean).join(" ");
      out.push({ s: r.s, cls, attr: `class="${cls}"${contiguous ? ` style="--i:${a}"` : ""}`, hide: hide.join(" ") });
      if (contiguous) usedL.add(L);
    }
  }
  return out;
}
// 連続して表示するステップ数。自動再生のアニメーションの長さに使う
const usedL = new Set([1]);
// ステップに関係なく、モード／ビット順だけで出し分けるもの（波形）
const staticGroups = (fn) => groups((f, i, v) => (i ? "" : fn(v))).map((r) => `<g${r.hide ? ` class="${r.hide}"` : ""}>${r.s}</g>`).join("");

function mainEmbed() {
  const n = VARIANTS[0].fr.length;
  if (VARIANTS.some((v) => v.fr.length !== n)) throw new Error("frame count differs");
  const reveal = (i) => (i === n - 1 ? VW : wx(n, i) + ((X1 - X0) / n) * 0.5) / VW * 100;
  const STEP = 0.9, CYCLE = (STEP * n).toFixed(1);

  // ---- ブロック図：レジスタ（ビット順×シフト回数）と線（状態ごと）を <use> で出し分ける
  const shifts = (fr) => { let c = 0; return fr.map((f) => (c += f.sample ? 1 : 0)); };
  const regs = new Map();
  VARIANTS.forEach((v) => v.fr.forEach((f, i) => regs.set(regId(f.lsb, shifts(v.fr)[i]), f)));
  const use = (r) => `<use ${r.attr} href="${r.s}"/>`;
  let blocks = groups((f, i, v) => `#${regId(f.lsb, shifts(v.fr)[i])}`).map(use).join("");
  for (const [, k] of WIRES) blocks += groups((f) => `#${wireId(k, f[k])}`).map(use).join("");

  // ---- 説明文：番号・見出し・本文を別々にまとめる
  const nums = VARIANTS[0].fr.map((_, i) => `<span class="no k k${i}" style="--i:${i}">${i + 1}/${n}</span>`).join("");
  // 見出しは「立ち上がり：」（CPOLで決まる）と「取り込み（3回目）」（CPHAで決まる）に分けると、まとめやすい
  const edgeOf = (t) => (t.includes("：") ? t.slice(0, t.indexOf("：") + 1) : "");
  const titles = groups((f) => edgeOf(f.title)).map((r) => `<b ${r.attr}>${r.s}</b>`).join("");
  const kinds = groups((f) => f.title.slice(edgeOf(f.title).length)).map((r) => `<b ${r.attr}>${r.s}</b>`).join("");
  const noEdge = VARIANTS[0].fr.map((f, i) => (edgeOf(f.title) ? "" : `#s${i}:checked~.w .eg`)).filter(Boolean).join(",");
  if (VARIANTS.some((v) => v.fr.some((f, i) => !edgeOf(f.title) !== !edgeOf(VARIANTS[0].fr[i].title)))) throw new Error("edge steps differ");
  const msgs = groups((f) => f.text).map((r) => `<p ${r.attr.replace('class="', 'class="msg ')}>${r.s}</p>`).join("");

  // ---- 波形：CSは共通、SCLKはCPOL、●はCPHA、MOSI/MISOはCPHA×ビット順で変わる
  const wave = staticGroups((v) => waveSamples(v.fr)) + waveAxes()
    + ["cs", "sclk", "mosi", "miso"].map((k) => staticGroups((v) => waveRow(v.fr, k))).join("");

  let radios = "", covers = "", navs = "", dots = "", vis = [];
  for (let i = 0; i < n; i++) {
    radios += `<input type="radio" name="st" id="s${i}"${i === 0 ? " checked" : ""}>`;
    vis.push(`#s${i}:checked~.w .k${i}`);
    covers += `<div class="cv k k${i}" style="--i:${i};left:${reveal(i).toFixed(2)}%"></div>`;
    const prev = i > 0 ? `<label class="bn" for="s${i - 1}">◀ 戻る</label>` : `<span class="bn off">◀ 戻る</span>`;
    const next = i < n - 1 ? `<label class="bn pr" for="s${i + 1}">進む ▶</label>` : `<span class="bn off">進む ▶</span>`;
    navs += `<div class="nv k k${i}">${prev}${next}</div>`;
    dots += `<label for="s${i}" title="${i + 1}"></label>`;
  }
  let sel = "", selRadios = "";
  for (let m = 0; m < 4; m++) {
    selRadios += `<input type="radio" name="md" id="md${m}"${m === 0 ? " checked" : ""}>`;
    sel += `<label for="md${m}">Mode ${m}<small>CPOL=${m >> 1} CPHA=${m & 1}</small></label>`;
  }
  sel += `<i></i>`;
  ["MSBファースト", "LSBファースト"].forEach((t, o) => {
    selRadios += `<input type="radio" name="or" id="or${o}"${o === 0 ? " checked" : ""}>`;
    sel += `<label for="or${o}">${t}</label>`;
  });
  const dotOn = Array.from({ length: n }, (_, i) => `#s${i}:checked~.w .dt [for=s${i}]`).join(",");
  const selOn = ["md0", "md1", "md2", "md3", "or0", "or1"].map((id) => `#${id}:checked~.w [for=${id}]`).join(",");
  const hideOn = [0, 1, 2, 3].map((m) => `#md${m}:checked~.w .hm${m}`).concat([0, 1].map((o) => `#or${o}:checked~.w .ho${o}`)).join(",");
  const pct = (i) => `${+((100 * i) / n).toFixed(3)}%`;
  let anim = [...usedL].sort().map((L) =>
    `@keyframes f${L}{0%{visibility:visible}${pct(L)},100%{visibility:hidden}}` + (L > 1 ? `\n#pl:checked~.w .l${L}{animation-name:f${L}}` : "")).join("\n");
  // とびとびのステップで表示する要素：そのステップの区間だけ visible にする
  for (const [pk, q] of PATTERNS) {
    const st = pk.split(",").map(Number);
    let kf = st[0] ? "0%{visibility:hidden}" : "";
    st.forEach((i, j) => {
      if (st[j - 1] !== i - 1) kf += `${pct(i)}{visibility:visible}`;
      if (st[j + 1] !== i + 1 && i + 1 < n) kf += `${pct(i + 1)}{visibility:hidden}`;
    });
    kf += `100%{visibility:${st[st.length - 1] === n - 1 ? "visible" : "hidden"}}`;
    anim += `\n@keyframes ${q}{${kf}}\n#pl:checked~.w .${q}{animation-name:${q};animation-delay:0s}`;
  }

  const css = CSS_VARS + `
input{position:absolute;opacity:0;pointer-events:none}
.st{display:grid}.st>*{grid-area:1/1}
.k{visibility:hidden}
${vis.join(",")}{visibility:visible}
${hideOn}${noEdge ? "," + noEdge : ""}{display:none}
#pl:checked~.w .k{animation:f1 ${CYCLE}s step-end infinite;animation-delay:calc((var(--i) - ${n}) * ${STEP}s)}
${anim}
#pl:checked~.w .nv,#pl:checked~.w .dt{visibility:hidden!important;animation:none}
.ct{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.bn{display:inline-block;padding:3px 10px;border:1px solid var(--ln);border-radius:6px;background:var(--card);font-weight:600;cursor:pointer;user-select:none;white-space:nowrap}
.bn:hover{border-color:var(--mu)}
.bn.pr{background:var(--m);border-color:var(--m);color:#fff}
.bn.off{opacity:.35;cursor:default}
.nv{display:flex;gap:6px}
.pl::after{content:"▶ 再生"}
#pl:checked~.w .pl::after{content:"■ 停止"}
.dt{display:flex;gap:3px;flex:1;min-width:120px}
.dt label{flex:1;height:8px;border-radius:4px;background:var(--ln);cursor:pointer}
${dotOn}{background:var(--m)}
.sl{display:flex;flex-wrap:wrap;gap:6px;align-items:stretch}
.sl label{padding:3px 9px;border:1px solid var(--ln);border-radius:6px;background:var(--card);font-weight:700;cursor:pointer;display:grid;align-content:center;line-height:1.25;text-align:center;user-select:none}
.sl small{font-weight:400;font-size:10px;color:var(--mu)}
.sl i{width:1px;background:var(--ln);margin:0 4px}
${selOn}{background:var(--m);border-color:var(--m);color:#fff}
${selOn.split(",").map((s) => s + " small").join(",")}{color:#fff}
.md{display:grid;grid-template-columns:minmax(0,390px) 1fr;gap:10px;align-items:start}
.bk{background:var(--card);border:1px solid var(--ln);border-radius:8px;display:block;width:100%;height:auto}
.bk,.bk text{font-family:ui-monospace,Consolas,monospace;fill:var(--tx)}
.bmu{fill:var(--mu)}.hx{fill:var(--mu);font-size:10px;text-anchor:end}
.bnm{font:600 12px system-ui,"Hiragino Sans","Noto Sans JP",sans-serif}
.bx{fill:var(--bg);stroke-width:1.5}.bx.m{stroke:var(--m)}.bx.s{stroke:var(--s)}
.ex{fill:none;stroke:var(--tx);stroke-width:1.2}
.m0,.m1{fill:var(--m)}.s0,.s1{fill:var(--s)}.m0,.s0{opacity:.22}.m1,.s1{opacity:.67}
.bv{font-size:11px;font-weight:700;text-anchor:middle}
.x{stroke:var(--x)}.c{stroke:var(--c)}.m{stroke:var(--m)}.s{stroke:var(--s)}
.w1{stroke-width:3.2}.w0{stroke-width:1.6;opacity:.45}.wz{stroke:var(--mu);stroke-width:1.5;stroke-dasharray:4 4;opacity:.6}
.bg{fill:var(--card)}.bg.o{stroke:var(--ln)}
.bt{font-size:10px;text-anchor:middle;fill:var(--mu)}
.bt.x{fill:var(--x)}.bt.c{fill:var(--c)}.bt.m{fill:var(--m)}.bt.s{fill:var(--s)}
.f{display:grid;gap:6px;align-content:start}
.hd{display:flex;gap:8px;align-items:baseline;font-size:14px}
.tt{display:flex}
.no{font-size:11px;color:var(--mu);font-variant-numeric:tabular-nums}
.msg{margin:0}
.wv{position:relative;background:var(--card);border:1px solid var(--ln);border-radius:8px;padding:2px 4px;overflow:hidden}
.cv{position:absolute;top:0;bottom:0;right:0;background:color-mix(in srgb,var(--card) 82%,transparent);border-left:2px solid var(--hl)}
.lg{font-size:11px;color:var(--mu)}
.lg i{font-style:normal;color:var(--hl)}
@container (max-width:560px){.md{grid-template-columns:1fr}}
`.trim();

  return `<style>${css.replace(/\n+/g, "\n")}</style>
${selRadios}${radios}<input type="checkbox" id="pl">
<div class="w">
<div class="sl">${sel}</div>
<div class="ct"><label class="bn pl" for="pl"></label><div class="st">${navs}</div><label class="bn" for="s0">リセット</label><div class="dt">${dots}</div></div>
<div class="md"><svg class="bk" viewBox="0 16 390 176" role="img" aria-label="マスターとスレーブのシフトレジスタと4本の信号線">${blockDefs(regs)}${blocks}</svg><div class="f"><div class="hd"><span class="st">${nums}</span><span class="tt"><span class="st eg">${titles}</span><span class="st">${kinds}</span></span></div><div class="st">${msgs}</div></div></div>
<div class="wv"><svg viewBox="0 0 ${VW} ${WH}" width="100%" role="img" aria-label="CS、SCLK、MOSI、MISOのタイミングチャート">${wave}</svg><div>${covers}</div></div>
<div class="lg"><i>●</i>＝取り込み（サンプル）のエッジ／青＝マスターが送ったビット、橙＝スレーブが送ったビット／モードやビット順を切り替えたら「リセット」から進めるとわかりやすい</div>
</div>`;
}

/* ---------- STEP 5：4モードの波形を見比べる ---------- */
function modesEmbed() {
  const info = [
    "待機中のSCLKはLow。CSを下げた時点でbit7がもう出ていて、1番目のエッジ（立ち上がり）で取り込む。",
    "待機中のSCLKはLow。1番目のエッジ（立ち上がり）でbit7を出し、2番目のエッジ（立ち下がり）で取り込む。",
    "待機中のSCLKはHigh。CSを下げた時点でbit7がもう出ていて、1番目のエッジ（立ち下がり）で取り込む。",
    "待機中のSCLKはHigh。1番目のエッジ（立ち下がり）でbit7を出し、2番目のエッジ（立ち上がり）で取り込む。",
  ];
  let radios = "", tabs = "", panes = "", on = [], tabOn = [];
  for (let m = 0; m < 4; m++) {
    radios += `<input type="radio" name="md" id="m${m}"${m === 0 ? " checked" : ""}>`;
    tabs += `<label for="m${m}">Mode ${m}<small>CPOL=${m >> 1} CPHA=${m & 1}</small></label>`;
    panes += `<div class="p p${m}"><p>${info[m]}</p><div class="wv">${waveSvg(trace(m))}</div></div>`;
    on.push(`#m${m}:checked~.w .p${m}`);
    tabOn.push(`#m${m}:checked~.w .tb label:nth-child(${m + 1})`);
  }
  const css = CSS_VARS + `
input{position:absolute;opacity:0;pointer-events:none}
.tb{display:flex;flex-wrap:wrap;gap:6px}
.tb label{padding:4px 10px;border:1px solid var(--ln);border-radius:6px;background:var(--card);font-weight:700;cursor:pointer;display:grid;line-height:1.25;text-align:center}
.tb small{font-weight:400;font-size:10px;color:var(--mu)}
${tabOn.join(",")}{background:var(--m);border-color:var(--m);color:#fff}
${tabOn.map((s) => s + " small").join(",")}{color:#fff}
.p{display:none}
${on.join(",")}{display:block}
.p p{margin:0 0 6px}
.wv{background:var(--card);border:1px solid var(--ln);border-radius:8px;padding:2px 4px}
.lg{font-size:11px;color:var(--mu)}.lg i{font-style:normal;color:var(--hl)}
`.trim();
  return `<style>${css.replace(/\n+/g, "\n")}</style>
${radios}
<div class="w">
<div class="tb">${tabs}</div>
${panes}
<div class="lg"><i>●</i>＝取り込み（サンプル）のエッジ。送っている値はどのモードでもマスター0x9F、スレーブ0xB4</div>
</div>`;
}

/* ---------- 記事に書き込む（確認用HTMLも demos/preview に出る） ---------- */
writeEmbeds(ARTICLE, { main: mainEmbed(), modes: modesEmbed() });
