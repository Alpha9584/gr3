/* What you can play in the gaming rooms: three arcade games, one for each cabinet, and table football against the computer. Duck Attack itself is in play.js. All of them draw on the same 320 x 400 canvas. */
const ARCS = [], FOOS = []; // where the machines stand: {x, y, z, k}
const beep = (a, b, t = .08, v = .05, w = 'square') => { if (AC && !G.mute) tone(a, b, t, v, w); };
const arcFont = (g, px, al = 'left') => { g.font = `700 ${px}px ui-monospace,Menlo,monospace`; g.textAlign = al; };
function arcTop(g, A, right) { g.fillStyle = '#10121a'; g.fillRect(0, 0, 320, 400); g.fillStyle = '#fff'; arcFont(g, 14); g.fillText('SCORE ' + A.score, 10, 20); arcFont(g, 14, 'right'); g.fillText('BEST ' + A.best, 310, 20); if (right) g.fillText(right, 310, 38); }
function arcEnd(g, title, sub) { g.fillStyle = '#000c'; g.fillRect(0, 145, 320, 110); arcFont(g, 24, 'center'); g.fillStyle = '#ffd93a'; g.fillText(title, 160, 188); arcFont(g, 14, 'center'); g.fillStyle = '#fff'; if (sub) g.fillText(sub, 160, 212); g.fillText(TOUCH ? 'Tap to play again' : 'Space to play again', 160, 236); }
const arcLost = A => { A.over = true; A.wait = A.t; beep(300, 70, .5, .07, 'sawtooth'); if (A.score > A.best) { A.best = A.score; try { localStorage.setItem(ARCADE[A.k].key, A.best); } catch { } } };

/* Invoice Snake: eat the invoices, do not bite yourself */
const SN = { w: 16, h: 17, c: 20, y: 52 };
function snakeFood(A) { do A.f = [Math.random() * SN.w | 0, Math.random() * SN.h | 0]; while (A.s.some(q => q[0] === A.f[0] && q[1] === A.f[1])); }
function snakeTurn(A, x, y) { const l = A.q.at(-1) || A.d; if (x === -l[0] && y === -l[1] || x === l[0] && y === l[1] || A.q.length > 1) return; A.q.push([x, y]); }
function snakeStep(dt) {
  const A = AR; A.t += dt; if (A.over) return; A.n -= dt; if (A.n > 0) return; A.n = Math.max(.07, .17 - A.s.length * .0022); if (A.q.length) A.d = A.q.shift(); const h = [(A.s[0][0] + A.d[0] + SN.w) % SN.w, (A.s[0][1] + A.d[1] + SN.h) % SN.h], eat = h[0] === A.f[0] && h[1] === A.f[1]; if (!eat) A.s.pop();
  if (A.s.some(q => q[0] === h[0] && q[1] === h[1])) { A.s.unshift(h); arcLost(A); return; } A.s.unshift(h); if (eat) { A.score += 10; beep(500, 900, .09); snakeFood(A); }
}
function snakeDraw() {
  const g = $('arcv').getContext('2d'), A = AR, { c, y } = SN; arcTop(g, A, 'INVOICES ' + (A.score / 10)); g.fillStyle = '#171b26'; g.fillRect(0, y, 320, SN.h * c); g.fillStyle = '#1d2230'; for (let i = 0; i < SN.w; i++) for (let j = i % 2; j < SN.h; j += 2) g.fillRect(i * c, y + j * c, c, c);
  { const x = A.f[0] * c, q = y + A.f[1] * c; g.fillStyle = '#fff'; g.fillRect(x + 4, q + 2, 12, 16); g.fillStyle = '#8f8f8f'; for (const o of [6, 9, 12]) g.fillRect(x + 6, q + o, 8, 1); g.fillStyle = '#e8622a'; g.fillRect(x + 6, q + 14, 5, 2); }
  A.s.forEach((s, i) => { g.fillStyle = i ? (i % 2 ? '#2fbf71' : '#28a864') : '#7af0ae'; g.beginPath(); g.roundRect(s[0] * c + 1, y + s[1] * c + 1, c - 2, c - 2, 6); g.fill(); }); { const [a, b] = A.s[0], cx = a * c + 10 + A.d[0] * 4, cy = y + b * c + 10 + A.d[1] * 4; g.fillStyle = '#10121a'; for (const e of [-1, 1]) g.fillRect(cx + A.d[1] * 4 * e - 1.5, cy + A.d[0] * 4 * e - 1.5, 3, 3); }
  if (A.over) arcEnd(g, 'YOU BIT YOURSELF', A.score / 10 + ' invoices processed');
}

