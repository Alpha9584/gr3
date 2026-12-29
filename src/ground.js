/* The ground: one material that mixes grass, earth, pavers, asphalt and gravel by their height, and the grass that grows on it. */

/* ---------- ground material ---------- */
/* layers of the two texture arrays: 0 grass, 1 pavers, 2 asphalt, 3 gravel, 4 earth. In "n", red and green are the normal and blue is the height */
function groundMaterial(mask, E, ox = 0) { // ox: how far east the middle of the mask lies
  const m = new THREE.MeshStandardMaterial({ roughness: .95, map: imgCache.grass.d }); m.name = 'terrain'; m.userData = { space: 'x', metres: 1 }; MAT[ox ? 'terrain2' : 'terrain'] = m; if (ox) m.customProgramCacheKey = () => 'terrain2';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tMask: { value: mask }, gD: { value: imgCache.ground.d }, gN: { value: imgCache.ground.n } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2D tMask; uniform sampler2DArray gD, gN; float puddleOk = 0.; vec3 gNm = vec3(0., 0., 1.); float gH = .5; vec3 gC = vec3(0.); vec2 gX, gY;
      // lay one surface over what is there: in the border zone the higher grain wins, so stones stick out of the earth and grass fills the joints
      void over(float layer, vec2 p, float k, float m, vec3 tint) { if (m < .004) return; vec3 n = textureGrad(gN, vec3(p * k, layer), gX * k, gY * k).xyz; float b = smoothstep(.4, .6, m + (n.z - gH) * 1.7 * m * (1. - m) * 2.); if (b <= 0.) return; vec3 c = textureGrad(gD, vec3(p * k, layer), gX * k, gY * k).rgb * tint; gC = mix(gC, c, b); gH = mix(gH, n.z, b); gNm = mix(gNm, vec3(n.xy * 2. - 1., 1.), b); }`).replace('#include <map_fragment>', `
      vec2 w = vMapUv; gX = dFdx(w); gY = dFdy(w); vec3 mk = vec3(0.); vec2 mu = (w + vec2(${(E - ox).toFixed(1)}, ${E.toFixed(1)})) / ${(2 * E).toFixed(1)}; vec3 wob = texture2D(wNoise, w * .31).rgb - .5; if (mu.x > 0. && mu.x < 1. && mu.y > 0. && mu.y < 1.) mk = texture2D(tMask, mu + wob.xy * .0012, 1.6).rgb;
      float fd = distance(cameraPosition.xz, w); vec3 a1 = texture(gD, vec3(w * .37, 0.)).rgb, a2 = texture(gD, vec3(w.yx * .061, 0.)).rgb, gn = texture(gN, vec3(w * .37, 0.)).xyz; gC = mix(a1, a2, .45) * vec3(.95, 1.08, .8); float bl = smoothstep(.25, .75, texture(gD, vec3(w * .013, 4.)).g * 2.2); gC *= mix(.82, 1.12, bl); gC *= mix(vec3(1.), vec3(1.14, 1.04, .82), smoothstep(.5, .9, texture2D(wNoise, w * .0061).g) * .7); // drier patches
      gNm = vec3(gn.xy * 2. - 1., 1.); gH = gn.z; gC *= mix(.72, 1.12, gH);
      vec2 cw=vec2(w.x*.966+w.y*.259,-w.x*.259+w.y*.966); if(${ox ? 'false' : 'true'}&&cw.y<-50.&&cw.y>-330.&&cw.x<18.&&cw.x>-300.) { float r=.5+.5*sin(cw.x*8.); gC=mix(gC*vec3(.8,1.06,.62),gC*vec3(1.08,1.24,.62),r*exp(-fd*.018)+.5*(1.-exp(-fd*.018))); if(abs(fract(cw.x/24.)-.5)<.012||abs(fract(cw.x/24.+.08)-.5)<.012) gC=mix(gC,vec3(.30,.23,.15),.65); }
      float edge = max(mk.r, max(mk.g, mk.b)); over(4., w, .5, .72 * smoothstep(.02, .4, edge) + .25 * wob.z * step(.02, edge), vec3(.9)); // feet and wheels wear the grass away along the paving
      over(1., w, .55, mk.r, vec3(.95, .93, .9)); over(2., w, .4, mk.g, vec3(1.05)); over(3., w, .3, mk.b, vec3(.72));
      puddleOk = smoothstep(.45, .7, max(mk.r, mk.g)); diffuseColor.rgb *= gC;`).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      { vec3 gn3 = inverseTransformDirection(normal, viewMatrix); gn3 = normalize(gn3 + vec3(gNm.x, 0., -gNm.y) * .95); normal = normalize((viewMatrix * vec4(gn3, 0.)).xyz); }`);
  };
  return m;
}

