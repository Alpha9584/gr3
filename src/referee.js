/* The referee of the games. The server runs it for everybody online; without a server your own browser runs it for you alone. */
globalThis.Referee = class {
  static KINDS = { duck: { min: 1, len: 360 }, boss: { min: 2, len: 300 }, race: { min: 1, len: 480 } };
  static GATES = 13; static JOIN = 20000; static HIDE = 15000; static DUCKS = 12;
  constructor(say) { this.say = say; this.g = null; this.no = 0; }
  view(now) { const g = this.g; return g && { no: g.no, k: g.k, by: g.by, ph: g.ph, seed: g.seed, boss: g.boss, go: Math.round(g.go - now), left: Math.round((g.ph === 'join' ? g.at : g.end) - now), p: [...g.p].map(([id, q]) => [id, q.n, q.s, q.out ? 1 : 0]), own: [...g.own] }; }
  push(now) { this.say({ t: 'g', g: this.view(now) }); }
  open(id, n, k, now, alone) {
    if (this.g || !Object.hasOwn(Referee.KINDS, k)) return; this.no = (this.no + 1) % 1e6 || 1; this.g = { no: now % 1e6 * 1000 + this.no % 1000, k, by: id, ph: 'join', at: now + (alone ? 0 : Referee.JOIN), go: now, end: now, seed: 1 + Math.floor(Math.random() * 1e9), boss: -1, p: new Map(), own: Array(Referee.DUCKS).fill(-1) }; this.join(id, n, now); this.tick(now);
  }
  join(id, n, now) { const g = this.g; if (!g || g.ph !== 'join' || g.p.has(id)) return; g.p.set(id, { n, s: 0, x: 0, t: 0, last: 0, out: false }); this.push(now); }
  swap(old, id) { const g = this.g; if (!g?.p.has(old) || g.p.has(id)) return false; g.p = new Map([...g.p].map(([k, q]) => [k === old ? id : k, q])); g.own = g.own.map(o => o === old ? id : o); if (g.by === old) g.by = id; if (g.boss === old) g.boss = id; return true; } // the same person on a new connection
  save() { return this.g && JSON.stringify({ ...this.g, p: [...this.g.p] }); }
  load(s) { try { const g = JSON.parse(s); this.g = { ...g, p: new Map(g.p) }; } catch { } }
  hurry(id, now) { if (this.g?.ph === 'join' && this.g.by === id) { this.g.at = now; this.tick(now); } }
  free() { const g = this.g; return [...g.p].filter(([id, q]) => id !== g.boss && !q.out); }
  quit(id, now) {
    const g = this.g; if (!g || !g.p.delete(id)) return; if (!g.p.size) { this.g = null; return this.say({ t: 'e', k: g.k, why: 'empty', p: [] }); } if (g.ph === 'join') { if (g.by === id) g.by = [...g.p.keys()][0]; return this.push(now); }
    if (g.k === 'boss') { const f = this.free(); if (!f.length || id === g.boss && f.length < 2) return this.finish(now, 'left'); if (id === g.boss) { g.boss = f[Math.floor(Math.random() * f.length)][0]; g.go = now - Referee.HIDE + 5000; } } // somebody else takes over
    if (g.k === 'race' && [...g.p.values()].every(q => q.t)) return this.finish(now); this.push(now);
  }
  event(id, m, now, near = () => true) {
    const g = this.g, q = g?.p.get(id); if (!q || g.ph !== 'play' || now < g.go || !Number.isInteger(m.i)) return;
    if (g.k === 'duck' && m.i >= 0 && m.i < Referee.DUCKS && g.own[m.i] < 0) { g.own[m.i] = id; q.s++; q.last = now; g.own.includes(-1) ? this.push(now) : this.finish(now); }
    else if (g.k === 'race' && !q.t && m.i === q.s && now - q.last > 1500) { q.s++; q.last = now; if (Number.isInteger(m.x)) q.x = Math.max(0, Math.min(999, m.x)); if (q.s === Referee.GATES) { q.t = now - g.go; g.end = Math.min(g.end, now + 60000); } [...g.p.values()].every(q => q.t) ? this.finish(now) : this.push(now); }
    else if (g.k === 'boss' && id === g.boss && m.i !== id && now >= g.go + Referee.HIDE) { const v = g.p.get(m.i); if (!v || v.out || !near(id, m.i)) return; v.out = true; v.last = now; q.s++; this.free().length ? this.push(now) : this.finish(now, 'all'); }
  }
  tick(now) {
    const g = this.g; if (!g) return;
    if (g.ph === 'join' && now >= g.at) { const K = Referee.KINDS[g.k]; if (g.p.size < K.min) { this.g = null; return this.say({ t: 'e', k: g.k, why: 'few', p: [], by: g.by }); } g.ph = 'play'; g.go = now + 5000; g.end = g.go + K.len * 1000 + (g.k === 'boss' ? Referee.HIDE : 0); if (g.k === 'boss') { const l = [...g.p.keys()]; g.boss = l[Math.floor(Math.random() * l.length)]; } this.push(now); }
    else if (g.ph === 'play' && now >= g.end) this.finish(now, 'time');
  }
  finish(now, why = '') {
    const g = this.g; this.g = null; const L = [...g.p].map(([id, q]) => ({ id, n: q.n, s: q.s, x: q.x, t: g.k === 'boss' ? Math.max(0, (q.out ? q.last : now) - g.go) : g.k === 'duck' ? Math.max(0, q.last - g.go) : q.t, out: q.out, boss: id === g.boss })), boss = why === 'all';
    if (g.k === 'race') L.sort((a, b) => (a.t || 1e12) - (b.t || 1e12) || b.s - a.s); else if (g.k === 'duck') L.sort((a, b) => b.s - a.s || a.t - b.t); else L.sort((a, b) => boss ? b.boss - a.boss || b.t - a.t : a.boss - b.boss || a.out - b.out || b.t - a.t);
    const win = g.k === 'boss' ? L.filter(p => boss ? p.boss : !p.boss && !p.out) : L.filter((p, i) => !i && (g.k === 'duck' ? p.s : p.t)); this.say({ t: 'e', k: g.k, why, p: L.map(p => [p.id, p.n, p.s, Math.round(p.t), p.out ? 1 : 0, p.x, p.boss ? 1 : 0]), win: win.map(p => p.id) });
  }
};
