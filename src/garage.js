/* The yards with company cars: fences, cars that hang on their chargers (unplug first, then drive), and the wrecks behind the garage of Farm 1. */
const PLUGS = []; // {x, z, me}: the cable of the car that stands at x, z
function yardFence(g, pts) { // wire fence along plan points
  const m = canvasMat('wirefence', 512, 320, (c, w, h) => { c.strokeStyle = '#3c4a43'; c.lineWidth = 3; for (let x = 0; x <= w; x += 512 / 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } c.lineWidth = 5; for (const y of [3, 80, 160, 240, 317]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }, { alpha: 1, space: 'x' });
  for (let k = 1; k < pts.length; k++) {
    const p = P(...pts[k - 1]), q = P(...pts[k]), L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(L / 2.5), ang = Math.atan2(q[1] - p[1], q[0] - p[0]), at = i => [p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n];
    for (let i = 0; i <= n; i++) { const [x, z] = at(i); box('frame', .07, 1.75, .07, x, g + .87, z, -ang); if (i === n) break; const e = at(i + 1), v = [V3(x, g + .06, z), V3(e[0], g + .06, e[1]), V3(e[0], g + 1.66, e[1]), V3(x, g + 1.66, z)]; quad(m.name, ...v, [[0, 0], [1, 0], [1, 1], [0, 1]]); quad(m.name, v[1], v[0], v[3], v[2], [[1, 0], [0, 0], [0, 1], [1, 1]]); }
    collider((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, ang, L / 2, .05, g - .2, g + 1.7); }
}
function plugCar(f, ch, x, z, r) { // a cable from the charger at plan point ch to the nearest corner of the car
  const [cx, cz] = P(...ch), g = f.ground + .035, ax = [Math.cos(r), -Math.sin(r)], sd = [-ax[1], ax[0]], dx = cx - x, dz = cz - z, u = Math.sign(dx * ax[0] + dz * ax[1]), w = Math.sign(dx * sd[0] + dz * sd[1]), to = (a, b, h) => V3(x + ax[0] * a * u + sd[0] * b * w, g + h, z + ax[1] * a * u + sd[1] * b * w), l = Math.hypot(dx, dz), n = [-dx / l, -dz / l], from = (d, h) => V3(cx + n[0] * d, g + h, cz + n[1] * d);
  const pts = [from(.08, .98), from(.26, .62), from(.34, .06), to(1.62, 1.25, .025), to(1.5, 1.1, .4), to(1.45, .98, .74), to(1.45, .8, .76)], cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 44, .015, 6), MAT.xdark), plug = new THREE.Mesh(new THREE.CylinderGeometry(.036, .03, .17, 12).rotateX(Math.PI / 2), MAT.xdark), me = new THREE.Group(); plug.position.copy(to(1.45, .9, .76)); plug.rotation.y = Math.atan2(sd[0], sd[1]); me.add(cable, plug); cable.castShadow = true; scene.add(me); FARMPARTS.push({ me, f, far: false, inn: true }); PLUGS.push({ x, z, me });
}
function plugFleet() { for (const p of PLUGS) { const c = FLEET.find(c => Math.hypot(c.x - p.x, c.z - p.z) < .05); if (c) c.plug = p; } }
function unplug(c, say) { const p = c.plug; if (!p) return; c.plug = null; p.me.removeFromParent(); const i = FARMPARTS.findIndex(q => q.me === p.me); if (i >= 0) FARMPARTS.splice(i, 1); if (say) { beep(190, 90, .07, .12); setTimeout(() => beep(620, 930, .16, .05, 'sine'), 130); toast('Unplugged', 'Battery at ' + (62 + Math.random() * 38 | 0) + '%. You can take the car now.'); } }

/* ---------- wrecks ---------- */
const WRECKS = [ // what happened to each: front, rear, side and roof say how deep; gone is the wheel that is missing, tilt leans the car to that corner
  { of: 'hatch', front: .5, roof: .1, side: 0, rear: 0, gone: [1, 1], tilt: [.05, -.045] }, { of: 'estate', front: 0, rear: .55, side: .22, roof: 0, tilt: [0, .02] }, { of: 'suv', front: .32, rear: 0, side: .3, roof: .42, gone: [-1, -1], tilt: [-.05, .04] }];