/* Bug Breaker: a wall of bugs, one ball */
function bugWave(A) { A.lvl++; A.bugs = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) A.bugs.push({ x: 8 + c * 38.5, y: 56 + r * 20, r, hp: r === 0 && A.lvl > 1 ? 2 : 1 }); bugServe(A); }
function bugServe(A) { A.b = { x: A.x, y: 360, u: 0, v: 0, on: false }; }
function bugStep(dt) {
  const A = AR, k = G.keys; A.t += dt; if (A.over) return; A.x = Math.max(30, Math.min(290, A.x + ((k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0)) * 290 * dt)); const b = A.b, sp = 215 + A.lvl * 22;
  if (!b.on) { b.x = A.x; if (k.Space && A.t > .4) { b.on = true; const a = (Math.random() - .5) * .9; b.u = Math.sin(a) * sp; b.v = -Math.cos(a) * sp; k.Space = false; beep(300, 600); } return; }
  for (let n = 0; n < 3; n++) { const h = dt / 3; b.x += b.u * h; b.y += b.v * h; if (b.x < 5 || b.x > 315) { b.u = Math.abs(b.u) * (b.x < 5 ? 1 : -1); b.x = Math.max(5, Math.min(315, b.x)); } if (b.y < 48) { b.v = Math.abs(b.v); b.y = 48; }
    if (b.v > 0 && b.y > 363 && b.y < 378 && Math.abs(b.x - A.x) < 33) { const a = (b.x - A.x) / 33 * 1.05; b.u = Math.sin(a) * sp; b.v = -Math.cos(a) * sp; beep(260, 340, .05); }
    const i = A.bugs.findIndex(q => b.x > q.x - 4 && b.x < q.x + 38 && b.y > q.y - 4 && b.y < q.y + 20); if (i >= 0) { const q = A.bugs[i], dx = Math.min(b.x - q.x + 4, q.x + 38 - b.x), dy = Math.min(b.y - q.y + 4, q.y + 20 - b.y); if (dx < dy) b.u = Math.abs(b.u) * (b.x < q.x + 17 ? -1 : 1); else b.v = Math.abs(b.v) * (b.y < q.y + 8 ? -1 : 1); if (--q.hp <= 0) { A.bugs.splice(i, 1); A.score += (5 - q.r) * 10; } beep(620, 420, .06); if (!A.bugs.length) { beep(400, 1200, .3); bugWave(A); return; } } }
  if (b.y > 405) { A.lives--; beep(220, 90, .3); if (A.lives <= 0) arcLost(A); else bugServe(A); }
}
function bugDraw() {
  const g = $('arcv').getContext('2d'), A = AR, C = ['#ff5d8f', '#ff8a3a', '#ffcc33', '#5fe3a1', '#4ab8ff']; arcTop(g, A, 'SPRINT ' + A.lvl); arcFont(g, 14); g.fillText('LIVES ' + Math.max(0, A.lives), 10, 38);
  for (const q of A.bugs) { const x = q.x + 17, y = q.y + 8; g.strokeStyle = C[q.r]; g.lineWidth = 2; g.beginPath(); for (const s of [-1, 0, 1]) { g.moveTo(x + s * 6 - 9, y - 5 + Math.abs(s) * 2); g.lineTo(x + s * 6 + 9 - (s < 0 ? 0 : 0), y + 6 - Math.abs(s) * 2); } g.stroke(); g.fillStyle = q.hp > 1 ? '#fff' : C[q.r]; g.beginPath(); g.ellipse(x, y, 12, 7, 0, 0, 7); g.fill(); g.fillStyle = '#10121a'; g.fillRect(x + 6, y - 3, 2, 2); g.fillRect(x + 6, y + 1, 2, 2); g.fillRect(x - 3, y - 7, 1.5, 14); }
  g.fillStyle = '#c58ab6'; g.beginPath(); g.roundRect(A.x - 28, 368, 56, 9, 4); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(A.b.x, A.b.y, 5, 0, 7); g.fill(); if (!A.b.on && !A.over) { arcFont(g, 14, 'center'); g.fillText(TOUCH ? 'Tap to launch' : 'Space to launch', 160, 260); } if (A.over) arcEnd(g, 'THE BUGS SHIPPED', 'They call it a feature now');
}

