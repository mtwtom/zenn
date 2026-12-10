// CAN記事の ```html-embed を生成して記事に書き込む。
// 使い方: node demos/build-can-embed.mjs
// 標準フォーマット（11ビットID）のデータフレームを1つ組み立て、CRC-15とビットスタッフィングも計算して描く。
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { stepper, tabs, writeEmbeds, tx, VW, stepPath } from "./embed-lib.mjs";

const ARTICLE = join(dirname(fileURLToPath(import.meta.url)), "..", "articles", "mtwtom-can-beginner-step-by-step.md");
const ID_A = 0x123, ID_B = 0x125, DATA = 0x5a; // 0x5A = 90（車速 90km/h という想定）
const hx = (v, n = 2) => "0x" + v.toString(16).toUpperCase().padStart(n, "0");
const bitsOf = (v, n) => [...Array(n)].map((_, k) => (v >> (n - 1 - k)) & 1); // MSBファースト

/* ---------- フレームを組み立てる ---------- */
// fields: [{key, name, bits}]。SOF〜CRCまでがスタッフィングとCRCの対象
function buildFrame(id, data) {
  const pre = [
    { key: "sof", name: "SOF", bits: [0] },
    { key: "id", name: "ID", bits: bitsOf(id, 11) },
    { key: "ctl", name: "制御", bits: [0, 0, 0, ...bitsOf(1, 4)] }, // RTR=0, IDE=0, r0=0, DLC=1
    { key: "data", name: "データ", bits: bitsOf(data, 8) },
  ];
  // CRC-15（x^15+x^14+x^10+x^8+x^7+x^4+x^3+1）。スタッフビットを除いたSOF〜データで計算する
  let crc = 0;
  pre.flatMap((f) => f.bits).forEach((b) => {
    const nxt = b ^ ((crc >> 14) & 1);
    crc = (crc << 1) & 0x7fff;
    if (nxt) crc ^= 0x4599;
  });
  const fields = [...pre, { key: "crc", name: "CRC", bits: bitsOf(crc, 15) }];
  // ビットスタッフィング：同じ値が5つ続いたら、反対の値を1つはさむ（はさんだビットも次の数に含める）
  const seq = [];
  let last = null, run = 0;
  fields.forEach((f) => f.bits.forEach((v) => {
    seq.push({ v, field: f.key, stuff: false, by: "a" });
    run = v === last ? run + 1 : 1; last = v;
    if (run === 5) { seq.push({ v: 1 - v, field: f.key, stuff: true, by: "a" }); last = 1 - v; run = 1; }
  }));
  // CRCデリミタ・ACK・EOFはスタッフィングしない
  seq.push({ v: 1, field: "crcd", stuff: false, by: "a" });
  seq.push({ v: 0, field: "ack", stuff: false, by: "r" }); // 送信側は1（リセッシブ）を出し、受信側が0（ドミナント）で上書きする
  seq.push({ v: 1, field: "ackd", stuff: false, by: "a" });
  for (let k = 0; k < 7; k++) seq.push({ v: 1, field: "eof", stuff: false, by: "a" });
  return { seq, crc, stuffCount: seq.filter((b) => b.stuff).length };
}

const F = buildFrame(ID_A, DATA);
const IDLE0 = 2, IFS = 3;
const T0 = IDLE0, TMAX = IDLE0 + F.seq.length + IFS;
// フィールドの開始・終了時刻
const span = {};
F.seq.forEach((b, k) => {
  const s = (span[b.field] ??= { t0: T0 + k, t1: T0 + k + 1 });
  s.t1 = T0 + k + 1;
});
const stuffIn = (key) => F.seq.filter((b) => b.field === key && b.stuff).length;
console.log(`CRC=${hx(F.crc, 4)} stuff=${F.stuffCount} bits=${F.seq.length}`, Object.fromEntries(Object.keys(span).map((k) => [k, stuffIn(k)])));

/* ---------- メインのデモ：1フレームを1フィールドずつ ---------- */
const NODES = [
  { k: "a", x: 8, name: "ECU A", role: "車速を送る" },
  { k: "b", x: 136, name: "ECU B", role: "メーター" },
  { k: "c", x: 264, name: "ECU C", role: "エアコン" },
];
const BUS_H = 40, BUS_L = 56, BOXY = 88;
const dropX = (n) => n.x + 59;

