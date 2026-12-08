// Zennの ```html-embed 用の共通部品（JavaScriptなし・CSSのみで動く）。
// I2C・UARTの生成スクリプトから使う。SPIは build-spi-embed.mjs が単独で持っている。
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, basename } from "node:path";

export const MAX_BYTES = 50 * 1024;
export const MAX_BODY_CHARS = 80000;

/* ---------- 色（ライト／ダーク）と土台 ---------- */
export const CSS_BASE = `
:root{--bg:#f7f8fa;--card:#fff;--tx:#1f2937;--mu:#6b7280;--ln:#d1d5db;--m:#2563eb;--s:#ea580c;--c:#b45309;--x:#db2777;--hl:#16a34a;--er:#dc2626}
@media (prefers-color-scheme:dark){:root{--bg:#161b26;--card:#1f2633;--tx:#e5e7eb;--mu:#9ca3af;--ln:#3a4456;--m:#60a5fa;--s:#fb923c;--c:#facc15;--x:#f472b6;--hl:#4ade80;--er:#f87171}}
*{box-sizing:border-box}
.w{container-type:inline-size;font:13px/1.5 system-ui,-apple-system,"Segoe UI","Hiragino Sans","Noto Sans JP",sans-serif;color:var(--tx);background:var(--bg);border-radius:10px;padding:10px;display:grid;gap:8px}
input{position:absolute;opacity:0;pointer-events:none}
.lg{font-size:11px;color:var(--mu)}.lg i{font-style:normal;color:var(--hl)}
.wv{position:relative;background:var(--card);border:1px solid var(--ln);border-radius:8px;padding:2px 4px;overflow:hidden}
svg text{font-family:ui-monospace,Consolas,monospace;fill:var(--tx)}
svg .mu{fill:var(--mu)}
svg .nm{font:600 12px system-ui,"Hiragino Sans","Noto Sans JP",sans-serif;fill:var(--tx)}
svg .jp{font-family:system-ui,"Hiragino Sans","Noto Sans JP",sans-serif}
`;

/* ---------- 波形：時刻tをx座標に ---------- */
export const VW = 700, X0 = 58, X1 = 694;
export const tx = (t, tmax) => X0 + ((X1 - X0) * t) / tmax;
const r1 = (v) => Math.round(v * 10) / 10;

/** 段差のある信号を1本の折れ線で描く。pts: [[t, v], ...]（v=1/0/null、tの昇順）。区間ごとに色を変えたいときは segs を使う */
export function stepPath(pts, tmax, yHi, yLo) {
  const yMid = (yHi + yLo) / 2;
  let d = "", prev = undefined;
  pts.forEach(([t, v], i) => {
    const x = r1(tx(t, tmax));
    const y = v === null ? yMid : v ? yHi : yLo;
    if (i === 0) d += `M${x} ${y}`;
    else {
      d += `H${x}`;
      if (y !== prev) d += `V${y}`;
    }
    prev = y;
  });
  return d + `H${X1}`;
}

/** 区間ごとに色（クラス）を変えて描く。segs: [{t0, t1, v, cls}]。直前の区間とレベルが違えば縦線も描く */
export function segPaths(segs, tmax, yHi, yLo) {
  let out = "", prevY = null;
  segs.forEach((s) => {
    const y = s.v ? yHi : yLo;
    const xa = r1(tx(s.t0, tmax)), xb = r1(tx(s.t1, tmax));
    const d = (prevY !== null && prevY !== y ? `M${xa} ${prevY}V${y}` : `M${xa} ${y}`) + `H${xb}`;
    out += `<path d="${d}" class="${s.cls}"/>`;
    prevY = y;
  });
  return out;
}

/* ---------- ステップ実行の本体 ---------- */
/**
 * frames: [{title, text, reveal(0..1: 波形をどこまで見せるか)}]
 * blockStatic: 図の動かない部分（SVG文字列）
 * blockFrame(f, i): フレームごとに変わる部分（SVG文字列）
 */
