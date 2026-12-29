/* Guns: players can shoot each other. Four hits and you are out. What happens to the colleagues is in people.js. */
const GUN = { hp: 4, max: 4, every: .32, range: 90, safe: 0, cool: 0, heal: 0, kick: 0, kills: 0, last: 0, shots: [], on: false, mark: 0 };
function gunMesh() { // a small pistol, barrel towards -z, grip at the origin
  const M = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: .35 }), dark = M('#4a5058', .42, .15), grip = M('#5a4152', .8, 0), g = new THREE.Group(), b = (m, w, h, d, x, y, z, rx = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.rotation.x = rx; q.userData.noAO = 1; g.add(q); };
  b(dark, .028, .034, .19, 0, .055, -.065); b(dark, .024, .02, .15, 0, .03, -.05); b(grip, .027, .1, .042, 0, -.012, .012, .22); b(dark, .006, .012, .006, 0, .077, -.15); b(dark, .02, .01, .008, 0, .076, .022); b(dark, .006, .005, .045, 0, .002, -.04); b(dark, .006, .03, .005, 0, .016, -.062); return g;
}
function gunInit() {
  const v = GUN.view = new THREE.Group(), sleeve = new THREE.Mesh(new THREE.CylinderGeometry(.034, .048, .34, 12).rotateX(HP), new THREE.MeshStandardMaterial({ color: '#714b67', roughness: .9, emissive: '#714b67', emissiveIntensity: .3 })), hand = new THREE.Mesh(new THREE.SphereGeometry(.036, 14, 10).scale(.85, 1.15, 1), new THREE.MeshStandardMaterial({ color: '#d9a98a', roughness: .7, emissive: '#d9a98a', emissiveIntensity: .35 }));
  hand.position.set(0, -.012, .02); sleeve.position.set(.012, -.045, .2); sleeve.rotation.x = -.16; for (const m of [sleeve, hand]) m.userData.noAO = 1; v.add(gunMesh(), sleeve, hand); v.visible = false; scene.add(v);
  const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), r = q.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, '#fff'); r.addColorStop(.3, '#ffd36b'); r.addColorStop(1, 'rgba(255,120,20,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); GUN.fire = new THREE.CanvasTexture(c);
  for (let i = 0; i < 8; i++) { const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }, l = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1, 5).rotateX(HP), new THREE.MeshBasicMaterial({ color: '#ffe2a0', opacity: .7, ...add })), f = new THREE.Sprite(new THREE.SpriteMaterial({ map: GUN.fire, ...add })); for (const m of [l, f]) { m.visible = false; m.userData.noAO = 1; m.frustumCulled = false; scene.add(m); } GUN.shots.push({ l, f, t: 0 }); }
  document.body.addEventListener('mousedown', e => { if (e.button === 0 && GUN.on && !CHAT.on && G.mode === 'play' && document.pointerLockElement) GUN.trigger = true; }); addEventListener('mouseup', () => GUN.trigger = false); addEventListener('blur', () => GUN.trigger = false);
  if (TOUCH) {
    let at = null; const f = $('tfire'); f.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; at = [t.identifier, t.clientX, t.clientY]; GUN.trigger = true; }, { passive: false }); // the firing thumb can keep aiming
    f.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (at && t.identifier === at[0]) { G.look((t.clientX - at[1]) * 2.4, (t.clientY - at[2]) * 2.1); at = [t.identifier, t.clientX, t.clientY]; } }, { passive: false }); for (const n of ['touchend', 'touchcancel']) f.addEventListener(n, () => { GUN.trigger = false; at = null; });
  }
  hearts();
}
function draw(on = !GUN.on) {
  if (on && inGame()) { toast('No guns during a game', ''); return; }
  if (on && G.car) { toast('Hands on the wheel', 'Only passengers can shoot.'); return; }
  if (on === GUN.on) return; GUN.on = on; GUN.trigger = false; GUN.cool = .25; GUN.kick = 0; document.body.classList.toggle('armed', on); $('tgun').setAttribute('aria-pressed', on); if (AC && !G.mute) burst(1800, 3, .05, .12); hearts();
  if (on && !GUN.told) { GUN.told = 1; toast('Gun drawn', TOUCH ? 'The red button shoots, and you can aim with the same thumb. Four hits and a player is out.' : 'Click to shoot, G to put it away. Four hits and a player is out.'); }
}
function hearts() { const e = $('hp'); e.textContent = GUN.on || GUN.hp < GUN.max ? '\u2665'.repeat(GUN.hp) + '\u2661'.repeat(GUN.max - GUN.hp) : ''; e.setAttribute('aria-label', GUN.hp + ' of ' + GUN.max + ' lives'); }
/* how far a bullet flies before a wall, a floor or the ground stops it */
function bulletRun(o, d, max) {
  const st = .1; let y0 = o[1]; for (let s = st; s < max; s += st) {
    const x = o[0] + d[0] * s, y = o[1] + d[1] * s, z = o[2] + d[2] * s, L = GRID.get(gk(x, z)); if (L) for (const c of L) { if (y < c.y0 || y > c.y1) continue; const dx = x - c.cx, dz = z - c.cz; if (Math.abs(dx * c.ux + dz * c.uz) < c.hw && Math.abs(-dx * c.uz + dz * c.ux) < c.hd) return s; }
    if (floor1(x, z, Math.max(y, y0), 0) > Math.min(y, y0)) return s; y0 = y;
  } return max;
}
const outOfIt = o => !o.s || o.s[5] === 3 || !o.s[5] || performance.now() - o.last > 4000;
function aimedAt(o, d, max) { // the nearest player on the line of fire
  let best = null, bs = max; for (const q of NET.others.values()) {
    if (outOfIt(q) || q.x === undefined || GM.g?.ph === 'play' && GM.g.p.some(p => p[0] === q.id)) continue; const c = q.car || q.ride; if (c && c === G.ride?.car) continue;
    const x = c ? c.x : q.x, z = c ? c.z : q.z, y = c ? c.y : q.y, R = c ? 1.15 : TOUCH ? .5 : .34, H = c ? 1.5 : q.s[5] === 4 ? 1.1 : 1.82, h = Math.hypot(d[0], d[2]) || 1e-6, s = ((x - o[0]) * d[0] + (z - o[2]) * d[2]) / (h * h); if (s < 0) continue;
    const off = Math.hypot(o[0] + d[0] * s - x, o[2] + d[2] * s - z); if (off > R) continue; const e = s - Math.sqrt(R * R - off * off) / h, yy = o[1] + d[1] * Math.max(0, e), y2 = o[1] + d[1] * s; if (Math.max(yy, y2) < y || Math.min(yy, y2) > y + H) continue; if (e < bs || e === bs && Math.random() < .5) { bs = Math.max(0, e); best = q; }
  } return [best, bs];
}
function shoot() {
  const p = cam.position, k = Math.cos(G.pitch), o = [p.x, p.y, p.z], d = [-Math.sin(G.yaw) * k, Math.sin(G.pitch), -Math.cos(G.yaw) * k], run = bulletRun(o, d, GUN.range), [q0, s0] = aimedAt(o, d, run), [hit, s] = colleagueHit(o, d, s0), q = hit ? null : q0, e = o.map((v, i) => v + d[i] * s), m = GUN.muzzle || o;
  GUN.cool = GUN.every; GUN.kick = 1; GUN.last = performance.now(); GUN.safe = 0; flash(m, e, !q && !hit && run < GUN.range); bang(0); panic(G.x, G.z, G.y); if (hit) wound(hit, e, d); if (q) splash(...e, d[0], d[2], 14); if (q || hit) { GUN.mark = .22; if (AC && !G.mute) tone(1250, 900, .06, .12, 'triangle', .03); }
  if (NET.ws?.readyState === 1 && NET.id) NET.ws.send(JSON.stringify({ t: 'b', p: [...m, ...e].map(r2), to: q ? q.id : 0 }));
}
function flash(a, b, dust) { const s = GUN.shots.reduce((x, y) => x.t < y.t ? x : y), A = V3(...a), B = V3(...b), n = Math.max(.1, A.distanceTo(B)); s.t = .07; s.l.visible = s.f.visible = true; s.l.position.copy(A).lerp(B, .5); s.l.lookAt(B); s.l.scale.set(1, 1, n); s.f.position.copy(A); s.f.scale.setScalar(.16 + Math.random() * .1); if (dust) puff(b[0], b[1], b[2], 0, 0, .3, .7, true); }
function bang(d) { if (!AC || G.mute) return; const v = 1 / (1 + d / 9); if (v < .02) return; burst(1500, .5, .13, .55 * v); burst(260, .7, .24, .8 * v, 'lowpass'); tone(170, 45, .12, .3 * v, 'triangle'); }
/* messages from the others: a shot, and who was put out by whom */
function gunGot(m) {
  if (m.t === 'k') { const a = NET.others.get(m.id), by = NET.others.get(m.by); if (!a) return; a.shotAt = performance.now(); if (m.by === m.id) { say('', a.name + ' got knocked out by Wajih.'); return; } if (a.x !== undefined) stain(a.x, a.z, a.y, 1.4, 6); if (m.by === NET.id) { GUN.kills++; toast('You got ' + a.name, GUN.kills > 1 ? 'That makes ' + GUN.kills + '.' : 'Your first one today.'); sfx('good', .5); } else say('', (by?.name || 'Someone') + ' got ' + a.name + '.'); return; }
  const o = NET.others.get(m.id), p = m.p; if (!o || !Array.isArray(p)) return; o.gunAt = performance.now(); if (G.mode === 'title') return; const a = p.slice(0, 3), b = p.slice(3); flash(a, b, !m.to); bang(Math.hypot(a[0] - cam.position.x, a[1] - cam.position.y, a[2] - cam.position.z)); panic(a[0], a[2], a[1] - 1.5); if (m.to) { const h = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; splash(...b, (b[0] - a[0]) / h, (b[2] - a[2]) / h, 14); } if (m.to === NET.id) hurt(o, a);
}
function hurt(o, a) {
  if (inGame() || G.mode !== 'play' || G.dead || held() || GUN.safe > 0) return; GUN.hp--; GUN.heal = 10; hearts(); const e = $('ouch'), r = Math.atan2(-(a[0] - G.x), -(a[2] - G.z)) - G.yaw; e.style.setProperty('--a', -r + 'rad'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); if (AC && !G.mute) tone(210, 70, .18, .4, 'sine'); if (GUN.hp > 0) return;
  leaveRide(true); if (G.car) leaveCar(true); Object.assign(G, { dead: .001, shotBy: o, keys: {}, joy: null, fall: G.yaw }); draw(false); useFn = null; $('use').classList.remove('on'); NET.ws?.send(JSON.stringify({ t: 'k', by: o.id })); say('', o.name + ' got you.'); sfx('step', 1);
}
function guns(dt) {
  if (!GUN.view) return; const play = G.mode === 'play' && !G.dead && !held(); for (const s of GUN.shots) if (s.t > 0 && (s.t -= dt) <= 0) s.l.visible = s.f.visible = false; GUN.cool -= dt; if (play) GUN.safe -= dt; if (GUN.mark > 0) GUN.mark -= dt; $('dot').classList.toggle('hit', GUN.mark > 0);
  if (play && GUN.hp < GUN.max && (GUN.heal -= dt) <= 0) { GUN.hp++; GUN.heal = 4; hearts(); }
  if (GUN.on && (G.car || G.dead || held())) draw(false); const v = GUN.view; v.visible = GUN.on && G.mode === 'play'; if (!v.visible) { GUN.trigger = false; return; }
  GUN.kick *= Math.exp(-dt * 13); const k = GUN.kick, b = Math.sin(G.bob * 4.3) * .006 * (G.amp || 0), tall = cam.aspect < .8 ? .55 : 1; v.quaternion.copy(cam.quaternion); v.position.copy(cam.position).add(V3(.17 * tall, -.17 + b - Math.max(0, GUN.cool - .1) * .1 * (1 - k), -.42 + k * .06).applyQuaternion(cam.quaternion)); v.rotateX(k * .2); v.rotateY(.03);
  v.updateMatrixWorld(true); const m = V3(0, .055, -.17).applyMatrix4(v.matrixWorld); GUN.muzzle = [m.x, m.y, m.z]; if (play && GUN.trigger && GUN.cool <= 0) shoot();
}
/* the others: arm out while the gun is drawn, and falling over when they are shot */
function armed(o, dt) {
  const p = o.p, a = o.s[10], on = typeof a === 'number' && Math.abs(a) < 2 && !p.hide; if (on && !o.gun) { o.gun = gunMesh(); scene.add(o.gun); } if (o.gun) o.gun.visible = on && !!p.g.parent;
  if (o.gun?.visible) { p.g.updateMatrixWorld(true); const F = V3(Math.sin(p.ry) * Math.cos(a), Math.sin(a), Math.cos(p.ry) * Math.cos(a)), R = V3(-Math.cos(p.ry), 0, Math.sin(p.ry)), N = bones(p).Neck.getWorldPosition(new THREE.Vector3()); reach(p, 'R', N.addScaledVector(F, .58).addScaledVector(R, .1).add(V3(0, -.03, 0))); const h = bones(p).R_Finger1.getWorldPosition(new THREE.Vector3()); o.gun.position.copy(h); o.gun.lookAt(h.clone().sub(F)); }
}
function gunGone(o) { if (o.gun) scene.remove(o.gun); }