function wreckKinds() {
  const sm = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); }, glass = mat('crackglass', 'x', { color: '#a9b3b3', roughness: .75, transparent: true, opacity: .84 });
  WRECKS.forEach((v, n) => {
    const K = KIND['carOdoo_' + v.of], bend = (x, y, z) => { let X = x, Y = y, Z = z; const ho = Math.sin(z * 7 + n) * .5 + Math.sin(z * 15 + y * 9) * .3;
      if (v.front) { const t = sm(.75, 2.3, x); X -= t * v.front * (1.1 + z * .45 + ho * .22); Y += v.front * sm(.6, .85, y) * (Math.sin(Math.min(1, Math.max(0, (x - .75) / 1.2)) * Math.PI) * .52 + t * ho * .12); }
      if (v.rear) { const t = sm(-1, -2.3, x); X += t * v.rear * (1.05 - z * .5 + ho * .22); Y += v.rear * t * (sm(.6, .95, y) * .22 + ho * .09); }
      if (v.side) { const t = Math.exp(-((x + .1) ** 2) / .5 - ((y - .7) ** 2) / .3) * sm(.1, .8, z); Z -= v.side * t * (1.2 + Math.sin(x * 11) * .22); }
      if (v.roof) { const t = sm(1, 1.4, y) * Math.exp(-((x + .1) ** 2) / 1.1); Y -= v.roof * t * (.72 + z * .5 + Math.sin(x * 8 + z * 5) * .12); }
      const c = .012 * (1 - sm(1.1, 1.3, y)); X += c * Math.sin(y * 23 + z * 11); Z += c * Math.sin(x * 13 + y * 17); return [X, Y, Z]; };
    const lean = ([x, y, z]) => { const [a, b] = v.tilt; return [x, y + x * -a * .8 + z * b * 1.3 - .02, z]; };
    const make = L => L.filter(p => p.mat.name !== 'carplate').map(p => { const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone(), A = g.attributes.position, N = g.attributes.normal, wheel = /^(tyre|carrim)$/.test(p.mat.name), fn = wheel ? (x, y, z) => lean([x, y, z]) : (x, y, z) => lean(bend(x, y, z)), e = .004, a = V3(), b = V3(), c = V3(), t = V3(), s = V3(), m = V3();
      for (let i = 0; i < A.count; i += 3) { const cx = A.getX(i) + A.getX(i + 1) + A.getX(i + 2), cz = A.getZ(i) + A.getZ(i + 1) + A.getZ(i + 2), out = wheel && v.gone && cx * v.gone[0] > 0 && cz * v.gone[1] > 0;
        for (let j = i; j < i + 3; j++) { const x = A.getX(j), y = A.getY(j), z = A.getZ(j), q = fn(x, y, z), X = fn(x + e, y, z), Y = fn(x, y + e, z), Z = fn(x, y, z + e); a.set(X[0] - q[0], X[1] - q[1], X[2] - q[2]); b.set(Y[0] - q[0], Y[1] - q[1], Y[2] - q[2]); c.set(Z[0] - q[0], Z[1] - q[1], Z[2] - q[2]); m.set(0, 0, 0).addScaledVector(t.copy(b).cross(c), N.getX(j)).addScaledVector(t.copy(c).cross(a), N.getY(j)).addScaledVector(s.copy(a).cross(b), N.getZ(j)); if (m.lengthSq() < 1e-16) m.set(0, 1, 0); m.normalize(); if (out) A.setXYZ(j, 0, .5, 0); else A.setXYZ(j, ...q); N.setXYZ(j, m.x, m.y, m.z); } }
      return { ...p, geo: g, mat: p.mat.name === 'carglass' ? glass : p.mat }; });
    KIND['carWreck_' + n] = { ...K, parts: make(K.parts), far: make(K.far) }; });
  kind('scrap', [['xwhite', rb(1.65, .2, .32, .06), 0, .1, 0, 0, .35], ['xwhite', rb(1.15, .035, 1.3, .015), .5, .3, -.75, .42, .8], ['tyre', new THREE.TorusGeometry(.23, .1, 8, 20), -.75, .11, -.6, 0, Math.PI / 2], ['xdark', rb(.7, .16, .3, .03), -.5, .08, .55, 0, -.5]], [.75, .7, .5]);
}