export function stepper({ frames, viewBox, aria, blockStatic, blockFrame, wave, legend, css = "", stepSec = 0.9, blockMax = 390 }) {
  const n = frames.length, CYCLE = (stepSec * n).toFixed(1);
  let radios = "", texts = "", blocks = "", covers = "", navs = "", dots = "", vis = [];
  frames.forEach((f, i) => {
    radios += `<input type="radio" name="st" id="s${i}"${i === 0 ? " checked" : ""}>`;
    vis.push(`#s${i}:checked~.w .k${i}`);
    texts += `<div class="f k k${i}" style="--i:${i}"><div class="hd"><span class="no">${i + 1}/${n}</span><b>${f.title}</b></div><p class="msg">${f.text}</p></div>`;
    blocks += `<g class="g k k${i}" style="--i:${i}">${blockFrame(f, i)}</g>`;
    const left = i === n - 1 ? 100 : (tx(f.reveal, 1) / VW) * 100;
    covers += `<div class="cv k k${i}" style="--i:${i};left:${left.toFixed(2)}%"></div>`;
    const prev = i > 0 ? `<label class="bn" for="s${i - 1}">◀ 戻る</label>` : `<span class="bn off">◀ 戻る</span>`;
    const next = i < n - 1 ? `<label class="bn pr" for="s${i + 1}">進む ▶</label>` : `<span class="bn off">進む ▶</span>`;
    navs += `<div class="nv k k${i}">${prev}${next}</div>`;
    dots += `<label for="s${i}" title="${i + 1}"></label>`;
  });
  const dotOn = frames.map((_, i) => `#s${i}:checked~.w .dt label:nth-child(${i + 1})`).join(",");

  const style = (CSS_BASE + `
.st{display:grid}.st>*{grid-area:1/1}
.k{visibility:hidden}
${vis.join(",")}{visibility:visible}
#pl:checked~.w .f,#pl:checked~.w .g,#pl:checked~.w .cv{animation:fr ${CYCLE}s step-end infinite;animation-delay:calc((var(--i) - ${n}) * ${stepSec}s)}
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
.md{display:grid;grid-template-columns:minmax(0,${blockMax}px) 1fr;gap:10px;align-items:start}
.bk{background:var(--card);border:1px solid var(--ln);border-radius:8px;display:block;width:100%;height:auto}
.f{display:grid;gap:6px;align-content:start}
.hd{display:flex;gap:8px;align-items:baseline;font-size:14px}
.no{font-size:11px;color:var(--mu);font-variant-numeric:tabular-nums}
.msg{margin:0}
.cv{position:absolute;top:0;bottom:0;right:0;background:color-mix(in srgb,var(--card) 82%,transparent);border-left:2px solid var(--hl)}
@container (max-width:560px){.md{grid-template-columns:1fr}}
` + css).trim().replace(/\n+/g, "\n");

  return `<style>${style}</style>
${radios}<input type="checkbox" id="pl">
<div class="w">
<div class="ct"><label class="bn pl" for="pl"></label><div class="st">${navs}</div><label class="bn" for="s0">リセット</label><div class="dt">${dots}</div></div>
<div class="md"><svg class="bk" viewBox="${viewBox}" role="img" aria-label="${aria}">${blockStatic}${blocks}</svg><div class="st">${texts}</div></div>
<div class="wv">${wave}<div>${covers}</div></div>
<div class="lg">${legend}</div>
</div>`;
}

/** タブで切り替える静的な埋め込み。tabs: [{label, sub, body}] */
export function tabs({ items, legend = "", css = "" }) {
  let radios = "", heads = "", panes = "", on = [], headOn = [];
  items.forEach((t, i) => {
    radios += `<input type="radio" name="tb" id="t${i}"${i === 0 ? " checked" : ""}>`;
    heads += `<label for="t${i}">${t.label}${t.sub ? `<small>${t.sub}</small>` : ""}</label>`;
    panes += `<div class="p p${i}">${t.body}</div>`;
    on.push(`#t${i}:checked~.w .p${i}`);
    headOn.push(`#t${i}:checked~.w .tb label:nth-child(${i + 1})`);
  });
  const style = (CSS_BASE + `
.tb{display:flex;flex-wrap:wrap;gap:6px}
.tb label{padding:4px 10px;border:1px solid var(--ln);border-radius:6px;background:var(--card);font-weight:700;cursor:pointer;display:grid;line-height:1.25;text-align:center}
.tb small{font-weight:400;font-size:10px;color:var(--mu)}
${headOn.join(",")}{background:var(--m);border-color:var(--m);color:#fff}
${headOn.map((s) => s + " small").join(",")}{color:#fff}
.p{display:none}
${on.join(",")}{display:block}
.p p{margin:0 0 6px}
` + css).trim().replace(/\n+/g, "\n");
  return `<style>${style}</style>
${radios}
<div class="w">
<div class="tb">${heads}</div>
${panes}
${legend ? `<div class="lg">${legend}</div>` : ""}
</div>`;
}

