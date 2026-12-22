// node arena.js <A json> <B json> <pairs> <size> ; json: {} = Smartass, {"net":"file.json"} = learned value, opts override via "opts"
const fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(process.env.HTML || require('path').join(__dirname, '../../index.html'), 'utf8');
const eng = html.match(/<script id="smartass-engine">([\s\S]*?)<\/script>/)[1];
const ctx = { console, Math, Date, Int16Array, Int8Array, Uint8Array, Float32Array, Float64Array, Array, JSON }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(eng, ctx);
const AI = ctx.SmartassAI, I = AI._internals;
const P = [JSON.parse(process.argv[2]), JSON.parse(process.argv[3])], N = +process.argv[4], size = +process.argv[5];
// two copies of the engine can't share VNET, so a player with a net gets its own context
function engineFor(cfg) {
  if (!cfg.net) return AI;
  const c2 = { console, Math, Date, Int16Array, Int8Array, Uint8Array, Float32Array, Float64Array, Array, JSON }; c2.window = c2; vm.createContext(c2); vm.runInContext(eng, c2);
  c2.SmartassAI.setValueNet(JSON.parse(fs.readFileSync(cfg.net))); return c2.SmartassAI;
}
const E = P.map(engineFor);
const OPT = P.map(cfg => Object.assign({}, I.DEFAULT_OPTS, cfg.net ? { useNet: true } : {}, cfg.opts || {}));
function to2D(st) { const b = []; for (let r = 0; r < size; r++) { b.push([]); for (let c = 0; c < size; c++) b[r].push({ owner: st.own[r * size + c], dots: st.dots[r * size + c] }); } return b; }
let wa = 0, games = 0;
for (let g = 0; g < N; g++) {
  // random legal opening, shared by both games of the pair
  const st0 = { own: new Int16Array(size * size).fill(-1), dots: new Int8Array(size * size) };
  for (const p of [0, 1]) {
    const legal = []; for (let i = 0; i < size * size; i++) if (st0.own[i] < 0 && !I.blockedAt(st0.own, size, Math.floor(i / size), i % size)) legal.push(i);
    const i = legal[Math.floor(Math.random() * legal.length)]; st0.own[i] = p; st0.dots[i] = 4;
  }
  I.cascade(st0, size, 2);
  for (const swap of [0, 1]) {
    const who = swap ? [1, 0] : [0, 1]; // who[seat] = index into P
    let s = { own: Int16Array.from(st0.own), dots: Int8Array.from(st0.dots) }, winner = -1;
    for (let m = 0; m < 4000; m++) {
      const p = m % 2, c = [0, 0]; for (let i = 0; i < s.own.length; i++) if (s.own[i] >= 0) c[s.own[i]]++;
      if (!c[0]) { winner = 1; break; } if (!c[1]) { winner = 0; break; }
      const k = who[p], pk = E[k].pickMove(to2D(s), size, p, { numPlayers: 2, alive: [true, true], order: [1 - p], lose: false }, null, OPT[k]);
      s = I.applyClick(s, size, 2, pk[0] * size + pk[1]);
    }
    games++; if (winner >= 0 && who[winner] === 0) wa++;
  }
  if (process.env.PROG) console.log('pairs', g + 1, 'A', wa, '/', games);
}
console.log(JSON.stringify({ A: process.argv[2], B: process.argv[3], size, games, wa, pct: Math.round(1000 * wa / games) / 10 }));
