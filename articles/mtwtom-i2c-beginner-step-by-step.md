---
title: "【図解】I2C入門①：書き込みの仕組みを動くタイミングチャートで理解する"
emoji: "🚌"
type: "tech" # tech: 技術記事 / idea: アイデア
topics: ["i2c", "組み込み", "マイコン", "シリアル通信", "初心者"]
published: true
---

:::message
この記事は、**車載・組み込みで使われる通信を、初心者向けに1ステップずつ理解する**シリーズの「チップ間通信編」の1本。
「まずはイメージをつかむこと」を優先しているので、電気的な条件や例外的な動きなど、細かい仕様は省いたり単純化したりしている。
実際に回路やプログラムを作るときは、使う部品のデータシートや規格書もあわせて確認してほしい。

シリーズ全体の地図は「[【図解】車載・組み込み通信入門](https://zenn.dev/mtwtom/articles/mtwtom-embedded-communication-overview)」にまとめている。
:::

## はじめに

I2Cは、温度センサーや加速度センサー、小さなOLEDディスプレイなど、マイコンの周りの部品をつなぐのによく使われる通信方式。
線は2本だけで、何台もの部品を同じ線にぶら下げられる。とても便利だが、データシートのタイミングチャートには「スタートコンディション」「ACK」など独特の言葉が並び、最初はとっつきにくい。

そこで、1ステップずつ進められるI2C通信のアニメーションを作ってみた。この記事では、それを触りながらI2Cの1バイト書き込みを**6つのステップ**に分けて追いかける。

読み出しとセンサーのレジスタの読み方は、後編の「[【図解】I2C入門②：読み出しとレジスタ読み出しを動くタイミングチャートで理解する](https://zenn.dev/mtwtom/articles/mtwtom-i2c-read-beginner-step-by-step)」で扱う。

### こんな人向け

- マイコンでI2Cのセンサーを使ってみたいが、仕組みはよくわかっていない
- 「プルアップ抵抗が必要」と言われたが、なぜ必要なのかわからない
- 「スタートコンディション」「ACK」「7ビットアドレス」という言葉を見たことはあるが、説明できない

前提知識は「デジタル信号にはHigh（1）とLow（0）がある」くらいでOK。

### この記事を読み終えるとわかること

1. I2Cの2本の線と、プルアップ抵抗の役割
2. 通信の始まりと終わりを、2本の線でどう合図するか
3. 何台もいるスレーブの中から、どうやって1台を選ぶか
4. ACK（返事）のしくみと、うまく通信できないときの調べ方

## デモの使い方

<!-- embed:main:start -->

```html-embed
<style>:root{--bg:#f7f8fa;--card:#fff;--tx:#1f2937;--mu:#6b7280;--ln:#d1d5db;--m:#2563eb;--s:#ea580c;--c:#b45309;--x:#db2777;--hl:#16a34a;--er:#dc2626}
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
.st{display:grid}.st>*{grid-area:1/1}
.k{visibility:hidden}
#s0:checked~.w .k0,#s1:checked~.w .k1,#s2:checked~.w .k2,#s3:checked~.w .k3,#s4:checked~.w .k4,#s5:checked~.w .k5,#s6:checked~.w .k6,#s7:checked~.w .k7,#s8:checked~.w .k8,#s9:checked~.w .k9,#s10:checked~.w .k10,#s11:checked~.w .k11,#s12:checked~.w .k12,#s13:checked~.w .k13,#s14:checked~.w .k14,#s15:checked~.w .k15,#s16:checked~.w .k16,#s17:checked~.w .k17,#s18:checked~.w .k18,#s19:checked~.w .k19,#s20:checked~.w .k20,#s21:checked~.w .k21{visibility:visible}
#pl:checked~.w .f,#pl:checked~.w .g,#pl:checked~.w .cv{animation:fr 19.8s step-end infinite;animation-delay:calc((var(--i) - 22) * 0.9s)}
@keyframes fr{0%{visibility:visible}4.545%,100%{visibility:hidden}}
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
#s0:checked~.w .dt label:nth-child(1),#s1:checked~.w .dt label:nth-child(2),#s2:checked~.w .dt label:nth-child(3),#s3:checked~.w .dt label:nth-child(4),#s4:checked~.w .dt label:nth-child(5),#s5:checked~.w .dt label:nth-child(6),#s6:checked~.w .dt label:nth-child(7),#s7:checked~.w .dt label:nth-child(8),#s8:checked~.w .dt label:nth-child(9),#s9:checked~.w .dt label:nth-child(10),#s10:checked~.w .dt label:nth-child(11),#s11:checked~.w .dt label:nth-child(12),#s12:checked~.w .dt label:nth-child(13),#s13:checked~.w .dt label:nth-child(14),#s14:checked~.w .dt label:nth-child(15),#s15:checked~.w .dt label:nth-child(16),#s16:checked~.w .dt label:nth-child(17),#s17:checked~.w .dt label:nth-child(18),#s18:checked~.w .dt label:nth-child(19),#s19:checked~.w .dt label:nth-child(20),#s20:checked~.w .dt label:nth-child(21),#s21:checked~.w .dt label:nth-child(22){background:var(--m)}
.md{display:grid;grid-template-columns:minmax(0,390px) 1fr;gap:10px;align-items:start}
.bk{background:var(--card);border:1px solid var(--ln);border-radius:8px;display:block;width:100%;height:auto}
.f{display:grid;gap:6px;align-content:start}
.hd{display:flex;gap:8px;align-items:baseline;font-size:14px}
.no{font-size:11px;color:var(--mu);font-variant-numeric:tabular-nums}
.msg{margin:0}
.cv{position:absolute;top:0;bottom:0;right:0;background:color-mix(in srgb,var(--card) 82%,transparent);border-left:2px solid var(--hl)}
@container (max-width:560px){.md{grid-template-columns:1fr}}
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
.sw path{fill:none;stroke-width:2}.sw .m{stroke:var(--m)}.sw .s{stroke:var(--s)}.sw .rl{stroke:var(--mu);stroke-dasharray:4 3}</style>
<input type="radio" name="st" id="s0" checked><input type="radio" name="st" id="s1"><input type="radio" name="st" id="s2"><input type="radio" name="st" id="s3"><input type="radio" name="st" id="s4"><input type="radio" name="st" id="s5"><input type="radio" name="st" id="s6"><input type="radio" name="st" id="s7"><input type="radio" name="st" id="s8"><input type="radio" name="st" id="s9"><input type="radio" name="st" id="s10"><input type="radio" name="st" id="s11"><input type="radio" name="st" id="s12"><input type="radio" name="st" id="s13"><input type="radio" name="st" id="s14"><input type="radio" name="st" id="s15"><input type="radio" name="st" id="s16"><input type="radio" name="st" id="s17"><input type="radio" name="st" id="s18"><input type="radio" name="st" id="s19"><input type="radio" name="st" id="s20"><input type="radio" name="st" id="s21"><input type="checkbox" id="pl">
<div class="w">
<div class="ct"><label class="bn pl" for="pl"></label><div class="st"><div class="nv k k0"><span class="bn off">◀ 戻る</span><label class="bn pr" for="s1">進む ▶</label></div><div class="nv k k1"><label class="bn" for="s0">◀ 戻る</label><label class="bn pr" for="s2">進む ▶</label></div><div class="nv k k2"><label class="bn" for="s1">◀ 戻る</label><label class="bn pr" for="s3">進む ▶</label></div><div class="nv k k3"><label class="bn" for="s2">◀ 戻る</label><label class="bn pr" for="s4">進む ▶</label></div><div class="nv k k4"><label class="bn" for="s3">◀ 戻る</label><label class="bn pr" for="s5">進む ▶</label></div><div class="nv k k5"><label class="bn" for="s4">◀ 戻る</label><label class="bn pr" for="s6">進む ▶</label></div><div class="nv k k6"><label class="bn" for="s5">◀ 戻る</label><label class="bn pr" for="s7">進む ▶</label></div><div class="nv k k7"><label class="bn" for="s6">◀ 戻る</label><label class="bn pr" for="s8">進む ▶</label></div><div class="nv k k8"><label class="bn" for="s7">◀ 戻る</label><label class="bn pr" for="s9">進む ▶</label></div><div class="nv k k9"><label class="bn" for="s8">◀ 戻る</label><label class="bn pr" for="s10">進む ▶</label></div><div class="nv k k10"><label class="bn" for="s9">◀ 戻る</label><label class="bn pr" for="s11">進む ▶</label></div><div class="nv k k11"><label class="bn" for="s10">◀ 戻る</label><label class="bn pr" for="s12">進む ▶</label></div><div class="nv k k12"><label class="bn" for="s11">◀ 戻る</label><label class="bn pr" for="s13">進む ▶</label></div><div class="nv k k13"><label class="bn" for="s12">◀ 戻る</label><label class="bn pr" for="s14">進む ▶</label></div><div class="nv k k14"><label class="bn" for="s13">◀ 戻る</label><label class="bn pr" for="s15">進む ▶</label></div><div class="nv k k15"><label class="bn" for="s14">◀ 戻る</label><label class="bn pr" for="s16">進む ▶</label></div><div class="nv k k16"><label class="bn" for="s15">◀ 戻る</label><label class="bn pr" for="s17">進む ▶</label></div><div class="nv k k17"><label class="bn" for="s16">◀ 戻る</label><label class="bn pr" for="s18">進む ▶</label></div><div class="nv k k18"><label class="bn" for="s17">◀ 戻る</label><label class="bn pr" for="s19">進む ▶</label></div><div class="nv k k19"><label class="bn" for="s18">◀ 戻る</label><label class="bn pr" for="s20">進む ▶</label></div><div class="nv k k20"><label class="bn" for="s19">◀ 戻る</label><label class="bn pr" for="s21">進む ▶</label></div><div class="nv k k21"><label class="bn" for="s20">◀ 戻る</label><span class="bn off">進む ▶</span></div></div><label class="bn" for="s0">リセット</label><div class="dt"><label for="s0" title="1"></label><label for="s1" title="2"></label><label for="s2" title="3"></label><label for="s3" title="4"></label><label for="s4" title="5"></label><label for="s5" title="6"></label><label for="s6" title="7"></label><label for="s7" title="8"></label><label for="s8" title="9"></label><label for="s9" title="10"></label><label for="s10" title="11"></label><label for="s11" title="12"></label><label for="s12" title="13"></label><label for="s13" title="14"></label><label for="s14" title="15"></label><label for="s15" title="16"></label><label for="s16" title="17"></label><label for="s17" title="18"></label><label for="s18" title="19"></label><label for="s19" title="20"></label><label for="s20" title="21"></label><label for="s21" title="22"></label></div></div>
<div class="md"><svg class="bk" viewBox="0 0 390 182" role="img" aria-label="I2Cのマスターとスレーブ、プルアップ抵抗とSCL・SDAのバス"><defs><rect id="c" y="128" width="13" height="20" rx="3"/><g id="bm1"><rect x="21" y="127" width="120" height="22" class="cbg"/><g class="m1"><use href="#c" x="22"/><use href="#c" x="67"/></g><g class="m0"><use href="#c" x="37"/><use href="#c" x="52"/><use href="#c" x="82"/><use href="#c" x="97"/><use href="#c" x="112"/><use href="#c" x="127"/></g><text x="28.5 43.5 58.5 73.5 88.5 103.5 118.5 133.5" y="142" class="cv">10010000</text></g><g id="bs1"><rect x="241" y="127" width="120" height="22" class="cbg"/><g class="m1"><use href="#c" x="242"/><use href="#c" x="287"/></g><g class="m0"><use href="#c" x="257"/><use href="#c" x="272"/><use href="#c" x="302"/><use href="#c" x="317"/><use href="#c" x="332"/><use href="#c" x="347"/></g><text x="248.5 263.5 278.5 293.5 308.5 323.5 338.5 353.5" y="142" class="cv">10010000</text></g><g id="bm3"><rect x="21" y="127" width="120" height="22" class="cbg"/><g class="m1"><use href="#c" x="22"/><use href="#c" x="52"/><use href="#c" x="97"/><use href="#c" x="127"/></g><g class="m0"><use href="#c" x="37"/><use href="#c" x="67"/><use href="#c" x="82"/><use href="#c" x="112"/></g><text x="28.5 43.5 58.5 73.5 88.5 103.5 118.5 133.5" y="142" class="cv">10100101</text></g><g id="bs3"><rect x="241" y="127" width="120" height="22" class="cbg"/><g class="m1"><use href="#c" x="242"/><use href="#c" x="272"/><use href="#c" x="317"/><use href="#c" x="347"/></g><g class="m0"><use href="#c" x="257"/><use href="#c" x="287"/><use href="#c" x="302"/><use href="#c" x="332"/></g><text x="248.5 263.5 278.5 293.5 308.5 323.5 338.5 353.5" y="142" class="cv">10100101</text></g><clipPath id="mr1"><rect x="10" y="0" width="26" height="200"/></clipPath><clipPath id="mr2"><rect x="10" y="0" width="41" height="200"/></clipPath><clipPath id="mr3"><rect x="10" y="0" width="56" height="200"/></clipPath><clipPath id="mr4"><rect x="10" y="0" width="71" height="200"/></clipPath><clipPath id="mr5"><rect x="10" y="0" width="86" height="200"/></clipPath><clipPath id="mr6"><rect x="10" y="0" width="101" height="200"/></clipPath><clipPath id="mr7"><rect x="10" y="0" width="116" height="200"/></clipPath><clipPath id="mr8"><rect x="10" y="0" width="131" height="200"/></clipPath><clipPath id="sr1"><rect x="230" y="0" width="26" height="200"/></clipPath><clipPath id="sr2"><rect x="230" y="0" width="41" height="200"/></clipPath><clipPath id="sr3"><rect x="230" y="0" width="56" height="200"/></clipPath><clipPath id="sr4"><rect x="230" y="0" width="71" height="200"/></clipPath><clipPath id="sr5"><rect x="230" y="0" width="86" height="200"/></clipPath><clipPath id="sr6"><rect x="230" y="0" width="101" height="200"/></clipPath><clipPath id="sr7"><rect x="230" y="0" width="116" height="200"/></clipPath><clipPath id="sr8"><rect x="230" y="0" width="131" height="200"/></clipPath><g id="q11r"><path d="M30 58H360" class="scl w1"/><path d="M30 78H360" class="sda rl w1"/></g><g id="t1"><text x="20" y="125" font-size="9" class="mu jp">送る：アドレス 0x48＋W</text><use href="#bm1"/><text x="240" y="125" font-size="9" class="mu jp">受け取ったアドレス</text></g><g id="q10m"><path d="M30 58H360" class="scl w1"/><path d="M30 78H360" class="sda m w0"/><path d="M90 78V100" class="pull m"/><text x="94" y="95" font-size="8" class="lw m">Lowに引く</text></g><g id="q11m"><path d="M30 58H360" class="scl w1"/><path d="M30 78H360" class="sda m w1"/></g><g id="o0"><rect x="20.5" y="126.5" width="16" height="23" rx="4" class="ol"/><rect x="240.5" y="126.5" width="16" height="23" rx="4" class="ol"/></g><g id="dm1"><rect x="21" y="127" width="15" height="22" class="dim"/></g><g id="o1"><rect x="35.5" y="126.5" width="16" height="23" rx="4" class="ol"/><rect x="255.5" y="126.5" width="16" height="23" rx="4" class="ol"/></g><g id="dm2"><rect x="21" y="127" width="30" height="22" class="dim"/></g><g id="o2"><rect x="50.5" y="126.5" width="16" height="23" rx="4" class="ol"/><rect x="270.5" y="126.5" width="16" height="23" rx="4" class="ol"/></g><g id="dm3"><rect x="21" y="127" width="45" height="22" class="dim"/></g><g id="o3"><rect x="65.5" y="126.5" width="16" height="23" rx="4" class="ol"/><rect x="285.5" y="126.5" width="16" height="23" rx="4" class="ol"/></g><g id="dm4"><rect x="21" y="127" width="60" height="22" class="dim"/></g><g id="o4"><rect x="80.5" y="126.5" width="16" height="23" rx="4" class="ol"/><rect x="300.5" y="126.5" width="16" height="23" rx="4" class="ol"/></g><g id="dm5"><rect x="21" y="127" width="75" height="22" class="dim"/></g><g id="o5"><rect x="95.5" y="126.5" width="16" height="23" rx="4" class="ol"/><rect x="315.5" y="126.5" width="16" height="23" rx="4" class="ol"/></g><g id="dm6"><rect x="21" y="127" width="90" height="22" class="dim"/></g><g id="o6"><rect x="110.5" y="126.5" width="16" height="23" rx="4" class="ol"/><rect x="330.5" y="126.5" width="16" height="23" rx="4" class="ol"/></g><g id="dm7"><rect x="21" y="127" width="105" height="22" class="dim"/></g><g id="o7"><rect x="125.5" y="126.5" width="16" height="23" rx="4" class="ol"/><rect x="345.5" y="126.5" width="16" height="23" rx="4" class="ol"/></g><g id="q10s"><path d="M30 58H360" class="scl w1"/><path d="M30 78H360" class="sda s w0"/><path d="M310 78V100" class="pull s"/><text x="314" y="95" font-size="8" class="lw s">Lowに引く</text></g><g id="dm8"><rect x="21" y="127" width="120" height="22" class="dim"/></g><g id="t3"><text x="20" y="125" font-size="9" class="mu jp">送る：データ 0xA5</text><use href="#bm3"/><text x="240" y="125" font-size="9" class="mu jp">受け取ったデータ</text></g></defs><path d="M150 12H240" class="vdd"/><text x="245" y="15" font-size="9" class="mu">VDD</text><path d="M170 12V20M170 40V58" class="vdd"/><rect x="166" y="20" width="8" height="20" rx="1" class="res"/><path d="M220 12V20M220 40V78" class="vdd"/><rect x="216" y="20" width="8" height="20" rx="1" class="res"/><text x="176" y="33" font-size="8" class="mu jp">プルアップ</text><text x="4" y="61" font-size="10" font-weight="700" fill="var(--c)">SCL</text><text x="4" y="81" font-size="10" font-weight="700" fill="var(--hl)">SDA</text><rect x="10" y="100" width="150" height="78" rx="8" class="bx m"/><text x="18" y="115" class="nm">マスター</text><path d="M50 58V100M90 78V100" class="drop"/><g class="u"><use href="#c" x="22"/><use href="#c" x="37"/><use href="#c" x="52"/><use href="#c" x="67"/><use href="#c" x="82"/><use href="#c" x="97"/><use href="#c" x="112"/><use href="#c" x="127"/></g><text x="28.5 43.5 58.5 73.5 88.5 103.5 118.5 133.5" y="142" class="cv mu">????????</text><rect x="230" y="100" width="150" height="78" rx="8" class="bx s"/><text x="238" y="115" class="nm">スレーブ（0x48）</text><path d="M270 58V100M310 78V100" class="drop"/><g class="u"><use href="#c" x="242"/><use href="#c" x="257"/><use href="#c" x="272"/><use href="#c" x="287"/><use href="#c" x="302"/><use href="#c" x="317"/><use href="#c" x="332"/><use href="#c" x="347"/></g><text x="248.5 263.5 278.5 293.5 308.5 323.5 338.5 353.5" y="142" class="cv mu">????????</text><g class="g k k0" style="--i:0"><use href="#q11r"/><use href="#t1"/><text x="240" y="168" class="t">見張り中</text></g><g class="g k k1" style="--i:1"><use href="#q10m"/><use href="#t1"/><text x="20" y="168" class="t ok">スタート！</text><text x="240" y="168" class="t ok">スタート検出</text></g><g class="g k k2" style="--i:2"><use href="#q11m"/><use href="#t1"/><use href="#bs1" clip-path="url(#sr1)"/><use href="#o0"/><text x="240" y="168" class="t">● 1 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k3" style="--i:3"><use href="#q10m"/><use href="#t1"/><use href="#dm1"/><use href="#bs1" clip-path="url(#sr2)"/><use href="#o1"/><text x="240" y="168" class="t">● 0 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k4" style="--i:4"><use href="#q10m"/><use href="#t1"/><use href="#dm2"/><use href="#bs1" clip-path="url(#sr3)"/><use href="#o2"/><text x="240" y="168" class="t">● 0 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k5" style="--i:5"><use href="#q11m"/><use href="#t1"/><use href="#dm3"/><use href="#bs1" clip-path="url(#sr4)"/><use href="#o3"/><text x="240" y="168" class="t">● 1 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k6" style="--i:6"><use href="#q10m"/><use href="#t1"/><use href="#dm4"/><use href="#bs1" clip-path="url(#sr5)"/><use href="#o4"/><text x="240" y="168" class="t">● 0 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k7" style="--i:7"><use href="#q10m"/><use href="#t1"/><use href="#dm5"/><use href="#bs1" clip-path="url(#sr6)"/><use href="#o5"/><text x="240" y="168" class="t">● 0 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k8" style="--i:8"><use href="#q10m"/><use href="#t1"/><use href="#dm6"/><use href="#bs1" clip-path="url(#sr7)"/><use href="#o6"/><text x="240" y="168" class="t">● 0 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k9" style="--i:9"><use href="#q10m"/><use href="#t1"/><use href="#dm7"/><use href="#bs1" clip-path="url(#sr8)"/><use href="#o7"/><text x="240" y="168" class="t">● 0 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k10" style="--i:10"><use href="#q10s"/><use href="#t1"/><use href="#dm8"/><use href="#bs1" clip-path="url(#sr8)"/><text x="20" y="168" class="t ok">ACKを確認</text><text x="240" y="168" class="t ok">自分宛て！ACK</text></g><g class="g k k11" style="--i:11"><use href="#q11m"/><use href="#t3"/><use href="#bs3" clip-path="url(#sr1)"/><use href="#o0"/><text x="240" y="168" class="t">● 1 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k12" style="--i:12"><use href="#q10m"/><use href="#t3"/><use href="#dm1"/><use href="#bs3" clip-path="url(#sr2)"/><use href="#o1"/><text x="240" y="168" class="t">● 0 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k13" style="--i:13"><use href="#q11m"/><use href="#t3"/><use href="#dm2"/><use href="#bs3" clip-path="url(#sr3)"/><use href="#o2"/><text x="240" y="168" class="t">● 1 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k14" style="--i:14"><use href="#q10m"/><use href="#t3"/><use href="#dm3"/><use href="#bs3" clip-path="url(#sr4)"/><use href="#o3"/><text x="240" y="168" class="t">● 0 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k15" style="--i:15"><use href="#q10m"/><use href="#t3"/><use href="#dm4"/><use href="#bs3" clip-path="url(#sr5)"/><use href="#o4"/><text x="240" y="168" class="t">● 0 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k16" style="--i:16"><use href="#q11m"/><use href="#t3"/><use href="#dm5"/><use href="#bs3" clip-path="url(#sr6)"/><use href="#o5"/><text x="240" y="168" class="t">● 1 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k17" style="--i:17"><use href="#q10m"/><use href="#t3"/><use href="#dm6"/><use href="#bs3" clip-path="url(#sr7)"/><use href="#o6"/><text x="240" y="168" class="t">● 0 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k18" style="--i:18"><use href="#q11m"/><use href="#t3"/><use href="#dm7"/><use href="#bs3" clip-path="url(#sr8)"/><use href="#o7"/><text x="240" y="168" class="t">● 1 を読んだ</text><circle cx="310" cy="78" r="4" class="dot"/></g><g class="g k k19" style="--i:19"><use href="#q10s"/><use href="#t3"/><use href="#dm8"/><use href="#bs3" clip-path="url(#sr8)"/><text x="20" y="168" class="t ok">ACKを確認</text><text x="240" y="168" class="t ok">0xA5 受信 → ACK</text></g><g class="g k k20" style="--i:20"><use href="#q11r"/><use href="#t3"/><use href="#dm8"/><use href="#bs3" clip-path="url(#sr8)"/><text x="20" y="168" class="t ok">ストップ</text><text x="240" y="168" class="t ok">ストップ検出</text></g><g class="g k k21" style="--i:21"><use href="#q11r"/><use href="#t3"/><use href="#dm8"/><use href="#bs3" clip-path="url(#sr8)"/></g></svg><div class="st"><div class="f k k0" style="--i:0"><div class="hd"><span class="no">1/22</span><b>待機</b></div><p class="msg">誰も線を引っぱっていないので、SCLもSDAも<b>プルアップ抵抗</b>でHighになっている。I2Cの機器は線を<b>Lowに引くか、手を離すか</b>しかできない。</p></div><div class="f k k1" style="--i:1"><div class="hd"><span class="no">2/22</span><b>スタートコンディション</b></div><p class="msg">マスターが、<b>SCLがHighのまま</b>SDAをLowに下げた。これが「今から話すよ」の合図（スタートコンディション）。続けてSCLもLowに下げて、1ビット目の準備をする。</p></div><div class="f k k2" style="--i:2"><div class="hd"><span class="no">3/22</span><b>アドレス A6</b></div><p class="msg">SCLがLowの間に、マスターがSDAへアドレスのA6（1）を出した。SCLがHighになったところで、つながっている<b>全部のスレーブ</b>がこれを読む。</p></div><div class="f k k3" style="--i:3"><div class="hd"><span class="no">4/22</span><b>アドレス A5</b></div><p class="msg">SCLがLowの間に、マスターがSDAへアドレスのA5（0）を出した。SCLがHighになったところで、つながっている<b>全部のスレーブ</b>がこれを読む。</p></div><div class="f k k4" style="--i:4"><div class="hd"><span class="no">5/22</span><b>アドレス A4</b></div><p class="msg">SCLがLowの間に、マスターがSDAへアドレスのA4（0）を出した。SCLがHighになったところで、つながっている<b>全部のスレーブ</b>がこれを読む。</p></div><div class="f k k5" style="--i:5"><div class="hd"><span class="no">6/22</span><b>アドレス A3</b></div><p class="msg">SCLがLowの間に、マスターがSDAへアドレスのA3（1）を出した。SCLがHighになったところで、つながっている<b>全部のスレーブ</b>がこれを読む。</p></div><div class="f k k6" style="--i:6"><div class="hd"><span class="no">7/22</span><b>アドレス A2</b></div><p class="msg">SCLがLowの間に、マスターがSDAへアドレスのA2（0）を出した。SCLがHighになったところで、つながっている<b>全部のスレーブ</b>がこれを読む。</p></div><div class="f k k7" style="--i:7"><div class="hd"><span class="no">8/22</span><b>アドレス A1</b></div><p class="msg">SCLがLowの間に、マスターがSDAへアドレスのA1（0）を出した。SCLがHighになったところで、つながっている<b>全部のスレーブ</b>がこれを読む。</p></div><div class="f k k8" style="--i:8"><div class="hd"><span class="no">9/22</span><b>アドレス A0</b></div><p class="msg">SCLがLowの間に、マスターがSDAへアドレスのA0（0）を出した。SCLがHighになったところで、つながっている<b>全部のスレーブ</b>がこれを読む。</p></div><div class="f k k9" style="--i:9"><div class="hd"><span class="no">10/22</span><b>R/W ビット</b></div><p class="msg">8ビット目はR/Wビット。0なら「書き込み（マスター→スレーブ）」、1なら「読み出し」。今回は0＝書き込み。</p></div><div class="f k k10" style="--i:10"><div class="hd"><span class="no">11/22</span><b>ACK（アドレス）</b></div><p class="msg">9ビット目はスレーブの番。アドレス0x48が自分だと気づいたスレーブが、SDAをLowに引いて<b>ACK</b>（聞こえたよ）を返した。ここだけ橙＝スレーブが線を動かしている。</p></div><div class="f k k11" style="--i:11"><div class="hd"><span class="no">12/22</span><b>データ D7</b></div><p class="msg">アドレスと同じやり方で、データのD7（1）を送る。SCLがLowの間にSDAを変え、Highの間は変えない。</p></div><div class="f k k12" style="--i:12"><div class="hd"><span class="no">13/22</span><b>データ D6</b></div><p class="msg">アドレスと同じやり方で、データのD6（0）を送る。SCLがLowの間にSDAを変え、Highの間は変えない。</p></div><div class="f k k13" style="--i:13"><div class="hd"><span class="no">14/22</span><b>データ D5</b></div><p class="msg">アドレスと同じやり方で、データのD5（1）を送る。SCLがLowの間にSDAを変え、Highの間は変えない。</p></div><div class="f k k14" style="--i:14"><div class="hd"><span class="no">15/22</span><b>データ D4</b></div><p class="msg">アドレスと同じやり方で、データのD4（0）を送る。SCLがLowの間にSDAを変え、Highの間は変えない。</p></div><div class="f k k15" style="--i:15"><div class="hd"><span class="no">16/22</span><b>データ D3</b></div><p class="msg">アドレスと同じやり方で、データのD3（0）を送る。SCLがLowの間にSDAを変え、Highの間は変えない。</p></div><div class="f k k16" style="--i:16"><div class="hd"><span class="no">17/22</span><b>データ D2</b></div><p class="msg">アドレスと同じやり方で、データのD2（1）を送る。SCLがLowの間にSDAを変え、Highの間は変えない。</p></div><div class="f k k17" style="--i:17"><div class="hd"><span class="no">18/22</span><b>データ D1</b></div><p class="msg">アドレスと同じやり方で、データのD1（0）を送る。SCLがLowの間にSDAを変え、Highの間は変えない。</p></div><div class="f k k18" style="--i:18"><div class="hd"><span class="no">19/22</span><b>データ D0</b></div><p class="msg">アドレスと同じやり方で、データのD0（1）を送る。SCLがLowの間にSDAを変え、Highの間は変えない。</p></div><div class="f k k19" style="--i:19"><div class="hd"><span class="no">20/22</span><b>ACK（データ）</b></div><p class="msg">スレーブが0xA5を受け取り、SDAをLowに引いてACKを返した。1バイトごとに必ずこの「返事」が入る。</p></div><div class="f k k20" style="--i:20"><div class="hd"><span class="no">21/22</span><b>ストップコンディション</b></div><p class="msg">マスターが、SCLをHighにしたあと、<b>SCLがHighのまま</b>SDAをHighに戻した（手を離した）。これが「おしまい」の合図（ストップコンディション）。</p></div><div class="f k k21" style="--i:21"><div class="hd"><span class="no">22/22</span><b>完了</b></div><p class="msg">アドレス0x48のスレーブに、0xA5を1バイト書き込めた。線はまたプルアップでHighに戻っている。</p></div></div></div>
<div class="wv"><svg viewBox="0 0 700 92" width="100%" role="img" aria-label="SCLとSDAのタイミングチャート"><text x="4" y="42" font-size="11" font-weight="700" fill="var(--c)">SCL</text><text x="4" y="76" font-size="11" font-weight="700" fill="var(--hl)">SDA</text><text x="91.3" y="12" font-size="8.5" text-anchor="middle" class="mu">S</text><text x="360.9" y="12" font-size="7" text-anchor="middle" fill="var(--s)">ACK</text><text x="633.4" y="12" font-size="7" text-anchor="middle" fill="var(--s)">ACK</text><text x="678.9" y="12" font-size="8.5" text-anchor="middle" class="mu">P</text><text x="118.6" y="12" font-size="8.5" text-anchor="middle" class="mu">A6</text><text x="148.9" y="12" font-size="8.5" text-anchor="middle" class="mu">A5</text><text x="179.1" y="12" font-size="8.5" text-anchor="middle" class="mu">A4</text><text x="209.4" y="12" font-size="8.5" text-anchor="middle" class="mu">A3</text><text x="239.7" y="12" font-size="8.5" text-anchor="middle" class="mu">A2</text><text x="270.0" y="12" font-size="8.5" text-anchor="middle" class="mu">A1</text><text x="300.3" y="12" font-size="8.5" text-anchor="middle" class="mu">A0</text><text x="330.6" y="12" font-size="8.5" text-anchor="middle" class="mu">W</text><text x="391.1" y="12" font-size="8.5" text-anchor="middle" class="mu">D7</text><text x="421.4" y="12" font-size="8.5" text-anchor="middle" class="mu">D6</text><text x="451.7" y="12" font-size="8.5" text-anchor="middle" class="mu">D5</text><text x="482.0" y="12" font-size="8.5" text-anchor="middle" class="mu">D4</text><text x="512.3" y="12" font-size="8.5" text-anchor="middle" class="mu">D3</text><text x="542.6" y="12" font-size="8.5" text-anchor="middle" class="mu">D2</text><text x="572.9" y="12" font-size="8.5" text-anchor="middle" class="mu">D1</text><text x="603.1" y="12" font-size="8.5" text-anchor="middle" class="mu">D0</text><line x1="376.0" x2="376.0" y1="16" y2="86" stroke="var(--ln)" stroke-dasharray="3 3"/><line x1="648.6" x2="648.6" y1="16" y2="86" stroke="var(--ln)" stroke-dasharray="3 3"/><path d="M58 30H103.4V46H118.6V30H133.7V46H148.9V30H164V46H179.1V30H194.3V46H209.4V30H224.6V46H239.7V30H254.9V46H270V30H285.1V46H300.3V30H315.4V46H330.6V30H345.7V46H360.9V30H376V46H391.1V30H406.3V46H421.4V30H436.6V46H451.7V30H466.9V46H482V30H497.1V46H512.3V30H527.4V46H542.6V30H557.7V46H572.9V30H588V46H603.1V30H618.3V46H633.4V30H648.6V46H663.7V30H694" fill="none" stroke="var(--c)" stroke-width="2"/><g class="sw"><path d="M58 64H88.3" class="rl"/><path d="M88.3 64V80H108" class="m"/><path d="M108 80V64H138.3" class="m"/><path d="M138.3 64V80H168.5" class="m"/><path d="M168.5 80H198.8" class="m"/><path d="M198.8 80V64H229.1" class="m"/><path d="M229.1 64V80H259.4" class="m"/><path d="M259.4 80H289.7" class="m"/><path d="M289.7 80H320" class="m"/><path d="M320 80H350.3" class="m"/><path d="M350.3 80H380.5" class="s"/><path d="M380.5 80V64H410.8" class="m"/><path d="M410.8 64V80H441.1" class="m"/><path d="M441.1 80V64H471.4" class="m"/><path d="M471.4 64V80H501.7" class="m"/><path d="M501.7 80H532" class="m"/><path d="M532 80V64H562.3" class="m"/><path d="M562.3 64V80H592.5" class="m"/><path d="M592.5 80V64H622.8" class="m"/><path d="M622.8 64V80H653.1" class="s"/><path d="M653.1 80H678.9" class="m"/><path d="M678.9 80V64H694" class="rl"/></g><circle cx="126.1" cy="64" r="3" fill="var(--hl)"/><circle cx="156.4" cy="80" r="3" fill="var(--hl)"/><circle cx="186.7" cy="80" r="3" fill="var(--hl)"/><circle cx="217.0" cy="64" r="3" fill="var(--hl)"/><circle cx="247.3" cy="80" r="3" fill="var(--hl)"/><circle cx="277.6" cy="80" r="3" fill="var(--hl)"/><circle cx="307.9" cy="80" r="3" fill="var(--hl)"/><circle cx="338.1" cy="80" r="3" fill="var(--hl)"/><circle cx="368.4" cy="80" r="3" fill="var(--hl)"/><circle cx="398.7" cy="64" r="3" fill="var(--hl)"/><circle cx="429.0" cy="80" r="3" fill="var(--hl)"/><circle cx="459.3" cy="64" r="3" fill="var(--hl)"/><circle cx="489.6" cy="80" r="3" fill="var(--hl)"/><circle cx="519.9" cy="80" r="3" fill="var(--hl)"/><circle cx="550.1" cy="64" r="3" fill="var(--hl)"/><circle cx="580.4" cy="80" r="3" fill="var(--hl)"/><circle cx="610.7" cy="64" r="3" fill="var(--hl)"/><circle cx="641.0" cy="80" r="3" fill="var(--hl)"/><circle cx="88.3" cy="72" r="7" fill="none" stroke="var(--x)" stroke-width="1.5"/><circle cx="678.9" cy="72" r="7" fill="none" stroke="var(--x)" stroke-width="1.5"/></svg><div><div class="cv k k0" style="--i:0;left:11.31%"></div><div class="cv k k1" style="--i:1;left:15.21%"></div><div class="cv k k2" style="--i:2;left:18.45%"></div><div class="cv k k3" style="--i:3;left:22.78%"></div><div class="cv k k4" style="--i:4;left:27.11%"></div><div class="cv k k5" style="--i:5;left:31.43%"></div><div class="cv k k6" style="--i:6;left:35.76%"></div><div class="cv k k7" style="--i:7;left:40.09%"></div><div class="cv k k8" style="--i:8;left:44.41%"></div><div class="cv k k9" style="--i:9;left:48.74%"></div><div class="cv k k10" style="--i:10;left:53.07%"></div><div class="cv k k11" style="--i:11;left:57.39%"></div><div class="cv k k12" style="--i:12;left:61.72%"></div><div class="cv k k13" style="--i:13;left:66.04%"></div><div class="cv k k14" style="--i:14;left:70.37%"></div><div class="cv k k15" style="--i:15;left:74.70%"></div><div class="cv k k16" style="--i:16;left:79.02%"></div><div class="cv k k17" style="--i:17;left:83.35%"></div><div class="cv k k18" style="--i:18;left:87.68%"></div><div class="cv k k19" style="--i:19;left:92.00%"></div><div class="cv k k20" style="--i:20;left:97.41%"></div><div class="cv k k21" style="--i:21;left:100.00%"></div></div></div>
<div class="lg">書き込み：アドレス0x48のスレーブに0xA5を書く／SDAの色：青＝マスターが動かす、橙＝スレーブが動かす、灰色の点線＝誰も引いていない（プルアップでHigh）／<i>●</i>＝読む側が読むところ／ピンクの○＝スタート・ストップ</div>
</div>
```

<!-- embed:main:end -->

この記事では、**「進む」を1回押すごとに、本文を1段落読む**くらいのペースで進めるのがおすすめ。

| 操作 | 内容 |
| --- | --- |
| 再生／停止 | 最初から最後までくり返し自動で進む。もう一度押すと止まる |
| 戻る／進む | 1つずつ戻す・進める。**まずはこれを使う** |
| リセット | 最初に戻る |
| 上の横長のバー | クリックすると、そのステップに飛ぶ |

画面の見方

- 上段の左：**マスター**と**スレーブ**、2本の線（SCL・SDA）、プルアップ抵抗。線は太いほどHigh。だれかがLowに引いているときは、その人の線が太く光る
- 上段の右：今のステップで何が起きたかの説明（スマホでは図の下）
- 下段：タイミングチャート。SDAは**青＝マスターが動かしている、橙＝スレーブが動かしている**で色分けしている。●がスレーブが読むところ、縦の線が「いま」

:::message
このデモは、**アドレス `0x48` のスレーブに、`0xA5` を1バイト書き込む**様子を動かしている。この記事では、このデモ1つでSTEP 6まで進める。
:::

## STEP 1：線は2本、みんなで共有するバス

I2Cには**マスター**（主にマイコン）と**スレーブ**（センサーなど）がいる。線は2本だけ。

| 信号 | 役割 |
| --- | --- |
| SCL | クロック（Serial CLock）。マスターが出す |
| SDA | データ（Serial DAta）。マスターもスレーブも使う。送るのも受けるのもこの1本 |

SPIと大きく違うのは、**全員が同じ2本の線につながる**こと（こういう線を**バス**と呼ぶ）。スレーブが何台あっても、線は2本のまま。
その代わり、「今だれに話しかけているか」を**アドレス**で区別する（STEP 3）。

### プルアップ抵抗と「Lowにしか引けない」ルール

デモの最初の画面（待機）では、SCLもSDAもHigh。でも、**だれもHighを出していない**。
線は**プルアップ抵抗**で電源（VDD）につながっていて、だれも何もしなければ、抵抗がゆるく引っぱってHighになる。

I2Cの機器ができるのは、次の2つだけ。

- 線を**Lowに引く**
- 線から**手を離す**（そうするとプルアップでHighに戻る）

自分でHighを出さない（こういう出力を**オープンドレイン**と呼ぶ）。だから、2台が同時に線を動かしても「Highを出す人とLowを出す人がぶつかってショートする」ことがない。だれか1人でもLowに引けば、線はLowになる。
みんなで1本の線を共有できるのは、このルールのおかげ。

:::message
プルアップ抵抗は、マイコンの内蔵プルアップやセンサーのモジュール基板に付いていることもあるが、**どこにも付いていないとI2Cは動かない**。数kΩ（4.7kΩなど）がよく使われる。
:::

## STEP 2：スタートコンディションで始まる

「進む」を押すと、マスターが**SCLをHighにしたまま、SDAをLowに下げる**。これが**スタートコンディション**で、「今から話すよ」の合図。

ここで、I2Cのいちばん大事なルールを覚えておこう。

- **ふだん、SDAを変えてよいのはSCLがLowの間だけ**。SCLがHighの間は、SDAを変えずに読ませる
- **SCLがHighの間にSDAが変わったら、それは特別な合図**
  - High → Low：スタートコンディション（始まり）
  - Low → High：ストップコンディション（終わり、STEP 6）

ふだんのデータではありえない動きを、始まりと終わりの合図に使っているわけだ。デモの波形では、ピンクの○がこの合図。

## STEP 3：アドレスで相手を選ぶ（7ビット＋R/W）

スタートのあと、マスターは最初の1バイトで**だれに・何をするか**を伝える。

- 最初の7ビット：**相手のアドレス**（今回は `0x48` = `1001000`）
- 8ビット目：**R/Wビット**。0なら書き込み（マスター→スレーブ）、1なら読み出し

「進む」を押していくと、1ビットずつ次の流れがくり返される。

1. SCLがLowの間に、マスターがSDAにビットを出す
2. SCLがHighになったところで、スレーブがSDAを読む（デモの●）

データは**MSBファースト**（大きい桁から）。このとき、バスにつながっている**全部のスレーブ**がアドレスを聞いていて、自分のアドレスと一致したスレーブだけが返事をする。

### アドレスの書き方は2通りある

データシートやライブラリによって、同じスレーブのアドレスが `0x48` と書かれていたり `0x90` と書かれていたりする。これは、**R/Wビットを含めて数えるかどうか**の違い。

<!-- embed:addr:start -->

```html-embed
<style>:root{--bg:#f7f8fa;--card:#fff;--tx:#1f2937;--mu:#6b7280;--ln:#d1d5db;--m:#2563eb;--s:#ea580c;--c:#b45309;--x:#db2777;--hl:#16a34a;--er:#dc2626}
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
.tb{display:flex;flex-wrap:wrap;gap:6px}
.tb label{padding:4px 10px;border:1px solid var(--ln);border-radius:6px;background:var(--card);font-weight:700;cursor:pointer;display:grid;line-height:1.25;text-align:center}
.tb small{font-weight:400;font-size:10px;color:var(--mu)}
#t0:checked~.w .tb label:nth-child(1),#t1:checked~.w .tb label:nth-child(2),#t2:checked~.w .tb label:nth-child(3){background:var(--m);border-color:var(--m);color:#fff}
#t0:checked~.w .tb label:nth-child(1) small,#t1:checked~.w .tb label:nth-child(2) small,#t2:checked~.w .tb label:nth-child(3) small{color:#fff}
.p{display:none}
#t0:checked~.w .p0,#t1:checked~.w .p1,#t2:checked~.w .p2{display:block}
.p p{margin:0 0 6px}
.ar{display:flex;gap:3px;margin:4px 0}.ab{width:26px;height:28px;display:grid;place-items:center;border-radius:4px;font:700 13px ui-monospace,Consolas,monospace;color:#fff}.ab.a{background:var(--m)}.ab.r{background:var(--s)}.nt{font-family:ui-monospace,Consolas,monospace}.hl{font-weight:700}</style>
<input type="radio" name="tb" id="t0" checked><input type="radio" name="tb" id="t1"><input type="radio" name="tb" id="t2">
<div class="w">
<div class="tb"><label for="t0">7ビット表記<small>0x48</small></label><label for="t1">8ビット表記（書き込み）<small>0x90</small></label><label for="t2">8ビット表記（読み出し）<small>0x91</small></label></div>
<div class="p p0"><p>データシートでよく見る書き方。アドレス本体の7ビットだけを数字にしている。</p><div class="ar"><span class="ab a">1</span><span class="ab a">0</span><span class="ab a">0</span><span class="ab a">1</span><span class="ab a">0</span><span class="ab a">0</span><span class="ab a">0</span><span class="ab r">0</span></div><p class="nt"><span class="hl">1001000</span> = 0x48（R/Wビットは含めない）</p></div><div class="p p1"><p>R/Wビットまで含めた、線に流れる1バイト目そのもの。書き込みならR/W=0。</p><div class="ar"><span class="ab a">1</span><span class="ab a">0</span><span class="ab a">0</span><span class="ab a">1</span><span class="ab a">0</span><span class="ab a">0</span><span class="ab a">0</span><span class="ab r">0</span></div><p class="nt"><span class="hl">10010000</span> = 0x90</p></div><div class="p p2"><p>読み出しならR/W=1なので、1つ大きい数になる。</p><div class="ar"><span class="ab a">1</span><span class="ab a">0</span><span class="ab a">0</span><span class="ab a">1</span><span class="ab a">0</span><span class="ab a">0</span><span class="ab a">0</span><span class="ab r">1</span></div><p class="nt"><span class="hl">10010001</span> = 0x91</p></div>
<div class="lg">青＝アドレス本体（7ビット）、橙＝R/Wビット。どれも同じスレーブを指している</div>
</div>
```

<!-- embed:addr:end -->

ArduinoのWireライブラリなど、多くのライブラリは7ビット表記（`0x48`）を使う。データシートに8ビット表記で書かれていたら、1ビット右にずらす（2で割る）と7ビット表記になる。

## STEP 4：ACKで「聞こえたよ」と返事する

8ビット送ったあとの**9ビット目は、スレーブの番**。
マスターはSDAから手を離し、アドレスが自分だと気づいたスレーブがSDAを**Lowに引く**。これが**ACK**（Acknowledge＝了解）。

デモでは、ここだけSDAの色が**橙（スレーブ）**に変わり、スレーブ側の線が光る。ほかの部分はずっとマスターが動かしていたのに、ここだけ線を動かす人が入れ替わる。

もし、だれもLowに引かなければ、SDAはプルアップでHighのまま。これは**NACK**（返事なし）で、マスターは「そのアドレスのスレーブはいない（か、応答できない）」とわかる。

## STEP 5：データを1バイト送って、またACK

アドレスのACKが返ってきたら、いよいよ本題のデータ。やり方はアドレスとまったく同じで、

1. マスターが8ビット送る（今回は `0xA5` = `1010 0101`、MSBファースト）
2. 9ビット目でスレーブがACKを返す

というくり返し。**1バイトごとに必ずACKが入る**ので、I2Cは「9クロックで1バイト」になる。

続けて何バイトも書くときは、このデータ＋ACKを必要なだけくり返す。

## STEP 6：ストップコンディションで終わる

送り終えたら、マスターは**SCLをHighにしたまま、SDAをLowからHighに戻す**（手を離す）。これが**ストップコンディション**で、「おしまい」の合図。

これで両方の線はプルアップでHighに戻り、待機の状態になる。次の通信は、またスタートコンディションから始まる。

## つまずきポイント

### 何も返事がない（NACK）ときは、アドレスとプルアップを疑う

「スレーブが見つからない」「NACKが返る」ときは、まず次を確認しよう。

- **アドレスの表記**：7ビット表記と8ビット表記を取り違えていないか（STEP 3）
- **アドレスピンの設定**：センサーによっては、ピンの接続でアドレスが変わる（`0x48`〜`0x4B` など）
- **プルアップ抵抗**：どこにも付いていないと、線がHighにならず通信が始まらない
- **配線**：SCLとSDAを逆につないでいないか、GNDをつないでいるか

多くのマイコン向けに「I2Cスキャナ」というサンプルがあり、全アドレスに順番に話しかけて、ACKが返ってきたアドレスを表示してくれる。最初の一歩におすすめ。

### SDAとSCLの「変えてよいタイミング」を守る

マイコンのI2C機能を使えば自動で守られるが、ソフトウェアでピンを直接動かして（ビットバンギング）I2Cを実装するときは、STEP 2のルールに注意。
**SCLがHighの間にSDAを動かすと、スタートやストップと勘違いされる**。

### 線を長くしすぎない

I2Cは、もともと**基板の上**の近い部品同士をつなぐための方式。プルアップ抵抗でゆっくりHighに戻るので、線が長くなるとHighに戻りきらず、通信が不安定になる。
ケーブルで離れた場所につなぐときは、速度を下げる、プルアップ抵抗を小さくする、専用のバッファICを使う、などの工夫が必要になる。

## まとめ

6つのステップを振り返る。

1. **線は2本、みんなで共有するバス**：プルアップでHigh、機器はLowに引くか手を離すだけ
2. **スタートコンディションで始まる**：SCLがHighのままSDAを下げる
3. **アドレスで相手を選ぶ**：7ビットアドレス＋R/Wビット。全スレーブが聞いている
4. **ACKで返事する**：9ビット目でスレーブがSDAをLowに引く。だれも引かなければNACK
5. **データを1バイト送って、またACK**：9クロックで1バイト
6. **ストップコンディションで終わる**：SCLがHighのままSDAを上げる

I2Cは線2本・ルールも単純だが、「みんなで1本の線を引っぱり合っていて、SCLがHighの間はSDAを動かさない」というイメージを持つだけで、波形の読み方やトラブルの調べ方がだいぶ楽になる。
デモを1ステップずつ進めながら、手元のセンサーのデータシートと見比べてみてほしい。

後編では、スレーブからデータを**読み出す**ときの動きと、センサーのレジスタを読む定番の流れ（リピートスタート）を、同じようにデモで追いかける。

- [【図解】I2C入門②：読み出しとレジスタ読み出しを動くタイミングチャートで理解する](https://zenn.dev/mtwtom/articles/mtwtom-i2c-read-beginner-step-by-step)
