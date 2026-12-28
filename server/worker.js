// Cloudflare Worker: serves the game and passes messages between the people playing it. Nothing is stored.
import '../src/referee.js'; // the games: it puts Referee on globalThis
const clean = s => String(s || '').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Guest';
const nums = (a, n) => Array.isArray(a) && a.length === n && a.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e5);
const line = s => String(s ?? '').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 140);
const MAX = 40, PER_SECOND = 20;

export default {
  async fetch(req, env) {
    const url = new URL(req.url); if (url.pathname !== '/ws') return env.ASSETS.fetch(req);
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('This address is for the game.', { status: 426 });
    let from; try { from = new URL(req.headers.get('Origin')).host; } catch { } if (from !== url.host) return new Response('Not allowed', { status: 403 });
    return env.ROOM.get(env.ROOM.idFromName('farm3')).fetch(req);
  }
};

export class Room {
  constructor(state) { this.state = state; this.rate = new WeakMap(); this.pos = new Map(); this.ref = new Referee(m => this.all(m)); }
  async fetch() {
    if (this.state.getWebSockets().length >= MAX) return new Response('Full', { status: 503 });
    const [client, server] = Object.values(new WebSocketPair()); this.state.acceptWebSocket(server); return new Response(null, { status: 101, webSocket: client });
  }
  all(msg, not) { const s = JSON.stringify(msg); for (const w of this.state.getWebSockets()) if (w !== not && w.deserializeAttachment()?.id) try { w.send(s); } catch { } }
  webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > 600) return ws.close(1009, 'Too long');
    const now = Date.now(), r = this.rate.get(ws) || { t: now, n: 0 }; if (now - r.t > 1000) { r.t = now; r.n = 0; } r.n++; this.rate.set(ws, r); if (r.n > PER_SECOND) return;
    let m; try { m = JSON.parse(data); } catch { return; } const me = ws.deserializeAttachment();
    if (!me) { // the first message says who you are
      if (m?.t !== 'j') return; const others = this.state.getWebSockets().map(w => w.deserializeAttachment()).filter(Boolean), id = others.reduce((a, o) => Math.max(a, o.id), 0) + 1, n = clean(m.n);
      ws.serializeAttachment({ id, n }); ws.send(JSON.stringify({ t: 'w', id, p: others, g: this.ref.view(now) })); this.all({ t: '+', id, n }, ws); return;
    }
    this.ref.tick(now); const near = (a, b) => { const p = this.pos.get(a), q = this.pos.get(b); return !!p && !!q && Math.hypot(p[0] - q[0], p[2] - q[2]) < 4 && Math.abs(p[1] - q[1]) < 2; };
    if (m?.t === 's' && (nums(m.s, 11) || nums(m.s, 10))) { this.pos.set(me.id, m.s); this.all({ t: 's', id: me.id, s: m.s, ...(nums(m.f, 8) ? { f: m.f } : {}) }, ws); }
    else if (m?.t === 'b' && nums(m.p, 6) && Number.isInteger(m.to)) { if (now - (r.b || 0) < 200) return; r.b = now; this.all({ t: 'b', id: me.id, p: m.p, to: m.to }, ws); } // a shot: from, to, and who it hit
    else if (m?.t === 'k' && Number.isInteger(m.by)) this.all({ t: 'k', id: me.id, by: m.by }, ws); // "I was shot by"
    else if (m?.t === 'c') { const x = line(m.m), c = r.c = (r.c || []).filter(t => now - t < 10000); if (!x || c.length >= 6) return; c.push(now); this.all({ t: 'c', id: me.id, m: x }, ws); } // chat: passed on, never kept
    else if (m?.t === 'p' && Number.isInteger(m.to)) { const x = line(m.m), c = r.c = (r.c || []).filter(t => now - t < 10000); if (!x || c.length >= 6) return; c.push(now); const w = this.state.getWebSockets().find(w => w.deserializeAttachment()?.id === m.to); if (w) w.send(JSON.stringify({ t: 'p', id: me.id, m: x })); else ws.send(JSON.stringify({ t: 'p', id: m.to, gone: 1 })); } // a whisper: only to that person
    else if (m?.t === 'i' && nums(m.v, 4)) { ws.serializeAttachment({ ...me, v: m.v }); this.all({ t: 'i', id: me.id, v: m.v }, ws); } // for the scoreboard
    else if (m?.t === 'n') this.ref.open(me.id, me.n, String(m.k), now);
    else if (m?.t === 'y') this.ref.join(me.id, me.n, now);
    else if (m?.t === 'r') this.ref.hurry(me.id, now);
    else if (m?.t === 'q') this.ref.quit(me.id, now);
    else if (m?.t === 'u') this.ref.event(me.id, m, now, near);
    else if (m?.t === 'h') for (const w of this.state.getWebSockets()) if (w.deserializeAttachment()?.id === m.to) w.send(JSON.stringify({ t: 'h', id: me.id }));
  }
  leave(ws) { const me = ws.deserializeAttachment(); if (!me) return; ws.serializeAttachment(null); this.pos.delete(me.id); this.all({ t: '-', id: me.id }, ws); this.ref.quit(me.id, Date.now()); }
  webSocketClose(ws) { this.leave(ws); try { ws.close(); } catch { } }
  webSocketError(ws) { this.leave(ws); }
}
