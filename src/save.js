/* Your day survives a refresh: tasks, ducks, rooms, the clock, the weather and where you stand are kept in this browser (localStorage), nowhere else. "Start over" in the pause menu throws them away. */
const SAVE = { key: 'gr3day', at: null, t: 0, off: false };
function saveDay() {
  if (SAVE.off || !G.started || inGame()) return; const foot = !G.dead && !FB.beat && !G.ride && Number.isFinite(G.x); if (foot) SAVE.at = [G.x, G.y, G.z, G.yaw, G.pitch].map(a => +a.toFixed(3));
  try { localStorage.setItem(SAVE.key, JSON.stringify({ v: 1, task: G.task, ducks: [...G.ducks], seen: [...G.seen], t: Math.round(G.t), won: !!G.won, tod: G.tod, rain: !!G.rain, mute: !!G.mute, calm: !!FB.off, caught: FB.caught || 0, scale: G.scale, q: G.quality, at: SAVE.at })); } catch { }
}
function loadDay() { // true when there was a day to go on with
  let d; try { d = JSON.parse(localStorage.getItem(SAVE.key)); } catch { } if (d?.v !== 1) return false; const int = (n, m) => Number.isInteger(n) && n >= 0 && n <= m;
  if (int(d.task, TASKS.length)) G.task = d.task; for (const i of d.ducks || []) if (int(i, DUCKS.length - 1)) { G.ducks.add(i); scene.remove(duckMeshes[i]); } for (const n of d.seen || []) if (ROOMS.some(r => r.n === n)) G.seen.add(n);
  if (d.t > 0) G.t = d.t; G.won = !!d.won; FB.caught = int(d.caught, 1e6) ? d.caught : 0; G.rain = !!d.rain; if (TOD[d.tod]) setTime(d.tod); if (d.mute) $('mute').click(); if (d.calm) { bossOff(true); $('boss').setAttribute('aria-pressed', false); } if (d.q === G.quality && d.scale >= QL[d.q].min && d.scale <= 1) G.scale = d.scale;
  if (Array.isArray(d.at) && d.at.length === 5 && d.at.every(Number.isFinite)) SAVE.at = d.at; return true;
}
function backToPlace() { // where you were, if a person can still stand there
  spawn(); const a = SAVE.at; if (!a) return false; const [x, z] = resolve(a[0], a[2], a[1]), y = floorAt(x, z, a[1] + .1); if (Math.hypot(x - a[0], z - a[2]) > .6 || a[1] - y > 3 || !Number.isFinite(y)) return false; Object.assign(G, { x, z, y, yaw: a[3], pitch: a[4] }); return true;
}
function saveInit() {
  if (loadDay()) $('play').textContent = 'Go on with your day'; addEventListener('pagehide', saveDay); document.addEventListener('visibilitychange', () => { if (document.hidden) saveDay(); }); setInterval(() => { if (G.mode === 'play') saveDay(); }, 3000);
}
function newDay() { SAVE.off = true; try { localStorage.removeItem(SAVE.key); } catch { } location.reload(); }
/* the first second of the game, played behind the loading bar: light, shadows and pictures of the place where you start are then ready */
async function rehearse(bar) {
  const t = G.t, seen = new Set(G.seen), pos = cam.position.clone(), q = cam.quaternion.clone(); backToPlace(); G.mode = 'play'; for (let i = 0; i < 50; i++) { tick(.001, 0); composer.render(.001); if (i % 5 === 0) await bar(i / 50); } G.mode = 'title'; G.t = t; G.seen = seen; G.room = null; cam.position.copy(pos); cam.quaternion.copy(q);
}
