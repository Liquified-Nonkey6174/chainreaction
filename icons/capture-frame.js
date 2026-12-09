// Makes the group chat picture from real game frames.
// Plays AI-only games of index.html in headless Chromium at real speed and saves frames
// taken mid-explosion. Pick the one you like and resize it to 1024x1024 as gc-profile.png.
// Usage (needs Playwright):  node icons/capture-frame.js   -> frames in icons/frames/
// The game's timers and the CSS animations both run in real time; only at the moment of a
// capture are animations paused and this wave's animations set to one shared moment in time.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const OUT = path.join(__dirname, 'frames') + '/';
fs.mkdirSync(OUT, { recursive: true });
const PAGE = 'file://' + path.join(__dirname, '..', 'index.html');
const T = 228; // ms into the wave: colour fades (220ms) done, flying dots (Slow speed, 476ms) still in the air
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 3 });
  const p = await ctx.newPage();
  await p.addInitScript(() => localStorage.setItem('cr-prefs', JSON.stringify({ lastMove: false, speed: 'slow' })));
  await p.clock.install();
  await p.goto(PAGE);
  await p.clock.runFor(300);
  const cdp = await ctx.newCDPSession(p);
  let anims = []; // [{ id, at }]
  cdp.on('Animation.animationStarted', e => anims.push({ id: e.animation.id, at: Date.now() }));
  await cdp.send('Animation.enable');
  await p.click('.btn-local');
  await p.click('#player-btns >> text=0'); await p.click('#ai-btns >> text=4');
  await p.click('text=Start game'); await p.click('#cp-start-btn');
  // four clearly different colours, chosen before any move like a player would
  await p.evaluate(() => { ['Coral Red', 'Cobalt', 'Emerald', 'Gold'].forEach((n, i) => colorMap[i] = COLORS.findIndex(c => c.name === n)); updateAllCells(); });
  await p.addStyleTag({ content: '.username-bar,#local-settings,.sort-btn,#player-bar,#turn-label,#round-label,button.btn[onclick="menuPress()"],#local-screen>h1{visibility:hidden!important} .side-lb,.side-tourn-lb,.chat-section,.announce-section{display:none!important}' });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let lastSig = '', n = 0, games = 0;
  for (let step = 0; step < 40000; step++) {
    await p.clock.runFor(16); await sleep(16); // keep game time in step with real (animation) time
    const info = await p.evaluate(() => {
      const fd = document.querySelectorAll('#grid .flying-dot').length;
      const over = document.getElementById('overlay').style.display === 'flex';
      const cols = new Set(); for (const row of board) for (const c of row) if (c.owner >= 0) cols.add(c.owner);
      return { fd, over, moveNum, moveExplosions, cols: cols.size };
    });
    if (info.over) { games++; if (games >= 5) break; await p.clock.runFor(300); await sleep(300); await p.evaluate(() => playAgain()); lastSig = ''; continue; }
    const sig = info.moveNum + ':' + info.moveExplosions;
    if (info.fd >= 8 && info.cols >= 3 && sig !== lastSig) {
      lastSig = sig;
      await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });
      await p.clock.runFor(34); // the double requestAnimationFrame that launches each flying dot
      await sleep(80);
      const ids = anims.filter(a => Date.now() - a.at < 400).map(a => a.id);
      if (ids.length) await cdp.send('Animation.seekAnimations', { animations: ids, currentTime: T }).catch(() => {});
      await sleep(60);
      const bb = await (await p.$('#grid')).boundingBox();
      const pad = Math.round(Math.max(bb.width, bb.height) * 0.24), side = Math.max(bb.width, bb.height) + pad * 2;
      const name = `${OUT}f${String(n).padStart(3, '0')}_fd${info.fd}_c${info.cols}_m${info.moveNum}_g${games}.png`;
      await p.screenshot({ path: name, clip: { x: bb.x + bb.width / 2 - side / 2, y: bb.y + bb.height / 2 - side / 2, width: side, height: side } });
      await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
      n++;
    }
    if (anims.length > 500) anims = anims.filter(a => Date.now() - a.at < 2000);
  }
  console.log('frames', n, 'games', games); await b.close();
})();