/* ---------- 確認用HTML（Zennなしでブラウザで見る） ---------- */
// demos/preview/<記事のファイル名>.html に書き出す。
// 埋め込みどうしはIDやCSSが同じなので、Zennと同じく1つずつ iframe に入れる。
// 幅はPC（700px）とスマホ（340px）、色はライトとダークを並べる。高さはZennと同じ500pxまで（超えた分は中でスクロール）。
const PREVIEW_DIR = join(dirname(fileURLToPath(import.meta.url)), "preview");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
export function writePreview(articlePath, blocks) {
  const name = basename(articlePath, ".md");
  const doc = (html) => `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><style>body{margin:0}</style></head><body>${html}</body></html>`;
  const frame = (html, w, scheme) =>
    `<figure><figcaption>${w}px・${scheme === "light" ? "ライト" : "ダーク"}</figcaption><iframe style="width:${w}px;color-scheme:${scheme}" srcdoc="${esc(doc(html))}"></iframe></figure>`;
  let body = "";
  for (const [key, html] of Object.entries(blocks)) {
    const kb = Buffer.byteLength(html, "utf8") / 1024;
    body += `<section><h2>${key} <small class="${kb > 50 ? "ng" : ""}">${kb.toFixed(1)} KB / 50 KB</small></h2><div class="row">`;
    body += frame(html, 700, "light") + frame(html, 700, "dark") + frame(html, 340, "light") + frame(html, 340, "dark");
    body += `</div></section>`;
  }
  const page = `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><title>${name} の埋め込み確認</title>
<style>
body{font:14px/1.6 system-ui,sans-serif;margin:16px;background:#e5e7eb;color:#111}
h1{font-size:18px}h2{font-size:16px;margin:24px 0 8px}small{color:#555;font-weight:400}small.ng{color:#dc2626;font-weight:700}
.row{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start}
figure{margin:0}figcaption{font-size:12px;color:#555}
iframe{height:500px;border:1px dashed #9ca3af;background:#fff;display:block}
iframe[style*="dark"]{background:#0d1117}
</style></head><body>
<h1>${name}</h1>
<p>生成：${new Date().toLocaleString("ja-JP")}。記事の <code>html-embed</code> と同じ中身を、Zennと同じく1つずつ iframe に入れて表示している（高さ500pxまで）。</p>
${body}
</body></html>`;
  mkdirSync(PREVIEW_DIR, { recursive: true });
  const out = join(PREVIEW_DIR, `${name}.html`);
  writeFileSync(out, page);
  console.log(`preview: ${out}`);
}

/* ---------- 記事に書き込む ---------- */
// 記事内の <!-- embed:NAME:start --> 〜 <!-- embed:NAME:end --> の間を置き換える。確認用HTMLも毎回書き出す
// Zennは、書いたHTMLに加えて、サニタイズ後（cheerioで書き直した後）のHTMLでも50KBを判定する。
// 書き直すと <use .../> が <use ...></use> になるなどで数KB増えるので、Zennと同じ変換（zenn-markdown-html）で確かめる。
async function zennEmbedBytes(html) {
  const { default: markdownToHtml } = await import("zenn-markdown-html");
  const out = await markdownToHtml("```html-embed\n" + html + "\n```", { embedOrigin: "https://embed.zenn.studio", htmlEmbed: true });
  const err = out.match(/HTMLの埋め込み[^<]*/);
  if (err) return { err: err[0] };
  const m = out.match(/data-content="([^"]*)"/);
  return { bytes: m ? Buffer.byteLength(decodeURIComponent(m[1]), "utf8") : NaN };
}

export async function writeEmbeds(articlePath, blocks) {
  writePreview(articlePath, blocks);
  let md = readFileSync(articlePath, "utf8");
  for (const [name, html] of Object.entries(blocks)) {
    const bytes = Buffer.byteLength(html, "utf8");
    if (bytes > MAX_BYTES) throw new Error(`${name}: ${bytes} bytes (> 50KB)`);
    const z = await zennEmbedBytes(html);
    if (z.err) throw new Error(`${name}: Zennで表示されない（${z.err}）`);
    if (!(z.bytes <= MAX_BYTES)) throw new Error(`${name}: Zennの変換後 ${z.bytes} bytes (> 50KB)`);
    const re = new RegExp(`(<!-- embed:${name}:start -->)[\\s\\S]*?(<!-- embed:${name}:end -->)`);
    if (!re.test(md)) throw new Error(`marker for ${name} not found`);
    md = md.replace(re, `$1\n\n\`\`\`html-embed\n${html}\n\`\`\`\n\n$2`);
    console.log(`${name}: ${(bytes / 1024).toFixed(1)} KB（Zennの変換後 ${(z.bytes / 1024).toFixed(1)} KB）`);
  }
  // Zennの本文（frontmatterより後）は80,000文字まで。超えるとデプロイで保存に失敗する
  const body = md.replace(/^---[\s\S]*?\r?\n---\r?\n/, "");
  console.log(`${basename(articlePath)}: 本文 ${body.length} / ${MAX_BODY_CHARS} 文字`);
  if (body.length > MAX_BODY_CHARS) throw new Error(`${basename(articlePath)}: 本文が ${body.length} 文字（> ${MAX_BODY_CHARS}）`);
  writeFileSync(articlePath, md);
}