function mainFrames() {
  const s = (key) => span[key];
  const ctlStuff = stuffIn("ctl"), crcStuff = stuffIn("crc"), idStuff = stuffIn("id"), dataStuff = stuffIn("data");
  const stuffNote = (n) => (n ? `この区間には<b>スタッフビット</b>が${n}個入っている（波形のピンク）。` : "");
  return [
    { title: "待機", reveal: 1.4, field: null, drive: [], now: "だれも送っていない（リセッシブ）",
      st: { a: "送りたいデータあり", b: "見張り中", c: "見張り中" },
      text: "だれも送っていないとき、CAN_HとCAN_Lはどちらも約2.5Vで、<b>電圧差がない</b>。これが<b>リセッシブ（1）</b>。ECUはみんな、バスが静かかどうかを見張っている。" },
    { title: "SOF（スタート）", reveal: s("sof").t1, field: "sof", drive: ["a"], now: "SOF：ドミナント（0）1ビット",
      st: { a: "送信開始", b: "SOF検出", c: "SOF検出" },
      text: "ECU Aが、1ビットだけ<b>ドミナント（0）</b>を出した。CAN_Hが上がり、CAN_Lが下がって、2本の線に<b>電圧差</b>ができる。これがSOF（Start Of Frame）＝「今から送るよ」の合図。全員がここでタイミングを合わせる。" },
    { title: "ID（だれの・何のメッセージか）", reveal: s("id").t1, field: "id", drive: ["a"], now: `ID：${hx(ID_A, 3)}（11ビット）`,
      st: { a: `ID ${hx(ID_A, 3)} 送信`, b: `${hx(ID_A, 3)}＝車速 → 使う`, c: `${hx(ID_A, 3)} → 使わない` },
      text: `次の11ビットが<b>ID</b>（${hx(ID_A, 3)}）。I2Cのアドレスとちがって<b>宛先ではなく、メッセージの名前</b>。「${hx(ID_A, 3)}は車速」と決めておき、受け取った側が「自分に必要か」を判断する。${stuffNote(idStuff)}` },
    { title: "制御（データの長さ）", reveal: s("ctl").t1, field: "ctl", drive: ["a"], now: "RTR・IDE・r0・DLC＝1",
      st: { a: "DLC＝1バイト", b: "1バイト来る", c: "1バイト来る" },
      text: `RTR・IDE・r0の3ビット（どれも0）のあと、4ビットの<b>DLC</b>でデータの長さ（今回は1バイト）を伝える。0が5個続いたので、送信側が<b>反対の1を1つはさんだ</b>。これが<b>スタッフビット</b>（波形のピンク）。受信側は自動で取り除く。${ctlStuff > 1 ? `（この区間には${ctlStuff}個）` : ""}` },
    { title: "データ", reveal: s("data").t1, field: "data", drive: ["a"], now: `データ：${hx(DATA)}（${DATA}）`,
      st: { a: `${hx(DATA)} 送信`, b: `車速 ${DATA}km/h`, c: "（受け取るだけ）" },
      text: `本題のデータ。今回は${hx(DATA)}＝${DATA}（車速 ${DATA}km/h）の1バイト。CANは<b>MSBファースト</b>で送る。1フレームに最大8バイトまで入れられる。${stuffNote(dataStuff)}` },
    { title: "CRC（壊れていないかの確認用）", reveal: s("crcd").t1, field: "crc", drive: ["a"], now: `CRC：${hx(F.crc, 4)}（15ビット）`,
      st: { a: "CRC 送信", b: "計算して照合 OK", c: "計算して照合 OK" },
      text: `ここまでのビットから計算した<b>CRC</b>（15ビット、今回は${hx(F.crc, 4)}）を送る。受信側も同じ計算をして、一致すれば「途中で壊れていない」とわかる。最後の1ビット（CRCデリミタ）はリセッシブ。${stuffNote(crcStuff)}` },
    { title: "ACK（受け取ったよ）", reveal: s("ack").t1, field: "ack", drive: ["b", "c"], now: "ACK：受信した全員がドミナント",
      st: { a: "ACKを確認", b: "ACKを出す", c: "ACKを出す" },
      text: "ACKスロットでは、送信側はリセッシブ（1）のまま。CRCまで正しく受け取れたECUが<b>全員</b>、ドミナント（0）を出して上書きする。車速を使わないECU Cも返事をする点に注目。ここだけ橙＝受信側が線を動かしている。" },
    { title: "EOF（おしまい）", reveal: s("eof").t1, field: "eof", drive: [], now: "ACKデリミタ＋EOF：リセッシブ7ビット",
      st: { a: "送信完了", b: "受信完了", c: "受信完了" },
      text: "ACKデリミタ（1ビット）と<b>EOF</b>（End Of Frame、7ビット）は、どれもリセッシブ。ふだんのビットはスタッフィングで「同じ値は5個まで」なので、<b>1が7個続く</b>のはフレームの終わりだけ。" },
    { title: "完了", reveal: 1, field: null, drive: [], now: "だれも送っていない（リセッシブ）",
      st: { a: "", b: `車速 ${DATA}km/h を表示`, c: "" },
      text: "フレームのあとは、3ビットの休み（インターミッション）をはさんでバスが空く。次はどのECUが送り始めてもいい。" },
  ];
}