/* ---------- the garage of Farm 1: parking around it, chargers opposite the doors, the wrecks behind the chargers, a fence around everything ---------- */
function garageYard(f) {
  const g = f.ground, H = Math.PI / 2, W = ['#f4f5f5', '#eceeee', '#f1f2f0'], car = (n, x, y, r, c) => { const [X, Z] = P(x, y); put('carOdoo_' + carShapeOf(n), X, g + .035, Z, r, 1, c || W[n % 3]); return [X, Z, r]; };
  yardFence(g, [[834, 268], [834, -195], [1660, -195], [1660, 705], [1428, 705], [1428, 1018], [1322, 1018], [1326, 930]]); // it ends in the gate, folded back beside the drive
  for (let i = 0; i < 9; i++) { const y = 193 + i * 56; if (i % 2 === 0) { const c = P(1464, y + (i < 8 ? 28 : -28)); if (i < 8) put('charger', c[0], g + .03, c[1], f.yaw - H); } if (i === 2 || i === 7) continue; const c = car(i + 21, 1402, y, f.yaw + (i % 3 === 1 ? Math.PI : 0)); if (i < 8) plugCar(f, [1464, y + (i % 2 ? -28 : 28)], ...c); }
  for (let i = 0; i < 9; i++) if (i !== 3 && i !== 6) car(i + 33, 880 + i * 58, -138, f.yaw + (i % 2 ? H : -H)); // along the north fence
  for (let i = 0; i < 4; i++) if (i !== 2) car(i + 47, 1012 + i * 58, 112, f.yaw + (i === 1 ? H : -H)); for (const i of [0, 1]) car(i + 52, 876 + i * 60, 205, f.yaw + (i ? H : -H)); // against the gable and beside it
  wreckKinds(); [[1532, 65, .1, 0], [1604, 60, -.12, 1], [1530, 182, -.2, 2], [1602, 185, .06, 0], [1536, 300, .15, 1], [1606, 316, 3.0, 2], [1530, 425, 3.3, 0], [1604, 440, .1, 1], [1534, 548, -.1, 2], [1600, 640, 1.45, 0]].forEach(([x, y, r, k], i) => { const [X, Z] = P(x, y); put('carWreck_' + k, X, g + .035, Z, f.yaw + H + r, 1, ['#d9d7cf', '#cfccc2', '#e2e1db'][i % 3]); });
  for (const [x, y, r] of [[1602, 548, .4], [1522, 640, 2]]) { const [X, Z] = P(x, y); put('scrap', X, g + .035, Z, r); } for (const [x, y] of [[1500, 120], [1644, 120], [1642, 250], [1498, 486]]) { const [X, Z] = P(x, y); put('tyres', X, g + .03, Z, 0); }
  const s = canvasMat('wrecksign', 768, 320, (c, w, h) => { c.fillStyle = '#f3c21c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1d1d1d'; c.lineWidth = 12; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#1d1d1d'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 84px system-ui,sans-serif'; c.fillText('WRECKED CARS', w / 2, 112, w - 80); c.font = '600 44px system-ui,sans-serif'; c.fillText('1200 euro franchise each.', w / 2, 196, w - 80); c.fillText('Questions? Ask Cécile.', w / 2, 250, w - 80); }, { space: 'x' });
  { const [X, Z] = P(1484, 20), r = f.yaw + H + H, n = [Math.sin(f.yaw + Math.PI), Math.cos(f.yaw + Math.PI)]; box('sconc', 1.76, .8, .05, X, g + 1.5, Z, r); picture(s, 1.7, .72, X + n[0] * .035, g + 1.5, Z + n[1] * .035, r); for (const k of [-.75, .75]) box('frame', .06, 1.9, .06, X + Math.cos(r) * k - n[0] * .05, g + .95, Z - Math.sin(r) * k - n[1] * .05, r); collider(X, Z, -r, .85, .06, g - .2, g + 1.95); }
}
