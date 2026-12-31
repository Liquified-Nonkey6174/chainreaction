// node engbook.js <size> <part> <parts> <ms> : the engine's verdict on every 2-player opening (after the opening explosion)
const fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(require('path').join(__dirname, '../../index.html'), 'utf8');
const eng = html.match(/<script id="smartass-engine">([\s\S]*?)<\/script>/)[1];
function grab(name) { const i = html.indexOf('function ' + name + '('); let d = 0, j = html.indexOf('{', i); for (; j < html.length; j++) { if (html[j] === '{') d++; else if (html[j] === '}' && --d === 0) break; } return html.slice(i, j + 1); }
const ctx = { console, Math, Date, Int16Array, Int8Array, Uint8Array, Float32Array, Float64Array, Array, JSON }; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
vm.runInContext(eng + '\n' + grab('abEngineFactory') + '\n(' + grab('abAddon') + ')();', ctx);
vm.runInThisContext(html.slice(html.indexOf('// ======== OPENINGS ========'), html.indexOf("// ---- this game's opening ----")));
const I = ctx.SmartassAI._internals, [size, part, parts, ms] = process.argv.slice(2).map(Number);
const keys = []; for (const f of squareKinds(size)) for (const o of openingReplies(size, f)) keys.push(o.key);
const out = {};
keys.forEach((key, k) => {
  if (k % parts !== part) return;
  const st = { own: new Int16Array(size * size).fill(-1), dots: new Int8Array(size * size) };
  key.forEach((i, p) => { st.own[i] = p; st.dots[i] = 4; });   // both opening 3s become 4s ...
  I.cascade(st, size, 2);                                       // ... and explode
  const r = ctx.abWinChance(size, Array.from(st.own), Array.from(st.dots), 0, 1, ms, false); // 1st placer moves first
  out[key.join(',')] = r.proven ? r.p : Math.round(r.p * 1000) / 1000;
});
fs.writeFileSync('eb' + size + '_' + part + '.json', JSON.stringify(out));
console.log('size', size, 'part', part, Object.keys(out).length);