function mainStatic() {
  let s = "";
  // 終端抵抗とバス
  [[40, "左"], [352, "右"]].forEach(([x]) => {
    s += `<path d="M${x} ${BUS_H}V${BUS_H + 3}M${x} ${BUS_L - 3}V${BUS_L}" class="rl"/><rect x="${x - 4}" y="${BUS_H + 3}" width="8" height="10" rx="1" class="res"/>`;
    s += `<text x="${x}" y="${BUS_L + 12}" font-size="8" text-anchor="middle" class="mu">120Ω</text>`;
  });
  s += `<text x="4" y="${BUS_H + 3}" font-size="9" font-weight="700" fill="var(--c)">CAN_H</text><text x="4" y="${BUS_L + 3}" font-size="9" font-weight="700" fill="var(--hl)">CAN_L</text>`;
  s += `<text x="131" y="${BUS_L + 12}" font-size="8" text-anchor="middle" class="mu jp">より線（2本をねじった線）</text>`;
  NODES.forEach((n) => {
    s += `<rect x="${n.x}" y="${BOXY}" width="118" height="70" rx="8" class="bx ${n.k}"/>`;
    s += `<text x="${n.x + 8}" y="${BOXY + 15}" class="nm">${n.name}</text>`;
    s += `<text x="${n.x + 110}" y="${BOXY + 15}" text-anchor="end" font-size="9" class="mu jp">${n.role}</text>`;
    const x = dropX(n);
    s += `<path d="M${x - 6} ${BUS_H}V${BOXY}M${x + 6} ${BUS_L}V${BOXY}" class="drop"/>`;
  });
  return s;
}
function mainBlock(f) {
  let s = `<text x="196" y="14" text-anchor="middle" font-size="9.5" class="jp">いま：${f.now}</text>`;
  const by = f.drive.includes("a") ? "a" : f.drive.length ? "r" : null;
  // バス：だれかがドミナントを出している区間は色つき
  s += `<path d="M40 ${BUS_H}H352" class="bus h ${by ?? "idle"}"/><path d="M40 ${BUS_L}H352" class="bus l ${by ?? "idle"}"/>`;
  if (by) s += `<text x="196" y="30" text-anchor="middle" font-size="8.5" class="jp ${by === "a" ? "ta" : "tr"}">ドミナント：CAN_H 約3.5V／CAN_L 約1.5V（差 約2V）</text>`;
  else s += `<text x="196" y="30" text-anchor="middle" font-size="8.5" class="mu jp">リセッシブ：CAN_H・CAN_Lとも約2.5V（差 0V）</text>`;
  NODES.forEach((n) => {
    const x = dropX(n);
    if (f.drive.includes(n.k)) s += `<path d="M${x - 6} ${BUS_H}V${BOXY}M${x + 6} ${BUS_L}V${BOXY}" class="pull ${n.k === "a" ? "a" : "r"}"/>`;
    const t = f.st[n.k];
    if (t) s += `<text x="${n.x + 8}" y="${BOXY + 40}" font-size="9.5" class="jp${/OK|ACK|完了|使う|表示|km/.test(t) ? " ok" : ""}">${t}</text>`;
    if (n.k === "a" && f.field) s += `<text x="${n.x + 8}" y="${BOXY + 58}" font-size="8.5" class="mu jp">送信中：${f.field === "ack" ? "リセッシブで待つ" : "フレーム"}</text>`;
    if (n.k !== "a" && f.field && f.field !== "ack") s += `<text x="${n.x + 8}" y="${BOXY + 58}" font-size="8.5" class="mu jp">受信中</text>`;
  });
  return s;
}