/* table football: you are blue and play upwards, first to five */
const FROWS = [[374, 1, 1], [334, 2, 1], [294, 3, 0], [240, 4, 1], [186, 4, 0], [132, 3, 1], [92, 2, 0], [52, 1, 0]].map(([y, n, me]) => ({ y, n, me: !!me, gap: n > 1 ? 250 / n : 0, room: n > 1 ? (300 - 250 / n * (n - 1)) / 2 - 8 : 55 }));
function foosServe(A, v = Math.random() < .5 ? 1 : -1) { A.b = { x: 160 + (Math.random() - .5) * 60, y: 213, u: (Math.random() - .5) * 120, v: v * 70 }; A.hold = .7; A.stuck = 0; }
function foosStep(dt) {
  const A = AR, k = G.keys; A.t += dt; if (A.over) return; const want = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0); if (want) A.at = null; A.p = A.at != null ? A.p + Math.max(-3 * dt, Math.min(3 * dt, A.at - A.p)) : A.p + want * 2.2 * dt; A.p = Math.max(-1, Math.min(1, A.p));
  A.kick = Math.max(0, A.kick - dt); if (k.Space && !A.held) { A.kick = .16; beep(140, 90, .05, .05); } A.held = !!k.Space; A.hold -= dt; const b = A.b;
  { const r = FROWS.filter(r => !r.me).reduce((a, r) => Math.abs(r.y - b.y - 10) < Math.abs(a.y - b.y - 10) ? r : a); let best = 0, bd = 1e9; for (let i = 0; i < r.n; i++) { const o = b.x - (160 + (i - (r.n - 1) / 2) * r.gap); if (Math.abs(o) < bd) { bd = Math.abs(o); best = o; } } const w = Math.max(-1, Math.min(1, best / r.room + Math.sin(A.t * 1.7) * .16)), s = (1 + A.me * .12) * dt; A.c += Math.max(-s, Math.min(s, w - A.c)); A.ck = Math.max(0, A.ck - dt); }
  if (A.hold > 0) return;
  for (let n = 0; n < 3; n++) { const h = dt / 3; b.x += b.u * h; b.y += b.v * h; const goal = Math.abs(b.x - 160) < 44; if (b.x < 14 || b.x > 306) { b.u = Math.abs(b.u) * (b.x < 14 ? .85 : -.85); b.x = Math.max(14, Math.min(306, b.x)); beep(180, 150, .03, .03); }
    if (b.y < 36 || b.y > 390) { if (goal) { const mine = b.y < 36; mine ? A.me++ : A.cpu++; A.score = A.me; beep(mine ? 500 : 260, mine ? 1000 : 120, .35, .08); if (A.me >= 5 || A.cpu >= 5) { A.over = true; A.wait = A.t; if (A.me >= 5) { A.best++; try { localStorage.setItem(ARCADE[3].key, A.best); } catch { } } } else foosServe(A, mine ? -1 : 1); return; } b.v = Math.abs(b.v) * (b.y < 36 ? .85 : -.85); b.y = Math.max(36, Math.min(390, b.y)); beep(180, 150, .03, .03); }
    for (const r of FROWS) { if (Math.abs(b.y - r.y) > 13) continue; const p = r.me ? A.p : A.c, d = r.me ? -1 : 1; for (let i = 0; i < r.n; i++) { const x = 160 + (i - (r.n - 1) / 2) * r.gap + p * r.room, ox = b.x - x; if (Math.abs(ox) > 13) continue;
      const near = Math.abs(b.y - r.y) < 13, shoot = r.me ? A.kick > 0 : (b.y - r.y) * d > -3 && A.ck <= 0 && Math.random() < .12; if (shoot && near) { const s = r.me ? 430 : 300 + A.me * 22; b.v = d * s; b.u = ox * (r.me ? 11 : 9) + (r.me ? 0 : (160 - b.x) * .7); b.y = r.y + d * 13.5; if (!r.me) A.ck = .5; beep(320, 160, .07, .07); } else if (Math.abs(b.y - r.y) < 10 && (b.y - r.y) * b.v < 0) { b.v *= -.45; b.u = b.u * .6 + ox * 5; b.y = r.y + Math.sign(b.y - r.y || -d) * 10.5; } } } }
  b.u *= 1 - .22 * dt; b.v *= 1 - .22 * dt; const s = Math.hypot(b.u, b.v); A.stuck = s < 45 ? A.stuck + dt : 0; if (A.stuck > .8) { b.v += (Math.random() < .5 ? -1 : 1) * 120; b.u += (Math.random() - .5) * 160; A.stuck = 0; }
}
function foosDraw() {
  const g = $('arcv').getContext('2d'), A = AR; g.fillStyle = '#3a2a1c'; g.fillRect(0, 0, 320, 400); g.fillStyle = '#2c8a4b'; g.fillRect(8, 30, 304, 366); g.strokeStyle = '#ffffff88'; g.lineWidth = 2; g.strokeRect(8, 30, 304, 366); g.beginPath(); g.moveTo(8, 213); g.lineTo(312, 213); g.stroke(); g.beginPath(); g.arc(160, 213, 38, 0, 7); g.stroke(); g.fillStyle = '#0c1410'; g.fillRect(116, 24, 88, 8); g.fillRect(116, 392, 88, 8);
  g.fillStyle = '#fff'; arcFont(g, 14); g.fillText('YOU ' + A.me, 10, 18); arcFont(g, 14, 'right'); g.fillText('COMPUTER ' + A.cpu, 310, 18); arcFont(g, 12, 'center'); g.fillText('WINS ' + A.best, 150, 18);
  for (const r of FROWS) { g.fillStyle = '#c9ced2'; g.fillRect(0, r.y - 1.5, 320, 3); const p = r.me ? A.p : A.c, kick = r.me ? A.kick / .16 : Math.max(0, A.ck - .34) / .16; for (let i = 0; i < r.n; i++) { const x = 160 + (i - (r.n - 1) / 2) * r.gap + p * r.room, d = r.me ? -1 : 1; g.fillStyle = r.me ? '#3f8cff' : '#e2453c'; g.beginPath(); g.roundRect(x - 9, r.y - 5, 18, 10, 4); g.fill(); g.fillRect(x - 3.5, r.y - 3 + (d > 0 ? 0 : -kick * 9 - 5), 7, 8 + kick * 9); g.fillStyle = '#f2c9a4'; g.beginPath(); g.arc(x, r.y, 4.2, 0, 7); g.fill(); } }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(A.b.x, A.b.y, 5, 0, 7); g.fill(); g.strokeStyle = '#0005'; g.lineWidth = 1; g.stroke(); if (A.over) arcEnd(g, A.me >= 5 ? 'YOU WIN' : 'THE COMPUTER WINS', A.me + ' - ' + A.cpu);
}

