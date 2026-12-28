/* Chat, the scoreboard, and the "What's new" screen. */
const CHAT = { on: false, lines: [], off: false, bub: null };
const NEWS = '2026-12-28';
try { CHAT.off = localStorage.getItem('gr3chat') === 'off'; } catch { }
const tidy = s => String(s ?? '').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 140);
function say(name, text, cls = '') { // name empty: a line from the game itself
  if (CHAT.off && name && cls !== 'sys') return; const e = document.createElement('p'), t = document.createElement('span'); if (name) { const b = document.createElement('b'); b.textContent = name; e.append(b, ' '); } t.textContent = text; e.append(t); e.className = cls || (name ? '' : 'sys'); const L = $('clog'); L.append(e); while (L.children.length > 40) L.firstChild.remove(); L.scrollTop = 1e6; setTimeout(() => e.classList.add('old'), 14000);
}
function chatOpen(on) {
  if (on && (G.mode !== 'play' || G.dead)) return; CHAT.on = on; document.body.classList.toggle('chatting', on); const i = $('cin'); if (on) { G.keys = {}; G.joy = null; GUN.trigger = false; i.value = ''; i.focus(); $('clog').scrollTop = 1e6; } else { i.blur(); if (G.mode === 'play') $('view').focus(); }
}
function chatSend() {
  const m = tidy($('cin').value); chatOpen(false); if (!m) return; if (CHAT.off) chatOff(false); if (!NET.id) return say('', 'Nobody else is here, so nobody can read that.');
  const now = performance.now(); CHAT.t = (CHAT.t || []).filter(t => now - t < 10000); if (CHAT.t.length >= 5) return say('', 'Slow down a little.'); CHAT.t.push(now); NET.ws.send(JSON.stringify({ t: 'c', m })); say(NET.name, m, 'me');
}
function chatOff(off) { CHAT.off = off; try { localStorage.setItem('gr3chat', off ? 'off' : 'on'); } catch { } $('pchat').setAttribute('aria-pressed', !off); if (off) $('clog').textContent = ''; }
function chatGot(m) { const o = NET.others.get(m.id), t = tidy(m.m); if (!o || !t || CHAT.off) return; say(o.name, t); bubble(o, t); if (AC && !G.mute) tone(880, 1175, .07, .05, 'triangle'); }
/* what somebody says also floats above their head */
function bubble(o, text) {
  popBubble(o); const c = document.createElement('canvas'), g = c.getContext('2d'), f = '600 40px system-ui,sans-serif', lines = []; g.font = f; let cur = ''; for (const w of text.split(' ')) { const n = cur ? cur + ' ' + w : w; if (g.measureText(n).width > 560 && cur) { lines.push(cur); cur = w; } else cur = n; } lines.push(cur); if (lines.length > 4) { lines.length = 4; lines[3] += '…'; } lines.forEach((l, i) => { while (g.measureText(lines[i]).width > 620) lines[i] = lines[i].slice(0, -4) + '…'; });
  const w = Math.ceil(Math.max(...lines.map(l => g.measureText(l).width))) + 56, h = lines.length * 50 + 34; c.width = w; c.height = h + 22; g.font = f; g.fillStyle = '#fffdf8'; g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, 24); g.moveTo(w / 2 - 18, h - 6); g.lineTo(w / 2, h + 20); g.lineTo(w / 2 + 18, h - 6); g.fill(); g.fillStyle = '#1d2429'; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, w / 2, 44 + i * 50));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.center.set(.5, 0); s.renderOrder = 7; s.userData = { noAO: 1, w, h: h + 22 }; o.bub = s; o.bubT = Math.min(9, 4 + text.length * .05); scene.add(s);
}
function popBubble(o) { if (o.bub) { scene.remove(o.bub); o.bub.material.map.dispose(); o.bub.material.dispose(); o.bub = null; } }
function bubbles(dt) {
  for (const o of NET.others.values()) if (o.bub) { if ((o.bubT -= dt) <= 0) { popBubble(o); continue; } const at = o.car || o.ride || o, d = Math.hypot(at.x - cam.position.x, at.z - cam.position.z), k = .0028 * Math.max(1, d / 7), tag = o.car || o.ride ? .55 : .2; o.bub.visible = d < 60 && o.s?.[5] !== 3 && !(at === o && !o.p?.g.parent); o.bub.scale.set(o.bub.userData.w * k, o.bub.userData.h * k, 1); o.bub.position.set(at.x, at.y + 2.02 + tag * Math.max(1, d / 7), at.z); }
}

/* ---------- the scoreboard: hold Tab ---------- */
const TALLY = { wins: 0, eggs: 0, sent: '', t: 0 };
const myTally = () => [GUN.kills, G.ducks.size + TALLY.eggs, FB.caught, TALLY.wins];
function tally(now) { if (!NET.id || now - TALLY.t < 1000) return; TALLY.t = now; const v = myTally(), k = NET.id + ':' + v; if (k !== TALLY.sent && NET.ws?.readyState === 1) { TALLY.sent = k; NET.ws.send(JSON.stringify({ t: 'i', v })); } if (TALLY.open) scores(true); }
function scores(on) {
  TALLY.open = on; document.body.classList.toggle('scoring', on); if (!on) return; const rows = [{ n: NET.name || 'You', v: myTally(), me: 1 }, ...[...NET.others.values()].map(o => ({ n: o.name, v: o.sc || [0, 0, 0, 0] }))].sort((a, b) => b.v[3] - a.v[3] || b.v[0] - a.v[0] || b.v[1] - a.v[1]), T = $('sbody'); T.textContent = '';
  for (const r of rows) { const tr = document.createElement('tr'); if (r.me) tr.className = 'me'; for (const c of [r.n, r.v[3], r.v[0], r.v[1], r.v[2]]) { const d = document.createElement('td'); d.textContent = c; tr.append(d); } T.append(tr); }
}

/* ---------- shown once to everybody after an update ---------- */
function newsDue() { try { return localStorage.getItem('gr3news') !== NEWS; } catch { return false; } }
function newsRead() { try { localStorage.setItem('gr3news', NEWS); } catch { } audioInit(); setMode('play'); if (GM.g?.ph === 'play' && GM.mine) gameStart(); }
function chatInit() {
  const i = $('cin'); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); chatSend(); } if (e.key === 'Escape') chatOpen(false); }); $('cform').addEventListener('submit', e => { e.preventDefault(); chatSend(); }); i.addEventListener('blur', () => { if (CHAT.on) chatOpen(false); });
  $('csend').addEventListener('pointerdown', e => e.preventDefault()); $('csend').onclick = chatSend; $('pchat').onclick = () => chatOff(!CHAT.off); $('pchat').setAttribute('aria-pressed', !CHAT.off); $('pscore').onclick = () => scores(true); $('scores').onclick = () => scores(false); $('newsx').onclick = newsRead;
  const b = $('tchat'); b.addEventListener('touchend', e => { e.preventDefault(); chatOpen(!CHAT.on); }); b.onclick = () => chatOpen(!CHAT.on); // a phone only shows its keyboard when the finger is lifted
  addEventListener('keyup', e => { if (e.code === 'Tab') scores(false); }); addEventListener('blur', () => { if (!TOUCH) scores(false); });
}