const FIELD_LABEL = { sof: "SOF", id: `ID ${hx(ID_A, 3)}`, ctl: "制御", data: `データ ${hx(DATA)}`, crc: "CRC", crcd: "", ack: "ACK", ackd: "", eof: "EOF" };
function mainWave() {
  const H = 84, yHi = 20, yLo = 52, T = TMAX;
  let s = `<svg viewBox="0 0 ${VW} ${H}" width="100%" role="img" aria-label="CAN_HとCAN_Lの波形">`;
  s += `<text x="4" y="${yHi + 4}" font-size="10" font-weight="700" fill="var(--c)">CAN_H</text><text x="4" y="${yLo + 4}" font-size="10" font-weight="700" fill="var(--hl)">CAN_L</text>`;
  s += `<text x="4" y="${H - 6}" font-size="8" class="mu jp">ビット</text>`;
  // スタッフビットとACKの背景
  F.seq.forEach((b, k) => {
    const cls = b.stuff ? "stf" : b.by === "r" ? "ackb" : "";
    if (cls) {
      const xa = tx(T0 + k, T), xb = tx(T0 + k + 1, T);
      s += `<rect x="${xa.toFixed(1)}" y="${yHi - 6}" width="${(xb - xa).toFixed(1)}" height="${H - yHi}" class="${cls}"/>`;
    }
  });
  // フィールドの区切りと名前
  Object.entries(span).forEach(([key, { t0, t1 }]) => {
    const xa = tx(t0, T).toFixed(1);
    s += `<line x1="${xa}" x2="${xa}" y1="4" y2="${H - 14}" stroke="var(--ln)" stroke-dasharray="2 3"/>`;
    if (FIELD_LABEL[key]) s += `<text x="${tx((t0 + t1) / 2, T).toFixed(1)}" y="10" font-size="8.5" text-anchor="middle" class="${key === "ack" ? "lr" : "mu"}">${FIELD_LABEL[key]}</text>`;
  });
  // CAN_H：ドミナントで上、CAN_L：ドミナントで下、リセッシブはどちらも真ん中
  const pts = (dom) => [[0, null], ...F.seq.map((b, k) => [T0 + k, b.v ? null : dom]), [T0 + F.seq.length, null]];
  s += `<path d="${stepPath(pts(1), T, yHi, yLo)}" fill="none" stroke="var(--c)" stroke-width="2"/>`;
  s += `<path d="${stepPath(pts(0), T, yHi, yLo)}" fill="none" stroke="var(--hl)" stroke-width="2"/>`;
  // ビットの値
  const xs = F.seq.map((_, k) => tx(T0 + k + 0.5, T).toFixed(1));
  s += `<text x="${xs.join(" ")}" y="${H - 6}" font-size="7.5" text-anchor="middle" class="mu">${F.seq.map((b) => b.v).join("")}</text>`;
  return s + "</svg>";
}

const MAIN_CSS = `
.bx{fill:var(--bg);stroke-width:1.5}.bx.a{stroke:var(--m)}.bx.b,.bx.c{stroke:var(--s)}
.res{fill:var(--card);stroke:var(--mu)}.rl{stroke:var(--mu);stroke-width:1.2}
.drop{fill:none;stroke:var(--ln);stroke-width:1.5}
.bus{stroke-width:3}.bus.h{stroke:var(--c)}.bus.l{stroke:var(--hl)}.bus.idle{opacity:.45;stroke-width:2}
.pull{fill:none;stroke-width:3}.pull.a{stroke:var(--m)}.pull.r{stroke:var(--s)}
svg .ta{fill:var(--m);font-weight:700}svg .tr{fill:var(--s);font-weight:700}svg .lr{fill:var(--s);font-weight:700}
svg .ok{fill:var(--hl);font-weight:700}
.stf{fill:var(--x);opacity:.28}.ackb{fill:var(--s);opacity:.22}
`;

