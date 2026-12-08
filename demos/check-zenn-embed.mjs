// Zennと同じ変換（zenn-markdown-html）で記事を描画し、html-embed がサイズ超過などで弾かれていないか確かめる。
// 使い方: node demos/check-zenn-embed.mjs articles/xxx.md [...]
import { readFileSync } from "node:fs";
import markdownToHtml from "zenn-markdown-html";
let ng = 0;
for (const f of process.argv.slice(2)) {
  const md = readFileSync(f, "utf8").replace(/^---[\s\S]*?\r?\n---\r?\n/, "");
  const html = await markdownToHtml(md, { embedOrigin: "https://embed.zenn.studio", htmlEmbed: true });
  const want = (md.match(/^```html-embed/gm) || []).length;
  const got = (html.match(/zenn-embedded-html/g) || []).length / 1; // iframe 1つにつき1回
  const errs = html.match(/HTMLの埋め込み[^<]*/g) || [];
  const sizes = [...html.matchAll(/data-content="([^"]*)"/g)].map((m) => (Buffer.byteLength(decodeURIComponent(m[1])) / 1024).toFixed(1) + "KB");
  console.log(`${f}: html-embed ${want}個 / iframe ${got}個 [${sizes.join(", ")}]${errs.length ? " NG: " + errs.join(" / ") : ""}`);
  if (errs.length || got < want) ng++;
}
process.exit(ng ? 1 : 0);
