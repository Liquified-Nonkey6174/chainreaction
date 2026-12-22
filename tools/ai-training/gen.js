// Self-play data: node gen.js <size> <games> <out> [policy json]
// Each line: toMove winner position(one char per square: 48 + (owner+1)*8 + dots), 2-player games.
const fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(require('path').join(__dirname, '../../index.html'), 'utf8');
const eng = html.match(/<script id="smartass-engine">([\s\S]*?)<\/script>/)[1];
const ctx = { console, Math, Date, Int16Array, Int8Array, Uint8Array, Float32Array, Float64Array, Array, JSON }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(eng, ctx);
const AI = ctx.SmartassAI, I = AI._internals;
const size = +process.argv[2], G = +process.argv[3], OUT = process.argv[4], POL = process.argv[5] ? JSON.parse(process.argv[5]) : {};
if (POL.vnet) AI.setValueNet(JSON.parse(fs.readFileSync(POL.vnet)));
function to2D(st) { const b = []; for (let r = 0; r < size; r++) { b.push([]); for (let c = 0; c < size; c++) b[r].push({ owner: st.own[r * size + c], dots: st.dots[r * size + c] }); } return b; }
const OPTS = Object.assign({}, I.DEFAULT_OPTS, { timeMs2p: POL.ms || 60, depth2p: POL.depth || 4, useNet: !!POL.vnet }, POL.opts || {});
const pack = st => { let s = ''; for (let i = 0; i < st.own.length; i++) s += String.fromCharCode(48 + (st.own[i] + 1) * 8 + st.dots[i]); return s; };
const out = fs.createWriteStream(OUT);
const t0 = Date.now(); let lines = 0;
for (let g = 0; g < G; g++) {
  const st = { own: new Int16Array(size * size).fill(-1), dots: new Int8Array(size * size) };
  for (const p of [0, 1]) {
    const legal = []; for (let i = 0; i < size * size; i++) if (st.own[i] < 0 && !I.blockedAt(st.own, size, Math.floor(i / size), i % size)) legal.push([Math.floor(i / size), i % size]);
    const pk = Math.random() < 0.5 ? legal[Math.floor(Math.random() * legal.length)] : AI.pickPlacement(to2D(st), size, p, { numPlayers: 2, alive: [true, true], order: [1 - p], lose: false }, legal);
    st.own[pk[0] * size + pk[1]] = p; st.dots[pk[0] * size + pk[1]] = 3;
  }
  for (let i = 0; i < size * size; i++) if (st.own[i] >= 0) st.dots[i] = 4;
  I.cascade(st, size, 2);
  let s = st, winner = -1; const rec = [];
  for (let m = 0; m < 4000; m++) {
    const p = m % 2, c = [0, 0]; for (let i = 0; i < s.own.length; i++) if (s.own[i] >= 0) c[s.own[i]]++;
    if (!c[0]) { winner = 1; break; } if (!c[1]) { winner = 0; break; }
    rec.push(p + pack(s));
    let idx;
    if (Math.random() < (POL.rnd === undefined ? 0.08 : POL.rnd)) { const own = []; for (let i = 0; i < s.own.length; i++) if (s.own[i] === p) own.push(i); idx = own[Math.floor(Math.random() * own.length)]; }
    else { const pk = AI.pickMove(to2D(s), size, p, { numPlayers: 2, alive: [true, true], order: [1 - p], lose: false }, null, OPTS); idx = pk[0] * size + pk[1]; }
    s = I.applyClick(s, size, 2, idx);
  }
  if (winner < 0) continue;
  for (const r of rec) { out.write(r[0] + winner + r.slice(1) + '\n'); lines++; }
}
out.end(); console.log('games', G, 'positions', lines, 'sec', Math.round((Date.now() - t0) / 1000));
