---
title: "【図解】UART入門：1バイト送信の仕組みを動くタイミングチャートで理解する"
emoji: "📨"
type: "tech" # tech: 技術記事 / idea: アイデア
topics: ["uart", "組み込み", "マイコン", "シリアル通信", "初心者"]
published: true
---

:::message
この記事は、**車載・組み込みで使われる通信を、初心者向けに1ステップずつ理解する**シリーズの「チップ間通信編」の1本。
「まずはイメージをつかむこと」を優先しているので、電気的な条件や例外的な動きなど、細かい仕様は省いたり単純化したりしている。
実際に回路やプログラムを作るときは、使う部品のデータシートや規格書もあわせて確認してほしい。

シリーズ全体の地図は「[【図解】車載・組み込み通信入門](https://zenn.dev/mtwtom/articles/mtwtom-embedded-communication-overview)」にまとめている。
:::

## はじめに

UARTは、マイコンの「シリアルモニタ」や「printfデバッグ」でいちばん最初に触れることが多い通信方式。
線はたった2本で、ライブラリを使えば `Serial.print()` 一発で動いてしまうので、**線の上で何が起きているか**を意識する機会はあまりない。

でも、「文字化けした」「何も届かない」というトラブルに出会ったとき、仕組みを知っていると原因にすぐたどり着ける。

そこで、1ステップずつ進められるUART送信のアニメーションを作ってみた。この記事では、それを触りながらUARTの1バイト送信を**6つのステップ**に分けて追いかける。

### こんな人向け

- マイコンでシリアル通信（`Serial.begin(9600)` など）を使ったことはあるが、仕組みはよくわかっていない
- 「ボーレート」「8N1」「スタートビット」という言葉を見たことはあるが、説明できない
- 文字化けしたときに、どこを疑えばいいかわからない

前提知識は「デジタル信号にはHigh（1）とLow（0）がある」くらいでOK。

### この記事を読み終えるとわかること

1. UARTの線のつなぎ方と、「クロックがない」とはどういうことか
2. 1バイトが、どんな形（スタートビット・データ・ストップビット）で送られるか
3. 受信側が、どのタイミングで線を読んでいるか
4. ボーレートがずれると、なぜ文字化けするのか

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
.m0,.m1{fill:var(--m)}.s0,.s1{fill:var(--s)}.m0,.s0{opacity:.22}.m1,.s1{opacity:.67}.dn{fill:var(--mu);opacity:.15}.u{fill:none;stroke:var(--ln);stroke-dasharray:2 2}
.ol{fill:none;stroke:var(--tx);stroke-width:1.5}
svg .cv{font-size:11px;font-weight:700;text-anchor:middle}
.m{stroke:var(--m)}.w1{stroke-width:3.2}.w0{stroke-width:1.6;opacity:.45}
.bg{fill:var(--card);stroke:var(--ln)}
svg .bt{font-size:11px;font-weight:700;text-anchor:middle;fill:var(--m)}
.gnd{fill:none;stroke:var(--mu);stroke-width:1.2}
.dot{fill:var(--hl)}
svg .ok{fill:var(--hl);font-weight:700}</style>
<input type="radio" name="st" id="s0" checked><input type="radio" name="st" id="s1"><input type="radio" name="st" id="s2"><input type="radio" name="st" id="s3"><input type="radio" name="st" id="s4"><input type="radio" name="st" id="s5"><input type="radio" name="st" id="s6"><input type="radio" name="st" id="s7"><input type="radio" name="st" id="s8"><input type="radio" name="st" id="s9"><input type="radio" name="st" id="s10"><input type="radio" name="st" id="s11"><input type="radio" name="st" id="s12"><input type="radio" name="st" id="s13"><input type="radio" name="st" id="s14"><input type="radio" name="st" id="s15"><input type="radio" name="st" id="s16"><input type="radio" name="st" id="s17"><input type="radio" name="st" id="s18"><input type="radio" name="st" id="s19"><input type="radio" name="st" id="s20"><input type="radio" name="st" id="s21"><input type="checkbox" id="pl">
<div class="w">
<div class="ct"><label class="bn pl" for="pl"></label><div class="st"><div class="nv k k0"><span class="bn off">◀ 戻る</span><label class="bn pr" for="s1">進む ▶</label></div><div class="nv k k1"><label class="bn" for="s0">◀ 戻る</label><label class="bn pr" for="s2">進む ▶</label></div><div class="nv k k2"><label class="bn" for="s1">◀ 戻る</label><label class="bn pr" for="s3">進む ▶</label></div><div class="nv k k3"><label class="bn" for="s2">◀ 戻る</label><label class="bn pr" for="s4">進む ▶</label></div><div class="nv k k4"><label class="bn" for="s3">◀ 戻る</label><label class="bn pr" for="s5">進む ▶</label></div><div class="nv k k5"><label class="bn" for="s4">◀ 戻る</label><label class="bn pr" for="s6">進む ▶</label></div><div class="nv k k6"><label class="bn" for="s5">◀ 戻る</label><label class="bn pr" for="s7">進む ▶</label></div><div class="nv k k7"><label class="bn" for="s6">◀ 戻る</label><label class="bn pr" for="s8">進む ▶</label></div><div class="nv k k8"><label class="bn" for="s7">◀ 戻る</label><label class="bn pr" for="s9">進む ▶</label></div><div class="nv k k9"><label class="bn" for="s8">◀ 戻る</label><label class="bn pr" for="s10">進む ▶</label></div><div class="nv k k10"><label class="bn" for="s9">◀ 戻る</label><label class="bn pr" for="s11">進む ▶</label></div><div class="nv k k11"><label class="bn" for="s10">◀ 戻る</label><label class="bn pr" for="s12">進む ▶</label></div><div class="nv k k12"><label class="bn" for="s11">◀ 戻る</label><label class="bn pr" for="s13">進む ▶</label></div><div class="nv k k13"><label class="bn" for="s12">◀ 戻る</label><label class="bn pr" for="s14">進む ▶</label></div><div class="nv k k14"><label class="bn" for="s13">◀ 戻る</label><label class="bn pr" for="s15">進む ▶</label></div><div class="nv k k15"><label class="bn" for="s14">◀ 戻る</label><label class="bn pr" for="s16">進む ▶</label></div><div class="nv k k16"><label class="bn" for="s15">◀ 戻る</label><label class="bn pr" for="s17">進む ▶</label></div><div class="nv k k17"><label class="bn" for="s16">◀ 戻る</label><label class="bn pr" for="s18">進む ▶</label></div><div class="nv k k18"><label class="bn" for="s17">◀ 戻る</label><label class="bn pr" for="s19">進む ▶</label></div><div class="nv k k19"><label class="bn" for="s18">◀ 戻る</label><label class="bn pr" for="s20">進む ▶</label></div><div class="nv k k20"><label class="bn" for="s19">◀ 戻る</label><label class="bn pr" for="s21">進む ▶</label></div><div class="nv k k21"><label class="bn" for="s20">◀ 戻る</label><span class="bn off">進む ▶</span></div></div><label class="bn" for="s0">リセット</label><div class="dt"><label for="s0" title="1"></label><label for="s1" title="2"></label><label for="s2" title="3"></label><label for="s3" title="4"></label><label for="s4" title="5"></label><label for="s5" title="6"></label><label for="s6" title="7"></label><label for="s7" title="8"></label><label for="s8" title="9"></label><label for="s9" title="10"></label><label for="s10" title="11"></label><label for="s11" title="12"></label><label for="s12" title="13"></label><label for="s13" title="14"></label><label for="s14" title="15"></label><label for="s15" title="16"></label><label for="s16" title="17"></label><label for="s17" title="18"></label><label for="s18" title="19"></label><label for="s19" title="20"></label><label for="s20" title="21"></label><label for="s21" title="22"></label></div></div>
<div class="md"><svg class="bk" viewBox="0 0 390 170" role="img" aria-label="UARTの送信側と受信側、TXとRXの線"><defs><rect id="c" y="76" width="14" height="22" rx="3"/></defs><text x="195" y="14" text-anchor="middle" font-size="9.5" class="mu jp">クロックの線はない：お互い同じ速さ（9600bps）で時間を数える</text><rect x="10" y="24" width="150" height="112" rx="8" class="bx m"/><text x="20" y="42" class="nm">送信側</text><text x="150" y="42" text-anchor="end" font-size="9" class="mu">9600bps</text><text x="20" y="64" font-size="9.5" class="mu jp">送るデータ 0x41 'A'</text><text x="22" y="110" font-size="8" class="mu">b7</text><text x="148" y="110" font-size="8" class="mu" text-anchor="end">b0</text><rect x="230" y="24" width="150" height="112" rx="8" class="bx s"/><text x="240" y="42" class="nm">受信側</text><text x="370" y="42" text-anchor="end" font-size="9" class="mu">9600bps</text><text x="240" y="64" font-size="9.5" class="mu jp">受信レジスタ</text><text x="242" y="110" font-size="8" class="mu">b7</text><text x="368" y="110" font-size="8" class="mu" text-anchor="end">b0</text><text x="164" y="80" font-size="9" class="mu">TX</text><text x="226" y="80" font-size="9" class="mu" text-anchor="end">RX</text><rect x="175" y="78" width="40" height="18" rx="9" class="bg"/><path d="M85 136V150H305V136" class="gnd"/><text x="195" y="164" text-anchor="middle" font-size="9" class="mu jp">GND（共通）</text><g class="g k k0" style="--i:0"><g class="m1"><use href="#c" x="134"/><use href="#c" x="38"/></g><g class="m0"><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="22"/></g><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：なし（High）</text><path d="M160 87H175M215 87H230" class="m w1"/><text x="195" y="91" class="bt m">1</text><g class="u"><use href="#c" x="354"/><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">????????</text><text x="240" y="128" font-size="9" class="jp">線を見張っている</text></g><g class="g k k1" style="--i:1"><g class="m1"><use href="#c" x="134"/><use href="#c" x="38"/></g><g class="m0"><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="22"/></g><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：スタートビット 0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><g class="u"><use href="#c" x="354"/><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">????????</text><text x="240" y="128" font-size="9" class="jp">立ち下がり検出！</text></g><g class="g k k2" style="--i:2"><g class="m1"><use href="#c" x="134"/><use href="#c" x="38"/></g><g class="m0"><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="22"/></g><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：スタートビット 0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><circle cx="232" cy="87" r="4.5" class="dot"/><g class="u"><use href="#c" x="354"/><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">????????</text><text x="240" y="128" font-size="9" class="jp ok">半ビット後：Low → OK</text></g><g class="g k k3" style="--i:3"><g class="m1"><use href="#c" x="134"/><use href="#c" x="38"/></g><g class="m0"><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="22"/></g><rect x="132.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit0  1</text><path d="M160 87H175M215 87H230" class="m w1"/><text x="195" y="91" class="bt m">1</text><g class="u"><use href="#c" x="354"/><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">????????</text><text x="240" y="128" font-size="9" class="jp">1ビット分待つ</text></g><g class="g k k4" style="--i:4"><g class="m1"><use href="#c" x="134"/><use href="#c" x="38"/></g><g class="m0"><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="22"/></g><rect x="132.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit0  1</text><path d="M160 87H175M215 87H230" class="m w1"/><text x="195" y="91" class="bt m">1</text><circle cx="232" cy="87" r="4.5" class="dot"/><g class="s1"><use href="#c" x="354"/></g><g class="u"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><rect x="352.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="361 345 329 313 297 281 265 249" y="91" class="cv">1???????</text><text x="240" y="128" font-size="9" class="jp ok">● 1 → bit0</text></g><g class="g k k5" style="--i:5"><g class="dn"><use href="#c" x="134"/></g><g class="m0"><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="22"/></g><g class="m1"><use href="#c" x="38"/></g><rect x="116.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit1  0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><g class="s1"><use href="#c" x="354"/></g><g class="u"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">1???????</text><text x="240" y="128" font-size="9" class="jp">1ビット分待つ</text></g><g class="g k k6" style="--i:6"><g class="dn"><use href="#c" x="134"/></g><g class="m0"><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="22"/></g><g class="m1"><use href="#c" x="38"/></g><rect x="116.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit1  0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><circle cx="232" cy="87" r="4.5" class="dot"/><g class="s1"><use href="#c" x="354"/></g><g class="s0"><use href="#c" x="338"/></g><g class="u"><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><rect x="336.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="361 345 329 313 297 281 265 249" y="91" class="cv">10??????</text><text x="240" y="128" font-size="9" class="jp ok">● 0 → bit1</text></g><g class="g k k7" style="--i:7"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/></g><g class="m0"><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="22"/></g><g class="m1"><use href="#c" x="38"/></g><rect x="100.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit2  0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><g class="s1"><use href="#c" x="354"/></g><g class="s0"><use href="#c" x="338"/></g><g class="u"><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">10??????</text><text x="240" y="128" font-size="9" class="jp">1ビット分待つ</text></g><g class="g k k8" style="--i:8"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/></g><g class="m0"><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="22"/></g><g class="m1"><use href="#c" x="38"/></g><rect x="100.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit2  0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><circle cx="232" cy="87" r="4.5" class="dot"/><g class="s1"><use href="#c" x="354"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/></g><g class="u"><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><rect x="320.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="361 345 329 313 297 281 265 249" y="91" class="cv">100?????</text><text x="240" y="128" font-size="9" class="jp ok">● 0 → bit2</text></g><g class="g k k9" style="--i:9"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/><use href="#c" x="102"/></g><g class="m0"><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="22"/></g><g class="m1"><use href="#c" x="38"/></g><rect x="84.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit3  0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><g class="s1"><use href="#c" x="354"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/></g><g class="u"><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">100?????</text><text x="240" y="128" font-size="9" class="jp">1ビット分待つ</text></g><g class="g k k10" style="--i:10"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/><use href="#c" x="102"/></g><g class="m0"><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="22"/></g><g class="m1"><use href="#c" x="38"/></g><rect x="84.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit3  0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><circle cx="232" cy="87" r="4.5" class="dot"/><g class="s1"><use href="#c" x="354"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/></g><g class="u"><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><rect x="304.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="361 345 329 313 297 281 265 249" y="91" class="cv">1000????</text><text x="240" y="128" font-size="9" class="jp ok">● 0 → bit3</text></g><g class="g k k11" style="--i:11"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/></g><g class="m0"><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="22"/></g><g class="m1"><use href="#c" x="38"/></g><rect x="68.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit4  0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><g class="s1"><use href="#c" x="354"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/></g><g class="u"><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">1000????</text><text x="240" y="128" font-size="9" class="jp">1ビット分待つ</text></g><g class="g k k12" style="--i:12"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/></g><g class="m0"><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="22"/></g><g class="m1"><use href="#c" x="38"/></g><rect x="68.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit4  0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><circle cx="232" cy="87" r="4.5" class="dot"/><g class="s1"><use href="#c" x="354"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/></g><g class="u"><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><rect x="288.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="361 345 329 313 297 281 265 249" y="91" class="cv">10000???</text><text x="240" y="128" font-size="9" class="jp ok">● 0 → bit4</text></g><g class="g k k13" style="--i:13"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/></g><g class="m0"><use href="#c" x="54"/><use href="#c" x="22"/></g><g class="m1"><use href="#c" x="38"/></g><rect x="52.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit5  0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><g class="s1"><use href="#c" x="354"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/></g><g class="u"><use href="#c" x="274"/><use href="#c" x="258"/><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">10000???</text><text x="240" y="128" font-size="9" class="jp">1ビット分待つ</text></g><g class="g k k14" style="--i:14"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/></g><g class="m0"><use href="#c" x="54"/><use href="#c" x="22"/></g><g class="m1"><use href="#c" x="38"/></g><rect x="52.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit5  0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><circle cx="232" cy="87" r="4.5" class="dot"/><g class="s1"><use href="#c" x="354"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/></g><g class="u"><use href="#c" x="258"/><use href="#c" x="242"/></g><rect x="272.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="361 345 329 313 297 281 265 249" y="91" class="cv">100000??</text><text x="240" y="128" font-size="9" class="jp ok">● 0 → bit5</text></g><g class="g k k15" style="--i:15"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/></g><g class="m1"><use href="#c" x="38"/></g><g class="m0"><use href="#c" x="22"/></g><rect x="36.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit6  1</text><path d="M160 87H175M215 87H230" class="m w1"/><text x="195" y="91" class="bt m">1</text><g class="s1"><use href="#c" x="354"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/></g><g class="u"><use href="#c" x="258"/><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">100000??</text><text x="240" y="128" font-size="9" class="jp">1ビット分待つ</text></g><g class="g k k16" style="--i:16"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/></g><g class="m1"><use href="#c" x="38"/></g><g class="m0"><use href="#c" x="22"/></g><rect x="36.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit6  1</text><path d="M160 87H175M215 87H230" class="m w1"/><text x="195" y="91" class="bt m">1</text><circle cx="232" cy="87" r="4.5" class="dot"/><g class="s1"><use href="#c" x="354"/><use href="#c" x="258"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/></g><g class="u"><use href="#c" x="242"/></g><rect x="256.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="361 345 329 313 297 281 265 249" y="91" class="cv">1000001?</text><text x="240" y="128" font-size="9" class="jp ok">● 1 → bit6</text></g><g class="g k k17" style="--i:17"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="38"/></g><g class="m0"><use href="#c" x="22"/></g><rect x="20.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit7  0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><g class="s1"><use href="#c" x="354"/><use href="#c" x="258"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/></g><g class="u"><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">1000001?</text><text x="240" y="128" font-size="9" class="jp">1ビット分待つ</text></g><g class="g k k18" style="--i:18"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="38"/></g><g class="m0"><use href="#c" x="22"/></g><rect x="20.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：bit7  0</text><path d="M160 87H175M215 87H230" class="m w0"/><text x="195" y="91" class="bt m">0</text><circle cx="232" cy="87" r="4.5" class="dot"/><g class="s1"><use href="#c" x="354"/><use href="#c" x="258"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="242"/></g><rect x="240.5" y="74.5" width="17" height="25" rx="4" class="ol"/><text x="361 345 329 313 297 281 265 249" y="91" class="cv">10000010</text><text x="240" y="128" font-size="9" class="jp ok">● 0 → bit7</text></g><g class="g k k19" style="--i:19"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="38"/><use href="#c" x="22"/></g><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：ストップビット 1</text><path d="M160 87H175M215 87H230" class="m w1"/><text x="195" y="91" class="bt m">1</text><g class="s1"><use href="#c" x="354"/><use href="#c" x="258"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">10000010</text><text x="240" y="128" font-size="9" class="jp">1ビット分待つ</text></g><g class="g k k20" style="--i:20"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="38"/><use href="#c" x="22"/></g><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：ストップビット 1</text><path d="M160 87H175M215 87H230" class="m w1"/><text x="195" y="91" class="bt m">1</text><circle cx="232" cy="87" r="4.5" class="dot"/><g class="s1"><use href="#c" x="354"/><use href="#c" x="258"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">10000010</text><text x="240" y="128" font-size="9" class="jp ok">受信完了 0x41</text></g><g class="g k k21" style="--i:21"><g class="dn"><use href="#c" x="134"/><use href="#c" x="118"/><use href="#c" x="102"/><use href="#c" x="86"/><use href="#c" x="70"/><use href="#c" x="54"/><use href="#c" x="38"/><use href="#c" x="22"/></g><text x="141 125 109 93 77 61 45 29" y="91" class="cv">10000010</text><text x="20" y="128" font-size="9" class="jp">出している：なし（High）</text><path d="M160 87H175M215 87H230" class="m w1"/><text x="195" y="91" class="bt m">1</text><g class="s1"><use href="#c" x="354"/><use href="#c" x="258"/></g><g class="s0"><use href="#c" x="338"/><use href="#c" x="322"/><use href="#c" x="306"/><use href="#c" x="290"/><use href="#c" x="274"/><use href="#c" x="242"/></g><text x="361 345 329 313 297 281 265 249" y="91" class="cv">10000010</text><text x="240" y="128" font-size="9" class="jp">次の立ち下がりを待つ</text></g></svg><div class="st"><div class="f k k0" style="--i:0"><div class="hd"><span class="no">1/22</span><b>待機</b></div><p class="msg">何も送っていないとき、線はHigh。受信側は「線がLowに下がる瞬間」をずっと見張っている。クロックの線はない。</p></div><div class="f k k1" style="--i:1"><div class="hd"><span class="no">2/22</span><b>スタートビット</b></div><p class="msg">送信側が線をLowに下げた。これがスタートビット（0）＝「今から送るよ」の合図。受信側はこの立ち下がりでタイマーを動かし始める。</p></div><div class="f k k2" style="--i:2"><div class="hd"><span class="no">3/22</span><b>スタートビットを確かめる</b></div><p class="msg">受信側は半ビット分だけ待って、もう一度線を見る。まだLowなので、ノイズではなく本物のスタートビットだと判断する。ここが「ビットの真ん中」になる。</p></div><div class="f k k3" style="--i:3"><div class="hd"><span class="no">4/22</span><b>bit0を出す</b></div><p class="msg">送信側がbit0（1）を線に出した。UARTは<b>LSBファースト</b>なので、bit0から順に送る。受信側は前のサンプルから1ビット分の時間を数えている。</p></div><div class="f k k4" style="--i:4"><div class="hd"><span class="no">5/22</span><b>bit0を読む</b></div><p class="msg">1ビット分たったので、受信側がビットの真ん中で線を読んだ。1をbit0として受信レジスタに入れる。</p></div><div class="f k k5" style="--i:5"><div class="hd"><span class="no">6/22</span><b>bit1を出す</b></div><p class="msg">送信側がbit1（0）を線に出した。UARTは<b>LSBファースト</b>なので、bit0から順に送る。受信側は前のサンプルから1ビット分の時間を数えている。</p></div><div class="f k k6" style="--i:6"><div class="hd"><span class="no">7/22</span><b>bit1を読む</b></div><p class="msg">1ビット分たったので、受信側がビットの真ん中で線を読んだ。0をbit1として受信レジスタに入れる。</p></div><div class="f k k7" style="--i:7"><div class="hd"><span class="no">8/22</span><b>bit2を出す</b></div><p class="msg">送信側がbit2（0）を線に出した。UARTは<b>LSBファースト</b>なので、bit0から順に送る。受信側は前のサンプルから1ビット分の時間を数えている。</p></div><div class="f k k8" style="--i:8"><div class="hd"><span class="no">9/22</span><b>bit2を読む</b></div><p class="msg">1ビット分たったので、受信側がビットの真ん中で線を読んだ。0をbit2として受信レジスタに入れる。</p></div><div class="f k k9" style="--i:9"><div class="hd"><span class="no">10/22</span><b>bit3を出す</b></div><p class="msg">送信側がbit3（0）を線に出した。UARTは<b>LSBファースト</b>なので、bit0から順に送る。受信側は前のサンプルから1ビット分の時間を数えている。</p></div><div class="f k k10" style="--i:10"><div class="hd"><span class="no">11/22</span><b>bit3を読む</b></div><p class="msg">1ビット分たったので、受信側がビットの真ん中で線を読んだ。0をbit3として受信レジスタに入れる。</p></div><div class="f k k11" style="--i:11"><div class="hd"><span class="no">12/22</span><b>bit4を出す</b></div><p class="msg">送信側がbit4（0）を線に出した。UARTは<b>LSBファースト</b>なので、bit0から順に送る。受信側は前のサンプルから1ビット分の時間を数えている。</p></div><div class="f k k12" style="--i:12"><div class="hd"><span class="no">13/22</span><b>bit4を読む</b></div><p class="msg">1ビット分たったので、受信側がビットの真ん中で線を読んだ。0をbit4として受信レジスタに入れる。</p></div><div class="f k k13" style="--i:13"><div class="hd"><span class="no">14/22</span><b>bit5を出す</b></div><p class="msg">送信側がbit5（0）を線に出した。UARTは<b>LSBファースト</b>なので、bit0から順に送る。受信側は前のサンプルから1ビット分の時間を数えている。</p></div><div class="f k k14" style="--i:14"><div class="hd"><span class="no">15/22</span><b>bit5を読む</b></div><p class="msg">1ビット分たったので、受信側がビットの真ん中で線を読んだ。0をbit5として受信レジスタに入れる。</p></div><div class="f k k15" style="--i:15"><div class="hd"><span class="no">16/22</span><b>bit6を出す</b></div><p class="msg">送信側がbit6（1）を線に出した。UARTは<b>LSBファースト</b>なので、bit0から順に送る。受信側は前のサンプルから1ビット分の時間を数えている。</p></div><div class="f k k16" style="--i:16"><div class="hd"><span class="no">17/22</span><b>bit6を読む</b></div><p class="msg">1ビット分たったので、受信側がビットの真ん中で線を読んだ。1をbit6として受信レジスタに入れる。</p></div><div class="f k k17" style="--i:17"><div class="hd"><span class="no">18/22</span><b>bit7を出す</b></div><p class="msg">送信側がbit7（0）を線に出した。UARTは<b>LSBファースト</b>なので、bit0から順に送る。受信側は前のサンプルから1ビット分の時間を数えている。</p></div><div class="f k k18" style="--i:18"><div class="hd"><span class="no">19/22</span><b>bit7を読む</b></div><p class="msg">1ビット分たったので、受信側がビットの真ん中で線を読んだ。0をbit7として受信レジスタに入れる。</p></div><div class="f k k19" style="--i:19"><div class="hd"><span class="no">20/22</span><b>ストップビット</b></div><p class="msg">8ビット送り終えたので、送信側は線をHighに戻した。これがストップビット（1）。</p></div><div class="f k k20" style="--i:20"><div class="hd"><span class="no">21/22</span><b>ストップビットを確かめる</b></div><p class="msg">受信側がストップビットの真ん中を読んで、Highであることを確かめた。これで1バイト受信完了。受け取った値は0x41（'A'）。</p></div><div class="f k k21" style="--i:21"><div class="hd"><span class="no">22/22</span><b>完了</b></div><p class="msg">線はHighのまま待機に戻った。次のバイトは、またスタートビットの立ち下がりから始まる。</p></div></div></div>
<div class="wv"><svg viewBox="0 0 700 66" width="100%" role="img" aria-label="UARTの送信線の波形"><text x="4" y="42" font-size="11" font-weight="700" fill="var(--m)">TX→RX</text><line x1="111.0" x2="111.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="164.0" x2="164.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="217.0" x2="217.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="270.0" x2="270.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="323.0" x2="323.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="376.0" x2="376.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="429.0" x2="429.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="482.0" x2="482.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="535.0" x2="535.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="588.0" x2="588.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="641.0" x2="641.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><text x="137.5" y="16" font-size="9.5" text-anchor="middle" class="mu">S</text><text x="190.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b0</text><text x="243.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b1</text><text x="296.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b2</text><text x="349.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b3</text><text x="402.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b4</text><text x="455.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b5</text><text x="508.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b6</text><text x="561.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b7</text><text x="614.5" y="16" font-size="9.5" text-anchor="middle" class="mu">P</text><path d="M58 26H111V46H164V26H217V46H270H323H376H429H482V26H535V46H588V26H694" fill="none" stroke="var(--m)" stroke-width="2"/><circle cx="137.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="190.5" cy="26" r="3.8" fill="var(--hl)"/><circle cx="243.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="296.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="349.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="402.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="455.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="508.5" cy="26" r="3.8" fill="var(--hl)"/><circle cx="561.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="614.5" cy="26" r="3.8" fill="var(--hl)"/></svg><div><div class="cv k k0" style="--i:0;left:12.83%"></div><div class="cv k k1" style="--i:1;left:17.75%"></div><div class="cv k k2" style="--i:2;left:20.40%"></div><div class="cv k k3" style="--i:3;left:25.32%"></div><div class="cv k k4" style="--i:4;left:27.97%"></div><div class="cv k k5" style="--i:5;left:32.89%"></div><div class="cv k k6" style="--i:6;left:35.54%"></div><div class="cv k k7" style="--i:7;left:40.46%"></div><div class="cv k k8" style="--i:8;left:43.11%"></div><div class="cv k k9" style="--i:9;left:48.04%"></div><div class="cv k k10" style="--i:10;left:50.69%"></div><div class="cv k k11" style="--i:11;left:55.61%"></div><div class="cv k k12" style="--i:12;left:58.26%"></div><div class="cv k k13" style="--i:13;left:63.18%"></div><div class="cv k k14" style="--i:14;left:65.83%"></div><div class="cv k k15" style="--i:15;left:70.75%"></div><div class="cv k k16" style="--i:16;left:73.40%"></div><div class="cv k k17" style="--i:17;left:78.32%"></div><div class="cv k k18" style="--i:18;left:80.97%"></div><div class="cv k k19" style="--i:19;left:85.89%"></div><div class="cv k k20" style="--i:20;left:88.54%"></div><div class="cv k k21" style="--i:21;left:100.00%"></div></div></div>
<div class="lg">8N1（データ8ビット・パリティなし・ストップ1ビット）／<i>●</i>＝受信側が線を読むところ（ビットの真ん中）／S＝スタートビット、P＝ストップビット</div>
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

- 上段の左：**送信側**と**受信側**、その間の線。送信側の8つの箱は送るデータ（送り終えたビットは薄くなる）、受信側の8つの箱は受け取ったビット
- 上段の右：今のステップで何が起きたかの説明（スマホでは図の下）
- 下段：タイミングチャート（線がHigh/Lowどちらだったか）。●が受信側が線を読むところ、縦の線が「いま」

:::message
このデモは、**9600bps・8N1で、`0x41`（文字の `'A'`）を1バイト送る**様子を動かしている。以降の説明もこの設定が前提。
:::

## STEP 1：線は2本、クロックはなし

UARTは、2つの機器が**対等に**データを送り合う通信方式。SPIやI2Cのような「マスター／スレーブ」の区別はない。

| 信号 | 向き | 役割 |
| --- | --- | --- |
| TX | 自分 → 相手 | 送信（Transmit）。自分がデータを出す線 |
| RX | 相手 → 自分 | 受信（Receive）。相手のデータを受け取る線 |
| GND | 共通 | 電圧の基準。これをつながないと、HighとLowが正しく伝わらない |

つなぎ方のポイントは、**自分のTXを相手のRXに、相手のTXを自分のRXに**つなぐこと（クロス接続）。送信と受信が別の線なので、両方向に同時に送れる（全二重）。この記事では、片方向（TX→RX）の1本だけを追いかける。

そしていちばん大事なのが、**クロックの線がない**こと。
SPIやI2Cでは「クロックが1回来たら1ビット」だったが、UARTにはその合図がない。代わりに、送信側と受信側が**あらかじめ同じ速さ（ボーレート）を決めておき**、それぞれ自分の時計で時間を数える。

:::message
**ボーレート**は1秒あたりに送るビットの数。9600bpsなら1ビットの長さは約104µs（1÷9600秒）。
`Serial.begin(9600)` の9600がこれ。送る側と受ける側で必ずそろえる。
:::

## STEP 2：待機はHigh、スタートビットで始まる

デモの最初の画面（待機）では、線は**High**。UARTでは、何も送っていないときの線はHighと決まっている。

受信側は、この線がLowに下がる瞬間をずっと見張っている。

「進む」を押すと、送信側が線を**Low**に下げる。これが**スタートビット**（1ビット分のLow）で、「今から1バイト送るよ」の合図。
クロックがないので、受信側にとってはこの**立ち下がりが時間を数え始める基準**になる。

## STEP 3：受信側は「ビットの真ん中」で読む

次の「進む」がUARTのいちばんの工夫。受信側は、立ち下がりから**半ビット分だけ待って**、もう一度線を見る。

- まだLowなら、本物のスタートビット（ノイズで一瞬Lowになっただけではない）
- しかも、ここがちょうど**スタートビットの真ん中**

ここから先は、**1ビット分ずつ待って読む**だけで、毎回データのビットの真ん中を読むことになる。デモの●がその位置。

ビットの境目（値が切り替わるところ）で読むと、どちらの値になるかわからない。真ん中で読めば、多少タイミングがずれても正しい値が読める。

:::message
実際のUARTの受信回路は、ボーレートの16倍などの速い時計で線を見ていて、「立ち下がりから8回目（＝半ビット）」「そこから16回ごと（＝1ビットごと）」に読んでいる。これを**オーバーサンプリング**と呼ぶ。
:::

## STEP 4：データはLSBファーストで8ビット

「進む」を押していくと、送信側が1ビットずつ線に出し、受信側がその真ん中で読んでいく。

送る値は `0x41` = `0100 0001`。ここで注意したいのが送る順番で、UARTは**LSBファースト**（bit0から送る）。

| 順番 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ビット | bit0 | bit1 | bit2 | bit3 | bit4 | bit5 | bit6 | bit7 |
| 値 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 |

なので、波形を左から読むと `1000 0010` に見える。これは `0x41` を**逆から**読んだもの。
ロジアナやオシロで波形を見るときにハマりやすいポイントで、SPI（多くはMSBファースト）とは逆になっている。

デモの受信側の箱を見ると、右端のbit0から順に埋まっていくのがわかる。

## STEP 5：ストップビットで締める

8ビット送り終えると、送信側は線を**High**に戻す。これが**ストップビット**（1ビット分のHigh）。

受信側は、ストップビットの真ん中でも線を読み、**Highであることを確かめて**1バイトの受信を完了する。
もしここがLowだったら「何かおかしい」と判断できる。これを**フレーミングエラー**と呼ぶ。

ストップビットのあとは線がHighのままなので、次のバイトはまたスタートビットの立ち下がりから始まる。1バイトごとに「スタート → 8ビット → ストップ」の**合計10ビット**がひと組になる。

:::message
**8N1** は、この1組の形を表す書き方。

- **8**：データは8ビット
- **N**：パリティビットなし（None）。Eなら偶数パリティ、Oなら奇数パリティで、データのあとに誤り検出用の1ビットが入る
- **1**：ストップビットは1ビット

マイコンやPCのターミナルソフトのほとんどは、初期設定が8N1。
:::

## STEP 6：ボーレートがずれると文字化けする

STEP 1で、送信側と受信側は「それぞれ自分の時計で時間を数える」と書いた。では、2つの時計の速さがずれていたらどうなるか。

下のタブで、受信側のボーレートを切り替えてみよう。

<!-- embed:baud:start -->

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
.rs{margin:6px 0 0!important}.er{color:var(--er)}.okt{color:var(--hl)}</style>
<input type="radio" name="tb" id="t0" checked><input type="radio" name="tb" id="t1"><input type="radio" name="tb" id="t2">
<div class="w">
<div class="tb"><label for="t0">ぴったり<small>受信側も9600bps</small></label><label for="t1">受信側が10%遅い<small>8640bps</small></label><label for="t2">受信側が10%速い<small>10560bps</small></label></div>
<div class="p p0"><p>受信側の読み取り（●）が、どれもビットの真ん中に来ている。</p><div class="wv"><svg viewBox="0 0 700 66" width="100%" role="img" aria-label="UARTの送信線の波形"><text x="4" y="42" font-size="11" font-weight="700" fill="var(--m)">TX→RX</text><line x1="111.0" x2="111.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="164.0" x2="164.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="217.0" x2="217.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="270.0" x2="270.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="323.0" x2="323.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="376.0" x2="376.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="429.0" x2="429.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="482.0" x2="482.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="535.0" x2="535.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="588.0" x2="588.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="641.0" x2="641.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><text x="137.5" y="16" font-size="9.5" text-anchor="middle" class="mu">S</text><text x="190.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b0</text><text x="243.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b1</text><text x="296.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b2</text><text x="349.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b3</text><text x="402.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b4</text><text x="455.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b5</text><text x="508.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b6</text><text x="561.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b7</text><text x="614.5" y="16" font-size="9.5" text-anchor="middle" class="mu">P</text><path d="M58 26H111V46H164V26H217V46H270H323H376H429H482V26H535V46H588V26H694" fill="none" stroke="var(--m)" stroke-width="2"/><circle cx="137.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="190.5" cy="26" r="3.8" fill="var(--hl)"/><circle cx="243.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="296.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="349.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="402.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="455.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="508.5" cy="26" r="3.8" fill="var(--hl)"/><circle cx="561.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="614.5" cy="26" r="3.8" fill="var(--hl)"/></svg></div><p class="rs">送ったのは0x41（'A'）→ <b class="okt">0x41（'A'）</b>：正しく受け取れた</p></div><div class="p p1"><p>受信側の1ビットが送信側より長いので、読み取り（●）が少しずつ後ろにずれていく。赤い●は、となりのビットを読んでしまった点。</p><div class="wv"><svg viewBox="0 0 700 66" width="100%" role="img" aria-label="UARTの送信線の波形"><text x="4" y="42" font-size="11" font-weight="700" fill="var(--m)">TX→RX</text><line x1="111.0" x2="111.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="164.0" x2="164.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="217.0" x2="217.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="270.0" x2="270.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="323.0" x2="323.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="376.0" x2="376.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="429.0" x2="429.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="482.0" x2="482.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="535.0" x2="535.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="588.0" x2="588.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="641.0" x2="641.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><text x="137.5" y="16" font-size="9.5" text-anchor="middle" class="mu">S</text><text x="190.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b0</text><text x="243.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b1</text><text x="296.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b2</text><text x="349.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b3</text><text x="402.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b4</text><text x="455.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b5</text><text x="508.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b6</text><text x="561.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b7</text><text x="614.5" y="16" font-size="9.5" text-anchor="middle" class="mu">P</text><path d="M58 26H111V46H164V26H217V46H270H323H376H429H482V26H535V46H588V26H694" fill="none" stroke="var(--m)" stroke-width="2"/><circle cx="140.4" cy="46" r="3.8" fill="var(--hl)"/><circle cx="199.3" cy="26" r="3.8" fill="var(--hl)"/><circle cx="258.2" cy="46" r="3.8" fill="var(--hl)"/><circle cx="317.1" cy="46" r="3.8" fill="var(--hl)"/><circle cx="376.0" cy="46" r="3.8" fill="var(--er)"/><circle cx="434.9" cy="46" r="3.8" fill="var(--er)"/><circle cx="493.8" cy="26" r="3.8" fill="var(--er)"/><circle cx="552.7" cy="46" r="3.8" fill="var(--er)"/><circle cx="611.6" cy="26" r="3.8" fill="var(--er)"/><circle cx="670.4" cy="26" r="3.8" fill="var(--er)"/></svg></div><p class="rs">送ったのは0x41（'A'）→ <b class="er">0xA1（文字化け）</b>として受け取った。ストップビットはHighに見えたので、<b>エラーにならずに値だけ化ける</b></p></div><div class="p p2"><p>受信側の1ビットが送信側より短いので、読み取り（●）が少しずつ前にずれていく。赤い●は、となりのビットを読んでしまった点。</p><div class="wv"><svg viewBox="0 0 700 66" width="100%" role="img" aria-label="UARTの送信線の波形"><text x="4" y="42" font-size="11" font-weight="700" fill="var(--m)">TX→RX</text><line x1="111.0" x2="111.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="164.0" x2="164.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="217.0" x2="217.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="270.0" x2="270.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="323.0" x2="323.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="376.0" x2="376.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="429.0" x2="429.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="482.0" x2="482.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="535.0" x2="535.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="588.0" x2="588.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="641.0" x2="641.0" y1="8" y2="52" stroke="var(--ln)" stroke-dasharray="2 3"/><text x="137.5" y="16" font-size="9.5" text-anchor="middle" class="mu">S</text><text x="190.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b0</text><text x="243.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b1</text><text x="296.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b2</text><text x="349.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b3</text><text x="402.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b4</text><text x="455.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b5</text><text x="508.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b6</text><text x="561.5" y="16" font-size="9.5" text-anchor="middle" class="mu">b7</text><text x="614.5" y="16" font-size="9.5" text-anchor="middle" class="mu">P</text><path d="M58 26H111V46H164V26H217V46H270H323H376H429H482V26H535V46H588V26H694" fill="none" stroke="var(--m)" stroke-width="2"/><circle cx="135.1" cy="46" r="3.8" fill="var(--hl)"/><circle cx="183.3" cy="26" r="3.8" fill="var(--hl)"/><circle cx="231.5" cy="46" r="3.8" fill="var(--hl)"/><circle cx="279.6" cy="46" r="3.8" fill="var(--hl)"/><circle cx="327.8" cy="46" r="3.8" fill="var(--hl)"/><circle cx="376.0" cy="46" r="3.8" fill="var(--hl)"/><circle cx="424.2" cy="46" r="3.8" fill="var(--er)"/><circle cx="472.4" cy="46" r="3.8" fill="var(--er)"/><circle cx="520.5" cy="26" r="3.8" fill="var(--er)"/><circle cx="568.7" cy="46" r="3.8" fill="var(--er)"/></svg></div><p class="rs">送ったのは0x41（'A'）→ <b class="er">フレーミングエラー</b>：ストップビットのはずの位置がLowだった（受信側が「何かおかしい」と気づける）</p></div>
<div class="lg">●＝受信側が線を読んだ点（緑＝正しいビット、赤＝となりのビット）。S＝スタートビット、P＝ストップビット</div>
</div>
```

<!-- embed:baud:end -->

受信側は**スタートビットの立ち下がりでいったん時計を合わせ直す**が、そこから先は自分の時計だけで数える。
なので、ずれは後ろのビットほど大きくたまっていき、最後のほうで**となりのビットを読んでしまう**。

- **受信側が遅い**：読む位置がだんだん後ろにずれ、後半はとなりのビットを読んでしまう。最後はbit7のつもりでストップビット（High）を読み、`0x41` が `0xA1` に化けた。ストップビットを確かめる位置もHighだったので、**エラーにならずに値だけ化ける**
- **受信側が速い**：読む位置がだんだん前にずれ、ストップビットのつもりでbit7（Low）を読んでしまった。こちらは**フレーミングエラー**として気づける

1バイトごとに時計を合わせ直すので、少しのずれなら問題なく受け取れる。目安として、送受信の速さのずれが**数%以内**なら大丈夫なことが多い。

## つまずきポイント

### 文字化けしたら、まずボーレートと8N1を疑う

STEP 6のとおり、ボーレートがずれていると、エラーにならずに違う値が届くことがある。
ターミナルソフトに意味不明な文字が出たら、まず**ボーレートとデータ形式（8N1など）が両側でそろっているか**を確認しよう。

### TXとTXをつないでいないか

自分のTXは相手の**RX**につなぐ。TX同士をつなぐと、どちらも送ろうとするだけで何も届かない。
基板のシルク印刷が「相手側から見た名前」になっていることもあるので、データシートで向きを確認しよう。

### GNDをつないでいるか

UARTの線の電圧は、GNDを基準にしたHigh/Low。別々の電源で動く機器同士をつなぐときは、**GNDも必ずつなぐ**。

### 電圧レベルが合っているか

マイコンのUARTは3.3Vや5Vの電圧で動く。3.3Vのマイコンに5VのTXを直接つなぐと壊れることがある。
また、パソコンの古い「RS-232C」ポートはUARTと同じ形式でも電圧がまったく違う（±数V〜十数V）ので、そのままつないではいけない。USB-シリアル変換モジュールを使おう。

## まとめ

6つのステップを振り返る。

1. **線は2本、クロックはなし**：TXを相手のRXへ。お互いが同じボーレートで時間を数える
2. **待機はHigh、スタートビットで始まる**：立ち下がりが時間を数え始める基準
3. **受信側はビットの真ん中で読む**：半ビット待ってから、1ビットごとに読む
4. **データはLSBファーストで8ビット**：波形は値を逆から読んだ形になる
5. **ストップビットで締める**：Highを確かめて受信完了。合計10ビットでひと組（8N1）
6. **ボーレートがずれると文字化けする**：ずれは後ろのビットほどたまる

UARTは線2本・ルールも単純だが、「クロックの代わりに、スタートビットで時計を合わせて、ビットの真ん中を読む」というイメージを持つだけで、文字化けやエラーの原因がだいぶ考えやすくなる。
デモを1ステップずつ進めながら、手元のマイコンの設定と見比べてみてほしい。