/* ---------- アービトレーション：2台が同時に送り始める ---------- */
const AID = bitsOf(ID_A, 11), BID = bitsOf(ID_B, 11);
const LOSE = AID.findIndex((v, k) => v !== BID[k]); // 最初にちがうビット
const AT0 = 1, ATMAX = 1 + 1 + 11 + 3; // 待機1、SOF1、ID11、RTR・IDE・r0（その先は省略）
// 時刻ごとの値：[Aが出す, Bが出す]
const aTx = (t) => (t < AT0 ? 1 : t < AT0 + 1 ? 0 : t < AT0 + 12 ? AID[Math.floor(t - AT0 - 1)] : t < AT0 + 15 ? 0 : 1);
const bTx = (t) => (t < AT0 ? 1 : t < AT0 + 1 ? 0 : t < AT0 + 1 + LOSE + 1 ? BID[Math.floor(t - AT0 - 1)] : 1);
const idName = (k) => `ID${10 - k}`;

function arbFrames() {
  const sameTo = LOSE - 1; // ここまでは同じ
  const drv = (k) => ["a", "b"].filter((w) => (w === "a" ? AID : BID)[k] === 0);
  // cur：枠で囲むビット、done：送り終えたビット数（薄くする）、bus：バスの値、drive：ドミナントを出しているECU、out：Bが負けたあと
  return [
    { title: "待機", reveal: 0.6, cur: null, done: [0, 0], bus: 1, drive: [], out: false, st: { a: `${hx(ID_A, 3)} を送りたい`, b: `${hx(ID_B, 3)} を送りたい` },
      text: `ECU Aは${hx(ID_A, 3)}（車速）、ECU Bは${hx(ID_B, 3)}を送りたい。バスが空いた瞬間に、<b>2台が同時に</b>送り始めてしまう。` },
    { title: "SOF：同時にスタート", reveal: AT0 + 0.8, cur: null, done: [0, 0], bus: 0, drive: ["a", "b"], out: false, st: { a: "送った 0／読んだ 0", b: "送った 0／読んだ 0" },
      text: "2台とも、同時にSOF（ドミナント）を出した。CANのECUは、<b>1ビット送るたびに、バスの値を読み返して</b>自分が送った値と比べている。" },
    { title: `${idName(0)}：同じ値`, reveal: AT0 + 1.8, cur: 0, done: [0, 0], bus: AID[0], drive: drv(0), out: false, st: { a: `送った ${AID[0]}／読んだ ${AID[0]}`, b: `送った ${BID[0]}／読んだ ${BID[0]}` },
      text: "IDを上の桁（MSB）から送る。2台とも同じ値なので、バスの値も同じ。どちらも「自分の送った値が通った」ので、そのまま続ける。" },
    { title: `${idName(1)}〜${idName(sameTo)}：しばらく同じ`, reveal: AT0 + 1 + sameTo + 0.8, cur: sameTo, done: [sameTo, sameTo], bus: AID[sameTo], drive: drv(sameTo), out: false,
      st: { a: `送った ${AID[sameTo]}／読んだ ${AID[sameTo]}`, b: `送った ${BID[sameTo]}／読んだ ${BID[sameTo]}` },
      text: `${idName(1)}から${idName(sameTo)}まで、2つのIDは同じビットが続く。バスの上では2台の信号がぴったり重なっていて、だれも困らない。` },
    { title: `${idName(LOSE)}：ちがう値！`, reveal: AT0 + 1 + LOSE + 0.8, cur: LOSE, done: [LOSE, LOSE], bus: 0, drive: drv(LOSE), out: false,
      st: { a: `送った ${AID[LOSE]}／読んだ 0 → 続ける`, b: `送った ${BID[LOSE]}／読んだ 0 → 負け` },
      text: `${idName(LOSE)}で、Aは<b>0（ドミナント）</b>、Bは<b>1（リセッシブ）</b>を出した。ドミナントが勝つので、バスは0。Bは「1を送ったのに0が読めた」ので、<b>自分より優先度の高いメッセージがいる</b>と気づき、送るのをやめる。` },
    { title: "Aはそのまま送り続ける", reveal: AT0 + 15, cur: null, done: [11, LOSE + 1], bus: 0, drive: ["a"], out: true, st: { a: "送信を続ける", b: `受信側に回る（${hx(ID_A, 3)}を受信）` },
      text: `Aは、負けたことに気づかないまま、何事もなかったように送り続ける。Bは受信側に回り、Aのフレーム（${hx(ID_A, 3)}）を受け取る（ACKも返す）。` },
    { title: "完了", reveal: 1, cur: null, done: [11, LOSE + 1], bus: 1, drive: [], out: true, st: { a: "送信完了", b: `空いたら ${hx(ID_B, 3)} を再送` },
      text: `Bは、バスが空いたら${hx(ID_B, 3)}を送り直す。勝ったAのフレームは<b>1ビットも壊れていない</b>ので、時間のムダがない。<b>IDの数字が小さいほど優先度が高い</b>のは、このしくみのため。` },
  ];
}