/* ---------- grass ---------- */
/* the blades stand in a square that moves with you and wraps round, so there is always grass where you look and none is wasted far away: a dense carpet near your feet, and wider, sparser blades out to the edge, where they sink into the ground */
const GRASS = { sets: [], ext: 128, cam: { value: V3(0, 0, 0) }, u: { gDen: { value: null }, gHei: { value: null }, gO: { value: new THREE.Vector2() } }, maps: [] };
const tuft = () => { }; // the old tufts; their place in the row of random numbers stays, so that everything else keeps its place too
const GRASSBEDS = []; // outlines in metres of the flower beds in the courtyard
function buildGrass(paved) {
  const X = GRASS.ext, N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), k = N / (2 * X), T = v => (v + X) * k, poly = (p, f) => { g.fillStyle = f; g.beginPath(); p.forEach((a, i) => g[i ? 'lineTo' : 'moveTo'](T(a[0]), T(a[1]))); g.closePath(); g.fill(); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); { const im = g.getImageData(0, 0, N, N), d = im.data; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + .5) / k - X, z = (j + .5) / k - X, u = x * .966 + z * .259, v = -x * .259 + z * .966; if (paved(x, z) || v < -49 && u < 19) d[(j * N + i) * 4] = 0; } g.putImageData(im, 0, 0); }
  g.strokeStyle = '#000'; g.lineCap = 'round'; for (const [ax, az, bx, bz, w] of RD.seg) { if (Math.min(Math.hypot(ax, az), Math.hypot(bx, bz)) > 400) continue; g.lineWidth = (w + .7) * k; g.beginPath(); g.moveTo(T(ax), T(az)); g.lineTo(T(bx), T(bz)); g.stroke(); }
  for (const [x, z, w, d, yaw] of RD.box) if (Math.hypot(x, z) < 190) { const C = Math.cos(yaw), S0 = Math.sin(yaw); poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = a * (w / 2 + .3), v = b * (d / 2 + .3); return [x + u * C + v * S0, z - u * S0 + v * C]; }), '#000'); }
  poly(OUTM, '#000'); for (const b of GRASSBEDS) poly(b, '#fff'); const D = new THREE.CanvasTexture(c); D.flipY = false; D.generateMipmaps = false; D.minFilter = THREE.LinearFilter;
  const M = 512, h = new Uint16Array(M * M), C = PM(COURT), q = 2 * X / M; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = (i + .5) * q - X, z = (j + .5) * q - X; h[j * M + i] = THREE.DataUtils.toHalfFloat(Math.abs(x) < 26 && Math.abs(z) < 26 && inPoly(C, x, z) ? courtH(x, z) + .035 : groundH(x, z)); } const H = new THREE.DataTexture(h, M, M, THREE.RedFormat, THREE.HalfFloatType); H.magFilter = H.minFilter = THREE.LinearFilter; H.needsUpdate = true; GRASS.maps = [{ D, H, x: 0 }, llnGrass()]; GRASS.u.gDen.value = D; GRASS.u.gHei.value = H;
  const m = airMat({ color: '#ffffff', side: 2 }, 'blade'); m.onBeforeCompile = s => { airLight(s); s.uniforms.wNoise = RF.wNoise;
    Object.assign(s.uniforms, { ...GRASS.u, wind: WIND, gCam: GRASS.cam }); // the player's position, not that of a shadow map or a mirror
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aG; attribute vec4 aB; uniform sampler2D gDen, gHei, wNoise; uniform float wind; uniform vec3 gCam; uniform vec2 gO; varying vec4 vG; varying vec3 vGn;').replace('#include <begin_vertex>', `
      float T = aB.w, h01 = position.y; vec2 c = mod(aG.xy - gCam.xz + T * .5, T) - T * .5; float d = length(c); c += gCam.xz; vec2 mu = (c - gO + ${X.toFixed(1)}) / ${(2 * X).toFixed(1)};
      float inn = step(0., mu.x) * step(mu.x, 1.) * step(0., mu.y) * step(mu.y, 1.), den = texture2D(gDen, mu).r * inn, keep = smoothstep(aB.x - 1.5, aB.x + 1.5, d + .01) * (1. - smoothstep(aB.y * (.45 + .5 * aG.z), aB.y * (.5 + .5 * aG.z), d)) * smoothstep(.35, .8, den);
      vec3 nz = texture2D(wNoise, c * .021).rgb; float hi = keep * (.6 + .75 * aG.z) * mix(.55, 1.25, nz.g) * aB.z;
      float gust = texture2D(wNoise, c * .011 + vec2(wind * .021, wind * .013)).r - .35, fl = sin(wind * 5. + aG.w * 9. + c.x * 1.7) * .1; vec2 lean = vec2(sin(aG.w * 7.), cos(aG.w * 7.)) * .35 + vec2(.8, .5) * (max(0., gust) * 1.5 + fl); // waves of wind that travel over the field, and a small flutter
      float C = cos(aG.w), Z = sin(aG.w); vec2 p = mat2(C, Z, -Z, C) * position.xz * (.35 + .65 * keep); vec3 transformed = vec3(c.x + p.x, texture2D(gHei, mu).r - .015, c.y + p.y); transformed.xz += lean * h01 * h01 * hi; transformed.y += h01 * hi * (1. - .18 * dot(lean, lean) * h01); if (keep < .02) transformed.y -= 60.;
      vG = vec4(h01, aG.z, nz.r, nz.b); vGn = normalize(vec3(lean.x * .35 + sin(aG.w) * .35, 1., lean.y * .35 + cos(aG.w) * .35));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vG; varying vec3 vGn;').replace('#include <color_fragment>', `
      { vec3 root = vec3(.055, .083, .022), tip = mix(vec3(.17, .25, .062), vec3(.31, .31, .11), smoothstep(.45, .95, vG.z * .8 + vG.y * .3)); diffuseColor.rgb = mix(root, tip, vG.x) * mix(.8, 1.2, vG.y); }`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(vGn, 0.)).xyz);');
  };
  let s0 = 99; const R = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
  for (const [T0, near, far, tall, wide, n] of [[20, -9, 9.6, .17, .0075, TOUCH ? 9000 : 26000], [72, 8.5, 35, .22, .02, TOUCH ? 9000 : 26000]]) { // three blades to a tuft
    const p = [], ix = []; for (let b = 0; b < 3; b++) { const a = b * 2.1, ox = Math.cos(a * 1.7) * wide * 7, oz = Math.sin(a * 1.7) * wide * 7, C = Math.cos(a) * wide, Z = Math.sin(a) * wide, o = p.length / 3, h = 1 - b * .16; p.push(ox - C, 0, oz - Z, ox + C, 0, oz + Z, ox - C * .75, h * .5, oz - Z * .75, ox + C * .75, h * .5, oz + Z * .75, ox, h, oz); ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4); }
    const G0 = new THREE.InstancedBufferGeometry(); G0.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G0.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); G0.setIndex(ix); const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([R() * T0, R() * T0, R(), R() * 6.28], i * 4); G0.setAttribute('aG', new THREE.InstancedBufferAttribute(a, 4)); G0.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map((_, i) => [near, far, tall, T0][i % 4]), 4)); G0.instanceCount = n;
    const me = new THREE.Mesh(G0, m); me.frustumCulled = false; me.receiveShadow = true; me.userData.noAO = 1; scene.add(me); GRASS.sets.push({ me, n });
  }
}
function llnGrass() { // the same two maps, where it grows and how high the ground is, for Louvain-la-Neuve
  const X = GRASS.ext, N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), k = N / (2 * X), T = p => [(p[0] - LX + X) * k, (p[1] + X) * k], poly = p => { g.beginPath(); p.forEach((a, i) => g[i ? 'lineTo' : 'moveTo'](...T(a))); g.closePath(); g.fill(); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); { const im = g.getImageData(0, 0, N, N), d = im.data; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (llnPaved((i + .5) / k - X + LX, (j + .5) / k - X)) d[(j * N + i) * 4] = 0; g.putImageData(im, 0, 0); }
  g.strokeStyle = g.fillStyle = '#000'; g.lineCap = 'round'; for (const [ax, az, bx, bz, w] of LLR.seg) { if (Math.hypot(ax - LX, az) > 260) continue; g.lineWidth = (w + .9) * k; g.beginPath(); g.moveTo(...T([ax, az])); g.lineTo(...T([bx, bz])); g.stroke(); } for (const f of FARMS) if (f.id > 2) f.feetM.forEach(poly);
  for (const [x, z, w, d, yaw] of LLR.box) if (Math.hypot(x - LX, z) < 190) { const C = Math.cos(yaw), S0 = Math.sin(yaw); poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = a * (w / 2 + .3), v = b * (d / 2 + .3); return [x + u * C + v * S0, z - u * S0 + v * C]; })); }
  const D = new THREE.CanvasTexture(c); D.flipY = false; D.generateMipmaps = false; D.minFilter = THREE.LinearFilter; const M = 512, h = new Uint16Array(M * M), q = 2 * X / M; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) h[j * M + i] = THREE.DataUtils.toHalfFloat(llnH((i + .5) * q - X + LX, (j + .5) * q - X, 1)); const H = new THREE.DataTexture(h, M, M, THREE.RedFormat, THREE.HalfFloatType); H.magFilter = H.minFilter = THREE.LinearFilter; H.needsUpdate = true; return { D, H, x: LX };
}
function grassStep() { const p = cam.position; GRASS.cam.value.copy(p); const mp = GRASS.maps[+inLLN(p.x)]; if (GRASS.u.gDen.value !== mp.D) { GRASS.u.gDen.value = mp.D; GRASS.u.gHei.value = mp.H; GRASS.u.gO.value.set(mp.x, 0); } const k = QL[G.quality].grass, off = G.mode === 'title' || G.y < -2; for (const s of GRASS.sets) { s.me.visible = k > 0 && !off; s.me.geometry.instanceCount = Math.round(s.n * k); } }
