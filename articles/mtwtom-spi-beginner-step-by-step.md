---
title: "SPIの1バイト転送を、動くタイミングチャートで1ステップずつ理解する"
emoji: "🔁"
type: "tech" # tech: 技術記事 / idea: アイデア
topics: ["spi", "組み込み", "マイコン", "シリアル通信", "初心者"]
published: true
---

:::message
この記事は、**車載・組み込みで使われる通信を、初心者向けに1ステップずつ理解する**シリーズの「チップ間通信編」の1本。
「まずはイメージをつかむこと」を優先しているので、電気的な条件や例外的な動きなど、細かい仕様は省いたり単純化したりしている。
実際に回路やプログラムを作るときは、使う部品のデータシートや規格書もあわせて確認してほしい。

シリーズ全体の地図は「[車載・組み込みの通信まとめ](https://zenn.dev/mtwtom/articles/mtwtom-embedded-communication-overview)」にまとめている。
:::

## はじめに

SPIのタイミングチャートは、データシートで何度見ても「で、結局いつ何が起きてるの？」となりがち。
静止画の波形だと、**CPOL/CPHAの違い**や、**マスターとスレーブの中身が入れ替わる**という一番おもしろいところが見えにくい。

そこで、1ステップずつ進められるSPI転送のアニメーションを作ってみた。この記事では、それを触りながらSPIの1バイト転送を**6つのステップ**に分けて追いかける。

### こんな人向け

- マイコンでSPIのセンサーやメモリを使ってみたいが、仕組みはよくわかっていない
- データシートのタイミングチャートを見ても、何を読めばいいかわからない
- 「Mode 0」「CPOL」「CPHA」という言葉は見たことがあるが、説明できない

前提知識は「デジタル信号にはHigh（1）とLow（0）がある」くらいでOK。

### この記事を読み終えるとわかること

1. SPIの4本の線が、それぞれ何をしているか
2. 1バイトが、どんな順番で、どのタイミングで送られるか
3. 「送ると同時に受け取っている」とはどういうことか
4. SPIモード（Mode 0〜3）とビット順の意味と、設定を間違えたときの症状

## デモの使い方

<!-- embed:main:start -->

```html-embed
<style>
:root{--bg:#f7f8fa;--card:#fff;--tx:#1f2937;--mu:#6b7280;--ln:#d1d5db;--m:#2563eb;--s:#ea580c;--c:#b45309;--x:#db2777;--hl:#16a34a}
@media (prefers-color-scheme:dark){:root{--bg:#161b26;--card:#1f2633;--tx:#e5e7eb;--mu:#9ca3af;--ln:#3a4456;--m:#60a5fa;--s:#fb923c;--c:#facc15;--x:#f472b6;--hl:#4ade80}}
*{box-sizing:border-box}
.w{container-type:inline-size;font:13px/1.5 system-ui,-apple-system,"Segoe UI","Hiragino Sans","Noto Sans JP",sans-serif;color:var(--tx);background:var(--bg);border-radius:10px;padding:10px;display:grid;gap:8px}
input{position:absolute;opacity:0;pointer-events:none}
.st{display:grid}.st>*{grid-area:1/1}
.k{visibility:hidden}
#s0:checked~.w .k0,#s1:checked~.w .k1,#s2:checked~.w .k2,#s3:checked~.w .k3,#s4:checked~.w .k4,#s5:checked~.w .k5,#s6:checked~.w .k6,#s7:checked~.w .k7,#s8:checked~.w .k8,#s9:checked~.w .k9,#s10:checked~.w .k10,#s11:checked~.w .k11,#s12:checked~.w .k12,#s13:checked~.w .k13,#s14:checked~.w .k14,#s15:checked~.w .k15,#s16:checked~.w .k16,#s17:checked~.w .k17,#s18:checked~.w .k18,#s19:checked~.w .k19{visibility:visible}
#md0:checked~.w .hm0,#md1:checked~.w .hm1,#md2:checked~.w .hm2,#md3:checked~.w .hm3,#or0:checked~.w .ho0,#or1:checked~.w .ho1,#s0:checked~.w .eg,#s1:checked~.w .eg,#s18:checked~.w .eg,#s19:checked~.w .eg{display:none}
#pl:checked~.w .k{animation:f1 18.0s step-end infinite;animation-delay:calc((var(--i) - 20) * 0.9s)}
@keyframes f1{0%{visibility:visible}5%,100%{visibility:hidden}}
@keyframes f17{0%{visibility:visible}85%,100%{visibility:hidden}}
#pl:checked~.w .l17{animation-name:f17}
@keyframes f2{0%{visibility:visible}10%,100%{visibility:hidden}}
#pl:checked~.w .l2{animation-name:f2}
@keyframes f3{0%{visibility:visible}15%,100%{visibility:hidden}}
#pl:checked~.w .l3{animation-name:f3}
@keyframes f4{0%{visibility:visible}20%,100%{visibility:hidden}}
#pl:checked~.w .l4{animation-name:f4}
@keyframes q0{0%{visibility:visible}5%{visibility:hidden}90%{visibility:visible}100%{visibility:visible}}
#pl:checked~.w .q0{animation-name:q0;animation-delay:0s}
@keyframes q1{0%{visibility:visible}10%{visibility:hidden}15%{visibility:visible}20%{visibility:hidden}25%{visibility:visible}30%{visibility:hidden}35%{visibility:visible}40%{visibility:hidden}45%{visibility:visible}50%{visibility:hidden}55%{visibility:visible}60%{visibility:hidden}65%{visibility:visible}70%{visibility:hidden}75%{visibility:visible}80%{visibility:hidden}85%{visibility:visible}100%{visibility:visible}}
#pl:checked~.w .q1{animation-name:q1;animation-delay:0s}
@keyframes q2{0%{visibility:hidden}10%{visibility:visible}15%{visibility:hidden}20%{visibility:visible}25%{visibility:hidden}30%{visibility:visible}35%{visibility:hidden}40%{visibility:visible}45%{visibility:hidden}50%{visibility:visible}55%{visibility:hidden}60%{visibility:visible}65%{visibility:hidden}70%{visibility:visible}75%{visibility:hidden}80%{visibility:visible}85%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q2{animation-name:q2;animation-delay:0s}
@keyframes q3{0%{visibility:hidden}5%{visibility:visible}15%{visibility:hidden}35%{visibility:visible}90%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q3{animation-name:q3;animation-delay:0s}
@keyframes q4{0%{visibility:visible}10%{visibility:hidden}90%{visibility:visible}100%{visibility:visible}}
#pl:checked~.w .q4{animation-name:q4;animation-delay:0s}
@keyframes q5{0%{visibility:hidden}10%{visibility:visible}20%{visibility:hidden}40%{visibility:visible}90%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q5{animation-name:q5;animation-delay:0s}
@keyframes q6{0%{visibility:hidden}5%{visibility:visible}55%{visibility:hidden}75%{visibility:visible}90%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q6{animation-name:q6;animation-delay:0s}
@keyframes q7{0%{visibility:hidden}10%{visibility:visible}60%{visibility:hidden}80%{visibility:visible}90%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q7{animation-name:q7;animation-delay:0s}
@keyframes q8{0%{visibility:hidden}5%{visibility:visible}15%{visibility:hidden}25%{visibility:visible}45%{visibility:hidden}55%{visibility:visible}65%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q8{animation-name:q8;animation-delay:0s}
@keyframes q9{0%{visibility:hidden}15%{visibility:visible}25%{visibility:hidden}45%{visibility:visible}55%{visibility:hidden}65%{visibility:visible}90%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q9{animation-name:q9;animation-delay:0s}
@keyframes q10{0%{visibility:hidden}10%{visibility:visible}20%{visibility:hidden}30%{visibility:visible}50%{visibility:hidden}60%{visibility:visible}70%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q10{animation-name:q10;animation-delay:0s}
@keyframes q11{0%{visibility:hidden}20%{visibility:visible}30%{visibility:hidden}50%{visibility:visible}60%{visibility:hidden}70%{visibility:visible}90%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q11{animation-name:q11;animation-delay:0s}
@keyframes q12{0%{visibility:hidden}5%{visibility:visible}25%{visibility:hidden}35%{visibility:visible}45%{visibility:hidden}65%{visibility:visible}75%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q12{animation-name:q12;animation-delay:0s}
@keyframes q13{0%{visibility:hidden}25%{visibility:visible}35%{visibility:hidden}45%{visibility:visible}65%{visibility:hidden}75%{visibility:visible}90%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q13{animation-name:q13;animation-delay:0s}
@keyframes q14{0%{visibility:hidden}10%{visibility:visible}30%{visibility:hidden}40%{visibility:visible}50%{visibility:hidden}70%{visibility:visible}80%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q14{animation-name:q14;animation-delay:0s}
@keyframes q15{0%{visibility:hidden}30%{visibility:visible}40%{visibility:hidden}50%{visibility:visible}70%{visibility:hidden}80%{visibility:visible}90%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q15{animation-name:q15;animation-delay:0s}
@keyframes q16{0%{visibility:hidden}15%{visibility:visible}20%{visibility:hidden}25%{visibility:visible}30%{visibility:hidden}35%{visibility:visible}40%{visibility:hidden}45%{visibility:visible}50%{visibility:hidden}55%{visibility:visible}60%{visibility:hidden}65%{visibility:visible}70%{visibility:hidden}75%{visibility:visible}80%{visibility:hidden}85%{visibility:visible}90%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q16{animation-name:q16;animation-delay:0s}
@keyframes q17{0%{visibility:hidden}15%{visibility:visible}20%{visibility:hidden}25%{visibility:visible}30%{visibility:hidden}35%{visibility:visible}40%{visibility:hidden}45%{visibility:visible}50%{visibility:hidden}55%{visibility:visible}60%{visibility:hidden}65%{visibility:visible}70%{visibility:hidden}75%{visibility:visible}80%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q17{animation-name:q17;animation-delay:0s}
@keyframes q18{0%{visibility:hidden}20%{visibility:visible}25%{visibility:hidden}30%{visibility:visible}35%{visibility:hidden}40%{visibility:visible}45%{visibility:hidden}50%{visibility:visible}55%{visibility:hidden}60%{visibility:visible}65%{visibility:hidden}70%{visibility:visible}75%{visibility:hidden}80%{visibility:visible}85%{visibility:hidden}100%{visibility:hidden}}
#pl:checked~.w .q18{animation-name:q18;animation-delay:0s}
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
#s0:checked~.w .dt [for=s0],#s1:checked~.w .dt [for=s1],#s2:checked~.w .dt [for=s2],#s3:checked~.w .dt [for=s3],#s4:checked~.w .dt [for=s4],#s5:checked~.w .dt [for=s5],#s6:checked~.w .dt [for=s6],#s7:checked~.w .dt [for=s7],#s8:checked~.w .dt [for=s8],#s9:checked~.w .dt [for=s9],#s10:checked~.w .dt [for=s10],#s11:checked~.w .dt [for=s11],#s12:checked~.w .dt [for=s12],#s13:checked~.w .dt [for=s13],#s14:checked~.w .dt [for=s14],#s15:checked~.w .dt [for=s15],#s16:checked~.w .dt [for=s16],#s17:checked~.w .dt [for=s17],#s18:checked~.w .dt [for=s18],#s19:checked~.w .dt [for=s19]{background:var(--m)}
.sl{display:flex;flex-wrap:wrap;gap:6px;align-items:stretch}
.sl label{padding:3px 9px;border:1px solid var(--ln);border-radius:6px;background:var(--card);font-weight:700;cursor:pointer;display:grid;align-content:center;line-height:1.25;text-align:center;user-select:none}
.sl small{font-weight:400;font-size:10px;color:var(--mu)}
.sl i{width:1px;background:var(--ln);margin:0 4px}
#md0:checked~.w [for=md0],#md1:checked~.w [for=md1],#md2:checked~.w [for=md2],#md3:checked~.w [for=md3],#or0:checked~.w [for=or0],#or1:checked~.w [for=or1]{background:var(--m);border-color:var(--m);color:#fff}
#md0:checked~.w [for=md0] small,#md1:checked~.w [for=md1] small,#md2:checked~.w [for=md2] small,#md3:checked~.w [for=md3] small,#or0:checked~.w [for=or0] small,#or1:checked~.w [for=or1] small{color:#fff}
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
@container (max-width:560px){.md{grid-template-columns:1fr}}</style>
<input type="radio" name="md" id="md0" checked><input type="radio" name="md" id="md1"><input type="radio" name="md" id="md2"><input type="radio" name="md" id="md3"><input type="radio" name="or" id="or0" checked><input type="radio" name="or" id="or1"><input type="radio" name="st" id="s0" checked><input type="radio" name="st" id="s1"><input type="radio" name="st" id="s2"><input type="radio" name="st" id="s3"><input type="radio" name="st" id="s4"><input type="radio" name="st" id="s5"><input type="radio" name="st" id="s6"><input type="radio" name="st" id="s7"><input type="radio" name="st" id="s8"><input type="radio" name="st" id="s9"><input type="radio" name="st" id="s10"><input type="radio" name="st" id="s11"><input type="radio" name="st" id="s12"><input type="radio" name="st" id="s13"><input type="radio" name="st" id="s14"><input type="radio" name="st" id="s15"><input type="radio" name="st" id="s16"><input type="radio" name="st" id="s17"><input type="radio" name="st" id="s18"><input type="radio" name="st" id="s19"><input type="checkbox" id="pl">
<div class="w">
<div class="sl"><label for="md0">Mode 0<small>CPOL=0 CPHA=0</small></label><label for="md1">Mode 1<small>CPOL=0 CPHA=1</small></label><label for="md2">Mode 2<small>CPOL=1 CPHA=0</small></label><label for="md3">Mode 3<small>CPOL=1 CPHA=1</small></label><i></i><label for="or0">MSBファースト</label><label for="or1">LSBファースト</label></div>
<div class="ct"><label class="bn pl" for="pl"></label><div class="st"><div class="nv k k0"><span class="bn off">◀ 戻る</span><label class="bn pr" for="s1">進む ▶</label></div><div class="nv k k1"><label class="bn" for="s0">◀ 戻る</label><label class="bn pr" for="s2">進む ▶</label></div><div class="nv k k2"><label class="bn" for="s1">◀ 戻る</label><label class="bn pr" for="s3">進む ▶</label></div><div class="nv k k3"><label class="bn" for="s2">◀ 戻る</label><label class="bn pr" for="s4">進む ▶</label></div><div class="nv k k4"><label class="bn" for="s3">◀ 戻る</label><label class="bn pr" for="s5">進む ▶</label></div><div class="nv k k5"><label class="bn" for="s4">◀ 戻る</label><label class="bn pr" for="s6">進む ▶</label></div><div class="nv k k6"><label class="bn" for="s5">◀ 戻る</label><label class="bn pr" for="s7">進む ▶</label></div><div class="nv k k7"><label class="bn" for="s6">◀ 戻る</label><label class="bn pr" for="s8">進む ▶</label></div><div class="nv k k8"><label class="bn" for="s7">◀ 戻る</label><label class="bn pr" for="s9">進む ▶</label></div><div class="nv k k9"><label class="bn" for="s8">◀ 戻る</label><label class="bn pr" for="s10">進む ▶</label></div><div class="nv k k10"><label class="bn" for="s9">◀ 戻る</label><label class="bn pr" for="s11">進む ▶</label></div><div class="nv k k11"><label class="bn" for="s10">◀ 戻る</label><label class="bn pr" for="s12">進む ▶</label></div><div class="nv k k12"><label class="bn" for="s11">◀ 戻る</label><label class="bn pr" for="s13">進む ▶</label></div><div class="nv k k13"><label class="bn" for="s12">◀ 戻る</label><label class="bn pr" for="s14">進む ▶</label></div><div class="nv k k14"><label class="bn" for="s13">◀ 戻る</label><label class="bn pr" for="s15">進む ▶</label></div><div class="nv k k15"><label class="bn" for="s14">◀ 戻る</label><label class="bn pr" for="s16">進む ▶</label></div><div class="nv k k16"><label class="bn" for="s15">◀ 戻る</label><label class="bn pr" for="s17">進む ▶</label></div><div class="nv k k17"><label class="bn" for="s16">◀ 戻る</label><label class="bn pr" for="s18">進む ▶</label></div><div class="nv k k18"><label class="bn" for="s17">◀ 戻る</label><label class="bn pr" for="s19">進む ▶</label></div><div class="nv k k19"><label class="bn" for="s18">◀ 戻る</label><span class="bn off">進む ▶</span></div></div><label class="bn" for="s0">リセット</label><div class="dt"><label for="s0" title="1"></label><label for="s1" title="2"></label><label for="s2" title="3"></label><label for="s3" title="4"></label><label for="s4" title="5"></label><label for="s5" title="6"></label><label for="s6" title="7"></label><label for="s7" title="8"></label><label for="s8" title="9"></label><label for="s9" title="10"></label><label for="s10" title="11"></label><label for="s11" title="12"></label><label for="s12" title="13"></label><label for="s13" title="14"></label><label for="s14" title="15"></label><label for="s15" title="16"></label><label for="s16" title="17"></label><label for="s17" title="18"></label><label for="s18" title="19"></label><label for="s19" title="20"></label></div></div>
<div class="md"><svg class="bk" viewBox="0 16 390 176" role="img" aria-label="マスターとスレーブのシフトレジスタと4本の信号線"><defs><rect id="c" y="108" width="14" height="24" rx="3"/><path id="Lcs" d="M155 78H235" fill="none"/><path id="Lsclk" d="M155 96H235" fill="none"/><path id="Lmosi" d="M145 120H245" fill="none"/><path id="Lmiso" d="M365 120H383V180H7V120H25" fill="none"/><rect id="Bcs" x="165" y="69" width="60" height="18" rx="9"/><rect id="Bsclk" x="165" y="87" width="60" height="18" rx="9"/><rect id="Bmosi" x="165" y="111" width="60" height="18" rx="9"/><rect id="Bmiso" x="165" y="171" width="60" height="18" rx="9"/><g id="wcs0"><use href="#Lcs" class="x w0"/><use href="#Bcs" class="bg o"/><text x="195" y="82" class="bt">CS 0</text></g><g id="wcs1"><use href="#Lcs" class="x w1"/><use href="#Bcs" class="bg x"/><text x="195" y="82" class="bt x">CS 1</text></g><g id="wsclk0"><use href="#Lsclk" class="c w0"/><use href="#Bsclk" class="bg o"/><text x="195" y="100" class="bt">SCLK 0</text></g><g id="wsclk1"><use href="#Lsclk" class="c w1"/><use href="#Bsclk" class="bg c"/><text x="195" y="100" class="bt c">SCLK 1</text></g><g id="wmosi0"><use href="#Lmosi" class="m w0"/><use href="#Bmosi" class="bg o"/><text x="195" y="124" class="bt">MOSI 0</text></g><g id="wmosi1"><use href="#Lmosi" class="m w1"/><use href="#Bmosi" class="bg m"/><text x="195" y="124" class="bt m">MOSI 1</text></g><g id="wmosiz"><use href="#Lmosi" class="m wz"/><use href="#Bmosi" class="bg o"/><text x="195" y="124" class="bt">MOSI Z</text></g><g id="wmiso0"><use href="#Lmiso" class="s w0"/><use href="#Bmiso" class="bg o"/><text x="195" y="184" class="bt">MISO 0</text></g><g id="wmiso1"><use href="#Lmiso" class="s w1"/><use href="#Bmiso" class="bg s"/><text x="195" y="184" class="bt s">MISO 1</text></g><g id="wmisoz"><use href="#Lmiso" class="s wz"/><use href="#Bmiso" class="bg o"/><text x="195" y="184" class="bt">MISO Z</text></g><g id="r00"><text x="145" y="64" class="hx">0x9F</text><g class="m1"><use href="#c" x="130"/><use href="#c" x="85"/><use href="#c" x="70"/><use href="#c" x="55"/><use href="#c" x="40"/><use href="#c" x="25"/></g><g class="m0"><use href="#c" x="115"/><use href="#c" x="100"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">10011111</text><text x="365" y="64" class="hx">0xB4</text><g class="s1"><use href="#c" x="350"/><use href="#c" x="320"/><use href="#c" x="305"/><use href="#c" x="275"/></g><g class="s0"><use href="#c" x="335"/><use href="#c" x="290"/><use href="#c" x="260"/><use href="#c" x="245"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">10110100</text></g><g id="r01"><text x="145" y="64" class="hx">0x3F</text><g class="m0"><use href="#c" x="130"/><use href="#c" x="115"/></g><g class="m1"><use href="#c" x="100"/><use href="#c" x="85"/><use href="#c" x="70"/><use href="#c" x="55"/><use href="#c" x="40"/></g><g class="s1"><use href="#c" x="25"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">00111111</text><text x="365" y="64" class="hx">0x69</text><g class="s0"><use href="#c" x="350"/><use href="#c" x="305"/><use href="#c" x="275"/><use href="#c" x="260"/></g><g class="s1"><use href="#c" x="335"/><use href="#c" x="320"/><use href="#c" x="290"/></g><g class="m1"><use href="#c" x="245"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">01101001</text></g><g id="r02"><text x="145" y="64" class="hx">0x7E</text><g class="m0"><use href="#c" x="130"/></g><g class="m1"><use href="#c" x="115"/><use href="#c" x="100"/><use href="#c" x="85"/><use href="#c" x="70"/><use href="#c" x="55"/></g><g class="s1"><use href="#c" x="40"/></g><g class="s0"><use href="#c" x="25"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">01111110</text><text x="365" y="64" class="hx">0xD2</text><g class="s1"><use href="#c" x="350"/><use href="#c" x="335"/><use href="#c" x="305"/></g><g class="s0"><use href="#c" x="320"/><use href="#c" x="290"/><use href="#c" x="275"/></g><g class="m1"><use href="#c" x="260"/></g><g class="m0"><use href="#c" x="245"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">11010010</text></g><g id="r03"><text x="145" y="64" class="hx">0xFD</text><g class="m1"><use href="#c" x="130"/><use href="#c" x="115"/><use href="#c" x="100"/><use href="#c" x="85"/><use href="#c" x="70"/></g><g class="s1"><use href="#c" x="55"/><use href="#c" x="25"/></g><g class="s0"><use href="#c" x="40"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">11111101</text><text x="365" y="64" class="hx">0xA4</text><g class="s1"><use href="#c" x="350"/><use href="#c" x="320"/></g><g class="s0"><use href="#c" x="335"/><use href="#c" x="305"/><use href="#c" x="290"/></g><g class="m1"><use href="#c" x="275"/></g><g class="m0"><use href="#c" x="260"/><use href="#c" x="245"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">10100100</text></g><g id="r04"><text x="145" y="64" class="hx">0xFB</text><g class="m1"><use href="#c" x="130"/><use href="#c" x="115"/><use href="#c" x="100"/><use href="#c" x="85"/></g><g class="s1"><use href="#c" x="70"/><use href="#c" x="40"/><use href="#c" x="25"/></g><g class="s0"><use href="#c" x="55"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">11111011</text><text x="365" y="64" class="hx">0x49</text><g class="s0"><use href="#c" x="350"/><use href="#c" x="320"/><use href="#c" x="305"/></g><g class="s1"><use href="#c" x="335"/></g><g class="m1"><use href="#c" x="290"/><use href="#c" x="245"/></g><g class="m0"><use href="#c" x="275"/><use href="#c" x="260"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">01001001</text></g><g id="r05"><text x="145" y="64" class="hx">0xF6</text><g class="m1"><use href="#c" x="130"/><use href="#c" x="115"/><use href="#c" x="100"/></g><g class="s1"><use href="#c" x="85"/><use href="#c" x="55"/><use href="#c" x="40"/></g><g class="s0"><use href="#c" x="70"/><use href="#c" x="25"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">11110110</text><text x="365" y="64" class="hx">0x93</text><g class="s1"><use href="#c" x="350"/></g><g class="s0"><use href="#c" x="335"/><use href="#c" x="320"/></g><g class="m1"><use href="#c" x="305"/><use href="#c" x="260"/><use href="#c" x="245"/></g><g class="m0"><use href="#c" x="290"/><use href="#c" x="275"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">10010011</text></g><g id="r06"><text x="145" y="64" class="hx">0xED</text><g class="m1"><use href="#c" x="130"/><use href="#c" x="115"/></g><g class="s1"><use href="#c" x="100"/><use href="#c" x="70"/><use href="#c" x="55"/><use href="#c" x="25"/></g><g class="s0"><use href="#c" x="85"/><use href="#c" x="40"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">11101101</text><text x="365" y="64" class="hx">0x27</text><g class="s0"><use href="#c" x="350"/><use href="#c" x="335"/></g><g class="m1"><use href="#c" x="320"/><use href="#c" x="275"/><use href="#c" x="260"/><use href="#c" x="245"/></g><g class="m0"><use href="#c" x="305"/><use href="#c" x="290"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">00100111</text></g><g id="r07"><text x="145" y="64" class="hx">0xDA</text><g class="m1"><use href="#c" x="130"/></g><g class="s1"><use href="#c" x="115"/><use href="#c" x="85"/><use href="#c" x="70"/><use href="#c" x="40"/></g><g class="s0"><use href="#c" x="100"/><use href="#c" x="55"/><use href="#c" x="25"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">11011010</text><text x="365" y="64" class="hx">0x4F</text><g class="s0"><use href="#c" x="350"/></g><g class="m1"><use href="#c" x="335"/><use href="#c" x="290"/><use href="#c" x="275"/><use href="#c" x="260"/><use href="#c" x="245"/></g><g class="m0"><use href="#c" x="320"/><use href="#c" x="305"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">01001111</text></g><g id="r08"><text x="145" y="64" class="hx">0xB4</text><g class="s1"><use href="#c" x="130"/><use href="#c" x="100"/><use href="#c" x="85"/><use href="#c" x="55"/></g><g class="s0"><use href="#c" x="115"/><use href="#c" x="70"/><use href="#c" x="40"/><use href="#c" x="25"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">10110100</text><text x="365" y="64" class="hx">0x9F</text><g class="m1"><use href="#c" x="350"/><use href="#c" x="305"/><use href="#c" x="290"/><use href="#c" x="275"/><use href="#c" x="260"/><use href="#c" x="245"/></g><g class="m0"><use href="#c" x="335"/><use href="#c" x="320"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">10011111</text></g><g id="r10"><text x="145" y="64" class="hx">0x9F</text><g class="m1"><use href="#c" x="130"/><use href="#c" x="115"/><use href="#c" x="100"/><use href="#c" x="85"/><use href="#c" x="70"/><use href="#c" x="25"/></g><g class="m0"><use href="#c" x="55"/><use href="#c" x="40"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">11111001</text><text x="365" y="64" class="hx">0xB4</text><g class="s0"><use href="#c" x="350"/><use href="#c" x="335"/><use href="#c" x="305"/><use href="#c" x="260"/></g><g class="s1"><use href="#c" x="320"/><use href="#c" x="290"/><use href="#c" x="275"/><use href="#c" x="245"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">00101101</text></g><g id="r11"><text x="145" y="64" class="hx">0x4F</text><g class="m1"><use href="#c" x="130"/><use href="#c" x="115"/><use href="#c" x="100"/><use href="#c" x="85"/><use href="#c" x="40"/></g><g class="m0"><use href="#c" x="70"/><use href="#c" x="55"/></g><g class="s0"><use href="#c" x="25"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">11110010</text><text x="365" y="64" class="hx">0xDA</text><g class="s0"><use href="#c" x="350"/><use href="#c" x="320"/><use href="#c" x="275"/></g><g class="s1"><use href="#c" x="335"/><use href="#c" x="305"/><use href="#c" x="290"/><use href="#c" x="260"/></g><g class="m1"><use href="#c" x="245"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">01011011</text></g><g id="r12"><text x="145" y="64" class="hx">0x27</text><g class="m1"><use href="#c" x="130"/><use href="#c" x="115"/><use href="#c" x="100"/><use href="#c" x="55"/></g><g class="m0"><use href="#c" x="85"/><use href="#c" x="70"/></g><g class="s0"><use href="#c" x="40"/><use href="#c" x="25"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">11100100</text><text x="365" y="64" class="hx">0xED</text><g class="s1"><use href="#c" x="350"/><use href="#c" x="320"/><use href="#c" x="305"/><use href="#c" x="275"/></g><g class="s0"><use href="#c" x="335"/><use href="#c" x="290"/></g><g class="m1"><use href="#c" x="260"/><use href="#c" x="245"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">10110111</text></g><g id="r13"><text x="145" y="64" class="hx">0x93</text><g class="m1"><use href="#c" x="130"/><use href="#c" x="115"/><use href="#c" x="70"/></g><g class="m0"><use href="#c" x="100"/><use href="#c" x="85"/></g><g class="s0"><use href="#c" x="55"/><use href="#c" x="40"/></g><g class="s1"><use href="#c" x="25"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">11001001</text><text x="365" y="64" class="hx">0xF6</text><g class="s0"><use href="#c" x="350"/><use href="#c" x="305"/></g><g class="s1"><use href="#c" x="335"/><use href="#c" x="320"/><use href="#c" x="290"/></g><g class="m1"><use href="#c" x="275"/><use href="#c" x="260"/><use href="#c" x="245"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">01101111</text></g><g id="r14"><text x="145" y="64" class="hx">0x49</text><g class="m1"><use href="#c" x="130"/><use href="#c" x="85"/></g><g class="m0"><use href="#c" x="115"/><use href="#c" x="100"/></g><g class="s0"><use href="#c" x="70"/><use href="#c" x="55"/><use href="#c" x="25"/></g><g class="s1"><use href="#c" x="40"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">10010010</text><text x="365" y="64" class="hx">0xFB</text><g class="s1"><use href="#c" x="350"/><use href="#c" x="335"/><use href="#c" x="305"/></g><g class="s0"><use href="#c" x="320"/></g><g class="m1"><use href="#c" x="290"/><use href="#c" x="275"/><use href="#c" x="260"/><use href="#c" x="245"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">11011111</text></g><g id="r15"><text x="145" y="64" class="hx">0xA4</text><g class="m0"><use href="#c" x="130"/><use href="#c" x="115"/></g><g class="m1"><use href="#c" x="100"/></g><g class="s0"><use href="#c" x="85"/><use href="#c" x="70"/><use href="#c" x="40"/></g><g class="s1"><use href="#c" x="55"/><use href="#c" x="25"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">00100101</text><text x="365" y="64" class="hx">0xFD</text><g class="s1"><use href="#c" x="350"/><use href="#c" x="320"/></g><g class="s0"><use href="#c" x="335"/></g><g class="m1"><use href="#c" x="305"/><use href="#c" x="290"/><use href="#c" x="275"/><use href="#c" x="260"/><use href="#c" x="245"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">10111111</text></g><g id="r16"><text x="145" y="64" class="hx">0xD2</text><g class="m0"><use href="#c" x="130"/></g><g class="m1"><use href="#c" x="115"/></g><g class="s0"><use href="#c" x="100"/><use href="#c" x="85"/><use href="#c" x="55"/></g><g class="s1"><use href="#c" x="70"/><use href="#c" x="40"/><use href="#c" x="25"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">01001011</text><text x="365" y="64" class="hx">0x7E</text><g class="s0"><use href="#c" x="350"/></g><g class="s1"><use href="#c" x="335"/></g><g class="m1"><use href="#c" x="320"/><use href="#c" x="305"/><use href="#c" x="290"/><use href="#c" x="275"/><use href="#c" x="260"/></g><g class="m0"><use href="#c" x="245"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">01111110</text></g><g id="r17"><text x="145" y="64" class="hx">0x69</text><g class="m1"><use href="#c" x="130"/></g><g class="s0"><use href="#c" x="115"/><use href="#c" x="100"/><use href="#c" x="70"/><use href="#c" x="25"/></g><g class="s1"><use href="#c" x="85"/><use href="#c" x="55"/><use href="#c" x="40"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">10010110</text><text x="365" y="64" class="hx">0x3F</text><g class="s1"><use href="#c" x="350"/></g><g class="m1"><use href="#c" x="335"/><use href="#c" x="320"/><use href="#c" x="305"/><use href="#c" x="290"/><use href="#c" x="275"/></g><g class="m0"><use href="#c" x="260"/><use href="#c" x="245"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">11111100</text></g><g id="r18"><text x="145" y="64" class="hx">0xB4</text><g class="s0"><use href="#c" x="130"/><use href="#c" x="115"/><use href="#c" x="85"/><use href="#c" x="40"/></g><g class="s1"><use href="#c" x="100"/><use href="#c" x="70"/><use href="#c" x="55"/><use href="#c" x="25"/></g><text x="137 122 107 92 77 62 47 32" y="124" class="bv">00101101</text><text x="365" y="64" class="hx">0x9F</text><g class="m1"><use href="#c" x="350"/><use href="#c" x="335"/><use href="#c" x="320"/><use href="#c" x="305"/><use href="#c" x="290"/><use href="#c" x="245"/></g><g class="m0"><use href="#c" x="275"/><use href="#c" x="260"/></g><text x="357 342 327 312 297 282 267 252" y="124" class="bv">11111001</text></g></defs><text x="195" y="30" text-anchor="middle" class="bmu" font-size="10">8クロックでリングを1周 → 中身が入れ替わる</text><rect x="15" y="45" width="140" height="100" rx="8" class="bx m"/><text x="25" y="64" class="bnm">マスター</text><g class="ho1"><text x="25" y="142" font-size="8" class="bmu">LSB</text><text x="145" y="142" font-size="8" class="bmu" text-anchor="end">MSB→出口</text></g><g class="ho0"><text x="25" y="142" font-size="8" class="bmu">MSB</text><text x="145" y="142" font-size="8" class="bmu" text-anchor="end">LSB→出口</text></g><rect x="130" y="108" width="14" height="24" rx="3" class="ex"/><rect x="235" y="45" width="140" height="100" rx="8" class="bx s"/><text x="245" y="64" class="bnm">スレーブ</text><g class="ho1"><text x="245" y="142" font-size="8" class="bmu">LSB</text><text x="365" y="142" font-size="8" class="bmu" text-anchor="end">MSB→出口</text></g><g class="ho0"><text x="245" y="142" font-size="8" class="bmu">MSB</text><text x="365" y="142" font-size="8" class="bmu" text-anchor="end">LSB→出口</text></g><rect x="350" y="108" width="14" height="24" rx="3" class="ex"/><use class="k k0 k1 l2 hm1 hm3 ho1" style="--i:0" href="#r00"/><use class="k k2 k3 l2 hm1 hm3 ho1" style="--i:2" href="#r01"/><use class="k k4 k5 l2 hm1 hm3 ho1" style="--i:4" href="#r02"/><use class="k k6 k7 l2 hm1 hm3 ho1" style="--i:6" href="#r03"/><use class="k k8 k9 l2 hm1 hm3 ho1" style="--i:8" href="#r04"/><use class="k k10 k11 l2 hm1 hm3 ho1" style="--i:10" href="#r05"/><use class="k k12 k13 l2 hm1 hm3 ho1" style="--i:12" href="#r06"/><use class="k k14 k15 l2 hm1 hm3 ho1" style="--i:14" href="#r07"/><use class="k k16 k17 k18 k19 l4 hm1 hm3 ho1" style="--i:16" href="#r08"/><use class="k k0 k1 k2 l3 hm0 hm2 ho1" style="--i:0" href="#r00"/><use class="k k3 k4 l2 hm0 hm2 ho1" style="--i:3" href="#r01"/><use class="k k5 k6 l2 hm0 hm2 ho1" style="--i:5" href="#r02"/><use class="k k7 k8 l2 hm0 hm2 ho1" style="--i:7" href="#r03"/><use class="k k9 k10 l2 hm0 hm2 ho1" style="--i:9" href="#r04"/><use class="k k11 k12 l2 hm0 hm2 ho1" style="--i:11" href="#r05"/><use class="k k13 k14 l2 hm0 hm2 ho1" style="--i:13" href="#r06"/><use class="k k15 k16 l2 hm0 hm2 ho1" style="--i:15" href="#r07"/><use class="k k17 k18 k19 l3 hm0 hm2 ho1" style="--i:17" href="#r08"/><use class="k k0 k1 l2 hm1 hm3 ho0" style="--i:0" href="#r10"/><use class="k k2 k3 l2 hm1 hm3 ho0" style="--i:2" href="#r11"/><use class="k k4 k5 l2 hm1 hm3 ho0" style="--i:4" href="#r12"/><use class="k k6 k7 l2 hm1 hm3 ho0" style="--i:6" href="#r13"/><use class="k k8 k9 l2 hm1 hm3 ho0" style="--i:8" href="#r14"/><use class="k k10 k11 l2 hm1 hm3 ho0" style="--i:10" href="#r15"/><use class="k k12 k13 l2 hm1 hm3 ho0" style="--i:12" href="#r16"/><use class="k k14 k15 l2 hm1 hm3 ho0" style="--i:14" href="#r17"/><use class="k k16 k17 k18 k19 l4 hm1 hm3 ho0" style="--i:16" href="#r18"/><use class="k k0 k1 k2 l3 hm0 hm2 ho0" style="--i:0" href="#r10"/><use class="k k3 k4 l2 hm0 hm2 ho0" style="--i:3" href="#r11"/><use class="k k5 k6 l2 hm0 hm2 ho0" style="--i:5" href="#r12"/><use class="k k7 k8 l2 hm0 hm2 ho0" style="--i:7" href="#r13"/><use class="k k9 k10 l2 hm0 hm2 ho0" style="--i:9" href="#r14"/><use class="k k11 k12 l2 hm0 hm2 ho0" style="--i:11" href="#r15"/><use class="k k13 k14 l2 hm0 hm2 ho0" style="--i:13" href="#r16"/><use class="k k15 k16 l2 hm0 hm2 ho0" style="--i:15" href="#r17"/><use class="k k17 k18 k19 l3 hm0 hm2 ho0" style="--i:17" href="#r18"/><use class="k k0 k18 k19 q0" href="#wcs1"/><use class="k k1 k2 k3 k4 k5 k6 k7 k8 k9 k10 k11 k12 k13 k14 k15 k16 k17 l17" style="--i:1" href="#wcs0"/><use class="k k0 k1 k3 k5 k7 k9 k11 k13 k15 k17 k18 k19 q1 hm2 hm3" href="#wsclk0"/><use class="k k2 k4 k6 k8 k10 k12 k14 k16 q2 hm2 hm3" href="#wsclk1"/><use class="k k0 k1 k3 k5 k7 k9 k11 k13 k15 k17 k18 k19 q1 hm0 hm1" href="#wsclk1"/><use class="k k2 k4 k6 k8 k10 k12 k14 k16 q2 hm0 hm1" href="#wsclk0"/><use class="k k0 k18 k19 q0 hm1 hm3" href="#wmosiz"/><use class="k k1 k2 k7 k8 k9 k10 k11 k12 k13 k14 k15 k16 k17 q3 hm1 hm3 ho1" href="#wmosi1"/><use class="k k3 k4 k5 k6 l4 hm1 hm3 ho1" style="--i:3" href="#wmosi0"/><use class="k k0 k1 k18 k19 q4 hm0 hm2" href="#wmosiz"/><use class="k k2 k3 k8 k9 k10 k11 k12 k13 k14 k15 k16 k17 q5 hm0 hm2 ho1" href="#wmosi1"/><use class="k k4 k5 k6 k7 l4 hm0 hm2 ho1" style="--i:4" href="#wmosi0"/><use class="k k1 k2 k3 k4 k5 k6 k7 k8 k9 k10 k15 k16 k17 q6 hm1 hm3 ho0" href="#wmosi1"/><use class="k k11 k12 k13 k14 l4 hm1 hm3 ho0" style="--i:11" href="#wmosi0"/><use class="k k2 k3 k4 k5 k6 k7 k8 k9 k10 k11 k16 k17 q7 hm0 hm2 ho0" href="#wmosi1"/><use class="k k12 k13 k14 k15 l4 hm0 hm2 ho0" style="--i:12" href="#wmosi0"/><use class="k k0 k18 k19 q0 hm1 hm3" href="#wmisoz"/><use class="k k1 k2 k5 k6 k7 k8 k11 k12 q8 hm1 hm3 ho1" href="#wmiso1"/><use class="k k3 k4 k9 k10 k13 k14 k15 k16 k17 q9 hm1 hm3 ho1" href="#wmiso0"/><use class="k k0 k1 k18 k19 q4 hm0 hm2" href="#wmisoz"/><use class="k k2 k3 k6 k7 k8 k9 k12 k13 q10 hm0 hm2 ho1" href="#wmiso1"/><use class="k k4 k5 k10 k11 k14 k15 k16 k17 q11 hm0 hm2 ho1" href="#wmiso0"/><use class="k k1 k2 k3 k4 k7 k8 k13 k14 q12 hm1 hm3 ho0" href="#wmiso0"/><use class="k k5 k6 k9 k10 k11 k12 k15 k16 k17 q13 hm1 hm3 ho0" href="#wmiso1"/><use class="k k2 k3 k4 k5 k8 k9 k14 k15 q14 hm0 hm2 ho0" href="#wmiso0"/><use class="k k6 k7 k10 k11 k12 k13 k16 k17 q15 hm0 hm2 ho0" href="#wmiso1"/></svg><div class="f"><div class="hd"><span class="st"><span class="no k k0" style="--i:0">1/20</span><span class="no k k1" style="--i:1">2/20</span><span class="no k k2" style="--i:2">3/20</span><span class="no k k3" style="--i:3">4/20</span><span class="no k k4" style="--i:4">5/20</span><span class="no k k5" style="--i:5">6/20</span><span class="no k k6" style="--i:6">7/20</span><span class="no k k7" style="--i:7">8/20</span><span class="no k k8" style="--i:8">9/20</span><span class="no k k9" style="--i:9">10/20</span><span class="no k k10" style="--i:10">11/20</span><span class="no k k11" style="--i:11">12/20</span><span class="no k k12" style="--i:12">13/20</span><span class="no k k13" style="--i:13">14/20</span><span class="no k k14" style="--i:14">15/20</span><span class="no k k15" style="--i:15">16/20</span><span class="no k k16" style="--i:16">17/20</span><span class="no k k17" style="--i:17">18/20</span><span class="no k k18" style="--i:18">19/20</span><span class="no k k19" style="--i:19">20/20</span></span><span class="tt"><span class="st eg"><b class="k k2 k4 k6 k8 k10 k12 k14 k16 q2 hm2 hm3">立ち上がり：</b><b class="k k3 k5 k7 k9 k11 k13 k15 k17 q16 hm2 hm3">立ち下がり：</b><b class="k k2 k4 k6 k8 k10 k12 k14 k16 q2 hm0 hm1">立ち下がり：</b><b class="k k3 k5 k7 k9 k11 k13 k15 k17 q16 hm0 hm1">立ち上がり：</b></span><span class="st"><b class="k k0" style="--i:0">待機</b><b class="k k1" style="--i:1">CSを下げる</b><b class="k k2 hm1 hm3" style="--i:2">取り込み（1回目）</b><b class="k k3 k5 k7 k9 k11 k13 k15 q17 hm1 hm3">次のビットを出す</b><b class="k k4 hm1 hm3" style="--i:4">取り込み（2回目）</b><b class="k k6 hm1 hm3" style="--i:6">取り込み（3回目）</b><b class="k k8 hm1 hm3" style="--i:8">取り込み（4回目）</b><b class="k k10 hm1 hm3" style="--i:10">取り込み（5回目）</b><b class="k k12 hm1 hm3" style="--i:12">取り込み（6回目）</b><b class="k k14 hm1 hm3" style="--i:14">取り込み（7回目）</b><b class="k k16 hm1 hm3" style="--i:16">取り込み（8回目）</b><b class="k k17 hm1 hm3" style="--i:17">おしまい</b><b class="k k18" style="--i:18">CSを上げる</b><b class="k k19" style="--i:19">完了</b><b class="k k2 hm0 hm2" style="--i:2">最初のビットを出す</b><b class="k k3 hm0 hm2" style="--i:3">取り込み（1回目）</b><b class="k k4 k6 k8 k10 k12 k14 k16 q18 hm0 hm2">次のビットを出す</b><b class="k k5 hm0 hm2" style="--i:5">取り込み（2回目）</b><b class="k k7 hm0 hm2" style="--i:7">取り込み（3回目）</b><b class="k k9 hm0 hm2" style="--i:9">取り込み（4回目）</b><b class="k k11 hm0 hm2" style="--i:11">取り込み（5回目）</b><b class="k k13 hm0 hm2" style="--i:13">取り込み（6回目）</b><b class="k k15 hm0 hm2" style="--i:15">取り込み（7回目）</b><b class="k k17 hm0 hm2" style="--i:17">取り込み（8回目）</b></span></span></div><div class="st"><p class="msg k k0 hm2 hm3" style="--i:0">CSはHigh＝まだ誰も選ばれていない。SCLKは止まっている（CPOL=0なのでLow）。マスターは0x9F、スレーブは0xB4をシフトレジスタに用意して待っている。</p><p class="msg k k1 hm1 hm3 ho1" style="--i:1">CSがLowになり、スレーブが選ばれた。CPHA=0なので、クロックより前に両者が最初のビット＝bit7（最上位ビット）をもう線に出している（MOSI=1、MISO=1）。</p><p class="msg k k2 k4 k6 k8 k10 k12 k14 k16 q2 hm1 hm3">●のエッジ。マスターはMISOの値を、スレーブはMOSIの値を左端（入口）に取り込み、両方のレジスタが1つ右へずれた。右端（出口）から押し出されたビットは、相手のレジスタに移った。</p><p class="msg k k3 k5 k7 k9 k11 k13 k15 q17 hm1 hm3">次のビットを線に出すエッジ。両者とも、右端（出口）に来たビットをMOSI・MISOに出した。相手は次の●のエッジでこれを取り込む。</p><p class="msg k k17 hm1 hm3" style="--i:17">最後のエッジ。8ビットとも取り込み済みなので、次に出すビットはない。SCLKは待機の電位に戻った。</p><p class="msg k k18" style="--i:18">CSがHighに戻って転送完了。青と橙が丸ごと入れ替わった＝マスターとスレーブの中身が交換された。</p><p class="msg k k19" style="--i:19">マスターは0xB4（スレーブが送った値）を、スレーブは0x9F（マスターが送った値）を受け取った。次のバイトを送るには、マスターがまた8クロック出すだけ。</p><p class="msg k k1 hm0 hm2" style="--i:1">CSがLowになり、スレーブが選ばれた。CPHA=1なので、データ線にはまだ何も出していない（最初のエッジで出す）。</p><p class="msg k k2 hm0 hm2 ho1" style="--i:2">CPHA=1なので、1番目のエッジで最初のビット＝bit7（最上位ビット）を線に出す（MOSI=1、MISO=1）。相手は次の●のエッジでこれを取り込む。</p><p class="msg k k3 k5 k7 k9 k11 k13 k15 k17 q16 hm0 hm2">●のエッジ。マスターはMISOの値を、スレーブはMOSIの値を左端（入口）に取り込み、両方のレジスタが1つ右へずれた。右端（出口）から押し出されたビットは、相手のレジスタに移った。</p><p class="msg k k4 k6 k8 k10 k12 k14 k16 q18 hm0 hm2">次のビットを線に出すエッジ。両者とも、右端（出口）に来たビットをMOSI・MISOに出した。相手は次の●のエッジでこれを取り込む。</p><p class="msg k k0 hm0 hm1" style="--i:0">CSはHigh＝まだ誰も選ばれていない。SCLKは止まっている（CPOL=1なのでHigh）。マスターは0x9F、スレーブは0xB4をシフトレジスタに用意して待っている。</p><p class="msg k k1 hm1 hm3 ho0" style="--i:1">CSがLowになり、スレーブが選ばれた。CPHA=0なので、クロックより前に両者が最初のビット＝bit0（最下位ビット）をもう線に出している（MOSI=1、MISO=0）。</p><p class="msg k k2 hm0 hm2 ho0" style="--i:2">CPHA=1なので、1番目のエッジで最初のビット＝bit0（最下位ビット）を線に出す（MOSI=1、MISO=0）。相手は次の●のエッジでこれを取り込む。</p></div></div></div>
<div class="wv"><svg viewBox="0 0 700 136" width="100%" role="img" aria-label="CS、SCLK、MOSI、MISOのタイミングチャート"><g class="hm1 hm3"><path d="M121.6 4V122M185.2 4V122M248.8 4V122M312.4 4V122M376.0 4V122M439.6 4V122M503.2 4V122M566.8 4V122" stroke="var(--hl)" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/><circle cx="121.6" cy="48" r="3.5" fill="var(--hl)"/><circle cx="185.2" cy="48" r="3.5" fill="var(--hl)"/><circle cx="248.8" cy="48" r="3.5" fill="var(--hl)"/><circle cx="312.4" cy="48" r="3.5" fill="var(--hl)"/><circle cx="376.0" cy="48" r="3.5" fill="var(--hl)"/><circle cx="439.6" cy="48" r="3.5" fill="var(--hl)"/><circle cx="503.2" cy="48" r="3.5" fill="var(--hl)"/><circle cx="566.8" cy="48" r="3.5" fill="var(--hl)"/></g><g class="hm0 hm2"><path d="M153.4 4V122M217.0 4V122M280.6 4V122M344.2 4V122M407.8 4V122M471.4 4V122M535.0 4V122M598.6 4V122" stroke="var(--hl)" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/><circle cx="153.4" cy="48" r="3.5" fill="var(--hl)"/><circle cx="217.0" cy="48" r="3.5" fill="var(--hl)"/><circle cx="280.6" cy="48" r="3.5" fill="var(--hl)"/><circle cx="344.2" cy="48" r="3.5" fill="var(--hl)"/><circle cx="407.8" cy="48" r="3.5" fill="var(--hl)"/><circle cx="471.4" cy="48" r="3.5" fill="var(--hl)"/><circle cx="535.0" cy="48" r="3.5" fill="var(--hl)"/><circle cx="598.6" cy="48" r="3.5" fill="var(--hl)"/></g><text x="4" y="24" font-size="11" font-weight="700" fill="var(--x)">CS</text><line x1="58" x2="694" y1="32" y2="32" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="54" font-size="11" font-weight="700" fill="var(--c)">SCLK</text><line x1="58" x2="694" y1="62" y2="62" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="84" font-size="11" font-weight="700" fill="var(--m)">MOSI</text><line x1="58" x2="694" y1="92" y2="92" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="114" font-size="11" font-weight="700" fill="var(--s)">MISO</text><line x1="58" x2="694" y1="122" y2="122" stroke="var(--ln)" stroke-width=".5"/><g><path d="M58.0 10H89.8V26H121.6H153.4H185.2H217.0H248.8H280.6H312.4H344.2H376.0H407.8H439.6H471.4H503.2H535.0H566.8H598.6H630.4V10H662.2H694.0" fill="none" stroke="var(--x)" stroke-width="2"/></g><g class="hm2 hm3"><path d="M58.0 56H89.8H121.6V40H153.4V56H185.2V40H217.0V56H248.8V40H280.6V56H312.4V40H344.2V56H376.0V40H407.8V56H439.6V40H471.4V56H503.2V40H535.0V56H566.8V40H598.6V56H630.4H662.2H694.0" fill="none" stroke="var(--c)" stroke-width="2"/></g><g class="hm0 hm1"><path d="M58.0 40H89.8H121.6V56H153.4V40H185.2V56H217.0V40H248.8V56H280.6V40H312.4V56H344.2V40H376.0V56H407.8V40H439.6V56H471.4V40H503.2V56H535.0V40H566.8V56H598.6V40H630.4H662.2H694.0" fill="none" stroke="var(--c)" stroke-width="2"/></g><g class="hm1 hm3 ho1"><path d="M89.8 70H121.6H153.4V86H185.2H217.0H248.8H280.6V70H312.4H344.2H376.0H407.8H439.6H471.4H503.2H535.0H566.8H598.6H630.4" fill="none" stroke="var(--m)" stroke-width="2"/><path d="M58.0 78H89.8M630.4 78H662.2M662.2 78H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/></g><g class="hm0 hm2 ho1"><path d="M121.6 70H153.4H185.2V86H217.0H248.8H280.6H312.4V70H344.2H376.0H407.8H439.6H471.4H503.2H535.0H566.8H598.6H630.4" fill="none" stroke="var(--m)" stroke-width="2"/><path d="M58.0 78H89.8M89.8 78H121.6M630.4 78H662.2M662.2 78H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/></g><g class="hm1 hm3 ho0"><path d="M89.8 70H121.6H153.4H185.2H217.0H248.8H280.6H312.4H344.2H376.0H407.8V86H439.6H471.4H503.2H535.0V70H566.8H598.6H630.4" fill="none" stroke="var(--m)" stroke-width="2"/><path d="M58.0 78H89.8M630.4 78H662.2M662.2 78H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/></g><g class="hm0 hm2 ho0"><path d="M121.6 70H153.4H185.2H217.0H248.8H280.6H312.4H344.2H376.0H407.8H439.6V86H471.4H503.2H535.0H566.8V70H598.6H630.4" fill="none" stroke="var(--m)" stroke-width="2"/><path d="M58.0 78H89.8M89.8 78H121.6M630.4 78H662.2M662.2 78H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/></g><g class="hm1 hm3 ho1"><path d="M89.8 100H121.6H153.4V116H185.2H217.0V100H248.8H280.6H312.4H344.2V116H376.0H407.8V100H439.6H471.4V116H503.2H535.0H566.8H598.6H630.4" fill="none" stroke="var(--s)" stroke-width="2"/><path d="M58.0 108H89.8M630.4 108H662.2M662.2 108H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/></g><g class="hm0 hm2 ho1"><path d="M121.6 100H153.4H185.2V116H217.0H248.8V100H280.6H312.4H344.2H376.0V116H407.8H439.6V100H471.4H503.2V116H535.0H566.8H598.6H630.4" fill="none" stroke="var(--s)" stroke-width="2"/><path d="M58.0 108H89.8M89.8 108H121.6M630.4 108H662.2M662.2 108H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/></g><g class="hm1 hm3 ho0"><path d="M89.8 116H121.6H153.4H185.2H217.0V100H248.8H280.6V116H312.4H344.2V100H376.0H407.8H439.6H471.4V116H503.2H535.0V100H566.8H598.6H630.4" fill="none" stroke="var(--s)" stroke-width="2"/><path d="M58.0 108H89.8M630.4 108H662.2M662.2 108H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/></g><g class="hm0 hm2 ho0"><path d="M121.6 116H153.4H185.2H217.0H248.8V100H280.6H312.4V116H344.2H376.0V100H407.8H439.6H471.4H503.2V116H535.0H566.8V100H598.6H630.4" fill="none" stroke="var(--s)" stroke-width="2"/><path d="M58.0 108H89.8M89.8 108H121.6M630.4 108H662.2M662.2 108H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/></g></svg><div><div class="cv k k0" style="--i:0;left:10.56%"></div><div class="cv k k1" style="--i:1;left:15.10%"></div><div class="cv k k2" style="--i:2;left:19.64%"></div><div class="cv k k3" style="--i:3;left:24.19%"></div><div class="cv k k4" style="--i:4;left:28.73%"></div><div class="cv k k5" style="--i:5;left:33.27%"></div><div class="cv k k6" style="--i:6;left:37.81%"></div><div class="cv k k7" style="--i:7;left:42.36%"></div><div class="cv k k8" style="--i:8;left:46.90%"></div><div class="cv k k9" style="--i:9;left:51.44%"></div><div class="cv k k10" style="--i:10;left:55.99%"></div><div class="cv k k11" style="--i:11;left:60.53%"></div><div class="cv k k12" style="--i:12;left:65.07%"></div><div class="cv k k13" style="--i:13;left:69.61%"></div><div class="cv k k14" style="--i:14;left:74.16%"></div><div class="cv k k15" style="--i:15;left:78.70%"></div><div class="cv k k16" style="--i:16;left:83.24%"></div><div class="cv k k17" style="--i:17;left:87.79%"></div><div class="cv k k18" style="--i:18;left:92.33%"></div><div class="cv k k19" style="--i:19;left:100.00%"></div></div></div>
<div class="lg"><i>●</i>＝取り込み（サンプル）のエッジ／青＝マスターが送ったビット、橙＝スレーブが送ったビット／モードやビット順を切り替えたら「リセット」から進めるとわかりやすい</div>
</div>
```

<!-- embed:main:end -->

この記事では、**「進む」を1回押すごとに、本文を1段落読む**くらいのペースで進めるのがおすすめ。

| 操作 | 内容 |
| --- | --- |
| Mode 0〜3 | SPIモード（CPOL/CPHA）を切り替える |
| MSBファースト／LSBファースト | ビットを送る順番を切り替える |
| 再生／停止 | 最初から最後までくり返し自動で進む。もう一度押すと止まる |
| 戻る／進む | 1つずつ戻す・進める。**まずはこれを使う** |
| リセット | 最初に戻る |
| 上の横長のバー | クリックすると、そのステップに飛ぶ |

画面の見方

- 上段の左：マスターとスレーブの**シフトレジスタ**（送受信用の8ビットの箱）と、4本の線。線は太いほどHigh、点線は何も出していない状態（Z）。枠で囲んだセルが出口
- 上段の右：今のステップで何が起きたかの説明（スマホでは図の下）
- 下段：タイミングチャート（時間とともに各線がHigh/Lowどちらだったか）。縦の線が「いま」

ビットの色は、**青＝マスターが送ったビット**、**橙＝スレーブが送ったビット**。この色の動きを追うのが一番の見どころ。

:::message
**追記（2026/12/09）**：デモで**SPIモード（Mode 0〜3）**と**MSBファースト／LSBファースト**を選べるようにした。上段のボタンで切り替えられる。切り替えたら「リセット」から進めるとわかりやすい。
:::

:::message
デモの最初の設定は **Mode 0／MSBファースト／マスター `0x9F`・スレーブ `0xB4`**。以降の説明もこの設定が前提。ほかのモードやビット順は、STEP 5・STEP 6を読んでから切り替えて試してみてほしい。
:::

## STEP 1：登場人物と4本の線

SPIには**マスター**（主にマイコン）と**スレーブ**（センサー、メモリ、ディスプレイなど）がいる。
大事なのは、**会話の主導権はいつもマスターにある**こと。スレーブは自分から話しかけられない。

両者は4本の線でつながる。

| 信号 | 向き | ひとことで | 役割 |
| --- | --- | --- | --- |
| CS | マスター → スレーブ | 指名 | Lowの間だけスレーブが選ばれる。「今から話すよ」の合図 |
| SCLK | マスター → スレーブ | 合図のリズム | マスターだけが出すクロック。スレーブは自分では1ビットも動かせない |
| MOSI | マスター → スレーブ | マスターの声 | Master Out Slave In |
| MISO | スレーブ → マスター | スレーブの声 | Master In Slave Out |

:::message
CSは「Chip Select」の略。デバイスによって **SS**（Slave Select）や **NSS**、**CE** と書かれていることもあるが同じもの。
名前に「N」やバーがついているのは「Lowで有効」という意味。
:::

ここで覚えておきたいのは2つだけ。

- **SCLKを出すのはマスターだけ**。クロックが止まれば、転送も止まる
- **MOSIとMISOは同時に動く**（全二重）。「送るだけ」「受けるだけ」の転送でも、線の上では必ず両方向にビットが流れている

2つ目は、STEP 4で「なるほど」となるはず。

## STEP 2：CSを下げて相手を選ぶ

デモの最初の画面（待機）では、CSはHigh。誰も選ばれていない状態だ。
SCLKも止まっていて、マスター・スレーブとも、送りたい値をシフトレジスタに入れて待っている。

- マスター：`0x9F` = `1001 1111`
- スレーブ：`0xB4` = `1011 0100`

「進む」を押すと、**CSがLowに下がる**。これでスレーブが「自分が呼ばれた」と気づく。

Mode 0では、この時点で**両者とも最初のビット（bit7）をもう線に出している**。

- MOSI：マスターのbit7 = `1`
- MISO：スレーブのbit7 = `1`

「クロックが来る前にもう出しておく」のがポイントで、これはSTEP 5でもう一度出てくる。

:::message
スレーブが複数あるときは、スレーブごとにCSの線を用意して、話したい相手のCSだけをLowにする。SCLK・MOSI・MISOはみんなで共有する。
:::

## STEP 3：クロック1回で1ビット

次の「進む」から、SCLKが動き始める。クロックの1周期には**エッジ**（電圧が切り替わる瞬間）が2回ある。

- **立ち上がり**：Low → High
- **立ち下がり**：High → Low

SPIでは、この2つのエッジに別々の仕事を割り当てている。

| エッジ | 仕事 | Mode 0では |
| --- | --- | --- |
| サンプル（取り込み） | 線に出ている値を読んで、自分のレジスタに入れる | 立ち上がり |
| 出力（シフト） | 次のビットを線に出す | 立ち下がり |

デモのタイミングチャートでは、**●がサンプルのエッジ**。

![Mode 0のタイミングチャート](/images/spi-transfer-animation/mode0.png)
*Mode 0：CSが下がった時点でbit7がもう線に出ていて、立ち上がり（●）で取り込む*

「進む」を1回ずつ押しながら、次の繰り返しを確認してみよう。

1. **立ち上がり（サンプル）**：マスターはMISOの値を、スレーブはMOSIの値を取り込む
2. **立ち下がり（出力）**：両者が次のビットを線に出す
3. 1に戻る

「出す → 値が安定する → 読む」の順番になっているのは、**値が切り替わっている最中に読まないため**。
出力と取り込みを半周期ずらすことで、線の値が落ち着いたところで読めるようになっている。

## STEP 4：8クロックで中身が入れ替わる

ここがSPIで一番おもしろいところ。マスターとスレーブのシフトレジスタは、MOSIとMISOでつながって**ひとつの輪（リング）**になっている。

![マスターとスレーブのシフトレジスタがMOSI・MISOでリング状につながった図](/images/spi-transfer-animation/ring.png)

- マスターのレジスタの出口（MSB）→ MOSI → スレーブのレジスタの入口
- スレーブのレジスタの出口（MSB）→ MISO → マスターのレジスタの入口

サンプルのエッジのたびに、両方のレジスタが1ビットずつ出口のほうへずれる。出口から押し出された1ビットは相手の入口に入り、相手から届いた1ビットが自分の入口に入る。
つまり**クロック1回でリングが1ビット分回る**。

デモの図では、レジスタの**右端が出口（MSB）、左端が入口**。1ステップずつ進めると、ビットが右へずれながら相手のレジスタへ移っていくのが見える。

実際の値で追ってみよう。`｜`の左が「まだ残っている自分のビット」、右が「相手から届いたビット」。

:::message
この表は、ふつうの2進数の書き方（左がMSB）で書いている。デモの図は出口のMSBを右端に描いているので、左右が逆に見える。値（16進）は同じ。
:::

| クロック | マスターのレジスタ | スレーブのレジスタ |
| --- | --- | --- |
| 開始 | `10011111`（0x9F） | `10110100`（0xB4） |
| 1 | `0011111｜1` | `0110100｜1` |
| 2 | `011111｜10` | `110100｜10` |
| 3 | `11111｜101` | `10100｜100` |
| 4 | `1111｜1011` | `0100｜1001` |
| 5 | `111｜10110` | `100｜10011` |
| 6 | `11｜101101` | `00｜100111` |
| 7 | `1｜1011010` | `0｜1001111` |
| 8 | `｜10110100`（0xB4） | `｜10011111`（0x9F） |

8クロック後、**マスターのレジスタにはスレーブの値が、スレーブのレジスタにはマスターの値が入っている**。
デモでも、青と橙のビットがじわじわ入れ替わって、最後に色が丸ごと逆転するのが見えるはず。

最後にCSがHighに戻って、1バイトの転送は完了。

### 「受信だけしたい」ときもマスターは何かを送る

このリングの仕組みから、SPIの大事なルールが出てくる。

- マスターが1バイト**受け取る**には、8クロック出す必要がある
- 8クロック出すと、MOSIにも必ず8ビット出ていく

なので、センサーの値を読むだけのときでも、マスターは `0x00` や `0xFF` などの**ダミーデータを送る**。
逆に「書き込むだけ」のときも、MISOから何かしらのバイトが返ってきている（読み捨てればいい）。

マイコンのSPIライブラリに「送信と受信が一体になった関数」（`transfer()` など）が多いのはこのため。

## STEP 5：モードは「いつ読むか」の取り決め

ここまではMode 0で見てきた。SPIには、クロックの扱い方の違いで**4つのモード**がある。
決めているのは2つのパラメータだけ。

- **CPOL**（Clock POLarity）：待機中のSCLKがLowかHighか
- **CPHA**（Clock PHAse）：何番目のエッジでサンプルするか。もう片方のエッジで次のビットを出す

| モード | CPOL | CPHA | 待機中のSCLK | サンプルするエッジ |
| --- | --- | --- | --- | --- |
| Mode 0 | 0 | 0 | Low | 1番目（立ち上がり） |
| Mode 1 | 0 | 1 | Low | 2番目（立ち下がり） |
| Mode 2 | 1 | 0 | High | 1番目（立ち下がり） |
| Mode 3 | 1 | 1 | High | 2番目（立ち上がり） |

下のタブでモードを切り替えて、波形を見比べてみよう。見るポイントは2つ。

1. 待機中のSCLKがLowかHighか（CPOL）
2. ●が1番目と2番目のどちらのエッジについているか（CPHA）

<!-- embed:modes:start -->

```html-embed
<style>
:root{--bg:#f7f8fa;--card:#fff;--tx:#1f2937;--mu:#6b7280;--ln:#d1d5db;--m:#2563eb;--s:#ea580c;--c:#b45309;--x:#db2777;--hl:#16a34a}
@media (prefers-color-scheme:dark){:root{--bg:#161b26;--card:#1f2633;--tx:#e5e7eb;--mu:#9ca3af;--ln:#3a4456;--m:#60a5fa;--s:#fb923c;--c:#facc15;--x:#f472b6;--hl:#4ade80}}
*{box-sizing:border-box}
.w{container-type:inline-size;font:13px/1.5 system-ui,-apple-system,"Segoe UI","Hiragino Sans","Noto Sans JP",sans-serif;color:var(--tx);background:var(--bg);border-radius:10px;padding:10px;display:grid;gap:8px}
input{position:absolute;opacity:0;pointer-events:none}
.tb{display:flex;flex-wrap:wrap;gap:6px}
.tb label{padding:4px 10px;border:1px solid var(--ln);border-radius:6px;background:var(--card);font-weight:700;cursor:pointer;display:grid;line-height:1.25;text-align:center}
.tb small{font-weight:400;font-size:10px;color:var(--mu)}
#m0:checked~.w .tb label:nth-child(1),#m1:checked~.w .tb label:nth-child(2),#m2:checked~.w .tb label:nth-child(3),#m3:checked~.w .tb label:nth-child(4){background:var(--m);border-color:var(--m);color:#fff}
#m0:checked~.w .tb label:nth-child(1) small,#m1:checked~.w .tb label:nth-child(2) small,#m2:checked~.w .tb label:nth-child(3) small,#m3:checked~.w .tb label:nth-child(4) small{color:#fff}
.p{display:none}
#m0:checked~.w .p0,#m1:checked~.w .p1,#m2:checked~.w .p2,#m3:checked~.w .p3{display:block}
.p p{margin:0 0 6px}
.wv{background:var(--card);border:1px solid var(--ln);border-radius:8px;padding:2px 4px}
.lg{font-size:11px;color:var(--mu)}.lg i{font-style:normal;color:var(--hl)}</style>
<input type="radio" name="md" id="m0" checked><input type="radio" name="md" id="m1"><input type="radio" name="md" id="m2"><input type="radio" name="md" id="m3">
<div class="w">
<div class="tb"><label for="m0">Mode 0<small>CPOL=0 CPHA=0</small></label><label for="m1">Mode 1<small>CPOL=0 CPHA=1</small></label><label for="m2">Mode 2<small>CPOL=1 CPHA=0</small></label><label for="m3">Mode 3<small>CPOL=1 CPHA=1</small></label></div>
<div class="p p0"><p>待機中のSCLKはLow。CSを下げた時点でbit7がもう出ていて、1番目のエッジ（立ち上がり）で取り込む。</p><div class="wv"><svg viewBox="0 0 700 136" width="100%" role="img" aria-label="CS、SCLK、MOSI、MISOのタイミングチャート"><path d="M121.6 4V122M185.2 4V122M248.8 4V122M312.4 4V122M376.0 4V122M439.6 4V122M503.2 4V122M566.8 4V122" stroke="var(--hl)" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/><circle cx="121.6" cy="48" r="3.5" fill="var(--hl)"/><circle cx="185.2" cy="48" r="3.5" fill="var(--hl)"/><circle cx="248.8" cy="48" r="3.5" fill="var(--hl)"/><circle cx="312.4" cy="48" r="3.5" fill="var(--hl)"/><circle cx="376.0" cy="48" r="3.5" fill="var(--hl)"/><circle cx="439.6" cy="48" r="3.5" fill="var(--hl)"/><circle cx="503.2" cy="48" r="3.5" fill="var(--hl)"/><circle cx="566.8" cy="48" r="3.5" fill="var(--hl)"/><text x="4" y="24" font-size="11" font-weight="700" fill="var(--x)">CS</text><line x1="58" x2="694" y1="32" y2="32" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="54" font-size="11" font-weight="700" fill="var(--c)">SCLK</text><line x1="58" x2="694" y1="62" y2="62" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="84" font-size="11" font-weight="700" fill="var(--m)">MOSI</text><line x1="58" x2="694" y1="92" y2="92" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="114" font-size="11" font-weight="700" fill="var(--s)">MISO</text><line x1="58" x2="694" y1="122" y2="122" stroke="var(--ln)" stroke-width=".5"/><path d="M58.0 10H89.8V26H121.6H153.4H185.2H217.0H248.8H280.6H312.4H344.2H376.0H407.8H439.6H471.4H503.2H535.0H566.8H598.6H630.4V10H662.2H694.0" fill="none" stroke="var(--x)" stroke-width="2"/><path d="M58.0 56H89.8H121.6V40H153.4V56H185.2V40H217.0V56H248.8V40H280.6V56H312.4V40H344.2V56H376.0V40H407.8V56H439.6V40H471.4V56H503.2V40H535.0V56H566.8V40H598.6V56H630.4H662.2H694.0" fill="none" stroke="var(--c)" stroke-width="2"/><path d="M89.8 70H121.6H153.4V86H185.2H217.0H248.8H280.6V70H312.4H344.2H376.0H407.8H439.6H471.4H503.2H535.0H566.8H598.6H630.4" fill="none" stroke="var(--m)" stroke-width="2"/><path d="M58.0 78H89.8M630.4 78H662.2M662.2 78H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M89.8 100H121.6H153.4V116H185.2H217.0V100H248.8H280.6H312.4H344.2V116H376.0H407.8V100H439.6H471.4V116H503.2H535.0H566.8H598.6H630.4" fill="none" stroke="var(--s)" stroke-width="2"/><path d="M58.0 108H89.8M630.4 108H662.2M662.2 108H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/></svg></div></div><div class="p p1"><p>待機中のSCLKはLow。1番目のエッジ（立ち上がり）でbit7を出し、2番目のエッジ（立ち下がり）で取り込む。</p><div class="wv"><svg viewBox="0 0 700 136" width="100%" role="img" aria-label="CS、SCLK、MOSI、MISOのタイミングチャート"><path d="M153.4 4V122M217.0 4V122M280.6 4V122M344.2 4V122M407.8 4V122M471.4 4V122M535.0 4V122M598.6 4V122" stroke="var(--hl)" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/><circle cx="153.4" cy="48" r="3.5" fill="var(--hl)"/><circle cx="217.0" cy="48" r="3.5" fill="var(--hl)"/><circle cx="280.6" cy="48" r="3.5" fill="var(--hl)"/><circle cx="344.2" cy="48" r="3.5" fill="var(--hl)"/><circle cx="407.8" cy="48" r="3.5" fill="var(--hl)"/><circle cx="471.4" cy="48" r="3.5" fill="var(--hl)"/><circle cx="535.0" cy="48" r="3.5" fill="var(--hl)"/><circle cx="598.6" cy="48" r="3.5" fill="var(--hl)"/><text x="4" y="24" font-size="11" font-weight="700" fill="var(--x)">CS</text><line x1="58" x2="694" y1="32" y2="32" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="54" font-size="11" font-weight="700" fill="var(--c)">SCLK</text><line x1="58" x2="694" y1="62" y2="62" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="84" font-size="11" font-weight="700" fill="var(--m)">MOSI</text><line x1="58" x2="694" y1="92" y2="92" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="114" font-size="11" font-weight="700" fill="var(--s)">MISO</text><line x1="58" x2="694" y1="122" y2="122" stroke="var(--ln)" stroke-width=".5"/><path d="M58.0 10H89.8V26H121.6H153.4H185.2H217.0H248.8H280.6H312.4H344.2H376.0H407.8H439.6H471.4H503.2H535.0H566.8H598.6H630.4V10H662.2H694.0" fill="none" stroke="var(--x)" stroke-width="2"/><path d="M58.0 56H89.8H121.6V40H153.4V56H185.2V40H217.0V56H248.8V40H280.6V56H312.4V40H344.2V56H376.0V40H407.8V56H439.6V40H471.4V56H503.2V40H535.0V56H566.8V40H598.6V56H630.4H662.2H694.0" fill="none" stroke="var(--c)" stroke-width="2"/><path d="M121.6 70H153.4H185.2V86H217.0H248.8H280.6H312.4V70H344.2H376.0H407.8H439.6H471.4H503.2H535.0H566.8H598.6H630.4" fill="none" stroke="var(--m)" stroke-width="2"/><path d="M58.0 78H89.8M89.8 78H121.6M630.4 78H662.2M662.2 78H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M121.6 100H153.4H185.2V116H217.0H248.8V100H280.6H312.4H344.2H376.0V116H407.8H439.6V100H471.4H503.2V116H535.0H566.8H598.6H630.4" fill="none" stroke="var(--s)" stroke-width="2"/><path d="M58.0 108H89.8M89.8 108H121.6M630.4 108H662.2M662.2 108H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/></svg></div></div><div class="p p2"><p>待機中のSCLKはHigh。CSを下げた時点でbit7がもう出ていて、1番目のエッジ（立ち下がり）で取り込む。</p><div class="wv"><svg viewBox="0 0 700 136" width="100%" role="img" aria-label="CS、SCLK、MOSI、MISOのタイミングチャート"><path d="M121.6 4V122M185.2 4V122M248.8 4V122M312.4 4V122M376.0 4V122M439.6 4V122M503.2 4V122M566.8 4V122" stroke="var(--hl)" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/><circle cx="121.6" cy="48" r="3.5" fill="var(--hl)"/><circle cx="185.2" cy="48" r="3.5" fill="var(--hl)"/><circle cx="248.8" cy="48" r="3.5" fill="var(--hl)"/><circle cx="312.4" cy="48" r="3.5" fill="var(--hl)"/><circle cx="376.0" cy="48" r="3.5" fill="var(--hl)"/><circle cx="439.6" cy="48" r="3.5" fill="var(--hl)"/><circle cx="503.2" cy="48" r="3.5" fill="var(--hl)"/><circle cx="566.8" cy="48" r="3.5" fill="var(--hl)"/><text x="4" y="24" font-size="11" font-weight="700" fill="var(--x)">CS</text><line x1="58" x2="694" y1="32" y2="32" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="54" font-size="11" font-weight="700" fill="var(--c)">SCLK</text><line x1="58" x2="694" y1="62" y2="62" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="84" font-size="11" font-weight="700" fill="var(--m)">MOSI</text><line x1="58" x2="694" y1="92" y2="92" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="114" font-size="11" font-weight="700" fill="var(--s)">MISO</text><line x1="58" x2="694" y1="122" y2="122" stroke="var(--ln)" stroke-width=".5"/><path d="M58.0 10H89.8V26H121.6H153.4H185.2H217.0H248.8H280.6H312.4H344.2H376.0H407.8H439.6H471.4H503.2H535.0H566.8H598.6H630.4V10H662.2H694.0" fill="none" stroke="var(--x)" stroke-width="2"/><path d="M58.0 40H89.8H121.6V56H153.4V40H185.2V56H217.0V40H248.8V56H280.6V40H312.4V56H344.2V40H376.0V56H407.8V40H439.6V56H471.4V40H503.2V56H535.0V40H566.8V56H598.6V40H630.4H662.2H694.0" fill="none" stroke="var(--c)" stroke-width="2"/><path d="M89.8 70H121.6H153.4V86H185.2H217.0H248.8H280.6V70H312.4H344.2H376.0H407.8H439.6H471.4H503.2H535.0H566.8H598.6H630.4" fill="none" stroke="var(--m)" stroke-width="2"/><path d="M58.0 78H89.8M630.4 78H662.2M662.2 78H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M89.8 100H121.6H153.4V116H185.2H217.0V100H248.8H280.6H312.4H344.2V116H376.0H407.8V100H439.6H471.4V116H503.2H535.0H566.8H598.6H630.4" fill="none" stroke="var(--s)" stroke-width="2"/><path d="M58.0 108H89.8M630.4 108H662.2M662.2 108H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/></svg></div></div><div class="p p3"><p>待機中のSCLKはHigh。1番目のエッジ（立ち下がり）でbit7を出し、2番目のエッジ（立ち上がり）で取り込む。</p><div class="wv"><svg viewBox="0 0 700 136" width="100%" role="img" aria-label="CS、SCLK、MOSI、MISOのタイミングチャート"><path d="M153.4 4V122M217.0 4V122M280.6 4V122M344.2 4V122M407.8 4V122M471.4 4V122M535.0 4V122M598.6 4V122" stroke="var(--hl)" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/><circle cx="153.4" cy="48" r="3.5" fill="var(--hl)"/><circle cx="217.0" cy="48" r="3.5" fill="var(--hl)"/><circle cx="280.6" cy="48" r="3.5" fill="var(--hl)"/><circle cx="344.2" cy="48" r="3.5" fill="var(--hl)"/><circle cx="407.8" cy="48" r="3.5" fill="var(--hl)"/><circle cx="471.4" cy="48" r="3.5" fill="var(--hl)"/><circle cx="535.0" cy="48" r="3.5" fill="var(--hl)"/><circle cx="598.6" cy="48" r="3.5" fill="var(--hl)"/><text x="4" y="24" font-size="11" font-weight="700" fill="var(--x)">CS</text><line x1="58" x2="694" y1="32" y2="32" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="54" font-size="11" font-weight="700" fill="var(--c)">SCLK</text><line x1="58" x2="694" y1="62" y2="62" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="84" font-size="11" font-weight="700" fill="var(--m)">MOSI</text><line x1="58" x2="694" y1="92" y2="92" stroke="var(--ln)" stroke-width=".5"/><text x="4" y="114" font-size="11" font-weight="700" fill="var(--s)">MISO</text><line x1="58" x2="694" y1="122" y2="122" stroke="var(--ln)" stroke-width=".5"/><path d="M58.0 10H89.8V26H121.6H153.4H185.2H217.0H248.8H280.6H312.4H344.2H376.0H407.8H439.6H471.4H503.2H535.0H566.8H598.6H630.4V10H662.2H694.0" fill="none" stroke="var(--x)" stroke-width="2"/><path d="M58.0 40H89.8H121.6V56H153.4V40H185.2V56H217.0V40H248.8V56H280.6V40H312.4V56H344.2V40H376.0V56H407.8V40H439.6V56H471.4V40H503.2V56H535.0V40H566.8V56H598.6V40H630.4H662.2H694.0" fill="none" stroke="var(--c)" stroke-width="2"/><path d="M121.6 70H153.4H185.2V86H217.0H248.8H280.6H312.4V70H344.2H376.0H407.8H439.6H471.4H503.2H535.0H566.8H598.6H630.4" fill="none" stroke="var(--m)" stroke-width="2"/><path d="M58.0 78H89.8M89.8 78H121.6M630.4 78H662.2M662.2 78H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M121.6 100H153.4H185.2V116H217.0H248.8V100H280.6H312.4H344.2H376.0V116H407.8H439.6V100H471.4H503.2V116H535.0H566.8H598.6H630.4" fill="none" stroke="var(--s)" stroke-width="2"/><path d="M58.0 108H89.8M89.8 108H121.6M630.4 108H662.2M662.2 108H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="3 3"/></svg></div></div>
<div class="lg"><i>●</i>＝取り込み（サンプル）のエッジ。送っている値はどのモードでもマスター0x9F、スレーブ0xB4</div>
</div>
```

<!-- embed:modes:end -->

Mode 0とMode 1を見比べると違いがわかりやすい。

- **Mode 0（CPHA=0）**：CSを下げた時点でbit7が出ていて、最初のエッジでもう読む
- **Mode 1（CPHA=1）**：CSを下げた時点では何も出ていない。最初のエッジでbit7を出し、2番目のエッジで読む

どのモードでも、**8クロックで中身が入れ替わる**というSTEP 4の仕組みは変わらない。変わるのは「どのエッジで出して、どのエッジで読むか」だけ。
冒頭のデモでもモードを切り替えられるので、1ステップずつ進めて確かめてみよう。

:::message
**使うモードは、スレーブのデータシートで決まる**。マスター側（マイコン）はたいていどのモードにも設定できるので、スレーブに合わせる。
データシートに「Mode 0」と書かれていないときは、CPOL/CPHAの値か、タイミングチャートの「待機中のSCLK」と「どのエッジでデータを読むか」から判断する。
:::

## STEP 6：MSBファーストとLSBファースト

最後は、8ビットを**どちらの端から送るか**。

- **MSBファースト**：bit7（最上位ビット）から送る。多くのデバイスはこちら
- **LSBファースト**：bit0（最下位ビット）から送る

LSBファーストでは、送る順番が bit7→bit0 から bit0→bit7 に変わり、レジスタのシフト方向も逆になる。
冒頭のデモで「LSBファースト」を選ぶと、レジスタの右端（出口）がLSBになり、bit0から順に送られるのが見られる。

マスターとスレーブで順番が食い違うと、ビットの並びが逆さまになる。たとえば `0x9F`（`1001 1111`）を送ったつもりが、相手には `1111 1001`（`0xF9`）として届く。

### モードを間違えると「だいたい合ってるけど、ちょっとおかしい」

マスターとスレーブでモードが食い違うと、ビットが変化している最中にサンプルしてしまい、

- 1ビットずれた値が読める（`0xB4` のはずが `0x5A` や `0x68` など）
- 読めたり読めなかったりする（配線長や速度で変わる）

といった症状になる。
「値がだいたい合ってるけど、ちょっとだけおかしい」ときは、まず**CPOL/CPHAとビット順**を疑うのが近道。

### CPHA=0では、最初のビットを先に仕込んでおく

STEP 2で見たとおり、CPHA=0では**最初のクロックエッジでいきなりサンプルされる**。
つまり、CSが下がった時点で最初のビットはもう線に出ていないといけない。

スレーブ側を自分で実装するとき（マイコン同士でSPI通信するときなど）は、CSが下がる前に送信データをレジスタに仕込んでおく必要がある。
ここが間に合わないと、1バイト目だけ値がおかしい、という症状になりやすい。

### 読むだけのつもりでも、クロックを出さないと何も来ない

STEP 4のとおり、スレーブはマスターがクロックを出したときしかデータを返せない。
「受信関数を呼んだのに何も返ってこない」ときは、ダミーデータを送ってクロックを出しているか確認しよう。

:::message
ロジアナで見るときは、デモと同じく「どのエッジでサンプルしているか」に印をつけて見ると原因がわかりやすい。
:::

## まとめ

6つのステップを振り返る。

1. **登場人物と4本の線**：主導権はマスター。クロックを出せるのもマスターだけ
2. **CSを下げて相手を選ぶ**：Lowの間だけ、そのスレーブと会話する
3. **クロック1回で1ビット**：片方のエッジで出して、もう片方のエッジで読む
4. **8クロックで中身が入れ替わる**：2つのシフトレジスタがリングになって、送信と受信が同時に起きる
5. **モードは「いつ読むか」の取り決め**：CPOLは待機中のSCLK、CPHAは何番目のエッジで読むか
6. **ビット順**：MSBファーストかLSBファーストか

SPIは線4本・ルールも単純だが、「2つのシフトレジスタがリングになって中身を交換している」というイメージを持つだけで、波形の読み方がだいぶ楽になる。
デモを1ステップずつ進めながら、手元のデバイスのデータシートと見比べてみてほしい。