/* ---------- the machines ---------- */
const ARCADE = [
  { n: 'Duck Attack', key: 'duckattack', help: ['A and D to move, Space to shoot', 'Hold and slide to move and shoot'], start: () => { Object.assign(AR, { x: 160, shots: [], eggs: [], ducks: [], dir: 1, lvl: 0, lives: 3, cool: 0, safe: 1 }); wave(); }, step: arcStep, draw: arcDraw },
  { n: 'Invoice Snake', key: 'gr3snake', help: ['Arrows or W A S D to steer', 'Swipe to steer'], start: () => { Object.assign(AR, { s: [[8, 8], [7, 8], [6, 8]], d: [1, 0], q: [], n: .5 }); snakeFood(AR); }, step: snakeStep, draw: snakeDraw },
  { n: 'Bug Breaker', key: 'gr3bugs', help: ['A and D to move, Space to launch', 'Slide to move, tap to launch'], start: () => { Object.assign(AR, { x: 160, lvl: 0, lives: 3 }); bugWave(AR); }, step: bugStep, draw: bugDraw },
  { n: 'Table football', key: 'gr3foos', help: ['A and D to slide, Space to kick. First to 5', 'Slide to move, tap to kick. First to 5'], start: () => { Object.assign(AR, { p: 0, c: 0, me: 0, cpu: 0, kick: 0, ck: 0, at: null }); foosServe(AR); }, step: foosStep, draw: foosDraw }];
