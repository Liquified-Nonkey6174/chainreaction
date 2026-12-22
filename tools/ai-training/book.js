// node book.js <size> <part> <parts> <games> : win rate of the 1st placer for every canonical 2-player opening
const fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(require('path').join(__dirname, '../../index.html'), 'utf8');
const eng = html.match(/<script id="smartass-engine">([\s\S]*?)<\/script>/)[1];
const ctx = { console, Math, Date, Int16Array, Int8Array, Array, JSON }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(eng, ctx);
const om = html.slice(html.indexOf('// ======== OPENINGS ========'), html.indexOf("// ---- this game's opening ----"));
vm.runInThisContext(om);
const AI = ctx.SmartassAI, I = AI._internals;
const size = +process.argv[2], part = +process.argv[3], parts = +process.argv[4], G = +process.argv[5];
const ops = []; for (const f of squareKinds(size)) for (const o of openingReplies(size, f)) ops.push(o.key);
function to2D(st) { const b = []; for (let r = 0; r < size; r++) { b.push([]); for (let c = 0; c < size; c++) b[r].push({ owner: st.own[r * size + c], dots: st.dots[r * size + c] }); } return b; }
const FAST = Object.assign({}, I.DEFAULT_OPTS, { timeMs2p: 60, depth2p: 4 });
const out = {};
ops.forEach((key, oi) => {
  if (oi % parts !== part) return;
  let w0 = 0;
  for (let g = 0; g < G; g++) {
    const st = { own: new Int16Array(size * size).fill(-1), dots: new Int8Array(size * size) };
    key.forEach((i, p) => { st.own[i] = p; st.dots[i] = 4; });
    I.cascade(st, size, 2);
    let s = st, winner = -1;
    for (let m = 0; m < 3000; m++) {
      const p = m % 2, c = [0, 0]; for (let i = 0; i < s.own.length; i++) if (s.own[i] >= 0) c[s.own[i]]++;
      if (!c[0]) { winner = 1; break; } if (!c[1]) { winner = 0; break; }
      let idx;
      if (Math.random() < 0.08) { const own = []; for (let i = 0; i < s.own.length; i++) if (s.own[i] === p) own.push(i); idx = own[Math.floor(Math.random() * own.length)]; }
      else { const pk = AI.pickMove(to2D(s), size, p, { numPlayers: 2, alive: [true, true], order: [1 - p], lose: false }, null, FAST); idx = pk[0] * size + pk[1]; }
      s = I.applyClick(s, size, 2, idx);
    }
    if (winner === 0) w0++;
  }
  out[key.join(',')] = [w0, G];
  fs.writeFileSync('book_' + size + '_' + part + '.json', JSON.stringify(out));
});
console.log('done', part);
