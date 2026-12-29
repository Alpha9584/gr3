/* Less work for what is far away. Near furniture is drawn as it is. A room further off is one single simple mesh with plain colours: one draw call in place of up to sixty. */
const LOD = { near: [3.5, 6, 9], rooms: [], k: 1 };
const triCount = g => (g.index?.count || g.attributes.position.count) / 3;
/* leaves out points as long as the surface moves less than `err` metres */
function slim(g, err, keep = .1, loose) {
  if (!g.index) g = THREE.BGU.mergeVertices(g); const ix = Uint32Array.from(g.index.array), P = Float32Array.from({ length: g.attributes.position.count * 3 }, (_, i) => g.attributes.position.array[i]); if (g.attributes.position.isInterleavedBufferAttribute) for (let i = 0; i < P.length / 3; i++) { P[i * 3] = g.attributes.position.getX(i); P[i * 3 + 1] = g.attributes.position.getY(i); P[i * 3 + 2] = g.attributes.position.getZ(i); }
  const [out] = MeshoptSimplifier.simplify(ix, P, 3, Math.max(12, Math.floor(ix.length / 3 * keep) * 3), err, loose ? ['ErrorAbsolute', 'Prune', 'Permissive'] : ['ErrorAbsolute', 'Prune']); if (out.length > ix.length * .9) return g; const r = g.clone(); r.setIndex(new THREE.BufferAttribute(out, 1)); return THREE.BGU.mergeVertices(r.toNonIndexed());
}
/* only shape and flat sides, for the far version */
function rough(g, err, keep) {
  const A = g.attributes.position, n = g.index ? g.index.count : A.count, id = new Map(), V = [], ix = new Uint32Array(n); for (let i = 0; i < n; i++) { const j = g.index ? g.index.getX(i) : i, x = A.getX(j), y = A.getY(j), z = A.getZ(j), k = Math.round(x * 2000) + '_' + Math.round(y * 2000) + '_' + Math.round(z * 2000); let q = id.get(k); if (q === undefined) { id.set(k, q = V.length / 3); V.push(x, y, z); } ix[i] = q; }
  const F = new Float32Array(V), [a] = MeshoptSimplifier.simplify(ix, F, 3, Math.max(6, Math.floor(n / 3 * keep) * 3), err, ['ErrorAbsolute', 'Prune', 'Permissive']), p = new Float32Array(a.length * 3); a.forEach((j, i) => { p[i * 3] = F[j * 3]; p[i * 3 + 1] = F[j * 3 + 1]; p[i * 3 + 2] = F[j * 3 + 2]; });
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(p, 3)); r.computeVertexNormals(); return r;
}
/* the mean colour of a material, read from the smallest size of its picture */
const meanCol = (() => { const S = new Map(); let rt, q, sc, oc; return m => { if (S.has(m)) return S.get(m); const c = m.color.clone(); if (m.map && m.map.image) { if (!rt) { rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false }); oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); sc = new THREE.Scene(); q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; void main(){ vec4 c = vec4(0.); for (int i = 0; i < 64; i++) c += textureLod(t, vec2(float(i % 8) + .5, float(i / 8) + .5) / 8., 6.); gl_FragColor = c / 64.; }' })); q.frustumCulled = false; sc.add(q); }
  q.material.uniforms.t.value = m.map; const old = renderer.getRenderTarget(), b = new Float32Array(4); renderer.setRenderTarget(rt); renderer.render(sc, oc); renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, b); renderer.setRenderTarget(old); c.r *= b[0]; c.g *= b[1]; c.b *= b[2]; } S.set(m, c); return c; }; })();
const inProxy = m => !m.transparent && !m.alphaTest && !(m.emissiveIntensity > 0 && m.emissive.getHex()) && !/screen|lamp|mirror/.test(m.name);
const paintGeo = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

async function slimKinds() {
  await MeshoptSimplifier.ready; mat('far_i', 'i', { vertexColors: true, roughness: .75 }); mat('far_x', 'x', { vertexColors: true, roughness: .55 });
  const used = new Set([...INST.values()].map(e => e.name)), done = new Map(), low = new Map(), once = (g, f) => low.get(g) || low.set(g, f()).get(g); for (const n of Object.keys(KIND)) if (n.startsWith('car')) used.add(n);
  for (const n of used) { const K = KIND[n]; if (treeKind.test(n)) continue; const car = !!K.far;
    K.parts = K.parts.map(p => { const T = triCount(p.geo); if (p.mat.alphaTest || T < 300) return p; let g = done.get(p.geo); if (!g) done.set(p.geo, g = slim(p.geo, car ? (/rim|tyre/.test(p.mat.name) ? .006 : .002) : /plant/.test(p.mat.name) ? .006 : .0015, car ? .3 : .15, /rim|tyre|plant/.test(p.mat.name))); return { ...p, geo: g }; });
    if (car) { const B = K.far.filter(p => !/^(paint|rustpaint|cardecal|odooplate|carplate)$/.test(p.mat.name)), pt = K.far.filter(p => !B.includes(p)); K.far = [...pt.map(p => triCount(p.geo) < 400 ? p : { ...p, geo: once(p.geo, () => slim(p.geo, .012, .25)) }), { mat: MAT.far_x, geo: THREE.BGU.mergeGeometries(B.map(p => paintGeo(once(p.geo, () => rough(p.geo, .015, .2)).clone(), p.mat.name.endsWith('glass') ? new THREE.Color(.012, .015, .018) : meanCol(p.mat)))) }]; }
  }
}
function buildProxies() { // the far version of every room
  const by = new Map(), rg = new Map(), M = new THREE.Matrix4(), Q = new THREE.Object3D();
  for (const e of INST.values()) { if (e.room < 0 || KIND[e.name].far || treeKind.test(e.name)) continue; const L = by.get(e.room) || by.set(e.room, []).get(e.room);
    for (const p of KIND[e.name].parts) { if (!inProxy(p.mat)) continue; let g = rg.get(p.geo); if (!g) rg.set(p.geo, g = rough(p.geo, .02, .12)); if (!g.attributes.position.count) continue; for (const v of e.a) { Q.position.set(v[0], v[1], v[2]); Q.rotation.set(0, v[3], 0); Q.scale.setScalar(v[4]); Q.updateMatrix(); const c = meanCol(p.mat).clone(); if (p.mat.userData.tint && v[5]) c.multiply(new THREE.Color(v[5])); L.push(paintGeo(g.clone(), c).applyMatrix4(Q.matrix)); } } }
  statics.traverse(m => { if (m.isInstancedMesh && m.userData.set && m.userData.room >= 0 && inProxy(m.material)) m.userData.fine = 1; });
  for (const [r, L] of by) { if (!L.length) continue; const me = new THREE.Mesh(THREE.BGU.mergeGeometries(L), MAT.far_i); me.castShadow = false; me.receiveShadow = true; me.userData.room = r; me.userData.proxy = 1; me.visible = false; statics.add(me); const q = PM(ROOMS[r].q), X = q.map(a => a[0]), Z = q.map(a => a[1]); LOD.rooms[r] = [Math.min(...X), Math.max(...X), ROOMS[r].y, ROOMS[r].y + 2.5, Math.min(...Z), Math.max(...Z)]; }
}
const roomNear = (r, p) => { const b = LOD.rooms[r]; if (!b) return true; const d = (v, a, c) => Math.max(a - v, 0, v - c); return Math.hypot(d(p.x, b[0], b[1]), d(p.y, b[2], b[3]) * 1.5, d(p.z, b[4], b[5])) < LOD.near[G.quality]; };
