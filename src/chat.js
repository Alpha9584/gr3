/* Text chat: Enter opens a line at the bottom, Enter again sends it to everybody in the farm. Nothing is stored: a message exists only on the screens of the people who are here now. */
const CHAT = { open: false, last: 0, log: [] };
const cleanText = s => String(s || '').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\p{M}{4,}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 120); // the server does the same
function chatLine(who, text, cls = '') { // always as text, never as HTML
  const li = document.createElement('li'), b = document.createElement('b'), box = $('chatlog'); if (cls) li.className = cls; if (who) { b.textContent = who + ' '; li.append(b); } li.append(text); box.append(li); while (box.children.length > 7) box.firstChild.remove(); setTimeout(() => li.classList.add('old'), 14000);
}
function chatOpen(on) {
  if (on === CHAT.open || on && G.mode !== 'play') return; CHAT.open = on; document.body.classList.toggle('chatting', on); const i = $('chatin'); G.keys = {}; G.joy = null;
  if (on) { i.value = ''; i.focus(); if (!NET.open) chatLine('', 'You are offline: nobody can read this.', 'note'); } else { i.blur(); if (G.mode === 'play') $('view').focus(); }
}
function chatSend() {
  const x = cleanText($('chatin').value), now = performance.now(); if (!x) return chatOpen(false); if (now - CHAT.last < 800) return; CHAT.last = now;
  if (NET.ws?.readyState === 1 && NET.id) NET.ws.send(JSON.stringify({ t: 'c', x })); chatLine(NET.name || 'You', x, 'me'); chatOpen(false);
}
function chatGot(m) { const o = NET.others.get(m.id), x = cleanText(m.x); if (!o || !x) return; chatLine(o.name, x); sfx('chat', .5); bubbleOff(o); o.say = { x, until: performance.now() + 4000 + x.length * 60 }; }
function bubbleOff(o) { const b = o.say?.s; if (b) { b.parent?.remove(b); b.material.map.dispose(); b.material.dispose(); } o.say = null; }
function bubble(o) { // the message also hangs over the head of the person who wrote it
  const c = o.say; if (!c || !o.p) return; if (performance.now() > c.until) return bubbleOff(o);
  if (!c.s) { c.s = sign(c.x.length > 42 ? c.x.slice(0, 41) + '…' : c.x, '#fffdf8', '#1d2429', 44); c.s.position.y = 2.36; o.p.g.add(c.s); } tagSize(c.s, o.p, 1.1); c.s.position.y = 2.02 + (o.tag.scale.y + c.s.scale.y) * .56;
}
function chatInit() {
  const i = $('chatin'); $('chatf').onsubmit = e => { e.preventDefault(); chatSend(); }; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); chatOpen(false); } }; i.onkeyup = e => e.stopPropagation(); i.onblur = () => chatOpen(false); $('tchat').onclick = () => chatOpen(!CHAT.open); $('csend').onpointerdown = e => { e.preventDefault(); chatSend(); };
}