const ACX = (side, k) => (side === "a" ? 18 : 213) + k * 14.5;
function arbStatic() {
  let s = `<defs><rect id="c" y="76" width="12.5" height="20" rx="3"/></defs>`;
  s += `<path d="M20 22H370" class="bus h idle"/><path d="M20 32H370" class="bus l idle"/>`;
  s += `<text x="4" y="25" font-size="8" font-weight="700" fill="var(--c)">H</text><text x="4" y="35" font-size="8" font-weight="700" fill="var(--hl)">L</text>`;
  [["a", 8, "ECU A", ID_A, AID], ["b", 203, "ECU B", ID_B, BID]].forEach(([k, x, nm, id, bits]) => {
    s += `<rect x="${x}" y="48" width="179" height="100" rx="8" class="bx ${k}"/>`;
    s += `<text x="${x + 8}" y="63" class="nm">${nm}</text><text x="${x + 171}" y="63" text-anchor="end" font-size="9" class="mu">ID ${hx(id, 3)}</text>`;
    s += `<path d="M${x + 84} 22V48M${x + 96} 32V48" class="drop"/>`;
    const g = {};
    bits.forEach((v, j) => (g[k + v] ??= []).push(ACX(k, j)));
    for (const [c, xs] of Object.entries(g)) s += `<g class="${c}">${xs.map((cx) => `<use href="#c" x="${cx}"/>`).join("")}</g>`;
    s += `<text x="${bits.map((_, j) => (ACX(k, j) + 6.25).toFixed(1)).join(" ")}" y="90" class="cv">${bits.join("")}</text>`;
    s += `<text x="${ACX(k, 0)}" y="108" font-size="7.5" class="mu">ID10</text><text x="${ACX(k, 10) + 12.5}" y="108" font-size="7.5" class="mu" text-anchor="end">ID0</text>`;
  });
  return s;
}
function arbBlock(f) {
  let s = "";
  if (f.drive.length) s += `<path d="M20 22H370" class="bus h a"/><path d="M20 32H370" class="bus l a"/>`;
  s += `<text x="196" y="14" text-anchor="middle" font-size="9" class="jp">バスの値：${f.bus === 0 ? "0（ドミナント）" : "1（リセッシブ）"}</text>`;
  ["a", "b"].forEach((k, i) => {
    const x = k === "a" ? 8 : 203;
    const done = f.done[i];
    if (done > 0) s += `<rect x="${ACX(k, 0) - 1}" y="75" width="${done * 14.5}" height="22" class="dim"/>`;
    if (f.cur !== null) s += `<rect x="${ACX(k, f.cur) - 1.5}" y="74.5" width="15.5" height="23" rx="4" class="ol"/>`;
    if (f.drive.includes(k)) s += `<path d="M${x + 84} 22V48M${x + 96} 32V48" class="pull ${k}"/>`;
    const t = f.st[k];
    s += `<text x="${x + 8}" y="126" font-size="9.5" class="jp${k === "b" && /負け|再送|受信側/.test(t) ? " ng" : /続ける|完了/.test(t) ? " ok" : ""}">${t}</text>`;
    if (f.out && k === "b") s += `<text x="${x + 8}" y="141" font-size="8.5" class="mu jp">送信をやめて、受信だけする</text>`;
  });
  return s;
}
function arbWave() {
  const H = 104, T = ATMAX, rows = [["a", "Aが出す", 18, 30], ["b", "Bが出す", 46, 58], ["bus", "バス", 76, 88]];
  let s = `<svg viewBox="0 0 ${VW} ${H}" width="100%" role="img" aria-label="ECU AとECU Bが出す値と、バスの値">`;
  const labels = ["SOF", ...AID.map((_, k) => idName(k)), "RTR", "IDE", "r0"];
  labels.forEach((l, k) => {
    s += `<text x="${tx(AT0 + 0.5 + k, T).toFixed(1)}" y="9" font-size="7" text-anchor="middle" class="${k === LOSE + 1 ? "lr" : "mu"}">${l}</text>`;
  });
  const xl = tx(AT0 + 1 + LOSE, T), xr = tx(AT0 + 2 + LOSE, T);
  s += `<rect x="${xl.toFixed(1)}" y="12" width="${(xr - xl).toFixed(1)}" height="${H - 14}" class="lose"/>`;
  rows.forEach(([k, nm, yHi, yLo]) => {
    s += `<text x="4" y="${yLo}" font-size="9.5" font-weight="700" class="jp ${k === "a" ? "ta" : k === "b" ? "tr" : ""}">${nm}</text>`;
    const fn = k === "a" ? aTx : k === "b" ? bTx : (t) => aTx(t) & bTx(t);
    const pts = [];
    for (let t = 0; t < T; t++) pts.push([t, fn(t + 0.5)]);
    if (k === "b") {
      const cut = AT0 + 2 + LOSE;
      s += `<path d="${stepPath(pts.filter(([t]) => t < cut), T, yHi, yLo).replace(/H[\d.]+$/, "H" + tx(cut, T).toFixed(1))}" fill="none" stroke="var(--s)" stroke-width="2"/>`;
      s += `<path d="M${tx(cut, T).toFixed(1)} ${yHi}H${tx(T, T).toFixed(1)}" fill="none" stroke="var(--mu)" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    } else s += `<path d="${stepPath(pts, T, yHi, yLo)}" fill="none" stroke="${k === "a" ? "var(--m)" : "var(--tx)"}" stroke-width="2"/>`;
  });
  return s + "</svg>";
}
const ARB_CSS = `
.bx{fill:var(--bg);stroke-width:1.5}.bx.a{stroke:var(--m)}.bx.b{stroke:var(--s)}
.drop{fill:none;stroke:var(--ln);stroke-width:1.5}
.bus{stroke-width:3}.bus.h{stroke:var(--c)}.bus.l{stroke:var(--hl)}.bus.idle{opacity:.45;stroke-width:2}
.pull{fill:none;stroke-width:3}.pull.a{stroke:var(--m)}.pull.b{stroke:var(--s)}
.a0,.a1{fill:var(--m)}.b0,.b1{fill:var(--s)}.a1,.b1{opacity:.22}.a0,.b0{opacity:.67}
.ol{fill:none;stroke:var(--tx);stroke-width:1.5}.dim{fill:var(--bg);opacity:.6}
svg .cv{font-size:10px;font-weight:700;text-anchor:middle}
svg .ta{fill:var(--m);font-weight:700}svg .tr{fill:var(--s);font-weight:700}svg .lr{fill:var(--er);font-weight:700}
svg .ok{fill:var(--hl);font-weight:700}svg .ng{fill:var(--er);font-weight:700}
.lose{fill:var(--er);opacity:.12}
`;

/* ---------- 差動信号とノイズ（タブ） ---------- */
function noiseTabs() {
  const bits = [1, 0, 0, 1, 0, 1, 1, 0, 1, 1];
  const n = bits.length, W = VW, X0n = 70, X1n = 690;
  const xt = (t) => X0n + ((X1n - X0n) * t) / n;
  const yv = (v) => 78 - v * 14; // 電圧（V）→ y
  const path = (fn) => {
    let d = "";
    for (let i = 0; i <= 140; i++) {
      const t = (n * i) / 140, x = xt(t).toFixed(1), y = yv(fn(t)).toFixed(1);
      d += (i ? "L" : "M") + x + " " + y;
    }
    return d;
  };
  const dom = (t) => bits[Math.min(n - 1, Math.floor(t))] === 0;
  const body = (noise, desc) => {
    const nz = (t) => (noise ? 0.6 * Math.sin(t * 5.3) + 0.3 * Math.sin(t * 13.1) : 0);
    const H = (t) => (dom(t) ? 3.5 : 2.5) + nz(t), L = (t) => (dom(t) ? 1.5 : 2.5) + nz(t);
    let s = `<svg viewBox="0 0 ${W} 150" width="100%" role="img" aria-label="CAN_HとCAN_L、その差">`;
    s += `<text x="4" y="${yv(3.5) + 3}" font-size="10" font-weight="700" fill="var(--c)">CAN_H</text><text x="4" y="${yv(1.5) + 3}" font-size="10" font-weight="700" fill="var(--hl)">CAN_L</text>`;
    bits.forEach((b, k) => (s += `<text x="${xt(k + 0.5).toFixed(1)}" y="10" font-size="9" text-anchor="middle" class="mu">${b}</text>`));
    s += `<path d="${path(H)}" fill="none" stroke="var(--c)" stroke-width="2"/><path d="${path(L)}" fill="none" stroke="var(--hl)" stroke-width="2"/>`;
    // 差（H−L）
    s += `<text x="4" y="128" font-size="10" font-weight="700" class="jp">差 H−L</text>`;
    s += `<path d="${path((t) => (dom(t) ? 2 : 0) + 0).replace(/ ([\d.]+)/g, (m, y) => " " + (Number(y) + 58).toFixed(1))}" fill="none" stroke="var(--m)" stroke-width="2.5"/>`;
    s += `<line x1="${X0n}" x2="${X1n}" y1="108" y2="108" stroke="var(--ln)" stroke-dasharray="3 3"/>`;
    s += `</svg>`;
    return `<p>${desc}</p><div class="wv">${s}</div>`;
  };
  return tabs({
    items: [
      { label: "ノイズなし", sub: "きれいな波形", body: body(false, "ドミナント（0）でCAN_Hが上がりCAN_Lが下がる。リセッシブ（1）のときは2本とも約2.5Vで、線が重なって1本に見える。受信側が見ているのは<b>2本の差</b>（下の青）。") },
      { label: "ノイズあり", sub: "2本に同じノイズ", body: body(true, "近くのモーターなどからノイズが来ても、<b>より線の2本には同じように乗る</b>。1本ずつ見るとぐちゃぐちゃだが、<b>差をとるとノイズが打ち消されて</b>、元の0/1がそのまま読める。") },
    ],
    legend: "上の数字＝送ったビット（0＝ドミナント、1＝リセッシブ）。差がおよそ2Vなら0、およそ0Vなら1",
  });
}

writeEmbeds(ARTICLE, {
  noise: noiseTabs(),
  main: stepper({
    frames: mainFrames().map((f) => ({ ...f, reveal: f.reveal === 1 ? 1 : f.reveal / TMAX })),
    viewBox: "0 0 392 166",
    aria: "CANバスにつながった3台のECUと、CAN_H・CAN_L・終端抵抗",
    blockStatic: mainStatic(),
    blockFrame: mainBlock,
    wave: mainWave(),
    legend: `標準フォーマット（11ビットID）のデータフレーム／青＝ECU Aが動かす、橙＝受信側が動かす（ACK）／ピンクの帯＝スタッフビット／下の数字＝線に流れるビット（0＝ドミナント）`,
    css: MAIN_CSS,
  }),
  arb: stepper({
    frames: arbFrames().map((f) => ({ ...f, reveal: f.reveal === 1 ? 1 : f.reveal / ATMAX })),
    viewBox: "0 0 392 156",
    aria: "同時に送り始めたECU AとECU B",
    blockStatic: arbStatic(),
    blockFrame: arbBlock,
    wave: arbWave(),
    legend: `波形は論理値（Low＝0＝ドミナント）／バス＝AとBの値のAND（どちらかが0なら0）／赤い帯＝勝ち負けが決まったビット`,
    css: ARB_CSS,
  }),
});
