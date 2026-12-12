---
title: "【図解】CAN入門：フレーム構造とアービトレーションを動くタイミングチャートで理解する"
emoji: "🚗"
type: "tech" # tech: 技術記事 / idea: アイデア
topics: ["can", "車載", "組み込み", "マイコン", "初心者"]
published: true
---

:::message
この記事は、**車載・組み込みで使われる通信を、初心者向けに1ステップずつ理解する**シリーズの「車両ネットワーク編」の1本。
「まずはイメージをつかむこと」を優先しているので、電気的な条件や例外的な動きなど、細かい仕様は省いたり単純化したりしている。
実際に回路やプログラムを作るときは、使う部品のデータシートや規格書もあわせて確認してほしい。

シリーズ全体の地図は「[【図解】車載・組み込み通信入門](https://zenn.dev/mtwtom/articles/mtwtom-embedded-communication-overview)」にまとめている。
:::

## はじめに

CAN（Controller Area Network）は、車の中のECU（電子制御ユニット）間をつなぐ、車載通信の主役。
エンジン、ブレーキ、メーター、エアコンなど、数十個のECUが、2本の線を共有して情報をやりとりしている。

チップ間通信編で見たUART・I2C・SPIと比べると、CANには「ノイズの多い車の中で、たくさんのECUが、確実に話す」ためのしくみがたくさん入っている。
差動信号、ドミナントとレセシブ、ビットスタッフィング、ACK、アービトレーション...と、初めて聞く言葉も多いと思う。

そこで、1ステップずつ進められるCANのアニメーションを作ってみた。この記事では、それを触りながらCANの1フレームの送信と、2台が同時に送り始めたときの動き（アービトレーション）を**8つのステップ**に分けて追いかける。

### こんな人向け

- 車載ソフトや組み込みの仕事でCANに触れることになったが、線の上で何が起きているかはよくわかっていない
- 「ドミナント」「レセシブ」「アービトレーション」という言葉を見たことはあるが、説明できない
- CANのIDは「宛先」だと思っている

前提知識は「デジタル信号にはHigh（1）とLow（0）がある」くらいでOK。チップ間通信編の[I2Cの記事](https://zenn.dev/mtwtom/articles/mtwtom-i2c-beginner-step-by-step)を読んでいると、似ているところと違うところが見えておもしろい。

### この記事を読み終えるとわかること

1. CANが、なぜ2本の線の「電圧差」で信号を送るのか
2. 1フレームが、どんな部品（SOF・ID・制御・データ・CRC・ACK・EOF）でできているか
3. IDが「宛先」ではなく「メッセージの名前」であること
4. 2台が同時に送り始めても、データが壊れずに片方が勝つしくみ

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
#s0:checked~.w .k0,#s1:checked~.w .k1,#s2:checked~.w .k2,#s3:checked~.w .k3,#s4:checked~.w .k4,#s5:checked~.w .k5,#s6:checked~.w .k6,#s7:checked~.w .k7,#s8:checked~.w .k8{visibility:visible}
#pl:checked~.w .f,#pl:checked~.w .g,#pl:checked~.w .cv{animation:fr 8.1s step-end infinite;animation-delay:calc((var(--i) - 9) * 0.9s)}
@keyframes fr{0%{visibility:visible}11.111%,100%{visibility:hidden}}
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
#s0:checked~.w .dt label:nth-child(1),#s1:checked~.w .dt label:nth-child(2),#s2:checked~.w .dt label:nth-child(3),#s3:checked~.w .dt label:nth-child(4),#s4:checked~.w .dt label:nth-child(5),#s5:checked~.w .dt label:nth-child(6),#s6:checked~.w .dt label:nth-child(7),#s7:checked~.w .dt label:nth-child(8),#s8:checked~.w .dt label:nth-child(9){background:var(--m)}
.md{display:grid;grid-template-columns:minmax(0,390px) 1fr;gap:10px;align-items:start}
.bk{background:var(--card);border:1px solid var(--ln);border-radius:8px;display:block;width:100%;height:auto}
.f{display:grid;gap:6px;align-content:start}
.hd{display:flex;gap:8px;align-items:baseline;font-size:14px}
.no{font-size:11px;color:var(--mu);font-variant-numeric:tabular-nums}
.msg{margin:0}
.cv{position:absolute;top:0;bottom:0;right:0;background:color-mix(in srgb,var(--card) 82%,transparent);border-left:2px solid var(--hl)}
@container (max-width:560px){.md{grid-template-columns:1fr}}
.bx{fill:var(--bg);stroke-width:1.5}.bx.a{stroke:var(--m)}.bx.b,.bx.c{stroke:var(--s)}
.res{fill:var(--card);stroke:var(--mu)}.rl{stroke:var(--mu);stroke-width:1.2}
.drop{fill:none;stroke:var(--ln);stroke-width:1.5}
.bus{stroke-width:3}.bus.h{stroke:var(--c)}.bus.l{stroke:var(--hl)}.bus.idle{opacity:.45;stroke-width:2}
.pull{fill:none;stroke-width:3}.pull.a{stroke:var(--m)}.pull.r{stroke:var(--s)}
svg .ta{fill:var(--m);font-weight:700}svg .tr{fill:var(--s);font-weight:700}svg .lr{fill:var(--s);font-weight:700}
svg .ok{fill:var(--hl);font-weight:700}
.stf{fill:var(--x);opacity:.28}.ackb{fill:var(--s);opacity:.22}</style>
<input type="radio" name="st" id="s0" checked><input type="radio" name="st" id="s1"><input type="radio" name="st" id="s2"><input type="radio" name="st" id="s3"><input type="radio" name="st" id="s4"><input type="radio" name="st" id="s5"><input type="radio" name="st" id="s6"><input type="radio" name="st" id="s7"><input type="radio" name="st" id="s8"><input type="checkbox" id="pl">
<div class="w">
<div class="ct"><label class="bn pl" for="pl"></label><div class="st"><div class="nv k k0"><span class="bn off">◀ 戻る</span><label class="bn pr" for="s1">進む ▶</label></div><div class="nv k k1"><label class="bn" for="s0">◀ 戻る</label><label class="bn pr" for="s2">進む ▶</label></div><div class="nv k k2"><label class="bn" for="s1">◀ 戻る</label><label class="bn pr" for="s3">進む ▶</label></div><div class="nv k k3"><label class="bn" for="s2">◀ 戻る</label><label class="bn pr" for="s4">進む ▶</label></div><div class="nv k k4"><label class="bn" for="s3">◀ 戻る</label><label class="bn pr" for="s5">進む ▶</label></div><div class="nv k k5"><label class="bn" for="s4">◀ 戻る</label><label class="bn pr" for="s6">進む ▶</label></div><div class="nv k k6"><label class="bn" for="s5">◀ 戻る</label><label class="bn pr" for="s7">進む ▶</label></div><div class="nv k k7"><label class="bn" for="s6">◀ 戻る</label><label class="bn pr" for="s8">進む ▶</label></div><div class="nv k k8"><label class="bn" for="s7">◀ 戻る</label><span class="bn off">進む ▶</span></div></div><label class="bn" for="s0">リセット</label><div class="dt"><label for="s0" title="1"></label><label for="s1" title="2"></label><label for="s2" title="3"></label><label for="s3" title="4"></label><label for="s4" title="5"></label><label for="s5" title="6"></label><label for="s6" title="7"></label><label for="s7" title="8"></label><label for="s8" title="9"></label></div></div>
<div class="md"><svg class="bk" viewBox="0 0 392 166" role="img" aria-label="CANバスにつながった3台のECUと、CAN_H・CAN_L・終端抵抗"><path d="M40 40V43M40 53V56" class="rl"/><rect x="36" y="43" width="8" height="10" rx="1" class="res"/><text x="40" y="68" font-size="8" text-anchor="middle" class="mu">120Ω</text><path d="M352 40V43M352 53V56" class="rl"/><rect x="348" y="43" width="8" height="10" rx="1" class="res"/><text x="352" y="68" font-size="8" text-anchor="middle" class="mu">120Ω</text><text x="4" y="43" font-size="9" font-weight="700" fill="var(--c)">CAN_H</text><text x="4" y="59" font-size="9" font-weight="700" fill="var(--hl)">CAN_L</text><text x="131" y="68" font-size="8" text-anchor="middle" class="mu jp">より線（2本をねじった線）</text><rect x="8" y="88" width="118" height="70" rx="8" class="bx a"/><text x="16" y="103" class="nm">ECU A</text><text x="118" y="103" text-anchor="end" font-size="9" class="mu jp">車速を送る</text><path d="M61 40V88M73 56V88" class="drop"/><rect x="136" y="88" width="118" height="70" rx="8" class="bx b"/><text x="144" y="103" class="nm">ECU B</text><text x="246" y="103" text-anchor="end" font-size="9" class="mu jp">メーター</text><path d="M189 40V88M201 56V88" class="drop"/><rect x="264" y="88" width="118" height="70" rx="8" class="bx c"/><text x="272" y="103" class="nm">ECU C</text><text x="374" y="103" text-anchor="end" font-size="9" class="mu jp">エアコン</text><path d="M317 40V88M329 56V88" class="drop"/><g class="g k k0" style="--i:0"><text x="196" y="14" text-anchor="middle" font-size="9.5" class="jp">いま：だれも送っていない（レセシブ）</text><path d="M40 40H352" class="bus h idle"/><path d="M40 56H352" class="bus l idle"/><text x="196" y="30" text-anchor="middle" font-size="8.5" class="mu jp">レセシブ：CAN_H・CAN_Lとも約2.5V（差 0V）</text><text x="16" y="128" font-size="9.5" class="jp">送りたいデータあり</text><text x="144" y="128" font-size="9.5" class="jp">見張り中</text><text x="272" y="128" font-size="9.5" class="jp">見張り中</text></g><g class="g k k1" style="--i:1"><text x="196" y="14" text-anchor="middle" font-size="9.5" class="jp">いま：SOF：ドミナント（0）1ビット</text><path d="M40 40H352" class="bus h a"/><path d="M40 56H352" class="bus l a"/><text x="196" y="30" text-anchor="middle" font-size="8.5" class="jp ta">ドミナント：CAN_H 約3.5V／CAN_L 約1.5V（差 約2V）</text><path d="M61 40V88M73 56V88" class="pull a"/><text x="16" y="128" font-size="9.5" class="jp">送信開始</text><text x="16" y="146" font-size="8.5" class="mu jp">送信中：フレーム</text><text x="144" y="128" font-size="9.5" class="jp">SOF検出</text><text x="144" y="146" font-size="8.5" class="mu jp">受信中</text><text x="272" y="128" font-size="9.5" class="jp">SOF検出</text><text x="272" y="146" font-size="8.5" class="mu jp">受信中</text></g><g class="g k k2" style="--i:2"><text x="196" y="14" text-anchor="middle" font-size="9.5" class="jp">いま：ID：0x123（11ビット）</text><path d="M40 40H352" class="bus h a"/><path d="M40 56H352" class="bus l a"/><text x="196" y="30" text-anchor="middle" font-size="8.5" class="jp ta">ドミナント：CAN_H 約3.5V／CAN_L 約1.5V（差 約2V）</text><path d="M61 40V88M73 56V88" class="pull a"/><text x="16" y="128" font-size="9.5" class="jp">ID 0x123 送信</text><text x="16" y="146" font-size="8.5" class="mu jp">送信中：フレーム</text><text x="144" y="128" font-size="9.5" class="jp ok">0x123＝車速 → 使う</text><text x="144" y="146" font-size="8.5" class="mu jp">受信中</text><text x="272" y="128" font-size="9.5" class="jp">0x123 → 使わない</text><text x="272" y="146" font-size="8.5" class="mu jp">受信中</text></g><g class="g k k3" style="--i:3"><text x="196" y="14" text-anchor="middle" font-size="9.5" class="jp">いま：RTR・IDE・r0・DLC＝1</text><path d="M40 40H352" class="bus h a"/><path d="M40 56H352" class="bus l a"/><text x="196" y="30" text-anchor="middle" font-size="8.5" class="jp ta">ドミナント：CAN_H 約3.5V／CAN_L 約1.5V（差 約2V）</text><path d="M61 40V88M73 56V88" class="pull a"/><text x="16" y="128" font-size="9.5" class="jp">DLC＝1バイト</text><text x="16" y="146" font-size="8.5" class="mu jp">送信中：フレーム</text><text x="144" y="128" font-size="9.5" class="jp">1バイト来る</text><text x="144" y="146" font-size="8.5" class="mu jp">受信中</text><text x="272" y="128" font-size="9.5" class="jp">1バイト来る</text><text x="272" y="146" font-size="8.5" class="mu jp">受信中</text></g><g class="g k k4" style="--i:4"><text x="196" y="14" text-anchor="middle" font-size="9.5" class="jp">いま：データ：0x5A（90）</text><path d="M40 40H352" class="bus h a"/><path d="M40 56H352" class="bus l a"/><text x="196" y="30" text-anchor="middle" font-size="8.5" class="jp ta">ドミナント：CAN_H 約3.5V／CAN_L 約1.5V（差 約2V）</text><path d="M61 40V88M73 56V88" class="pull a"/><text x="16" y="128" font-size="9.5" class="jp">0x5A 送信</text><text x="16" y="146" font-size="8.5" class="mu jp">送信中：フレーム</text><text x="144" y="128" font-size="9.5" class="jp ok">車速 90km/h</text><text x="144" y="146" font-size="8.5" class="mu jp">受信中</text><text x="272" y="128" font-size="9.5" class="jp">（受け取るだけ）</text><text x="272" y="146" font-size="8.5" class="mu jp">受信中</text></g><g class="g k k5" style="--i:5"><text x="196" y="14" text-anchor="middle" font-size="9.5" class="jp">いま：CRC：0x0499（15ビット）</text><path d="M40 40H352" class="bus h a"/><path d="M40 56H352" class="bus l a"/><text x="196" y="30" text-anchor="middle" font-size="8.5" class="jp ta">ドミナント：CAN_H 約3.5V／CAN_L 約1.5V（差 約2V）</text><path d="M61 40V88M73 56V88" class="pull a"/><text x="16" y="128" font-size="9.5" class="jp">CRC 送信</text><text x="16" y="146" font-size="8.5" class="mu jp">送信中：フレーム</text><text x="144" y="128" font-size="9.5" class="jp ok">計算して照合 OK</text><text x="144" y="146" font-size="8.5" class="mu jp">受信中</text><text x="272" y="128" font-size="9.5" class="jp ok">計算して照合 OK</text><text x="272" y="146" font-size="8.5" class="mu jp">受信中</text></g><g class="g k k6" style="--i:6"><text x="196" y="14" text-anchor="middle" font-size="9.5" class="jp">いま：ACK：受信した全員がドミナント</text><path d="M40 40H352" class="bus h r"/><path d="M40 56H352" class="bus l r"/><text x="196" y="30" text-anchor="middle" font-size="8.5" class="jp tr">ドミナント：CAN_H 約3.5V／CAN_L 約1.5V（差 約2V）</text><text x="16" y="128" font-size="9.5" class="jp ok">ACKを確認</text><text x="16" y="146" font-size="8.5" class="mu jp">送信中：レセシブで待つ</text><path d="M189 40V88M201 56V88" class="pull r"/><text x="144" y="128" font-size="9.5" class="jp ok">ACKを出す</text><path d="M317 40V88M329 56V88" class="pull r"/><text x="272" y="128" font-size="9.5" class="jp ok">ACKを出す</text></g><g class="g k k7" style="--i:7"><text x="196" y="14" text-anchor="middle" font-size="9.5" class="jp">いま：ACKデリミタ＋EOF：レセシブ7ビット</text><path d="M40 40H352" class="bus h idle"/><path d="M40 56H352" class="bus l idle"/><text x="196" y="30" text-anchor="middle" font-size="8.5" class="mu jp">レセシブ：CAN_H・CAN_Lとも約2.5V（差 0V）</text><text x="16" y="128" font-size="9.5" class="jp ok">送信完了</text><text x="16" y="146" font-size="8.5" class="mu jp">送信中：フレーム</text><text x="144" y="128" font-size="9.5" class="jp ok">受信完了</text><text x="144" y="146" font-size="8.5" class="mu jp">受信中</text><text x="272" y="128" font-size="9.5" class="jp ok">受信完了</text><text x="272" y="146" font-size="8.5" class="mu jp">受信中</text></g><g class="g k k8" style="--i:8"><text x="196" y="14" text-anchor="middle" font-size="9.5" class="jp">いま：だれも送っていない（レセシブ）</text><path d="M40 40H352" class="bus h idle"/><path d="M40 56H352" class="bus l idle"/><text x="196" y="30" text-anchor="middle" font-size="8.5" class="mu jp">レセシブ：CAN_H・CAN_Lとも約2.5V（差 0V）</text><text x="144" y="128" font-size="9.5" class="jp ok">車速 90km/h を表示</text></g></svg><div class="st"><div class="f k k0" style="--i:0"><div class="hd"><span class="no">1/9</span><b>待機</b></div><p class="msg">だれも送っていないとき、CAN_HとCAN_Lはどちらも約2.5Vで、<b>電圧差がない</b>。これが<b>レセシブ（1）</b>。ECUはみんな、バスが静かかどうかを見張っている。</p></div><div class="f k k1" style="--i:1"><div class="hd"><span class="no">2/9</span><b>SOF（スタート）</b></div><p class="msg">ECU Aが、1ビットだけ<b>ドミナント（0）</b>を出した。CAN_Hが上がり、CAN_Lが下がって、2本の線に<b>電圧差</b>ができる。これがSOF（Start Of Frame）＝「今から送るよ」の合図。全員がここでタイミングを合わせる。</p></div><div class="f k k2" style="--i:2"><div class="hd"><span class="no">3/9</span><b>ID（だれの・何のメッセージか）</b></div><p class="msg">次の11ビットが<b>ID</b>（0x123）。I2Cのアドレスとちがって<b>宛先ではなく、メッセージの名前</b>。「0x123は車速」と決めておき、受け取った側が「自分に必要か」を判断する。</p></div><div class="f k k3" style="--i:3"><div class="hd"><span class="no">4/9</span><b>制御（データの長さ）</b></div><p class="msg">RTR・IDE・r0の3ビット（どれも0）のあと、4ビットの<b>DLC</b>でデータの長さ（今回は1バイト）を伝える。0が5個続いたので、送信側が<b>反対の1を1つはさんだ</b>。これが<b>スタッフビット</b>（波形のピンク）。受信側は自動で取り除く。</p></div><div class="f k k4" style="--i:4"><div class="hd"><span class="no">5/9</span><b>データ</b></div><p class="msg">本題のデータ。今回は0x5A＝90（車速 90km/h）の1バイト。CANは<b>MSBファースト</b>で送る。1フレームに最大8バイトまで入れられる。</p></div><div class="f k k5" style="--i:5"><div class="hd"><span class="no">6/9</span><b>CRC（壊れていないかの確認用）</b></div><p class="msg">ここまでのビットから計算した<b>CRC</b>（15ビット、今回は0x0499）を送る。受信側も同じ計算をして、一致すれば「途中で壊れていない」とわかる。最後の1ビット（CRCデリミタ）はレセシブ。この区間には<b>スタッフビット</b>が1個入っている（波形のピンク）。</p></div><div class="f k k6" style="--i:6"><div class="hd"><span class="no">7/9</span><b>ACK（受け取ったよ）</b></div><p class="msg">ACKスロットでは、送信側はレセシブ（1）のまま。CRCまで正しく受け取れたECUが<b>全員</b>、ドミナント（0）を出して上書きする。車速を使わないECU Cも返事をする点に注目。ここだけ橙＝受信側が線を動かしている。</p></div><div class="f k k7" style="--i:7"><div class="hd"><span class="no">8/9</span><b>EOF（おしまい）</b></div><p class="msg">ACKデリミタ（1ビット）と<b>EOF</b>（End Of Frame、7ビット）は、どれもレセシブ。ふだんのビットはスタッフィングで「同じ値は5個まで」なので、<b>1が7個続く</b>のはフレームの終わりだけ。</p></div><div class="f k k8" style="--i:8"><div class="hd"><span class="no">9/9</span><b>完了</b></div><p class="msg">フレームのあとは、3ビットの休み（インターミッション）をはさんでバスが空く。次はどのECUが送り始めてもいい。</p></div></div></div>
<div class="wv"><svg viewBox="0 0 700 84" width="100%" role="img" aria-label="CAN_HとCAN_Lの波形"><text x="4" y="24" font-size="10" font-weight="700" fill="var(--c)">CAN_H</text><text x="4" y="56" font-size="10" font-weight="700" fill="var(--hl)">CAN_L</text><text x="4" y="78" font-size="8" class="mu jp">ビット</text><rect x="262.8" y="14" width="10.8" height="64" class="stf"/><rect x="424.5" y="14" width="10.8" height="64" class="stf"/><rect x="564.6" y="14" width="10.8" height="64" class="ackb"/><line x1="79.6" x2="79.6" y1="4" y2="70" stroke="var(--ln)" stroke-dasharray="2 3"/><text x="84.9" y="10" font-size="8.5" text-anchor="middle" class="mu">SOF</text><line x1="90.3" x2="90.3" y1="4" y2="70" stroke="var(--ln)" stroke-dasharray="2 3"/><text x="149.6" y="10" font-size="8.5" text-anchor="middle" class="mu">ID 0x123</text><line x1="208.9" x2="208.9" y1="4" y2="70" stroke="var(--ln)" stroke-dasharray="2 3"/><text x="252.0" y="10" font-size="8.5" text-anchor="middle" class="mu">制御</text><line x1="295.2" x2="295.2" y1="4" y2="70" stroke="var(--ln)" stroke-dasharray="2 3"/><text x="338.3" y="10" font-size="8.5" text-anchor="middle" class="mu">データ 0x5A</text><line x1="381.4" x2="381.4" y1="4" y2="70" stroke="var(--ln)" stroke-dasharray="2 3"/><text x="467.6" y="10" font-size="8.5" text-anchor="middle" class="mu">CRC</text><line x1="553.9" x2="553.9" y1="4" y2="70" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="564.6" x2="564.6" y1="4" y2="70" stroke="var(--ln)" stroke-dasharray="2 3"/><text x="570.0" y="10" font-size="8.5" text-anchor="middle" class="lr">ACK</text><line x1="575.4" x2="575.4" y1="4" y2="70" stroke="var(--ln)" stroke-dasharray="2 3"/><line x1="586.2" x2="586.2" y1="4" y2="70" stroke="var(--ln)" stroke-dasharray="2 3"/><text x="623.9" y="10" font-size="8.5" text-anchor="middle" class="mu">EOF</text><path d="M58 36H79.6V20H90.3H101.1H111.9V36H122.7V20H133.5H144.2V36H155V20H165.8H176.6H187.4V36H198.1H208.9V20H219.7H230.5H241.3H252H262.8V36H273.6V20H284.4V36H295.2V20H305.9V36H316.7V20H327.5V36H338.3H349.1V20H359.8V36H370.6V20H381.4H392.2H402.9H413.7H424.5V36H435.3H446.1V20H456.8H467.6V36H478.4V20H489.2H500V36H510.7H521.5V20H532.3H543.1V36H553.9H564.6V20H575.4V36H586.2H597H607.8H618.5H629.3H640.1H650.9H661.7H694" fill="none" stroke="var(--c)" stroke-width="2"/><path d="M58 36H79.6V52H90.3H101.1H111.9V36H122.7V52H133.5H144.2V36H155V52H165.8H176.6H187.4V36H198.1H208.9V52H219.7H230.5H241.3H252H262.8V36H273.6V52H284.4V36H295.2V52H305.9V36H316.7V52H327.5V36H338.3H349.1V52H359.8V36H370.6V52H381.4H392.2H402.9H413.7H424.5V36H435.3H446.1V52H456.8H467.6V36H478.4V52H489.2H500V36H510.7H521.5V52H532.3H543.1V36H553.9H564.6V52H575.4V36H586.2H597H607.8H618.5H629.3H640.1H650.9H661.7H694" fill="none" stroke="var(--hl)" stroke-width="2"/><text x="84.9 95.7 106.5 117.3 128.1 138.8 149.6 160.4 171.2 182.0 192.7 203.5 214.3 225.1 235.9 246.6 257.4 268.2 279.0 289.8 300.5 311.3 322.1 332.9 343.7 354.4 365.2 376.0 386.8 397.6 408.3 419.1 429.9 440.7 451.5 462.2 473.0 483.8 494.6 505.4 516.1 526.9 537.7 548.5 559.3 570.0 580.8 591.6 602.4 613.2 623.9 634.7 645.5 656.3" y="78" font-size="7.5" text-anchor="middle" class="mu">000100100011000001010101101000001100100110011011111111</text></svg><div><div class="cv k k0" style="--i:0;left:10.44%"></div><div class="cv k k1" style="--i:1;left:12.91%"></div><div class="cv k k2" style="--i:2;left:29.85%"></div><div class="cv k k3" style="--i:3;left:42.16%"></div><div class="cv k k4" style="--i:4;left:54.48%"></div><div class="cv k k5" style="--i:5;left:80.66%"></div><div class="cv k k6" style="--i:6;left:82.20%"></div><div class="cv k k7" style="--i:7;left:94.52%"></div><div class="cv k k8" style="--i:8;left:100.00%"></div></div></div>
<div class="lg">標準フォーマット（11ビットID）のデータフレーム／青＝ECU Aが動かす、橙＝受信側が動かす（ACK）／ピンクの帯＝スタッフビット／下の数字＝線に流れるビット（0＝ドミナント）</div>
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

- 上段の左：**CANバス**（CAN_HとCAN_Lの2本の線、両端の終端抵抗）と、それにつながった3台のECU。線を動かしているECUの線が太く光る
- 上段の右：今のステップで何が起きたかの説明（スマホでは図の下）
- 下段：タイミングチャート。CAN_HとCAN_Lの電圧。2本が開いているところがドミナント（0）、重なっているところがレセシブ（1）。いちばん下の数字は線に流れるビット

:::message
このデモは、**ECU Aが、ID `0x123`（車速）のメッセージで、`0x5A`（90km/h）を1バイト送る**様子を、フィールド（部品）ごとに動かしている。ECU B（メーター）とECU C（エアコン）は受信側。STEP 2〜7はこのデモで進める。
:::

## STEP 1：2本の線の「差」で送る（差動信号）

CANの線は、**CAN_H**と**CAN_L**の2本。この2本をねじり合わせた**より線**に、すべてのECUがぶら下がっている（バス）。

| 状態 | CAN_H | CAN_L | 差（H−L） | 意味 |
| --- | --- | --- | --- | --- |
| **ドミナント** | 約3.5V | 約1.5V | 約2V | **0** |
| **レセシブ** | 約2.5V | 約2.5V | 約0V | **1** |

UARTやI2Cは、1本の線の電圧（GNDとの差）でHigh/Lowを決めていた。CANは、**2本の線の電圧の差**で0/1を決める。これを**差動信号**と呼ぶ。

なぜわざわざ2本使うのか。下のタブで、ノイズが乗ったときの様子を比べてみよう。

<!-- embed:noise:start -->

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
#t0:checked~.w .tb label:nth-child(1),#t1:checked~.w .tb label:nth-child(2){background:var(--m);border-color:var(--m);color:#fff}
#t0:checked~.w .tb label:nth-child(1) small,#t1:checked~.w .tb label:nth-child(2) small{color:#fff}
.p{display:none}
#t0:checked~.w .p0,#t1:checked~.w .p1{display:block}
.p p{margin:0 0 6px}</style>
<input type="radio" name="tb" id="t0" checked><input type="radio" name="tb" id="t1">
<div class="w">
<div class="tb"><label for="t0">ノイズなし<small>きれいな波形</small></label><label for="t1">ノイズあり<small>2本に同じノイズ</small></label></div>
<div class="p p0"><p>ドミナント（0）でCAN_Hが上がりCAN_Lが下がる。レセシブ（1）のときは2本とも約2.5Vで、線が重なって1本に見える。受信側が見ているのは<b>2本の差</b>（下の青）。</p><div class="wv"><svg viewBox="0 0 700 150" width="100%" role="img" aria-label="CAN_HとCAN_L、その差"><text x="4" y="32" font-size="10" font-weight="700" fill="var(--c)">CAN_H</text><text x="4" y="60" font-size="10" font-weight="700" fill="var(--hl)">CAN_L</text><text x="101.0" y="10" font-size="9" text-anchor="middle" class="mu">1</text><text x="163.0" y="10" font-size="9" text-anchor="middle" class="mu">0</text><text x="225.0" y="10" font-size="9" text-anchor="middle" class="mu">0</text><text x="287.0" y="10" font-size="9" text-anchor="middle" class="mu">1</text><text x="349.0" y="10" font-size="9" text-anchor="middle" class="mu">0</text><text x="411.0" y="10" font-size="9" text-anchor="middle" class="mu">1</text><text x="473.0" y="10" font-size="9" text-anchor="middle" class="mu">1</text><text x="535.0" y="10" font-size="9" text-anchor="middle" class="mu">0</text><text x="597.0" y="10" font-size="9" text-anchor="middle" class="mu">1</text><text x="659.0" y="10" font-size="9" text-anchor="middle" class="mu">1</text><path d="M70.0 43.0L74.4 43.0L78.9 43.0L83.3 43.0L87.7 43.0L92.1 43.0L96.6 43.0L101.0 43.0L105.4 43.0L109.9 43.0L114.3 43.0L118.7 43.0L123.1 43.0L127.6 43.0L132.0 29.0L136.4 29.0L140.9 29.0L145.3 29.0L149.7 29.0L154.1 29.0L158.6 29.0L163.0 29.0L167.4 29.0L171.9 29.0L176.3 29.0L180.7 29.0L185.1 29.0L189.6 29.0L194.0 29.0L198.4 29.0L202.9 29.0L207.3 29.0L211.7 29.0L216.1 29.0L220.6 29.0L225.0 29.0L229.4 29.0L233.9 29.0L238.3 29.0L242.7 29.0L247.1 29.0L251.6 29.0L256.0 43.0L260.4 43.0L264.9 43.0L269.3 43.0L273.7 43.0L278.1 43.0L282.6 43.0L287.0 43.0L291.4 43.0L295.9 43.0L300.3 43.0L304.7 43.0L309.1 43.0L313.6 43.0L318.0 29.0L322.4 29.0L326.9 29.0L331.3 29.0L335.7 29.0L340.1 29.0L344.6 29.0L349.0 29.0L353.4 29.0L357.9 29.0L362.3 29.0L366.7 29.0L371.1 29.0L375.6 29.0L380.0 43.0L384.4 43.0L388.9 43.0L393.3 43.0L397.7 43.0L402.1 43.0L406.6 43.0L411.0 43.0L415.4 43.0L419.9 43.0L424.3 43.0L428.7 43.0L433.1 43.0L437.6 43.0L442.0 43.0L446.4 43.0L450.9 43.0L455.3 43.0L459.7 43.0L464.1 43.0L468.6 43.0L473.0 43.0L477.4 43.0L481.9 43.0L486.3 43.0L490.7 43.0L495.1 43.0L499.6 43.0L504.0 29.0L508.4 29.0L512.9 29.0L517.3 29.0L521.7 29.0L526.1 29.0L530.6 29.0L535.0 29.0L539.4 29.0L543.9 29.0L548.3 29.0L552.7 29.0L557.1 29.0L561.6 29.0L566.0 43.0L570.4 43.0L574.9 43.0L579.3 43.0L583.7 43.0L588.1 43.0L592.6 43.0L597.0 43.0L601.4 43.0L605.9 43.0L610.3 43.0L614.7 43.0L619.1 43.0L623.6 43.0L628.0 43.0L632.4 43.0L636.9 43.0L641.3 43.0L645.7 43.0L650.1 43.0L654.6 43.0L659.0 43.0L663.4 43.0L667.9 43.0L672.3 43.0L676.7 43.0L681.1 43.0L685.6 43.0L690.0 43.0" fill="none" stroke="var(--c)" stroke-width="2"/><path d="M70.0 43.0L74.4 43.0L78.9 43.0L83.3 43.0L87.7 43.0L92.1 43.0L96.6 43.0L101.0 43.0L105.4 43.0L109.9 43.0L114.3 43.0L118.7 43.0L123.1 43.0L127.6 43.0L132.0 57.0L136.4 57.0L140.9 57.0L145.3 57.0L149.7 57.0L154.1 57.0L158.6 57.0L163.0 57.0L167.4 57.0L171.9 57.0L176.3 57.0L180.7 57.0L185.1 57.0L189.6 57.0L194.0 57.0L198.4 57.0L202.9 57.0L207.3 57.0L211.7 57.0L216.1 57.0L220.6 57.0L225.0 57.0L229.4 57.0L233.9 57.0L238.3 57.0L242.7 57.0L247.1 57.0L251.6 57.0L256.0 43.0L260.4 43.0L264.9 43.0L269.3 43.0L273.7 43.0L278.1 43.0L282.6 43.0L287.0 43.0L291.4 43.0L295.9 43.0L300.3 43.0L304.7 43.0L309.1 43.0L313.6 43.0L318.0 57.0L322.4 57.0L326.9 57.0L331.3 57.0L335.7 57.0L340.1 57.0L344.6 57.0L349.0 57.0L353.4 57.0L357.9 57.0L362.3 57.0L366.7 57.0L371.1 57.0L375.6 57.0L380.0 43.0L384.4 43.0L388.9 43.0L393.3 43.0L397.7 43.0L402.1 43.0L406.6 43.0L411.0 43.0L415.4 43.0L419.9 43.0L424.3 43.0L428.7 43.0L433.1 43.0L437.6 43.0L442.0 43.0L446.4 43.0L450.9 43.0L455.3 43.0L459.7 43.0L464.1 43.0L468.6 43.0L473.0 43.0L477.4 43.0L481.9 43.0L486.3 43.0L490.7 43.0L495.1 43.0L499.6 43.0L504.0 57.0L508.4 57.0L512.9 57.0L517.3 57.0L521.7 57.0L526.1 57.0L530.6 57.0L535.0 57.0L539.4 57.0L543.9 57.0L548.3 57.0L552.7 57.0L557.1 57.0L561.6 57.0L566.0 43.0L570.4 43.0L574.9 43.0L579.3 43.0L583.7 43.0L588.1 43.0L592.6 43.0L597.0 43.0L601.4 43.0L605.9 43.0L610.3 43.0L614.7 43.0L619.1 43.0L623.6 43.0L628.0 43.0L632.4 43.0L636.9 43.0L641.3 43.0L645.7 43.0L650.1 43.0L654.6 43.0L659.0 43.0L663.4 43.0L667.9 43.0L672.3 43.0L676.7 43.0L681.1 43.0L685.6 43.0L690.0 43.0" fill="none" stroke="var(--hl)" stroke-width="2"/><text x="4" y="128" font-size="10" font-weight="700" class="jp">差 H−L</text><path d="M70.0 136.0L74.4 136.0L78.9 136.0L83.3 136.0L87.7 136.0L92.1 136.0L96.6 136.0L101.0 136.0L105.4 136.0L109.9 136.0L114.3 136.0L118.7 136.0L123.1 136.0L127.6 136.0L132.0 108.0L136.4 108.0L140.9 108.0L145.3 108.0L149.7 108.0L154.1 108.0L158.6 108.0L163.0 108.0L167.4 108.0L171.9 108.0L176.3 108.0L180.7 108.0L185.1 108.0L189.6 108.0L194.0 108.0L198.4 108.0L202.9 108.0L207.3 108.0L211.7 108.0L216.1 108.0L220.6 108.0L225.0 108.0L229.4 108.0L233.9 108.0L238.3 108.0L242.7 108.0L247.1 108.0L251.6 108.0L256.0 136.0L260.4 136.0L264.9 136.0L269.3 136.0L273.7 136.0L278.1 136.0L282.6 136.0L287.0 136.0L291.4 136.0L295.9 136.0L300.3 136.0L304.7 136.0L309.1 136.0L313.6 136.0L318.0 108.0L322.4 108.0L326.9 108.0L331.3 108.0L335.7 108.0L340.1 108.0L344.6 108.0L349.0 108.0L353.4 108.0L357.9 108.0L362.3 108.0L366.7 108.0L371.1 108.0L375.6 108.0L380.0 136.0L384.4 136.0L388.9 136.0L393.3 136.0L397.7 136.0L402.1 136.0L406.6 136.0L411.0 136.0L415.4 136.0L419.9 136.0L424.3 136.0L428.7 136.0L433.1 136.0L437.6 136.0L442.0 136.0L446.4 136.0L450.9 136.0L455.3 136.0L459.7 136.0L464.1 136.0L468.6 136.0L473.0 136.0L477.4 136.0L481.9 136.0L486.3 136.0L490.7 136.0L495.1 136.0L499.6 136.0L504.0 108.0L508.4 108.0L512.9 108.0L517.3 108.0L521.7 108.0L526.1 108.0L530.6 108.0L535.0 108.0L539.4 108.0L543.9 108.0L548.3 108.0L552.7 108.0L557.1 108.0L561.6 108.0L566.0 136.0L570.4 136.0L574.9 136.0L579.3 136.0L583.7 136.0L588.1 136.0L592.6 136.0L597.0 136.0L601.4 136.0L605.9 136.0L610.3 136.0L614.7 136.0L619.1 136.0L623.6 136.0L628.0 136.0L632.4 136.0L636.9 136.0L641.3 136.0L645.7 136.0L650.1 136.0L654.6 136.0L659.0 136.0L663.4 136.0L667.9 136.0L672.3 136.0L676.7 136.0L681.1 136.0L685.6 136.0L690.0 136.0" fill="none" stroke="var(--m)" stroke-width="2.5"/><line x1="70" x2="690" y1="108" y2="108" stroke="var(--ln)" stroke-dasharray="3 3"/></svg></div></div><div class="p p1"><p>近くのモーターなどからノイズが来ても、<b>より線の2本には同じように乗る</b>。1本ずつ見るとぐちゃぐちゃだが、<b>差をとるとノイズが打ち消されて</b>、元の0/1がそのまま読める。</p><div class="wv"><svg viewBox="0 0 700 150" width="100%" role="img" aria-label="CAN_HとCAN_L、その差"><text x="4" y="32" font-size="10" font-weight="700" fill="var(--c)">CAN_H</text><text x="4" y="60" font-size="10" font-weight="700" fill="var(--hl)">CAN_L</text><text x="101.0" y="10" font-size="9" text-anchor="middle" class="mu">1</text><text x="163.0" y="10" font-size="9" text-anchor="middle" class="mu">0</text><text x="225.0" y="10" font-size="9" text-anchor="middle" class="mu">0</text><text x="287.0" y="10" font-size="9" text-anchor="middle" class="mu">1</text><text x="349.0" y="10" font-size="9" text-anchor="middle" class="mu">0</text><text x="411.0" y="10" font-size="9" text-anchor="middle" class="mu">1</text><text x="473.0" y="10" font-size="9" text-anchor="middle" class="mu">1</text><text x="535.0" y="10" font-size="9" text-anchor="middle" class="mu">0</text><text x="597.0" y="10" font-size="9" text-anchor="middle" class="mu">1</text><text x="659.0" y="10" font-size="9" text-anchor="middle" class="mu">1</text><path d="M70.0 43.0L74.4 36.5L78.9 33.2L83.3 34.0L87.7 37.0L92.1 39.2L96.6 39.2L101.0 37.9L105.4 38.1L109.9 41.7L114.3 47.8L118.7 53.4L123.1 55.4L127.6 52.9L132.0 33.9L136.4 29.6L140.9 28.1L145.3 28.6L149.7 28.6L154.1 26.1L158.6 21.5L163.0 17.6L167.4 17.4L171.9 21.6L176.3 28.1L180.7 33.5L185.1 35.4L189.6 34.5L194.0 33.1L198.4 33.6L202.9 36.0L207.3 38.0L211.7 36.8L216.1 31.8L220.6 24.8L225.0 19.6L229.4 18.4L233.9 20.9L238.3 24.4L242.7 26.1L247.1 25.6L251.6 24.8L256.0 40.4L260.4 45.1L264.9 51.2L269.3 55.2L273.7 54.7L278.1 50.3L282.6 44.9L287.0 41.5L291.4 40.9L295.9 41.7L300.3 41.0L304.7 37.7L309.1 33.5L313.6 31.4L318.0 19.5L322.4 25.3L326.9 31.9L331.3 35.9L335.7 36.2L340.1 34.4L344.6 33.2L349.0 34.2L353.4 36.4L357.9 37.0L362.3 33.9L366.7 27.7L371.1 21.2L375.6 17.8L380.0 32.9L384.4 36.6L388.9 40.0L393.3 41.0L397.7 40.3L402.1 40.3L406.6 43.2L411.0 48.6L415.4 53.8L419.9 55.6L424.3 52.8L428.7 47.1L433.1 42.0L437.6 39.7L442.0 40.1L446.4 40.7L450.9 39.3L455.3 35.7L459.7 32.5L464.1 32.4L468.6 36.7L473.0 43.4L477.4 49.3L481.9 51.5L486.3 50.2L490.7 47.9L495.1 47.2L499.6 48.6L504.0 36.1L508.4 35.0L512.9 30.3L517.3 23.6L521.7 18.4L526.1 17.4L530.6 20.3L535.0 24.7L539.4 27.6L543.9 27.9L548.3 27.3L552.7 28.3L557.1 32.2L561.6 37.6L566.0 55.2L570.4 54.5L574.9 49.8L579.3 43.6L583.7 39.4L588.1 38.5L592.6 39.5L597.0 39.8L601.4 37.7L605.9 34.3L610.3 32.6L614.7 34.7L619.1 40.6L623.6 47.4L628.0 51.8L632.4 52.0L636.9 49.6L641.3 47.2L645.7 47.1L650.1 48.5L654.6 49.0L659.0 46.2L663.4 40.4L667.9 34.2L672.3 30.9L676.7 32.2L681.1 36.6L685.6 41.1L690.0 43.1" fill="none" stroke="var(--c)" stroke-width="2"/><path d="M70.0 43.0L74.4 36.5L78.9 33.2L83.3 34.0L87.7 37.0L92.1 39.2L96.6 39.2L101.0 37.9L105.4 38.1L109.9 41.7L114.3 47.8L118.7 53.4L123.1 55.4L127.6 52.9L132.0 61.9L136.4 57.6L140.9 56.1L145.3 56.6L149.7 56.6L154.1 54.1L158.6 49.5L163.0 45.6L167.4 45.4L171.9 49.6L176.3 56.1L180.7 61.5L185.1 63.4L189.6 62.5L194.0 61.1L198.4 61.6L202.9 64.0L207.3 66.0L211.7 64.8L216.1 59.8L220.6 52.8L225.0 47.6L229.4 46.4L233.9 48.9L238.3 52.4L242.7 54.1L247.1 53.6L251.6 52.8L256.0 40.4L260.4 45.1L264.9 51.2L269.3 55.2L273.7 54.7L278.1 50.3L282.6 44.9L287.0 41.5L291.4 40.9L295.9 41.7L300.3 41.0L304.7 37.7L309.1 33.5L313.6 31.4L318.0 47.5L322.4 53.3L326.9 59.9L331.3 63.9L335.7 64.2L340.1 62.4L344.6 61.2L349.0 62.2L353.4 64.4L357.9 65.0L362.3 61.9L366.7 55.7L371.1 49.2L375.6 45.8L380.0 32.9L384.4 36.6L388.9 40.0L393.3 41.0L397.7 40.3L402.1 40.3L406.6 43.2L411.0 48.6L415.4 53.8L419.9 55.6L424.3 52.8L428.7 47.1L433.1 42.0L437.6 39.7L442.0 40.1L446.4 40.7L450.9 39.3L455.3 35.7L459.7 32.5L464.1 32.4L468.6 36.7L473.0 43.4L477.4 49.3L481.9 51.5L486.3 50.2L490.7 47.9L495.1 47.2L499.6 48.6L504.0 64.1L508.4 63.0L512.9 58.3L517.3 51.6L521.7 46.4L526.1 45.4L530.6 48.3L535.0 52.7L539.4 55.6L543.9 55.9L548.3 55.3L552.7 56.3L557.1 60.2L561.6 65.6L566.0 55.2L570.4 54.5L574.9 49.8L579.3 43.6L583.7 39.4L588.1 38.5L592.6 39.5L597.0 39.8L601.4 37.7L605.9 34.3L610.3 32.6L614.7 34.7L619.1 40.6L623.6 47.4L628.0 51.8L632.4 52.0L636.9 49.6L641.3 47.2L645.7 47.1L650.1 48.5L654.6 49.0L659.0 46.2L663.4 40.4L667.9 34.2L672.3 30.9L676.7 32.2L681.1 36.6L685.6 41.1L690.0 43.1" fill="none" stroke="var(--hl)" stroke-width="2"/><text x="4" y="128" font-size="10" font-weight="700" class="jp">差 H−L</text><path d="M70.0 136.0L74.4 136.0L78.9 136.0L83.3 136.0L87.7 136.0L92.1 136.0L96.6 136.0L101.0 136.0L105.4 136.0L109.9 136.0L114.3 136.0L118.7 136.0L123.1 136.0L127.6 136.0L132.0 108.0L136.4 108.0L140.9 108.0L145.3 108.0L149.7 108.0L154.1 108.0L158.6 108.0L163.0 108.0L167.4 108.0L171.9 108.0L176.3 108.0L180.7 108.0L185.1 108.0L189.6 108.0L194.0 108.0L198.4 108.0L202.9 108.0L207.3 108.0L211.7 108.0L216.1 108.0L220.6 108.0L225.0 108.0L229.4 108.0L233.9 108.0L238.3 108.0L242.7 108.0L247.1 108.0L251.6 108.0L256.0 136.0L260.4 136.0L264.9 136.0L269.3 136.0L273.7 136.0L278.1 136.0L282.6 136.0L287.0 136.0L291.4 136.0L295.9 136.0L300.3 136.0L304.7 136.0L309.1 136.0L313.6 136.0L318.0 108.0L322.4 108.0L326.9 108.0L331.3 108.0L335.7 108.0L340.1 108.0L344.6 108.0L349.0 108.0L353.4 108.0L357.9 108.0L362.3 108.0L366.7 108.0L371.1 108.0L375.6 108.0L380.0 136.0L384.4 136.0L388.9 136.0L393.3 136.0L397.7 136.0L402.1 136.0L406.6 136.0L411.0 136.0L415.4 136.0L419.9 136.0L424.3 136.0L428.7 136.0L433.1 136.0L437.6 136.0L442.0 136.0L446.4 136.0L450.9 136.0L455.3 136.0L459.7 136.0L464.1 136.0L468.6 136.0L473.0 136.0L477.4 136.0L481.9 136.0L486.3 136.0L490.7 136.0L495.1 136.0L499.6 136.0L504.0 108.0L508.4 108.0L512.9 108.0L517.3 108.0L521.7 108.0L526.1 108.0L530.6 108.0L535.0 108.0L539.4 108.0L543.9 108.0L548.3 108.0L552.7 108.0L557.1 108.0L561.6 108.0L566.0 136.0L570.4 136.0L574.9 136.0L579.3 136.0L583.7 136.0L588.1 136.0L592.6 136.0L597.0 136.0L601.4 136.0L605.9 136.0L610.3 136.0L614.7 136.0L619.1 136.0L623.6 136.0L628.0 136.0L632.4 136.0L636.9 136.0L641.3 136.0L645.7 136.0L650.1 136.0L654.6 136.0L659.0 136.0L663.4 136.0L667.9 136.0L672.3 136.0L676.7 136.0L681.1 136.0L685.6 136.0L690.0 136.0" fill="none" stroke="var(--m)" stroke-width="2.5"/><line x1="70" x2="690" y1="108" y2="108" stroke="var(--ln)" stroke-dasharray="3 3"/></svg></div></div>
<div class="lg">上の数字＝送ったビット（0＝ドミナント、1＝レセシブ）。差がおよそ2Vなら0、およそ0Vなら1</div>
</div>
```

<!-- embed:noise:end -->

車の中は、モータやイグニッション（点火装置）など、ノイズの出どころだらけ。でも、より線の2本はぴったり寄り添っているので、**ノイズは2本に同じように乗る**。受信側は差だけを見ているので、2本に同じだけ乗ったノイズは引き算で消えてしまう。
これが、CANが数mのケーブルでもノイズに負けずに通信できる理由。

:::message
マイコンの中のCANコントローラが出すのは、UARTと同じような普通の0/1の信号（TX/RX）。それを**CANトランシーバ**というICがCAN_H/CAN_Lの電圧差に変換している。デモの「ECU」は、マイコン＋トランシーバをひとまとめにしたものだと思ってほしい。
:::

### 終端抵抗

バスの**両端**には、CAN_HとCAN_Lの間に**120Ωの終端抵抗**が1つずつ付いている（デモの図の両端）。
信号がケーブルの端で跳ね返ってくるのを防ぐのと、だれも線を動かしていないときに2本を同じ電圧（＝レセシブ）にそろえる役目がある。

## STEP 2：0（ドミナント）が1（レセシブ）に勝つ

デモの最初の画面（待機）では、だれも線を動かしていないので、バスはレセシブ（1）。

ここで大事なのが、ECUができることは実質2つだけ、ということ。

- 2本の線に電圧差をつける＝**ドミナント（0）を出す**
- 何もしない＝**レセシブ（1）のまま**にしておく

だから、あるECUが0を出し、別のECUが1を出した（何もしなかった）ら、バスは**0になる**。だれか1台でもドミナントを出せば、バスはドミナント。**0が1に勝つ**。

これは、I2Cの「Lowに引くか、手を離すかしかできない（だれか1人でもLowに引けばLow）」とまったく同じ考え方。名前が「ドミナント（優勢）」「レセシブ（劣勢）」なのも、この勝ち負けから来ている。
このルールが、あとのACK（STEP 6）とアービトレーション（STEP 8）で効いてくる。

## STEP 3：SOFで始まり、IDで「何のメッセージか」を伝える

「進む」を押すと、ECU Aが1ビットだけドミナントを出す。これが**SOF**（Start Of Frame）＝「今から送るよ」の合図。
UARTと同じく、CANにも**クロックの線がない**。全員が、このSOFでレセシブからドミナントに変わる瞬間を基準に、ビットの時間を数え始める。

続く11ビットが**ID**（今回は `0x123`）。ここが、I2Cとの大きな違い。

- I2Cのアドレス：「**だれに**送るか」（宛先）
- CANのID：「**何の**メッセージか」（メッセージの名前）

CANでは、「`0x123` は車速」「`0x200` はエンジン回転数」のように、**IDごとに中身を決めておく**（車種ごとの通信仕様で決まっている）。送信側は宛先を指定せず、バスに流すだけ。
受信側は全員がIDを聞いて、**自分に必要なメッセージかどうかを自分で判断する**。デモでは、メーター（ECU B）は「車速だ、使う」、エアコン（ECU C）は「使わない」と判断している。

:::message
デモは、IDが11ビットの**標準フォーマット**。IDが29ビットの**拡張フォーマット**もあり、トラックや建機などでよく使われる。
:::

## STEP 4：制御フィールドとデータ

IDのあとの**制御フィールド**では、データの長さを伝える。

| ビット | 意味 | 今回 |
| --- | --- | --- |
| RTR | データを送るフレームなら0 | 0 |
| IDE | 標準フォーマット（11ビットID）なら0 | 0 |
| r0 | 予約ビット | 0 |
| DLC（4ビット） | データの長さ（バイト数） | 1 |

そのあとが本題の**データ**。今回は `0x5A`＝90（車速 90km/h）の1バイト。CANは**MSBファースト**で送る。
1つのフレームに入れられるデータは**最大8バイト**。車速、回転数、スイッチの状態など、小さなデータをこまめに送るのがCANの得意技。

### ビットスタッフィング：同じ値は5個まで

デモの制御フィールドを見ると、波形に**ピンクの帯**が1つある。これが**スタッフビット**。

RTR・IDE・r0・DLCの上位ビットで、0が5個続いた。CANでは、**同じ値が5個続いたら、送信側が反対の値を1つはさむ**決まりになっている（**ビットスタッフィング**）。

```
送りたいビット：  0 0 0 0 0 0 1
線に流れるビット：0 0 0 0 0 1 0 1
                           ↑ スタッフビット（受信側が取り除く）
```

クロックの線がないCANでは、受信側は**値が切り替わる瞬間**を見て、自分の時計のずれを少しずつ直している。同じ値がずっと続くと、その手がかりがなくなってしまう。そこで、わざと切り替わりを入れているわけだ。
スタッフビットは受信側が自動で取り除くので、ソフトウェアから見えることはない。ただし、ロジックアナライザで波形を見ると、**ビットの数が合わない**原因になる。

## STEP 5：CRCで壊れていないか確かめる

データのあとは**CRC**（15ビット）。SOFからデータまでのビットから計算した「検算用の値」で、今回は `0x0499`。
受信側も、受け取ったビットから同じ計算をして、一致すれば「途中でノイズに壊されていない」とわかる。CRCの最後の1ビット（**CRCデリミタ**）はレセシブで、区切りの役目。

デモをよく見ると、CRCの最初にもスタッフビットが入っている（データの最後のビットの0と、CRCの最初の4ビットの0が、合わせて5個続いたため）。スタッフィングは、SOFからCRCまでの全体で数える。

:::message
CRCが一致しなかったECUは、ACKを返さず、ACKデリミタのあとで**エラーフレーム**（ドミナントを6ビット続けるなど、スタッフィングのルールではありえない形）を出して、全員に「今のフレームは無効」と知らせる。送信側は、そのフレームを**自動で送り直す**。
:::

## STEP 6：ACKは受け取った全員が返す

CRCのあとの1ビットが**ACKスロット**。ここで、送信側（ECU A）は**レセシブ（1）を出したまま**待つ。
CRCまで正しく受け取れたECUは、ここで**ドミナント（0）を出して上書き**する。STEP 2のとおり、だれか1台でもドミナントを出せばバスは0になる。送信側は「0が読めた＝だれかが受け取ってくれた」とわかる。

デモでは、ここだけ線の色が**橙（受信側）**に変わる。注目してほしいのは、**車速を使わないECU C（エアコン）もACKを返している**こと。
ACKは「あなたのメッセージを受け取りました」ではなく、「**バスの上に、このフレームを正しく受け取れたECUが少なくとも1台いる**」という意味。I2Cのように、特定の相手が返事をするわけではない。

## STEP 7：EOFで終わる

ACKのあとは、**ACKデリミタ**（1ビット）と**EOF**（End Of Frame、7ビット）。どれもレセシブ。

STEP 4のビットスタッフィングのおかげで、フレームの途中では「同じ値は5個まで」。だから、**1が7個も続くのはフレームの終わりだけ**で、全員が確実に「終わった」とわかる。

EOFのあとは3ビットの休み（インターミッション）をはさんでバスが空き、次はどのECUが送り始めてもよくなる。
ここまでで1フレーム。今回は、スタッフビット2個を含めて**54ビット**だった。よく使われる500kbpsなら、1ビットは2µsなので、約0.1msで1フレームが届く。

## STEP 8：同時に送り始めたら、IDが小さいほうが勝つ（アービトレーション）

CANには、I2CやSPIのような「マスター」がいない。どのECUも、バスが空いていれば好きなときに送り始めてよい（マルチマスター）。
では、**2台がまったく同時に送り始めたら**どうなるか。下のデモは、ECU A（ID `0x123`）とECU B（ID `0x125`）が同時に送り始める様子。

<!-- embed:arb:start -->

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
#s0:checked~.w .k0,#s1:checked~.w .k1,#s2:checked~.w .k2,#s3:checked~.w .k3,#s4:checked~.w .k4,#s5:checked~.w .k5,#s6:checked~.w .k6{visibility:visible}
#pl:checked~.w .f,#pl:checked~.w .g,#pl:checked~.w .cv{animation:fr 6.3s step-end infinite;animation-delay:calc((var(--i) - 7) * 0.9s)}
@keyframes fr{0%{visibility:visible}14.286%,100%{visibility:hidden}}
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
#s0:checked~.w .dt label:nth-child(1),#s1:checked~.w .dt label:nth-child(2),#s2:checked~.w .dt label:nth-child(3),#s3:checked~.w .dt label:nth-child(4),#s4:checked~.w .dt label:nth-child(5),#s5:checked~.w .dt label:nth-child(6),#s6:checked~.w .dt label:nth-child(7){background:var(--m)}
.md{display:grid;grid-template-columns:minmax(0,390px) 1fr;gap:10px;align-items:start}
.bk{background:var(--card);border:1px solid var(--ln);border-radius:8px;display:block;width:100%;height:auto}
.f{display:grid;gap:6px;align-content:start}
.hd{display:flex;gap:8px;align-items:baseline;font-size:14px}
.no{font-size:11px;color:var(--mu);font-variant-numeric:tabular-nums}
.msg{margin:0}
.cv{position:absolute;top:0;bottom:0;right:0;background:color-mix(in srgb,var(--card) 82%,transparent);border-left:2px solid var(--hl)}
@container (max-width:560px){.md{grid-template-columns:1fr}}
.bx{fill:var(--bg);stroke-width:1.5}.bx.a{stroke:var(--m)}.bx.b{stroke:var(--s)}
.drop{fill:none;stroke:var(--ln);stroke-width:1.5}
.bus{stroke-width:3}.bus.h{stroke:var(--c)}.bus.l{stroke:var(--hl)}.bus.idle{opacity:.45;stroke-width:2}
.pull{fill:none;stroke-width:3}.pull.a{stroke:var(--m)}.pull.b{stroke:var(--s)}
.a0,.a1{fill:var(--m)}.b0,.b1{fill:var(--s)}.a1,.b1{opacity:.22}.a0,.b0{opacity:.67}
.ol{fill:none;stroke:var(--tx);stroke-width:1.5}.dim{fill:var(--bg);opacity:.6}
svg .cv{font-size:10px;font-weight:700;text-anchor:middle}
svg .ta{fill:var(--m);font-weight:700}svg .tr{fill:var(--s);font-weight:700}svg .lr{fill:var(--er);font-weight:700}
svg .ok{fill:var(--hl);font-weight:700}svg .ng{fill:var(--er);font-weight:700}
.lose{fill:var(--er);opacity:.12}</style>
<input type="radio" name="st" id="s0" checked><input type="radio" name="st" id="s1"><input type="radio" name="st" id="s2"><input type="radio" name="st" id="s3"><input type="radio" name="st" id="s4"><input type="radio" name="st" id="s5"><input type="radio" name="st" id="s6"><input type="checkbox" id="pl">
<div class="w">
<div class="ct"><label class="bn pl" for="pl"></label><div class="st"><div class="nv k k0"><span class="bn off">◀ 戻る</span><label class="bn pr" for="s1">進む ▶</label></div><div class="nv k k1"><label class="bn" for="s0">◀ 戻る</label><label class="bn pr" for="s2">進む ▶</label></div><div class="nv k k2"><label class="bn" for="s1">◀ 戻る</label><label class="bn pr" for="s3">進む ▶</label></div><div class="nv k k3"><label class="bn" for="s2">◀ 戻る</label><label class="bn pr" for="s4">進む ▶</label></div><div class="nv k k4"><label class="bn" for="s3">◀ 戻る</label><label class="bn pr" for="s5">進む ▶</label></div><div class="nv k k5"><label class="bn" for="s4">◀ 戻る</label><label class="bn pr" for="s6">進む ▶</label></div><div class="nv k k6"><label class="bn" for="s5">◀ 戻る</label><span class="bn off">進む ▶</span></div></div><label class="bn" for="s0">リセット</label><div class="dt"><label for="s0" title="1"></label><label for="s1" title="2"></label><label for="s2" title="3"></label><label for="s3" title="4"></label><label for="s4" title="5"></label><label for="s5" title="6"></label><label for="s6" title="7"></label></div></div>
<div class="md"><svg class="bk" viewBox="0 0 392 156" role="img" aria-label="同時に送り始めたECU AとECU B"><defs><rect id="c" y="76" width="12.5" height="20" rx="3"/></defs><path d="M20 22H370" class="bus h idle"/><path d="M20 32H370" class="bus l idle"/><text x="4" y="25" font-size="8" font-weight="700" fill="var(--c)">H</text><text x="4" y="35" font-size="8" font-weight="700" fill="var(--hl)">L</text><rect x="8" y="48" width="179" height="100" rx="8" class="bx a"/><text x="16" y="63" class="nm">ECU A</text><text x="179" y="63" text-anchor="end" font-size="9" class="mu">ID 0x123</text><path d="M92 22V48M104 32V48" class="drop"/><g class="a0"><use href="#c" x="18"/><use href="#c" x="32.5"/><use href="#c" x="61.5"/><use href="#c" x="76"/><use href="#c" x="105"/><use href="#c" x="119.5"/><use href="#c" x="134"/></g><g class="a1"><use href="#c" x="47"/><use href="#c" x="90.5"/><use href="#c" x="148.5"/><use href="#c" x="163"/></g><text x="24.3 38.8 53.3 67.8 82.3 96.8 111.3 125.8 140.3 154.8 169.3" y="90" class="cv">00100100011</text><text x="18" y="108" font-size="7.5" class="mu">ID10</text><text x="175.5" y="108" font-size="7.5" class="mu" text-anchor="end">ID0</text><rect x="203" y="48" width="179" height="100" rx="8" class="bx b"/><text x="211" y="63" class="nm">ECU B</text><text x="374" y="63" text-anchor="end" font-size="9" class="mu">ID 0x125</text><path d="M287 22V48M299 32V48" class="drop"/><g class="b0"><use href="#c" x="213"/><use href="#c" x="227.5"/><use href="#c" x="256.5"/><use href="#c" x="271"/><use href="#c" x="300"/><use href="#c" x="314.5"/><use href="#c" x="343.5"/></g><g class="b1"><use href="#c" x="242"/><use href="#c" x="285.5"/><use href="#c" x="329"/><use href="#c" x="358"/></g><text x="219.3 233.8 248.3 262.8 277.3 291.8 306.3 320.8 335.3 349.8 364.3" y="90" class="cv">00100100101</text><text x="213" y="108" font-size="7.5" class="mu">ID10</text><text x="370.5" y="108" font-size="7.5" class="mu" text-anchor="end">ID0</text><g class="g k k0" style="--i:0"><text x="196" y="14" text-anchor="middle" font-size="9" class="jp">バスの値：1（レセシブ）</text><text x="16" y="126" font-size="9.5" class="jp">0x123 を送りたい</text><text x="211" y="126" font-size="9.5" class="jp">0x125 を送りたい</text></g><g class="g k k1" style="--i:1"><path d="M20 22H370" class="bus h a"/><path d="M20 32H370" class="bus l a"/><text x="196" y="14" text-anchor="middle" font-size="9" class="jp">バスの値：0（ドミナント）</text><path d="M92 22V48M104 32V48" class="pull a"/><text x="16" y="126" font-size="9.5" class="jp">送った 0／読んだ 0</text><path d="M287 22V48M299 32V48" class="pull b"/><text x="211" y="126" font-size="9.5" class="jp">送った 0／読んだ 0</text></g><g class="g k k2" style="--i:2"><path d="M20 22H370" class="bus h a"/><path d="M20 32H370" class="bus l a"/><text x="196" y="14" text-anchor="middle" font-size="9" class="jp">バスの値：0（ドミナント）</text><rect x="16.5" y="74.5" width="15.5" height="23" rx="4" class="ol"/><path d="M92 22V48M104 32V48" class="pull a"/><text x="16" y="126" font-size="9.5" class="jp">送った 0／読んだ 0</text><rect x="211.5" y="74.5" width="15.5" height="23" rx="4" class="ol"/><path d="M287 22V48M299 32V48" class="pull b"/><text x="211" y="126" font-size="9.5" class="jp">送った 0／読んだ 0</text></g><g class="g k k3" style="--i:3"><path d="M20 22H370" class="bus h a"/><path d="M20 32H370" class="bus l a"/><text x="196" y="14" text-anchor="middle" font-size="9" class="jp">バスの値：0（ドミナント）</text><rect x="17" y="75" width="101.5" height="22" class="dim"/><rect x="118" y="74.5" width="15.5" height="23" rx="4" class="ol"/><path d="M92 22V48M104 32V48" class="pull a"/><text x="16" y="126" font-size="9.5" class="jp">送った 0／読んだ 0</text><rect x="212" y="75" width="101.5" height="22" class="dim"/><rect x="313" y="74.5" width="15.5" height="23" rx="4" class="ol"/><path d="M287 22V48M299 32V48" class="pull b"/><text x="211" y="126" font-size="9.5" class="jp">送った 0／読んだ 0</text></g><g class="g k k4" style="--i:4"><path d="M20 22H370" class="bus h a"/><path d="M20 32H370" class="bus l a"/><text x="196" y="14" text-anchor="middle" font-size="9" class="jp">バスの値：0（ドミナント）</text><rect x="17" y="75" width="116" height="22" class="dim"/><rect x="132.5" y="74.5" width="15.5" height="23" rx="4" class="ol"/><path d="M92 22V48M104 32V48" class="pull a"/><text x="16" y="126" font-size="9.5" class="jp ok">送った 0／読んだ 0 → 続ける</text><rect x="212" y="75" width="116" height="22" class="dim"/><rect x="327.5" y="74.5" width="15.5" height="23" rx="4" class="ol"/><text x="211" y="126" font-size="9.5" class="jp ng">送った 1／読んだ 0 → 負け</text></g><g class="g k k5" style="--i:5"><path d="M20 22H370" class="bus h a"/><path d="M20 32H370" class="bus l a"/><text x="196" y="14" text-anchor="middle" font-size="9" class="jp">バスの値：0（ドミナント）</text><rect x="17" y="75" width="159.5" height="22" class="dim"/><path d="M92 22V48M104 32V48" class="pull a"/><text x="16" y="126" font-size="9.5" class="jp ok">送信を続ける</text><rect x="212" y="75" width="130.5" height="22" class="dim"/><text x="211" y="126" font-size="9.5" class="jp ng">受信側に回る（0x123を受信）</text><text x="211" y="141" font-size="8.5" class="mu jp">送信をやめて、受信だけする</text></g><g class="g k k6" style="--i:6"><text x="196" y="14" text-anchor="middle" font-size="9" class="jp">バスの値：1（レセシブ）</text><rect x="17" y="75" width="159.5" height="22" class="dim"/><text x="16" y="126" font-size="9.5" class="jp ok">送信完了</text><rect x="212" y="75" width="130.5" height="22" class="dim"/><text x="211" y="126" font-size="9.5" class="jp ng">空いたら 0x125 を再送</text><text x="211" y="141" font-size="8.5" class="mu jp">送信をやめて、受信だけする</text></g></svg><div class="st"><div class="f k k0" style="--i:0"><div class="hd"><span class="no">1/7</span><b>待機</b></div><p class="msg">ECU Aは0x123（車速）、ECU Bは0x125を送りたい。バスが空いた瞬間に、<b>2台が同時に</b>送り始めてしまう。</p></div><div class="f k k1" style="--i:1"><div class="hd"><span class="no">2/7</span><b>SOF：同時にスタート</b></div><p class="msg">2台とも、同時にSOF（ドミナント）を出した。CANのECUは、<b>1ビット送るたびに、バスの値を読み返して</b>自分が送った値と比べている。</p></div><div class="f k k2" style="--i:2"><div class="hd"><span class="no">3/7</span><b>ID10：同じ値</b></div><p class="msg">IDを上の桁（MSB）から送る。2台とも同じ値なので、バスの値も同じ。どちらも「自分の送った値が通った」ので、そのまま続ける。</p></div><div class="f k k3" style="--i:3"><div class="hd"><span class="no">4/7</span><b>ID9〜ID3：しばらく同じ</b></div><p class="msg">ID9からID3まで、2つのIDは同じビットが続く。バスの上では2台の信号がぴったり重なっていて、だれも困らない。</p></div><div class="f k k4" style="--i:4"><div class="hd"><span class="no">5/7</span><b>ID2：ちがう値！</b></div><p class="msg">ID2で、Aは<b>0（ドミナント）</b>、Bは<b>1（レセシブ）</b>を出した。ドミナントが勝つので、バスは0。Bは「1を送ったのに0が読めた」ので、<b>自分より優先度の高いメッセージがいる</b>と気づき、送るのをやめる。</p></div><div class="f k k5" style="--i:5"><div class="hd"><span class="no">6/7</span><b>Aはそのまま送り続ける</b></div><p class="msg">Aは、負けたことに気づかないまま、何事もなかったように送り続ける。Bは受信側に回り、Aのフレーム（0x123）を受け取る（ACKも返す）。</p></div><div class="f k k6" style="--i:6"><div class="hd"><span class="no">7/7</span><b>完了</b></div><p class="msg">Bは、バスが空いたら0x125を送り直す。勝ったAのフレームは<b>1ビットも壊れていない</b>ので、時間のムダがない。<b>IDの数字が小さいほど優先度が高い</b>のは、このしくみのため。</p></div></div></div>
<div class="wv"><svg viewBox="0 0 700 104" width="100%" role="img" aria-label="ECU AとECU Bが出す値と、バスの値"><text x="117.6" y="9" font-size="7" text-anchor="middle" class="mu">SOF</text><text x="157.4" y="9" font-size="7" text-anchor="middle" class="mu">ID10</text><text x="197.1" y="9" font-size="7" text-anchor="middle" class="mu">ID9</text><text x="236.9" y="9" font-size="7" text-anchor="middle" class="mu">ID8</text><text x="276.6" y="9" font-size="7" text-anchor="middle" class="mu">ID7</text><text x="316.4" y="9" font-size="7" text-anchor="middle" class="mu">ID6</text><text x="356.1" y="9" font-size="7" text-anchor="middle" class="mu">ID5</text><text x="395.9" y="9" font-size="7" text-anchor="middle" class="mu">ID4</text><text x="435.6" y="9" font-size="7" text-anchor="middle" class="mu">ID3</text><text x="475.4" y="9" font-size="7" text-anchor="middle" class="lr">ID2</text><text x="515.1" y="9" font-size="7" text-anchor="middle" class="mu">ID1</text><text x="554.9" y="9" font-size="7" text-anchor="middle" class="mu">ID0</text><text x="594.6" y="9" font-size="7" text-anchor="middle" class="mu">RTR</text><text x="634.4" y="9" font-size="7" text-anchor="middle" class="mu">IDE</text><text x="674.1" y="9" font-size="7" text-anchor="middle" class="mu">r0</text><rect x="455.5" y="12" width="39.8" height="90" class="lose"/><text x="4" y="30" font-size="9.5" font-weight="700" class="jp ta">Aが出す</text><path d="M58 18H97.8V30H137.5H177.3H217V18H256.8V30H296.5H336.3V18H376V30H415.8H455.5H495.3V18H535H574.8V30H614.5H654.3H694" fill="none" stroke="var(--m)" stroke-width="2"/><text x="4" y="58" font-size="9.5" font-weight="700" class="jp tr">Bが出す</text><path d="M58 46H97.8V58H137.5H177.3H217V46H256.8V58H296.5H336.3V46H376V58H415.8H455.5V46H495.3" fill="none" stroke="var(--s)" stroke-width="2"/><path d="M495.3 46H694.0" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="4 3"/><text x="4" y="88" font-size="9.5" font-weight="700" class="jp ">バス</text><path d="M58 76H97.8V88H137.5H177.3H217V76H256.8V88H296.5H336.3V76H376V88H415.8H455.5H495.3V76H535H574.8V88H614.5H654.3H694" fill="none" stroke="var(--tx)" stroke-width="2"/></svg><div><div class="cv k k0" style="--i:0;left:11.69%"></div><div class="cv k k1" style="--i:1;left:18.51%"></div><div class="cv k k2" style="--i:2;left:24.19%"></div><div class="cv k k3" style="--i:3;left:63.94%"></div><div class="cv k k4" style="--i:4;left:69.61%"></div><div class="cv k k5" style="--i:5;left:99.14%"></div><div class="cv k k6" style="--i:6;left:100.00%"></div></div></div>
<div class="lg">波形は論理値（Low＝0＝ドミナント）／バス＝AとBの値のAND（どちらかが0なら0）／赤い帯＝勝ち負けが決まったビット</div>
</div>
```

<!-- embed:arb:end -->

カギは、**送りながら、バスの値を読み返している**こと。

1. 2台とも同時にSOFを出し、IDを上の桁から1ビットずつ送る
2. 2台のIDが同じビットの間は、バスの上で信号がぴったり重なるので、だれも困らない
3. 初めて値がちがうビット（今回はID2）で、Aは0（ドミナント）、Bは1（レセシブ）を出す。**0が勝つ**のでバスは0
4. Bは「1を送ったのに0が読めた」ので、**負けた**と気づいて送るのをやめ、受信側に回る
5. Aは何事もなかったように最後まで送る。Bは、バスが空いたら送り直す

この勝ち抜き戦を**アービトレーション**（調停）と呼ぶ。ポイントは3つ。

- **IDの数字が小さいほど優先度が高い**：上の桁から比べて、先に0を出したほうが勝つので、数字の小さいIDが勝つ。だから、ブレーキなど急ぎのメッセージには小さいIDを割り当てる
- **勝ったほうのフレームは1ビットも壊れていない**：ぶつかっても、勝った側はそのまま送り切れるので、時間のムダがない（**非破壊**のアービトレーション）
- **名前はCSMA/CR**：「送る前にバスが空くのを待ち、ぶつかったらアービトレーションで決着をつける」方式を、**CSMA/CR**（Carrier Sense Multiple Access / Collision Resolution）と呼ぶ

:::message
アービトレーションが成り立つには、**同じIDを2台のECUが送らない**ことが前提。だからCANの通信仕様では、IDごとに「どのECUが送るか」を1つに決めておく。
:::

## つまずきポイント

### 終端抵抗は「両端に1つずつ」

終端抵抗がないと、信号が跳ね返って波形が乱れたり、レセシブにうまく戻らなかったりする。逆に、ECUごとに付けて3つも4つもあると、電圧差が小さくなりすぎる。
電源を切った状態でCAN_HとCAN_Lの間の抵抗を測ると、120Ωが2つ並列で**約60Ω**になるのが正しい状態。120Ωなら片方が付いていない、40Ωなら1つ多い、とわかる。

### 1台だけでは送信が終わらない（ACKがない）

マイコンのCANを動かし始めたとき、「送信が終わらない」「エラーカウンタが増え続ける」となったら、**バスに受信してくれる相手がいるか**を確かめよう。
STEP 6のとおり、送信側はACKスロットでドミナントが読めないと「だれも受け取っていない」と判断して、送り直しをくり返す。**ECUが1台だけのバスでは、送信は成功しない**。
相手がいないまま試したいときは、マイコンのCANコントローラの**ループバックモード**を使う。

### ビットレートは全員でそろえる

CANにはクロックの線がないので、UARTと同じく、**全員が同じビットレート**（125k／250k／500k／1Mbpsなど）に設定しておく必要がある。
1台だけ違うと、そのECUはフレームを読み違えてエラーフレームを出し、バス全体の通信を邪魔してしまう。

### CAN_HとCAN_Lを逆につながない

逆につなぐと、ドミナントのときに電圧差がマイナスになり、通信できない。コネクタのピン配置はデータシートで確認しよう。

## まとめ

8つのステップを振り返る。

1. **2本の線の差で送る**：ドミナント（差 約2V）＝0、レセシブ（差 約0V）＝1。ノイズは2本に同じように乗るので、差をとれば消える
2. **0が1に勝つ**：だれか1台でもドミナントを出せばバスは0（I2Cと同じ考え方）
3. **SOFで始まり、IDで名前を伝える**：IDは宛先ではなく「何のメッセージか」。受信側が自分で選ぶ
4. **制御フィールドとデータ**：DLCで長さ、データは最大8バイト。同じ値が5個続いたらスタッフビット
5. **CRCで確かめる**：一致しなければエラーフレームを出し、送信側が自動で送り直す
6. **ACKは受け取った全員が返す**：送信側はレセシブで待ち、受信側がドミナントで上書きする
7. **EOFで終わる**：1が7個続くのはフレームの終わりだけ
8. **アービトレーション**：同時に送り始めたら、IDが小さいほうが勝つ。勝った側のフレームは壊れない

CANのしくみは、ほとんどが「**ドミナントが勝つ**」と「**送りながら読み返す**」の2つの組み合わせでできている。ACKもアービトレーションも、この2つがわかればすっきり理解できる。

:::message
最近の車では、データ部分だけビットレートを上げ、1フレームに最大64バイトまで入れられる**CAN FD**も広く使われている。フレームの基本的な形やアービトレーションのしくみは、この記事のCANと同じ。
:::

デモを1ステップずつ進めながら、ロジックアナライザやCANアナライザで見た実際の波形やログと見比べてみてほしい。
