// Zennの ```html-embed ブロック（JavaScriptなし・CSSのみ）を生成して記事に書き込む。
// 使い方: node demos/build-spi-embed.mjs
// 記事内の <!-- embed:NAME:start --> 〜 <!-- embed:NAME:end --> の間を置き換える。
import { writeEmbeds } from "./embed-lib.mjs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ARTICLE = join(ROOT, "articles", "mtwtom-spi-beginner-step-by-step.md");
const MTX = 0x9f, STX = 0xa5;

/* ---------- 転送のトレース（MSBファースト固定） ---------- */
function bits(byte, o) {
  const a = [];
  for (let i = 7; i >= 0; i--) a.push({ v: (byte >> i) & 1, o });
  return a;
}
const hex = (arr) => "0x" + parseInt(arr.map((b) => b.v).join(""), 2).toString(16).toUpperCase().padStart(2, "0");

function trace(mode) {
  const cpol = mode >> 1, cpha = mode & 1;
  let M = bits(MTX, "m"), S = bits(STX, "s");
  let cs = 1, sclk = cpol, mosi = null, miso = null;
  const f = [];
  const push = (title, text, extra = {}) =>
    f.push({ cs, sclk, mosi, miso, M: M.slice(), S: S.slice(), title, text, sample: false, ...extra });

  push("待機", `CSはHigh＝まだ誰も選ばれていない。SCLKは止まっている（CPOL=${cpol}なので${cpol ? "High" : "Low"}）。マスターは${hex(M)}、スレーブは${hex(S)}をシフトレジスタに用意して待っている。`);
  cs = 0;
  if (cpha === 0) {
    mosi = M[0].v; miso = S[0].v;
    push("CSを下げる", `CSがLowになり、スレーブが選ばれた。CPHA=0なので、クロックより前に両者がbit7をもう線に出している（MOSI=${mosi}、MISO=${miso}）。`);
  } else {
    push("CSを下げる", "CSがLowになり、スレーブが選ばれた。CPHA=1なので、データ線にはまだ何も出していない（最初のエッジで出す）。");
  }
  let clk = 0;
  for (let e = 1; e <= 16; e++) {
    const prev = sclk; sclk = 1 - sclk;
    const edge = prev === 0 ? "立ち上がり" : "立ち下がり";
    const leading = e % 2 === 1;
    const isSample = cpha === 0 ? leading : !leading;
    const k = Math.floor((e - 1) / 2);
    if (isSample) {
      clk++;
      const mIn = miso, sIn = mosi;
      M = M.slice(1).concat([{ v: mIn, o: "s" }]);
      S = S.slice(1).concat([{ v: sIn, o: "m" }]);
      push(`${edge}：取り込み（${clk}回目）`,
        `●のエッジ。マスターはMISOの${mIn}を、スレーブはMOSIの${sIn}を左端（入口）に取り込み、両方のレジスタが1つ右へずれた。右端（出口）から押し出されたbit${7 - k}は、相手のレジスタに移った。`,
        { sample: true });
    } else if (cpha === 0 && e === 16) {
      push(`${edge}：おしまい`, "最後のエッジ。8ビットとも取り込み済みなので、次に出すビットはない。SCLKは待機の電位に戻った。");
    } else {
      mosi = M[0].v; miso = S[0].v;
      const b = cpha === 0 ? 7 - (k + 1) : 7 - k;
      push(`${edge}：次のビットを出す`, `次のビット（bit${b}）を線に出すエッジ。マスターはMOSIに${mosi}、スレーブはMISOに${miso}を出した。相手は次の●のエッジでこれを取り込む。`);
    }
  }
  cs = 1; mosi = null; miso = null;
  push("CSを上げる", "CSがHighに戻って転送完了。青と橙が丸ごと入れ替わった＝マスターとスレーブの中身が交換された。");
  push("完了", `マスターは${hex(M)}（スレーブが送った値）を、スレーブは${hex(S)}（マスターが送った値）を受け取った。次のバイトを送るには、マスターがまた8クロック出すだけ。`);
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
function waveSvg(fr, { dots = true } = {}) {
  const n = fr.length, W = (X1 - X0) / n;
  const xs = (i) => X0 + W * i; // フレームiのイベント時刻
  const rows = [
    ["CS", "cs", "var(--x)"],
    ["SCLK", "sclk", "var(--c)"],
    ["MOSI", "mosi", "var(--m)"],
    ["MISO", "miso", "var(--s)"],
  ];
  const RH = 30, TOP = 8, AMP = 16;
  let out = `<svg viewBox="0 0 ${VW} ${TOP * 2 + RH * 4}" width="100%" role="img" aria-label="CS、SCLK、MOSI、MISOのタイミングチャート">`;
  // サンプルエッジの縦線
  fr.forEach((f, i) => {
    if (f.sample && dots) out += `<line x1="${xs(i).toFixed(1)}" x2="${xs(i).toFixed(1)}" y1="${TOP - 4}" y2="${TOP + RH * 4 - 6}" stroke="var(--hl)" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/>`;
  });
  rows.forEach(([name, key, color], r) => {
    const yHi = TOP + RH * r + 2, yLo = yHi + AMP, yMid = (yHi + yLo) / 2;
    out += `<text x="4" y="${yLo - 2}" font-size="11" font-weight="700" fill="${color}">${name}</text>`;
    out += `<line x1="${X0}" x2="${X1}" y1="${yLo + 6}" y2="${yLo + 6}" stroke="var(--ln)" stroke-width=".5"/>`;
    let d = "", dz = "", prevY = null;
    for (let i = 0; i < n; i++) {
      const v = fr[i][key];
      const xa = i === 0 ? X0 : xs(i), xb = i === n - 1 ? X1 : xs(i + 1);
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
    if (d) out += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2"/>`;
    if (dz) out += `<path d="${dz}" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/>`;
    if (key === "sclk" && dots) {
      fr.forEach((f, i) => {
        if (f.sample) out += `<circle cx="${xs(i).toFixed(1)}" cy="${yMid}" r="3.5" fill="var(--hl)"/>`;
      });
    }
  });
  return out + "</svg>";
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
function blockStatic() {
  let s = `<defs><rect id="c" y="108" width="14" height="24" rx="3"/>`;
  WIRES.forEach(([, k, , d]) => (s += `<path id="L${k}" d="${d}" fill="none"/>`));
  WIRES.forEach(([, k, , , y]) => (s += `<rect id="B${k}" x="165" y="${y - 9}" width="60" height="18" rx="9"/>`));
  s += `</defs>`;
  s += `<text x="195" y="30" text-anchor="middle" class="bmu" font-size="10">8クロックでリングを1周 → 中身が入れ替わる</text>`;
  BOX.forEach((b) => {
    s += `<rect x="${b.x}" y="45" width="140" height="100" rx="8" class="bx ${b.c}"/>`;
    s += `<text x="${b.x + 10}" y="64" class="bnm">${b.nm}</text>`;
    s += `<text x="${b.x + 10}" y="142" font-size="8" class="bmu">LSB</text>`;
    s += `<text x="${b.x + 130}" y="142" font-size="8" class="bmu" text-anchor="end">MSB→出口</text>`;
    s += `<rect x="${cellX(b.x, 0)}" y="108" width="14" height="24" rx="3" class="ex"/>`; // 出口のセルを強調
  });
  return s;
}
function blockFrame(f) {
  let s = "";
  BOX.forEach((b) => {
    const reg = f[b.key];
    s += `<text x="${b.x + 130}" y="64" class="hx">${hex(reg)}</text>`;
    const groups = {}; reg.forEach((cell, i) => (groups[cell.o + cell.v] ??= []).push(cellX(b.x, i)));
    for (const [cls, xs] of Object.entries(groups)) s += `<g class="${cls}">${xs.map((x) => `<use href="#c" x="${x}"/>`).join("")}</g>`;
    const xs = reg.map((_, i) => cellX(b.x, i) + 7);
    s += `<text x="${xs.join(" ")}" y="124" class="bv">${reg.map((c) => c.v).join("")}</text>`;
  });
  WIRES.forEach(([nm, k, c]) => {
    const v = f[k], st = v === null ? "z" : v;
    s += `<use href="#L${k}" class="${c} w${st}"/>`;
    s += `<use href="#B${k}" class="bg ${v ? c : "o"}"/>`;
    s += `<text x="195" y="${WIRES.find((w) => w[1] === k)[4] + 4}" class="bt${v ? " " + c : ""}">${nm} ${v === null ? "Z" : v}</text>`;
  });
  return s;
}

/* ---------- メイン：Mode 0 のステップ実行 ---------- */
function mainEmbed() {
  const fr = trace(0), n = fr.length, W = (X1 - X0) / n;
  const reveal = (i) => (i === n - 1 ? VW : X0 + W * i + W * 0.5) / VW * 100;
  const STEP = 0.9, CYCLE = (STEP * n).toFixed(1);

  let radios = "", frames = "", blocks = "", covers = "", navs = "", dots = "", vis = [];
  for (let i = 0; i < n; i++) {
    const f = fr[i];
    radios += `<input type="radio" name="st" id="s${i}"${i === 0 ? " checked" : ""}>`;
    vis.push(`#s${i}:checked~.w .k${i}`);
    frames += `<div class="f k k${i}" style="--i:${i}"><div class="hd"><span class="no">${i + 1}/${n}</span><b>${f.title}</b></div><p class="msg">${f.text}</p></div>`;
    blocks += `<g class="g k k${i}" style="--i:${i}">${blockFrame(f)}</g>`;
    covers += `<div class="cv k k${i}" style="--i:${i};left:${reveal(i).toFixed(2)}%"></div>`;
    const prev = i > 0 ? `<label class="bn" for="s${i - 1}">◀ 戻る</label>` : `<span class="bn off">◀ 戻る</span>`;
    const next = i < n - 1 ? `<label class="bn pr" for="s${i + 1}">進む ▶</label>` : `<span class="bn off">進む ▶</span>`;
    navs += `<div class="nv k k${i}">${prev}${next}</div>`;
    dots += `<label for="s${i}" title="${i + 1}"></label>`;
  }
  const dotOn = fr.map((_, i) => `#s${i}:checked~.w .dt label:nth-child(${i + 1})`).join(",");

  const css = CSS_VARS + `
input{position:absolute;opacity:0;pointer-events:none}
.st{display:grid}.st>*{grid-area:1/1}
.k{visibility:hidden}
${vis.join(",")}{visibility:visible}
#pl:checked~.w .f,#pl:checked~.w .g,#pl:checked~.w .cv{animation:fr ${CYCLE}s step-end infinite;animation-delay:calc((var(--i) - ${n}) * ${STEP}s)}
@keyframes fr{0%{visibility:visible}${(100 / n).toFixed(3)}%,100%{visibility:hidden}}
#pl:checked~.w .nv,#pl:checked~.w .dt{visibility:hidden!important}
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
.md{display:grid;grid-template-columns:minmax(0,390px) 1fr;gap:10px;align-items:start}
.bk{background:var(--card);border:1px solid var(--ln);border-radius:8px;display:block;width:100%;height:auto}
.bk text{font-family:ui-monospace,Consolas,monospace;fill:var(--tx)}
.bk .bmu{fill:var(--mu)}.bk .hx{fill:var(--mu);font-size:10px;text-anchor:end}
.bk .bnm{font:600 12px system-ui,"Hiragino Sans","Noto Sans JP",sans-serif}
.bx{fill:var(--bg);stroke-width:1.5}.bx.m{stroke:var(--m)}.bx.s{stroke:var(--s)}
.ex{fill:none;stroke:var(--tx);stroke-width:1.2}
.m0,.m1{fill:var(--m)}.s0,.s1{fill:var(--s)}.m0,.s0{opacity:.22}.m1,.s1{opacity:.67}
.bk .bv{font-size:11px;font-weight:700;text-anchor:middle}
.x{stroke:var(--x)}.c{stroke:var(--c)}.m{stroke:var(--m)}.s{stroke:var(--s)}
.w1{stroke-width:3.2}.w0{stroke-width:1.6;opacity:.45}.wz{stroke:var(--mu);stroke-width:1.5;stroke-dasharray:4 4;opacity:.6}
.bg{fill:var(--card)}.bg.o{stroke:var(--ln)}
.bk .bt{font-size:10px;text-anchor:middle;fill:var(--mu)}
.bk .bt.x{fill:var(--x)}.bk .bt.c{fill:var(--c)}.bk .bt.m{fill:var(--m)}.bk .bt.s{fill:var(--s)}
.f{display:grid;gap:6px;align-content:start}
.hd{display:flex;gap:8px;align-items:baseline;font-size:14px}
.no{font-size:11px;color:var(--mu);font-variant-numeric:tabular-nums}
.msg{margin:0}
.wv{position:relative;background:var(--card);border:1px solid var(--ln);border-radius:8px;padding:2px 4px;overflow:hidden}
.cv{position:absolute;top:0;bottom:0;right:0;background:color-mix(in srgb,var(--card) 82%,transparent);border-left:2px solid var(--hl)}
.lg{font-size:11px;color:var(--mu)}
.lg i{font-style:normal;color:var(--hl)}
@container (max-width:560px){.md{grid-template-columns:1fr}}
`.trim();

  return `<style>${css.replace(/\n+/g, "\n")}</style>
${radios}<input type="checkbox" id="pl">
<div class="w">
<div class="ct"><label class="bn pl" for="pl"></label><div class="st">${navs}</div><label class="bn" for="s0">リセット</label><div class="dt">${dots}</div></div>
<div class="md"><svg class="bk" viewBox="0 16 390 176" role="img" aria-label="マスターとスレーブのシフトレジスタと4本の信号線">${blockStatic()}${blocks}</svg><div class="st">${frames}</div></div>
<div class="wv">${waveSvg(fr)}<div>${covers}</div></div>
<div class="lg">Mode 0／MSBファースト／<i>●</i>＝取り込み（サンプル）のエッジ／青＝マスターが送ったビット、橙＝スレーブが送ったビット</div>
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
<div class="lg"><i>●</i>＝取り込み（サンプル）のエッジ。送っている値はどのモードでもマスター0x9F、スレーブ0xA5</div>
</div>`;
}

/* ---------- 記事に書き込む（確認用HTMLも demos/preview に出る） ---------- */
writeEmbeds(ARTICLE, { main: mainEmbed(), modes: modesEmbed() });