function openArcade(k = AR?.k || 0) {
  const a = ARCADE[k]; let best = 0; try { best = +localStorage.getItem(a.key) || 0; } catch { } AR = { k, score: 0, best, over: false, t: 0, last: performance.now() }; if (G.mode !== 'arcade') setMode('arcade'); G.keys = {}; a.start(); $('arcv').setAttribute('aria-label', a.n); document.querySelectorAll('#arc small').forEach((e, i) => { e.textContent = a.help[i]; }); $('arcv').focus(); if (!arcLoop.on) { arcLoop.on = true; requestAnimationFrame(arcLoop); }
}
function arcLoop(now) { if (G.mode !== 'arcade') { arcLoop.on = false; return; } requestAnimationFrame(arcLoop); const k = AR.k; ARCADE[k].step(Math.min(.05, Math.max(0, now - AR.last) / 1000)); AR.last = now; ARCADE[k].draw(); }
function arcKey(e) {
  if (e.code === 'Escape' || e.code === 'KeyE') { setMode('play'); return; } if (/^(Space|Arrow)/.test(e.code)) e.preventDefault(); if (e.code === 'Space' && AR.over && AR.t - AR.wait >= 0) return openArcade();
  const d = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[e.code]; if (AR.k === 1 && d && !AR.over) snakeTurn(AR, ...d); G.keys[e.code] = true;
}
function arcPointer() { // mouse and fingers
  const v = $('arcv'); let s = null; const at = e => e.offsetX / v.clientWidth * 320;
  v.addEventListener('pointermove', e => { if (!AR || !(e.buttons || e.pointerType === 'mouse')) return; if (AR.k === 1) { if (!s) return; const dx = e.offsetX - s[0], dy = e.offsetY - s[1]; if (Math.hypot(dx, dy) > 22) { if (!AR.over) snakeTurn(AR, ...(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)])); s = [e.offsetX, e.offsetY]; } } else if (AR.k === 3) AR.at = Math.max(-1, Math.min(1, (at(e) - 160) / 110)); else AR.x = Math.max(16, Math.min(304, at(e))); });
  v.addEventListener('pointerdown', e => { s = [e.offsetX, e.offsetY]; if (AR.over) { if (AR.t - AR.wait >= 0) openArcade(); } else G.keys.Space = true; }); addEventListener('pointerup', () => { s = null; G.keys.Space = false; });
}
function arcUse() { // which machine is in reach
  let b = null, bd = 9; for (const [L, r] of [[ARCS, 1.35], [FOOS, 1.6]]) for (const a of L) { const d = Math.hypot(a.x - G.x, a.z - G.z); if (Math.abs(a.y - G.y) < 1 && d < r && d < bd) { bd = d; b = a; } } const k = b ? b.k ?? 3 : 0; return b && ['Play ' + (k === 3 ? 'table football' : ARCADE[k].n), () => openArcade(k)];
}
function arcScreens() { // what the cabinets show while nobody plays
  const scr = (i, c, name, draw) => canvasMat('arc' + i, 256, 200, (g, w, h) => { g.fillStyle = '#05070d'; g.fillRect(0, 0, w, h); draw(g); g.fillStyle = c; g.textAlign = 'center'; g.font = 'bold 17px monospace'; g.fillText(name, w / 2, 21); }, { glow: 1.2 });
  scr(0, '#ffcc33', 'DUCK ATTACK', g => { for (let y = 0; y < 3; y++) for (let x = 0; x < 7; x++) { g.fillStyle = ['#ff7d9c', '#ffb43a', '#5fe3a1'][y]; g.beginPath(); g.ellipse(38 + x * 29, 50 + y * 26, 9, 6, 0, 0, 7); g.arc(44 + x * 29, 43 + y * 26, 4.5, 0, 7); g.fill(); } g.fillStyle = '#c58ab6'; g.fillRect(112, 172, 30, 9); g.fillRect(124, 164, 6, 9); });
  scr(1, '#7af0ae', 'INVOICE SNAKE', g => { g.fillStyle = '#2fbf71'; for (const [x, y] of [[2, 3], [3, 3], [4, 3], [5, 3], [5, 4], [5, 5], [6, 5], [7, 5], [8, 5], [8, 4], [8, 3], [9, 3]]) { g.beginPath(); g.roundRect(8 + x * 20, 18 + y * 20, 18, 18, 5); g.fill(); } g.fillStyle = '#fff'; g.fillRect(214, 80, 13, 17); g.fillStyle = '#999'; for (const y of [85, 89, 93]) g.fillRect(216, y, 9, 1); });
  scr(2, '#4ab8ff', 'BUG BREAKER', g => { for (let y = 0; y < 4; y++) for (let x = 0; x < 7; x++) { g.fillStyle = ['#ff5d8f', '#ff8a3a', '#ffcc33', '#5fe3a1'][y]; g.beginPath(); g.ellipse(35 + x * 31, 46 + y * 21, 12, 7, 0, 0, 7); g.fill(); g.fillStyle = '#05070d'; g.fillRect(33 + x * 31, 39 + y * 21, 2, 14); } g.fillStyle = '#c58ab6'; g.fillRect(100, 176, 56, 8); g.fillStyle = '#fff'; g.beginPath(); g.arc(146, 150, 5, 0, 7); g.fill(); });
}
function gameRoom(r, f, p, y, A) { // the machines go where they do not stand in a doorway
  const { W, D } = f, PI = Math.PI, H = PI / 2, done = [], ok = (n, a, b, t, d) => { const [x, z] = f.at(a, b); return !inDoorway(n, x, y, z, A + t, 1) && done.every(q => Math.hypot(q[0] - a, q[1] - b) >= d + (n === 'arcade' && q[2] !== t && q[3] === n ? .35 : 0)); };
  const foos = [[W * .45, D * .62, 0], [W * .5, D * .5, 0], [W * .55, D * .62, H], [W * .5, D * .4, H], [W * .6, D * .5, 0]].find(q => ok('foos', ...q, 0)); if (foos) { p('foos', ...foos); const [x, z] = f.at(foos[0], foos[1]); FOOS.push({ x, y, z }); done.push([foos[0], foos[1], 0, 'foos']); }
  const wall = []; for (let a = .55; a < W - .4; a += .8) wall.push([a, .45, 0]); for (let b = .55; b < D - .4; b += .8) wall.push([W - .45, b, -H], [.45, b, H]); for (let a = .55; a < W - .4; a += .8) wall.push([a, D - .45, PI]);
  let k = 0; for (const [a, b, t] of wall) { if (k > 2) break; if (!done.every(q => q[3] !== 'foos' || Math.hypot(q[0] - a, q[1] - b) > 1.45) || !ok('arcade', a, b, t, .79)) continue; const [x, z] = f.at(a, b); p('arcade', a, b, t); done.push([a, b, t, 'arcade']); picture(MAT['arc' + k], .56, .44, x - .16 * Math.sin(A + t), y + 1.36, z - .16 * Math.cos(A + t), A + t); ARCS.push({ x, y, z, k: k++ }); }
  for (const [a, b, t] of [[.6, D * .66, H], [W - .6, D * .66, -H], [W * .5, D - .6, PI], [W * .7, .6, 0]]) if (ok('couch', a, b, t, 1.75)) { p('couch', a, b, t, .85); break; }
}
